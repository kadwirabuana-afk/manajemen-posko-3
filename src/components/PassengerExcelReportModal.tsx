import React, {useEffect, useMemo, useState} from 'react';
import {Download, FileSpreadsheet, Printer, X} from 'lucide-react';
import {
  BANTEN_HUB_PRESETS,
  PASSENGER_HUB_TYPES,
  type Operation,
  type PassengerHubType,
  type PassengerLog,
  type Posko,
} from '../types/posko';
import {
  buildOfficialReportTables,
  exportOfficialPassengerExcel,
  formatIdNumber,
  type OfficialTableSpec,
} from '../lib/passengerExcelReports';
import {getTodayDateString} from '../lib/validation';

interface PassengerExcelReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  logs: PassengerLog[];
  operation?: Operation | null;
  poskos?: Posko[];
  initialHubType?: PassengerHubType;
}

function addDaysIso(iso: string, days: number): string {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return iso;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + days));
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function computeMidSplitDate(start: string, end: string): string {
  const sParts = start.split('-').map(Number);
  const eParts = end.split('-').map(Number);
  if (sParts.length !== 3 || eParts.length !== 3) return '';
  const sMs = Date.UTC(sParts[0], sParts[1] - 1, sParts[2]);
  const eMs = Date.UTC(eParts[0], eParts[1] - 1, eParts[2]);
  const diffDays = Math.round((eMs - sMs) / 86400000);
  if (diffDays < 3) return '';
  return addDaysIso(start, Math.floor(diffDays / 2));
}

function OfficialTableView({spec}: {spec: OfficialTableSpec}) {
  const cellCls =
    'border border-black px-1.5 py-1 text-center align-middle text-[10.5px] leading-tight text-black';
  const headCls =
    'border border-black px-1.5 py-1 text-center align-middle text-[10.5px] leading-tight font-bold text-black bg-white';

  return (
    <div className="mb-6 last:mb-0 break-inside-avoid">
      <div className="text-center mb-2">
        <div className="text-[12px] font-bold tracking-wide text-black">{spec.title}</div>
        <div className="text-[11.5px] font-bold text-black">{spec.subtitle}</div>
      </div>

      <table className="w-full border-collapse border border-black bg-white text-black">
        <thead>
          {(spec.variant === 'terminal' || spec.variant === 'bandara') && (
            <>
              <tr>
                <th rowSpan={4} className={`${headCls} w-[76px]`}>
                  Tanggal
                </th>
                <th rowSpan={4} className={`${headCls} w-[62px]`}>
                  HARI
                </th>
                <th colSpan={14} className={headCls}>
                  {spec.yearLabel}
                </th>
              </tr>
              <tr>
                <th colSpan={7} className={headCls}>
                  KENDARAAN
                </th>
                <th colSpan={7} className={headCls}>
                  PENUMPANG
                </th>
              </tr>
              <tr>
                <th colSpan={2} className={headCls}>
                  {spec.variant === 'bandara' ? 'PESAWAT DATANG' : 'BUS DATANG'}
                </th>
                <th rowSpan={2} className={headCls}>
                  JUMLAH
                </th>
                <th colSpan={2} className={headCls}>
                  {spec.variant === 'bandara' ? 'PESAWAT BERANGKAT' : 'BUS BERANGKAT'}
                </th>
                <th rowSpan={2} className={headCls}>
                  JUMLAH
                </th>
                <th rowSpan={2} className={headCls}>
                  JUMLAH TOTAL
                </th>
                <th colSpan={2} className={headCls}>
                  TURUN
                </th>
                <th rowSpan={2} className={headCls}>
                  JUMLAH
                </th>
                <th colSpan={2} className={headCls}>
                  NAIK
                </th>
                <th rowSpan={2} className={headCls}>
                  JUMLAH
                </th>
                <th rowSpan={2} className={headCls}>
                  JUMLAH TOTAL
                </th>
              </tr>
              <tr>
                <th className={headCls}>SHIFT I</th>
                <th className={headCls}>SHIFT II</th>
                <th className={headCls}>SHIFT I</th>
                <th className={headCls}>SHIFT II</th>
                <th className={headCls}>SHIFT I</th>
                <th className={headCls}>SHIFT II</th>
                <th className={headCls}>SHIFT I</th>
                <th className={headCls}>SHIFT II</th>
              </tr>
            </>
          )}

          {spec.variant === 'stasiun' && (
            <>
              <tr>
                <th rowSpan={4} className={`${headCls} w-[76px]`}>
                  TANGGAL
                </th>
                <th rowSpan={4} className={`${headCls} w-[62px]`}>
                  HARI
                </th>
                <th colSpan={7} className={headCls}>
                  JUMLAH KERETA
                </th>
                <th colSpan={7} className={headCls}>
                  JUMLAH PENUMPANG
                </th>
              </tr>
              <tr>
                <th colSpan={6} className={headCls}>
                  {spec.yearLabel}
                </th>
                <th rowSpan={3} className={headCls}>
                  JUMLAH TOTAL
                </th>
                <th colSpan={6} className={headCls}>
                  {spec.yearLabel}
                </th>
                <th rowSpan={3} className={headCls}>
                  JUMLAH TOTAL
                </th>
              </tr>
              <tr>
                <th colSpan={2} className={headCls}>
                  KERETA DATANG
                </th>
                <th rowSpan={2} className={headCls}>
                  JUMLAH
                </th>
                <th colSpan={2} className={headCls}>
                  KERETA BERANGKAT
                </th>
                <th rowSpan={2} className={headCls}>
                  JUMLAH
                </th>
                <th colSpan={2} className={headCls}>
                  NAIK
                </th>
                <th rowSpan={2} className={headCls}>
                  JUMLAH
                </th>
                <th colSpan={2} className={headCls}>
                  TURUN
                </th>
                <th rowSpan={2} className={headCls}>
                  JUMLAH
                </th>
              </tr>
              <tr>
                <th className={headCls}>SHIFT I</th>
                <th className={headCls}>SHIFT II</th>
                <th className={headCls}>SHIFT I</th>
                <th className={headCls}>SHIFT II</th>
                <th className={headCls}>SHIFT I</th>
                <th className={headCls}>SHIFT II</th>
                <th className={headCls}>SHIFT I</th>
                <th className={headCls}>SHIFT II</th>
              </tr>
            </>
          )}

          {spec.variant === 'toll' && (
            <>
              <tr>
                <th rowSpan={3} className={`${headCls} w-[88px]`}>
                  TANGGAL
                </th>
                <th rowSpan={3} className={`${headCls} w-[72px]`}>
                  HARI
                </th>
                <th colSpan={6} className={headCls}>
                  {spec.yearLabel}
                </th>
                <th rowSpan={3} className={headCls}>
                  JUMLAH TOTAL
                </th>
              </tr>
              <tr>
                <th colSpan={3} className={headCls}>
                  SHIFT I
                </th>
                <th colSpan={3} className={headCls}>
                  SHIFT II
                </th>
              </tr>
              <tr>
                <th className={headCls}>KELUAR</th>
                <th className={headCls}>MASUK</th>
                <th className={headCls}>JUMLAH</th>
                <th className={headCls}>KELUAR</th>
                <th className={headCls}>MASUK</th>
                <th className={headCls}>JUMLAH</th>
              </tr>
            </>
          )}

          {(spec.variant === 'asdp-pax' ||
            spec.variant === 'asdp-r2' ||
            spec.variant === 'asdp-r4') && (
            <>
              <tr>
                <th rowSpan={2} className={`${headCls} w-[100px]`}>
                  TANGGAL
                </th>
                <th rowSpan={2} className={`${headCls} w-[82px]`}>
                  HARI
                </th>
                <th colSpan={3} className={headCls}>
                  {spec.yearLabel}
                </th>
              </tr>
              <tr>
                <th className={headCls}>SHIFT I</th>
                <th className={headCls}>SHIFT II</th>
                <th className={headCls}>
                  {spec.variant === 'asdp-pax' ? 'JUMLAH' : 'JUMLAH TOTAL'}
                </th>
              </tr>
            </>
          )}
        </thead>

        <tbody>
          {spec.rows.map((row, rIdx) => {
            const isSummary = row.kind === 'subtotal' || row.kind === 'total';
            const rowCls = isSummary ? `${cellCls} font-bold` : cellCls;
            return (
              <tr key={`${spec.id}-${rIdx}`}>
                {isSummary ? (
                  <td colSpan={2} className={rowCls}>
                    {row.label || row.dateDisplay}
                  </td>
                ) : (
                  <>
                    <td className={`${rowCls} whitespace-nowrap tabular-nums`}>
                      {row.dateDisplay}
                    </td>
                    <td className={`${rowCls} whitespace-nowrap`}>{row.dayName}</td>
                  </>
                )}
                {row.cells.map((val, cIdx) => (
                  <td key={cIdx} className={`${rowCls} tabular-nums`}>
                    {formatIdNumber(val)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function PassengerExcelReportModal({
  isOpen,
  onClose,
  logs,
  operation,
  poskos = [],
  initialHubType,
}: PassengerExcelReportModalProps) {
  const [hubType, setHubType] = useState<PassengerHubType>(initialHubType || 'Terminal');
  const [selectedHubName, setSelectedHubName] = useState<string>('');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [splitDate, setSplitDate] = useState<string>('');
  const [isExporting, setIsExporting] = useState(false);

  // Initialize filter defaults when modal opens
  useEffect(() => {
    if (!isOpen) return;
    const defaultHub = initialHubType || logs[0]?.hubType || 'Terminal';
    setHubType(defaultHub);

    const today = getTodayDateString();
    const logDates = logs.map((l) => l.logDate).filter(Boolean).sort();
    const defaultStart =
      operation?.startDate || logDates[0] || addDaysIso(today, -6);
    const defaultEnd =
      operation?.endDate || logDates[logDates.length - 1] || today;

    setStartDate(defaultStart <= defaultEnd ? defaultStart : defaultEnd);
    setEndDate(defaultEnd >= defaultStart ? defaultEnd : defaultStart);
    setSplitDate(computeMidSplitDate(defaultStart, defaultEnd));
  }, [isOpen, initialHubType, operation?.startDate, operation?.endDate, logs]);

  // Distinct hub locations available for the selected hubType
  const availableHubNames = useMemo(() => {
    const names = new Set<string>();
    logs
      .filter((l) => l.hubType === hubType && l.hubName.trim())
      .forEach((l) => names.add(l.hubName.trim()));
    poskos
      .filter((p) => p.type === hubType && p.name.trim())
      .forEach((p) => names.add(p.name.trim()));
    (BANTEN_HUB_PRESETS[hubType] || []).forEach((p) => names.add(p));
    return Array.from(names);
  }, [logs, poskos, hubType]);

  // Auto-select first logged hub (or first preset) when switching hubType
  useEffect(() => {
    if (!isOpen) return;
    const loggedMatch = logs.find((l) => l.hubType === hubType && l.hubName.trim());
    if (loggedMatch) {
      setSelectedHubName(loggedMatch.hubName.trim());
    } else if (availableHubNames.length > 0) {
      setSelectedHubName(availableHubNames[0]);
    } else {
      setSelectedHubName('');
    }
  }, [hubType, isOpen, logs, availableHubNames]);

  const tables = useMemo(() => {
    if (!startDate || !endDate) return [];
    return buildOfficialReportTables({
      logs,
      hubType,
      hubName: selectedHubName,
      operation,
      startDate,
      endDate,
      splitDate: splitDate || undefined,
    });
  }, [logs, hubType, selectedHubName, operation, startDate, endDate, splitDate]);

  if (!isOpen) return null;

  const handleExportXlsx = async () => {
    if (!startDate || !endDate) return;
    setIsExporting(true);
    try {
      await exportOfficialPassengerExcel({
        logs,
        hubType,
        hubName: selectedHubName,
        operation,
        startDate,
        endDate,
        splitDate: splitDate || undefined,
      });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] bg-slate-900/65 dark:bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white dark:bg-[#1E1E24] border-0 sm:border sm:border-slate-200 dark:sm:border-slate-700/80 rounded-none sm:rounded-2xl w-full max-w-6xl h-[100dvh] sm:h-auto sm:max-h-[92vh] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 pb-3.5 pt-safe sm:py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-white dark:bg-[#1E1E24] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                Rekapitulasi & Print Out Format Resmi Dishub (.xlsx)
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                Format tabel resmi Terminal, Jalan Tol, Stasiun KA, ASDP/Pelabuhan, & Bandara Provinsi Banten.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela rekap Excel"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter Toolbar */}
        <div className="px-4 sm:px-6 py-3 bg-slate-50 dark:bg-[#16161B] border-b border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 shrink-0">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Jenis Simpul
            </label>
            <select
              value={hubType}
              onChange={(e) => setHubType(e.target.value as PassengerHubType)}
              className="w-full px-2.5 py-2 text-xs font-semibold bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg"
            >
              {PASSENGER_HUB_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Nama Lokasi / Pos Simpul
            </label>
            <select
              value={selectedHubName}
              onChange={(e) => setSelectedHubName(e.target.value)}
              className="w-full px-2.5 py-2 text-xs font-medium bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg"
            >
              <option value="">Gabungan Seluruh {hubType}</option>
              {availableHubNames.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Tanggal Mulai
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Tanggal Selesai
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Batas Periode I (Opsional)
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={splitDate}
                onChange={(e) => setSplitDate(e.target.value)}
                title="Tanggal terakhir Periode I sebelum baris Jumlah Periode I / Arus Natal / Mudik"
                className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
              {splitDate && (
                <button
                  type="button"
                  onClick={() => setSplitDate('')}
                  className="px-2 py-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-[#24242C] border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700"
                >
                  Hapus
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Printable Sheet Preview (always white paper background for exact Excel print fidelity) */}
        <div className="flex-1 overflow-auto p-3 sm:p-6 bg-slate-200/70 dark:bg-[#111116]">
          <div
            id="passenger-official-print-area"
            className="mx-auto bg-white text-black p-4 sm:p-6 shadow-md border border-slate-300 rounded-sm overflow-x-auto max-w-[1120px]"
          >
            {tables.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-600">
                Pilih rentang tanggal mulai dan tanggal selesai yang valid untuk menampilkan tabel rekap.
              </div>
            ) : (
              tables.map((spec) => <OfficialTableView key={spec.id} spec={spec} />)
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-4 sm:px-6 pt-3 pb-safe sm:py-3.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E1E24] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Format cetak otomatis kertas A4 Landscape. Sel Shift kosong berarti belum ada laporan pada shift tersebut.
          </p>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={() => window.print()}
              disabled={tables.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-600 disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Cetak / Print Out
            </button>
            <button
              type="button"
              onClick={handleExportXlsx}
              disabled={tables.length === 0 || isExporting}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-xl transition-colors cursor-pointer shadow-xs"
            >
              <Download className="w-4 h-4" />
              {isExporting ? 'Membuat Excel...' : 'Unduh Excel (.xlsx)'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
