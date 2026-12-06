import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Download,
  Loader2,
  Printer,
  RefreshCw,
  Search,
  Users,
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
} from '../../services/lenteraService';
import { exportToCsv, printCurrentReport } from '../../utils/exporters';

export default function AttendanceRecapPage({ role = 'petugas' }) {
  const { user } = useAuth();

  const [records, setRecords] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [totalEligible, setTotalEligible] = useState(0);
  const [profilesMap, setProfilesMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [programFilter, setProgramFilter] = useState('all');

  const fetchAttendanceRecap = useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');

    try {
      const [attRes, progRes, eligibleRes] = await Promise.all([
        supabase
          .from('attendance')
          .select(`
            id,
            registration_id,
            check_in_at,
            registrations (
              id,
              program_id,
              user_id,
              status,
              programs (
                id,
                title,
                location
              )
            )
          `)
          .order('check_in_at', { ascending: false }),
        supabase.from('programs').select('id, title').order('title', { ascending: true }),
        supabase
          .from('registrations')
          .select('id', { count: 'exact', head: true })
          .in('status', ['approved', 'attended']),
      ]);

      if (attRes.error) throw attRes.error;

      const attList = attRes.data || [];
      setRecords(attList);
      setPrograms(progRes.data || []);
      setTotalEligible(eligibleRes.count || 0);

      const userIds = attList
        .map((item) => item.registrations?.user_id)
        .filter(Boolean);
      const map = await fetchProfilesMapByIds(userIds);
      setProfilesMap(map);
    } catch (err) {
      console.error('Gagal memuat rekap kehadiran:', err);
      setError(err.message || 'Gagal memuat rekap kehadiran dari Supabase.');
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchAttendanceRecap();
  }, [fetchAttendanceRecap]);

  const stats = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const totalAttended = records.length;
    const todayAttended = records.filter(
      (r) => (r.check_in_at || '').slice(0, 10) === todayStr
    ).length;
    const notYetAttended = Math.max(0, totalEligible - totalAttended);
    const rate =
      totalEligible > 0
        ? Math.round((totalAttended / totalEligible) * 1000) / 10
        : 0;

    return { totalAttended, todayAttended, notYetAttended, rate };
  }, [records, totalEligible]);

  const filteredRecords = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return records.filter((item) => {
      const reg = item.registrations;
      const prog = reg?.programs;
      const participant = profilesMap[reg?.user_id];

      const matchesProgram =
        programFilter === 'all' || String(prog?.id) === String(programFilter);
      if (!matchesProgram) return false;

      if (!keyword) return true;
      return (
        (participant?.full_name || '').toLowerCase().includes(keyword) ||
        (participant?.institution || '').toLowerCase().includes(keyword) ||
        (prog?.title || '').toLowerCase().includes(keyword) ||
        (prog?.location || '').toLowerCase().includes(keyword)
      );
    });
  }, [records, profilesMap, search, programFilter]);

  const handleExportCsv = () => {
    const today = new Date().toISOString().slice(0, 10);
    const headers = [
      'No.',
      'Nama Peserta',
      'Instansi',
      'Program Literasi',
      'Lokasi',
      'Waktu Check-In',
      'Status',
    ];
    const rows = filteredRecords.map((row, idx) => {
      const reg = row.registrations;
      const participant = profilesMap[reg?.user_id];
      return [
        idx + 1,
        participant?.full_name || 'Peserta',
        participant?.institution || '-',
        reg?.programs?.title || '-',
        reg?.programs?.location || '-',
        formatDateTimeId(row.check_in_at),
        'Hadir',
      ];
    });
    exportToCsv(`rekap-kehadiran-lentera-${today}.csv`, headers, rows);
  };

  const columns = [
    {
      key: 'participant',
      header: 'Peserta',
      render: (row) => {
        const reg = row.registrations;
        const participant = profilesMap[reg?.user_id];
        return (
          <div>
            <strong className="text-sm font-semibold text-navy-900 block">
              {participant?.full_name || 'Peserta'}
            </strong>
            <span className="text-xs text-slate-500">
              {participant?.institution || 'Masyarakat Umum'}
            </span>
          </div>
        );
      },
    },
    {
      key: 'program',
      header: 'Program & Lokasi',
      render: (row) => {
        const prog = row.registrations?.programs;
        return (
          <div>
            <strong className="text-sm font-semibold text-navy-900 block">
              {prog?.title || '-'}
            </strong>
            <span className="text-xs text-slate-500">{prog?.location || '-'}</span>
          </div>
        );
      },
    },
    {
      key: 'check_in_at',
      header: 'Waktu Check-In',
      render: (row) => (
        <span className="text-xs text-slate-700 whitespace-nowrap">
          {formatDateTimeId(row.check_in_at)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: () => <StatusBadge status="attended" label="Hadir" />,
    },
  ];

  return (
    <DashboardLayout
      role={role}
      title="Rekap Kehadiran Peserta"
      subtitle="Pantau data presensi hasil scan QR, filter per program, dan ekspor ke CSV atau PDF."
    >
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <StatCard
          label="Total Hadir"
          value={stats.totalAttended}
          note="Presensi tercatat di attendance"
          icon={CheckCircle2}
          accent="teal"
        />
        <StatCard
          label="Hadir Hari Ini"
          value={stats.todayAttended}
          note="Check-in pada hari ini"
          icon={ClipboardList}
          accent="navy"
        />
        <StatCard
          label="Belum Check-In"
          value={stats.notYetAttended}
          note="Peserta disetujui belum hadir"
          icon={Users}
          accent="amber"
        />
        <StatCard
          label="Tingkat Kehadiran"
          value={`${stats.rate}%`}
          note="Dari total peserta disetujui"
          icon={CheckCircle2}
          accent="teal"
        />
      </section>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 text-sm mb-6">
          {error}
        </div>
      )}

      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 mb-5">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-navy-900 m-0">
              Daftar Kehadiran Peserta
            </h2>
            <p className="text-xs text-slate-500 mt-1 mb-0">
              Menampilkan {filteredRecords.length} dari {records.length} catatan kehadiran.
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
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white"
            >
              <option value="all">Semua Program</option>
              {programs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredRecords.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-semibold transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Ekspor CSV</span>
            </button>

            <button
              type="button"
              onClick={printCurrentReport}
              disabled={filteredRecords.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-navy-900 text-xs font-semibold transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak / PDF</span>
            </button>

            <button
              type="button"
              onClick={fetchAttendanceRecap}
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
            <p className="text-sm m-0">Memuat rekap kehadiran...</p>
          </div>
        ) : (
          <DataTable
            columns={columns}
            rows={filteredRecords}
            emptyMessage="Belum ada data kehadiran tercatat."
          />
        )}
      </section>
    </DashboardLayout>
  );
}
