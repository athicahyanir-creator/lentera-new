import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    BookOpen,
    Calendar,
    CheckCircle2,
    ClipboardList,
    MapPin,
    Search,
    Users,
    Loader2,
    X,
    Eye,
} from 'lucide-react';

import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/common/StatusBadge';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';

function formatDate(date) {
    if (!date) return '-';

    return new Date(`${date}T00:00:00`).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });
}

export default function ProgramsPage() {
    const { user } = useAuth();

    const [programs, setPrograms] = useState([]);
    const [myRegistrations, setMyRegistrations] = useState([]);
    const [search, setSearch] = useState('');
    const [category, setCategory] = useState('Semua Kategori');
    const [loading, setLoading] = useState(true);
    const [registeringId, setRegisteringId] = useState(null);
    const [message, setMessage] = useState(null);
    const [selectedProgram, setSelectedProgram] = useState(null);

    async function fetchPrograms() {
        if (!user?.id) return;

        setLoading(true);

        try {
            const [programResult, registrationResult] = await Promise.all([
                supabase
                    .from('programs')
                    .select(
                        'id, title, description, category, location, start_date, end_date, quota, status'
                    )
                    .eq('status', 'published')
                    .order('start_date', { ascending: true }),

                supabase
                    .from('registrations')
                    .select('id, program_id, status')
                    .eq('user_id', user.id),
            ]);

            if (programResult.error) throw programResult.error;
            if (registrationResult.error) throw registrationResult.error;

            setPrograms(programResult.data || []);
            setMyRegistrations(registrationResult.data || []);
        } catch (error) {
            console.error('Gagal memuat katalog program:', error);
            setMessage({
                type: 'error',
                text: error.message || 'Gagal memuat program.',
            });
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        fetchPrograms();
    }, [user?.id]);

    const categories = useMemo(() => {
        return [
            'Semua Kategori',
            ...new Set(programs.map((program) => program.category).filter(Boolean)),
        ];
    }, [programs]);

    const filteredPrograms = useMemo(() => {
        return programs.filter((program) => {
            const keyword = search.toLowerCase();

            const matchesSearch =
                program.title?.toLowerCase().includes(keyword) ||
                program.description?.toLowerCase().includes(keyword);

            const matchesCategory =
                category === 'Semua Kategori' || program.category === category;

            return matchesSearch && matchesCategory;
        });
    }, [programs, search, category]);

    function getRegistration(programId) {
        return myRegistrations.find(
            (item) =>
                item.program_id === programId && item.status !== 'cancelled'
        );
    }

    async function handleRegister(program) {
        if (!user?.id) {
            setMessage({
                type: 'error',
                text: 'Silakan login terlebih dahulu.',
            });
            return;
        }

        setMessage(null);
        setRegisteringId(program.id);

        try {
            const existingRegistration = myRegistrations.find(
                (item) => item.program_id === program.id
            );

            if (existingRegistration && existingRegistration.status !== 'cancelled') {
                setMessage({
                    type: 'error',
                    text: 'Kamu sudah mendaftar program ini.',
                });
                return;
            }

            if (existingRegistration?.status === 'cancelled') {
                setMessage({
                    type: 'error',
                    text: 'Pendaftaran program ini sebelumnya sudah dibatalkan. Hubungi petugas jika ingin mendaftar kembali.',
                });
                return;
            }

            const { error } = await supabase
                .from('registrations')
                .insert({
                    program_id: program.id,
                    user_id: user.id,
                    status: 'pending',
                });

            if (error) throw error;

            setMessage({
                type: 'success',
                text: `Berhasil mendaftar program "${program.title}". Pendaftaran menunggu persetujuan petugas.`,
            });

            await fetchPrograms();
        } catch (error) {
            console.error('Gagal mendaftar program:', error);

            setMessage({
                type: 'error',
                text: error.message || 'Pendaftaran gagal. Silakan coba lagi.',
            });
        } finally {
            setRegisteringId(null);
        }
    }

    return (
        <DashboardLayout
            role="masyarakat"
            title="Katalog Program Literasi"
            subtitle="Temukan dan ikuti berbagai program edukasi serta kegiatan literasi LENTERA."
        >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
                <div>
                    <h2 className="text-lg font-bold text-navy-900">
                        Program Literasi Terbuka
                    </h2>
                    <p className="text-sm text-slate-500 mt-1">
                        Pilih program yang sesuai dengan minatmu.
                    </p>
                </div>

                <Link
                    to="/masyarakat/registrations"
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-navy-900 text-xs font-semibold"
                >
                    <ClipboardList className="w-4 h-4" />
                    Pendaftaran Saya
                </Link>
            </div>

            {message && (
                <div
                    role="status"
                    className={`rounded-xl border p-4 mb-5 text-sm ${message.type === 'success'
                        ? 'bg-teal-50 border-teal-200 text-teal-800'
                        : 'bg-red-50 border-red-200 text-red-700'
                        }`}
                >
                    <div className="flex items-start justify-between gap-3">
                        <p>{message.text}</p>
                        <button
                            type="button"
                            onClick={() => setMessage(null)}
                            aria-label="Tutup pesan"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            )}

            {/* Pencarian dan Filter */}
            <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm mb-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Cari nama atau deskripsi program..."
                            className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20"
                        />
                    </div>

                    <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:border-teal-600"
                    >
                        {categories.map((item) => (
                            <option key={item} value={item}>
                                {item}
                            </option>
                        ))}
                    </select>
                </div>
            </section>

            <div className="mb-4">
                <p className="text-sm text-slate-600">
                    {loading
                        ? 'Memuat program...'
                        : `${filteredPrograms.length} program ditemukan`}
                </p>
            </div>

            {/* Daftar Program */}
            {loading ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
                    <Loader2 className="w-8 h-8 animate-spin text-teal-600 mx-auto mb-3" />
                    <p className="text-sm text-slate-500">Memuat katalog program...</p>
                </div>
            ) : filteredPrograms.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
                    <BookOpen className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                    <h3 className="font-bold text-navy-900 mb-1">
                        Program tidak ditemukan
                    </h3>
                    <p className="text-sm text-slate-500">
                        Belum ada program yang sesuai dengan pencarianmu.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    {filteredPrograms.map((program) => {
                        const registration = getRegistration(program.id);

                        return (
                            <article
                                key={program.id}
                                className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow"
                            >
                                <div className="flex items-start justify-between gap-3 mb-3">
                                    <StatusBadge
                                        status="teal"
                                        label={program.category || 'Literasi'}
                                    />

                                    {registration && (
                                        <StatusBadge status={registration.status} />
                                    )}
                                </div>

                                <h3 className="text-base font-bold text-navy-900 mb-2">
                                    {program.title}
                                </h3>

                                <p className="text-sm text-slate-600 leading-relaxed mb-5 line-clamp-3">
                                    {program.description || 'Belum ada deskripsi program.'}
                                </p>

                                <div className="space-y-2.5 text-xs text-slate-500 mb-5">
                                    <div className="flex items-center gap-2">
                                        <Calendar className="w-4 h-4 text-teal-600" />
                                        <span>
                                            {formatDate(program.start_date)}
                                            {program.end_date &&
                                                program.end_date !== program.start_date &&
                                                ` - ${formatDate(program.end_date)}`}
                                        </span>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <MapPin className="w-4 h-4 text-teal-600" />
                                        <span>{program.location || 'Lokasi belum ditentukan'}</span>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <Users className="w-4 h-4 text-teal-600" />
                                        <span>Kuota: {program.quota ?? 'Tidak dibatasi'}</span>
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => setSelectedProgram(program)}
                                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold transition-colors"
                                >
                                    <Eye className="w-4 h-4" />
                                    Lihat Detail Program
                                </button>
                            </article>
                        );
                    })}
                </div>
            )}

            {/* Modal Detail Program */}
            {selectedProgram && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
                    onClick={() => setSelectedProgram(null)}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="program-detail-title"
                        className="bg-white w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between p-5 border-b border-slate-200">
                            <div>
                                <p className="text-xs font-semibold text-teal-600 mb-1">
                                    DETAIL PROGRAM LENTERA
                                </p>
                                <h2
                                    id="program-detail-title"
                                    className="text-lg font-bold text-navy-900"
                                >
                                    Informasi Program
                                </h2>
                            </div>

                            <button
                                type="button"
                                onClick={() => setSelectedProgram(null)}
                                className="p-2 rounded-lg hover:bg-slate-100 text-slate-500"
                                aria-label="Tutup detail program"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-5">
                            <StatusBadge
                                status="teal"
                                label={selectedProgram.category || 'Literasi'}
                            />

                            <h3 className="text-xl font-bold text-navy-900 mt-3 mb-3">
                                {selectedProgram.title}
                            </h3>

                            <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                                {selectedProgram.description ||
                                    'Belum ada deskripsi program.'}
                            </p>

                            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="rounded-xl bg-slate-50 p-4">
                                    <div className="flex items-center gap-2 text-teal-700 mb-2">
                                        <Calendar className="w-4 h-4" />
                                        <span className="text-xs font-semibold">Tanggal Kegiatan</span>
                                    </div>
                                    <p className="text-sm text-slate-700">
                                        {formatDate(selectedProgram.start_date)}
                                        {selectedProgram.end_date &&
                                            selectedProgram.end_date !== selectedProgram.start_date &&
                                            ` - ${formatDate(selectedProgram.end_date)}`}
                                    </p>
                                </div>

                                <div className="rounded-xl bg-slate-50 p-4">
                                    <div className="flex items-center gap-2 text-teal-700 mb-2">
                                        <MapPin className="w-4 h-4" />
                                        <span className="text-xs font-semibold">Lokasi</span>
                                    </div>
                                    <p className="text-sm text-slate-700">
                                        {selectedProgram.location || 'Belum ditentukan'}
                                    </p>
                                </div>

                                <div className="rounded-xl bg-slate-50 p-4">
                                    <div className="flex items-center gap-2 text-teal-700 mb-2">
                                        <Users className="w-4 h-4" />
                                        <span className="text-xs font-semibold">Kuota Peserta</span>
                                    </div>
                                    <p className="text-sm text-slate-700">
                                        {selectedProgram.quota ?? 'Tidak dibatasi'}
                                    </p>
                                </div>

                                <div className="rounded-xl bg-slate-50 p-4">
                                    <div className="flex items-center gap-2 text-teal-700 mb-2">
                                        <BookOpen className="w-4 h-4" />
                                        <span className="text-xs font-semibold">Kategori</span>
                                    </div>
                                    <p className="text-sm text-slate-700">
                                        {selectedProgram.category || 'Literasi'}
                                    </p>
                                </div>
                            </div>

                            <div className="mt-6 pt-5 border-t border-slate-200">
                                {getRegistration(selectedProgram.id) ? (
                                    <div className="rounded-xl bg-teal-50 border border-teal-200 p-4">
                                        <div className="flex items-center gap-2 text-teal-800 font-semibold text-sm">
                                            <CheckCircle2 className="w-5 h-5" />
                                            Kamu sudah terdaftar
                                        </div>
                                        <p className="text-xs text-teal-700 mt-1">
                                            Status pendaftaran:
                                            {' '}
                                            {getRegistration(selectedProgram.id).status}
                                        </p>
                                    </div>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => handleRegister(selectedProgram)}
                                        disabled={registeringId !== null}
                                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-sm font-semibold"
                                    >
                                        {registeringId === selectedProgram.id ? (
                                            <>
                                                <Loader2 className="w-4 h-4 animate-spin" />
                                                Memproses Pendaftaran...
                                            </>
                                        ) : (
                                            <>
                                                <BookOpen className="w-4 h-4" />
                                                Daftar Program Ini
                                            </>
                                        )}
                                    </button>
                                )}

                                <p className="text-xs text-slate-400 text-center mt-3">
                                    Pendaftaran akan menunggu persetujuan petugas LENTERA.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </DashboardLayout>
    );
}
