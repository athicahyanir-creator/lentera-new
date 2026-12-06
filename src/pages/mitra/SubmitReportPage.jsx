import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  FilePlus,
  Loader2,
  UploadCloud,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import {
  logActivity,
  sendRoleNotifications,
} from '../../services/lenteraService';

const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
];
const MAX_DOC_BYTES = 5 * 1024 * 1024; // 5 MB

export default function SubmitReportPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    title: '',
    report_date: new Date().toISOString().slice(0, 10),
    description: '',
  });
  const [file, setFile] = useState(null);

  // Opsional: jika datang dari halaman program dengan parameter ?program=, prefill judul laporan
  useEffect(() => {
    const programIdParam = searchParams.get('program');
    if (!programIdParam) return;

    let active = true;
    supabase
      .from('programs')
      .select('title')
      .eq('id', programIdParam)
      .maybeSingle()
      .then(({ data }) => {
        if (active && data?.title) {
          setForm((prev) =>
            prev.title ? prev : { ...prev, title: `Laporan ${data.title}` }
          );
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [searchParams]);

  function handleFileChange(e) {
    const selected = e.target.files?.[0];
    setError('');
    if (!selected) {
      setFile(null);
      return;
    }
    if (!ALLOWED_MIME_TYPES.includes(selected.type)) {
      setError('Format file dokumentasi harus JPG, PNG, WEBP, atau PDF.');
      e.target.value = '';
      return;
    }
    if (selected.size > MAX_DOC_BYTES) {
      setError('Ukuran file dokumentasi maksimal 5 MB.');
      e.target.value = '';
      return;
    }
    setFile(selected);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!user?.id) return;

    setError('');
    const trimmedTitle = form.title.trim();
    const trimmedDescription = form.description.trim();

    if (!trimmedTitle || !form.report_date || !trimmedDescription) {
      setError(
        'Mohon lengkapi judul laporan, tanggal laporan, dan deskripsi kegiatan.'
      );
      return;
    }

    setSubmitting(true);
    let fileUrl = null;

    try {
      if (file) {
        const ext = file.name.split('.').pop()?.toLowerCase() || 'bin';
        const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const storagePath = `${user.id}/${safeName}`;

        const { error: uploadError } = await supabase.storage
          .from('report-documentations')
          .upload(storagePath, file, { upsert: false });

        if (uploadError) {
          throw new Error(
            `Gagal mengunggah dokumentasi: ${uploadError.message}`
          );
        }

        const { data: urlData } = supabase.storage
          .from('report-documentations')
          .getPublicUrl(storagePath);

        fileUrl = urlData?.publicUrl || null;
      }

      const { data: inserted, error: insertError } = await supabase
        .from('activity_reports')
        .insert({
          partner_id: user.id,
          title: trimmedTitle,
          description: trimmedDescription,
          report_date: form.report_date,
          file_url: fileUrl,
          status: 'submitted',
        })
        .select('id')
        .single();

      if (insertError) throw insertError;

      await Promise.all([
        sendRoleNotifications({
          roles: ['petugas', 'admin'],
          title: 'Laporan Kegiatan Mitra Baru',
          message: `${user.fullName || 'Mitra'} mengirim laporan "${trimmedTitle}".`,
          type: 'info',
          link: '/petugas/reports',
        }),
        logActivity({
          userId: user.id,
          action: 'SUBMIT_ACTIVITY_REPORT',
          entityType: 'activity_report',
          entityId: inserted?.id,
          description: `Mengirim laporan kegiatan mitra "${trimmedTitle}".`,
        }),
      ]);

      navigate('/mitra/reports', {
        replace: true,
        state: {
          submittedSuccess: `Laporan "${trimmedTitle}" berhasil dikirim dan menunggu verifikasi.`,
        },
      });
    } catch (err) {
      console.error('Gagal mengirim laporan kegiatan:', err);
      setError(err.message || 'Gagal mengirim laporan kegiatan.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <DashboardLayout
      role="mitra"
      title="Ajukan Laporan Kegiatan"
      subtitle="Kirimkan laporan pelaksanaan kegiatan kolaborasi beserta dokumentasi pendukung."
    >
      <div className="max-w-3xl">
        <div className="mb-4">
          <Link
            to="/mitra/reports"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke Riwayat Laporan</span>
          </Link>
        </div>

        <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 shadow-sm">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-100 text-teal-600 flex items-center justify-center">
              <FilePlus className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-navy-900 m-0">
                Formulir Laporan Kegiatan Mitra
              </h2>
              <p className="text-xs text-slate-500 m-0">
                Dokumentasi foto atau PDF disimpan ke Supabase Storage secara aman.
              </p>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium mb-5"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-navy-900 mb-1.5">
                  Judul Laporan Kegiatan *
                </label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Contoh: Laporan Bedah Buku Komunitas Baca"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-navy-900 mb-1.5">
                  Tanggal Laporan *
                </label>
                <input
                  type="date"
                  value={form.report_date}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, report_date: e.target.value }))
                  }
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1.5">
                Deskripsi &amp; Ringkasan Kegiatan *
              </label>
              <textarea
                rows={5}
                value={form.description}
                onChange={(e) =>
                  setForm((p) => ({ ...p, description: e.target.value }))
                }
                placeholder="Jelaskan jalannya kegiatan, jumlah peserta, hasil capaian, serta catatan lapangan..."
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1.5">
                Unggah Dokumentasi (JPG, PNG, WEBP, PDF — Maks 5 MB)
              </label>
              <label className="flex flex-col items-center justify-center p-5 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 hover:bg-teal-50/40 hover:border-teal-500 cursor-pointer transition-colors">
                <UploadCloud className="w-7 h-7 text-teal-600 mb-2" />
                <span className="text-xs font-semibold text-navy-900">
                  {file ? file.name : 'Klik untuk memilih file dokumentasi'}
                </span>
                <span className="text-[11px] text-slate-400 mt-1">
                  {file
                    ? `${(file.size / 1024 / 1024).toFixed(2)} MB`
                    : 'Opsional namun sangat disarankan untuk verifikasi petugas'}
                </span>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,.pdf"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>

            <div className="pt-2 flex justify-end gap-3">
              <Link
                to="/mitra/reports"
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold"
              >
                Batal
              </Link>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-sm font-semibold shadow-sm"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Mengirim Laporan...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Kirim Laporan</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </section>
      </div>
    </DashboardLayout>
  );
}
