import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Building2,
  Calendar,
  Eye,
  FilePlus,
  Loader2,
  MapPin,
  Search,
  Users,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { formatDateId } from '../../services/lenteraService';

export default function AvailableProgramsPage() {
  const { user } = useAuth();

  const [programs, setPrograms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Semua Kategori');
  const [selectedProgram, setSelectedProgram] = useState(null);

  const fetchPrograms = useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const { data, error: progError } = await supabase
        .from('programs')
        .select('id, title, description, category, location, start_date, end_date, quota, status')
        .in('status', ['published', 'ongoing'])
        .order('start_date', { ascending: true });

      if (progError) throw progError;
      setPrograms(data || []);
    } catch (err) {
      console.error('Gagal memuat program tersedia:', err);
      setError(err.message || 'Gagal memuat daftar program.');
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchPrograms();
  }, [fetchPrograms]);

  const categories = useMemo(
    () => [
      'Semua Kategori',
      ...new Set(programs.map((p) => p.category).filter(Boolean)),
    ],
    [programs]
  );

  const filtered = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return programs.filter((p) => {
      const matchCat = category === 'Semua Kategori' || p.category === category;
      if (!matchCat) return false;
      if (!keyword) return true;
      return (
        (p.title || '').toLowerCase().includes(keyword) ||
        (p.description || '').toLowerCase().includes(keyword) ||
        (p.location || '').toLowerCase().includes(keyword)
      );
    });
  }, [programs, search, category]);

  return (
    <DashboardLayout
      role="mitra"
      title="Program Literasi Tersedia"
      subtitle="Daftar program aktif yang terbuka untuk kolaborasi, reservasi fasilitas, dan pelaporan mitra."
    >
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm mb-6 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari program atau lokasi..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-600"
          />
        </div>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
        >
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 text-sm mb-6">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500">
          <Loader2 className="w-7 h-7 animate-spin text-teal-600 mx-auto mb-2" />
          <p className="text-sm m-0">Memuat program tersedia...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500">
          <BookOpen className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="text-sm m-0">Belum ada program literasi tersedia.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((program) => (
            <article
              key={program.id}
              className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between hover:shadow-soft transition-shadow"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <StatusBadge status="teal" label={program.category || 'Literasi'} />
                  <StatusBadge status={program.status} />
                </div>
                <h3 className="text-base font-bold text-navy-900 mb-2">{program.title}</h3>
                <p className="text-xs text-slate-600 line-clamp-3 mb-4 leading-relaxed">
                  {program.description}
                </p>

                <div className="space-y-2 text-xs text-slate-500 mb-5">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-teal-600" />
                    <span>{formatDateId(program.start_date)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-teal-600" />
                    <span>{program.location || '-'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-teal-600" />
                    <span>Kuota: {program.quota ?? '-'}</span>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedProgram(program)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-navy-900 text-xs font-semibold"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Detail</span>
                </button>
                <Link
                  to={`/mitra/reports/new?program=${program.id}`}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
                >
                  <FilePlus className="w-3.5 h-3.5" />
                  <span>Lapor</span>
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        isOpen={Boolean(selectedProgram)}
        onClose={() => setSelectedProgram(null)}
        title={selectedProgram?.title || ''}
        badge={
          selectedProgram && (
            <StatusBadge status="teal" label={selectedProgram.category || 'Literasi'} />
          )
        }
      >
        {selectedProgram && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600 whitespace-pre-line leading-relaxed m-0">
              {selectedProgram.description}
            </p>
            <div className="grid grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs">
              <div>
                <strong className="block text-navy-900">Jadwal</strong>
                <span>{formatDateId(selectedProgram.start_date)}</span>
              </div>
              <div>
                <strong className="block text-navy-900">Lokasi</strong>
                <span>{selectedProgram.location || '-'}</span>
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <Link
                to="/mitra/reservations"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 text-navy-900 text-xs font-semibold hover:bg-slate-50"
              >
                <Building2 className="w-3.5 h-3.5 text-teal-600" />
                <span>Reservasi Ruang</span>
              </Link>
              <Link
                to={`/mitra/reports/new?program=${selectedProgram.id}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
              >
                <FilePlus className="w-3.5 h-3.5" />
                <span>Ajukan Laporan Kegiatan</span>
              </Link>
            </div>
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}
