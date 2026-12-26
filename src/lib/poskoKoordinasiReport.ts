import type {
  Operation,
  PassengerHubType,
  PassengerLog,
  Posko,
  ShiftScheduleConfig,
} from '../types/posko';
import {
  enumerateDateRange,
  getIndonesianDayName,
  isShiftTwo,
} from './passengerExcelReports';

export type KoordinasiShiftFilter = 'shift1' | 'shift2' | 'both';

export type KoordinasiSectionKind =
  | 'ferry-pax'
  | 'ferry-veh'
  | 'terminal'
  | 'stasiun'
  | 'toll'
  | 'bandara';

export interface KoordinasiLocationDef {
  id: string;
  hubType: PassengerHubType;
  displayName: string; // e.g. "PELABUHAN PENYEBERANGAN MERAK"
  matchKeywords: string[];
  unitLabel?: string; // e.g. "AKAP"
  vehicleGroupLabel?: string; // e.g. "KERETA API KRL"
}

export interface KoordinasiShiftOverride {
  // Ferry pax
  roRo?: number | null;
  trip?: number | null;
  pejalanKaki?: number | null;
  dalamKendaraan?: number | null;
  // Ferry veh
  roda2?: number | null;
  roda4?: number | null;
  bus?: number | null;
  truk?: number | null;
  // Terminal / Stasiun / Bandara
  vehIn?: number | null;
  vehOut?: number | null;
  paxTurun?: number | null;
  paxNaik?: number | null;
  // Toll
  tollOut?: number | null;
  tollIn?: number | null;
}

export type KoordinasiOverridesMap = Record<string, KoordinasiShiftOverride>;

export interface KoordinasiShiftRowData {
  shiftKey: 'shift1' | 'shift2';
  timeLabel: string; // e.g. "08.00 - 20.00"
  hasLog: boolean;
  // Ferry pax
  roRo: number | null;
  trip: number | null;
  pejalanKaki: number | null;
  dalamKendaraan: number | null;
  totalPnp: number;
  // Ferry veh
  roda2: number | null;
  roda4: number | null;
  bus: number | null;
  truk: number | null;
  totalR4Lbh: number;
  totalKend: number;
  // Terminal / Stasiun / Bandara
  vehIn: number | null;
  vehOut: number | null;
  paxTurun: number | null;
  paxNaik: number | null;
  // Toll
  tollOut: number | null;
  tollIn: number | null;
  tollTotal: number;
  // Store fallback combined R>=4 from Firestore when R4/Bus/Truk not split
  rawFirestoreR4: number | null;
}

export interface KoordinasiDayBlock {
  no: number;
  dateIso: string;
  dateDisplay: string; // DD/MM/YYYY
  dayName: string; // Jum’at, Sabtu, ...
  shifts: KoordinasiShiftRowData[];
}

export interface KoordinasiTableTotals {
  roRo: number;
  trip: number;
  pejalanKaki: number;
  dalamKendaraan: number;
  totalPnp: number;
  roda2: number;
  roda4: number;
  bus: number;
  truk: number;
  totalR4Lbh: number;
  totalKend: number;
  vehIn: number;
  vehOut: number;
  paxTurun: number;
  paxNaik: number;
  tollOut: number;
  tollIn: number;
  tollTotal: number;
}

export interface KoordinasiTableModel {
  id: string;
  locationId: string;
  kind: KoordinasiSectionKind;
  captionLine1: string;
  captionLine2: string;
  unitLabel?: string;
  vehicleGroupLabel?: string;
  days: KoordinasiDayBlock[];
  totals: KoordinasiTableTotals;
}

export interface KoordinasiReportMeta {
  titleLine1: string;
  titleLine2: string;
  titleLine3: string;
  periodCaption: string;
  hariTanggalLabel: string;
  shiftLabel: string;
  waktuLabel: string;
  introText: string;
  tollIntroText: string;
  footnote: string;
  dayCount: number;
  startDate: string;
  endDate: string;
  documentTitle: string;
  fileName: string;
}

export interface KoordinasiReportModel {
  meta: KoordinasiReportMeta;
  ferryPaxTables: KoordinasiTableModel[];
  ferryVehTables: KoordinasiTableModel[];
  terminalTables: KoordinasiTableModel[];
  stasiunTables: KoordinasiTableModel[];
  tollTables: KoordinasiTableModel[];
  bandaraTables: KoordinasiTableModel[];
}

export const KOORDINASI_OVERRIDES_STORAGE_KEY = 'dishub_posko_koordinasi_overrides_v1';

const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

const INDONESIAN_MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

export const CANONICAL_KOORDINASI_LOCATIONS: KoordinasiLocationDef[] = [
  // I. Pelabuhan Penyeberangan
  {
    id: 'pelabuhan-merak',
    hubType: 'Pelabuhan',
    displayName: 'PELABUHAN PENYEBERANGAN MERAK',
    matchKeywords: ['merak'],
  },
  {
    id: 'pelabuhan-ciwandan',
    hubType: 'Pelabuhan',
    displayName: 'PELABUHAN CIWANDAN',
    matchKeywords: ['ciwandan'],
  },
  {
    id: 'pelabuhan-bbj',
    hubType: 'Pelabuhan',
    displayName: 'PELABUHAN BANDAR BAKAU JAYA (BBJ)',
    matchKeywords: ['bbj', 'bandar bakau'],
  },

  // II. Terminal
  {
    id: 'terminal-pakupatan',
    hubType: 'Terminal',
    displayName: 'TERMINAL PAKUPATAN SERANG',
    matchKeywords: ['pakupatan'],
    unitLabel: 'AKAP',
  },
  {
    id: 'terminal-merak',
    hubType: 'Terminal',
    displayName: 'TERMINAL MERAK KOTA CILEGON',
    matchKeywords: ['merak'],
    unitLabel: 'AKAP',
  },
  {
    id: 'terminal-poris-plawad',
    hubType: 'Terminal',
    displayName: 'TERMINAL PORIS PLAWAD KOTA TANGERANG',
    matchKeywords: ['poris', 'plawad'],
    unitLabel: 'AKAP',
  },
  {
    id: 'terminal-kadu-agung',
    hubType: 'Terminal',
    displayName: 'TERMINAL KADU AGUNG KAB. LEBAK',
    matchKeywords: ['kadu agung', 'kaduagung'],
    unitLabel: 'AKAP',
  },
  {
    id: 'terminal-labuan',
    hubType: 'Terminal',
    displayName: 'TERMINAL LABUAN KAB. PANDEGLANG',
    matchKeywords: ['labuan'],
    unitLabel: 'AKAP',
  },
  {
    id: 'terminal-kadubanen',
    hubType: 'Terminal',
    displayName: 'TERMINAL KADUBANEN KAB. PANDEGLANG',
    matchKeywords: ['kadubanen'],
    unitLabel: 'AKAP',
  },

  // III. Stasiun KA
  {
    id: 'stasiun-serang',
    hubType: 'Stasiun',
    displayName: 'STASIUN KERETA API KOTA SERANG',
    matchKeywords: ['serang'],
    vehicleGroupLabel: 'KERETA API',
  },
  {
    id: 'stasiun-rangkasbitung',
    hubType: 'Stasiun',
    displayName: 'STASIUN KERETA API RANGKASBITUNG',
    matchKeywords: ['rangkas'],
    vehicleGroupLabel: 'KERETA API KRL',
  },
  {
    id: 'stasiun-merak',
    hubType: 'Stasiun',
    displayName: 'STASIUN KERETA API MERAK',
    matchKeywords: ['merak'],
    vehicleGroupLabel: 'KERETA API',
  },

  // IV. Pintu Tol
  {
    id: 'toll-serang-timur',
    hubType: 'Toll',
    displayName: 'PINTU TOL SERANG TIMUR',
    matchKeywords: ['serang timur', 'tol gate serang'],
  },
  {
    id: 'toll-cikupa',
    hubType: 'Toll',
    displayName: 'PINTU TOL CIKUPA',
    matchKeywords: ['cikupa'],
  },
  {
    id: 'toll-gerem-merak',
    hubType: 'Toll',
    displayName: 'PINTU TOL GEREM MERAK',
    matchKeywords: ['gerem', 'tol gate merak', 'gt merak'],
  },
];

export function formatTimeDot(hhmm: string): string {
  const clean = (hhmm || '').trim().replace(':', '.');
  return clean || '08.00';
}

export function formatDateSlash(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatDateLongId(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return isoDate;
  const monthName = INDONESIAN_MONTHS[parts[1] - 1] || '';
  return `${parts[2]} ${monthName} ${parts[0]}`;
}

export function formatDateShortFile(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return isoDate;
  const monthName = INDONESIAN_MONTHS_SHORT[parts[1] - 1] || '';
  return `${parts[2]}_${monthName}_${parts[0]}`;
}

export function formatNum(val: number | null | undefined, emptyAsBlank = true): string {
  if (val === null || val === undefined || Number.isNaN(val)) {
    return emptyAsBlank ? '' : '-';
  }
  return Math.round(val).toLocaleString('id-ID');
}

export function formatNumOrDash(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val) || val === 0) {
    return '-';
  }
  return Math.round(val).toLocaleString('id-ID');
}

export function makeOverrideKey(
  locationId: string,
  dateIso: string,
  shiftKey: 'shift1' | 'shift2'
): string {
  return `${locationId}|${dateIso}|${shiftKey}`;
}

export function loadKoordinasiOverrides(): KoordinasiOverridesMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(KOORDINASI_OVERRIDES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as KoordinasiOverridesMap) : {};
  } catch {
    return {};
  }
}

export function saveKoordinasiOverrides(map: KoordinasiOverridesMap): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(KOORDINASI_OVERRIDES_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

function normalizeName(text: string): string {
  return (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchesLocation(log: PassengerLog, loc: KoordinasiLocationDef): boolean {
  if (log.hubType !== loc.hubType) return false;
  const hay = `${normalizeName(log.hubName)} ${normalizeName(log.poskoName)}`;
  if (!hay.trim()) return false;
  // Avoid matching "Serang Barat" to "Serang Timur"
  if (loc.id === 'toll-serang-timur') {
    if (hay.includes('serang barat')) return false;
    return hay.includes('serang timur') || (hay.includes('serang') && !hay.includes('barat'));
  }
  if (loc.id === 'toll-gerem-merak') {
    return hay.includes('gerem') || hay.includes('merak');
  }
  if (loc.id === 'pelabuhan-merak') {
    return hay.includes('merak') && !hay.includes('ciwandan') && !hay.includes('bbj');
  }
  return loc.matchKeywords.some((kw) => hay.includes(normalizeName(kw)));
}

function resolvePeriodPhrase(operation?: Operation | null): {
  kopLine3: string;
  periodCaption: string;
  shortTitle: string;
} {
  const rawName = (operation?.name || '').trim();
  const upper = rawName.toUpperCase();
  if (upper.includes('NATAL') || upper.includes('NATARU')) {
    const clean = upper
      .replace(/^POSKO\s+/i, '')
      .replace(/^OPERASI\s+/i, '')
      .replace(/^ANGKUTAN\s+/i, '')
      .trim();
    const kopLine3 = clean || 'NATAL 2026 DAN TAHUN BARU 2027';
    return {
      kopLine3,
      periodCaption: `PERIODE ANGKUTAN ${kopLine3}`,
      shortTitle: 'Nataru',
    };
  }
  if (rawName) {
    const kopLine3 = upper.replace(/^OPERASI\s+/i, '').trim();
    return {
      kopLine3,
      periodCaption: `PERIODE ${kopLine3}`,
      shortTitle: rawName.replace(/\s+/g, '_').slice(0, 24),
    };
  }
  return {
    kopLine3: 'NATAL 2026 DAN TAHUN BARU 2027',
    periodCaption: 'PERIODE ANGKUTAN NATAL 2026 DAN TAHUN BARU 2027',
    shortTitle: 'Nataru',
  };
}

function slugId(input: string): string {
  return normalizeName(input).replace(/\s+/g, '-').slice(0, 40) || 'lokasi';
}

function resolveLocations(
  logs: PassengerLog[],
  poskos: Posko[],
  dates: string[]
): KoordinasiLocationDef[] {
  const dateSet = new Set(dates);
  const inRangeLogs = logs.filter((l) => dateSet.has(l.logDate));
  const list: KoordinasiLocationDef[] = [...CANONICAL_KOORDINASI_LOCATIONS];

  // Auto-add any non-canonical logged hubs in range or active Bandara/Toll/etc.
  const seenKey = new Set<string>();
  const registerExtra = (hubType: PassengerHubType, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const dummyLog = {
      hubType,
      hubName: trimmed,
      poskoName: '',
    } as PassengerLog;
    if (list.some((loc) => matchesLocation(dummyLog, loc))) return;
    const key = `${hubType}|${normalizeName(trimmed)}`;
    if (seenKey.has(key)) return;
    seenKey.add(key);
    list.push({
      id: `${hubType.toLowerCase()}-${slugId(trimmed)}`,
      hubType,
      displayName: trimmed.toUpperCase(),
      matchKeywords: [normalizeName(trimmed)],
      unitLabel: hubType === 'Terminal' ? 'AKAP' : undefined,
      vehicleGroupLabel: hubType === 'Stasiun' ? 'KERETA API' : undefined,
    });
  };

  inRangeLogs.forEach((l) => registerExtra(l.hubType, l.hubName));
  poskos
    .filter((p) => p.type === 'Bandara' && p.isActive)
    .forEach((p) => {
      if (inRangeLogs.some((l) => l.hubType === 'Bandara' && normalizeName(l.hubName) === normalizeName(p.name))) {
        registerExtra('Bandara', p.name);
      }
    });

  return list;
}

export interface BuildKoordinasiReportParams {
  logs: PassengerLog[];
  poskos?: Posko[];
  operation?: Operation | null;
  shiftConfig?: ShiftScheduleConfig | null;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  headerDate?: string; // YYYY-MM-DD
  shiftFilter: KoordinasiShiftFilter;
  showBothShiftRowsPerDay: boolean;
  shift1TimeRange?: string; // e.g. "08.00 - 20.00"
  shift2TimeRange?: string; // e.g. "20.00 - 08.00"
  overrides?: KoordinasiOverridesMap;
  customIntroText?: string;
  customTollIntroText?: string;
  customFootnote?: string;
}

function resolveShiftTimeLabels(params: BuildKoordinasiReportParams): {
  s1Range: string;
  s2Range: string;
} {
  const defaultS1 = params.shiftConfig
    ? `${formatTimeDot(params.shiftConfig.shift1Start)} - ${formatTimeDot(params.shiftConfig.shift1End)}`
    : '08.00 - 20.00';
  const defaultS2 = params.shiftConfig
    ? `${formatTimeDot(params.shiftConfig.shift2Start)} - ${formatTimeDot(params.shiftConfig.shift2End)}`
    : '20.00 - 08.00';
  return {
    s1Range: (params.shift1TimeRange || defaultS1).trim() || '08.00 - 20.00',
    s2Range: (params.shift2TimeRange || defaultS2).trim() || '20.00 - 08.00',
  };
}

function emptyTotals(): KoordinasiTableTotals {
  return {
    roRo: 0,
    trip: 0,
    pejalanKaki: 0,
    dalamKendaraan: 0,
    totalPnp: 0,
    roda2: 0,
    roda4: 0,
    bus: 0,
    truk: 0,
    totalR4Lbh: 0,
    totalKend: 0,
    vehIn: 0,
    vehOut: 0,
    paxTurun: 0,
    paxNaik: 0,
    tollOut: 0,
    tollIn: 0,
    tollTotal: 0,
  };
}

function buildTableModel(params: {
  loc: KoordinasiLocationDef;
  kind: KoordinasiSectionKind;
  dates: string[];
  logs: PassengerLog[];
  s1Range: string;
  s2Range: string;
  shiftFilter: KoordinasiShiftFilter;
  showBothShiftRowsPerDay: boolean;
  overrides: KoordinasiOverridesMap;
  periodCaption: string;
}): KoordinasiTableModel {
  const {
    loc,
    kind,
    dates,
    logs,
    s1Range,
    s2Range,
    shiftFilter,
    showBothShiftRowsPerDay,
    overrides,
    periodCaption,
  } = params;

  const captionLine1 =
    kind === 'ferry-pax'
      ? `REKAPITULASI LALU LINTAS PENUMPANG DI ${loc.displayName}`
      : kind === 'ferry-veh'
        ? `REKAPITULASI LALU LINTAS KENDARAAN DI ${loc.displayName}`
        : kind === 'terminal'
          ? `REKAPITULASI LALU LINTAS KENDARAAN DAN PENUMPANG DI ${loc.displayName}`
          : kind === 'stasiun'
            ? `REKAPITULASI LALU LINTAS DI ${loc.displayName}`
            : kind === 'toll'
              ? `REKAPITULASI LALU LINTAS KENDARAAN DI ${loc.displayName}`
              : `REKAPITULASI LALU LINTAS PENERBANGAN DAN PENUMPANG DI ${loc.displayName}`;

  const matchedLogs = logs.filter((l) => matchesLocation(l, loc));
  const totals = emptyTotals();

  const shiftKeysToRender: Array<'shift1' | 'shift2'> =
    showBothShiftRowsPerDay || shiftFilter === 'both'
      ? ['shift1', 'shift2']
      : shiftFilter === 'shift1'
        ? ['shift1']
        : ['shift2'];

  const days: KoordinasiDayBlock[] = dates.map((dateIso, idx) => {
    const dayLogs = matchedLogs.filter((l) => l.logDate === dateIso);

    const shifts: KoordinasiShiftRowData[] = shiftKeysToRender.map((shiftKey) => {
      const timeLabel = shiftKey === 'shift1' ? s1Range : s2Range;
      const includeData = shiftFilter === 'both' || shiftFilter === shiftKey;
      const sLogs = includeData
        ? dayLogs.filter((l) => (isShiftTwo(l.shift) ? 'shift2' : 'shift1') === shiftKey)
        : [];
      const hasLog = sLogs.length > 0;
      const ov = overrides[makeOverrideKey(loc.id, dateIso, shiftKey)] || {};

      // Aggregate Firestore logs for this location+date+shift
      let fsArr = 0;
      let fsDep = 0;
      let fsVehIn = 0;
      let fsVehOut = 0;
      let fsR2 = 0;
      let fsR4 = 0;

      for (const l of sLogs) {
        fsArr += Math.max(0, l.arrivals || 0);
        fsDep += Math.max(0, l.departures || 0);
        const hasExpVeh = l.vehiclesIn !== undefined || l.vehiclesOut !== undefined;
        fsVehIn += hasExpVeh ? Math.max(0, l.vehiclesIn ?? 0) : Math.max(0, l.vehicleCount || 0);
        fsVehOut += hasExpVeh ? Math.max(0, l.vehiclesOut ?? 0) : 0;
        const hasExpAsdp = l.asdpRoda2 !== undefined || l.asdpRoda4 !== undefined;
        fsR2 += Math.max(0, l.asdpRoda2 ?? 0);
        fsR4 += hasExpAsdp ? Math.max(0, l.asdpRoda4 ?? 0) : Math.max(0, l.vehicleCount || 0);
      }

      const pick = (ovVal: number | null | undefined, fsVal: number, defaultNullWhenEmpty = true): number | null => {
        if (ovVal !== undefined) return ovVal;
        if (!hasLog && defaultNullWhenEmpty) return null;
        return fsVal;
      };

      const roRo = ov.roRo !== undefined ? ov.roRo : null;
      const trip = ov.trip !== undefined ? ov.trip : null;
      const pejalanKaki = pick(ov.pejalanKaki, fsArr);
      const dalamKendaraan = pick(ov.dalamKendaraan, fsDep);
      const totalPnp = (pejalanKaki ?? 0) + (dalamKendaraan ?? 0);

      const roda2 = pick(ov.roda2, fsR2);
      const hasSplitR4 = ov.roda4 !== undefined || ov.bus !== undefined || ov.truk !== undefined;
      const roda4 = ov.roda4 !== undefined ? ov.roda4 : hasLog && !hasSplitR4 && fsR4 > 0 ? fsR4 : null;
      const bus = ov.bus !== undefined ? ov.bus : null;
      const truk = ov.truk !== undefined ? ov.truk : null;
      const totalR4Lbh = (roda4 ?? 0) + (bus ?? 0) + (truk ?? 0);
      const totalKend = (roda2 ?? 0) + totalR4Lbh;

      const vehIn = pick(ov.vehIn, fsVehIn);
      const vehOut = pick(ov.vehOut, fsVehOut);
      const paxTurun = pick(ov.paxTurun, fsArr);
      const paxNaik = pick(ov.paxNaik, fsDep);

      const tollOut = pick(ov.tollOut, fsArr);
      const tollIn = pick(ov.tollIn, fsDep);
      const tollTotal = (tollOut ?? 0) + (tollIn ?? 0);

      // Sum into table totals
      totals.roRo += roRo ?? 0;
      totals.trip += trip ?? 0;
      totals.pejalanKaki += pejalanKaki ?? 0;
      totals.dalamKendaraan += dalamKendaraan ?? 0;
      totals.totalPnp += totalPnp;
      totals.roda2 += roda2 ?? 0;
      totals.roda4 += roda4 ?? 0;
      totals.bus += bus ?? 0;
      totals.truk += truk ?? 0;
      totals.totalR4Lbh += totalR4Lbh;
      totals.totalKend += totalKend;
      totals.vehIn += vehIn ?? 0;
      totals.vehOut += vehOut ?? 0;
      totals.paxTurun += paxTurun ?? 0;
      totals.paxNaik += paxNaik ?? 0;
      totals.tollOut += tollOut ?? 0;
      totals.tollIn += tollIn ?? 0;
      totals.tollTotal += tollTotal;

      return {
        shiftKey,
        timeLabel,
        hasLog,
        roRo,
        trip,
        pejalanKaki,
        dalamKendaraan,
        totalPnp,
        roda2,
        roda4,
        bus,
        truk,
        totalR4Lbh,
        totalKend,
        vehIn,
        vehOut,
        paxTurun,
        paxNaik,
        tollOut,
        tollIn,
        tollTotal,
        rawFirestoreR4: hasLog ? fsR4 : null,
      };
    });

    return {
      no: idx + 1,
      dateIso,
      dateDisplay: formatDateSlash(dateIso),
      dayName: getIndonesianDayName(dateIso),
      shifts,
    };
  });

  return {
    id: `${kind}-${loc.id}`,
    locationId: loc.id,
    kind,
    captionLine1,
    captionLine2: periodCaption,
    unitLabel: loc.unitLabel,
    vehicleGroupLabel: loc.vehicleGroupLabel,
    days,
    totals,
  };
}

export function buildPoskoKoordinasiReportModel(
  params: BuildKoordinasiReportParams
): KoordinasiReportModel {
  const safeStart = params.startDate && params.endDate && params.startDate <= params.endDate
    ? params.startDate
    : params.endDate || params.startDate;
  const safeEnd = params.startDate && params.endDate && params.endDate >= params.startDate
    ? params.endDate
    : safeStart;
  const dates = safeStart && safeEnd ? enumerateDateRange(safeStart, safeEnd) : [];
  const {s1Range, s2Range} = resolveShiftTimeLabels(params);
  const overrides = params.overrides || {};
  const {kopLine3, periodCaption, shortTitle} = resolvePeriodPhrase(params.operation);

  const headerDate = params.headerDate || safeEnd || safeStart;
  const dayCount = dates.length;

  const hariTanggalLabel =
    dayCount > 1
      ? `${getIndonesianDayName(safeStart)}, ${formatDateLongId(safeStart)} s/d ${getIndonesianDayName(safeEnd)}, ${formatDateLongId(safeEnd)} (${dayCount} Hari)`
      : headerDate
        ? `${getIndonesianDayName(headerDate)} / ${formatDateLongId(headerDate)}`
        : '-';

  const shiftLabel =
    params.shiftFilter === 'shift1'
      ? 'Shift I'
      : params.shiftFilter === 'shift2'
        ? 'Shift II'
        : 'Semua Shift (Shift I & II)';

  const waktuLabel =
    params.shiftFilter === 'shift1'
      ? `${s1Range.replace('-', 'WIB s/d')} WIB`
      : params.shiftFilter === 'shift2'
        ? `${s2Range.replace('-', 'WIB s/d')} WIB`
        : `${s1Range.split('-')[0].trim()} WIB s/d ${s2Range.split('-')[1]?.trim() || '08.00'} WIB (24 Jam)`;

  const defaultIntro =
    dayCount > 1
      ? `Periode ${getIndonesianDayName(safeStart)} tanggal ${formatDateLongId(safeStart)} s/d ${getIndonesianDayName(safeEnd)} tanggal ${formatDateLongId(safeEnd)} (${dayCount} hari) — ${shiftLabel} (${waktuLabel}), dilaporkan Kegiatan Posko Koordinasi Angkutan ${kopLine3}, sebagai berikut :`
      : `Pada hari ini ${getIndonesianDayName(headerDate)} tanggal ${formatDateLongId(headerDate)} mulai pukul ${waktuLabel}, dilaporkan Kegiatan Posko Koordinasi Angkutan ${kopLine3}, sebagai berikut :`;

  const defaultTollIntro =
    'Data lalu lintas kendaraan pada pintu Tol berdasarkan laporan dari PT. ASTRA INFRA TOL ROAD, sebagai berikut :';

  const defaultFootnote =
    'Catatan : Data lalu lintas kendaraan di Gerbang Tol dilaporkan sesuai rekap shift petugas dan PT. Astra Infra Toll Road.';

  const locations = resolveLocations(params.logs, params.poskos || [], dates);

  const pelabuhans = locations.filter((l) => l.hubType === 'Pelabuhan');
  const terminals = locations.filter((l) => l.hubType === 'Terminal');
  const stasiuns = locations.filter((l) => l.hubType === 'Stasiun');
  const tolls = locations.filter((l) => l.hubType === 'Toll');
  const bandaras = locations.filter((l) => l.hubType === 'Bandara');

  const common = {
    dates,
    logs: params.logs,
    s1Range,
    s2Range,
    shiftFilter: params.shiftFilter,
    showBothShiftRowsPerDay: params.showBothShiftRowsPerDay,
    overrides,
    periodCaption,
  };

  const shiftSlug =
    params.shiftFilter === 'shift1'
      ? 'Shift_I'
      : params.shiftFilter === 'shift2'
        ? 'Shift_II'
        : 'Semua_Shift';
  const dateSlug =
    dayCount > 1
      ? `${formatDateShortFile(safeStart)}_sd_${formatDateShortFile(safeEnd)}`
      : formatDateShortFile(headerDate);

  const documentTitle =
    dayCount > 1
      ? `Laporan Posko ${shortTitle} ${shiftLabel} – ${formatDateLongId(safeStart)} s/d ${formatDateLongId(safeEnd)}`
      : `Laporan Harian Posko ${shortTitle} ${shiftLabel} – ${formatDateLongId(headerDate)}`;

  return {
    meta: {
      titleLine1: 'LAPORAN PENDUKUNG PELAKSANAAN',
      titleLine2: 'KEGIATAN PETUGAS POSKO ANGKUTAN',
      titleLine3: kopLine3,
      periodCaption,
      hariTanggalLabel,
      shiftLabel,
      waktuLabel,
      introText:
        params.customIntroText !== undefined && params.customIntroText.trim()
          ? params.customIntroText.trim()
          : defaultIntro,
      tollIntroText:
        params.customTollIntroText !== undefined && params.customTollIntroText.trim()
          ? params.customTollIntroText.trim()
          : defaultTollIntro,
      footnote:
        params.customFootnote !== undefined ? params.customFootnote.trim() : defaultFootnote,
      dayCount,
      startDate: safeStart,
      endDate: safeEnd,
      documentTitle,
      fileName: `Laporan_Harian_Posko_${shortTitle}_${shiftSlug}_${dateSlug}.html`,
    },
    ferryPaxTables: pelabuhans.map((loc) =>
      buildTableModel({loc, kind: 'ferry-pax', ...common})
    ),
    ferryVehTables: pelabuhans.map((loc) =>
      buildTableModel({loc, kind: 'ferry-veh', ...common})
    ),
    terminalTables: terminals.map((loc) =>
      buildTableModel({loc, kind: 'terminal', ...common})
    ),
    stasiunTables: stasiuns.map((loc) =>
      buildTableModel({loc, kind: 'stasiun', ...common})
    ),
    tollTables: tolls.map((loc) =>
      buildTableModel({loc, kind: 'toll', ...common})
    ),
    bandaraTables: bandaras.map((loc) =>
      buildTableModel({loc, kind: 'bandara', ...common})
    ),
  };
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderTableHtml(table: KoordinasiTableModel): string {
  const unitDiv = table.unitLabel
    ? `<div class="u">${escapeHtml(table.unitLabel)}</div>`
    : '';

  if (table.kind === 'ferry-pax') {
    const bodyRows = table.days
      .map((day) => {
        const rs = day.shifts.length;
        return day.shifts
          .map((sh, sIdx) => {
            const lead =
              sIdx === 0
                ? `<td rowspan="${rs}">${day.no}</td><td rowspan="${rs}">${escapeHtml(day.dayName)}</td><td rowspan="${rs}">${escapeHtml(day.dateDisplay)}</td>`
                : '';
            return `<tr>${lead}<td>${escapeHtml(sh.timeLabel)}</td><td class="r">${formatNum(sh.roRo)}</td><td class="r">${formatNum(sh.trip)}</td><td class="r">${formatNum(sh.pejalanKaki)}</td><td class="r">${formatNum(sh.dalamKendaraan)}</td><td class="r">${formatNum(sh.totalPnp, false)}</td></tr>`;
          })
          .join('');
      })
      .join('');

    const t = table.totals;
    return `<figure><figcaption>${escapeHtml(table.captionLine1)}<br>${escapeHtml(table.captionLine2)}</figcaption><div class="s"><table><thead><tr><th rowspan="3">NO</th><th colspan="3">PERIODE WAKTU</th><th colspan="2">KAPAL OPERASI</th><th colspan="3">PENUMPANG</th></tr><tr><th rowspan="2">HARI</th><th rowspan="2">TANGGAL</th><th rowspan="2">WAKTU (WIB)</th><th rowspan="2">Ro-Ro</th><th rowspan="2">Trip</th><th rowspan="2">Pejalan Kaki</th><th rowspan="2">Dalam Kendaraan</th><th rowspan="2">Total PNP</th></tr><tr></tr><tr><th class="n">1</th><th class="n">2</th><th class="n">3</th><th class="n">4</th><th class="n">5</th><th class="n">6</th><th class="n">7</th><th class="n">8</th><th class="n">9</th></tr></thead><tbody>${bodyRows}<tr><td colspan="4"><b>JUMLAH</b></td><td class="r"><b>${formatNum(t.roRo, false)}</b></td><td class="r"><b>${formatNum(t.trip, false)}</b></td><td class="r"><b>${formatNum(t.pejalanKaki, false)}</b></td><td class="r"><b>${formatNum(t.dalamKendaraan, false)}</b></td><td class="r"><b>${formatNum(t.totalPnp, false)}</b></td></tr></tbody></table></div></figure>`;
  }

  if (table.kind === 'ferry-veh') {
    const bodyRows = table.days
      .map((day) => {
        const rs = day.shifts.length;
        return day.shifts
          .map((sh, sIdx) => {
            const lead =
              sIdx === 0
                ? `<td rowspan="${rs}">${day.no}</td><td rowspan="${rs}">${escapeHtml(day.dayName)}</td><td rowspan="${rs}">${escapeHtml(day.dateDisplay)}</td>`
                : '';
            return `<tr>${lead}<td>${escapeHtml(sh.timeLabel)}</td><td class="r">${formatNumOrDash(sh.roda2)}</td><td class="r">${formatNumOrDash(sh.roda4)}</td><td class="r">${formatNumOrDash(sh.bus)}</td><td class="r">${formatNumOrDash(sh.truk)}</td><td class="r">${formatNumOrDash(sh.totalR4Lbh)}</td><td class="r">${formatNumOrDash(sh.totalKend)}</td></tr>`;
          })
          .join('');
      })
      .join('');

    const t = table.totals;
    return `<figure><figcaption>${escapeHtml(table.captionLine1)}<br>${escapeHtml(table.captionLine2)}</figcaption><div class="s"><table><thead><tr><th rowspan="3">NO</th><th colspan="3">PERIODE WAKTU</th><th colspan="6">KENDARAAN (Unit)</th></tr><tr><th rowspan="2">HARI</th><th rowspan="2">TANGGAL</th><th rowspan="2">WAKTU (WIB)</th><th rowspan="2">RODA-2 DAN SEJENISNYA</th><th rowspan="2">Roda 4</th><th rowspan="2">Bus</th><th rowspan="2">Truk</th><th rowspan="2">JUMLAH KEND. R4/LBH (6+7+8)</th><th rowspan="2">Total Kendaraan</th></tr><tr></tr><tr><th class="n">1</th><th class="n">2</th><th class="n">3</th><th class="n">4</th><th class="n">5</th><th class="n">6</th><th class="n">7</th><th class="n">8</th><th class="n">9</th><th class="n">10</th></tr></thead><tbody>${bodyRows}<tr><td colspan="4"><b>JUMLAH</b></td><td class="r"><b>${formatNumOrDash(t.roda2)}</b></td><td class="r"><b>${formatNumOrDash(t.roda4)}</b></td><td class="r"><b>${formatNumOrDash(t.bus)}</b></td><td class="r"><b>${formatNumOrDash(t.truk)}</b></td><td class="r"><b>${formatNumOrDash(t.totalR4Lbh)}</b></td><td class="r"><b>${formatNumOrDash(t.totalKend)}</b></td></tr></tbody></table></div></figure>`;
  }

  if (table.kind === 'terminal' || table.kind === 'bandara') {
    const isBandara = table.kind === 'bandara';
    const vehHeader = isBandara ? 'PESAWAT' : 'BIS';
    const vehInHeader = isBandara ? 'DATANG' : 'BUS DATANG';
    const vehOutHeader = isBandara ? 'BERANGKAT' : 'BIS BERANGKAT';
    const bodyRows = table.days
      .map((day) => {
        const rs = day.shifts.length;
        return day.shifts
          .map((sh, sIdx) => {
            const lead =
              sIdx === 0
                ? `<td rowspan="${rs}">${day.no}</td><td rowspan="${rs}">${escapeHtml(day.dayName)}</td><td rowspan="${rs}">${escapeHtml(day.dateDisplay)}</td>`
                : '';
            return `<tr>${lead}<td>${escapeHtml(sh.timeLabel)}</td><td class="r">${formatNum(sh.vehIn)}</td><td class="r">${formatNum(sh.vehOut)}</td><td class="r">${formatNum(sh.paxTurun)}</td><td class="r">${formatNum(sh.paxNaik)}</td></tr>`;
          })
          .join('');
      })
      .join('');

    const t = table.totals;
    return `<figure><figcaption>${escapeHtml(table.captionLine1)}<br>${escapeHtml(table.captionLine2)}</figcaption>${unitDiv}<div class="s"><table><thead><tr><th rowspan="3">NO</th><th colspan="3">PERIODE WAKTU</th><th colspan="4">JUMLAH</th></tr><tr><th rowspan="2">HARI</th><th rowspan="2">TANGGAL</th><th rowspan="2">WAKTU (WIB)</th><th colspan="2">${vehHeader}</th><th colspan="2">PENUMPANG</th></tr><tr><th>${vehInHeader}</th><th>${vehOutHeader}</th><th>TURUN</th><th>NAIK</th></tr><tr><th class="n">1</th><th class="n">2</th><th class="n">3</th><th class="n">4</th><th class="n">5</th><th class="n">6</th><th class="n">7</th><th class="n">8</th></tr></thead><tbody>${bodyRows}<tr><td colspan="4"><b>JUMLAH</b></td><td class="r"><b>${formatNumOrDash(t.vehIn)}</b></td><td class="r"><b>${formatNumOrDash(t.vehOut)}</b></td><td class="r"><b>${formatNumOrDash(t.paxTurun)}</b></td><td class="r"><b>${formatNumOrDash(t.paxNaik)}</b></td></tr></tbody></table></div></figure>`;
  }

  if (table.kind === 'stasiun') {
    const vehLabel = table.vehicleGroupLabel || 'KERETA API';
    const bodyRows = table.days
      .map((day) => {
        const rs = day.shifts.length;
        return day.shifts
          .map((sh, sIdx) => {
            const lead =
              sIdx === 0
                ? `<td rowspan="${rs}">${day.no}</td><td rowspan="${rs}">${escapeHtml(day.dayName)}</td><td rowspan="${rs}">${escapeHtml(day.dateDisplay)}</td>`
                : '';
            return `<tr>${lead}<td>${escapeHtml(sh.timeLabel)}</td><td class="r">${formatNum(sh.vehIn)}</td><td class="r">${formatNum(sh.vehOut)}</td><td class="r">${formatNum(sh.paxNaik)}</td><td class="r">${formatNum(sh.paxTurun)}</td></tr>`;
          })
          .join('');
      })
      .join('');

    const t = table.totals;
    return `<figure><figcaption>${escapeHtml(table.captionLine1)}<br>${escapeHtml(table.captionLine2)}</figcaption><div class="s"><table><thead><tr><th rowspan="3">NO</th><th colspan="3">PERIODE WAKTU</th><th colspan="4">JUMLAH</th></tr><tr><th rowspan="2">HARI</th><th rowspan="2">TANGGAL</th><th rowspan="2">WAKTU (WIB)</th><th colspan="2">${escapeHtml(vehLabel)}</th><th colspan="2">PENUMPANG</th></tr><tr><th>DATANG</th><th>BERANGKAT</th><th>NAIK</th><th>TURUN</th></tr><tr><th class="n">1</th><th class="n">2</th><th class="n">3</th><th class="n">4</th><th class="n">5</th><th class="n">6</th><th class="n">7</th><th class="n">8</th></tr></thead><tbody>${bodyRows}<tr><td colspan="4"><b>JUMLAH</b></td><td class="r"><b>${formatNumOrDash(t.vehIn)}</b></td><td class="r"><b>${formatNumOrDash(t.vehOut)}</b></td><td class="r"><b>${formatNumOrDash(t.paxNaik)}</b></td><td class="r"><b>${formatNumOrDash(t.paxTurun)}</b></td></tr></tbody></table></div></figure>`;
  }

  // Toll
  const bodyRows = table.days
    .map((day) => {
      const rs = day.shifts.length;
      return day.shifts
        .map((sh, sIdx) => {
          const lead =
            sIdx === 0
              ? `<td rowspan="${rs}">${day.no}</td><td rowspan="${rs}">${escapeHtml(day.dayName)}</td><td rowspan="${rs}">${escapeHtml(day.dateDisplay)}</td>`
              : '';
          return `<tr>${lead}<td>${escapeHtml(sh.timeLabel)}</td><td class="r">${formatNum(sh.tollOut)}</td><td class="r">${formatNum(sh.tollIn)}</td><td class="r">${formatNumOrDash(sh.tollTotal)}</td></tr>`;
        })
        .join('');
    })
    .join('');

  const t = table.totals;
  return `<figure><figcaption>${escapeHtml(table.captionLine1)}<br>${escapeHtml(table.captionLine2)}</figcaption><div class="s"><table><thead><tr><th rowspan="2">NO</th><th colspan="3">PERIODE WAKTU</th><th colspan="2">KENDARAAN MASUK DAN KELUAR</th><th rowspan="2">JUMLAH</th></tr><tr><th>HARI</th><th>TANGGAL</th><th>WAKTU (WIB)</th><th>KELUAR</th><th>MASUK</th></tr><tr><th class="n">1</th><th class="n">2</th><th class="n">3</th><th class="n">4</th><th class="n">5</th><th class="n">6</th><th class="n">7</th></tr></thead><tbody>${bodyRows}<tr><td colspan="4"><b>JUMLAH</b></td><td class="r"><b>${formatNumOrDash(t.tollOut)}</b></td><td class="r"><b>${formatNumOrDash(t.tollIn)}</b></td><td class="r"><b>${formatNumOrDash(t.tollTotal)}</b></td></tr></tbody></table></div></figure>`;
}

export function renderPoskoKoordinasiStandaloneHtml(
  model: KoordinasiReportModel,
  logos: {leftLogoSrc: string; rightLogoSrc: string}
): string {
  const {meta} = model;
  const bandaraSection =
    model.bandaraTables.length > 0
      ? `<h2>V. DATA BANDARA</h2>${model.bandaraTables.map(renderTableHtml).join('')}`
      : '';
  const footnoteHtml = meta.footnote ? `<p><i>${escapeHtml(meta.footnote)}</i></p>` : '';

  return `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(meta.documentTitle)}</title><style>*{box-sizing:border-box}body{margin:0;background:#e9ebee;color:#111;font:14px/1.45 Arial,Helvetica,sans-serif}
main{max-width:900px;margin:16px auto;background:#fff;padding:32px}
table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #222;padding:4px 5px;text-align:center;vertical-align:middle}
th{background:#eef1f5}th.n{font-size:9px;font-weight:400;padding:1px}td.r{text-align:right}
.kop td{font-size:16px;font-weight:700}.kop img{height:72px}.info td{text-align:left}.info{margin-top:-1px;font-size:14px}
h2{font-size:15px;text-decoration:underline;margin:28px 0 10px}figure{margin:0 0 20px;break-inside:avoid}figcaption{text-align:center;font-weight:700;margin-bottom:6px;font-size:13px}
.u{text-align:right;font-size:12px}.s{overflow-x:auto}
@media(max-width:600px){main{margin:0;padding:14px}.kop img{height:44px}.kop td{font-size:12px}}
@page{size:8.5in 13in;margin:12mm}@media print{body{background:#fff}main{margin:0;padding:0;max-width:none}.s{overflow:visible}th{-webkit-print-color-adjust:exact;print-color-adjust:exact}table{font-size:11px}}</style></head><body><main><table class="kop"><tr><td><img alt="Logo Perhubungan" src="${escapeHtml(logos.leftLogoSrc)}"></td><td>${escapeHtml(meta.titleLine1)}<br>${escapeHtml(meta.titleLine2)}<br>${escapeHtml(meta.titleLine3)}</td><td><img alt="Logo Provinsi Banten" src="${escapeHtml(logos.rightLogoSrc)}"></td></tr></table>
<table class="info"><tr><td width="30%">HARI/TANGGAL</td><td>${escapeHtml(meta.hariTanggalLabel)}</td></tr><tr><td>SHIFT</td><td>${escapeHtml(meta.shiftLabel)}</td></tr><tr><td>WAKTU</td><td>${escapeHtml(meta.waktuLabel)}</td></tr></table>
<p>${escapeHtml(meta.introText)}</p><h2>I. DATA ANGKUTAN PENYEBERANGAN</h2>${model.ferryPaxTables.map(renderTableHtml).join('')}${model.ferryVehTables.map(renderTableHtml).join('')}<h2>II. DATA TERMINAL</h2>${model.terminalTables.map(renderTableHtml).join('')}<h2>III. DATA STASIUN ANGKUTAN KERETA API</h2>${model.stasiunTables.map(renderTableHtml).join('')}<h2>IV. DATA PINTU TOL</h2><p>${escapeHtml(meta.tollIntroText)}</p>${model.tollTables.map(renderTableHtml).join('')}${bandaraSection}${footnoteHtml}</main></body></html>`;
}

export async function fetchAssetAsDataUrl(assetPath: string): Promise<string> {
  try {
    const res = await fetch(assetPath);
    if (!res.ok) return assetPath;
    const blob = await res.blob();
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        resolve(typeof reader.result === 'string' ? reader.result : assetPath);
      };
      reader.onerror = () => resolve(assetPath);
      reader.readAsDataURL(blob);
    });
  } catch {
    return assetPath;
  }
}
