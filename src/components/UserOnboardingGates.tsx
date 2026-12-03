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
  type DutyCategory,
  type Kesatuan,
  type UserBadge,
} from '../types/posko';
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

export function IdentityVerificationGate({
  logo,
  email,
  initialName,
  initialNip,
  initialInstitution,
  onSubmitIdentity,
  onSignOut,
  quotaBanner,
}: {
  logo: React.ReactNode;
  email: string;
  initialName: string;
  initialNip: string;
  initialInstitution: string;
  onSubmitIdentity: (payload: {
    displayName: string;
    nrp: string;
    externalInstitution: string;
    preferredDishubRole: 'Pengatur Lalu Lintas' | 'Pendataan Penumpang';
  }) => Promise<void>;
  onSignOut: () => Promise<void>;
  quotaBanner?: React.ReactNode;
}) {
  const [displayName, setDisplayName] = useState(initialName || '');
  const [nrp, setNrp] = useState(initialNip || '');
  const [externalInstitution, setExternalInstitution] = useState(initialInstitution || '');
  const [preferredDishubRole, setPreferredDishubRole] = useState<
    'Pengatur Lalu Lintas' | 'Pendataan Penumpang'
  >('Pengatur Lalu Lintas');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (displayName.trim().length < 2) {
      setError('Nama lengkap wajib diisi minimal 2 karakter.');
      return;
    }
    if (nrp.trim().length < 3) {
      setError('Nomor NIP atau Nomor Pegawai / ID Petugas wajib diisi.');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmitIdentity({
        displayName,
        nrp,
        externalInstitution,
        preferredDishubRole,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memverifikasi identitas petugas.');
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
            Verifikasi Identitas &amp; Nomor NIP
          </h1>
          <p className="text-xs text-white/90 max-w-md mx-auto">
            Masukkan Nama Lengkap dan Nomor NIP/Pegawai untuk mencocokkan database Dishub Banten
            atau mendaftar sebagai petugas mitra instansi luar.
          </p>
        </div>
      </header>

      <main className="w-full max-w-lg mx-auto px-4 sm:px-5 -mt-6 flex-1 flex flex-col justify-center pb-8">
        <form onSubmit={(e) => void handleSubmit(e)} className="dishub-apk-card p-5 sm:p-6 space-y-4">
          <div className="rounded-2xl bg-[#FBF7F4] dark:bg-stone-900 border border-[#E5D4C8] dark:border-stone-700 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
            <span className="text-stone-600 dark:text-stone-400">Akun Google:</span>
            <span className="font-semibold text-[#1C1917] dark:text-stone-100 truncate">{email}</span>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 px-3.5 py-2.5 text-xs font-medium text-red-900 dark:text-red-200">
              {error}
            </div>
          )}

          <div className="space-y-1">
            <label htmlFor="idv-name" className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
              Nama Lengkap <span className="text-[#C23B26] dark:text-[#FF8A75]">*</span>
            </label>
            <input
              id="idv-name"
              type="text"
              required
              maxLength={FIELD_LIMITS.nameMax}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Contoh: DIKI WIRABUANA (atau nama sesuai SK)"
              className="w-full min-h-[44px] px-3 py-2 text-sm bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 border border-stone-300 dark:border-stone-700 rounded-xl"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="idv-nip" className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
              Nomor NIP / Nomor Pegawai <span className="text-[#C23B26] dark:text-[#FF8A75]">*</span>
            </label>
            <input
              id="idv-nip"
              type="text"
              required
              maxLength={FIELD_LIMITS.nrpMax}
              value={nrp}
              onChange={(e) => setNrp(e.target.value)}
              placeholder="Contoh: 19810601 202521 1 041 atau ID Petugas Luar"
              className="w-full min-h-[44px] px-3 py-2 text-sm font-mono bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 border border-stone-300 dark:border-stone-700 rounded-xl"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="idv-role" className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
              Fokus Tugas (Khusus Pegawai Dishub Banten Terverifikasi NIP)
            </label>
            <select
              id="idv-role"
              value={preferredDishubRole}
              onChange={(e) =>
                setPreferredDishubRole(
                  e.target.value as 'Pengatur Lalu Lintas' | 'Pendataan Penumpang'
                )
              }
              className="w-full min-h-[44px] px-3 py-2 text-sm bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 border border-stone-300 dark:border-stone-700 rounded-xl"
            >
              <option value="Pengatur Lalu Lintas">Pengatur Lalu Lintas (Pos Pam / LLAJ)</option>
              <option value="Pendataan Penumpang">Pendataan Penumpang &amp; Jalur Tol</option>
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="idv-inst" className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
              Asal Instansi / Simpul (Jika Petugas Luar Dishub)
            </label>
            <input
              id="idv-inst"
              type="text"
              maxLength={FIELD_LIMITS.institutionMax}
              value={externalInstitution}
              onChange={(e) => setExternalInstitution(e.target.value)}
              placeholder="Opsional: Stasiun KAI / Terminal / ASDP / Pengelola Tol"
              className="w-full min-h-[44px] px-3 py-2 text-sm bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 border border-stone-300 dark:border-stone-700 rounded-xl"
            />
          </div>

          <div className="rounded-xl bg-sky-50/80 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/70 p-3 text-[11px] text-sky-950 dark:text-sky-200 space-y-1 leading-relaxed">
            <div className="font-bold flex items-center gap-1.5">
              <BadgeCheck className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0" />
              <span>Cara Verifikasi Otomatis vs Admin:</span>
            </div>
            <p>
              Jika Nama &amp; NIP cocok dengan database Pegawai Dishub Banten, Anda langsung aktif
              tanpa menunggu Admin. Jika tidak cocok (atau pegawai luar seperti Stasiun, Terminal,
              Pelabuhan, Tol), akun akan diteruskan ke Admin untuk verifikasi peran.
            </p>
          </div>

          <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 min-h-[48px] px-5 py-2.5 rounded-2xl bg-[#C23B26] hover:bg-[#A9311E] disabled:opacity-50 text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{submitting ? 'Memeriksa Data...' : 'Verifikasi Nama & NIP'}</span>
            </button>
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="min-h-[48px] px-4 py-2.5 rounded-2xl bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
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

export function PendingVerificationGate({
  logo,
  email,
  displayName,
  nrp,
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
            <div className="w-11 h-11 rounded-2xl bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 flex items-center justify-center shrink-0">
              <Clock className="w-6 h-6" />
            </div>
            <div className="space-y-1 min-w-0">
              <div className="text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-200">
                Data Tidak Cocok / Petugas Instansi Luar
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
              Nama dan Nomor NIP yang Anda masukkan belum cocok secara otomatis dengan daftar ASN
              Dishub Provinsi Banten, atau Anda terdaftar sebagai petugas mitra luar (Stasiun,
              Terminal, Pelabuhan, Tol).
            </p>
            <p>
              Admin Posko akan memverifikasi akun Anda dan menetapkan peran (termasuk akses{' '}
              <strong>Petugas Luar Dishub</strong> untuk Absensi, Foto Kegiatan, Pengisian Data,
              &amp; Rekap Data).
            </p>
            <div className="rounded-xl bg-[#FBF7F4] dark:bg-stone-900 border border-[#E5D4C8] dark:border-stone-700 p-3 text-[11px] text-[#6B574E] dark:text-stone-300 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 text-[#C23B26] dark:text-[#FF8A75] shrink-0 mt-0.5" />
              <span>
                Jika ada salah ketik pada Nama atau NIP pegawai Dishub Banten, ketuk{' '}
                <strong>Perbaiki Nama / NIP</strong> untuk mencoba pencocokan ulang.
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
                <span>{resettingIdentity ? 'Membuka...' : 'Perbaiki Nama / NIP'}</span>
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
  onSubmitOnboarding,
  onSignOut,
  quotaBanner,
}: {
  logo: React.ReactNode;
  userEmail: string;
  userBadge: UserBadge;
  initialPhone: string;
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
  const [nrp, setNrp] = useState(userBadge.nrp || '');
  const [kesatuan, setKesatuan] = useState<Kesatuan>(userBadge.kesatuan);
  const [phone, setPhone] = useState(initialPhone || '');
  const [photoDataUrl, setPhotoDataUrl] = useState(userBadge.photoDataUrl || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (displayName.trim().length < 2) {
      setError('Nama lengkap wajib diisi minimal 2 karakter.');
      return;
    }
    if (nrp.trim().length < 3) {
      setError('NIP / Nomor Pegawai wajib diisi untuk verifikasi identitas petugas.');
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
        nrp,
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
    userBadge.employmentType === 'eksternal' || userBadge.dutyCategory === 'Petugas Luar Dishub';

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
              Akun Terverifikasi · {userBadge.dutyCategory}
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
              selectedName={displayName}
              selectedNip={nrp}
              onSelectEmployee={(emp) => {
                setDisplayName(emp.name);
                setNrp(emp.nip);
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
                onChange={(e) => setNrp(e.target.value)}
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
