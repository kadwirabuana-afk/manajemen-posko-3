import {
  isPassengerLocationType,
  isPosPjlType,
  type Attendance,
  type PassengerLog,
  type Posko,
  type PoskoChatMessage,
} from '../types/posko';
import type {AsdpPredictionSnapshot} from './bantenAsdp';
import type {VesselLayerFilter} from './bantenAis';
import type {
  BantenCorridorTrafficReport,
  TomTomTrafficIncident,
} from './bantenTraffic';
import {BANTEN_WEATHER_POINT_TOTAL, type BantenWeatherSnapshot} from './bantenWeather';
import {
  extractTimestampMs,
  getTodayDateString,
  isActivePresenceStatus,
} from './validation';

export function normalizeMatchKey(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function doesLogMatchPosko(log: PassengerLog, posko: Posko): boolean {
  if (log.poskoId && posko.id && log.poskoId === posko.id) return true;
  if (log.hubType && posko.type && log.hubType !== posko.type) return false;

  const posName = normalizeMatchKey(posko.name || '');
  const posCode = normalizeMatchKey(posko.code || '');
  const hubName = normalizeMatchKey(log.hubName || '');
  const logPoskoName = normalizeMatchKey(log.poskoName || '');

  if (posCode && posCode.length >= 3 && (hubName === posCode || logPoskoName === posCode)) {
    return true;
  }

  if (posName && posName.length >= 4) {
    if (
      hubName === posName ||
      logPoskoName === posName ||
      (hubName.length >= 5 && (posName.includes(hubName) || hubName.includes(posName))) ||
      (logPoskoName.length >= 5 && (posName.includes(logPoskoName) || logPoskoName.includes(posName)))
    ) {
      return true;
    }
  }

  return false;
}

export function doesAttendanceMatchPosko(att: Attendance, posko: Posko): boolean {
  if (att.poskoId && posko.id && att.poskoId === posko.id) return true;
  const attPosName = normalizeMatchKey(att.poskoName || '');
  const posName = normalizeMatchKey(posko.name || '');
  if (!attPosName || !posName || posName.length < 4) return false;
  return attPosName === posName || attPosName.includes(posName) || posName.includes(attPosName);
}

export function extractTollVehicleTotal(log: PassengerLog): number {
  const fromSum = (log.arrivals || 0) + (log.departures || 0);
  return Math.max(0, log.vehicleCount || 0, log.totalPassengers || 0, fromSum);
}

export interface OperationalRecapSummary {
  posPamPoints: Posko[];
  posPjlPoints: Posko[];
  dataHubPoints: Posko[];
  presentPoskoCount: number;
  presentPjlCount: number;
  reportedHubCount: number;
  /** Penumpang murni (Terminal, Stasiun, Pelabuhan, Bandara — tidak mencampur kendaraan Tol) */
  passengerTotal: number;
  passengerArrivals: number;
  passengerDepartures: number;
  /** Arus kendaraan Gerbang Tol */
  tollVehiclesTotal: number;
  tollMasuk: number;
  tollKeluar: number;
  /** Armada/kendaraan di simpul non-tol (bus, kereta, kapal, R2/R4 ASDP) */
  otherVehiclesTotal: number;
  /** Total kendaraan keseluruhan (Tol + armada simpul lain) */
  totalVehiclesAll: number;
  /** Gabungan penumpang + kendaraan tol (untuk kompatibilitas pembanding umum jika diperlukan) */
  combinedMovementTotal: number;
}

export function computeOperationalRecap({
  poskos,
  attendances,
  passengerLogs,
  todayDate = getTodayDateString(),
}: {
  poskos: Posko[];
  attendances: Attendance[];
  passengerLogs: PassengerLog[];
  todayDate?: string;
}): OperationalRecapSummary {
  const posPamPoints = poskos.filter((p) => !isPassengerLocationType(p.type));
  const posPjlPoints = poskos.filter((p) => isPosPjlType(p.type));
  const dataHubPoints = poskos.filter((p) => isPassengerLocationType(p.type));

  const activeTodayAttendances = attendances.filter(
    (att) => att.checkInDate === todayDate && isActivePresenceStatus(att.dutyStatus)
  );

  const presentPoskoCount = posPamPoints.filter((p) =>
    activeTodayAttendances.some((att) => doesAttendanceMatchPosko(att, p))
  ).length;

  const presentPjlCount = posPjlPoints.filter((p) =>
    activeTodayAttendances.some((att) => doesAttendanceMatchPosko(att, p))
  ).length;

  const reportedHubCount = dataHubPoints.filter((hub) =>
    passengerLogs.some((log) => doesLogMatchPosko(log, hub))
  ).length;

  let passengerTotal = 0;
  let passengerArrivals = 0;
  let passengerDepartures = 0;
  let tollVehiclesTotal = 0;
  let tollMasuk = 0;
  let tollKeluar = 0;
  let otherVehiclesTotal = 0;

  for (const log of passengerLogs) {
    if (log.hubType === 'Toll') {
      tollVehiclesTotal += extractTollVehicleTotal(log);
      tollMasuk += Math.max(0, log.departures || 0);
      tollKeluar += Math.max(0, log.arrivals || 0);
    } else {
      const pax = Math.max(
        0,
        log.totalPassengers ?? (log.arrivals || 0) + (log.departures || 0)
      );
      passengerTotal += pax;
      passengerArrivals += Math.max(0, log.arrivals || 0);
      passengerDepartures += Math.max(0, log.departures || 0);
      otherVehiclesTotal += Math.max(0, log.vehicleCount || 0);
    }
  }

  const totalVehiclesAll = tollVehiclesTotal + otherVehiclesTotal;

  return {
    posPamPoints,
    posPjlPoints,
    dataHubPoints,
    presentPoskoCount,
    presentPjlCount,
    reportedHubCount,
    passengerTotal,
    passengerArrivals,
    passengerDepartures,
    tollVehiclesTotal,
    tollMasuk,
    tollKeluar,
    otherVehiclesTotal,
    totalVehiclesAll,
    combinedMovementTotal: passengerTotal + tollVehiclesTotal,
  };
}

export interface LalinStatusRecap {
  lancar: number;
  ramai: number;
  padat: number;
  macet: number;
  rekayasa: number;
  darurat: number;
  pjlAlert: number;
  totalCorridors: number;
  isSyncing: boolean;
  hasData: boolean;
}

const RECENT_CHAT_WINDOW_MS = 6 * 60 * 60 * 1000;

export function computeLalinStatusRecap({
  corridors,
  poskoChats = [],
  tomTomIncidents = [],
  loading = false,
  nowMs = Date.now(),
}: {
  corridors: BantenCorridorTrafficReport[];
  poskoChats?: PoskoChatMessage[];
  tomTomIncidents?: TomTomTrafficIncident[];
  loading?: boolean;
  nowMs?: number;
}): LalinStatusRecap {
  let lancar = 0;
  let ramai = 0;
  let padat = 0;
  let macet = 0;
  let rekayasa = 0;
  let darurat = 0;
  let pjlAlert = 0;

  for (const c of corridors) {
    if (c.level === 'Macet') macet += 1;
    else if (c.level === 'Padat') padat += 1;
    else lancar += 1;
  }

  // Incorporate latest active status per posko from recent Posko Chats (last 6 hours)
  const latestByPosko = new Map<string, PoskoChatMessage>();
  for (const msg of poskoChats) {
    const ts = extractTimestampMs(msg.createdAt) ?? 0;
    if (ts > 0 && nowMs - ts > RECENT_CHAT_WINDOW_MS) continue;
    const key = msg.poskoId || msg.poskoName;
    if (!key) continue;
    const prev = latestByPosko.get(key);
    const prevTs = prev ? extractTimestampMs(prev.createdAt) ?? 0 : -1;
    if (!prev || ts >= prevTs) {
      latestByPosko.set(key, msg);
    }
  }

  for (const msg of latestByPosko.values()) {
    switch (msg.condition) {
      case 'Ramai Lancar':
        ramai += 1;
        break;
      case 'Rekayasa Lalin':
        rekayasa += 1;
        break;
      case 'Kejadian Darurat':
        darurat += 1;
        break;
      case 'Kereta Lewat':
        pjlAlert += 1;
        break;
      case 'Macet':
        macet += 1;
        break;
      case 'Padat':
        padat += 1;
        break;
      default:
        break;
    }
  }

  // Incorporate active TomTom severe road incidents (magnitude 3 = major, 4 = indefinite/road closed)
  for (const inc of tomTomIncidents) {
    if (inc.magnitudeOfDelay >= 3) {
      darurat += 1;
    }
  }

  const totalCorridors = corridors.length;
  const hasData = totalCorridors > 0 || latestByPosko.size > 0 || tomTomIncidents.length > 0;
  const isSyncing = Boolean(loading && !hasData);

  return {
    lancar,
    ramai,
    padat,
    macet,
    rekayasa,
    darurat,
    pjlAlert,
    totalCorridors,
    isSyncing,
    hasData,
  };
}

export function getFilteredSeaVesselCount(
  asdpSnapshot: AsdpPredictionSnapshot | null | undefined,
  vesselFilter: VesselLayerFilter
): number {
  if (!asdpSnapshot) return 0;
  if (vesselFilter === 'ASDP_ONLY') return asdpSnapshot.vessels.length;
  if (vesselFilter === 'NON_ASDP_ONLY') return asdpSnapshot.nonAsdpVessels.length;
  return asdpSnapshot.totalSeaVesselsCount;
}

export function getWeatherPointCount(
  weatherSnapshot: BantenWeatherSnapshot | null | undefined
): number {
  if (!weatherSnapshot) return BANTEN_WEATHER_POINT_TOTAL;
  return weatherSnapshot.regions.length + weatherSnapshot.marineZones.length;
}
