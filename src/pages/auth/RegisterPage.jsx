import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2, UserPlus } from 'lucide-react';
import BrandLogo from '../../components/common/BrandLogo';
import { ROLE_META } from '../../config/navigation';
import { useAuth } from '../../contexts/AuthContext';

export default function RegisterPage() {
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    institution: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { user, loading, isAuthenticated, registerWithEmail } = useAuth();
  const navigate = useNavigate();

  if (!loading && isAuthenticated && user?.role && feedback?.type !== 'success') {
    return <Navigate to={ROLE_META[user.role]?.dashboardPath || '/'} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);

    if (!form.fullName.trim() || !form.email.trim() || !form.password) {
      setFeedback({ type: 'error', text: 'Nama lengkap, email, dan password wajib diisi.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setFeedback({ type: 'error', text: 'Format alamat email tidak valid.' });
      return;
    }
    if (form.password.length < 8) {
      setFeedback({ type: 'error', text: 'Password minimal terdiri dari 8 karakter.' });
      return;
    }
    if (form.password !== form.confirmPassword) {
      setFeedback({ type: 'error', text: 'Konfirmasi password tidak cocok.' });
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await registerWithEmail({
        fullName: form.fullName,
        email: form.email,
        phone: form.phone,
        institution: form.institution,
        password: form.password,
      });

      if (!result.ok) {
        setFeedback({ type: 'error', text: result.message });
        return;
      }

      setFeedback({ type: 'success', text: result.message });
      setForm({
        fullName: '',
        email: '',
        phone: '',
        institution: '',
        password: '',
        confirmPassword: '',
      });

      if (!result.needsEmailConfirmation && result.redirectTo) {
        navigate(result.redirectTo, { replace: true });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="bg-lentera-auth min-h-[calc(100vh-74px)] py-12 px-4 flex items-center justify-center">
      <div className="w-full max-w-[500px] bg-white border border-slate-200 rounded-[22px] p-7 sm:p-9 shadow-elevated">
        <div className="text-center mb-6">
          <div className="flex justify-center mb-3">
            <BrandLogo to="/" variant="dark" subtitle="" size={44} />
          </div>
          <h1 className="text-2xl font-extrabold text-navy-900 mb-1">Daftar Akun LENTERA</h1>
          <p className="text-sm text-slate-500 m-0">
            Buat akun untuk mendaftar program literasi dan layanan terpadu.
          </p>
        </div>

        {feedback && (
          <div
            role="status"
            className={`flex items-start gap-2.5 p-3.5 rounded-xl border text-xs font-medium mb-5 ${
              feedback.type === 'success'
                ? 'bg-teal-50 border-teal-200 text-teal-800'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <div>
              <span>{feedback.text}</span>
              {feedback.type === 'success' && (
                <div className="mt-2">
                  <Link to="/login" className="font-bold underline text-teal-900">
                    Buka Halaman Masuk →
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label htmlFor="reg-name" className="block text-xs font-semibold text-navy-900 mb-1.5">
              Nama Lengkap
            </label>
            <input
              id="reg-name"
              type="text"
              value={form.fullName}
              onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
              placeholder="Nama lengkap Anda"
              disabled={isSubmitting}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 disabled:bg-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="reg-email" className="block text-xs font-semibold text-navy-900 mb-1.5">
                Email
              </label>
              <input
                id="reg-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="nama@contoh.id"
                autoComplete="email"
                disabled={isSubmitting}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 disabled:bg-slate-100"
              />
            </div>

            <div>
              <label htmlFor="reg-phone" className="block text-xs font-semibold text-navy-900 mb-1.5">
                Nomor HP / WhatsApp
              </label>
              <input
                id="reg-phone"
                type="tel"
                value={form.phone}
                onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                placeholder="08xxxxxxxxxx"
                disabled={isSubmitting}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 disabled:bg-slate-100"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-org" className="block text-xs font-semibold text-navy-900 mb-1.5">
              Asal Sekolah / Komunitas / Instansi (Opsional)
            </label>
            <input
              id="reg-org"
              type="text"
              value={form.institution}
              onChange={(e) => setForm((p) => ({ ...p, institution: e.target.value }))}
              placeholder="Contoh: Warga Bandar Lampung / Komunitas Baca"
              disabled={isSubmitting}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 disabled:bg-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="reg-pass" className="block text-xs font-semibold text-navy-900 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  id="reg-pass"
                  type={showPassword ? 'text' : 'password'}
                  value={form.password}
                  onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                  placeholder="Minimal 8 karakter"
                  autoComplete="new-password"
                  disabled={isSubmitting}
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 disabled:bg-slate-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg text-slate-500 hover:text-navy-900 hover:bg-slate-100 inline-flex items-center justify-center"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="reg-pass2" className="block text-xs font-semibold text-navy-900 mb-1.5">
                Konfirmasi Password
              </label>
              <input
                id="reg-pass2"
                type={showPassword ? 'text' : 'password'}
                value={form.confirmPassword}
                onChange={(e) => setForm((p) => ({ ...p, confirmPassword: e.target.value }))}
                placeholder="Ulangi password"
                autoComplete="new-password"
                disabled={isSubmitting}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 disabled:bg-slate-100"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-semibold shadow-sm transition-colors"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Mendaftarkan...</span>
              </>
            ) : (
              <>
                <UserPlus className="w-4 h-4" />
                <span>Daftar Akun</span>
              </>
            )}
          </button>

          <p className="text-[11px] text-center text-slate-500 m-0 pt-1">
            Pendaftaran publik otomatis terdaftar sebagai peran Masyarakat Umum.
          </p>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-slate-600">
          <span>
            Sudah punya akun?{' '}
            <Link to="/login" className="text-teal-700 font-semibold hover:underline">
              Masuk di sini
            </Link>
          </span>
          <Link to="/" className="text-teal-700 font-semibold hover:underline">
            Kembali ke Beranda
          </Link>
        </div>
      </div>
    </main>
  );
}
