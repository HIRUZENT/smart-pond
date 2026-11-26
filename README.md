# SMART-POND IF-6 — Penugasan Petugas atau Alat

Patch ini menambahkan katalog **alat operasional tambak** (IoT maupun non-IoT) dan mengintegrasikannya ke form `/operations/new`.

## Aturan
- Satu aktivitas hanya boleh memiliki satu penugasan: `assignedToId` (petugas) ATAU `assignedEquipmentId` (alat). Validasi dilakukan di server dan constraint database.
- Alat harus aktif dan terdaftar untuk kolam yang dipilih.
- Petugas harus aktif, ber-role MANAGER, dan menjadi anggota kolam.
- Draft boleh disimpan tanpa penugasan; SUBMITTED wajib memilih tepat satu.
- Untuk status selesai dengan alat sebagai penugasan, `performedAt` disimpan dan `performedById` tetap null karena pelaksananya bukan akun pengguna.

## File dalam patch
- `app/(protected)/operations/new/page.tsx`
- `components/operations/activity-entry-form.tsx`
- `app/(protected)/operations/actions.ts`
- `prisma/schema.prisma` (salinan schema dengan perubahan)
- `prisma/migrations/20261126000000_add_operational_equipment/migration.sql`

## Terapkan
1. Backup database dan `prisma/schema.prisma`.
2. Ganti file sesuai struktur folder proyek. Salin `prisma/if6-schema.prisma` menjadi `prisma/schema.prisma` atau terapkan perubahan schema secara manual.
3. Buat folder migration sesuai path di atas, lalu letakkan SQL migration.
4. Jalankan:
   ```bash
   npm run db:generate
   npm run db:migrate
   ```
   Jika script `db:migrate` meminta nama migrasi, gunakan `add_operational_equipment`.
5. Daftarkan alat melalui Prisma Studio atau halaman CRUD alat yang akan dibuat terpisah. Setiap alat wajib memiliki `pondId`, `code`, dan `name`; `category` opsional; `isActive=true`.
6. Jalankan ulang dev server.

## Contoh data alat (buat melalui Prisma Studio)
- code: `AF-001`, name: `Auto-Feeder 01`, category: `Auto Feeder`
- code: `AER-001`, name: `Aerator Cadangan 01`, category: `Aerator`
- code: `PMP-001`, name: `Pompa Air 01`, category: `Pompa`
- code: `GEN-001`, name: `Genset 01`, category: `Genset`

Gunakan `pondId` kolam tempat alat tersebut terdaftar. `code` harus unik dalam kolam yang sama.

## Catatan
Patch ini tidak membuat halaman CRUD katalog alat. Data alat perlu didaftarkan melalui Prisma Studio/seed sampai halaman pengelolaan alat dibuat. Server action tetap memvalidasi ulang pond dan status alat, sehingga nilai dari browser tidak dipercaya.
