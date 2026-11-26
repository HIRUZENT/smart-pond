# SMART-POND — Patch slicing FR-3 & FR-4

Paket ini berisi implementasi halaman operasional sesuai desain PDF FR-3/FR-4 (halaman 1):
- `/operations`: ringkasan/daftar aktivitas, pencarian, filter kolam/status/petugas, detail, pagination, dan ekspor CSV.
- `/operations/new`: form aktivitas, kolam, tanggal dan waktu, instruksi SOP, petugas, status penanganan, alokasi barang masuk/keluar, dan lampiran bukti.

## File yang disertakan
- `app/(protected)/operations/page.tsx`
- `app/(protected)/operations/new/page.tsx`
- `app/(protected)/operations/actions.ts`
- `components/operations/operations-overview.tsx`
- `components/operations/activity-entry-form.tsx`
- `components/operations/inventory-allocation-fields.tsx`
- `src/lib/activity-inventory.ts`
- `app/api/inventory-movements/[id]/receipt/route.ts`
- `lib/pond-access.ts`
- `lib/utils.ts`
- `components/ui/filter-select.tsx`

## Cara menerapkan
1. Backup project lokal.
2. Salin folder dan file dalam ZIP ini ke root project `smart-pond`, lalu izinkan replace hanya untuk file dengan path yang sama.
3. Jangan replace `prisma/schema.prisma` atau folder `prisma/migrations` dari paket lain. Paket patch ini memang tidak menyertakan keduanya untuk menghindari schema drift dan penghapusan kolom MQTT.
4. Schema Prisma yang digunakan harus memiliki field `receiptName`, `receiptMime`, dan `receiptData` pada model `InventoryMovement`. Schema yang dikirim pada percakapan ini sudah memiliki ketiganya.
5. Jika migration `add_inventory_movement_receipts` sudah sukses diterapkan pada database lokal, jangan jalankan migration yang sama lagi. Jalankan `npm run db:generate` untuk memperbarui Prisma Client.
6. Jalankan `npm run dev`.

## Pengujian
- Buka `/operations` untuk daftar aktivitas.
- Buka `/operations/new` untuk form pencatatan.
- Form mengambil semua kolam aktif; kolam tanpa petugas tetap muncul dan menampilkan `Belum ada petugas`.
- Pastikan server action tetap memvalidasi akses dan status aktivitas.
- Uji alokasi barang masuk/keluar dan upload lampiran pada lingkungan lokal.

## Catatan penting
- Paket ini adalah patch file aplikasi, bukan salinan penuh project dan bukan pengganti `.env`.
- Jangan menyetujui migration yang menghapus `deviceType`, `mqttEndpoint`, `mqttTopic`, atau `tokenCiphertext` dari `SensorDevice`. Kolom tersebut harus dipertahankan bila masih digunakan oleh integrasi MQTT.
- Build penuh harus dijalankan pada project lokal karena membutuhkan `.env`, database, dan Prisma Client dari lingkungan kamu.
