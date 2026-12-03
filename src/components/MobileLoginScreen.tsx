import React, {useState} from 'react';
import {Compass, LogIn, ShieldCheck} from 'lucide-react';
import {type FormattedAuthError} from '../firebase';
import {type Operation} from '../types/posko';
import {AuthErrorBanner} from './AuthErrorBanner';
import {OfflineIndicator, PWAInstallButton} from './PWAInstallButton';
import {ThemeToggleButton} from './ThemeContext';

interface MobileLoginScreenProps {
  logo: React.ReactNode;
  operations: Operation[];
  onSignIn: () => Promise<void> | void;
  onSignInRedirect?: () => Promise<void> | void;
  authError: FormattedAuthError | null;
  onClearAuthError?: () => void;
  quotaBanner?: React.ReactNode;
}

export function MobileLoginScreen({
  logo,
  operations,
  onSignIn,
  onSignInRedirect,
  authError,
  onClearAuthError,
  quotaBanner,
}: MobileLoginScreenProps) {
  const [signingIn, setSigningIn] = useState(false);
  const activeOp = operations.find((o) => o.status === 'active') || operations[0] || null;

  const handleLoginClick = async () => {
    setSigningIn(true);
    try {
      await onSignIn();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-[100dvh] dishub-warm-canvas text-[#1C1917] dark:text-stone-100 flex flex-col justify-between">
      {quotaBanner}

      {/* Top Coral Gradient Brand Header */}
      <header className="dishub-coral-header text-white px-5 pt-safe pb-14 rounded-b-[36px] shadow-sm relative">
        <div className="max-w-lg mx-auto pt-3 flex items-center justify-end gap-2">
          <PWAInstallButton compact showFallbackHint />
          <ThemeToggleButton variant="pill" />
        </div>

        <div className="max-w-lg mx-auto pt-3 text-center space-y-3">
          <div className="inline-flex items-center justify-center bg-white rounded-3xl px-5 py-3.5 shadow-md">
            {logo}
          </div>
          <div className="space-y-1">
            <p className="text-xs font-semibold text-white/90 tracking-wide">
              Dinas Perhubungan Provinsi Banten
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-balance">
              PoskoLalin Dishub Banten
            </h1>
            <p className="text-xs text-white/85 max-w-md mx-auto">
              Sistem Pemantauan Pos Pengamanan, Absensi Geotag 100m, &amp; Data Simpul Transportasi
            </p>
          </div>
        </div>
      </header>

      {/* Main Cream-Card Action Area */}
      <main className="w-full max-w-lg mx-auto px-5 -mt-8 flex-1 flex flex-col justify-center pb-6">
        <div className="dishub-apk-card p-6 space-y-5 shadow-md">
          {activeOp ? (
            <div className="rounded-2xl bg-[#FBF7F4] dark:bg-stone-900 border border-[#E5D4C8] dark:border-stone-700 p-3.5 flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#FDF0EC] dark:bg-[#C23B26]/20 text-[#C23B26] dark:text-[#FF8A75] flex items-center justify-center shrink-0">
                <Compass className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-[#7C5C50] dark:text-stone-400">
                  Operasi Posko Aktif
                </div>
                <div className="text-sm font-bold text-[#1C1917] dark:text-stone-100 truncate">
                  {activeOp.name}
                </div>
                <div className="text-[11px] text-stone-600 dark:text-stone-400 truncate">
                  {activeOp.holidayType} · {activeOp.startDate} s/d {activeOp.endDate}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-[#FBF7F4] dark:bg-stone-900 border border-[#E5D4C8] dark:border-stone-700 p-3.5 text-xs text-[#7C5C50] dark:text-stone-300">
              Masuk menggunakan akun Google Anda untuk mengakses dasbor Posko, peta lalu lintas
              Banten, absensi geotag, dan siaran radio lokal Banten.
            </div>
          )}

          {authError && (
            <AuthErrorBanner
              error={authError}
              onTryRedirect={onSignInRedirect}
              onClear={onClearAuthError}
            />
          )}

          <div className="rounded-2xl bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/70 p-3.5 text-xs text-amber-950 dark:text-amber-200 space-y-1">
            <div className="font-bold">Ketentuan Login Pertama &amp; Verifikasi NIP:</div>
            <p className="text-[11px] text-amber-900 dark:text-amber-300/90 leading-relaxed">
              Setelah masuk dengan Google, masukkan <strong>Nama Lengkap &amp; Nomor NIP</strong>.
              Pegawai Dishub Banten yang cocok otomatis aktif tanpa tunggu Admin. Petugas luar
              (Stasiun, Terminal, Pelabuhan, Tol) diverifikasi Admin untuk akses{' '}
              <strong>Absensi, Foto Kegiatan, Pengisian Data &amp; Rekap Data</strong>.
            </p>
          </div>

          <button
            type="button"
            disabled={signingIn}
            onClick={handleLoginClick}
            className="w-full min-h-[54px] px-5 py-3.5 rounded-2xl bg-[#C23B26] hover:bg-[#A9311E] active:scale-[0.99] disabled:opacity-60 text-white font-bold text-base flex items-center justify-center gap-2.5 shadow-md transition-all cursor-pointer"
          >
            <LogIn className="w-5 h-5 shrink-0" />
            <span>{signingIn ? 'Menghubungkan Akun...' : 'Masuk dengan Akun Google'}</span>
          </button>
        </div>
      </main>

      <footer className="w-full max-w-lg mx-auto px-5 pb-safe pb-5 text-center space-y-1">
        <div className="inline-flex items-center gap-1.5 text-[11px] text-[#6B574E] dark:text-stone-400 font-medium">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>Aplikasi Resmi Operasional Posko Dishub Provinsi Banten</span>
        </div>
        <div className="text-[11px] text-[#6B574E]/85 dark:text-stone-500 font-medium">
          © Copyright Diky Wirabuana
        </div>
      </footer>
      <OfflineIndicator />
    </div>
  );
}
