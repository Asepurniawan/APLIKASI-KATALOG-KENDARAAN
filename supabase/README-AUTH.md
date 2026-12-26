# Konfigurasi tanpa pembatasan email untuk pengembangan

Pengaturan email limit bersifat server-side di Supabase dan tidak dapat dinonaktifkan oleh kode Expo.

Untuk pengembangan:

1. Buka Supabase Dashboard.
2. Pilih **Authentication → Providers → Email**.
3. Nonaktifkan **Confirm email** agar akun dapat dibuat tanpa pengiriman email konfirmasi.
4. Simpan perubahan.

Untuk produksi:

- Gunakan SMTP kustom dengan penyedia email yang memiliki limit tinggi.
- Tetap aktifkan konfirmasi email untuk keamanan.
- Atur domain dan sender yang valid pada **Authentication → SMTP Settings**.

Jangan pernah menaruh `service_role key` di aplikasi Expo atau `.env` klien.

# Role admin dan user

Jalankan migrasi `20261221215000_add_admin_roles.sql` pada database Supabase
sebelum menggunakan panel admin. Migrasi ini membuat role default `user`,
sinkronisasi profil dari `auth.users`, serta kebijakan RLS untuk admin.

Untuk menjadikan satu akun sebagai admin, lakukan dari Supabase Dashboard SQL
Editor setelah akun tersebut sudah terdaftar:

```sql
update public.profiles
set role = 'admin'
where id = '<UUID AUTH.USER>';
```

Jangan gunakan form registrasi untuk menaikkan role. Tetapkan role admin
melalui proses administratif/server agar pengguna biasa tidak dapat
menaikkan role-nya sendiri.
