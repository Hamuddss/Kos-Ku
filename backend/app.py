"""KOS-KU Backend - REST API Manajemen Kos-kosan (tanpa database).

Semua data disimpan di dict Python (ROOMS, TENANTS, PAYMENTS, USERS).
Komunikasi dengan frontend memakai protokol HTTP (JSON).
Jalankan:  python app.py   -> http://localhost:5000
"""
import os
import socket
from datetime import date
from functools import wraps

from flask import Flask, jsonify, request
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer

app = Flask(__name__)

# ----------------------------------------------------------------------------
# Data hardcoded (pengganti database)
# ----------------------------------------------------------------------------
USERS = {"admin@kosku.id": {"nama": "Pemilik Kos", "password": "admin123"}}
# Token ditandatangani (stateless) agar login tetap valid walau request dilayani
# instance lain di belakang Load Balancer. SECRET_KEY harus sama di semua instance.
SIGNER = URLSafeTimedSerializer(os.environ.get("SECRET_KEY", "kosku-dev-secret"))
TOKEN_MAX_AGE = 8 * 3600

ROOMS = {
    "K01": {"nomor": "101", "tipe": "AC", "harga": 1500000, "status": "terisi"},
    "K02": {"nomor": "102", "tipe": "Kipas", "harga": 900000, "status": "kosong"},
    "K03": {"nomor": "103", "tipe": "AC", "harga": 1500000, "status": "terisi"},
    "K04": {"nomor": "104", "tipe": "Kipas", "harga": 900000, "status": "terisi"},
    "K05": {"nomor": "105", "tipe": "AC", "harga": 1500000, "status": "terisi"},
    "K06": {"nomor": "106", "tipe": "Kipas", "harga": 900000, "status": "kosong"},
}
TENANTS = {
    "T01": {"nama": "Budi", "telepon": "081211110001", "room_id": "K01", "tgl_masuk": "2026-07-01", "status": "aktif"},
    "T02": {"nama": "Sari", "telepon": "081211110002", "room_id": "K03", "tgl_masuk": "2026-07-01", "status": "aktif"},
    "T03": {"nama": "Andi", "telepon": "081211110003", "room_id": "K04", "tgl_masuk": "2026-08-01", "status": "aktif"},
    "T04": {"nama": "Rina", "telepon": "081211110004", "room_id": "K05", "tgl_masuk": "2026-09-01", "status": "aktif"},
    "T05": {"nama": "Dedi", "telepon": "081211110005", "room_id": None, "tgl_masuk": "2026-05-01", "status": "nonaktif"},
}
PAYMENTS = {}


def _seed_payments():
    n = 1
    plan = {
        "T01": ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"],
        "T02": ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11"],
        "T03": ["2026-08", "2026-09", "2026-10", "2026-11", "2026-12"],
        "T04": ["2026-09", "2026-10", "2026-11"],
    }
    for tid, months in plan.items():
        room = ROOMS[TENANTS[tid]["room_id"]]
        for m in months:
            PAYMENTS[f"P{n:02d}"] = {
                "tenant_id": tid, "room_id": TENANTS[tid]["room_id"], "bulan": m,
                "jumlah": room["harga"], "tgl_bayar": f"{m}-03", "status": "lunas",
            }
            n += 1


_seed_payments()
STORES = {"rooms": (ROOMS, "K"), "tenants": (TENANTS, "T"), "payments": (PAYMENTS, "P")}
REQUIRED = {
    "rooms": ["nomor", "tipe", "harga"],
    "tenants": ["nama", "telepon"],
    "payments": ["tenant_id", "bulan"],
}


# ----------------------------------------------------------------------------
# Helper
# ----------------------------------------------------------------------------
@app.after_request
def add_cors(resp):
    resp.headers["Access-Control-Allow-Origin"] = "*"
    resp.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
    resp.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, DELETE, OPTIONS"
    return resp


@app.route("/<path:_>", methods=["OPTIONS"])
def preflight(_):
    return "", 204


def err(msg, code=400):
    return jsonify({"error": msg}), code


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


def new_id(store, prefix):
    n = len(store) + 1
    while f"{prefix}{n:02d}" in store:
        n += 1
    return f"{prefix}{n:02d}"


# ----------------------------------------------------------------------------
# Health check & auth
# ----------------------------------------------------------------------------
@app.get("/health")
def health():
    """Dipakai Load Balancer (target group) untuk health check."""
    return jsonify({"status": "ok", "instance": socket.gethostname()})


@app.post("/auth/register")
def register():
    d = request.get_json(silent=True) or {}
    if not all(d.get(k) for k in ("nama", "email", "password")):
        return err("nama, email, password wajib diisi")
    if d["email"] in USERS:
        return err("Email sudah terdaftar", 409)
    USERS[d["email"]] = {"nama": d["nama"], "password": d["password"]}
    return jsonify({"message": "Registrasi berhasil"}), 201


@app.post("/auth/login")
def login():
    d = request.get_json(silent=True) or {}
    u = USERS.get(d.get("email"))
    if not u or u["password"] != d.get("password"):
        return err("Email atau password salah", 401)
    token = SIGNER.dumps({"email": d["email"]})
    return jsonify({"token": token, "nama": u["nama"]})


# ----------------------------------------------------------------------------
# CRUD generik: /rooms, /tenants, /payments
# ----------------------------------------------------------------------------
def validate(kind, d, create=True):
    if create:
        miss = [k for k in REQUIRED[kind] if d.get(k) in (None, "")]
        if miss:
            return f"Field wajib: {', '.join(miss)}"
    if kind == "rooms" and "harga" in d:
        try:
            d["harga"] = int(d["harga"])
        except (TypeError, ValueError):
            return "harga harus angka"
    if kind == "payments" and d.get("tenant_id") and d["tenant_id"] not in TENANTS:
        return "tenant_id tidak ditemukan"
    return None


def register_crud(kind):
    store, prefix = STORES[kind]

    @auth_required
    def list_():
        return jsonify([{"id": k, **v} for k, v in store.items()])

    @auth_required
    def create():
        d = request.get_json(silent=True) or {}
        e = validate(kind, d)
        if e:
            return err(e)
        if kind == "rooms":
            d.setdefault("status", "kosong")
        if kind == "tenants":
            d.setdefault("status", "aktif")
            d.setdefault("room_id", None)
            d.setdefault("tgl_masuk", date.today().isoformat())
        if kind == "payments":  # fitur lintas entitas: nominal otomatis dari kamar
            t = TENANTS[d["tenant_id"]]
            d.setdefault("room_id", t["room_id"])
            if not d.get("jumlah") and d["room_id"] in ROOMS:
                d["jumlah"] = ROOMS[d["room_id"]]["harga"]
            d.setdefault("tgl_bayar", date.today().isoformat())
            d.setdefault("status", "lunas")
        _id = new_id(store, prefix)
        store[_id] = d
        return jsonify({"id": _id, **d}), 201

    @auth_required
    def detail(_id):
        if _id not in store:
            return err("Data tidak ditemukan", 404)
        return jsonify({"id": _id, **store[_id]})

    @auth_required
    def update(_id):
        if _id not in store:
            return err("Data tidak ditemukan", 404)
        d = request.get_json(silent=True) or {}
        e = validate(kind, d, create=False)
        if e:
            return err(e)
        d.pop("id", None)
        store[_id].update(d)
        return jsonify({"id": _id, **store[_id]})

    @auth_required
    def delete(_id):
        if _id not in store:
            return err("Data tidak ditemukan", 404)
        if kind == "rooms" and store[_id]["status"] == "terisi":
            return err("Kamar masih terisi, tidak bisa dihapus", 409)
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
    t = TENANTS.get(tid)
    d = request.get_json(silent=True) or {}
    r = ROOMS.get(d.get("room_id"))
    if not t or not r:
        return err("Penghuni atau kamar tidak ditemukan", 404)
    if r["status"] != "kosong":
        return err("Kamar tidak kosong", 409)
    t.update(room_id=d["room_id"], status="aktif", tgl_masuk=date.today().isoformat())
    r["status"] = "terisi"
    return jsonify({"tenant": {"id": tid, **t}, "room": {"id": d["room_id"], **r}})


@app.post("/tenants/<tid>/checkout")
@auth_required
def checkout(tid):
    t = TENANTS.get(tid)
    if not t or not t["room_id"]:
        return err("Penghuni tidak ditemukan / belum menempati kamar", 404)
    ROOMS[t["room_id"]]["status"] = "kosong"
    t.update(room_id=None, status="nonaktif")
    return jsonify({"message": "Check-out berhasil", "tenant": {"id": tid, **t}})


@app.get("/tenants/<tid>/payments")
@auth_required
def history(tid):
    if tid not in TENANTS:
        return err("Penghuni tidak ditemukan", 404)
    return jsonify([{"id": k, **p} for k, p in PAYMENTS.items() if p["tenant_id"] == tid])


def _arrears(bulan):
    paid = {p["tenant_id"] for p in PAYMENTS.values() if p["bulan"] == bulan and p["status"] == "lunas"}
    out = []
    for tid, t in TENANTS.items():
        if t["status"] == "aktif" and tid not in paid:
            r = ROOMS.get(t["room_id"], {})
            out.append({"tenant_id": tid, "nama": t["nama"], "telepon": t["telepon"],
                        "nomor": r.get("nomor"), "tagihan": r.get("harga"), "bulan": bulan})
    return out


@app.get("/arrears")
@auth_required
def arrears():
    return jsonify(_arrears(request.args.get("bulan") or date.today().strftime("%Y-%m")))


@app.get("/stats")
@auth_required
def stats():
    bulan = date.today().strftime("%Y-%m")
    total = len(ROOMS)
    terisi = sum(1 for r in ROOMS.values() if r["status"] == "terisi")
    income = {}
    for p in PAYMENTS.values():
        if p["status"] == "lunas":
            income[p["bulan"]] = income.get(p["bulan"], 0) + p["jumlah"]
    recent = sorted(({"id": k, **p} for k, p in PAYMENTS.items()), key=lambda x: x["tgl_bayar"], reverse=True)[:5]
    for p in recent:
        p["nama"] = TENANTS.get(p["tenant_id"], {}).get("nama", "-")
        p["nomor"] = ROOMS.get(p["room_id"], {}).get("nomor", "-")
    return jsonify({
        "total_kamar": total, "terisi": terisi, "kosong": total - terisi,
        "menunggak": len(_arrears(bulan)), "bulan": bulan,
        "pendapatan_per_bulan": dict(sorted(income.items())), "pembayaran_terbaru": recent,
    })


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 5000)), debug=False)
