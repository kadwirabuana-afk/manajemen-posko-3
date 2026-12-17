import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Maximize2, Minimize2, X} from 'lucide-react';
import {
  formatDeltaPercentId,
  formatLongDateId,
  formatNumberId,
  formatWibTimeOnly,
  getWibParts,
  type RekapHarianComputed,
} from '../lib/rekapHarianPosConfig';

interface RekapHarianPosVideoWallProps {
  computed: RekapHarianComputed;
  onExit: () => void;
  onRefreshLogs?: () => Promise<void>;
  onAutoRolloverDate?: (newToday: string) => void;
}

export function RekapHarianPosVideoWall({
  computed,
  onExit,
  onRefreshLogs,
  onAutoRolloverDate,
}: RekapHarianPosVideoWallProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [now, setNow] = useState<Date>(() => new Date());
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date>(() => new Date());
  const [controlsVisible, setControlsVisible] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );
  const hideTimerRef = useRef<number | null>(null);

  const scheduleHideControls = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
    }
    hideTimerRef.current = window.setTimeout(() => {
      setControlsVisible(false);
    }, 3000);
  }, []);

  // Jam WIB real-time tiap 1 detik + deteksi pergantian tanggal saat melihat "Hari ini"
  useEffect(() => {
    const timer = window.setInterval(() => {
      const current = new Date();
      setNow(current);
      if (computed.isSelectedToday && onAutoRolloverDate) {
        const wibToday = getWibParts(current).dateStr;
        if (wibToday !== computed.selectedDate) {
          onAutoRolloverDate(wibToday);
        }
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [computed.isSelectedToday, computed.selectedDate, onAutoRolloverDate]);

  // Auto-refresh data tiap 30 detik tanpa reload halaman
  useEffect(() => {
    const refreshTimer = window.setInterval(() => {
      void (async () => {
        try {
          if (onRefreshLogs) {
            await onRefreshLogs();
          }
        } finally {
          setLastUpdatedAt(new Date());
        }
      })();
    }, 30000);
    return () => window.clearInterval(refreshTimer);
  }, [onRefreshLogs]);

  // Sinkron status Fullscreen & Esc untuk keluar
  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      scheduleHideControls();
      if (e.key === 'Escape' && !document.fullscreenElement) {
        e.preventDefault();
        onExit();
      }
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      window.removeEventListener('keydown', handleKeyDown);
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
      }
    };
  }, [onExit, scheduleHideControls]);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        const target = rootRef.current || document.documentElement;
        await target.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Beberapa browser/iframe membatasi fullscreen; abaikan secara aman
    }
  };

  const wibNow = getWibParts(now);
  const wibLastUpdated = getWibParts(lastUpdatedAt);

  // Skala terpisah antara Penumpang (Stasiun + Terminal) dan Kendaraan (Toll)
  const passengerMax = Math.max(
    1,
    ...computed.rows
      .filter((r) => r.pos.unit === 'penumpang')
      .flatMap((r) => [r.totalH1 ?? 0, r.totalSelected ?? 0])
  );
  const tollMax = Math.max(
    1,
    ...computed.rows
      .filter((r) => r.pos.unit === 'kendaraan')
      .flatMap((r) => [r.totalH1 ?? 0, r.totalSelected ?? 0])
  );

  return (
    <div
      ref={rootRef}
      onMouseMove={scheduleHideControls}
      onPointerMove={scheduleHideControls}
      onTouchStart={scheduleHideControls}
      className={`fixed inset-0 z-[120] h-screen w-screen overflow-hidden bg-[#060911] text-slate-50 flex flex-col justify-between p-[clamp(0.75rem,1.4vw,1.5rem)] gap-[clamp(0.5rem,1vh,1rem)] select-none ${
        controlsVisible ? '' : 'cursor-none'
      }`}
    >
      {/* Header Video Wall */}
      <header className="shrink-0 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/90 pb-[clamp(0.45rem,0.9vh,0.85rem)]">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center px-2 py-0.5 rounded bg-[#C23B26] text-white font-bold tracking-wider uppercase text-[clamp(0.65rem,0.8vw,0.85rem)]">
              DISHUB PROV. BANTEN
            </span>
            <h1 className="font-extrabold tracking-tight text-white text-[clamp(1.05rem,1.8vw,1.9rem)] leading-tight truncate">
              Posko Angkutan Nataru 2026/2027 · Rekap Harian per Pos
            </h1>
            {computed.usingDemoData && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-amber-400 text-slate-950 font-extrabold tracking-wide uppercase text-[clamp(0.65rem,0.78vw,0.8rem)]">
                DATA UJI COBA
              </span>
            )}
          </div>
          <p className="text-slate-300 text-[clamp(0.75rem,0.98vw,1rem)] font-medium">
            {formatLongDateId(computed.selectedDate)} · Pembanding{' '}
            <span className="text-slate-100 font-semibold">{computed.labelPrevious}</span> vs{' '}
            <span className="text-amber-300 font-semibold">{computed.labelSelected}</span>
          </p>
        </div>

        <div className="text-right shrink-0">
          <div className="font-mono font-extrabold tabular-nums tracking-tight text-amber-300 leading-none text-[clamp(1.6rem,3vw,3.1rem)]">
            {wibNow.timeHms} <span className="text-[0.55em] text-slate-300 font-bold">WIB</span>
          </div>
          <div className="text-slate-400 font-mono text-[clamp(0.68rem,0.85vw,0.9rem)] mt-1">
            Diperbarui {wibLastUpdated.timeHms} · otomatis tiap 30 detik
          </div>
        </div>
      </header>

      {/* Baris Ringkasan 3 Kartu */}
      <section className="shrink-0 grid grid-cols-3 gap-[clamp(0.5rem,1vw,1rem)]">
        <div className="rounded-xl bg-[#0F172A] border border-slate-800 px-[clamp(0.75rem,1.2vw,1.25rem)] py-[clamp(0.5rem,0.9vh,0.9rem)] flex flex-col justify-between">
          <div className="text-slate-400 font-semibold uppercase tracking-wider text-[clamp(0.62rem,0.78vw,0.82rem)]">
            Pos Sudah Input
          </div>
          <div className="flex items-baseline justify-between gap-2 mt-1">
            <span className="font-extrabold tabular-nums text-white text-[clamp(1.25rem,2.1vw,2.2rem)] leading-none">
              {computed.summary.reportedCount} / {computed.summary.totalPosCount}
            </span>
            <span className="text-[clamp(0.7rem,0.9vw,0.95rem)] font-semibold text-slate-300 tabular-nums">
              <span className="text-emerald-400">▲ {computed.summary.upCount} naik</span>
              {' · '}
              <span className="text-rose-400">▼ {computed.summary.downCount} turun</span>
            </span>
          </div>
        </div>

        <div className="rounded-xl bg-[#0F172A] border border-slate-800 px-[clamp(0.75rem,1.2vw,1.25rem)] py-[clamp(0.5rem,0.9vh,0.9rem)] flex flex-col justify-between">
          <div className="text-slate-400 font-semibold uppercase tracking-wider text-[clamp(0.62rem,0.78vw,0.82rem)]">
            Total Penumpang (Stasiun + Terminal)
          </div>
          <div className="flex items-baseline justify-between gap-2 mt-1">
            <span className="font-extrabold tabular-nums text-white text-[clamp(1.25rem,2.1vw,2.2rem)] leading-none">
              {computed.summary.totalPassengersSelected !== null
                ? formatNumberId(computed.summary.totalPassengersSelected)
                : '—'}
            </span>
            <VideoWallDeltaBadge deltaPct={computed.summary.passengersDeltaPct} large />
          </div>
        </div>

        <div className="rounded-xl bg-[#0F172A] border border-slate-800 px-[clamp(0.75rem,1.2vw,1.25rem)] py-[clamp(0.5rem,0.9vh,0.9rem)] flex flex-col justify-between">
          <div className="text-slate-400 font-semibold uppercase tracking-wider text-[clamp(0.62rem,0.78vw,0.82rem)]">
            Total Kendaraan Tol
          </div>
          <div className="flex items-baseline justify-between gap-2 mt-1">
            <span className="font-extrabold tabular-nums text-white text-[clamp(1.25rem,2.1vw,2.2rem)] leading-none">
              {computed.summary.totalTollSelected !== null
                ? formatNumberId(computed.summary.totalTollSelected)
                : '—'}
            </span>
            <VideoWallDeltaBadge deltaPct={computed.summary.tollDeltaPct} large />
          </div>
        </div>
      </section>

      {/* Konten Utama: 2 Kolom (Portrait ditumpuk vertikal) */}
      <main className="flex-1 min-h-0 grid grid-cols-12 [@media(orientation:portrait)]:grid-cols-1 [@media(orientation:portrait)]:grid-rows-2 gap-[clamp(0.5rem,1vw,1rem)]">
        {/* Kiri: Grafik Batang Horizontal Berkelompok */}
        <section className="col-span-6 [@media(orientation:portrait)]:col-span-1 min-h-0 rounded-xl bg-[#0F172A] border border-slate-800 p-[clamp(0.65rem,1.1vw,1.1rem)] flex flex-col">
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 pb-2 mb-1.5 border-b border-slate-800/80">
            <h2 className="font-bold text-slate-100 text-[clamp(0.82rem,1.05vw,1.08rem)]">
              Grafik Perbandingan ({computed.labelPrevious} vs {computed.labelSelected})
            </h2>
            <div className="flex items-center gap-3 text-[clamp(0.65rem,0.78vw,0.82rem)] text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-500 inline-block" />
                {computed.labelPrevious}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-amber-400 inline-block" />
                {computed.labelSelected}
              </span>
            </div>
          </div>

          <div className="flex-1 min-h-0 flex flex-col justify-between gap-1">
            {computed.rows.map((row) => {
              const isToll = row.pos.unit === 'kendaraan';
              const scaleMax = isToll ? tollMax : passengerMax;
              const h1WidthPct =
                row.totalH1 !== null ? Math.max(2, (row.totalH1 / scaleMax) * 100) : 0;
              const selWidthPct =
                row.totalSelected !== null ? Math.max(2, (row.totalSelected / scaleMax) * 100) : 0;

              return (
                <div
                  key={row.pos.id}
                  className={`flex items-center gap-2.5 min-h-0 ${
                    isToll ? 'pt-1 mt-0.5 border-t border-slate-800/90' : ''
                  }`}
                >
                  <div className="w-[clamp(7rem,12vw,11.5rem)] shrink-0 pr-1">
                    <div className="font-semibold text-slate-100 truncate text-[clamp(0.68rem,0.88vw,0.92rem)] leading-tight">
                      {row.pos.name}
                    </div>
                    {isToll && (
                      <span className="inline-block text-[clamp(0.55rem,0.68vw,0.7rem)] font-bold uppercase tracking-wider text-sky-300">
                        skala sendiri · kend.
                      </span>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    {/* Batang H-1 */}
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-[clamp(0.45rem,0.9vh,0.7rem)] bg-slate-900 rounded-r overflow-hidden">
                        {row.totalH1 !== null && (
                          <div
                            className="h-full bg-slate-500 rounded-r"
                            style={{width: `${Math.min(100, h1WidthPct)}%`}}
                          />
                        )}
                      </div>
                      <span className="w-[4.5em] shrink-0 text-right font-mono tabular-nums text-slate-400 text-[clamp(0.65rem,0.8vw,0.84rem)] leading-none">
                        {row.totalH1 !== null ? formatNumberId(row.totalH1) : '—'}
                      </span>
                    </div>

                    {/* Batang Tanggal Terpilih */}
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-[clamp(0.5rem,1vh,0.78rem)] bg-slate-900 rounded-r overflow-hidden">
                        {row.totalSelected !== null && (
                          <div
                            className={`h-full rounded-r ${
                              isToll ? 'bg-sky-400' : 'bg-amber-400'
                            }`}
                            style={{width: `${Math.min(100, selWidthPct)}%`}}
                          />
                        )}
                      </div>
                      <span className="w-[4.5em] shrink-0 text-right font-mono font-bold tabular-nums text-white text-[clamp(0.68rem,0.84vw,0.88rem)] leading-none">
                        {row.totalSelected !== null ? formatNumberId(row.totalSelected) : '—'}
                      </span>
                    </div>
                  </div>

                  <div className="w-[clamp(5.2rem,7.2vw,6.8rem)] shrink-0 flex justify-end">
                    {row.status === 'pending' ? (
                      <span className="videowall-pending-pulse inline-flex items-center px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/70 text-amber-200 font-bold text-[clamp(0.6rem,0.74vw,0.78rem)] whitespace-nowrap">
                        Belum input
                      </span>
                    ) : row.status === 'new' ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-sky-500/20 border border-sky-400/60 text-sky-200 font-bold text-[clamp(0.6rem,0.74vw,0.78rem)]">
                        Baru
                      </span>
                    ) : (
                      <VideoWallDeltaBadge deltaPct={row.deltaPct} />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Kanan: Tabel Ringkas (Kolom Moda disembunyikan, Waktu hanya jam HH:MM) */}
        <section className="col-span-6 [@media(orientation:portrait)]:col-span-1 min-h-0 rounded-xl bg-[#0F172A] border border-slate-800 p-[clamp(0.65rem,1.1vw,1.1rem)] flex flex-col">
          <div className="shrink-0 flex items-center justify-between gap-2 pb-2 mb-1 border-b border-slate-800/80">
            <h2 className="font-bold text-slate-100 text-[clamp(0.82rem,1.05vw,1.08rem)]">
              Tabel Hasil Input Harian
            </h2>
            <span className="text-slate-400 text-[clamp(0.62rem,0.76vw,0.8rem)]">
              Penumpang (Stasiun/Terminal) · Kendaraan (Tol)
            </span>
          </div>

          <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
            <table className="w-full h-full border-collapse table-fixed">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 text-[clamp(0.62rem,0.78vw,0.82rem)] uppercase tracking-wider">
                  <th className="py-1.5 pr-2 text-left font-semibold w-[36%]">Pos / Petugas</th>
                  <th className="py-1.5 px-1.5 text-right font-semibold w-[16%]">
                    {computed.labelPrevious}
                  </th>
                  <th className="py-1.5 px-1.5 text-right font-semibold w-[18%]">
                    {computed.labelSelected}
                  </th>
                  <th className="py-1.5 px-1.5 text-right font-semibold w-[18%]">Selisih</th>
                  <th className="py-1.5 pl-1.5 text-right font-semibold w-[12%]">Input</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {computed.rows.map((row) => (
                  <tr key={row.pos.id} className="align-middle">
                    <td className="py-1 pr-2 min-w-0">
                      <div className="font-semibold text-white truncate text-[clamp(0.68rem,0.88vw,0.92rem)] leading-tight">
                        {row.pos.name}
                      </div>
                      <div className="text-slate-400 truncate text-[clamp(0.58rem,0.7vw,0.74rem)] leading-tight">
                        {row.officerInfo.officerName} ·{' '}
                        {row.officerInfo.isPendingSchedule
                          ? 'Shift 1 (08.00–20.00)'
                          : row.officerInfo.subtitle}
                      </div>
                    </td>
                    <td className="py-1 px-1.5 text-right font-mono tabular-nums text-slate-300 text-[clamp(0.7rem,0.9vw,0.94rem)]">
                      {row.totalH1 !== null ? formatNumberId(row.totalH1) : '—'}
                    </td>
                    <td className="py-1 px-1.5 text-right font-mono tabular-nums">
                      {row.totalSelected !== null ? (
                        <span className="font-bold text-white text-[clamp(0.72rem,0.92vw,0.96rem)]">
                          {formatNumberId(row.totalSelected)}
                        </span>
                      ) : row.status === 'pending' ? (
                        <span className="videowall-pending-pulse inline-flex items-center px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/70 text-amber-200 font-sans font-bold text-[clamp(0.58rem,0.72vw,0.76rem)]">
                          Belum input
                        </span>
                      ) : (
                        <span className="text-slate-500 text-[clamp(0.7rem,0.9vw,0.94rem)]">—</span>
                      )}
                    </td>
                    <td className="py-1 px-1.5 text-right">
                      {row.status === 'new' ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-sky-500/20 border border-sky-400/60 text-sky-200 font-bold text-[clamp(0.58rem,0.72vw,0.76rem)]">
                          Baru
                        </span>
                      ) : (
                        <VideoWallDeltaBadge deltaPct={row.deltaPct} />
                      )}
                    </td>
                    <td className="py-1 pl-1.5 text-right font-mono tabular-nums text-slate-300 text-[clamp(0.68rem,0.85vw,0.88rem)]">
                      {row.lastInputAt ? formatWibTimeOnly(row.lastInputAt) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {/* Kontrol Melayang Kanan Bawah (muncul saat mouse bergerak, hilang setelah 3 detik) */}
      <div
        className={`fixed bottom-5 right-5 z-[130] flex items-center gap-2.5 transition-opacity duration-200 ${
          controlsVisible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        <button
          type="button"
          onClick={() => void toggleFullscreen()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800/95 hover:bg-slate-700 text-white border border-slate-600 text-sm font-semibold shadow-lg cursor-pointer"
        >
          {isFullscreen ? (
            <>
              <Minimize2 className="w-4 h-4" />
              Keluar Layar Penuh
            </>
          ) : (
            <>
              <Maximize2 className="w-4 h-4" />
              Layar penuh
            </>
          )}
        </button>
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C23B26] hover:bg-[#A9311E] text-white text-sm font-semibold shadow-lg cursor-pointer"
        >
          <X className="w-4 h-4" />
          Keluar (Esc)
        </button>
      </div>
    </div>
  );
}

function VideoWallDeltaBadge({
  deltaPct,
  large = false,
}: {
  deltaPct: number | null;
  large?: boolean;
}) {
  if (deltaPct === null || !Number.isFinite(deltaPct)) {
    return (
      <span
        className={`text-slate-500 font-mono tabular-nums ${
          large ? 'text-[clamp(0.75rem,0.95vw,1rem)]' : 'text-[clamp(0.62rem,0.78vw,0.82rem)]'
        }`}
      >
        —
      </span>
    );
  }
  const isUp = deltaPct > 0.0001;
  const isDown = deltaPct < -0.0001;
  const formatted = formatDeltaPercentId(deltaPct);

  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-md font-mono font-bold tabular-nums whitespace-nowrap ${
        large
          ? 'px-2 py-0.5 text-[clamp(0.72rem,0.95vw,1rem)]'
          : 'px-1.5 py-0.5 text-[clamp(0.6rem,0.76vw,0.8rem)]'
      } ${
        isUp
          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
          : isDown
            ? 'bg-rose-500/20 text-rose-300 border border-rose-400/40'
            : 'bg-slate-800 text-slate-300 border border-slate-700'
      }`}
    >
      <span aria-hidden="true">{isUp ? '▲' : isDown ? '▼' : '•'}</span>
      <span>{formatted}</span>
    </span>
  );
}
