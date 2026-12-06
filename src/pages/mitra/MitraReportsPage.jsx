import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  FilePlus,
  FileText,
  Loader2,
  RefreshCw,
  Search,
  XCircle,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import DataTable from '../../components/common/DataTable';
import Modal from '../../components/common/Modal';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import {
  fetchProfilesMapByIds,
  formatDateId,
  formatDateTimeId,
} from '../../services/lenteraService';

export default function MitraReportsPage() {
  const { user } = useAuth();
  const location = useLocation();

  const [reports, setReports] = useState([]);
  const [profilesMap, setProfilesMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [detailReport, setDetailReport] = useState(null);
  const [bannerMessage, setBannerMessage] = useState(
    location.state?.submittedSuccess || ''
  );

  const fetchMyReports = useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const { data, error: repError } = await supabase
        .from('activity_reports')
        .select('*')
        .eq('partner_id', user.id)
        .order('created_at', { ascending: false });

      if (repError) throw repError;

      const list = data || [];
      setReports(list);

      const reviewerIds = list.map((r) => r.reviewed_by).filter(Boolean);
      const map = await fetchProfilesMapByIds(reviewerIds);
      setProfilesMap(map);
    } catch (err) {
      console.error('Gagal memuat riwayat laporan mitra:', err);
      setError(err.message || 'Gagal memuat riwayat laporan kegiatan.');
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchMyReports();
  }, [fetchMyReports]);

  const stats = useMemo(() => {
    const total = reports.length;
    const submitted = reports.filter((r) => r.status === 'submitted').length;
    const approved = reports.filter((r) => r.status === 'approved').length;
    const rejected = reports.filter((r) => r.status === 'rejected').length;
    return { total, submitted, approved, rejected };
  }, [reports]);

  const filtered = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return reports.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!keyword) return true;
      return (
        (r.title || '').toLowerCase().includes(keyword) ||
        (r.description || '').toLowerCase().includes(keyword)
      );
    });
  }, [reports, search, statusFilter]);

  const columns = [
    {
      key: 'title',
      header: 'Judul & Deskripsi',
      render: (row) => (
        <div className="min-w-[200px]">
          <strong className="text-sm font-semibold text-navy-900 block">
            {row.title || 'Laporan Kegiatan'}
          </strong>
          <p className="text-xs text-slate-600 line-clamp-2 mt-0.5 mb-0">
            {row.description}
          </p>
        </div>
      ),
    },
    {
      key: 'report_date',
      header: 'Tanggal Laporan',
      render: (row) => (
        <span className="text-xs text-slate-700 whitespace-nowrap">
          {formatDateId(row.report_date)}
        </span>
      ),
    },
    {
      key: 'file_url',
      header: 'Dokumentasi',
      render: (row) =>
        row.file_url ? (
          <a
            href={row.file_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Buka</span>
          </a>
        ) : (
          <span className="text-xs text-slate-400">-</span>
        ),
    },
    {
      key: 'status',
      header: 'Status Verifikasi',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      header: 'Detail',
      render: (row) => (
        <button
          type="button"
          onClick={() => setDetailReport(row)}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-navy-900 text-xs font-semibold"
        >
          <Eye className="w-3.5 h-3.5 text-teal-600" />
          <span>Lihat</span>
        </button>
      ),
    },
  ];

  return (
    <DashboardLayout
      role="mitra"
      title="Riwayat & Status Laporan"
      subtitle="Pantau seluruh laporan kegiatan yang Anda kirimkan beserta hasil verifikasi petugas/admin."
    >
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <StatCard label="Total Laporan" value={stats.total} note="Laporan Anda" icon={FileText} accent="navy" />
        <StatCard label="Menunggu Verifikasi" value={stats.submitted} note="Sedang ditinjau" icon={Clock} accent="amber" />
        <StatCard label="Disetujui" value={stats.approved} note="Laporan terverifikasi" icon={CheckCircle2} accent="teal" />
        <StatCard label="Ditolak" value={stats.rejected} note="Perlu perbaikan" icon={XCircle} accent="navy" />
      </section>

      {bannerMessage && (
        <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-sm font-medium mb-6">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{bannerMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setBannerMessage('')}
            className="text-xs font-bold underline"
          >
            Tutup
          </button>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 text-sm mb-6">
          {error}
        </div>
      )}

      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-5">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-navy-900 m-0">
              Daftar Laporan Saya
            </h2>
            <p className="text-xs text-slate-500 mt-1 mb-0">
              Menampilkan {filtered.length} dari {reports.length} laporan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[200px] flex-1 sm:flex-initial">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari judul atau deskripsi..."
                className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:border-teal-600"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white"
            >
              <option value="all">Semua Status</option>
              <option value="submitted">Menunggu Verifikasi</option>
              <option value="approved">Disetujui</option>
              <option value="rejected">Ditolak</option>
            </select>

            <button
              type="button"
              onClick={fetchMyReports}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-navy-900 text-xs font-semibold"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>

            <Link
              to="/mitra/reports/new"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-sm"
            >
              <FilePlus className="w-4 h-4" />
              <span>Ajukan Laporan</span>
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-slate-500">
            <Loader2 className="w-7 h-7 animate-spin text-teal-600 mx-auto mb-2" />
            <p className="text-sm m-0">Memuat riwayat laporan...</p>
          </div>
        ) : (
          <DataTable
            columns={columns}
            rows={filtered}
            emptyMessage="Belum ada laporan kegiatan yang dikirim."
          />
        )}
      </section>

      <Modal
        isOpen={Boolean(detailReport)}
        onClose={() => setDetailReport(null)}
        title={detailReport?.title || 'Detail Laporan'}
        badge={detailReport && <StatusBadge status={detailReport.status} />}
      >
        {detailReport && (
          <div className="space-y-3.5 text-xs text-slate-600">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
              <div>
                <strong className="text-navy-900 block">Tanggal Laporan</strong>
                <span>{formatDateId(detailReport.report_date)}</span>
              </div>
              <div>
                <strong className="text-navy-900 block">Dikirim Pada</strong>
                <span>{formatDateTimeId(detailReport.created_at)}</span>
              </div>
              {detailReport.reviewed_by && (
                <div>
                  <strong className="text-navy-900 block">Diperiksa Oleh</strong>
                  <span>
                    {profilesMap[detailReport.reviewed_by]?.full_name || 'Petugas / Admin'}
                  </span>
                </div>
              )}
            </div>

            <div>
              <strong className="text-navy-900 block mb-1">Deskripsi Laporan</strong>
              <p className="bg-slate-50 p-3 rounded-xl m-0 whitespace-pre-line">
                {detailReport.description}
              </p>
            </div>

            {detailReport.file_url && (
              <div>
                <a
                  href={detailReport.file_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold text-teal-700 hover:underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Lihat Dokumentasi Terunggah</span>
                </a>
              </div>
            )}
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}
