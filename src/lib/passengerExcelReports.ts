import ExcelJS from 'exceljs';
import type {Operation, PassengerHubType, PassengerLog} from '../types/posko';

export interface OfficialReportParams {
  logs: PassengerLog[];
  hubType: PassengerHubType;
  hubName: string; // e.g. "Terminal Terpadu Merak Cilegon" or "" for all hubs of that type
  operation?: Operation | null;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  splitDate?: string; // YYYY-MM-DD (inclusive end of Period 1)
}

export interface PeriodLabels {
  period1: string;
  period2: string;
  total: string;
}

export interface DailyShiftAggregate {
  dateIso: string; // YYYY-MM-DD
  dateDisplay: string; // DD-MM-YYYY
  dayName: string; // Rabu, Kamis, Jum'at, ...
  hasShift1: boolean;
  hasShift2: boolean;
  // Vehicles In/Out (Terminal/Stasiun/Bandara)
  s1VehIn: number;
  s2VehIn: number;
  s1VehOut: number;
  s2VehOut: number;
  // Passengers (or Toll Keluar/Masuk; or ASDP Pejalan Kaki + Dalam Kendaraan)
  s1Arrivals: number;
  s2Arrivals: number;
  s1Departures: number;
  s2Departures: number;
  // ASDP Roda 2 & Roda >= 4
  s1Roda2: number;
  s2Roda2: number;
  s1Roda4: number;
  s2Roda4: number;
}

export interface TableRowData {
  kind: 'day' | 'subtotal' | 'total';
  dateDisplay: string;
  dayName: string;
  label?: string;
  cells: Array<number | null>; // null means blank cell (no log for that shift)
}

export interface OfficialTableSpec {
  id: string;
  title: string;
  subtitle: string;
  hubType: PassengerHubType;
  variant: 'terminal' | 'bandara' | 'stasiun' | 'toll' | 'asdp-pax' | 'asdp-r2' | 'asdp-r4';
  yearLabel: string;
  columnCount: number;
  rows: TableRowData[];
}

const INDONESIAN_DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', "Jum'at", 'Sabtu'] as const;

export function formatDateDdMmYyyy(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}-${parts[1]}-${parts[0]}`;
}

export function getIndonesianDayName(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return '-';
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return INDONESIAN_DAYS[d.getUTCDay()] || '-';
}

export function enumerateDateRange(startDate: string, endDate: string): string[] {
  if (!startDate || !endDate || startDate > endDate) return [];
  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [ey, em, ed] = endDate.split('-').map(Number);
  if ([sy, sm, sd, ey, em, ed].some((n) => Number.isNaN(n))) return [];

  const result: string[] = [];
  const cur = new Date(Date.UTC(sy, sm - 1, sd));
  const end = new Date(Date.UTC(ey, em - 1, ed));
  let guard = 0;
  while (cur <= end && guard < 120) {
    const y = cur.getUTCFullYear();
    const m = String(cur.getUTCMonth() + 1).padStart(2, '0');
    const d = String(cur.getUTCDate()).padStart(2, '0');
    result.push(`${y}-${m}-${d}`);
    cur.setUTCDate(cur.getUTCDate() + 1);
    guard += 1;
  }
  return result;
}

export function getPeriodLabels(operation?: Operation | null): PeriodLabels {
  const holiday = (operation?.holidayType || '').toLowerCase();
  const title = (operation?.name || '').toLowerCase();
  if (holiday.includes('natal') || title.includes('nataru') || title.includes('natal')) {
    return {
      period1: 'Jumlah Arus Natal',
      period2: 'Jumlah Arus Tahun Baru',
      total: 'JUMLAH TOTAL',
    };
  }
  if (
    holiday.includes('idul fitri') ||
    holiday.includes('mudik') ||
    holiday.includes('balik') ||
    title.includes('lebaran') ||
    title.includes('ketupat')
  ) {
    return {
      period1: 'Jumlah Arus Mudik',
      period2: 'Jumlah Arus Balik',
      total: 'JUMLAH TOTAL',
    };
  }
  return {
    period1: 'Jumlah Periode I',
    period2: 'Jumlah Periode II',
    total: 'JUMLAH TOTAL',
  };
}

export function isShiftTwo(shiftLabel: string): boolean {
  const s = (shiftLabel || '').toLowerCase();
  return /shift\s*2|shift\s*ii|\bii\b|21:00|malam|sore/i.test(s);
}

export function formatIdNumber(val: number | null): string {
  if (val === null || val === undefined) return '';
  return val.toLocaleString('id-ID');
}

function resolveLogVehicles(log: PassengerLog): {vehIn: number; vehOut: number; r2: number; r4: number} {
  const hasExplicitVeh = log.vehiclesIn !== undefined || log.vehiclesOut !== undefined;
  const vehIn = hasExplicitVeh ? Math.max(0, log.vehiclesIn ?? 0) : Math.max(0, log.vehicleCount || 0);
  const vehOut = hasExplicitVeh ? Math.max(0, log.vehiclesOut ?? 0) : 0;

  const hasExplicitAsdp = log.asdpRoda2 !== undefined || log.asdpRoda4 !== undefined;
  const r2 = Math.max(0, log.asdpRoda2 ?? 0);
  const r4 = hasExplicitAsdp
    ? Math.max(0, log.asdpRoda4 ?? 0)
    : Math.max(0, log.vehicleCount || 0);

  return {vehIn, vehOut, r2, r4};
}

export function aggregateDailyShiftLogs(params: OfficialReportParams): DailyShiftAggregate[] {
  const {logs, hubType, hubName, startDate, endDate} = params;
  const dates = enumerateDateRange(startDate, endDate);
  const normalizedHub = hubName.trim().toLowerCase();

  const matchingLogs = logs.filter((l) => {
    if (l.hubType !== hubType) return false;
    if (normalizedHub && normalizedHub !== 'all' && normalizedHub !== 'semua') {
      return l.hubName.trim().toLowerCase() === normalizedHub;
    }
    return true;
  });

  const byDate = new Map<string, DailyShiftAggregate>();
  for (const dateIso of dates) {
    byDate.set(dateIso, {
      dateIso,
      dateDisplay: formatDateDdMmYyyy(dateIso),
      dayName: getIndonesianDayName(dateIso),
      hasShift1: false,
      hasShift2: false,
      s1VehIn: 0,
      s2VehIn: 0,
      s1VehOut: 0,
      s2VehOut: 0,
      s1Arrivals: 0,
      s2Arrivals: 0,
      s1Departures: 0,
      s2Departures: 0,
      s1Roda2: 0,
      s2Roda2: 0,
      s1Roda4: 0,
      s2Roda4: 0,
    });
  }

  for (const log of matchingLogs) {
    const row = byDate.get(log.logDate);
    if (!row) continue;
    const {vehIn, vehOut, r2, r4} = resolveLogVehicles(log);
    if (isShiftTwo(log.shift)) {
      row.hasShift2 = true;
      row.s2VehIn += vehIn;
      row.s2VehOut += vehOut;
      row.s2Arrivals += Math.max(0, log.arrivals || 0);
      row.s2Departures += Math.max(0, log.departures || 0);
      row.s2Roda2 += r2;
      row.s2Roda4 += r4;
    } else {
      row.hasShift1 = true;
      row.s1VehIn += vehIn;
      row.s1VehOut += vehOut;
      row.s1Arrivals += Math.max(0, log.arrivals || 0);
      row.s1Departures += Math.max(0, log.departures || 0);
      row.s1Roda2 += r2;
      row.s1Roda4 += r4;
    }
  }

  return dates.map((d) => byDate.get(d)!);
}

function sumColumnGroup(dayRows: TableRowData[], columnCount: number): number[] {
  const totals = new Array<number>(columnCount).fill(0);
  for (const r of dayRows) {
    for (let i = 0; i < columnCount; i += 1) {
      totals[i] += r.cells[i] ?? 0;
    }
  }
  return totals;
}

function buildRowsWithSubtotals(
  dailyAggs: DailyShiftAggregate[],
  columnCount: number,
  mapper: (agg: DailyShiftAggregate) => Array<number | null>,
  splitDate: string | undefined,
  labels: PeriodLabels
): TableRowData[] {
  const mappedDays: Array<{dateIso: string; row: TableRowData}> = dailyAggs.map((agg) => ({
    dateIso: agg.dateIso,
    row: {
      kind: 'day',
      dateDisplay: agg.dateDisplay,
      dayName: agg.dayName,
      cells: mapper(agg),
    },
  }));

  const hasValidSplit =
    Boolean(splitDate) &&
    mappedDays.some((d) => d.dateIso <= splitDate!) &&
    mappedDays.some((d) => d.dateIso > splitDate!);

  const output: TableRowData[] = [];

  if (hasValidSplit && splitDate) {
    const p1Days = mappedDays.filter((d) => d.dateIso <= splitDate).map((d) => d.row);
    const p2Days = mappedDays.filter((d) => d.dateIso > splitDate).map((d) => d.row);

    output.push(...p1Days);
    output.push({
      kind: 'subtotal',
      dateDisplay: labels.period1,
      dayName: '',
      label: labels.period1,
      cells: sumColumnGroup(p1Days, columnCount),
    });

    output.push(...p2Days);
    output.push({
      kind: 'subtotal',
      dateDisplay: labels.period2,
      dayName: '',
      label: labels.period2,
      cells: sumColumnGroup(p2Days, columnCount),
    });
  } else {
    output.push(...mappedDays.map((d) => d.row));
  }

  const allDayRows = mappedDays.map((d) => d.row);
  output.push({
    kind: 'total',
    dateDisplay: labels.total,
    dayName: '',
    label: labels.total,
    cells: sumColumnGroup(allDayRows, columnCount),
  });

  return output;
}

function resolveYearLabel(startDate: string, endDate: string): string {
  const sy = startDate.slice(0, 4);
  const ey = endDate.slice(0, 4);
  if (!sy) return String(new Date().getFullYear());
  if (!ey || sy === ey) return sy;
  return sy;
}

export function buildOfficialReportTables(params: OfficialReportParams): OfficialTableSpec[] {
  const dailyAggs = aggregateDailyShiftLogs(params);
  const labels = getPeriodLabels(params.operation);
  const yearLabel = resolveYearLabel(params.startDate, params.endDate);
  const displayHubName =
    params.hubName.trim() && params.hubName.trim().toLowerCase() !== 'all'
      ? params.hubName.trim()
      : `Rekapitulasi Seluruh ${params.hubType} Provinsi Banten`;

  if (params.hubType === 'Terminal' || params.hubType === 'Bandara') {
    const isBandara = params.hubType === 'Bandara';
    const mapper = (a: DailyShiftAggregate): Array<number | null> => {
      const s1In = a.hasShift1 ? a.s1VehIn : null;
      const s2In = a.hasShift2 ? a.s2VehIn : null;
      const sumIn = a.s1VehIn + a.s2VehIn;

      const s1Out = a.hasShift1 ? a.s1VehOut : null;
      const s2Out = a.hasShift2 ? a.s2VehOut : null;
      const sumOut = a.s1VehOut + a.s2VehOut;

      const totalVeh = sumIn + sumOut;

      const s1Turun = a.hasShift1 ? a.s1Arrivals : null;
      const s2Turun = a.hasShift2 ? a.s2Arrivals : null;
      const sumTurun = a.s1Arrivals + a.s2Arrivals;

      const s1Naik = a.hasShift1 ? a.s1Departures : null;
      const s2Naik = a.hasShift2 ? a.s2Departures : null;
      const sumNaik = a.s1Departures + a.s2Departures;

      const totalPax = sumTurun + sumNaik;

      return [
        s1In,
        s2In,
        sumIn,
        s1Out,
        s2Out,
        sumOut,
        totalVeh,
        s1Turun,
        s2Turun,
        sumTurun,
        s1Naik,
        s2Naik,
        sumNaik,
        totalPax,
      ];
    };

    return [
      {
        id: isBandara ? 'bandara' : 'terminal',
        title: isBandara
          ? '"ANGKUTAN PENUMPANG UDARA DI BANDARA"'
          : '"ANGKUTAN PENUMPANG UMUM DI TERMINAL"',
        subtitle: `"${displayHubName}"`,
        hubType: params.hubType,
        variant: isBandara ? 'bandara' : 'terminal',
        yearLabel,
        columnCount: 16,
        rows: buildRowsWithSubtotals(dailyAggs, 14, mapper, params.splitDate, labels),
      },
    ];
  }

  if (params.hubType === 'Stasiun') {
    // Note: Screenshot #3 puts NAIK before TURUN on Stasiun Kereta Api!
    const mapper = (a: DailyShiftAggregate): Array<number | null> => {
      const s1In = a.hasShift1 ? a.s1VehIn : null;
      const s2In = a.hasShift2 ? a.s2VehIn : null;
      const sumIn = a.s1VehIn + a.s2VehIn;

      const s1Out = a.hasShift1 ? a.s1VehOut : null;
      const s2Out = a.hasShift2 ? a.s2VehOut : null;
      const sumOut = a.s1VehOut + a.s2VehOut;

      const totalKa = sumIn + sumOut;

      const s1Naik = a.hasShift1 ? a.s1Departures : null;
      const s2Naik = a.hasShift2 ? a.s2Departures : null;
      const sumNaik = a.s1Departures + a.s2Departures;

      const s1Turun = a.hasShift1 ? a.s1Arrivals : null;
      const s2Turun = a.hasShift2 ? a.s2Arrivals : null;
      const sumTurun = a.s1Arrivals + a.s2Arrivals;

      const totalPax = sumNaik + sumTurun;

      return [
        s1In,
        s2In,
        sumIn,
        s1Out,
        s2Out,
        sumOut,
        totalKa,
        s1Naik,
        s2Naik,
        sumNaik,
        s1Turun,
        s2Turun,
        sumTurun,
        totalPax,
      ];
    };

    return [
      {
        id: 'stasiun',
        title: '"ANGKUTAN PENUMPANG KERETA API DI STASIUN"',
        subtitle: `"${displayHubName}"`,
        hubType: 'Stasiun',
        variant: 'stasiun',
        yearLabel,
        columnCount: 16,
        rows: buildRowsWithSubtotals(dailyAggs, 14, mapper, params.splitDate, labels),
      },
    ];
  }

  if (params.hubType === 'Toll') {
    const isPanimbang = displayHubName.toLowerCase().includes('panimbang');
    const title = isPanimbang
      ? '"ARUS LALU LINTAS KENDARAAN JALAN TOL SERANG-PANIMBANG"'
      : '"ARUS LALU LINTAS KENDARAAN JALAN TOL JAKARTA-MERAK"';

    const mapper = (a: DailyShiftAggregate): Array<number | null> => {
      const s1Keluar = a.hasShift1 ? a.s1Arrivals : null;
      const s1Masuk = a.hasShift1 ? a.s1Departures : null;
      const s1Sum = a.s1Arrivals + a.s1Departures;

      const s2Keluar = a.hasShift2 ? a.s2Arrivals : null;
      const s2Masuk = a.hasShift2 ? a.s2Departures : null;
      const s2Sum = a.s2Arrivals + a.s2Departures;

      const totalAll = s1Sum + s2Sum;

      return [s1Keluar, s1Masuk, s1Sum, s2Keluar, s2Masuk, s2Sum, totalAll];
    };

    return [
      {
        id: 'toll',
        title,
        subtitle: `"${displayHubName}"`,
        hubType: 'Toll',
        variant: 'toll',
        yearLabel,
        columnCount: 9,
        rows: buildRowsWithSubtotals(dailyAggs, 7, mapper, params.splitDate, labels),
      },
    ];
  }

  // Pelabuhan / ASDP: 3 stacked tables (Pejalan Kaki & Dalam Kendaraan, Roda-2, Roda >= 4)
  const paxMapper = (a: DailyShiftAggregate): Array<number | null> => {
    const s1 = a.hasShift1 ? a.s1Arrivals + a.s1Departures : null;
    const s2 = a.hasShift2 ? a.s2Arrivals + a.s2Departures : null;
    const sum = a.s1Arrivals + a.s1Departures + a.s2Arrivals + a.s2Departures;
    return [s1, s2, sum];
  };

  const r2Mapper = (a: DailyShiftAggregate): Array<number | null> => {
    const s1 = a.hasShift1 ? a.s1Roda2 : null;
    const s2 = a.hasShift2 ? a.s2Roda2 : null;
    const sum = a.s1Roda2 + a.s2Roda2;
    return [s1, s2, sum];
  };

  const r4Mapper = (a: DailyShiftAggregate): Array<number | null> => {
    const s1 = a.hasShift1 ? a.s1Roda4 : null;
    const s2 = a.hasShift2 ? a.s2Roda4 : null;
    const sum = a.s1Roda4 + a.s2Roda4;
    return [s1, s2, sum];
  };

  const hubScopeLabel =
    params.hubName.trim() && params.hubName.trim().toLowerCase() !== 'all'
      ? ` — ${params.hubName.trim()}`
      : '';

  return [
    {
      id: 'asdp-pax',
      title: '"ANGKUTAN SUNGAI, DANAU DAN PENYEBERANGAN"',
      subtitle: `"Pejalan Kaki dan Dalam Kendaraan${hubScopeLabel}"`,
      hubType: 'Pelabuhan',
      variant: 'asdp-pax',
      yearLabel,
      columnCount: 5,
      rows: buildRowsWithSubtotals(dailyAggs, 3, paxMapper, params.splitDate, labels),
    },
    {
      id: 'asdp-r2',
      title: '"ANGKUTAN SUNGAI, DANAU DAN PENYEBERANGAN"',
      subtitle: `"Kendaraan Roda - 2${hubScopeLabel}"`,
      hubType: 'Pelabuhan',
      variant: 'asdp-r2',
      yearLabel,
      columnCount: 5,
      rows: buildRowsWithSubtotals(dailyAggs, 3, r2Mapper, params.splitDate, labels),
    },
    {
      id: 'asdp-r4',
      title: '"ANGKUTAN SUNGAI, DANAU DAN PENYEBERANGAN"',
      subtitle: `"Kendaraan Roda >= 4${hubScopeLabel}"`,
      hubType: 'Pelabuhan',
      variant: 'asdp-r4',
      yearLabel,
      columnCount: 5,
      rows: buildRowsWithSubtotals(dailyAggs, 3, r4Mapper, params.splitDate, labels),
    },
  ];
}

// =========================================================================
// ExcelJS Export (.xlsx) matching Dishub Provinsi Banten Official Formatting
// =========================================================================

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: {style: 'thin', color: {argb: 'FF000000'}},
  left: {style: 'thin', color: {argb: 'FF000000'}},
  bottom: {style: 'thin', color: {argb: 'FF000000'}},
  right: {style: 'thin', color: {argb: 'FF000000'}},
};

const FONT_HEADER: Partial<ExcelJS.Font> = {
  name: 'Calibri',
  size: 10,
  bold: true,
  color: {argb: 'FF000000'},
};

const FONT_TITLE: Partial<ExcelJS.Font> = {
  name: 'Calibri',
  size: 11,
  bold: true,
  color: {argb: 'FF000000'},
};

const FONT_DATA: Partial<ExcelJS.Font> = {
  name: 'Calibri',
  size: 10,
  bold: false,
  color: {argb: 'FF000000'},
};

const FONT_DATA_BOLD: Partial<ExcelJS.Font> = {
  name: 'Calibri',
  size: 10,
  bold: true,
  color: {argb: 'FF000000'},
};

function styleRange(
  ws: ExcelJS.Worksheet,
  r1: number,
  c1: number,
  r2: number,
  c2: number,
  options: {
    font?: Partial<ExcelJS.Font>;
    border?: Partial<ExcelJS.Borders>;
    alignment?: Partial<ExcelJS.Alignment>;
    numFmt?: string;
  }
) {
  for (let r = r1; r <= r2; r += 1) {
    const row = ws.getRow(r);
    for (let c = c1; c <= c2; c += 1) {
      const cell = row.getCell(c);
      if (options.font) cell.font = options.font;
      if (options.border) cell.border = options.border;
      if (options.alignment) cell.alignment = options.alignment;
      if (options.numFmt) cell.numFmt = options.numFmt;
    }
  }
}

function writeTableToWorksheet(
  ws: ExcelJS.Worksheet,
  spec: OfficialTableSpec,
  startRow: number
): number {
  let curRow = startRow;

  // Title Row
  ws.mergeCells(curRow, 1, curRow, spec.columnCount);
  const titleCell = ws.getCell(curRow, 1);
  titleCell.value = spec.title;
  titleCell.font = FONT_TITLE;
  titleCell.alignment = {horizontal: 'center', vertical: 'middle'};
  ws.getRow(curRow).height = 20;
  curRow += 1;

  // Subtitle Row
  ws.mergeCells(curRow, 1, curRow, spec.columnCount);
  const subCell = ws.getCell(curRow, 1);
  subCell.value = spec.subtitle;
  subCell.font = FONT_TITLE;
  subCell.alignment = {horizontal: 'center', vertical: 'middle'};
  ws.getRow(curRow).height = 20;
  curRow += 2; // blank row gap before table header

  const headerStart = curRow;

  if (spec.variant === 'terminal' || spec.variant === 'bandara') {
    const isBandara = spec.variant === 'bandara';
    const vehInLabel = isBandara ? 'PESAWAT DATANG' : 'BUS DATANG';
    const vehOutLabel = isBandara ? 'PESAWAT BERANGKAT' : 'BUS BERANGKAT';

    // Row 1
    ws.getCell(curRow, 1).value = 'Tanggal';
    ws.getCell(curRow, 2).value = 'HARI';
    ws.getCell(curRow, 3).value = spec.yearLabel;
    ws.mergeCells(curRow, 1, curRow + 3, 1);
    ws.mergeCells(curRow, 2, curRow + 3, 2);
    ws.mergeCells(curRow, 3, curRow, 16);

    // Row 2
    ws.getCell(curRow + 1, 3).value = 'KENDARAAN';
    ws.mergeCells(curRow + 1, 3, curRow + 1, 9);
    ws.getCell(curRow + 1, 10).value = 'PENUMPANG';
    ws.mergeCells(curRow + 1, 10, curRow + 1, 16);

    // Row 3
    ws.getCell(curRow + 2, 3).value = vehInLabel;
    ws.mergeCells(curRow + 2, 3, curRow + 2, 4);
    ws.getCell(curRow + 2, 5).value = 'JUMLAH';
    ws.mergeCells(curRow + 2, 5, curRow + 3, 5);
    ws.getCell(curRow + 2, 6).value = vehOutLabel;
    ws.mergeCells(curRow + 2, 6, curRow + 2, 7);
    ws.getCell(curRow + 2, 8).value = 'JUMLAH';
    ws.mergeCells(curRow + 2, 8, curRow + 3, 8);
    ws.getCell(curRow + 2, 9).value = 'JUMLAH TOTAL';
    ws.mergeCells(curRow + 2, 9, curRow + 3, 9);

    ws.getCell(curRow + 2, 10).value = 'TURUN';
    ws.mergeCells(curRow + 2, 10, curRow + 2, 11);
    ws.getCell(curRow + 2, 12).value = 'JUMLAH';
    ws.mergeCells(curRow + 2, 12, curRow + 3, 12);
    ws.getCell(curRow + 2, 13).value = 'NAIK';
    ws.mergeCells(curRow + 2, 13, curRow + 2, 14);
    ws.getCell(curRow + 2, 15).value = 'JUMLAH';
    ws.mergeCells(curRow + 2, 15, curRow + 3, 15);
    ws.getCell(curRow + 2, 16).value = 'JUMLAH TOTAL';
    ws.mergeCells(curRow + 2, 16, curRow + 3, 16);

    // Row 4
    ws.getCell(curRow + 3, 3).value = 'SHIFT I';
    ws.getCell(curRow + 3, 4).value = 'SHIFT II';
    ws.getCell(curRow + 3, 6).value = 'SHIFT I';
    ws.getCell(curRow + 3, 7).value = 'SHIFT II';
    ws.getCell(curRow + 3, 10).value = 'SHIFT I';
    ws.getCell(curRow + 3, 11).value = 'SHIFT II';
    ws.getCell(curRow + 3, 13).value = 'SHIFT I';
    ws.getCell(curRow + 3, 14).value = 'SHIFT II';

    styleRange(ws, headerStart, 1, headerStart + 3, 16, {
      font: FONT_HEADER,
      border: THIN_BORDER,
      alignment: {horizontal: 'center', vertical: 'middle', wrapText: true},
    });
    curRow += 4;
  } else if (spec.variant === 'stasiun') {
    // Row 1
    ws.getCell(curRow, 1).value = 'TANGGAL';
    ws.getCell(curRow, 2).value = 'HARI';
    ws.mergeCells(curRow, 1, curRow + 3, 1);
    ws.mergeCells(curRow, 2, curRow + 3, 2);
    ws.getCell(curRow, 3).value = 'JUMLAH KERETA';
    ws.mergeCells(curRow, 3, curRow, 9);
    ws.getCell(curRow, 10).value = 'JUMLAH PENUMPANG';
    ws.mergeCells(curRow, 10, curRow, 16);

    // Row 2
    ws.getCell(curRow + 1, 3).value = spec.yearLabel;
    ws.mergeCells(curRow + 1, 3, curRow + 1, 8);
    ws.getCell(curRow + 1, 9).value = 'JUMLAH TOTAL';
    ws.mergeCells(curRow + 1, 9, curRow + 3, 9);

    ws.getCell(curRow + 1, 10).value = spec.yearLabel;
    ws.mergeCells(curRow + 1, 10, curRow + 1, 15);
    ws.getCell(curRow + 1, 16).value = 'JUMLAH TOTAL';
    ws.mergeCells(curRow + 1, 16, curRow + 3, 16);

    // Row 3
    ws.getCell(curRow + 2, 3).value = 'KERETA DATANG';
    ws.mergeCells(curRow + 2, 3, curRow + 2, 4);
    ws.getCell(curRow + 2, 5).value = 'JUMLAH';
    ws.mergeCells(curRow + 2, 5, curRow + 3, 5);
    ws.getCell(curRow + 2, 6).value = 'KERETA BERANGKAT';
    ws.mergeCells(curRow + 2, 6, curRow + 2, 7);
    ws.getCell(curRow + 2, 8).value = 'JUMLAH';
    ws.mergeCells(curRow + 2, 8, curRow + 3, 8);

    ws.getCell(curRow + 2, 10).value = 'NAIK';
    ws.mergeCells(curRow + 2, 10, curRow + 2, 11);
    ws.getCell(curRow + 2, 12).value = 'JUMLAH';
    ws.mergeCells(curRow + 2, 12, curRow + 3, 12);
    ws.getCell(curRow + 2, 13).value = 'TURUN';
    ws.mergeCells(curRow + 2, 13, curRow + 2, 14);
    ws.getCell(curRow + 2, 15).value = 'JUMLAH';
    ws.mergeCells(curRow + 2, 15, curRow + 3, 15);

    // Row 4
    ws.getCell(curRow + 3, 3).value = 'SHIFT I';
    ws.getCell(curRow + 3, 4).value = 'SHIFT II';
    ws.getCell(curRow + 3, 6).value = 'SHIFT I';
    ws.getCell(curRow + 3, 7).value = 'SHIFT II';
    ws.getCell(curRow + 3, 10).value = 'SHIFT I';
    ws.getCell(curRow + 3, 11).value = 'SHIFT II';
    ws.getCell(curRow + 3, 13).value = 'SHIFT I';
    ws.getCell(curRow + 3, 14).value = 'SHIFT II';

    styleRange(ws, headerStart, 1, headerStart + 3, 16, {
      font: FONT_HEADER,
      border: THIN_BORDER,
      alignment: {horizontal: 'center', vertical: 'middle', wrapText: true},
    });
    curRow += 4;
  } else if (spec.variant === 'toll') {
    // 3 header rows, 9 columns
    ws.getCell(curRow, 1).value = 'TANGGAL';
    ws.mergeCells(curRow, 1, curRow + 2, 1);
    ws.getCell(curRow, 2).value = 'HARI';
    ws.mergeCells(curRow, 2, curRow + 2, 2);
    ws.getCell(curRow, 3).value = spec.yearLabel;
    ws.mergeCells(curRow, 3, curRow, 8);
    ws.getCell(curRow, 9).value = 'JUMLAH TOTAL';
    ws.mergeCells(curRow, 9, curRow + 2, 9);

    ws.getCell(curRow + 1, 3).value = 'SHIFT I';
    ws.mergeCells(curRow + 1, 3, curRow + 1, 5);
    ws.getCell(curRow + 1, 6).value = 'SHIFT II';
    ws.mergeCells(curRow + 1, 6, curRow + 1, 8);

    ws.getCell(curRow + 2, 3).value = 'KELUAR';
    ws.getCell(curRow + 2, 4).value = 'MASUK';
    ws.getCell(curRow + 2, 5).value = 'JUMLAH';
    ws.getCell(curRow + 2, 6).value = 'KELUAR';
    ws.getCell(curRow + 2, 7).value = 'MASUK';
    ws.getCell(curRow + 2, 8).value = 'JUMLAH';

    styleRange(ws, headerStart, 1, headerStart + 2, 9, {
      font: FONT_HEADER,
      border: THIN_BORDER,
      alignment: {horizontal: 'center', vertical: 'middle', wrapText: true},
    });
    curRow += 3;
  } else {
    // ASDP 3 tables (5 columns, 2 header rows)
    ws.getCell(curRow, 1).value = 'TANGGAL';
    ws.mergeCells(curRow, 1, curRow + 1, 1);
    ws.getCell(curRow, 2).value = 'HARI';
    ws.mergeCells(curRow, 2, curRow + 1, 2);
    ws.getCell(curRow, 3).value = spec.yearLabel;
    ws.mergeCells(curRow, 3, curRow, 5);

    ws.getCell(curRow + 1, 3).value = 'SHIFT I';
    ws.getCell(curRow + 1, 4).value = 'SHIFT II';
    ws.getCell(curRow + 1, 5).value = spec.variant === 'asdp-pax' ? 'JUMLAH' : 'JUMLAH TOTAL';

    styleRange(ws, headerStart, 1, headerStart + 1, 5, {
      font: FONT_HEADER,
      border: THIN_BORDER,
      alignment: {horizontal: 'center', vertical: 'middle', wrapText: true},
    });
    curRow += 2;
  }

  // Data, Subtotal, and Total Rows
  for (const rowData of spec.rows) {
    const isSummary = rowData.kind === 'subtotal' || rowData.kind === 'total';
    const row = ws.getRow(curRow);
    row.height = isSummary ? 22 : 19;

    if (isSummary) {
      ws.mergeCells(curRow, 1, curRow, 2);
      row.getCell(1).value = rowData.label || rowData.dateDisplay;
    } else {
      row.getCell(1).value = rowData.dateDisplay;
      row.getCell(2).value = rowData.dayName;
    }

    rowData.cells.forEach((val, idx) => {
      const cell = row.getCell(idx + 3);
      cell.value = val === null ? null : val;
    });

    styleRange(ws, curRow, 1, curRow, spec.columnCount, {
      font: isSummary ? FONT_DATA_BOLD : FONT_DATA,
      border: THIN_BORDER,
      alignment: {horizontal: 'center', vertical: 'middle', wrapText: isSummary},
    });

    for (let c = 3; c <= spec.columnCount; c += 1) {
      row.getCell(c).numFmt = '#,##0';
    }

    curRow += 1;
  }

  return curRow;
}

export async function exportOfficialPassengerExcel(params: OfficialReportParams): Promise<void> {
  const tables = buildOfficialReportTables(params);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'PoskoLalin Dishub Provinsi Banten';
  workbook.created = new Date();

  const safeSheetName = (params.hubType || 'Rekap').slice(0, 28);
  const ws = workbook.addWorksheet(safeSheetName, {
    pageSetup: {
      paperSize: 9, // A4
      orientation: params.hubType === 'Pelabuhan' ? 'portrait' : 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 1,
    },
  });

  // Set column widths cleanly
  const maxCols = Math.max(...tables.map((t) => t.columnCount));
  ws.getColumn(1).width = 14;
  ws.getColumn(2).width = 12;
  for (let c = 3; c <= maxCols; c += 1) {
    ws.getColumn(c).width = maxCols <= 5 ? 16 : maxCols <= 9 ? 13 : 10.5;
  }

  let nextRow = 1;
  tables.forEach((spec, idx) => {
    if (idx > 0) {
      nextRow += 2;
    }
    nextRow = writeTableToWorksheet(ws, spec, nextRow);
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  const hubSlug = (params.hubName || params.hubType || 'banten')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  anchor.href = url;
  anchor.download = `rekap-${params.hubType.toLowerCase()}-${hubSlug}-${params.startDate}_sd_${params.endDate}.xlsx`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
