import { useCallback, useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import {
  AlertCircle,
  Camera,
  CameraOff,
  CheckCircle2,
  ClipboardCheck,
  KeyRound,
  Loader2,
  QrCode,
  RefreshCw,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/common/StatusBadge';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import {
  fetchProfilesMapByIds,
  formatDateTimeId,
  logActivity,
  sendUserNotification,
} from '../../services/lenteraService';

const QR_REGION_ID = 'lentera-qr-reader';

function extractRegistrationId(rawText) {
  const cleaned = String(rawText || '').trim();
  if (!cleaned) return '';
  if (cleaned.toUpperCase().startsWith('LENTERA:')) {
    return cleaned.slice(8).trim();
  }
  return cleaned;
}

export default function ScanQRPage() {
  const { user } = useAuth();

  const [cameras, setCameras] = useState([]);
  const [selectedCameraId, setSelectedCameraId] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [processing, setProcessing] = useState(false);
  const [scanResult, setScanResult] = useState(null);
  const [recentScans, setRecentScans] = useState([]);

  const scannerRef = useRef(null);
  const isProcessingRef = useRef(false);

  const stopCamera = useCallback(async () => {
    const instance = scannerRef.current;
    if (!instance) {
      setCameraActive(false);
      return;
    }

    try {
      if (instance.isScanning) {
        await instance.stop();
      }
      await instance.clear();
    } catch {
      // Abaikan saat scanner sudah berhenti
    } finally {
      scannerRef.current = null;
      setCameraActive(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Html5Qrcode.getCameras()
      .then((devices) => {
        if (!active) return;
        setCameras(devices || []);
        if (devices && devices.length > 0) {
          const backCamera = devices.find((d) =>
            /back|rear|environment/i.test(d.label || '')
          );
          setSelectedCameraId((backCamera || devices[0]).id);
        }
      })
      .catch(() => {
        // Kamera akan diminta saat pengguna menekan tombol Mulai Kamera
      });

    return () => {
      active = false;
      stopCamera();
    };
  }, [stopCamera]);

  const processQrToken = useCallback(
    async (rawDecodedText) => {
      if (isProcessingRef.current || !user?.id) return;

      const registrationId = extractRegistrationId(rawDecodedText);
      if (!registrationId) {
        setScanResult({
          type: 'error',
          title: 'Kode QR Tidak Valid',
          message: 'QR Code kosong atau format kode tidak dikenali.',
        });
        return;
      }

      isProcessingRef.current = true;
      setProcessing(true);
      setScanResult(null);

      try {
        // 1. Cari pendaftaran di tabel registrations
        const { data: registration, error: regError } = await supabase
          .from('registrations')
          .select(`
            id,
            program_id,
            user_id,
            status,
            registered_at,
            programs (
              id,
              title,
              location,
              start_date
            )
          `)
          .eq('id', registrationId)
          .maybeSingle();

        if (regError) {
          throw new Error(
            'Format ID pendaftaran tidak valid atau data tidak ditemukan.'
          );
        }

        if (!registration) {
          setScanResult({
            type: 'error',
            title: 'Pendaftaran Tidak Ditemukan',
            message: `Tidak ada data pendaftaran dengan ID "${registrationId}".`,
          });
          return;
        }

        const profilesMap = await fetchProfilesMapByIds([registration.user_id]);
        const participant = profilesMap[registration.user_id];
        const participantName = participant?.full_name || 'Peserta';
        const programTitle = registration.programs?.title || 'Program Literasi';

        // 2. Cek apakah sudah check-in di tabel attendance (pencegahan check-in ganda)
        const { data: existingAttendance, error: attCheckError } = await supabase
          .from('attendance')
          .select('id, check_in_at')
          .eq('registration_id', registration.id)
          .maybeSingle();

        if (attCheckError) throw attCheckError;

        if (existingAttendance || registration.status === 'attended') {
          setScanResult({
            type: 'warning',
            title: 'Check-In Ganda Ditolak',
            message: `${participantName} sudah tercatat hadir pada ${formatDateTimeId(
              existingAttendance?.check_in_at
            )}.`,
            detail: {
              participantName,
              programTitle,
              location: registration.programs?.location || '-',
              checkInAt: existingAttendance?.check_in_at,
            },
          });
          return;
        }

        // 3. Validasi status harus approved
        if (registration.status !== 'approved') {
          const statusMsg =
            registration.status === 'pending'
              ? 'Pendaftaran ini masih berstatus pending dan belum disetujui petugas.'
              : 'Pendaftaran berstatus ditolak atau dibatalkan sehingga tidak dapat check-in.';
          setScanResult({
            type: 'error',
            title: 'Pendaftaran Belum Disetujui',
            message: statusMsg,
            detail: {
              participantName,
              programTitle,
              status: registration.status,
            },
          });
          return;
        }

        // 4. Catat kehadiran ke tabel attendance
        const nowIso = new Date().toISOString();
        let insertResult = await supabase
          .from('attendance')
          .insert({
            registration_id: registration.id,
            check_in_at: nowIso,
            scanned_by: user.id,
          })
          .select('id, check_in_at')
          .single();

        if (
          insertResult.error &&
          (insertResult.error.message || '').toLowerCase().includes('scanned_by')
        ) {
          insertResult = await supabase
            .from('attendance')
            .insert({
              registration_id: registration.id,
              check_in_at: nowIso,
            })
            .select('id, check_in_at')
            .single();
        }

        if (insertResult.error) {
          if (insertResult.error.code === '23505') {
            setScanResult({
              type: 'warning',
              title: 'Check-In Ganda Ditolak',
              message: `${participantName} sudah tercatat hadir sebelumnya.`,
            });
            return;
          }
          throw insertResult.error;
        }

        // 5. Perbarui status pendaftaran menjadi attended
        const { error: updateRegError } = await supabase
          .from('registrations')
          .update({ status: 'attended' })
          .eq('id', registration.id);

        if (updateRegError) throw updateRegError;

        // 6. Kirim notifikasi ke peserta & catat activity_logs
        await Promise.all([
          sendUserNotification({
            targetUserId: registration.user_id,
            title: 'Presensi Berhasil Tercatat',
            message: `Kehadiran Anda pada program "${programTitle}" telah dicatat oleh petugas.`,
            type: 'success',
            link: '/masyarakat/attendance',
          }),
          logActivity({
            userId: user.id,
            action: 'SCAN_QR_ATTENDANCE',
            entityType: 'attendance',
            entityId: insertResult.data?.id || registration.id,
            description: `Mencatat kehadiran ${participantName} pada program ${programTitle}.`,
          }),
        ]);

        const successDetail = {
          id: insertResult.data?.id || registration.id,
          participantName,
          institution: participant?.institution || 'Masyarakat Umum',
          programTitle,
          location: registration.programs?.location || '-',
          checkInAt: insertResult.data?.check_in_at || nowIso,
        };

        setScanResult({
          type: 'success',
          title: 'Presensi Berhasil Dicatat!',
          message: `Kehadiran ${participantName} untuk "${programTitle}" telah disimpan.`,
          detail: successDetail,
        });

        setRecentScans((prev) => [successDetail, ...prev].slice(0, 6));
        setManualCode('');
      } catch (err) {
        console.error('Gagal memproses scan QR:', err);
        setScanResult({
          type: 'error',
          title: 'Gagal Memvalidasi QR',
          message:
            err.message ||
            'Terjadi kesalahan saat memvalidasi QR Code ke Supabase.',
        });
      } finally {
        setProcessing(false);
        setTimeout(() => {
          isProcessingRef.current = false;
        }, 1200);
      }
    },
    [user?.id]
  );

  const startCamera = async () => {
    if (cameraStarting || cameraActive) return;
    setCameraStarting(true);
    setScanResult(null);

    try {
      let targetCamera = selectedCameraId;
      if (!targetCamera) {
        const detected = await Html5Qrcode.getCameras();
        setCameras(detected || []);
        if (!detected || detected.length === 0) {
          throw new Error(
            'Tidak ada kamera yang terdeteksi pada perangkat ini. Gunakan input kode manual di sebelah kanan.'
          );
        }
        targetCamera = detected[0].id;
        setSelectedCameraId(targetCamera);
      }

      const scanner = new Html5Qrcode(QR_REGION_ID);
      scannerRef.current = scanner;

      await scanner.start(
        targetCamera,
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decodedText) => {
          processQrToken(decodedText);
        },
        () => {
          // Abaikan frame tanpa QR
        }
      );

      setCameraActive(true);
    } catch (err) {
      console.error('Gagal menyalakan kamera QR:', err);
      await stopCamera();
      setScanResult({
        type: 'error',
        title: 'Kamera Tidak Dapat Diakses',
        message:
          err?.message ||
          'Izin kamera ditolak atau kamera sedang digunakan aplikasi lain. Anda tetap dapat memasukkan kode registrasi secara manual.',
      });
    } finally {
      setCameraStarting(false);
    }
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    if (!manualCode.trim()) {
      setScanResult({
        type: 'error',
        title: 'Kode Kosong',
        message: 'Masukkan isi QR (contoh: LENTERA:<id>) atau ID pendaftaran.',
      });
      return;
    }
    processQrToken(manualCode);
  };

  return (
    <DashboardLayout
      role="petugas"
      title="Scan QR Presensi"
      subtitle="Pindai QR Code peserta yang sudah disetujui untuk mencatat kehadiran ke tabel attendance."
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Panel Pemindai Kamera */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-navy-900 m-0 flex items-center gap-2">
                <QrCode className="w-5 h-5 text-teal-600" />
                <span>Pemindai Kamera QR Code</span>
              </h2>
              <p className="text-xs text-slate-500 mt-1 mb-0">
                Arahkan kamera ke QR tiket milik peserta (format <code>LENTERA:&lt;id&gt;</code>).
              </p>
            </div>

            <div className="flex items-center gap-2">
              {!cameraActive ? (
                <button
                  type="button"
                  onClick={startCamera}
                  disabled={cameraStarting}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-xs font-semibold transition-colors"
                >
                  {cameraStarting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Camera className="w-4 h-4" />
                  )}
                  <span>{cameraStarting ? 'Membuka Kamera...' : 'Mulai Kamera'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold transition-colors"
                >
                  <CameraOff className="w-4 h-4" />
                  <span>Hentikan Kamera</span>
                </button>
              )}
            </div>
          </div>

          {cameras.length > 1 && !cameraActive && (
            <div className="mb-4">
              <label
                htmlFor="camera-select"
                className="block text-xs font-semibold text-navy-900 mb-1"
              >
                Pilih Kamera
              </label>
              <select
                id="camera-select"
                value={selectedCameraId}
                onChange={(e) => setSelectedCameraId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-800 bg-white"
              >
                {cameras.map((cam, index) => (
                  <option key={cam.id} value={cam.id}>
                    {cam.label || `Kamera ${index + 1}`}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 p-4 min-h-[280px] flex flex-col items-center justify-center">
            <div id={QR_REGION_ID} className="w-full max-w-[380px] mx-auto" />
            {!cameraActive && (
              <div className="text-center py-8 px-4">
                <Camera className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                <p className="text-sm font-semibold text-slate-600 mb-1">
                  Kamera Belum Aktif
                </p>
                <p className="text-xs text-slate-400 m-0">
                  Klik tombol <strong>Mulai Kamera</strong> di atas untuk memindai QR Code peserta.
                </p>
              </div>
            )}
          </div>

          {/* Hasil Scan */}
          {processing && (
            <div className="mt-4 p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-3 text-sm text-navy-900">
              <Loader2 className="w-5 h-5 animate-spin text-teal-600 shrink-0" />
              <span>Memvalidasi tiket QR di Supabase...</span>
            </div>
          )}

          {scanResult && !processing && (
            <div
              role="status"
              className={`mt-4 p-4 rounded-xl border ${
                scanResult.type === 'success'
                  ? 'bg-teal-50 border-teal-200 text-teal-900'
                  : scanResult.type === 'warning'
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              <div className="flex items-start gap-3">
                {scanResult.type === 'success' ? (
                  <CheckCircle2 className="w-5 h-5 text-teal-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle
                    className={`w-5 h-5 shrink-0 mt-0.5 ${
                      scanResult.type === 'warning' ? 'text-amber-600' : 'text-red-600'
                    }`}
                  />
                )}
                <div className="flex-1">
                  <strong className="text-sm block mb-1">{scanResult.title}</strong>
                  <p className="text-xs m-0 leading-relaxed">{scanResult.message}</p>
                  {scanResult.detail && (
                    <div className="mt-3 pt-3 border-t border-black/10 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className="opacity-70 block">Peserta:</span>
                        <strong>{scanResult.detail.participantName}</strong>
                      </div>
                      <div>
                        <span className="opacity-70 block">Program:</span>
                        <strong>{scanResult.detail.programTitle}</strong>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Panel Input Manual & Riwayat Scan Sesi */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <h2 className="text-base font-bold text-navy-900 mb-1 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-teal-600" />
              <span>Input Kode Manual</span>
            </h2>
            <p className="text-xs text-slate-500 mb-4">
              Alternatif apabila kamera tidak tersedia atau kode QR sulit terbaca.
            </p>

            <form onSubmit={handleManualSubmit} className="space-y-3">
              <input
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="Tempel kode LENTERA:<id> atau ID registrasi"
                disabled={processing}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20"
              />
              <button
                type="submit"
                disabled={processing}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-navy-900 hover:bg-navy-800 disabled:opacity-60 text-white text-xs font-semibold transition-colors"
              >
                {processing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ClipboardCheck className="w-4 h-4" />
                )}
                <span>Validasi &amp; Catat Kehadiran</span>
              </button>
            </form>
          </section>

          <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h3 className="text-base font-bold text-navy-900 m-0">
                Scan Berhasil Sesi Ini
              </h3>
              <Link
                to="/petugas/attendance"
                className="text-xs font-semibold text-teal-700 hover:underline"
              >
                Lihat Rekap →
              </Link>
            </div>

            {recentScans.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">
                <RefreshCw className="w-6 h-6 mx-auto mb-2 opacity-40" />
                <p className="m-0">Belum ada presensi dicatat pada sesi ini.</p>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {recentScans.map((item) => (
                  <li
                    key={item.id}
                    className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <strong className="text-xs font-bold text-navy-900 block truncate">
                        {item.participantName}
                      </strong>
                      <span className="text-[11px] text-slate-500 block truncate">
                        {item.programTitle}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {formatDateTimeId(item.checkInAt)}
                      </span>
                    </div>
                    <StatusBadge status="attended" label="Hadir" />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </DashboardLayout>
  );
}
