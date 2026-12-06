/**
 * Daftar akun demo resmi LENTERA untuk Quick Login berdasarkan role.
 *
 * Keamanan:
 * - Hanya menyimpan alamat email akun demo (tidak pernah menyimpan password).
 * - Autentikasi tetap dilakukan pengguna melalui form login dengan
 *   Supabase Auth (signInWithPassword) dan validasi tabel profiles & roles.
 */
export function getQuickLoginAccounts() {
  return [
    {
      role: 'admin',
      label: 'Admin',
      description: 'Kelola pengguna, program & audit',
      icon: 'shield-check',
      email: 'admin.simulasi@lentera.local',
    },
    {
      role: 'petugas',
      label: 'Petugas',
      description: 'Verifikasi, scan QR & layanan',
      icon: 'clipboard-check',
      email: 'petugas.simulasi@lentera.local',
    },
    {
      role: 'mitra',
      label: 'Mitra',
      description: 'Reservasi ruang & laporan mitra',
      icon: 'handshake',
      email: 'mitra.simulasi@lentera.local',
    },
    {
      role: 'masyarakat',
      label: 'Masyarakat',
      description: 'Katalog program, QR & AI Chat',
      icon: 'user',
      email: 'masyarakat.simulasi@lentera.local',
    },
  ];
}
