# SMART-POND — CONSISTENT INTEGRATION PATCH

Paket ini menggabungkan baseline `smart-pond-audit-fixed` dengan implementasi FR-2 terbaru
(form IF-3 tanpa dropdown Jenis Pemicu) dan file FR-7 khusus Manajemen Kolam & Perangkat.

## Prinsip integrasi

- `prisma/schema.prisma` dari baseline audit-fixed adalah sumber kebenaran untuk enum role:
  `ADMIN` dan `PENGELOLA`.
- File FR-7 yang lama/bertumpang tindih untuk `dashboard/page.tsx`,
  `operations/*`, `schedules/*`, dan `app/api/iot/readings/route.ts` TIDAK ditimpa.
- File FR-7 `ponds/actions.ts` dinormalisasi dari `MANAGER` menjadi `PENGELOLA`.
- FR-2 memakai `triggerMode`, `triggerConfig`, `procedureNote`, `performerName`,
  `iterationCount`, dan `ScheduleInventoryAllocation`.
- Alokasi barang dalam jadwal adalah rencana, bukan mutasi stok aktual.
- Tidak ada `Jenis pemicu` di UI; mode diset internal ke `SENSOR`.

## Isi patch

Patch mempertahankan semua file baseline, lalu menerapkan:
- FR-2: `schedules/actions.ts`, `schedules/new/page.tsx`,
  `schedules/new/schedule-design-form.tsx`, dan migration FR-2.
- FR-7: file pond list, pond form, konfigurasi perangkat, page, dan server actions.
- Schema gabungan: role baseline + kolom draf FR-7 + model/field FR-2.
- Migration FR-7 terpisah setelah migration FR-2.

## Pemasangan

1. Backup project dan database.
2. Ekstrak isi ZIP ke root project. File baseline di paket ini adalah baseline
   `smart-pond-audit-fixed`; file yang sama akan ditimpa oleh versi integrasi.
3. Jangan menimpa `.env`, `package.json`, `package-lock.json`, atau `prisma7.config.ts`
   dengan file dari ZIP ini (paket ini tidak membawa file-file tersebut).
4. Pastikan `prisma/schema.prisma` hasil akhir hanya memiliki:
   `enum UserRole { ADMIN PENGELOLA }`.
5. Jalankan pemeriksaan schema:

```powershell
npx prisma validate
```

## PENTING — migration FR-2 yang sebelumnya FAILED

Database pengguna sudah melaporkan migration
`20261127010000_add_schedule_trigger_and_allocations` berstatus FAILED.
Karena MySQL dapat menerapkan sebagian DDL sebelum migration gagal, JANGAN langsung
menjalankan `migrate resolve --rolled-back`, jangan menghapus migration history,
dan jangan menjalankan `migrate reset`.

Sebelum memperbaiki status migration, periksa kondisi aktual:

```sql
SHOW COLUMNS FROM `MaintenanceSchedule`;
SHOW TABLES LIKE 'ScheduleInventoryAllocation';
SHOW COLUMNS FROM `Pond`;
SHOW COLUMNS FROM `SensorDevice`;

SELECT migration_name, started_at, finished_at, rolled_back_at, logs
FROM `_prisma_migrations`
WHERE migration_name IN (
  '20261127010000_add_schedule_trigger_and_allocations',
  '20261127090000_pond_configuration_draft'
);
```

Bandingkan hasilnya dengan kolom/tabel yang didefinisikan migration SQL dalam ZIP.
- Jika tidak ada perubahan DDL dari FR-2 yang tertinggal, tandai migration gagal sebagai rolled back:
  `npx prisma migrate resolve --rolled-back 20261127010000_add_schedule_trigger_and_allocations`
  lalu jalankan `npx prisma migrate deploy`.
- Jika semua DDL FR-2 sudah berhasil terbentuk meskipun migration tercatat failed,
  jangan jalankan SQL migration itu ulang. Setelah verifikasi setiap kolom, tabel,
  index, dan foreign key, tandai sebagai applied:
  `npx prisma migrate resolve --applied 20261127010000_add_schedule_trigger_and_allocations`
  lalu jalankan `npx prisma migrate deploy`.
- Jika hanya sebagian DDL terbentuk, lengkapi/hapus hanya objek yang terbukti parsial
  setelah backup, lalu pilih `--rolled-back` dan deploy ulang. Jangan menebak status.

## Pemeriksaan setelah migration

```powershell
npx prisma generate
npx prisma validate
npx tsc --noEmit
npm run dev
```

Jika TypeScript masih error, kirim output lengkapnya. Jangan menambahkan enum `MANAGER`
atau mengganti role `PENGELOLA` kembali.
