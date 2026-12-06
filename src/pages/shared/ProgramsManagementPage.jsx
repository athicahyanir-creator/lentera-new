import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookMarked,
  CheckCircle2,
  Edit3,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import DataTable from '../../components/common/DataTable';
import Modal from '../../components/common/Modal';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { formatDateId, logActivity } from '../../services/lenteraService';

const EMPTY_FORM = {
  title: '',
  category: 'Literasi Digital',
  description: '',
  location: '',
  start_date: '',
  end_date: '',
  quota: 30,
  status: 'published',
};

const CATEGORIES = [
  'Literasi Digital',
  'Literasi Baca-Tulis',
  'Literasi Anak',
  'Kearsipan & Tata Kelola',
  'Literasi Finansial',
  'Pengembangan Komunitas',
];

const STATUS_OPTIONS = [
  { value: 'draft', label: 'Draf' },
  { value: 'published', label: 'Dipublikasikan' },
  { value: 'ongoing', label: 'Berlangsung' },
  { value: 'completed', label: 'Selesai' },
  { value: 'archived', label: 'Diarsipkan' },
];

export default function ProgramsManagementPage({ role = 'admin' }) {
  const { user } = useAuth();

  const [programs, setPrograms] = useState([]);
  const [regCounts, setRegCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [feedback, setFeedback] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProgram, setEditingProgram] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [confirmDeleteProgram, setConfirmDeleteProgram] = useState(null);

  const fetchPrograms = useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const [progRes, regRes] = await Promise.all([
        supabase
          .from('programs')
          .select(
            'id, title, description, category, location, start_date, end_date, quota, status, created_at'
          )
          .order('start_date', { ascending: true }),
        supabase.from('registrations').select('program_id, status'),
      ]);

      if (progRes.error) throw progRes.error;
      setPrograms(progRes.data || []);

      const counts = {};
      (regRes.data || []).forEach((r) => {
        if (r.status !== 'cancelled' && r.status !== 'rejected') {
          counts[r.program_id] = (counts[r.program_id] || 0) + 1;
        }
      });
      setRegCounts(counts);
    } catch (err) {
      console.error('Gagal memuat daftar program:', err);
      setFeedback({
        type: 'error',
        text: err.message || 'Gagal memuat daftar program dari Supabase.',
      });
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchPrograms();
  }, [fetchPrograms]);

  const stats = useMemo(() => {
    const total = programs.length;
    const published = programs.filter((p) => p.status === 'published').length;
    const ongoing = programs.filter((p) => p.status === 'ongoing').length;
    const draftOrArchived = programs.filter(
      (p) => p.status === 'draft' || p.status === 'archived'
    ).length;
    return { total, published, ongoing, draftOrArchived };
  }, [programs]);

  const filteredPrograms = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return programs.filter((p) => {
      const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
      if (!matchesStatus) return false;
      if (!keyword) return true;
      return (
        (p.title || '').toLowerCase().includes(keyword) ||
        (p.category || '').toLowerCase().includes(keyword) ||
        (p.location || '').toLowerCase().includes(keyword)
      );
    });
  }, [programs, search, statusFilter]);

  const openCreateModal = () => {
    setEditingProgram(null);
    setForm(EMPTY_FORM);
    setFeedback(null);
    setModalOpen(true);
  };

  const openEditModal = (program) => {
    setEditingProgram(program);
    setForm({
      title: program.title || '',
      category: program.category || 'Literasi Digital',
      description: program.description || '',
      location: program.location || '',
      start_date: program.start_date || '',
      end_date: program.end_date || '',
      quota: program.quota ?? 30,
      status: program.status || 'published',
    });
    setFeedback(null);
    setModalOpen(true);
  };

  async function handleSaveProgram(e) {
    e.preventDefault();
    if (!user?.id) return;

    const trimmedTitle = form.title.trim();
    const trimmedLocation = form.location.trim();
    const trimmedDesc = form.description.trim();
    const numericQuota = Number(form.quota);

    if (!trimmedTitle || !trimmedLocation || !trimmedDesc || !form.start_date) {
      setFeedback({
        type: 'error',
        text: 'Judul, deskripsi, lokasi, dan tanggal mulai wajib diisi.',
      });
      return;
    }

    if (form.end_date && form.end_date < form.start_date) {
      setFeedback({
        type: 'error',
        text: 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai.',
      });
      return;
    }

    if (!Number.isFinite(numericQuota) || numericQuota < 1) {
      setFeedback({
        type: 'error',
        text: 'Kuota peserta minimal 1 orang.',
      });
      return;
    }

    setSaving(true);
    setFeedback(null);

    const payload = {
      title: trimmedTitle,
      category: form.category,
      description: trimmedDesc,
      location: trimmedLocation,
      start_date: form.start_date,
      end_date: form.end_date || form.start_date,
      quota: numericQuota,
      status: form.status,
    };

    try {
      if (editingProgram) {
        const { error } = await supabase
          .from('programs')
          .update(payload)
          .eq('id', editingProgram.id);

        if (error) throw error;

        await logActivity({
          userId: user.id,
          action: 'UPDATE_PROGRAM',
          entityType: 'program',
          entityId: editingProgram.id,
          description: `Memperbarui program "${trimmedTitle}".`,
        });

        setFeedback({
          type: 'success',
          text: `Program "${trimmedTitle}" berhasil diperbarui.`,
        });
      } else {
        const { data: inserted, error } = await supabase
          .from('programs')
          .insert(payload)
          .select('id')
          .single();

        if (error) throw error;

        await logActivity({
          userId: user.id,
          action: 'CREATE_PROGRAM',
          entityType: 'program',
          entityId: inserted?.id,
          description: `Menambahkan program baru "${trimmedTitle}".`,
        });

        setFeedback({
          type: 'success',
          text: `Program baru "${trimmedTitle}" berhasil ditambahkan.`,
        });
      }

      setModalOpen(false);
      await fetchPrograms();
    } catch (err) {
      console.error('Gagal menyimpan program:', err);
      setFeedback({
        type: 'error',
        text: err.message || 'Gagal menyimpan data program.',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteProgram() {
    if (!confirmDeleteProgram?.id || !user?.id) return;

    setDeletingId(confirmDeleteProgram.id);
    setFeedback(null);

    try {
      const { error } = await supabase
        .from('programs')
        .delete()
        .eq('id', confirmDeleteProgram.id);

      if (error) throw error;

      await logActivity({
        userId: user.id,
        action: 'DELETE_PROGRAM',
        entityType: 'program',
        entityId: confirmDeleteProgram.id,
        description: `Menghapus program "${confirmDeleteProgram.title}".`,
      });

      setFeedback({
        type: 'success',
        text: `Program "${confirmDeleteProgram.title}" telah dihapus.`,
      });
      setConfirmDeleteProgram(null);
      await fetchPrograms();
    } catch (err) {
      console.error('Gagal menghapus program:', err);
      setFeedback({
        type: 'error',
        text:
          err.message ||
          'Program tidak dapat dihapus (kemungkinan sudah memiliki data pendaftaran terkait). Gunakan status Diarsipkan.',
      });
    } finally {
      setDeletingId(null);
    }
  }

  const columns = [
    {
      key: 'title',
      header: 'Program Literasi',
      render: (row) => (
        <div className="min-w-[210px]">
          <strong className="text-sm font-semibold text-navy-900 block">
            {row.title}
          </strong>
          <div className="flex flex-wrap items-center gap-1.5 mt-1">
            <StatusBadge status="navy" label={row.category || 'Literasi'} />
            <span className="text-xs text-slate-500">{row.location}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'schedule',
      header: 'Jadwal',
      render: (row) => (
        <span className="text-xs text-slate-600 whitespace-nowrap">
          {formatDateId(row.start_date)}
          {row.end_date && row.end_date !== row.start_date
            ? ` - ${formatDateId(row.end_date)}`
            : ''}
        </span>
      ),
    },
    {
      key: 'quota',
      header: 'Pendaftar / Kuota',
      render: (row) => (
        <span className="text-xs font-semibold text-navy-900">
          {regCounts[row.id] || 0} / {row.quota ?? '-'}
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
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openEditModal(row)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-navy-900 text-xs font-semibold"
          >
            <Edit3 className="w-3.5 h-3.5 text-teal-600" />
            <span>Edit</span>
          </button>
          <button
            type="button"
            onClick={() => setConfirmDeleteProgram(row)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Hapus</span>
          </button>
        </div>
      ),
    },
  ];

  return (
    <DashboardLayout
      role={role}
      title="Manajemen Program Literasi"
      subtitle="Tambah, perbarui, publikasikan, atau arsipkan program edukasi dan literasi LENTERA."
    >
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <StatCard label="Total Program" value={stats.total} note="Seluruh program" icon={BookMarked} accent="navy" />
        <StatCard label="Dipublikasikan" value={stats.published} note="Terbuka untuk pendaftaran" icon={CheckCircle2} accent="teal" />
        <StatCard label="Berlangsung" value={stats.ongoing} note="Sedang berjalan" icon={BookMarked} accent="teal" />
        <StatCard label="Draf / Arsip" value={stats.draftOrArchived} note="Belum/tidak dipublikasikan" icon={BookMarked} accent="amber" />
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
              Daftar Program Literasi
            </h2>
            <p className="text-xs text-slate-500 mt-1 mb-0">
              Menampilkan {filteredPrograms.length} dari {programs.length} program.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[200px] flex-1 sm:flex-initial">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari program atau lokasi..."
                className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:border-teal-600"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white"
            >
              <option value="all">Semua Status</option>
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={fetchPrograms}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-navy-900 text-xs font-semibold"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>

            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Program</span>
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-slate-500">
            <Loader2 className="w-7 h-7 animate-spin text-teal-600 mx-auto mb-2" />
            <p className="text-sm m-0">Memuat daftar program...</p>
          </div>
        ) : (
          <DataTable
            columns={columns}
            rows={filteredPrograms}
            emptyMessage="Belum ada program literasi yang sesuai."
          />
        )}
      </section>

      {/* Modal Tambah / Edit Program */}
      <Modal
        isOpen={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editingProgram ? 'Edit Program Literasi' : 'Tambah Program Baru'}
      >
        {feedback && modalOpen && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs mb-4">
            {feedback.text}
          </div>
        )}

        <form onSubmit={handleSaveProgram} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-navy-900 mb-1">
              Judul Program
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              required
              placeholder="Contoh: Kelas Literasi Digital Pelajar"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1">
                Kategori
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1">
                Lokasi Kegiatan
              </label>
              <input
                type="text"
                value={form.location}
                onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
                required
                placeholder="Contoh: Aula Literasi Terpadu"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1">
                Kuota Peserta
              </label>
              <input
                type="number"
                min={1}
                value={form.quota}
                onChange={(e) => setForm((p) => ({ ...p, quota: e.target.value }))}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1">
                Tanggal Mulai
              </label>
              <input
                type="date"
                value={form.start_date}
                onChange={(e) => setForm((p) => ({ ...p, start_date: e.target.value }))}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1">
                Tanggal Selesai (Opsional)
              </label>
              <input
                type="date"
                value={form.end_date}
                onChange={(e) => setForm((p) => ({ ...p, end_date: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-navy-900 mb-1">
              Deskripsi Program
            </label>
            <textarea
              rows={4}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              required
              placeholder="Jelaskan tujuan, sasaran peserta, dan materi kegiatan..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-600"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => setModalOpen(false)}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-xs font-semibold"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{editingProgram ? 'Simpan Perubahan' : 'Publikasikan Program'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Konfirmasi Hapus */}
      <Modal
        isOpen={Boolean(confirmDeleteProgram)}
        onClose={() => !deletingId && setConfirmDeleteProgram(null)}
        title="Hapus Program Literasi?"
      >
        <p className="text-sm text-slate-600 mb-5">
          Anda yakin ingin menghapus program{' '}
          <strong className="text-navy-900">{confirmDeleteProgram?.title}</strong>? Tindakan
          ini tidak dapat dibatalkan.
        </p>
        <div className="flex justify-end gap-2.5">
          <button
            type="button"
            disabled={Boolean(deletingId)}
            onClick={() => setConfirmDeleteProgram(null)}
            className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={Boolean(deletingId)}
            onClick={handleDeleteProgram}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
          >
            {deletingId && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Ya, Hapus</span>
          </button>
        </div>
      </Modal>
    </DashboardLayout>
  );
}
