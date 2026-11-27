# FR-2 Design Slicing

Berdasarkan dua gambar desain yang diberikan:
1. IF-4 Detail Pengingat Pemeliharaan [Data Active] — daftar aturan dan ambang batas, filter, tabel, toggle aktif, detail, hapus, pagination.
2. IF-3 Pengaturan Pengingat Pemeliharaan — nama, kolam, grup kondisi sensor/IoT, AND/OR indikator, AND/OR antar grup, SOP, pelaksana, iterasi, alokasi barang, tombol simpan.

## Pasang
1. Tambahkan field pada `schema.prisma` sesuai `prisma/schema.prisma.patch`.
2. Tambahkan relasi `schedulesAssigned` ke model `User`.
3. Terapkan SQL migration.
4. Salin empat file `.tsx/.ts` sesuai path.
5. `npx prisma validate`
6. `npx prisma migrate deploy`
7. `npm run db:generate`

## Catatan integrasi penting
- Project existing memiliki `MaintenanceSchedule.nextRunAt DateTime` non-null. Untuk mode sensor-only/stock-only, action menyimpan waktu pembuatan sebagai nilai teknis. Karena itu worker `processDueMaintenanceSchedules` WAJIB hanya memproses `scheduleMode` SCHEDULE atau COMBINED; jangan memproses SENSOR/STOCK sebagai jadwal waktu.
- `conditionGroups` baru menyimpan aturan. Evaluator sensor/feeder yang membaca telemetry dan membuat Alert/Notification masih perlu disambungkan ke sumber IoT yang sesungguhnya.
- `inventoryPlan` adalah rencana pemakaian/pemasukan; tidak mengubah currentStock saat pengingat disimpan. Mutasi stok dilakukan pada pencatatan aktivitas FR-3.
- UI menampilkan akun PENGELOLA sebagai pelaksana; tidak ada role Petugas tersendiri.
- Tombol detail mengarah ke halaman `/schedules/[id]` existing. Halaman detail lama hanya mengedit field jadwal dasar; untuk mengedit semua JSON FR-2, detail page perlu dikembangkan berikutnya.
- Screenshot list menampilkan filter petugas, tetapi requirements terbaru menyatukan Petugas Operasional ke PENGELOLA. Karena itu filter tersebut tidak dibuat sebagai filter role terpisah.
