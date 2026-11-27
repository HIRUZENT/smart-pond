# SMART-POND — Fix Detail Kolam & Perangkat

## Penyebab
Halaman detail menggunakan `pond.members.length` dan `pond.members.map(...)`, tetapi query `prisma.pond.findUnique()` tidak mengambil relasi `members`.

## Perbaikan
1. Menambahkan `members` ke `include` Prisma, beserta data `user` yang ditampilkan.
2. Menambahkan fallback `const members = pond.members ?? []`.
3. Mengubah rendering daftar pengelola agar menggunakan `members`.

## Pemasangan
Salin file `app/(protected)/ponds/[id]/page.tsx` ke path yang sama di project dan replace file lama.

Kemudian jalankan dari root project:

```powershell
npx prisma generate
npx tsc --noEmit
npm run dev
```

`prisma generate` diperlukan agar Prisma Client lokal tersinkron dengan `prisma/schema.prisma`. Tidak ada perubahan schema atau migration database pada patch ini.
