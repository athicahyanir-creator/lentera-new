import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Loader2,
  Save,
  Shield,
  User,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/common/StatusBadge';
import { ROLE_META } from '../../config/navigation';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { logActivity } from '../../services/lenteraService';

const ALLOWED_AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB

export default function ProfileSettingsPage({ role }) {
  const { user, refreshProfile } = useAuth();

  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    institution: '',
  });
  const [avatarUrl, setAvatarUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    if (user) {
      setForm({
        fullName: user.fullName || '',
        phone: user.phone || '',
        institution: user.institution || '',
      });
      setAvatarUrl(user.avatarUrl || '');
    }
  }, [user]);

  async function handleAvatarChange(event) {
    const file = event.target.files?.[0];
    if (!file || !user?.id) return;

    setFeedback(null);

    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
      setFeedback({
        type: 'error',
        text: 'Format foto harus JPG, PNG, atau WEBP.',
      });
      return;
    }

    if (file.size > MAX_AVATAR_BYTES) {
      setFeedback({
        type: 'error',
        text: 'Ukuran foto maksimal 2 MB.',
      });
      return;
    }

    setUploadingAvatar(true);
    try {
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const filePath = `${user.id}/avatar-${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath);

      const publicUrl = urlData?.publicUrl || '';
      if (!publicUrl) {
        throw new Error('URL foto profil tidak dapat dibuat.');
      }

      const { error: updateError } = await supabase
        .from('profiles')
        .update({
          avatar_url: publicUrl,
          updated_at: new Date().toISOString(),
        })
        .eq('id', user.id);

      if (updateError) throw updateError;

      setAvatarUrl(publicUrl);
      await refreshProfile();
      await logActivity({
        userId: user.id,
        action: 'UPDATE_AVATAR',
        entityType: 'profile',
        entityId: user.id,
        description: 'Memperbarui foto profil pengguna.',
      });

      setFeedback({
        type: 'success',
        text: 'Foto profil berhasil diperbarui.',
      });
    } catch (err) {
      console.error('Gagal mengunggah avatar:', err);
      setFeedback({
        type: 'error',
        text:
          err.message ||
          'Gagal mengunggah foto profil. Pastikan bucket Storage "avatars" dan kebijakan RLS sudah tersedia.',
      });
    } finally {
      setUploadingAvatar(false);
      event.target.value = '';
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!user?.id) return;

    setFeedback(null);
    const trimmedName = form.fullName.trim();
    if (!trimmedName) {
      setFeedback({
        type: 'error',
        text: 'Nama lengkap wajib diisi.',
      });
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: trimmedName,
          phone: form.phone.trim() || null,
          institution: form.institution.trim() || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', user.id);

      if (error) throw error;

      await refreshProfile();
      await logActivity({
        userId: user.id,
        action: 'UPDATE_PROFILE',
        entityType: 'profile',
        entityId: user.id,
        description: `Memperbarui informasi profil (${trimmedName}).`,
      });

      setFeedback({
        type: 'success',
        text: 'Profil Anda berhasil disimpan.',
      });
    } catch (err) {
      console.error('Gagal menyimpan profil:', err);
      setFeedback({
        type: 'error',
        text: err.message || 'Gagal menyimpan perubahan profil.',
      });
    } finally {
      setSaving(false);
    }
  }

  const initial = (form.fullName || user?.email || 'L').charAt(0).toUpperCase();
  const roleDisplay = ROLE_META[role]?.displayName || role;

  return (
    <DashboardLayout
      role={role}
      title="Pengaturan Profil"
      subtitle="Kelola foto profil, nama lengkap, nomor HP, dan instansi/komunitas Anda."
    >
      <div className="max-w-3xl space-y-6">
        {feedback && (
          <div
            role="status"
            className={`flex items-start gap-2.5 p-4 rounded-xl border text-sm font-medium ${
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

        {/* Kartu Foto & Identitas Akun */}
        <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center gap-5">
          <div className="relative shrink-0">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={form.fullName || 'Avatar'}
                className="w-20 h-20 rounded-2xl object-cover border border-slate-200 shadow-sm"
              />
            ) : (
              <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-navy-900 to-teal-600 text-white font-display font-bold text-2xl flex items-center justify-center shadow-sm">
                {initial}
              </div>
            )}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <h2 className="text-lg font-bold text-navy-900 m-0 truncate">
                {form.fullName || user?.fullName || 'Pengguna LENTERA'}
              </h2>
              <StatusBadge status="teal" label={roleDisplay} />
            </div>
            <p className="text-xs text-slate-500 mb-3">{user?.email}</p>

            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-navy-900 text-xs font-semibold cursor-pointer transition-colors">
              {uploadingAvatar ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-600" />
              ) : (
                <Camera className="w-3.5 h-3.5 text-teal-600" />
              )}
              <span>{uploadingAvatar ? 'Mengunggah...' : 'Ubah Foto Profil'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={uploadingAvatar}
                onChange={handleAvatarChange}
                className="hidden"
              />
            </label>
            <span className="block text-[11px] text-slate-400 mt-1.5">
              Format JPG, PNG, atau WEBP. Maksimal 2 MB.
            </span>
          </div>
        </section>

        {/* Form Informasi Profil */}
        <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-5">
            <User className="w-4 h-4 text-teal-600" />
            <h3 className="text-base font-bold text-navy-900 m-0">Informasi Pribadi</h3>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-navy-900 mb-1.5">
                  Email Akun
                </label>
                <input
                  type="email"
                  value={user?.email || ''}
                  disabled
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-100 text-sm text-slate-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-navy-900 mb-1.5">
                  Peran Sistem
                </label>
                <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-100 text-sm text-slate-600">
                  <Shield className="w-4 h-4 text-teal-600 shrink-0" />
                  <span>{roleDisplay}</span>
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="profile-fullname"
                className="block text-xs font-semibold text-navy-900 mb-1.5"
              >
                Nama Lengkap
              </label>
              <input
                id="profile-fullname"
                type="text"
                value={form.fullName}
                onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
                placeholder="Nama lengkap Anda"
                disabled={saving}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 disabled:bg-slate-100"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="profile-phone"
                  className="block text-xs font-semibold text-navy-900 mb-1.5"
                >
                  Nomor HP / WhatsApp
                </label>
                <input
                  id="profile-phone"
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="08xxxxxxxxxx"
                  disabled={saving}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 disabled:bg-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-institution"
                  className="block text-xs font-semibold text-navy-900 mb-1.5"
                >
                  Asal Instansi / Komunitas / Sekolah
                </label>
                <input
                  id="profile-institution"
                  type="text"
                  value={form.institution}
                  onChange={(e) => setForm((p) => ({ ...p, institution: e.target.value }))}
                  placeholder="Contoh: Komunitas Baca Bandar Lampung"
                  disabled={saving}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 disabled:bg-slate-100"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors shadow-sm"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Menyimpan...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Simpan Perubahan</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </section>
      </div>
    </DashboardLayout>
  );
}
