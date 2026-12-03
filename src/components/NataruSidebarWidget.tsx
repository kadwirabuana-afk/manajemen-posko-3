import React, {useMemo, useState} from 'react';
import {BarChart3, Camera, ChevronRight, Plus, TrendingUp} from 'lucide-react';
import {
  computeNataruComparison,
  type NataruComparisonFilters,
} from '../lib/nataruComparisonData';
import type {BantenTrafficSnapshot} from '../lib/bantenTraffic';
import {formatTrafficMinutes} from '../lib/bantenTraffic';
import type {Operation, PassengerLog, Posko} from '../types/posko';

interface NataruSidebarWidgetProps {
  poskos: Posko[];
  passengerLogs: PassengerLog[];
  activeOperation: Operation | null;
  posPamCount: number;
  presentPoskoCount: number;
  dataHubCount: number;
  reportedHubCount: number;
  totalPassengers2026: number;
  totalArrivals2026: number;
  totalDepartures2026: number;
  assignmentsCount: number;
  bantenTraffic: BantenTrafficSnapshot;
  canViewPassengerData: boolean;
  canAttend: boolean;
  canInputPassenger: boolean;
  isAuthenticated: boolean;
  onOpenNataruTab?: () => void;
  onOpenCheckIn?: () => void;
  onOpenAddPassenger?: () => void;
  onFocusTrafficPoint?: (lat: number, lng: number, label: string) => void;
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
  metricFamily: 'penumpang' | 'kendaraan'
) {
  const filters: NataruComparisonFilters = {
    group: 'Semua',
    nodeId,
    metricFamily,
    direction: 'jumlah',
    period: 'total',
    startDayIndex: 0,
    endDayIndex: 8,
    operationId: 'ALL',
  };
  return computeNataruComparison({poskos, passengerLogs, filters});
}

export function NataruSidebarWidget({
  poskos,
  passengerLogs,
  activeOperation,
  posPamCount,
  presentPoskoCount,
  dataHubCount,
  reportedHubCount,
  totalPassengers2026,
  totalArrivals2026,
  totalDepartures2026,
  assignmentsCount,
  bantenTraffic,
  canViewPassengerData,
  canAttend,
  canInputPassenger,
  isAuthenticated,
  onOpenNataruTab,
  onOpenCheckIn,
  onOpenAddPassenger,
  onFocusTrafficPoint,
}: NataruSidebarWidgetProps) {
  const [selectedNodeId, setSelectedNodeId] = useState<WidgetNodeKey>('tol-cikupa');
  const [yearMode, setYearMode] = useState<YearMode>('banding');
  const [activeDayIndex, setActiveDayIndex] = useState<number | null>(null);

  const cikupaComp = useMemo(
    () => makeNodeComparison(poskos, passengerLogs, 'tol-cikupa', 'kendaraan'),
    [poskos, passengerLogs]
  );
  const asdpPaxComp = useMemo(
    () => makeNodeComparison(poskos, passengerLogs, 'asdp-pax', 'penumpang'),
    [poskos, passengerLogs]
  );
  const pakupatanComp = useMemo(
    () => makeNodeComparison(poskos, passengerLogs, 'trm-pakupatan', 'penumpang'),
    [poskos, passengerLogs]
  );
  const rangkasComp = useMemo(
    () => makeNodeComparison(poskos, passengerLogs, 'sts-rangkasbitung', 'penumpang'),
    [poskos, passengerLogs]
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

  const macetCount = bantenTraffic.corridors.filter((c) => c.level === 'Macet').length;
  const padatCount = bantenTraffic.corridors.filter((c) => c.level === 'Padat').length;
  const lancarCount = bantenTraffic.corridors.filter((c) => c.level === 'Lancar').length;

  const activeHighlightValue =
    yearMode === '2026'
      ? highlightedDay?.val2026
      : highlightedDay?.val2025;

  return (
    <aside className="w-full lg:w-[328px] xl:w-[352px] shrink-0 bg-white/58 dark:bg-stone-950/58 backdrop-blur-md border border-white/60 dark:border-stone-700/60 rounded-2xl shadow-lg flex flex-col min-h-0 overflow-hidden">
      {/* Header Row */}
      <div className="px-3.5 py-2.5 border-b border-slate-900/10 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-slate-900 dark:text-stone-100 truncate leading-tight">
            {canViewPassengerData ? 'Data Nataru' : 'Pantauan Posko'}
          </h2>
          <p className="text-[11px] text-slate-600 dark:text-stone-300 truncate">
            {activeOperation ? activeOperation.name : 'Dishub Provinsi Banten'}
          </p>
        </div>

        {canViewPassengerData ? (
          <div className="inline-flex items-center bg-white/55 dark:bg-stone-900/55 border border-white/60 dark:border-stone-700/50 p-0.5 rounded-lg shrink-0 text-[10px] font-semibold">
            {(
              [
                {id: '2025', label: '2025'},
                {id: '2026', label: '2026'},
                {id: 'banding', label: 'Banding'},
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setYearMode(opt.id)}
                className={`px-2 py-1 rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  yearMode === opt.id
                    ? 'bg-[#1D4ED8] text-white shadow-2xs'
                    : 'text-slate-700 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        ) : (
          <span className="text-[11px] font-mono font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
            Lalin Aktif
          </span>
        )}
      </div>

      {/* Scroll-safe compact body */}
      <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-2.5 space-y-2.5">
        {/* Compact 4-Stat Strip */}
        <div className="grid grid-cols-2 gap-1.5">
          <div className="bg-white/48 dark:bg-stone-900/48 border border-white/60 dark:border-stone-700/55 rounded-xl px-2.5 py-1.5">
            <div className="text-[10px] font-medium text-slate-600 dark:text-stone-300">
              Pos Pam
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
              {canViewPassengerData ? 'Simpul Data' : 'Petugas'}
            </div>
            <div className="flex items-baseline justify-between gap-1 mt-0.5">
              <span className="text-sm font-bold font-mono tabular-nums text-[#1D4ED8] dark:text-sky-400">
                {canViewPassengerData ? dataHubCount : assignmentsCount}
              </span>
              <span className="text-[10px] text-slate-600 dark:text-stone-300 font-mono tabular-nums truncate">
                {canViewPassengerData ? `${reportedHubCount} terisi` : 'terjadwal'}
              </span>
            </div>
          </div>

          {canViewPassengerData && (
            <div className="bg-white/48 dark:bg-stone-900/48 border border-white/60 dark:border-stone-700/55 rounded-xl px-2.5 py-1.5">
              <div className="text-[10px] font-medium text-slate-600 dark:text-stone-300">
                Penumpang 2026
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
              canViewPassengerData ? '' : 'col-span-2'
            } bg-white/48 dark:bg-stone-900/48 border border-white/60 dark:border-stone-700/55 rounded-xl px-2.5 py-1.5`}
          >
            <div className="text-[10px] font-medium text-slate-600 dark:text-stone-300">
              Lalin Banten
            </div>
            <div className="flex items-baseline justify-between gap-1 mt-0.5">
              <span
                className={`text-sm font-bold font-mono tabular-nums ${
                  macetCount > 0
                    ? 'text-red-600 dark:text-red-400'
                    : padatCount > 0
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {macetCount} Macet
              </span>
              <span className="text-[10px] text-slate-500 dark:text-stone-400 font-mono tabular-nums truncate">
                {padatCount} padat · {lancarCount} lancar
              </span>
            </div>
          </div>
        </div>

        {canViewPassengerData ? (
          <>
            {/* Node Selector Tabs + 9-Day Bar Chart */}
            <div className="pt-2 border-t border-slate-900/10 dark:border-white/10 space-y-2">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-xs font-bold text-slate-900 dark:text-stone-100 truncate">
                  {selectedMeta.title}
                </span>
                <span className="text-[10px] text-slate-600 dark:text-stone-300 shrink-0 font-mono">
                  24 Des – 1 Jan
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
                <span className="font-bold text-[#1D4ED8] dark:text-sky-300">
                  {highlightedDay?.shortLabel} · {highlightedDay?.dayName}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-bold text-[#1D4ED8] dark:text-sky-300">
                    {activeHighlightValue !== null && activeHighlightValue !== undefined
                      ? `${activeHighlightValue.toLocaleString('id-ID')} ${selectedMeta.unitLabel}`
                      : 'belum ada data'}
                  </span>
                  {yearMode === 'banding' && highlightedDay?.val2026 !== null && highlightedDay?.val2026 !== undefined && (
                    <span className="font-bold text-[#E55039] dark:text-[#FF7861]">
                      / {highlightedDay.val2026.toLocaleString('id-ID')}
                    </span>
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
                    const dayNumLabel = day.shortLabel.split(' ')[0].replace(/^0/, '');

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
                        title={`${day.shortLabel}: 2025 ${
                          day.val2025 !== null ? day.val2025.toLocaleString('id-ID') : '-'
                        } · 2026 ${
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

              {/* Exact Totals Summary */}
              <div className="pt-1.5 border-t border-slate-900/10 dark:border-white/10 space-y-1 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-700 dark:text-stone-300 truncate">
                    {selectedMeta.title} 2025
                  </span>
                  <span className="font-bold font-mono tabular-nums text-slate-900 dark:text-stone-100">
                    {selectedComp.kpi.total2025 !== null
                      ? selectedComp.kpi.total2025.toLocaleString('id-ID')
                      : '-'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-700 dark:text-stone-300 truncate">
                    ASDP Merak 2025 (Pnp)
                  </span>
                  <span className="font-bold font-mono tabular-nums text-slate-900 dark:text-stone-100">
                    {asdpPaxComp.kpi.total2025 !== null
                      ? asdpPaxComp.kpi.total2025.toLocaleString('id-ID')
                      : '-'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-700 dark:text-stone-300 truncate">
                    Total Tahun Ini (2026)
                  </span>
                  <span
                    className={`font-bold font-mono tabular-nums ${
                      selectedComp.kpi.total2026 !== null
                        ? 'text-[#E55039] dark:text-[#FF7861]'
                        : 'text-[#EA580C] dark:text-amber-400'
                    }`}
                  >
                    {selectedComp.kpi.total2026 !== null
                      ? `${selectedComp.kpi.total2026.toLocaleString('id-ID')} (${selectedComp.kpi.pctDisplay})`
                      : 'belum ada data'}
                  </span>
                </div>
              </div>
            </div>

            {/* Puncak 2025 Compact Reference */}
            <div className="pt-2 border-t border-slate-900/10 dark:border-white/10 space-y-1">
              <div className="text-[11px] font-bold text-slate-900 dark:text-stone-100 flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-400" />
                Puncak Arus Nataru 2025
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
          /* Traffic-Only Officer View (No Passenger Data) */
          <div className="pt-2 border-t border-slate-900/10 dark:border-white/10 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-stone-100">
              <span>Koridor Lalu Lintas Banten</span>
              <span className="text-[10px] font-mono text-slate-600 dark:text-stone-300">
                {bantenTraffic.corridors.length} ruas
              </span>
            </div>
            <div className="space-y-1.5">
              {bantenTraffic.corridors.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onFocusTrafficPoint?.(c.focus.lat, c.focus.lng, c.name)}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg bg-white/45 dark:bg-stone-900/45 hover:bg-white/75 dark:hover:bg-stone-800/75 border border-white/60 dark:border-stone-700/55 flex items-center justify-between gap-2 text-[11px] cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 dark:text-stone-100 truncate">
                      {c.name}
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
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Action Footer */}
      <div className="px-3.5 py-2 border-t border-slate-900/10 dark:border-white/10 flex items-center gap-2 shrink-0 bg-white/35 dark:bg-stone-900/35">
        {isAuthenticated && onOpenNataruTab && canViewPassengerData ? (
          <button
            type="button"
            onClick={onOpenNataruTab}
            className="flex-1 py-2 px-3 rounded-xl bg-white/65 dark:bg-stone-800/65 hover:bg-white/90 dark:hover:bg-stone-700/85 border border-white/70 dark:border-stone-700/70 text-xs font-bold text-slate-900 dark:text-stone-100 inline-flex items-center justify-center gap-1.5 shadow-2xs transition-colors cursor-pointer whitespace-nowrap"
          >
            <BarChart3 className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-400" />
            <span>Buka tab Data Nataru 2026</span>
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
            title="Absen Geotag 100m"
            className={`py-2 px-3 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
              !canViewPassengerData || !isAuthenticated ? 'flex-1' : 'shrink-0'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Absen 100m</span>
          </button>
        )}
      </div>
    </aside>
  );
}
