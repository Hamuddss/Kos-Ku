"""KOS-KU Backend - REST API Manajemen Kos-kosan.

Mendukung PostgreSQL (Neon) melalui env var DATABASE_URL / POSTGRES_URL,
serta fallback otomatis ke in-memory dict untuk pengujian lokal tanpa DB.
Komunikasi dengan frontend memakai protokol HTTP (JSON).
Jalankan lokal:  python app.py   -> http://localhost:5000
"""
import atexit
from contextlib import contextmanager
from datetime import date, datetime, timedelta, timezone
from functools import wraps
import json
import os
from pathlib import Path
import queue
import re
import socket
import threading
import time

from flask import Flask, jsonify, request
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer
from werkzeug.exceptions import HTTPException
from werkzeug.security import check_password_hash, generate_password_hash

try:
    import psycopg2
    from psycopg2.extras import RealDictCursor
except ImportError:  # pragma: no cover - optional for local in-memory mode
    psycopg2 = None
    RealDictCursor = None

app = Flask(__name__)


class StripApiPrefixMiddleware:
    """Izinkan route yang sama diakses baik via /auth/login maupun /api/auth/login."""

    def __init__(self, wsgi_app):
        self.wsgi_app = wsgi_app

    def __call__(self, environ, start_response):
        path = environ.get("PATH_INFO", "")
        if path == "/api" or path == "/api/":
            environ["PATH_INFO"] = "/"
        elif path.startswith("/api/"):
            environ["PATH_INFO"] = path[4:]
        return self.wsgi_app(environ, start_response)


app.wsgi_app = StripApiPrefixMiddleware(app.wsgi_app)

def _load_local_env():
    """Muat .env.local / .env dari root proyek saat dijalankan lokal (tanpa menimpa env Vercel)."""
    root = Path(__file__).resolve().parent.parent
    for name in (".env.local", ".env"):
        path = root / name
        if not path.is_file():
            continue
        for raw_line in path.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, val = line.split("=", 1)
            key = key.strip()
            val = val.strip()
            if len(val) >= 2 and val[0] == val[-1] and val[0] in ("'", '"'):
                val = val[1:-1]
            os.environ.setdefault(key, val)


_load_local_env()

# ----------------------------------------------------------------------------
# Konfigurasi & data seed
# ----------------------------------------------------------------------------
SIGNER = URLSafeTimedSerializer(os.environ.get("SECRET_KEY", "kosku-dev-secret"))
TOKEN_MAX_AGE = 8 * 3600
WIB = timezone(timedelta(hours=7))
MONTH_RE = re.compile(r"^\d{4}-(0[1-9]|1[0-2])$")


def today_wib():
    return datetime.now(WIB).date()

SEED_USERS = {
    "admin@kosku.id": {"nama": "Pemilik Kos", "password": "admin123"},
}
SEED_ROOMS = {
    "K01": {"nomor": "101", "tipe": "AC", "harga": 1500000, "status": "terisi"},
    "K02": {"nomor": "102", "tipe": "Kipas", "harga": 900000, "status": "kosong"},
    "K03": {"nomor": "103", "tipe": "AC", "harga": 1500000, "status": "terisi"},
    "K04": {"nomor": "104", "tipe": "Kipas", "harga": 900000, "status": "terisi"},
    "K05": {"nomor": "105", "tipe": "AC", "harga": 1500000, "status": "terisi"},
    "K06": {"nomor": "106", "tipe": "Kipas", "harga": 900000, "status": "kosong"},
}
SEED_TENANTS = {
    "T01": {"nama": "Budi", "telepon": "081211110001", "room_id": "K01", "tgl_masuk": "2026-07-01", "status": "aktif"},
    "T02": {"nama": "Sari", "telepon": "081211110002", "room_id": "K03", "tgl_masuk": "2026-07-01", "status": "aktif"},
    "T03": {"nama": "Andi", "telepon": "081211110003", "room_id": "K04", "tgl_masuk": "2026-08-01", "status": "aktif"},
    "T04": {"nama": "Rina", "telepon": "081211110004", "room_id": "K05", "tgl_masuk": "2026-09-01", "status": "aktif"},
    "T05": {"nama": "Dedi", "telepon": "081211110005", "room_id": None, "tgl_masuk": "2026-05-01", "status": "nonaktif"},
}


def _build_seed_payments():
    out = {}
    n = 1
    plan = {
        "T01": ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"],
        "T02": ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11"],
        "T03": ["2026-08", "2026-09", "2026-10", "2026-11", "2026-12"],
        "T04": ["2026-09", "2026-10", "2026-11"],
    }
    for tid, months in plan.items():
        room = SEED_ROOMS[SEED_TENANTS[tid]["room_id"]]
        for m in months:
            out[f"P{n:02d}"] = {
                "tenant_id": tid,
                "room_id": SEED_TENANTS[tid]["room_id"],
                "bulan": m,
                "jumlah": room["harga"],
                "tgl_bayar": f"{m}-03",
                "status": "lunas",
            }
            n += 1
    return out


# Fallback in-memory saat DATABASE_URL tidak diset (pengembangan lokal)
USERS = {
    email: {"nama": u["nama"], "password": generate_password_hash(u["password"])}
    for email, u in SEED_USERS.items()
}
ROOMS = {k: dict(v) for k, v in SEED_ROOMS.items()}
TENANTS = {k: dict(v) for k, v in SEED_TENANTS.items()}
PAYMENTS = _build_seed_payments()

STORES = {"rooms": (ROOMS, "K"), "tenants": (TENANTS, "T"), "payments": (PAYMENTS, "P")}
PREFIXES = {"rooms": "K", "tenants": "T", "payments": "P"}
REQUIRED = {
    "rooms": ["nomor", "tipe", "harga"],
    "tenants": ["nama", "telepon"],
    "payments": ["tenant_id", "bulan"],
}
ALLOWED_FIELDS = {
    "rooms": ("nomor", "tipe", "harga", "status", "layout_json"),
    "tenants": ("nama", "telepon", "room_id", "tgl_masuk", "status"),
    "payments": ("tenant_id", "room_id", "bulan", "jumlah", "tgl_bayar", "status"),
}

_db_init_lock = threading.Lock()
_db_initialized = False
_pg_pool = queue.LifoQueue(maxsize=5)
_IDLE_CHECK_SECONDS = 15.0


def get_database_url():
    raw = (os.environ.get("DATABASE_URL") or os.environ.get("POSTGRES_URL") or "").strip()
    if len(raw) >= 2 and raw[0] == raw[-1] and raw[0] in ("'", '"'):
        raw = raw[1:-1].strip()
    if raw.startswith("postgres://"):
        raw = "postgresql://" + raw[len("postgres://"):]
    return raw or None


def use_postgres():
    return bool(get_database_url())


def _connect_pg():
    dsn = get_database_url()
    if not dsn:
        raise RuntimeError("DATABASE_URL belum diatur")
    if psycopg2 is None:
        raise RuntimeError("psycopg2-binary belum terpasang")
    kwargs = {
        "cursor_factory": RealDictCursor,
        "connect_timeout": 10,
        "keepalives": 1,
        "keepalives_idle": 30,
        "keepalives_interval": 10,
        "keepalives_count": 3,
    }
    if "sslmode=" not in dsn and "localhost" not in dsn and "127.0.0.1" not in dsn:
        kwargs["sslmode"] = "require"
    return psycopg2.connect(dsn, **kwargs)


def _close_quietly(conn):
    try:
        conn.close()
    except Exception:
        pass


def _close_pg_pool():
    while True:
        try:
            conn, _ = _pg_pool.get_nowait()
        except queue.Empty:
            break
        _close_quietly(conn)


atexit.register(_close_pg_pool)


def _borrow_pg_conn():
    now = time.monotonic()
    while True:
        try:
            conn, last_used = _pg_pool.get_nowait()
        except queue.Empty:
            return _connect_pg()
        if getattr(conn, "closed", 0):
            continue
        if now - last_used > _IDLE_CHECK_SECONDS:
            try:
                with conn.cursor() as cur:
                    cur.execute("SELECT 1")
                conn.commit()
            except Exception:
                _close_quietly(conn)
                continue
        return conn


def _release_pg_conn(conn, broken=False):
    if broken or getattr(conn, "closed", 0):
        _close_quietly(conn)
        return
    try:
        _pg_pool.put_nowait((conn, time.monotonic()))
    except queue.Full:
        _close_quietly(conn)


def _init_schema_and_seed(conn):
    ddl_statements = [
        """
        CREATE TABLE IF NOT EXISTS app_meta (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS users (
            email TEXT PRIMARY KEY,
            nama TEXT NOT NULL,
            password TEXT NOT NULL
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS rooms (
            id TEXT PRIMARY KEY,
            nomor TEXT NOT NULL,
            tipe TEXT NOT NULL,
            harga INTEGER NOT NULL,
            status TEXT NOT NULL DEFAULT 'kosong',
            layout_json TEXT
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS tenants (
            id TEXT PRIMARY KEY,
            nama TEXT NOT NULL,
            telepon TEXT NOT NULL,
            room_id TEXT REFERENCES rooms(id) ON DELETE SET NULL,
            tgl_masuk TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'aktif'
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS payments (
            id TEXT PRIMARY KEY,
            tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
            room_id TEXT REFERENCES rooms(id) ON DELETE SET NULL,
            bulan TEXT NOT NULL,
            jumlah INTEGER NOT NULL DEFAULT 0,
            tgl_bayar TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'lunas'
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS member_photos (
            member_id TEXT PRIMARY KEY,
            photo_data TEXT NOT NULL,
            updated_at TEXT NOT NULL
        )
        """,
    ]
    with conn.cursor() as cur:
        for stmt in ddl_statements:
            cur.execute(stmt)
        # Hanya jalankan ALTER TABLE jika kolom layout_json memang belum ada (hindari lock saat cold start)
        cur.execute(
            "SELECT 1 FROM information_schema.columns "
            "WHERE table_schema = current_schema() AND table_name = 'rooms' AND column_name = 'layout_json'"
        )
        if cur.fetchone() is None:
            cur.execute("ALTER TABLE rooms ADD COLUMN layout_json TEXT")
        cur.execute(
            "INSERT INTO app_meta (key, value) VALUES ('seeded', '1') "
            "ON CONFLICT (key) DO NOTHING RETURNING key"
        )
        should_seed = cur.fetchone() is not None
        if should_seed:
            for email, u in SEED_USERS.items():
                cur.execute(
                    "INSERT INTO users (email, nama, password) VALUES (%s, %s, %s) "
                    "ON CONFLICT (email) DO NOTHING",
                    (email, u["nama"], generate_password_hash(u["password"])),
                )
            for rid, r in SEED_ROOMS.items():
                cur.execute(
                    "INSERT INTO rooms (id, nomor, tipe, harga, status) "
                    "VALUES (%s, %s, %s, %s, %s) ON CONFLICT (id) DO NOTHING",
                    (rid, r["nomor"], r["tipe"], r["harga"], r["status"]),
                )
            for tid, t in SEED_TENANTS.items():
                cur.execute(
                    "INSERT INTO tenants (id, nama, telepon, room_id, tgl_masuk, status) "
                    "VALUES (%s, %s, %s, %s, %s, %s) ON CONFLICT (id) DO NOTHING",
                    (tid, t["nama"], t["telepon"], t["room_id"], t["tgl_masuk"], t["status"]),
                )
            for pid, p in _build_seed_payments().items():
                cur.execute(
                    "INSERT INTO payments (id, tenant_id, room_id, bulan, jumlah, tgl_bayar, status) "
                    "VALUES (%s, %s, %s, %s, %s, %s, %s) ON CONFLICT (id) DO NOTHING",
                    (pid, p["tenant_id"], p["room_id"], p["bulan"], p["jumlah"], p["tgl_bayar"], p["status"]),
                )
    conn.commit()


def ensure_db_initialized():
    global _db_initialized
    if _db_initialized or not use_postgres():
        return
    with _db_init_lock:
        if _db_initialized:
            return
        conn = _borrow_pg_conn()
        broken = False
        try:
            _init_schema_and_seed(conn)
            _db_initialized = True
        except Exception:
            broken = True
            try:
                conn.rollback()
            except Exception:
                pass
            raise
        finally:
            _release_pg_conn(conn, broken=broken)


@contextmanager
def db_cursor():
    ensure_db_initialized()
    conn = _borrow_pg_conn()
    broken = False
    try:
        with conn.cursor() as cur:
            yield cur
        conn.commit()
    except Exception as exc:
        if psycopg2 is not None and isinstance(exc, (psycopg2.OperationalError, psycopg2.InterfaceError)):
            broken = True
        try:
            conn.rollback()
        except Exception:
            broken = True
        raise
    finally:
        _release_pg_conn(conn, broken=broken)


def _verify_password(stored, candidate):
    if stored.startswith(("scrypt:", "pbkdf2:")):
        return check_password_hash(stored, candidate)
    return stored == candidate


def _next_id(existing_ids, prefix):
    max_num = 0
    for item_id in existing_ids:
        if item_id.startswith(prefix) and item_id[len(prefix):].isdigit():
            max_num = max(max_num, int(item_id[len(prefix):]))
    n = max_num + 1
    while f"{prefix}{n:02d}" in existing_ids:
        n += 1
    return f"{prefix}{n:02d}"


# ----------------------------------------------------------------------------
# Helper HTTP & Auth
# ----------------------------------------------------------------------------
@app.after_request
def add_cors(resp):
    resp.headers["Access-Control-Allow-Origin"] = "*"
    resp.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
    resp.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, DELETE, OPTIONS"
    resp.headers.setdefault("Cache-Control", "no-store")
    return resp


@app.route("/<path:_>", methods=["OPTIONS"])
def preflight(_):
    return "", 204


def err(msg, code=400):
    return jsonify({"error": msg}), code


@app.errorhandler(Exception)
def handle_unexpected_error(exc):
    if isinstance(exc, HTTPException):
        return err(exc.description, exc.code)
    app.logger.exception("Unhandled server error")
    if psycopg2 is not None and isinstance(exc, (psycopg2.OperationalError, psycopg2.InterfaceError)):
        return err("Gagal terhubung ke database PostgreSQL. Periksa DATABASE_URL di Vercel.", 503)
    if psycopg2 is not None and isinstance(exc, psycopg2.IntegrityError):
        return err("Data melanggar relasi atau constraint database.", 409)
    return err("Terjadi kesalahan pada server", 500)


def auth_required(fn):
    @wraps(fn)
    def wrapper(*a, **kw):
        token = request.headers.get("Authorization", "").replace("Bearer ", "")
        try:
            SIGNER.loads(token, max_age=TOKEN_MAX_AGE)
        except (BadSignature, SignatureExpired):
            return err("Belum login / token tidak valid", 401)
        return fn(*a, **kw)
    return wrapper


# ----------------------------------------------------------------------------
# Health check & auth
# ----------------------------------------------------------------------------
@app.get("/")
def root_info():
    return jsonify({
        "service": "KOS-KU API",
        "status": "ok",
        "storage": "postgres" if use_postgres() else "memory",
    })


@app.get("/health")
def health():
    """Dipakai Load Balancer / monitoring untuk health check."""
    info = {
        "status": "ok",
        "instance": socket.gethostname(),
        "storage": "postgres" if use_postgres() else "memory",
    }
    if use_postgres():
        with db_cursor() as cur:
            cur.execute("SELECT 1 AS ok")
            info["db_ok"] = cur.fetchone()["ok"] == 1
    return jsonify(info)


@app.post("/auth/register")
def register():
    d = request.get_json(silent=True) or {}
    nama = (d.get("nama") or "").strip()
    email = (d.get("email") or "").strip().lower()
    password = d.get("password") or ""
    if not nama or not email or not password:
        return err("nama, email, password wajib diisi")
    if "@" not in email or "." not in email.split("@")[-1]:
        return err("Format email tidak valid")
    if len(password) < 6:
        return err("Password minimal 6 karakter")

    hashed = generate_password_hash(password)
    if use_postgres():
        with db_cursor() as cur:
            cur.execute("SELECT 1 FROM users WHERE email = %s", (email,))
            if cur.fetchone():
                return err("Email sudah terdaftar", 409)
            cur.execute(
                "INSERT INTO users (email, nama, password) VALUES (%s, %s, %s)",
                (email, nama, hashed),
            )
    else:
        if email in USERS:
            return err("Email sudah terdaftar", 409)
        USERS[email] = {"nama": nama, "password": hashed}
    return jsonify({"message": "Registrasi berhasil"}), 201


@app.post("/auth/login")
def login():
    d = request.get_json(silent=True) or {}
    email = (d.get("email") or "").strip().lower()
    password = d.get("password") or ""

    if use_postgres():
        with db_cursor() as cur:
            cur.execute("SELECT email, nama, password FROM users WHERE email = %s", (email,))
            u = cur.fetchone()
    else:
        u = USERS.get(email)

    if not u or not _verify_password(u["password"], password):
        return err("Email atau password salah", 401)
    token = SIGNER.dumps({"email": email})
    return jsonify({"token": token, "nama": u["nama"]})


# ----------------------------------------------------------------------------
# CRUD generik: /rooms, /tenants, /payments
# ----------------------------------------------------------------------------
VALID_STATUS = {
    "rooms": {"kosong", "terisi"},
    "tenants": {"aktif", "nonaktif"},
    "payments": {"lunas", "belum"},
}


def validate(kind, d, create=True, tenant_exists_fn=None):
    for str_key in ("nomor", "tipe", "nama", "telepon", "bulan", "status"):
        if str_key in d and isinstance(d[str_key], str):
            d[str_key] = d[str_key].strip()

    if create:
        miss = [k for k in REQUIRED[kind] if d.get(k) in (None, "")]
        if miss:
            return f"Field wajib: {', '.join(miss)}"
    else:
        for req_k in REQUIRED[kind]:
            if req_k in d and d[req_k] in (None, ""):
                return f"Field {req_k} tidak boleh kosong"

    if "status" in d and d["status"] not in VALID_STATUS[kind]:
        return f"Status tidak valid untuk {kind}"

    if kind == "rooms" and "harga" in d:
        try:
            d["harga"] = int(d["harga"])
        except (TypeError, ValueError):
            return "harga harus angka"
        if d["harga"] < 0:
            return "harga tidak boleh negatif"

    if kind == "rooms" and "layout_json" in d and d["layout_json"] is not None:
        if not isinstance(d["layout_json"], str) or len(d["layout_json"]) > 16000:
            return "format denah kamar tidak valid"
        try:
            parsed_layout = json.loads(d["layout_json"])
            if not isinstance(parsed_layout, dict):
                return "format denah kamar harus berupa objek JSON"
        except (TypeError, ValueError):
            return "format denah kamar bukan JSON yang valid"

    if kind == "payments" and "bulan" in d and d["bulan"] not in (None, ""):
        if not MONTH_RE.match(str(d["bulan"])):
            return "Format bulan harus YYYY-MM"

    if kind == "payments" and "jumlah" in d and d["jumlah"] not in (None, ""):
        try:
            d["jumlah"] = int(d["jumlah"])
        except (TypeError, ValueError):
            return "jumlah harus angka"
        if d["jumlah"] < 0:
            return "jumlah tidak boleh negatif"

    if kind == "payments" and d.get("tenant_id"):
        exists = tenant_exists_fn(d["tenant_id"]) if tenant_exists_fn else (d["tenant_id"] in TENANTS)
        if not exists:
            return "tenant_id tidak ditemukan"
    return None


def _filter_fields(kind, d):
    return {k: v for k, v in d.items() if k in ALLOWED_FIELDS[kind]}


def register_crud(kind):
    store, prefix = STORES[kind]

    @auth_required
    def list_():
        if use_postgres():
            with db_cursor() as cur:
                cur.execute(f"SELECT * FROM {kind} ORDER BY LENGTH(id), id")
                return jsonify([dict(row) for row in cur.fetchall()])
        return jsonify([{"id": k, **v} for k, v in store.items()])

    @auth_required
    def create():
        raw = request.get_json(silent=True) or {}
        d = _filter_fields(kind, raw)

        if use_postgres():
            with db_cursor() as cur:
                def _tenant_exists(tid):
                    cur.execute("SELECT 1 FROM tenants WHERE id = %s", (tid,))
                    return cur.fetchone() is not None

                e = validate(kind, d, create=True, tenant_exists_fn=_tenant_exists)
                if e:
                    return err(e)

                if kind == "rooms":
                    d.setdefault("status", "kosong")
                elif kind == "tenants":
                    d.setdefault("room_id", None)
                    d.setdefault("status", "aktif" if d.get("room_id") else "nonaktif")
                    d.setdefault("tgl_masuk", today_wib().isoformat())
                elif kind == "payments":
                    d.setdefault("status", "lunas")
                    if d["status"] == "lunas":
                        cur.execute(
                            "SELECT 1 FROM payments WHERE tenant_id = %s AND bulan = %s AND status = 'lunas'",
                            (d["tenant_id"], d["bulan"]),
                        )
                        if cur.fetchone():
                            return err("Pembayaran lunas untuk penghuni dan bulan ini sudah tercatat", 409)
                    cur.execute("SELECT room_id FROM tenants WHERE id = %s", (d["tenant_id"],))
                    t = cur.fetchone()
                    d.setdefault("room_id", t["room_id"] if t else None)
                    if not d.get("jumlah"):
                        if d.get("room_id"):
                            cur.execute("SELECT harga FROM rooms WHERE id = %s", (d["room_id"],))
                            r = cur.fetchone()
                            d["jumlah"] = r["harga"] if r else 0
                        else:
                            d["jumlah"] = 0
                    d.setdefault("tgl_bayar", today_wib().isoformat())

                cur.execute(f"SELECT id FROM {kind}")
                existing = {row["id"] for row in cur.fetchall()}
                _id = _next_id(existing, prefix)

                cols = ["id"] + list(d.keys())
                vals = [_id] + [d[k] for k in d.keys()]
                placeholders = ", ".join(["%s"] * len(cols))
                cur.execute(
                    f"INSERT INTO {kind} ({', '.join(cols)}) VALUES ({placeholders}) RETURNING *",
                    vals,
                )
                created = dict(cur.fetchone())
                return jsonify(created), 201

        e = validate(kind, d, create=True)
        if e:
            return err(e)
        if kind == "rooms":
            d.setdefault("status", "kosong")
        if kind == "tenants":
            d.setdefault("room_id", None)
            d.setdefault("status", "aktif" if d.get("room_id") else "nonaktif")
            d.setdefault("tgl_masuk", today_wib().isoformat())
        if kind == "payments":
            d.setdefault("status", "lunas")
            if d["status"] == "lunas" and any(
                p["tenant_id"] == d["tenant_id"] and p["bulan"] == d["bulan"] and p["status"] == "lunas"
                for p in PAYMENTS.values()
            ):
                return err("Pembayaran lunas untuk penghuni dan bulan ini sudah tercatat", 409)
            t = TENANTS[d["tenant_id"]]
            d.setdefault("room_id", t["room_id"])
            if not d.get("jumlah"):
                if d["room_id"] in ROOMS:
                    d["jumlah"] = ROOMS[d["room_id"]]["harga"]
                else:
                    d["jumlah"] = 0
            d.setdefault("tgl_bayar", today_wib().isoformat())
        _id = _next_id(set(store.keys()), prefix)
        store[_id] = d
        return jsonify({"id": _id, **d}), 201

    @auth_required
    def detail(_id):
        if use_postgres():
            with db_cursor() as cur:
                cur.execute(f"SELECT * FROM {kind} WHERE id = %s", (_id,))
                row = cur.fetchone()
                if not row:
                    return err("Data tidak ditemukan", 404)
                return jsonify(dict(row))
        if _id not in store:
            return err("Data tidak ditemukan", 404)
        return jsonify({"id": _id, **store[_id]})

    @auth_required
    def update(_id):
        raw = request.get_json(silent=True) or {}
        d = _filter_fields(kind, raw)

        if use_postgres():
            with db_cursor() as cur:
                cur.execute(f"SELECT * FROM {kind} WHERE id = %s", (_id,))
                existing = cur.fetchone()
                if not existing:
                    return err("Data tidak ditemukan", 404)

                def _tenant_exists(tid):
                    cur.execute("SELECT 1 FROM tenants WHERE id = %s", (tid,))
                    return cur.fetchone() is not None

                e = validate(kind, d, create=False, tenant_exists_fn=_tenant_exists)
                if e:
                    return err(e)
                if not d:
                    return jsonify(dict(existing))
                sets = ", ".join(f"{k} = %s" for k in d.keys())
                cur.execute(
                    f"UPDATE {kind} SET {sets} WHERE id = %s RETURNING *",
                    list(d.values()) + [_id],
                )
                return jsonify(dict(cur.fetchone()))

        if _id not in store:
            return err("Data tidak ditemukan", 404)
        e = validate(kind, d, create=False)
        if e:
            return err(e)
        store[_id].update(d)
        return jsonify({"id": _id, **store[_id]})

    @auth_required
    def delete(_id):
        if use_postgres():
            with db_cursor() as cur:
                cur.execute(f"SELECT * FROM {kind} WHERE id = %s", (_id,))
                row = cur.fetchone()
                if not row:
                    return err("Data tidak ditemukan", 404)
                if kind == "rooms" and row["status"] == "terisi":
                    return err("Kamar masih terisi, tidak bisa dihapus", 409)
                if kind == "tenants" and row.get("room_id"):
                    cur.execute("UPDATE rooms SET status = 'kosong' WHERE id = %s", (row["room_id"],))
                cur.execute(f"DELETE FROM {kind} WHERE id = %s", (_id,))
                return jsonify({"message": "Terhapus", "id": _id})

        if _id not in store:
            return err("Data tidak ditemukan", 404)
        if kind == "rooms" and store[_id]["status"] == "terisi":
            return err("Kamar masih terisi, tidak bisa dihapus", 409)
        if kind == "tenants":
            if store[_id].get("room_id") in ROOMS:
                ROOMS[store[_id]["room_id"]]["status"] = "kosong"
            for pid in [k for k, p in PAYMENTS.items() if p["tenant_id"] == _id]:
                del PAYMENTS[pid]
        del store[_id]
        return jsonify({"message": "Terhapus", "id": _id})

    base = f"/{kind}"
    app.add_url_rule(base, f"list_{kind}", list_, methods=["GET"])
    app.add_url_rule(base, f"create_{kind}", create, methods=["POST"])
    app.add_url_rule(base + "/<_id>", f"detail_{kind}", detail, methods=["GET"])
    app.add_url_rule(base + "/<_id>", f"update_{kind}", update, methods=["PUT"])
    app.add_url_rule(base + "/<_id>", f"delete_{kind}", delete, methods=["DELETE"])


for _k in STORES:
    register_crud(_k)


# ----------------------------------------------------------------------------
# Fitur yang melibatkan 2 entitas atau lebih
# ----------------------------------------------------------------------------
@app.post("/tenants/<tid>/checkin")
@auth_required
def checkin(tid):
    d = request.get_json(silent=True) or {}
    room_id = d.get("room_id")
    today = today_wib().isoformat()

    if use_postgres():
        with db_cursor() as cur:
            cur.execute("SELECT * FROM tenants WHERE id = %s", (tid,))
            t = cur.fetchone()
            cur.execute("SELECT * FROM rooms WHERE id = %s", (room_id,))
            r = cur.fetchone()
            if not t or not r:
                return err("Penghuni atau kamar tidak ditemukan", 404)
            if r["status"] != "kosong":
                return err("Kamar tidak kosong", 409)
            if t.get("room_id"):
                cur.execute("UPDATE rooms SET status = 'kosong' WHERE id = %s", (t["room_id"],))
            cur.execute(
                "UPDATE tenants SET room_id = %s, status = 'aktif', tgl_masuk = %s "
                "WHERE id = %s RETURNING *",
                (room_id, today, tid),
            )
            updated_t = dict(cur.fetchone())
            cur.execute(
                "UPDATE rooms SET status = 'terisi' WHERE id = %s RETURNING *",
                (room_id,),
            )
            updated_r = dict(cur.fetchone())
            return jsonify({"tenant": updated_t, "room": updated_r})

    t = TENANTS.get(tid)
    r = ROOMS.get(room_id)
    if not t or not r:
        return err("Penghuni atau kamar tidak ditemukan", 404)
    if r["status"] != "kosong":
        return err("Kamar tidak kosong", 409)
    if t.get("room_id") in ROOMS:
        ROOMS[t["room_id"]]["status"] = "kosong"
    t.update(room_id=room_id, status="aktif", tgl_masuk=today)
    r["status"] = "terisi"
    return jsonify({"tenant": {"id": tid, **t}, "room": {"id": room_id, **r}})


@app.post("/tenants/<tid>/checkout")
@auth_required
def checkout(tid):
    if use_postgres():
        with db_cursor() as cur:
            cur.execute("SELECT * FROM tenants WHERE id = %s", (tid,))
            t = cur.fetchone()
            if not t or not t["room_id"]:
                return err("Penghuni tidak ditemukan / belum menempati kamar", 404)
            cur.execute("UPDATE rooms SET status = 'kosong' WHERE id = %s", (t["room_id"],))
            cur.execute(
                "UPDATE tenants SET room_id = NULL, status = 'nonaktif' WHERE id = %s RETURNING *",
                (tid,),
            )
            return jsonify({"message": "Check-out berhasil", "tenant": dict(cur.fetchone())})

    t = TENANTS.get(tid)
    if not t or not t["room_id"]:
        return err("Penghuni tidak ditemukan / belum menempati kamar", 404)
    ROOMS[t["room_id"]]["status"] = "kosong"
    t.update(room_id=None, status="nonaktif")
    return jsonify({"message": "Check-out berhasil", "tenant": {"id": tid, **t}})


@app.get("/tenants/<tid>/payments")
@auth_required
def history(tid):
    if use_postgres():
        with db_cursor() as cur:
            cur.execute("SELECT 1 FROM tenants WHERE id = %s", (tid,))
            if not cur.fetchone():
                return err("Penghuni tidak ditemukan", 404)
            cur.execute(
                "SELECT * FROM payments WHERE tenant_id = %s ORDER BY LENGTH(id), id",
                (tid,),
            )
            return jsonify([dict(row) for row in cur.fetchall()])

    if tid not in TENANTS:
        return err("Penghuni tidak ditemukan", 404)
    return jsonify([{"id": k, **p} for k, p in PAYMENTS.items() if p["tenant_id"] == tid])


def _arrears_pg(cur, bulan):
    cur.execute(
        """
        SELECT t.id AS tenant_id, t.nama, t.telepon, r.nomor, r.harga AS tagihan
        FROM tenants t
        LEFT JOIN rooms r ON r.id = t.room_id
        WHERE t.status = 'aktif'
          AND t.room_id IS NOT NULL
          AND NOT EXISTS (
              SELECT 1 FROM payments p
              WHERE p.tenant_id = t.id AND p.bulan = %s AND p.status = 'lunas'
          )
        ORDER BY LENGTH(t.id), t.id
        """,
        (bulan,),
    )
    return [{**dict(row), "bulan": bulan} for row in cur.fetchall()]


def _arrears_mem(bulan):
    paid = {p["tenant_id"] for p in PAYMENTS.values() if p["bulan"] == bulan and p["status"] == "lunas"}
    out = []
    for tid, t in TENANTS.items():
        if t["status"] == "aktif" and t.get("room_id") and tid not in paid:
            r = ROOMS.get(t["room_id"], {})
            out.append({
                "tenant_id": tid,
                "nama": t["nama"],
                "telepon": t["telepon"],
                "nomor": r.get("nomor"),
                "tagihan": r.get("harga"),
                "bulan": bulan,
            })
    return out


@app.get("/arrears")
@auth_required
def arrears():
    bulan = request.args.get("bulan") or today_wib().strftime("%Y-%m")
    if use_postgres():
        with db_cursor() as cur:
            return jsonify(_arrears_pg(cur, bulan))
    return jsonify(_arrears_mem(bulan))


def _compute_stats(rooms_list, tenants_list, payments_list, bulan):
    total = len(rooms_list)
    terisi = sum(1 for r in rooms_list if r["status"] == "terisi")
    rooms_by_id = {r["id"]: r for r in rooms_list}
    tenants_by_id = {t["id"]: t for t in tenants_list}

    paid_this_month = {
        p["tenant_id"]
        for p in payments_list
        if p["bulan"] == bulan and p["status"] == "lunas"
    }
    menunggak = sum(
        1 for t in tenants_list if t["status"] == "aktif" and t.get("room_id") and t["id"] not in paid_this_month
    )

    income = {}
    for p in payments_list:
        if p["status"] == "lunas":
            income[p["bulan"]] = income.get(p["bulan"], 0) + int(p["jumlah"])

    recent_sorted = sorted(
        payments_list,
        key=lambda x: (x["tgl_bayar"], len(x["id"]), x["id"]),
        reverse=True,
    )[:5]
    recent = [
        {
            **p,
            "nama": tenants_by_id.get(p["tenant_id"], {}).get("nama", "-"),
            "nomor": rooms_by_id.get(p["room_id"], {}).get("nomor", "-"),
        }
        for p in recent_sorted
    ]
    return {
        "total_kamar": total,
        "terisi": terisi,
        "kosong": total - terisi,
        "menunggak": menunggak,
        "bulan": bulan,
        "pendapatan_per_bulan": dict(sorted(income.items())),
        "pembayaran_terbaru": recent,
    }


@app.get("/bootstrap")
@auth_required
def bootstrap():
    """Ambil rooms, tenants, payments, dan ringkasan stats dalam 1 request & 1 koneksi DB."""
    bulan = today_wib().strftime("%Y-%m")
    if use_postgres():
        with db_cursor() as cur:
            cur.execute("SELECT * FROM rooms ORDER BY LENGTH(id), id")
            rooms_list = [dict(row) for row in cur.fetchall()]
            cur.execute("SELECT * FROM tenants ORDER BY LENGTH(id), id")
            tenants_list = [dict(row) for row in cur.fetchall()]
            cur.execute("SELECT * FROM payments ORDER BY LENGTH(id), id")
            payments_list = [dict(row) for row in cur.fetchall()]
    else:
        rooms_list = [{"id": k, **v} for k, v in ROOMS.items()]
        tenants_list = [{"id": k, **v} for k, v in TENANTS.items()]
        payments_list = [{"id": k, **v} for k, v in PAYMENTS.items()]

    return jsonify({
        "rooms": rooms_list,
        "tenants": tenants_list,
        "payments": payments_list,
        "stats": _compute_stats(rooms_list, tenants_list, payments_list, bulan),
    })


@app.get("/stats")
@auth_required
def stats():
    bulan = today_wib().strftime("%Y-%m")
    if use_postgres():
        with db_cursor() as cur:
            cur.execute("SELECT COUNT(*) AS total, SUM(CASE WHEN status = 'terisi' THEN 1 ELSE 0 END) AS terisi FROM rooms")
            counts = cur.fetchone()
            total = int(counts["total"] or 0)
            terisi = int(counts["terisi"] or 0)

            cur.execute(
                "SELECT bulan, SUM(jumlah) AS total FROM payments "
                "WHERE status = 'lunas' GROUP BY bulan ORDER BY bulan ASC"
            )
            income = {row["bulan"]: int(row["total"]) for row in cur.fetchall()}

            cur.execute(
                """
                SELECT p.*, COALESCE(t.nama, '-') AS nama, COALESCE(r.nomor, '-') AS nomor
                FROM payments p
                LEFT JOIN tenants t ON t.id = p.tenant_id
                LEFT JOIN rooms r ON r.id = p.room_id
                ORDER BY p.tgl_bayar DESC, LENGTH(p.id) DESC, p.id DESC
                LIMIT 5
                """
            )
            recent = [dict(row) for row in cur.fetchall()]
            menunggak = len(_arrears_pg(cur, bulan))

            return jsonify({
                "total_kamar": total,
                "terisi": terisi,
                "kosong": total - terisi,
                "menunggak": menunggak,
                "bulan": bulan,
                "pendapatan_per_bulan": income,
                "pembayaran_terbaru": recent,
            })

    total = len(ROOMS)
    terisi = sum(1 for r in ROOMS.values() if r["status"] == "terisi")
    income = {}
    for p in PAYMENTS.values():
        if p["status"] == "lunas":
            income[p["bulan"]] = income.get(p["bulan"], 0) + p["jumlah"]
    recent = sorted(
        ({"id": k, **p} for k, p in PAYMENTS.items()),
        key=lambda x: (x["tgl_bayar"], len(x["id"]), x["id"]),
        reverse=True,
    )[:5]
    for p in recent:
        p["nama"] = TENANTS.get(p["tenant_id"], {}).get("nama", "-")
        p["nomor"] = ROOMS.get(p["room_id"], {}).get("nomor", "-")
    return jsonify({
        "total_kamar": total,
        "terisi": terisi,
        "kosong": total - terisi,
        "menunggak": len(_arrears_mem(bulan)),
        "bulan": bulan,
        "pendapatan_per_bulan": dict(sorted(income.items())),
        "pembayaran_terbaru": recent,
    })


@app.get("/members/photos")
def list_member_photos():
    """Ambil foto profil anggota dari PostgreSQL (Neon) untuk halaman profil."""
    if use_postgres():
        with db_cursor() as cur:
            cur.execute("SELECT member_id, photo_data FROM member_photos")
            return jsonify({row["member_id"]: row["photo_data"] for row in cur.fetchall()})
    return jsonify({})


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 5000)), debug=False)
