# Database SAWmoto

SAWmoto menggunakan **PostgreSQL 17 system service** di `localhost:5432`. Database ini terpisah dari database LMS meskipun berada di server PostgreSQL yang sama.

## Konfigurasi

| Item | Nilai |
|---|---|
| Host | `localhost` |
| Port | `5432` |
| Database utama | `sawmoto` |
| Database test | `sawmoto_test` |
| Role aplikasi | `sawmoto` |

Konfigurasi server PostgreSQL berada di luar repository:

- `C:\Program Files\PostgreSQL\17\data\postgresql.conf`
- `C:\Program Files\PostgreSQL\17\data\pg_hba.conf`

Jangan menyalin konfigurasi server ke repository. Yang disimpan di sini hanya dokumentasi, bootstrap SQL, dan backup.

## Menjalankan Service

```powershell
Start-Service postgresql-x64-17
```

Cek kesiapan:

```powershell
pg_isready -h localhost -p 5432
```

## Bootstrap Role dan Database

Jalankan sebagai superuser PostgreSQL:

```powershell
psql -h localhost -p 5432 -U postgres -d postgres `
  -v app_password="password-sawmoto" `
  -f database/init/01-create-role-database.sql
```

Script tersebut:

- membuat role `sawmoto` jika belum ada;
- membuat database `sawmoto` jika belum ada;
- membuat database `sawmoto_test` jika belum ada;
- tidak mengubah password role yang sudah ada.

Untuk mengganti password role yang sudah ada:

```sql
ALTER ROLE sawmoto PASSWORD 'password-baru';
```

## Konfigurasi Backend

`backend/.env`:

```env
DATABASE_URL=postgresql://sawmoto:password-sawmoto@localhost:5432/sawmoto
PGSSLMODE=disable
```

## Migrasi dan Seed

Dari folder `backend`:

```bash
npm run db:migrate
npm run db:seed
npm run auth:bootstrap-admin -- --username admin --password "password-admin-minimal-10"
```

## Database Test

```sql
CREATE DATABASE sawmoto_test OWNER sawmoto;
```

```powershell
$env:DATABASE_URL="postgresql://sawmoto:password-sawmoto@localhost:5432/sawmoto_test"
npm run db:migrate
$env:TEST_DATABASE_URL="postgresql://sawmoto:password-sawmoto@localhost:5432/sawmoto_test"
npm run test:integration
```

Integration test men-truncate tabel di database test. Jangan gunakan database `sawmoto` untuk test.

## Backup

```powershell
$env:PGPASSWORD="password-sawmoto"
pg_dump -h localhost -p 5432 -U sawmoto -d sawmoto `
  -Fc -f database/backups/sawmoto-$(Get-Date -Format yyyyMMdd-HHmmss).dump
```

## Restore

```powershell
$env:PGPASSWORD="password-sawmoto"
pg_restore -h localhost -p 5432 -U sawmoto -d sawmoto `
  --no-owner --no-privileges `
  database/backups/sawmoto-YYYYMMDD-HHmmss.dump
```

Folder `database/backups/` di-ignore Git. Jangan commit file dump atau password asli.
