export const ROLE_META = {
  admin: {
    key: 'admin',
    displayName: 'Administrator',
    shortLabel: 'Admin',
    dashboardPath: '/admin/dashboard',
    description: 'Kendali tata kelola akun, peran pengguna, program literasi, dan audit sistem.',
    badgeText: 'Akses Administrator',
  },
  petugas: {
    key: 'petugas',
    displayName: 'Petugas Layanan',
    shortLabel: 'Petugas',
    dashboardPath: '/petugas/dashboard',
    description: 'Verifikasi pendaftaran, scan QR presensi, reservasi ruang, dan laporan mitra.',
    badgeText: 'Portal Petugas Layanan',
  },
  masyarakat: {
    key: 'masyarakat',
    displayName: 'Masyarakat Umum',
    shortLabel: 'Masyarakat',
    dashboardPath: '/masyarakat/dashboard',
    description: 'Jelajahi program literasi, daftar kegiatan, dan pantau QR presensi Anda.',
    badgeText: 'Portal Peserta Masyarakat',
  },
  mitra: {
    key: 'mitra',
    displayName: 'Mitra Kolaborasi',
    shortLabel: 'Mitra',
    dashboardPath: '/mitra/dashboard',
    description: 'Ajukan reservasi fasilitas, kelola kolaborasi, dan kirim laporan kegiatan.',
    badgeText: 'Kemitraan Komunitas & Lembaga',
  },
};

export const PORTAL_ROLE_CARDS = [
  {
    role: 'admin',
    label: 'Admin',
    description: 'Kelola program, pengguna & rekap',
    icon: 'shield-check',
  },
  {
    role: 'petugas',
    label: 'Petugas',
    description: 'Verifikasi, scan QR & laporan',
    icon: 'clipboard-check',
  },
  {
    role: 'masyarakat',
    label: 'Masyarakat',
    description: 'Katalog program, QR & AI Chat',
    icon: 'user',
  },
  {
    role: 'mitra',
    label: 'Mitra',
    description: 'Reservasi ruang & laporan mitra',
    icon: 'handshake',
  },
];

export const ROLE_MENUS = {
  admin: [
    { key: 'dashboard', label: 'Dashboard Admin', icon: 'layout-dashboard', to: '/admin/dashboard' },
    { key: 'users', label: 'Manajemen Pengguna', icon: 'users', to: '/admin/users' },
    { key: 'programs', label: 'Manajemen Program', icon: 'book-marked', to: '/admin/programs' },
    { key: 'registrations', label: 'Data Pendaftaran', icon: 'file-check-2', to: '/admin/registrations' },
    { key: 'reservations', label: 'Data Reservasi', icon: 'calendar-check', to: '/admin/reservations' },
    { key: 'reports', label: 'Monitoring Laporan', icon: 'file-text', to: '/admin/reports' },
    { key: 'logs', label: 'Audit Log & Aktivitas', icon: 'activity', to: '/admin/logs' },
    { key: 'recap', label: 'Rekap & AI Insight', icon: 'bar-chart-3', to: '/admin/recap' },
    { key: 'profile', label: 'Pengaturan Profil', icon: 'settings', to: '/admin/profile' },
  ],
  petugas: [
    { key: 'dashboard', label: 'Dashboard Petugas', icon: 'layout-dashboard', to: '/petugas/dashboard' },
    { key: 'programs', label: 'Manajemen Program', icon: 'book-marked', to: '/petugas/programs' },
    { key: 'registrations', label: 'Antrean Pendaftaran', icon: 'clipboard-check', to: '/petugas/registrations' },
    { key: 'scan-qr', label: 'Scan QR Presensi', icon: 'qr-code', to: '/petugas/scan-qr' },
    { key: 'attendance', label: 'Rekap Kehadiran', icon: 'clipboard-list', to: '/petugas/attendance' },
    { key: 'reservations', label: 'Antrean Reservasi', icon: 'calendar-check', to: '/petugas/reservations' },
    { key: 'reports', label: 'Verifikasi Laporan Mitra', icon: 'file-check', to: '/petugas/reports' },
    { key: 'ai-insight', label: 'AI Insight', icon: 'sparkles', to: '/petugas/ai-insight', badge: 'AI' },
    { key: 'profile', label: 'Pengaturan Profil', icon: 'settings', to: '/petugas/profile' },
  ],
  masyarakat: [
    { key: 'dashboard', label: 'Dashboard Saya', icon: 'layout-dashboard', to: '/masyarakat/dashboard' },
    { key: 'programs', label: 'Katalog Program', icon: 'book-open', to: '/masyarakat/programs' },
    { key: 'my-registrations', label: 'Riwayat Pendaftaran', icon: 'file-check-2', to: '/masyarakat/registrations' },
    { key: 'attendance', label: 'Riwayat Kehadiran', icon: 'clipboard-list', to: '/masyarakat/attendance' },
    { key: 'reservations', label: 'Reservasi Layanan', icon: 'calendar-check', to: '/masyarakat/reservations' },
    { key: 'ai-assistant', label: 'AI Assistant', icon: 'sparkles', to: '/masyarakat/ai-assistant', badge: 'AI' },
    { key: 'profile', label: 'Pengaturan Profil', icon: 'settings', to: '/masyarakat/profile' },
  ],
  mitra: [
    { key: 'dashboard', label: 'Dashboard Mitra', icon: 'layout-dashboard', to: '/mitra/dashboard' },
    { key: 'programs', label: 'Program Tersedia', icon: 'handshake', to: '/mitra/programs' },
    { key: 'reservations', label: 'Reservasi Fasilitas', icon: 'building-2', to: '/mitra/reservations' },
    { key: 'add-report', label: 'Ajukan Laporan', icon: 'file-plus', to: '/mitra/reports/new' },
    { key: 'reports', label: 'Riwayat & Status Laporan', icon: 'file-text', to: '/mitra/reports' },
    { key: 'profile', label: 'Pengaturan Profil', icon: 'settings', to: '/mitra/profile' },
  ],
};
