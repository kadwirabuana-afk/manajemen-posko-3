import React, {useEffect, useRef, useState} from 'react';
import {
  BadgeCheck,
  Ban,
  Building2,
  Camera,
  CheckCircle2,
  Clock,
  Edit3,
  LogOut,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Upload,
  UserCheck,
} from 'lucide-react';
import {
  KESATUAN_OPTIONS,
  formatDutyCategoryLabel,
  isBkoDutyCategory,
  normalizeKesatuan,
  type CustomDishubEmployee,
  type Kesatuan,
  type OrgOfficial,
  type UserBadge,
} from '../types/posko';
import {
  inspectOfficialEmployeeId,
  matchDishubEmployeeByNameAndNip,
  matchDishubEmployeeByNip,
  normalizeOfficialIdDigits,
} from '../lib/employeeDirectory';
import {FIELD_LIMITS, renderProfilePhotoToDataUrl} from '../lib/validation';
import {EmployeeDirectorySelect} from './EmployeeDirectorySelect';
import {ThemeToggleButton} from './ThemeContext';

export function ProfilePhotoCaptureBox({
  photoDataUrl,
  onChangePhoto,
  required = false,
  compact = false,
}: {
  photoDataUrl: string;
  onChangePhoto: (dataUrl: string) => void;
  required?: boolean;
  compact?: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
    setCameraLoading(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const handleOpenCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        'Kamera langsung tidak tersedia pada peramban ini. Gunakan tombol Unggah Foto.'
      );
      return;
    }
    setCameraLoading(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {facingMode: 'user', width: {ideal: 640}, height: {ideal: 640}},
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setCameraError(
        'Izin kamera ditolak atau perangkat tidak memiliki kamera. Silakan pilih file foto dari perangkat.'
      );
    } finally {
      setCameraLoading(false);
    }
  };

  const handleCaptureSnapshot = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;
    const dataUrl = renderProfilePhotoToDataUrl(video);
    if (dataUrl) {
      onChangePhoto(dataUrl);
      stopCamera();
    }
  };

  const handleFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const compressed = renderProfilePhotoToDataUrl(img);
        if (compressed) {
          onChangePhoto(compressed);
        } else {
          setCameraError('Gagal memproses gambar foto profil.');
        }
      };
      img.onerror = () => setCameraError('File gambar tidak dapat dibaca.');
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div
      className={`rounded-2xl border ${
        photoDataUrl
          ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/30'
          : 'border-[#E2CFC3] dark:border-stone-700 bg-[#FBF7F4] dark:bg-stone-900'
      } p-3.5 space-y-3`}
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-xs font-bold text-[#1C1917] dark:text-stone-100 flex items-center gap-1.5">
            <Camera className="w-4 h-4 text-[#C23B26] dark:text-[#FF8A75]" />
            <span>
              Foto Profil Petugas {required ? '(Wajib Diisi Menggunakan Aplikasi Ini)' : ''}
            </span>
          </div>
          <p className="text-[11px] text-stone-600 dark:text-stone-400 mt-0.5">
            Ambil foto langsung dari kamera aplikasi atau pilih foto resmi petugas.
          </p>
        </div>
        {photoDataUrl && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 text-[10px] font-bold shrink-0">
            <CheckCircle2 className="w-3 h-3" />
            Terpasang
          </span>
        )}
      </div>

      {cameraOpen ? (
        <div className="space-y-2.5">
          <div className="relative rounded-2xl overflow-hidden bg-stone-900 aspect-square max-w-[260px] mx-auto border-2 border-[#C23B26]">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover scale-x-[-1]"
            />
          </div>
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={handleCaptureSnapshot}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#C23B26] hover:bg-[#A9311E] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              <span>Ambil Foto Sekarang</span>
            </button>
            <button
              type="button"
              onClick={stopCamera}
              className="min-h-[42px] px-3 py-2 rounded-xl bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-200 text-xs font-semibold cursor-pointer"
            >
              Batal
            </button>
          </div>
        </div>
      ) : (
        <div className={`flex ${compact ? 'items-center' : 'flex-col sm:flex-row sm:items-center'} gap-3`}>
          <div className="w-20 h-20 rounded-2xl bg-white dark:bg-stone-800 border-2 border-[#E2CFC3] dark:border-stone-700 overflow-hidden flex items-center justify-center shrink-0 mx-auto sm:mx-0">
            {photoDataUrl ? (
              <img
                src={photoDataUrl}
                alt="Foto profil petugas"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="text-center px-2">
                <Camera className="w-6 h-6 text-stone-400 mx-auto" />
                <span className="text-[10px] text-stone-400 block mt-0.5">Belum ada foto</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 flex-1">
            <button
              type="button"
              disabled={cameraLoading}
              onClick={() => void handleOpenCamera()}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#C23B26] hover:bg-[#A9311E] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>
                {cameraLoading
                  ? 'Membuka Kamera...'
                  : photoDataUrl
                    ? 'Ambil Ulang Kamera'
                    : 'Ambil Foto via Kamera'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 border border-[#D8C6B8] dark:border-stone-700 text-[#2B1D18] dark:text-stone-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Pilih File Foto</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="user"
              onChange={handleFilePicked}
              className="hidden"
            />
          </div>
        </div>
      )}

      {cameraError && (
        <div className="text-[11px] text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl px-3 py-2">
          {cameraError}
        </div>
      )}
    </div>
  );
}

export function DisabledAccountGate({
  logo,
  email,
  displayName,
  onSignOut,
  quotaBanner,
}: {
  logo: React.ReactNode;
  email: string;
  displayName: string;
  onSignOut: () => Promise<void>;
  quotaBanner?: React.ReactNode;
}) {
  return (
    <div className="min-h-[100dvh] dishub-warm-canvas text-[#1C1917] dark:text-stone-100 flex flex-col justify-between">
      {quotaBanner}
      <header className="dishub-coral-header text-white px-5 pt-safe pb-10 rounded-b-[32px] shadow-sm text-center">
        <div className="max-w-lg mx-auto flex justify-end pt-2">
          <ThemeToggleButton variant="pill" />
        </div>
        <div className="max-w-lg mx-auto pt-2 space-y-2">
          <div className="inline-flex items-center justify-center bg-white rounded-2xl px-4 py-2.5 shadow-sm">
            {logo}
          </div>
          <h1 className="text-lg font-bold">Akses Akun Ditangguhkan</h1>
        </div>
      </header>
      <main className="w-full max-w-lg mx-auto px-5 -mt-6 flex-1 flex items-center justify-center pb-8">
        <div className="dishub-apk-card p-6 w-full space-y-4 text-center">
          <div className="w-14 h-14 rounded-2xl bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800 flex items-center justify-center mx-auto">
            <Ban className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-bold text-[#1C1917] dark:text-stone-100">{displayName}</h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">{email}</p>
            <p className="text-xs text-red-800 dark:text-red-300 leading-relaxed pt-1">
              Akun petugas Anda sedang dinonaktifkan oleh Koordinator Admin Dishub Provinsi Banten.
              Hubungi Posko Induk untuk mengaktifkan kembali akun Anda.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl bg-[#1C1917] dark:bg-stone-800 hover:bg-stone-800 dark:hover:bg-stone-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar dari Akun</span>
          </button>
        </div>
      </main>
    </div>
  );
}

export function ExpiredBkoGate({
  logo,
  email,
  displayName,
  externalInstitution,
  bkoStartDate,
  bkoEndDate,
  status,
  onRefreshStatus,
  onSignOut,
  quotaBanner,
}: {
  logo: React.ReactNode;
  email: string;
  displayName: string;
  externalInstitution?: string;
  bkoStartDate?: string;
  bkoEndDate?: string;
  status: 'expired' | 'not_started';
  onRefreshStatus: () => Promise<void>;
  onSignOut: () => Promise<void>;
  quotaBanner?: React.ReactNode;
}) {
  const [refreshing, setRefreshing] = useState(false);

  return (
    <div className="min-h-[100dvh] dishub-warm-canvas text-[#1C1917] dark:text-stone-100 flex flex-col justify-between">
      {quotaBanner}
      <header className="dishub-coral-header text-white px-5 pt-safe pb-10 rounded-b-[32px] shadow-sm text-center">
        <div className="max-w-lg mx-auto flex justify-end pt-2">
          <ThemeToggleButton variant="pill" />
        </div>
        <div className="max-w-lg mx-auto pt-2 space-y-2">
          <div className="inline-flex items-center justify-center bg-white rounded-2xl px-4 py-2.5 shadow-sm">
            {logo}
          </div>
          <h1 className="text-lg font-bold">
            {status === 'not_started'
              ? 'Masa Tugas Petugas BKO Belum Dimulai'
              : 'Masa Tugas Petugas BKO Telah Berakhir'}
          </h1>
        </div>
      </header>
      <main className="w-full max-w-lg mx-auto px-5 -mt-6 flex-1 flex items-center justify-center pb-8">
        <div className="dishub-apk-card p-6 w-full space-y-4 text-center">
          <div className="w-14 h-14 rounded-2xl bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-800 flex items-center justify-center mx-auto">
            <Clock className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-bold text-[#1C1917] dark:text-stone-100">{displayName}</h2>
            {externalInstitution && (
              <p className="text-xs font-semibold text-violet-800 dark:text-violet-300">
                Instansi BKO: {externalInstitution}
              </p>
            )}
            <p className="text-xs text-stone-500 dark:text-stone-400">{email}</p>
            {(bkoStartDate || bkoEndDate) && (
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-stone-100 dark:bg-stone-800 text-xs font-mono text-stone-700 dark:text-stone-300 mt-1">
                <span>
                  Periode: {bkoStartDate || '—'} s/d {bkoEndDate || '—'}
                </span>
              </div>
            )}
            <p className="text-xs text-stone-700 dark:text-stone-300 leading-relaxed pt-2">
              {status === 'not_started'
                ? 'Akses akun Petugas BKO Anda aktif otomatis mulai tanggal mulai tugas yang ditetapkan Admin.'
                : 'Akses akun Petugas BKO Anda otomatis dinonaktifkan karena masa penugasan telah berakhir. Seluruh riwayat absensi & laporan Anda tetap tersimpan aman di sistem.'}
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={refreshing}
              onClick={() => {
                setRefreshing(true);
                void onRefreshStatus().finally(() => setRefreshing(false));
              }}
              className="min-h-[46px] px-4 py-2.5 rounded-2xl bg-[#C23B26] hover:bg-[#A9311E] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Cek Status Tugas</span>
            </button>
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="min-h-[46px] px-4 py-2.5 rounded-2xl bg-[#1C1917] dark:bg-stone-800 hover:bg-stone-800 dark:hover:bg-stone-700 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Keluar dari Akun</span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}

export function IdentityVerificationGate({
  logo,
  email,
  initialName,
  initialNip,
  initialPhotoDataUrl = '',
  orgOfficials = [],
  customEmployees = [],
  quickVerificationMode = false,
  onSubmitIdentity,
  onQuickVerifyProceed,
  onExitQuickMode,
  onSignOut,
  quotaBanner,
}: {
  logo: React.ReactNode;
  email: string;
  initialName: string;
  initialNip: string;
  initialPhotoDataUrl?: string;
  orgOfficials?: OrgOfficial[];
  customEmployees?: CustomDishubEmployee[];
  quickVerificationMode?: boolean;
  onSubmitIdentity: (payload: {
    displayName: string;
    nrp: string;
    photoDataUrl?: string;
  }) => Promise<void>;
  onQuickVerifyProceed?: (payload: {displayName: string; nrp: string}) => Promise<void> | void;
  onExitQuickMode?: () => void;
  onSignOut?: () => Promise<void>;
  quotaBanner?: React.ReactNode;
}) {
  const [displayName, setDisplayName] = useState(initialName || '');
  const [nrp, setNrp] = useState(() => normalizeOfficialIdDigits(initialNip || ''));
  const [photoDataUrl, setPhotoDataUrl] = useState(initialPhotoDataUrl || '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quickResult, setQuickResult] = useState<{
    matched: boolean;
    name: string;
    nip: string;
    jabatan?: string;
    unit?: string;
  } | null>(null);

  const liveNipMatch = !quickVerificationMode
    ? matchDishubEmployeeByNip(nrp, customEmployees, orgOfficials)
    : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanNip = normalizeOfficialIdDigits(nrp);

    if (quickVerificationMode) {
      const cleanName = displayName.trim();
      if (cleanName.length < 2) {
        setError('Nama lengkap (tanpa gelar) wajib diisi minimal 2 karakter.');
        return;
      }
      if (cleanNip.length < 3) {
        setError('Nomor NIP (tanpa spasi) atau ID petugas wajib diisi.');
        return;
      }
      setSubmitting(true);
      try {
        const matched = matchDishubEmployeeByNameAndNip(
          cleanName,
          cleanNip,
          customEmployees,
          orgOfficials
        );
        setQuickResult({
          matched: Boolean(matched),
          name: matched ? matched.name : cleanName,
          nip: cleanNip,
          jabatan: matched?.jabatan,
          unit: matched?.unit,
        });
        await onSubmitIdentity({
          displayName: cleanName,
          nrp: cleanNip,
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal memverifikasi identitas petugas.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (cleanNip.length < 3) {
      setError('Nomor NIP / NI PPPK / ID Petugas (angka) wajib diisi.');
      return;
    }
    if (!photoDataUrl) {
      setError('Foto diri wajib diambil melalui kamera atau dipilih dari perangkat.');
      return;
    }

    const resolvedName =
      liveNipMatch?.name || displayName.trim() || initialName.trim() || 'Petugas Dishub Banten';

    setSubmitting(true);
    try {
      await onSubmitIdentity({
        displayName: resolvedName,
        nrp: cleanNip,
        photoDataUrl,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim data verifikasi petugas.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] dishub-warm-canvas text-[#1C1917] dark:text-stone-100 flex flex-col justify-between">
      {quotaBanner}
      <header className="dishub-coral-header text-white px-5 pt-safe pb-12 rounded-b-[32px] shadow-sm text-center">
        <div className="max-w-lg mx-auto flex justify-end pt-2">
          <ThemeToggleButton variant="pill" />
        </div>
        <div className="max-w-lg mx-auto pt-2 space-y-2">
          <div className="inline-flex items-center justify-center bg-white rounded-3xl px-5 py-3 shadow-md">
            {logo}
          </div>
          <p className="text-xs font-semibold text-white/90">
            Dinas Perhubungan Provinsi Banten
          </p>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
            {quickVerificationMode
              ? 'Pengisian Data untuk Verifikasi Petugas'
              : 'Lengkapi NIP & Foto Diri'}
          </h1>
          <p className="text-xs text-white/90 max-w-md mx-auto">
            {quickVerificationMode ? (
              <>
                Cukup isi <strong>Nama (tanpa gelar)</strong> dan <strong>NIP (tanpa spasi)</strong>{' '}
                untuk verifikasi database Pegawai &amp; Struktural Dishub Banten.
              </>
            ) : (
              <>
                Setelah login, cukup isi <strong>NIP</strong> dan <strong>Foto Diri</strong>.
                Jika NIP cocok dengan direktori pegawai, akun{' '}
                <strong>langsung terverifikasi otomatis</strong> beserta peran &amp; posisi posko
                aktif Anda.
              </>
            )}
          </p>
        </div>
      </header>

      <main className="w-full max-w-lg mx-auto px-4 sm:px-5 -mt-6 flex-1 flex flex-col justify-center pb-8">
        <form onSubmit={(e) => void handleSubmit(e)} className="dishub-apk-card p-5 sm:p-6 space-y-4">
          <div className="rounded-2xl bg-[#FBF7F4] dark:bg-stone-900 border border-[#E5D4C8] dark:border-stone-700 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
            <span className="text-stone-600 dark:text-stone-400 shrink-0">
              {quickVerificationMode ? 'Mode Akses:' : 'Akun Google:'}
            </span>
            <span className="font-semibold text-[#1C1917] dark:text-stone-100 truncate">
              {quickVerificationMode ? 'Portal Verifikasi Cepat Petugas' : email}
            </span>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 px-3.5 py-2.5 text-xs font-medium text-red-900 dark:text-red-200">
              {error}
            </div>
          )}

          {quickResult && (
            <div
              className={`rounded-2xl border p-4 space-y-2.5 text-xs ${
                quickResult.matched
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-800 text-emerald-950 dark:text-emerald-100'
                  : 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-950 dark:text-amber-100'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-emerald-700 dark:text-emerald-400" />
                <div className="space-y-0.5 min-w-0">
                  <div className="font-bold">
                    {quickResult.matched
                      ? 'Data Cocok dengan Database Dishub Banten'
                      : 'Data Dicatat (Menunggu Verifikasi Admin Posko)'}
                  </div>
                  <div className="font-semibold truncate">{quickResult.name}</div>
                  {quickResult.jabatan && (
                    <div className="text-[11px] opacity-90">
                      {quickResult.jabatan}
                      {quickResult.unit ? ` · ${quickResult.unit}` : ''}
                    </div>
                  )}
                  <div className="text-[11px] opacity-90 leading-relaxed pt-1">
                    Silakan lanjutkan masuk dengan Google, lalu unggah foto diri untuk diverifikasi
                    Admin Posko.
                  </div>
                </div>
              </div>
              {onQuickVerifyProceed && (
                <button
                  type="button"
                  onClick={() =>
                    void onQuickVerifyProceed({
                      displayName: quickResult.name,
                      nrp: quickResult.nip,
                    })
                  }
                  className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#C23B26] hover:bg-[#A9311E] text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Lanjutkan Masuk Google untuk Aktivasi Akun</span>
                </button>
              )}
            </div>
          )}

          {quickVerificationMode && orgOfficials.length > 0 && (
            <EmployeeDirectorySelect
              variant="mobile"
              hideNip
              orgOfficials={orgOfficials}
              extraEmployees={customEmployees}
              selectedName={displayName}
              label="Pilih Nama Anda (Opsional)"
              helperText="Pilih nama Anda lalu ketik NIP Anda secara manual untuk verifikasi."
              onSelectEmployee={(emp) => {
                setDisplayName(emp.name);
              }}
            />
          )}

          {quickVerificationMode && (
            <div className="space-y-1.5">
              <label htmlFor="idv-name" className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                Nama Lengkap (Tanpa Gelar) <span className="text-[#C23B26] dark:text-[#FF8A75]">*</span>
              </label>
              <input
                id="idv-name"
                type="text"
                required
                maxLength={FIELD_LIMITS.nameMax}
                value={displayName}
                onChange={(e) => {
                  setDisplayName(e.target.value);
                  setQuickResult(null);
                }}
                placeholder="Contoh: DIKI WIRABUANA atau AANG ASEP SAEPUDIN"
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 border border-stone-300 dark:border-stone-700 rounded-xl"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="idv-nip" className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
              Nomor NIP / NI PPPK / ID Petugas <span className="text-[#C23B26] dark:text-[#FF8A75]">*</span>
            </label>
            <input
              id="idv-nip"
              type="text"
              inputMode="numeric"
              required
              maxLength={FIELD_LIMITS.nrpMax}
              value={nrp}
              onChange={(e) => {
                setNrp(normalizeOfficialIdDigits(e.target.value));
                setQuickResult(null);
              }}
              placeholder="Contoh: 198106012025211041"
              className="w-full min-h-[46px] px-3.5 py-2.5 text-sm font-mono bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 border border-stone-300 dark:border-stone-700 rounded-xl"
            />
            {liveNipMatch ? (
              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-3 py-2 text-[11px] text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <span className="min-w-0 truncate">
                  Terdeteksi: <strong>{liveNipMatch.name}</strong>
                  {liveNipMatch.jabatan ? ` · ${liveNipMatch.jabatan}` : ''}
                </span>
              </div>
            ) : (() => {
              const idMeta = inspectOfficialEmployeeId(nrp);
              if (idMeta.needsValidation) {
                return (
                  <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300 leading-snug">
                    {idMeta.validationNote} — pegawai Dishub menggunakan 18 digit NIP/NI PPPK. Petugas mitra/BKO tetap dapat melanjutkan dengan ID angka.
                  </p>
                );
              }
              return (
                <p className="text-[11px] text-stone-600 dark:text-stone-400 leading-snug">
                  Ketik angka NIP/NI PPPK (spasi &amp; titik otomatis dihapus). Petugas mitra luar/BKO dapat mengisi ID petugas angka.
                </p>
              );
            })()}
          </div>

          {!quickVerificationMode && (
            <ProfilePhotoCaptureBox
              photoDataUrl={photoDataUrl}
              onChangePhoto={setPhotoDataUrl}
              required
            />
          )}

          <div className="rounded-xl bg-sky-50/80 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/70 p-3 text-[11px] text-sky-950 dark:text-sky-200 space-y-1 leading-relaxed">
            <div className="font-bold flex items-center gap-1.5">
              <BadgeCheck className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0" />
              <span>Alur Verifikasi Petugas Baru:</span>
            </div>
            <p>
              {quickVerificationMode
                ? 'Cukup isi Nama & NIP untuk memeriksa kecocokan database pegawai Dishub Banten sebelum login Google.'
                : 'Jika NIP 18 digit Anda cocok dengan direktori pegawai, sistem langsung memverifikasi akun beserta peran dan posisi posko aktif tanpa menunggu Admin Posko. NIP yang belum terdaftar tetap masuk antrean verifikasi Admin Posko.'}
            </p>
          </div>

          <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 min-h-[48px] px-5 py-2.5 rounded-2xl bg-[#C23B26] hover:bg-[#A9311E] disabled:opacity-50 text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>
                {submitting
                  ? 'Mengirim Data...'
                  : quickVerificationMode
                    ? 'Periksa Data Verifikasi'
                    : 'Kirim NIP & Foto untuk Verifikasi'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (quickVerificationMode && onExitQuickMode) {
                  onExitQuickMode();
                } else if (onSignOut) {
                  void onSignOut();
                }
              }}
              className="min-h-[48px] px-4 py-2.5 rounded-2xl bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>{quickVerificationMode ? 'Kembali' : 'Keluar'}</span>
            </button>
          </div>
        </form>
      </main>

      <footer className="pb-safe pb-4 text-center text-[11px] text-[#6B574E] dark:text-stone-400 font-medium">
        © Copyright Diky Wirabuana
      </footer>
    </div>
  );
}

export function PendingVerificationGate({
  logo,
  email,
  displayName,
  nrp,
  photoDataUrl,
  externalInstitution,
  onRefreshStatus,
  onEditIdentity,
  onSignOut,
  quotaBanner,
}: {
  logo: React.ReactNode;
  email: string;
  displayName: string;
  nrp?: string;
  photoDataUrl?: string;
  externalInstitution?: string;
  onRefreshStatus: () => Promise<void>;
  onEditIdentity?: () => Promise<void>;
  onSignOut: () => Promise<void>;
  quotaBanner?: React.ReactNode;
}) {
  const [refreshing, setRefreshing] = useState(false);
  const [resettingIdentity, setResettingIdentity] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefreshStatus();
    } finally {
      setRefreshing(false);
    }
  };

  const handleEditIdentity = async () => {
    if (!onEditIdentity) return;
    setResettingIdentity(true);
    try {
      await onEditIdentity();
    } finally {
      setResettingIdentity(false);
    }
  };

  return (
    <div className="min-h-[100dvh] dishub-warm-canvas text-[#1C1917] dark:text-stone-100 flex flex-col justify-between">
      {quotaBanner}
      <header className="dishub-coral-header text-white px-5 pt-safe pb-12 rounded-b-[32px] shadow-sm text-center">
        <div className="max-w-lg mx-auto flex justify-end pt-2">
          <ThemeToggleButton variant="pill" />
        </div>
        <div className="max-w-lg mx-auto pt-2 space-y-2.5">
          <div className="inline-flex items-center justify-center bg-white rounded-3xl px-5 py-3 shadow-md">
            {logo}
          </div>
          <p className="text-xs font-semibold text-white/90">
            Dinas Perhubungan Provinsi Banten
          </p>
          <h1 className="text-xl font-bold tracking-tight">
            Menunggu Verifikasi Admin Posko
          </h1>
        </div>
      </header>

      <main className="w-full max-w-lg mx-auto px-5 -mt-6 flex-1 flex flex-col justify-center pb-8">
        <div className="dishub-apk-card p-6 space-y-5">
          <div className="flex items-start gap-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-4">
            {photoDataUrl ? (
              <img
                src={photoDataUrl}
                alt={displayName}
                className="w-14 h-14 rounded-2xl object-cover border-2 border-amber-300 dark:border-amber-700 shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 flex items-center justify-center shrink-0">
                <Clock className="w-6 h-6" />
              </div>
            )}
            <div className="space-y-1 min-w-0">
              <div className="text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-200">
                Terdaftar di Daftar Petugas Baru
              </div>
              <div className="text-sm font-bold text-[#1C1917] dark:text-stone-100 truncate">{displayName}</div>
              {nrp && (
                <div className="text-xs font-mono text-stone-700 dark:text-stone-300 truncate">
                  NIP / ID: {nrp}
                </div>
              )}
              {externalInstitution && (
                <div className="text-xs text-stone-700 dark:text-stone-300 inline-flex items-center gap-1 truncate">
                  <Building2 className="w-3.5 h-3.5 shrink-0 text-amber-700 dark:text-amber-400" />
                  <span>{externalInstitution}</span>
                </div>
              )}
              <div className="text-xs text-stone-600 dark:text-stone-400 truncate">{email}</div>
            </div>
          </div>

          <div className="space-y-2 text-xs text-stone-700 dark:text-stone-300 leading-relaxed">
            <p>
              NIP dan foto diri Anda sudah dikirim ke <strong>Admin Posko</strong> untuk proses
              verifikasi petugas baru.
            </p>
            <p>
              Begitu akun Anda diverifikasi Admin Posko, sistem akan{' '}
              <strong>otomatis mencocokkan tugas dan posisi pos</strong> sesuai kegiatan yang
              sedang aktif.
            </p>
            <div className="rounded-xl bg-[#FBF7F4] dark:bg-stone-900 border border-[#E5D4C8] dark:border-stone-700 p-3 text-[11px] text-[#6B574E] dark:text-stone-300 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 text-[#C23B26] dark:text-[#FF8A75] shrink-0 mt-0.5" />
              <span>
                Jika ingin mengganti NIP atau mengambil ulang foto diri, ketuk{' '}
                <strong>Perbaiki NIP / Foto</strong>.
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              disabled={refreshing}
              onClick={() => void handleRefresh()}
              className="min-h-[46px] px-4 py-2.5 rounded-2xl bg-[#C23B26] hover:bg-[#A9311E] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              <span>{refreshing ? 'Memeriksa...' : 'Cek Status Verifikasi'}</span>
            </button>
            {onEditIdentity && (
              <button
                type="button"
                disabled={resettingIdentity}
                onClick={() => void handleEditIdentity()}
                className="min-h-[46px] px-4 py-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-900/50 border border-amber-300 dark:border-amber-800 text-amber-950 dark:text-amber-200 text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Edit3 className="w-4 h-4" />
                <span>{resettingIdentity ? 'Membuka...' : 'Perbaiki NIP / Foto'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void onSignOut()}
              className={`min-h-[46px] px-4 py-2.5 rounded-2xl bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 border border-stone-300 dark:border-stone-700 text-stone-800 dark:text-stone-100 text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer ${
                onEditIdentity ? 'sm:col-span-2' : ''
              }`}
            >
              <LogOut className="w-4 h-4" />
              <span>Ganti Akun / Keluar</span>
            </button>
          </div>
        </div>
      </main>

      <footer className="pb-safe pb-4 text-center text-[11px] text-[#6B574E] dark:text-stone-400 font-medium">
        © Copyright Diky Wirabuana
      </footer>
    </div>
  );
}

export function ProfileAndPhotoSetupGate({
  logo,
  userEmail,
  userBadge,
  initialPhone,
  extraEmployees = [],
  orgOfficials = [],
  onSubmitOnboarding,
  onSignOut,
  quotaBanner,
}: {
  logo: React.ReactNode;
  userEmail: string;
  userBadge: UserBadge;
  initialPhone: string;
  extraEmployees?: CustomDishubEmployee[];
  orgOfficials?: OrgOfficial[];
  onSubmitOnboarding: (payload: {
    displayName: string;
    pangkat: string;
    nrp: string;
    kesatuan: Kesatuan;
    phone: string;
    photoDataUrl: string;
  }) => Promise<void>;
  onSignOut: () => Promise<void>;
  quotaBanner?: React.ReactNode;
}) {
  const [displayName, setDisplayName] = useState(userBadge.displayName || '');
  const [pangkat, setPangkat] = useState(
    userBadge.pangkat === 'Petugas Baru' ? '' : userBadge.pangkat || ''
  );
  const [nrp, setNrp] = useState(() => normalizeOfficialIdDigits(userBadge.nrp || ''));
  const [kesatuan, setKesatuan] = useState<Kesatuan>(() => normalizeKesatuan(userBadge.kesatuan));
  const [phone, setPhone] = useState(initialPhone || '');
  const [photoDataUrl, setPhotoDataUrl] = useState(userBadge.photoDataUrl || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanNrp = normalizeOfficialIdDigits(nrp);

    if (displayName.trim().length < 2) {
      setError('Nama lengkap wajib diisi minimal 2 karakter.');
      return;
    }
    if (cleanNrp.length < 3) {
      setError('NIP / NI PPPK / Nomor Pegawai (angka) wajib diisi untuk verifikasi identitas petugas.');
      return;
    }
    if (pangkat.trim().length < 2) {
      setError('Jabatan / Golongan wajib diisi.');
      return;
    }
    if (!photoDataUrl) {
      setError('Foto profil wajib diambil atau diunggah menggunakan aplikasi ini.');
      return;
    }

    setSaving(true);
    try {
      await onSubmitOnboarding({
        displayName,
        pangkat,
        nrp: cleanNrp,
        kesatuan,
        phone,
        photoDataUrl,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan profil petugas.');
    } finally {
      setSaving(false);
    }
  };

  const isExternalOfficer =
    userBadge.employmentType === 'eksternal' || isBkoDutyCategory(userBadge.dutyCategory);

  return (
    <div className="min-h-[100dvh] dishub-warm-canvas text-[#1C1917] dark:text-stone-100 flex flex-col justify-between">
      {quotaBanner}
      <header className="dishub-coral-header text-white px-5 pt-safe pb-12 rounded-b-[32px] shadow-sm text-center">
        <div className="max-w-xl mx-auto flex justify-end pt-2">
          <ThemeToggleButton variant="pill" />
        </div>
        <div className="max-w-xl mx-auto pt-2 space-y-2">
          <div className="inline-flex items-center justify-center bg-white rounded-3xl px-5 py-3 shadow-md">
            {logo}
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-200" />
            <span>
              Akun Terverifikasi · {formatDutyCategoryLabel(userBadge.dutyCategory)}
              {userBadge.externalInstitution ? ` (${userBadge.externalInstitution})` : ''}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
            Lengkapi Data Profil &amp; Foto Petugas
          </h1>
          <p className="text-xs text-white/90 max-w-md mx-auto">
            {isExternalOfficer
              ? 'Akun petugas luar Dishub telah diverifikasi Admin. Lengkapi biodata & foto profil untuk mengakses Absensi, Kirim Foto Kegiatan, Pengisian Data, dan Rekap Data.'
              : 'Identitas Anda telah terverifikasi. Lengkapi jabatan dan ambil foto profil langsung di aplikasi ini untuk mulai bertugas.'}
          </p>
        </div>
      </header>

      <main className="w-full max-w-xl mx-auto px-4 sm:px-5 -mt-6 flex-1 pb-8">
        <form onSubmit={(e) => void handleSubmit(e)} className="dishub-apk-card p-5 sm:p-6 space-y-4">
          {error && (
            <div className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 px-3.5 py-2.5 text-xs font-medium text-red-900 dark:text-red-200">
              {error}
            </div>
          )}

          <ProfilePhotoCaptureBox
            photoDataUrl={photoDataUrl}
            onChangePhoto={setPhotoDataUrl}
            required
          />

          {!isExternalOfficer && (
            <EmployeeDirectorySelect
              variant="mobile"
              hideNip
              orgOfficials={orgOfficials}
              extraEmployees={extraEmployees}
              selectedName={displayName}
              selectedNip={nrp}
              onSelectEmployee={(emp) => {
                setDisplayName(emp.name);
                if (emp.nip) setNrp(emp.nip);
                if (emp.jabatan && !pangkat.trim()) setPangkat(emp.jabatan);
              }}
            />
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1">
              <label htmlFor="onb-name" className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                Nama Lengkap <span className="text-[#C23B26] dark:text-[#FF8A75]">*</span>
              </label>
              <input
                id="onb-name"
                type="text"
                required
                maxLength={FIELD_LIMITS.nameMax}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Nama lengkap sesuai daftar pegawai"
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 border border-stone-300 dark:border-stone-700 rounded-xl"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="onb-nrp" className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                NIP / Nomor Pegawai <span className="text-[#C23B26] dark:text-[#FF8A75]">*</span>
              </label>
              <input
                id="onb-nrp"
                type="text"
                required
                maxLength={FIELD_LIMITS.nrpMax}
                value={nrp}
                onChange={(e) => setNrp(normalizeOfficialIdDigits(e.target.value))}
                placeholder="19xxxxxxxxxx"
                className="w-full min-h-[44px] px-3 py-2 text-sm font-mono bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 border border-stone-300 dark:border-stone-700 rounded-xl"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1">
              <label htmlFor="onb-pangkat" className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                Jabatan / Golongan <span className="text-[#C23B26] dark:text-[#FF8A75]">*</span>
              </label>
              <input
                id="onb-pangkat"
                type="text"
                required
                maxLength={FIELD_LIMITS.pangkatMax}
                value={pangkat}
                onChange={(e) => setPangkat(e.target.value)}
                placeholder="Contoh: Staf LLAJ / Pengatur"
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 border border-stone-300 dark:border-stone-700 rounded-xl"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="onb-kesatuan" className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                Bidang Dishub Banten
              </label>
              <select
                id="onb-kesatuan"
                value={kesatuan}
                onChange={(e) => setKesatuan(e.target.value as Kesatuan)}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 border border-stone-300 dark:border-stone-700 rounded-xl"
              >
                {KESATUAN_OPTIONS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1">
              <label htmlFor="onb-phone" className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                Nomor HP / WhatsApp / HT
              </label>
              <input
                id="onb-phone"
                type="text"
                maxLength={FIELD_LIMITS.phoneMax}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="08xxxxxxxxxx"
                className="w-full min-h-[44px] px-3 py-2 text-sm font-mono bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 border border-stone-300 dark:border-stone-700 rounded-xl"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                Email Google Terdaftar
              </label>
              <input
                type="text"
                disabled
                value={userEmail}
                className="w-full min-h-[44px] px-3 py-2 text-xs bg-stone-100 dark:bg-stone-900 text-stone-600 dark:text-stone-400 border border-stone-200 dark:border-stone-700 rounded-xl"
              />
            </div>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 min-h-[50px] px-5 py-3 rounded-2xl bg-[#C23B26] hover:bg-[#A9311E] disabled:opacity-50 text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-md cursor-pointer"
            >
              <UserCheck className="w-4 h-4" />
              <span>{saving ? 'Menyimpan Data...' : 'Simpan Profil & Masuk Aplikasi'}</span>
            </button>
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="min-h-[50px] px-4 py-3 rounded-2xl bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Keluar</span>
            </button>
          </div>
        </form>
      </main>

      <footer className="pb-safe pb-4 text-center text-[11px] text-[#6B574E] dark:text-stone-400 font-medium">
        © Copyright Diky Wirabuana
      </footer>
    </div>
  );
}
