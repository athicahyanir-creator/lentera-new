import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  FileCheck2,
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
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import {
  fetchProfilesMapByIds,
  formatDateTimeId,
  logActivity,
  sendUserNotification,
} from '../../services/lenteraService';
import { exportToCsv, printCurrentReport } from '../../utils/exporters';

export default function RegistrationsMonitorPage() {
  const { user } = useAuth();

  const [registrations, setRegistrations] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [attendanceMap, setAttendanceMap] = useState({});
  const [profilesMap, setProfilesMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [programFilter, setProgramFilter] = useState('all');
  const [feedback, setFeedback] = useState(null);

  const fetchData = useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const [regRes, progRes, attRes] = await Promise.all([
        supabase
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
              location
            )
          `)
          .order('registered_at', { ascending: false }),
        supabase.from('programs').select('id, title').order('title', { ascending: true }),
        supabase.from('attendance').select('registration_id, check_in_at'),
      ]);

      if (regRes.error) throw regRes.error;

      const list = regRes.data || [];
      setRegistrations(list);
      setPrograms(progRes.data || []);

      const attLookup = {};
      (attRes.data || []).forEach((a) => {
        attLookup[a.registration_id] = a.check_in_at;
      });
      setAttendanceMap(attLookup);

      const map = await fetchProfilesMapByIds(list.map((r) => r.user_id));
      setProfilesMap(map);
    } catch (err) {
      console.error('Gagal memuat monitoring pendaftaran:', err);
      setFeedback({
        type: 'error',
        text: err.message || 'Gagal memuat data pendaftaran dan kehadiran.',
      });
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const stats = useMemo(() => {
    const total = registrations.length;
    const pending = registrations.filter((r) => r.status === 'pending').length;
    const approved = registrations.filter((r) => r.status === 'approved').length;
    const attended = registrations.filter(
      (r) => r.status === 'attended' || Boolean(attendanceMap[r.id])
    ).length;
    return { total, pending, approved, attended };
  }, [registrations, attendanceMap]);

  const filteredRows = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return registrations.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (programFilter !== 'all' && String(r.program_id) !== String(programFilter)) {
        return false;
      }
      if (!keyword) return true;
      const p = profilesMap[r.user_id];
      return (
        (p?.full_name || '').toLowerCase().includes(keyword) ||
        (p?.institution || '').toLowerCase().includes(keyword) ||
        (r.programs?.title || '').toLowerCase().includes(keyword)
      );
    });
  }, [registrations, profilesMap, search, statusFilter, programFilter]);

  async function handleUpdateStatus(registration, nextStatus) {
    if (!registration?.id || !user?.id) return;
    setProcessingId(registration.id);
    setFeedback(null);

    try {
      const { data, error } = await supabase
        .from('registrations')
        .update({ status: nextStatus })
        .eq('id', registration.id)
        .eq('status', 'pending')
        .select('id, status')
        .maybeSingle();

      if (error) throw error;
      if (!data) throw new Error('Data pendaftaran sudah diproses sebelumnya.');

      const participantName = profilesMap[registration.user_id]?.full_name || 'Peserta';
      const programTitle = registration.programs?.title || 'Program Literasi';

      await Promise.all([
        sendUserNotification({
          targetUserId: registration.user_id,
          title:
            nextStatus === 'approved'
              ? 'Pendaftaran Program Disetujui'
              : 'Pendaftaran Program Ditolak',
          message:
            nextStatus === 'approved'
              ? `Pendaftaran Anda pada "${programTitle}" telah disetujui. QR presensi sudah tersedia.`
              : `Mohon maaf, pendaftaran Anda pada "${programTitle}" ditolak.`,
          type: nextStatus === 'approved' ? 'success' : 'warning',
          link: '/masyarakat/registrations',
        }),
        logActivity({
          userId: user.id,
          action: `${nextStatus.toUpperCase()}_REGISTRATION`,
          entityType: 'registration',
          entityId: registration.id,
          description: `Admin ${
            nextStatus === 'approved' ? 'menyetujui' : 'menolak'
          } pendaftaran ${participantName} pada ${programTitle}.`,
        }),
      ]);

      setFeedback({
        type: 'success',
        text: `Pendaftaran ${participantName} berhasil diperbarui (${nextStatus}).`,
      });
      await fetchData();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.message || 'Gagal memperbarui status pendaftaran.',
      });
    } finally {
      setProcessingId(null);
    }
  }

  const handleExportCsv = () => {
    const today = new Date().toISOString().slice(0, 10);
    const headers = [
      'No.',
      'Nama Peserta',
      'Instansi',
      'Program',
      'Tanggal Daftar',
      'Status',
      'Waktu Check-In',
    ];
    const rows = filteredRows.map((r, idx) => {
      const p = profilesMap[r.user_id];
      return [
        idx + 1,
        p?.full_name || 'Peserta',
        p?.institution || '-',
        r.programs?.title || '-',
        formatDateTimeId(r.registered_at),
        r.status,
        attendanceMap[r.id] ? formatDateTimeId(attendanceMap[r.id]) : '-',
      ];
    });
    exportToCsv(`monitoring-pendaftaran-lentera-${today}.csv`, headers, rows);
  };

  const columns = [
    {
      key: 'participant',
      header: 'Peserta',
      render: (row) => {
        const p = profilesMap[row.user_id];
        return (
          <div>
            <strong className="text-sm font-semibold text-navy-900 block">
              {p?.full_name || 'Peserta'}
            </strong>
            <span className="text-xs text-slate-500">
              {p?.institution || 'Masyarakat Umum'}
            </span>
          </div>
        );
      },
    },
    {
      key: 'program',
      header: 'Program',
      render: (row) => (
        <div>
          <strong className="text-sm text-navy-900 block">
            {row.programs?.title || '-'}
          </strong>
          <span className="text-xs text-slate-500">{row.programs?.location || '-'}</span>
        </div>
      ),
    },
    {
      key: 'registered_at',
      header: 'Terdaftar & Kehadiran',
      render: (row) => (
        <div className="text-xs text-slate-600 whitespace-nowrap">
          <div>Daftar: {formatDateTimeId(row.registered_at)}</div>
          {attendanceMap[row.id] && (
            <div className="text-teal-700 font-semibold mt-0.5">
              Hadir: {formatDateTimeId(attendanceMap[row.id])}
            </div>
          )}
        </div>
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
      render: (row) =>
        row.status === 'pending' ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={processingId === row.id}
              onClick={() => handleUpdateStatus(row, 'approved')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Setujui</span>
            </button>
            <button
              type="button"
              disabled={processingId === row.id}
              onClick={() => handleUpdateStatus(row, 'rejected')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold"
            >
              <XCircle className="w-3.5 h-3.5" />
              <span>Tolak</span>
            </button>
          </div>
        ) : (
          <span className="text-xs text-slate-400">Terproses</span>
        ),
    },
  ];

  return (
    <DashboardLayout
      role="admin"
      title="Data Pendaftaran & Kehadiran"
      subtitle="Pantau seluruh pendaftaran peserta lintas program dan status presensi kehadiran."
    >
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <StatCard label="Total Pendaftaran" value={stats.total} note="Seluruh pendaftaran" icon={FileCheck2} accent="navy" />
        <StatCard label="Menunggu" value={stats.pending} note="Belum diverifikasi" icon={Clock} accent="amber" />
        <StatCard label="Disetujui" value={stats.approved} note="QR presensi aktif" icon={ClipboardCheck} accent="teal" />
        <StatCard label="Sudah Hadir" value={stats.attended} note="Check-in tercatat" icon={CheckCircle2} accent="teal" />
      </section>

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

      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 mb-5">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-navy-900 m-0">
              Monitoring Pendaftaran Peserta
            </h2>
            <p className="text-xs text-slate-500 mt-1 mb-0">
              Menampilkan {filteredRows.length} dari {registrations.length} data.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 no-print">
            <div className="relative min-w-[200px] flex-1 sm:flex-initial">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari peserta atau program..."
                className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:border-teal-600"
              />
            </div>

            <select
              value={programFilter}
              onChange={(e) => setProgramFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white max-w-[210px]"
            >
              <option value="all">Semua Program</option>
              {programs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white"
            >
              <option value="all">Semua Status</option>
              <option value="pending">Menunggu</option>
              <option value="approved">Disetujui</option>
              <option value="attended">Sudah Hadir</option>
              <option value="rejected">Ditolak</option>
              <option value="cancelled">Dibatalkan</option>
            </select>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredRows.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Ekspor CSV</span>
            </button>

            <button
              type="button"
              onClick={printCurrentReport}
              disabled={filteredRows.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-navy-900 text-xs font-semibold"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak / PDF</span>
            </button>

            <button
              type="button"
              onClick={fetchData}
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
            <p className="text-sm m-0">Memuat data pendaftaran...</p>
          </div>
        ) : (
          <DataTable
            columns={columns}
            rows={filteredRows}
            emptyMessage="Belum ada data pendaftaran yang sesuai."
          />
        )}
      </section>
    </DashboardLayout>
  );
}
