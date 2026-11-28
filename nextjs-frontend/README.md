# SAWmoto Frontend

Frontend aplikasi Sistem Pendukung Keputusan pemilihan motor menggunakan metode SAW (Simple Additive Weighting). Dibangun dengan Next.js 16 dan TypeScript.

## Tech Stack

- **Next.js 16** - React framework dengan App Router
- **React 19** - UI library
- **TypeScript** - Type safety
- **ExcelJS** - Export XLSX
- **React Icons** - Icon library
- **Iconify** - Icon library

## Prerequisites

Pastikan sudah terinstall:

1. **Node.js** (v20.9 atau lebih baru)
   ```bash
   node --version
   ```

2. **npm** (biasanya sudah termasuk dengan Node.js)
   ```bash
   npm --version
   ```

3. **Backend API** sudah berjalan
   - Pastikan backend SAWmoto sudah running di `http://localhost:3000`
   - Lihat README backend untuk instalasi

## Instalasi

### 1. Clone Repository

```bash
git clone https://github.com/bastiandev9-dotcom/SAWmoto.git
cd SAWmoto/nextjs-frontend
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Setup Environment Variables

Salin environment contoh:

```bash
cp .env.example .env.local
```

Isi `.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:3000/api
```

Untuk production, ganti dengan URL backend yang sesuai:
```env
NEXT_PUBLIC_API_URL=https://your-backend-url.com/api
```

### 4. Jalankan Development Server

```bash
npm run dev
```

Aplikasi berjalan di: `http://localhost:3001` (atau port lain jika 3000 terpakai)

### 5. Build untuk Production

```bash
npm run build
npm start
```

## Fitur

### Halaman Utama (/public)
- Landing page publik
- Hero section dan penjelasan metode SAW
- CTA login/daftar untuk pengunjung, CTA aplikasi untuk user yang sudah login
- Root `/` diarahkan ke `/public`

### Area Aplikasi (wajib login)
- `/app/data`, `/app/hitung`, `/app/hasil`
- Akses langsung tanpa session diarahkan ke `/public/login?next=...`
- `proxy.ts` melakukan pengecekan awal cookie, `ProtectedGate` memvalidasi session lewat `/auth/me`
- `/app` diarahkan ke `/app/data`

### Data Motor (/app/data)
- Tabel data motor Honda
- Filter tipe, pencarian, dan sorting
- User dapat melihat dan menambah motor
- Admin dapat mengubah dan menghapus data
- Export data ke XLSX
- 17 motor katalog awal tersedia dari seed

### Kalkulator SAW (/app/hitung)
- Pengguna menentukan prioritas Harga, Tangki, dan CC lewat slider 1–10
- Bobot default `(5, 3, 4)` berasal dari jurnal dan dapat dikembalikan lewat tombol reset
- Penjelasan cost/benefit dan arti bobot ditampilkan di halaman
- Kalkulasi otomatis normalisasi dan ranking

### Hasil Ranking (/app/hasil)
- Podium dan ranking lengkap motor
- Filter tipe motor
- Modal detail perhitungan SAW

### Login, Registrasi, dan Setup
- `/public/login`: login untuk semua role (`admin`, `user`, `viewer`)
- `/public/register`: registrasi user biasa
- `/public/forgot-password`: minta token reset; di development token ditampilkan langsung
- `/public/reset-password`: reset password memakai token sekali pakai
- `/public/setup`: pembuatan admin pertama, hanya aktif jika belum ada admin
- Di production tanpa email, reset password memakai fallback admin-assisted
- Cookie session HTTP-only dan proteksi CSRF

### Tentang (/public/tentang)
- Informasi aplikasi
- Penjelasan metode SAW

## Project Structure

```
nextjs-frontend/
├── app/
│   ├── public/
│   │   ├── page.tsx
│   │   ├── login/page.tsx
│   │   ├── register/page.tsx
│   │   ├── forgot-password/page.tsx
│   │   ├── reset-password/page.tsx
│   │   ├── setup/page.tsx
│   │   └── tentang/page.tsx
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   ├── data/page.tsx
│   │   ├── hitung/page.tsx
│   │   └── hasil/page.tsx
│   ├── favicon.ico
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── AnimationScript.tsx
│   ├── AuthProvider.tsx
│   ├── AuthShell.tsx
│   ├── Footer.tsx
│   ├── ModalPortal.tsx
│   ├── Navbar.tsx
│   ├── ProtectedGate.tsx
│   ├── TableScroll.tsx
│   └── Toast.tsx
├── lib/
│   ├── api.ts
│   └── navigation.ts
├── proxy.ts
├── .env.example
├── next.config.ts
├── package.json
└── tsconfig.json
```

## API Integration

Frontend berkomunikasi dengan backend melalui endpoint:

- `POST /api/auth/register` - Registrasi user biasa
- `POST /api/auth/forgot-password` - Minta token reset password
- `POST /api/auth/reset-password` - Reset password dengan token
- `GET /api/auth/setup-status` - Cek ketersediaan setup admin pertama
- `POST /api/auth/setup-admin` - Buat admin pertama
- `POST /api/auth/login` - Login semua role
- `GET /api/auth/me` - Cek sesi aktif
- `POST /api/auth/logout` - Logout
- `GET /api/motors` - Ambil motor yang dapat diakses user, butuh login
- `POST /api/motors` - Tambah motor, butuh login + CSRF
- `PUT /api/motors/:id` - Update motor milik sendiri atau admin, butuh CSRF
- `DELETE /api/motors/:id` - Hapus motor milik sendiri atau admin, butuh CSRF
- `POST /api/motors/calculate/saw` - Hitung SAW ranking, butuh login
- `GET /api/kriteria` - Ambil semua kriteria, butuh login

Request frontend menggunakan `credentials: 'include'` agar cookie session dikirim.

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Jalankan development server |
| `npm run build` | Build untuk production |
| `npm start` | Jalankan production server |

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `NEXT_PUBLIC_API_URL` | URL backend API | `http://localhost:3000/api` |
