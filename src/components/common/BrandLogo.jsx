import { Link } from 'react-router-dom';

export default function BrandLogo({
  to = '/',
  variant = 'dark',
  subtitle = 'Layanan Edukasi & Literasi Terpadu',
  size = 40,
}) {
  const isLight = variant === 'light';

  return (
    <Link to={to} className="inline-flex items-center gap-3 shrink-0 group">
      <img
        src="/logo-lentera.svg"
        alt="Logo LENTERA"
        width={size}
        height={size}
        className="rounded-xl shadow-sm transition-transform duration-200 group-hover:scale-105"
      />
      <div className="flex flex-col leading-tight">
        <span
          className={`font-display font-extrabold tracking-wide text-lg ${
            isLight ? 'text-white' : 'text-navy-900'
          }`}
        >
          LENTERA
        </span>
        {subtitle && (
          <span
            className={`text-[11px] font-medium ${
              isLight ? 'text-slate-300' : 'text-slate-500'
            }`}
          >
            {subtitle}
          </span>
        )}
      </div>
    </Link>
  );
}
