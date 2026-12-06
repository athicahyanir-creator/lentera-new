import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  CalendarCheck,
  FilePlus,
  FileText,
  Handshake,
  Loader2,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import DataTable from '../../components/common/DataTable';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { formatDateId } from '../../services/lenteraService';

export default function MitraDashboard() {
  const { user } = useAuth();

  const [reservations, setReservations] = useState([]);
  const [reports, setReports] = useState([]);
  const [programsCount, setProgramsCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function fetchMitraOverview() {
      if (!user?.id) {
        setLoading(false);
        return;
      }

      setLoading(true);
      setError('');

      try {
        const [resvRes, repRes, progRes] = await Promise.all([
          supabase
            .from('reservations')
            .select('*')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false }),
          supabase
            .from('activity_reports')
            .select('*')
            .eq('partner_id', user.id)
            .order('created_at', { ascending: false }),
          supabase
            .from('programs')
            .select('id', { count: 'exact', head: true })
            .in('status', ['published', 'ongoing']),
        ]);

        if (!active) return;
        if (resvRes.error) throw resvRes.error;
        if (repRes.error) throw repRes.error;

        setReservations(resvRes.data || []);
        setReports(repRes.data || []);
        setProgramsCount(progRes.count || 0);
      } catch (err) {
        console.error('Gagal memuat dashboard mitra:', err);
        if (active) {
          setError(err.message || 'Data dashboard mitra belum dapat dimuat.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchMitraOverview();

    return () => {
      active = false;
    };
  }, [user?.id]);

  const approvedReservations = reservations.filter(
    (r) => r.status === 'approved'
  ).length;

  return (
    <DashboardLayout
      role="mitra"
      title="Dashboard Mitra Kolaborasi"
      subtitle="Koordinasi reservasi fasilitas kegiatan, program terbuka, dan pelaporan kegiatan mitra."
    >
      {/* Welcome Card */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="mb-2">
            <StatusBadge status="teal" label="Kemitraan Komunitas & Lembaga" />
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-navy-900 mb-1">
            Selamat datang, {user?.fullName || 'Mitra Kolaborasi'}
          </h2>
          <p className="text-sm text-slate-600 m-0">
            Ajukan pemanfaatan ruang fasilitas perpustakaan dan kirimkan laporan beserta dokumentasi
            kegiatan kolaborasi Anda.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            to="/mitra/reservations"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-navy-900 text-xs font-semibold transition-colors"
          >
            <Building2 className="w-4 h-4 text-teal-600" />
            <span>Reservasi Ruang</span>
          </Link>
          <Link
            to="/mitra/reports/new"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors"
          >
            <FilePlus className="w-4 h-4" />
            <span>Ajukan Laporan</span>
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
          label="Reservasi Diajukan"
          value={loading ? '...' : reservations.length}
          note="Total pengajuan fasilitas"
          icon={Building2}
          accent="teal"
        />
        <StatCard
          label="Reservasi Disetujui"
          value={loading ? '...' : approvedReservations}
          note="Siap digunakan sesuai jadwal"
          icon={CalendarCheck}
          accent="navy"
        />
        <StatCard
          label="Program Terbuka"
          value={loading ? '...' : programsCount}
          note="Peluang sinergi literasi"
          icon={Handshake}
          accent="teal"
        />
        <StatCard
          label="Laporan Kegiatan"
          value={loading ? '...' : reports.length}
          note="Riwayat pelaporan mitra"
          icon={FileText}
          accent="amber"
        />
      </section>

      {/* 2-Column Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-base font-bold text-navy-900 m-0">Daftar Reservasi Ruang Mitra</h3>
            <Link
              to="/mitra/reservations"
              className="text-xs font-semibold text-teal-700 hover:underline"
            >
              Kelola Reservasi →
            </Link>
          </div>

          {loading ? (
            <div className="py-10 text-center text-slate-500">
              <Loader2 className="w-6 h-6 animate-spin text-teal-600 mx-auto mb-2" />
              <p className="text-xs m-0">Memuat data reservasi...</p>
            </div>
          ) : (
            <DataTable
              rows={reservations.slice(0, 5)}
              emptyMessage="Belum ada pengajuan reservasi ruang dari akun ini."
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
                        {row.purpose}
                      </span>
                    </div>
                  ),
                },
                {
                  key: 'reservation_date',
                  header: 'Jadwal',
                  render: (row) => (
                    <span className="text-xs text-slate-600 whitespace-nowrap">
                      {formatDateId(row.reservation_date)}
                      <br />
                      {(row.start_time || '').slice(0, 5)} - {(row.end_time || '').slice(0, 5)}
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
            <h3 className="text-base font-bold text-navy-900 m-0">Riwayat &amp; Status Laporan</h3>
            <Link
              to="/mitra/reports"
              className="text-xs font-semibold text-teal-700 hover:underline"
            >
              Semua Laporan →
            </Link>
          </div>

          {loading ? (
            <div className="py-10 text-center text-slate-500">
              <Loader2 className="w-6 h-6 animate-spin text-teal-600 mx-auto mb-2" />
              <p className="text-xs m-0">Memuat riwayat laporan...</p>
            </div>
          ) : (
            <DataTable
              rows={reports.slice(0, 5)}
              emptyMessage="Belum ada laporan kegiatan yang dikirim."
              columns={[
                {
                  key: 'title',
                  header: 'Judul & Deskripsi',
                  render: (row) => (
                    <div>
                      <strong className="text-sm text-navy-900 block">
                        {row.title || 'Laporan Kegiatan'}
                      </strong>
                      <span className="text-xs text-slate-500 line-clamp-1">
                        {row.description}
                      </span>
                    </div>
                  ),
                },
                {
                  key: 'report_date',
                  header: 'Tanggal',
                  render: (row) => (
                    <span className="text-xs text-slate-600 whitespace-nowrap">
                      {formatDateId(row.report_date)}
                    </span>
                  ),
                },
                {
                  key: 'status',
                  header: 'Verifikasi',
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
