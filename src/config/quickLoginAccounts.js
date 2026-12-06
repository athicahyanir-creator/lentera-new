/**
 * Konfigurasi lokal akun simulasi untuk Quick Login (KHUSUS development).
 * Kredensial dibaca dari variabel lingkungan lokal (.env.development.local)
 * dan hanya dieksekusi ketika import.meta.env.DEV bernilai true.
 */
export function getQuickLoginAccounts() {
  if (!import.meta.env.DEV) {
    return [];
  }

  return [
    {
      role: 'admin',
      label: 'Admin',
      description: 'Masuk cepat ke Dashboard Admin',
      icon: 'shield-check',
      email: (import.meta.env.VITE_DEV_ADMIN_EMAIL || '').trim(),
      password: import.meta.env.VITE_DEV_ADMIN_PASSWORD || '',
      envPrefix: 'VITE_DEV_ADMIN',
    },
    {
      role: 'petugas',
      label: 'Petugas',
      description: 'Masuk cepat ke Dashboard Petugas',
      icon: 'clipboard-check',
      email: (import.meta.env.VITE_DEV_PETUGAS_EMAIL || '').trim(),
      password: import.meta.env.VITE_DEV_PETUGAS_PASSWORD || '',
      envPrefix: 'VITE_DEV_PETUGAS',
    },
    {
      role: 'mitra',
      label: 'Mitra',
      description: 'Masuk cepat ke Dashboard Mitra',
      icon: 'handshake',
      email: (import.meta.env.VITE_DEV_MITRA_EMAIL || '').trim(),
      password: import.meta.env.VITE_DEV_MITRA_PASSWORD || '',
      envPrefix: 'VITE_DEV_MITRA',
    },
    {
      role: 'masyarakat',
      label: 'Masyarakat',
      description: 'Masuk cepat ke Dashboard Masyarakat',
      icon: 'user',
      email: (import.meta.env.VITE_DEV_MASYARAKAT_EMAIL || '').trim(),
      password: import.meta.env.VITE_DEV_MASYARAKAT_PASSWORD || '',
      envPrefix: 'VITE_DEV_MASYARAKAT',
    },
  ];
}
