# Patch SMART-POND

Patch dibuat dari source `smart-pond.zip` yang dikirim pada 27 November 2026.

## Perubahan aktor
- `MANAGER` diganti menjadi `PENGELOLA`.
- `ADMIN` tetap terpisah.
- Satu persona PENGELOLA menggabungkan tugas U-1 dan U-2; akun tetap individual.
- Migration: `prisma/migrations/20261127010000_rename_manager_to_pengelola/migration.sql`.

## Perubahan utama
- FR-1: refresh monitoring berkala; evaluasi ambang kualitas air pada ingest IoT; alert transisi ambang dan notifikasi.
- FR-2: ambang dapat diatur Pengelola; jadwal tidak dieksekusi ketika kolam nonaktif; inbox dan detail notifikasi.
- FR-3: pemilihan jenis aktivitas, status ToDo/Sedang Dilakukan/Selesai, validasi Pengelola, pembaruan tindak lanjut.
- FR-4: filter tanggal, ringkasan dan total pengeluaran, konteks pengingat, aksi pembaruan.
- FR-5: role, akses, dan kebijakan password konsisten.
- FR-6: akses persediaan hanya Pengelola.
- FR-7: edit/toggle kolam, edit perangkat, tipe sensor/feeder, konfigurasi MQTT, enkripsi token, uji koneksi, dan sinkronisasi feeder ke daftar alat operasional.

## Batasan
ZIP sumber tidak memuat `package.json`, lockfile, `prisma.config.ts`, `.env.example`, atau `node_modules`. Build dan Prisma validation tidak dapat dijalankan pada paket ini. Jangan mengganti file konfigurasi lokal project asli dengan file kosong; pertahankan file tersebut ketika menggabungkan patch.

Lihat `AUDIT-REPORT.md` untuk daftar status dan fitur yang masih belum diimplementasikan.
