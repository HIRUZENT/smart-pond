# SMART-POND — FR-7 Manajemen Kolam & Perangkat

Patch ini dibuat berdasarkan source `smart-pond.zip` yang tersedia pada percakapan dan desain FR-7 yang dilampirkan. Fokusnya adalah dua halaman: daftar kolam dan konfigurasi kolam/perangkat.

## Cakupan tampilan

### 1. `/ponds` — Daftar Kolam
- Header "Daftar Kolam" dan tombol Tambah Kolam.
- Pencarian nama kolam, komoditas, atau kode.
- Filter jenis kolam dan status.
- Tabel: Kolam, Jumlah Perangkat Aktif, Status, Aksi.
- Status Aktif, Tidak Aktif, dan Draf.
- Pagination enam kolam per halaman.

### 2. `/ponds/[id]` — Konfigurasi Kolam & Perangkat
- Identitas kolam: Nama Kolam, Deskripsi, Status.
- Kode kolam ditampilkan sebagai informasi read-only; kode tidak diinput manual.
- Konfigurasi beberapa perangkat dalam satu kolam.
- Field perangkat: Identitas/Serial ID, Jenis Perangkat, Topic, Endpoint, Token ID.
- Tombol Uji Koneksi melakukan MQTT CONNECT/CONNACK ke broker.
- Toggle status kolam dan masing-masing perangkat.
- Tambah Perangkat.
- Simpan sebagai Draf dan Simpan Catatan Aktivitas.

## Struktur file patch

Salin file/folder patch ke root project `smart-pond`, pertahankan struktur folder, dan izinkan file yang sama ditimpa.

File utama:
- `app/(protected)/ponds/page.tsx`
- `components/ponds/pond-list.tsx`
- `app/(protected)/ponds/[id]/page.tsx`
- `components/ponds/pond-configuration-form.tsx`
- `app/(protected)/ponds/[id]/actions.ts`
- `components/ponds/pond-form.tsx`
- `app/(protected)/ponds/new/page.tsx`
- `app/(protected)/ponds/actions.ts`
- `prisma/schema.prisma`
- `prisma/migrations/20261127090000_pond_configuration_draft/migration.sql`

Beberapa query halaman monitoring, operasional, jadwal, dan endpoint IoT juga diperbarui agar kolam/perangkat berstatus draf tidak digunakan sebelum dipublikasikan.

## Perubahan database

Patch menambahkan:
- `Pond.description` untuk deskripsi kolam.
- `Pond.isDraft` untuk menyimpan konfigurasi kolam sebagai draf.
- `SensorDevice.isDraft` untuk menyimpan konfigurasi perangkat sebagai draf.

Jalankan dari root project:

```powershell
npx prisma migrate deploy
npx prisma generate
npx prisma validate
npx tsc --noEmit
npm run dev
```

Jangan hanya menjalankan `prisma generate` tanpa migration. Kolom baru harus tersedia di database terlebih dahulu.

## Enkripsi Token ID

Token perangkat disimpan dalam bentuk terenkripsi melalui utilitas `src/lib/mqtt-device.ts` yang sudah ada di project. Tambahkan secret stabil ke `.env`:

```env
DEVICE_TOKEN_ENCRYPTION_KEY=GANTI_DENGAN_SECRET_RANDOM_MINIMAL_32_KARAKTER
```

Buat secret acak 32 byte (64 karakter hex) melalui PowerShell:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Salin hasilnya ke `.env`. Jangan mengubah secret setelah token disimpan; token lama tidak dapat didekripsi jika key berubah.

## Perilaku tombol

- **Simpan sebagai Draf**: menyimpan identitas, deskripsi, status pilihan, dan konfigurasi perangkat dengan `isDraft=true`. Draf tidak ditampilkan di monitoring/operasional dan tidak dapat mengirim telemetri.
- **Simpan Catatan Aktivitas**: memublikasikan konfigurasi (`isDraft=false`) dan membuat catatan `OperationalActivity` tipe `OTHER` sebagai jejak perubahan konfigurasi.
- **Uji Koneksi**: melakukan MQTT CONNECT dan memeriksa CONNACK broker. Karena desain hanya menyediakan Serial ID dan Token ID (tanpa username MQTT terpisah), implementasi menggunakan Serial ID sebagai MQTT client ID sekaligus username, dan Token ID sebagai password. Uji ini membuktikan handshake broker, bukan uji publish/subscribe Topic.
- **Firebase path**: tidak ditampilkan di desain; sistem membangkitkannya dari kode kolam dan Serial ID agar field unik legacy `SensorDevice.firebasePath` tetap terisi.
- **Perangkat lama yang tidak dihapus dari form** tetap dipertahankan. Untuk menonaktifkan perangkat gunakan toggle Aktif/Nonaktif. Patch tidak menghapus pembacaan sensor historis.

## Hak akses

Halaman daftar, konfigurasi, penyimpanan, dan uji koneksi tetap dibatasi untuk role `ADMIN`, sesuai source project yang diaudit.

## Catatan verifikasi

Source disusun dengan mengacu pada schema dan utilitas dalam ZIP project. Patch ini belum dijalankan terhadap database lokal pengguna, sehingga migration, Prisma Client generation, TypeScript check, dan koneksi MQTT harus diverifikasi di mesin project setelah file dipasang. Jika broker memakai username MQTT berbeda dari Serial ID, skema UI perlu ditambah field Username MQTT sebelum koneksi bisa diuji dengan kredensial broker tersebut.
