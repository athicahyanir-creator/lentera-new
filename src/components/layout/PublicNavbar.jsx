import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, LogIn, LogOut, Menu, UserPlus, X } from 'lucide-react';
import BrandLogo from '../common/BrandLogo';
import { useAuth } from '../../contexts/AuthContext';
import { ROLE_META } from '../../config/navigation';

const NAV_ITEMS = [
  { label: 'Beranda', hash: '#beranda' },
  { label: 'Tentang LENTERA', hash: '#tentang' },
  { label: 'Program Literasi', hash: '#program' },
  { label: 'Layanan', hash: '#layanan' },
  { label: 'Kontak', hash: '#kontak' },
];

export default function PublicNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const isHome = location.pathname === '/';
  const dashboardPath = user ? ROLE_META[user.role]?.dashboardPath || '/' : '/login';

  const handleAnchorClick = (e, hash) => {
    setMobileOpen(false);
    if (isHome) {
      e.preventDefault();
      const target = document.querySelector(hash);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
      }
    }
  };

  const handleLogout = async () => {
    setMobileOpen(false);
    await logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-5 h-[74px] flex items-center justify-between gap-6">
        <BrandLogo to="/" variant="dark" />

        <nav
          aria-label="Navigasi Utama"
          className={`${
            mobileOpen
              ? 'flex fixed top-[74px] inset-x-0 bg-white border-b border-slate-200 shadow-soft flex-col items-stretch p-5 gap-4 z-40'
              : 'hidden'
          } lg:flex lg:static lg:flex-row lg:items-center lg:gap-8 lg:bg-transparent lg:border-0 lg:shadow-none lg:p-0`}
        >
          <ul className="flex flex-col lg:flex-row lg:items-center gap-2 lg:gap-6">
            {NAV_ITEMS.map((item) => {
              const active = isHome && (location.hash === item.hash || (!location.hash && item.hash === '#beranda'));
              return (
                <li key={item.hash}>
                  <Link
                    to={`/${item.hash}`}
                    onClick={(e) => handleAnchorClick(e, item.hash)}
                    className={`block py-2 lg:py-1 text-sm transition-colors relative ${
                      active
                        ? 'text-navy-900 font-semibold lg:after:content-[""] lg:after:absolute lg:after:left-0 lg:after:right-0 lg:after:-bottom-0.5 lg:after:h-0.5 lg:after:bg-teal-600 lg:after:rounded-full'
                        : 'text-slate-600 font-medium hover:text-navy-900'
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="flex items-center gap-2.5 pt-2 lg:pt-0 border-t border-slate-100 lg:border-0">
            {user ? (
              <>
                <Link
                  to={dashboardPath}
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-navy-900 text-sm font-semibold hover:bg-slate-50 transition-colors"
                >
                  <LayoutDashboard className="w-4 h-4 text-teal-600" />
                  <span>Dashboard</span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold transition-colors shadow-sm"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Logout</span>
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-navy-900 text-sm font-semibold hover:bg-slate-50 transition-colors"
                >
                  <UserPlus className="w-4 h-4 text-teal-600" />
                  <span>Daftar</span>
                </Link>
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold transition-colors shadow-sm"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Masuk</span>
                </Link>
              </>
            )}
          </div>
        </nav>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
          aria-expanded={mobileOpen}
          className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 bg-white text-navy-900 hover:bg-slate-50"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>
    </header>
  );
}
