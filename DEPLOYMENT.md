# Deployment Production

Panduan deploy SAWmoto: Next.js di Vercel, Express di Railway, dan PostgreSQL di Neon.

## Arsitektur

```text
Browser
  │  https://<frontend>.vercel.app
  ├── /, /app, /public        → Next.js di Vercel
  └── /api/*  ──rewrite──→  https://<backend>.up.railway.app/api/*
                                      │
                                      └── Neon PostgreSQL (SSL)
```

Request API dari browser bersifat same-origin karena melewati rewrite Vercel. Cookie `SameSite=Lax` tetap berlaku dan tidak perlu `SameSite=None`.

## Prasyarat

- Akun Vercel dengan project frontend.
- Akun Railway dengan project backend.
- Akun Neon dengan database PostgreSQL.
- Akses ke environment variables di ketiga platform.
- Jangan pernah commit connection string, password, atau token.

## 1. Neon

1. Buat project Neon di region terdekat dengan Railway.
2. Buat database `sawmoto`.
3. Simpan dua connection string:
   - **Direct**: untuk migrasi, seed, dan bootstrap admin.
   - **Pooled** (host mengandung `-pooler`): untuk runtime backend.
4. Pastikan connection string memakai `sslmode=require`.

## 2. Migrasi, Seed, dan Admin

Jalankan dari folder `backend` memakai **direct URL** Neon:

```powershell
$env:DATABASE_URL="<NEON_DIRECT_URL>"
$env:PGSSLMODE="require"
$env:NODE_ENV="development"

npm install
npm run db:migrate
npm run db:seed
npm run auth:bootstrap-admin -- --username admin --password "<password-kuat>"
```

Hasil yang diharapkan:

- Lima migrasi diterapkan.
- Seed menghasilkan 17 motor dan 3 kriteria.
- Satu admin aktif dibuat.

Verifikasi:

```powershell
psql "<NEON_DIRECT_URL>" -c "select count(*) from motors; select count(*) from criteria; select username, role from users;"
```

Catatan:

- `NODE_ENV=development` dipakai agar bootstrap tidak meminta `ALLOW_PRODUCTION_BOOTSTRAP`; SSL tetap aktif dari `PGSSLMODE=require`.
- Jika bootstrap dijalankan dengan `NODE_ENV=production`, tambahkan `ALLOW_PRODUCTION_BOOTSTRAP=true`.
- Database `sawmoto_test` tidak diperlukan di production.

## 3. Railway Backend

Gunakan service backend di project Railway.

### Source

- Repository: `bastiandev9-dotcom/SAWmoto`
- Branch: `main`
- Root Directory: `backend`

### Build dan Deploy

- Builder: Nixpacks
- Build Command: `npm ci`
- Start Command: `npm start`
- Healthcheck Path: `/health`
- Watch Paths: `backend/**`
- Node: 22 (set `NIXPACKS_NODE_VERSION=22` bila perlu)
- Public Networking: generate domain, target port `3000`

### Environment Variables

```env
NODE_ENV=production
DATABASE_URL=<NEON_POOLED_URL>
PGSSLMODE=require
PG_POOL_MAX=5
PORT=3000
TRUST_PROXY=2
CORS_ORIGIN=https://<FRONTEND_URL>
SESSION_TTL_HOURS=8
AUTH_RATE_LIMIT_MAX=20
PASSWORD_RESET_TTL_MINUTES=15
PASSWORD_RESET_RATE_LIMIT_WINDOW_MS=900000
FORGOT_PASSWORD_RATE_LIMIT_MAX=3
RESET_PASSWORD_RATE_LIMIT_MAX=5
SHOW_RESET_TOKEN=false
```

Deploy lalu verifikasi:

```text
GET https://<backend>.up.railway.app/health
→ 200 {"status":"ok","db":"connected"}

GET https://<backend>.up.railway.app/api/auth/setup-status
→ available:false jika admin sudah dibuat
```

Catatan:

- `TRUST_PROXY=2` mengasumsikan dua hop proxy (Vercel → Railway). Sesuaikan bila rate limit mencatat IP proxy.
- `CORS_ORIGIN` harus origin frontend production yang sebenarnya.
- `SHOW_RESET_TOKEN=false` membuat reset password memakai alur admin-assisted.

## 4. Vercel Frontend

Pastikan project Vercel memakai:

- Root Directory: `nextjs-frontend`
- Production Branch: `main`

Tambahkan environment variables:

```env
NEXT_PUBLIC_API_URL=/api
BACKEND_URL=https://<backend>.up.railway.app
```

`BACKEND_URL` dipakai `next.config.ts` untuk rewrite `/api/*`. Nilainya dibaca saat build, jadi redeploy setelah mengubah env.

Verifikasi proxy:

```text
GET https://<frontend>/api/auth/setup-status
→ diteruskan ke Railway
```

Catatan:

- `BACKEND_URL` harus origin backend tanpa `/api` dan tanpa trailing slash.
- Preview deployment memakai origin berbeda; login di preview dapat ditolak CORS. Tambahkan origin preview secara terkontrol jika memang dibutuhkan.
- Jika frontend memakai custom domain, samakan `CORS_ORIGIN` di Railway.

## 5. Verifikasi End-to-End

- `/health` backend 200 dan database connected.
- Landing page, register, login, logout, dan halaman `/app/*`.
- Cookie session `HttpOnly`, `Secure`, `SameSite=Lax`; CSRF token cocok.
- Perhitungan SAW, alasan hasil, dan export.
- Admin dapat mengelola user, kriteria, dan audit log.
- Lupa password di production tidak mengembalikan token.
- Rate limit memakai IP pengguna, bukan IP proxy.
- Semua request memakai HTTPS.

## Rollback

- **Railway**: redeploy deployment terakhir yang sehat.
- **Vercel**: promote deployment sebelumnya.
- **Neon**: restore dari backup/branch sebelum perubahan besar.
- Migrasi database bersifat forward-only; buat backup sebelum migrasi destruktif.

## Troubleshooting

- **Health check 503**: cek `DATABASE_URL`, SSL Neon, dan apakah database sudah dimigrasi.
- **Login berhasil tetapi sesi hilang**: pastikan `/api` benar-benar melalui rewrite Vercel dan cookie tidak cross-site.
- **CORS 403**: samakan `CORS_ORIGIN` Railway dengan origin frontend.
- **Rate limit global**: sesuaikan `TRUST_PROXY` dengan jumlah hop proxy.
- **Build frontend tanpa rewrite**: pastikan `BACKEND_URL` diisi pada environment Vercel sebelum build.
- **SSL error Neon**: gunakan connection string resmi Neon dengan `sslmode=require`; jangan menonaktifkan verifikasi TLS.
