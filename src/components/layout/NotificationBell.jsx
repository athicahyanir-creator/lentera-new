import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, BellOff, CheckCheck, Loader2, Volume2, VolumeX } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { formatDateTimeId } from '../../services/lenteraService';

function playNotificationTone() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.2);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.2);
  } catch {
    // Abaikan bila autoplay audio diblokir browser
  }
}

export default function NotificationBell() {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const wrapperRef = useRef(null);
  const soundEnabledRef = useRef(soundEnabled);
  const navigate = useNavigate();

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const unreadCount = items.filter((item) => !item.is_read).length;

  const fetchNotifications = useCallback(async () => {
    if (!user?.id) {
      setItems([]);
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('notifications')
        .select('id, title, message, type, link, is_read, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(15);

      if (!error) {
        setItems(data || []);
      }
    } catch (err) {
      console.warn('Gagal memuat notifikasi:', err?.message || err);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  // Langganan Supabase Realtime untuk notifikasi masuk secara langsung
  useEffect(() => {
    if (!user?.id) return undefined;

    const channel = supabase
      .channel(`notifications:${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const newRow = payload.new;
          if (!newRow) return;
          setItems((prev) => {
            if (prev.some((n) => n.id === newRow.id)) return prev;
            return [newRow, ...prev].slice(0, 15);
          });
          if (soundEnabledRef.current) {
            playNotificationTone();
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const updatedRow = payload.new;
          if (!updatedRow) return;
          setItems((prev) =>
            prev.map((n) => (n.id === updatedRow.id ? updatedRow : n))
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const markAllRead = async () => {
    if (!user?.id || unreadCount === 0) return;

    setItems((prev) => prev.map((item) => ({ ...item, is_read: true })));
    try {
      await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', user.id)
        .eq('is_read', false);
    } catch (err) {
      console.warn('Gagal menandai semua notifikasi:', err?.message || err);
    }
  };

  const handleOpenItem = async (notif) => {
    if (!notif.is_read) {
      setItems((prev) =>
        prev.map((item) =>
          item.id === notif.id ? { ...item, is_read: true } : item
        )
      );
      try {
        await supabase
          .from('notifications')
          .update({ is_read: true })
          .eq('id', notif.id);
      } catch (err) {
        console.warn('Gagal menandai notifikasi:', err?.message || err);
      }
    }

    setIsOpen(false);
    if (notif.link) {
      navigate(notif.link);
    }
  };

  return (
    <div className="relative" ref={wrapperRef}>
      <button
        type="button"
        onClick={() => {
          const next = !isOpen;
          setIsOpen(next);
          if (next) fetchNotifications();
        }}
        aria-label="Buka notifikasi"
        aria-expanded={isOpen}
        className="relative w-10 h-10 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-navy-900 inline-flex items-center justify-center transition-colors"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-teal-600 text-white text-[10px] font-bold flex items-center justify-center shadow-sm">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl border border-slate-200 shadow-elevated z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70">
            <div>
              <strong className="text-sm text-navy-900 block">Notifikasi</strong>
              <span className="text-xs text-slate-500">{unreadCount} belum dibaca</span>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Tandai dibaca</span>
              </button>
            )}
          </div>

          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
            {loading && items.length === 0 ? (
              <div className="py-8 px-4 text-center text-slate-500">
                <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-teal-600" />
                <p className="text-xs m-0">Memuat notifikasi...</p>
              </div>
            ) : items.length === 0 ? (
              <div className="py-8 px-4 text-center text-slate-500">
                <BellOff className="w-6 h-6 mx-auto mb-2 text-slate-400" />
                <p className="text-xs m-0">Belum ada notifikasi.</p>
              </div>
            ) : (
              items.map((notif) => (
                <div
                  key={notif.id}
                  className={`p-3.5 flex items-start justify-between gap-3 transition-colors ${
                    !notif.is_read ? 'bg-teal-50/50' : 'bg-white'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {!notif.is_read && (
                        <span className="w-2 h-2 rounded-full bg-teal-500 shrink-0" />
                      )}
                      <strong className="text-xs font-semibold text-navy-900 truncate">
                        {notif.title}
                      </strong>
                    </div>
                    <p className="text-xs text-slate-600 mt-1 mb-1 leading-relaxed">
                      {notif.message}
                    </p>
                    <small className="text-[11px] text-slate-400">
                      {formatDateTimeId(notif.created_at)}
                    </small>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOpenItem(notif)}
                    className="text-xs font-semibold text-teal-700 hover:underline shrink-0"
                  >
                    {notif.link ? 'Buka' : 'Tandai'}
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="px-4 py-2.5 border-t border-slate-100 bg-slate-50 flex items-center justify-between text-xs text-slate-600">
            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={soundEnabled}
                onChange={(e) => setSoundEnabled(e.target.checked)}
                className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
              />
              {soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-teal-600" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-slate-400" />
              )}
              <span>Suara notifikasi</span>
            </label>
            <span className="text-[11px] text-teal-700 font-medium">Realtime Aktif</span>
          </div>
        </div>
      )}
    </div>
  );
}
