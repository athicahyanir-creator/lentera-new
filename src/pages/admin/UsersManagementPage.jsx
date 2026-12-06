import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Info,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import DataTable from '../../components/common/DataTable';
import { ROLE_META } from '../../config/navigation';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { logActivity, sendUserNotification } from '../../services/lenteraService';

const ROLE_BADGE_TONE = {
  admin: 'navy',
  petugas: 'teal',
  masyarakat: 'amber',
  mitra: 'published',
};

function formatDate(dateValue) {
  if (!dateValue) return '-';
  return new Date(dateValue).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function UsersManagementPage() {
  const { user, refreshProfile } = useAuth();

  const [profiles, setProfiles] = useState([]);
  const [roles, setRoles] = useState([]);
  const [selectedRoles, setSelectedRoles] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingUserId, setSavingUserId] = useState(null);
  const [togglingUserId, setTogglingUserId] = useState(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [feedback, setFeedback] = useState(null);

  const rolesById = useMemo(() => {
    const map = {};
    roles.forEach((roleItem) => {
      map[roleItem.id] = (roleItem.name || '').toLowerCase();
    });
    return map;
  }, [roles]);

  const supportsIsActive = useMemo(() => {
    if (profiles.length === 0) return false;
    return Object.prototype.hasOwnProperty.call(profiles[0], 'is_active');
  }, [profiles]);

  const fetchUsersAndRoles = useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const [rolesResult, profilesResult] = await Promise.all([
        supabase.from('roles').select('id, name').order('id', { ascending: true }),
        supabase
          .from('profiles')
          .select('*')
          .order('created_at', { ascending: false }),
      ]);

      if (rolesResult.error) throw rolesResult.error;
      if (profilesResult.error) throw profilesResult.error;

      const roleList = rolesResult.data || [];
      const profileList = profilesResult.data || [];

      setRoles(roleList);
      setProfiles(profileList);

      const roleLookup = {};
      roleList.forEach((r) => {
        roleLookup[r.id] = (r.name || 'masyarakat').toLowerCase();
      });

      const initialSelections = {};
      profileList.forEach((p) => {
        initialSelections[p.id] = roleLookup[p.role_id] || 'masyarakat';
      });
      setSelectedRoles(initialSelections);
    } catch (err) {
      console.error('Gagal memuat daftar pengguna:', err);
      setFeedback({
        type: 'error',
        text:
          err.message ||
          'Gagal memuat data pengguna dari Supabase. Pastikan kebijakan RLS untuk Admin sudah diaktifkan.',
      });
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchUsersAndRoles();
  }, [fetchUsersAndRoles]);

  const stats = useMemo(() => {
    const counts = { total: profiles.length, admin: 0, petugas: 0, masyarakat: 0, mitra: 0 };
    profiles.forEach((p) => {
      const roleName = rolesById[p.role_id] || 'masyarakat';
      if (Object.prototype.hasOwnProperty.call(counts, roleName)) {
        counts[roleName] += 1;
      }
    });
    return counts;
  }, [profiles, rolesById]);

  const filteredProfiles = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return profiles.filter((p) => {
      const currentRole = rolesById[p.role_id] || 'masyarakat';
      const matchesRole = roleFilter === 'all' || currentRole === roleFilter;
      if (!matchesRole) return false;

      if (!keyword) return true;
      const fullName = (p.full_name || '').toLowerCase();
      const institution = (p.institution || '').toLowerCase();
      const phone = (p.phone || '').toLowerCase();

      return (
        fullName.includes(keyword) ||
        institution.includes(keyword) ||
        phone.includes(keyword)
      );
    });
  }, [profiles, rolesById, search, roleFilter]);

  async function handleSaveRole(profileRow) {
    const currentRole = rolesById[profileRow.role_id] || 'masyarakat';
    const nextRoleName = (selectedRoles[profileRow.id] || currentRole).toLowerCase();

    if (nextRoleName === currentRole) return;

    if (profileRow.id === user?.id && nextRoleName !== 'admin') {
      setFeedback({
        type: 'error',
        text: 'Untuk keamanan, Anda tidak dapat menurunkan peran akun Admin Anda sendiri yang sedang aktif.',
      });
      setSelectedRoles((prev) => ({ ...prev, [profileRow.id]: currentRole }));
      return;
    }

    setFeedback(null);
    setSavingUserId(profileRow.id);

    try {
      // Gunakan mekanisme backend aman melalui RPC Supabase terlebih dahulu
      const { error: rpcError } = await supabase.rpc('admin_update_user_role', {
        target_user_id: profileRow.id,
        new_role_name: nextRoleName,
      });

      if (rpcError) {
        const isMissingRpc =
          rpcError.code === 'PGRST202' ||
          rpcError.code === '42883' ||
          (rpcError.message || '').toLowerCase().includes('admin_update_user_role');

        if (!isMissingRpc) {
          throw rpcError;
        }

        // Fallback aman melalui RLS update tabel profiles jika RPC belum dipasang
        const targetRoleObj = roles.find(
          (r) => (r.name || '').toLowerCase() === nextRoleName
        );
        if (!targetRoleObj) {
          throw new Error(`Role "${nextRoleName}" belum tersedia di tabel roles.`);
        }

        const { data: updatedRow, error: updateError } = await supabase
          .from('profiles')
          .update({ role_id: targetRoleObj.id })
          .eq('id', profileRow.id)
          .select('id, role_id')
          .maybeSingle();

        if (updateError) throw updateError;
        if (!updatedRow) {
          throw new Error(
            'Perubahan role ditolak oleh kebijakan RLS Supabase. Jalankan skrip SQL admin_update_user_role di Supabase SQL Editor.'
          );
        }
      }

      await Promise.all([
        sendUserNotification({
          targetUserId: profileRow.id,
          title: 'Peran Akun Diperbarui',
          message: `Peran akun LENTERA Anda telah diperbarui menjadi ${
            ROLE_META[nextRoleName]?.displayName || nextRoleName
          }.`,
          type: 'info',
          link: ROLE_META[nextRoleName]?.dashboardPath || '/',
        }),
        logActivity({
          userId: user.id,
          action: 'UPDATE_USER_ROLE',
          entityType: 'profile',
          entityId: profileRow.id,
          description: `Mengubah role "${profileRow.full_name || 'Pengguna'}" menjadi ${nextRoleName}.`,
        }),
      ]);

      setFeedback({
        type: 'success',
        text: `Role "${profileRow.full_name || 'Pengguna'}" berhasil diubah menjadi ${
          ROLE_META[nextRoleName]?.displayName || nextRoleName
        }.`,
      });

      await fetchUsersAndRoles();
      if (profileRow.id === user?.id) {
        await refreshProfile();
      }
    } catch (err) {
      console.error('Gagal mengubah role pengguna:', err);
      setFeedback({
        type: 'error',
        text:
          err.message ||
          'Gagal mengubah role pengguna. Pastikan akun Anda memiliki hak Admin dan fungsi/RLS Supabase sudah aktif.',
      });
      setSelectedRoles((prev) => ({ ...prev, [profileRow.id]: currentRole }));
    } finally {
      setSavingUserId(null);
    }
  }

  async function handleToggleActive(profileRow) {
    if (!supportsIsActive) return;

    if (profileRow.id === user?.id) {
      setFeedback({
        type: 'error',
        text: 'Anda tidak dapat menonaktifkan akun Admin Anda sendiri yang sedang digunakan.',
      });
      return;
    }

    setFeedback(null);
    setTogglingUserId(profileRow.id);
    const nextState = !Boolean(profileRow.is_active);

    try {
      const { data: updatedRow, error: toggleError } = await supabase
        .from('profiles')
        .update({ is_active: nextState })
        .eq('id', profileRow.id)
        .select('id, is_active')
        .maybeSingle();

      if (toggleError) throw toggleError;
      if (!updatedRow) {
        throw new Error('Gagal memperbarui status aktif pengguna oleh kebijakan RLS.');
      }

      setFeedback({
        type: 'success',
        text: `Akun "${profileRow.full_name || 'Pengguna'}" berhasil ${
          nextState ? 'diaktifkan' : 'dinonaktifkan'
        }.`,
      });

      await fetchUsersAndRoles();
    } catch (err) {
      console.error('Gagal mengubah status aktif:', err);
      setFeedback({
        type: 'error',
        text: err.message || 'Gagal memperbarui status aktif pengguna.',
      });
    } finally {
      setTogglingUserId(null);
    }
  }

  const columns = [
    {
      key: 'user',
      header: 'Pengguna',
      render: (row) => (
        <div className="min-w-[180px]">
          <div className="flex items-center gap-2">
            <strong className="text-sm font-semibold text-navy-900">
              {row.full_name || 'Tanpa Nama'}
            </strong>
            {row.id === user?.id && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200">
                Anda
              </span>
            )}
          </div>
          <span className="text-xs text-slate-500 block mt-0.5">
            {row.institution || 'Tidak ada instansi'}
            {row.phone ? ` • ${row.phone}` : ''}
          </span>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role Saat Ini',
      render: (row) => {
        const currentRole = rolesById[row.role_id] || 'masyarakat';
        return (
          <StatusBadge
            status={ROLE_BADGE_TONE[currentRole] || 'navy'}
            label={ROLE_META[currentRole]?.displayName || currentRole}
          />
        );
      },
    },
    ...(supportsIsActive
      ? [
          {
            key: 'status',
            header: 'Status Akun',
            render: (row) => (
              <StatusBadge
                status={row.is_active ? 'approved' : 'rejected'}
                label={row.is_active ? 'Aktif' : 'Nonaktif'}
              />
            ),
          },
        ]
      : []),
    {
      key: 'created_at',
      header: 'Terdaftar',
      render: (row) => (
        <span className="text-xs text-slate-500 whitespace-nowrap">
          {formatDate(row.created_at)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Ubah Role & Kelola',
      render: (row) => {
        const currentRole = rolesById[row.role_id] || 'masyarakat';
        const selectedRole = selectedRoles[row.id] || currentRole;
        const isChanged = selectedRole !== currentRole;
        const isSaving = savingUserId === row.id;
        const isToggling = togglingUserId === row.id;

        return (
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedRole}
              disabled={isSaving || row.id === user?.id}
              onChange={(e) =>
                setSelectedRoles((prev) => ({
                  ...prev,
                  [row.id]: e.target.value,
                }))
              }
              aria-label={`Pilih role untuk ${row.full_name || 'pengguna'}`}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-800 bg-white focus:outline-none focus:border-teal-600 disabled:bg-slate-100"
            >
              {(roles.length > 0
                ? roles
                : [
                    { id: 1, name: 'admin' },
                    { id: 2, name: 'petugas' },
                    { id: 3, name: 'masyarakat' },
                    { id: 4, name: 'mitra' },
                  ]
              ).map((r) => {
                const roleKey = (r.name || '').toLowerCase();
                return (
                  <option key={r.id} value={roleKey}>
                    {ROLE_META[roleKey]?.displayName || r.name}
                  </option>
                );
              })}
            </select>

            <button
              type="button"
              disabled={!isChanged || isSaving || row.id === user?.id}
              onClick={() => handleSaveRole(row)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold transition-colors"
            >
              {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Simpan Role</span>
            </button>

            {supportsIsActive && row.id !== user?.id && (
              <button
                type="button"
                disabled={isToggling}
                onClick={() => handleToggleActive(row)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                  row.is_active
                    ? 'border-red-200 bg-red-50 hover:bg-red-100 text-red-700'
                    : 'border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-700'
                }`}
              >
                {isToggling && <Loader2 className="w-3 h-3 animate-spin" />}
                <span>{row.is_active ? 'Nonaktifkan' : 'Aktifkan'}</span>
              </button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <DashboardLayout
      role="admin"
      title="Manajemen Pengguna"
      subtitle="Lihat daftar pengguna dan ubah peran (Admin, Petugas, Masyarakat, Mitra) secara aman."
    >
      {/* Kartu Statistik */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <StatCard
          label="Total Pengguna"
          value={stats.total}
          note="Akun terdaftar di profiles"
          icon={Users}
          accent="navy"
        />
        <StatCard
          label="Administrator"
          value={stats.admin}
          note="Pengelola sistem penuh"
          icon={ShieldCheck}
          accent="navy"
        />
        <StatCard
          label="Petugas Layanan"
          value={stats.petugas}
          note="Verifikator & presensi"
          icon={ClipboardCheck}
          accent="teal"
        />
        <StatCard
          label="Masyarakat & Mitra"
          value={stats.masyarakat + stats.mitra}
          note={`${stats.masyarakat} Masyarakat • ${stats.mitra} Mitra`}
          icon={UserCheck}
          accent="amber"
        />
      </section>

      {/* Banner Status */}
      {feedback && (
        <div
          role="status"
          className={`flex items-start gap-2.5 p-4 rounded-xl border text-sm font-medium mb-6 ${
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
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Catatan Keamanan & Status Struktur */}
      <div className="flex items-start gap-3 p-4 rounded-2xl bg-slate-100/80 border border-slate-200 text-xs text-slate-700 mb-6">
        <Info className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="m-0 font-semibold text-navy-900">
            Catatan Pengelolaan Akun &amp; Keamanan
          </p>
          <p className="m-0">
            Setiap pendaftar baru melalui halaman Register publik otomatis berstatus{' '}
            <strong>Masyarakat Umum</strong>. Perubahan peran ke <em>Admin</em>,{' '}
            <em>Petugas</em>, atau <em>Mitra</em> hanya dapat dilakukan oleh Admin melalui
            mekanisme backend Supabase (<code>admin_update_user_role</code> / kebijakan RLS).
            {!supportsIsActive &&
              ' Kolom is_active belum tersedia pada tabel profiles sehingga fitur aktivasi/nonaktif akun dinonaktifkan otomatis.'}
          </p>
        </div>
      </div>

      {/* Tabel Manajemen Pengguna */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-5">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-navy-900 m-0">
              Daftar Pengguna &amp; Peran
            </h2>
            <p className="text-xs text-slate-500 mt-1 mb-0">
              Menampilkan {filteredProfiles.length} dari {profiles.length} pengguna.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, instansi, HP..."
                aria-label="Cari pengguna"
                className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm text-slate-900 bg-white focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20"
              />
            </div>

            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              aria-label="Filter role pengguna"
              className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm text-slate-800 bg-white focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20"
            >
              <option value="all">Semua Peran</option>
              <option value="admin">Administrator</option>
              <option value="petugas">Petugas Layanan</option>
              <option value="masyarakat">Masyarakat Umum</option>
              <option value="mitra">Mitra Kolaborasi</option>
            </select>

            <button
              type="button"
              onClick={fetchUsersAndRoles}
              disabled={loading}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-60 text-navy-900 text-xs font-semibold transition-colors shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Muat Ulang</span>
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-14 text-center text-slate-500">
            <Loader2 className="w-7 h-7 animate-spin text-teal-600 mx-auto mb-3" />
            <p className="text-sm m-0">Memuat daftar pengguna dari Supabase...</p>
          </div>
        ) : (
          <DataTable
            columns={columns}
            rows={filteredProfiles}
            emptyMessage="Tidak ada data pengguna yang sesuai."
          />
        )}
      </section>
    </DashboardLayout>
  );
}
