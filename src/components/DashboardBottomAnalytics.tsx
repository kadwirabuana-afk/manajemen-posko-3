import React, {useEffect, useMemo, useState} from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bus,
  ChevronRight,
  ClipboardCheck,
  Plus,
  Ship,
  Train,
} from 'lucide-react';
import {
  computeNataruComparison,
  type NataruComparisonFilters,
} from '../lib/nataruComparisonData';
import {
  formatTrafficMinutes,
  type BantenTrafficSnapshot,
} from '../lib/bantenTraffic';
import {
  buildDateRangeList,
  formatEffectiveDatesSummary,
  formatRelativeTimeId,
  getOperationEffectiveDates,
  getTodayDateString,
} from '../lib/validation';
import {
  isPassengerLocationType,
  isPosPjlType,
  type Attendance,
  type Operation,
  type PassengerHubType,
  type PassengerLog,
  type Posko,
  type PoskoChatMessage,
} from '../types/posko';

interface DashboardBottomAnalyticsProps {
  poskos: Posko[];
  passengerLogs: PassengerLog[];
  attendances: Attendance[];
  poskoChats?: PoskoChatMessage[];
  activeOperation?: Operation | null;
  bantenTraffic: BantenTrafficSnapshot;
  isAuthenticated: boolean;
  canViewPassengerData: boolean;
  canInputPassenger: boolean;
  hasActiveOperation: boolean;
  onFocusPosko: (lat: number, lng: number, label: string, zoom?: number) => void;
  onNavigateTab?: (tab: 'nataru' | 'passengers' | 'recap') => void;
  onOpenAddPassenger?: () => void;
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

type BottomChartMode = 'trend' | 'moda' | 'live';

function formatCompact(val: number): string {
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}jt`;
  if (val >= 10_000) return `${(val / 1_000).toFixed(1)}rb`;
  return val.toLocaleString('id-ID');
}

function formatAxisLabel(val: number): string {
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}jt`;
  if (val >= 1_000) return `${Math.round(val / 1_000)}rb`;
  return String(Math.round(val));
}

export function DashboardBottomAnalytics({
  poskos,
  passengerLogs,
  attendances,
  poskoChats = [],
  activeOperation = null,
  bantenTraffic,
  isAuthenticated,
  canViewPassengerData,
  canInputPassenger,
  hasActiveOperation,
  onFocusPosko,
  onNavigateTab,
  onOpenAddPassenger,
}: DashboardBottomAnalyticsProps) {
  const [chartMode, setChartMode] = useState<BottomChartMode>('trend');
  const [hoveredDayIdx, setHoveredDayIdx] = useState<number | null>(null);
  const [opsModeOverride, setOpsModeOverride] = useState<'ops' | 'simpul' | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const showPassengerView = !isAuthenticated || canViewPassengerData;
  const activeOpsView: 'ops' | 'simpul' = !showPassengerView
    ? 'ops'
    : opsModeOverride ?? (passengerLogs.length === 0 ? 'ops' : 'simpul');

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
  const todayStr = getTodayDateString();

  const fullNataruComp = useMemo(() => {
    const filters: NataruComparisonFilters = {
      group: 'Semua',
      nodeId: 'ALL',
      metricFamily: 'semua',
      direction: 'jumlah',
      period: 'total',
      startDayIndex: 0,
      endDayIndex: 8,
      operationId: activeOperation?.id || 'ALL',
    };
    return computeNataruComparison({
      poskos,
      passengerLogs,
      filters,
      activeOperation,
    });
  }, [poskos, passengerLogs, activeOperation]);

  const asdpGroupBreakdown = useMemo(() => {
    const asdpGroup = fullNataruComp.recapGroups.find((g) => g.groupId === 'ASDP');
    const getRow = (id: string) => asdpGroup?.rows.find((r) => r.node.id === id);
    return {
      pax: getRow('asdp-pax'),
      r2: getRow('asdp-r2'),
      r4: getRow('asdp-r4'),
    };
  }, [fullNataruComp.recapGroups]);

  const poskosById = useMemo(() => {
    const map = new Map<string, Posko>();
    for (const p of poskos) map.set(p.id, p);
    return map;
  }, [poskos]);

  const liveSummaryByHub = useMemo(() => {
    const sumTypes = (types: PassengerHubType[]) => {
      const logs = passengerLogs.filter((l) => types.includes(l.hubType));
      const arrivals = logs.reduce((s, l) => s + (l.arrivals || 0), 0);
      const departures = logs.reduce((s, l) => s + (l.departures || 0), 0);
      const total = logs.reduce(
        (s, l) =>
          s +
          (l.hubType === 'Toll'
            ? Math.max(0, l.vehicleCount || 0, l.totalPassengers || 0, (l.arrivals || 0) + (l.departures || 0))
            : Math.max(0, l.totalPassengers ?? (l.arrivals || 0) + (l.departures || 0))),
        0
      );
      const vehicles = logs.reduce(
        (s, l) =>
          s +
          (l.hubType === 'Toll'
            ? Math.max(0, l.vehicleCount || 0, l.totalPassengers || 0, (l.arrivals || 0) + (l.departures || 0))
            : Math.max(0, l.vehicleCount || 0)),
        0
      );
      const hubs = poskos.filter((p) => types.includes(p.type as PassengerHubType));
      return {logs, arrivals, departures, total, vehicles, hubs};
    };

    return {
      terminalTol: sumTypes(['Terminal', 'Toll']),
      terminalOnly: sumTypes(['Terminal']),
      tolOnly: sumTypes(['Toll']),
      pelabuhan: sumTypes(['Pelabuhan']),
      stasiun: sumTypes(['Stasiun']),
    };
  }, [passengerLogs, poskos]);

  // Live 2026 daily bars (up to last 9 reported dates)
  const liveDailySeries = useMemo(() => {
    const byDate = new Map<string, {date: string; arrivals: number; departures: number; total: number}>();
    for (const log of passengerLogs) {
      if (!log.logDate) continue;
      const cur = byDate.get(log.logDate) || {
        date: log.logDate,
        arrivals: 0,
        departures: 0,
        total: 0,
      };
      cur.arrivals += log.arrivals || 0;
      cur.departures += log.departures || 0;
      cur.total += log.totalPassengers || 0;
      byDate.set(log.logDate, cur);
    }
    return Array.from(byDate.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-9);
  }, [passengerLogs]);

  // Group totals for Per Moda horizontal bar chart
  const modaBars = useMemo(() => {
    return fullNataruComp.recapGroups.map((g) => {
      const v25 = g.subtotal.y2025.jumlah ?? 0;
      const v26 = g.subtotal.y2026.hasData ? g.subtotal.y2026.jumlah ?? 0 : 0;
      const shortTitle =
        g.groupId === 'Terminal'
          ? 'Terminal Bus'
          : g.groupId === 'Stasiun'
            ? 'Stasiun KA'
            : g.groupId === 'Gerbang Tol'
              ? 'Gerbang Tol'
              : 'ASDP Merak';
      return {
        groupId: g.groupId,
        label: shortTitle,
        v25,
        v26,
        has26: g.subtotal.y2026.hasData,
      };
    });
  }, [fullNataruComp.recapGroups]);

  const maxModaVal = useMemo(
    () => Math.max(1, ...modaBars.map((m) => Math.max(m.v25, m.v26))),
    [modaBars]
  );

  // SVG 9-day Trend Chart geometry
  const trendMaxY = useMemo(() => {
    let m = 0;
    for (const d of fullNataruComp.dailySeries) {
      m = Math.max(m, d.val2025 ?? 0, d.val2026 ?? 0);
    }
    return Math.max(100, Math.ceil(m * 1.12));
  }, [fullNataruComp.dailySeries]);

  const activeHoverDay =
    hoveredDayIdx !== null
      ? fullNataruComp.dailySeries[hoveredDayIdx]
      : fullNataruComp.dailySeries[0];

  if (activeOpsView === 'ops') {
    const posPjlList = poskos.filter((p) => isPosPjlType(p.type));
    const pjlIds = new Set(posPjlList.map((p) => p.id));
    const posPamList = poskos.filter((p) => !isPassengerLocationType(p.type));
    const maxCorrSeconds = Math.max(
      1,
      ...bantenTraffic.corridors.map((c) => c.durationSeconds)
    );
    const activeTodayAttendances = attendances.filter((a) => a.checkInDate === todayStr);
    const displayedAttendances = (
      activeTodayAttendances.length > 0 ? activeTodayAttendances : attendances
    ).slice(0, 3);

    const pjlReports = poskoChats
      .filter((c) => c.condition === 'Kereta Lewat' || pjlIds.has(c.poskoId))
      .slice(0, 3);
    const generalTrafficChats = poskoChats
      .filter((c) => c.condition !== 'Kereta Lewat' && !pjlIds.has(c.poskoId))
      .slice(0, 2);

    return (
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 h-full lg:pointer-events-none">
        {/* Traffic Corridor Delay Chart */}
        <div className="pointer-events-auto lg:col-span-5 bg-white/58 dark:bg-stone-950/58 backdrop-blur-md border border-white/60 dark:border-stone-700/60 rounded-2xl p-3 shadow-lg flex flex-col justify-between min-h-[168px]">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-xs font-bold text-slate-900 dark:text-stone-100 truncate">
                Operasional Live {activeOperation?.name ? `· ${activeOperation.name}` : 'Koridor Banten'}
              </h3>
              <p className="text-[10px] text-slate-500 dark:text-stone-400 truncate">
                {opPeriodLabel} · {posPamList.length} Pos ({posPjlList.length} POS PJL)
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {showPassengerView && (
                <div className="inline-flex bg-white/45 dark:bg-stone-900/45 border border-white/55 dark:border-stone-700/50 p-0.5 rounded-lg text-[10px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setOpsModeOverride('ops')}
                    className="px-2 py-0.5 rounded-md bg-[#EA580C] text-white shadow-2xs cursor-pointer whitespace-nowrap"
                  >
                    Operasional Live
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpsModeOverride('simpul')}
                    className="px-2 py-0.5 rounded-md text-slate-700 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white cursor-pointer whitespace-nowrap"
                  >
                    Grafik Simpul
                  </button>
                </div>
              )}
              {onNavigateTab && (
                <button
                  type="button"
                  onClick={() => onNavigateTab('recap')}
                  className="text-[11px] font-semibold text-[#E55039] hover:underline inline-flex items-center gap-0.5 whitespace-nowrap cursor-pointer"
                >
                  Rekap <ChevronRight className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          <div className="space-y-1.5 mt-2">
            {bantenTraffic.corridors.slice(0, 4).map((c) => {
              const pct = Math.max(12, Math.round((c.durationSeconds / maxCorrSeconds) * 100));
              const barColor =
                c.level === 'Macet'
                  ? 'bg-red-600'
                  : c.level === 'Padat'
                    ? 'bg-amber-500'
                    : 'bg-emerald-600';
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onFocusPosko(c.focus.lat, c.focus.lng, c.name, 13)}
                  className="w-full text-left group cursor-pointer"
                >
                  <div className="flex items-center justify-between text-[10px] mb-0.5">
                    <span className="font-semibold text-slate-800 dark:text-stone-200 group-hover:text-[#E55039] truncate">
                      {c.name}
                    </span>
                    <span className="font-mono tabular-nums text-slate-600 dark:text-stone-400 shrink-0">
                      {formatTrafficMinutes(c.durationSeconds)} · {c.level}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-stone-800 overflow-hidden">
                    <div
                      style={{width: `${pct}%`}}
                      className={`h-full rounded-full ${barColor}`}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3 Live Operational Cards */}
        <div className="pointer-events-auto lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {/* Card 1: Log Pengguna Aktif */}
          <div className="bg-white/58 dark:bg-stone-950/58 backdrop-blur-md border border-white/60 dark:border-stone-700/60 rounded-2xl p-3 shadow-lg flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-stone-100">
                <ClipboardCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                Log Pengguna Aktif
              </span>
              <span className="text-xs font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                {activeTodayAttendances.length} hari ini
              </span>
            </div>
            <div className="space-y-1 my-1.5">
              {displayedAttendances.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => onFocusPosko(a.lat, a.lng, a.officerName, 15)}
                  className="w-full text-left flex items-center justify-between gap-2 text-[11px] hover:text-[#E55039] cursor-pointer"
                >
                  <span className="truncate font-medium text-slate-800 dark:text-stone-200">
                    {a.officerName}
                  </span>
                  <span className="text-[10px] font-mono text-slate-500 dark:text-stone-400 shrink-0 max-w-[130px] truncate">
                    {a.validationMode === 'mobile_banten'
                      ? 'Mobile'
                      : a.attendanceTaskRole || a.poskoName}{' '}
                    · {formatRelativeTimeId(a.createdAt || a.capturedAtIso, nowMs)}
                  </span>
                </button>
              ))}
              {displayedAttendances.length === 0 && (
                <div className="text-[11px] text-slate-500 dark:text-stone-400">
                  Belum ada petugas check-in aktif.
                </div>
              )}
            </div>
            <div className="text-[10px] text-slate-500 dark:text-stone-400 truncate">
              Klik nama petugas untuk lihat posisi GPS
            </div>
          </div>

          {/* Card 2: Kondisi Lalu Lintas */}
          <div className="bg-white/58 dark:bg-stone-950/58 backdrop-blur-md border border-white/60 dark:border-stone-700/60 rounded-2xl p-3 shadow-lg flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-stone-100">
                <AlertTriangle className="w-3.5 h-3.5 text-[#E55039]" />
                Kondisi Lalu Lintas
              </span>
              <span className="text-xs font-bold font-mono tabular-nums text-[#1D4ED8] dark:text-sky-400">
                {bantenTraffic.corridors.filter((c) => c.level === 'Macet').length} Macet
              </span>
            </div>
            <div className="space-y-1 my-1.5">
              {generalTrafficChats.length > 0 ? (
                generalTrafficChats.map((msg) => {
                  const p = poskosById.get(msg.poskoId);
                  return (
                    <button
                      key={msg.id}
                      type="button"
                      onClick={() => p && onFocusPosko(p.lat, p.lng, p.name, 14)}
                      className="w-full text-left flex items-center justify-between gap-2 text-[11px] hover:text-[#E55039] cursor-pointer"
                    >
                      <span className="truncate font-medium text-slate-800 dark:text-stone-200">
                        {msg.poskoName}
                      </span>
                      <span
                        className={`text-[10px] font-bold shrink-0 whitespace-nowrap ${
                          msg.condition === 'Macet' || msg.condition === 'Kejadian Darurat'
                            ? 'text-red-600 dark:text-red-400'
                            : msg.condition === 'Padat'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {msg.condition} · {formatRelativeTimeId(msg.createdAt, nowMs)}
                      </span>
                    </button>
                  );
                })
              ) : (
                bantenTraffic.corridors.slice(0, 2).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onFocusPosko(c.focus.lat, c.focus.lng, c.name, 13)}
                    className="w-full text-left flex items-center justify-between gap-2 text-[11px] hover:text-[#E55039] cursor-pointer"
                  >
                    <span className="truncate font-medium text-slate-800 dark:text-stone-200">
                      {c.name}
                    </span>
                    <span className="text-[10px] font-mono text-slate-500 shrink-0">
                      {c.level}
                    </span>
                  </button>
                ))
              )}
            </div>
            <div className="text-[10px] text-slate-500 dark:text-stone-400 truncate">
              Update situasi pos &amp; koridor Banten
            </div>
          </div>

          {/* Card 3: Laporan Kereta Lewat / POS PJL */}
          <div className="bg-white/58 dark:bg-stone-950/58 backdrop-blur-md border border-amber-300/80 dark:border-amber-700/60 rounded-2xl p-3 shadow-lg flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-stone-100">
                <svg viewBox="0 0 16 16" className="w-3.5 h-3.5 shrink-0" aria-hidden="true">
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
              <span className="text-xs font-bold font-mono tabular-nums text-amber-700 dark:text-amber-300">
                {posPjlList.length} titik
              </span>
            </div>
            <div className="space-y-1 my-1.5">
              {pjlReports.length > 0 ? (
                pjlReports.map((msg) => {
                  const target = poskosById.get(msg.poskoId);
                  return (
                    <button
                      key={msg.id}
                      type="button"
                      onClick={() => target && onFocusPosko(target.lat, target.lng, target.name, 15)}
                      className="w-full text-left flex items-center justify-between gap-2 text-[11px] hover:text-amber-700 cursor-pointer"
                    >
                      <span className="truncate font-medium text-slate-800 dark:text-stone-200">
                        {msg.poskoName}
                      </span>
                      <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300 shrink-0 whitespace-nowrap">
                        {msg.condition} · {formatRelativeTimeId(msg.createdAt, nowMs)}
                      </span>
                    </button>
                  );
                })
              ) : posPjlList.length > 0 ? (
                posPjlList.slice(0, 3).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onFocusPosko(p.lat, p.lng, p.name, 15)}
                    className="w-full text-left flex items-center justify-between gap-2 text-[11px] hover:text-amber-700 cursor-pointer"
                  >
                    <span className="truncate font-medium text-slate-800 dark:text-stone-200">
                      {p.code} · {p.name}
                    </span>
                    <span className="text-[10px] font-mono text-amber-700 dark:text-amber-300 shrink-0">
                      POS PJL
                    </span>
                  </button>
                ))
              ) : (
                <div className="text-[11px] text-slate-500 dark:text-stone-400">
                  Belum ada laporan kereta melintas.
                </div>
              )}
            </div>
            <div className="text-[10px] text-slate-500 dark:text-stone-400 truncate">
              Segitiga kuning POS PJL perlintasan sebidang
            </div>
          </div>
        </div>
      </section>
    );
  }

  // Group 2025 references for the 3 hub cards
  const termGroup2025 = fullNataruComp.recapGroups.find((g) => g.groupId === 'Terminal');
  const tolGroup2025 = fullNataruComp.recapGroups.find((g) => g.groupId === 'Gerbang Tol');
  const stasiunGroup2025 = fullNataruComp.recapGroups.find((g) => g.groupId === 'Stasiun');

  const termTotal25 = termGroup2025?.subtotal.y2025.jumlah ?? 0;
  const tolTotal25 = tolGroup2025?.subtotal.y2025.jumlah ?? 0;
  const asdpPax25 = asdpGroupBreakdown.pax?.y2025.jumlah ?? 0;
  const asdpR2_25 = asdpGroupBreakdown.r2?.y2025.jumlah ?? 0;
  const asdpR4_25 = asdpGroupBreakdown.r4?.y2025.jumlah ?? 0;
  const stasiunTotal25 = stasiunGroup2025?.subtotal.y2025.jumlah ?? 0;
  const stasiunTurun25 = stasiunGroup2025?.subtotal.y2025.masuk ?? 0;
  const stasiunNaik25 = stasiunGroup2025?.subtotal.y2025.keluar ?? 0;

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 h-full lg:pointer-events-none">
      {/* LEFT (5 cols): Informative Data Chart directly visible without scrolling */}
      <div className="pointer-events-auto lg:col-span-5 bg-white/58 dark:bg-stone-950/58 backdrop-blur-md border border-white/60 dark:border-stone-700/60 rounded-2xl px-3.5 py-2.5 shadow-lg flex flex-col justify-between min-h-[185px]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <BarChart3 className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400 shrink-0" />
            <h3 className="text-xs font-bold text-slate-900 dark:text-stone-100 truncate">
              Grafik Data Penumpang &amp; Tol
            </h3>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
            {showPassengerView && (
              <div className="inline-flex bg-white/45 dark:bg-stone-900/45 border border-white/55 dark:border-stone-700/50 p-0.5 rounded-lg text-[10px] font-semibold">
                <button
                  type="button"
                  onClick={() => setOpsModeOverride('ops')}
                  className="px-2 py-0.5 rounded-md text-slate-700 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white cursor-pointer whitespace-nowrap"
                >
                  Operasional Live
                </button>
                <button
                  type="button"
                  onClick={() => setOpsModeOverride('simpul')}
                  className="px-2 py-0.5 rounded-md bg-[#1D4ED8] text-white shadow-2xs cursor-pointer whitespace-nowrap"
                >
                  Grafik Simpul
                </button>
              </div>
            )}
            <div className="inline-flex bg-white/45 dark:bg-stone-900/45 border border-white/55 dark:border-stone-700/50 p-0.5 rounded-lg text-[10px] font-semibold">
              {(
                [
                  {id: 'trend', label: 'Tren 9 Hari'},
                  {id: 'moda', label: 'Per Moda'},
                  {id: 'live', label: `Live ${opYear}`},
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setChartMode(tab.id)}
                  className={`px-2 py-0.5 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    chartMode === tab.id
                      ? 'bg-white/85 dark:bg-stone-700/85 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-700 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            {isAuthenticated && onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab('nataru')}
                className="text-[10px] font-bold text-[#1D4ED8] dark:text-sky-400 hover:underline whitespace-nowrap cursor-pointer"
              >
                Rincian →
              </button>
            )}
          </div>
        </div>

        {/* Chart Body */}
        {chartMode === 'trend' && (
          <div className="flex-1 flex flex-col justify-between mt-1.5 min-h-0">
            <div className="flex items-center justify-between gap-2 text-[10px] font-mono tabular-nums px-1">
              <span className="text-slate-700 dark:text-stone-200 font-semibold truncate">
                {activeHoverDay
                  ? `${activeHoverDay.shortLabel} (${activeHoverDay.dayName})`
                  : opPeriodLabel}
              </span>
              <div className="flex items-center gap-3 shrink-0">
                <span className="inline-flex items-center gap-1 text-[#2563EB] dark:text-sky-400 font-semibold">
                  <span className="w-2 h-2 rounded-xs bg-[#2563EB] inline-block" />
                  Ref. 2025: {activeHoverDay?.val2025?.toLocaleString('id-ID') ?? '-'}
                </span>
                <span className="inline-flex items-center gap-1 text-[#E55039] dark:text-[#FF7861] font-semibold">
                  <span className="w-2 h-2 rounded-xs bg-[#E55039] inline-block" />
                  {opYear}:{' '}
                  {activeHoverDay?.val2026 !== null && activeHoverDay?.val2026 !== undefined
                    ? activeHoverDay.val2026.toLocaleString('id-ID')
                    : 'belum ada'}
                </span>
              </div>
            </div>

            {(() => {
              const svgW = 500;
              const svgH = 122;
              const padL = 38;
              const padR = 12;
              const padT = 10;
              const padB = 20;
              const plotW = svgW - padL - padR;
              const plotH = svgH - padT - padB;
              const series = fullNataruComp.dailySeries;
              const colW = plotW / Math.max(1, series.length);

              const line25Points = series
                .map((d, i) => {
                  const x = padL + i * colW + colW / 2;
                  const y = padT + plotH - ((d.val2025 ?? 0) / trendMaxY) * plotH;
                  return `${x},${y}`;
                })
                .join(' ');

              const area25Points = `${padL + colW / 2},${padT + plotH} ${line25Points} ${
                padL + (series.length - 1) * colW + colW / 2
              },${padT + plotH}`;

              return (
                <svg
                  viewBox={`0 0 ${svgW} ${svgH}`}
                  className="w-full h-[126px] select-none"
                  role="img"
                  aria-label="Grafik tren harian Nataru 2025 dibanding tahun 2026"
                >
                  {[0, 0.5, 1].map((r) => {
                    const tickVal = Math.round(trendMaxY * r);
                    const y = padT + plotH - r * plotH;
                    return (
                      <g key={r}>
                        <line
                          x1={padL}
                          y1={y}
                          x2={svgW - padR}
                          y2={y}
                          className="stroke-slate-200 dark:stroke-stone-800"
                          strokeDasharray={r > 0 ? '3 3' : undefined}
                        />
                        <text
                          x={padL - 5}
                          y={y + 3}
                          textAnchor="end"
                          className="fill-slate-400 dark:fill-stone-500 text-[9px] font-mono"
                        >
                          {formatAxisLabel(tickVal)}
                        </text>
                      </g>
                    );
                  })}

                  <polygon points={area25Points} fill="#2563EB" opacity={0.1} />
                  <polyline
                    fill="none"
                    stroke="#2563EB"
                    strokeWidth={2}
                    strokeLinejoin="round"
                    points={line25Points}
                  />

                  {series.map((d, i) => {
                    const cx = padL + i * colW + colW / 2;
                    const cy25 = padT + plotH - ((d.val2025 ?? 0) / trendMaxY) * plotH;
                    const v26 = d.val2026 ?? 0;
                    const barH26 = v26 > 0 ? Math.max(3, (v26 / trendMaxY) * plotH) : 0;
                    const isHover = hoveredDayIdx === i;
                    return (
                      <g
                        key={d.date2025Iso}
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredDayIdx(i)}
                        onMouseLeave={() => setHoveredDayIdx(null)}
                      >
                        <rect
                          x={padL + i * colW}
                          y={padT}
                          width={colW}
                          height={plotH}
                          fill="transparent"
                        />
                        {v26 > 0 && (
                          <rect
                            x={cx - 8}
                            y={padT + plotH - barH26}
                            width={16}
                            height={barH26}
                            rx={3}
                            fill="#E55039"
                            opacity={0.9}
                          />
                        )}
                        <circle
                          cx={cx}
                          cy={cy25}
                          r={isHover ? 4.5 : 3}
                          fill={isHover ? '#EA580C' : '#2563EB'}
                          stroke="#ffffff"
                          strokeWidth={1.2}
                        />
                        <text
                          x={cx}
                          y={svgH - 5}
                          textAnchor="middle"
                          className={`text-[9px] font-mono ${
                            isHover
                              ? 'fill-[#EA580C] font-bold'
                              : 'fill-slate-500 dark:fill-stone-400'
                          }`}
                        >
                          {d.shortLabel.split(' ')[0]}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              );
            })()}
          </div>
        )}

        {chartMode === 'moda' && (
          <div className="flex-1 flex flex-col justify-center space-y-2 mt-1">
            {modaBars.map((m) => {
              const w25 = Math.max(4, Math.round((m.v25 / maxModaVal) * 100));
              const w26 = m.v26 > 0 ? Math.max(3, Math.round((m.v26 / maxModaVal) * 100)) : 0;
              return (
                <div key={m.groupId} className="space-y-0.5">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-semibold text-slate-800 dark:text-stone-200 truncate">
                      {m.label}
                    </span>
                    <span className="font-mono tabular-nums text-slate-600 dark:text-stone-300 shrink-0">
                      2025: <strong>{formatCompact(m.v25)}</strong> · 2026:{' '}
                      <strong className={m.has26 ? 'text-[#E55039]' : 'text-slate-400'}>
                        {m.has26 ? formatCompact(m.v26) : '0'}
                      </strong>
                    </span>
                  </div>
                  <div className="space-y-0.5">
                    <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-stone-800 overflow-hidden">
                      <div style={{width: `${w25}%`}} className="h-full bg-[#2563EB] rounded-full" />
                    </div>
                    {w26 > 0 && (
                      <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-stone-800 overflow-hidden">
                        <div style={{width: `${w26}%`}} className="h-full bg-[#E55039] rounded-full" />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {chartMode === 'live' && (
          <div className="flex-1 flex flex-col justify-center mt-1 min-h-0">
            {liveDailySeries.length === 0 ? (
              <div className="h-full rounded-xl bg-white/40 dark:bg-stone-900/40 border border-dashed border-slate-400/40 dark:border-stone-600/50 p-3 flex flex-col items-center justify-center text-center gap-2">
                <p className="text-[11px] text-slate-600 dark:text-stone-300 leading-snug max-w-xs">
                  Belum ada laporan harian untuk {activeOperation?.name || `operasi ${opYear}`}. Gunakan{' '}
                  <strong>Tren 9 Hari</strong> atau input laporan pertama.
                </p>
                {canInputPassenger && onOpenAddPassenger && hasActiveOperation && (
                  <button
                    type="button"
                    onClick={onOpenAddPassenger}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#E55039] hover:bg-[#D1412A] text-white text-[11px] font-semibold cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    Input Data {opYear}
                  </button>
                )}
              </div>
            ) : (
              <div className="flex items-end gap-2 h-[126px] pt-3 px-1">
                {(() => {
                  const maxLive = Math.max(1, ...liveDailySeries.map((d) => d.total));
                  return liveDailySeries.map((d) => {
                    const hPct = Math.max(10, Math.round((d.total / maxLive) * 100));
                    return (
                      <div
                        key={d.date}
                        title={`${d.date}: Datang ${d.arrivals.toLocaleString('id-ID')} · Berangkat ${d.departures.toLocaleString('id-ID')}`}
                        className="flex-1 h-full flex flex-col items-center justify-end gap-1"
                      >
                        <span className="text-[9px] font-mono tabular-nums text-slate-600 dark:text-stone-300">
                          {formatCompact(d.total)}
                        </span>
                        <div
                          style={{height: `${Math.min(76, hPct)}%`}}
                          className="w-full max-w-[26px] rounded-t-md bg-[#E55039]"
                        />
                        <span className="text-[9px] font-mono tabular-nums text-slate-500 dark:text-stone-400">
                          {d.date.slice(5)}
                        </span>
                      </div>
                    );
                  });
                })()}
              </div>
            )}
          </div>
        )}
      </div>

      {/* RIGHT (7 cols): 3 Informative Hub Summary Cards */}
      <div className="pointer-events-auto lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {/* Card 1: Terminal & Gerbang Tol */}
        <div className="bg-white/58 dark:bg-stone-950/58 backdrop-blur-md border border-white/60 dark:border-stone-700/60 rounded-2xl px-3.5 py-2.5 shadow-lg flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-stone-100 truncate">
                <Bus className="w-3.5 h-3.5 text-[#E55039] shrink-0" />
                Terminal &amp; Tol
              </span>
              <span className="text-xs font-bold font-mono tabular-nums text-[#E55039] dark:text-[#FF7861] shrink-0">
                {formatCompact(liveSummaryByHub.terminalTol.total)}
              </span>
            </div>

            <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-stone-400 mt-0.5 font-mono tabular-nums">
              <span>{liveSummaryByHub.terminalTol.hubs.length} titik terdaftar</span>
              <span>Ref. 2025: {formatCompact(termTotal25 + tolTotal25)}</span>
            </div>

            {/* Proportional Breakdown Bar: Terminal vs Tol (live vs Ref. 2025 explicitly labeled) */}
            {(() => {
              const hasLive = liveSummaryByHub.terminalTol.logs.length > 0;
              const termVal = hasLive ? liveSummaryByHub.terminalOnly.total : termTotal25;
              const tolVal = hasLive ? liveSummaryByHub.tolOnly.total : tolTotal25;
              const sum = Math.max(1, termVal + tolVal);
              const termPct = Math.round((termVal / sum) * 100);
              return (
                <div className="mt-2 space-y-1">
                  <div className="w-full h-1.5 rounded-full bg-sky-100 dark:bg-stone-800 overflow-hidden flex">
                    <div style={{width: `${termPct}%`}} className="h-full bg-[#E55039]" />
                    <div style={{width: `${100 - termPct}%`}} className="h-full bg-[#2563EB]" />
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-slate-500 dark:text-stone-400">
                    <span>{hasLive ? 'Trm' : 'Ref25 Trm'} {formatCompact(termVal)}</span>
                    <span>{hasLive ? 'Tol' : 'Tol'} {formatCompact(tolVal)}</span>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Clickable Key Nodes */}
          <div className="pt-1.5 mt-1.5 border-t border-slate-100 dark:border-stone-800 space-y-1">
            {liveSummaryByHub.terminalTol.logs.length > 0 ? (
              liveSummaryByHub.terminalTol.logs.slice(0, 2).map((log) => {
                const target = poskosById.get(log.poskoId);
                return (
                  <button
                    key={log.id}
                    type="button"
                    onClick={() => target && onFocusPosko(target.lat, target.lng, target.name, 14)}
                    className="w-full text-left flex items-center justify-between gap-2 text-[10px] hover:text-[#E55039] cursor-pointer"
                  >
                    <span className="truncate font-semibold text-slate-800 dark:text-stone-200">
                      {log.hubName}
                    </span>
                    <span className="font-mono tabular-nums text-slate-600 dark:text-stone-400 shrink-0">
                      {log.totalPassengers.toLocaleString('id-ID')}
                    </span>
                  </button>
                );
              })
            ) : liveSummaryByHub.terminalTol.hubs.length > 0 ? (
              liveSummaryByHub.terminalTol.hubs.slice(0, 2).map((hub) => (
                <button
                  key={hub.id}
                  type="button"
                  onClick={() => onFocusPosko(hub.lat, hub.lng, hub.name, 14)}
                  className="w-full text-left flex items-center justify-between gap-2 text-[10px] hover:text-[#E55039] cursor-pointer"
                >
                  <span className="truncate font-semibold text-slate-800 dark:text-stone-200">
                    {hub.name}
                  </span>
                  <span className="font-mono text-slate-500 dark:text-stone-400 shrink-0">
                    {hub.code}
                  </span>
                </button>
              ))
            ) : (
              <div className="text-[10px] text-slate-500 dark:text-stone-400">
                Belum ada input Terminal/Tol {opYear}
              </div>
            )}
          </div>
        </div>

        {/* Card 2: Pelabuhan ASDP */}
        <div className="bg-white/58 dark:bg-stone-950/58 backdrop-blur-md border border-white/60 dark:border-stone-700/60 rounded-2xl px-3.5 py-2.5 shadow-lg flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-stone-100 truncate">
                <Ship className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-400 shrink-0" />
                Pelabuhan ASDP
              </span>
              <span className="text-xs font-bold font-mono tabular-nums text-[#E55039] dark:text-[#FF7861] shrink-0">
                {formatCompact(liveSummaryByHub.pelabuhan.total)}
              </span>
            </div>

            <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-stone-400 mt-0.5 font-mono tabular-nums">
              <span>{liveSummaryByHub.pelabuhan.hubs.length} simpul ASDP</span>
              <span>Ref. 2025: {formatCompact(asdpPax25)} pnp</span>
            </div>

            {/* 3-segment breakdown: Pnp vs R2 vs R4 */}
            {(() => {
              const hasLive = liveSummaryByHub.pelabuhan.logs.length > 0;
              const pnp = hasLive ? liveSummaryByHub.pelabuhan.total : asdpPax25;
              const r2 = hasLive
                ? liveSummaryByHub.pelabuhan.logs.reduce((s, l) => s + (l.asdpRoda2 ?? 0), 0)
                : asdpR2_25;
              const r4 = hasLive
                ? liveSummaryByHub.pelabuhan.logs.reduce(
                    (s, l) => s + (l.asdpRoda4 ?? l.vehicleCount),
                    0
                  )
                : asdpR4_25;
              const tot = Math.max(1, pnp + r2 + r4);
              const wP = Math.round((pnp / tot) * 100);
              const wR4 = Math.round((r4 / tot) * 100);
              return (
                <div className="mt-2 space-y-1">
                  <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-stone-800 overflow-hidden flex">
                    <div style={{width: `${wP}%`}} className="h-full bg-[#2563EB]" />
                    <div style={{width: `${wR4}%`}} className="h-full bg-amber-500" />
                    <div style={{width: `${Math.max(2, 100 - wP - wR4)}%`}} className="h-full bg-emerald-600" />
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-slate-500 dark:text-stone-400">
                    <span>{hasLive ? 'R2' : 'Ref25 R2'} {formatCompact(r2)}</span>
                    <span>R4+ {formatCompact(r4)}</span>
                  </div>
                </div>
              );
            })()}
          </div>

          <div className="pt-1.5 mt-1.5 border-t border-slate-100 dark:border-stone-800 space-y-1">
            {liveSummaryByHub.pelabuhan.hubs.length > 0 ? (
              liveSummaryByHub.pelabuhan.hubs.slice(0, 2).map((hub) => (
                <button
                  key={hub.id}
                  type="button"
                  onClick={() => onFocusPosko(hub.lat, hub.lng, hub.name, 14)}
                  className="w-full text-left flex items-center justify-between gap-2 text-[10px] hover:text-[#1D4ED8] cursor-pointer"
                >
                  <span className="truncate font-semibold text-slate-800 dark:text-stone-200">
                    {hub.name}
                  </span>
                  <span className="font-mono text-slate-500 dark:text-stone-400 shrink-0">
                    {hub.code}
                  </span>
                </button>
              ))
            ) : (
              <div className="text-[10px] text-slate-500 dark:text-stone-400">
                Puncak Ref. 2025: 25 Des (51.177 pnp)
              </div>
            )}
            <div className="text-[10px] text-slate-500 dark:text-stone-400 truncate font-mono">
              {liveSummaryByHub.pelabuhan.logs.length > 0
                ? `${liveSummaryByHub.pelabuhan.logs.length} laporan ${opYear} masuk`
                : 'Siaga lintasan Merak–Bakauheni'}
            </div>
          </div>
        </div>

        {/* Card 3: Stasiun KA & Status Lalin */}
        <div className="bg-white/58 dark:bg-stone-950/58 backdrop-blur-md border border-white/60 dark:border-stone-700/60 rounded-2xl px-3.5 py-2.5 shadow-lg flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-stone-100 truncate">
                <Train className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                Stasiun KA
              </span>
              <span className="text-xs font-bold font-mono tabular-nums text-[#E55039] dark:text-[#FF7861] shrink-0">
                {formatCompact(liveSummaryByHub.stasiun.total)}
              </span>
            </div>

            <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-stone-400 mt-0.5 font-mono tabular-nums">
              <span>{liveSummaryByHub.stasiun.hubs.length} stasiun aktif</span>
              <span>Ref. 2025: {formatCompact(stasiunTotal25)}</span>
            </div>

            {(() => {
              const hasLive = liveSummaryByHub.stasiun.logs.length > 0;
              const turunVal = hasLive ? liveSummaryByHub.stasiun.arrivals : stasiunTurun25;
              const naikVal = hasLive ? liveSummaryByHub.stasiun.departures : stasiunNaik25;
              const sum = Math.max(1, turunVal + naikVal);
              const turunPct = Math.round((turunVal / sum) * 100);
              return (
                <div className="mt-2 space-y-1">
                  <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-stone-800 overflow-hidden flex">
                    <div style={{width: `${turunPct}%`}} className="h-full bg-emerald-600" />
                    <div style={{width: `${100 - turunPct}%`}} className="h-full bg-sky-600" />
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-slate-500 dark:text-stone-400">
                    <span>{hasLive ? '↓Trn' : 'Ref25 ↓Trn'} {formatCompact(turunVal)}</span>
                    <span>↑Naik {formatCompact(naikVal)}</span>
                  </div>
                </div>
              );
            })()}
          </div>

          <div className="pt-1.5 mt-1.5 border-t border-slate-100 dark:border-stone-800 space-y-1">
            {liveSummaryByHub.stasiun.hubs.length > 0 ? (
              liveSummaryByHub.stasiun.hubs.slice(0, 2).map((hub) => (
                <button
                  key={hub.id}
                  type="button"
                  onClick={() => onFocusPosko(hub.lat, hub.lng, hub.name, 14)}
                  className="w-full text-left flex items-center justify-between gap-2 text-[10px] hover:text-emerald-700 cursor-pointer"
                >
                  <span className="truncate font-semibold text-slate-800 dark:text-stone-200">
                    {hub.name}
                  </span>
                  <span className="font-mono text-slate-500 dark:text-stone-400 shrink-0">
                    {hub.code}
                  </span>
                </button>
              ))
            ) : (
              <div className="text-[10px] text-slate-500 dark:text-stone-400">
                Rangkasbitung · Serang · Merak
              </div>
            )}
            <div className="text-[10px] text-slate-500 dark:text-stone-400 truncate font-mono">
              {liveSummaryByHub.stasiun.logs.length > 0
                ? `${liveSummaryByHub.stasiun.logs.length} laporan ${opYear}`
                : 'Data pembanding Ref. 2025 siap'}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
