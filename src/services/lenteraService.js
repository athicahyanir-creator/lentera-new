import { supabase } from '../lib/supabase';

/**
 * Memuat map profil berdasarkan daftar user_id untuk menghindari ketergantungan
 * nama constraint foreign key pada query nested PostgREST.
 */
export async function fetchProfilesMapByIds(userIds = []) {
  const uniqueIds = Array.from(new Set(userIds.filter(Boolean)));
  if (uniqueIds.length === 0) return {};

  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, phone, institution, avatar_url')
    .in('id', uniqueIds);

  if (error) {
    console.warn('Tidak dapat memuat seluruh profil:', error.message);
    return {};
  }

  const map = {};
  (data || []).forEach((p) => {
    map[p.id] = p;
  });
  return map;
}

/**
 * Mencatat aktivitas ke tabel activity_logs secara aman (non-blocking).
 */
export async function logActivity({
  userId,
  action,
  entityType = null,
  entityId = null,
  description,
}) {
  if (!userId || !action || !description) return;

  try {
    await supabase.from('activity_logs').insert({
      user_id: userId,
      action,
      entity_type: entityType,
      entity_id: entityId ? String(entityId) : null,
      description,
    });
  } catch (err) {
    console.warn('Log aktivitas tidak tersimpan:', err?.message || err);
  }
}

/**
 * Mengirim notifikasi ke satu pengguna (menggunakan RPC aman notify_user dengan fallback insert).
 */
export async function sendUserNotification({
  targetUserId,
  title,
  message,
  type = 'info',
  link = null,
}) {
  if (!targetUserId || !title || !message) return;

  try {
    const { error: rpcError } = await supabase.rpc('notify_user', {
      target_user_id: targetUserId,
      notif_title: title,
      notif_message: message,
      notif_type: type,
      notif_link: link,
    });

    if (rpcError) {
      await supabase.from('notifications').insert({
        user_id: targetUserId,
        title,
        message,
        type,
        link,
        is_read: false,
      });
    }
  } catch (err) {
    console.warn('Notifikasi pengguna tidak terkirim:', err?.message || err);
  }
}

/**
 * Mengirim notifikasi ke role tertentu (misal Petugas & Admin) melalui RPC aman notify_roles.
 */
export async function sendRoleNotifications({
  roles = [],
  title,
  message,
  type = 'info',
  link = null,
}) {
  if (!roles.length || !title || !message) return;

  try {
    await supabase.rpc('notify_roles', {
      target_roles: roles,
      notif_title: title,
      notif_message: message,
      notif_type: type,
      notif_link: link,
    });
  } catch (err) {
    console.warn('Notifikasi role tidak terkirim:', err?.message || err);
  }
}

/**
 * Format tanggal pendek Indonesia.
 */
export function formatDateId(dateValue) {
  if (!dateValue) return '-';
  const parsed = String(dateValue).includes('T')
    ? new Date(dateValue)
    : new Date(`${dateValue}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return String(dateValue);
  return parsed.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Format tanggal dan jam Indonesia.
 */
export function formatDateTimeId(dateValue) {
  if (!dateValue) return '-';
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) return String(dateValue);
  return parsed.toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
