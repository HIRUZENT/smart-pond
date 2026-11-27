# Pembaruan FR-6 dan FR-7

## FR-7 - Konfigurasi Perangkat
- Menambahkan `deviceType`, `mqttTopic`, `mqttEndpoint`, dan `tokenCiphertext` pada `SensorDevice`.
- Menambahkan form konfigurasi perangkat mengikuti desain (Serial ID, Jenis Perangkat, Topic, Endpoint, Token ID).
- Token dienkripsi AES-256-GCM sebelum disimpan.
- Tombol Uji Koneksi mengirim MQTT CONNECT 3.1.1 dan memeriksa CONNACK broker.
- Firebase path lama tetap dipertahankan sebagai kompatibilitas. Jika dikosongkan, sistem membuat path legacy unik dari Serial ID.
- Status aktif aplikasi tetap terpisah dari hasil koneksi broker.
- Endpoint uji MQTT dibatasi ke host:port yang tercantum pada `MQTT_ALLOWED_ENDPOINTS`; koneksi ditolak jika allowlist belum dikonfigurasi.

## FR-6 - Detail Persediaan
- Menambahkan tombol Catat Barang Masuk.
- Pencatatan barang masuk menambah currentStock dan membuat InventoryMovement bertipe IN dalam satu transaksi.
- Default filter riwayat diubah menjadi Bulan Ini.
- Ringkasan stok, filter Masuk/Keluar, pencarian, ekspor CSV, dan tabel riwayat yang sudah ada dipertahankan.

## Langkah setelah mengganti source
1. Atur `DEVICE_TOKEN_ENCRYPTION_KEY` pada `.env` dengan secret acak minimal 32 karakter.
2. Atur `DEVICE_INGEST_API_KEY` bila endpoint HTTP ingest IoT digunakan.
3. Isi `MQTT_ALLOWED_ENDPOINTS` dengan endpoint broker yang memang dikelola aplikasi, misalnya `broker.example.com:8883`.
4. Jalankan `npx prisma generate`.
5. Jalankan `npx prisma migrate deploy` (atau `npx prisma migrate dev` untuk development).
6. Jalankan ulang aplikasi.

Catatan: Uji Koneksi MQTT dijalankan dari server Next.js ke broker yang telah di-allowlist, bukan dari browser. Broker harus menerima MQTT 3.1.1 dengan username = Serial ID dan password = Token ID. Sesuaikan ACL broker dengan konvensi tersebut. Untuk endpoint `:8883`, koneksi TLS digunakan; selain itu koneksi TCP MQTT biasa.
