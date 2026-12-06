import { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Loader2,
  Send,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/common/StatusBadge';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { formatDateId } from '../../services/lenteraService';

const QUICK_PROMPTS = [
  'Program apa saja yang tersedia saat ini?',
  'Bagaimana cara mendaftar program?',
  'Bagaimana cara mendapatkan dan memakai QR presensi?',
  'Bagaimana cara mengajukan reservasi layanan?',
  'Kategori program apa saja yang ada?',
];

const INITIAL_MESSAGE = {
  id: 'welcome',
  sender: 'assistant',
  text: 'Halo! Saya Asisten LENTERA. Saya terhubung langsung dengan katalog program & data layanan Anda di Supabase. Tanyakan jadwal program, cara pendaftaran, QR presensi, atau reservasi layanan.',
};

const FAQ_ENTRIES = [
  {
    keywords: ['daftar', 'mendaftar', 'pendaftaran', 'ikut'],
    answer:
      'Untuk mendaftar program literasi:\n1. Buka menu **Katalog Program**.\n2. Klik **Lihat Detail Program** pada kegiatan yang diinginkan.\n3. Tekan tombol **Daftar Program Ini**.\n4. Tunggu verifikasi petugas; status dapat dipantau di menu **Riwayat Pendaftaran**.',
  },
  {
    keywords: ['qr', 'absen', 'presensi', 'hadir', 'check-in', 'scan'],
    answer:
      'QR Code presensi muncul otomatis pada menu **Riwayat Pendaftaran** setelah pendaftaran Anda berstatus **Disetujui** (`approved`). Tunjukkan QR tersebut kepada Petugas Layanan di lokasi kegiatan untuk dicatat kehadirannya.',
  },
  {
    keywords: ['reservasi', 'ruang', 'ruangan', 'pinjam', 'fasilitas'],
    answer:
      'Untuk mengajukan peminjaman ruang atau fasilitas layanan, buka menu **Reservasi Layanan**, klik **Ajukan Reservasi**, isi fasilitas, keperluan, tanggal, jam, serta perkiraan peserta. Petugas akan meninjau pengajuan Anda.',
  },
  {
    keywords: ['mitra', 'laporan', 'komunitas'],
    answer:
      'Mitra komunitas atau taman bacaan masyarakat (TBM) memiliki portal khusus untuk berkolaborasi, mengajukan reservasi ruang, serta mengirimkan laporan kegiatan beserta dokumentasi untuk diverifikasi oleh Petugas/Admin.',
  },
];

export default function AiAssistantPage() {
  const { user } = useAuth();
  const [messages, setMessages] = useState([INITIAL_MESSAGE]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, thinking]);

  async function generateDatabaseAnswer(questionText) {
    const q = questionText.trim().toLowerCase();
    if (!q) {
      return 'Silakan tuliskan pertanyaan Anda terlebih dahulu.';
    }

    // Ambil data program aktual & status pendaftaran pengguna dari Supabase
    const [programsRes, myRegsRes] = await Promise.all([
      supabase
        .from('programs')
        .select('id, title, category, description, location, start_date, end_date, quota, status')
        .in('status', ['published', 'ongoing'])
        .order('start_date', { ascending: true }),
      user?.id
        ? supabase
            .from('registrations')
            .select('id, status, programs ( title )')
            .eq('user_id', user.id)
        : Promise.resolve({ data: [] }),
    ]);

    const programs = programsRes.data || [];
    const myRegs = myRegsRes.data || [];

    // 1. Cek pertanyaan tentang status pendaftaran saya
    if (q.includes('status') && (q.includes('saya') || q.includes('daftar'))) {
      if (myRegs.length === 0) {
        return 'Anda belum memiliki pendaftaran program saat ini. Silakan buka menu Katalog Program untuk memilih kegiatan literasi.';
      }
      const lines = myRegs.map(
        (r, i) => `${i + 1}. ${r.programs?.title || 'Program'} — Status: ${r.status}`
      );
      return `Berikut ringkasan status pendaftaran Anda:\n\n${lines.join('\n')}`;
    }

    // 2. Cek pertanyaan tentang kategori program
    if (q.includes('kategori') || q.includes('jenis program')) {
      const cats = Array.from(new Set(programs.map((p) => p.category).filter(Boolean)));
      if (cats.length === 0) {
        return 'Belum ada kategori program yang dipublikasikan saat ini.';
      }
      return `Kategori program literasi yang tersedia di LENTERA: ${cats.join(', ')}.`;
    }

    // 3. Cek pertanyaan daftar program tersedia
    if (
      q.includes('program apa') ||
      q.includes('daftar program') ||
      q.includes('program tersedia') ||
      q.includes('tersedia saat ini') ||
      q.includes('kegiatan apa') ||
      q.includes('jadwal')
    ) {
      if (programs.length === 0) {
        return 'Saat ini belum ada program literasi yang berstatus dipublikasikan.';
      }
      const listText = programs
        .slice(0, 8)
        .map(
          (p, i) =>
            `${i + 1}. ${p.title}\n   Kategori: ${p.category || '-'} | Jadwal: ${formatDateId(
              p.start_date
            )} | Lokasi: ${p.location || '-'} | Kuota: ${p.quota ?? '-'}`
        )
        .join('\n\n');
      return `Berikut program literasi yang tersedia di database LENTERA:\n\n${listText}`;
    }

    // 4. Cari program spesifik berdasarkan kata kunci judul/kategori/lokasi
    const matchedPrograms = programs.filter((p) => {
      const haystack = `${p.title} ${p.category} ${p.description} ${p.location}`.toLowerCase();
      return q
        .split(/\s+/)
        .filter((w) => w.length >= 4)
        .some((word) => haystack.includes(word));
    });

    if (matchedPrograms.length > 0 && !q.includes('cara')) {
      const top = matchedPrograms.slice(0, 3);
      return `Ditemukan ${matchedPrograms.length} program yang relevan:\n\n${top
        .map(
          (p, i) =>
            `${i + 1}. ${p.title} (${p.category})\n   Jadwal: ${formatDateId(
              p.start_date
            )} • Lokasi: ${p.location || '-'} • Kuota: ${p.quota ?? '-'}`
        )
        .join('\n\n')}`;
    }

    // 5. FAQ Pengetahuan Layanan LENTERA
    for (const faq of FAQ_ENTRIES) {
      if (faq.keywords.some((kw) => q.includes(kw))) {
        return faq.answer;
      }
    }

    // 6. Fallback informatif berbasis data aktual
    return `Saya dapat membantu Anda dengan:\n• Informasi ${programs.length} program literasi yang sedang aktif.\n• Cara mendaftar program & status pendaftaran Anda.\n• Penggunaan QR Code presensi.\n• Cara pengajuan reservasi fasilitas layanan.\n\nSilakan pilih salah satu topik atau ketik kata kunci seperti "program tersedia", "cara daftar", atau "QR presensi".`;
  }

  async function handleAsk(questionText) {
    const trimmed = questionText.trim();
    if (!trimmed || thinking) return;

    const userMsg = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setThinking(true);

    try {
      const answerText = await generateDatabaseAnswer(trimmed);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: 'assistant',
          text: answerText,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: 'assistant',
          text: `Maaf, terjadi gangguan saat membaca data layanan: ${
            err.message || 'Silakan coba beberapa saat lagi.'
          }`,
        },
      ]);
    } finally {
      setThinking(false);
    }
  }

  return (
    <DashboardLayout
      role="masyarakat"
      title="AI Assistant LENTERA"
      subtitle="Asisten layanan berbasis FAQ dan data program aktual dari Supabase."
    >
      <div className="max-w-4xl mx-auto bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden flex flex-col h-[calc(100vh-195px)] min-h-[520px]">
        {/* Header Chat */}
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <strong className="text-sm font-bold text-navy-900">
                  Asisten Layanan LENTERA
                </strong>
                <StatusBadge status="teal" label="Database + FAQ" />
              </div>
              <span className="text-xs text-slate-500">
                Terhubung langsung dengan katalog program &amp; status pendaftaran Anda
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMessages([INITIAL_MESSAGE])}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Bersihkan Chat</span>
          </button>
        </div>

        {/* Prompt Cepat */}
        <div className="px-5 py-3 border-b border-slate-100 bg-white flex flex-wrap gap-2">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={thinking}
              onClick={() => handleAsk(prompt)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 bg-slate-50 hover:border-teal-600 hover:bg-teal-50 text-xs font-medium text-navy-900 transition-colors"
            >
              <Sparkles className="w-3 h-3 text-teal-600" />
              <span>{prompt}</span>
            </button>
          ))}
        </div>

        {/* Area Pesan */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-slate-50/40">
          {messages.map((msg) => {
            const isUser = msg.sender === 'user';
            return (
              <div
                key={msg.id}
                className={`flex items-start gap-3 ${
                  isUser ? 'flex-row-reverse' : ''
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                    isUser
                      ? 'bg-navy-900 text-white'
                      : 'bg-teal-100 text-teal-700 border border-teal-200'
                  }`}
                >
                  {isUser ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                </div>
                <div
                  className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                    isUser
                      ? 'bg-navy-900 text-white rounded-tr-sm'
                      : 'bg-white border border-slate-200 text-slate-700 rounded-tl-sm shadow-sm'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            );
          })}

          {thinking && (
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-full bg-teal-100 text-teal-700 border border-teal-200 flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4" />
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-sm px-4 py-3 text-xs text-slate-500 flex items-center gap-2 shadow-sm">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-600" />
                <span>Mencari informasi dari database...</span>
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input Chat */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAsk(input);
          }}
          className="p-4 border-t border-slate-200 bg-white flex items-center gap-2.5"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={thinking}
            placeholder="Tanyakan jadwal program, cara daftar, QR presensi, atau reservasi..."
            className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20"
          />
          <button
            type="submit"
            disabled={thinking || !input.trim()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-sm font-semibold transition-colors"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Kirim</span>
          </button>
        </form>
      </div>
    </DashboardLayout>
  );
}
