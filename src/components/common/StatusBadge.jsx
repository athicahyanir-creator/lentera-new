const STATUS_STYLES = {
  approved: {
    label: 'Disetujui',
    className: 'bg-teal-50 text-teal-700 border-teal-200',
  },
  attended: {
    label: 'Hadir',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  published: {
    label: 'Dipublikasikan',
    className: 'bg-teal-50 text-teal-700 border-teal-200',
  },
  ongoing: {
    label: 'Berlangsung',
    className: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  pending: {
    label: 'Menunggu',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  submitted: {
    label: 'Menunggu Verifikasi',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  rejected: {
    label: 'Ditolak',
    className: 'bg-red-50 text-red-700 border-red-200',
  },
  cancelled: {
    label: 'Dibatalkan',
    className: 'bg-slate-100 text-slate-600 border-slate-200',
  },
  completed: {
    label: 'Selesai',
    className: 'bg-indigo-50 text-navy-800 border-indigo-200',
  },
  draft: {
    label: 'Draf',
    className: 'bg-slate-100 text-slate-600 border-slate-200',
  },
  teal: {
    label: '',
    className: 'bg-teal-50 text-teal-700 border-teal-100',
  },
  navy: {
    label: '',
    className: 'bg-indigo-50 text-navy-800 border-blue-100',
  },
  amber: {
    label: '',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
};

export default function StatusBadge({ status, label }) {
  const style = STATUS_STYLES[status] || {
    label: status || '-',
    className: 'bg-slate-100 text-slate-700 border-slate-200',
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${style.className}`}
    >
      {label || style.label}
    </span>
  );
}
