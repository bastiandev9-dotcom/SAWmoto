# SAWmoto Backend

Backend API untuk sistem pendukung keputusan pemilihan motor menggunakan metode SAW (Simple Additive Weighting) dan PostgreSQL.

## Tech Stack

- Node.js 20.19 atau lebih baru
- Express.js
- PostgreSQL 17
- `pg`
- `node-pg-migrate`
- Session cookie + bcryptjs
- Helmet + express-rate-limit
- CORS + CSRF token
- dotenv

## Prerequisites

- Node.js 20.19+
- npm
- PostgreSQL 17 system service di `localhost:5432`

## Instalasi

```bash
npm install
cp .env.example .env
```

Contoh `.env`:

```env
DATABASE_URL=postgresql://sawmoto:ganti-password-sawmoto@localhost:5432/sawmoto
PORT=3000
CORS_ORIGIN=http://localhost:3001
PGSSLMODE=disable
PG_POOL_MAX=10
NODE_ENV=development
SESSION_TTL_HOURS=8
AUTH_RATE_LIMIT_MAX=20
PASSWORD_RESET_TTL_MINUTES=15
PASSWORD_RESET_RATE_LIMIT_WINDOW_MS=900000
FORGOT_PASSWORD_RATE_LIMIT_MAX=3
RESET_PASSWORD_RATE_LIMIT_MAX=5
# Token tampil otomatis di development; set false di production.
# SHOW_RESET_TOKEN=true
BOOTSTRAP_ADMIN_USERNAME=admin
BOOTSTRAP_ADMIN_PASSWORD=ganti-password-admin-minimal-10-karakter
```

## Database PostgreSQL

Backend menggunakan PostgreSQL 17 system service di `localhost:5432`.

Panduan setup dan bootstrap SQL tersedia di [`../database/README.md`](../database/README.md).

Pastikan service berjalan:

```powershell
Start-Service postgresql-x64-17
```

Buat role dan database satu kali melalui `psql` sebagai superuser:

```sql
CREATE ROLE sawmoto LOGIN PASSWORD 'password-sawmoto';
CREATE DATABASE sawmoto OWNER sawmoto;
```

Sesuaikan `DATABASE_URL` di `.env`:

```env
DATABASE_URL=postgresql://sawmoto:password-sawmoto@localhost:5432/sawmoto
```

Cek koneksi:

```powershell
$env:PGPASSWORD="password-sawmoto"
psql -h localhost -p 5432 -U sawmoto -d sawmoto -c "SELECT current_database();"
```

## Migrasi Database

Dari folder `backend`:

```bash
npm run db:migrate
```

Rollback satu migrasi:

```bash
npm run db:rollback
```

Membuat migrasi baru:

```bash
npx node-pg-migrate create nama_migrasi
```

## Seed Data

```bash
npm run db:seed
```

Seed bersifat idempotent dan tidak menghapus data yang sudah ada.

## Menjalankan Server

Development:

```bash
npm run dev
```

Production:

```bash
npm start
```

Server default berjalan di `http://localhost:3000`.

Dokumentasi API tersedia di `http://localhost:3000/docs`.

## Autentikasi dan Role

Aplikasi memakai session cookie + CSRF, bukan JWT. Role yang tersedia:

- `admin`: mengelola katalog motor bersama, kriteria, user, dan audit log.
- `user`: registrasi publik, CRUD motor pribadi, dan perhitungan SAW.
- `viewer`: hanya membaca data.

Buat admin pertama dari CLI:

```bash
npm run auth:bootstrap-admin -- --username admin --password "password-anda"
```

Alternatif pertama kali lewat UI: buka `/public/setup`. Endpoint setup hanya aktif bila belum ada admin aktif. Registrasi publik di `/public/register` selalu membuat role `user`.

### Lupa Password

Ada dua mode:

1. **Token di frontend (development/demo)**
   - `POST /api/auth/forgot-password` membuat token acak, menyimpan hash + masa berlaku, dan mengembalikan `resetToken` ke frontend.
   - Frontend menampilkan token dan mengarahkan user ke `/public/reset-password?token=...`.
   - `POST /api/auth/reset-password` menerima `{ token, newPassword }`; token sekali pakai dan kedaluwarsa 15 menit.
   - Aktif otomatis saat `NODE_ENV !== production` atau `SHOW_RESET_TOKEN=true`.

2. **Request persisten + polling (production)**
   - Jika `SHOW_RESET_TOKEN=false`, `POST /api/auth/forgot-password` membuat request + `requestToken` (disimpan sebagai hash), tanpa mengembalikan `resetToken`.
   - Request dan token reset berlaku 24 jam serta disimpan di `localStorage` browser user; user boleh menutup halaman.
   - Saat halaman terbuka, frontend memakai long polling `POST /api/auth/password-reset-poll` (maksimal 10 detik per request) dan berhenti saat tab hidden.
   - Admin membuka `/app/admin/password-resets` dan menyetujui request melalui `POST /api/users/:id/password-reset-approve` kapan pun dalam 24 jam.
   - Saat user kembali setelah disetujui, backend membuat token reset sekali pakai dan frontend langsung mengarahkan ke `/public/reset-password`.
   - Setelah reset, semua session lama dicabut. Jika request lewat 24 jam, user harus meminta ulang; admin tetap dapat memakai fallback CLI di bawah.

Rate limit default:
- `3` permintaan forgot-password per 15 menit per IP.
- `5` percobaan reset-password per 15 menit per IP.
- `600` polling status reset per 15 menit per IP.

Admin melihat permintaan:

```bash
npm run auth:password-requests
```

Admin mereset password user:

```bash
npm run auth:reset-password -- --username budi_01 --password "password-baru-minimal-10"
```

Perintah reset akan mengganti password, mencabut semua session user, dan menandai permintaan sebagai selesai. Alternatif API admin:

```text
GET  /api/users/password-resets?status=pending
POST /api/users/:id/password-reset-approve  (butuh cookie admin + x-csrf-token)
POST /api/users/:id/reset-password          (fallback reset langsung)
POST /api/auth/password-reset-poll          (polling halaman tunggu user)
```

Endpoint autentikasi:

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Registrasi user biasa dan menerbitkan cookie session + CSRF |
| POST | `/api/auth/forgot-password` | Buat permintaan reset; token dikirim hanya pada mode token |
| POST | `/api/auth/reset-password` | Reset password dengan token sekali pakai |
| GET | `/api/auth/setup-status` | Cek apakah setup admin pertama masih tersedia |
| POST | `/api/auth/setup-admin` | Buat admin pertama (hanya jika belum ada admin) |
| POST | `/api/auth/login` | Login semua role dan menerbitkan cookie session + CSRF |
| GET | `/api/auth/me` | Cek sesi aktif |
| POST | `/api/auth/logout` | Logout dan menghapus cookie |
| POST | `/api/auth/password` | Ganti password user yang sedang login |

Endpoint mutasi motor/kriteria membutuhkan:

- cookie `sawmoto_admin`;
- header `x-csrf-token` yang cocok dengan cookie `sawmoto_csrf`.

GET motors, GET kriteria, dan kalkulasi SAW memerlukan session login yang valid. Motor pribadi hanya terlihat oleh pemiliknya dan admin. Halaman publik meliputi landing, Tentang, dan endpoint autentikasi.

## Health Check

```bash
curl http://localhost:3000/health
```

Response HTTP 200 menunjukkan database siap. Response HTTP 503 menunjukkan database tidak dapat dihubungi.

## API Endpoints

### Motors

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/motors` | Ambil semua data motor |
| GET | `/api/motors/:id` | Ambil motor berdasarkan ID |
| POST | `/api/motors` | Tambah motor baru |
| PUT | `/api/motors/:id` | Update parsial motor |
| DELETE | `/api/motors/:id` | Hapus motor |
| GET | `/api/motors/calculate/saw` | Hitung ranking SAW |
| POST | `/api/motors/calculate/saw` | Hitung SAW dengan subset dan bobot custom |

### Kriteria

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/kriteria` | Ambil semua kriteria |
| POST | `/api/kriteria` | Tambah kriteria |
| PUT | `/api/kriteria/:id` | Update parsial kriteria |
| DELETE | `/api/kriteria/:id` | Hapus kriteria |

## Data Model

### Motor

```text
motor_id  UUID PRIMARY KEY
kode      TEXT NOT NULL (unik per scope)
nama      TEXT NOT NULL
tipe      TEXT NOT NULL: Matic, Moped, Sport
harga     BIGINT NOT NULL >= 0
tangki    DOUBLE PRECISION NOT NULL >= 0
cc        INTEGER NOT NULL >= 0
is_shared BOOLEAN NOT NULL
owner_id  UUID NULL -> users(id)
```

`is_shared = TRUE` berarti masuk katalog bersama milik admin.
`is_shared = FALSE` berarti motor pribadi milik `owner_id`.

### Kriteria

```text
id     TEXT PRIMARY KEY
label  TEXT NOT NULL
key    TEXT UNIQUE: harga, tangki, cc
type   TEXT: benefit, cost
bobot  DOUBLE PRECISION NOT NULL >= 0
```

Invariant kriteria:

- `harga` menggunakan `cost`.
- `tangki` menggunakan `benefit`.
- `cc` menggunakan `benefit`.
- Bobot memakai skala relatif, misalnya `5`, `3`, dan `4`.

## Algoritma SAW

1. Normalisasi:
   - Benefit: `r = nilai / max(nilai)`.
   - Cost: `r = min(nilai) / nilai`.
2. Nilai preferensi: `Vi = Σ (bobot × r)`.
3. Urutkan `Vi` menurun.
4. Berikan rank sequential dengan tie-breaker `id`.
5. Lampirkan `reason` per motor: alasan dihitung dari selisih kontribusi `w x r` terhadap peringkat pembanding, sehingga mengikuti bobot dan subset motor yang dipilih.

## Testing

Unit test:

```bash
npm test
```

Integration test membutuhkan database PostgreSQL test terpisah. Buat database tersebut sebagai superuser:

```sql
CREATE DATABASE sawmoto_test OWNER sawmoto;
```

Kemudian jalankan migrasi pada database test:

```powershell
$env:DATABASE_URL="postgresql://sawmoto:password-sawmoto@localhost:5432/sawmoto_test"
npm run db:migrate
```

Jalankan integration test:

```powershell
$env:TEST_DATABASE_URL="postgresql://sawmoto:password-sawmoto@localhost:5432/sawmoto_test"
npm run test:integration
```

Integration test akan men-truncate tabel `audit_logs`, `auth_sessions`, `password_reset_requests`, `motors`, `criteria`, dan `users`, sehingga jangan gunakan database pengembangan atau produksi.

## Deployment Supabase

1. Buat project Supabase.
2. Buat role database dengan hak minimum.
3. Simpan connection string sebagai secret deployment.
4. Aktifkan TLS dengan `PGSSLMODE=require` atau konfigurasi SSL yang sesuai.
5. Jalankan `npm run db:migrate` terhadap database Supabase.
6. Impor data atau restore backup PostgreSQL.
7. Verifikasi schema, constraint, jumlah data, dan perhitungan SAW.
8. Jangan menaruh service role key di frontend.
9. Set `NODE_ENV=production` dan `CORS_ORIGIN` eksplisit, lalu jalankan bootstrap admin dengan password kuat.
10. Gunakan HTTPS agar cookie `secure` dapat dikirim.

## Project Structure

```text
backend/
├── db/
│   └── pool.js
├── migrations/
├── middleware/
│   ├── auth.js
│   └── rateLimit.js
├── public/
├── repositories/
├── routes/
│   ├── auth.js
│   ├── motors.js
│   └── kriteria.js
├── scripts/
├── seeds/
├── lib/
├── test/
│   └── integration/
├── .env.example
├── package.json
└── server.js
```
