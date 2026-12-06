import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Download,
  Loader2,
  RefreshCw,
  Search,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import DataTable from '../../components/common/DataTable';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import {
  fetchProfilesMapByIds,
  formatDateTimeId,
} from '../../services/lenteraService';
import { exportToCsv } from '../../utils/exporters';

export default function AuditLogsPage() {
  const { user } = useAuth();

  const [logs, setLogs] = useState([]);
  const [profilesMap, setProfilesMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [entityFilter, setEntityFilter] = useState('all');

  const fetchLogs = useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const { data, error: logError } = await supabase
        .from('activity_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(150);

      if (logError) throw logError;

      const list = data || [];
      setLogs(list);

      const map = await fetchProfilesMapByIds(list.map((l) => l.user_id));
      setProfilesMap(map);
    } catch (err) {
      console.error('Gagal memuat log aktivitas:', err);
      setError(err.message || 'Gagal memuat audit log aktivitas.');
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const entityTypes = useMemo(() => {
    return Array.from(
      new Set(logs.map((l) => l.entity_type).filter(Boolean))
    );
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return logs.filter((l) => {
      if (entityFilter !== 'all' && l.entity_type !== entityFilter) return false;
      if (!keyword) return true;
      const actor = profilesMap[l.user_id];
      return (
        (l.action || '').toLowerCase().includes(keyword) ||
        (l.description || '').toLowerCase().includes(keyword) ||
        (l.entity_type || '').toLowerCase().includes(keyword) ||
        (actor?.full_name || '').toLowerCase().includes(keyword)
      );
    });
  }, [logs, profilesMap, search, entityFilter]);

  const handleExportCsv = () => {
    const today = new Date().toISOString().slice(0, 10);
    exportToCsv(
      `audit-log-lentera-${today}.csv`,
      ['No.', 'Aksi', 'Entitas', 'Pelaku', 'Keterangan', 'Waktu'],
      filteredLogs.map((row, idx) => [
        idx + 1,
        row.action,
        row.entity_type || '-',
        profilesMap[row.user_id]?.full_name || 'Sistem',
        row.description,
        formatDateTimeId(row.created_at),
      ])
    );
  };

  const columns = [
    {
      key: 'action',
      header: 'Aksi',
      render: (row) => (
        <code className="px-2 py-0.5 rounded bg-teal-50 text-teal-800 text-[11px] font-semibold whitespace-nowrap">
          {row.action}
        </code>
      ),
    },
    {
      key: 'entity_type',
      header: 'Entitas',
      render: (row) => (
        <span className="text-xs font-medium text-slate-600">
          {row.entity_type || '-'}
        </span>
      ),
    },
    {
      key: 'description',
      header: 'Keterangan & Pelaku',
      render: (row) => (
        <div>
          <p className="text-xs text-slate-700 m-0">{row.description}</p>
          <span className="text-[11px] text-slate-400">
            Oleh: {profilesMap[row.user_id]?.full_name || 'Sistem'}
          </span>
        </div>
      ),
    },
    {
      key: 'created_at',
      header: 'Waktu',
      render: (row) => (
        <span className="text-xs text-slate-500 whitespace-nowrap">
          {formatDateTimeId(row.created_at)}
        </span>
      ),
    },
  ];

  return (
    <DashboardLayout
      role="admin"
      title="Audit Log & Aktivitas Sistem"
      subtitle="Telusuri riwayat aktivitas pengguna, verifikasi layanan, dan perubahan data penting."
    >
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 text-sm mb-6">
          {error}
        </div>
      )}

      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-5">
          <div className="flex items-center gap-2.5">
            <Activity className="w-5 h-5 text-teal-600 shrink-0" />
            <div>
              <h2 className="text-base sm:text-lg font-bold text-navy-900 m-0">
                Riwayat Aktivitas
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 mb-0">
                Menampilkan {filteredLogs.length} dari {logs.length} catatan terbaru.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[200px] flex-1 sm:flex-initial">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari aksi, pelaku, keterangan..."
                className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:border-teal-600"
              />
            </div>

            <select
              value={entityFilter}
              onChange={(e) => setEntityFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white"
            >
              <option value="all">Semua Entitas</option>
              {entityTypes.map((et) => (
                <option key={et} value={et}>
                  {et}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredLogs.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Ekspor CSV</span>
            </button>

            <button
              type="button"
              onClick={fetchLogs}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-navy-900 text-xs font-semibold"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-slate-500">
            <Loader2 className="w-7 h-7 animate-spin text-teal-600 mx-auto mb-2" />
            <p className="text-sm m-0">Memuat audit log...</p>
          </div>
        ) : (
          <DataTable
            columns={columns}
            rows={filteredLogs}
            emptyMessage="Belum ada catatan aktivitas tersimpan."
          />
        )}
      </section>
    </DashboardLayout>
  );
}
