import type {Operation, PassengerHubType, PassengerLog, ShiftScheduleConfig} from '../types/posko';
import {isShiftTwo} from './passengerExcelReports';

export interface VideoWallDateRowDef {
  isoDate: string;
  dayNum: string;
  dayName: string;
}

export interface VideoWallPeriodDef {
  id: 'period1' | 'period2';
  label: string;
  summaryLabel: string;
  dates: VideoWallDateRowDef[];
}

export type VideoWallCardVariant = 'terminal' | 'stasiun' | 'toll' | 'asdp';

export interface VideoWallCardDef {
  id: string;
  title: string;
  columnIndex: 0 | 1 | 2 | 3 | 4;
  accentColor: string;
  variant: VideoWallCardVariant;
  hubType: PassengerHubType;
  asdpMetric?: 'pax' | 'r2' | 'r4';
  matchAliases: string[];
  excludeAliases?: string[];
  /** Jika true, log dengan hubType 'Pelabuhan' yang tidak menyebut pelabuhan lain ikut masuk ke ASDP Merak–Bakauheni */
  matchAllByHubType?: boolean;
}

export const OFFICIAL_VIDEO_WALL_COLORS = {
  bg: '#090f1f',
  cardBg: '#111c36',
  cardBorder: '#2b3d66',
  rowBorder: '#263656',
  colBorder: '#1d2b49',
  headYear: '#172440',
  headTgl: '#1b2a4a',
  headGroupPrimary: '#22345a',
  headGroupSecondary: '#2a3f6b',
  summaryBg: '#1f3158',
  gold: '#ffd45c',
  subtitle: '#9fb3d9',
  bodyText: '#dbe4f8',
  headText: '#e8eefc',
  bannerText: '#08111f',
  terminalBanner: '#4ea1ff',
  stasiunBanner: '#ff9f45',
  tollBanner: '#3ddc97',
  asdpBanner: '#38d6e8',
} as const;

export const OFFICIAL_NATARU_PERIODS: VideoWallPeriodDef[] = [
  {
    id: 'period1',
    label: 'Arus Natal',
    summaryLabel: 'JUMLAH',
    dates: [
      {isoDate: '2026-12-24', dayNum: '24', dayName: 'KAMIS'},
      {isoDate: '2026-12-25', dayNum: '25', dayName: 'JUMAT'},
      {isoDate: '2026-12-26', dayNum: '26', dayName: 'SABTU'},
      {isoDate: '2026-12-27', dayNum: '27', dayName: 'MINGGU'},
    ],
  },
  {
    id: 'period2',
    label: 'Arus Tahun Baru',
    summaryLabel: 'JUMLAH',
    dates: [
      {isoDate: '2026-12-31', dayNum: '31', dayName: 'KAMIS'},
      {isoDate: '2027-01-01', dayNum: '1', dayName: 'JUMAT'},
      {isoDate: '2027-01-02', dayNum: '2', dayName: 'SABTU'},
      {isoDate: '2027-01-03', dayNum: '3', dayName: 'MINGGU'},
      {isoDate: '2027-01-04', dayNum: '4', dayName: 'SENIN'},
    ],
  },
];

export const OFFICIAL_VIDEO_WALL_CARDS: VideoWallCardDef[] = [
  // Kolom 1 — Terminal Bus (1/2)
  {
    id: 'terminal-pakupatan',
    title: 'TERMINAL PAKUPATAN KAB. SERANG',
    columnIndex: 0,
    accentColor: OFFICIAL_VIDEO_WALL_COLORS.terminalBanner,
    variant: 'terminal',
    hubType: 'Terminal',
    matchAliases: ['terminal pakupatan', 'pakupatan'],
  },
  {
    id: 'terminal-kadu-banen',
    title: 'TERMINAL KADU BANEN KAB. PANDEGLANG',
    columnIndex: 0,
    accentColor: OFFICIAL_VIDEO_WALL_COLORS.terminalBanner,
    variant: 'terminal',
    hubType: 'Terminal',
    matchAliases: ['terminal kadu banen', 'terminal kadubanen', 'kadu banen', 'kadubanen'],
  },
  {
    id: 'terminal-kadu-agung',
    title: 'TERMINAL KADU AGUNG KAB. LEBAK',
    columnIndex: 0,
    accentColor: OFFICIAL_VIDEO_WALL_COLORS.terminalBanner,
    variant: 'terminal',
    hubType: 'Terminal',
    matchAliases: ['terminal kadu agung', 'terminal kaduagung', 'kadu agung', 'kaduagung'],
  },

  // Kolom 2 — Terminal Bus (2/2)
  {
    id: 'terminal-poris-plawad',
    title: 'TERMINAL PORIS PLAWAD KOTA TANGERANG',
    columnIndex: 1,
    accentColor: OFFICIAL_VIDEO_WALL_COLORS.terminalBanner,
    variant: 'terminal',
    hubType: 'Terminal',
    matchAliases: ['terminal poris plawad', 'terminal poris', 'poris plawad', 'poris'],
  },
  {
    id: 'terminal-labuan',
    title: 'TERMINAL LABUAN KAB. PANDEGLANG',
    columnIndex: 1,
    accentColor: OFFICIAL_VIDEO_WALL_COLORS.terminalBanner,
    variant: 'terminal',
    hubType: 'Terminal',
    matchAliases: ['terminal labuan', 'labuan'],
  },
  {
    id: 'terminal-terpadu-merak',
    title: 'TERMINAL TERPADU MERAK KOTA CILEGON',
    columnIndex: 1,
    accentColor: OFFICIAL_VIDEO_WALL_COLORS.terminalBanner,
    variant: 'terminal',
    hubType: 'Terminal',
    matchAliases: ['terminal terpadu merak', 'terminal merak', 'tt merak', 'terpadu merak'],
  },

  // Kolom 3 — Stasiun Kereta Api
  {
    id: 'stasiun-merak',
    title: 'STASIUN MERAK KOTA CILEGON',
    columnIndex: 2,
    accentColor: OFFICIAL_VIDEO_WALL_COLORS.stasiunBanner,
    variant: 'stasiun',
    hubType: 'Stasiun',
    matchAliases: ['stasiun merak', 'ka merak', 'sta merak', 'merak'],
  },
  {
    id: 'stasiun-serang',
    title: 'STASIUN SERANG KOTA SERANG',
    columnIndex: 2,
    accentColor: OFFICIAL_VIDEO_WALL_COLORS.stasiunBanner,
    variant: 'stasiun',
    hubType: 'Stasiun',
    matchAliases: ['stasiun serang', 'ka serang', 'sta serang', 'serang'],
  },
  {
    id: 'stasiun-rangkasbitung',
    title: 'STASIUN RANGKASBITUNG KAB. LEBAK',
    columnIndex: 2,
    accentColor: OFFICIAL_VIDEO_WALL_COLORS.stasiunBanner,
    variant: 'stasiun',
    hubType: 'Stasiun',
    matchAliases: [
      'stasiun rangkasbitung',
      'stasiun rangkas',
      'sta rangkasbitung',
      'rangkasbitung',
      'rangkas',
    ],
  },

  // Kolom 4 — Jalan Tol Jakarta – Merak
  {
    id: 'toll-cikupa',
    title: 'GERBANG TOL CIKUPA',
    columnIndex: 3,
    accentColor: OFFICIAL_VIDEO_WALL_COLORS.tollBanner,
    variant: 'toll',
    hubType: 'Toll',
    matchAliases: ['gerbang tol cikupa', 'tol gate cikupa', 'gt cikupa', 'cikupa'],
  },
  {
    id: 'toll-serang-timur',
    title: 'GERBANG TOL SERANG TIMUR',
    columnIndex: 3,
    accentColor: OFFICIAL_VIDEO_WALL_COLORS.tollBanner,
    variant: 'toll',
    hubType: 'Toll',
    matchAliases: [
      'gerbang tol serang timur',
      'tol gate serang timur',
      'gt serang timur',
      'serang timur',
      'tol gate serang',
      'gt serang',
    ],
    excludeAliases: ['serang barat'],
  },
  {
    id: 'toll-merak',
    title: 'GERBANG TOL MERAK',
    columnIndex: 3,
    accentColor: OFFICIAL_VIDEO_WALL_COLORS.tollBanner,
    variant: 'toll',
    hubType: 'Toll',
    matchAliases: ['gerbang tol merak', 'tol gate merak', 'gt merak', 'tol merak', 'merak'],
  },

  // Kolom 5 — Penyeberangan (ASDP Merak – Bakauheni)
  {
    id: 'asdp-pax',
    title: 'PEJALAN KAKI DAN DALAM KENDARAAN',
    columnIndex: 4,
    accentColor: OFFICIAL_VIDEO_WALL_COLORS.asdpBanner,
    variant: 'asdp',
    hubType: 'Pelabuhan',
    asdpMetric: 'pax',
    matchAliases: ['pelabuhan penyeberangan merak', 'pelabuhan merak', 'asdp', 'merak', 'bakauheni'],
    excludeAliases: ['karangantu'],
    matchAllByHubType: true,
  },
  {
    id: 'asdp-r2',
    title: 'KENDARAAN RODA >=2',
    columnIndex: 4,
    accentColor: OFFICIAL_VIDEO_WALL_COLORS.asdpBanner,
    variant: 'asdp',
    hubType: 'Pelabuhan',
    asdpMetric: 'r2',
    matchAliases: ['pelabuhan penyeberangan merak', 'pelabuhan merak', 'asdp', 'merak', 'bakauheni'],
    excludeAliases: ['karangantu'],
    matchAllByHubType: true,
  },
  {
    id: 'asdp-r4',
    title: 'KENDARAAN RODA >=4',
    columnIndex: 4,
    accentColor: OFFICIAL_VIDEO_WALL_COLORS.asdpBanner,
    variant: 'asdp',
    hubType: 'Pelabuhan',
    asdpMetric: 'r4',
    matchAliases: ['pelabuhan penyeberangan merak', 'pelabuhan merak', 'asdp', 'merak', 'bakauheni'],
    excludeAliases: ['karangantu'],
    matchAllByHubType: true,
  },
];

export interface VideoWallRowComputed {
  kind: 'day' | 'subtotal' | 'total';
  key: string;
  isoDate?: string;
  dayNum: string;
  dayName: string;
  label?: string;
  /** Panjang: terminal/stasiun = 13, toll = 7, asdp = 8 */
  cells: Array<number | null>;
  hasData: boolean;
  reporters: string[];
  notes: string[];
}

export interface VideoWallCardComputed {
  card: VideoWallCardDef;
  rows: VideoWallRowComputed[];
  matchedLogCount: number;
  hasAnyData: boolean;
}

export interface OfficialVideoWallComputed {
  titleMain: string;
  titleAccent: string;
  dateRangeLabel: string;
  yearLabel: string;
  cards: VideoWallCardComputed[];
  columns: VideoWallCardComputed[][];
  matchedLogCount: number;
  outsideScheduleLogCount: number;
  totalOperationLogCount: number;
  activeCardCount: number;
  totalCardCount: number;
  lastUpdatedAt: Date | null;
}

function normalizeText(value: string | undefined | null): string {
  return (value || '')
    .toLowerCase()
    .replace(/[.,–—\-_/()]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTimestamp(log: PassengerLog): Date | null {
  const ts = log.updatedAt || log.createdAt;
  if (!ts) return null;
  if (typeof (ts as {toDate?: () => Date}).toDate === 'function') {
    return (ts as {toDate: () => Date}).toDate();
  }
  if (typeof (ts as {toMillis?: () => number}).toMillis === 'function') {
    return new Date((ts as {toMillis: () => number}).toMillis());
  }
  if (ts instanceof Date) return ts;
  if (typeof ts === 'number') return new Date(ts);
  return null;
}

function resolveShiftTwo(shiftLabel: string, shiftConfig?: ShiftScheduleConfig | null): boolean {
  const raw = (shiftLabel || '').trim().toLowerCase();
  if (shiftConfig?.shift2Name && raw === shiftConfig.shift2Name.trim().toLowerCase()) {
    return true;
  }
  if (shiftConfig?.shift1Name && raw === shiftConfig.shift1Name.trim().toLowerCase()) {
    return false;
  }
  if (/20[.:]00|21[.:]00/.test(raw) && /^shift\s*2|^shift\s*ii|^malam/i.test(raw)) {
    return true;
  }
  return isShiftTwo(shiftLabel);
}

function matchesCard(log: PassengerLog, card: VideoWallCardDef): boolean {
  if (log.hubType !== card.hubType) return false;

  const hubNorm = normalizeText(log.hubName);
  const poskoNorm = normalizeText(log.poskoName);
  const combined = `${hubNorm} ${poskoNorm}`.trim();

  if (card.excludeAliases && card.excludeAliases.length > 0) {
    for (const ex of card.excludeAliases) {
      const exNorm = normalizeText(ex);
      if (exNorm && combined.includes(exNorm)) {
        return false;
      }
    }
  }

  for (const alias of card.matchAliases) {
    const a = normalizeText(alias);
    if (a && (hubNorm === a || hubNorm.includes(a))) {
      return true;
    }
  }

  for (const alias of card.matchAliases) {
    const a = normalizeText(alias);
    if (a && (poskoNorm === a || poskoNorm.includes(a))) {
      return true;
    }
  }

  if (card.matchAllByHubType) {
    return true;
  }

  return false;
}

function resolveVehicleCounts(log: PassengerLog): {
  vehIn: number;
  vehOut: number;
  r2: number;
  r4: number;
} {
  const hasExplicitVeh = log.vehiclesIn !== undefined || log.vehiclesOut !== undefined;
  const vehIn = hasExplicitVeh
    ? Math.max(0, Number(log.vehiclesIn ?? 0))
    : Math.max(0, Number(log.vehicleCount || 0));
  const vehOut = hasExplicitVeh ? Math.max(0, Number(log.vehiclesOut ?? 0)) : 0;

  const hasExplicitAsdp = log.asdpRoda2 !== undefined || log.asdpRoda4 !== undefined;
  const r2 = Math.max(0, Number(log.asdpRoda2 ?? 0));
  const r4 = hasExplicitAsdp
    ? Math.max(0, Number(log.asdpRoda4 ?? 0))
    : Math.max(0, Number(log.vehicleCount || 0));

  return {vehIn, vehOut, r2, r4};
}

/**
 * Menentukan arah penyeberangan ASDP dari nama lokasi/posko/catatan.
 * Default: Merak – Bakauheni (sesuai pencatatan Posko ASDP Dishub Banten).
 */
export function resolveAsdpDirection(log: PassengerLog): 'merak_bakauheni' | 'bakauheni_merak' {
  const raw = `${log.hubName || ''} ${log.poskoName || ''} ${log.notes || ''}`.toLowerCase();
  if (
    /bakauheni\s*(?:→|->|–|—|-|ke|to|menuju)\s*merak/.test(raw) ||
    /\bbkh\s*(?:→|->|–|—|-)\s*mrk\b/.test(raw) ||
    /dari\s+bakauheni|arah\s+merak/.test(raw)
  ) {
    return 'bakauheni_merak';
  }
  return 'merak_bakauheni';
}

/**
 * Mengekstrak jumlah trip kapal dari kolom catatan bila petugas menuliskannya
 * (mis. "Trip: 24" atau "24 trip"). Mengembalikan null bila tidak dicatat.
 */
export function extractAsdpTripCount(notes: string | undefined | null): number | null {
  if (!notes) return null;
  const m1 = notes.match(/(?:jml\s*trip|jumlah\s*trip|trip|voyage)\s*[:=\-]?\s*(\d+)/i);
  if (m1) {
    const val = Number(m1[1]);
    return Number.isFinite(val) && val >= 0 ? Math.round(val) : null;
  }
  const m2 = notes.match(/(\d+)\s*trip\b/i);
  if (m2) {
    const val = Number(m2[1]);
    return Number.isFinite(val) && val >= 0 ? Math.round(val) : null;
  }
  return null;
}

export function formatVideoWallNumber(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '';
  return Math.round(val).toLocaleString('id-ID');
}

function sumNullable(values: Array<number | null>): number | null {
  let hasAny = false;
  let total = 0;
  for (const v of values) {
    if (v !== null && Number.isFinite(v)) {
      total += v;
      hasAny = true;
    }
  }
  return hasAny ? total : null;
}

function sumColumns(rows: VideoWallRowComputed[], colCount: number): Array<number | null> {
  return Array.from({length: colCount}, (_, idx) =>
    sumNullable(rows.map((r) => r.cells[idx] ?? null))
  );
}

interface DayBucket {
  hasS1: boolean;
  hasS2: boolean;
  s1VehIn: number;
  s2VehIn: number;
  s1VehOut: number;
  s2VehOut: number;
  s1Arr: number;
  s2Arr: number;
  s1Dep: number;
  s2Dep: number;
  // ASDP split per arah
  hasMbS1: boolean;
  hasMbS2: boolean;
  hasBmS1: boolean;
  hasBmS2: boolean;
  mbS1Trip: number | null;
  mbS2Trip: number | null;
  bmS1Trip: number | null;
  bmS2Trip: number | null;
  mbS1Val: number;
  mbS2Val: number;
  bmS1Val: number;
  bmS2Val: number;
  reporters: Set<string>;
  notes: Set<string>;
}

function createEmptyBucket(): DayBucket {
  return {
    hasS1: false,
    hasS2: false,
    s1VehIn: 0,
    s2VehIn: 0,
    s1VehOut: 0,
    s2VehOut: 0,
    s1Arr: 0,
    s2Arr: 0,
    s1Dep: 0,
    s2Dep: 0,
    hasMbS1: false,
    hasMbS2: false,
    hasBmS1: false,
    hasBmS2: false,
    mbS1Trip: null,
    mbS2Trip: null,
    bmS1Trip: null,
    bmS2Trip: null,
    mbS1Val: 0,
    mbS2Val: 0,
    bmS1Val: 0,
    bmS2Val: 0,
    reporters: new Set<string>(),
    notes: new Set<string>(),
  };
}

function buildCardRows(
  card: VideoWallCardDef,
  logs: PassengerLog[],
  periods: VideoWallPeriodDef[],
  shiftConfig?: ShiftScheduleConfig | null
): {rows: VideoWallRowComputed[]; matchedCount: number; outsideCount: number} {
  const scheduledDates = new Set<string>();
  for (const p of periods) {
    for (const d of p.dates) scheduledDates.add(d.isoDate);
  }

  const byDate = new Map<string, DayBucket>();
  let matchedCount = 0;
  let outsideCount = 0;

  for (const log of logs) {
    if (!matchesCard(log, card)) continue;
    if (!scheduledDates.has(log.logDate)) {
      outsideCount += 1;
      continue;
    }
    matchedCount += 1;

    let bucket = byDate.get(log.logDate);
    if (!bucket) {
      bucket = createEmptyBucket();
      byDate.set(log.logDate, bucket);
    }

    const isS2 = resolveShiftTwo(log.shift, shiftConfig);
    const {vehIn, vehOut, r2, r4} = resolveVehicleCounts(log);
    const arr = Math.max(0, Number(log.arrivals || 0));
    const dep = Math.max(0, Number(log.departures || 0));

    if (log.reporterName?.trim()) bucket.reporters.add(log.reporterName.trim());
    if (log.notes?.trim()) bucket.notes.add(log.notes.trim());

    if (card.variant === 'asdp') {
      const dir = resolveAsdpDirection(log);
      const trip = extractAsdpTripCount(log.notes);
      const metricVal =
        card.asdpMetric === 'r2'
          ? r2
          : card.asdpMetric === 'r4'
            ? r4
            : Math.max(0, Number(log.totalPassengers || 0) || arr + dep);

      if (dir === 'merak_bakauheni') {
        if (isS2) {
          bucket.hasMbS2 = true;
          bucket.mbS2Val += metricVal;
          if (trip !== null) bucket.mbS2Trip = (bucket.mbS2Trip ?? 0) + trip;
        } else {
          bucket.hasMbS1 = true;
          bucket.mbS1Val += metricVal;
          if (trip !== null) bucket.mbS1Trip = (bucket.mbS1Trip ?? 0) + trip;
        }
      } else {
        if (isS2) {
          bucket.hasBmS2 = true;
          bucket.bmS2Val += metricVal;
          if (trip !== null) bucket.bmS2Trip = (bucket.bmS2Trip ?? 0) + trip;
        } else {
          bucket.hasBmS1 = true;
          bucket.bmS1Val += metricVal;
          if (trip !== null) bucket.bmS1Trip = (bucket.bmS1Trip ?? 0) + trip;
        }
      }
    } else if (isS2) {
      bucket.hasS2 = true;
      bucket.s2VehIn += vehIn;
      bucket.s2VehOut += vehOut;
      bucket.s2Arr += arr;
      bucket.s2Dep += dep;
    } else {
      bucket.hasS1 = true;
      bucket.s1VehIn += vehIn;
      bucket.s1VehOut += vehOut;
      bucket.s1Arr += arr;
      bucket.s1Dep += dep;
    }
  }

  const colCount =
    card.variant === 'terminal' || card.variant === 'stasiun'
      ? 13
      : card.variant === 'toll'
        ? 7
        : 8;

  const mapDayRow = (d: VideoWallDateRowDef): VideoWallRowComputed => {
    const b = byDate.get(d.isoDate);
    if (!b) {
      return {
        kind: 'day',
        key: `${card.id}-${d.isoDate}`,
        isoDate: d.isoDate,
        dayNum: d.dayNum,
        dayName: d.dayName,
        cells: new Array<number | null>(colCount).fill(null),
        hasData: false,
        reporters: [],
        notes: [],
      };
    }

    let cells: Array<number | null>;
    if (card.variant === 'terminal' || card.variant === 'stasiun') {
      const kDtgS1 = b.hasS1 ? b.s1VehIn : null;
      const kDtgS2 = b.hasS2 ? b.s2VehIn : null;
      const kDtgJml = sumNullable([kDtgS1, kDtgS2]);

      const kBrktS1 = b.hasS1 ? b.s1VehOut : null;
      const kBrktS2 = b.hasS2 ? b.s2VehOut : null;
      const kBrktJml = sumNullable([kBrktS1, kBrktS2]);

      const pTurunS1 = b.hasS1 ? b.s1Arr : null;
      const pTurunS2 = b.hasS2 ? b.s2Arr : null;
      const pTurunJml = sumNullable([pTurunS1, pTurunS2]);

      const pNaikS1 = b.hasS1 ? b.s1Dep : null;
      const pNaikS2 = b.hasS2 ? b.s2Dep : null;
      const pNaikJml = sumNullable([pNaikS1, pNaikS2]);

      // Kolom JML TOTAL pada template resmi menampilkan total penumpang (Turun + Naik)
      const jmlTotal = sumNullable([pTurunJml, pNaikJml]);

      cells = [
        kDtgS1,
        kDtgS2,
        kDtgJml,
        kBrktS1,
        kBrktS2,
        kBrktJml,
        pTurunS1,
        pTurunS2,
        pTurunJml,
        pNaikS1,
        pNaikS2,
        pNaikJml,
        jmlTotal,
      ];
    } else if (card.variant === 'toll') {
      // Sesuai PassengerModal: arrivals = Kendaraan Keluar (arah Merak), departures = Kendaraan Masuk (arah Jakarta)
      const s1Merak = b.hasS1 ? b.s1Arr : null;
      const s1Jakarta = b.hasS1 ? b.s1Dep : null;
      const s1Jml = sumNullable([s1Merak, s1Jakarta]);

      const s2Merak = b.hasS2 ? b.s2Arr : null;
      const s2Jakarta = b.hasS2 ? b.s2Dep : null;
      const s2Jml = sumNullable([s2Merak, s2Jakarta]);

      const jmlTotal = sumNullable([s1Jml, s2Jml]);

      cells = [s1Merak, s1Jakarta, s1Jml, s2Merak, s2Jakarta, s2Jml, jmlTotal];
    } else {
      const mbS1Trip = b.hasMbS1 ? b.mbS1Trip : null;
      const mbS1Val = b.hasMbS1 ? b.mbS1Val : null;
      const mbS2Trip = b.hasMbS2 ? b.mbS2Trip : null;
      const mbS2Val = b.hasMbS2 ? b.mbS2Val : null;
      const bmS1Trip = b.hasBmS1 ? b.bmS1Trip : null;
      const bmS1Val = b.hasBmS1 ? b.bmS1Val : null;
      const bmS2Trip = b.hasBmS2 ? b.bmS2Trip : null;
      const bmS2Val = b.hasBmS2 ? b.bmS2Val : null;

      cells = [mbS1Trip, mbS1Val, mbS2Trip, mbS2Val, bmS1Trip, bmS1Val, bmS2Trip, bmS2Val];
    }

    return {
      kind: 'day',
      key: `${card.id}-${d.isoDate}`,
      isoDate: d.isoDate,
      dayNum: d.dayNum,
      dayName: d.dayName,
      cells,
      hasData: true,
      reporters: Array.from(b.reporters),
      notes: Array.from(b.notes),
    };
  };

  const rows: VideoWallRowComputed[] = [];
  const allDayRows: VideoWallRowComputed[] = [];

  for (const period of periods) {
    const periodDayRows = period.dates.map(mapDayRow);
    rows.push(...periodDayRows);
    allDayRows.push(...periodDayRows);

    const subtotalCells = sumColumns(periodDayRows, colCount);
    rows.push({
      kind: 'subtotal',
      key: `${card.id}-${period.id}-subtotal`,
      dayNum: '',
      dayName: '',
      label: period.summaryLabel,
      cells: subtotalCells,
      hasData: subtotalCells.some((c) => c !== null),
      reporters: [],
      notes: [],
    });
  }

  const totalCells = sumColumns(allDayRows, colCount);
  rows.push({
    kind: 'total',
    key: `${card.id}-grand-total`,
    dayNum: '',
    dayName: '',
    label: 'JUMLAH TOTAL',
    cells: totalCells,
    hasData: totalCells.some((c) => c !== null),
    reporters: [],
    notes: [],
  });

  return {rows, matchedCount, outsideCount};
}

export function computeOfficialVideoWallData(params: {
  logs: PassengerLog[];
  operation?: Operation | null;
  shiftConfig?: ShiftScheduleConfig | null;
}): OfficialVideoWallComputed {
  const {logs, operation, shiftConfig} = params;

  const scopedLogs = operation?.id
    ? logs.filter((l) => l.operationId === operation.id)
    : logs;

  let lastUpdatedAt: Date | null = null;
  for (const log of scopedLogs) {
    const ts = extractTimestamp(log);
    if (ts && (!lastUpdatedAt || ts.getTime() > lastUpdatedAt.getTime())) {
      lastUpdatedAt = ts;
    }
  }

  const scheduledDates = new Set<string>();
  for (const p of OFFICIAL_NATARU_PERIODS) {
    for (const d of p.dates) scheduledDates.add(d.isoDate);
  }

  let matchedLogCount = 0;
  let outsideScheduleLogCount = 0;
  const matchedIds = new Set<string>();
  const outsideIds = new Set<string>();

  const cardLogsMap = new Map<string, PassengerLog[]>();
  for (const card of OFFICIAL_VIDEO_WALL_CARDS) {
    cardLogsMap.set(card.id, []);
  }

  for (const log of scopedLogs) {
    if (log.hubType === 'Pelabuhan') {
      // ASDP splits the same Pelabuhan log across the 3 metric tables (pax, r2, r4)
      for (const card of OFFICIAL_VIDEO_WALL_CARDS) {
        if (card.variant === 'asdp' && matchesCard(log, card)) {
          cardLogsMap.get(card.id)?.push(log);
        }
      }
      continue;
    }

    // For Terminal, Stasiun, Toll: assign to single best matching card (hubName match wins over poskoName match)
    const candidates = OFFICIAL_VIDEO_WALL_CARDS.filter(
      (c) => c.hubType === log.hubType && matchesCard(log, c)
    );
    if (candidates.length === 0) continue;
    const hubNorm = normalizeText(log.hubName);
    const hubMatch = candidates.find((c) =>
      c.matchAliases.some((al) => {
        const a = normalizeText(al);
        return Boolean(a && (hubNorm === a || hubNorm.includes(a)));
      })
    );
    const winner = hubMatch || candidates[0];
    cardLogsMap.get(winner.id)?.push(log);
  }

  const cards: VideoWallCardComputed[] = OFFICIAL_VIDEO_WALL_CARDS.map((card) => {
    const assignedLogs = cardLogsMap.get(card.id) || [];
    const {rows, matchedCount} = buildCardRows(
      card,
      assignedLogs,
      OFFICIAL_NATARU_PERIODS,
      shiftConfig
    );
    for (const log of assignedLogs) {
      if (scheduledDates.has(log.logDate)) {
        matchedIds.add(log.id);
      } else {
        outsideIds.add(log.id);
      }
    }
    return {
      card,
      rows,
      matchedLogCount: matchedCount,
      hasAnyData: rows.some((r) => r.kind === 'day' && r.hasData),
    };
  });

  matchedLogCount = matchedIds.size;
  outsideScheduleLogCount = outsideIds.size;

  const columns: VideoWallCardComputed[][] = [[], [], [], [], []];
  for (const c of cards) {
    columns[c.card.columnIndex].push(c);
  }

  const activeCardCount = cards.filter((c) => c.hasAnyData).length;

  return {
    titleMain: 'DATA POS ANGKUTAN',
    titleAccent: 'NATAL 2026 & TAHUN BARU 2027',
    dateRangeLabel: '24 Des 2026 – 4 Jan 2027',
    yearLabel: '2026 / 2027',
    cards,
    columns,
    matchedLogCount,
    outsideScheduleLogCount,
    totalOperationLogCount: scopedLogs.length,
    activeCardCount,
    totalCardCount: cards.length,
    lastUpdatedAt,
  };
}
