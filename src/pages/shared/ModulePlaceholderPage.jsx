import { Link } from 'react-router-dom';
import { ArrowLeft, Layers } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/common/StatusBadge';
import { ROLE_META } from '../../config/navigation';

export default function ModulePlaceholderPage({
  role,
  title,
  subtitle,
  stageNote = 'Fitur transaksi & koneksi Supabase untuk modul ini akan diaktifkan pada Tahap 3 & Tahap 4.',
}) {
  const dashboardPath = ROLE_META[role]?.dashboardPath || '/';

  return (
    <DashboardLayout role={role} title={title} subtitle={subtitle}>
      <section className="bg-white border border-slate-200 rounded-2xl p-7 shadow-sm max-w-3xl">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-11 h-11 rounded-xl bg-teal-50 border border-teal-100 text-teal-600 flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <StatusBadge status="amber" label="Kerangka Navigasi Tahap 2" />
            <h2 className="text-xl font-bold text-navy-900 mt-1 mb-0">{title}</h2>
          </div>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed mb-5">{subtitle}</p>

        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 mb-6">
          <strong className="text-navy-900 block mb-1">Status Implementasi:</strong>
          <span>{stageNote}</span>
        </div>

        <Link
          to={dashboardPath}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Dashboard {ROLE_META[role]?.shortLabel}</span>
        </Link>
      </section>
    </DashboardLayout>
  );
}
