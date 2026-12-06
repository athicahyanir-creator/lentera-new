import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Loader2, LogIn, Zap } from 'lucide-react';
import BrandLogo from '../../components/common/BrandLogo';
import IconResolver from '../../components/common/IconResolver';
import { PORTAL_ROLE_CARDS, ROLE_META } from '../../config/navigation';
import { getQuickLoginAccounts } from '../../config/quickLoginAccounts';
import { useAuth } from '../../contexts/AuthContext';

const REMEMBER_EMAIL_KEY = 'lentera_remembered_email';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberEmail, setRememberEmail] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [quickLoadingRole, setQuickLoadingRole] = useState(null);

  const emailInputRef = useRef(null);
  const { user, loading, isAuthenticated, loginWithEmail } = useAuth();
  const navigate = useNavigate();

  const quickLoginAccounts = import.meta.env.DEV ? getQuickLoginAccounts() : [];
  const isBusy = isSubmitting || quickLoadingRole !== null;

  useEffect(() => {
    try {
      const savedEmail = localStorage.getItem(REMEMBER_EMAIL_KEY);
      if (savedEmail) {
        setEmail(savedEmail);
        setRememberEmail(true);
      }
    } catch {
      // Abaikan jika storage diblokir
    }
  }, []);

  if (!loading && isAuthenticated && user?.role) {
    return <Navigate to={ROLE_META[user.role]?.dashboardPath || '/'} replace />;
  }

  const persistRememberedEmail = (trimmedEmail, shouldRemember) => {
    try {
      if (shouldRemember && trimmedEmail) {
        localStorage.setItem(REMEMBER_EMAIL_KEY, trimmedEmail);
      } else {
        localStorage.removeItem(REMEMBER_EMAIL_KEY);
      }
    } catch {
      // Abaikan error localStorage
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isBusy) return;

    setErrorMessage('');
    setInfoMessage('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMessage('Email wajib diisi.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMessage('Format email tidak valid.');
      return;
    }
    if (!password) {
      setErrorMessage('Password wajib diisi.');
      return;
    }

    persistRememberedEmail(trimmedEmail, rememberEmail);
    setIsSubmitting(true);

    try {
      const result = await loginWithEmail(trimmedEmail, password);
      if (!result.ok) {
        setErrorMessage(result.message);
        return;
      }
      navigate(result.redirectTo, { replace: true });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickLogin = async (account) => {
    if (!import.meta.env.DEV || isBusy) return;

    setErrorMessage('');
    setInfoMessage('');

    if (!account.email || !account.password) {
      setErrorMessage(
        `Akun simulasi ${account.label} belum dikonfigurasi. Isi ${account.envPrefix}_EMAIL dan ${account.envPrefix}_PASSWORD di file .env.development.local lalu muat ulang server dev.`
      );
      return;
    }

    setQuickLoadingRole(account.role);

    try {
      const result = await loginWithEmail(account.email, account.password);
      if (!result.ok) {
        setErrorMessage(
          `Quick Login ${account.label} gagal: ${result.message}`
        );
        return;
      }
      navigate(result.redirectTo, { replace: true });
    } finally {
      setQuickLoadingRole(null);
    }
  };

  const handleRoleHint = (roleLabel) => {
    setErrorMessage('');
    setInfoMessage(
      `Silakan masukkan email dan password akun ${roleLabel} Anda yang terdaftar untuk masuk.`
    );
    emailInputRef.current?.focus();
  };

  return (
    <main className="bg-lentera-auth min-h-[calc(100vh-74px)] py-12 px-4 flex items-center justify-center">
      <div className="w-full max-w-[490px] bg-white border border-slate-200 rounded-[22px] p-7 sm:p-9 shadow-elevated">
        {/* Header Kartu Login */}
        <div className="text-center mb-6">
          <div className="flex justify-center mb-3">
            <BrandLogo to="/" variant="dark" subtitle="" size={44} />
          </div>
          <h1 className="text-2xl font-extrabold text-navy-900 mb-1">
            Masuk ke LENTERA
          </h1>
          <p className="text-sm text-slate-500 m-0">
            Layanan Edukasi dan Literasi Terpadu
          </p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium mb-5"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {infoMessage && !errorMessage && (
          <div
            role="status"
            className="flex items-start gap-2.5 p-3.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-xs font-medium mb-5"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{infoMessage}</span>
          </div>
        )}

        {/* Form Login Supabase Auth */}
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-xs font-semibold text-navy-900 mb-1.5">
              Email
            </label>
            <input
              ref={emailInputRef}
              id="login-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@contoh.id"
              autoComplete="email"
              disabled={isBusy}
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 bg-white focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 disabled:bg-slate-100"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="block text-xs font-semibold text-navy-900 mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password Anda"
                autoComplete="current-password"
                disabled={isBusy}
                required
                className="w-full pl-3.5 pr-11 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 bg-white focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 disabled:bg-slate-100"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg text-slate-500 hover:text-navy-900 hover:bg-slate-100 inline-flex items-center justify-center transition-colors"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2.5 pt-0.5">
            <input
              id="remember-email"
              type="checkbox"
              checked={rememberEmail}
              onChange={(e) => setRememberEmail(e.target.checked)}
              disabled={isBusy}
              className="w-4 h-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500 cursor-pointer"
            />
            <label htmlFor="remember-email" className="text-sm text-slate-600 cursor-pointer select-none">
              Ingat email saya
            </label>
          </div>

          <button
            type="submit"
            disabled={isBusy}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-semibold shadow-sm transition-colors"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Memproses...</span>
              </>
            ) : (
              <>
                <LogIn className="w-4 h-4" />
                <span>Masuk</span>
              </>
            )}
          </button>
        </form>

        {/* Bagian Bawah: Quick Login (HANYA Mode Development) atau Portal Peran (Production) */}
        {import.meta.env.DEV ? (
          <>
            <div className="flex items-center gap-3 my-6">
              <div className="h-px bg-slate-200 flex-1" />
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-teal-700 bg-teal-50 border border-teal-200 px-2.5 py-0.5 rounded-full">
                <Zap className="w-3 h-3" />
                <span>AKSES CEPAT ROLE (DEV)</span>
              </span>
              <div className="h-px bg-slate-200 flex-1" />
            </div>

            <div className="text-center mb-4">
              <h2 className="text-base font-bold text-navy-900 mb-1">
                Quick Login Simulasi Lokal
              </h2>
              <p className="text-xs text-slate-500 m-0">
                Masuk otomatis ke dashboard sesuai peran (hanya aktif saat mode development).
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {quickLoginAccounts.map((account) => {
                const isCardLoading = quickLoadingRole === account.role;
                return (
                  <button
                    key={account.role}
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleQuickLogin(account)}
                    className="min-h-[116px] flex flex-col items-center justify-center gap-1.5 px-3 py-3.5 rounded-2xl border border-slate-200 bg-white text-slate-800 hover:border-teal-600 hover:bg-teal-50/70 hover:-translate-y-0.5 disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0 transition-all text-center group shadow-sm"
                  >
                    {isCardLoading ? (
                      <Loader2 className="w-6 h-6 text-teal-600 animate-spin" />
                    ) : (
                      <IconResolver
                        name={account.icon}
                        className="w-6 h-6 text-teal-600 group-hover:scale-110 transition-transform"
                      />
                    )}
                    <strong className="text-sm font-bold text-navy-900">
                      {account.label}
                    </strong>
                    <span className="text-[11px] text-slate-500 leading-snug">
                      {isCardLoading ? 'Menghubungkan...' : account.description}
                    </span>
                    <span className="text-[11px] font-semibold text-teal-700 mt-0.5">
                      {isCardLoading ? 'Mohon tunggu' : 'Masuk Cepat →'}
                    </span>
                  </button>
                );
              })}
            </div>

            <p className="text-center text-[11px] text-slate-500 mt-3.5 mb-0">
              Fitur ini otomatis nonaktif pada build produksi &amp; Vercel.
            </p>
          </>
        ) : (
          <>
            <div className="flex items-center gap-3 my-6">
              <div className="h-px bg-slate-200 flex-1" />
              <span className="text-xs font-semibold text-slate-400">PORTAL PERAN</span>
              <div className="h-px bg-slate-200 flex-1" />
            </div>

            <div className="text-center mb-4">
              <h2 className="text-base font-bold text-navy-900 mb-1">Akses Sesuai Peran Akun</h2>
              <p className="text-xs text-slate-500 m-0">
                Setelah masuk, sistem akan mengarahkan otomatis ke dashboard peran Anda.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {PORTAL_ROLE_CARDS.map((card) => (
                <button
                  key={card.role}
                  type="button"
                  onClick={() => handleRoleHint(card.label)}
                  className="min-h-[108px] flex flex-col items-center justify-center gap-1.5 px-3 py-3 rounded-2xl border border-slate-200 bg-white text-slate-800 hover:border-teal-600 hover:bg-teal-50/70 transition-all text-center group shadow-sm"
                >
                  <IconResolver
                    name={card.icon}
                    className="w-6 h-6 text-teal-600 group-hover:scale-110 transition-transform"
                  />
                  <strong className="text-sm font-bold text-navy-900">{card.label}</strong>
                  <span className="text-[11px] text-slate-500 leading-snug">
                    {card.description}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}

        {/* Link Tambahan */}
        <div className="mt-6 pt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-slate-600">
          <span>
            Belum punya akun?{' '}
            <Link to="/register" className="text-teal-700 font-semibold hover:underline">
              Daftar di sini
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
