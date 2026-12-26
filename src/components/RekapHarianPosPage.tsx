import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  MonitorPlay,
  Printer,
  RefreshCw,
} from 'lucide-react';
import type {Operation, PassengerLog, PoskoAssignment, ShiftScheduleConfig} from '../types/posko';
import {
  REKAP_POS_REGISTRY,
  REKAP_POSKO_SCHEDULE_META,
  computeRekapHarianPerPos,
  formatDeltaPercentId,
  formatLongDateId,
  formatNumberId,
  formatShortDateId,
  formatWibTimestampLong,
  getWibParts,
  getWibTodayDateString,
  shiftIsoDate,
  type RekapPosRegistryItem,
  type RekapPosRow,
} from '../lib/rekapHarianPosConfig';
import {
  REKAP_DEMO_SEED_ENABLED,
  buildRekapDemoLogs,
  isRekapDemoSeedPreferred,
  setRekapDemoSeedPreferred,
} from '../lib/rekapHarianDemoSeed';
import {RekapHarianPosVideoWall} from './RekapHarianPosVideoWall';
import {AnimatedCard, ScrollWordRevealTitle} from './MotionEffects';

interface RekapHarianPosPageProps {
  passengerLogs: PassengerLog[];
  assignments?: PoskoAssignment[];
  operation?: Operation | null;
  shiftConfig?: ShiftScheduleConfig | null;
  onRefreshLogs?: () => Promise<void>;
  initialVideoWall?: boolean;
  initialVideoWallMode?: 'summary' | 'official';
  onExitVideoWall?: () => void;
  registry?: RekapPosRegistryItem[];
}

export function RekapHarianPosPage({
  passengerLogs,
  assignments = [],
  operation,
  shiftConfig,
  onRefreshLogs,
  initialVideoWall = false,
  initialVideoWallMode = 'summary',
  onExitVideoWall,
  registry = REKAP_POS_REGISTRY,
}: RekapHarianPosPageProps) {
  const [todayDate, setTodayDate] = useState<string>(() => getWibTodayDateString());
  const [selectedDate, setSelectedDate] = useState<string>(() => getWibTodayDateString());
  const [isVideoWall, setIsVideoWall] = useState<boolean>(initialVideoWall);
  const [videoWallMode, setVideoWallMode] = useState<'summary' | 'official'>(initialVideoWallMode);
  const [demoPreferred, setDemoPreferred] = useState<boolean>(() => isRekapDemoSeedPreferred());
  const [hoveredPosId, setHoveredPosId] = useState<string | null>(null);
  const [printTimeLabel, setPrintTimeLabel] = useState<string>(() =>
    formatWibTimestampLong(new Date())
  );
  const [refreshing, setRefreshing] = useState(false);

  // Sinkronkan mode video wall saat prop initialVideoWall / hash berubah
  useEffect(() => {
    setIsVideoWall(initialVideoWall);
    setVideoWallMode(initialVideoWallMode);
  }, [initialVideoWall, initialVideoWallMode]);

  // Deteksi perubahan tanggal hari ini secara otomatis (mis. melewati tengah malam saat melihat "Hari ini")
  useEffect(() => {
    const timer = window.setInterval(() => {
      const currentWibToday = getWibTodayDateString();
      if (currentWibToday !== todayDate) {
        const wasViewingToday = selectedDate === todayDate;
        setTodayDate(currentWibToday);
        if (wasViewingToday) {
          setSelectedDate(currentWibToday);
        }
      }
    }, 15000);
    return () => window.clearInterval(timer);
  }, [todayDate, selectedDate]);

  const demoLogs = useMemo(() => {
    if (!REKAP_DEMO_SEED_ENABLED || !demoPreferred) return [];
    return buildRekapDemoLogs(todayDate);
  }, [demoPreferred, todayDate]);

  const computed = useMemo(
    () =>
      computeRekapHarianPerPos({
        selectedDate,
        todayDate,
        registry,
        liveLogs: passengerLogs,
        demoLogs,
        assignments,
      }),
    [selectedDate, todayDate, registry, passengerLogs, demoLogs, assignments]
  );

  const handleOpenVideoWall = (mode: 'summary' | 'official' = 'summary') => {
    setVideoWallMode(mode);
    setIsVideoWall(true);
    const targetHash = mode === 'official' ? '#video-wall-resmi' : '#video-wall';
    if (typeof window !== 'undefined' && window.location.hash !== targetHash) {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}${targetHash}`
      );
    }
  };

  const handleExitVideoWall = useCallback(() => {
    setIsVideoWall(false);
    if (
      typeof window !== 'undefined' &&
      (window.location.hash === '#video-wall' || window.location.hash === '#video-wall-resmi')
    ) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    }
    onExitVideoWall?.();
  }, [onExitVideoWall]);

  const handleAutoRolloverDate = useCallback((newToday: string) => {
    setTodayDate(newToday);
    setSelectedDate(newToday);
  }, []);

  const handleToggleDemoSeed = () => {
    const next = !demoPreferred;
    setDemoPreferred(next);
    setRekapDemoSeedPreferred(next);
  };

  const handleManualRefresh = async () => {
    if (!onRefreshLogs || refreshing) return;
    setRefreshing(true);
    try {
      await onRefreshLogs();
    } finally {
      setRefreshing(false);
    }
  };

  const handlePrint = () => {
    const p = getWibParts(new Date());
    setPrintTimeLabel(`${formatShortDateId(p.dateStr)} ${p.timeHm}`);
    window.setTimeout(() => {
      window.print();
    }, 40);
  };

  if (isVideoWall) {
    return (
      <RekapHarianPosVideoWall
        computed={computed}
        liveLogs={passengerLogs}
        operation={operation}
        shiftConfig={shiftConfig}
        initialViewMode={videoWallMode}
        onExit={handleExitVideoWall}
        onRefreshLogs={onRefreshLogs}
        onAutoRolloverDate={handleAutoRolloverDate}
      />
    );
  }

  // Pisahkan skala grafik Penumpang (Stasiun + Terminal) dan Kendaraan (Toll)
  const passengerRows = computed.rows.filter((r) => r.pos.unit === 'penumpang');
  const tollRows = computed.rows.filter((r) => r.pos.unit === 'kendaraan');

  const passengerMaxRaw = Math.max(
    1,
    ...passengerRows.flatMap((r) => [r.totalH1 ?? 0, r.totalSelected ?? 0])
  );
  const passengerAxisMax = computeNiceAxisMax(passengerMaxRaw);

  const tollMaxRaw = Math.max(
    1,
    ...tollRows.flatMap((r) => [r.totalH1 ?? 0, r.totalSelected ?? 0])
  );
  const tollAxisMax = computeNiceAxisMax(tollMaxRaw);

  const isViewingToday = selectedDate === todayDate;

  return (
    <div className="w-full max-w-full overflow-x-hidden space-y-5">
      <div id="rekap-harian-pos-print-area" className="space-y-4">
        {/* Header khusus cetak (A4 lanskap) */}
        <div className="hidden print:flex items-end justify-between border-b-2 border-slate-900 pb-2 mb-2">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
              Posko Angkutan Nataru 2026/2027 · Dinas Perhubungan Provinsi Banten
            </div>
            <h1 className="text-lg font-extrabold text-slate-950 leading-tight">
              Rekap Harian per Pos
            </h1>
          </div>
          <div className="text-right text-[10px] text-slate-800 leading-snug">
            <div>
              Tanggal laporan: <strong>{formatLongDateId(computed.selectedDate)}</strong> · dibandingkan dengan{' '}
              <strong>{formatLongDateId(computed.previousDate)}</strong> · dicetak {printTimeLabel} WIB
            </div>
            <div className="text-slate-600">{REKAP_POSKO_SCHEDULE_META.skNumber}</div>
          </div>
        </div>

        {/* Header Layar */}
        <section className="no-print bg-white/95 dark:bg-[#1E1E24] border border-[#EADFD7] dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <ScrollWordRevealTitle
                as="h2"
                text="Rekap Harian per Pos"
                className="text-lg sm:text-xl font-extrabold text-[#2B1D18] dark:text-slate-100 tracking-tight"
              />
              {computed.usingDemoData && (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold tracking-wide uppercase bg-amber-100 dark:bg-amber-950/80 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
                  DATA UJI COBA
                </span>
              )}
            </div>
            <p className="text-xs text-stone-600 dark:text-slate-400">
              Posko Angkutan Nataru 2026/2027 · Dishub Provinsi Banten · {REKAP_POSKO_SCHEDULE_META.operationPeriodLabel}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {REKAP_DEMO_SEED_ENABLED && (
              <button
                type="button"
                onClick={handleToggleDemoSeed}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl border border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-[#24242C] text-stone-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                {demoPreferred ? 'Sembunyikan Data Uji Coba' : 'Tampilkan Data Uji Coba'}
              </button>
            )}
            {onRefreshLogs && (
              <button
                type="button"
                onClick={() => void handleManualRefresh()}
                disabled={refreshing}
                aria-label="Muat ulang data"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl border border-stone-200 dark:border-slate-700 bg-white dark:bg-[#24242C] text-stone-700 dark:text-slate-200 hover:bg-stone-50 dark:hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Muat ulang</span>
              </button>
            )}
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-stone-300 dark:border-slate-700 bg-white dark:bg-[#24242C] text-stone-800 dark:text-slate-100 hover:bg-stone-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-[#C23B26]" />
              <span>Cetak / Ekspor PDF</span>
            </button>
            <button
              type="button"
              onClick={() => handleOpenVideoWall('summary')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-[#2B1D18] dark:bg-slate-800 hover:bg-stone-800 dark:hover:bg-slate-700 text-white transition-colors shadow-2xs cursor-pointer"
            >
              <MonitorPlay className="w-3.5 h-3.5 text-amber-300" />
              <span>Mode video wall</span>
            </button>
            <button
              type="button"
              onClick={() => handleOpenVideoWall('official')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-[#C23B26] hover:bg-[#A9311E] text-white transition-colors shadow-2xs cursor-pointer"
            >
              <LayoutGrid className="w-3.5 h-3.5 text-amber-200" />
              <span>Video Wall Resmi</span>
            </button>
          </div>
        </section>

        {/* 1. FILTER TANGGAL */}
        <section className="no-print bg-white/95 dark:bg-[#1E1E24] border border-[#EADFD7] dark:border-slate-800 rounded-2xl p-3.5 sm:p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor="rekap-pos-date-picker"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-700 dark:text-slate-300 mr-1"
            >
              <Calendar className="w-4 h-4 text-[#C23B26]" />
              <span>Tanggal Laporan</span>
            </label>

            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedDate((prev) => shiftIsoDate(prev, -1))}
                title="Sehari sebelumnya"
                aria-label="Sehari sebelumnya"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-[#24242C] text-stone-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sehari sebelumnya</span>
              </button>

              <input
                id="rekap-pos-date-picker"
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  if (e.target.value) setSelectedDate(e.target.value);
                }}
                className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-[#24242C] text-stone-900 dark:text-slate-100 font-mono"
              />

              <button
                type="button"
                onClick={() => setSelectedDate((prev) => shiftIsoDate(prev, 1))}
                title="Sehari sesudahnya"
                aria-label="Sehari sesudahnya"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-[#24242C] text-stone-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <span className="hidden sm:inline">Sehari sesudahnya</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setSelectedDate(todayDate)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                isViewingToday
                  ? 'bg-[#C23B26] border-[#C23B26] text-white'
                  : 'bg-white dark:bg-[#24242C] border-stone-300 dark:border-slate-700 text-stone-700 dark:text-slate-200 hover:bg-stone-50 dark:hover:bg-slate-800'
              }`}
            >
              Hari ini
            </button>
          </div>

          <div className="text-xs text-stone-600 dark:text-slate-300">
            Menampilkan{' '}
            <span className="font-bold text-stone-900 dark:text-white">
              {computed.labelSelected} ({formatShortDateId(computed.selectedDate)})
            </span>{' '}
            dibandingkan H-1{' '}
            <span className="font-semibold text-stone-800 dark:text-slate-200">
              {computed.labelPrevious} ({formatShortDateId(computed.previousDate)})
            </span>
          </div>
        </section>

        {/* 4. RINGKASAN (3 KARTU DI ATAS GRAFIK) */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-3 rekap-print-summary">
          {/* Kartu 1: Pos sudah input */}
          <AnimatedCard
            index={0}
            className="bg-white/95 dark:bg-[#1E1E24] border border-[#EADFD7] dark:border-slate-800 rounded-2xl p-4 shadow-2xs hover:shadow-md transition-shadow flex flex-col justify-between rekap-print-card"
          >
            <div className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400">
              Pos Sudah Input
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <span className="text-2xl sm:text-[28px] font-extrabold text-[#2B1D18] dark:text-white tabular-nums leading-none">
                {computed.summary.reportedCount} / {computed.summary.totalPosCount}
              </span>
              <span className="text-xs font-semibold tabular-nums whitespace-nowrap">
                <span className="text-emerald-700 dark:text-emerald-400">
                  ▲ {computed.summary.upCount} naik
                </span>
                <span className="text-stone-400 mx-1">·</span>
                <span className="text-rose-700 dark:text-rose-400">
                  ▼ {computed.summary.downCount} turun
                </span>
              </span>
            </div>
            <div className="mt-1.5 text-[11px] text-stone-500 dark:text-slate-400">
              {computed.summary.pendingCount > 0
                ? `${computed.summary.pendingCount} pos belum input pada ${computed.labelSelected.toLowerCase()}`
                : 'Seluruh pos sudah mengisi laporan'}
            </div>
          </AnimatedCard>

          {/* Kartu 2: Total penumpang (Stasiun + Terminal) */}
          <AnimatedCard
            index={1}
            className="bg-white/95 dark:bg-[#1E1E24] border border-[#EADFD7] dark:border-slate-800 rounded-2xl p-4 shadow-2xs hover:shadow-md transition-shadow flex flex-col justify-between rekap-print-card"
          >
            <div className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400">
              Total Penumpang (Stasiun + Terminal + Pelabuhan)
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <span className="text-2xl sm:text-[28px] font-extrabold text-[#2B1D18] dark:text-white tabular-nums leading-none">
                {computed.summary.totalPassengersSelected !== null
                  ? formatNumberId(computed.summary.totalPassengersSelected)
                  : '—'}
              </span>
              <DeltaBadge deltaPct={computed.summary.passengersDeltaPct} />
            </div>
            <div className="mt-1.5 text-[11px] text-stone-500 dark:text-slate-400">
              {computed.summary.passengersComparableCount > 0
                ? `Selisih dihitung dari ${computed.summary.passengersComparableCount} pos yang memiliki data di kedua hari`
                : 'Menunggu kelengkapan data 2 hari untuk pembanding'}
            </div>
          </AnimatedCard>

          {/* Kartu 3: Total kendaraan tol */}
          <AnimatedCard
            index={2}
            className="bg-white/95 dark:bg-[#1E1E24] border border-[#EADFD7] dark:border-slate-800 rounded-2xl p-4 shadow-2xs hover:shadow-md transition-shadow flex flex-col justify-between rekap-print-card"
          >
            <div className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400">
              Total Kendaraan Tol
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <span className="text-2xl sm:text-[28px] font-extrabold text-[#2B1D18] dark:text-white tabular-nums leading-none">
                {computed.summary.totalTollSelected !== null
                  ? formatNumberId(computed.summary.totalTollSelected)
                  : '—'}
              </span>
              <DeltaBadge deltaPct={computed.summary.tollDeltaPct} />
            </div>
            <div className="mt-1.5 text-[11px] text-stone-500 dark:text-slate-400">
              PT Astra Infra Toll Road · satuan kendaraan
            </div>
          </AnimatedCard>
        </section>

        {/* Empty state bersih bila tanggal terpilih & H-1 sama-sama tidak punya laporan */}
        {!computed.hasAnyDataInPeriod ? (
          <section className="bg-white/95 dark:bg-[#1E1E24] border border-[#EADFD7] dark:border-slate-800 rounded-2xl p-8 text-center space-y-2.5">
            <h3 className="text-base font-bold text-[#2B1D18] dark:text-slate-100">
              Belum ada laporan untuk {formatLongDateId(computed.selectedDate)}
            </h3>
            <p className="text-xs text-stone-600 dark:text-slate-400 max-w-lg mx-auto">
              Belum ada data penumpang atau kendaraan yang tercatat untuk tanggal terpilih maupun hari sebelumnya ({formatShortDateId(computed.previousDate)}).
            </p>
            {!isViewingToday && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setSelectedDate(todayDate)}
                  className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-[#C23B26] hover:bg-[#A9311E] text-white cursor-pointer"
                >
                  Kembali ke Hari ini
                </button>
              </div>
            )}
          </section>
        ) : (
          <>
            {/* 2. GRAFIK PERBANDINGAN */}
            <section className="bg-white/95 dark:bg-[#1E1E24] border border-[#EADFD7] dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-2xs space-y-3 rekap-print-chart">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <ScrollWordRevealTitle
                    as="h3"
                    text={`Grafik Perbandingan ${computed.labelPrevious} vs ${computed.labelSelected} per Pos`}
                    className="text-sm sm:text-base font-bold text-[#2B1D18] dark:text-slate-100"
                  />
                  <p className="text-[11px] text-stone-500 dark:text-slate-400">
                    Arahkan kursor atau ketuk batang grafik untuk melihat angka detail per pos.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-stone-700 dark:text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-xs bg-slate-400 dark:bg-slate-500 inline-block" />
                    <span>
                      {computed.labelPrevious} ({formatShortDateId(computed.previousDate)})
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-xs bg-[#C23B26] dark:bg-[#F97316] inline-block" />
                    <span>
                      {computed.labelSelected} ({formatShortDateId(computed.selectedDate)})
                    </span>
                  </span>
                </div>
              </div>

              {/* Kontainer scroll horizontal khusus grafik di layar sempit */}
              <div className="w-full overflow-x-auto pb-1">
                <div className="min-w-[820px] flex items-stretch gap-3 pt-2">
                  {/* Zona Skala Penumpang (Stasiun + Terminal) */}
                  <div className="flex-1 flex flex-col">
                    <div className="flex items-center justify-between text-[10px] font-semibold text-stone-500 dark:text-slate-400 mb-1.5 px-1">
                      <span>Skala Penumpang (Stasiun, Terminal &amp; Pelabuhan)</span>
                      <span className="font-mono tabular-nums">
                        Maks {formatNumberId(passengerAxisMax)} pnp
                      </span>
                    </div>

                    <div className="relative h-[225px] flex items-end gap-1.5 border-b border-stone-300 dark:border-slate-700 px-1 pt-9">
                      {/* Garis kisi horizontal */}
                      {[0.25, 0.5, 0.75, 1].map((ratio) => (
                        <div
                          key={ratio}
                          aria-hidden="true"
                          className="pointer-events-none absolute left-0 right-0 border-t border-dashed border-stone-200 dark:border-slate-800"
                          style={{bottom: `${ratio * 176}px`}}
                        >
                          <span className="text-[9px] font-mono tabular-nums text-stone-400 dark:text-slate-500 bg-white/90 dark:bg-[#1E1E24] pr-1 -translate-y-2 inline-block">
                            {formatNumberId(Math.round(passengerAxisMax * ratio))}
                          </span>
                        </div>
                      ))}

                      {passengerRows.map((row) => (
                        <GroupedBarColumn
                          key={row.pos.id}
                          row={row}
                          axisMax={passengerAxisMax}
                          labelPrevious={computed.labelPrevious}
                          labelSelected={computed.labelSelected}
                          isHovered={hoveredPosId === row.pos.id}
                          onHover={setHoveredPosId}
                        />
                      ))}
                    </div>

                    {/* Label sumbu X Penumpang */}
                    <div className="grid gap-1.5 px-1 pt-2" style={{gridTemplateColumns: `repeat(${passengerRows.length}, minmax(0, 1fr))`}}>
                      {passengerRows.map((row) => (
                        <div key={row.pos.id} className="text-center px-0.5">
                          <div className="text-[11px] font-semibold text-stone-800 dark:text-slate-200 leading-tight">
                            {row.pos.shortName}
                          </div>
                          <div className="text-[10px] text-stone-500 dark:text-slate-400">
                            {row.pos.moda}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Zona Skala Kendaraan (Toll) — Skala Sendiri */}
                  {tollRows.length > 0 && (
                    <div className="w-[155px] shrink-0 pl-3 border-l border-dashed border-stone-300 dark:border-slate-700 flex flex-col">
                      <div className="flex items-center justify-between text-[10px] font-semibold text-sky-800 dark:text-sky-300 mb-1.5">
                        <span>Skala sendiri</span>
                        <span className="font-mono tabular-nums">
                          {formatNumberId(tollAxisMax)} kend
                        </span>
                      </div>

                      <div className="relative h-[225px] flex items-end gap-2 border-b border-stone-300 dark:border-slate-700 px-1 pt-9">
                        {[0.25, 0.5, 0.75, 1].map((ratio) => (
                          <div
                            key={ratio}
                            aria-hidden="true"
                            className="pointer-events-none absolute left-0 right-0 border-t border-dashed border-sky-200/70 dark:border-sky-900/50"
                            style={{bottom: `${ratio * 176}px`}}
                          />
                        ))}

                        {tollRows.map((row) => (
                          <GroupedBarColumn
                            key={row.pos.id}
                            row={row}
                            axisMax={tollAxisMax}
                            labelPrevious={computed.labelPrevious}
                            labelSelected={computed.labelSelected}
                            isHovered={hoveredPosId === row.pos.id}
                            onHover={setHoveredPosId}
                            accentToll
                          />
                        ))}
                      </div>

                      <div className="pt-2 text-center">
                        {tollRows.map((row) => (
                          <div key={row.pos.id}>
                            <div className="text-[11px] font-semibold text-stone-800 dark:text-slate-200 leading-tight">
                              {row.pos.shortName}
                            </div>
                            <div className="text-[10px] text-sky-700 dark:text-sky-400 font-semibold">
                              Toll (kend.)
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* 3. TABEL HASIL INPUT HARIAN */}
            <section className="bg-white/95 dark:bg-[#1E1E24] border border-[#EADFD7] dark:border-slate-800 rounded-2xl shadow-2xs overflow-hidden rekap-print-table">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-stone-50/90 dark:bg-[#16161B] border-b border-[#EADFD7] dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-stone-600 dark:text-slate-300">
                      <th className="py-3 px-3.5">Nama Pos / Simpul</th>
                      <th className="py-3 px-3">Moda</th>
                      <th className="py-3 px-3">Petugas Penginput</th>
                      <th className="py-3 px-3 text-right whitespace-nowrap">
                        Total {computed.labelPrevious}
                      </th>
                      <th className="py-3 px-3 text-right whitespace-nowrap">
                        Total {computed.labelSelected}
                      </th>
                      <th className="py-3 px-3 text-right whitespace-nowrap">Selisih (%)</th>
                      <th className="py-3 px-3.5 text-right whitespace-nowrap">
                        Waktu Input Terakhir
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 dark:divide-slate-800/80 text-xs">
                    {computed.rows.map((row) => (
                      <tr
                        key={row.pos.id}
                        className="hover:bg-amber-50/40 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-2.5 px-3.5 align-top">
                          <div className="font-bold text-[#2B1D18] dark:text-slate-100">
                            {row.pos.name}
                          </div>
                          <div className="text-[11px] text-stone-500 dark:text-slate-400">
                            {row.pos.location}
                          </div>
                          {row.pos.moda === 'Pelabuhan' &&
                            row.asdpRoda2Selected !== null &&
                            row.asdpRoda2Selected !== undefined && (
                              <div className="text-[10px] font-mono font-semibold text-cyan-700 dark:text-cyan-400 mt-0.5">
                                R2: {formatNumberId(row.asdpRoda2Selected)} · R≥4:{' '}
                                {formatNumberId(row.asdpRoda4Selected ?? 0)}
                              </div>
                            )}
                        </td>

                        <td className="py-2.5 px-3 align-top">
                          <ModaTag moda={row.pos.moda} />
                        </td>

                        <td className="py-2.5 px-3 align-top max-w-[290px]">
                          <div className="font-semibold text-stone-900 dark:text-slate-100">
                            {row.officerInfo.officerName}
                          </div>
                          <div className="text-[11px] text-stone-500 dark:text-slate-400 leading-snug">
                            {row.officerInfo.subtitle}
                          </div>
                        </td>

                        <td className="py-2.5 px-3 align-top text-right font-mono tabular-nums text-stone-700 dark:text-slate-300 whitespace-nowrap">
                          {row.totalH1 !== null ? formatNumberId(row.totalH1) : '—'}
                        </td>

                        <td className="py-2.5 px-3 align-top text-right whitespace-nowrap">
                          {row.totalSelected !== null ? (
                            <span className="font-mono font-bold tabular-nums text-[#2B1D18] dark:text-white">
                              {formatNumberId(row.totalSelected)}
                            </span>
                          ) : row.status === 'pending' ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
                              Belum input
                            </span>
                          ) : (
                            <span className="font-mono text-stone-400 dark:text-slate-500">—</span>
                          )}
                        </td>

                        <td className="py-2.5 px-3 align-top text-right whitespace-nowrap">
                          {row.status === 'new' ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-sky-100 dark:bg-sky-950/70 text-sky-900 dark:text-sky-300 border border-sky-300 dark:border-sky-700">
                              Baru
                            </span>
                          ) : (
                            <DeltaBadge deltaPct={row.deltaPct} />
                          )}
                        </td>

                        <td className="py-2.5 px-3.5 align-top text-right font-mono tabular-nums text-stone-600 dark:text-slate-300 whitespace-nowrap">
                          {row.lastInputAt ? formatWibTimestampLong(row.lastInputAt) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="px-4 py-2.5 bg-stone-50/70 dark:bg-[#16161B] border-t border-[#EADFD7] dark:border-slate-800 text-[11px] text-stone-600 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2">
                <span>
                  Satuan: <strong>penumpang</strong> untuk Stasiun, Terminal, dan Pelabuhan (ASDP);{' '}
                  <strong>kendaraan</strong> untuk Jalan Tol (PT Astra Infra Toll Road).
                </span>
                <span>
                  {REKAP_POSKO_SCHEDULE_META.shift1Label} · {REKAP_POSKO_SCHEDULE_META.shift2Label}
                </span>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}

function GroupedBarColumn({
  row,
  axisMax,
  labelPrevious,
  labelSelected,
  isHovered,
  onHover,
  accentToll = false,
}: {
  row: RekapPosRow;
  axisMax: number;
  labelPrevious: string;
  labelSelected: string;
  isHovered: boolean;
  onHover: (id: string | null) => void;
  accentToll?: boolean;
}) {
  const maxBarPx = 172;
  const h1Px =
    row.totalH1 !== null ? Math.max(4, Math.round((row.totalH1 / axisMax) * maxBarPx)) : 0;
  const selPx =
    row.totalSelected !== null
      ? Math.max(4, Math.round((row.totalSelected / axisMax) * maxBarPx))
      : 0;

  return (
    <div
      tabIndex={0}
      role="group"
      aria-label={`${row.pos.name}: ${labelPrevious} ${row.totalH1 !== null ? formatNumberId(row.totalH1) : 'kosong'}, ${labelSelected} ${row.totalSelected !== null ? formatNumberId(row.totalSelected) : 'belum input'}`}
      onMouseEnter={() => onHover(row.pos.id)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(row.pos.id)}
      onBlur={() => onHover(null)}
      onClick={() => onHover(isHovered ? null : row.pos.id)}
      className="relative flex-1 h-full flex flex-col items-center justify-end group outline-none cursor-pointer"
    >
      {/* Tooltip saat hover / fokus / tap */}
      {isHovered && (
        <div className="no-print absolute bottom-full mb-1 z-30 w-52 p-2.5 rounded-xl bg-slate-900 dark:bg-slate-950 text-white text-[11px] shadow-xl border border-slate-700 pointer-events-none">
          <div className="font-bold text-white leading-tight">{row.pos.name}</div>
          <div className="text-[10px] text-slate-400 mb-1.5">
            {row.pos.location} · satuan {row.pos.unit}
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-300">{labelPrevious}:</span>
            <span className="font-mono font-semibold tabular-nums">
              {row.totalH1 !== null ? formatNumberId(row.totalH1) : '—'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 mt-0.5">
            <span className="text-amber-300">{labelSelected}:</span>
            <span className="font-mono font-bold tabular-nums">
              {row.totalSelected !== null ? formatNumberId(row.totalSelected) : 'Belum input'}
            </span>
          </div>
          {row.deltaPct !== null && (
            <div className="flex items-center justify-between gap-2 mt-1 pt-1 border-t border-slate-800">
              <span className="text-slate-400">Selisih:</span>
              <span
                className={`font-mono font-bold tabular-nums ${
                  row.deltaPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {row.deltaPct > 0 ? '▲ ' : row.deltaPct < 0 ? '▼ ' : ''}
                {formatDeltaPercentId(row.deltaPct)}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Badge selisih di atas kelompok batang */}
      <div className="mb-1.5 min-h-[22px] flex items-center justify-center">
        {row.status === 'pending' ? (
          <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-700 whitespace-nowrap">
            Belum input
          </span>
        ) : row.status === 'new' ? (
          <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-sky-100 dark:bg-sky-950 text-sky-900 dark:text-sky-300 border border-sky-300 dark:border-sky-700 whitespace-nowrap">
            Baru
          </span>
        ) : row.deltaPct !== null ? (
          <DeltaBadge deltaPct={row.deltaPct} compact />
        ) : (
          <span className="text-[10px] text-stone-400">—</span>
        )}
      </div>

      {/* Dua batang berkelompok (H-1 dan Tanggal Terpilih) */}
      <div className="flex items-end justify-center gap-1 w-full px-1">
        <div
          className={`w-[14px] sm:w-[16px] rounded-t transition-all ${
            row.totalH1 !== null
              ? 'bg-slate-400 dark:bg-slate-500 group-hover:bg-slate-500 dark:group-hover:bg-slate-400'
              : 'bg-transparent'
          }`}
          style={{height: `${h1Px}px`}}
        />
        <div
          className={`w-[14px] sm:w-[16px] rounded-t transition-all ${
            row.totalSelected !== null
              ? accentToll
                ? 'bg-sky-600 dark:bg-sky-500 group-hover:bg-sky-700'
                : 'bg-[#C23B26] dark:bg-[#F97316] group-hover:bg-[#A9311E]'
              : 'bg-transparent'
          }`}
          style={{height: `${selPx}px`}}
        />
      </div>
    </div>
  );
}

function DeltaBadge({
  deltaPct,
  compact = false,
}: {
  deltaPct: number | null;
  compact?: boolean;
}) {
  if (deltaPct === null || !Number.isFinite(deltaPct)) {
    return <span className="font-mono text-stone-400 dark:text-slate-500">—</span>;
  }

  const isUp = deltaPct > 0.0001;
  const isDown = deltaPct < -0.0001;
  const text = formatDeltaPercentId(deltaPct);

  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-full font-mono font-bold tabular-nums whitespace-nowrap border ${
        compact ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-0.5 text-[11px]'
      } ${
        isUp
          ? 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
          : isDown
            ? 'bg-rose-50 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800'
            : 'bg-stone-100 dark:bg-slate-800 text-stone-700 dark:text-slate-300 border-stone-200 dark:border-slate-700'
      }`}
    >
      <span aria-hidden="true">{isUp ? '▲' : isDown ? '▼' : '•'}</span>
      <span>{text}</span>
    </span>
  );
}

function ModaTag({moda}: {moda: RekapPosRegistryItem['moda']}) {
  const styles =
    moda === 'Stasiun'
      ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800'
      : moda === 'Toll'
        ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-800'
        : moda === 'Pelabuhan'
          ? 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-800 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800'
          : moda === 'Bandara'
            ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 border-purple-200 dark:border-purple-800'
            : 'bg-stone-100 dark:bg-slate-800 text-stone-700 dark:text-slate-200 border-stone-200 dark:border-slate-700';

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border whitespace-nowrap ${styles}`}
    >
      {moda}
    </span>
  );
}

function computeNiceAxisMax(rawMax: number): number {
  if (rawMax <= 10) return 10;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawMax)));
  const fraction = rawMax / magnitude;
  let niceFraction = 10;
  if (fraction <= 1.2) niceFraction = 1.2;
  else if (fraction <= 1.5) niceFraction = 1.5;
  else if (fraction <= 2) niceFraction = 2;
  else if (fraction <= 2.5) niceFraction = 2.5;
  else if (fraction <= 3) niceFraction = 3;
  else if (fraction <= 4) niceFraction = 4;
  else if (fraction <= 5) niceFraction = 5;
  else if (fraction <= 6) niceFraction = 6;
  else if (fraction <= 8) niceFraction = 8;
  return Math.ceil(niceFraction * magnitude);
}
