import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertCircle,
  BarChart3,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FileSpreadsheet,
  Filter,
  Image as ImageIcon,
  Layers,
  MapPin,
  Printer,
  RotateCcw,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {AnimatedCard, ScrollWordRevealTitle} from './MotionEffects';
import {
  NATARU_AUDIT_NOTES,
  NATARU_DAYS,
  NATARU_NODES,
  computeNataruComparison,
  isNodeActiveForMetric,
  resolveMapPoskoMatch,
  type NataruComparisonFilters,
  type NataruDirectionFilter,
  type NataruGroupId,
  type NataruMetricFamily,
  type NataruPeriodFilter,
} from '../lib/nataruComparisonData';
import {
  downloadElementScreenshotAsPng,
  downloadSvgChartAsPng,
  exportNataruRecapToExcel,
} from '../lib/nataruExports';
import {useTheme} from './ThemeContext';
import type {Operation, PassengerLog, Posko} from '../types/posko';

interface NataruComparisonTabProps {
  poskos: Posko[];
  passengerLogs: PassengerLog[];
  operations: Operation[];
  selectedOperationId?: string;
  onFocusMapPosko?: (lat: number, lng: number, label: string) => void;
  compact?: boolean;
}

const COLOR_2025 = '#5C768D'; // Slate-blue
const COLOR_2025_LIGHT = '#89A1B7';
const COLOR_2026 = '#E55039'; // Dishub orange-coral
const COLOR_2026_LIGHT = '#F59E0B';
const COLOR_UP = '#16A34A';
const COLOR_DOWN = '#DC2626';

function formatExact(val: number | null | undefined, emptyText = '-'): string {
  if (val === null || val === undefined) return emptyText;
  return val.toLocaleString('id-ID');
}

function formatAxisCompact(val: number): string {
  const abs = Math.abs(val);
  if (abs >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}jt`;
  if (abs >= 1_000) return `${Math.round(val / 1_000)}rb`;
  return String(Math.round(val));
}

function formatDiffExact(val: number | null): string {
  if (val === null) return 'belum ada data';
  if (val > 0) return `+${val.toLocaleString('id-ID')}`;
  return val.toLocaleString('id-ID');
}

const DEFAULT_FILTERS: NataruComparisonFilters = {
  group: 'Semua',
  nodeId: 'ALL',
  metricFamily: 'semua',
  direction: 'jumlah',
  period: 'total',
  startDayIndex: 0,
  endDayIndex: 8,
  operationId: 'ALL',
  compareMatchedDaysOnly: true,
};

export function NataruComparisonTab({
  poskos,
  passengerLogs,
  operations,
  selectedOperationId,
  onFocusMapPosko,
  compact = false,
}: NataruComparisonTabProps) {
  const {isDark} = useTheme();

  const [filters, setFilters] = useState<NataruComparisonFilters>(() => ({
    ...DEFAULT_FILTERS,
    operationId: selectedOperationId || 'ALL',
  }));
  const [deltaMode, setDeltaMode] = useState<'node' | 'day'>('node');
  const [showAuditNotes, setShowAuditNotes] = useState(false);
  const [showMapMatrix, setShowMapMatrix] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [capturingScreenshot, setCapturingScreenshot] = useState(false);
  const [exportMsg, setExportMsg] = useState<string | null>(null);

  // Sync active operation when header selector changes
  useEffect(() => {
    if (!selectedOperationId) return;
    setFilters((prev) =>
      prev.operationId === selectedOperationId
        ? prev
        : {...prev, operationId: selectedOperationId}
    );
  }, [selectedOperationId]);

  const selectedOperation = useMemo(
    () =>
      filters.operationId === 'ALL'
        ? null
        : operations.find((op) => op.id === filters.operationId) || null,
    [operations, filters.operationId]
  );

  // Interactive hover states for 4 charts
  const [hoveredLineIdx, setHoveredLineIdx] = useState<number | null>(null);
  const [hoveredGroupIdx, setHoveredGroupIdx] = useState<number | null>(null);
  const [hoveredDeltaIdx, setHoveredDeltaIdx] = useState<number | null>(null);
  const [hoveredShiftIdx, setHoveredShiftIdx] = useState<number | null>(null);

  const pageRef = useRef<HTMLDivElement | null>(null);
  const lineSvgRef = useRef<SVGSVGElement | null>(null);
  const groupedSvgRef = useRef<SVGSVGElement | null>(null);
  const deltaSvgRef = useRef<SVGSVGElement | null>(null);
  const shiftSvgRef = useRef<SVGSVGElement | null>(null);

  const result = useMemo(
    () =>
      computeNataruComparison({
        poskos,
        passengerLogs,
        filters,
        activeOperation: selectedOperation,
      }),
    [poskos, passengerLogs, filters, selectedOperation]
  );

  // Node dropdown choices filtered by group + metric + map match
  const selectableNodes = useMemo(() => {
    return NATARU_NODES.filter((n) => {
      if (filters.group !== 'Semua' && n.group !== filters.group) return false;
      if (!isNodeActiveForMetric(n, filters.metricFamily)) return false;
      return true;
    }).map((n) => ({
      ...n,
      mapMatch: resolveMapPoskoMatch(n, poskos),
    }));
  }, [filters.group, filters.metricFamily, poskos]);

  const periodLabel = useMemo(() => {
    if (result.isCustomPeriodAligned && selectedOperation) {
      return `${selectedOperation.name} (${result.livePeriodSummary}) vs Ref. 2025`;
    }
    if (filters.period === 'natal') return 'Arus Natal (24–27 Des)';
    if (filters.period === 'tahun_baru') return 'Arus Tahun Baru (28 Des–1 Jan)';
    const dStart = NATARU_DAYS[filters.startDayIndex]?.shortLabel || '24 Des';
    const dEnd = NATARU_DAYS[filters.endDayIndex]?.shortLabel || '01 Jan';
    return `${dStart} – ${dEnd}`;
  }, [filters.period, filters.startDayIndex, filters.endDayIndex, result.isCustomPeriodAligned, result.livePeriodSummary, selectedOperation]);

  const metricLabel = useMemo(() => {
    const fam =
      filters.metricFamily === 'penumpang'
        ? 'Penumpang'
        : filters.metricFamily === 'kendaraan'
          ? 'Kendaraan / Armada'
          : 'Penumpang & Jalur Tol';
    const dir =
      filters.direction === 'masuk'
        ? 'Masuk / Turun / Datang'
        : filters.direction === 'keluar'
          ? 'Keluar / Naik / Berangkat'
          : 'Jumlah Total';
    return `${fam} (${dir})`;
  }, [filters.metricFamily, filters.direction]);

  const handleGroupChange = (nextGroup: 'Semua' | NataruGroupId) => {
    setFilters((prev) => {
      const nextMetric =
        nextGroup === 'Gerbang Tol' && prev.metricFamily === 'penumpang'
          ? 'kendaraan'
          : prev.metricFamily;
      const validNode =
        prev.nodeId === 'ALL'
          ? 'ALL'
          : NATARU_NODES.some(
                (n) =>
                  n.id === prev.nodeId &&
                  (nextGroup === 'Semua' || n.group === nextGroup) &&
                  isNodeActiveForMetric(n, nextMetric)
              )
            ? prev.nodeId
            : 'ALL';
      return {
        ...prev,
        group: nextGroup,
        metricFamily: nextMetric,
        nodeId: validNode,
      };
    });
  };

  const handleMetricChange = (nextMetric: NataruMetricFamily) => {
    setFilters((prev) => {
      const validNode =
        prev.nodeId === 'ALL'
          ? 'ALL'
          : NATARU_NODES.some(
                (n) =>
                  n.id === prev.nodeId &&
                  (prev.group === 'Semua' || n.group === prev.group) &&
                  isNodeActiveForMetric(n, nextMetric)
              )
            ? prev.nodeId
            : 'ALL';
      return {
        ...prev,
        metricFamily: nextMetric,
        nodeId: validNode,
      };
    });
  };

  const handlePeriodChange = (nextPeriod: NataruPeriodFilter) => {
    setFilters((prev) => ({
      ...prev,
      period: nextPeriod,
      startDayIndex: nextPeriod === 'tahun_baru' ? 4 : 0,
      endDayIndex: nextPeriod === 'natal' ? 3 : 8,
    }));
  };

  const handleDownloadPng = async (
    svgEl: SVGSVGElement | null,
    title: string,
    slug: string
  ) => {
    try {
      const ok = await downloadSvgChartAsPng({
        svgElement: svgEl,
        title,
        subtitle: `Nataru 2025 vs Tahun Ini · ${periodLabel} · ${metricLabel}`,
        filename: `${slug}-${new Date().toISOString().slice(0, 10)}.png`,
        isDark,
      });
      setExportMsg(ok ? `Grafik "${title}" diunduh (PNG).` : 'Gagal mengekspor grafik PNG.');
    } catch {
      setExportMsg('Gagal mengekspor grafik ke PNG.');
    }
    window.setTimeout(() => setExportMsg(null), 3500);
  };

  const handleDownloadExcel = async () => {
    setExportingExcel(true);
    try {
      await exportNataruRecapToExcel({
        result,
        filters,
        periodLabel,
        metricLabel,
      });
      setExportMsg('File Excel rekap Nataru 2025 vs 2026 berhasil diunduh.');
    } catch {
      setExportMsg('Gagal membuat file Excel.');
    } finally {
      setExportingExcel(false);
      window.setTimeout(() => setExportMsg(null), 3500);
    }
  };

  const handleDownloadScreenshot = async () => {
    setCapturingScreenshot(true);
    try {
      const ok = await downloadElementScreenshotAsPng({
        element: pageRef.current,
        filename: `Screenshot-Data-Penumpang-Tol-Nataru-2026-${new Date().toISOString().slice(0, 10)}.png`,
        isDark,
      });
      setExportMsg(
        ok
          ? 'Screenshot halaman Data Penumpang & Tol Nataru 2026 berhasil diunduh (PNG).'
          : 'Gagal mengambil screenshot halaman.'
      );
    } catch {
      setExportMsg('Gagal mengambil screenshot halaman.');
    } finally {
      setCapturingScreenshot(false);
      window.setTimeout(() => setExportMsg(null), 3500);
    }
  };

  // ==================== CHART 1: DAILY LINE GEOMETRY ====================
  const lineChart = useMemo(() => {
    const W = 760;
    const H = 265;
    const padL = 56;
    const padR = 20;
    const padT = 18;
    const padB = 38;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;
    const rows = result.dailySeries;
    const maxVal = Math.max(
      10,
      ...rows.map((r) => Math.max(r.val2025 ?? 0, r.val2026 ?? 0))
    );
    const count = Math.max(1, rows.length);
    const getX = (i: number) =>
      count === 1 ? padL + innerW / 2 : padL + (i / (count - 1)) * innerW;
    const getY = (val: number) => padT + innerH - (val / maxVal) * innerH;

    const buildSegments = (vals: Array<number | null>) => {
      const segs: string[] = [];
      let current = '';
      vals.forEach((v, i) => {
        if (v === null) {
          if (current) {
            segs.push(current);
            current = '';
          }
          return;
        }
        const cmd = current ? 'L' : 'M';
        current += `${current ? ' ' : ''}${cmd} ${getX(i).toFixed(1)} ${getY(v).toFixed(1)}`;
      });
      if (current) segs.push(current);
      return segs;
    };

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
      y: padT + innerH - t * innerH,
      label: formatAxisCompact(maxVal * t),
    }));

    return {
      W,
      H,
      padL,
      padR,
      padT,
      padB,
      innerH,
      rows,
      yTicks,
      getX,
      getY,
      segs2025: buildSegments(rows.map((r) => r.val2025)),
      segs2026: buildSegments(rows.map((r) => r.val2026)),
    };
  }, [result.dailySeries]);

  // ==================== CHART 2: GROUPED BAR PER SIMPUL ====================
  const groupedChart = useMemo(() => {
    const items = result.nodeSeries;
    const W = Math.max(760, items.length * 64 + 80);
    const H = 290;
    const padL = 56;
    const padR = 16;
    const padT = 18;
    const padB = 74;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;
    const maxVal = Math.max(
      10,
      ...items.map((r) => Math.max(r.val2025 ?? 0, r.val2026 ?? 0))
    );
    const slotW = innerW / Math.max(1, items.length);
    const barW = Math.min(20, Math.max(8, (slotW - 14) / 2));
    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
      y: padT + innerH - t * innerH,
      label: formatAxisCompact(maxVal * t),
    }));

    return {W, H, padL, padR, padT, padB, innerH, slotW, barW, maxVal, items, yTicks};
  }, [result.nodeSeries]);

  // ==================== CHART 3: DELTA BAR (SELISIH) ====================
  const deltaItems = useMemo(() => {
    if (deltaMode === 'day') {
      return result.dailySeries.map((d) => ({
        key: d.date2025Iso,
        label: d.shortLabel,
        subLabel: `${d.dayName} (H-${d.dayNumber})`,
        val2025: d.val2025,
        val2026: d.val2026,
        diff: d.diff,
      }));
    }
    return result.nodeSeries.map((n) => ({
      key: n.nodeId,
      label: n.shortName,
      subLabel: n.mapName,
      val2025: n.val2025,
      val2026: n.val2026,
      diff: n.diff,
    }));
  }, [deltaMode, result.dailySeries, result.nodeSeries]);

  const deltaChart = useMemo(() => {
    const W = Math.max(720, deltaItems.length * 58 + 80);
    const H = 270;
    const padL = 58;
    const padR = 16;
    const padT = 22;
    const padB = 70;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;
    const maxAbs = Math.max(
      10,
      ...deltaItems.map((it) => Math.abs(it.diff ?? 0))
    );
    const zeroY = padT + innerH / 2;
    const halfH = innerH / 2;
    const slotW = innerW / Math.max(1, deltaItems.length);
    const barW = Math.min(28, Math.max(12, slotW * 0.52));

    const yTicks = [1, 0.5, 0, -0.5, -1].map((t) => ({
      y: zeroY - t * halfH,
      label: t === 0 ? '0' : `${t > 0 ? '+' : ''}${formatAxisCompact(maxAbs * t)}`,
    }));

    return {W, H, padL, padR, padT, padB, zeroY, halfH, slotW, barW, maxAbs, yTicks};
  }, [deltaItems]);

  // ==================== CHART 4: SHIFT I vs SHIFT II ====================
  const shiftBars = useMemo(() => {
    const sc = result.shiftComparison;
    return [
      {
        label: 'Shift I (Pagi–Sore)',
        val2025: sc.s1_2025,
        val2026: sc.s1_2026,
      },
      {
        label: 'Shift II (Malam–Pagi)',
        val2025: sc.s2_2025,
        val2026: sc.s2_2026,
      },
    ];
  }, [result.shiftComparison]);

  const shiftChart = useMemo(() => {
    const W = 520;
    const H = 240;
    const padL = 58;
    const padR = 20;
    const padT = 18;
    const padB = 42;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;
    const maxVal = Math.max(
      10,
      ...shiftBars.map((s) => Math.max(s.val2025 ?? 0, s.val2026 ?? 0))
    );
    const slotW = innerW / 2;
    const barW = 42;
    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
      y: padT + innerH - t * innerH,
      label: formatAxisCompact(maxVal * t),
    }));
    return {W, H, padL, padR, padT, padB, innerH, slotW, barW, maxVal, yTicks};
  }, [shiftBars]);

  const matchedLiveCount = useMemo(
    () =>
      NATARU_NODES.filter((n) => resolveMapPoskoMatch(n, poskos).isLiveOnMap).length,
    [poskos]
  );

  const axisStroke = isDark ? '#334155' : '#E2E8F0';
  const tickTextFill = isDark ? '#94A3B8' : '#64748B';

  return (
    <div ref={pageRef} className={compact ? 'space-y-4' : 'space-y-6'}>
      {/* Page Title & Action Header */}
      <section className="bg-white dark:bg-[#1E1E24] border border-[#EADFD7] dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-300">
              <BarChart3 className="w-3.5 h-3.5 text-[#E55039]" />
              <span>Dasbor Perbandingan Read-Only · Provinsi Banten</span>
            </div>
            <ScrollWordRevealTitle
              as="h2"
              text="Data Penumpang dan Jalur Lintas Tol Nataru 2026"
              className="text-lg sm:text-xl font-extrabold text-[#2B1D18] dark:text-slate-100 tracking-tight"
            />
            <p className="text-xs text-[#6B574E] dark:text-slate-400 leading-relaxed">
              Pembandingan otomatis <span className="font-semibold text-[#5C768D] dark:text-slate-200">DATA 2025 (24 Des 2025 – 1 Jan 2026)</span> terhadap input live{' '}
              <span className="font-semibold text-[#E55039]">Tahun Ini (24 Des 2026 – 1 Jan 2027)</span> berdasarkan Hari ke-N &amp; titik simpul peta Posko.
            </p>
          </div>

          <div data-no-screenshot="true" className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleDownloadScreenshot()}
              disabled={capturingScreenshot}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#E55039] hover:bg-[#D1412A] disabled:opacity-50 rounded-xl shadow-2xs cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              <span>{capturingScreenshot ? 'Memotret...' : 'Screenshot (PNG)'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleDownloadExcel()}
              disabled={exportingExcel}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-xl shadow-2xs cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>{exportingExcel ? 'Menyiapkan...' : 'Unduh Excel (.xlsx)'}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#2B1D18] dark:bg-slate-700 hover:bg-stone-800 dark:hover:bg-slate-600 rounded-xl shadow-2xs cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak / PDF</span>
            </button>
          </div>
        </div>

        {exportMsg && (
          <div
            data-no-screenshot="true"
            className="px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-900 dark:text-emerald-200 flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{exportMsg}</span>
          </div>
        )}

        {/* Map Matching & Data Quality Audit Quick Pills */}
        <div className="pt-2 border-t border-[#EFE5DE] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold">
              <MapPin className="w-3.5 h-3.5 text-[#E55039]" />
              <span>
                {matchedLiveCount}/15 kategori terhubung ke Pos aktif peta ({NATARU_NODES.filter((n) => n.mapPresetCode).length}/15 ada di preset peta)
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 font-semibold">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>6 catatan penyesuaian nama peta &amp; data 2025</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowMapMatrix((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#24242C] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span>Cocokkan Simpul &amp; Peta</span>
              {showMapMatrix ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => setShowAuditNotes((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/40 text-[11px] font-semibold text-amber-900 dark:text-amber-200 hover:bg-amber-100/70 dark:hover:bg-amber-950/60 cursor-pointer"
            >
              <AlertCircle className="w-3.5 h-3.5" />
              <span>Bagian yang Tidak Cocok</span>
              {showAuditNotes ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Audit Notes Drawer */}
        {showAuditNotes && (
          <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/80 grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
            {NATARU_AUDIT_NOTES.map((note) => (
              <div
                key={note.id}
                className="p-2.5 rounded-lg bg-white/90 dark:bg-[#18181D] border border-amber-200/70 dark:border-slate-800 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900 dark:text-slate-100">{note.title}</span>
                  <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-200 text-[10px] font-bold shrink-0">
                    {note.category}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  {note.detail}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Map Matrix Drawer */}
        {showMapMatrix && (
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-[#16161B] border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  <th className="py-2 px-3">Kelompok</th>
                  <th className="py-2 px-3">Nama di DATA 2025</th>
                  <th className="py-2 px-3">Titik Pos di Peta Aplikasi</th>
                  <th className="py-2 px-3">Status Kecocokan</th>
                  <th className="py-2 px-3 text-right">Peta</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {NATARU_NODES.map((n) => {
                  const m = resolveMapPoskoMatch(n, poskos);
                  return (
                    <tr key={n.id} className="bg-white dark:bg-[#1E1E24]">
                      <td className="py-2 px-3 font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {n.group}
                      </td>
                      <td className="py-2 px-3 font-medium text-slate-900 dark:text-slate-100">
                        {n.name2025}
                      </td>
                      <td className="py-2 px-3 text-slate-700 dark:text-slate-300">
                        {m.presetCode ? (
                          <span>
                            <span className="font-mono font-bold text-sky-700 dark:text-sky-400">
                              {m.presetCode}
                            </span>{' '}
                            · {m.mapName}
                            {!m.isLiveOnMap && (
                              <span className="ml-1.5 text-[10px] text-amber-700 dark:text-amber-300">
                                (dari preset peta)
                              </span>
                            )}
                          </span>
                        ) : (
                          <span className="text-red-700 dark:text-red-400 font-semibold">
                            Belum ada pin di peta (pending koordinat)
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                            n.matchStatus === 'exact'
                              ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300'
                              : n.matchStatus === 'alias'
                                ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300'
                                : 'bg-red-100 dark:bg-red-950/70 text-red-800 dark:text-red-300'
                          }`}
                        >
                          {n.matchStatus === 'exact'
                            ? 'Cocok Persis'
                            : n.matchStatus === 'alias'
                              ? 'Dipetakan via Alias'
                              : 'Pending di Peta'}
                        </span>
                        {n.mismatchNote && (
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 max-w-md">
                            {n.mismatchNote}
                          </div>
                        )}
                      </td>
                      <td className="py-2 px-3 text-right whitespace-nowrap">
                        {onFocusMapPosko && m.lat !== null && m.lng !== null ? (
                          <button
                            type="button"
                            onClick={() => onFocusMapPosko(m.lat!, m.lng!, m.mapName)}
                            className="px-2 py-1 text-[11px] font-semibold text-sky-700 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/60 rounded cursor-pointer"
                          >
                            Lihat Peta
                          </button>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Filters Section */}
      <section className="bg-white dark:bg-[#1E1E24] border border-[#EADFD7] dark:border-slate-800 rounded-2xl p-4 space-y-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2B1D18] dark:text-slate-100">
            <Filter className="w-4 h-4 text-[#E55039]" />
            <span>Filter Perbandingan Data</span>
          </div>
          <button
            type="button"
            onClick={() =>
              setFilters({
                ...DEFAULT_FILTERS,
                operationId: selectedOperationId || 'ALL',
              })
            }
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Filter</span>
          </button>
        </div>

        {/* Group Quick Tabs */}
        <div className="flex flex-wrap gap-1.5">
          {(['Semua', 'Terminal', 'Stasiun', 'Gerbang Tol', 'ASDP'] as const).map((grp) => {
            const active = filters.group === grp;
            return (
              <button
                key={grp}
                type="button"
                onClick={() => handleGroupChange(grp)}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#2B1D18] dark:bg-[#E55039] text-white border-[#2B1D18] dark:border-[#E55039]'
                    : 'bg-slate-50 dark:bg-[#24242C] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {grp}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Specific Simpul */}
          <div className="space-y-1">
            <label
              htmlFor="nataru-filter-node"
              className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400"
            >
              Simpul Tertentu (Data 2025 ↔ Map)
            </label>
            <select
              id="nataru-filter-node"
              value={filters.nodeId}
              onChange={(e) => setFilters((p) => ({...p, nodeId: e.target.value}))}
              className="w-full min-h-[40px] px-3 py-2 text-xs bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-xl"
            >
              <option value="ALL">Semua Simpul ({selectableNodes.length})</option>
              {selectableNodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.name2025}
                  {n.mapMatch.presetCode ? ` [${n.mapMatch.presetCode}: ${n.mapMatch.mapName}]` : ' [Belum di Peta]'}
                </option>
              ))}
            </select>
          </div>

          {/* Metric Family */}
          <div className="space-y-1">
            <label
              htmlFor="nataru-filter-metric"
              className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400"
            >
              Indikator Utama (Penumpang / Kendaraan)
            </label>
            <select
              id="nataru-filter-metric"
              value={filters.metricFamily}
              onChange={(e) => handleMetricChange(e.target.value as NataruMetricFamily)}
              className="w-full min-h-[40px] px-3 py-2 text-xs bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-xl"
            >
              <option value="semua">Semua (Penumpang Simpul + Kendaraan Tol &amp; ASDP)</option>
              <option value="penumpang">Penumpang (Naik / Turun / Pejalan Kaki)</option>
              <option value="kendaraan">Kendaraan (Bus / Kereta / Tol / R2 &amp; R&gt;=4)</option>
            </select>
          </div>

          {/* Direction */}
          <div className="space-y-1">
            <label
              htmlFor="nataru-filter-direction"
              className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400"
            >
              Arah Pergerakan (Masuk/Keluar · Naik/Turun)
            </label>
            <select
              id="nataru-filter-direction"
              value={filters.direction}
              onChange={(e) =>
                setFilters((p) => ({...p, direction: e.target.value as NataruDirectionFilter}))
              }
              className="w-full min-h-[40px] px-3 py-2 text-xs bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-xl"
            >
              <option value="jumlah">Jumlah Total (Masuk + Keluar)</option>
              <option value="masuk">Masuk / Penumpang Turun / Armada Datang</option>
              <option value="keluar">Keluar / Penumpang Naik / Armada Berangkat</option>
            </select>
          </div>

          {/* Period */}
          <div className="space-y-1">
            <label
              htmlFor="nataru-filter-period"
              className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400"
            >
              Periode Nataru
            </label>
            <select
              id="nataru-filter-period"
              value={filters.period}
              onChange={(e) => handlePeriodChange(e.target.value as NataruPeriodFilter)}
              className="w-full min-h-[40px] px-3 py-2 text-xs bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-xl"
            >
              <option value="total">Total (24 Des – 1 Jan · 9 Hari)</option>
              <option value="natal">Arus Natal (24–27 Des · 4 Hari)</option>
              <option value="tahun_baru">Arus Tahun Baru (28 Des–1 Jan · 5 Hari)</option>
            </select>
          </div>
        </div>

        {/* Day Range + Operation Scope */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div className="space-y-1">
            <label
              htmlFor="nataru-day-start"
              className="flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-400"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Dari Hari</span>
            </label>
            <select
              id="nataru-day-start"
              value={filters.startDayIndex}
              onChange={(e) =>
                setFilters((p) => ({
                  ...p,
                  period: 'total',
                  startDayIndex: Number(e.target.value),
                }))
              }
              className="w-full min-h-[40px] px-3 py-2 text-xs bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-xl"
            >
              {NATARU_DAYS.map((d) => (
                <option key={d.dayIndex} value={d.dayIndex}>
                  Hari ke-{d.dayNumber}: {d.shortLabel} ({d.dayName})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="nataru-day-end"
              className="flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-400"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Sampai Hari</span>
            </label>
            <select
              id="nataru-day-end"
              value={filters.endDayIndex}
              onChange={(e) =>
                setFilters((p) => ({
                  ...p,
                  period: 'total',
                  endDayIndex: Number(e.target.value),
                }))
              }
              className="w-full min-h-[40px] px-3 py-2 text-xs bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-xl"
            >
              {NATARU_DAYS.map((d) => (
                <option key={d.dayIndex} value={d.dayIndex}>
                  Hari ke-{d.dayNumber}: {d.shortLabel} ({d.dayName})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="nataru-op-scope"
              className="flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-400"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Sumber Kegiatan Tahun Ini (2026)</span>
            </label>
            <select
              id="nataru-op-scope"
              value={filters.operationId}
              onChange={(e) => setFilters((p) => ({...p, operationId: e.target.value}))}
              className="w-full min-h-[40px] px-3 py-2 text-xs bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-xl"
            >
              <option value="ALL">Semua Kegiatan (Tanggal 24 Des 2026 – 1 Jan 2027)</option>
              {operations.map((op) => (
                <option key={op.id} value={op.id}>
                  {op.name} ({op.startDate})
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Summary KPI Cards (4 Cards) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* KPI 1: Total 2025 */}
        <AnimatedCard
          index={0}
          className="bg-white dark:bg-[#1E1E24] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs hover:shadow-md transition-shadow space-y-1.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#5C768D] dark:text-slate-400">
              Total 2025 (Pembanding)
            </span>
            <span className="w-2.5 h-2.5 rounded-full bg-[#5C768D]" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {result.kpi.total2025 === null ? 'belum ada data' : formatExact(result.kpi.total2025)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {result.selectedDays.length} hari · {result.activeNodes.length} simpul/kategori
          </div>
        </AnimatedCard>

        {/* KPI 2: Total Tahun Ini */}
        <AnimatedCard
          index={1}
          className={`border rounded-2xl p-4 shadow-xs hover:shadow-md transition-shadow space-y-1.5 ${
            result.kpi.has2026Data
              ? 'bg-white dark:bg-[#1E1E24] border-orange-200 dark:border-orange-900/60'
              : 'bg-slate-50 dark:bg-[#1A1A20] border-slate-200 dark:border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#E55039] dark:text-orange-400">
              Total Tahun Ini (2026)
            </span>
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                result.kpi.has2026Data ? 'bg-[#E55039]' : 'bg-slate-400'
              }`}
            />
          </div>
          <div
            className={`text-xl sm:text-2xl font-extrabold font-mono tabular-nums ${
              result.kpi.has2026Data
                ? 'text-[#C23B26] dark:text-[#FF785E]'
                : 'text-slate-500 dark:text-slate-400 text-base sm:text-lg pt-1'
            }`}
          >
            {result.kpi.has2026Data ? formatExact(result.kpi.total2026) : 'belum ada data'}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {result.kpi.filledDays2026}/{result.kpi.totalSelectedDays} hari terisi · {result.total2026LogsMatched} laporan
          </div>
        </AnimatedCard>

        {/* KPI 3: Selisih */}
        <AnimatedCard
          index={2}
          className={`border rounded-2xl p-4 shadow-xs hover:shadow-md transition-shadow space-y-1.5 ${
            result.kpi.selisih === null
              ? 'bg-slate-50 dark:bg-[#1A1A20] border-slate-200 dark:border-slate-800'
              : result.kpi.selisih > 0
                ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/80'
                : result.kpi.selisih < 0
                  ? 'bg-red-50/70 dark:bg-red-950/30 border-red-200 dark:border-red-800/80'
                  : 'bg-white dark:bg-[#1E1E24] border-slate-200 dark:border-slate-800'
          }`}
        >
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
            Selisih (2026 − 2025)
          </div>
          <div
            className={`text-xl sm:text-2xl font-extrabold font-mono tabular-nums ${
              result.kpi.selisih === null
                ? 'text-slate-500 dark:text-slate-400 text-base sm:text-lg pt-1'
                : result.kpi.selisih > 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : result.kpi.selisih < 0
                    ? 'text-red-700 dark:text-red-400'
                    : 'text-slate-700 dark:text-slate-300'
            }`}
          >
            {formatDiffExact(result.kpi.selisih)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {result.kpi.selisih === null
              ? 'Menunggu pengisian data 2026'
              : result.kpi.selisih > 0
                ? 'Volume lebih tinggi dari 2025'
                : result.kpi.selisih < 0
                  ? 'Volume lebih rendah dari 2025'
                  : 'Sama persis dengan 2025'}
          </div>
        </AnimatedCard>

        {/* KPI 4: Persen Perubahan */}
        <AnimatedCard
          index={3}
          className={`border rounded-2xl p-4 shadow-xs hover:shadow-md transition-shadow space-y-1.5 ${
            !result.kpi.has2026Data
              ? 'bg-slate-50 dark:bg-[#1A1A20] border-slate-200 dark:border-slate-800'
              : result.kpi.pct !== null && result.kpi.pct > 0
                ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/80'
                : result.kpi.pct !== null && result.kpi.pct < 0
                  ? 'bg-red-50/70 dark:bg-red-950/30 border-red-200 dark:border-red-800/80'
                  : 'bg-slate-50 dark:bg-[#1A1A20] border-slate-200 dark:border-slate-800'
          }`}
        >
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
            Persentase Perubahan
          </div>
          <div className="flex items-center gap-2">
            {!result.kpi.has2026Data ? (
              <Clock className="w-5 h-5 text-slate-400 shrink-0" />
            ) : result.kpi.pct !== null && result.kpi.pct > 0 ? (
              <TrendingUp className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : result.kpi.pct !== null && result.kpi.pct < 0 ? (
              <TrendingDown className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0" />
            ) : (
              <Clock className="w-5 h-5 text-slate-400 shrink-0" />
            )}
            <span
              className={`text-xl sm:text-2xl font-extrabold font-mono tabular-nums ${
                !result.kpi.has2026Data
                  ? 'text-slate-500 dark:text-slate-400 text-base sm:text-lg'
                  : result.kpi.pct !== null && result.kpi.pct > 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : result.kpi.pct !== null && result.kpi.pct < 0
                      ? 'text-red-700 dark:text-red-400'
                      : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {!result.kpi.has2026Data ? 'belum ada data' : result.kpi.pctDisplay}
            </span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {!result.kpi.has2026Data
              ? 'Tidak dihitung -100%'
              : 'Rumus: (2026 − 2025) / 2025 × 100%'}
          </div>
        </AnimatedCard>
      </section>

      {/* CHART 1: LINE CHART TREN HARIAN */}
      <section className="bg-white dark:bg-[#1E1E24] border border-[#EADFD7] dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <ScrollWordRevealTitle
              as="h3"
              text="1. Grafik Garis: Tren Harian 2025 vs Tahun Ini"
              className="text-sm sm:text-base font-bold text-[#2B1D18] dark:text-slate-100"
            />
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Hari ke-N dibandingkan langsung (24 Des s.d. 1 Jan) · Ketuk/arahkan titik untuk angka persis.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-3 text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5 text-[#5C768D] dark:text-slate-300">
                <span className="w-3 h-1 rounded bg-[#5C768D]" />
                2025
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#E55039] dark:text-[#FF785E]">
                <span className="w-3 h-1 rounded bg-[#E55039]" />
                Tahun Ini (2026)
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                void handleDownloadPng(
                  lineSvgRef.current,
                  'Tren Harian Nataru 2025 vs 2026',
                  'grafik-tren-harian-nataru'
                )
              }
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#24242C] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Unduh PNG</span>
            </button>
          </div>
        </div>

        {/* Tooltip strip */}
        <div className="min-h-[38px] px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#16161B] border border-slate-200 dark:border-slate-800 text-xs flex flex-wrap items-center justify-between gap-2">
          {hoveredLineIdx !== null && lineChart.rows[hoveredLineIdx] ? (
            (() => {
              const pt = lineChart.rows[hoveredLineIdx];
              return (
                <>
                  <span className="font-bold text-slate-900 dark:text-slate-100">
                    Hari ke-{pt.dayNumber} ({pt.shortLabel} · {pt.dayName})
                  </span>
                  <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums">
                    <span className="text-[#5C768D] dark:text-slate-300 font-bold">
                      2025: {pt.val2025 === null ? '-' : formatExact(pt.val2025)}
                    </span>
                    <span className="text-[#E55039] dark:text-[#FF785E] font-bold">
                      2026: {pt.val2026 === null ? 'belum ada data' : formatExact(pt.val2026)}
                    </span>
                    <span className="text-slate-600 dark:text-slate-400">
                      Selisih: {formatDiffExact(pt.diff)}
                    </span>
                  </div>
                </>
              );
            })()
          ) : (
            <span className="text-slate-500 dark:text-slate-400">
              {result.kpi.has2026Data
                ? 'Sentuh atau arahkan kursor ke titik tanggal pada grafik untuk melihat rincian persis.'
                : 'Garis 2026 (oranye) akan muncul otomatis saat laporan tanggal 24 Des 2026 – 1 Jan 2027 mulai diisi (hari kosong tidak ditampilkan sebagai 0).'}
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <svg
            ref={lineSvgRef}
            viewBox={`0 0 ${lineChart.W} ${lineChart.H}`}
            className="w-full min-w-[540px] h-auto select-none"
            role="img"
            aria-label="Grafik garis tren harian Nataru 2025 vs Tahun Ini"
          >
            {/* Horizontal Grid */}
            {lineChart.yTicks.map((t, i) => (
              <g key={i}>
                <line
                  x1={lineChart.padL}
                  y1={t.y}
                  x2={lineChart.W - lineChart.padR}
                  y2={t.y}
                  stroke={axisStroke}
                  strokeDasharray={i === 0 ? undefined : '4 4'}
                  strokeWidth={1}
                />
                <text
                  x={lineChart.padL - 8}
                  y={t.y + 4}
                  textAnchor="end"
                  fill={tickTextFill}
                  fontSize="11"
                >
                  {t.label}
                </text>
              </g>
            ))}

            {/* Paths */}
            {lineChart.segs2025.map((d, idx) => (
              <path
                key={`25-${idx}`}
                d={d}
                fill="none"
                stroke={COLOR_2025}
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
            {lineChart.segs2026.map((d, idx) => (
              <path
                key={`26-${idx}`}
                d={d}
                fill="none"
                stroke={COLOR_2026}
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}

            {/* Points & Interactive Hit Targets */}
            {lineChart.rows.map((pt, idx) => {
              const x = lineChart.getX(idx);
              const isHover = hoveredLineIdx === idx;
              return (
                <g
                  key={pt.date2025Iso}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredLineIdx(idx)}
                  onMouseLeave={() => setHoveredLineIdx((c) => (c === idx ? null : c))}
                  onClick={() => setHoveredLineIdx(idx)}
                >
                  {isHover && (
                    <line
                      x1={x}
                      y1={lineChart.padT}
                      x2={x}
                      y2={lineChart.padT + lineChart.innerH}
                      stroke={isDark ? '#475569' : '#CBD5E1'}
                      strokeDasharray="3 3"
                    />
                  )}
                  {pt.val2025 !== null && (
                    <circle
                      cx={x}
                      cy={lineChart.getY(pt.val2025)}
                      r={isHover ? 6 : 4}
                      fill={COLOR_2025}
                      stroke={isDark ? '#1E1E24' : '#FFFFFF'}
                      strokeWidth={2}
                    />
                  )}
                  {pt.val2026 !== null && (
                    <circle
                      cx={x}
                      cy={lineChart.getY(pt.val2026)}
                      r={isHover ? 6.5 : 4.5}
                      fill={COLOR_2026}
                      stroke={isDark ? '#1E1E24' : '#FFFFFF'}
                      strokeWidth={2}
                    />
                  )}
                  <text
                    x={x}
                    y={lineChart.H - 12}
                    textAnchor="middle"
                    fill={isHover ? (isDark ? '#F1F5F9' : '#0F172A') : tickTextFill}
                    fontSize="11"
                    fontWeight={isHover ? '700' : '500'}
                  >
                    {pt.shortLabel}
                  </text>
                  <rect
                    x={x - 24}
                    y={lineChart.padT}
                    width={48}
                    height={lineChart.innerH + 26}
                    fill="transparent"
                  />
                </g>
              );
            })}
          </svg>
        </div>
      </section>

      {/* CHART 2: GROUPED BAR PER SIMPUL */}
      <section className="bg-white dark:bg-[#1E1E24] border border-[#EADFD7] dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <ScrollWordRevealTitle
              as="h3"
              text="2. Grafik Batang Berkelompok: 2025 vs Tahun Ini per Simpul"
              className="text-sm sm:text-base font-bold text-[#2B1D18] dark:text-slate-100"
            />
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Membandingkan volume tiap simpul sesuai filter aktif ({result.nodeSeries.length} simpul).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-3 text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5 text-[#5C768D] dark:text-slate-300">
                <span className="w-3 h-3 rounded-xs bg-[#5C768D]" />
                2025
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#E55039] dark:text-[#FF785E]">
                <span className="w-3 h-3 rounded-xs bg-[#E55039]" />
                Tahun Ini (2026)
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                void handleDownloadPng(
                  groupedSvgRef.current,
                  'Perbandingan per Simpul 2025 vs 2026',
                  'grafik-per-simpul-nataru'
                )
              }
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#24242C] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Unduh PNG</span>
            </button>
          </div>
        </div>

        <div className="min-h-[38px] px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#16161B] border border-slate-200 dark:border-slate-800 text-xs flex flex-wrap items-center justify-between gap-2">
          {hoveredGroupIdx !== null && groupedChart.items[hoveredGroupIdx] ? (
            (() => {
              const n = groupedChart.items[hoveredGroupIdx];
              return (
                <>
                  <span className="font-bold text-slate-900 dark:text-slate-100">
                    {n.fullName}{' '}
                    {n.presetCode && (
                      <span className="font-normal text-slate-500 dark:text-slate-400">
                        (Peta: {n.presetCode} · {n.mapName})
                      </span>
                    )}
                  </span>
                  <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums">
                    <span className="text-[#5C768D] dark:text-slate-300 font-bold">
                      2025: {formatExact(n.val2025)}
                    </span>
                    <span className="text-[#E55039] dark:text-[#FF785E] font-bold">
                      2026: {n.val2026 === null ? 'belum ada data' : formatExact(n.val2026)}
                    </span>
                    <span className="text-slate-600 dark:text-slate-400">
                      % : {n.pctDisplay}
                    </span>
                  </div>
                </>
              );
            })()
          ) : (
            <span className="text-slate-500 dark:text-slate-400">
              Ketuk atau arahkan kursor ke batang simpul untuk melihat nilai persis &amp; nama titik peta.
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <svg
            ref={groupedSvgRef}
            viewBox={`0 0 ${groupedChart.W} ${groupedChart.H}`}
            className="w-full min-w-[600px] h-auto select-none"
            role="img"
            aria-label="Grafik batang berkelompok 2025 vs Tahun Ini per simpul"
          >
            {groupedChart.yTicks.map((t, i) => (
              <g key={i}>
                <line
                  x1={groupedChart.padL}
                  y1={t.y}
                  x2={groupedChart.W - groupedChart.padR}
                  y2={t.y}
                  stroke={axisStroke}
                  strokeDasharray={i === 0 ? undefined : '4 4'}
                />
                <text
                  x={groupedChart.padL - 8}
                  y={t.y + 4}
                  textAnchor="end"
                  fill={tickTextFill}
                  fontSize="11"
                >
                  {t.label}
                </text>
              </g>
            ))}

            {groupedChart.items.map((item, idx) => {
              const cx = groupedChart.padL + idx * groupedChart.slotW + groupedChart.slotW / 2;
              const h25 =
                item.val2025 !== null
                  ? (item.val2025 / groupedChart.maxVal) * groupedChart.innerH
                  : 0;
              const h26 =
                item.val2026 !== null
                  ? (item.val2026 / groupedChart.maxVal) * groupedChart.innerH
                  : 0;
              const y25 = groupedChart.padT + groupedChart.innerH - h25;
              const y26 = groupedChart.padT + groupedChart.innerH - h26;
              const isHover = hoveredGroupIdx === idx;

              return (
                <g
                  key={item.nodeId}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredGroupIdx(idx)}
                  onMouseLeave={() => setHoveredGroupIdx((c) => (c === idx ? null : c))}
                  onClick={() => setHoveredGroupIdx(idx)}
                >
                  {isHover && (
                    <rect
                      x={cx - groupedChart.slotW / 2 + 2}
                      y={groupedChart.padT}
                      width={groupedChart.slotW - 4}
                      height={groupedChart.innerH}
                      rx={6}
                      fill={isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)'}
                    />
                  )}
                  <rect
                    x={cx - groupedChart.barW - 2}
                    y={y25}
                    width={groupedChart.barW}
                    height={Math.max(2, h25)}
                    rx={3}
                    fill={COLOR_2025}
                    opacity={isHover ? 1 : 0.92}
                  />
                  {item.val2026 !== null ? (
                    <rect
                      x={cx + 2}
                      y={y26}
                      width={groupedChart.barW}
                      height={Math.max(2, h26)}
                      rx={3}
                      fill={COLOR_2026}
                      opacity={isHover ? 1 : 0.95}
                    />
                  ) : (
                    <rect
                      x={cx + 2}
                      y={groupedChart.padT + groupedChart.innerH - 8}
                      width={groupedChart.barW}
                      height={8}
                      rx={2}
                      fill="none"
                      stroke={isDark ? '#475569' : '#CBD5E1'}
                      strokeDasharray="2 2"
                    />
                  )}
                  <g
                    transform={`translate(${cx}, ${groupedChart.padT + groupedChart.innerH + 12}) rotate(-28)`}
                  >
                    <text
                      x={0}
                      y={0}
                      textAnchor="end"
                      fill={isHover ? (isDark ? '#F1F5F9' : '#0F172A') : tickTextFill}
                      fontSize="10"
                      fontWeight={isHover ? '700' : '500'}
                    >
                      {item.shortName}
                    </text>
                  </g>
                </g>
              );
            })}
          </svg>
        </div>
      </section>

      {/* CHART 3 & 4 SIDE BY SIDE ON LARGE SCREENS */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-6">
        {/* CHART 3: DELTA BAR */}
        <section className="bg-white dark:bg-[#1E1E24] border border-[#EADFD7] dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <ScrollWordRevealTitle
                as="h3"
                text="3. Grafik Batang Selisih (+ Naik / − Turun)"
                className="text-sm sm:text-base font-bold text-[#2B1D18] dark:text-slate-100"
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Hijau = naik dari 2025, Merah = turun dari 2025, Kosong = belum ada data 2026.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setDeltaMode('node');
                    setHoveredDeltaIdx(null);
                  }}
                  className={`px-2.5 py-1 cursor-pointer ${
                    deltaMode === 'node'
                      ? 'bg-[#2B1D18] dark:bg-[#E55039] text-white'
                      : 'bg-white dark:bg-[#24242C] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Per Simpul
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDeltaMode('day');
                    setHoveredDeltaIdx(null);
                  }}
                  className={`px-2.5 py-1 cursor-pointer ${
                    deltaMode === 'day'
                      ? 'bg-[#2B1D18] dark:bg-[#E55039] text-white'
                      : 'bg-white dark:bg-[#24242C] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Per Hari
                </button>
              </div>
              <button
                type="button"
                onClick={() =>
                  void handleDownloadPng(
                    deltaSvgRef.current,
                    `Selisih Nataru (${deltaMode === 'node' ? 'Per Simpul' : 'Per Hari'})`,
                    `grafik-selisih-nataru-${deltaMode}`
                  )
                }
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#24242C] text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>PNG</span>
              </button>
            </div>
          </div>

          <div className="min-h-[38px] px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#16161B] border border-slate-200 dark:border-slate-800 text-xs flex flex-wrap items-center justify-between gap-2">
            {hoveredDeltaIdx !== null && deltaItems[hoveredDeltaIdx] ? (
              (() => {
                const d = deltaItems[hoveredDeltaIdx];
                return (
                  <>
                    <span className="font-bold text-slate-900 dark:text-slate-100">
                      {d.label} ({d.subLabel})
                    </span>
                    <span
                      className={`font-mono font-bold ${
                        d.diff === null
                          ? 'text-slate-500'
                          : d.diff > 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      Selisih: {formatDiffExact(d.diff)}
                    </span>
                  </>
                );
              })()
            ) : (
              <span className="text-slate-500 dark:text-slate-400">
                {result.kpi.has2026Data
                  ? 'Pilih Per Simpul atau Per Hari, lalu ketuk batang untuk melihat selisih.'
                  : 'Selisih akan tergambar otomatis setelah data Tahun Ini (2026) diisi.'}
              </span>
            )}
          </div>

          <div className="overflow-x-auto">
            <svg
              ref={deltaSvgRef}
              viewBox={`0 0 ${deltaChart.W} ${deltaChart.H}`}
              className="w-full min-w-[480px] h-auto select-none"
              role="img"
              aria-label="Grafik batang selisih Nataru"
            >
              {deltaChart.yTicks.map((t, i) => (
                <g key={i}>
                  <line
                    x1={deltaChart.padL}
                    y1={t.y}
                    x2={deltaChart.W - deltaChart.padR}
                    y2={t.y}
                    stroke={t.label === '0' ? (isDark ? '#64748B' : '#94A3B8') : axisStroke}
                    strokeDasharray={t.label === '0' ? undefined : '4 4'}
                    strokeWidth={t.label === '0' ? 1.5 : 1}
                  />
                  <text
                    x={deltaChart.padL - 8}
                    y={t.y + 4}
                    textAnchor="end"
                    fill={tickTextFill}
                    fontSize="10"
                  >
                    {t.label}
                  </text>
                </g>
              ))}

              {deltaItems.map((it, idx) => {
                const cx = deltaChart.padL + idx * deltaChart.slotW + deltaChart.slotW / 2;
                const isHover = hoveredDeltaIdx === idx;
                const diff = it.diff;
                const mag = diff !== null ? (Math.abs(diff) / deltaChart.maxAbs) * deltaChart.halfH : 0;
                const barY = diff !== null && diff >= 0 ? deltaChart.zeroY - mag : deltaChart.zeroY;
                const barH = diff !== null ? Math.max(3, mag) : 0;

                return (
                  <g
                    key={it.key}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredDeltaIdx(idx)}
                    onMouseLeave={() => setHoveredDeltaIdx((c) => (c === idx ? null : c))}
                    onClick={() => setHoveredDeltaIdx(idx)}
                  >
                    {diff !== null ? (
                      <rect
                        x={cx - deltaChart.barW / 2}
                        y={barY}
                        width={deltaChart.barW}
                        height={barH}
                        rx={3}
                        fill={diff >= 0 ? COLOR_UP : COLOR_DOWN}
                        opacity={isHover ? 1 : 0.88}
                      />
                    ) : (
                      <rect
                        x={cx - deltaChart.barW / 2}
                        y={deltaChart.zeroY - 4}
                        width={deltaChart.barW}
                        height={8}
                        rx={2}
                        fill="none"
                        stroke={isDark ? '#475569' : '#CBD5E1'}
                        strokeDasharray="2 2"
                      />
                    )}
                    <g
                      transform={`translate(${cx}, ${deltaChart.H - 46}) rotate(-28)`}
                    >
                      <text
                        x={0}
                        y={0}
                        textAnchor="end"
                        fill={isHover ? (isDark ? '#F1F5F9' : '#0F172A') : tickTextFill}
                        fontSize="10"
                        fontWeight={isHover ? '700' : '500'}
                      >
                        {it.label}
                      </text>
                    </g>
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        {/* CHART 4: SHIFT I vs SHIFT II */}
        <section className="bg-white dark:bg-[#1E1E24] border border-[#EADFD7] dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <ScrollWordRevealTitle
                as="h3"
                text="4. Perbandingan Shift I vs Shift II (2025 vs Tahun Ini)"
                className="text-sm sm:text-base font-bold text-[#2B1D18] dark:text-slate-100"
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Shift I (09:00–21:00) dibanding Shift II (21:00–09:00) pada simpul &amp; periode terpilih.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                void handleDownloadPng(
                  shiftSvgRef.current,
                  'Perbandingan Shift I vs Shift II Nataru 2025 vs 2026',
                  'grafik-shift-nataru'
                )
              }
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#24242C] text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Unduh PNG</span>
            </button>
          </div>

          <div className="min-h-[38px] px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#16161B] border border-slate-200 dark:border-slate-800 text-xs flex flex-wrap items-center justify-between gap-2">
            {hoveredShiftIdx !== null && shiftBars[hoveredShiftIdx] ? (
              (() => {
                const s = shiftBars[hoveredShiftIdx];
                return (
                  <>
                    <span className="font-bold text-slate-900 dark:text-slate-100">{s.label}</span>
                    <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums">
                      <span className="text-[#5C768D] dark:text-slate-300 font-bold">
                        2025: {formatExact(s.val2025)}
                      </span>
                      <span className="text-[#E55039] dark:text-[#FF785E] font-bold">
                        2026: {s.val2026 === null ? 'belum ada data' : formatExact(s.val2026)}
                      </span>
                    </div>
                  </>
                );
              })()
            ) : (
              <span className="text-slate-500 dark:text-slate-400">
                2025 = Abu-biru · Tahun Ini (2026) = Oranye. Ketuk batang Shift untuk angka persis.
              </span>
            )}
          </div>

          <div className="overflow-x-auto">
            <svg
              ref={shiftSvgRef}
              viewBox={`0 0 ${shiftChart.W} ${shiftChart.H}`}
              className="w-full h-auto select-none"
              role="img"
              aria-label="Grafik perbandingan Shift I vs Shift II"
            >
              {shiftChart.yTicks.map((t, i) => (
                <g key={i}>
                  <line
                    x1={shiftChart.padL}
                    y1={t.y}
                    x2={shiftChart.W - shiftChart.padR}
                    y2={t.y}
                    stroke={axisStroke}
                    strokeDasharray={i === 0 ? undefined : '4 4'}
                  />
                  <text
                    x={shiftChart.padL - 8}
                    y={t.y + 4}
                    textAnchor="end"
                    fill={tickTextFill}
                    fontSize="11"
                  >
                    {t.label}
                  </text>
                </g>
              ))}

              {shiftBars.map((sb, idx) => {
                const cx = shiftChart.padL + idx * shiftChart.slotW + shiftChart.slotW / 2;
                const h25 =
                  sb.val2025 !== null ? (sb.val2025 / shiftChart.maxVal) * shiftChart.innerH : 0;
                const h26 =
                  sb.val2026 !== null ? (sb.val2026 / shiftChart.maxVal) * shiftChart.innerH : 0;
                const y25 = shiftChart.padT + shiftChart.innerH - h25;
                const y26 = shiftChart.padT + shiftChart.innerH - h26;
                const isHover = hoveredShiftIdx === idx;
                const barColor25 = idx === 0 ? COLOR_2025 : COLOR_2025_LIGHT;
                const barColor26 = idx === 0 ? COLOR_2026 : COLOR_2026_LIGHT;

                return (
                  <g
                    key={sb.label}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredShiftIdx(idx)}
                    onMouseLeave={() => setHoveredShiftIdx((c) => (c === idx ? null : c))}
                    onClick={() => setHoveredShiftIdx(idx)}
                  >
                    <rect
                      x={cx - shiftChart.barW - 5}
                      y={y25}
                      width={shiftChart.barW}
                      height={Math.max(3, h25)}
                      rx={4}
                      fill={barColor25}
                      opacity={isHover ? 1 : 0.92}
                    />
                    <text
                      x={cx - shiftChart.barW / 2 - 5}
                      y={Math.max(12, y25 - 6)}
                      textAnchor="middle"
                      fill={tickTextFill}
                      fontSize="10"
                      fontWeight="700"
                    >
                      {formatAxisCompact(sb.val2025 ?? 0)}
                    </text>

                    {sb.val2026 !== null ? (
                      <>
                        <rect
                          x={cx + 5}
                          y={y26}
                          width={shiftChart.barW}
                          height={Math.max(3, h26)}
                          rx={4}
                          fill={barColor26}
                          opacity={isHover ? 1 : 0.95}
                        />
                        <text
                          x={cx + 5 + shiftChart.barW / 2}
                          y={Math.max(12, y26 - 6)}
                          textAnchor="middle"
                          fill={COLOR_2026}
                          fontSize="10"
                          fontWeight="700"
                        >
                          {formatAxisCompact(sb.val2026)}
                        </text>
                      </>
                    ) : (
                      <rect
                        x={cx + 5}
                        y={shiftChart.padT + shiftChart.innerH - 10}
                        width={shiftChart.barW}
                        height={10}
                        rx={3}
                        fill="none"
                        stroke={isDark ? '#475569' : '#CBD5E1'}
                        strokeDasharray="3 3"
                      />
                    )}

                    <text
                      x={cx}
                      y={shiftChart.H - 14}
                      textAnchor="middle"
                      fill={isDark ? '#E2E8F0' : '#1E293B'}
                      fontSize="11"
                      fontWeight="700"
                    >
                      {sb.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-slate-100 dark:border-slate-800">
            {shiftBars.map((sb) => (
              <div
                key={sb.label}
                className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#16161B] border border-slate-200 dark:border-slate-800 space-y-1"
              >
                <div className="font-bold text-slate-800 dark:text-slate-200">{sb.label}</div>
                <div className="flex items-center justify-between font-mono tabular-nums">
                  <span className="text-[#5C768D] dark:text-slate-400">2025:</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100">
                    {formatExact(sb.val2025)}
                  </span>
                </div>
                <div className="flex items-center justify-between font-mono tabular-nums">
                  <span className="text-[#E55039] dark:text-[#FF785E]">2026:</span>
                  <span
                    className={`font-bold ${
                      sb.val2026 === null
                        ? 'text-slate-500 dark:text-slate-400'
                        : 'text-[#C23B26] dark:text-[#FF785E]'
                    }`}
                  >
                    {sb.val2026 === null ? 'belum ada data' : formatExact(sb.val2026)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* REPORT-STYLE RECAP TABLE */}
      <section
        id="nataru-recap-print-area"
        className="bg-white dark:bg-[#1E1E24] border border-[#EADFD7] dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs"
      >
        <div className="px-4 sm:px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <ScrollWordRevealTitle
              as="h3"
              text="Tabel Rekapitulasi Nataru 2025 vs Tahun Ini (2026)"
              className="text-sm sm:text-base font-extrabold text-[#2B1D18] dark:text-slate-100"
            />
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Periode: {periodLabel} · Indikator: {metricLabel} ·{' '}
              {result.isMatchedDaysBasis
                ? 'Pembanding 2025 dihitung hanya pada hari yang sudah terisi (apple-to-apple).'
                : 'Total terhitung ulang dari seluruh baris harian.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={() =>
                setFilters((p) => ({
                  ...p,
                  compareMatchedDaysOnly: p.compareMatchedDaysOnly === false ? true : false,
                }))
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border cursor-pointer transition-colors ${
                filters.compareMatchedDaysOnly !== false
                  ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-200 border-sky-300 dark:border-sky-700'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
              }`}
              title="Bandingkan 2026 hanya dengan hari yang sama di 2025 agar angka % akurat"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>
                {filters.compareMatchedDaysOnly !== false
                  ? 'Basis: Hari Terisi'
                  : 'Basis: Seluruh Periode'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => void handleDownloadExcel()}
              disabled={exportingExcel}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-lg cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Excel</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak / PDF</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-900 dark:bg-[#141418] text-white text-[11px] font-bold">
                <th rowSpan={2} className="py-2.5 px-2.5 text-center border-r border-slate-700 w-10">
                  No
                </th>
                <th rowSpan={2} className="py-2.5 px-3 border-r border-slate-700 min-w-[210px]">
                  Simpul (Data 2025 &amp; Titik Map)
                </th>
                <th
                  colSpan={3}
                  className="py-1.5 px-2 text-center bg-[#475569] border-r border-slate-700"
                >
                  2025 (Pembanding)
                </th>
                <th
                  colSpan={3}
                  className="py-1.5 px-2 text-center bg-[#C23B26] border-r border-slate-700"
                >
                  Tahun Ini (2026)
                </th>
                <th rowSpan={2} className="py-2.5 px-3 text-right border-r border-slate-700">
                  Selisih
                </th>
                <th rowSpan={2} className="py-2.5 px-2.5 text-center border-r border-slate-700">
                  %
                </th>
                <th rowSpan={2} className="py-2.5 px-3 min-w-[130px]">
                  Keterangan
                </th>
              </tr>
              <tr className="text-white text-[10.5px] font-bold">
                <th className="py-1.5 px-2.5 text-right bg-[#5C768D] border-r border-slate-600/60">
                  Masuk
                </th>
                <th className="py-1.5 px-2.5 text-right bg-[#5C768D] border-r border-slate-600/60">
                  Keluar
                </th>
                <th className="py-1.5 px-2.5 text-right bg-[#475569] border-r border-slate-700">
                  Jumlah
                </th>
                <th className="py-1.5 px-2.5 text-right bg-[#D64831] border-r border-red-900/40">
                  Masuk
                </th>
                <th className="py-1.5 px-2.5 text-right bg-[#D64831] border-r border-red-900/40">
                  Keluar
                </th>
                <th className="py-1.5 px-2.5 text-right bg-[#C23B26] border-r border-slate-700">
                  Jumlah
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {result.recapGroups.map((grp) => (
                <React.Fragment key={grp.groupId}>
                  {/* Group Banner */}
                  <tr className="bg-slate-100 dark:bg-slate-800/70">
                    <td
                      colSpan={11}
                      className="py-2 px-3 font-extrabold text-[11px] tracking-wide text-slate-800 dark:text-slate-100"
                    >
                      {grp.title}
                    </td>
                  </tr>

                  {/* Group Rows */}
                  {grp.rows.map((r) => {
                    const no26 = !r.y2026.hasData;
                    const diffCls =
                      r.selisih === null
                        ? 'text-slate-500 dark:text-slate-400'
                        : r.selisih > 0
                          ? 'text-emerald-700 dark:text-emerald-400 font-bold'
                          : r.selisih < 0
                            ? 'text-red-700 dark:text-red-400 font-bold'
                            : 'text-slate-600 dark:text-slate-300';

                    return (
                      <tr
                        key={r.node.id}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-2.5 px-2.5 text-center font-mono text-slate-500 dark:text-slate-400">
                          {r.no}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900 dark:text-slate-100 flex flex-wrap items-center gap-1.5">
                            <span>{r.node.name2025}</span>
                            {r.matchedDaysCount !== undefined &&
                              r.matchedDaysCount < result.selectedDays.length && (
                                <span className="px-1.5 py-0.5 rounded bg-sky-50 dark:bg-sky-950/70 border border-sky-200 dark:border-sky-800 text-[10px] font-bold text-sky-800 dark:text-sky-300">
                                  vs {r.matchedDaysCount} hr 2025
                                </span>
                              )}
                          </div>
                          <div className="text-[10.5px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5 mt-0.5">
                            {r.mapMatch.presetCode ? (
                              <span className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-400 font-medium">
                                <MapPin className="w-3 h-3 shrink-0" />
                                {r.mapMatch.presetCode} · {r.mapMatch.mapName}
                              </span>
                            ) : (
                              <span className="text-amber-700 dark:text-amber-400 font-medium">
                                Belum ada pin aktif di peta
                              </span>
                            )}
                            {onFocusMapPosko && r.mapMatch.lat !== null && r.mapMatch.lng !== null && (
                              <button
                                type="button"
                                onClick={() =>
                                  onFocusMapPosko(
                                    r.mapMatch.lat!,
                                    r.mapMatch.lng!,
                                    r.mapMatch.mapName
                                  )
                                }
                                className="print:hidden underline text-[10px] text-sky-700 dark:text-sky-400 hover:text-sky-900 cursor-pointer"
                              >
                                Peta
                              </button>
                            )}
                          </div>
                        </td>
                        {/* 2025 */}
                        <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {formatExact(r.y2025.masuk)}
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {formatExact(r.y2025.keluar)}
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100 bg-slate-50/70 dark:bg-slate-800/30">
                          {formatExact(r.y2025.jumlah)}
                        </td>
                        {/* 2026 */}
                        <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          {no26 ? (
                            <span className="text-[10.5px] italic text-slate-400 dark:text-slate-500">
                              belum ada data
                            </span>
                          ) : (
                            formatExact(r.y2026.masuk)
                          )}
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          {no26 ? (
                            <span className="text-[10.5px] italic text-slate-400 dark:text-slate-500">
                              belum ada data
                            </span>
                          ) : (
                            formatExact(r.y2026.keluar)
                          )}
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-mono tabular-nums font-bold bg-orange-50/50 dark:bg-orange-950/20">
                          {no26 ? (
                            <span className="text-[10.5px] italic font-normal text-slate-400 dark:text-slate-500">
                              belum ada data
                            </span>
                          ) : (
                            <span className="text-[#C23B26] dark:text-[#FF785E]">
                              {formatExact(r.y2026.jumlah)}
                            </span>
                          )}
                        </td>
                        {/* Selisih, %, Keterangan */}
                        <td className={`py-2.5 px-3 text-right font-mono tabular-nums ${diffCls}`}>
                          {formatDiffExact(r.selisih)}
                        </td>
                        <td className={`py-2.5 px-2.5 text-center font-mono tabular-nums ${diffCls}`}>
                          {r.pctDisplay}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-md text-[10.5px] font-semibold ${
                              r.selisih === null
                                ? 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                                : r.selisih > 0
                                  ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300'
                                  : r.selisih < 0
                                    ? 'bg-red-100 dark:bg-red-950/70 text-red-800 dark:text-red-300'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {r.keterangan}
                          </span>
                        </td>
                      </tr>
                    );
                  })}

                  {/* Group Subtotal Row(s) — keep ASDP Penumpang (jiwa) and Kendaraan (unit) separated */}
                  {grp.asdpSplit ? (
                    <>
                      <tr className="bg-amber-50/80 dark:bg-amber-950/30 font-bold border-t border-amber-200 dark:border-amber-900/60">
                        <td className="py-2 px-2.5" />
                        <td className="py-2 px-3 text-slate-900 dark:text-slate-100">
                          TOTAL IV. ASDP — Penumpang (jiwa)
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">-</td>
                        <td className="py-2 px-2.5 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">-</td>
                        <td className="py-2 px-2.5 text-right font-mono tabular-nums text-slate-950 dark:text-white">
                          {formatExact(grp.asdpSplit.passengers.y2025)}
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">-</td>
                        <td className="py-2 px-2.5 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">-</td>
                        <td className="py-2 px-2.5 text-right font-mono tabular-nums text-[#C23B26] dark:text-[#FF785E]">
                          {grp.asdpSplit.passengers.hasData26
                            ? formatExact(grp.asdpSplit.passengers.y2026)
                            : 'belum ada data'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">
                          {formatDiffExact(grp.asdpSplit.passengers.selisih)}
                        </td>
                        <td className="py-2 px-2.5 text-center font-mono tabular-nums">
                          {grp.asdpSplit.passengers.pctDisplay}
                        </td>
                        <td className="py-2 px-3 text-[11px]">{grp.asdpSplit.passengers.keterangan}</td>
                      </tr>
                      <tr className="bg-cyan-50/70 dark:bg-cyan-950/30 font-bold border-t border-cyan-200 dark:border-cyan-900/60">
                        <td className="py-2 px-2.5" />
                        <td className="py-2 px-3 text-slate-900 dark:text-slate-100">
                          TOTAL IV. ASDP — Kendaraan R2 + R≥4 (unit)
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">-</td>
                        <td className="py-2 px-2.5 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">-</td>
                        <td className="py-2 px-2.5 text-right font-mono tabular-nums text-slate-950 dark:text-white">
                          {formatExact(grp.asdpSplit.vehicles.y2025)}
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">-</td>
                        <td className="py-2 px-2.5 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">-</td>
                        <td className="py-2 px-2.5 text-right font-mono tabular-nums text-[#C23B26] dark:text-[#FF785E]">
                          {grp.asdpSplit.vehicles.hasData26
                            ? formatExact(grp.asdpSplit.vehicles.y2026)
                            : 'belum ada data'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">
                          {formatDiffExact(grp.asdpSplit.vehicles.selisih)}
                        </td>
                        <td className="py-2 px-2.5 text-center font-mono tabular-nums">
                          {grp.asdpSplit.vehicles.pctDisplay}
                        </td>
                        <td className="py-2 px-3 text-[11px]">{grp.asdpSplit.vehicles.keterangan}</td>
                      </tr>
                    </>
                  ) : (
                    <tr className="bg-amber-50/80 dark:bg-amber-950/30 font-bold border-t border-amber-200 dark:border-amber-900/60">
                      <td className="py-2.5 px-2.5" />
                      <td className="py-2.5 px-3 text-slate-900 dark:text-slate-100">
                        TOTAL {grp.roman}. {grp.groupId.toUpperCase()}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                        {formatExact(grp.subtotal.y2025.masuk)}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                        {formatExact(grp.subtotal.y2025.keluar)}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-950 dark:text-white">
                        {formatExact(grp.subtotal.y2025.jumlah)}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                        {grp.subtotal.y2026.hasData ? formatExact(grp.subtotal.y2026.masuk) : 'belum ada data'}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                        {grp.subtotal.y2026.hasData ? formatExact(grp.subtotal.y2026.keluar) : 'belum ada data'}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-[#C23B26] dark:text-[#FF785E]">
                        {grp.subtotal.y2026.hasData ? formatExact(grp.subtotal.y2026.jumlah) : 'belum ada data'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {formatDiffExact(grp.subtotal.selisih)}
                      </td>
                      <td className="py-2.5 px-2.5 text-center font-mono tabular-nums">
                        {grp.subtotal.pctDisplay}
                      </td>
                      <td className="py-2.5 px-3 text-[11px]">{grp.subtotal.keterangan}</td>
                    </tr>
                  )}
                </React.Fragment>
              ))}

              {/* GRAND TOTAL (I+II+III+IV) */}
              <tr className="bg-[#2B1D18] dark:bg-slate-900 text-white font-extrabold text-xs">
                <td className="py-3 px-2.5" />
                <td className="py-3 px-3">TOTAL (I+II+III+IV)</td>
                <td className="py-3 px-2.5 text-right font-mono tabular-nums">
                  {formatExact(result.grandTotal.y2025.masuk)}
                </td>
                <td className="py-3 px-2.5 text-right font-mono tabular-nums">
                  {formatExact(result.grandTotal.y2025.keluar)}
                </td>
                <td className="py-3 px-2.5 text-right font-mono tabular-nums text-amber-200">
                  {formatExact(result.grandTotal.y2025.jumlah)}
                </td>
                <td className="py-3 px-2.5 text-right font-mono tabular-nums">
                  {result.grandTotal.y2026.hasData
                    ? formatExact(result.grandTotal.y2026.masuk)
                    : 'belum ada data'}
                </td>
                <td className="py-3 px-2.5 text-right font-mono tabular-nums">
                  {result.grandTotal.y2026.hasData
                    ? formatExact(result.grandTotal.y2026.keluar)
                    : 'belum ada data'}
                </td>
                <td className="py-3 px-2.5 text-right font-mono tabular-nums text-[#FF9B87]">
                  {result.grandTotal.y2026.hasData
                    ? formatExact(result.grandTotal.y2026.jumlah)
                    : 'belum ada data'}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums">
                  {formatDiffExact(result.grandTotal.selisih)}
                </td>
                <td className="py-3 px-2.5 text-center font-mono tabular-nums">
                  {result.grandTotal.pctDisplay}
                </td>
                <td className="py-3 px-3 text-[11px]">{result.grandTotal.keterangan}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
