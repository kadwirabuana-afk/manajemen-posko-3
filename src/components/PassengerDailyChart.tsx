import React, {useMemo, useState} from 'react';
import {BarChart3} from 'lucide-react';
import type {PassengerLog} from '../types/posko';

interface PassengerDailyChartProps {
  logs: PassengerLog[];
  headerAction?: React.ReactNode;
}

type ChartViewMode = 'by_point' | 'by_flow';

const POINT_COLORS = [
  '#e55039', // terracotta coral
  '#0038a8', // dishub cobalt
  '#047857', // emerald-700
  '#d97706', // amber-600
  '#0284c7', // sky-600
  '#6d28d9', // violet-700
  '#0f766e', // teal-700
  '#334155', // slate-700
];

function formatShortDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const monthIdx = Math.max(0, Math.min(11, Number(parts[1]) - 1));
  return `${parts[2]} ${months[monthIdx]}`;
}

export function PassengerDailyChart({logs, headerAction}: PassengerDailyChartProps) {
  const [viewMode, setViewMode] = useState<ChartViewMode>('by_point');
  const [selectedPoint, setSelectedPoint] = useState<string>('ALL');
  const [hoveredBar, setHoveredBar] = useState<{
    date: string;
    label: string;
    arrivals: number;
    departures: number;
    total: number;
    vehicles: number;
  } | null>(null);

  // Unique reporting points ("setiap titik")
  const points = useMemo(() => {
    const map = new Map<string, {key: string; label: string; hubType: string; total: number}>();
    for (const log of logs) {
      const key = `${log.hubType}::${log.hubName}`;
      const existing = map.get(key);
      if (existing) {
        existing.total += log.totalPassengers;
      } else {
        map.set(key, {
          key,
          label: log.hubName,
          hubType: log.hubType,
          total: log.totalPassengers,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [logs]);

  const activePoints = useMemo(() => {
    if (selectedPoint === 'ALL') return points.slice(0, 8);
    return points.filter((p) => p.key === selectedPoint);
  }, [points, selectedPoint]);

  // Sorted unique dates
  const dates = useMemo(() => {
    const set = new Set<string>();
    for (const log of logs) {
      if (selectedPoint !== 'ALL' && `${log.hubType}::${log.hubName}` !== selectedPoint) {
        continue;
      }
      if (log.logDate) set.add(log.logDate);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b)).slice(-14);
  }, [logs, selectedPoint]);

  // Aggregate daily values
  const dailySeries = useMemo(() => {
    return dates.map((date) => {
      const dayLogs = logs.filter(
        (l) =>
          l.logDate === date &&
          (selectedPoint === 'ALL' || `${l.hubType}::${l.hubName}` === selectedPoint)
      );
      const totalArrivals = dayLogs.reduce((s, l) => s + l.arrivals, 0);
      const totalDepartures = dayLogs.reduce((s, l) => s + l.departures, 0);
      const totalVehicles = dayLogs.reduce((s, l) => s + l.vehicleCount, 0);

      const perPoint = activePoints.map((pt, idx) => {
        const ptLogs = dayLogs.filter((l) => `${l.hubType}::${l.hubName}` === pt.key);
        const arrivals = ptLogs.reduce((s, l) => s + l.arrivals, 0);
        const departures = ptLogs.reduce((s, l) => s + l.departures, 0);
        const total = arrivals + departures;
        const vehicles = ptLogs.reduce((s, l) => s + l.vehicleCount, 0);
        return {
          key: pt.key,
          label: pt.label,
          hubType: pt.hubType,
          color: POINT_COLORS[idx % POINT_COLORS.length],
          arrivals,
          departures,
          total,
          vehicles,
        };
      });

      return {
        date,
        shortDate: formatShortDate(date),
        totalArrivals,
        totalDepartures,
        totalAll: totalArrivals + totalDepartures,
        totalVehicles,
        perPoint,
      };
    });
  }, [dates, logs, selectedPoint, activePoints]);

  const maxY = useMemo(() => {
    let maxVal = 0;
    for (const day of dailySeries) {
      if (viewMode === 'by_flow') {
        maxVal = Math.max(maxVal, day.totalArrivals, day.totalDepartures);
      } else {
        for (const pt of day.perPoint) {
          maxVal = Math.max(maxVal, pt.total);
        }
      }
    }
    if (maxVal === 0) return 100;
    const magnitude = Math.pow(10, Math.floor(Math.log10(maxVal)));
    return Math.ceil((maxVal * 1.15) / magnitude) * magnitude;
  }, [dailySeries, viewMode]);

  const yTicks = useMemo(() => {
    return [0, 0.25, 0.5, 0.75, 1].map((ratio) => Math.round(maxY * ratio));
  }, [maxY]);

  return (
    <section className="bg-white dark:bg-stone-900 border border-slate-200 dark:border-stone-800 rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-stone-100 inline-flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-sky-700 dark:text-sky-400" />
            Grafik Harian Data Penumpang per Titik Simpul
          </h2>
          <p className="text-xs text-slate-500 dark:text-stone-400 mt-0.5">
            Visualisasi jumlah penumpang harian di setiap titik Terminal, Bandara, Pelabuhan, Toll,
            dan Stasiun.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter Titik Grafik"
            value={selectedPoint}
            onChange={(e) => setSelectedPoint(e.target.value)}
            className="px-3 py-1.5 text-xs font-medium bg-white dark:bg-stone-800 border border-slate-300 dark:border-stone-700 rounded-lg text-slate-800 dark:text-stone-100"
          >
            <option value="ALL">Semua Titik ({points.length})</option>
            {points.map((pt) => (
              <option key={pt.key} value={pt.key}>
                {pt.hubType} — {pt.label}
              </option>
            ))}
          </select>

          <div className="inline-flex border border-slate-300 dark:border-stone-700 rounded-lg overflow-hidden text-xs">
            <button
              type="button"
              onClick={() => setViewMode('by_point')}
              className={`px-3 py-1.5 font-medium transition-colors ${
                viewMode === 'by_point'
                  ? 'bg-slate-900 dark:bg-[#C23B26] text-white'
                  : 'bg-white dark:bg-stone-800 text-slate-700 dark:text-stone-200 hover:bg-slate-50 dark:hover:bg-stone-700'
              }`}
            >
              Per Titik
            </button>
            <button
              type="button"
              onClick={() => setViewMode('by_flow')}
              className={`px-3 py-1.5 font-medium border-l border-slate-300 dark:border-stone-700 transition-colors ${
                viewMode === 'by_flow'
                  ? 'bg-slate-900 dark:bg-[#C23B26] text-white'
                  : 'bg-white dark:bg-stone-800 text-slate-700 dark:text-stone-200 hover:bg-slate-50 dark:hover:bg-stone-700'
              }`}
            >
              Datang vs Berangkat
            </button>
          </div>
          {headerAction}
        </div>
      </div>

      {dailySeries.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-500 dark:text-stone-400">
          Belum ada data penumpang untuk ditampilkan pada grafik harian. Tambahkan laporan penumpang
          harian agar grafik tiap titik terbentuk otomatis.
        </div>
      ) : (
        <div className="p-5 space-y-4">
          {/* Interactive Hover Readout */}
          <div className="min-h-[32px] px-3.5 py-2 bg-slate-50 dark:bg-stone-950/60 border border-slate-200 dark:border-stone-800 rounded-lg flex flex-wrap items-center justify-between gap-2 text-xs">
            {hoveredBar ? (
              <>
                <div className="font-semibold text-slate-900 dark:text-stone-100">
                  {formatShortDate(hoveredBar.date)} · {hoveredBar.label}
                </div>
                <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
                  <span className="text-emerald-700 dark:text-emerald-400">
                    Datang: {hoveredBar.arrivals.toLocaleString('id-ID')}
                  </span>
                  <span className="text-sky-700 dark:text-sky-400">
                    Berangkat: {hoveredBar.departures.toLocaleString('id-ID')}
                  </span>
                  <span className="font-bold text-slate-900 dark:text-stone-100">
                    Total: {hoveredBar.total.toLocaleString('id-ID')} jiwa
                  </span>
                  <span className="text-slate-600 dark:text-stone-400">
                    Armada: {hoveredBar.vehicles.toLocaleString('id-ID')}
                  </span>
                </div>
              </>
            ) : (
              <span className="text-slate-500 dark:text-stone-400">
                Arahkan kursor pada batang grafik untuk melihat rincian penumpang datang,
                berangkat, dan armada per titik.
              </span>
            )}
          </div>

          {/* Responsive SVG Chart */}
          <div className="w-full overflow-x-auto">
            {(() => {
              const chartHeight = 250;
              const padTop = 16;
              const padBottom = 38;
              const padLeft = 56;
              const padRight = 16;
              const plotHeight = chartHeight - padTop - padBottom;
              const seriesPerGroup =
                viewMode === 'by_flow' ? 2 : Math.max(1, activePoints.length);
              const barWidth = Math.max(14, Math.min(34, Math.floor(140 / seriesPerGroup)));
              const barGap = 4;
              const groupWidth = Math.max(
                72,
                seriesPerGroup * barWidth + (seriesPerGroup - 1) * barGap + 28
              );
              const chartWidth = Math.max(620, padLeft + padRight + dailySeries.length * groupWidth);

              return (
                <svg
                  viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                  className="w-full min-w-[600px] h-[250px] select-none"
                  role="img"
                  aria-label="Grafik harian jumlah penumpang per titik"
                >
                  {/* Horizontal Gridlines & Y-Axis Ticks */}
                  {yTicks.map((tick) => {
                    const y = padTop + plotHeight - (tick / maxY) * plotHeight;
                    return (
                      <g key={tick}>
                        <line
                          x1={padLeft}
                          y1={y}
                          x2={chartWidth - padRight}
                          y2={y}
                          className="stroke-slate-200 dark:stroke-stone-800"
                          strokeWidth={1}
                        />
                        <text
                          x={padLeft - 8}
                          y={y + 4}
                          textAnchor="end"
                          className="fill-slate-500 dark:fill-stone-400 text-[10px] font-mono"
                        >
                          {tick.toLocaleString('id-ID')}
                        </text>
                      </g>
                    );
                  })}

                  {/* Bars Grouped by Date */}
                  {dailySeries.map((day, dayIdx) => {
                    const groupX = padLeft + dayIdx * groupWidth;
                    const bars =
                      viewMode === 'by_flow'
                        ? [
                            {
                              key: 'arrivals',
                              label: selectedPoint === 'ALL' ? 'Semua Titik (Datang)' : `${activePoints[0]?.label || ''} (Datang)`,
                              value: day.totalArrivals,
                              color: '#047857',
                              arrivals: day.totalArrivals,
                              departures: day.totalDepartures,
                              total: day.totalAll,
                              vehicles: day.totalVehicles,
                            },
                            {
                              key: 'departures',
                              label: selectedPoint === 'ALL' ? 'Semua Titik (Berangkat)' : `${activePoints[0]?.label || ''} (Berangkat)`,
                              value: day.totalDepartures,
                              color: '#0369a1',
                              arrivals: day.totalArrivals,
                              departures: day.totalDepartures,
                              total: day.totalAll,
                              vehicles: day.totalVehicles,
                            },
                          ]
                        : day.perPoint.map((pt) => ({
                            key: pt.key,
                            label: `${pt.hubType} — ${pt.label}`,
                            value: pt.total,
                            color: pt.color,
                            arrivals: pt.arrivals,
                            departures: pt.departures,
                            total: pt.total,
                            vehicles: pt.vehicles,
                          }));

                    const totalBarsW = bars.length * barWidth + Math.max(0, bars.length - 1) * barGap;
                    const startX = groupX + (groupWidth - totalBarsW) / 2;

                    return (
                      <g key={day.date}>
                        {bars.map((bar, bIdx) => {
                          const barH = Math.max(2, (bar.value / maxY) * plotHeight);
                          const x = startX + bIdx * (barWidth + barGap);
                          const y = padTop + plotHeight - barH;
                          return (
                            <g key={bar.key}>
                              <rect
                                x={x}
                                y={bar.value === 0 ? padTop + plotHeight - 2 : y}
                                width={barWidth}
                                height={bar.value === 0 ? 2 : barH}
                                rx={3}
                                fill={bar.color}
                                opacity={0.9}
                                className="cursor-pointer hover:opacity-100 transition-opacity"
                                onMouseEnter={() =>
                                  setHoveredBar({
                                    date: day.date,
                                    label: bar.label,
                                    arrivals: bar.arrivals,
                                    departures: bar.departures,
                                    total: bar.total,
                                    vehicles: bar.vehicles,
                                  })
                                }
                                onMouseLeave={() => setHoveredBar(null)}
                              />
                              {bar.value > 0 && (
                                <text
                                  x={x + barWidth / 2}
                                  y={Math.max(11, y - 4)}
                                  textAnchor="middle"
                                  className="fill-slate-700 dark:fill-stone-300 text-[9px] font-mono"
                                >
                                  {bar.value >= 1000
                                    ? `${(bar.value / 1000).toFixed(1)}k`
                                    : bar.value}
                                </text>
                              )}
                            </g>
                          );
                        })}

                        {/* Date Label */}
                        <text
                          x={groupX + groupWidth / 2}
                          y={chartHeight - 14}
                          textAnchor="middle"
                          className="fill-slate-700 dark:fill-stone-300 text-[11px] font-mono font-medium"
                        >
                          {day.shortDate}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              );
            })()}
          </div>

          {/* Interactive Legend */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 border-t border-slate-100 dark:border-stone-800 text-xs">
            {viewMode === 'by_flow' ? (
              <>
                <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-stone-300 font-medium">
                  <span className="w-3 h-3 rounded-sm bg-emerald-700 inline-block" />
                  Penumpang Datang / Turun
                </span>
                <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-stone-300 font-medium">
                  <span className="w-3 h-3 rounded-sm bg-sky-700 inline-block" />
                  Penumpang Berangkat / Naik
                </span>
              </>
            ) : (
              activePoints.map((pt, idx) => (
                <button
                  key={pt.key}
                  type="button"
                  onClick={() => setSelectedPoint(selectedPoint === pt.key ? 'ALL' : pt.key)}
                  className="inline-flex items-center gap-1.5 text-slate-700 dark:text-stone-300 hover:text-slate-950 dark:hover:text-white font-medium"
                >
                  <span
                    className="w-3 h-3 rounded-sm inline-block shrink-0"
                    style={{backgroundColor: POINT_COLORS[idx % POINT_COLORS.length]}}
                  />
                  <span>
                    {pt.label} ({pt.total.toLocaleString('id-ID')})
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </section>
  );
}
