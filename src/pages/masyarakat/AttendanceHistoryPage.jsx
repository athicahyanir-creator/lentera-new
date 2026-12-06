import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Loader2,
  MapPin,
  RefreshCw,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/common/StatusBadge';
import DataTable from '../../components/common/DataTable';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { formatDateId, formatDateTimeId } from '../../services/lenteraService';

export default function AttendanceHistoryPage() {
  const { user } = useAuth();

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchMyAttendance = useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const { data: myRegs, error: regError } = await supabase
        .from('registrations')
        .select(`
          id,
          status,
          registered_at,
          programs (
            id,
            title,
            category,
            location,
            start_date
          )
        `)
        .eq('user_id', user.id)
        .order('registered_at', { ascending: false });

      if (regError) throw regError;

      const regList = myRegs || [];
      const regIds = regList.map((r) => r.id);

      let attendanceByReg = {};
      if (regIds.length > 0) {
        const { data: attData, error: attError } = await supabase
          .from('attendance')
          .select('id, registration_id, check_in_at')
          .in('registration_id', regIds);

        if (attError) throw attError;
        (attData || []).forEach((a) => {
          attendanceByReg[a.registration_id] = a;
        });
      }

      const attendedRows = regList
        .filter((r) => Boolean(attendanceByReg[r.id]) || r.status === 'attended')
        .map((r) => ({
          id: attendanceByReg[r.id]?.id || r.id,
          checkInAt: attendanceByReg[r.id]?.check_in_at || null,
          program: r.programs,
          registeredAt: r.registered_at,
        }));

      setRecords(attendedRows);
    } catch (err) {
      console.error('Gagal memuat riwayat kehadiran:', err);
      setError(err.message || 'Gagal memuat riwayat kehadiran.');
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchMyAttendance();
  }, [fetchMyAttendance]);

  const columns = [
    {
      key: 'program',
      header: 'Program Literasi',
      render: (row) => (
        <div>
          <strong className="text-sm font-semibold text-navy-900 block">
            {row.program?.title || 'Program Literasi'}
          </strong>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-1">
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-teal-600" />
              {row.program?.location || '-'}
            </span>
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-teal-600" />
              {formatDateId(row.program?.start_date)}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: 'checkInAt',
      header: 'Waktu Check-In QR',
      render: (row) => (
        <span className="text-xs font-medium text-slate-700 whitespace-nowrap">
          {row.checkInAt ? formatDateTimeId(row.checkInAt) : 'Tercatat'}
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
      role="masyarakat"
      title="Riwayat Kehadiran"
      subtitle="Daftar kegiatan literasi yang telah Anda hadiri melalui pemindaian QR presensi."
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-3 bg-white border border-slate-200 rounded-2xl px-5 py-3.5 shadow-sm">
          <CheckCircle2 className="w-6 h-6 text-teal-600" />
          <div>
            <span className="text-xs text-slate-500 block">Total Kehadiran Tercatat</span>
            <strong className="text-xl font-extrabold text-navy-900">
              {records.length} Kegiatan
            </strong>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={fetchMyAttendance}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-navy-900 text-xs font-semibold"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Muat Ulang</span>
          </button>
          <Link
            to="/masyarakat/registrations"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
          >
            <BookOpen className="w-4 h-4" />
            <span>Tiket QR Saya</span>
          </Link>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 text-sm mb-6">
          {error}
        </div>
      )}

      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm">
        {loading ? (
          <div className="py-12 text-center text-slate-500">
            <Loader2 className="w-7 h-7 animate-spin text-teal-600 mx-auto mb-2" />
            <p className="text-sm m-0">Memuat riwayat kehadiran...</p>
          </div>
        ) : records.length === 0 ? (
          <div className="py-10 text-center">
            <ClipboardList className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-bold text-navy-900 mb-1">
              Belum Ada Riwayat Kehadiran
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Setelah pendaftaran disetujui petugas, tunjukkan QR presensi Anda saat kegiatan berlangsung.
            </p>
            <Link
              to="/masyarakat/programs"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
            >
              <BookOpen className="w-4 h-4" />
              <span>Jelajahi Program</span>
            </Link>
          </div>
        ) : (
          <DataTable columns={columns} rows={records} />
        )}
      </section>
    </DashboardLayout>
  );
}
