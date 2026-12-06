import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BookOpen,
  CalendarCheck,
  FileCheck2,
  Loader2,
  Users,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import DataTable from '../../components/common/DataTable';
import { ROLE_META } from '../../config/navigation';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';

function formatDateTime(dateValue) {
  if (!dateValue) return '-';
  return new Date(dateValue).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function AdminDashboard() {
  const { user } = useAuth();

  const [roleDistribution, setRoleDistribution] = useState([]);
  const [recentRegistrations, setRecentRegistrations] = useState([]);
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalPrograms: 0,
    totalRegistrations: 0,
    totalReservations: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function fetchAdminOverview() {
      if (!user?.id) {
        setLoading(false);
        return;
      }

      setLoading(true);
      setError('');

      try {
        const [rolesRes, profilesRes, programsRes, regsRes, resvRes] =
          await Promise.allSettled([
            supabase.from('roles').select('id, name').order('id', { ascending: true }),
            supabase.from('profiles').select('id, role_id, full_name'),
            supabase.from('programs').select('id', { count: 'exact', head: true }),
            supabase
              .from('registrations')
              .select('id, user_id, status, registered_at, programs ( title )')
              .order('registered_at', { ascending: false })
              .limit(6),
            supabase.from('reservations').select('id', { count: 'exact', head: true }),
          ]);

        if (!active) return;

        const roleList =
          rolesRes.status === 'fulfilled' && !rolesRes.value.error
            ? rolesRes.value.data || []
            : [];

        const profileList =
          profilesRes.status === 'fulfilled' && !profilesRes.value.error
            ? profilesRes.value.data || []
            : [];

        const profileNameMap = {};
        const countsByRoleId = {};
        profileList.forEach((p) => {
          profileNameMap[p.id] = p.full_name;
          countsByRoleId[p.role_id] = (countsByRoleId[p.role_id] || 0) + 1;
        });

        const dist = roleList.map((r) => {
          const roleKey = (r.name || '').toLowerCase();
          return {
            roleName: roleKey,
            displayName: ROLE_META[roleKey]?.displayName || r.name,
            count: countsByRoleId[r.id] || 0,
          };
        });

        const regData =
          regsRes.status === 'fulfilled' && !regsRes.value.error
            ? regsRes.value.data || []
            : [];

        const { count: totalRegsCount } =
          regsRes.status === 'fulfilled' && !regsRes.value.error
            ? await supabase
                .from('registrations')
                .select('id', { count: 'exact', head: true })
            : { count: regData.length };

        if (!active) return;

        setRoleDistribution(dist);
        setRecentRegistrations(
          regData.map((item) => ({
            ...item,
            applicantName: profileNameMap[item.user_id] || 'Peserta',
          }))
        );
        setStats({
          totalUsers: profileList.length,
          totalPrograms:
            programsRes.status === 'fulfilled' && !programsRes.value.error
              ? programsRes.value.count || 0
              : 0,
          totalRegistrations: totalRegsCount ?? regData.length,
          totalReservations:
            resvRes.status === 'fulfilled' && !resvRes.value.error
              ? resvRes.value.count || 0
              : 0,
        });
      } catch (err) {
        console.error('Gagal memuat dashboard admin:', err);
        if (active) {
          setError(err.message || 'Data dashboard administrator belum dapat dimuat.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchAdminOverview();

    return () => {
      active = false;
    };
  }, [user?.id]);

  return (
    <DashboardLayout
      role="admin"
      title="Dashboard Administrator"
      subtitle="Kendali tata kelola akun, peran pengguna, program literasi, dan audit sistem."
    >
      {/* Welcome Card */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="mb-2">
            <StatusBadge status="teal" label="Akses Administrator" />
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-navy-900 mb-1">
            Selamat datang, {user?.fullName || 'Administrator'}
          </h2>
          <p className="text-sm text-slate-600 m-0">
            Kelola pengguna dan penetapan peran (Admin, Petugas, Masyarakat, Mitra), program
            literasi, serta pantau data layanan LENTERA.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            to="/admin/users"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors"
          >
            <Users className="w-4 h-4" />
            <span>Kelola Pengguna &amp; Role</span>
          </Link>
          <Link
            to="/admin/recap"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-navy-900 text-xs font-semibold transition-colors"
          >
            <span>Rekap Keseluruhan</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </section>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 text-sm mb-6">
          {error}
        </div>
      )}

      {/* 4 Stat Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <StatCard
          label="Total Pengguna"
          value={loading ? '...' : stats.totalUsers}
          note="Akun terdaftar di tabel profiles"
          icon={Users}
          accent="teal"
        />
        <StatCard
          label="Program Literasi"
          value={loading ? '...' : stats.totalPrograms}
          note="Program pada tabel programs"
          icon={BookOpen}
          accent="navy"
        />
        <StatCard
          label="Total Pendaftaran"
          value={loading ? '...' : stats.totalRegistrations}
          note="Data peserta terdaftar"
          icon={FileCheck2}
          accent="teal"
        />
        <StatCard
          label="Total Reservasi"
          value={loading ? '...' : stats.totalReservations}
          note="Pengajuan ruang fasilitas"
          icon={CalendarCheck}
          accent="amber"
        />
      </section>

      {/* 2-Column Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-base font-bold text-navy-900 m-0">
              Distribusi Pengguna per Role
            </h3>
            <Link to="/admin/users" className="text-xs font-semibold text-teal-700 hover:underline">
              Kelola Role →
            </Link>
          </div>

          {loading ? (
            <div className="py-10 text-center text-slate-500">
              <Loader2 className="w-6 h-6 animate-spin text-teal-600 mx-auto mb-2" />
              <p className="text-xs m-0">Memuat distribusi peran...</p>
            </div>
          ) : (
            <DataTable
              keyField="roleName"
              rows={roleDistribution}
              emptyMessage="Belum ada data peran tersedia."
              columns={[
                {
                  key: 'displayName',
                  header: 'Peran',
                  render: (row) => (
                    <strong className="text-navy-900 font-semibold">{row.displayName}</strong>
                  ),
                },
                {
                  key: 'roleName',
                  header: 'Kode Role',
                  render: (row) => (
                    <code className="px-2 py-0.5 rounded bg-slate-100 text-xs text-slate-700">
                      {row.roleName}
                    </code>
                  ),
                },
                {
                  key: 'count',
                  header: 'Jumlah',
                  render: (row) => <span className="font-semibold text-navy-900">{row.count}</span>,
                },
              ]}
            />
          )}
        </section>

        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-base font-bold text-navy-900 m-0 flex items-center gap-2">
              <Activity className="w-4 h-4 text-teal-600" />
              <span>Pendaftaran Terbaru</span>
            </h3>
            <Link
              to="/admin/registrations"
              className="text-xs font-semibold text-teal-700 hover:underline"
            >
              Lihat Semua →
            </Link>
          </div>

          {loading ? (
            <div className="py-10 text-center text-slate-500">
              <Loader2 className="w-6 h-6 animate-spin text-teal-600 mx-auto mb-2" />
              <p className="text-xs m-0">Memuat pendaftaran terbaru...</p>
            </div>
          ) : (
            <DataTable
              rows={recentRegistrations}
              emptyMessage="Belum ada data pendaftaran."
              columns={[
                {
                  key: 'applicantName',
                  header: 'Peserta & Program',
                  render: (row) => (
                    <div>
                      <strong className="text-sm text-navy-900 block">
                        {row.applicantName}
                      </strong>
                      <span className="text-xs text-slate-500">
                        {row.programs?.title || 'Program'}
                      </span>
                    </div>
                  ),
                },
                {
                  key: 'registered_at',
                  header: 'Tanggal',
                  render: (row) => (
                    <span className="text-xs text-slate-500 whitespace-nowrap">
                      {formatDateTime(row.registered_at)}
                    </span>
                  ),
                },
                {
                  key: 'status',
                  header: 'Status',
                  render: (row) => <StatusBadge status={row.status} />,
                },
              ]}
            />
          )}
        </section>
      </div>
    </DashboardLayout>
  );
}
