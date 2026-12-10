"""Unggah foto profil anggota KOS-KU langsung ke database Neon (PostgreSQL).

Cara pakai:
  # 1) Unggah foto untuk 1 anggota dari file mana saja:
  python scripts/upload_profil_foto.py fadhil "C:\\path\\to\\foto_fadhil.jpg"

  # 2) Unggah semua 5 foto sekaligus dari folder frontend/foto/ (fadhil/sheva/ahmad/hamad/imran):
  python scripts/upload_profil_foto.py --all

  # 3) Lihat daftar foto yang tersimpan di Neon:
  python scripts/upload_profil_foto.py --list

  # 4) Hapus foto 1 anggota dari Neon:
  python scripts/upload_profil_foto.py --delete fadhil

ID anggota yang valid: fadhil, sheva, ahmad, hamad, imran
"""
import argparse
import base64
from datetime import date
import io
import mimetypes
import os
from pathlib import Path
import sys

import psycopg2

ROOT = Path(__file__).resolve().parent.parent
FOTO_DIR = ROOT / "frontend" / "foto"
VALID_MEMBERS = ("fadhil", "sheva", "ahmad", "hamad", "imran")
IMAGE_EXTS = (".jpg", ".jpeg", ".png", ".webp")


def load_local_env():
    for name in (".env.local", ".env"):
        path = ROOT / name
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


def get_dsn():
    load_local_env()
    raw = (os.environ.get("DATABASE_URL") or os.environ.get("POSTGRES_URL") or "").strip()
    if len(raw) >= 2 and raw[0] == raw[-1] and raw[0] in ("'", '"'):
        raw = raw[1:-1].strip()
    if raw.startswith("postgres://"):
        raw = "postgresql://" + raw[len("postgres://"):]
    if not raw:
        sys.exit("Error: DATABASE_URL tidak ditemukan di environment atau .env.local")
    return raw


def connect_neon():
    dsn = get_dsn()
    kwargs = {"connect_timeout": 10}
    if "sslmode=" not in dsn and "localhost" not in dsn and "127.0.0.1" not in dsn:
        kwargs["sslmode"] = "require"
    conn = psycopg2.connect(dsn, **kwargs)
    with conn.cursor() as cur:
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS member_photos (
                member_id TEXT PRIMARY KEY,
                photo_data TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
    conn.commit()
    return conn


def encode_photo(image_path: Path) -> str:
    if not image_path.is_file():
        raise FileNotFoundError(f"File tidak ditemukan: {image_path}")

    # Jika Pillow tersedia, otomatis crop persegi 400x400 & kompres JPEG agar ringan di Neon
    try:
        from PIL import Image, ImageOps

        with Image.open(image_path) as im:
            im = ImageOps.exif_transpose(im).convert("RGB")
            side = min(im.width, im.height)
            left = (im.width - side) // 2
            top = (im.height - side) // 2
            im = im.crop((left, top, left + side, top + side))
            im = im.resize((400, 400), Image.Resampling.LANCZOS)
            buf = io.BytesIO()
            im.save(buf, format="JPEG", quality=85, optimize=True)
            b64 = base64.b64encode(buf.getvalue()).decode("ascii")
            return f"data:image/jpeg;base64,{b64}"
    except ImportError:
        raw = image_path.read_bytes()
        mime, _ = mimetypes.guess_type(str(image_path))
        if not mime or not mime.startswith("image/"):
            mime = "image/jpeg"
        if len(raw) > 500_000:
            print(
                f"Peringatan: {image_path.name} berukuran {len(raw) // 1024} KB "
                "(pasang Pillow: `pip install pillow` jika ingin kompresi otomatis)."
            )
        b64 = base64.b64encode(raw).decode("ascii")
        return f"data:{mime};base64,{b64}"


def upsert_photo(conn, member_id: str, image_path: Path):
    data_uri = encode_photo(image_path)
    today = date.today().isoformat()
    with conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO member_photos (member_id, photo_data, updated_at)
            VALUES (%s, %s, %s)
            ON CONFLICT (member_id)
            DO UPDATE SET photo_data = EXCLUDED.photo_data, updated_at = EXCLUDED.updated_at
            """,
            (member_id, data_uri, today),
        )
    conn.commit()
    kb = len(data_uri) / 1024
    print(f"[OK] {member_id:<7} <- {image_path.name} ({kb:.1f} KB tersimpan di Neon)")


def list_photos(conn):
    with conn.cursor() as cur:
        cur.execute("SELECT member_id, LENGTH(photo_data), updated_at FROM member_photos ORDER BY member_id")
        rows = cur.fetchall()
    if not rows:
        print("Belum ada foto profil di tabel member_photos (Neon).")
        return
    print("Foto profil tersimpan di Neon:")
    for mid, length, updated in rows:
        print(f"  - {mid:<7} : {length / 1024:6.1f} KB  (updated: {updated})")


def delete_photo(conn, member_id: str):
    with conn.cursor() as cur:
        cur.execute("DELETE FROM member_photos WHERE member_id = %s", (member_id,))
        deleted = cur.rowcount
    conn.commit()
    if deleted:
        print(f"[OK] Foto {member_id} dihapus dari Neon.")
    else:
        print(f"[Info] Foto {member_id} tidak ada di Neon.")


def main():
    parser = argparse.ArgumentParser(description="Unggah foto profil anggota KOS-KU ke Neon PostgreSQL.")
    parser.add_argument("member_id", nargs="?", choices=VALID_MEMBERS, help="ID anggota (fadhil/sheva/ahmad/hamad/imran)")
    parser.add_argument("image_path", nargs="?", help="Path file gambar (.jpg/.png/.webp)")
    parser.add_argument("--all", action="store_true", help="Unggah semua foto anggota dari folder frontend/foto/")
    parser.add_argument("--list", action="store_true", help="Lihat daftar foto yang ada di Neon")
    parser.add_argument("--delete", metavar="MEMBER_ID", choices=VALID_MEMBERS, help="Hapus foto anggota dari Neon")
    args = parser.parse_args()

    conn = connect_neon()
    try:
        if args.list:
            list_photos(conn)
            return
        if args.delete:
            delete_photo(conn, args.delete)
            return
        if args.all:
            uploaded = 0
            for mid in VALID_MEMBERS:
                found = next((FOTO_DIR / f"{mid}{ext}" for ext in IMAGE_EXTS if (FOTO_DIR / f"{mid}{ext}").is_file()), None)
                if found:
                    upsert_photo(conn, mid, found)
                    uploaded += 1
                else:
                    print(f"[Skip] {mid:<7} (tidak ditemukan di {FOTO_DIR})")
            print(f"Selesai: {uploaded} foto diunggah ke Neon.")
            return
        if args.member_id and args.image_path:
            upsert_photo(conn, args.member_id, Path(args.image_path))
            return
        parser.print_help()
    finally:
        conn.close()


if __name__ == "__main__":
    main()
