import React, {useEffect, useMemo, useState} from 'react';
import {BarChart3, BookOpen, Camera, ChevronRight, Plane, Plus, TrendingUp, X} from 'lucide-react';
import {
  computeNataruComparison,
  type NataruComparisonFilters,
} from '../lib/nataruComparisonData';
import type {BantenTrafficSnapshot} from '../lib/bantenTraffic';
import {formatTrafficMinutes} from '../lib/bantenTraffic';
import {
  computeLalinStatusRecap,
  type LalinStatusRecap,
} from '../lib/operationalSummary';
import type {Attendance, Operation, PassengerLog, Posko, PoskoChatMessage} from '../types/posko';
import {isPosPjlType} from '../types/posko';
import {
  buildDateRangeList,
  extractTimestampMs,
  formatEffectiveDatesSummary,
  formatRelativeTimeId,
  getOperationEffectiveDates,
  getTodayDateString,
} from '../lib/validation';
import type {BantenWeatherSnapshot} from '../lib/bantenWeather';
import {BantenWeatherSummaryCard} from './BantenWeatherWidget';
import {
  BANTEN_REFERENCE_AIRFIELDS,
  BUDIARTO_AIRPORT_CENTER,
  CGK_RUNWAY_CENTER,
  PONDOK_CABE_AIRPORT_CENTER,
  formatFlightPhaseLabel,
  type AirportId,
  type BantenFlightSnapshot,
} from '../lib/bantenFlights';

interface NataruSidebarWidgetProps {
  poskos: Posko[];
  passengerLogs: PassengerLog[];
  attendances?: Attendance[];
  poskoChats?: PoskoChatMessage[];
  activeOperation: Operation | null;
  posPamCount: number;
  presentPoskoCount: number;
  dataHubCount: number;
  reportedHubCount: number;
  totalPassengers2026: number;
  totalArrivals2026: number;
  totalDepartures2026: number;
  totalTollVehicles2026?: number;
  assignmentsCount: number;
  bantenTraffic: BantenTrafficSnapshot;
  lalinRecap?: LalinStatusRecap;
  canViewPassengerData: boolean;
  canAttend: boolean;
  canInputPassenger: boolean;
  isAuthenticated: boolean;
  onOpenNataruTab?: () => void;
  onOpenCheckIn?: () => void;
  onOpenAddPassenger?: () => void;
  onOpenInputGuide?: () => void;
  onFocusTrafficPoint?: (lat: number, lng: number, label: string) => void;
  weatherSnapshot?: BantenWeatherSnapshot | null;
  weatherLoading?: boolean;
  onRefreshWeather?: () => void;
  onOpenWeatherModal?: () => void;
  flightSnapshot?: BantenFlightSnapshot | null;
  onOpenFlightSchedule?: () => void;
  refAirfieldsLayerEnabled?: boolean;
  onToggleRefAirfieldsLayer?: () => void;
  onClose?: () => void;
}

type WidgetNodeKey = 'tol-cikupa' | 'asdp-pax' | 'trm-pakupatan' | 'sts-rangkasbitung';
type YearMode = '2025' | '2026' | 'banding';

const WIDGET_NODES: Array<{
  id: WidgetNodeKey;
  shortLabel: string;
  title: string;
  unitLabel: string;
}> = [
  {id: 'tol-cikupa', shortLabel: 'Cikupa', title: 'Tol Gate Cikupa', unitLabel: 'kend'},
  {id: 'asdp-pax', shortLabel: 'ASDP', title: 'ASDP Merak (Pnp)', unitLabel: 'orang'},
  {id: 'trm-pakupatan', shortLabel: 'Terminal', title: 'Trm. Pakupatan', unitLabel: 'pnp'},
  {id: 'sts-rangkasbitung', shortLabel: 'Stasiun', title: 'St. Rangkasbitung', unitLabel: 'pnp'},
];

function formatCompact(val: number): string {
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}jt`;
  if (val >= 10_000) return `${(val / 1_000).toFixed(1)}rb`;
  return val.toLocaleString('id-ID');
}

function makeNodeComparison(
  poskos: Posko[],
  passengerLogs: PassengerLog[],
  nodeId: string,
  metricFamily: 'penumpang' | 'kendaraan',
  activeOperation: Operation | null
) {
  const filters: NataruComparisonFilters = {
    group: 'Semua',
    nodeId,
    metricFamily,
    direction: 'jumlah',
    period: 'total',
    startDayIndex: 0,
    endDayIndex: 8,
    operationId: activeOperation?.id || 'ALL',
  };
  return computeNataruComparison({poskos, passengerLogs, filters, activeOperation});
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function formatShortIdDate(iso?: string | null): string {
  if (!iso) return '';
  const parts = iso.slice(0, 10).split('-');
  if (parts.length !== 3) return iso;
  const day = Number(parts[2]);
  const monthIdx = Number(parts[1]) - 1;
  return `${day} ${SHORT_MONTHS[monthIdx] || parts[1]}`;
}

function NataruSidebarWidgetInner({
  poskos,
  passengerLogs,
  attendances = [],
  poskoChats = [],
  activeOperation,
  posPamCount,
  presentPoskoCount,
  dataHubCount,
  reportedHubCount,
  totalPassengers2026,
  totalArrivals2026,
  totalDepartures2026,
  totalTollVehicles2026 = 0,
  assignmentsCount,
  bantenTraffic,
  lalinRecap,
  canViewPassengerData,
  canAttend,
  canInputPassenger,
  isAuthenticated,
  onOpenNataruTab,
  onOpenCheckIn,
  onOpenAddPassenger,
  onOpenInputGuide,
  onFocusTrafficPoint,
  weatherSnapshot = null,
  weatherLoading = false,
  onRefreshWeather,
  onOpenWeatherModal,
  flightSnapshot = null,
  onOpenFlightSchedule,
  refAirfieldsLayerEnabled = true,
  onToggleRefAirfieldsLayer,
  onClose,
}: NataruSidebarWidgetProps) {
  const [selectedNodeId, setSelectedNodeId] = useState<WidgetNodeKey>('tol-cikupa');
  const [yearMode, setYearMode] = useState<YearMode>('banding');
  const [activeDayIndex, setActiveDayIndex] = useState<number | null>(null);
  const [widgetViewOverride, setWidgetViewOverride] = useState<'live_ops' | 'simpul' | null>(null);
  const [airAirportTab, setAirAirportTab] = useState<'ALL' | AirportId>('ALL');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const widgetView: 'live_ops' | 'simpul' = !canViewPassengerData
    ? 'live_ops'
    : widgetViewOverride ?? (passengerLogs.length === 0 ? 'live_ops' : 'simpul');

  const opYear =
    activeOperation?.startDate?.slice(0, 4) ||
    activeOperation?.endDate?.slice(0, 4) ||
    String(new Date().getFullYear());
  const opPeriodLabel = (() => {
    if (!activeOperation?.startDate || !activeOperation?.endDate) {
      return `Operasi ${opYear}`;
    }
    const eff = getOperationEffectiveDates(activeOperation);
    const fullRange = buildDateRangeList(activeOperation.startDate, activeOperation.endDate, 62);
    if (
      activeOperation.effectiveDates &&
      activeOperation.effectiveDates.length > 0 &&
      eff.length > 0 &&
      eff.length < fullRange.length
    ) {
      return formatEffectiveDatesSummary(eff, activeOperation.startDate, activeOperation.endDate);
    }
    return `${formatShortIdDate(activeOperation.startDate)} – ${formatShortIdDate(activeOperation.endDate)}`;
  })();
  const opShortTitle = activeOperation?.name || `Operasi Posko ${opYear}`;

  const todayStr = getTodayDateString();
  const activeAttendances = useMemo(() => {
    const todayRows = attendances.filter((a) => a.checkInDate === todayStr);
    return (todayRows.length > 0 ? todayRows : attendances).slice(0, 4);
  }, [attendances, todayStr]);

  const posPjlPoskos = useMemo(() => poskos.filter((p) => isPosPjlType(p.type)), [poskos]);
  const posPjlChats = useMemo(() => {
    const pjlIds = new Set(posPjlPoskos.map((p) => p.id));
    return poskoChats
      .filter((c) => c.condition === 'Kereta Lewat' || pjlIds.has(c.poskoId))
      .slice(0, 4);
  }, [poskoChats, posPjlPoskos]);

  const poskoActivityFeed = useMemo(() => {
    const poskosById = new Map(poskos.map((p) => [p.id, p]));
    type ActivityItem = {
      id: string;
      title: string;
      badge: string;
      badgeTone: 'emerald' | 'amber' | 'red' | 'sky';
      snippet: string;
      tsMs: number;
      rawTs: unknown;
      lat?: number;
      lng?: number;
      focusLabel?: string;
    };

    const chatEvents: ActivityItem[] = poskoChats.slice(0, 8).map((c) => {
      const target = poskosById.get(c.poskoId);
      const tone: ActivityItem['badgeTone'] =
        c.condition === 'Macet' || c.condition === 'Kejadian Darurat'
          ? 'red'
          : c.condition === 'Padat' || c.condition === 'Kereta Lewat'
            ? 'amber'
            : 'emerald';
      const tsRaw = c.createdAt;
      return {
        id: `chat-${c.id}`,
        title: c.poskoName || target?.name || 'Laporan Posko',
        badge: c.condition,
        badgeTone: tone,
        snippet: `${c.senderName}: ${c.message || c.templateLabel}`,
        tsMs: extractTimestampMs(tsRaw) ?? 0,
        rawTs: tsRaw,
        lat: typeof c.reportLat === 'number' ? c.reportLat : target?.lat,
        lng: typeof c.reportLng === 'number' ? c.reportLng : target?.lng,
        focusLabel: c.poskoName || target?.name || 'Laporan Posko',
      };
    });

    const attEvents: ActivityItem[] = attendances.slice(0, 8).map((a) => {
      const target = poskosById.get(a.poskoId);
      const tsRaw = a.createdAt || a.capturedAtIso;
      return {
        id: `att-${a.id}`,
        title: a.officerName,
        badge: a.dutyStatus || 'Bertugas',
        badgeTone: 'sky',
        snippet: `${a.attendanceTaskRole || 'Geotag'} · ${a.validationMode === 'mobile_banten' ? 'Patroli Mobile' : a.poskoName}`,
        tsMs: extractTimestampMs(tsRaw) ?? 0,
        rawTs: tsRaw,
        lat: typeof a.lat === 'number' ? a.lat : target?.lat,
        lng: typeof a.lng === 'number' ? a.lng : target?.lng,
        focusLabel: a.officerName,
      };
    });

    return [...chatEvents, ...attEvents]
      .sort((a, b) => b.tsMs - a.tsMs)
      .slice(0, 4);
  }, [poskoChats, attendances, poskos]);

  const cikupaComp = useMemo(
    () => makeNodeComparison(poskos, passengerLogs, 'tol-cikupa', 'kendaraan', activeOperation),
    [poskos, passengerLogs, activeOperation]
  );
  const asdpPaxComp = useMemo(
    () => makeNodeComparison(poskos, passengerLogs, 'asdp-pax', 'penumpang', activeOperation),
    [poskos, passengerLogs, activeOperation]
  );
  const pakupatanComp = useMemo(
    () => makeNodeComparison(poskos, passengerLogs, 'trm-pakupatan', 'penumpang', activeOperation),
    [poskos, passengerLogs, activeOperation]
  );
  const rangkasComp = useMemo(
    () => makeNodeComparison(poskos, passengerLogs, 'sts-rangkasbitung', 'penumpang', activeOperation),
    [poskos, passengerLogs, activeOperation]
  );

  const selectedMeta = WIDGET_NODES.find((n) => n.id === selectedNodeId) || WIDGET_NODES[0];
  const selectedComp =
    selectedNodeId === 'tol-cikupa'
      ? cikupaComp
      : selectedNodeId === 'asdp-pax'
        ? asdpPaxComp
        : selectedNodeId === 'trm-pakupatan'
          ? pakupatanComp
          : rangkasComp;

  const peakDayIndex = useMemo(() => {
    let bestIdx = 0;
    let bestVal = -1;
    selectedComp.dailySeries.forEach((d, idx) => {
      const v =
        yearMode === '2026'
          ? d.val2026 ?? 0
          : yearMode === 'banding'
            ? Math.max(d.val2025 ?? 0, d.val2026 ?? 0)
            : d.val2025 ?? 0;
      if (v > bestVal) {
        bestVal = v;
        bestIdx = idx;
      }
    });
    return bestIdx;
  }, [selectedComp.dailySeries, yearMode]);

  const highlightedIdx = activeDayIndex ?? peakDayIndex;
  const highlightedDay = selectedComp.dailySeries[highlightedIdx] || selectedComp.dailySeries[0];

  const maxBarVal = useMemo(() => {
    let maxV = 0;
    for (const d of selectedComp.dailySeries) {
      if (yearMode === '2025') maxV = Math.max(maxV, d.val2025 ?? 0);
      else if (yearMode === '2026') maxV = Math.max(maxV, d.val2026 ?? 0);
      else maxV = Math.max(maxV, d.val2025 ?? 0, d.val2026 ?? 0);
    }
    return Math.max(1, maxV);
  }, [selectedComp.dailySeries, yearMode]);

  const peaks2025 = useMemo(() => {
    const findPeak = (series: typeof cikupaComp.dailySeries) => {
      let best = series[0];
      for (const item of series) {
        if ((item.val2025 ?? 0) > (best?.val2025 ?? 0)) best = item;
      }
      return best;
    };
    return {
      cikupa: findPeak(cikupaComp.dailySeries),
      asdp: findPeak(asdpPaxComp.dailySeries),
      pakupatan: findPeak(pakupatanComp.dailySeries),
    };
  }, [cikupaComp.dailySeries, asdpPaxComp.dailySeries, pakupatanComp.dailySeries]);

  const effectiveLalinRecap = useMemo(
    () =>
      lalinRecap ??
      computeLalinStatusRecap({
        corridors: bantenTraffic.corridors,
        poskoChats,
        loading: bantenTraffic.loading,
        nowMs,
      }),
    [lalinRecap, bantenTraffic.corridors, bantenTraffic.loading, poskoChats, nowMs]
  );

  const lalinHeadline = useMemo(() => {
    if (effectiveLalinRecap.isSyncing) {
      return {
        primary: 'Sinkronisasi…',
        toneClass: 'text-sky-700 dark:text-sky-400',
        secondary: 'Memuat ruas Banten',
      };
    }
    const {macet, padat, lancar, ramai, rekayasa, darurat} = effectiveLalinRecap;
    let primary = `${lancar} Lancar`;
    let toneClass = 'text-emerald-700 dark:text-emerald-400';
    if (darurat > 0) {
      primary = `${darurat} Darurat`;
      toneClass = 'text-red-700 dark:text-red-400';
    } else if (macet > 0) {
      primary = `${macet} Macet`;
      toneClass = 'text-red-600 dark:text-red-400';
    } else if (rekayasa > 0) {
      primary = `${rekayasa} Rekayasa`;
      toneClass = 'text-violet-700 dark:text-violet-400';
    } else if (padat > 0) {
      primary = `${padat} Padat`;
      toneClass = 'text-amber-600 dark:text-amber-400';
    } else if (ramai > 0) {
      primary = `${ramai} Ramai`;
      toneClass = 'text-amber-700 dark:text-amber-300';
    }

    const parts = [
      `${padat} padat`,
      ...(ramai > 0 ? [`${ramai} ramai`] : []),
      ...(rekayasa > 0 ? [`${rekayasa} rek`] : []),
      `${lancar} lancar`,
    ];
    return {
      primary,
      toneClass,
      secondary: parts.join(' · '),
    };
  }, [effectiveLalinRecap]);

  return (
    <aside className="w-full lg:w-[328px] xl:w-[352px] shrink-0 bg-white/58 dark:bg-stone-950/58 backdrop-blur-md border border-white/60 dark:border-stone-700/60 rounded-2xl shadow-lg flex flex-col min-h-0 overflow-hidden">
      {/* Header Row */}
      <div className="px-3.5 py-2.5 border-b border-slate-900/10 dark:border-white/10 space-y-1.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900 dark:text-stone-100 truncate leading-tight">
            {!isAuthenticated
              ? 'Informasi Lalin Banten'
              : widgetView === 'simpul'
                ? `Data ${opShortTitle}`
                : 'Pantauan Posko Live'}
          </h2>

          <div className="flex items-center gap-1.5 shrink-0">
            {isAuthenticated && canViewPassengerData ? (
              <div className="inline-flex items-center bg-white/55 dark:bg-stone-900/55 border border-white/60 dark:border-stone-700/50 p-0.5 rounded-lg shrink-0 text-[10px] font-semibold">
                <button
                  type="button"
                  onClick={() => setWidgetViewOverride('live_ops')}
                  className={`px-2 py-1 rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    widgetView === 'live_ops'
                      ? 'bg-[#EA580C] text-white shadow-2xs'
                      : 'text-slate-700 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Operasional
                </button>
                <button
                  type="button"
                  onClick={() => setWidgetViewOverride('simpul')}
                  className={`px-2 py-1 rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    widgetView === 'simpul'
                      ? 'bg-[#1D4ED8] text-white shadow-2xs'
                      : 'text-slate-700 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Simpul
                </button>
              </div>
            ) : (
              <span className="text-[11px] font-mono font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                {isAuthenticated ? 'Lalin Aktif' : 'Info Publik'}
              </span>
            )}
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup panel Informasi Lalu Lintas"
                title="Tutup panel"
                className="w-7 h-7 rounded-lg bg-white/65 dark:bg-stone-900/65 hover:bg-slate-200/80 dark:hover:bg-stone-800 border border-white/70 dark:border-stone-700/60 text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] text-slate-600 dark:text-stone-300 truncate">
            {isAuthenticated && activeOperation
              ? `${activeOperation.name} (${opPeriodLabel})`
              : 'Layanan Informasi Transportasi Provinsi Banten'}
          </p>
          {isAuthenticated && onOpenInputGuide && (
            <button
              type="button"
              onClick={onOpenInputGuide}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-50/90 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/80 border border-sky-200/80 dark:border-sky-800/70 text-[10px] font-bold text-[#1D4ED8] dark:text-sky-300 shrink-0 cursor-pointer transition-colors whitespace-nowrap"
              title="Buka Pedoman Input Data Petugas"
            >
              <BookOpen className="w-3 h-3 shrink-0" />
              <span>Pedoman Input</span>
            </button>
          )}
        </div>
      </div>

      {/* Scroll-safe compact body */}
      <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-2.5 space-y-2.5">
        {/* Compact Stat Strip (strictly public-safe when unauthenticated) */}
        <div className="grid grid-cols-2 gap-1.5">
          {isAuthenticated && (
            <>
              <div className="bg-white/48 dark:bg-stone-900/48 border border-white/60 dark:border-stone-700/55 rounded-xl px-2.5 py-1.5">
                <div className="text-[10px] font-medium text-slate-600 dark:text-stone-300">
                  Pos Pam &amp; PJL
                </div>
                <div className="flex items-baseline justify-between gap-1 mt-0.5">
                  <span className="text-sm font-bold font-mono tabular-nums text-[#1D4ED8] dark:text-sky-400">
                    {posPamCount}
                  </span>
                  <span className="text-[10px] text-slate-600 dark:text-stone-300 font-mono tabular-nums truncate">
                    {presentPoskoCount} hadir
                  </span>
                </div>
              </div>

              <div className="bg-white/48 dark:bg-stone-900/48 border border-white/60 dark:border-stone-700/55 rounded-xl px-2.5 py-1.5">
                <div className="text-[10px] font-medium text-slate-600 dark:text-stone-300">
                  {canViewPassengerData && widgetView === 'simpul' ? 'Simpul Data' : 'Petugas'}
                </div>
                <div className="flex items-baseline justify-between gap-1 mt-0.5">
                  <span className="text-sm font-bold font-mono tabular-nums text-[#1D4ED8] dark:text-sky-400">
                    {canViewPassengerData && widgetView === 'simpul' ? dataHubCount : assignmentsCount}
                  </span>
                  <span className="text-[10px] text-slate-600 dark:text-stone-300 font-mono tabular-nums truncate">
                    {canViewPassengerData && widgetView === 'simpul' ? `${reportedHubCount} terisi` : 'terjadwal'}
                  </span>
                </div>
              </div>
            </>
          )}

          {isAuthenticated && canViewPassengerData && (
            <div className="bg-white/48 dark:bg-stone-900/48 border border-white/60 dark:border-stone-700/55 rounded-xl px-2.5 py-1.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-medium text-slate-600 dark:text-stone-300 truncate">
                  Penumpang {opYear}
                </span>
                {totalTollVehicles2026 > 0 && (
                  <span className="text-[9px] font-mono tabular-nums text-[#1D4ED8] dark:text-sky-400 shrink-0">
                    +{formatCompact(totalTollVehicles2026)} tol
                  </span>
                )}
              </div>
              <div className="flex items-baseline justify-between gap-1 mt-0.5">
                <span className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-stone-100">
                  {formatCompact(totalPassengers2026)}
                </span>
                <span className="text-[10px] text-slate-600 dark:text-stone-300 font-mono tabular-nums truncate">
                  ↓{formatCompact(totalArrivals2026)} ↑{formatCompact(totalDepartures2026)}
                </span>
              </div>
            </div>
          )}

          <div
            className={`${
              isAuthenticated && canViewPassengerData ? '' : 'col-span-2'
            } bg-white/48 dark:bg-stone-900/48 border border-white/60 dark:border-stone-700/55 rounded-xl px-2.5 py-1.5`}
          >
            <div className="text-[10px] font-medium text-slate-600 dark:text-stone-300">
              Lalin Banten
            </div>
            <div className="flex items-baseline justify-between gap-1 mt-0.5">
              <span className={`text-sm font-bold font-mono tabular-nums ${lalinHeadline.toneClass}`}>
                {lalinHeadline.primary}
              </span>
              <span className="text-[10px] text-slate-500 dark:text-stone-400 font-mono tabular-nums truncate">
                {lalinHeadline.secondary}
              </span>
            </div>
          </div>
        </div>

        {/* Banten Weather & Sea Wave Summary Card */}
        <BantenWeatherSummaryCard
          snapshot={weatherSnapshot ?? null}
          loading={weatherLoading}
          onRefresh={onRefreshWeather}
          onOpenDetail={onOpenWeatherModal}
          onFocusLocation={onFocusTrafficPoint}
          variant="sidebar"
        />

        {isAuthenticated && canViewPassengerData && widgetView === 'simpul' ? (
          <>
            {/* Mode Tahun Selector */}
            <div className="flex items-center justify-between gap-1.5 pt-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-stone-400">
                Mode Grafik
              </span>
              <div className="inline-flex items-center bg-white/55 dark:bg-stone-900/55 border border-white/60 dark:border-stone-700/50 p-0.5 rounded-lg text-[10px] font-semibold">
                {(
                  [
                    {id: '2025', label: 'Ref. 2025'},
                    {id: '2026', label: `Live ${opYear}`},
                    {id: 'banding', label: 'Banding'},
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setYearMode(opt.id)}
                    className={`px-2 py-0.5 rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      yearMode === opt.id
                        ? 'bg-[#1D4ED8] text-white shadow-2xs'
                        : 'text-slate-700 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Node Selector Tabs + 9-Day Bar Chart */}
            <div className="pt-2 border-t border-slate-900/10 dark:border-white/10 space-y-2">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-xs font-bold text-slate-900 dark:text-stone-100 truncate">
                  {selectedMeta.title}
                </span>
                <span className="text-[10px] text-slate-600 dark:text-stone-300 shrink-0 font-mono">
                  {opPeriodLabel}
                </span>
              </div>

              {/* 4 quick node switcher buttons */}
              <div className="grid grid-cols-4 gap-1 bg-white/45 dark:bg-stone-900/45 border border-white/55 dark:border-stone-700/50 p-0.5 rounded-lg text-[10px] font-semibold">
                {WIDGET_NODES.map((node) => (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => {
                      setSelectedNodeId(node.id);
                      setActiveDayIndex(null);
                    }}
                    className={`py-1 px-1 rounded-md truncate transition-colors cursor-pointer ${
                      selectedNodeId === node.id
                        ? 'bg-white/85 dark:bg-stone-700/85 text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-700 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {node.shortLabel}
                  </button>
                ))}
              </div>

              {/* Selected Day Highlight Strip */}
              <div className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg bg-sky-500/15 dark:bg-sky-900/35 border border-sky-400/25 text-[11px] font-mono tabular-nums">
                <span className="font-bold text-[#1D4ED8] dark:text-sky-300 truncate">
                  {yearMode === '2026' && selectedComp.isCustomPeriodAligned && highlightedDay?.liveShortLabel && highlightedDay.liveShortLabel !== '-'
                    ? `Ops ${highlightedDay.liveShortLabel}`
                    : `${highlightedDay?.shortLabel} · ${highlightedDay?.dayName}`}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {yearMode === '2025' ? (
                    <span className="font-bold text-[#1D4ED8] dark:text-sky-300">
                      Ref 25: {highlightedDay?.val2025 !== null && highlightedDay?.val2025 !== undefined
                        ? `${highlightedDay.val2025.toLocaleString('id-ID')} ${selectedMeta.unitLabel}`
                        : '-'}
                    </span>
                  ) : yearMode === '2026' ? (
                    <span className="font-bold text-[#E55039] dark:text-[#FF7861]">
                      {highlightedDay?.val2026 !== null && highlightedDay?.val2026 !== undefined
                        ? `${highlightedDay.val2026.toLocaleString('id-ID')} ${selectedMeta.unitLabel}`
                        : 'belum ada data'}
                    </span>
                  ) : (
                    <>
                      <span className="font-bold text-[#1D4ED8] dark:text-sky-300">
                        25: {highlightedDay?.val2025 !== null && highlightedDay?.val2025 !== undefined
                          ? highlightedDay.val2025.toLocaleString('id-ID')
                          : '-'}
                      </span>
                      <span className="text-slate-400">|</span>
                      <span className="font-bold text-[#E55039] dark:text-[#FF7861]">
                        {opYear.slice(-2)}: {highlightedDay?.val2026 !== null && highlightedDay?.val2026 !== undefined
                          ? highlightedDay.val2026.toLocaleString('id-ID')
                          : '-'}
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* 9-Day Interactive Bar Chart */}
              <div className="pt-1">
                <div className="h-[74px] flex items-end gap-1.5 px-0.5">
                  {selectedComp.dailySeries.map((day, idx) => {
                    const v25 = day.val2025 ?? 0;
                    const v26 = day.val2026 ?? 0;
                    const isFocused = idx === highlightedIdx;
                    const useLiveAxis =
                      yearMode === '2026' &&
                      selectedComp.isCustomPeriodAligned &&
                      day.liveShortLabel !== '-';
                    const dayNumLabel = (useLiveAxis ? day.liveShortLabel : day.shortLabel)
                      .split(' ')[0]
                      .replace(/^0/, '');

                    const h25 =
                      yearMode === '2026'
                        ? 0
                        : v25 > 0
                          ? Math.max(12, Math.round((v25 / maxBarVal) * 100))
                          : 4;
                    const h26 =
                      yearMode === '2025'
                        ? 0
                        : v26 > 0
                          ? Math.max(12, Math.round((v26 / maxBarVal) * 100))
                          : 0;

                    return (
                      <button
                        key={day.date2025Iso}
                        type="button"
                        onMouseEnter={() => setActiveDayIndex(idx)}
                        onClick={() => setActiveDayIndex(idx)}
                        title={`Ref 2025 (${day.shortLabel}): ${
                          day.val2025 !== null ? day.val2025.toLocaleString('id-ID') : '-'
                        } · Live ${opYear} (${day.liveShortLabel}): ${
                          day.val2026 !== null ? day.val2026.toLocaleString('id-ID') : '-'
                        }`}
                        className="flex-1 h-full flex flex-col items-center justify-end gap-1 group cursor-pointer focus:outline-none"
                      >
                        <div className="w-full flex-1 flex items-end justify-center gap-0.5">
                          {yearMode !== '2026' && (
                            <div
                              style={{height: `${h25}%`}}
                              className={`w-full rounded-t-md transition-all duration-150 ${
                                isFocused
                                  ? 'bg-[#EA580C] dark:bg-[#F97316]'
                                  : v25 === 0
                                    ? 'bg-slate-200 dark:bg-stone-700'
                                    : 'bg-[#2563EB] group-hover:bg-[#1D4ED8]'
                              }`}
                            />
                          )}
                          {yearMode !== '2025' && (
                            <div
                              style={{height: `${yearMode === '2026' ? h26 || 6 : h26}%`}}
                              className={`w-full rounded-t-md transition-all duration-150 ${
                                v26 > 0
                                  ? 'bg-[#E55039]'
                                  : yearMode === '2026'
                                    ? 'bg-slate-200 dark:bg-stone-700'
                                    : 'hidden'
                              }`}
                            />
                          )}
                        </div>
                        <span
                          className={`text-[9px] font-mono tabular-nums leading-none ${
                            isFocused
                              ? 'font-bold text-[#EA580C] dark:text-[#FB923C]'
                              : 'text-slate-500 dark:text-stone-400'
                          }`}
                        >
                          {dayNumLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Exact Totals Summary (Consistently aligned to selected tab & active operation) */}
              <div className="pt-1.5 border-t border-slate-900/10 dark:border-white/10 space-y-1 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-700 dark:text-stone-300 truncate">
                    {selectedMeta.title} (Ref. 2025)
                  </span>
                  <span className="font-bold font-mono tabular-nums text-slate-900 dark:text-stone-100">
                    {selectedComp.kpi.total2025 !== null
                      ? `${selectedComp.kpi.total2025.toLocaleString('id-ID')} ${selectedMeta.unitLabel}`
                      : '-'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-700 dark:text-stone-300 truncate">
                    {selectedMeta.title} ({opYear})
                  </span>
                  <span
                    className={`font-bold font-mono tabular-nums ${
                      selectedComp.kpi.total2026 !== null
                        ? 'text-[#E55039] dark:text-[#FF7861]'
                        : 'text-[#EA580C] dark:text-amber-400'
                    }`}
                  >
                    {selectedComp.kpi.total2026 !== null
                      ? `${selectedComp.kpi.total2026.toLocaleString('id-ID')} ${selectedMeta.unitLabel} (${selectedComp.kpi.pctDisplay})`
                      : 'belum ada data'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-700 dark:text-stone-300 truncate">
                    Total Operasi ({opYear})
                  </span>
                  <span className="font-bold font-mono tabular-nums text-slate-900 dark:text-stone-100">
                    {totalPassengers2026 > 0 || totalTollVehicles2026 > 0
                      ? `${totalPassengers2026.toLocaleString('id-ID')} pnp${
                          totalTollVehicles2026 > 0
                            ? ` · ${formatCompact(totalTollVehicles2026)} tol`
                            : ''
                        }`
                      : 'belum ada data'}
                  </span>
                </div>
              </div>
            </div>

            {/* Puncak Pembanding 2025 Compact Reference */}
            <div className="pt-2 border-t border-slate-900/10 dark:border-white/10 space-y-1">
              <div className="text-[11px] font-bold text-slate-900 dark:text-stone-100 flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-400" />
                Pembanding Arus Puncak 2025
              </div>
              <div className="space-y-0.5 text-[10px] leading-snug text-slate-700 dark:text-stone-300 font-mono tabular-nums">
                <div className="truncate">
                  <span className="font-semibold text-[#1D4ED8] dark:text-sky-400">Tol Cikupa:</span>{' '}
                  {peaks2025.cikupa?.shortLabel} ·{' '}
                  {peaks2025.cikupa?.val2025?.toLocaleString('id-ID')} kend
                </div>
                <div className="truncate">
                  <span className="font-semibold text-[#1D4ED8] dark:text-sky-400">ASDP Merak:</span>{' '}
                  {peaks2025.asdp?.shortLabel} ·{' '}
                  {peaks2025.asdp?.val2025?.toLocaleString('id-ID')} pnp
                </div>
                <div className="truncate">
                  <span className="font-semibold text-[#1D4ED8] dark:text-sky-400">Trm. Pakupatan:</span>{' '}
                  {peaks2025.pakupatan?.shortLabel} ·{' '}
                  {peaks2025.pakupatan?.val2025?.toLocaleString('id-ID')} pnp
                </div>
              </div>
            </div>
          </>
        ) : (
          /* Live Operational Monitoring View (Default saat belum ada input penumpang atau officer non-simpul) */
          <div className="pt-2 border-t border-slate-900/10 dark:border-white/10 space-y-2.5">
            {isAuthenticated && (
              <>
                {/* 1. Log Pengguna Aktif */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-stone-100">
                    <span>Log Pengguna Aktif</span>
                    <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400">
                      {activeAttendances.length} aktif
                    </span>
                  </div>
                  {activeAttendances.length > 0 ? (
                    <div className="space-y-1">
                      {activeAttendances.map((att) => (
                        <div
                          key={att.id}
                          className="px-2.5 py-1.5 rounded-lg bg-white/50 dark:bg-stone-900/50 border border-white/60 dark:border-stone-700/55 flex items-center justify-between gap-2 text-[11px]"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 dark:text-stone-100 truncate">
                              {att.officerName}
                            </div>
                            <div className="text-[10px] text-slate-600 dark:text-stone-300 truncate">
                              {att.attendanceTaskRole || 'Petugas'} ·{' '}
                              {att.validationMode === 'mobile_banten' ? 'Mobile' : att.poskoName}
                            </div>
                          </div>
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 shrink-0 whitespace-nowrap">
                            {att.dutyStatus} · {formatRelativeTimeId(att.createdAt || att.capturedAtIso, nowMs)}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="px-2.5 py-2 rounded-lg bg-white/40 dark:bg-stone-900/40 text-[11px] text-slate-500 dark:text-stone-400">
                      Belum ada petugas check-in hari ini.
                    </div>
                  )}
                </div>

                {/* 1B. Feed Aktivitas Posko (waktu relatif real-time) */}
                <div className="pt-2 border-t border-slate-900/10 dark:border-white/10 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-stone-100">
                    <span>Feed Aktivitas Posko</span>
                    <span className="text-[10px] font-mono text-slate-600 dark:text-stone-300">
                      {poskoActivityFeed.length} terbaru
                    </span>
                  </div>
                  {poskoActivityFeed.length > 0 ? (
                    <div className="space-y-1">
                      {poskoActivityFeed.map((ev) => {
                        const badgeClass =
                          ev.badgeTone === 'red'
                            ? 'bg-red-100 text-red-700 dark:bg-red-950/70 dark:text-red-300'
                            : ev.badgeTone === 'amber'
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                              : ev.badgeTone === 'sky'
                                ? 'bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300'
                                : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300';
                        return (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() => {
                              if (typeof ev.lat === 'number' && typeof ev.lng === 'number') {
                                onFocusTrafficPoint?.(ev.lat, ev.lng, ev.focusLabel || ev.title);
                              }
                            }}
                            className="w-full text-left px-2.5 py-1.5 rounded-lg bg-white/45 dark:bg-stone-900/45 hover:bg-white/75 dark:hover:bg-stone-800/75 border border-white/60 dark:border-stone-700/55 text-[10.5px] cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="font-bold text-slate-900 dark:text-stone-100 truncate">
                                {ev.title}
                              </span>
                              <div className="flex items-center gap-1 shrink-0">
                                <span className={`text-[8.5px] font-extrabold px-1.5 py-0.2 rounded ${badgeClass}`}>
                                  {ev.badge}
                                </span>
                                <span className="text-[9px] font-mono tabular-nums text-slate-500 dark:text-stone-400">
                                  {formatRelativeTimeId(ev.rawTs, nowMs)}
                                </span>
                              </div>
                            </div>
                            <div className="text-[9.5px] text-slate-600 dark:text-stone-300 truncate mt-0.5">
                              {ev.snippet}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="px-2.5 py-1.5 rounded-lg bg-white/40 dark:bg-stone-900/40 text-[10.5px] text-slate-500 dark:text-stone-400">
                      Belum ada pembaruan aktivitas posko.
                    </div>
                  )}
                </div>
              </>
            )}

            {/* 2. Kondisi Lalu Lintas */}
            <div className="pt-2 border-t border-slate-900/10 dark:border-white/10 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-stone-100">
                <span>Kondisi Lalu Lintas</span>
                <span className="text-[10px] font-mono text-slate-600 dark:text-stone-300">
                  {bantenTraffic.corridors.length} ruas
                </span>
              </div>
              <div className="space-y-1">
                {bantenTraffic.corridors.map((c) => {
                  const isSoettaCorridor = c.id === 'tangerang-soetta';
                  const cgkLoad = flightSnapshot?.cgkSummary.terminalLoadLevel;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onFocusTrafficPoint?.(c.focus.lat, c.focus.lng, c.name)}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg bg-white/45 dark:bg-stone-900/45 hover:bg-white/75 dark:hover:bg-stone-800/75 border border-white/60 dark:border-stone-700/55 flex items-center justify-between gap-2 text-[11px] cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 dark:text-stone-100 truncate flex items-center gap-1">
                          <span className="truncate">{c.name}</span>
                          {isSoettaCorridor && cgkLoad && (
                            <span
                              className={`text-[9px] px-1 py-0.2 rounded font-extrabold shrink-0 ${
                                cgkLoad === 'TINGGI'
                                  ? 'bg-red-100 text-red-700 dark:bg-red-950/70 dark:text-red-300'
                                  : cgkLoad === 'PADAT'
                                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                                    : 'bg-teal-100 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300'
                              }`}
                            >
                              CGK {cgkLoad}
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] font-mono tabular-nums text-slate-600 dark:text-stone-300">
                          Tempuh {formatTrafficMinutes(c.durationSeconds)}
                          {c.delayMinutes > 0 ? ` · +${c.delayMinutes} mnt` : ' · lancar'}
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-bold shrink-0 ${
                          c.level === 'Macet'
                            ? 'text-red-600 dark:text-red-400'
                            : c.level === 'Padat'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {c.level}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2B. Pergerakan Udara Wilayah Banten (CGK, Pondok Cabe PCB, & Budiarto BTO) */}
            {flightSnapshot && (
              <div className="pt-2 border-t border-slate-900/10 dark:border-white/10 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-stone-100">
                  <span className="inline-flex items-center gap-1.5">
                    <Plane className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
                    Pantauan Udara Banten
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-mono tabular-nums text-slate-600 dark:text-stone-300">
                      {flightSnapshot.activeFlights.length} aktif
                    </span>
                    {onOpenFlightSchedule && (
                      <button
                        type="button"
                        onClick={onOpenFlightSchedule}
                        className="text-[10px] font-bold text-teal-700 dark:text-teal-300 hover:underline cursor-pointer"
                      >
                        Jadwal →
                      </button>
                    )}
                  </div>
                </div>

                {/* Filter Bandara: Semua / CGK / PCB / BTO */}
                <div
                  role="tablist"
                  aria-label="Filter bandara Banten"
                  className="grid grid-cols-4 gap-1 p-0.5 rounded-lg bg-slate-900/5 dark:bg-white/5 border border-slate-900/10 dark:border-white/10"
                >
                  {(
                    [
                      {id: 'ALL', label: 'Semua'},
                      {id: 'CGK', label: 'CGK'},
                      {id: 'PCB', label: 'PCB'},
                      {id: 'BTO', label: 'BTO'},
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      aria-selected={airAirportTab === t.id}
                      onClick={() => setAirAirportTab(t.id)}
                      className={`py-1 px-1.5 rounded-md text-[10px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        airAirportTab === t.id
                          ? 'bg-white dark:bg-stone-800 text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {airAirportTab === 'ALL' && (
                  <>
                    <div className="space-y-1">
                      <button
                        type="button"
                        onClick={() => {
                          setAirAirportTab('CGK');
                          onFocusTrafficPoint?.(
                            CGK_RUNWAY_CENTER.lat,
                            CGK_RUNWAY_CENTER.lng,
                            'Bandara Soekarno-Hatta (CGK)'
                          );
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg bg-white/45 dark:bg-stone-900/45 hover:bg-white/75 dark:hover:bg-stone-800/75 border border-white/60 dark:border-stone-700/55 flex items-center justify-between gap-2 text-[11px] cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 dark:text-stone-100 truncate">
                            CGK · Soekarno-Hatta
                          </div>
                          <div className="text-[10px] font-mono tabular-nums text-slate-600 dark:text-stone-300">
                            {flightSnapshot.cgkSummary.activeFlightsCount} aktif · ↓
                            {flightSnapshot.cgkSummary.arrivalsNextHour} ↑
                            {flightSnapshot.cgkSummary.departuresNextHour}/jam
                          </div>
                        </div>
                        <span
                          className={`text-[10px] font-bold shrink-0 ${
                            flightSnapshot.cgkSummary.terminalLoadLevel === 'TINGGI'
                              ? 'text-red-600 dark:text-red-400'
                              : flightSnapshot.cgkSummary.terminalLoadLevel === 'PADAT'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {flightSnapshot.cgkSummary.terminalLoadLevel}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setAirAirportTab('PCB');
                          onFocusTrafficPoint?.(
                            PONDOK_CABE_AIRPORT_CENTER.lat,
                            PONDOK_CABE_AIRPORT_CENTER.lng,
                            'Bandara Pondok Cabe (PCB / WIHP)'
                          );
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg bg-white/45 dark:bg-stone-900/45 hover:bg-white/75 dark:hover:bg-stone-800/75 border border-white/60 dark:border-stone-700/55 flex items-center justify-between gap-2 text-[11px] cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 dark:text-stone-100 truncate">
                            PCB · Pondok Cabe (WIHP)
                          </div>
                          <div className="text-[10px] font-mono tabular-nums text-slate-600 dark:text-stone-300">
                            {flightSnapshot.pondokCabeSummary.activeFlightsCount} aktif · Charter &amp; Heli RWY 18/36
                          </div>
                        </div>
                        <span className="text-[10px] font-bold text-sky-700 dark:text-sky-300 shrink-0">
                          VFR/Charter
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setAirAirportTab('BTO');
                          onFocusTrafficPoint?.(
                            BUDIARTO_AIRPORT_CENTER.lat,
                            BUDIARTO_AIRPORT_CENTER.lng,
                            'Bandara Budiarto Curug (BTO)'
                          );
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg bg-white/45 dark:bg-stone-900/45 hover:bg-white/75 dark:hover:bg-stone-800/75 border border-white/60 dark:border-stone-700/55 flex items-center justify-between gap-2 text-[11px] cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 dark:text-stone-100 truncate">
                            BTO · Budiarto Curug
                          </div>
                          <div className="text-[10px] font-mono tabular-nums text-slate-600 dark:text-stone-300">
                            {flightSnapshot.budiartoSummary.activeFlightsCount} aktif · Latih RWY 04/22
                          </div>
                        </div>
                        <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300 shrink-0">
                          {flightSnapshot.budiartoSummary.terminalLoadLevel}
                        </span>
                      </button>
                    </div>

                    <div className="px-2 py-1 rounded-lg bg-amber-50/75 dark:bg-amber-950/35 border border-amber-300/60 dark:border-amber-700/50 text-[10px] text-amber-950 dark:text-amber-200 leading-snug">
                      <span className="font-bold">{flightSnapshot.linkedTollCorridorAlert.tollName}:</span>{' '}
                      {flightSnapshot.linkedTollCorridorAlert.reason}
                    </div>

                    <div className="pt-1.5 mt-1 border-t border-dashed border-slate-300/80 dark:border-stone-700/80 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-200/90 dark:bg-stone-800 text-slate-700 dark:text-stone-300 border border-dashed border-slate-400 dark:border-stone-600 whitespace-nowrap shrink-0">
                            Ref / Non-Reguler
                          </span>
                          <span className="text-[10px] font-bold text-slate-700 dark:text-stone-300 truncate">
                            Landasan &amp; Heli ({BANTEN_REFERENCE_AIRFIELDS.length})
                          </span>
                        </div>
                        {onToggleRefAirfieldsLayer && (
                          <button
                            type="button"
                            onClick={onToggleRefAirfieldsLayer}
                            className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold border border-dashed cursor-pointer shrink-0 ${
                              refAirfieldsLayerEnabled
                                ? 'bg-slate-600 text-white border-slate-300'
                                : 'bg-white/60 dark:bg-stone-900/60 text-slate-500 dark:text-stone-400 border-slate-400 dark:border-stone-600'
                            }`}
                          >
                            Peta: {refAirfieldsLayerEnabled ? 'ON' : 'OFF'}
                          </button>
                        )}
                      </div>

                      <div className="space-y-1">
                        {BANTEN_REFERENCE_AIRFIELDS.map((refAf) => (
                          <button
                            key={refAf.id}
                            type="button"
                            onClick={() =>
                              onFocusTrafficPoint?.(
                                refAf.lat,
                                refAf.lng,
                                `${refAf.name} (${refAf.code})`
                              )
                            }
                            className="w-full text-left px-2.5 py-1.5 rounded-lg bg-slate-100/80 dark:bg-stone-900/55 hover:bg-slate-200/80 dark:hover:bg-stone-800/75 border border-dashed border-slate-300 dark:border-stone-600/80 flex items-start justify-between gap-2 text-[10.5px] cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="font-bold text-slate-800 dark:text-stone-200 truncate">
                                {refAf.code} · {refAf.name}
                              </div>
                              <div className="text-[9.5px] text-slate-600 dark:text-stone-400 truncate">
                                {refAf.locationLabel} · ~{refAf.elevationMeters} m ({refAf.elevationFtLabel})
                              </div>
                              <div className="text-[9px] text-slate-500 dark:text-stone-400 truncate">
                                {refAf.statusLabel}
                              </div>
                            </div>
                            <span className="text-[9px] font-bold text-slate-600 dark:text-stone-300 px-1 py-0.5 rounded border border-dashed border-slate-400 dark:border-stone-500 shrink-0 whitespace-nowrap">
                              {refAf.categoryBadge}
                            </span>
                          </button>
                        ))}
                      </div>

                      <p className="text-[9px] text-slate-500 dark:text-stone-400 leading-snug">
                        Referensi statis (bukan NOTAM/jadwal real-time) &amp; tidak dihitung dalam
                        counter trafik aktif.
                      </p>
                    </div>
                  </>
                )}

                {airAirportTab === 'CGK' && (
                  <>
                    <div className="grid grid-cols-3 gap-1.5 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          onFocusTrafficPoint?.(
                            CGK_RUNWAY_CENTER.lat,
                            CGK_RUNWAY_CENTER.lng,
                            'Bandara Soekarno-Hatta (CGK)'
                          )
                        }
                        className="px-2 py-1 rounded-lg bg-white/45 dark:bg-stone-900/45 border border-white/60 dark:border-stone-700/55 cursor-pointer"
                      >
                        <div className="text-[9px] text-slate-500 dark:text-stone-400">Aktif CGK</div>
                        <div className="text-xs font-extrabold tabular-nums text-slate-900 dark:text-stone-100">
                          {flightSnapshot.cgkSummary.activeFlightsCount}
                        </div>
                      </button>
                      <div className="px-2 py-1 rounded-lg bg-white/45 dark:bg-stone-900/45 border border-white/60 dark:border-stone-700/55">
                        <div className="text-[9px] text-slate-500 dark:text-stone-400">Datang/Jam</div>
                        <div className="text-xs font-extrabold tabular-nums text-teal-700 dark:text-teal-300">
                          {flightSnapshot.cgkSummary.arrivalsNextHour}
                        </div>
                      </div>
                      <div className="px-2 py-1 rounded-lg bg-white/45 dark:bg-stone-900/45 border border-white/60 dark:border-stone-700/55">
                        <div className="text-[9px] text-slate-500 dark:text-stone-400">Berangkat</div>
                        <div className="text-xs font-extrabold tabular-nums text-indigo-700 dark:text-indigo-300">
                          {flightSnapshot.cgkSummary.departuresNextHour}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1 text-[10px]">
                      {flightSnapshot.cgkTerminalBreakdown.map((t) => (
                        <div
                          key={t.terminal}
                          className="px-2 py-1 rounded-lg bg-white/40 dark:bg-stone-900/40 border border-white/55 dark:border-stone-700/50 flex items-center justify-between"
                        >
                          <span className="font-bold text-slate-800 dark:text-stone-100">
                            {t.terminal}
                          </span>
                          <span
                            className={`text-[9px] font-bold tabular-nums ${
                              t.loadLevel === 'TINGGI'
                                ? 'text-red-600 dark:text-red-400'
                                : t.loadLevel === 'PADAT'
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            ↓{t.arrivalsCount}/↑{t.departuresCount}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="px-2 py-1 rounded-lg bg-amber-50/75 dark:bg-amber-950/35 border border-amber-300/60 dark:border-amber-700/50 text-[10px] text-amber-950 dark:text-amber-200 leading-snug">
                      <span className="font-bold">{flightSnapshot.linkedTollCorridorAlert.tollName}:</span>{' '}
                      {flightSnapshot.linkedTollCorridorAlert.reason}
                    </div>
                  </>
                )}

                {airAirportTab === 'PCB' && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        onFocusTrafficPoint?.(
                          PONDOK_CABE_AIRPORT_CENTER.lat,
                          PONDOK_CABE_AIRPORT_CENTER.lng,
                          'Bandara Pondok Cabe (PCB / WIHP)'
                        )
                      }
                      className="w-full text-left px-2.5 py-1.5 rounded-lg bg-sky-50/80 dark:bg-sky-950/35 border border-sky-200/80 dark:border-sky-800/60 text-[10.5px] cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2 font-bold text-sky-950 dark:text-sky-100">
                        <span>Pondok Cabe (PCB / WIHP)</span>
                        <span className="text-emerald-700 dark:text-emerald-300">
                          {flightSnapshot.pondokCabeSummary.operationalStatus}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-600 dark:text-stone-300 mt-0.5">
                        Pamulang, Tangsel · RWY 18/36 · Charter &amp; Helikopter
                      </div>
                    </button>

                    <div className="grid grid-cols-3 gap-1.5 text-center">
                      <div className="px-2 py-1 rounded-lg bg-white/45 dark:bg-stone-900/45 border border-white/60 dark:border-stone-700/55">
                        <div className="text-[9px] text-slate-500 dark:text-stone-400">Aktif PCB</div>
                        <div className="text-xs font-extrabold tabular-nums text-sky-700 dark:text-sky-300">
                          {flightSnapshot.pondokCabeSummary.activeFlightsCount}
                        </div>
                      </div>
                      <div className="px-2 py-1 rounded-lg bg-white/45 dark:bg-stone-900/45 border border-white/60 dark:border-stone-700/55">
                        <div className="text-[9px] text-slate-500 dark:text-stone-400">Datang/Jam</div>
                        <div className="text-xs font-extrabold tabular-nums text-teal-700 dark:text-teal-300">
                          {flightSnapshot.pondokCabeSummary.arrivalsNextHour}
                        </div>
                      </div>
                      <div className="px-2 py-1 rounded-lg bg-white/45 dark:bg-stone-900/45 border border-white/60 dark:border-stone-700/55">
                        <div className="text-[9px] text-slate-500 dark:text-stone-400">Berangkat</div>
                        <div className="text-xs font-extrabold tabular-nums text-indigo-700 dark:text-indigo-300">
                          {flightSnapshot.pondokCabeSummary.departuresNextHour}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1">
                      {flightSnapshot.scheduleItems
                        .filter((s) => s.airportTarget === 'PCB')
                        .slice(0, 4)
                        .map((item) => (
                          <div
                            key={item.id}
                            className="px-2 py-1 rounded-lg bg-white/45 dark:bg-stone-900/45 border border-white/60 dark:border-stone-700/55 flex items-center justify-between gap-2 text-[10px]"
                          >
                            <div className="min-w-0">
                              <div className="font-bold text-slate-900 dark:text-stone-100 truncate">
                                {item.flightNumber} · {item.routeLabel}
                              </div>
                              <div className="text-[9.5px] text-slate-600 dark:text-stone-300 truncate">
                                {formatFlightPhaseLabel(item.phase, 'PCB')} · RWY {item.runway}
                              </div>
                            </div>
                            <span className="font-mono tabular-nums font-bold text-sky-700 dark:text-sky-300 shrink-0">
                              {item.estimatedTimeWIB}
                            </span>
                          </div>
                        ))}
                    </div>
                  </>
                )}

                {airAirportTab === 'BTO' && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        onFocusTrafficPoint?.(
                          BUDIARTO_AIRPORT_CENTER.lat,
                          BUDIARTO_AIRPORT_CENTER.lng,
                          'Bandara Budiarto Curug (BTO)'
                        )
                      }
                      className="w-full text-left px-2.5 py-1.5 rounded-lg bg-amber-50/80 dark:bg-amber-950/35 border border-amber-200/80 dark:border-amber-800/60 text-[10.5px] cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2 font-bold text-amber-950 dark:text-amber-100">
                        <span>Budiarto Curug (BTO)</span>
                        <span className="text-amber-700 dark:text-amber-300">
                          {flightSnapshot.budiartoSummary.operationalStatus}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-600 dark:text-stone-300 mt-0.5">
                        Curug, Kab. Tangerang · RWY 04/22 &amp; 12/30
                      </div>
                    </button>

                    <div className="space-y-1">
                      {flightSnapshot.scheduleItems
                        .filter((s) => s.airportTarget === 'BTO')
                        .slice(0, 3)
                        .map((item) => (
                          <div
                            key={item.id}
                            className="px-2 py-1 rounded-lg bg-white/45 dark:bg-stone-900/45 border border-white/60 dark:border-stone-700/55 flex items-center justify-between gap-2 text-[10px]"
                          >
                            <div className="min-w-0">
                              <div className="font-bold text-slate-900 dark:text-stone-100 truncate">
                                {item.flightNumber} · {item.routeLabel}
                              </div>
                              <div className="text-[9.5px] text-slate-600 dark:text-stone-300 truncate">
                                {formatFlightPhaseLabel(item.phase, 'BTO')}
                              </div>
                            </div>
                            <span className="font-mono tabular-nums font-bold text-amber-700 dark:text-amber-300 shrink-0">
                              {item.estimatedTimeWIB}
                            </span>
                          </div>
                        ))}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* 3. Laporan Kereta Lewat / POS PJL (internal officers only) */}
            {isAuthenticated && (
              <div className="pt-2 border-t border-slate-900/10 dark:border-white/10 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-stone-100">
                  <span className="inline-flex items-center gap-1.5">
                    <svg viewBox="0 0 16 16" className="w-3 h-3 shrink-0" aria-hidden="true">
                      <polygon
                        points="8,1.5 14.5,14 1.5,14"
                        fill="#FACC15"
                        stroke="#854D0E"
                        strokeWidth="1.6"
                        strokeLinejoin="round"
                      />
                    </svg>
                    Kereta Lewat / POS PJL
                  </span>
                  <span className="text-[10px] font-mono text-amber-700 dark:text-amber-300">
                    {posPjlPoskos.length} pos PJL
                  </span>
                </div>
                {posPjlChats.length > 0 ? (
                  <div className="space-y-1">
                    {posPjlChats.map((msg) => {
                      const target = poskos.find((p) => p.id === msg.poskoId);
                      return (
                        <button
                          key={msg.id}
                          type="button"
                          onClick={() =>
                            target && onFocusTrafficPoint?.(target.lat, target.lng, target.name)
                          }
                          className="w-full text-left px-2.5 py-1.5 rounded-lg bg-amber-50/85 dark:bg-amber-950/35 border border-amber-300/70 dark:border-amber-700/60 text-[10px] cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2 font-bold text-amber-950 dark:text-amber-200">
                            <span className="truncate">{msg.poskoName}</span>
                            <span className="shrink-0 font-mono text-[9.5px]">
                              {msg.condition} · {formatRelativeTimeId(msg.createdAt, nowMs)}
                            </span>
                          </div>
                          <div className="text-amber-900/90 dark:text-amber-100/90 truncate mt-0.5">
                            {msg.message}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="px-2.5 py-1.5 rounded-lg bg-white/40 dark:bg-stone-900/40 text-[10px] text-slate-500 dark:text-stone-400">
                    Belum ada laporan kereta melintas di POS PJL.
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Action Footer (strictly hidden in public read-only mode) */}
      {isAuthenticated &&
        ((onOpenNataruTab && canViewPassengerData) ||
          (canInputPassenger && onOpenAddPassenger && activeOperation) ||
          (canAttend && onOpenCheckIn)) && (
          <div className="px-3.5 py-2 border-t border-slate-900/10 dark:border-white/10 flex items-center gap-2 shrink-0 bg-white/35 dark:bg-stone-900/35">
            {onOpenNataruTab && canViewPassengerData ? (
              <button
                type="button"
                onClick={onOpenNataruTab}
                className="flex-1 py-2 px-3 rounded-xl bg-white/65 dark:bg-stone-800/65 hover:bg-white/90 dark:hover:bg-stone-700/85 border border-white/70 dark:border-stone-700/70 text-xs font-bold text-slate-900 dark:text-stone-100 inline-flex items-center justify-center gap-1.5 shadow-2xs transition-colors cursor-pointer whitespace-nowrap"
              >
                <BarChart3 className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-400" />
                <span>Buka Rekap {opYear}</span>
                <ChevronRight className="w-3.5 h-3.5 text-slate-500 dark:text-stone-400" />
              </button>
            ) : null}

            {canInputPassenger && onOpenAddPassenger && activeOperation && (
              <button
                type="button"
                onClick={onOpenAddPassenger}
                title="Input Data Penumpang / Tol"
                className="py-2 px-2.5 rounded-xl bg-[#E55039] hover:bg-[#D1412A] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Input</span>
              </button>
            )}

            {canAttend && onOpenCheckIn && (
              <button
                type="button"
                onClick={onOpenCheckIn}
                title="Absen Geotag"
                className={`py-2 px-3 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  !canViewPassengerData ? 'flex-1' : 'shrink-0'
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Absen Geotag</span>
              </button>
            )}
          </div>
        )}
    </aside>
  );
}

export const NataruSidebarWidget = React.memo(NataruSidebarWidgetInner);
