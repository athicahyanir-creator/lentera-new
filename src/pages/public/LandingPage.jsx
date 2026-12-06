import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  BarChart3,
  BookOpen,
  Bot,
  Briefcase,
  Building2,
  Calendar,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Compass,
  Database,
  Eye,
  FileCheck2,
  Handshake,
  Info,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  Mail,
  MapPin,
  Send,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Target,
  User,
  Users,
} from 'lucide-react';
import { PREVIEW_PROGRAMS } from '../../data/previewData';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';
import { ROLE_META } from '../../config/navigation';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { formatDateId } from '../../services/lenteraService';

const AI_PREVIEW_PROMPTS = [
  {
    key: 'rekomendasi',
    label: 'Rekomendasi program pelajar',
    response:
      'Pratinjau AI Assistant: Berdasarkan minat pelajar dan tenaga pendidik, program yang sesuai adalah "Kelas Literasi Digital untuk Pelajar & Guru" serta "Klinik Menulis & Bedah Buku Komunitas". Pada Tahap 3–4, asisten membaca jadwal dan kuota langsung dari Supabase.',
  },
  {
    key: 'reservasi',
    label: 'Cara reservasi ruang',
    response:
      'Pratinjau AI Assistant: Mitra kolaborasi dapat mengajukan reservasi Ruang Diskusi atau Aula Literasi melalui menu Reservasi Fasilitas di Dashboard Mitra, lalu Petugas Layanan meninjau dan menyetujui jadwal.',
  },
  {
    key: 'mitra',
    label: 'Syarat kemitraan TBM',
    response:
      'Pratinjau AI Assistant: Taman Bacaan Masyarakat (TBM), sekolah, dan komunitas literasi dapat mendaftar sebagai Mitra untuk meminjam fasilitas kegiatan serta mengirim laporan kegiatan beserta dokumentasi.',
  },
];

export default function LandingPage() {
  const [programs, setPrograms] = useState(PREVIEW_PROGRAMS);
  const [usingLivePrograms, setUsingLivePrograms] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [detailProgram, setDetailProgram] = useState(null);
  const [activePromptKey, setActivePromptKey] = useState('rekomendasi');
  const [contactForm, setContactForm] = useState({ name: '', email: '', message: '' });
  const [contactFeedback, setContactFeedback] = useState(null);
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    async function loadPublicPrograms() {
      try {
        const { data, error } = await supabase
          .from('programs')
          .select('id, title, description, category, location, start_date, end_date, quota, status')
          .in('status', ['published', 'ongoing'])
          .order('start_date', { ascending: true })
          .limit(6);

        if (!error && data && data.length > 0 && active) {
          setPrograms(
            data.map((p) => ({
              id: p.id,
              isDemoPreview: false,
              title: p.title,
              category: p.category || 'Literasi',
              summary:
                (p.description || '').length > 140
                  ? `${p.description.slice(0, 137)}...`
                  : p.description || 'Program literasi terpadu LENTERA.',
              description: p.description || '',
              targetAudience: 'Masyarakat & Pelajar',
              scheduleDate: formatDateId(p.start_date),
              scheduleTime: p.end_date && p.end_date !== p.start_date ? `s/d ${formatDateId(p.end_date)}` : 'Sesuai Jadwal',
              location: p.location || 'Bandar Lampung',
              quota: p.quota ?? 30,
              status: p.status,
              isFeatured: p.status === 'published',
            }))
          );
          setUsingLivePrograms(true);
        }
      } catch {
        // Pertahankan fallback lokal jika koneksi publik belum tersedia
      }
    }
    loadPublicPrograms();
    return () => {
      active = false;
    };
  }, []);

  const categories = useMemo(
    () => Array.from(new Set(programs.map((p) => p.category))),
    [programs]
  );

  const filteredPrograms = useMemo(() => {
    if (selectedCategory === 'all') return programs;
    return programs.filter((p) => p.category === selectedCategory);
  }, [programs, selectedCategory]);

  const activePrompt = AI_PREVIEW_PROMPTS.find((item) => item.key === activePromptKey);

  const handleOpenRolePortal = (role) => {
    if (user?.role) {
      navigate(ROLE_META[user.role]?.dashboardPath || '/login');
      return;
    }
    navigate('/login');
  };

  const handleContactSubmit = (e) => {
    e.preventDefault();
    if (!contactForm.name.trim() || !contactForm.email.trim() || !contactForm.message.trim()) {
      setContactFeedback({
        type: 'error',
        text: 'Mohon lengkapi nama/instansi, email, dan pesan Anda terlebih dahulu.',
      });
      return;
    }
    setContactFeedback({
      type: 'success',
      text: 'Terima kasih! Pesan pratinjau berhasil divalidasi (pengiriman ke database diaktifkan pada tahap integrasi).',
    });
    setContactForm({ name: '', email: '', message: '' });
  };

  return (
    <main>
      {/* Hero Section */}
      <section id="beranda" className="bg-lentera-hero text-white py-16 lg:py-20 relative overflow-hidden">
        <div className="max-w-6xl mx-auto px-5 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-teal-500/15 border border-teal-400/35 text-teal-100 text-xs font-semibold mb-5">
              <Sparkles className="w-3.5 h-3.5 text-teal-400" />
              <span>Inisiatif Platform Literasi • Bandar Lampung</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-extrabold text-white tracking-tight leading-[1.15] mb-5">
              Kelola Program Literasi &amp; Layanan Perpustakaan dalam Satu{' '}
              <span className="text-teal-400">Platform Terpadu</span>
            </h1>

            <p className="text-base sm:text-lg text-slate-300 leading-relaxed mb-7 max-w-2xl">
              <strong className="text-white">LENTERA</strong> (Layanan Edukasi dan Literasi Terpadu)
              adalah platform manajemen program literasi, pendaftaran peserta, presensi QR, reservasi
              fasilitas, dan pelaporan kegiatan mitra yang dirancang untuk mendukung calon mitra
              Dinas Perpustakaan dan Kearsipan Kota Bandar Lampung.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 mb-6">
              <a
                href="#program"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold shadow-lg shadow-teal-950/30 transition-all"
              >
                <span>Jelajahi Program</span>
                <ArrowRight className="w-4 h-4" />
              </a>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white text-sm font-semibold transition-all"
              >
                <Layers className="w-4 h-4 text-teal-300" />
                <span>Masuk / Coba Demo</span>
              </Link>
            </div>

            <div className="inline-flex items-start gap-2.5 text-xs text-slate-300 bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5">
              <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
              <span>
                Catatan: LENTERA berstatus platform pengembangan dan bukan portal resmi DISPUSIP
                Kota Bandar Lampung.
              </span>
            </div>
          </div>

          {/* Pratinjau Modern SaaS Dashboard */}
          <div className="lg:col-span-5">
            <div
              aria-label="Ilustrasi Antarmuka Dashboard LENTERA"
              className="rounded-2xl bg-white text-slate-800 shadow-elevated border border-white/15 overflow-hidden"
            >
              <div className="bg-navy-950 px-4 py-3 flex items-center justify-between border-b border-white/10">
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                </div>
                <span className="text-[11px] font-medium text-slate-300">
                  Pratinjau SaaS Dashboard • Data Contoh
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12">
                <div
                  aria-hidden="true"
                  className="sm:col-span-4 bg-navy-900 text-slate-200 p-3 flex sm:flex-col gap-1.5 overflow-x-auto"
                >
                  <div className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-teal-500/20 text-white text-xs font-semibold whitespace-nowrap">
                    <LayoutDashboard className="w-3.5 h-3.5 text-teal-400" />
                    <span>Ringkasan</span>
                  </div>
                  <div className="flex items-center gap-2 px-2.5 py-2 rounded-lg text-slate-300 text-xs whitespace-nowrap">
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Program</span>
                  </div>
                  <div className="flex items-center gap-2 px-2.5 py-2 rounded-lg text-slate-300 text-xs whitespace-nowrap">
                    <CalendarCheck className="w-3.5 h-3.5" />
                    <span>Reservasi</span>
                  </div>
                  <div className="flex items-center gap-2 px-2.5 py-2 rounded-lg text-slate-300 text-xs whitespace-nowrap">
                    <Users className="w-3.5 h-3.5" />
                    <span>Mitra</span>
                  </div>
                  <div className="flex items-center gap-2 px-2.5 py-2 rounded-lg text-slate-300 text-xs whitespace-nowrap">
                    <Sparkles className="w-3.5 h-3.5 text-teal-300" />
                    <span>AI Assistant</span>
                  </div>
                </div>

                <div className="sm:col-span-8 p-4 bg-slate-50 space-y-3.5">
                  <div className="grid grid-cols-3 gap-2">
                    <div className="bg-white border border-slate-200 rounded-xl p-2.5">
                      <span className="block text-[10px] text-slate-500">Program Aktif</span>
                      <span className="font-display text-lg font-extrabold text-navy-900">
                        {programs.length}
                      </span>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl p-2.5">
                      <span className="block text-[10px] text-slate-500">Peran Sistem</span>
                      <span className="font-display text-lg font-extrabold text-navy-900">4</span>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl p-2.5">
                      <span className="block text-[10px] text-slate-500">Cloud DB</span>
                      <span className="font-display text-sm font-extrabold text-teal-600 mt-1 block">
                        Supabase
                      </span>
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-3">
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span className="text-xs font-bold text-navy-900">
                        {usingLivePrograms ? 'Agenda Program Aktif' : 'Agenda Program Contoh'}
                      </span>
                      <StatusBadge status="teal" label={usingLivePrograms ? 'Live DB' : 'Pratinjau'} />
                    </div>
                    <div className="space-y-2">
                      {programs.slice(0, 3).map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 py-1.5 border-t border-slate-100 first:border-t-0 first:pt-0 text-xs"
                        >
                          <span className="font-medium text-slate-700 truncate">{item.title}</span>
                          <StatusBadge status="navy" label={item.category} />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section Tentang LENTERA */}
      <section id="tentang" className="py-20 bg-slate-50">
        <div className="max-w-6xl mx-auto px-5">
          <div className="max-w-2xl mx-auto text-center mb-12">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-teal-50 border border-teal-100 text-teal-700 text-xs font-semibold mb-3">
              <Compass className="w-3.5 h-3.5" />
              <span>Tentang LENTERA</span>
            </div>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-navy-900 tracking-tight mb-3">
              Fondasi Digital untuk Ekosistem Literasi yang Terstruktur
            </h2>
            <p className="text-slate-600 text-base">
              Dirancang agar pengelola, petugas layanan, masyarakat, dan mitra komunitas dapat
              berkoordinasi secara transparan dan terdokumentasi.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-14">
            <div className="bg-white border border-slate-200 rounded-2xl p-7 shadow-sm flex flex-col justify-between">
              <div>
                <h3 className="text-xl font-bold text-navy-900 mb-3">Mengapa LENTERA Dibangun?</h3>
                <p className="text-slate-600 text-sm leading-relaxed mb-3">
                  Kegiatan literasi dan layanan perpustakaan daerah melibatkan beragam pemangku
                  kepentingan—mulai dari penyelenggara program, petugas verifikasi, peserta
                  masyarakat, hingga komunitas baca dan sekolah mitra.
                </p>
                <p className="text-slate-600 text-sm leading-relaxed mb-5">
                  LENTERA menyatukan katalog program, pendaftaran peserta, tiket QR presensi,
                  pengajuan reservasi ruang diskusi, pelaporan mitra, dan jejak aktivitas dalam satu
                  platform modern berbasis React dan Supabase.
                </p>
              </div>
              <div className="flex items-start gap-3 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs leading-relaxed">
                <Info className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Platform ini disiapkan sebagai demonstrasi solusi digital untuk calon mitra Dinas
                  Perpustakaan dan Kearsipan Kota Bandar Lampung, bukan portal resmi instansi.
                </span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-7 shadow-sm">
              <h3 className="text-xl font-bold text-navy-900 mb-2">
                Empat Peran Utama Terintegrasi
              </h3>
              <p className="text-slate-600 text-sm mb-4">
                Klik peran di bawah untuk langsung melihat pratinjau dashboard masing-masing role:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <button
                  type="button"
                  onClick={() => handleOpenRolePortal('admin')}
                  className="text-left p-4 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-teal-50/60 hover:border-teal-500 transition-all group"
                >
                  <h4 className="flex items-center gap-2 text-sm font-bold text-navy-900 mb-1">
                    <ShieldCheck className="w-4 h-4 text-teal-600" />
                    <span>Admin</span>
                  </h4>
                  <p className="text-xs text-slate-600 m-0">
                    Mengelola master program, pengguna, peran, rekap laporan, dan log aktivitas.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenRolePortal('petugas')}
                  className="text-left p-4 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-teal-50/60 hover:border-teal-500 transition-all group"
                >
                  <h4 className="flex items-center gap-2 text-sm font-bold text-navy-900 mb-1">
                    <ClipboardCheck className="w-4 h-4 text-teal-600" />
                    <span>Petugas</span>
                  </h4>
                  <p className="text-xs text-slate-600 m-0">
                    Memverifikasi pendaftaran, scan QR presensi, reservasi ruang, &amp; laporan mitra.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenRolePortal('masyarakat')}
                  className="text-left p-4 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-teal-50/60 hover:border-teal-500 transition-all group"
                >
                  <h4 className="flex items-center gap-2 text-sm font-bold text-navy-900 mb-1">
                    <User className="w-4 h-4 text-teal-600" />
                    <span>Masyarakat</span>
                  </h4>
                  <p className="text-xs text-slate-600 m-0">
                    Menjelajahi katalog program, mendaftar, melihat QR presensi, &amp; AI Assistant.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenRolePortal('mitra')}
                  className="text-left p-4 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-teal-50/60 hover:border-teal-500 transition-all group"
                >
                  <h4 className="flex items-center gap-2 text-sm font-bold text-navy-900 mb-1">
                    <Handshake className="w-4 h-4 text-teal-600" />
                    <span>Mitra</span>
                  </h4>
                  <p className="text-xs text-slate-600 m-0">
                    Mengajukan reservasi fasilitas komunitas serta mengirim laporan &amp; dokumentasi.
                  </p>
                </button>
              </div>
            </div>
          </div>

          <div className="max-w-2xl mx-auto text-center mb-9">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-900 mb-2">
              Keunggulan Layanan Platform
            </h2>
            <p className="text-slate-600 text-sm sm:text-base">
              Prinsip desain dan arsitektur cloud modern yang menjadi landasan LENTERA.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              {
                icon: LayoutGrid,
                title: 'Antarmuka SaaS Modern',
                desc: 'Tampilan bersih berfokus pada keterbacaan tinggi, kartu terstruktur, dan navigasi responsif di desktop, tablet, maupun HP.',
              },
              {
                icon: Database,
                title: 'Supabase Cloud & RLS',
                desc: 'Basis data PostgreSQL terkelola dengan autentikasi aman dan kebijakan Row Level Security (RLS) per role pengguna.',
              },
              {
                icon: CalendarClock,
                title: 'Tata Kelola Jadwal Terpusat',
                desc: 'Mencatat jadwal program literasi dan pengajuan ruang fasilitas secara terstruktur dan mudah dipantau.',
              },
              {
                icon: Users,
                title: 'Kolaborasi Mitra Terbuka',
                desc: 'Memudahkan taman bacaan, sekolah, dan komunitas di Bandar Lampung mengajukan sinergi dan laporan kegiatan.',
              },
              {
                icon: Activity,
                title: 'Presensi QR & Audit Trail',
                desc: 'Validasi kehadiran peserta dengan QR Code terverifikasi dan pencatatan riwayat aktivitas yang akuntabel.',
              },
              {
                icon: Smartphone,
                title: 'Ringan & Siap Deploy Vercel',
                desc: 'Dibangun menggunakan React + Vite + Tailwind CSS sehingga cepat, modular, dan siap di-deploy ke Vercel.',
              },
            ].map((feat) => {
              const FeatIcon = feat.icon;
              return (
                <article
                  key={feat.title}
                  className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm hover:shadow-soft transition-shadow"
                >
                  <div className="w-11 h-11 rounded-xl bg-teal-50 border border-teal-100 text-teal-600 flex items-center justify-center mb-4">
                    <FeatIcon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-navy-900 mb-2">{feat.title}</h3>
                  <p className="text-sm text-slate-600 m-0 leading-relaxed">{feat.desc}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section Katalog Program */}
      <section id="program" className="py-20 bg-white border-y border-slate-200">
        <div className="max-w-6xl mx-auto px-5">
          <div className="max-w-2xl mx-auto text-center mb-10">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-teal-50 border border-teal-100 text-teal-700 text-xs font-semibold mb-3">
              <BookOpen className="w-3.5 h-3.5" />
              <span>Program Literasi Unggulan</span>
            </div>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-navy-900 tracking-tight mb-3">
              Katalog Program Edukasi &amp; Literasi
            </h2>
            <p className="text-slate-600 text-sm sm:text-base">
              {usingLivePrograms
                ? 'Menampilkan program edukasi dan literasi yang sedang dipublikasikan di database Supabase LENTERA.'
                : 'Jelajahi rancangan program literasi terpadu LENTERA. Masuk ke Portal Masyarakat untuk pendaftaran.'}
            </p>
          </div>

          {/* Filter Kategori */}
          <div
            role="group"
            aria-label="Filter kategori program"
            className="flex flex-wrap items-center justify-center gap-2 mb-9"
          >
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold border transition-colors ${
                selectedCategory === 'all'
                  ? 'bg-navy-900 text-white border-navy-900 shadow-sm'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-teal-500 hover:text-teal-700'
              }`}
            >
              Semua Kategori
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold border transition-colors ${
                  selectedCategory === cat
                    ? 'bg-navy-900 text-white border-navy-900 shadow-sm'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-teal-500 hover:text-teal-700'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredPrograms.map((program) => (
              <article
                key={program.id}
                className="bg-slate-50/70 border border-slate-200 rounded-2xl p-6 flex flex-col justify-between hover:bg-white hover:shadow-soft transition-all"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <StatusBadge status="teal" label={program.category} />
                    {program.isFeatured && <StatusBadge status="navy" label="Unggulan" />}
                  </div>

                  <h3 className="text-lg font-bold text-navy-900 mb-2">{program.title}</h3>
                  <p className="text-sm text-slate-600 mb-5 leading-relaxed">{program.summary}</p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-600 mb-5">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                      <span>{program.scheduleDate}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                      <span>Kuota {program.quota} peserta</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                      <span className="truncate">{program.location}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Target className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                      <span className="truncate">{program.targetAudience}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-500 font-medium">
                    {program.isDemoPreview ? 'Data Contoh' : 'Program Terbuka'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDetailProgram(program)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:border-teal-600 hover:text-teal-700 text-navy-900 text-xs font-semibold transition-colors"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Detail Program</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Section Layanan Terpadu */}
      <section id="layanan" className="py-20 bg-slate-50">
        <div className="max-w-6xl mx-auto px-5">
          <div className="max-w-2xl mx-auto text-center mb-12">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-teal-50 border border-teal-100 text-teal-700 text-xs font-semibold mb-3">
              <Briefcase className="w-3.5 h-3.5" />
              <span>Layanan Terpadu</span>
            </div>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-navy-900 tracking-tight mb-3">
              Alur Layanan Terhubung dari Pendaftaran hingga Rekap
            </h2>
            <p className="text-slate-600 text-sm sm:text-base">
              Masyarakat mendaftar → Petugas memverifikasi → QR presensi terbit → Scan QR kehadiran
              → Laporan mitra diverifikasi → Rekap Admin.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                icon: FileCheck2,
                badge: 'Alur Peserta',
                title: 'Pendaftaran & QR',
                desc: 'Registrasi program dengan kode unik pendaftaran dan tiket QR otomatis setelah disetujui petugas.',
              },
              {
                icon: Building2,
                badge: 'Alur Mitra',
                title: 'Reservasi Ruang',
                desc: 'Pengajuan ruang diskusi, aula literasi, dan zona kegiatan komunitas dengan peninjauan petugas.',
              },
              {
                icon: Handshake,
                badge: 'Pelaporan Mitra',
                title: 'Laporan & Dokumentasi',
                desc: 'Unggah laporan kegiatan beserta dokumentasi foto/PDF langsung ke penyimpanan cloud aman.',
              },
              {
                icon: BarChart3,
                badge: 'Analitik & Audit',
                title: 'AI Insight & Ekspor',
                desc: 'Rekapitulasi statistik aktual, audit log aktivitas, ekspor CSV, serta cetak laporan PDF.',
              },
            ].map((srv) => {
              const SrvIcon = srv.icon;
              return (
                <article
                  key={srv.title}
                  className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm"
                >
                  <div className="w-11 h-11 rounded-xl bg-teal-50 border border-teal-100 text-teal-600 flex items-center justify-center mb-4">
                    <SrvIcon className="w-5 h-5" />
                  </div>
                  <div className="mb-2.5">
                    <StatusBadge status="teal" label={srv.badge} />
                  </div>
                  <h3 className="text-base font-bold text-navy-900 mb-2">{srv.title}</h3>
                  <p className="text-sm text-slate-600 m-0 leading-relaxed">{srv.desc}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section AI Assistant */}
      <section id="ai-assistant" className="py-20 bg-white border-y border-slate-200">
        <div className="max-w-6xl mx-auto px-5">
          <div className="bg-slate-50 border border-slate-200 rounded-3xl p-7 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-4">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-teal-50 border border-teal-100 text-teal-700 text-xs font-semibold">
                <Bot className="w-3.5 h-3.5" />
                <span>LENTERA AI Assistant &amp; Insight</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-900 tracking-tight">
                Asisten Cerdas untuk Panduan Layanan &amp; Rekomendasi Program
              </h2>
              <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
                Membantu masyarakat menemukan program literasi yang sesuai berdasarkan FAQ dan data
                database aktual, serta membantu petugas membaca statistik kehadiran.
              </p>
              <ul className="space-y-2.5 text-sm text-slate-700">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                  <span>Rekomendasi program berdasarkan kategori, sasaran, dan jadwal tersedia.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                  <span>Panduan cepat prosedur pendaftaran, QR presensi, dan reservasi fasilitas.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                  <span>AI Insight merangkum tingkat kehadiran dan program paling diminati.</span>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-6">
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                <div className="flex items-center justify-between gap-3 mb-4">
                  <div className="flex items-center gap-2 font-bold text-sm text-navy-900">
                    <Sparkles className="w-4 h-4 text-teal-600" />
                    <span>Simulasi Asisten LENTERA</span>
                  </div>
                  <StatusBadge status="amber" label="Pratinjau UI" />
                </div>

                <p className="text-xs text-slate-500 mb-3">
                  Pilih contoh pertanyaan untuk melihat simulasi respons:
                </p>

                <div className="flex flex-wrap gap-2 mb-4">
                  {AI_PREVIEW_PROMPTS.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setActivePromptKey(item.key)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                        activePromptKey === item.key
                          ? 'bg-teal-50 border-teal-600 text-teal-700'
                          : 'bg-white border-slate-200 text-slate-600 hover:border-teal-500'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-700 leading-relaxed min-h-[110px]">
                  {activePrompt?.response}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section Kontak */}
      <section id="kontak" className="py-20 bg-slate-50">
        <div className="max-w-6xl mx-auto px-5">
          <div className="max-w-2xl mx-auto text-center mb-12">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-teal-50 border border-teal-100 text-teal-700 text-xs font-semibold mb-3">
              <Mail className="w-3.5 h-3.5" />
              <span>Informasi &amp; Kontak</span>
            </div>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-navy-900 tracking-tight mb-3">
              Diskusi Pengembangan &amp; Penjajakan Kemitraan
            </h2>
            <p className="text-slate-600 text-sm sm:text-base">
              Hubungi tim pengembang LENTERA untuk konsultasi konsep atau penjajakan kolaborasi
              literasi di Kota Bandar Lampung.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-7 shadow-sm space-y-5">
              <div>
                <h3 className="text-lg font-bold text-navy-900 mb-1">Informasi Inisiatif LENTERA</h3>
                <p className="text-xs text-slate-500 m-0">
                  Informasi di bawah adalah kontak contoh untuk keperluan demonstrasi platform.
                </p>
              </div>

              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-navy-900 m-0">Wilayah Sasaran Layanan</h4>
                    <p className="text-xs text-slate-600 mt-0.5 mb-0">
                      Kota Bandar Lampung, Provinsi Lampung
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
                    <Mail className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-navy-900 m-0">Surel Kontak (Contoh)</h4>
                    <p className="text-xs text-slate-600 mt-0.5 mb-0">kontak.demo@lentera.local</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-navy-900 m-0">Jam Operasional Layanan</h4>
                    <p className="text-xs text-slate-600 mt-0.5 mb-0">
                      Senin – Jumat, 08.00 – 16.00 WIB
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs leading-relaxed">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Untuk layanan resmi pemerintah daerah, silakan merujuk langsung ke kanal resmi
                  Dinas Perpustakaan dan Kearsipan Kota Bandar Lampung.
                </span>
              </div>
            </div>

            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-7 shadow-sm">
              <div className="flex items-center justify-between gap-3 mb-5">
                <h3 className="text-lg font-bold text-navy-900 m-0">Kirim Pesan Masukan</h3>
                <StatusBadge status="amber" label="Pratinjau Form" />
              </div>

              <form onSubmit={handleContactSubmit} noValidate className="space-y-4">
                <div>
                  <label htmlFor="contact-name" className="block text-xs font-semibold text-navy-900 mb-1.5">
                    Nama Lengkap / Instansi
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    value={contactForm.name}
                    onChange={(e) => setContactForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="Contoh: Komunitas Baca Bandar Lampung"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20"
                  />
                </div>

                <div>
                  <label htmlFor="contact-email" className="block text-xs font-semibold text-navy-900 mb-1.5">
                    Alamat Email
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    value={contactForm.email}
                    onChange={(e) => setContactForm((p) => ({ ...p, email: e.target.value }))}
                    placeholder="nama@contoh.id"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20"
                  />
                </div>

                <div>
                  <label htmlFor="contact-message" className="block text-xs font-semibold text-navy-900 mb-1.5">
                    Pesan atau Usulan Program
                  </label>
                  <textarea
                    id="contact-message"
                    rows={4}
                    value={contactForm.message}
                    onChange={(e) => setContactForm((p) => ({ ...p, message: e.target.value }))}
                    placeholder="Tuliskan pertanyaan atau gagasan kolaborasi literasi..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold transition-colors shadow-sm"
                >
                  <Send className="w-4 h-4" />
                  <span>Kirim Pesan</span>
                </button>

                {contactFeedback && (
                  <div
                    role="status"
                    className={`p-3.5 rounded-xl text-xs font-medium border ${
                      contactFeedback.type === 'success'
                        ? 'bg-teal-50 border-teal-200 text-teal-800'
                        : 'bg-red-50 border-red-200 text-red-800'
                    }`}
                  >
                    {contactFeedback.text}
                  </div>
                )}
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* Modal Detail Program */}
      <Modal
        isOpen={Boolean(detailProgram)}
        onClose={() => setDetailProgram(null)}
        title={detailProgram?.title || ''}
        badge={detailProgram && <StatusBadge status="teal" label={detailProgram.category} />}
      >
        {detailProgram && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600 leading-relaxed m-0">
              {detailProgram.description}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs text-slate-700">
              <div>
                <strong className="text-navy-900 block">Sasaran Peserta</strong>
                <span>{detailProgram.targetAudience}</span>
              </div>
              <div>
                <strong className="text-navy-900 block">Kuota</strong>
                <span>{detailProgram.quota} peserta</span>
              </div>
              <div>
                <strong className="text-navy-900 block">Jadwal</strong>
                <span>
                  {detailProgram.scheduleDate} • {detailProgram.scheduleTime}
                </span>
              </div>
              <div>
                <strong className="text-navy-900 block">Lokasi</strong>
                <span>{detailProgram.location}</span>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <Link
                to="/register"
                onClick={() => setDetailProgram(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-navy-900 text-xs font-semibold hover:bg-slate-50"
              >
                Daftar Akun
              </Link>
              <Link
                to="/login"
                onClick={() => setDetailProgram(null)}
                className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
              >
                Masuk untuk Mendaftar
              </Link>
            </div>
          </div>
        )}
      </Modal>
    </main>
  );
}
