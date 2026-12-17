import type {PassengerHubType, PassengerLog} from '../types/posko';

export type RekapPosModa = Extract<PassengerHubType, 'Stasiun' | 'Terminal' | 'Toll' | 'Pelabuhan' | 'Bandara'>;

export interface RekapPosRegistryItem {
  id: string;
  moda: RekapPosModa;
  name: string;
  shortName: string;
  location: string;
  shift1Officer: string;
  shift1Agency: string;
  shift2Officer: string;
  shift2Agency: string;
  unit: 'penumpang' | 'kendaraan';
  /**
   * Nama/alias tambahan untuk mencocokkan dokumen Firestore `passengerLogs`
   * (poskoName, hubName, atau poskoId) yang mungkin memakai variasi ejaan.
   */
  matchAliases: string[];
  /**
   * Jika true dan hanya ada satu pos untuk moda ini di daftar aktif,
   * seluruh log Firestore dengan hubType yang sama (mis. beberapa gerbang tol)
   * akan ikut terakumulasi ke pos ini bila belum cocok ke pos lain.
   */
  aggregateUnmatchedByModa?: boolean;
}

export const REKAP_POSKO_SCHEDULE_META = {
  skNumber: 'SK Kepala Dishub Provinsi Banten No. B-100.3.3/3670-Dishub.03/2026 (Lampiran II)',
  operationPeriodLabel: '24–31 Desember 2026',
  shift1Label: 'Shift I (08.00–20.00 WIB)',
  shift2Label: 'Shift II (20.00–08.00 WIB)',
} as const;

/**
 * Daftar Pos/Simpul aktif untuk halaman "Rekap Harian per Pos".
 * Untuk menambah Bandara atau Pelabuhan di masa depan, cukup tambahkan objek baru di array ini
 * tanpa perlu mengubah komponen UI atau logika perhitungan.
 */
export const REKAP_POS_REGISTRY: RekapPosRegistryItem[] = [
  {
    id: 'stasiun-merak',
    moda: 'Stasiun',
    name: 'Stasiun Merak',
    shortName: 'Sta. Merak',
    location: 'Kota Cilegon',
    shift1Officer: 'Devi Nourma Rali M.D., SE',
    shift1Agency: 'Dishub Provinsi Banten',
    shift2Officer: 'Krisna Addytiarno',
    shift2Agency: 'PT KAI',
    unit: 'penumpang',
    matchAliases: ['stasiun merak', 'ka merak', 'posko stasiun merak'],
  },
  {
    id: 'stasiun-serang',
    moda: 'Stasiun',
    name: 'Stasiun Serang',
    shortName: 'Sta. Serang',
    location: 'Kota Serang',
    shift1Officer: 'Dwi Artika Ningsih, A.Md',
    shift1Agency: 'Dishub Provinsi Banten',
    shift2Officer: 'Yudha Artad Sriyanto',
    shift2Agency: 'PT KAI',
    unit: 'penumpang',
    matchAliases: ['stasiun serang', 'ka serang', 'posko stasiun serang'],
  },
  {
    id: 'stasiun-rangkasbitung',
    moda: 'Stasiun',
    name: 'Stasiun Rangkasbitung',
    shortName: 'Sta. Rangkas',
    location: 'Kab. Lebak',
    shift1Officer: 'Gilang Hizal, A.Md',
    shift1Agency: 'Dishub Provinsi Banten',
    shift2Officer: 'Eka Heryanto',
    shift2Agency: 'PT KAI',
    unit: 'penumpang',
    matchAliases: ['stasiun rangkasbitung', 'stasiun rangkas', 'rangkasbitung'],
  },
  {
    id: 'terminal-terpadu-merak',
    moda: 'Terminal',
    name: 'Terminal Terpadu Merak',
    shortName: 'TT Merak',
    location: 'Kota Cilegon',
    shift1Officer: 'Irma Amalia Yulianti, SE',
    shift1Agency: 'Dishub Provinsi Banten',
    shift2Officer: 'Nana Yumna, S.M',
    shift2Agency: 'Terminal Tipe A Merak',
    unit: 'penumpang',
    matchAliases: ['terminal terpadu merak', 'terminal merak', 'tt merak'],
  },
  {
    id: 'terminal-pakupatan',
    moda: 'Terminal',
    name: 'Terminal Pakupatan',
    shortName: 'T. Pakupatan',
    location: 'Kota Serang',
    shift1Officer: 'Yuyun Fartini, SE',
    shift1Agency: 'Dishub Provinsi Banten',
    shift2Officer: 'Tanty Utami Effendi, S.Pt',
    shift2Agency: 'Terminal Tipe A Pakupatan',
    unit: 'penumpang',
    matchAliases: ['terminal pakupatan', 'pakupatan'],
  },
  {
    id: 'terminal-kadu-agung',
    moda: 'Terminal',
    name: 'Terminal Kadu Agung',
    shortName: 'T. Kadu Agung',
    location: 'Kab. Lebak',
    shift1Officer: 'Raden Iqbal Anugrah Saputra, SE',
    shift1Agency: 'Dishub Provinsi Banten',
    shift2Officer: 'Achmad Fuadi, A.Md',
    shift2Agency: 'Terminal Tipe A Kadu Agung',
    unit: 'penumpang',
    matchAliases: ['terminal kadu agung', 'terminal kaduagung', 'kadu agung', 'kaduagung'],
  },
  {
    id: 'terminal-labuan',
    moda: 'Terminal',
    name: 'Terminal Labuan',
    shortName: 'T. Labuan',
    location: 'Kab. Pandeglang',
    shift1Officer: 'Eful Saefullah, SE',
    shift1Agency: 'Dishub Provinsi Banten',
    shift2Officer: 'Aan Anugrah, S.Pd',
    shift2Agency: 'Terminal Tipe A Labuan',
    unit: 'penumpang',
    matchAliases: ['terminal labuan', 'labuan'],
  },
  {
    id: 'terminal-poris-plawad',
    moda: 'Terminal',
    name: 'Terminal Poris Plawad',
    shortName: 'T. Poris Plawad',
    location: 'Kota Tangerang',
    shift1Officer: 'Isro, SE',
    shift1Agency: 'Dishub Provinsi Banten',
    shift2Officer: 'Rikza Fatchur Maulana, A.Md. T',
    shift2Agency: 'Terminal Tipe A Poris Plawad',
    unit: 'penumpang',
    matchAliases: ['terminal poris plawad', 'terminal poris', 'poris plawad'],
  },
  {
    id: 'terminal-kadu-banen',
    moda: 'Terminal',
    name: 'Terminal Kadu Banen',
    shortName: 'T. Kadu Banen',
    location: 'Kab. Pandeglang',
    shift1Officer: 'Iros Rahmawati, S.Ak',
    shift1Agency: 'Dishub Provinsi Banten',
    shift2Officer: 'Ria Harlina',
    shift2Agency: 'Dishub Kab. Pandeglang',
    unit: 'penumpang',
    matchAliases: ['terminal kadu banen', 'terminal kadubanen', 'kadu banen', 'kadubanen'],
  },
  {
    id: 'toll-astra-infra',
    moda: 'Toll',
    name: 'PT Astra Infra Toll Road',
    shortName: 'Astra Infra Tol',
    location: 'Jalan tol',
    shift1Officer: 'Dani Syahril Muslim, S.Ds',
    shift1Agency: 'Dishub Provinsi Banten',
    shift2Officer: 'Masnun',
    shift2Agency: 'PT Astra Infra Toll Road',
    unit: 'kendaraan',
    matchAliases: [
      'pt astra infra toll road',
      'pt. astra infra toll road',
      'astra infra toll road',
      'astra infra',
      'jalan tol',
    ],
    aggregateUnmatchedByModa: true,
  },
];

const SHORT_MONTHS_ID = [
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
];

const LONG_MONTHS_ID = [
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
];

const DAYS_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

/**
 * Menghasilkan komponen tanggal/waktu saat ini atau timestamp tertentu di zona WIB (Asia/Jakarta, UTC+7).
 */
export function getWibParts(date: Date = new Date()): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  dateStr: string;
  timeHm: string;
  timeHms: string;
} {
  const wibMs = date.getTime() + 7 * 60 * 60 * 1000;
  const wib = new Date(wibMs);
  const year = wib.getUTCFullYear();
  const month = wib.getUTCMonth() + 1;
  const day = wib.getUTCDate();
  const hour = wib.getUTCHours();
  const minute = wib.getUTCMinutes();
  const second = wib.getUTCSeconds();

  const pad = (n: number) => String(n).padStart(2, '0');
  const dateStr = `${year}-${pad(month)}-${pad(day)}`;
  const timeHm = `${pad(hour)}:${pad(minute)}`;
  const timeHms = `${pad(hour)}:${pad(minute)}:${pad(second)}`;

  return {year, month, day, hour, minute, second, dateStr, timeHm, timeHms};
}

export function getWibTodayDateString(now: Date = new Date()): string {
  return getWibParts(now).dateStr;
}

export function shiftIsoDate(dateStr: string, offsetDays: number): string {
  const [y, m, d] = dateStr.split('-').map((v) => Number(v));
  if (!y || !m || !d) return dateStr;
  const dt = new Date(Date.UTC(y, m - 1, d + offsetDays));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

export function formatShortDateId(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map((v) => Number(v));
  if (!y || !m || !d) return dateStr;
  return `${d} ${SHORT_MONTHS_ID[m - 1] || ''}`;
}

export function formatLongDateId(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map((v) => Number(v));
  if (!y || !m || !d) return dateStr;
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayName = DAYS_ID[dt.getUTCDay()] || '';
  return `${dayName}, ${d} ${LONG_MONTHS_ID[m - 1] || ''} ${y}`;
}

export function formatWibTimestampLong(date: Date | null): string {
  if (!date) return '—';
  const p = getWibParts(date);
  return `${p.day} ${SHORT_MONTHS_ID[p.month - 1]} ${p.timeHm} WIB`;
}

export function formatWibTimeOnly(date: Date | null): string {
  if (!date) return '—';
  return getWibParts(date).timeHm;
}

export function formatNumberId(value: number): string {
  return Math.round(value).toLocaleString('id-ID');
}

export function formatDeltaPercentId(deltaPct: number | null): string {
  if (deltaPct === null || !Number.isFinite(deltaPct)) return '—';
  const absFormatted = Math.abs(deltaPct).toLocaleString('id-ID', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  if (deltaPct > 0.0001) return `+${absFormatted}%`;
  if (deltaPct < -0.0001) return `−${absFormatted}%`;
  return `0,0%`;
}

export interface ActiveShiftOfficerInfo {
  shiftNumber: 1 | 2 | null;
  officerName: string;
  subtitle: string;
  isPendingSchedule: boolean;
}

/**
 * Menentukan Petugas Penginput berdasarkan jam input terakhir (WIB):
 * - Shift I = 08.00–19.59 (petugas Dishub Provinsi Banten)
 * - Shift II = 20.00–07.59 (petugas instansi pengelola pos)
 * Jika belum ada input pada tanggal terpilih, tampilkan petugas Shift I beserta keterangan jadwal kedua shift.
 */
export function resolvePosInputOfficer(
  pos: RekapPosRegistryItem,
  lastInputAt: Date | null
): ActiveShiftOfficerInfo {
  if (!lastInputAt) {
    return {
      shiftNumber: null,
      officerName: pos.shift1Officer,
      subtitle: `Shift 1 (08.00–20.00): ${pos.shift1Agency} · Shift 2 (20.00–08.00): ${pos.shift2Officer} (${pos.shift2Agency})`,
      isPendingSchedule: true,
    };
  }
  const {hour} = getWibParts(lastInputAt);
  if (hour >= 8 && hour < 20) {
    return {
      shiftNumber: 1,
      officerName: pos.shift1Officer,
      subtitle: `Shift 1 · ${pos.shift1Agency}`,
      isPendingSchedule: false,
    };
  }
  return {
    shiftNumber: 2,
    officerName: pos.shift2Officer,
    subtitle: `Shift 2 · ${pos.shift2Agency}`,
    isPendingSchedule: false,
  };
}

function normalizeLabel(value: string | undefined | null): string {
  return (value || '')
    .toLowerCase()
    .replace(/\./g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractLogTimestamp(log: PassengerLog): Date | null {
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

export function extractLogMetricValue(
  log: PassengerLog,
  unit: 'penumpang' | 'kendaraan'
): number {
  if (unit === 'kendaraan') {
    const vehicleTotal =
      Number(log.vehicleCount || 0) ||
      Number(log.vehiclesIn || 0) + Number(log.vehiclesOut || 0);
    if (vehicleTotal > 0) return vehicleTotal;
    return Number(log.totalPassengers || 0);
  }
  const passengerTotal =
    Number(log.totalPassengers || 0) ||
    Number(log.arrivals || 0) + Number(log.departures || 0);
  return passengerTotal;
}

export function matchLogToRegistryPos(
  log: PassengerLog,
  registry: RekapPosRegistryItem[]
): RekapPosRegistryItem | null {
  const hubNorm = normalizeLabel(log.hubName);
  const poskoNorm = normalizeLabel(log.poskoName);
  const idNorm = normalizeLabel(log.poskoId);

  for (const pos of registry) {
    if (idNorm && idNorm === pos.id) return pos;
    const candidates = [normalizeLabel(pos.name), ...pos.matchAliases.map(normalizeLabel)];
    if (
      candidates.some(
        (alias) =>
          alias &&
          (hubNorm === alias ||
            poskoNorm === alias ||
            hubNorm.includes(alias) ||
            poskoNorm.includes(alias))
      )
    ) {
      return pos;
    }
  }

  // Fallback jika moda memiliki 1 pos pengumpul (contoh: seluruh gerbang tol masuk ke PT Astra Infra Toll Road)
  const fallbackByModa = registry.filter(
    (pos) => pos.moda === log.hubType && pos.aggregateUnmatchedByModa
  );
  if (fallbackByModa.length === 1) {
    return fallbackByModa[0];
  }

  return null;
}

export interface RekapPosRow {
  pos: RekapPosRegistryItem;
  totalH1: number | null;
  totalSelected: number | null;
  deltaPct: number | null;
  status: 'up' | 'down' | 'flat' | 'pending' | 'new' | 'empty';
  lastInputAt: Date | null;
  officerInfo: ActiveShiftOfficerInfo;
  isDemoData: boolean;
}

export interface RekapHarianSummary {
  reportedCount: number;
  totalPosCount: number;
  upCount: number;
  downCount: number;
  pendingCount: number;
  /** Total penumpang Stasiun + Terminal pada tanggal terpilih (null jika belum ada input) */
  totalPassengersSelected: number | null;
  /** Selisih % penumpang hanya untuk pos Stasiun+Terminal yang punya data di kedua hari */
  passengersDeltaPct: number | null;
  passengersComparableCount: number;
  /** Total kendaraan Toll pada tanggal terpilih (null jika belum ada input) */
  totalTollSelected: number | null;
  /** Selisih % kendaraan Toll hanya untuk pos Toll yang punya data di kedua hari */
  tollDeltaPct: number | null;
  tollComparableCount: number;
}

export interface RekapHarianComputed {
  selectedDate: string;
  previousDate: string;
  isSelectedToday: boolean;
  labelSelected: string;
  labelPrevious: string;
  rows: RekapPosRow[];
  summary: RekapHarianSummary;
  hasAnyDataInPeriod: boolean;
  usingDemoData: boolean;
}

export function computeRekapHarianPerPos(params: {
  selectedDate: string;
  todayDate: string;
  registry?: RekapPosRegistryItem[];
  liveLogs: PassengerLog[];
  demoLogs?: PassengerLog[];
}): RekapHarianComputed {
  const {
    selectedDate,
    todayDate,
    registry = REKAP_POS_REGISTRY,
    liveLogs,
    demoLogs = [],
  } = params;

  const previousDate = shiftIsoDate(selectedDate, -1);
  const isSelectedToday = selectedDate === todayDate;
  const labelSelected = isSelectedToday ? 'Hari ini' : formatShortDateId(selectedDate);
  const labelPrevious = isSelectedToday ? 'Kemarin' : formatShortDateId(previousDate);

  type Bucket = {
    sum: number;
    count: number;
    lastInputAt: Date | null;
    isDemo: boolean;
  };

  const liveMap = new Map<string, Bucket>();
  const demoMap = new Map<string, Bucket>();

  const accumulateInto = (
    target: Map<string, Bucket>,
    logs: PassengerLog[],
    isDemo: boolean
  ) => {
    for (const log of logs) {
      if (log.logDate !== selectedDate && log.logDate !== previousDate) continue;
      const matched = matchLogToRegistryPos(log, registry);
      if (!matched) continue;
      const key = `${matched.id}::${log.logDate}`;
      const prev = target.get(key) || {
        sum: 0,
        count: 0,
        lastInputAt: null,
        isDemo,
      };
      const metricVal = extractLogMetricValue(log, matched.unit);
      const ts = extractLogTimestamp(log);
      let nextLast = prev.lastInputAt;
      if (ts && (!nextLast || ts.getTime() > nextLast.getTime())) {
        nextLast = ts;
      }
      target.set(key, {
        sum: prev.sum + metricVal,
        count: prev.count + 1,
        lastInputAt: nextLast,
        isDemo,
      });
    }
  };

  accumulateInto(liveMap, liveLogs, false);
  accumulateInto(demoMap, demoLogs, true);

  // Gunakan data live Firestore apabila ada untuk pasangan (pos, tanggal);
  // jika belum ada sama sekali pada tanggal tersebut, fallback ke demoLogs bila tersedia.
  const pickBucket = (posId: string, dateStr: string): Bucket | null => {
    const key = `${posId}::${dateStr}`;
    const live = liveMap.get(key);
    if (live && live.count > 0) return live;
    const demo = demoMap.get(key);
    if (demo && demo.count > 0) return demo;
    return null;
  };

  let usingDemoData = false;
  let reportedCount = 0;
  let upCount = 0;
  let downCount = 0;
  let pendingCount = 0;

  let passengersSumSelected = 0;
  let passengersHasSelected = false;
  let passengersComparableSelected = 0;
  let passengersComparableH1 = 0;
  let passengersComparableCount = 0;

  let tollSumSelected = 0;
  let tollHasSelected = false;
  let tollComparableSelected = 0;
  let tollComparableH1 = 0;
  let tollComparableCount = 0;

  const rows: RekapPosRow[] = registry.map((pos) => {
    const bSelected = pickBucket(pos.id, selectedDate);
    const bPrev = pickBucket(pos.id, previousDate);

    if (bSelected?.isDemo || bPrev?.isDemo) {
      usingDemoData = true;
    }

    const totalSelected = bSelected ? bSelected.sum : null;
    const totalH1 = bPrev ? bPrev.sum : null;

    let deltaPct: number | null = null;
    if (totalSelected !== null && totalH1 !== null && totalH1 > 0) {
      deltaPct = ((totalSelected - totalH1) / totalH1) * 100;
    }

    let status: RekapPosRow['status'] = 'empty';
    if (totalSelected !== null && totalH1 !== null) {
      if (deltaPct !== null && deltaPct > 0.0001) {
        status = 'up';
        upCount += 1;
      } else if (deltaPct !== null && deltaPct < -0.0001) {
        status = 'down';
        downCount += 1;
      } else {
        status = 'flat';
      }
    } else if (totalSelected !== null && totalH1 === null) {
      status = 'new';
    } else if (totalSelected === null && totalH1 !== null) {
      status = 'pending';
    } else {
      status = 'empty';
    }

    if (totalSelected !== null) {
      reportedCount += 1;
    } else {
      pendingCount += 1;
    }

    if (pos.unit === 'penumpang') {
      if (totalSelected !== null) {
        passengersSumSelected += totalSelected;
        passengersHasSelected = true;
      }
      if (totalSelected !== null && totalH1 !== null) {
        passengersComparableSelected += totalSelected;
        passengersComparableH1 += totalH1;
        passengersComparableCount += 1;
      }
    } else if (pos.unit === 'kendaraan') {
      if (totalSelected !== null) {
        tollSumSelected += totalSelected;
        tollHasSelected = true;
      }
      if (totalSelected !== null && totalH1 !== null) {
        tollComparableSelected += totalSelected;
        tollComparableH1 += totalH1;
        tollComparableCount += 1;
      }
    }

    const lastInputAt = bSelected?.lastInputAt ?? null;
    const officerInfo = resolvePosInputOfficer(pos, lastInputAt);

    return {
      pos,
      totalH1,
      totalSelected,
      deltaPct,
      status,
      lastInputAt,
      officerInfo,
      isDemoData: Boolean(bSelected?.isDemo || bPrev?.isDemo),
    };
  });

  const passengersDeltaPct =
    passengersComparableCount > 0 && passengersComparableH1 > 0
      ? ((passengersComparableSelected - passengersComparableH1) / passengersComparableH1) * 100
      : null;

  const tollDeltaPct =
    tollComparableCount > 0 && tollComparableH1 > 0
      ? ((tollComparableSelected - tollComparableH1) / tollComparableH1) * 100
      : null;

  const hasAnyDataInPeriod = rows.some(
    (r) => r.totalSelected !== null || r.totalH1 !== null
  );

  return {
    selectedDate,
    previousDate,
    isSelectedToday,
    labelSelected,
    labelPrevious,
    rows,
    summary: {
      reportedCount,
      totalPosCount: registry.length,
      upCount,
      downCount,
      pendingCount,
      totalPassengersSelected: passengersHasSelected ? passengersSumSelected : null,
      passengersDeltaPct,
      passengersComparableCount,
      totalTollSelected: tollHasSelected ? tollSumSelected : null,
      tollDeltaPct,
      tollComparableCount,
    },
    hasAnyDataInPeriod,
    usingDemoData,
  };
}
