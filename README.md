# LENTERA — Layanan Edukasi dan Literasi Terpadu

Aplikasi manajemen program literasi, pendaftaran peserta, presensi QR Code, reservasi fasilitas, pelaporan mitra, notifikasi real-time, serta analitik berbasis **React + Vite + Tailwind CSS + Supabase** yang siap di-deploy ke **Vercel**.

---

## Fitur Utama (4 Role Pengguna)

* **Admin:** Dashboard statistik aktual, manajemen pengguna & perubahan role aman, manajemen program CRUD, monitoring pendaftaran & kehadiran, manajemen reservasi, verifikasi laporan mitra, audit log aktivitas, rekap & AI Insight, ekspor CSV & cetak/PDF, serta pengaturan profil.
* **Petugas Layanan:** Dashboard operasional, manajemen program, antrean persetujuan/penolakan pendaftaran, **Scan QR Presensi** kamera & manual (anti check-in ganda), rekap kehadiran + ekspor CSV/PDF, pengelolaan reservasi, verifikasi laporan mitra, dan AI Insight.
* **Masyarakat:** Dashboard peserta, katalog & pendaftaran program literasi, riwayat pendaftaran & tiket **QR Code**, riwayat kehadiran, pengajuan reservasi layanan, **AI Assistant** berbasis FAQ & database aktual, notifikasi real-time, dan pengaturan profil.
* **Mitra Kolaborasi:** Dashboard mitra, daftar program terbuka, pengajuan reservasi fasilitas, pengiriman laporan kegiatan + **unggah dokumentasi ke Supabase Storage**, pemantauan status & catatan verifikasi laporan, serta pengaturan profil.

---

## Prasyarat

* Node.js 18+ dan npm
* Akun & Project Supabase

---

## Instalasi & Menjalankan Secara Lokal

1. Masuk ke folder project dan instal dependensi:
   ```bash
   cd C:\xampp\htdocs\lentara-new
   npm install
   ```

2. Salin `.env.example` menjadi `.env` dan isi kredensial Supabase Frontend (**jangan pernah menaruh `service_role` key di frontend**):
   ```env
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```

3. *(Opsional khusus development)* Untuk mengaktifkan tombol **Quick Login** di halaman `/login` saat mode dev (`import.meta.env.DEV === true`), buat file `.env.development.local` (otomatis diabaikan Git dan tidak masuk ke build produksi):
   ```env
   VITE_DEV_ADMIN_EMAIL=...
   VITE_DEV_ADMIN_PASSWORD=...
   VITE_DEV_PETUGAS_EMAIL=...
   VITE_DEV_PETUGAS_PASSWORD=...
   VITE_DEV_MITRA_EMAIL=...
   VITE_DEV_MITRA_PASSWORD=...
   VITE_DEV_MASYARAKAT_EMAIL=...
   VITE_DEV_MASYARAKAT_PASSWORD=...
   ```

4. Jalankan server development:
   ```bash
   npm run dev
   ```

---

## Konfigurasi Database & RLS Supabase

Jalankan skrip SQL berikut secara berurutan di **Supabase Dashboard → SQL Editor**:

1. **`supabase/auth_and_admin_setup.sql`**
   * Memastikan 4 role standar (`admin`, `petugas`, `masyarakat`, `mitra`) tersedia.
   * Memperbaiki fungsi trigger `handle_new_user()` agar registrasi publik otomatis membuat profil ber-role `masyarakat`.
   * Menambahkan fungsi aman `get_current_user_role()`, `get_current_user_role_id()`, `admin_update_user_role()`, serta kebijakan RLS `roles` dan `profiles` tanpa rekursi.
2. **`supabase/migrations/20261204_full_rls_and_storage.sql`**
   * Menyelaraskan kolom pendukung secara idempoten (`attendance`, `reservations`, `activity_reports`, `notifications`, `activity_logs`) tanpa menghapus data.
   * Mengaktifkan RLS per role di seluruh 9 tabel (`roles`, `profiles`, `programs`, `registrations`, `attendance`, `reservations`, `activity_reports`, `notifications`, `activity_logs`).
   * Menambahkan RPC aman `notify_user()` dan `notify_roles()`, mengaktifkan Realtime pada `notifications`, serta membuat Storage bucket `report-documentations` dan `avatars` beserta kebijakan aksesnya.

---

## Build Produksi & Deployment ke Vercel

1. Uji build produksi secara lokal:
   ```bash
   npm run build
   ```
   Pastikan folder `dist/` terbentuk tanpa error dan `.env` / `.env.development.local` tidak ikut ter-commit ke Git (sudah terdaftar di `.gitignore`).

2. **Deploy ke Vercel:**
   * Hubungkan repositori ke Vercel (atau import project folder ini).
   * Framework Preset: **Vite** (`vercel.json` sudah dikonfigurasi dengan SPA rewrite).
   * Tambahkan Environment Variables di Vercel Project Settings:
     * `VITE_SUPABASE_URL`
     * `VITE_SUPABASE_ANON_KEY`
   * Jangan menambahkan variabel `VITE_DEV_*` atau `service_role` key di Vercel. Fitur Quick Login otomatis nonaktif pada build produksi (`import.meta.env.DEV === false`).
