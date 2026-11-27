# SMART-POND — Audit Implementasi & Hasil Patch

Tanggal audit: 27 November 2026  
Sumber: `smart-pond.zip`, `SMART-POND_Requirements (1).pdf`, dan dokumen desain FR-1 s.d. FR-7 yang dilampirkan dalam percakapan.

## 1. Acuan aktor final

Keputusan perubahan persona dari pemilik proyek diterapkan sebagai berikut:

| Role aplikasi | Persona requirements |
|---|---|
| `PENGELOLA` | Gabungan kebutuhan dan hak akses U-1 (Pengelola Tambak) serta U-2 (Petugas Operasional Tambak) |
| `ADMIN` | U-3 (Admin/Owner Aplikasi SMART-POND) |

U-2 lama tidak lagi menjadi role atau persona terpisah. Setiap individu tetap memiliki akun login sendiri agar pencatat, pelaksana, dan histori aktivitas dapat ditelusuri.

## 2. Ringkasan status audit

| Feature | UI/UX | Functional | Business logic | Data integrity | Status keseluruhan |
|---|---|---|---|---|---|
| FR-1 Monitoring kualitas air | Ringkasan, detail, histori dan tren tersedia; refresh otomatis ditambahkan | Ingest API, filter, periode dan grafik tersedia | Ambang aktif digunakan untuk status dan pemicu peringatan | Pembacaan disimpan dengan event ID opsional; batch diproses dalam transaksi | **Sesuai untuk alur inti; perlu konfirmasi aturan kejadian berulang** |
| FR-2 Pengingat pemeliharaan | Jadwal dan editor ambang tersedia; detail notifikasi ditambahkan | Scheduler dan notifikasi berjalan; alert kualitas air ditambahkan | Jadwal dan transisi kualitas air ditangani | Scheduler memakai compare-and-set; dedup key per event | **Perlu perbaikan / sebagian belum diimplementasikan** |
| FR-3 Pencatatan aktivitas | Pilihan jenis aktivitas dan tiga status tindak lanjut ditambahkan | Simpan aktivitas, draf, pengeluaran, mutasi stok, dan pembaruan tindak lanjut | Aktivitas rutin dan follow-up dipisahkan; pelaksana divalidasi sebagai PENGELOLA | Aktivitas, biaya, dan mutasi stok menggunakan transaksi | **Sesuai untuk alur pencatatan inti; pengelolaan ulang draf masih kurang** |
| FR-4 Monitoring operasional | Filter periode, ringkasan, detail konteks pengingat dan tautan pembaruan ditambahkan | Cari, filter, urut, paginasi, ekspor CSV, dan pembaruan follow-up | Ringkasan dan total biaya mengikuti filter yang dipilih | Histori tetap terlihat meskipun kolam dinonaktifkan | **Sesuai untuk monitoring inti; hasil eksekusi feeder belum ada** |
| FR-5 Manajemen akun | Daftar, form, edit, dan login tersedia | Login, logout, perubahan password, aktivasi/nonaktif akun tersedia | Hanya `ADMIN` mengelola akun; akun operasional menggunakan `PENGELOLA` | Password di-hash; sesi akun nonaktif dibatasi | **Sesuai untuk alur akun inti setelah migrasi role** |
| FR-6 Manajemen persediaan | Daftar, status stok, detail dan histori tersedia | Master barang dikelola dari persediaan; perubahan kuantitas melalui FR-3 | Satuan konsisten dan tidak dikonversi otomatis; stok tidak boleh negatif | Saldo dan ledger diperbarui melalui transaksi | **Sesuai untuk alur persediaan inti; alert stok minimum belum ada** |
| FR-7 Manajemen kolam dan perangkat | Daftar, detail, edit kolam, status, tipe perangkat, dan konfigurasi koneksi diperbaiki | Tambah/edit/nonaktif kolam dan perangkat; uji koneksi MQTT | Kolam nonaktif tidak menjalankan jadwal; feeder disediakan sebagai alat operasional | Histori dipertahankan; token MQTT disimpan terenkripsi | **Perlu perbaikan; eksekusi feeder dan takaran statik belum ada** |

## 3. Temuan kategori: Sesuai

Bagian berikut sudah tersedia atau telah diperbaiki dalam patch dan sesuai dengan alur inti requirements:

- **FR-1:** Dashboard pH, suhu, TDS; detail kolam; histori/tren; status tanpa menyimpulkan aman ketika ambang belum diatur; refresh tampilan berkala.
- **FR-3:** Pencatatan aktivitas rutin dan tindak lanjut, pihak terkait, waktu, status ToDo/Sedang Dilakukan/Selesai, hasil, biaya, serta pemasukan/pengeluaran barang.
- **FR-4:** Monitoring lintas kolam, filter periode, status, Pengelola, pencarian, ringkasan aktivitas, total pengeluaran, detail aktivitas dan konteks pengingat.
- **FR-5:** Pembagian akses `PENGELOLA` dan `ADMIN`, akun individual, login, logout, pengelolaan akun, dan kebijakan password minimal 12 karakter yang konsisten.
- **FR-6:** Master barang, satuan teks, batas minimum, saldo stok, histori pergerakan, dan pencatatan perubahan stok melalui aktivitas FR-3.
- **FR-7:** Identitas kolam, pembaruan kolam, status aktif/nonaktif, jenis sensor/feeder, identitas perangkat, konfigurasi MQTT, dan status perangkat yang dipisahkan dari waktu terakhir terhubung.

## 4. Temuan kategori: Perlu perbaikan

1. **Aturan kejadian berulang FR-2 belum ditetapkan dalam requirements.**  
   Requirements menyebut aturan pembentukan kejadian ulang pada kondisi menetap belum diputuskan. Patch saat ini memakai kebijakan sementara: alert dibuat saat transisi dari kondisi normal ke luar batas, tidak dibuat berulang selama kondisi tetap di luar batas, dan dapat dibuat lagi setelah pembacaan kembali normal lalu melanggar batas. Kebijakan ini perlu disetujui pemilik sistem sebelum dianggap final.

2. **Integrasi protokol perangkat perlu dikonfirmasi dengan tim alat.**  
   Form menyimpan endpoint, topic, token, dan menyediakan uji koneksi MQTT. Uji koneksi menggunakan serial ID sebagai username MQTT. Pemetaan kredensial tersebut adalah asumsi implementasi dan harus dicocokkan dengan broker/perangkat sebenarnya.

3. **Draf aktivitas belum memiliki alur buka-lanjutkan-edit yang lengkap.**  
   Tombol simpan draf tersedia, tetapi belum ada daftar draf dengan aksi melanjutkan atau mengedit draf yang tersimpan.

4. **Notifikasi belum memiliki pop-up/push delivery.**  
   Inbox, status baca/belum dibaca, detail notifikasi, dan badge jumlah belum dibaca tersedia. Push notification atau pop-up saat notifikasi baru tiba belum tersedia.

5. **Freshness sensor belum memiliki ambang stale yang ditetapkan.**  
   Waktu pembacaan terakhir ditampilkan dan tampilan di-refresh berkala, tetapi requirements belum menetapkan kapan data harus ditandai kedaluwarsa/stale. Karena itu patch tidak menetapkan ambang stale secara sepihak.

6. **Snapshot konteks jadwal belum lengkap.**  
   Alert menyimpan pesan dan referensi jadwal, tetapi detail interval/jadwal yang ditampilkan mengambil sebagian data jadwal terkini. Jika jadwal diubah, sebagian konteks historis belum sepenuhnya immutable.

## 5. Temuan kategori: Bug / Tidak sesuai — diperbaiki dalam patch

| Temuan awal | Perbaikan |
|---|---|
| Source code memakai role `MANAGER`, sedangkan keputusan persona meminta `PENGELOLA` | Enum Prisma, source code, generated enum, dan migration forward `MANAGER` → `PENGELOLA` |
| Dashboard dan jadwal membatasi Pengelola ke kolam yang memiliki relasi anggota | Pengelola dapat memantau dan mengelola pengingat untuk seluruh kolam aktif |
| Notifikasi jadwal bergantung pada `PondMember` yang tidak memiliki alur penugasan UI yang diwajibkan requirements | Notifikasi jadwal dikirim ke seluruh akun `PENGELOLA` aktif |
| Admin dapat membuka beberapa halaman operasional/persediaan yang bukan tanggung jawab Admin | Akses operasional, notifikasi, pengeluaran, persediaan dan receipt dibatasi ke `PENGELOLA` |
| Form aktivitas selalu mengirim tipe `FOLLOW_UP` | Form sekarang menyediakan jenis aktivitas rutin dan tindak lanjut |
| Status tindak lanjut hanya memiliki ToDo dan Selesai | Status `IN_PROGRESS` / Sedang Dilakukan ditambahkan pada form |
| Form aktivitas meminta keanggotaan kolam untuk memilih Pengelola | Pemilihan pihak terkait memakai akun `PENGELOLA` aktif, bukan role Petugas terpisah |
| FR-4 tidak menyediakan aksi pembaruan tindak lanjut | Route edit dan server action pembaruan tindak lanjut ditambahkan |
| Ambang kualitas air hanya dapat diubah dari area Admin | Pengaturan ambang dipindahkan ke area Pengelola pada Jadwal & Pengingat |
| Pembacaan IoT tidak mengevaluasi ambang untuk membuat alert kualitas air | Endpoint IoT sekarang mengevaluasi pembacaan terbaru terhadap ambang aktif dan membuat notifikasi |
| Scheduler dapat memproses jadwal milik kolam nonaktif | Scheduler melewati kolam nonaktif; detail jadwal ditandai tidak dapat dijalankan |
| Pond dan perangkat belum memiliki alur edit/status lengkap | Form edit identitas kolam, toggle kolam, edit konfigurasi perangkat, tipe sensor/feeder, dan toggle perangkat ditambahkan |
| Token MQTT belum terhubung ke form konfigurasi | Token dienkripsi sebelum disimpan; tersedia aksi uji koneksi |
| MQTT socket yang ditutup broker sebelum CONNACK dapat membuat promise menggantung | Event close sekarang menolak uji koneksi dengan pesan error |
| Kebijakan password pembuatan akun dan perubahan password berbeda | Perubahan password diselaraskan ke minimal 12 karakter |
| Upload receipt 5 MB berpotensi terpotong oleh batas default Server Actions 1 MB | Batas body Server Actions dinaikkan menjadi 6 MB |

## 6. Temuan kategori: Belum diimplementasikan

Fitur berikut belum dapat dinyatakan selesai dan masih memerlukan implementasi lanjutan:

1. **FR-2 pemicu stok minimum:** sistem belum membuat alert/notifikasi saat sisa barang mencapai atau di bawah batas minimum.
2. **FR-2 pilihan tindakan:** konfigurasi tindakan `manual`, `otomatis`, atau `keduanya` belum tersedia.
3. **FR-2 konfigurasi feeder:** pemilihan feeder, barang pakan, dan jumlah lemparan pada aturan pengingat belum tersedia.
4. **FR-2/FR-7 eksekusi feeder:** belum ada pengiriman perintah feeder melalui MQTT, konfirmasi jumlah lemparan berhasil, atau pencatatan error eksekusi.
5. **FR-7.7 takaran statik:** konfigurasi gram per lemparan dan sumber konfigurasi yang disepakati dengan tim alat belum ada.
6. **FR-4 hasil feeder:** ringkasan sumber otomatis tersedia pada model mutasi, tetapi target, takaran tetap, jumlah berhasil terkonfirmasi, dan error feeder belum dapat ditampilkan karena proses eksekusinya belum ada.
7. **Integrasi Firebase path:** field `firebasePath` disimpan dan ditampilkan, tetapi tidak ada consumer/listener di source code yang membaca path tersebut. Saat ini data sensor diterima melalui endpoint HTTP `/api/iot/readings`. Cara integrasi final perlu disepakati dengan tim perangkat.

## 7. File yang diubah dan ditambahkan

Patch mengubah 48 file dan menambahkan 3 file implementasi serta 3 dokumen audit/patch:

- `app/(protected)/operations/[id]/edit/page.tsx`
- `app/(protected)/notifications/[id]/page.tsx`
- `prisma/migrations/20261127010000_rename_manager_to_pengelola/migration.sql`
- `AUDIT-REPORT.md`
- `PATCH-NOTES.md`
- `CHANGED-FILES.md`

Perubahan lainnya tersebar di:
- autentikasi, role, sidebar, topbar, layout, dan permission;
- dashboard serta IoT ingestion;
- jadwal, ambang kualitas air, scheduler, dan notifikasi;
- pencatatan aktivitas dan monitoring operasional;
- persediaan dan receipt API;
- pengelolaan kolam/perangkat dan konfigurasi MQTT;
- generated Prisma enum dan schema.

## 8. Validasi teknis yang dapat dilakukan dari ZIP

- Transpilasi sintaks seluruh file `.ts`/`.tsx`: **0 diagnostic sintaks**.
- Pemeriksaan import lokal: tidak ditemukan import lokal yang benar-benar tidak terselesaikan; satu hasil yang muncul adalah contoh path di komentar file generated Prisma.
- Build Next.js, type-check penuh, test, `prisma validate`, dan migrasi database **belum dapat dijalankan** karena ZIP tidak menyertakan `package.json`, lockfile, `prisma.config.ts`, maupun dependency `node_modules`.

## 9. Langkah integrasi pada project asli

1. Backup project dan database terlebih dahulu.
2. Salin file patch ke lokasi yang sama pada project asli.
3. Pertahankan `package.json`, lockfile, `.env`, dan konfigurasi lokal yang tidak ada dalam ZIP.
4. Pastikan `DEVICE_TOKEN_ENCRYPTION_KEY` tersedia dan minimal 32 karakter sebelum menyimpan token MQTT.
5. Jalankan migration `20261127010000_rename_manager_to_pengelola` melalui alur Prisma project asli.
6. Jalankan Prisma Client generation setelah file konfigurasi/dependency project asli tersedia.
7. Jalankan build dan test pada project asli sebelum deployment.

**Catatan:** patch ini memperbaiki temuan yang dapat dipastikan dari source yang tersedia. Fitur stok minimum, tindakan otomatis feeder, takaran statik, dan push notification tetap ditandai belum diimplementasikan; tidak diklaim selesai.
