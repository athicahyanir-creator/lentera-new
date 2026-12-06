import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Eye,
  Loader2,
  Plus,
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
  formatDateId,
  formatDateTimeId,
} from '../../services/lenteraService';

const FACILITIES = [
  'Ruang Diskusi Kolaborasi A',
  'Ruang Diskusi Kolaborasi B',
  'Aula Literasi Terpadu',
  'Ruang Audio Visual',
  'Zona Anak & Mendongeng',
  'Pojok Baca Komunitas',
];

export default function UserReservationsPage({ role = 'masyarakat' }) {
  const { user } = useAuth();

  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [cancellingId, setCancellingId] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [detailItem, setDetailItem] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [feedback, setFeedback] = useState(null);

  const [form, setForm] = useState({
    facility_name: FACILITIES[0],
    purpose: '',
    reservation_date: '',
    start_time: '09:00',
    end_time: '11:00',
  });

  const fetchMyReservations = useCallback(async () => {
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
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setReservations(data || []);
    } catch (err) {
      console.error('Gagal memuat reservasi:', err);
      setFeedback({
        type: 'error',
        text: err.message || 'Gagal memuat daftar reservasi Anda.',
      });
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchMyReservations();
  }, [fetchMyReservations]);

  const stats = useMemo(() => {
    const total = reservations.length;
    const pending = reservations.filter((r) => r.status === 'pending').length;
    const approved = reservations.filter((r) => r.status === 'approved').length;
    const completed = reservations.filter((r) => r.status === 'completed').length;
    return { total, pending, approved, completed };
  }, [reservations]);

  const filteredReservations = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return reservations.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!keyword) return true;
      return (
        (r.facility_name || '').toLowerCase().includes(keyword) ||
        (r.purpose || '').toLowerCase().includes(keyword)
      );
    });
  }, [reservations, search, statusFilter]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!user?.id) return;

    setFeedback(null);
    const trimmedPurpose = form.purpose.trim();

    if (!form.facility_name || !trimmedPurpose || !form.reservation_date) {
      setFeedback({
        type: 'error',
        text: 'Fasilitas, keperluan, dan tanggal reservasi wajib diisi.',
      });
      return;
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    if (form.reservation_date < todayStr) {
      setFeedback({
        type: 'error',
        text: 'Tanggal reservasi tidak boleh di masa lalu.',
      });
      return;
    }

    if (!form.start_time || !form.end_time || form.end_time <= form.start_time) {
      setFeedback({
        type: 'error',
        text: 'Jam selesai harus lebih akhir daripada jam mulai.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase
        .from('reservations')
        .insert({
          user_id: user.id,
          facility_name: form.facility_name,
          purpose: trimmedPurpose,
          reservation_date: form.reservation_date,
          start_time: form.start_time,
          end_time: form.end_time,
          status: 'pending',
        })
        .select('id')
        .single();

      if (error) throw error;

      setFeedback({
        type: 'success',
        text: `Pengajuan reservasi "${form.facility_name}" berhasil dikirim dan menunggu persetujuan petugas.`,
      });
      setModalOpen(false);
      setForm({
        facility_name: FACILITIES[0],
        purpose: '',
        reservation_date: '',
        start_time: '09:00',
        end_time: '11:00',
      });
      await fetchMyReservations();
    } catch (err) {
      console.error('Gagal mengirim reservasi:', err);
      setFeedback({
        type: 'error',
        text: err.message || 'Gagal mengajukan reservasi ke Supabase.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancel(item) {
    if (!item?.id || item.status !== 'pending' || !user?.id) return;

    setCancellingId(item.id);
    setFeedback(null);
    try {
      const { error } = await supabase
        .from('reservations')
        .update({ status: 'cancelled' })
        .eq('id', item.id)
        .eq('user_id', user.id)
        .eq('status', 'pending');

      if (error) throw error;

      setFeedback({
        type: 'success',
        text: `Reservasi "${item.facility_name}" berhasil dibatalkan.`,
      });
      setDetailItem(null);
      await fetchMyReservations();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.message || 'Gagal membatalkan reservasi.',
      });
    } finally {
      setCancellingId(null);
    }
  }

  const columns = [
    {
      key: 'facility',
      header: 'Fasilitas & Keperluan',
      render: (row) => (
        <div>
          <strong className="text-sm font-semibold text-navy-900 block">
            {row.facility_name}
          </strong>
          <p className="text-xs text-slate-600 mt-0.5 mb-0 line-clamp-2">
            {row.purpose}
          </p>
        </div>
      ),
    },
    {
      key: 'schedule',
      header: 'Tanggal & Jam',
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
      render: (row) => (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setDetailItem(row)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-navy-900 text-xs font-semibold"
          >
            <Eye className="w-3.5 h-3.5 text-teal-600" />
            <span>Detail</span>
          </button>

          {row.status === 'pending' && (
            <button
              type="button"
              disabled={cancellingId === row.id}
              onClick={() => handleCancel(row)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold"
            >
              {cancellingId === row.id ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <XCircle className="w-3.5 h-3.5" />
              )}
              <span>Batalkan</span>
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <DashboardLayout
      role={role}
      title={role === 'mitra' ? 'Reservasi Ruang & Fasilitas' : 'Reservasi Layanan'}
      subtitle="Ajukan peminjaman ruang literasi, ruang diskusi, atau fasilitas layanan dan pantau status persetujuannya."
    >
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <StatCard label="Total Pengajuan" value={stats.total} note="Seluruh reservasi Anda" icon={Building2} accent="navy" />
        <StatCard label="Menunggu" value={stats.pending} note="Menunggu verifikasi petugas" icon={Clock} accent="amber" />
        <StatCard label="Disetujui" value={stats.approved} note="Siap digunakan" icon={CalendarCheck} accent="teal" />
        <StatCard label="Selesai" value={stats.completed} note="Kegiatan telah terlaksana" icon={CheckCircle2} accent="teal" />
      </section>

      {feedback && !modalOpen && (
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
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-5">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-navy-900 m-0">
              Riwayat Reservasi Saya
            </h2>
            <p className="text-xs text-slate-500 mt-1 mb-0">
              Menampilkan {filteredReservations.length} dari {reservations.length} pengajuan reservasi.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[200px] flex-1 sm:flex-initial">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari fasilitas atau keperluan..."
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
              onClick={fetchMyReservations}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-navy-900 text-xs font-semibold"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => {
                setFeedback(null);
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>Ajukan Reservasi</span>
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-slate-500">
            <Loader2 className="w-7 h-7 animate-spin text-teal-600 mx-auto mb-2" />
            <p className="text-sm m-0">Memuat daftar reservasi...</p>
          </div>
        ) : (
          <DataTable
            columns={columns}
            rows={filteredReservations}
            emptyMessage="Anda belum memiliki pengajuan reservasi yang sesuai."
          />
        )}
      </section>

      {/* Modal Ajukan Reservasi */}
      <Modal
        isOpen={modalOpen}
        onClose={() => !submitting && setModalOpen(false)}
        title="Ajukan Reservasi Fasilitas"
      >
        {feedback && modalOpen && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs mb-4">
            {feedback.text}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-navy-900 mb-1">
              Ruangan / Fasilitas
            </label>
            <select
              value={form.facility_name}
              onChange={(e) => setForm((p) => ({ ...p, facility_name: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
            >
              {FACILITIES.map((fac) => (
                <option key={fac} value={fac}>
                  {fac}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-navy-900 mb-1">
              Keperluan / Nama Kegiatan
            </label>
            <input
              type="text"
              value={form.purpose}
              onChange={(e) => setForm((p) => ({ ...p, purpose: e.target.value }))}
              required
              placeholder="Contoh: Diskusi bedah buku komunitas literasi"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-navy-900 mb-1">
              Tanggal Penggunaan
            </label>
            <input
              type="date"
              value={form.reservation_date}
              min={new Date().toISOString().slice(0, 10)}
              onChange={(e) =>
                setForm((p) => ({ ...p, reservation_date: e.target.value }))
              }
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1">
                Jam Mulai
              </label>
              <input
                type="time"
                value={form.start_time}
                onChange={(e) => setForm((p) => ({ ...p, start_time: e.target.value }))}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1">
                Jam Selesai
              </label>
              <input
                type="time"
                value={form.end_time}
                onChange={(e) => setForm((p) => ({ ...p, end_time: e.target.value }))}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-600"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => setModalOpen(false)}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-xs font-semibold"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Kirim Pengajuan</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Detail Reservasi */}
      <Modal
        isOpen={Boolean(detailItem)}
        onClose={() => setDetailItem(null)}
        title={detailItem?.facility_name || 'Detail Reservasi'}
        badge={detailItem && <StatusBadge status={detailItem.status} />}
      >
        {detailItem && (
          <div className="space-y-3.5 text-xs text-slate-600">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3.5">
              <div>
                <strong className="text-navy-900 block">Tanggal Penggunaan</strong>
                <span>{formatDateId(detailItem.reservation_date)}</span>
              </div>
              <div>
                <strong className="text-navy-900 block">Waktu</strong>
                <span>
                  {(detailItem.start_time || '').slice(0, 5)} -{' '}
                  {(detailItem.end_time || '').slice(0, 5)} WIB
                </span>
              </div>
              <div>
                <strong className="text-navy-900 block">Diajukan Pada</strong>
                <span>{formatDateTimeId(detailItem.created_at)}</span>
              </div>
              <div>
                <strong className="text-navy-900 block">Status</strong>
                <StatusBadge status={detailItem.status} />
              </div>
            </div>

            <div>
              <strong className="text-navy-900 block mb-1">Keperluan</strong>
              <p className="bg-slate-50 p-3 rounded-xl m-0 whitespace-pre-line">
                {detailItem.purpose}
              </p>
            </div>

            {detailItem.status === 'pending' && (
              <div className="flex justify-end pt-2 border-t border-slate-200">
                <button
                  type="button"
                  disabled={cancellingId === detailItem.id}
                  onClick={() => handleCancel(detailItem)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold"
                >
                  {cancellingId === detailItem.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5" />
                  )}
                  <span>Batalkan Pengajuan</span>
                </button>
              </div>
            )}
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}
