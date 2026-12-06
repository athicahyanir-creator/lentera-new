import { Link, useNavigate } from 'react-router-dom';
import { LogOut, Menu } from 'lucide-react';
import NotificationBell from './NotificationBell';
import { useAuth } from '../../contexts/AuthContext';
import { ROLE_META } from '../../config/navigation';

export default function Topbar({ title, subtitle, onOpenSidebar }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const fullName = user?.fullName || 'Pengguna LENTERA';
  const roleKey = user?.role || 'masyarakat';
  const roleDisplay = ROLE_META[roleKey]?.displayName || roleKey;
  const initial = fullName.trim().charAt(0).toUpperCase() || 'L';

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-5 sm:px-7 py-3.5 flex items-center justify-between gap-4 no-print">
      <div className="flex items-center gap-3.5 min-w-0">
        <button
          type="button"
          onClick={onOpenSidebar}
          aria-label="Buka sidebar"
          className="lg:hidden w-10 h-10 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-navy-900 inline-flex items-center justify-center shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <h1 className="text-base sm:text-lg font-bold text-navy-900 m-0 truncate">
            {title}
          </h1>
          {subtitle && (
            <p className="text-xs text-slate-500 m-0 truncate hidden sm:block">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
        <NotificationBell />

        <Link
          to={`/${roleKey}/profile`}
          title="Pengaturan Profil"
          className="hidden sm:inline-flex items-center gap-2.5 pl-1.5 pr-3.5 py-1.5 rounded-full bg-slate-50 hover:bg-slate-100 border border-slate-200 transition-colors"
        >
          {user?.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={fullName}
              className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div
              aria-hidden="true"
              className="w-8 h-8 rounded-full bg-gradient-to-br from-navy-900 to-teal-600 text-white font-display font-bold text-xs flex items-center justify-center shrink-0"
            >
              {initial}
            </div>
          )}
          <div className="flex flex-col leading-tight">
            <span className="text-xs font-semibold text-navy-900 max-w-[150px] truncate">
              {fullName}
            </span>
            <span className="text-[11px] text-slate-500">
              {roleDisplay}
            </span>
          </div>
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-navy-900 text-xs font-semibold transition-colors"
        >
          <LogOut className="w-3.5 h-3.5 text-slate-600" />
          <span className="hidden md:inline">Logout</span>
        </button>
      </div>
    </header>
  );
}
