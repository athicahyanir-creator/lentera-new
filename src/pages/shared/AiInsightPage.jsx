import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  Download,
  FileText,
  Lightbulb,
  Loader2,
  Printer,
  RefreshCw,
  Sparkles,
  Users,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import DataTable from '../../components/common/DataTable';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { exportToCsv, printCurrentReport } from '../../utils/exporters';

export default function AiInsightPage({ role = 'petugas' }) {
  const { user } = useAuth();

  const [programs, setPrograms] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchAllAnalytics = useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const [progRes, regRes, attRes, resvRes, repRes] = await Promise.all([
        supabase.from('programs').select('id, title, category, quota, status'),
        supabase.from('registrations').select('id, program_id, status'),
        supabase.from('attendance').select('id, registration_id, check_in_at'),
        supabase.from('reservations').select('id, status'),
        supabase.from('activity_reports').select('id, status'),
      ]);

      if (progRes.error) throw progRes.error;
      if (regRes.error) throw regRes.error;

      setPrograms(progRes.data || []);
      setRegistrations(regRes.data || []);
      setAttendance(attRes.data || []);
      setReservations(resvRes.data || []);
      setReports(repRes.data || []);
    } catch (err) {
      console.error('Gagal memuat analitik AI Insight:', err);
      setError(err.message || 'Gagal menghitung statistik aktual dari Supabase.');
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchAllAnalytics();
  }, [fetchAllAnalytics]);

  const analytics = useMemo(() => {
    const attendedSet = new Set(attendance.map((a) => a.registration_id));
    const totalRegistrations = registrations.length;
    const totalApprovedOrAttended = registrations.filter(
      (r) => r.status === 'approved' || r.status === 'attended'
    ).length;
    const totalAttended = registrations.filter(
      (r) => r.status === 'attended' || attendedSet.has(r.id)
    ).length;

    const attendanceRate =
      totalApprovedOrAttended > 0
        ? Math.round((totalAttended / totalApprovedOrAttended) * 1000) / 10
        : 0;

    const programBreakdown = programs.map((prog) => {
      const progRegs = registrations.filter((r) => r.program_id === prog.id);
      const progEligible = progRegs.filter(
        (r) => r.status === 'approved' || r.status === 'attended'
      ).length;
      const progAttended = progRegs.filter(
        (r) => r.status === 'attended' || attendedSet.has(r.id)
      ).length;
      const rate =
        progEligible > 0
          ? Math.round((progAttended / progEligible) * 1000) / 10
          : 0;

      return {
        id: prog.id,
        title: prog.title,
        category: prog.category || 'Literasi',
        status: prog.status,
        quota: prog.quota || 0,
        registered: progRegs.length,
        attended: progAttended,
        rate,
      };
    });

    programBreakdown.sort((a, b) => b.registered - a.registered);

    const mostPopular =
      programBreakdown.find((p) => p.registered > 0) || null;
    const bestAttendance =
      [...programBreakdown]
        .filter((p) => p.attended > 0)
        .sort((a, b) => b.rate - a.rate)[0] || null;

    const pendingRegs = registrations.filter((r) => r.status === 'pending').length;
    const pendingResv = reservations.filter((r) => r.status === 'pending').length;
    const pendingReports = reports.filter((r) => r.status === 'submitted').length;

    const recommendations = [];

    if (totalRegistrations === 0) {
      recommendations.push({
        tone: 'amber',
        title: 'Mulai Sosialisasi Program Literasi',
        desc: 'Belum terdapat pendaftaran peserta pada database. Publikasikan program unggulan dan bagikan tautan katalog ke komunitas lokal.',
      });
    } else {
      if (attendanceRate < 50) {
        recommendations.push({
          tone: 'amber',
          title: 'Tingkatkan Kehadiran Peserta',
          desc: `Tingkat kehadiran saat ini ${attendanceRate}%. Pertimbangkan pengiriman pengingat jadwal H-1 dan panduan penggunaan tiket QR di Portal Masyarakat.`,
        });
      } else if (attendanceRate < 80) {
        recommendations.push({
          tone: 'teal',
          title: 'Optimalkan Konfirmasi Kehadiran',
          desc: `Tingkat kehadiran cukup baik (${attendanceRate}%). Petugas dapat mendorong peserta yang sudah disetujui untuk melakukan check-in QR tepat waktu.`,
        });
      } else {
        recommendations.push({
          tone: 'teal',
          title: 'Pertahankan Performa Kehadiran Tinggi',
          desc: `Tingkat kehadiran mencapai ${attendanceRate}%! Pola penjadwalan dan komunikasi program berjalan sangat efektif.`,
        });
      }

      if (mostPopular) {
        recommendations.push({
          tone: 'navy',
          title: 'Kembangkan Program Paling Diminati',
          desc: `"${mostPopular.title}" mencatat pendaftar tertinggi (${mostPopular.registered} peserta). Pertimbangkan penambahan sesi lanjutan atau penyesuaian kuota.`,
        });
      }

      if (bestAttendance) {
        recommendations.push({
          tone: 'teal',
          title: 'Replikasi Praktik Terbaik Program',
          desc: `"${bestAttendance.title}" memiliki rasio kehadiran terbaik (${bestAttendance.rate}%). Jadikan format pelaksanaannya sebagai acuan program lain.`,
        });
      }
    }

    if (pendingRegs + pendingResv + pendingReports > 0) {
      recommendations.push({
        tone: 'amber',
        title: 'Antrean Verifikasi Menunggu Tindak Lanjut',
        desc: `Terdapat ${pendingRegs} pendaftaran, ${pendingResv} reservasi, dan ${pendingReports} laporan mitra yang masih menunggu verifikasi.`,
      });
    }

    return {
      totalPrograms: programs.length,
      totalRegistrations,
      totalAttended,
      attendanceRate,
      totalReservations: reservations.length,
      totalReports: reports.length,
      programBreakdown,
      recommendations,
    };
  }, [programs, registrations, attendance, reservations, reports]);

  const handleExportCsv = () => {
    const today = new Date().toISOString().slice(0, 10);
    exportToCsv(
      `rekap-statistik-lentera-${today}.csv`,
      ['Program', 'Kategori', 'Status', 'Kuota', 'Total Pendaftar', 'Total Hadir', 'Rasio Kehadiran (%)'],
      analytics.programBreakdown.map((p) => [
        p.title,
        p.category,
        p.status,
        p.quota,
        p.registered,
        p.attended,
        p.rate,
      ])
    );
  };

  return (
    <DashboardLayout
      role={role}
      title={role === 'admin' ? 'Rekap Keseluruhan & AI Insight' : 'AI Insight LENTERA'}
      subtitle="Analisis statistik aktual dari Supabase dan rekomendasi pengembangan layanan literasi."
    >
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm mb-6 flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-100 text-teal-600 flex items-center justify-center">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <strong className="text-sm font-bold text-navy-900 block">
              Ringkasan Berbasis Data Aktual Supabase
            </strong>
            <span className="text-xs text-slate-500">
              Dihitung langsung dari tabel programs, registrations, attendance, reservations, dan activity_reports.
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={loading || analytics.programBreakdown.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor CSV</span>
          </button>
          <button
            type="button"
            onClick={printCurrentReport}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-navy-900 text-xs font-semibold"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak / PDF</span>
          </button>
          <button
            type="button"
            onClick={fetchAllAnalytics}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-navy-900 text-xs font-semibold"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 text-sm mb-6">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500">
          <Loader2 className="w-8 h-8 animate-spin text-teal-600 mx-auto mb-3" />
          <p className="text-sm m-0">Menganalisis data aktual LENTERA...</p>
        </div>
      ) : (
        <>
          <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
            <StatCard
              label="Total Program"
              value={analytics.totalPrograms}
              note="Terdaftar di database"
              icon={BookOpen}
              accent="navy"
            />
            <StatCard
              label="Total Pendaftaran"
              value={analytics.totalRegistrations}
              note={`${analytics.totalAttended} peserta hadir`}
              icon={Users}
              accent="teal"
            />
            <StatCard
              label="Tingkat Kehadiran"
              value={`${analytics.attendanceRate}%`}
              note="Peserta hadir / disetujui"
              icon={CheckCircle2}
              accent="teal"
            />
            <StatCard
              label="Reservasi & Laporan"
              value={`${analytics.totalReservations} / ${analytics.totalReports}`}
              note="Reservasi fasilitas / Laporan mitra"
              icon={CalendarCheck}
              accent="amber"
            />
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Rekomendasi Otomatis */}
            <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <h2 className="text-base font-bold text-navy-900 mb-4 flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-teal-600" />
                <span>Rekomendasi AI Insight</span>
              </h2>
              <div className="space-y-3">
                {analytics.recommendations.map((rec, idx) => (
                  <article
                    key={idx}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/70"
                  >
                    <div className="mb-1.5">
                      <StatusBadge
                        status={rec.tone}
                        label={`Insight #${idx + 1}`}
                      />
                    </div>
                    <h3 className="text-sm font-bold text-navy-900 mb-1">
                      {rec.title}
                    </h3>
                    <p className="text-xs text-slate-600 m-0 leading-relaxed">
                      {rec.desc}
                    </p>
                  </article>
                ))}
              </div>
            </section>

            {/* Tabel Performa Program */}
            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <h2 className="text-base font-bold text-navy-900 mb-4 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-teal-600" />
                <span>Performa &amp; Kehadiran per Program</span>
              </h2>

              <DataTable
                rows={analytics.programBreakdown}
                emptyMessage="Belum ada data program untuk dianalisis."
                columns={[
                  {
                    key: 'title',
                    header: 'Program',
                    render: (row) => (
                      <div>
                        <strong className="text-sm text-navy-900 block">
                          {row.title}
                        </strong>
                        <span className="text-xs text-slate-500">{row.category}</span>
                      </div>
                    ),
                  },
                  {
                    key: 'registered',
                    header: 'Daftar / Kuota',
                    render: (row) => (
                      <span className="text-xs font-semibold text-navy-900">
                        {row.registered} / {row.quota}
                      </span>
                    ),
                  },
                  {
                    key: 'attended',
                    header: 'Hadir',
                    render: (row) => (
                      <span className="text-xs font-semibold text-teal-700">
                        {row.attended}
                      </span>
                    ),
                  },
                  {
                    key: 'rate',
                    header: 'Rasio Hadir',
                    render: (row) => (
                      <div className="min-w-[100px]">
                        <span className="text-xs font-bold text-navy-900 block mb-1">
                          {row.rate}%
                        </span>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-teal-600 rounded-full"
                            style={{ width: `${Math.min(100, row.rate)}%` }}
                          />
                        </div>
                      </div>
                    ),
                  },
                ]}
              />
            </section>
          </div>
        </>
      )}
    </DashboardLayout>
  );
}
