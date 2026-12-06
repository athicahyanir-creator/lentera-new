import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
    ArrowLeft,
    BookOpen,
    Calendar,
    CheckCircle2,
    Clock,
    MapPin,
    QrCode,
    XCircle,
    Loader2,
    ClipboardList,
} from 'lucide-react';

import DashboardLayout from '../../layouts/DashboardLayout';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';

function formatDate(date) {
    if (!date) return '-';

    return new Date(date).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });
}

function formatDateTime(date) {
    if (!date) return '-';

    return new Date(date).toLocaleString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

function getStatusInfo(status) {
    const statuses = {
        pending: {
            label: 'Menunggu Persetujuan',
            color: 'bg-amber-50 text-amber-700 border-amber-200',
            icon: Clock,
        },
        approved: {
            label: 'Disetujui',
            color: 'bg-teal-50 text-teal-700 border-teal-200',
            icon: CheckCircle2,
        },
        rejected: {
            label: 'Ditolak',
            color: 'bg-red-50 text-red-700 border-red-200',
            icon: XCircle,
        },
        cancelled: {
            label: 'Dibatalkan',
            color: 'bg-slate-100 text-slate-600 border-slate-200',
            icon: XCircle,
        },
        attended: {
            label: 'Sudah Hadir',
            color: 'bg-blue-50 text-blue-700 border-blue-200',
            icon: CheckCircle2,
        },
    };

    return statuses[status] || {
        label: status || 'Belum diketahui',
        color: 'bg-slate-100 text-slate-600 border-slate-200',
        icon: Clock,
    };
}

export default function RegistrationsPage() {
    const { user } = useAuth();

    const [registrations, setRegistrations] = useState([]);
    const [attendance, setAttendance] = useState({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    async function fetchRegistrations() {
        if (!user?.id) {
            setLoading(false);
            return;
        }

        setLoading(true);
        setError('');

        try {
            const { data, error: registrationError } = await supabase
                .from('registrations')
                .select(`
          id,
          program_id,
          user_id,
          status,
          notes,
          registered_at,
          programs (
            title,
            description,
            category,
            location,
            start_date,
            end_date
          )
        `)
                .eq('user_id', user.id)
                .order('registered_at', { ascending: false });

            if (registrationError) throw registrationError;

            const registrationData = data || [];
            setRegistrations(registrationData);

            const registrationIds = registrationData.map((item) => item.id);

            if (registrationIds.length > 0) {
                const { data: attendanceData, error: attendanceError } =
                    await supabase
                        .from('attendance')
                        .select('id, registration_id, check_in_at')
                        .in('registration_id', registrationIds);

                if (attendanceError) throw attendanceError;

                const attendanceMap = {};

                (attendanceData || []).forEach((item) => {
                    attendanceMap[item.registration_id] = item;
                });

                setAttendance(attendanceMap);
            } else {
                setAttendance({});
            }
        } catch (err) {
            console.error('Gagal memuat riwayat pendaftaran:', err);
            setError(err.message || 'Gagal memuat riwayat pendaftaran.');
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        fetchRegistrations();
    }, [user?.id]);

    return (
        <DashboardLayout
            role="masyarakat"
            title="Riwayat Pendaftaran"
            subtitle="Pantau status pendaftaran dan gunakan QR Code untuk presensi kegiatan."
        >
            <div className="flex items-center justify-between gap-3 mb-6">
                <div>
                    <h2 className="text-lg font-bold text-navy-900">
                        Pendaftaran Saya
                    </h2>
                    <p className="text-sm text-slate-500 mt-1">
                        Semua program yang pernah kamu daftarkan.
                    </p>
                </div>

                <Link
                    to="/masyarakat/programs"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
                >
                    <BookOpen className="w-4 h-4" />
                    Cari Program
                </Link>
            </div>

            {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 mb-5 text-sm">
                    {error}
                    <button
                        type="button"
                        onClick={fetchRegistrations}
                        className="block mt-2 font-semibold underline"
                    >
                        Coba lagi
                    </button>
                </div>
            )}

            {loading ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
                    <Loader2 className="w-8 h-8 animate-spin text-teal-600 mx-auto mb-3" />
                    <p className="text-sm text-slate-500">
                        Memuat riwayat pendaftaran...
                    </p>
                </div>
            ) : registrations.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
                    <ClipboardList className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                    <h3 className="font-bold text-navy-900 mb-2">
                        Belum Ada Pendaftaran
                    </h3>
                    <p className="text-sm text-slate-500 mb-5">
                        Kamu belum mendaftarkan diri pada program literasi apa pun.
                    </p>
                    <Link
                        to="/masyarakat/programs"
                        className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold"
                    >
                        <BookOpen className="w-4 h-4" />
                        Jelajahi Program
                    </Link>
                </div>
            ) : (
                <div className="space-y-5">
                    {registrations.map((registration) => {
                        const program = registration.programs;
                        const statusInfo = getStatusInfo(registration.status);
                        const StatusIcon = statusInfo.icon;
                        const attendanceRecord = attendance[registration.id];
                        const isApproved = registration.status === 'approved';
                        const isAttended = Boolean(attendanceRecord);

                        return (
                            <article
                                key={registration.id}
                                className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm"
                            >
                                <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                                    <div className="flex-1">
                                        <div className="flex flex-wrap items-center gap-2 mb-3">
                                            <span className="px-3 py-1 rounded-full bg-teal-50 text-teal-700 text-xs font-semibold">
                                                {program?.category || 'Literasi'}
                                            </span>

                                            <span
                                                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-semibold ${statusInfo.color}`}
                                            >
                                                <StatusIcon className="w-3.5 h-3.5" />
                                                {isAttended ? 'Sudah Hadir' : statusInfo.label}
                                            </span>
                                        </div>

                                        <h3 className="text-lg font-bold text-navy-900 mb-2">
                                            {program?.title || 'Program tidak ditemukan'}
                                        </h3>

                                        <p className="text-sm text-slate-600 leading-relaxed mb-4">
                                            {program?.description || 'Tidak ada deskripsi program.'}
                                        </p>

                                        <div className="space-y-2 text-xs text-slate-500">
                                            <div className="flex items-center gap-2">
                                                <Calendar className="w-4 h-4 text-teal-600" />
                                                <span>
                                                    {formatDate(program?.start_date)}
                                                    {program?.end_date &&
                                                        program.end_date !== program.start_date &&
                                                        ` - ${formatDate(program.end_date)}`}
                                                </span>
                                            </div>

                                            <div className="flex items-center gap-2">
                                                <MapPin className="w-4 h-4 text-teal-600" />
                                                <span>
                                                    {program?.location || 'Lokasi belum ditentukan'}
                                                </span>
                                            </div>

                                            <div className="flex items-center gap-2">
                                                <Clock className="w-4 h-4 text-teal-600" />
                                                <span>
                                                    Didaftarkan: {formatDateTime(registration.registered_at)}
                                                </span>
                                            </div>
                                        </div>

                                        {registration.notes && (
                                            <div className="mt-4 p-3 bg-slate-50 rounded-xl">
                                                <p className="text-xs font-semibold text-slate-700 mb-1">
                                                    Catatan
                                                </p>
                                                <p className="text-sm text-slate-600">
                                                    {registration.notes}
                                                </p>
                                            </div>
                                        )}
                                    </div>

                                    {/* QR Presensi */}
                                    <div className="w-full md:w-56 shrink-0">
                                        {isApproved && !isAttended ? (
                                            <div className="border border-teal-200 bg-teal-50/50 rounded-xl p-4 text-center">
                                                <QrCode className="w-5 h-5 text-teal-700 mx-auto mb-2" />

                                                <p className="text-sm font-bold text-teal-800 mb-3">
                                                    QR Presensi
                                                </p>

                                                <div className="inline-block bg-white p-3 rounded-xl border border-slate-200">
                                                    <QRCodeSVG
                                                        value={`LENTERA:${registration.id}`}
                                                        size={150}
                                                        level="H"
                                                        includeMargin
                                                    />
                                                </div>

                                                <p className="text-xs text-teal-700 mt-3">
                                                    Tunjukkan QR ini kepada petugas saat kegiatan.
                                                </p>
                                            </div>
                                        ) : isAttended ? (
                                            <div className="border border-blue-200 bg-blue-50 rounded-xl p-4 text-center">
                                                <CheckCircle2 className="w-8 h-8 text-blue-600 mx-auto mb-2" />
                                                <p className="text-sm font-bold text-blue-800">
                                                    Kehadiran Tercatat
                                                </p>
                                                <p className="text-xs text-blue-700 mt-2">
                                                    {formatDateTime(attendanceRecord.check_in_at)}
                                                </p>
                                            </div>
                                        ) : (
                                            <div className="border border-slate-200 bg-slate-50 rounded-xl p-5 text-center">
                                                <Clock className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                                                <p className="text-sm font-semibold text-slate-700">
                                                    QR Belum Tersedia
                                                </p>
                                                <p className="text-xs text-slate-500 mt-2">
                                                    QR presensi akan tersedia setelah pendaftaran disetujui petugas.
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}

            <div className="mt-6">
                <button
                    type="button"
                    onClick={fetchRegistrations}
                    disabled={loading}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-700 disabled:opacity-50"
                >
                    <ArrowLeft className="w-4 h-4" />
                    Muat Ulang Riwayat
                </button>
            </div>
        </DashboardLayout>
    );
}
