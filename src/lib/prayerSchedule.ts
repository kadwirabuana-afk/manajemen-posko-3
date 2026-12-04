export type PrayerId = 'imsak' | 'subuh' | 'terbit' | 'dzuhur' | 'ashar' | 'maghrib' | 'isya';
export type WajibPrayerId = 'subuh' | 'dzuhur' | 'ashar' | 'maghrib' | 'isya';

export interface PrayerLocationTarget {
  key: string;
  label: string;
  subLabel?: string;
  lat: number;
  lng: number;
  source: 'gps' | 'assigned' | 'posko' | 'default';
  poskoId?: string;
}

export interface PrayerTimeEntry {
  id: PrayerId;
  name: string;
  isWajib: boolean;
  minutesFromMidnight: number;
  time: string;
}

export interface ActivePrayerArrival {
  id: WajibPrayerId;
  name: string;
  time: string;
  minutesSinceArrival: number;
  dedupKey: string;
}

export interface ComputedPrayerSchedule {
  location: PrayerLocationTarget;
  dateStr: string;
  dateLabel: string;
  timeZoneOffsetHours: number;
  timeZoneLabel: 'WIB' | 'WITA' | 'WIT';
  nowMinutes: number;
  nowTimeStr: string;
  entries: PrayerTimeEntry[];
  wajibEntries: PrayerTimeEntry[];
  nextPrayer: {
    id: WajibPrayerId;
    name: string;
    time: string;
    minutesRemaining: number;
    countdownLabel: string;
    isTomorrow: boolean;
  };
  arrivedPrayer: ActivePrayerArrival | null;
}

export const DEFAULT_BANTEN_PRAYER_LOCATION: PrayerLocationTarget = {
  key: 'default-serang',
  label: 'Kota Serang · Provinsi Banten',
  subLabel: 'Posko Induk Provinsi Banten',
  lat: -6.12,
  lng: 106.1503,
  source: 'default',
};

const PRAYER_PREF_STORAGE_KEY = 'poskolalin_prayer_location_pref';
const PRAYER_NOTIF_ENABLED_STORAGE_KEY = 'poskolalin_prayer_notif_enabled';
const PRAYER_NOTIFIED_STORAGE_KEY = 'poskolalin_prayer_notified_keys';

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

function dsin(d: number): number {
  return Math.sin(d * DEG2RAD);
}

function dcos(d: number): number {
  return Math.cos(d * DEG2RAD);
}

function dtan(d: number): number {
  return Math.tan(d * DEG2RAD);
}

function darccos(x: number): number {
  const clamped = Math.max(-1, Math.min(1, x));
  return Math.acos(clamped) * RAD2DEG;
}

function darctan2(y: number, x: number): number {
  return Math.atan2(y, x) * RAD2DEG;
}

function darccot(x: number): number {
  return Math.atan(1 / x) * RAD2DEG;
}

function fixAngle(a: number): number {
  return a - 360 * Math.floor(a / 360);
}

function fixHour(a: number): number {
  return a - 24 * Math.floor(a / 24);
}

function julianDate(year: number, month: number, day: number): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const a = Math.floor(y / 100);
  const b = 2 - a + Math.floor(a / 4);
  return (
    Math.floor(365.25 * (y + 4716)) +
    Math.floor(30.6001 * (m + 1)) +
    day +
    b -
    1524.5
  );
}

function sunPosition(jd: number): {declination: number; equationOfTimeHours: number} {
  const d = jd - 2451545.0;
  const g = fixAngle(357.529 + 0.98560028 * d);
  const q = fixAngle(280.459 + 0.98564736 * d);
  const l = fixAngle(q + 1.915 * dsin(g) + 0.02 * dsin(2 * g));

  const e = 23.439 - 0.00000036 * d;
  const ra = darctan2(dcos(e) * dsin(l), dcos(l)) / 15;
  const eqt = q / 15 - fixHour(ra);
  const decl = Math.asin(dsin(e) * dsin(l)) * RAD2DEG;
  return {declination: decl, equationOfTimeHours: eqt};
}

function midDayHours(jd: number, dayFraction: number): number {
  const {equationOfTimeHours} = sunPosition(jd + dayFraction);
  return fixHour(12 - equationOfTimeHours);
}

function sunAngleTimeHours(
  jd: number,
  lat: number,
  angleDeg: number,
  dayFraction: number,
  direction: 'ccw' | 'cw'
): number {
  const {declination} = sunPosition(jd + dayFraction);
  const noon = midDayHours(jd, dayFraction);
  const numerator = -dsin(angleDeg) - dsin(declination) * dsin(lat);
  const denominator = dcos(declination) * dcos(lat);
  if (Math.abs(denominator) < 1e-9) return noon;
  const ratio = Math.max(-1, Math.min(1, numerator / denominator));
  const t = darccos(ratio) / 15;
  return noon + (direction === 'ccw' ? -t : t);
}

function asrTimeHours(jd: number, lat: number, shadowFactor: number, dayFraction: number): number {
  const {declination} = sunPosition(jd + dayFraction);
  const angle = -darccot(shadowFactor + dtan(Math.abs(lat - declination)));
  return sunAngleTimeHours(jd, lat, angle, dayFraction, 'cw');
}

function getIndonesiaTimeZoneForLng(lng: number): {
  offsetHours: number;
  label: 'WIB' | 'WITA' | 'WIT';
  ianaZone: string;
} {
  if (lng >= 126.5) {
    return {offsetHours: 9, label: 'WIT', ianaZone: 'Asia/Jayapura'};
  }
  if (lng >= 114.5) {
    return {offsetHours: 8, label: 'WITA', ianaZone: 'Asia/Makassar'};
  }
  return {offsetHours: 7, label: 'WIB', ianaZone: 'Asia/Jakarta'};
}

function getWallClockInZone(
  date: Date,
  offsetHours: number
): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  dateStr: string;
  dateLabel: string;
} {
  const shifted = new Date(date.getTime() + offsetHours * 3600 * 1000);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  const hour = shifted.getUTCHours();
  const minute = shifted.getUTCMinutes();
  const second = shifted.getUTCSeconds();

  const pad = (n: number) => String(n).padStart(2, '0');
  const dateStr = `${year}-${pad(month)}-${pad(day)}`;

  const months = [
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
  const days = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  const dow = days[shifted.getUTCDay()];
  const dateLabel = `${dow}, ${day} ${months[month - 1]} ${year}`;

  return {year, month, day, hour, minute, second, dateStr, dateLabel};
}

export function formatMinutesToHHMM(totalMinutes: number): string {
  const normalized = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatPrayerCountdown(minutesRemaining: number): string {
  const mins = Math.max(0, Math.round(minutesRemaining));
  if (mins === 0) return 'Saat ini';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m} mnt lagi`;
  if (m === 0) return `${h} jam lagi`;
  return `${h} jam ${m} mnt lagi`;
}

/**
 * Menghitung Jadwal Sholat Standar Kementerian Agama RI (Kemenag RI)
 * Parameter:
 * - Subuh: 20°
 * - Isya: 18°
 * - Ashar: Syafi'i (bayangan = 1)
 * - Ihtiyat: +2 menit (Terbit -2 menit, Imsak Subuh -10 menit)
 */
export function computePrayerScheduleForLocation(
  location: PrayerLocationTarget,
  nowDate: Date = new Date()
): ComputedPrayerSchedule {
  const tz = getIndonesiaTimeZoneForLng(location.lng);
  const wall = getWallClockInZone(nowDate, tz.offsetHours);
  const jd = julianDate(wall.year, wall.month, wall.day) - location.lng / (15 * 24);

  // Two-pass refinement for sub-minute astronomical accuracy
  let fajrH = sunAngleTimeHours(jd, location.lat, 20, 5 / 24, 'ccw');
  let sunriseH = sunAngleTimeHours(jd, location.lat, 0.833, 6 / 24, 'ccw');
  let dhuhrH = midDayHours(jd, 12 / 24);
  let asrH = asrTimeHours(jd, location.lat, 1, 15 / 24);
  let maghribH = sunAngleTimeHours(jd, location.lat, 0.833, 18 / 24, 'cw');
  let ishaH = sunAngleTimeHours(jd, location.lat, 18, 19 / 24, 'cw');

  fajrH = sunAngleTimeHours(jd, location.lat, 20, fajrH / 24, 'ccw');
  sunriseH = sunAngleTimeHours(jd, location.lat, 0.833, sunriseH / 24, 'ccw');
  dhuhrH = midDayHours(jd, dhuhrH / 24);
  asrH = asrTimeHours(jd, location.lat, 1, asrH / 24);
  maghribH = sunAngleTimeHours(jd, location.lat, 0.833, maghribH / 24, 'cw');
  ishaH = sunAngleTimeHours(jd, location.lat, 18, ishaH / 24, 'cw');

  const tzAdjust = tz.offsetHours - location.lng / 15;
  const toLocalMinutes = (solarHour: number, ihtiyatMin: number) =>
    Math.round((solarHour + tzAdjust) * 60 + ihtiyatMin);

  const subuhMin = toLocalMinutes(fajrH, 2);
  const imsakMin = subuhMin - 10;
  const terbitMin = toLocalMinutes(sunriseH, -2);
  const dzuhurMin = toLocalMinutes(dhuhrH, 2);
  const asharMin = toLocalMinutes(asrH, 2);
  const maghribMin = toLocalMinutes(maghribH, 2);
  const isyaMin = toLocalMinutes(ishaH, 2);

  const entries: PrayerTimeEntry[] = [
    {
      id: 'imsak',
      name: 'Imsak',
      isWajib: false,
      minutesFromMidnight: imsakMin,
      time: formatMinutesToHHMM(imsakMin),
    },
    {
      id: 'subuh',
      name: 'Subuh',
      isWajib: true,
      minutesFromMidnight: subuhMin,
      time: formatMinutesToHHMM(subuhMin),
    },
    {
      id: 'terbit',
      name: 'Terbit',
      isWajib: false,
      minutesFromMidnight: terbitMin,
      time: formatMinutesToHHMM(terbitMin),
    },
    {
      id: 'dzuhur',
      name: 'Dzuhur',
      isWajib: true,
      minutesFromMidnight: dzuhurMin,
      time: formatMinutesToHHMM(dzuhurMin),
    },
    {
      id: 'ashar',
      name: 'Ashar',
      isWajib: true,
      minutesFromMidnight: asharMin,
      time: formatMinutesToHHMM(asharMin),
    },
    {
      id: 'maghrib',
      name: 'Maghrib',
      isWajib: true,
      minutesFromMidnight: maghribMin,
      time: formatMinutesToHHMM(maghribMin),
    },
    {
      id: 'isya',
      name: 'Isya',
      isWajib: true,
      minutesFromMidnight: isyaMin,
      time: formatMinutesToHHMM(isyaMin),
    },
  ];

  const wajibEntries = entries.filter((e) => e.isWajib);
  const nowMinutes = wall.hour * 60 + wall.minute;
  const pad = (n: number) => String(n).padStart(2, '0');
  const nowTimeStr = `${pad(wall.hour)}:${pad(wall.minute)}`;

  let arrivedPrayer: ActivePrayerArrival | null = null;
  for (const w of wajibEntries) {
    const diff = nowMinutes - w.minutesFromMidnight;
    if (diff >= 0 && diff <= 4) {
      arrivedPrayer = {
        id: w.id as WajibPrayerId,
        name: w.name,
        time: w.time,
        minutesSinceArrival: diff,
        dedupKey: `${wall.dateStr}:${w.id}:${location.key}`,
      };
      break;
    }
  }

  let nextEntry = wajibEntries.find((w) => w.minutesFromMidnight > nowMinutes);
  let isTomorrow = false;
  let minutesRemaining = 0;

  if (nextEntry) {
    minutesRemaining = nextEntry.minutesFromMidnight - nowMinutes;
  } else {
    isTomorrow = true;
    nextEntry = wajibEntries[0];
    minutesRemaining = 1440 - nowMinutes + nextEntry.minutesFromMidnight;
  }

  return {
    location,
    dateStr: wall.dateStr,
    dateLabel: wall.dateLabel,
    timeZoneOffsetHours: tz.offsetHours,
    timeZoneLabel: tz.label,
    nowMinutes,
    nowTimeStr,
    entries,
    wajibEntries,
    nextPrayer: {
      id: nextEntry.id as WajibPrayerId,
      name: nextEntry.name,
      time: nextEntry.time,
      minutesRemaining,
      countdownLabel: formatPrayerCountdown(minutesRemaining),
      isTomorrow,
    },
    arrivedPrayer,
  };
}

export function loadPrayerLocationPref(): string {
  if (typeof window === 'undefined') return 'auto';
  try {
    return window.localStorage.getItem(PRAYER_PREF_STORAGE_KEY) || 'auto';
  } catch {
    return 'auto';
  }
}

export function savePrayerLocationPref(pref: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PRAYER_PREF_STORAGE_KEY, pref);
  } catch {
    // Ignore storage error
  }
}

export function isPrayerNotificationEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(PRAYER_NOTIF_ENABLED_STORAGE_KEY) !== '0';
  } catch {
    return true;
  }
}

export function setPrayerNotificationEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PRAYER_NOTIF_ENABLED_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage error
  }
}

export function hasPrayerNotifFired(dedupKey: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.localStorage.getItem(PRAYER_NOTIFIED_STORAGE_KEY);
    if (!raw) return false;
    const list = JSON.parse(raw) as unknown;
    return Array.isArray(list) && list.includes(dedupKey);
  } catch {
    return false;
  }
}

export function markPrayerNotifFired(dedupKey: string): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(PRAYER_NOTIFIED_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    const list = Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string')
      : [];
    if (!list.includes(dedupKey)) {
      const trimmed = [...list.slice(-30), dedupKey];
      window.localStorage.setItem(PRAYER_NOTIFIED_STORAGE_KEY, JSON.stringify(trimmed));
    }
  } catch {
    // Ignore storage error
  }
}
