import React, {useState} from 'react';
import {Download, Smartphone, WifiOff, X} from 'lucide-react';
import {useOnlineStatus, usePWAInstall} from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  className?: string;
  compact?: boolean;
  showFallbackHint?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  className = '',
  compact = false,
  showFallbackHint = false,
}) => {
  const {isInstallable, isInstalled, isIOS, isAndroid, install} = usePWAInstall();
  const [guideMode, setGuideMode] = useState<'ios' | 'android' | null>(null);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1C1917] hover:bg-stone-800 ${
          compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3 py-2 text-xs'
        } font-semibold text-white shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${className}`}
      >
        <Download className="w-3.5 h-3.5 text-[#F0644B] shrink-0" />
        <span>{compact ? 'Instal App' : 'Instal Aplikasi PWA'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setGuideMode('ios')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E2CFC3] dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-[#EFE5DE] dark:hover:bg-stone-700 ${
            compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3 py-2 text-xs'
          } font-semibold text-[#1C1917] dark:text-stone-100 whitespace-nowrap shrink-0 cursor-pointer ${className}`}
        >
          <Download className="w-3.5 h-3.5 text-[#E55039] shrink-0" />
          <span>{compact ? 'Instal iOS' : 'Instal di iPhone / iPad'}</span>
        </button>

        {guideMode === 'ios' && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-sm rounded-2xl bg-[#FBF7F4] dark:bg-stone-900 border border-[#E2CFC3] dark:border-stone-700 p-5 shadow-xl space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[#1C1917] dark:text-stone-100">Instal di iPhone / iPad</h3>
                <button
                  type="button"
                  onClick={() => setGuideMode(null)}
                  className="p-1 text-stone-500 hover:text-[#1C1917] dark:text-stone-400 dark:hover:text-stone-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-stone-700 dark:text-stone-300 leading-relaxed">
                1. Buka tautan aplikasi langsung di <strong>Safari</strong>.
                <br />
                2. Tekan tombol <strong>Bagikan (Share)</strong> di bilah Safari.
                <br />
                3. Gulir ke bawah lalu pilih <strong>Tambahkan ke Layar Utama</strong>.
              </p>
              <button
                type="button"
                onClick={() => setGuideMode(null)}
                className="w-full rounded-xl bg-[#E55039] py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  if (isAndroid || showFallbackHint) {
    return (
      <>
        <button
          type="button"
          onClick={() => setGuideMode('android')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E2CFC3] dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-[#EFE5DE] dark:hover:bg-stone-700 ${
            compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3 py-2 text-xs'
          } font-semibold text-[#1C1917] dark:text-stone-100 whitespace-nowrap shrink-0 cursor-pointer ${className}`}
        >
          <Smartphone className="w-3.5 h-3.5 text-[#E55039] shrink-0" />
          <span>{compact ? 'Instal HP' : 'Cara Instal PWA di HP'}</span>
        </button>

        {guideMode === 'android' && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-sm rounded-2xl bg-[#FBF7F4] dark:bg-stone-900 border border-[#E2CFC3] dark:border-stone-700 p-5 shadow-xl space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-bold text-[#1C1917] dark:text-stone-100">
                  Instal PoskoLalin di Android
                </h3>
                <button
                  type="button"
                  onClick={() => setGuideMode(null)}
                  className="p-1 text-stone-500 hover:text-[#1C1917] dark:text-stone-400 dark:hover:text-stone-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="list-decimal list-inside text-xs text-stone-700 dark:text-stone-300 leading-relaxed space-y-1.5">
                <li>
                  Buka <strong>tautan aplikasi publik (Share / Deploy)</strong> langsung di{' '}
                  <strong>Google Chrome</strong> pada HP Android.
                </li>
                <li>
                  Ketuk menu <strong>⋮ (titik tiga)</strong> di kanan atas Chrome.
                </li>
                <li>
                  Pilih <strong>Instal aplikasi</strong> atau{' '}
                  <strong>Tambahkan ke Layar utama</strong>.
                </li>
                <li>
                  Ikon <strong>PoskoLalin</strong> akan terpasang seperti aplikasi Android layar
                  penuh.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setGuideMode(null)}
                className="w-full rounded-xl bg-[#E55039] py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Mengerti
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 sm:bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3 py-2 text-xs font-semibold text-white shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Mode Offline — Menggunakan cache aplikasi</span>
    </div>
  );
};
