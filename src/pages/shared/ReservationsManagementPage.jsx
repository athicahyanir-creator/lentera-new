import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Download,
  Eye,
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

export default function ReservationsManagementPage({ role = 'petugas' }) {
  const { user } = useAuth();

  const [reservations, setReservations] = useState([]);
  const [profilesMap, setProfilesMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [feedback, setFeedback] = useState(null);
  const [detailReservation, setDetailReservation] = useState(null);

  const canVerify = user?.role === 'admin' || user?.role === 'petugas';

  const fetchReservations = useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('reservations')
        .select(
          'id, user_id, facility_name, reservation_date, start_time, end_time, purpose, status, reviewed_by, created_at'
        )
        .order('created_at', { ascending: false });

      if (error) throw error;

      const list = data || [];
      setReservations(list);

      const userIds = list
        .flatMap((r) => [r.user_id, r.reviewed_by])
        .filter(Boolean);
      const map = await fetchProfilesMapByIds(userIds);
      setProfilesMap(map);
    } catch (err) {
      console.error('Gagal memuat daftar reservasi:', err);
      setFeedback({
        type: 'error',
        text: err.message || 'Gagal memuat data reservasi dari Supabase.',
      });
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchReservations();
  }, [fetchReservations]);

  const stats = useMemo(() => {
    const total = reservations.length;
    const pending = reservations.filter((r) => r.status === 'pending').length;
    const approved = reservations.filter((r) => r.status === 'approved').length;
    const closed = reservations.filter(
      (r) => r.status === 'rejected' || r.status === 'completed'
    ).length;
    return { total, pending, approved, closed };
  }, [reservations]);

  const filteredReservations = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return reservations
      .filter((r) => {
        const matchesStatus = statusFilter === 'all' || r.status === statusFilter;
        if (!matchesStatus) return false;
        if (!keyword) return true;
        const requester = profilesMap[r.user_id];
        return (
          (r.facility_name || '').toLowerCase().includes(keyword) ||
          (r.purpose || '').toLowerCase().includes(keyword) ||
          (requester?.full_name || '').toLowerCase().includes(keyword) ||
          (requester?.institution || '').toLowerCase().includes(keyword)
        );
      })
      .sort((a, b) => {
        if (a.status === 'pending' && b.status !== 'pending') return -1;
        if (a.status !== 'pending' && b.status === 'pending') return 1;
        return new Date(b.created_at) - new Date(a.created_at);
      });
  }, [reservations, profilesMap, search, statusFilter]);

  async function handleProcessReservation(item, decision) {
    if (!item?.id || !user?.id || !canVerify) return;

    setProcessingId(item.id);
    setFeedback(null);

    try {
      const { data: updated, error } = await supabase
        .from('reservations')
        .update({
          status: decision,
          reviewed_by: user.id,
        })
        .eq('id', item.id)
        .select('id, status')
        .maybeSingle();

      if (error) throw error;
      if (!updated) {
        throw new Error('Reservasi tidak ditemukan atau Anda tidak memiliki izin.');
      }

      const labelMap = {
        approved: 'disetujui',
        rejected: 'ditolak',
        completed: 'ditandai selesai',
      };

      setFeedback({
        type: 'success',
        text: `Reservasi "${item.facility_name}" berhasil ${labelMap[decision] || decision}.`,
      });
      setDetailReservation(null);
      await fetchReservations();
    } catch (err) {
      console.error('Gagal memperbarui reservasi:', err);
      setFeedback({
        type: 'error',
        text: err.message || 'Gagal memperbarui status reservasi.',
      });
    } finally {
      setProcessingId(null);
    }
  }

  const handleExportCsv = () => {
    const today = new Date().toISOString().slice(0, 10);
    const headers = [
      'No.',
      'Pemohon',
      'Instansi',
      'Fasilitas',
      'Keperluan',
      'Tanggal',
      'Jam',
      'Status',
      'Diperiksa Oleh',
      'Dibuat Pada',
    ];
    const rows = filteredReservations.map((r, idx) => [
      idx + 1,
      profilesMap[r.user_id]?.full_name || 'Pengguna',
      profilesMap[r.user_id]?.institution || '-',
      r.facility_name,
      r.purpose,
      formatDateId(r.reservation_date),
      `${(r.start_time || '').slice(0, 5)} - ${(r.end_time || '').slice(0, 5)}`,
      r.status,
      profilesMap[r.reviewed_by]?.full_name || '-',
      formatDateTimeId(r.created_at),
    ]);
    exportToCsv(`data-reservasi-lentera-${today}.csv`, headers, rows);
  };

  const columns = [
    {
      key: 'facility',
      header: 'Fasilitas & Pemohon',
      render: (row) => {
        const requester = profilesMap[row.user_id];
        return (
          <div className="min-w-[200px]">
            <strong className="text-sm font-semibold text-navy-900 block">
              {row.facility_name}
            </strong>
            <span className="text-xs text-slate-500 block">
              Oleh: {requester?.full_name || 'Pengguna'}
              {requester?.institution ? ` (${requester.institution})` : ''}
            </span>
            <p className="text-xs text-slate-600 mt-1 mb-0 line-clamp-2">{row.purpose}</p>
          </div>
        );
      },
    },
    {
      key: 'schedule',
      header: 'Jadwal Penggunaan',
      render: (row) => (
        <span className="text-xs text-slate-700 whitespace-nowrap">
          {formatDateId(row.reservation_date)}
          <br />
          {(row.start_time || '').slice(0, 5)} - {(row.end_time || '').slice(0, 5)} WIB
        </span>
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
      render: (row) => {
        const isProcessing = processingId === row.id;
        return (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDetailReservation(row)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-navy-900 text-xs font-semibold"
            >
              <Eye className="w-3.5 h-3.5 text-teal-600" />
              <span>Detail</span>
            </button>

            {row.status === 'pending' && canVerify && (
              <>
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => handleProcessReservation(row, 'approved')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
                >
                  {isProcessing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  <span>Setujui</span>
                </button>
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => handleProcessReservation(row, 'rejected')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Tolak</span>
                </button>
              </>
            )}

            {row.status === 'approved' && canVerify && (
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => handleProcessReservation(row, 'completed')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-navy-900 text-xs font-semibold"
              >
                {isProcessing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Tandai Selesai</span>
              </button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <DashboardLayout
      role={role}
      title={role === 'admin' ? 'Data & Manajemen Reservasi' : 'Antrean Reservasi Fasilitas'}
      subtitle="Kelola pengajuan peminjaman ruang diskusi, aula literasi, dan layanan fasilitas."
    >
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <StatCard label="Total Reservasi" value={stats.total} note="Seluruh pengajuan" icon={CalendarCheck} accent="navy" />
        <StatCard label="Menunggu" value={stats.pending} note="Perlu ditinjau" icon={Clock} accent="amber" />
        <StatCard label="Disetujui" value={stats.approved} note="Siap digunakan" icon={CheckCircle2} accent="teal" />
        <StatCard label="Selesai / Ditolak" value={stats.closed} note="Riwayat selesai" icon={XCircle} accent="navy" />
      </section>

      {feedback && !detailReservation && (
        <div
          role="status"
          className={`flex items-start gap-2.5 p-4 rounded-xl border text-sm font-medium mb-6 ${
            feedback.type === 'success'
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
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 mb-5">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-navy-900 m-0">
              Daftar Pengajuan Reservasi
            </h2>
            <p className="text-xs text-slate-500 mt-1 mb-0">
              Menampilkan {filteredReservations.length} dari {reservations.length} reservasi.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 no-print">
            <div className="relative min-w-[200px] flex-1 sm:flex-initial">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari fasilitas, keperluan, pemohon..."
                className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:border-teal-600"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white"
            >
              <option value="all">Semua Status</option>
              <option value="pending">Menunggu</option>
              <option value="approved">Disetujui</option>
              <option value="completed">Selesai</option>
              <option value="rejected">Ditolak</option>
              <option value="cancelled">Dibatalkan</option>
            </select>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredReservations.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Ekspor CSV</span>
            </button>

            <button
              type="button"
              onClick={printCurrentReport}
              disabled={filteredReservations.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-navy-900 text-xs font-semibold"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak / PDF</span>
            </button>

            <button
              type="button"
              onClick={fetchReservations}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-navy-900 text-xs font-semibold"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-slate-500">
            <Loader2 className="w-7 h-7 animate-spin text-teal-600 mx-auto mb-2" />
            <p className="text-sm m-0">Memuat data reservasi...</p>
          </div>
        ) : (
          <DataTable
            columns={columns}
            rows={filteredReservations}
            emptyMessage="Belum ada pengajuan reservasi yang sesuai."
          />
        )}
      </section>

      {/* Modal Detail & Verifikasi Reservasi */}
      <Modal
        isOpen={Boolean(detailReservation)}
        onClose={() => !processingId && setDetailReservation(null)}
        title={detailReservation?.facility_name || 'Detail Reservasi'}
        badge={detailReservation && <StatusBadge status={detailReservation.status} />}
      >
        {detailReservation && (
          <div className="space-y-4 text-xs text-slate-600">
            {feedback && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs">
                {feedback.text}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3.5">
              <div>
                <strong className="text-navy-900 block">Pemohon</strong>
                <span>{profilesMap[detailReservation.user_id]?.full_name || 'Pengguna'}</span>
                {profilesMap[detailReservation.user_id]?.institution && (
                  <span className="block text-slate-400">
                    {profilesMap[detailReservation.user_id].institution}
                  </span>
                )}
              </div>
              <div>
                <strong className="text-navy-900 block">Jadwal Penggunaan</strong>
                <span>
                  {formatDateId(detailReservation.reservation_date)} •{' '}
                  {(detailReservation.start_time || '').slice(0, 5)} -{' '}
                  {(detailReservation.end_time || '').slice(0, 5)} WIB
                </span>
              </div>
              <div>
                <strong className="text-navy-900 block">Diajukan Pada</strong>
                <span>{formatDateTimeId(detailReservation.created_at)}</span>
              </div>
              {detailReservation.reviewed_by && (
                <div>
                  <strong className="text-navy-900 block">Diperiksa Oleh</strong>
                  <span>
                    {profilesMap[detailReservation.reviewed_by]?.full_name || 'Petugas / Admin'}
                  </span>
                </div>
              )}
            </div>

            <div>
              <strong className="text-navy-900 block mb-1">Keperluan</strong>
              <p className="bg-slate-50 p-3 rounded-xl m-0 whitespace-pre-line">
                {detailReservation.purpose}
              </p>
            </div>

            {detailReservation.status === 'pending' && canVerify && (
              <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  disabled={Boolean(processingId)}
                  onClick={() => handleProcessReservation(detailReservation, 'rejected')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold"
                >
                  {processingId && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Tolak</span>
                </button>
                <button
                  type="button"
                  disabled={Boolean(processingId)}
                  onClick={() => handleProcessReservation(detailReservation, 'approved')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
                >
                  {processingId && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Setujui Reservasi</span>
                </button>
              </div>
            )}

            {detailReservation.status === 'approved' && canVerify && (
              <div className="flex justify-end pt-3 border-t border-slate-200">
                <button
                  type="button"
                  disabled={Boolean(processingId)}
                  onClick={() => handleProcessReservation(detailReservation, 'completed')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold"
                >
                  {processingId && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Tandai Selesai</span>
                </button>
              </div>
            )}
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}
