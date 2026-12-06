/**
 * Data pratinjau UI khusus Tahap 2 (sebelum integrasi Supabase di Tahap 3 & 4).
 * Setiap item ditandai isDemoPreview: true agar terpisah jelas dari data produksi.
 */

export const PREVIEW_PROGRAMS = [
  {
    id: 1,
    isDemoPreview: true,
    title: 'Kelas Literasi Digital untuk Pelajar & Guru',
    category: 'Literasi Digital',
    summary:
      'Pelatihan kecakapan digital, verifikasi informasi, dan pemanfaatan sumber belajar daring secara aman.',
    description:
      'Program contoh yang dirancang untuk membantu pelajar SMP/SMA dan tenaga pendidik di Bandar Lampung mengenali literasi media, etika digital, serta pemanfaatan katalog referensi daring secara produktif.',
    targetAudience: 'Pelajar & Tenaga Pendidik',
    scheduleDate: '10 Des 2026',
    scheduleTime: '09:00 - 11:30 WIB',
    location: 'Ruang Audio Visual',
    quota: 40,
    registeredCount: 28,
    status: 'published',
    isFeatured: true,
  },
  {
    id: 2,
    isDemoPreview: true,
    title: 'Klinik Menulis & Bedah Buku Komunitas',
    category: 'Literasi Baca-Tulis',
    summary:
      'Sesi mentoring penulisan esai populer, resensi buku, dan diskusi karya penulis lokal Lampung.',
    description:
      'Program kolaboratif antara pengelola layanan perpustakaan dan komunitas literasi daerah untuk menumbuhkan budaya baca sekaligus mendorong produktivitas karya tulis warga.',
    targetAudience: 'Mahasiswa & Komunitas Baca',
    scheduleDate: '14 Des 2026',
    scheduleTime: '13:30 - 16:00 WIB',
    location: 'Aula Literasi Terpadu',
    quota: 35,
    registeredCount: 21,
    status: 'published',
    isFeatured: true,
  },
  {
    id: 3,
    isDemoPreview: true,
    title: 'Pojok Baca Ramah Anak & Mendongeng',
    category: 'Literasi Anak',
    summary:
      'Kegiatan mendongeng interaktif, pengenalan buku bergambar, dan pendampingan orang tua.',
    description:
      'Program akhir pekan yang berfokus pada pembentukan minat baca sejak dini melalui sesi bercerita kreatif dan permainan edukatif bersama orang tua.',
    targetAudience: 'Anak Usia 5-10 Tahun & Orang Tua',
    scheduleDate: '19 Des 2026',
    scheduleTime: '09:30 - 11:00 WIB',
    location: 'Zona Anak Lantai 1',
    quota: 25,
    registeredCount: 19,
    status: 'published',
    isFeatured: true,
  },
  {
    id: 4,
    isDemoPreview: true,
    title: 'Workshop Pengarsipan Dokumen Komunitas',
    category: 'Kearsipan & Tata Kelola',
    summary:
      'Pengenalan tata kelola arsip sederhana dan digitalisasi dokumen kegiatan untuk organisasi masyarakat.',
    description:
      'Program untuk mendukung mitra komunitas, karang taruna, dan pengelola taman bacaan masyarakat dalam mendokumentasikan arsip kegiatan secara rapi dan mudah ditelusuri.',
    targetAudience: 'Mitra Komunitas & Pengelola TBM',
    scheduleDate: '22 Des 2026',
    scheduleTime: '10:00 - 12:30 WIB',
    location: 'Ruang Diskusi Mitra',
    quota: 30,
    registeredCount: 14,
    status: 'published',
    isFeatured: false,
  },
];

export const PREVIEW_NOTIFICATIONS = [
  {
    id: 'notif-1',
    isDemoPreview: true,
    title: 'Pendaftaran Disetujui',
    message: 'Tiket QR presensi untuk Kelas Literasi Digital sudah tersedia.',
    type: 'success',
    createdAt: '03/12/2026 09:15',
    isRead: false,
    to: '/masyarakat/registrations',
  },
  {
    id: 'notif-2',
    isDemoPreview: true,
    title: 'Reservasi Ruang Baru',
    message: 'Komunitas Baca Sai Bumi mengajukan reservasi Ruang Diskusi A.',
    type: 'info',
    createdAt: '03/12/2026 10:30',
    isRead: false,
    to: '/petugas/reservations',
  },
  {
    id: 'notif-3',
    isDemoPreview: true,
    title: 'Laporan Kegiatan Dikirim',
    message: 'Laporan Klinik Menulis Komunitas menunggu verifikasi petugas.',
    type: 'warning',
    createdAt: '02/12/2026 16:40',
    isRead: true,
    to: '/petugas/reports',
  },
];

export const PREVIEW_REGISTRATIONS = [
  {
    id: 'reg-1',
    isDemoPreview: true,
    code: 'REG-202612-0001',
    participantName: 'Peserta Demo Masyarakat',
    programTitle: 'Kelas Literasi Digital untuk Pelajar & Guru',
    scheduleDate: '10 Des 2026',
    location: 'Ruang Audio Visual',
    status: 'approved',
  },
  {
    id: 'reg-2',
    isDemoPreview: true,
    code: 'REG-202612-0002',
    participantName: 'Siti Rahmawati (Demo)',
    programTitle: 'Klinik Menulis & Bedah Buku Komunitas',
    scheduleDate: '14 Des 2026',
    location: 'Aula Literasi Terpadu',
    status: 'pending',
  },
  {
    id: 'reg-3',
    isDemoPreview: true,
    code: 'REG-202612-0003',
    participantName: 'Budi Santoso (Demo)',
    programTitle: 'Pojok Baca Ramah Anak & Mendongeng',
    scheduleDate: '19 Des 2026',
    location: 'Zona Anak Lantai 1',
    status: 'attended',
  },
];

export const PREVIEW_RESERVATIONS = [
  {
    id: 'rsv-1',
    isDemoPreview: true,
    code: 'RSV-202612-0001',
    facilityName: 'Ruang Diskusi Kolaborasi A',
    requester: 'Komunitas Baca Sai Bumi (Demo)',
    purpose: 'Rapat koordinasi bulan literasi komunitas',
    date: '12 Des 2026',
    timeRange: '10:00 - 12:00',
    participantsCount: 12,
    status: 'approved',
  },
  {
    id: 'rsv-2',
    isDemoPreview: true,
    code: 'RSV-202612-0002',
    facilityName: 'Aula Literasi Terpadu',
    requester: 'Forum TBM Bandar Lampung (Demo)',
    purpose: 'Pelatihan relawan mendongeng daerah',
    date: '18 Des 2026',
    timeRange: '13:00 - 15:30',
    participantsCount: 28,
    status: 'pending',
  },
];

export const PREVIEW_REPORTS = [
  {
    id: 'rep-1',
    isDemoPreview: true,
    programTitle: 'Klinik Menulis & Bedah Buku Komunitas',
    mitraName: 'Komunitas Baca Sai Bumi (Demo)',
    activityDate: '28 Nov 2026',
    totalAttendees: 32,
    status: 'approved',
    note: 'Dokumentasi dan daftar hadir lengkap.',
  },
  {
    id: 'rep-2',
    isDemoPreview: true,
    programTitle: 'Workshop Pengarsipan Dokumen Komunitas',
    mitraName: 'Forum TBM Bandar Lampung (Demo)',
    activityDate: '01 Des 2026',
    totalAttendees: 18,
    status: 'submitted',
    note: 'Menunggu verifikasi petugas layanan.',
  },
];

export const PREVIEW_ACTIVITY_LOGS = [
  {
    id: 'log-1',
    isDemoPreview: true,
    action: 'APPROVED_REGISTRATION',
    actor: 'Petugas Demo Layanan',
    entity: 'registration',
    description: 'Menyetujui pendaftaran REG-202612-0001 untuk Kelas Literasi Digital.',
    createdAt: '03 Des 2026, 09:15',
  },
  {
    id: 'log-2',
    isDemoPreview: true,
    action: 'SUBMIT_REPORT',
    actor: 'Komunitas Baca Sai Bumi (Demo)',
    entity: 'activity_report',
    description: 'Mengirim laporan kegiatan Workshop Pengarsipan Dokumen Komunitas.',
    createdAt: '02 Des 2026, 16:40',
  },
  {
    id: 'log-3',
    isDemoPreview: true,
    action: 'CREATE_PROGRAM',
    actor: 'Admin Demo LENTERA',
    entity: 'program',
    description: 'Mempublikasikan program Pojok Baca Ramah Anak & Mendongeng.',
    createdAt: '01 Des 2026, 11:05',
  },
];

export const PREVIEW_ROLE_DISTRIBUTION = [
  { roleName: 'admin', displayName: 'Administrator', count: 1 },
  { roleName: 'petugas', displayName: 'Petugas Layanan', count: 2 },
  { roleName: 'masyarakat', displayName: 'Masyarakat Umum', count: 18 },
  { roleName: 'mitra', displayName: 'Mitra Kolaborasi', count: 5 },
];
