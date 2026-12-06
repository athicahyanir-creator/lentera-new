export default function StatCard({ label, value, note, icon: Icon, accent = 'teal' }) {
  const iconTone =
    accent === 'navy'
      ? 'bg-indigo-50 text-navy-800 border-indigo-100'
      : accent === 'amber'
        ? 'bg-amber-50 text-amber-700 border-amber-200'
        : 'bg-teal-50 text-teal-600 border-teal-100';

  return (
    <article className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover:shadow-soft transition-shadow">
      <div className="flex items-center justify-between gap-3 mb-3">
        <span className="text-sm font-medium text-slate-500">{label}</span>
        {Icon && (
          <span
            className={`w-9 h-9 rounded-xl border inline-flex items-center justify-center shrink-0 ${iconTone}`}
          >
            <Icon className="w-4 h-4" />
          </span>
        )}
      </div>
      <div className="font-display text-3xl font-extrabold text-navy-900 tracking-tight mb-1">
        {value}
      </div>
      {note && <p className="text-xs text-slate-500 m-0">{note}</p>}
    </article>
  );
}
