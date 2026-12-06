import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileCheck,
  FileText,
  Loader2,
  Printer,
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
import { exportToCsv, printCurrentReport } from '../../utils/exporters';

function isImageUrl(url = '') {
  return /\.(jpg|jpeg|png|webp|gif)(\?.*)?$/i.test(url);
}

export default function ReportsVerificationPage({ role = 'petugas' }) {
  const { user } = useAuth();

  const [reports, setReports] = useState([]);
  const [profilesMap, setProfilesMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [detailReport, setDetailReport] = useState(null);

  const canVerify = user?.role === 'admin' || user?.role === 'petugas';

  const fetchReports = useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('activity_reports')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      const list = data || [];
      setReports(list);

      const userIds = list
        .flatMap((r) => [r.partner_id, r.reviewed_by])
        .filter(Boolean);
      const map = await fetchProfilesMapByIds(userIds);
      setProfilesMap(map);
    } catch (err) {
      console.error('Gagal memuat laporan kegiatan:', err);
      setFeedback({
        type: 'error',
        text: err.message || 'Gagal memuat laporan kegiatan mitra.',
      });
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const stats = useMemo(() => {
    const total = reports.length;
    const waiting = reports.filter((r) => r.status === 'submitted').length;
    const approved = reports.filter((r) => r.status === 'approved').length;
    const rejected = reports.filter((r) => r.status === 'rejected').length;
    return { total, waiting, approved, rejected };
  }, [reports]);

  const filteredReports = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return reports
      .filter((r) => {
        if (statusFilter !== 'all' && r.status !== statusFilter) return false;
        if (dateFrom && r.report_date && r.report_date < dateFrom) return false;
        if (dateTo && r.report_date && r.report_date > dateTo) return false;

        if (!keyword) return true;
        const mitra = profilesMap[r.partner_id];
        return (
          (r.title || '').toLowerCase().includes(keyword) ||
          (r.description || '').toLowerCase().includes(keyword) ||
          (mitra?.full_name || '').toLowerCase().includes(keyword) ||
          (mitra?.institution || '').toLowerCase().includes(keyword)
        );
      })
      .sort((a, b) => {
        if (a.status === 'submitted' && b.status !== 'submitted') return -1;
        if (a.status !== 'submitted' && b.status === 'submitted') return 1;
        return new Date(b.created_at) - new Date(a.created_at);
      });
  }, [reports, profilesMap, search, statusFilter, dateFrom, dateTo]);

  async function handleVerify(report, decision) {
    if (!report?.id || !user?.id) return;

    if (!canVerify) {
      setFeedback({
        type: 'error',
        text: 'Anda tidak memiliki hak akses untuk memverifikasi laporan.',
      });
      return;
    }

    if (!['approved', 'rejected'].includes(decision)) return;

    setProcessingId(report.id);
    setFeedback(null);

    try {
      const { data: updated, error } = await supabase
        .from('activity_reports')
        .update({
          status: decision,
          reviewed_by: user.id,
        })
        .eq('id', report.id)
        .eq('status', 'submitted')
        .select('id, status')
        .maybeSingle();

      if (error) throw error;
      if (!updated) {
        throw new Error('Laporan tidak ditemukan atau sudah diverifikasi sebelumnya.');
      }

      const reportTitle = report.title || 'Laporan Kegiatan';

      setFeedback({
        type: 'success',
        text: `Laporan "${reportTitle}" berhasil ${decision === 'approved' ? 'disetujui' : 'ditolak'
          }.`,
      });

      setDetailReport(null);
      await fetchReports();
    } catch (err) {
      console.error('Gagal memverifikasi laporan:', err);
      setFeedback({
        type: 'error',
        text: err.message || 'Gagal menyimpan hasil verifikasi laporan.',
      });
    } finally {
      setProcessingId(null);
    }
  }

  const handleExportCsv = () => {
    const today = new Date().toISOString().slice(0, 10);
    const headers = [
      'No.',
      'Judul Laporan',
      'Mitra',
      'Instansi',
      'Tanggal Laporan',
      'Deskripsi',
      'File Dokumentasi',
      'Status',
      'Diperiksa Oleh',
      'Tanggal Dibuat',
    ];
    const rows = filteredReports.map((r, idx) => {
      const mitra = profilesMap[r.partner_id];
      const reviewer = profilesMap[r.reviewed_by];
      return [
        idx + 1,
        r.title || '-',
        mitra?.full_name || 'Mitra',
        mitra?.institution || '-',
        formatDateId(r.report_date),
        r.description || '-',
        r.file_url || '-',
        r.status,
        reviewer?.full_name || '-',
        formatDateTimeId(r.created_at),
      ];
    });
    exportToCsv(`laporan-kegiatan-mitra-${today}.csv`, headers, rows);
  };

  const columns = [
    {
      key: 'title',
      header: 'Laporan & Mitra',
      render: (row) => {
        const mitra = profilesMap[row.partner_id];
        return (
          <div className="min-w-[200px]">
            <strong className="text-sm font-semibold text-navy-900 block">
              {row.title || 'Laporan Kegiatan'}
            </strong>
            <span className="text-xs text-slate-500 block">
              Oleh: {mitra?.full_name || 'Mitra'}
              {mitra?.institution ? ` (${mitra.institution})` : ''}
            </span>
          </div>
        );
      },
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
            <span>Lihat Berkas</span>
          </a>
        ) : (
          <span className="text-xs text-slate-400">Tidak ada</span>
        ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      header: 'Aksi',
      render: (row) => (
        <button
          type="button"
          onClick={() => setDetailReport(row)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-navy-900 text-xs font-semibold"
        >
          <Eye className="w-3.5 h-3.5 text-teal-600" />
          <span>{row.status === 'submitted' ? 'Tinjau & Verifikasi' : 'Detail'}</span>
        </button>
      ),
    },
  ];

  return (
    <DashboardLayout
      role={role}
      title={
        role === 'admin'
          ? 'Monitoring & Verifikasi Laporan'
          : 'Verifikasi Laporan Mitra'
      }
      subtitle="Periksa laporan pelaksanaan kegiatan mitra, lihat dokumentasi, dan berikan status verifikasi."
    >
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <StatCard label="Total Laporan" value={stats.total} note="Laporan kegiatan masuk" icon={FileText} accent="navy" />
        <StatCard label="Menunggu Verifikasi" value={stats.waiting} note="Berstatus submitted" icon={Clock} accent="amber" />
        <StatCard label="Disetujui" value={stats.approved} note="Terverifikasi valid" icon={FileCheck} accent="teal" />
        <StatCard label="Ditolak" value={stats.rejected} note="Perlu perbaikan mitra" icon={XCircle} accent="navy" />
      </section>

      {feedback && !detailReport && (
        <div
          role="status"
          className={`flex items-start gap-2.5 p-4 rounded-xl border text-sm font-medium mb-6 ${feedback.type === 'success'
            ? 'bg-teal-50 border-teal-200 text-teal-800'
            : 'bg-red-50 border-red-200 text-red-800'
            }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col gap-4 mb-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-navy-900 m-0">
                Daftar Laporan Kegiatan Mitra
              </h2>
              <p className="text-xs text-slate-500 mt-1 mb-0">
                Menampilkan {filteredReports.length} dari {reports.length} laporan.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 no-print">
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={filteredReports.length === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-semibold"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Ekspor CSV</span>
              </button>
              <button
                type="button"
                onClick={printCurrentReport}
                disabled={filteredReports.length === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-navy-900 text-xs font-semibold"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Cetak / PDF</span>
              </button>
              <button
                type="button"
                onClick={fetchReports}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-navy-900 text-xs font-semibold"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 no-print">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari judul, mitra, deskripsi..."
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

            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="Dari tanggal"
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white"
            />

            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="Sampai tanggal"
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white"
            />
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-slate-500">
            <Loader2 className="w-7 h-7 animate-spin text-teal-600 mx-auto mb-2" />
            <p className="text-sm m-0">Memuat laporan kegiatan...</p>
          </div>
        ) : (
          <DataTable
            columns={columns}
            rows={filteredReports}
            emptyMessage="Belum ada laporan kegiatan mitra yang sesuai."
          />
        )}
      </section>

      {/* Modal Detail & Verifikasi Laporan */}
      <Modal
        isOpen={Boolean(detailReport)}
        onClose={() => !processingId && setDetailReport(null)}
        title={detailReport?.title || 'Detail Laporan Kegiatan'}
        badge={detailReport && <StatusBadge status={detailReport.status} />}
      >
        {detailReport && (
          <div className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
            {feedback && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs">
                {feedback.text}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs">
              <div>
                <span className="text-slate-500 block">Mitra Pelaksana</span>
                <strong className="text-navy-900">
                  {profilesMap[detailReport.partner_id]?.full_name || 'Mitra'}
                </strong>
                {profilesMap[detailReport.partner_id]?.institution && (
                  <span className="text-slate-500 block mt-0.5">
                    {profilesMap[detailReport.partner_id].institution}
                  </span>
                )}
              </div>
              <div>
                <span className="text-slate-500 block">Tanggal Laporan</span>
                <strong className="text-navy-900">
                  {formatDateId(detailReport.report_date)}
                </strong>
                <span className="text-slate-500 block mt-0.5">
                  Dikirim: {formatDateTimeId(detailReport.created_at)}
                </span>
              </div>
            </div>

            <div>
              <strong className="text-xs text-navy-900 block mb-1">Deskripsi Laporan</strong>
              <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl m-0 whitespace-pre-line">
                {detailReport.description || '-'}
              </p>
            </div>

            {detailReport.file_url && (
              <div>
                <strong className="text-xs text-navy-900 block mb-1.5">Dokumentasi</strong>
                {isImageUrl(detailReport.file_url) && (
                  <img
                    src={detailReport.file_url}
                    alt="Dokumentasi kegiatan"
                    className="w-full max-h-56 object-cover rounded-xl border border-slate-200 mb-2"
                  />
                )}
                <a
                  href={detailReport.file_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Buka File Dokumentasi</span>
                </a>
              </div>
            )}

            {detailReport.status === 'submitted' && canVerify ? (
              <div className="pt-3 border-t border-slate-200 flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  disabled={Boolean(processingId)}
                  onClick={() => handleVerify(detailReport, 'rejected')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold"
                >
                  {processingId && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Tolak</span>
                </button>
                <button
                  type="button"
                  disabled={Boolean(processingId)}
                  onClick={() => handleVerify(detailReport, 'approved')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
                >
                  {processingId && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Setujui Laporan</span>
                </button>
              </div>
            ) : detailReport.status !== 'submitted' ? (
              <div className="pt-3 border-t border-slate-200 text-xs text-slate-600">
                <strong>Diperiksa oleh:</strong>{' '}
                {profilesMap[detailReport.reviewed_by]?.full_name || 'Petugas / Admin'}
              </div>
            ) : null}
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}
