# FR-2 Slicing Implementation

## Acuan desain
Dokumen `FR-2 Pengingat Pemeliharaan Kolam.pdf`, halaman 1:
- Daftar aturan dan ambang batas seluruh kolam.
- Tombol Tambah Pengingat.
- Form 3 tahap: informasi dasar, konfigurasi trigger, tindakan/SOP dan alokasi barang.
- Inbox notifikasi serta detail pengingat.

## File yang disediakan
- `prisma/schema.prisma.patch`: field dan relasi yang harus ditambahkan ke schema existing.
- `prisma/migrations/20261127020000_fr2_rule_configuration/migration.sql`: migration MariaDB.
- `app/(protected)/schedules/fr2-types.ts`: tipe kondisi dan evaluator operator.
- `app/(protected)/schedules/fr2-create-form.tsx`: form 3 tahap.
- `app/(protected)/schedules/fr2-actions.ts`: validasi server dan penyimpanan.
- `app/(protected)/schedules/new/page.tsx`: server page yang mengambil kolam, barang, dan akun pengelola.

## Integrasi
1. Tambahkan `schedulesAssigned MaintenanceSchedule[] @relation("ScheduleAssignee")` pada model User.
2. Tambahkan field yang dijelaskan di `prisma/schema.prisma.patch` pada MaintenanceSchedule.
3. Salin migration SQL ke folder migration project.
4. Ganti file `app/(protected)/schedules/new/page.tsx`.
5. Tambahkan tiga file `fr2-*` pada folder schedules.
6. Jalankan `npx prisma migrate deploy`, lalu `npm run db:generate`.
7. Uji create reminder menggunakan akun PENGELOLA.

## Batasan yang perlu diketahui
- `conditionGroups` dan `inventoryPlan` disimpan sebagai JSON yang tervalidasi di server.
- Form mengonfigurasi trigger; trigger sensor/stok belum otomatis menghasilkan alert hanya karena form disimpan.
- Scheduler sensor/stok perlu worker yang membaca telemetry terkini dan mengevaluasi kondisi berdasarkan operator AND/OR, lalu membuat Alert dan Notification secara deduplicated.
- Data sisa hopper feeder harus tersedia dari telemetry perangkat. PDF memberi contoh ambang 2.5 kg pada kapasitas 25 kg, tetapi tidak mendefinisikan kontrak payload IoT.
- Alokasi IN/OUT adalah rencana. Stok aktual tidak boleh berubah saat membuat pengingat. Mutasi harus dilakukan ketika aktivitas operasional diselesaikan dan dicatat.
- Push notification memerlukan konfigurasi FCM/service worker dan izin browser; inbox database tidak sama dengan push notification.
