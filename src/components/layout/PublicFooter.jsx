import { Link } from 'react-router-dom';
import { Info } from 'lucide-react';
import BrandLogo from '../common/BrandLogo';

export default function PublicFooter() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-navy-950 text-slate-300 pt-16 pb-8">
      <div className="max-w-6xl mx-auto px-5">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 pb-10 border-b border-white/10">
          <div className="lg:col-span-5 space-y-4">
            <BrandLogo to="/" variant="light" />
            <p className="text-sm text-slate-300 leading-relaxed">
              Platform manajemen program literasi, pendaftaran peserta, presensi QR, reservasi fasilitas, dan pelaporan kegiatan mitra berbasis web modern.
            </p>
            <div className="inline-flex items-start gap-2.5 text-xs text-teal-100 bg-teal-500/10 border border-teal-500/25 px-3.5 py-2.5 rounded-lg">
              <Info className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
              <span>
                Inisiatif platform digital untuk calon mitra Dinas Perpustakaan dan Kearsipan Kota Bandar Lampung.
              </span>
            </div>
          </div>

          <div className="lg:col-span-2">
            <h3 className="text-white font-semibold text-sm mb-4">Navigasi Utama</h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/#beranda" className="hover:text-teal-400 transition-colors">
                  Beranda
                </Link>
              </li>
              <li>
                <Link to="/#tentang" className="hover:text-teal-400 transition-colors">
                  Tentang LENTERA
                </Link>
              </li>
              <li>
                <Link to="/#program" className="hover:text-teal-400 transition-colors">
                  Program Literasi
                </Link>
              </li>
              <li>
                <Link to="/#layanan" className="hover:text-teal-400 transition-colors">
                  Layanan
                </Link>
              </li>
              <li>
                <Link to="/#kontak" className="hover:text-teal-400 transition-colors">
                  Kontak
                </Link>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-3">
            <h3 className="text-white font-semibold text-sm mb-4">Portal Peran</h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/admin/dashboard" className="hover:text-teal-400 transition-colors">
                  Dashboard Admin
                </Link>
              </li>
              <li>
                <Link to="/petugas/dashboard" className="hover:text-teal-400 transition-colors">
                  Dashboard Petugas
                </Link>
              </li>
              <li>
                <Link to="/masyarakat/dashboard" className="hover:text-teal-400 transition-colors">
                  Dashboard Masyarakat
                </Link>
              </li>
              <li>
                <Link to="/mitra/dashboard" className="hover:text-teal-400 transition-colors">
                  Dashboard Mitra
                </Link>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-2">
            <h3 className="text-white font-semibold text-sm mb-4">Akses Akun</h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/login" className="hover:text-teal-400 transition-colors">
                  Halaman Masuk
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-teal-400 transition-colors">
                  Daftar Masyarakat
                </Link>
              </li>
              <li>
                <Link to="/#ai-assistant" className="hover:text-teal-400 transition-colors">
                  AI Assistant &amp; Insight
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
          <p className="m-0">
            &copy; {currentYear} LENTERA — Layanan Edukasi dan Literasi Terpadu.
          </p>
          <p className="m-0">Tahap 2 — Desain Utama &amp; Navigasi Multi-Role (React + Tailwind CSS)</p>
        </div>
      </div>
    </footer>
  );
}
