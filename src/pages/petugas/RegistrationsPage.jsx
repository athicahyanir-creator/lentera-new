import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileCheck2,
  Loader2,
  RefreshCw,
  Search,
  XCircle,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import DataTable from '../../components/common/DataTable';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { logActivity, sendUserNotification } from '../../services/lenteraService';

const STATUS_OPTIONS = [
  { value: 'all', label: 'Semua Status' },
  { value: 'pending', label: 'Menunggu (Pending)' },
  { value: 'approved', label: 'Disetujui (Approved)' },
  { value: 'rejected', label: 'Ditolak (Rejected)' },
  { value: 'attended', label: 'Sudah Hadir (Attended)' },
  { value: 'cancelled', label: 'Dibatalkan (Cancelled)' },
];

function formatDateTime(dateValue) {
  if (!dateValue) return '-';
  return new Date(dateValue).toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDate(dateValue) {
  if (!dateValue) return '-';
  return new Date(`${dateValue}T00:00:00`).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function PetugasRegistrationsPage() {
  const { user } = useAuth();

  const [registrations, setRegistrations] = useState([]);
  const [profilesMap, setProfilesMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [feedback, setFeedback] = useState(null);

  const fetchRegistrations = useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const { data: regData, error: regError } = await supabase
        .from('registrations')
        .select(`
          id,
          program_id,
          user_id,
          status,
          notes,
          registered_at,
          programs (
            id,
            title,
            category,
            location,
            start_date,
            end_date
          )
        `)
        .order('registered_at', { ascending: false });

      if (regError) throw regError;

      const list = regData || [];
      setRegistrations(list);

      const userIds = Array.from(
        new Set(list.map((item) => item.user_id).filter(Boolean))
      );

      if (userIds.length > 0) {
        const { data: profileData, error: profileError } = await supabase
          .from('profiles')
          .select('id, full_name, phone, institution')
          .in('id', userIds);

        if (profileError) {
          console.warn('Profil pendaftar tidak dapat dimuat penuh:', profileError);
          setProfilesMap({});
        } else {
          const map = {};
          (profileData || []).forEach((profile) => {
            map[profile.id] = profile;
          });
          setProfilesMap(map);
        }
      } else {
        setProfilesMap({});
      }
    } catch (err) {
      console.error('Gagal memuat data pendaftaran:', err);
      setFeedback({
        type: 'error',
        text: err.message || 'Gagal memuat daftar pendaftaran dari Supabase.',
      });
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchRegistrations();
  }, [fetchRegistrations]);

  const stats = useMemo(() => {
    const total = registrations.length;
    const pending = registrations.filter((r) => r.status === 'pending').length;
    const approved = registrations.filter(
      (r) => r.status === 'approved' || r.status === 'attended'
    ).length;
    const rejected = registrations.filter((r) => r.status === 'rejected').length;

    return { total, pending, approved, rejected };
  }, [registrations]);

  const filteredRegistrations = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return registrations
      .filter((item) => {
        const matchesStatus =
          statusFilter === 'all' || item.status === statusFilter;

        if (!matchesStatus) return false;
        if (!keyword) return true;

        const profile = profilesMap[item.user_id];
        const applicantName = (profile?.full_name || '').toLowerCase();
        const institution = (profile?.institution || '').toLowerCase();
        const programTitle = (item.programs?.title || '').toLowerCase();
        const category = (item.programs?.category || '').toLowerCase();
        const notes = (item.notes || '').toLowerCase();

        return (
          applicantName.includes(keyword) ||
          institution.includes(keyword) ||
          programTitle.includes(keyword) ||
          category.includes(keyword) ||
          notes.includes(keyword)
        );
      })
      .sort((a, b) => {
        if (a.status === 'pending' && b.status !== 'pending') return -1;
        if (a.status !== 'pending' && b.status === 'pending') return 1;
        return new Date(b.registered_at) - new Date(a.registered_at);
      });
  }, [registrations, profilesMap, search, statusFilter]);

  async function handleUpdateStatus(registration, nextStatus) {
    if (!registration?.id || registration.status !== 'pending') return;

    setFeedback(null);
    setProcessingId(registration.id);

    const applicantName =
      profilesMap[registration.user_id]?.full_name || 'Peserta';
    const programTitle = registration.programs?.title || 'program ini';

    try {
      const { data: updated, error: updateError } = await supabase
        .from('registrations')
        .update({ status: nextStatus })
        .eq('id', registration.id)
        .eq('status', 'pending')
        .select('id, status')
        .maybeSingle();

      if (updateError) throw updateError;

      if (!updated) {
        throw new Error(
          'Status pendaftaran tidak dapat diubah. Kemungkinan data sudah diproses sebelumnya atau akses ditolak.'
        );
      }

      await Promise.all([
        sendUserNotification({
          targetUserId: registration.user_id,
          title:
            nextStatus === 'approved'
              ? 'Pendaftaran Disetujui'
              : 'Pendaftaran Ditolak',
          message:
            nextStatus === 'approved'
              ? `Pendaftaran Anda pada "${programTitle}" telah disetujui. QR presensi sudah tersedia di Riwayat Pendaftaran.`
              : `Mohon maaf, pendaftaran Anda pada "${programTitle}" belum dapat disetujui.`,
          type: nextStatus === 'approved' ? 'success' : 'warning',
          link: '/masyarakat/registrations',
        }),
        logActivity({
          userId: user.id,
          action: `${nextStatus.toUpperCase()}_REGISTRATION`,
          entityType: 'registration',
          entityId: registration.id,
          description: `Petugas ${
            nextStatus === 'approved' ? 'menyetujui' : 'menolak'
          } pendaftaran ${applicantName} pada "${programTitle}".`,
        }),
      ]);

      setFeedback({
        type: 'success',
        text:
          nextStatus === 'approved'
            ? `Pendaftaran "${applicantName}" pada "${programTitle}" berhasil disetujui.`
            : `Pendaftaran "${applicantName}" pada "${programTitle}" telah ditolak.`,
      });

      await fetchRegistrations();
    } catch (err) {
      console.error('Gagal memperbarui status pendaftaran:', err);
      setFeedback({
        type: 'error',
        text:
          err.message ||
          'Gagal memperbarui status pendaftaran. Silakan coba kembali.',
      });
    } finally {
      setProcessingId(null);
    }
  }

  const columns = [
    {
      key: 'applicant',
      header: 'Pendaftar',
      render: (row) => {
        const profile = profilesMap[row.user_id];
        return (
          <div className="min-w-[160px]">
            <strong className="text-sm font-semibold text-navy-900 block">
              {profile?.full_name || 'Nama belum tersedia'}
            </strong>
            <span className="text-xs text-slate-500 block">
              {profile?.institution || 'Masyarakat Umum'}
              {profile?.phone ? ` • ${profile.phone}` : ''}
            </span>
          </div>
        );
      },
    },
    {
      key: 'program',
      header: 'Program Literasi',
      render: (row) => (
        <div className="min-w-[200px]">
          <strong className="text-sm font-semibold text-navy-900 block">
            {row.programs?.title || 'Program tidak ditemukan'}
          </strong>
          <div className="flex flex-wrap items-center gap-1.5 mt-1">
            {row.programs?.category && (
              <StatusBadge status="navy" label={row.programs.category} />
            )}
            {row.programs?.start_date && (
              <span className="text-[11px] text-slate-500">
                Mulai {formatDate(row.programs.start_date)}
              </span>
            )}
          </div>
          {row.notes && (
            <p className="text-xs text-slate-500 mt-1.5 mb-0 italic">
              Catatan: {row.notes}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'registered_at',
      header: 'Tanggal Pendaftaran',
      render: (row) => (
        <span className="text-xs text-slate-600 whitespace-nowrap">
          {formatDateTime(row.registered_at)}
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
      header: 'Aksi Verifikasi',
      render: (row) => {
        if (row.status !== 'pending') {
          return (
            <span className="text-xs text-slate-400 whitespace-nowrap">
              Sudah diproses
            </span>
          );
        }

        const isRowProcessing = processingId === row.id;

        return (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isRowProcessing || processingId !== null}
              onClick={() => handleUpdateStatus(row, 'approved')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs font-semibold transition-colors shadow-sm"
            >
              {isRowProcessing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              <span>Setujui</span>
            </button>

            <button
              type="button"
              disabled={isRowProcessing || processingId !== null}
              onClick={() => handleUpdateStatus(row, 'rejected')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 disabled:opacity-60 disabled:cursor-not-allowed text-red-700 text-xs font-semibold transition-colors"
            >
              <XCircle className="w-3.5 h-3.5" />
              <span>Tolak</span>
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <DashboardLayout
      role="petugas"
      title="Antrean & Verifikasi Pendaftaran"
      subtitle="Tinjau pendaftaran peserta program literasi, lalu setujui atau tolak pengajuan berstatus pending."
    >
      {/* Kartu Statistik */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <StatCard
          label="Total Pendaftaran"
          value={stats.total}
          note="Seluruh data pendaftaran"
          icon={FileCheck2}
          accent="navy"
        />
        <StatCard
          label="Menunggu Verifikasi"
          value={stats.pending}
          note="Berstatus pending"
          icon={Clock}
          accent="amber"
        />
        <StatCard
          label="Disetujui / Hadir"
          value={stats.approved}
          note="Siap & sudah mengikuti program"
          icon={ClipboardCheck}
          accent="teal"
        />
        <StatCard
          label="Ditolak"
          value={stats.rejected}
          note="Pengajuan ditolak petugas"
          icon={XCircle}
          accent="navy"
        />
      </section>

      {/* Feedback Banner */}
      {feedback && (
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

      {/* Panel Daftar Pendaftaran */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-5">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-navy-900 m-0">
              Daftar Pendaftaran Masyarakat
            </h2>
            <p className="text-xs text-slate-500 mt-1 mb-0">
              Menampilkan {filteredRegistrations.length} dari {registrations.length} pendaftaran.
            </p>
          </div>

          {/* Pencarian & Filter */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative min-w-[230px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari pendaftar atau program..."
                aria-label="Cari pendaftar atau program"
                className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm text-slate-900 bg-white focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter status pendaftaran"
              className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm text-slate-800 bg-white focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={fetchRegistrations}
              disabled={loading}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-60 text-navy-900 text-xs font-semibold transition-colors shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Muat Ulang</span>
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-14 text-center text-slate-500">
            <Loader2 className="w-7 h-7 animate-spin text-teal-600 mx-auto mb-3" />
            <p className="text-sm m-0">Memuat data pendaftaran dari Supabase...</p>
          </div>
        ) : (
          <DataTable
            columns={columns}
            rows={filteredRegistrations}
            emptyMessage={
              search || statusFilter !== 'all'
                ? 'Tidak ada pendaftaran yang cocok dengan pencarian atau filter status.'
                : 'Belum ada data pendaftaran masyarakat.'
            }
          />
        )}
      </section>
    </DashboardLayout>
  );
}
