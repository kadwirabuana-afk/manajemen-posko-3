import React, {useMemo, useState} from 'react';
import {
  Headphones,
  Loader2,
  Music2,
  Pause,
  Play,
  Radio,
  SkipBack,
  SkipForward,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {type RadioStationCategory} from '../lib/bantenRadioStations';
import {useBantenRadio} from './BantenRadioContext';

export function BantenRadioTriggerButton({
  variant = 'desktop',
}: {
  variant?: 'desktop' | 'mobile' | 'pill';
}) {
  const {currentStation, isPlaying, isBuffering, setDrawerOpen} = useBantenRadio();

  if (variant === 'mobile') {
    return (
      <button
        type="button"
        onClick={() => setDrawerOpen(true)}
        aria-label="Buka Radio Streaming Banten"
        className={`h-11 px-3 rounded-xl border inline-flex items-center gap-1.5 text-xs font-bold transition-colors shrink-0 cursor-pointer ${
          isPlaying
            ? 'bg-white text-[#C23B26] border-white shadow-sm'
            : 'bg-white/15 hover:bg-white/25 text-white border-white/25'
        }`}
      >
        {isBuffering ? (
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
        ) : (
          <Radio className={`w-4 h-4 shrink-0 ${isPlaying ? 'animate-pulse' : ''}`} />
        )}
        <span className="max-w-[78px] truncate">
          {isPlaying ? currentStation.name.replace('Mettaswara ', '') : 'Radio'}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setDrawerOpen(true)}
      aria-label="Buka Radio Streaming Wilayah Banten"
      title={isPlaying ? `LIVE · ${currentStation.name}` : 'Radio Streaming Banten'}
      className={`h-8 px-2 rounded-full border backdrop-blur-sm inline-flex items-center gap-1 text-[11px] font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
        isPlaying
          ? 'bg-[#C23B26] hover:bg-[#A9311E] text-white border-white/60'
          : 'bg-white/55 dark:bg-stone-900/55 hover:bg-white/80 dark:hover:bg-stone-800/80 text-[#1C1917] dark:text-stone-100 border-white/65 dark:border-stone-700/60'
      }`}
    >
      {isBuffering ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
      ) : (
        <Radio
          className={`w-3.5 h-3.5 shrink-0 ${
            isPlaying ? 'text-amber-200 animate-pulse' : 'text-[#C23B26]'
          }`}
        />
      )}
      <span className="hidden xl:inline max-w-[110px] 2xl:max-w-[165px] truncate">
        {isPlaying ? `LIVE · ${currentStation.name}` : 'Radio'}
      </span>
    </button>
  );
}

export function BantenRadioMiniStrip() {
  const {
    currentStation,
    isPlaying,
    isBuffering,
    togglePlayPause,
    playNextStation,
    setDrawerOpen,
  } = useBantenRadio();

  if (!isPlaying && !isBuffering) return null;

  return (
    <div className="bg-[#231C19] text-white border-b border-white/10 px-3.5 py-2 flex items-center justify-between gap-2.5">
      <button
        type="button"
        onClick={() => setDrawerOpen(true)}
        className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
      >
        <span className="w-7 h-7 rounded-lg bg-[#C23B26] flex items-center justify-center shrink-0">
          {isBuffering ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Radio className="w-3.5 h-3.5 animate-pulse" />
          )}
        </span>
        <div className="min-w-0">
          <div className="text-[11px] font-bold truncate">
            {currentStation.name} · {currentStation.frequency}
          </div>
          <div className="text-[10px] text-amber-200/90 truncate">
            {isBuffering ? 'Menghubungkan siaran...' : 'Suara tetap aktif di latar belakang'}
          </div>
        </div>
      </button>
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={() => void togglePlayPause()}
          aria-label={isPlaying ? 'Jeda radio' : 'Putar radio'}
          className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
        >
          {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
        </button>
        <button
          type="button"
          onClick={() => void playNextStation()}
          aria-label="Stasiun radio berikutnya"
          className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
        >
          <SkipForward className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

export function BantenRadioDrawerModal() {
  const {
    stations,
    currentStation,
    isPlaying,
    isBuffering,
    errorMessage,
    volume,
    drawerOpen,
    customUrl,
    setDrawerOpen,
    selectAndPlayStation,
    togglePlayPause,
    stopRadio,
    playNextStation,
    playPreviousStation,
    setVolume,
    playCustomStreamUrl,
  } = useBantenRadio();

  const [categoryFilter, setCategoryFilter] = useState<RadioStationCategory>('Semua');
  const [customUrlInput, setCustomUrlInput] = useState(customUrl);

  const filteredStations = useMemo(() => {
    if (categoryFilter === 'Semua') return stations;
    return stations.filter((s) => s.category === categoryFilter);
  }, [stations, categoryFilter]);

  if (!drawerOpen) return null;

  return (
    <div className="fixed inset-0 z-[1200] bg-stone-950/60 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Radio Streaming Lokal Wilayah Banten"
        className="w-full sm:max-w-lg max-h-[90dvh] bg-[#FBF7F4] dark:bg-[#161312] border border-[#E2CFC3] dark:border-stone-700 rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Top Coral Tuner Header */}
        <div className="dishub-coral-header text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center shrink-0">
              <Radio className={`w-5 h-5 ${isPlaying ? 'animate-pulse' : ''}`} />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold truncate">Radio Streaming Wilayah Banten</h2>
              <p className="text-[11px] text-white/90 truncate">
                Info lalu lintas &amp; musik teman jaga Posko (tetap aktif di latar belakang)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Tutup panel radio"
            className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center text-white shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Now Playing Deck */}
        <div className="p-4 bg-white dark:bg-stone-900 border-b border-[#E7D8CE] dark:border-stone-800 space-y-3 shrink-0">
          <div className="rounded-2xl bg-[#231C19] text-white p-3.5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isBuffering
                        ? 'bg-amber-300 animate-ping'
                        : isPlaying
                          ? 'bg-emerald-400 animate-pulse'
                          : 'bg-stone-400'
                    }`}
                  />
                  <span>
                    {isBuffering
                      ? 'Menghubungkan...'
                      : isPlaying
                        ? `Mengudara · ${currentStation.frequency}`
                        : `Siap Diputar · ${currentStation.frequency}`}
                  </span>
                </div>
                <div className="text-base font-bold truncate mt-0.5">{currentStation.name}</div>
                <div className="text-[11px] text-stone-300 truncate">
                  {currentStation.city} · {currentStation.tagline}
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-lg bg-white/10 text-[10px] font-semibold text-white/90 shrink-0">
                {currentStation.category}
              </span>
            </div>

            {/* Playback Controls & Volume */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void playPreviousStation()}
                  aria-label="Stasiun sebelumnya"
                  className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                >
                  <SkipBack className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => void togglePlayPause()}
                  aria-label={isPlaying ? 'Jeda siaran' : 'Putar siaran'}
                  className="h-10 px-4 rounded-xl bg-[#E55039] hover:bg-[#D1412A] text-white font-bold text-xs inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  {isBuffering ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : isPlaying ? (
                    <Pause className="w-4 h-4" />
                  ) : (
                    <Play className="w-4 h-4" />
                  )}
                  <span>{isBuffering ? 'Memuat...' : isPlaying ? 'Jeda' : 'Putar'}</span>
                </button>
                <button
                  type="button"
                  onClick={stopRadio}
                  aria-label="Hentikan radio"
                  className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void playNextStation()}
                  aria-label="Stasiun berikutnya"
                  className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-2 min-w-[125px] flex-1 max-w-[165px]">
                <button
                  type="button"
                  onClick={() => setVolume(volume > 0 ? 0 : 0.85)}
                  aria-label={volume === 0 ? 'Bunyikan suara' : 'Bisukan suara'}
                  className="text-stone-300 hover:text-white cursor-pointer"
                >
                  {volume === 0 ? (
                    <VolumeX className="w-4 h-4" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
                <input
                  type="range"
                  aria-label="Volume radio"
                  min={0}
                  max={1}
                  step={0.05}
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="w-full accent-[#E55039] cursor-pointer"
                />
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-3 py-2 text-[11px] text-emerald-950 dark:text-emerald-200">
            <Headphones className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
            <span>
              <strong>Pemutaran Latar Belakang Aktif:</strong> Audio tetap terdengar saat berpindah
              menu, aplikasi diminimalkan, atau layar terkunci (dikontrol dari panel media HP).
            </span>
          </div>

          {errorMessage && (
            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-3 py-2 text-xs text-amber-950 dark:text-amber-200">
              {errorMessage}
            </div>
          )}
        </div>

        {/* Category Filter Tabs & Scrollable Station List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 pb-safe">
          <div className="flex items-center gap-1.5">
            {(['Semua', 'Info & Lalin', 'Musik'] as RadioStationCategory[]).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-[#1C1917] dark:bg-[#C23B26] text-white border-[#1C1917] dark:border-[#C23B26]'
                    : 'bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 border-[#E2CFC3] dark:border-stone-700 hover:bg-[#EFE5DE] dark:hover:bg-stone-700'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            {filteredStations.map((st) => {
              const active = st.id === currentStation.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => void selectAndPlayStation(st)}
                  className={`w-full text-left p-3 rounded-2xl border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                    active
                      ? 'bg-[#FDF0EC] dark:bg-[#C23B26]/20 border-[#C23B26] shadow-xs'
                      : 'bg-white dark:bg-stone-900 border-[#E5D4C8] dark:border-stone-800 hover:border-[#C23B26]/60'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        active
                          ? 'bg-[#C23B26] text-white'
                          : 'bg-[#FBF7F4] dark:bg-stone-800 text-[#7C5C50] dark:text-stone-300 border border-[#E5D4C8] dark:border-stone-700'
                      }`}
                    >
                      {st.category === 'Info & Lalin' ? (
                        <Radio className="w-4 h-4" />
                      ) : (
                        <Music2 className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-bold text-[#1C1917] dark:text-stone-100 truncate">
                          {st.name}
                        </span>
                        <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300">
                          {st.frequency}
                        </span>
                      </div>
                      <div className="text-[11px] text-stone-600 dark:text-stone-400 truncate">
                        {st.city} · {st.tagline}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 ${
                      active && isPlaying
                        ? 'bg-[#C23B26] text-white'
                        : 'bg-[#EFE5DE] dark:bg-stone-800 text-[#2B1D18] dark:text-stone-200'
                    }`}
                  >
                    {active && isPlaying ? 'Aktif' : 'Putar'}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Custom HTTPS Stream URL Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void playCustomStreamUrl(customUrlInput);
            }}
            className="pt-2 border-t border-[#E2CFC3] dark:border-stone-800 space-y-2"
          >
            <label
              htmlFor="custom-radio-url"
              className="block text-[11px] font-bold text-[#7C5C50] dark:text-stone-400"
            >
              URL Streaming Radio Kustom (Opsional, wajib https://)
            </label>
            <div className="flex items-center gap-2">
              <input
                id="custom-radio-url"
                type="url"
                value={customUrlInput}
                onChange={(e) => setCustomUrlInput(e.target.value)}
                placeholder="https://stream-radio-banten.co.id/live.mp3"
                className="flex-1 min-w-0 px-3 py-2 text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 border border-stone-300 dark:border-stone-700 rounded-xl"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl bg-[#1C1917] dark:bg-[#C23B26] hover:bg-stone-800 dark:hover:bg-[#A9311E] text-white text-xs font-bold shrink-0 cursor-pointer"
              >
                Putar
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
