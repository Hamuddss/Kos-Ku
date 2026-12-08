# KOS-KU - Manajemen Kos-kosan (Tugas 11, Kelompok MinLit)

Aplikasi web: frontend (HTML/CSS/JS) + backend REST API (Flask). Tanpa database; data di dict Python.
Komunikasi frontend-backend memakai HTTP (JSON).

## Struktur
- `backend/`  : Flask API (`app.py`), entitas ROOMS, TENANTS, PAYMENTS, USERS
- `frontend/` : `index.html` (login), `register.html`, `dashboard.html`, `css/`, `js/`
- `scripts/`  : `info_sistem.sh` (laporan server), `deploy_kosku.sh` (pasang di EC2)

## Menjalankan lokal
    cd backend && pip install -r requirements.txt && python app.py      # http://localhost:5000
    cd frontend && python -m http.server 8080                           # http://localhost:8080
Login demo: `admin@kosku.id` / `admin123`. Alamat backend diatur di `frontend/js/config.js`.

## Endpoint utama
| Method | Endpoint | Keterangan |
|---|---|---|
| POST | /auth/register, /auth/login | akun & token |
| GET/POST | /rooms, /tenants, /payments | list & tambah |
| GET/PUT/DELETE | /rooms/{id}, /tenants/{id}, /payments/{id} | detail, ubah, hapus |
| POST | /tenants/{id}/checkin, /checkout | lintas entitas Penghuni-Kamar |
| GET | /tenants/{id}/payments | riwayat pembayaran |
| GET | /arrears?bulan=YYYY-MM | daftar penunggak |
| GET | /stats, /health | ringkasan dashboard, health check LB |

## Catatan
Data tiap instance berdiri sendiri (in-memory). Saat dijalankan di banyak instance di belakang
Load Balancer, aktifkan sticky session; token login ditandatangani (SECRET_KEY sama) sehingga sah di semua instance.

## Deploy front-end ke Vercel (Tugas 12)
Import repository ini di vercel.com, lalu isi **Root Directory = `frontend`**, Framework Preset **Other**, kosongkan Build Command dan Output Directory.
Halaman profil seluruh anggota: `/profil.html`. Backend Flask tidak ikut di-deploy di Vercel, sehingga login memerlukan `API_BASE` (`frontend/js/config.js`) yang menunjuk ke backend yang sedang berjalan.
