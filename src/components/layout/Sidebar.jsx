import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Home, LogOut, X } from 'lucide-react';
import BrandLogo from '../common/BrandLogo';
import IconResolver from '../common/IconResolver';
import { ROLE_MENUS, ROLE_META } from '../../config/navigation';
import { useAuth } from '../../contexts/AuthContext';

export default function Sidebar({ role = 'masyarakat', isOpen, onClose }) {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const roleInfo = ROLE_META[role] || ROLE_META.masyarakat;
  const menus = ROLE_MENUS[role] || ROLE_MENUS.masyarakat;

  const handleLogout = async () => {
    onClose?.();
    await logout();
    navigate('/login');
  };

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-navy-950/60 backdrop-blur-[2px] lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Navigasi Dashboard"
        className={`fixed inset-y-0 left-0 z-50 w-[272px] bg-gradient-to-b from-navy-900 via-navy-900 to-navy-950 text-slate-100 flex flex-col border-r border-white/10 transition-transform duration-200 lg:static lg:translate-x-0 shrink-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Header Sidebar */}
        <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between gap-3">
          <BrandLogo
            to={roleInfo.dashboardPath}
            variant="light"
            subtitle={roleInfo.displayName}
            size={36}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup sidebar"
            className="lg:hidden w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white inline-flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigasi Role */}
        <div className="flex-1 overflow-y-auto px-3.5 py-5 space-y-6">
          <div>
            <p className="px-3 mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Menu {roleInfo.displayName}
            </p>
            <ul className="space-y-1">
              {menus.map((item) => (
                <li key={item.key}>
                  <NavLink
                    to={item.to}
                    onClick={() => onClose?.()}
                    className={({ isActive }) =>
                      `flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-teal-500/20 text-white border border-teal-400/30 shadow-sm'
                          : 'text-slate-300 hover:bg-white/10 hover:text-white border border-transparent'
                      }`
                    }
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <IconResolver name={item.icon} className="w-4 h-4 text-teal-400 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-500/25 text-teal-100 border border-teal-400/30 shrink-0">
                        {item.badge}
                      </span>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="px-3 mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Situs Publik
            </p>
            <ul className="space-y-1">
              <li>
                <Link
                  to="/"
                  onClick={() => onClose?.()}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
                >
                  <Home className="w-4 h-4 text-sky-300 shrink-0" />
                  <span>Beranda LENTERA</span>
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Footer Sidebar */}
        <div className="p-3.5 border-t border-white/10">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-rose-200 hover:bg-rose-500/15 hover:text-white transition-colors"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Keluar (Logout)</span>
          </button>
        </div>
      </aside>
    </>
  );
}
