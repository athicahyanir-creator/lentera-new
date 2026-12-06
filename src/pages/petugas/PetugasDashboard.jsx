import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  CalendarCheck,
  ClipboardCheck,
  FileCheck2,
  Loader2,
  QrCode,
  Sparkles,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import DataTable from '../../components/common/DataTable';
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

export default function PetugasDashboard() {
  const { user } = useAuth();

  const [registrations, setRegistrations] = useState([]);
  const [profilesMap, setProfilesMap] = useState({});
  const [programsCount, setProgramsCount] = useState(0);
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function fetchPetugasOverview() {
      if (!user?.id) {
        setLoading(false);
        return;
      }

      setLoading(true);
      setError('');

      try {
        const [regResult, programResult, resResult] = await Promise.allSettled([
          supabase
            .from('registrations')
            .select(`
              id,
              user_id,
              status,
              registered_at,
              programs (
                title
              )
            `)
            .order('registered_at', { ascending: false }),

          supabase
            .from('programs')
            .select('id', { count: 'exact', head: true })
            .eq('status', 'published'),

          supabase
            .from('reservations')
            .select(
              'id, facility_name, purpose, reservation_date, start_time, end_time, status'
            )
            .order('created_at', { ascending: false })
            .limit(5),
        ]);

        if (!active) return;

        if (regResult.status === 'fulfilled') {
          if (regResult.value.error) throw regResult.value.error;

          const regList = regResult.value.data || [];
          setRegistrations(regList);

          const userIds = Array.from(
            new Set(regList.slice(0, 8).map((item) => item.user_id).filter(Boolean))
          );

          if (userIds.length > 0) {
            const { data: profileData } = await supabase
              .from('profiles')
              .select('id, full_name')
              .in('id', userIds);

            if (active && profileData) {
              const map = {};
              profileData.forEach((p) => {
                map[p.id] = p;
              });
              setProfilesMap(map);
            }
          }
        } else {
          throw regResult.reason;
        }

        if (programResult.status === 'fulfilled' && !programResult.value.error) {
          setProgramsCount(programResult.value.count || 0);
        }

        if (resResult.status === 'fulfilled' && !resResult.value.error) {
          setReservations(resResult.value.data || []);
        }
      } catch (err) {
        console.error('Gagal memuat ringkasan petugas:', err);
        if (active) {
          setError(err.message || 'Data dashboard petugas belum dapat dimuat.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchPetugasOverview();

    return () => {
      active = false;
    };
  }, [user?.id]);

  const pendingRegs = registrations.filter((r) => r.status === 'pending').length;
  const pendingRes = reservations.filter((r) => r.status === 'pending').length;

  const recentRegistrations = [...registrations]
    .sort((a, b) => {
      if (a.status === 'pending' && b.status !== 'pending') return -1;
      if (a.status !== 'pending' && b.status === 'pending') return 1;
      return new Date(b.registered_at) - new Date(a.registered_at);
    })
    .slice(0, 5);

  return (
    <DashboardLayout
      role="petugas"
      title="Dashboard Petugas Layanan"
      subtitle="Kelola antrean pendaftaran, scan QR presensi, reservasi ruang, dan verifikasi laporan mitra."
    >
      {/* Welcome Card */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="mb-2">
            <StatusBadge status="teal" label="Portal Petugas Layanan" />
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-navy-900 mb-1">
            Selamat bertugas, {user?.fullName || 'Petugas Layanan'}
          </h2>
          <p className="text-sm text-slate-600 m-0">
            Pantau antrean verifikasi peserta, reservasi fasilitas mitra, serta lakukan pemindaian QR
            kehadiran kegiatan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            to="/petugas/registrations"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors"
          >
            <ClipboardCheck className="w-4 h-4" />
            <span>Antrean Pendaftaran</span>
          </Link>
          <Link
            to="/petugas/scan-qr"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-navy-900 text-xs font-semibold transition-colors"
          >
            <QrCode className="w-4 h-4 text-teal-600" />
            <span>Scan QR Presensi</span>
          </Link>
          <Link
            to="/petugas/ai-insight"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-navy-900 text-xs font-semibold transition-colors"
          >
            <Sparkles className="w-4 h-4 text-teal-600" />
            <span>AI Insight</span>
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
          label="Pendaftaran Menunggu"
          value={loading ? '...' : pendingRegs}
          note="Perlu verifikasi petugas"
          icon={ClipboardCheck}
          accent="amber"
        />
        <StatCard
          label="Total Pendaftaran"
          value={loading ? '...' : registrations.length}
          note="Seluruh pendaftaran program"
          icon={FileCheck2}
          accent="teal"
        />
        <StatCard
          label="Reservasi Menunggu"
          value={loading ? '...' : pendingRes}
          note="Pengajuan ruang komunitas"
          icon={CalendarCheck}
          accent="navy"
        />
        <StatCard
          label="Program Aktif"
          value={loading ? '...' : programsCount}
          note="Program literasi dipublikasikan"
          icon={BookOpen}
          accent="teal"
        />
      </section>

      {/* 2-Column Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-base font-bold text-navy-900 m-0">Antrean Pendaftaran Terbaru</h3>
            <Link
              to="/petugas/registrations"
              className="text-xs font-semibold text-teal-700 hover:underline"
            >
              Kelola Antrean →
            </Link>
          </div>

          {loading ? (
            <div className="py-10 text-center text-slate-500">
              <Loader2 className="w-6 h-6 animate-spin text-teal-600 mx-auto mb-2" />
              <p className="text-xs m-0">Memuat antrean pendaftaran...</p>
            </div>
          ) : (
            <DataTable
              rows={recentRegistrations}
              emptyMessage="Belum ada data pendaftaran masyarakat."
              columns={[
                {
                  key: 'applicant',
                  header: 'Peserta & Program',
                  render: (row) => (
                    <div>
                      <strong className="text-sm text-navy-900 block">
                        {profilesMap[row.user_id]?.full_name || 'Peserta'}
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
              ]}
            />
          )}
        </section>

        <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-base font-bold text-navy-900 m-0">Antrean Reservasi Fasilitas</h3>
            <Link
              to="/petugas/reservations"
              className="text-xs font-semibold text-teal-700 hover:underline"
            >
              Tinjau Reservasi →
            </Link>
          </div>

          {loading ? (
            <div className="py-10 text-center text-slate-500">
              <Loader2 className="w-6 h-6 animate-spin text-teal-600 mx-auto mb-2" />
              <p className="text-xs m-0">Memuat antrean reservasi...</p>
            </div>
          ) : (
            <DataTable
              rows={reservations}
              emptyMessage="Belum ada pengajuan reservasi fasilitas."
              columns={[
                {
                  key: 'facility_name',
                  header: 'Fasilitas & Keperluan',
                  render: (row) => (
                    <div>
                      <strong className="text-sm text-navy-900 block">
                        {row.facility_name}
                      </strong>
                      <span className="text-xs text-slate-500">
                        {row.purpose} • {formatDateTime(row.reservation_date)}
                      </span>
                    </div>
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
