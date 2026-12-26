import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  BarChart3,
  LayoutGrid,
  Maximize2,
  Minimize2,
  MoveHorizontal,
  RefreshCw,
  Scan,
  X,
} from 'lucide-react';
import type {Operation, PassengerLog, ShiftScheduleConfig} from '../types/posko';
import {
  formatDeltaPercentId,
  formatLongDateId,
  formatNumberId,
  formatWibTimeOnly,
  getWibParts,
  type RekapHarianComputed,
} from '../lib/rekapHarianPosConfig';
import {
  OFFICIAL_VIDEO_WALL_COLORS,
  computeOfficialVideoWallData,
  formatVideoWallNumber,
  type VideoWallCardComputed,
  type VideoWallRowComputed,
} from '../lib/officialVideoWall';

const CANVAS_W = 1920;
const CANVAS_H = 1080;

interface RekapHarianPosVideoWallProps {
  computed: RekapHarianComputed;
  liveLogs: PassengerLog[];
  operation?: Operation | null;
  shiftConfig?: ShiftScheduleConfig | null;
  onExit: () => void;
  onRefreshLogs?: () => Promise<void>;
  onAutoRolloverDate?: (newToday: string) => void;
  initialViewMode?: 'summary' | 'official';
}

const BANNER_ITEMS: Array<{label: string; colSpan: 1 | 2; bg: string}> = [
  {label: 'TERMINAL BUS', colSpan: 2, bg: OFFICIAL_VIDEO_WALL_COLORS.terminalBanner},
  {label: 'STASIUN KERETA API', colSpan: 1, bg: OFFICIAL_VIDEO_WALL_COLORS.stasiunBanner},
  {label: 'JALAN TOL JAKARTA – MERAK', colSpan: 1, bg: OFFICIAL_VIDEO_WALL_COLORS.tollBanner},
  {label: 'PENYEBERANGAN', colSpan: 1, bg: OFFICIAL_VIDEO_WALL_COLORS.asdpBanner},
];

function numericTextClass(formatted: string): string {
  if (formatted.length >= 7) return 'text-[6px] tracking-[-0.35px]';
  if (formatted.length >= 6) return 'text-[6.8px] tracking-[-0.25px]';
  if (formatted.length >= 5) return 'text-[7.5px] tracking-[-0.15px]';
  return 'text-[8.5px]';
}

function getRowDetailLabels(card: VideoWallCardComputed['card']): string[] {
  if (card.variant === 'terminal') {
    return [
      'Kend. Dtg S1',
      'Kend. Dtg S2',
      'Jml Kend. Dtg',
      'Kend. Brkt S1',
      'Kend. Brkt S2',
      'Jml Kend. Brkt',
      'Pnp Turun S1',
      'Pnp Turun S2',
      'Jml Pnp Turun',
      'Pnp Naik S1',
      'Pnp Naik S2',
      'Jml Pnp Naik',
      'Jml Total Pnp',
    ];
  }
  if (card.variant === 'stasiun') {
    return [
      'KA Dtg S1',
      'KA Dtg S2',
      'Jml KA Dtg',
      'KA Brkt S1',
      'KA Brkt S2',
      'Jml KA Brkt',
      'Pnp Turun S1',
      'Pnp Turun S2',
      'Jml Pnp Turun',
      'Pnp Naik S1',
      'Pnp Naik S2',
      'Jml Pnp Naik',
      'Jml Total Pnp',
    ];
  }
  if (card.variant === 'toll') {
    return [
      'S1 Merak',
      'S1 Jakarta',
      'S1 Jumlah',
      'S2 Merak',
      'S2 Jakarta',
      'S2 Jumlah',
      'Jml Total',
    ];
  }
  return [
    'M-B S1 Trip',
    'M-B S1 Jml',
    'M-B S2 Trip',
    'M-B S2 Jml',
    'B-M S1 Trip',
    'B-M S1 Jml',
    'B-M S2 Trip',
    'B-M S2 Jml',
  ];
}

export function RekapHarianPosVideoWall({
  computed,
  liveLogs,
  operation,
  shiftConfig,
  onExit,
  onRefreshLogs,
  onAutoRolloverDate,
  initialViewMode = 'summary',
}: RekapHarianPosVideoWallProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [viewMode, setViewMode] = useState<'official' | 'summary'>(initialViewMode);

  useEffect(() => {
    setViewMode(initialViewMode);
  }, [initialViewMode]);
  const [fitMode, setFitMode] = useState<'fit' | 'scroll'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 900 ? 'scroll' : 'fit'
  );
  const [viewport, setViewport] = useState<{w: number; h: number}>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : CANVAS_W,
    h: typeof window !== 'undefined' ? window.innerHeight : CANVAS_H,
  }));
  const [now, setNow] = useState<Date>(() => new Date());
  const [lastSyncedAt, setLastSyncedAt] = useState<Date>(() => new Date());
  const [refreshing, setRefreshing] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(false);
  const [hoveredRow, setHoveredRow] = useState<{
    cardTitle: string;
    cardVariant: VideoWallCardComputed['card']['variant'];
    labels: string[];
    row: VideoWallRowComputed;
    x: number;
    y: number;
  } | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );
  const hideTimerRef = useRef<number | null>(null);

  const officialData = useMemo(
    () =>
      computeOfficialVideoWallData({
        logs: liveLogs,
        operation,
        shiftConfig,
      }),
    [liveLogs, operation, shiftConfig]
  );

  const scheduleHideControls = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
    }
    hideTimerRef.current = window.setTimeout(() => {
      setControlsVisible(false);
    }, 3500);
  }, []);

  // Pantau ukuran layar agar kanvas 1920x1080 selalu pas di semua TV/monitor
  useEffect(() => {
    const updateSize = () => {
      setViewport({w: window.innerWidth, h: window.innerHeight});
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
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
          setLastSyncedAt(new Date());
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

  const handleManualRefresh = async () => {
    if (!onRefreshLogs || refreshing) return;
    setRefreshing(true);
    try {
      await onRefreshLogs();
      setLastSyncedAt(new Date());
    } finally {
      setRefreshing(false);
    }
  };

  const wibNow = getWibParts(now);
  const wibSynced = getWibParts(lastSyncedAt);
  const fitScale = Math.min(viewport.w / CANVAS_W, viewport.h / CANVAS_H);
  const scaledW = Math.round(CANVAS_W * fitScale);
  const scaledH = Math.round(CANVAS_H * fitScale);

  const floatingControls = (
    <div
      className={`fixed bottom-4 right-4 z-[140] flex flex-wrap items-center justify-end gap-2 transition-opacity duration-200 ${
        controlsVisible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
    >
      <div className="inline-flex items-center rounded-xl bg-[#111c36]/95 border border-[#2b3d66] p-1 shadow-xl">
        <button
          type="button"
          onClick={() => setViewMode('summary')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            viewMode === 'summary'
              ? 'bg-[#ffd45c] text-[#08111f]'
              : 'text-[#dbe4f8] hover:bg-[#1f3158]'
          }`}
        >
          <BarChart3 className="w-3.5 h-3.5" />
          <span>Video Wall Awal (H-1)</span>
        </button>
        <button
          type="button"
          onClick={() => setViewMode('official')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            viewMode === 'official'
              ? 'bg-[#ffd45c] text-[#08111f]'
              : 'text-[#dbe4f8] hover:bg-[#1f3158]'
          }`}
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          <span>Video Wall Resmi (15 Tabel)</span>
        </button>
      </div>

      {viewMode === 'official' && (
        <button
          type="button"
          onClick={() => setFitMode((m) => (m === 'fit' ? 'scroll' : 'fit'))}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#111c36]/95 hover:bg-[#1f3158] text-[#e8eefc] border border-[#2b3d66] text-xs font-semibold shadow-xl cursor-pointer"
        >
          {fitMode === 'fit' ? (
            <>
              <MoveHorizontal className="w-3.5 h-3.5" />
              <span>Ukuran Penuh</span>
            </>
          ) : (
            <>
              <Scan className="w-3.5 h-3.5" />
              <span>Pas Layar</span>
            </>
          )}
        </button>
      )}

      {onRefreshLogs && (
        <button
          type="button"
          onClick={() => void handleManualRefresh()}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#111c36]/95 hover:bg-[#1f3158] text-[#e8eefc] border border-[#2b3d66] text-xs font-semibold shadow-xl cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Segarkan</span>
        </button>
      )}

      <button
        type="button"
        onClick={() => void toggleFullscreen()}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#111c36]/95 hover:bg-[#1f3158] text-white border border-[#2b3d66] text-xs font-semibold shadow-xl cursor-pointer"
      >
        {isFullscreen ? (
          <>
            <Minimize2 className="w-3.5 h-3.5" />
            <span>Keluar Fullscreen</span>
          </>
        ) : (
          <>
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Layar Penuh</span>
          </>
        )}
      </button>

      <button
        type="button"
        onClick={onExit}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#C23B26] hover:bg-[#A9311E] text-white text-xs font-semibold shadow-xl cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
        <span>Keluar (Esc)</span>
      </button>
    </div>
  );

  // =========================================================================
  // VIEW: OFFICIAL 1920x1080 DISHUB BANTEN VIDEO WALL (15 TABEL RESMI)
  // =========================================================================
  if (viewMode === 'official') {
    const wallCanvas = (
      <div
        className="box-border bg-[#090f1f] text-white font-sans flex flex-col gap-[12px] px-[20px] py-[16px] select-none"
        style={{width: CANVAS_W, height: CANVAS_H}}
        data-canvas-width={CANVAS_W}
        data-canvas-height={CANVAS_H}
      >
        {/* Header Resmi */}
        <header className="h-[88px] shrink-0 flex items-center justify-between border-b-2 border-[#2b3d66] pb-[6px]">
          <div className="min-w-0">
            <div className="text-[18px] tracking-[3px] text-[#9fb3d9] mb-[4px] font-medium">
              DINAS PERHUBUNGAN PROVINSI BANTEN
            </div>
            <h1 className="m-0 text-[44px] leading-[50px] font-extrabold tracking-tight text-white whitespace-nowrap">
              {officialData.titleMain}{' '}
              <span className="text-[#ffd45c]">{officialData.titleAccent}</span>
            </h1>
          </div>

          <div className="shrink-0 flex flex-col items-end gap-[5px]">
            <div className="text-[22px] font-bold px-[22px] py-[8px] border-2 border-[#ffd45c] rounded-[40px] text-[#ffd45c] leading-none whitespace-nowrap">
              {officialData.dateRangeLabel}
            </div>
            <div className="flex items-center gap-[12px] text-[12px] text-[#9fb3d9] font-mono tabular-nums pr-[6px]">
              <span className="inline-flex items-center gap-[6px]">
                <span className="w-[7px] h-[7px] rounded-full bg-[#3ddc97] inline-block" />
                <span className="text-[#dbe4f8] font-semibold">{wibNow.timeHms} WIB</span>
              </span>
              <span>•</span>
              <span>
                {officialData.matchedLogCount.toLocaleString('id-ID')} laporan masuk
                {officialData.outsideScheduleLogCount > 0
                  ? ` (+${officialData.outsideScheduleLogCount} di luar jadwal)`
                  : ''}
              </span>
              <span>•</span>
              <span>Sinkron {wibSynced.timeHm}</span>
            </div>
          </div>
        </header>

        {/* Grid 5 Kolom × 3 Kartu = 15 Tabel Resmi */}
        <main className="flex-1 min-h-0 grid grid-cols-5 gap-x-[12px] gap-y-[10px] content-start">
          {/* Baris Banner Kategori */}
          {BANNER_ITEMS.map((item) => (
            <div
              key={item.label}
              className={`h-[38px] leading-[38px] rounded-[10px] text-center font-bold text-[16px] text-[#08111f] tracking-wide ${
                item.colSpan === 2 ? 'col-span-2' : 'col-span-1'
              }`}
              style={{backgroundColor: item.bg}}
            >
              {item.label}
            </div>
          ))}

          {/* 5 Kolom Kartu */}
          {officialData.columns.map((colCards, colIdx) => (
            <div key={colIdx} className="flex flex-col gap-[12px] min-w-0">
              {colCards.map((cardData) => (
                <OfficialWallCard
                  key={cardData.card.id}
                  cardData={cardData}
                  yearLabel={officialData.yearLabel}
                  onRowHover={(payload) => setHoveredRow(payload)}
                  onRowLeave={() => setHoveredRow(null)}
                />
              ))}
            </div>
          ))}
        </main>

        {/* Footer Tipis Keterangan Konvensi & Sinkronisasi */}
        <footer className="h-[18px] shrink-0 flex items-center justify-between text-[10.5px] text-[#9fb3d9]/85 px-[2px]">
          <span>
            Data otomatis terhubung ke pengisian real-time Petugas Data PoskoLalin Dishub Banten (
            {officialData.activeCardCount}/{officialData.totalCardCount} tabel terisi) ·{' '}
            <span className="text-[#3ddc97] font-semibold">Hijau = naik</span> ·{' '}
            <span className="text-[#ff6b6b] font-semibold">Merah = turun</span> dari hari sebelumnya.
          </span>
          <span>
            Tol: Keluar = Merak, Masuk = Jakarta · Penyeberangan: arah Bakauheni–Merak &amp; jumlah
            trip dibaca dari nama pos/catatan bila tersedia.
          </span>
        </footer>
      </div>
    );

    return (
      <div
        ref={rootRef}
        onMouseMove={scheduleHideControls}
        onPointerMove={scheduleHideControls}
        onTouchStart={scheduleHideControls}
        className={`fixed inset-0 z-[120] bg-[#090f1f] text-white ${
          fitMode === 'fit'
            ? 'h-screen w-screen overflow-hidden flex items-center justify-center'
            : 'h-screen w-screen overflow-auto'
        }`}
      >
        {fitMode === 'fit' ? (
          <div
            className="relative shrink-0"
            style={{width: scaledW, height: scaledH}}
          >
            <div
              style={{
                width: CANVAS_W,
                height: CANVAS_H,
                transform: `scale(${fitScale})`,
                transformOrigin: 'top left',
              }}
            >
              {wallCanvas}
            </div>
          </div>
        ) : (
          <div className="min-w-max min-h-max mx-auto">{wallCanvas}</div>
        )}

        {/* Tooltip Hover Baris untuk Pembacaan Detail Angka Besar */}
        {hoveredRow && (
          <div
            className="pointer-events-none fixed z-[150] w-[300px] rounded-xl bg-[#0d162c]/98 border border-[#3d568c] shadow-2xl p-3 text-xs text-[#e8eefc]"
            style={{
              left: Math.min(viewport.w - 316, Math.max(12, hoveredRow.x + 16)),
              top: Math.min(viewport.h - 280, Math.max(12, hoveredRow.y + 12)),
            }}
          >
            <div className="font-bold text-[#ffd45c] leading-snug">{hoveredRow.cardTitle}</div>
            <div className="text-[11px] text-[#9fb3d9] mb-2">
              {hoveredRow.row.kind === 'day'
                ? `${hoveredRow.row.dayNum} (${hoveredRow.row.dayName}) · ${hoveredRow.row.isoDate}`
                : hoveredRow.row.label}
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums">
              {hoveredRow.row.cells.map((val, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-2 border-b border-[#1d2b49]/80 pb-0.5"
                >
                  <span className="text-[#9fb3d9] font-sans truncate">
                    {hoveredRow.labels[idx] || `Kol ${idx + 1}`}
                  </span>
                  <span className="font-semibold text-white">
                    {val === null ? '—' : formatVideoWallNumber(val)}
                  </span>
                </div>
              ))}
            </div>
            {hoveredRow.row.reporters.length > 0 && (
              <div className="mt-2 pt-1.5 border-t border-[#263656] text-[10px] text-[#9fb3d9]">
                Petugas: <span className="text-[#dbe4f8]">{hoveredRow.row.reporters.join(', ')}</span>
              </div>
            )}
            {hoveredRow.row.notes.length > 0 && (
              <div className="mt-1 text-[10px] text-[#9fb3d9] line-clamp-2">
                Catatan: <span className="text-[#dbe4f8]">{hoveredRow.row.notes.join(' | ')}</span>
              </div>
            )}
          </div>
        )}

        {floatingControls}
      </div>
    );
  }

  // =========================================================================
  // VIEW 2 (OPTIONAL TOGGLE): RINGKASAN HARIAN H-1 (PREVIOUS VIDEO WALL)
  // =========================================================================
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
      {/* Header Video Wall Ringkasan */}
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
            Diperbarui {wibSynced.timeHms} · otomatis tiap 30 detik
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
          <div className="text-slate-400 font-semibold uppercase tracking-wider text-[clamp(0.6rem,0.74vw,0.8rem)]">
            Total Penumpang (Stasiun + Terminal + Pelabuhan)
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

      {/* Konten Utama: 2 Kolom */}
      <main className="flex-1 min-h-0 grid grid-cols-12 [@media(orientation:portrait)]:grid-cols-1 [@media(orientation:portrait)]:grid-rows-2 gap-[clamp(0.5rem,1vw,1rem)]">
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
                    <div className="font-semibold text-slate-100 truncate text-[clamp(0.66rem,0.86vw,0.9rem)] leading-tight">
                      {row.pos.name}
                    </div>
                    {isToll && (
                      <span className="inline-block text-[clamp(0.55rem,0.66vw,0.68rem)] font-bold uppercase tracking-wider text-sky-300">
                        skala sendiri · kend.
                      </span>
                    )}
                    {row.pos.moda === 'Pelabuhan' && (
                      <span className="inline-block text-[clamp(0.55rem,0.66vw,0.68rem)] font-bold tracking-wider text-cyan-300">
                        {row.asdpRoda2Selected !== null && row.asdpRoda2Selected !== undefined
                          ? `R2: ${formatNumberId(row.asdpRoda2Selected)} · R≥4: ${formatNumberId(row.asdpRoda4Selected ?? 0)}`
                          : 'penyeberangan ASDP'}
                      </span>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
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

        <section className="col-span-6 [@media(orientation:portrait)]:col-span-1 min-h-0 rounded-xl bg-[#0F172A] border border-slate-800 p-[clamp(0.65rem,1.1vw,1.1rem)] flex flex-col">
          <div className="shrink-0 flex items-center justify-between gap-2 pb-2 mb-1 border-b border-slate-800/80">
            <h2 className="font-bold text-slate-100 text-[clamp(0.82rem,1.05vw,1.08rem)]">
              Daftar Petugas Penginput
            </h2>
            <span className="text-slate-400 text-[clamp(0.6rem,0.74vw,0.78rem)]">
              Nama petugas penginput &amp; status laporan {computed.labelSelected.toLowerCase()}
            </span>
          </div>

          <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
            <table className="w-full h-full border-collapse table-fixed">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 text-[clamp(0.62rem,0.78vw,0.82rem)] uppercase tracking-wider">
                  <th className="py-1.5 pr-2 text-left font-semibold w-[33%]">Pos / Simpul</th>
                  <th className="py-1.5 px-2 text-left font-semibold w-[39%]">Petugas Penginput</th>
                  <th className="py-1.5 px-1.5 text-center font-semibold w-[16%]">Status</th>
                  <th className="py-1.5 pl-1.5 text-right font-semibold w-[12%]">Jam Input</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {computed.rows.map((row) => {
                  const hasInput = row.totalSelected !== null;
                  const isMissingName = row.officerInfo.officerName === 'Belum ada petugas data';
                  return (
                    <tr key={row.pos.id} className="align-middle">
                      <td className="py-1 pr-2 min-w-0">
                        <div className="font-semibold text-white truncate text-[clamp(0.68rem,0.88vw,0.92rem)] leading-tight">
                          {row.pos.name}
                        </div>
                        <div className="text-slate-400 truncate text-[clamp(0.56rem,0.68vw,0.72rem)] leading-tight">
                          {row.pos.moda === 'Pelabuhan' &&
                          row.asdpRoda2Selected !== null &&
                          row.asdpRoda2Selected !== undefined ? (
                            <span className="text-cyan-300 font-medium">
                              R2: {formatNumberId(row.asdpRoda2Selected)} · R≥4:{' '}
                              {formatNumberId(row.asdpRoda4Selected ?? 0)} ·{' '}
                            </span>
                          ) : null}
                          {row.pos.location}
                        </div>
                      </td>
                      <td className="py-1 px-2 min-w-0">
                        <div
                          className={`truncate font-bold text-[clamp(0.68rem,0.88vw,0.92rem)] leading-tight ${
                            isMissingName ? 'text-slate-500 font-medium italic' : 'text-white'
                          }`}
                        >
                          {row.officerInfo.officerName}
                        </div>
                        <div className="text-slate-400 truncate text-[clamp(0.56rem,0.68vw,0.72rem)] leading-tight">
                          {row.officerInfo.subtitle}
                        </div>
                      </td>
                      <td className="py-1 px-1.5 text-center">
                        {hasInput ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 font-sans font-bold text-[clamp(0.58rem,0.72vw,0.76rem)] whitespace-nowrap">
                            Sudah input
                          </span>
                        ) : row.status === 'pending' ? (
                          <span className="videowall-pending-pulse inline-flex items-center px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/70 text-amber-200 font-sans font-bold text-[clamp(0.58rem,0.72vw,0.76rem)] whitespace-nowrap">
                            Belum input
                          </span>
                        ) : (
                          <span className="text-slate-500 text-[clamp(0.68rem,0.85vw,0.88rem)]">—</span>
                        )}
                      </td>
                      <td className="py-1 pl-1.5 text-right font-mono tabular-nums text-slate-200 text-[clamp(0.68rem,0.85vw,0.88rem)]">
                        {row.lastInputAt ? formatWibTimeOnly(row.lastInputAt) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {floatingControls}
    </div>
  );
}

// =========================================================================
// KARTU TABEL RESMI VIDEO WALL (15 KARTU: TERMINAL, STASIUN, TOL, ASDP)
// =========================================================================
function OfficialWallCard({
  cardData,
  yearLabel,
  onRowHover,
  onRowLeave,
}: {
  cardData: VideoWallCardComputed;
  yearLabel: string;
  onRowHover: (payload: {
    cardTitle: string;
    cardVariant: VideoWallCardComputed['card']['variant'];
    labels: string[];
    row: VideoWallRowComputed;
    x: number;
    y: number;
  }) => void;
  onRowLeave: () => void;
}) {
  const {card, rows, hasAnyData} = cardData;
  const labels = useMemo(() => getRowDetailLabels(card), [card]);
  const thBase =
    'border-b border-[#263656] border-r border-[#1d2b49] p-0 overflow-hidden text-[#e8eefc] font-bold text-center align-middle';
  const tdBase =
    'border-b border-[#263656] border-r border-[#1d2b49] p-0 overflow-hidden text-center align-middle font-mono tabular-nums whitespace-nowrap';

  return (
    <section className="bg-[#111c36] rounded-[12px] overflow-hidden border border-[#2b3d66] flex flex-col">
      <h3 className="m-0 h-[34px] flex items-center justify-between gap-[8px] px-[10px] text-[13.5px] font-bold text-white whitespace-nowrap shrink-0">
        <span className="flex items-center gap-[8px] min-w-0">
          <span
            className="w-[4px] h-[18px] rounded-[2px] shrink-0"
            style={{backgroundColor: card.accentColor}}
          />
          <span className="truncate">{card.title}</span>
        </span>
        {hasAnyData && (
          <span
            className="w-[7px] h-[7px] rounded-full bg-[#3ddc97] shrink-0"
            title={`${cardData.matchedLogCount} laporan masuk`}
          />
        )}
      </h3>

      <table className="w-full table-fixed border-collapse text-[8.5px] leading-[10px] text-[#dbe4f8]">
        {(card.variant === 'terminal' || card.variant === 'stasiun') && (
          <>
            <colgroup>
              <col className="w-[24px]" />
              <col className="w-[42px]" />
              <col className="w-[21px]" />
              <col className="w-[21px]" />
              <col className="w-[23px]" />
              <col className="w-[21px]" />
              <col className="w-[21px]" />
              <col className="w-[23px]" />
              <col className="w-[22px]" />
              <col className="w-[22px]" />
              <col className="w-[24px]" />
              <col className="w-[22px]" />
              <col className="w-[22px]" />
              <col className="w-[24px]" />
              <col />
            </colgroup>
            <thead>
              <tr className="h-[18px]">
                <th rowSpan={4} className={`${thBase} bg-[#1b2a4a] text-[7.5px]`}>
                  TGL
                </th>
                <th rowSpan={4} className={`${thBase} bg-[#2a3f6b] text-[7.5px]`}>
                  HARI
                </th>
                <th colSpan={13} className={`${thBase} bg-[#172440] text-[8.5px]`}>
                  {yearLabel}
                </th>
              </tr>
              <tr className="h-[18px]">
                <th colSpan={6} className={`${thBase} bg-[#22345a] text-[7.5px]`}>
                  {card.variant === 'stasiun' ? 'JUMLAH KERETA' : 'KENDARAAN'}
                </th>
                <th colSpan={6} className={`${thBase} bg-[#2a3f6b] text-[7.5px]`}>
                  {card.variant === 'stasiun' ? 'JUMLAH PENUMPANG' : 'PENUMPANG'}
                </th>
                <th rowSpan={3} className={`${thBase} bg-[#2a3f6b] text-[6.8px] leading-[8.5px]`}>
                  JML
                  <br />
                  TOTAL
                </th>
              </tr>
              <tr className="h-[16px]">
                <th colSpan={3} className={`${thBase} bg-[#22345a] text-[7px]`}>
                  {card.variant === 'stasiun' ? 'KEDATANGAN' : 'DATANG'}
                </th>
                <th colSpan={3} className={`${thBase} bg-[#22345a] text-[7px]`}>
                  {card.variant === 'stasiun' ? 'KEBERANGKATAN' : 'BERANGKAT'}
                </th>
                <th colSpan={3} className={`${thBase} bg-[#2a3f6b] text-[7px]`}>
                  TURUN
                </th>
                <th colSpan={3} className={`${thBase} bg-[#2a3f6b] text-[7px]`}>
                  NAIK
                </th>
              </tr>
              <tr className="h-[15px] text-[6px]">
                <th className={`${thBase} bg-[#22345a]`}>SHIFT I</th>
                <th className={`${thBase} bg-[#22345a]`}>SHIFT II</th>
                <th className={`${thBase} bg-[#22345a]`}>JUMLAH</th>
                <th className={`${thBase} bg-[#22345a]`}>SHIFT I</th>
                <th className={`${thBase} bg-[#22345a]`}>SHIFT II</th>
                <th className={`${thBase} bg-[#22345a]`}>JUMLAH</th>
                <th className={`${thBase} bg-[#2a3f6b]`}>SHIFT I</th>
                <th className={`${thBase} bg-[#2a3f6b]`}>SHIFT II</th>
                <th className={`${thBase} bg-[#2a3f6b]`}>JUMLAH</th>
                <th className={`${thBase} bg-[#2a3f6b]`}>SHIFT I</th>
                <th className={`${thBase} bg-[#2a3f6b]`}>SHIFT II</th>
                <th className={`${thBase} bg-[#2a3f6b]`}>JUMLAH</th>
              </tr>
            </thead>
          </>
        )}

        {card.variant === 'toll' && (
          <>
            <colgroup>
              <col className="w-[30px]" />
              <col className="w-[46px]" />
              <col />
              <col />
              <col />
              <col />
              <col />
              <col />
              <col />
            </colgroup>
            <thead>
              <tr className="h-[18px]">
                <th rowSpan={4} className={`${thBase} bg-[#1b2a4a] text-[8px]`}>
                  TGL
                </th>
                <th rowSpan={4} className={`${thBase} bg-[#2a3f6b] text-[8px]`}>
                  HARI
                </th>
                <th colSpan={7} className={`${thBase} bg-[#172440] text-[8.5px]`}>
                  {yearLabel}
                </th>
              </tr>
              <tr className="h-[18px]">
                <th colSpan={6} className={`${thBase} bg-[#22345a] text-[8px]`}>
                  ARAH
                </th>
                <th rowSpan={3} className={`${thBase} bg-[#2a3f6b] text-[7.5px] leading-[9px]`}>
                  JML
                  <br />
                  TOTAL
                </th>
              </tr>
              <tr className="h-[16px]">
                <th colSpan={3} className={`${thBase} bg-[#22345a] text-[7.5px]`}>
                  SHIFT I
                </th>
                <th colSpan={3} className={`${thBase} bg-[#22345a] text-[7.5px]`}>
                  SHIFT II
                </th>
              </tr>
              <tr className="h-[15px] text-[6.8px]">
                <th className={`${thBase} bg-[#22345a]`}>MERAK</th>
                <th className={`${thBase} bg-[#22345a]`}>JAKARTA</th>
                <th className={`${thBase} bg-[#22345a]`}>JUMLAH</th>
                <th className={`${thBase} bg-[#22345a]`}>MERAK</th>
                <th className={`${thBase} bg-[#22345a]`}>JAKARTA</th>
                <th className={`${thBase} bg-[#22345a]`}>JUMLAH</th>
              </tr>
            </thead>
          </>
        )}

        {card.variant === 'asdp' && (
          <>
            <colgroup>
              <col className="w-[30px]" />
              <col className="w-[46px]" />
              <col />
              <col />
              <col />
              <col />
              <col />
              <col />
              <col />
              <col />
            </colgroup>
            <thead>
              <tr className="h-[18px]">
                <th rowSpan={4} className={`${thBase} bg-[#1b2a4a] text-[8px]`}>
                  TGL
                </th>
                <th rowSpan={4} className={`${thBase} bg-[#2a3f6b] text-[8px]`}>
                  HARI
                </th>
                <th colSpan={8} className={`${thBase} bg-[#172440] text-[8.5px]`}>
                  {yearLabel}
                </th>
              </tr>
              <tr className="h-[18px]">
                <th colSpan={4} className={`${thBase} bg-[#22345a] text-[7.5px]`}>
                  MERAK – BAKAUHENI
                </th>
                <th colSpan={4} className={`${thBase} bg-[#2a3f6b] text-[7.5px]`}>
                  BAKAUHENI – MERAK
                </th>
              </tr>
              <tr className="h-[16px]">
                <th colSpan={2} className={`${thBase} bg-[#22345a] text-[7.5px]`}>
                  SHIFT I
                </th>
                <th colSpan={2} className={`${thBase} bg-[#22345a] text-[7.5px]`}>
                  SHIFT II
                </th>
                <th colSpan={2} className={`${thBase} bg-[#2a3f6b] text-[7.5px]`}>
                  SHIFT I
                </th>
                <th colSpan={2} className={`${thBase} bg-[#2a3f6b] text-[7.5px]`}>
                  SHIFT II
                </th>
              </tr>
              <tr className="h-[15px] text-[7px]">
                <th className={`${thBase} bg-[#22345a]`}>TRIP</th>
                <th className={`${thBase} bg-[#22345a]`}>JML</th>
                <th className={`${thBase} bg-[#22345a]`}>TRIP</th>
                <th className={`${thBase} bg-[#22345a]`}>JML</th>
                <th className={`${thBase} bg-[#2a3f6b]`}>TRIP</th>
                <th className={`${thBase} bg-[#2a3f6b]`}>JML</th>
                <th className={`${thBase} bg-[#2a3f6b]`}>TRIP</th>
                <th className={`${thBase} bg-[#2a3f6b]`}>JML</th>
              </tr>
            </thead>
          </>
        )}

        <tbody>
          {rows.map((row, rowIdx) => {
            const isSummary = row.kind === 'subtotal' || row.kind === 'total';
            const rowClasses = isSummary
              ? 'h-[15.5px] font-bold bg-[#1f3158] text-[#ffd45c]'
              : 'h-[15.5px] hover:bg-[#19284b] transition-colors';

            // Cari baris hari sebelumnya untuk perbandingan warna naik (hijau) / turun (merah)
            let prevDayRow: VideoWallRowComputed | null = null;
            if (!isSummary) {
              for (let pIdx = rowIdx - 1; pIdx >= 0; pIdx -= 1) {
                if (rows[pIdx].kind === 'day') {
                  prevDayRow = rows[pIdx];
                  break;
                }
              }
            }

            return (
              <tr
                key={row.key}
                className={rowClasses}
                onMouseMove={(e) => {
                  if (!row.hasData) return;
                  onRowHover({
                    cardTitle: card.title,
                    cardVariant: card.variant,
                    labels,
                    row,
                    x: e.clientX,
                    y: e.clientY,
                  });
                }}
                onMouseLeave={onRowLeave}
              >
                {isSummary ? (
                  <td
                    colSpan={2}
                    className={`${tdBase} font-sans text-[7.2px] text-left pl-[4px] font-bold text-[#ffd45c]`}
                  >
                    {row.label}
                  </td>
                ) : (
                  <>
                    <td className={`${tdBase} text-[8px] font-sans`}>{row.dayNum}</td>
                    <td className={`${tdBase} text-left pl-[3px] font-sans text-[7.5px]`}>
                      {row.dayName}
                    </td>
                  </>
                )}

                {row.cells.map((val, cIdx) => {
                  const formatted = formatVideoWallNumber(val);
                  const isLastTotalCol =
                    (card.variant === 'terminal' ||
                      card.variant === 'stasiun' ||
                      card.variant === 'toll') &&
                    cIdx === row.cells.length - 1;
                  const isSubtotalCol =
                    (card.variant === 'terminal' || card.variant === 'stasiun') &&
                    (cIdx === 2 || cIdx === 5 || cIdx === 8 || cIdx === 11);

                  const prevVal = prevDayRow?.cells[cIdx] ?? null;
                  const hasComparison =
                    !isSummary &&
                    val !== null &&
                    Number.isFinite(val) &&
                    prevVal !== null &&
                    Number.isFinite(prevVal);
                  const isUp = hasComparison && val > prevVal;
                  const isDown = hasComparison && val < prevVal;

                  const sizeCls =
                    card.variant === 'terminal' || card.variant === 'stasiun'
                      ? numericTextClass(formatted)
                      : formatted.length >= 8
                        ? 'text-[6.8px] tracking-[-0.2px]'
                        : 'text-[8px]';

                  const colorCls = isSummary
                    ? 'text-[#ffd45c] font-bold'
                    : isLastTotalCol
                      ? `bg-[#162547] font-bold ${
                          isUp ? 'text-[#3ddc97]' : isDown ? 'text-[#ff6b6b]' : 'text-[#ffd45c]'
                        }`
                      : isSubtotalCol
                        ? `bg-[#142240] font-semibold ${
                            isUp ? 'text-[#3ddc97]' : isDown ? 'text-[#ff6b6b]' : 'text-white'
                          }`
                        : isUp
                          ? 'text-[#3ddc97] font-semibold'
                          : isDown
                            ? 'text-[#ff6b6b] font-semibold'
                            : '';

                  return (
                    <td key={cIdx} className={`${tdBase} ${sizeCls} ${colorCls}`}>
                      {formatted}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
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
