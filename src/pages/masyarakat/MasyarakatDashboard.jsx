import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  FileCheck2,
  MapPin,
  QrCode,
  Sparkles,
} from 'lucide-react';

import DashboardLayout from '../../layouts/DashboardLayout';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import DataTable from '../../components/common/DataTable';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';

function formatDate(date) {
  if (!date) return '-';

  return new Date(`${date}T00:00:00`).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function MasyarakatDashboard() {
  const { user } = useAuth();

  const [programs, setPrograms] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function fetchDashboardData() {
      if (!user?.id) {
        setLoadingData(false);
        return;
      }

      setLoadingData(true);
      setError('');

      try {
        const [programResult, registrationResult] = await Promise.all([
          supabase
            .from('programs')
            .select('id, title, category, location, start_date, quota, status')
            .eq('status', 'published')
            .order('start_date', { ascending: true })
            .limit(3),

          supabase
            .from('registrations')
            .select(`
              id,
              program_id,
              user_id,
              status,
              registered_at,
              programs (
                title,
                location,
                start_date
              )
            `)
            .eq('user_id', user.id)
            .order('registered_at', { ascending: false }),
        ]);

        if (programResult.error) throw programResult.error;
        if (registrationResult.error) throw registrationResult.error;

        if (active) {
          setPrograms(programResult.data || []);
          setRegistrations(registrationResult.data || []);
        }
      } catch (err) {
        console.error('Dashboard Supabase error:', err);

        if (active) {
          setError(err.message || 'Data dashboard belum dapat dimuat.');
        }
      } finally {
        if (active) setLoadingData(false);
      }
    }

    fetchDashboardData();

    return () => {
      active = false;
    };
  }, [user?.id]);

  const approvedCount = registrations.filter(
    (item) => item.status === 'approved'
  ).length;

  const attendanceCount = registrations.filter(
    (item) => item.status === 'attended'
  ).length;

  const myRegs = registrations.slice(0, 5);

  return (
    <DashboardLayout
      role="masyarakat"
      title="Dashboard Masyarakat"
      subtitle="Pantau status pendaftaran program literasi, QR presensi, dan jelajahi kegiatan tersedia."
    >
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="mb-2">
            <StatusBadge status="teal" label="Portal Peserta Masyarakat" />
          </div>

          <h2 className="text-xl sm:text-2xl font-extrabold text-navy-900 mb-1">
            Halo, {user?.fullName || 'Peserta Masyarakat'}
          </h2>

          <p className="text-sm text-slate-600 m-0">
            Temukan program literasi terbaik, pantau persetujuan pendaftaran,
            dan gunakan tiket QR Anda saat hadir di lokasi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            to="/masyarakat/programs"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors"
          >
            <BookOpen className="w-4 h-4" />
            <span>Katalog Program</span>
          </Link>

          <Link
            to="/masyarakat/ai-assistant"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-navy-900 text-xs font-semibold transition-colors"
          >
            <Sparkles className="w-4 h-4 text-teal-600" />
            <span>AI Assistant</span>
          </Link>
        </div>
      </section>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 text-sm mb-6">
          {error}
        </div>
      )}

      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <StatCard
          label="Program Tersedia"
          value={loadingData ? '...' : programs.length}
          note="Program literasi terbuka"
          icon={BookOpen}
          accent="teal"
        />

        <StatCard
          label="Pendaftaran Saya"
          value={loadingData ? '...' : registrations.length}
          note="Total pendaftaran program"
          icon={FileCheck2}
          accent="navy"
        />

        <StatCard
          label="Disetujui (QR Aktif)"
          value={loadingData ? '...' : approvedCount}
          note="Pendaftaran yang disetujui"
          icon={QrCode}
          accent="teal"
        />

        <StatCard
          label="Kehadiran Tercatat"
          value={loadingData ? '...' : attendanceCount}
          note="Pendaftaran dengan status hadir"
          icon={CheckCircle2}
          accent="amber"
        />
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-base font-bold text-navy-900 m-0">
              Riwayat Pendaftaran Saya
            </h3>

            <Link
              to="/masyarakat/registrations"
              className="text-xs font-semibold text-teal-700 hover:underline"
            >
              Lihat QR &amp; Detail →
            </Link>
          </div>

          {loadingData ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              Memuat riwayat pendaftaran...
            </p>
          ) : registrations.length === 0 ? (
            <div className="text-center py-8">
              <FileCheck2 className="w-9 h-9 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700">
                Belum ada pendaftaran
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Silakan jelajahi katalog program untuk mulai mendaftar.
              </p>
            </div>
          ) : (
            <DataTable
              rows={myRegs.map((item) => ({
                id: item.id,
                code: item.id.slice(0, 8).toUpperCase(),
                programTitle: item.programs?.title || 'Program tidak ditemukan',
                location: item.programs?.location || '-',
                scheduleDate: formatDate(item.programs?.start_date),
                status: item.status,
              }))}
              columns={[
                {
                  key: 'code',
                  header: 'Kode',
                  render: (row) => (
                    <code className="text-xs font-semibold text-navy-900">
                      {row.code}
                    </code>
                  ),
                },
                {
                  key: 'programTitle',
                  header: 'Program',
                  render: (row) => (
                    <div>
                      <strong className="text-sm text-navy-900 block">
                        {row.programTitle}
                      </strong>
                      <span className="text-xs text-slate-500">
                        {row.location}
                      </span>
                    </div>
                  ),
                },
                {
                  key: 'scheduleDate',
                  header: 'Jadwal',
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

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-base font-bold text-navy-900 m-0">
              Program Literasi Terbuka
            </h3>

            <Link
              to="/masyarakat/programs"
              className="text-xs font-semibold text-teal-700 hover:underline"
            >
              Semua Program →
            </Link>
          </div>

          {loadingData ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              Memuat program...
            </p>
          ) : programs.length === 0 ? (
            <div className="text-center py-8">
              <BookOpen className="w-9 h-9 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700">
                Belum ada program tersedia
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Program yang dipublikasikan akan muncul di sini.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {programs.map((program) => (
                <div
                  key={program.id}
                  className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-teal-50/40 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <StatusBadge
                      status="teal"
                      label={program.category || 'Literasi'}
                    />

                    <span className="text-[11px] font-medium text-slate-500">
                      Kuota {program.quota ?? '-'}
                    </span>
                  </div>

                  <h4 className="text-sm font-bold text-navy-900 mb-1.5">
                    {program.title}
                  </h4>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-teal-600" />
                      {formatDate(program.start_date)}
                    </span>

                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-teal-600" />
                      {program.location || '-'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </DashboardLayout>
  );
}
