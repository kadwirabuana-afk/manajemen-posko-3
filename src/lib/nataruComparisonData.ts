import {BANTEN_POSKO_PRESETS} from './bantenPoskoPresets';
import {isShiftTwo} from './passengerExcelReports';
import {getOperationEffectiveDates, getTodayDateString} from './validation';
import type {Operation, PassengerHubType, PassengerLog, Posko} from '../types/posko';

export type NataruGroupId = 'Terminal' | 'Stasiun' | 'Gerbang Tol' | 'ASDP';
export type NataruPeriodFilter = 'total' | 'natal' | 'tahun_baru';
export type NataruMetricFamily = 'semua' | 'penumpang' | 'kendaraan';
export type NataruDirectionFilter = 'jumlah' | 'masuk' | 'keluar';

export interface NataruDayDef {
  dayIndex: number;
  dayNumber: number;
  shortLabel: string;
  dayName: string;
  date2025Iso: string;
  date2026Iso: string;
  mmDd: string;
  period: 'natal' | 'tahun_baru';
}

export const NATARU_DAYS: readonly NataruDayDef[] = [
  {
    dayIndex: 0,
    dayNumber: 1,
    shortLabel: '24 Des',
    dayName: 'Rabu',
    date2025Iso: '2025-12-24',
    date2026Iso: '2026-12-24',
    mmDd: '12-24',
    period: 'natal',
  },
  {
    dayIndex: 1,
    dayNumber: 2,
    shortLabel: '25 Des',
    dayName: 'Kamis',
    date2025Iso: '2025-12-25',
    date2026Iso: '2026-12-25',
    mmDd: '12-25',
    period: 'natal',
  },
  {
    dayIndex: 2,
    dayNumber: 3,
    shortLabel: '26 Des',
    dayName: "Jum'at",
    date2025Iso: '2025-12-26',
    date2026Iso: '2026-12-26',
    mmDd: '12-26',
    period: 'natal',
  },
  {
    dayIndex: 3,
    dayNumber: 4,
    shortLabel: '27 Des',
    dayName: 'Sabtu',
    date2025Iso: '2025-12-27',
    date2026Iso: '2026-12-27',
    mmDd: '12-27',
    period: 'natal',
  },
  {
    dayIndex: 4,
    dayNumber: 5,
    shortLabel: '28 Des',
    dayName: 'Minggu',
    date2025Iso: '2025-12-28',
    date2026Iso: '2026-12-28',
    mmDd: '12-28',
    period: 'tahun_baru',
  },
  {
    dayIndex: 5,
    dayNumber: 6,
    shortLabel: '29 Des',
    dayName: 'Senin',
    date2025Iso: '2025-12-29',
    date2026Iso: '2026-12-29',
    mmDd: '12-29',
    period: 'tahun_baru',
  },
  {
    dayIndex: 6,
    dayNumber: 7,
    shortLabel: '30 Des',
    dayName: 'Selasa',
    date2025Iso: '2025-12-30',
    date2026Iso: '2026-12-30',
    mmDd: '12-30',
    period: 'tahun_baru',
  },
  {
    dayIndex: 7,
    dayNumber: 8,
    shortLabel: '31 Des',
    dayName: 'Rabu',
    date2025Iso: '2025-12-31',
    date2026Iso: '2026-12-31',
    mmDd: '12-31',
    period: 'tahun_baru',
  },
  {
    dayIndex: 8,
    dayNumber: 9,
    shortLabel: '01 Jan',
    dayName: 'Kamis',
    date2025Iso: '2026-01-01',
    date2026Iso: '2027-01-01',
    mmDd: '01-01',
    period: 'tahun_baru',
  },
] as const;

export interface NataruNodeMeta {
  id: string;
  group: NataruGroupId;
  name2025: string;
  shortName: string;
  mapPresetCode: string | null;
  mapPresetName: string | null;
  appHubType: PassengerHubType;
  aliases: readonly string[];
  asdpMetric?: 'pax' | 'r2' | 'r4';
  matchStatus: 'exact' | 'alias' | 'pending_map';
  mismatchNote: string | null;
}

export const NATARU_NODES: readonly NataruNodeMeta[] = [
  // I. Terminal Bus (6)
  {
    id: 'trm-pakupatan',
    group: 'Terminal',
    name2025: 'Terminal Pakupatan Kota Serang',
    shortName: 'Trm. Pakupatan',
    mapPresetCode: 'TRM-02',
    mapPresetName: 'Terminal Pakupatan',
    appHubType: 'Terminal',
    aliases: ['Terminal Pakupatan Kota Serang', 'Terminal Pakupatan', 'Pakupatan'],
    matchStatus: 'alias',
    mismatchNote:
      'Nama DATA 2025 menyertakan "Kota Serang", sedangkan pin peta memakai "Terminal Pakupatan" (TRM-02).',
  },
  {
    id: 'trm-poris',
    group: 'Terminal',
    name2025: 'Terminal Poris Plawad Kota Tangerang',
    shortName: 'Trm. Poris Plawad',
    mapPresetCode: 'TRM-05',
    mapPresetName: 'Terminal Poris Plawad',
    appHubType: 'Terminal',
    aliases: ['Terminal Poris Plawad Kota Tangerang', 'Terminal Poris Plawad', 'Poris Plawad'],
    matchStatus: 'alias',
    mismatchNote:
      'Nama DATA 2025 menyertakan "Kota Tangerang", sedangkan pin peta memakai "Terminal Poris Plawad" (TRM-05).',
  },
  {
    id: 'trm-kaduagung',
    group: 'Terminal',
    name2025: 'Terminal Kadu Agung Kab, Lebak',
    shortName: 'Trm. Kaduagung',
    mapPresetCode: 'TRM-04',
    mapPresetName: 'Terminal Kaduagung',
    appHubType: 'Terminal',
    aliases: [
      'Terminal Kadu Agung Kab, Lebak',
      'Terminal Kaduagung Kab. Lebak',
      'Terminal Kaduagung',
      'Terminal Kadu Agung',
      'Kaduagung',
      'Kadu Agung',
    ],
    matchStatus: 'alias',
    mismatchNote:
      'Penulisan berbeda spasi & wilayah: "Terminal Kadu Agung Kab, Lebak" vs pin peta "Terminal Kaduagung" (TRM-04).',
  },
  {
    id: 'trm-merak',
    group: 'Terminal',
    name2025: 'Terminal Terpadu Merak Cilegon',
    shortName: 'Trm. Terpadu Merak',
    mapPresetCode: 'TRM-01',
    mapPresetName: 'Terminal Terpadu Merak',
    appHubType: 'Terminal',
    aliases: ['Terminal Terpadu Merak Cilegon', 'Terminal Terpadu Merak', 'Terpadu Merak'],
    matchStatus: 'alias',
    mismatchNote:
      'Nama DATA 2025 menyertakan "Cilegon", sedangkan pin peta memakai "Terminal Terpadu Merak" (TRM-01).',
  },
  {
    id: 'trm-labuan',
    group: 'Terminal',
    name2025: 'Terminal Labuan Kab. Pandeglang',
    shortName: 'Trm. Labuan',
    mapPresetCode: 'TRM-03',
    mapPresetName: 'Terminal Labuan',
    appHubType: 'Terminal',
    aliases: ['Terminal Labuan Kab. Pandeglang', 'Terminal Labuan', 'Labuan'],
    matchStatus: 'alias',
    mismatchNote:
      'Nama DATA 2025 menyertakan "Kab. Pandeglang", sedangkan pin peta memakai "Terminal Labuan" (TRM-03).',
  },
  {
    id: 'trm-kadubanen',
    group: 'Terminal',
    name2025: 'Terminal Kadubanen, Kabupaten Pandeglang',
    shortName: 'Trm. Kadubanen',
    mapPresetCode: null,
    mapPresetName: 'Terminal Kadubanen',
    appHubType: 'Terminal',
    aliases: [
      'Terminal Kadubanen, Kabupaten Pandeglang',
      'Terminal Kadubanen Pandeglang',
      'Terminal Kadubanen',
      'Kadubanen',
    ],
    matchStatus: 'pending_map',
    mismatchNote:
      'Belum memiliki pin TRM aktif di peta (masuk daftar BANTEN_POSKO_PENDING_COORDS; di daftar pending tertulis "Kabupaten Tangerang", seharusnya Pandeglang).',
  },

  // II. Stasiun Kereta Api (3)
  {
    id: 'sts-rangkasbitung',
    group: 'Stasiun',
    name2025: 'Stasiun Rangkasbitung',
    shortName: 'St. Rangkasbitung',
    mapPresetCode: 'STS-03',
    mapPresetName: 'Stasiun Rangkasbitung',
    appHubType: 'Stasiun',
    aliases: ['Stasiun Rangkasbitung', 'Rangkasbitung'],
    matchStatus: 'exact',
    mismatchNote: null,
  },
  {
    id: 'sts-serang',
    group: 'Stasiun',
    name2025: 'Stasiun Serang',
    shortName: 'St. Serang',
    mapPresetCode: 'STS-02',
    mapPresetName: 'Stasiun Serang',
    appHubType: 'Stasiun',
    aliases: ['Stasiun Serang', 'Serang'],
    matchStatus: 'exact',
    mismatchNote: null,
  },
  {
    id: 'sts-merak',
    group: 'Stasiun',
    name2025: 'Stasiun Merak',
    shortName: 'St. Merak',
    mapPresetCode: 'STS-01',
    mapPresetName: 'Stasiun Merak',
    appHubType: 'Stasiun',
    aliases: ['Stasiun Merak'],
    matchStatus: 'exact',
    mismatchNote: null,
  },

  // III. Gerbang Tol Jakarta-Merak (3)
  {
    id: 'tol-cikupa',
    group: 'Gerbang Tol',
    name2025: 'Gerbang Tol Cikupa',
    shortName: 'GT Cikupa',
    mapPresetCode: 'TOL-03',
    mapPresetName: 'Tol Gate Cikupa',
    appHubType: 'Toll',
    aliases: ['Gerbang Tol Cikupa', 'Tol Gate Cikupa', 'GT Cikupa', 'Cikupa'],
    matchStatus: 'alias',
    mismatchNote:
      'Awalan nama berbeda: "Gerbang Tol Cikupa" pada DATA 2025 vs "Tol Gate Cikupa" (TOL-03) pada pin peta.',
  },
  {
    id: 'tol-merak',
    group: 'Gerbang Tol',
    name2025: 'Gerbang Tol Merak',
    shortName: 'GT Merak',
    mapPresetCode: 'TOL-01',
    mapPresetName: 'Tol Gate Merak',
    appHubType: 'Toll',
    aliases: ['Gerbang Tol Merak', 'Tol Gate Merak', 'GT Merak'],
    matchStatus: 'alias',
    mismatchNote:
      'Awalan nama berbeda: "Gerbang Tol Merak" pada DATA 2025 vs "Tol Gate Merak" (TOL-01) pada pin peta.',
  },
  {
    id: 'tol-serang-timur',
    group: 'Gerbang Tol',
    name2025: 'Gerbang Tol Serang Timur',
    shortName: 'GT Serang Timur',
    mapPresetCode: 'TOL-02',
    mapPresetName: 'Tol Gate Serang',
    appHubType: 'Toll',
    aliases: [
      'Gerbang Tol Serang Timur',
      'Tol Gate Serang Timur',
      'Tol Gate Serang',
      'GT Serang Timur',
      'Serang Timur',
    ],
    matchStatus: 'alias',
    mismatchNote:
      'Kata "Timur" tidak ada di nama pin peta: DATA 2025 memakai "Gerbang Tol Serang Timur", pin peta memakai "Tol Gate Serang" (TOL-02, area Panancangan/Serang Timur).',
  },

  // IV. ASDP (3 sub-kategori, terpetakan ke PLB-01 Pelabuhan Penyeberangan Merak)
  {
    id: 'asdp-pax',
    group: 'ASDP',
    name2025: 'Pejalan Kaki dan Dalam Kendaraan',
    shortName: 'ASDP Penumpang',
    mapPresetCode: 'PLB-01',
    mapPresetName: 'Pelabuhan Penyeberangan Merak',
    appHubType: 'Pelabuhan',
    aliases: [
      'Pelabuhan Penyeberangan Merak',
      'Pelabuhan Merak',
      'ASDP Merak',
      'Merak',
      'Pejalan Kaki dan Dalam Kendaraan',
    ],
    asdpMetric: 'pax',
    matchStatus: 'alias',
    mismatchNote:
      'DATA 2025 berupa kategori gabungan (tanpa pemisahan Masuk/Keluar) dan 01-01-2026 kosong. Pada peta terhubung ke PLB-01 "Pelabuhan Penyeberangan Merak".',
  },
  {
    id: 'asdp-r2',
    group: 'ASDP',
    name2025: 'Kendaraan Roda - 2',
    shortName: 'ASDP Roda-2',
    mapPresetCode: 'PLB-01',
    mapPresetName: 'Pelabuhan Penyeberangan Merak',
    appHubType: 'Pelabuhan',
    aliases: [
      'Pelabuhan Penyeberangan Merak',
      'Pelabuhan Merak',
      'ASDP Merak',
      'Merak',
      'Kendaraan Roda - 2',
    ],
    asdpMetric: 'r2',
    matchStatus: 'alias',
    mismatchNote:
      'Total sumber "Arus Tahun Baru" Shift I tertulis 1.900 (seharusnya 3.979 dari 1.116+963+798+1.102) & 01-01-2026 kosong; sistem menghitung ulang otomatis dari data harian. Terpetakan ke PLB-01.',
  },
  {
    id: 'asdp-r4',
    group: 'ASDP',
    name2025: 'Kendaraan Roda >= 4',
    shortName: 'ASDP Roda >= 4',
    mapPresetCode: 'PLB-01',
    mapPresetName: 'Pelabuhan Penyeberangan Merak',
    appHubType: 'Pelabuhan',
    aliases: [
      'Pelabuhan Penyeberangan Merak',
      'Pelabuhan Merak',
      'ASDP Merak',
      'Merak',
      'Kendaraan Roda >= 4',
    ],
    asdpMetric: 'r4',
    matchStatus: 'alias',
    mismatchNote:
      'DATA 2025 hanya mencatat Shift I & II (tanpa Masuk/Keluar) dan 01-01-2026 kosong. Pada peta terhubung ke PLB-01 "Pelabuhan Penyeberangan Merak".',
  },
] as const;

export interface RawDailyShift2025 {
  // Null indicates blank / missing in source sheet (e.g. ASDP 01-01-2026)
  vehInS1: number | null;
  vehInS2: number | null;
  vehOutS1: number | null;
  vehOutS2: number | null;
  paxInS1: number | null;
  paxInS2: number | null;
  paxOutS1: number | null;
  paxOutS2: number | null;
}

// Tuple helpers for ultra-readable, zero-ambiguity read-only constant tables
type AsdpTuple = readonly [s1: number | null, s2: number | null];
type RailOrBusTuple = readonly [
  vIn1: number,
  vIn2: number,
  vOut1: number,
  vOut2: number,
  pTur1: number,
  pTur2: number,
  pNaik1: number,
  pNaik2: number,
];
type StationTuple = readonly [
  kDat1: number,
  kDat2: number,
  kBer1: number,
  kBer2: number,
  pNaik1: number,
  pNaik2: number,
  pTur1: number,
  pTur2: number,
];
type TollTuple = readonly [s1Keluar: number, s1Masuk: number, s2Keluar: number, s2Masuk: number];

function asdpDay(tuple: AsdpTuple): RawDailyShift2025 {
  const [s1, s2] = tuple;
  return {
    vehInS1: s1,
    vehInS2: s2,
    vehOutS1: null,
    vehOutS2: null,
    paxInS1: s1,
    paxInS2: s2,
    paxOutS1: null,
    paxOutS2: null,
  };
}

function terminalDay(tuple: RailOrBusTuple): RawDailyShift2025 {
  const [vIn1, vIn2, vOut1, vOut2, pTur1, pTur2, pNaik1, pNaik2] = tuple;
  return {
    vehInS1: vIn1,
    vehInS2: vIn2,
    vehOutS1: vOut1,
    vehOutS2: vOut2,
    paxInS1: pTur1, // Masuk = Turun
    paxInS2: pTur2,
    paxOutS1: pNaik1, // Keluar = Naik
    paxOutS2: pNaik2,
  };
}

function stationDay(tuple: StationTuple): RawDailyShift2025 {
  // Note: Source Stasiun lists Naik BEFORE Turun! Mapped explicitly to keep Masuk=Turun, Keluar=Naik consistent.
  const [kDat1, kDat2, kBer1, kBer2, pNaik1, pNaik2, pTur1, pTur2] = tuple;
  return {
    vehInS1: kDat1,
    vehInS2: kDat2,
    vehOutS1: kBer1,
    vehOutS2: kBer2,
    paxInS1: pTur1, // Masuk = Turun
    paxInS2: pTur2,
    paxOutS1: pNaik1, // Keluar = Naik
    paxOutS2: pNaik2,
  };
}

function tollDay(tuple: TollTuple): RawDailyShift2025 {
  // Source Toll lists Keluar BEFORE Masuk inside each Shift
  const [s1Keluar, s1Masuk, s2Keluar, s2Masuk] = tuple;
  return {
    vehInS1: s1Masuk, // Masuk tol
    vehInS2: s2Masuk,
    vehOutS1: s1Keluar, // Keluar tol
    vehOutS2: s2Keluar,
    paxInS1: s1Masuk,
    paxInS2: s2Masuk,
    paxOutS1: s1Keluar,
    paxOutS2: s2Keluar,
  };
}

/**
 * DATA 2025 — Read-Only Constant (24 Des 2025 – 1 Jan 2026)
 * Seluruh total & subtotal dihitung ulang langsung dari baris harian (tidak memakai angka subtotal sumber).
 */
export const NATARU_2025_RAW: Readonly<Record<string, readonly RawDailyShift2025[]>> = Object.freeze({
  // === ASDP ===
  'asdp-pax': (
    [
      [20426, 20606], // 24-12-2025
      [27374, 23803], // 25-12-2025
      [18481, 18235], // 26-12-2025
      [17086, 18945], // 27-12-2025
      [19412, 20487], // 28-12-2025
      [16237, 17915], // 29-12-2025
      [17502, 17436], // 30-12-2025
      [16739, 17274], // 31-12-2025
      [null, null], // 01-01-2026 (kosong di sumber)
    ] as const
  ).map(asdpDay),

  'asdp-r2': (
    [
      [615, 796], // 24-12-2025
      [1587, 797], // 25-12-2025
      [386, 760], // 26-12-2025
      [706, 662], // 27-12-2025
      [1116, 675], // 28-12-2025
      [963, 495], // 29-12-2025
      [798, 595], // 30-12-2025
      [1102, 1144], // 31-12-2025
      [null, null], // 01-01-2026 (kosong di sumber)
    ] as const
  ).map(asdpDay),

  'asdp-r4': (
    [
      [4864, 4176], // 24-12-2025
      [5547, 5123], // 25-12-2025
      [3865, 3511], // 26-12-2025
      [3507, 4046], // 27-12-2025
      [4305, 3916], // 28-12-2025
      [2933, 3626], // 29-12-2025
      [3765, 3740], // 30-12-2025
      [3695, 3235], // 31-12-2025
      [null, null], // 01-01-2026 (kosong di sumber)
    ] as const
  ).map(asdpDay),

  // === STASIUN KERETA API ===
  'sts-rangkasbitung': (
    [
      [4, 3, 4, 3, 2890, 2873, 3826, 1989], // 24-12-2025
      [4, 3, 4, 3, 3283, 2875, 3380, 2041], // 25-12-2025
      [4, 3, 4, 3, 3002, 2873, 3839, 1948], // 26-12-2025
      [4, 3, 4, 3, 3106, 2777, 3814, 1942], // 27-12-2025
      [4, 3, 4, 3, 3119, 2871, 3822, 2421], // 28-12-2025
      [4, 3, 4, 3, 3179, 2842, 3820, 1972], // 29-12-2025
      [4, 3, 4, 3, 3036, 2886, 3853, 1940], // 30-12-2025
      [4, 3, 4, 3, 3115, 2877, 3838, 1944], // 31-12-2025
      [4, 3, 4, 3, 3324, 2876, 3767, 2379], // 01-01-2026
    ] as const
  ).map(stationDay),

  'sts-serang': (
    [
      [5, 2, 5, 2, 2554, 545, 2017, 465], // 24-12-2025
      [5, 2, 5, 2, 1890, 556, 1795, 426], // 25-12-2025
      [5, 2, 5, 2, 2103, 563, 2121, 569], // 26-12-2025
      [5, 2, 5, 2, 2040, 534, 2295, 562], // 27-12-2025
      [5, 2, 5, 2, 1926, 691, 2101, 631], // 28-12-2025
      [5, 2, 5, 2, 2056, 588, 2219, 555], // 29-12-2025
      [5, 2, 5, 2, 2200, 606, 2158, 524], // 30-12-2025
      [5, 2, 5, 2, 2256, 594, 2248, 623], // 31-12-2025
      [5, 2, 5, 2, 1972, 619, 662, 2132], // 01-01-2026
    ] as const
  ).map(stationDay),

  'sts-merak': (
    [
      [4, 3, 4, 3, 738, 619, 914, 827], // 24-12-2025
      [3, 3, 3, 3, 728, 751, 963, 967], // 25-12-2025
      [4, 3, 4, 3, 938, 926, 1241, 1052], // 26-12-2025
      [4, 3, 4, 3, 1263, 827, 1419, 1162], // 27-12-2025
      [4, 3, 4, 3, 1371, 1196, 1532, 1042], // 28-12-2025
      [4, 3, 4, 3, 1429, 926, 1258, 1172], // 29-12-2025
      [4, 3, 4, 3, 1103, 863, 1362, 928], // 30-12-2025
      [4, 3, 4, 3, 825, 722, 1031, 974], // 31-12-2025
      [4, 3, 4, 3, 1029, 726, 1262, 941], // 01-01-2026
    ] as const
  ).map(stationDay),

  // === GERBANG TOL JAKARTA-MERAK ===
  'tol-cikupa': (
    [
      [21008, 22774, 30735, 33288], // 24-12-2025
      [17147, 17435, 23135, 24001], // 25-12-2025
      [18466, 19162, 27232, 27323], // 26-12-2025
      [19794, 21379, 28147, 29856], // 27-12-2025
      [16584, 18254, 29437, 25855], // 28-12-2025
      [19247, 23649, 31025, 27107], // 29-12-2025
      [18949, 21107, 28701, 28408], // 30-12-2025
      [16709, 18845, 24087, 27876], // 31-12-2025
      [13457, 13997, 23101, 21855], // 01-01-2026
    ] as const
  ).map(tollDay),

  'tol-merak': (
    [
      [3398, 3551, 7164, 6088], // 24-12-2025
      [3881, 3583, 6092, 6029], // 25-12-2025
      [2907, 2956, 4931, 5858], // 26-12-2025
      [3012, 3025, 4487, 5555], // 27-12-2025
      [2899, 2876, 4266, 6404], // 28-12-2025
      [3342, 2686, 4749, 6557], // 29-12-2025
      [3169, 3160, 4628, 5397], // 30-12-2025
      [2801, 2506, 4588, 4425], // 31-12-2025
      [3080, 2372, 3457, 4664], // 01-01-2026
    ] as const
  ).map(tollDay),

  'tol-serang-timur': (
    [
      [6811, 7584, 10481, 10703], // 24-12-2025
      [6329, 7436, 8629, 8493], // 25-12-2025
      [5146, 6751, 9387, 9011], // 26-12-2025
      [6656, 7468, 10040, 9769], // 27-12-2025
      [6435, 7656, 9735, 9893], // 28-12-2025
      [6661, 7207, 9166, 10740], // 29-12-2025
      [5992, 7171, 8487, 9851], // 30-12-2025
      [6093, 6846, 9678, 8974], // 31-12-2025
      [5453, 6026, 8774, 9372], // 01-01-2026
    ] as const
  ).map(tollDay),

  // === TERMINAL BUS ===
  'trm-pakupatan': (
    [
      [364, 185, 368, 180, 3474, 2402, 4132, 2257], // 24-12-2025
      [425, 172, 417, 172, 4419, 1459, 4886, 1732], // 25-12-2025
      [393, 186, 391, 186, 3457, 1792, 3865, 2024], // 26-12-2025
      [409, 163, 392, 166, 4236, 1742, 4064, 1808], // 27-12-2025
      [415, 177, 409, 177, 4467, 2188, 4455, 2393], // 28-12-2025
      [437, 189, 437, 189, 4512, 2188, 4761, 1966], // 29-12-2025
      [368, 176, 363, 179, 3835, 2149, 3685, 2100], // 30-12-2025
      [404, 199, 404, 202, 4465, 2341, 4730, 2513], // 31-12-2025
      [390, 165, 381, 166, 4322, 1686, 4226, 2129], // 01-01-2026
    ] as const
  ).map(terminalDay),

  'trm-poris': (
    [
      [151, 38, 151, 38, 55, 22, 454, 154], // 24-12-2025
      [135, 40, 135, 40, 9, 11, 578, 163], // 25-12-2025
      [151, 40, 151, 40, 263, 9, 685, 142], // 26-12-2025
      [135, 20, 135, 20, 154, 1, 568, 141], // 27-12-2025
      [129, 47, 129, 47, 80, 63, 614, 178], // 28-12-2025
      [131, 33, 131, 33, 69, 20, 459, 153], // 29-12-2025
      [124, 33, 124, 33, 92, 133, 446, 9], // 30-12-2025
      [116, 38, 116, 38, 20, 2, 370, 149], // 31-12-2025
      [116, 32, 116, 32, 194, 43, 371, 129], // 01-01-2026
    ] as const
  ).map(terminalDay),

  'trm-kaduagung': (
    [
      [26, 19, 30, 22, 269, 157, 309, 80], // 24-12-2025
      [33, 16, 39, 15, 311, 108, 404, 28], // 25-12-2025
      [35, 17, 32, 16, 324, 77, 283, 52], // 26-12-2025
      [31, 34, 30, 27, 291, 201, 266, 199], // 27-12-2025
      [29, 33, 22, 32, 331, 198, 236, 298], // 28-12-2025
      [32, 25, 33, 18, 355, 161, 335, 138], // 29-12-2025
      [30, 26, 33, 19, 304, 186, 342, 74], // 30-12-2025
      [31, 24, 31, 15, 279, 122, 232, 55], // 31-12-2025
      [34, 18, 38, 16, 305, 84, 333, 63], // 01-01-2026
    ] as const
  ).map(terminalDay),

  'trm-merak': (
    [
      [125, 137, 143, 68, 934, 1195, 605, 253], // 24-12-2025
      [156, 112, 174, 50, 1273, 432, 543, 197], // 25-12-2025
      [143, 123, 152, 55, 807, 521, 468, 223], // 26-12-2025
      [130, 140, 120, 48, 976, 524, 348, 302], // 27-12-2025
      [163, 120, 140, 77, 1323, 472, 739, 601], // 28-12-2025
      [162, 125, 142, 55, 886, 534, 597, 187], // 29-12-2025
      [148, 120, 139, 55, 874, 871, 501, 215], // 30-12-2025
      [154, 133, 147, 60, 954, 669, 409, 207], // 31-12-2025
      [152, 95, 141, 62, 968, 353, 563, 409], // 01-01-2026
    ] as const
  ).map(terminalDay),

  'trm-labuan': (
    [
      [31, 23, 69, 26, 301, 233, 456, 126], // 24-12-2025
      [50, 30, 52, 22, 1591, 234, 521, 105], // 25-12-2025
      [40, 22, 54, 20, 353, 217, 539, 84], // 26-12-2025
      [35, 27, 38, 20, 376, 247, 410, 156], // 27-12-2025
      [38, 27, 44, 24, 418, 176, 408, 176], // 28-12-2025
      [39, 27, 40, 25, 331, 276, 327, 126], // 29-12-2025
      [35, 22, 39, 24, 322, 171, 388, 121], // 30-12-2025
      [45, 29, 61, 19, 345, 166, 469, 102], // 31-12-2025
      [44, 25, 25, 23, 369, 210, 356, 183], // 01-01-2026
    ] as const
  ).map(terminalDay),

  'trm-kadubanen': (
    [
      [35, 10, 46, 14, 15, 8, 10, 22], // 24-12-2025
      [33, 8, 67, 13, 16, 5, 7, 9], // 25-12-2025
      [37, 12, 62, 8, 10, 8, 6, 15], // 26-12-2025
      [36, 12, 67, 13, 8, 40, 7, 25], // 27-12-2025
      [31, 17, 61, 19, 15, 50, 9, 40], // 28-12-2025
      [41, 18, 72, 21, 17, 30, 15, 45], // 29-12-2025
      [40, 10, 59, 15, 16, 50, 10, 20], // 30-12-2025
      [45, 24, 73, 20, 14, 60, 13, 15], // 31-12-2025
      [63, 25, 73, 22, 20, 30, 17, 18], // 01-01-2026
    ] as const
  ).map(terminalDay),
});

export interface MapPoskoMatch {
  posko: Posko | null;
  presetCode: string | null;
  mapName: string;
  lat: number | null;
  lng: number | null;
  isLiveOnMap: boolean;
}

function normalizeName(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function resolveMapPoskoMatch(node: NataruNodeMeta, poskos: Posko[]): MapPoskoMatch {
  const candidates = poskos.filter((p) => p.type === node.appHubType);
  const aliasNorms = node.aliases.map(normalizeName);

  const liveMatch =
    candidates.find(
      (p) => node.mapPresetCode && p.code.trim().toUpperCase() === node.mapPresetCode.toUpperCase()
    ) ||
    candidates.find((p) => {
      const pNorm = normalizeName(p.name);
      return aliasNorms.some((a) => pNorm === a || pNorm.includes(a) || a.includes(pNorm));
    }) ||
    null;

  if (liveMatch) {
    return {
      posko: liveMatch,
      presetCode: liveMatch.code,
      mapName: liveMatch.name,
      lat: liveMatch.lat,
      lng: liveMatch.lng,
      isLiveOnMap: true,
    };
  }

  const preset =
    (node.mapPresetCode
      ? BANTEN_POSKO_PRESETS.find((pr) => pr.code === node.mapPresetCode)
      : undefined) ||
    BANTEN_POSKO_PRESETS.find(
      (pr) => pr.type === node.appHubType && aliasNorms.includes(normalizeName(pr.name))
    );

  if (preset) {
    return {
      posko: null,
      presetCode: preset.code,
      mapName: preset.name,
      lat: preset.lat,
      lng: preset.lng,
      isLiveOnMap: false,
    };
  }

  return {
    posko: null,
    presetCode: null,
    mapName: 'Belum ada pin di peta',
    lat: null,
    lng: null,
    isLiveOnMap: false,
  };
}

export function matchesPassengerLogToNode(
  log: PassengerLog,
  node: NataruNodeMeta,
  matchedPosko: Posko | null
): boolean {
  if (log.hubType !== node.appHubType) return false;
  if (matchedPosko && log.poskoId && log.poskoId === matchedPosko.id) return true;

  const logHubNorm = normalizeName(log.hubName || '');
  const logPosNorm = normalizeName(log.poskoName || '');
  const aliases = node.aliases.map(normalizeName);

  for (const alias of aliases) {
    if (!alias) continue;
    if (logHubNorm === alias || logPosNorm === alias) return true;
    // Allow safe keyword matching for Merak Pelabuhan & Serang Timur variations
    if (alias.length >= 6 && (logHubNorm.includes(alias) || logPosNorm.includes(alias))) {
      return true;
    }
  }

  return false;
}

function addNullable(a: number | null, b: number | null): number | null {
  if (a === null && b === null) return null;
  return (a ?? 0) + (b ?? 0);
}

export interface NodeDayBucket {
  s1Masuk: number | null;
  s2Masuk: number | null;
  s1Keluar: number | null;
  s2Keluar: number | null;
  // For ASDP combined metrics (no masuk/keluar split)
  s1Combined: number | null;
  s2Combined: number | null;
  hasData: boolean;
}

function extract2025DayBucket(
  node: NataruNodeMeta,
  dayIndex: number,
  metricFamily: NataruMetricFamily
): NodeDayBucket {
  const row = NATARU_2025_RAW[node.id]?.[dayIndex];
  if (!row) {
    return {
      s1Masuk: null,
      s2Masuk: null,
      s1Keluar: null,
      s2Keluar: null,
      s1Combined: null,
      s2Combined: null,
      hasData: false,
    };
  }

  if (node.group === 'ASDP') {
    const s1 = row.paxInS1;
    const s2 = row.paxInS2;
    const hasData = s1 !== null || s2 !== null;
    return {
      s1Masuk: null,
      s2Masuk: null,
      s1Keluar: null,
      s2Keluar: null,
      s1Combined: s1,
      s2Combined: s2,
      hasData,
    };
  }

  if (node.group === 'Gerbang Tol') {
    return {
      s1Masuk: row.paxInS1,
      s2Masuk: row.paxInS2,
      s1Keluar: row.paxOutS1,
      s2Keluar: row.paxOutS2,
      s1Combined: null,
      s2Combined: null,
      hasData: row.paxInS1 !== null || row.paxInS2 !== null || row.paxOutS1 !== null || row.paxOutS2 !== null,
    };
  }

  // Terminal / Stasiun
  const useVehicles = metricFamily === 'kendaraan';
  const s1Masuk = useVehicles ? row.vehInS1 : row.paxInS1;
  const s2Masuk = useVehicles ? row.vehInS2 : row.paxInS2;
  const s1Keluar = useVehicles ? row.vehOutS1 : row.paxOutS1;
  const s2Keluar = useVehicles ? row.vehOutS2 : row.paxOutS2;

  return {
    s1Masuk,
    s2Masuk,
    s1Keluar,
    s2Keluar,
    s1Combined: null,
    s2Combined: null,
    hasData: s1Masuk !== null || s2Masuk !== null || s1Keluar !== null || s2Keluar !== null,
  };
}

function extract2026DayBucket(
  node: NataruNodeMeta,
  dayLogs: PassengerLog[],
  metricFamily: NataruMetricFamily
): NodeDayBucket {
  if (dayLogs.length === 0) {
    return {
      s1Masuk: null,
      s2Masuk: null,
      s1Keluar: null,
      s2Keluar: null,
      s1Combined: null,
      s2Combined: null,
      hasData: false,
    };
  }

  let hasShift1 = false;
  let hasShift2 = false;
  let s1Masuk = 0;
  let s2Masuk = 0;
  let s1Keluar = 0;
  let s2Keluar = 0;
  let s1Combined = 0;
  let s2Combined = 0;

  for (const log of dayLogs) {
    const s2 = isShiftTwo(log.shift);

    if (node.group === 'ASDP') {
      const hasExplicitAsdp = log.asdpRoda2 !== undefined || log.asdpRoda4 !== undefined;
      if (node.asdpMetric === 'pax') {
        const val = Math.max(0, log.totalPassengers ?? (log.arrivals || 0) + (log.departures || 0));
        if (s2) {
          hasShift2 = true;
          s2Combined += val;
        } else {
          hasShift1 = true;
          s1Combined += val;
        }
      } else if (hasExplicitAsdp) {
        const val =
          node.asdpMetric === 'r2'
            ? Math.max(0, log.asdpRoda2 ?? 0)
            : Math.max(0, log.asdpRoda4 ?? 0);
        if (s2) {
          hasShift2 = true;
          s2Combined += val;
        } else {
          hasShift1 = true;
          s1Combined += val;
        }
      }
      // If ASDP log has no explicit R2/R4 split, skip rather than fabricating R2=0 and dumping vehicleCount into R4.
      continue;
    }

    if (s2) hasShift2 = true;
    else hasShift1 = true;

    if (node.group === 'Gerbang Tol') {
      // In PassengerModal for Toll: arrivals = Kendaraan Keluar, departures = Kendaraan Masuk
      const rawMasuk = Math.max(0, log.departures || 0);
      const rawKeluar = Math.max(0, log.arrivals || 0);
      const fallbackVeh = Math.max(0, log.vehicleCount || 0, log.totalPassengers || 0);
      const masuk = rawMasuk + rawKeluar === 0 && fallbackVeh > 0 ? fallbackVeh : rawMasuk;
      const keluar = rawKeluar;
      if (s2) {
        s2Masuk += masuk;
        s2Keluar += keluar;
      } else {
        s1Masuk += masuk;
        s1Keluar += keluar;
      }
      continue;
    }

    // Terminal / Stasiun
    if (metricFamily === 'kendaraan') {
      const hasExplicitVeh = log.vehiclesIn !== undefined || log.vehiclesOut !== undefined;
      const datang = hasExplicitVeh ? Math.max(0, log.vehiclesIn ?? 0) : Math.max(0, log.vehicleCount || 0);
      const berangkat = hasExplicitVeh ? Math.max(0, log.vehiclesOut ?? 0) : 0;
      if (s2) {
        s2Masuk += datang;
        s2Keluar += berangkat;
      } else {
        s1Masuk += datang;
        s1Keluar += berangkat;
      }
    } else {
      // Penumpang: arrivals = Turun (Masuk), departures = Naik (Keluar)
      const turun = Math.max(0, log.arrivals || 0);
      const naik = Math.max(0, log.departures || 0);
      if (s2) {
        s2Masuk += turun;
        s2Keluar += naik;
      } else {
        s1Masuk += turun;
        s1Keluar += naik;
      }
    }
  }

  if (node.group === 'ASDP') {
    return {
      s1Masuk: null,
      s2Masuk: null,
      s1Keluar: null,
      s2Keluar: null,
      s1Combined: hasShift1 ? s1Combined : null,
      s2Combined: hasShift2 ? s2Combined : null,
      hasData: hasShift1 || hasShift2,
    };
  }

  return {
    s1Masuk: hasShift1 ? s1Masuk : null,
    s2Masuk: hasShift2 ? s2Masuk : null,
    s1Keluar: hasShift1 ? s1Keluar : null,
    s2Keluar: hasShift2 ? s2Keluar : null,
    s1Combined: null,
    s2Combined: null,
    hasData: hasShift1 || hasShift2,
  };
}

function summarizeBucket(
  bucket: NodeDayBucket,
  isAsdp: boolean,
  direction: NataruDirectionFilter
): {
  masuk: number | null;
  keluar: number | null;
  jumlah: number | null;
  selectedValue: number | null;
  s1: number | null;
  s2: number | null;
} {
  if (!bucket.hasData) {
    return {
      masuk: null,
      keluar: null,
      jumlah: null,
      selectedValue: null,
      s1: null,
      s2: null,
    };
  }

  if (isAsdp) {
    const jumlah = addNullable(bucket.s1Combined, bucket.s2Combined);
    const s1 = bucket.s1Combined;
    const s2 = bucket.s2Combined;
    // ASDP has no Masuk/Keluar split; for 'masuk'/'keluar' filters, keep selectedValue aligned if user filtered 'jumlah' else null
    const selectedValue = direction === 'jumlah' ? jumlah : null;
    return {
      masuk: null,
      keluar: null,
      jumlah,
      selectedValue,
      s1: direction === 'jumlah' ? s1 : null,
      s2: direction === 'jumlah' ? s2 : null,
    };
  }

  const masuk = addNullable(bucket.s1Masuk, bucket.s2Masuk);
  const keluar = addNullable(bucket.s1Keluar, bucket.s2Keluar);
  const jumlah = addNullable(masuk, keluar);

  const s1 =
    direction === 'masuk'
      ? bucket.s1Masuk
      : direction === 'keluar'
        ? bucket.s1Keluar
        : addNullable(bucket.s1Masuk, bucket.s1Keluar);
  const s2 =
    direction === 'masuk'
      ? bucket.s2Masuk
      : direction === 'keluar'
        ? bucket.s2Keluar
        : addNullable(bucket.s2Masuk, bucket.s2Keluar);

  const selectedValue =
    direction === 'masuk' ? masuk : direction === 'keluar' ? keluar : jumlah;

  return {masuk, keluar, jumlah, selectedValue, s1, s2};
}

export function isNodeActiveForMetric(
  node: NataruNodeMeta,
  metricFamily: NataruMetricFamily
): boolean {
  if (metricFamily === 'semua') return true;
  if (metricFamily === 'penumpang') {
    if (node.group === 'Gerbang Tol') return false;
    if (node.group === 'ASDP' && node.asdpMetric !== 'pax') return false;
    return true;
  }
  // metricFamily === 'kendaraan'
  if (node.group === 'ASDP' && node.asdpMetric === 'pax') return false;
  return true;
}

export interface NataruComparisonFilters {
  group: 'Semua' | NataruGroupId;
  nodeId: 'ALL' | string;
  metricFamily: NataruMetricFamily;
  direction: NataruDirectionFilter;
  period: NataruPeriodFilter;
  startDayIndex: number;
  endDayIndex: number;
  operationId: 'ALL' | string;
  compareMatchedDaysOnly?: boolean;
}

export interface RecapMetricTriple {
  masuk: number | null;
  keluar: number | null;
  jumlah: number | null;
}

export interface NataruRecapRow {
  no: number;
  node: NataruNodeMeta;
  mapMatch: MapPoskoMatch;
  y2025: RecapMetricTriple;
  y2026: RecapMetricTriple & {hasData: boolean};
  selisih: number | null;
  pct: number | null;
  pctDisplay: string;
  keterangan: string;
  matchedDaysCount?: number;
}

export interface NataruAsdpSplitTotals {
  passengers: {
    y2025: number | null;
    y2026: number | null;
    hasData26: boolean;
    selisih: number | null;
    pctDisplay: string;
    keterangan: string;
  };
  vehicles: {
    y2025: number | null;
    y2026: number | null;
    hasData26: boolean;
    selisih: number | null;
    pctDisplay: string;
    keterangan: string;
  };
}

export interface NataruRecapGroup {
  roman: string;
  groupId: NataruGroupId;
  title: string;
  rows: NataruRecapRow[];
  subtotal: {
    y2025: RecapMetricTriple;
    y2026: RecapMetricTriple & {hasData: boolean};
    selisih: number | null;
    pct: number | null;
    pctDisplay: string;
    keterangan: string;
  };
  asdpSplit?: NataruAsdpSplitTotals;
}

export interface NataruComparisonResult {
  selectedDays: NataruDayDef[];
  activeNodes: Array<NataruNodeMeta & {mapMatch: MapPoskoMatch}>;
  isCustomPeriodAligned: boolean;
  isMatchedDaysBasis?: boolean;
  livePeriodSummary: string;
  kpi: {
    total2025: number | null;
    total2026: number | null;
    selisih: number | null;
    pct: number | null;
    pctDisplay: string;
    has2026Data: boolean;
    filledDays2026: number;
    totalSelectedDays: number;
  };
  dailySeries: Array<{
    dayIndex: number;
    dayNumber: number;
    shortLabel: string;
    dayName: string;
    date2025Iso: string;
    date2026Iso: string;
    liveDateIso: string | null;
    liveShortLabel: string;
    period: 'natal' | 'tahun_baru';
    val2025: number | null;
    val2026: number | null;
    diff: number | null;
    s1_2025: number | null;
    s2_2025: number | null;
    s1_2026: number | null;
    s2_2026: number | null;
  }>;
  nodeSeries: Array<{
    nodeId: string;
    shortName: string;
    fullName: string;
    mapName: string;
    presetCode: string | null;
    group: NataruGroupId;
    val2025: number | null;
    val2026: number | null;
    diff: number | null;
    pctDisplay: string;
  }>;
  shiftComparison: {
    s1_2025: number | null;
    s2_2025: number | null;
    s1_2026: number | null;
    s2_2026: number | null;
  };
  recapGroups: NataruRecapGroup[];
  grandTotal: {
    y2025: RecapMetricTriple;
    y2026: RecapMetricTriple & {hasData: boolean};
    selisih: number | null;
    pct: number | null;
    pctDisplay: string;
    keterangan: string;
  };
  total2026LogsMatched: number;
}

function buildComparisonStats(val2025: number | null, val2026: number | null): {
  selisih: number | null;
  pct: number | null;
  pctDisplay: string;
  keterangan: string;
} {
  if (val2026 === null) {
    return {
      selisih: null,
      pct: null,
      pctDisplay: '-',
      keterangan: 'belum ada data',
    };
  }
  const base2025 = val2025 ?? 0;
  const selisih = val2026 - base2025;
  if (base2025 === 0) {
    return {
      selisih,
      pct: null,
      pctDisplay: '-',
      keterangan: selisih > 0 ? 'Data baru (2025 = 0)' : 'Tetap (0)',
    };
  }
  const pct = (selisih / base2025) * 100;
  const sign = pct > 0 ? '+' : '';
  const absFormatted = Math.abs(pct).toLocaleString('id-ID', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const pctDisplay = `${sign}${pct.toLocaleString('id-ID', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}%`;

  const keterangan =
    selisih > 0
      ? `Naik ${absFormatted}%`
      : selisih < 0
        ? `Turun ${absFormatted}%`
        : 'Tetap (0,0%)';

  return {selisih, pct, pctDisplay, keterangan};
}

const COMP_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function formatShortIsoLabel(iso: string): string {
  const parts = iso.slice(0, 10).split('-');
  if (parts.length !== 3) return iso;
  const day = String(Number(parts[2])).padStart(2, '0');
  const monthIdx = Number(parts[1]) - 1;
  return `${day} ${COMP_MONTHS[monthIdx] || parts[1]}`;
}

export function computeNataruComparison({
  poskos,
  passengerLogs,
  filters,
  activeOperation = null,
}: {
  poskos: Posko[];
  passengerLogs: PassengerLog[];
  filters: NataruComparisonFilters;
  activeOperation?: Operation | null;
}): NataruComparisonResult {
  const minDay = Math.max(0, Math.min(filters.startDayIndex, filters.endDayIndex));
  const maxDay = Math.min(8, Math.max(filters.startDayIndex, filters.endDayIndex));

  const selectedDays = NATARU_DAYS.filter((d) => {
    if (d.dayIndex < minDay || d.dayIndex > maxDay) return false;
    if (filters.period === 'natal') return d.period === 'natal';
    if (filters.period === 'tahun_baru') return d.period === 'tahun_baru';
    return true;
  });

  const scopedLogs =
    filters.operationId === 'ALL'
      ? passengerLogs
      : passengerLogs.filter((l) => l.operationId === filters.operationId);

  const nataruIsoSet = new Set(NATARU_DAYS.map((d) => d.date2026Iso));
  const opEffectiveDates = activeOperation ? getOperationEffectiveDates(activeOperation) : [];
  const hasNataruOverlapInOp = opEffectiveDates.some((d) => nataruIsoSet.has(d));
  const hasNataruLogsInScope = scopedLogs.some((l) => l.logDate && nataruIsoSet.has(l.logDate));
  const distinctScopedDates = Array.from(
    new Set(scopedLogs.map((l) => l.logDate).filter((d): d is string => Boolean(d)))
  ).sort();

  const shouldAlignCustomDates =
    Boolean(activeOperation && !hasNataruOverlapInOp) ||
    (!hasNataruLogsInScope && distinctScopedDates.length > 0 && filters.operationId !== 'ALL');

  let liveSlotDateByDayIndex = new Map<number, string>();
  let livePeriodSummary = '24 Des – 01 Jan';

  if (shouldAlignCustomDates) {
    const todayIso = getTodayDateString();
    const candidateDates = new Set<string>(distinctScopedDates);
    for (const d of opEffectiveDates) {
      if (candidateDates.size >= 9 && d > todayIso) break;
      candidateDates.add(d);
    }
    if (candidateDates.size === 0) {
      candidateDates.add(todayIso);
    }
    const sortedCandidates = Array.from(candidateDates).sort();
    // Prioritize window up to today + logged dates, max 9 slots matching selectedDays
    const upToTodayOrLogged = sortedCandidates.filter(
      (d) => d <= todayIso || distinctScopedDates.includes(d)
    );
    const chosenPool =
      upToTodayOrLogged.length > 0 ? upToTodayOrLogged : sortedCandidates;
    const windowDates = chosenPool.slice(-Math.max(1, selectedDays.length));

    selectedDays.forEach((day, idx) => {
      if (windowDates[idx]) {
        liveSlotDateByDayIndex.set(day.dayIndex, windowDates[idx]);
      }
    });

    if (windowDates.length === 1) {
      livePeriodSummary = formatShortIsoLabel(windowDates[0]);
    } else if (windowDates.length > 1) {
      livePeriodSummary = `${formatShortIsoLabel(windowDates[0])} – ${formatShortIsoLabel(windowDates[windowDates.length - 1])}`;
    }
  } else {
    for (const day of selectedDays) {
      liveSlotDateByDayIndex.set(day.dayIndex, day.date2026Iso);
    }
  }

  const nodeWithMap = NATARU_NODES.map((node) => ({
    ...node,
    mapMatch: resolveMapPoskoMatch(node, poskos),
  }));

  const activeNodes = nodeWithMap.filter((node) => {
    if (filters.group !== 'Semua' && node.group !== filters.group) return false;
    if (filters.nodeId !== 'ALL' && node.id !== filters.nodeId) return false;
    if (!isNodeActiveForMetric(node, filters.metricFamily)) return false;
    return true;
  });

  let total2026LogsMatched = 0;

  // Build daily accumulation across activeNodes
  const dailySeries = selectedDays.map((day) => {
    const liveDateIso = liveSlotDateByDayIndex.get(day.dayIndex) ?? null;
    const liveShortLabel = liveDateIso ? formatShortIsoLabel(liveDateIso) : '-';
    let val2025: number | null = null;
    let val2026: number | null = null;
    let s1_2025: number | null = null;
    let s2_2025: number | null = null;
    let s1_2026: number | null = null;
    let s2_2026: number | null = null;

    for (const node of activeNodes) {
      const b25 = extract2025DayBucket(node, day.dayIndex, filters.metricFamily);
      const sum25 = summarizeBucket(b25, node.group === 'ASDP', filters.direction);
      val2025 = addNullable(val2025, sum25.selectedValue);
      s1_2025 = addNullable(s1_2025, sum25.s1);
      s2_2025 = addNullable(s2_2025, sum25.s2);

      const dayLogs26 = liveDateIso
        ? scopedLogs.filter(
            (l) => l.logDate === liveDateIso && matchesPassengerLogToNode(l, node, node.mapMatch.posko)
          )
        : [];
      total2026LogsMatched += dayLogs26.length;

      const b26 = extract2026DayBucket(node, dayLogs26, filters.metricFamily);
      const sum26 = summarizeBucket(b26, node.group === 'ASDP', filters.direction);
      val2026 = addNullable(val2026, sum26.selectedValue);
      s1_2026 = addNullable(s1_2026, sum26.s1);
      s2_2026 = addNullable(s2_2026, sum26.s2);
    }

    const diff = val2026 !== null ? val2026 - (val2025 ?? 0) : null;
    return {
      dayIndex: day.dayIndex,
      dayNumber: day.dayNumber,
      shortLabel: day.shortLabel,
      dayName: day.dayName,
      date2025Iso: day.date2025Iso,
      date2026Iso: day.date2026Iso,
      liveDateIso,
      liveShortLabel,
      period: day.period,
      val2025,
      val2026,
      diff,
      s1_2025,
      s2_2025,
      s1_2026,
      s2_2026,
    };
  });

  // Shift Totals across selected days & nodes (use matched days when compareMatchedDaysOnly !== false)
  const useMatchedDays = filters.compareMatchedDaysOnly !== false;
  const hasAnyFilledDay2026 = dailySeries.some((d) => d.val2026 !== null);
  const isMatchedDaysBasis = useMatchedDays && hasAnyFilledDay2026;

  let shift1_2025: number | null = null;
  let shift2_2025: number | null = null;
  let shift1_2026: number | null = null;
  let shift2_2026: number | null = null;
  let kpiTotal2025: number | null = null;
  let kpiTotal2026: number | null = null;
  let filledDays2026 = 0;

  for (const d of dailySeries) {
    const includeDayIn2025 = !isMatchedDaysBasis || d.val2026 !== null;
    if (includeDayIn2025) {
      kpiTotal2025 = addNullable(kpiTotal2025, d.val2025);
      shift1_2025 = addNullable(shift1_2025, d.s1_2025);
      shift2_2025 = addNullable(shift2_2025, d.s2_2025);
    }
    kpiTotal2026 = addNullable(kpiTotal2026, d.val2026);
    shift1_2026 = addNullable(shift1_2026, d.s1_2026);
    shift2_2026 = addNullable(shift2_2026, d.s2_2026);
    if (d.val2026 !== null) filledDays2026 += 1;
  }

  const kpiStats = buildComparisonStats(kpiTotal2025, kpiTotal2026);

  // Per-node series & recap table construction
  const buildNodeRow = (
    nodeWith: NataruNodeMeta & {mapMatch: MapPoskoMatch},
    no: number
  ): NataruRecapRow & {selected2025: number | null; selected2026: number | null} => {
    let fullM25: number | null = null;
    let fullK25: number | null = null;
    let fullJ25: number | null = null;
    let fullSel25: number | null = null;

    let matchM25: number | null = null;
    let matchK25: number | null = null;
    let matchJ25: number | null = null;
    let matchSel25: number | null = null;
    let matchedDaysCount = 0;

    let m26: number | null = null;
    let k26: number | null = null;
    let j26: number | null = null;
    let sel26: number | null = null;
    let hasData26 = false;

    const isAsdp = nodeWith.group === 'ASDP';

    for (const day of selectedDays) {
      const liveDateIso = liveSlotDateByDayIndex.get(day.dayIndex) ?? null;
      const b25 = extract2025DayBucket(nodeWith, day.dayIndex, filters.metricFamily);
      const s25 = summarizeBucket(b25, isAsdp, filters.direction);
      fullM25 = addNullable(fullM25, s25.masuk);
      fullK25 = addNullable(fullK25, s25.keluar);
      fullJ25 = addNullable(fullJ25, s25.jumlah);
      fullSel25 = addNullable(fullSel25, s25.selectedValue);

      const dayLogs26 = liveDateIso
        ? scopedLogs.filter(
            (l) =>
              l.logDate === liveDateIso &&
              matchesPassengerLogToNode(l, nodeWith, nodeWith.mapMatch.posko)
          )
        : [];
      const b26 = extract2026DayBucket(nodeWith, dayLogs26, filters.metricFamily);
      const s26 = summarizeBucket(b26, isAsdp, filters.direction);
      if (b26.hasData) {
        hasData26 = true;
        matchedDaysCount += 1;
        matchM25 = addNullable(matchM25, s25.masuk);
        matchK25 = addNullable(matchK25, s25.keluar);
        matchJ25 = addNullable(matchJ25, s25.jumlah);
        matchSel25 = addNullable(matchSel25, s25.selectedValue);
      }
      m26 = addNullable(m26, s26.masuk);
      k26 = addNullable(k26, s26.keluar);
      j26 = addNullable(j26, s26.jumlah);
      sel26 = addNullable(sel26, s26.selectedValue);
    }

    const useRowMatched = useMatchedDays && hasData26 && matchedDaysCount > 0;
    const m25 = useRowMatched ? matchM25 : fullM25;
    const k25 = useRowMatched ? matchK25 : fullK25;
    const j25 = useRowMatched ? matchJ25 : fullJ25;
    const sel25 = useRowMatched ? matchSel25 : fullSel25;

    const rowTotal25 = filters.direction === 'jumlah' ? j25 : sel25;
    const rowTotal26 = hasData26 ? (filters.direction === 'jumlah' ? j26 : sel26) : null;
    const stats = buildComparisonStats(rowTotal25, rowTotal26);

    return {
      no,
      node: nodeWith,
      mapMatch: nodeWith.mapMatch,
      y2025: {masuk: m25, keluar: k25, jumlah: j25},
      y2026: {masuk: m26, keluar: k26, jumlah: j26, hasData: hasData26},
      selisih: stats.selisih,
      pct: stats.pct,
      pctDisplay: stats.pctDisplay,
      keterangan: stats.keterangan,
      matchedDaysCount: useRowMatched ? matchedDaysCount : undefined,
      selected2025: sel25,
      selected2026: hasData26 ? sel26 : null,
    };
  };

  const nodeSeries = activeNodes.map((node, i) => {
    const built = buildNodeRow(node, i + 1);
    return {
      nodeId: node.id,
      shortName: node.shortName,
      fullName: node.name2025,
      mapName: node.mapMatch.mapName,
      presetCode: node.mapMatch.presetCode,
      group: node.group,
      val2025: built.selected2025,
      val2026: built.selected2026,
      diff: built.selisih,
      pctDisplay: built.pctDisplay,
    };
  });

  // Grouped Recap Table (always shows active groups matching current group/node/metric filters)
  const GROUP_SPECS: Array<{roman: string; groupId: NataruGroupId; title: string}> = [
    {roman: 'I', groupId: 'Terminal', title: 'I. TERMINAL BUS'},
    {roman: 'II', groupId: 'Stasiun', title: 'II. STASIUN KERETA API'},
    {roman: 'III', groupId: 'Gerbang Tol', title: 'III. GERBANG TOL JAKARTA–MERAK'},
    {roman: 'IV', groupId: 'ASDP', title: 'IV. ASDP (PELABUHAN PENYEBERANGAN MERAK)'},
  ];

  const recapGroups: NataruRecapGroup[] = [];
  let grandM25: number | null = null;
  let grandK25: number | null = null;
  let grandJ25: number | null = null;
  let grandM26: number | null = null;
  let grandK26: number | null = null;
  let grandJ26: number | null = null;
  let grandHasData26 = false;

  for (const spec of GROUP_SPECS) {
    const groupNodes = activeNodes.filter((n) => n.group === spec.groupId);
    if (groupNodes.length === 0) continue;

    let subM25: number | null = null;
    let subK25: number | null = null;
    let subJ25: number | null = null;
    let subM26: number | null = null;
    let subK26: number | null = null;
    let subJ26: number | null = null;
    let subHasData26 = false;

    const rows: NataruRecapRow[] = groupNodes.map((node, idx) => {
      const r = buildNodeRow(node, idx + 1);
      subM25 = addNullable(subM25, r.y2025.masuk);
      subK25 = addNullable(subK25, r.y2025.keluar);
      subJ25 = addNullable(subJ25, r.y2025.jumlah);
      subM26 = addNullable(subM26, r.y2026.masuk);
      subK26 = addNullable(subK26, r.y2026.keluar);
      subJ26 = addNullable(subJ26, r.y2026.jumlah);
      if (r.y2026.hasData) subHasData26 = true;
      return r;
    });

    const subMetric25 =
      filters.direction === 'masuk' ? subM25 : filters.direction === 'keluar' ? subK25 : subJ25;
    const subMetric26 = subHasData26
      ? filters.direction === 'masuk'
        ? subM26
        : filters.direction === 'keluar'
          ? subK26
          : subJ26
      : null;

    const subStats = buildComparisonStats(subMetric25, subMetric26);

    let asdpSplit: NataruAsdpSplitTotals | undefined;
    if (spec.groupId === 'ASDP' && filters.metricFamily === 'semua') {
      const paxRow = rows.find((r) => r.node.asdpMetric === 'pax');
      const vehRows = rows.filter((r) => r.node.asdpMetric === 'r2' || r.node.asdpMetric === 'r4');
      const p25 = paxRow?.y2025.jumlah ?? null;
      const p26 = paxRow?.y2026.hasData ? paxRow.y2026.jumlah : null;
      const pStats = buildComparisonStats(p25, p26);

      let v25: number | null = null;
      let v26: number | null = null;
      let vHas26 = false;
      for (const vr of vehRows) {
        v25 = addNullable(v25, vr.y2025.jumlah);
        if (vr.y2026.hasData) {
          vHas26 = true;
          v26 = addNullable(v26, vr.y2026.jumlah);
        }
      }
      const vStats = buildComparisonStats(v25, vHas26 ? v26 : null);

      asdpSplit = {
        passengers: {
          y2025: p25,
          y2026: p26,
          hasData26: Boolean(paxRow?.y2026.hasData),
          selisih: pStats.selisih,
          pctDisplay: pStats.pctDisplay,
          keterangan: pStats.keterangan,
        },
        vehicles: {
          y2025: v25,
          y2026: vHas26 ? v26 : null,
          hasData26: vHas26,
          selisih: vStats.selisih,
          pctDisplay: vStats.pctDisplay,
          keterangan: vStats.keterangan,
        },
      };
    }

    recapGroups.push({
      roman: spec.roman,
      groupId: spec.groupId,
      title: spec.title,
      rows,
      subtotal: {
        y2025: {masuk: subM25, keluar: subK25, jumlah: subJ25},
        y2026: {masuk: subM26, keluar: subK26, jumlah: subJ26, hasData: subHasData26},
        selisih: subStats.selisih,
        pct: subStats.pct,
        pctDisplay: subStats.pctDisplay,
        keterangan: subStats.keterangan,
      },
      asdpSplit,
    });

    grandM25 = addNullable(grandM25, subM25);
    grandK25 = addNullable(grandK25, subK25);
    grandJ25 = addNullable(grandJ25, subJ25);
    grandM26 = addNullable(grandM26, subM26);
    grandK26 = addNullable(grandK26, subK26);
    grandJ26 = addNullable(grandJ26, subJ26);
    if (subHasData26) grandHasData26 = true;
  }

  const grandMetric25 =
    filters.direction === 'masuk' ? grandM25 : filters.direction === 'keluar' ? grandK25 : grandJ25;
  const grandMetric26 = grandHasData26
    ? filters.direction === 'masuk'
      ? grandM26
      : filters.direction === 'keluar'
        ? grandK26
        : grandJ26
    : null;
  const grandStats = buildComparisonStats(grandMetric25, grandMetric26);

  return {
    selectedDays,
    activeNodes,
    isCustomPeriodAligned: shouldAlignCustomDates,
    isMatchedDaysBasis,
    livePeriodSummary,
    kpi: {
      total2025: kpiTotal2025,
      total2026: kpiTotal2026,
      selisih: kpiStats.selisih,
      pct: kpiStats.pct,
      pctDisplay: kpiStats.pctDisplay,
      has2026Data: kpiTotal2026 !== null,
      filledDays2026,
      totalSelectedDays: selectedDays.length,
    },
    dailySeries,
    nodeSeries,
    shiftComparison: {
      s1_2025: shift1_2025,
      s2_2025: shift2_2025,
      s1_2026: shift1_2026,
      s2_2026: shift2_2026,
    },
    recapGroups,
    grandTotal: {
      y2025: {masuk: grandM25, keluar: grandK25, jumlah: grandJ25},
      y2026: {masuk: grandM26, keluar: grandK26, jumlah: grandJ26, hasData: grandHasData26},
      selisih: grandStats.selisih,
      pct: grandStats.pct,
      pctDisplay: grandStats.pctDisplay,
      keterangan: grandStats.keterangan,
    },
    total2026LogsMatched,
  };
}

export interface DataAuditNote {
  id: string;
  category: 'Kualitas Data 2025' | 'Nama Pos Peta' | 'Kolom Aplikasi';
  title: string;
  detail: string;
}

export const NATARU_AUDIT_NOTES: readonly DataAuditNote[] = [
  {
    id: 'audit-asdp-r2',
    category: 'Kualitas Data 2025',
    title: 'ASDP Roda-2 Arus Tahun Baru (Shift I) Dihitung Ulang',
    detail:
      'Pada sumber DATA 2025, baris "Jumlah Arus Tahun Baru" Shift I tertulis 1.900, padahal penjumlahan harian (1.116 + 963 + 798 + 1.102) adalah 3.979 (total 6.888). Sistem menghitung ulang semua subtotal & grand total langsung dari data harian.',
  },
  {
    id: 'audit-asdp-jan1',
    category: 'Kualitas Data 2025',
    title: 'ASDP 01-01-2026 & Total Keluar/Masuk Tol Kosong',
    detail:
      'Data ASDP tanggal 01-01-2026 kosong di sumber (ditandai "-" / null, bukan 0 palsu pada shift). Total Keluar/Masuk harian Gerbang Tol yang kosong di sumber dihitung otomatis dari penjumlahan Shift I + Shift II.',
  },
  {
    id: 'audit-map-serang',
    category: 'Nama Pos Peta',
    title: 'Gerbang Tol Serang Timur ↔ "Tol Gate Serang" (TOL-02)',
    detail:
      'Pada DATA 2025 bernama "Gerbang Tol Serang Timur", sedangkan titik pin peta bernama "Tol Gate Serang" (TOL-02) tanpa kata "Timur", serta GT Cikupa/Merak memakai awalan "Tol Gate". Keduanya sudah dipetakan otomatis.',
  },
  {
    id: 'audit-map-kadubanen',
    category: 'Nama Pos Peta',
    title: 'Terminal Kadubanen Belum Memiliki Pin TRM Aktif di Peta',
    detail:
      'DATA 2025 memiliki 6 terminal termasuk "Terminal Kadubanen, Kabupaten Pandeglang", namun pada daftar pin peta baru terdapat 5 terminal aktif (TRM-01 s.d. TRM-05); Kadubanen masuk daftar pending koordinat (dengan catatan nama kabupaten di pending tertulis Kab. Tangerang).',
  },
  {
    id: 'audit-map-terminal-suffix',
    category: 'Nama Pos Peta',
    title: 'Suffix Kota/Kabupaten & Spasi Nama Terminal',
    detail:
      'Terminal Pakupatan, Poris Plawad, Terpadu Merak, dan Labuan di peta tidak memakai nama kota/kabupaten; "Terminal Kadu Agung Kab, Lebak" di peta tertulis "Terminal Kaduagung" (tanpa spasi). Seluruh 3 ASDP dipetakan ke pin PLB-01 "Pelabuhan Penyeberangan Merak".',
  },
  {
    id: 'audit-cols-direction',
    category: 'Kolom Aplikasi',
    title: 'Pemetaan Kolom Naik/Turun, Masuk/Keluar, dan ASDP',
    detail:
      'Terminal & Stasiun: Turun -> kolom Masuk, Naik -> kolom Keluar (urutan di sumber Stasiun: Naik dulu lalu Turun). Gerbang Tol: Masuk & Keluar sesuai kolom modal Tol. ASDP 2025 hanya punya Shift I & II (tanpa Masuk/Keluar), sedangkan di app kolom arrivals/departures dipakai untuk Pejalan Kaki / Penumpang Dalam Kendaraan.',
  },
] as const;
