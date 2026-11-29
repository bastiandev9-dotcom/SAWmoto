# SAWmoto

Sistem pendukung keputusan pemilihan motor Honda menggunakan metode SAW (Simple Additive Weighting).

**Stack:** Express + PostgreSQL 17 (backend), Next.js 16 + TypeScript (frontend).

## Struktur

- `backend/` — REST API, engine SAW, migrasi, seed, dan autentikasi.
- `nextjs-frontend/` — UI App Router: data motor, kalkulator, dan ranking.
- `database/` — bootstrap SQL, dokumentasi, dan backup (tidak di-commit).

## Prasyarat

- Windows dengan PowerShell.
- Node.js **20.19+** dan npm.
- PostgreSQL 17 terpasang sebagai service `postgresql-x64-17`.
- `psql` tersedia di PATH (jika tidak, pakai `C:\Program Files\PostgreSQL\17\bin\psql.exe`).

## Setup Pertama Kali

Jalankan langkah 1 di PowerShell **sebagai Administrator**, sisanya di PowerShell biasa.

### 1. Nyalakan PostgreSQL

```powershell
Set-Service -Name postgresql-x64-17 -StartupType Automatic
Start-Service -Name postgresql-x64-17
pg_isready -h localhost -p 5432
```

`pg_isready` harus menampilkan `accepting connections`. Cukup lakukan sekali; setelah `Automatic`, PostgreSQL ikut hidup saat Windows boot.

### 2. Buat role dan database

Dari root project:

```powershell
psql -h localhost -p 5432 -U postgres -d postgres `
  -v app_password="ganti-password-sawmoto" `
  -f database/init/01-create-role-database.sql
```

Script membuat role `sawmoto`, database `sawmoto`, dan `sawmoto_test`. Script tidak mengubah password role yang sudah ada; jika password berbeda, samakan dengan `backend/.env`:

```sql
ALTER ROLE sawmoto PASSWORD 'ganti-password-sawmoto';
```

### 3. Backend

```powershell
cd backend
npm install
Copy-Item .env.example .env
npm run db:migrate
npm run db:seed
npm run auth:bootstrap-admin -- --username admin --password "ganti-password-admin"
npm run dev
```

Backend berjalan di `http://localhost:3000` (health check: `/health`, dokumentasi API: `/docs`).

### 4. Frontend

Di terminal baru, dari root project:

```powershell
cd nextjs-frontend
npm install
Copy-Item .env.example .env.local
npm run dev
```

Frontend berjalan di `http://localhost:3001`; root `/` diarahkan ke `/public`.

## Akses dan Role

Admin pertama dibuat lewat perintah `auth:bootstrap-admin` di atas, atau sekali lewat `http://localhost:3001/public/setup` selama belum ada admin aktif.

- `admin` — mengelola katalog 17 motor bersama, kriteria, user, dan audit log.
- `user` — hasil registrasi publik; dapat menambah motor pribadi serta mengubah/menghapus motor miliknya sendiri. Motor katalog bersama hanya dapat diubah admin.
- `viewer` — hanya membaca data; akun dibuat oleh admin.

Halaman publik: `/public`, `/public/login`, `/public/register`, `/public/forgot-password`, `/public/reset-password`, `/public/tentang`.

Halaman aplikasi (wajib login): `/app/data`, `/app/hitung`, `/app/hasil`. Motor pribadi hanya terlihat oleh pemiliknya dan admin.

## Menghubungkan pgAdmin

pgAdmin hanya client; server PostgreSQL harus berjalan lebih dulu. Buat koneksi dengan:

| Field | Nilai |
|---|---|
| Host | `localhost` |
| Port | `5432` |
| Maintenance database | `sawmoto` |
| Username | `sawmoto` |
| Password | `ganti-password-sawmoto` |

Gunakan `postgres` sebagai maintenance database jika belum yakin database `sawmoto` sudah dibuat.

## Troubleshooting

- **`connection timeout expired` di pgAdmin** — service PostgreSQL mati. Jalankan langkah 1 sebagai Administrator, lalu cek `Get-Service postgresql-x64-17` (harus `Running`).
- **`Start-Service` gagal karena service Disabled** — jalankan `Set-Service -Name postgresql-x64-17 -StartupType Automatic` lebih dulu di PowerShell Administrator.
- **`database "..." does not exist`** — nama *Maintenance database* di koneksi pgAdmin salah. Ganti ke `sawmoto` atau `postgres`.
- **`psql` tidak dikenali** — gunakan path lengkap `"C:\Program Files\PostgreSQL\17\bin\psql.exe"` atau tambahkan folder `bin` PostgreSQL ke PATH.

## Dokumentasi Lanjutan

- [`DEPLOYMENT.md`](DEPLOYMENT.md) — deploy production di Vercel, Railway, dan Neon.
- [`backend/README.md`](backend/README.md) — endpoint API, autentikasi, migrasi, testing, deployment.
- [`nextjs-frontend/README.md`](nextjs-frontend/README.md) — halaman, komponen, integrasi API.
- [`database/README.md`](database/README.md) — konfigurasi database, database test, backup, dan restore.
