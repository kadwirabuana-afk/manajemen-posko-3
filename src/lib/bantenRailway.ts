import type {LatLngPoint} from './bantenTraffic.ts';
import {
  BANTEN_RAIL_COORDINATES,
  BANTEN_RAIL_LENGTH_METERS,
  BANTEN_RAIL_RK_INDEX,
} from './bantenRailGeometry.ts';

export type TrainServiceType =
  | 'KRL_COMMUTER'
  | 'LOKAL_MERAK'
  | 'KA_BANDARA'
  | 'KA_BARANG'
  | 'LANGSIR_KHUSUS';
export type TrainDirection = 'TO_MERAK' | 'TO_JAKARTA';
export type TrainRuntimeStatus = 'SCHEDULED' | 'AT_STATION' | 'IN_TRANSIT';
export type RailCorridorGroup = 'BANTEN_UTAMA' | 'CABANG_INDUSTRI' | 'TANGERANG_BANDARA';
export type FreightCargoCategory =
  | 'Peti Kemas'
  | 'Logistik'
  | 'Curah / Baja'
  | 'Langsir / Khusus';
export type FreightSimScenario = 'ALL_SIM' | 'UJI_COBA' | 'LANGSIRAN_KHUSUS';

export interface RoadQueueImpactEstimate {
  severity: 'RENDAH' | 'SEDANG' | 'TINGGI';
  queueMetersMin: number;
  queueMetersMax: number;
  delayMinutesMin: number;
  delayMinutesMax: number;
  summaryText: string;
}

export interface FreightFieldReportRecord {
  id: string;
  chatId: string;
  poskoId: string;
  poskoCode: string;
  poskoName: string;
  senderLabel: string;
  corridorName: string;
  pjlId: string | null;
  pjlName: string;
  cargoCategory: FreightCargoCategory;
  trainCode: string;
  directionText: string;
  queueImpact: RoadQueueImpactEstimate;
  lat: number;
  lng: number;
  notes: string;
  createdAtMs: number;
  relativeTimeText: string;
  isActiveAlert: boolean;
}

export interface RailwayPointOverrideInput {
  id: string;
  pointKind: 'pjl' | 'station';
  targetKey: string;
  label?: string;
  lat: number;
  lng: number;
  isActive: boolean;
}

export type RailwayPointOverrideMap = Record<string, {lat: number; lng: number}>;

export interface OfficialRailwaySourceLink {
  label: string;
  url: string;
  description: string;
}

export const OFFICIAL_RAILWAY_SOURCES: OfficialRailwaySourceLink[] = [
  {
    label: 'KAI Commuter · Jadwal KRL Resmi',
    url: 'https://commuterline.id/perjalanan-krl/jadwal-kereta',
    description: 'Jadwal resmi Green Line Tanah Abang – Rangkasbitung & Tangerang Line',
  },
  {
    label: 'PT KAI · Portal Resmi & Gapeka',
    url: 'https://www.kai.id/',
    description: 'Informasi resmi KA Lokal Merak, KA Bandara Soetta & KA Barang',
  },
  {
    label: 'KAI Commuter · Info Perjalanan',
    url: 'https://commuterline.id/',
    description: 'Pembaruan operasional lintas Jabodetabek, Tangerang & Banten',
  },
];

export interface RailwayScheduleSyncStatus {
  sourceMode: 'live_api' | 'gapeka_verified';
  scheduleVersion: string;
  lastCheckedAt: string;
  lastCheckedIso: string;
  nextSyncSec: number;
  statusNote: string;
  krlCount: number;
  lokalMerakCount: number;
  isSyncing?: boolean;
  officialLinks: OfficialRailwaySourceLink[];
}

export interface RailwayStation {
  code: string;
  name: string;
  segment: TrainServiceType | 'JUNCTION';
  corridorGroup?: RailCorridorGroup;
  lat: number;
  lng: number;
  defaultLat: number;
  defaultLng: number;
  isOverridden?: boolean;
  /** Cumulative distance along the master polyline (meters) */
  routeMeters: number;
}

export interface PosPjlMaster {
  id: string;
  name: string;
  region: string;
  corridorGroup?: RailCorridorGroup;
  lat: number;
  lng: number;
  defaultLat: number;
  defaultLng: number;
  isOverridden?: boolean;
  /** Projected point onto master railway track */
  projectedLat: number;
  projectedLng: number;
  /** Cumulative distance along the master polyline (meters) */
  routeMeters: number;
}

export interface TrainStopSchedule {
  stationCode: string;
  stationName: string;
  lat: number;
  lng: number;
  routeMeters: number;
  arrivalSec: number; // Seconds since 00:00:00 WIB
  departureSec: number; // Seconds since 00:00:00 WIB
}

export interface TrainScheduleTrip {
  id: string;
  trainNumber: string; // e.g. "KA 358", "CL 1620", "KA 2501F"
  trainName: string; // e.g. "KA Lokal Merak", "KRL Commuter Line", "KA Barang"
  serviceType: TrainServiceType;
  direction: TrainDirection;
  corridorGroup?: RailCorridorGroup;
  originName: string;
  destinationName: string;
  routeLabel: string;
  isFreight?: boolean;
  isSimulation?: boolean;
  cargoCategory?: FreightCargoCategory;
  stops: TrainStopSchedule[];
}

export type MerakTrackDirection = 'RK_TO_MRK' | 'MRK_TO_RK';

export interface ActiveTrainPrediction {
  tripId: string;
  trainNumber: string;
  trainName: string;
  serviceType: TrainServiceType;
  direction: TrainDirection;
  directionLabel: string;
  corridorGroup?: RailCorridorGroup;
  originName: string;
  destinationName: string;
  routeLabel: string;
  status: TrainRuntimeStatus;
  lat: number;
  lng: number;
  routeMeters: number;
  bearingDeg: number;
  estimatedSpeedKmh: number;
  currentStationName: string | null;
  nextStationName: string;
  nextStationEtaSec: number;
  progressPercent: number;
  departureTimeText: string;
  arrivalTimeText: string;
  isFreight?: boolean;
  isSimulation?: boolean;
  cargoCategory?: FreightCargoCategory;
  simulationTag?: string;
  roadQueueEstimate?: RoadQueueImpactEstimate;
  waitingForCrossing?: boolean;
  merakDirection?: MerakTrackDirection;
  holdStationId?: string;
  blockingTrainId?: string;
  crossingBlockId?: string;
  crossingReleaseBufferSec?: number;
  crossingStationName?: string;
  crossingOpponentNumber?: string;
  crossingOpponentDirectionLabel?: string;
  crossingStatusText?: string;
}

export interface PjlApproachingAlert {
  id: string;
  pjlId: string;
  pjlName: string;
  pjlRegion: string;
  pjlLat: number;
  pjlLng: number;
  tripId: string;
  trainNumber: string;
  trainName: string;
  serviceType: TrainServiceType;
  direction: TrainDirection;
  directionLabel: string;
  trainLat: number;
  trainLng: number;
  distanceMeters: number;
  etaSeconds: number;
  bannerText: string;
  isFreight?: boolean;
  isSimulation?: boolean;
  isFieldReport?: boolean;
  cargoCategory?: FreightCargoCategory;
  roadQueueEstimate?: RoadQueueImpactEstimate;
  reporterLabel?: string;
}

export interface PjlRuntimeState extends PosPjlMaster {
  isBlinking: boolean;
  hasFreightAlert?: boolean;
  approachingAlerts: PjlApproachingAlert[];
  nearestAlert: PjlApproachingAlert | null;
}

export interface RailwayPredictionSnapshot {
  wibTimeText: string;
  wibSecondsOfDay: number;
  stations: RailwayStation[];
  activeTrains: ActiveTrainPrediction[];
  scheduledTrains: ActiveTrainPrediction[];
  pjlStates: PjlRuntimeState[];
  activeAlerts: PjlApproachingAlert[];
  allTrips: TrainScheduleTrip[];
  freightFieldReports?: FreightFieldReportRecord[];
}

interface RawStationDef {
  code: string;
  name: string;
  segment: TrainServiceType | 'JUNCTION';
  lat: number;
  lng: number;
}

// Verified OSM Station Coordinates along Tanah Abang - Rangkasbitung - Merak line
const RAW_STATIONS: RawStationDef[] = [
  // Segmen KRL Commuter Line Rangkasbitung (Tanah Abang s.d. Rangkasbitung)
  {code: 'THB', name: 'Tanah Abang', segment: 'KRL_COMMUTER', lat: -6.1856, lng: 106.8108},
  {code: 'PLM', name: 'Palmerah', segment: 'KRL_COMMUTER', lat: -6.2073, lng: 106.7975},
  {code: 'KBY', name: 'Kebayoran', segment: 'KRL_COMMUTER', lat: -6.2373, lng: 106.7824},
  {code: 'PDJ', name: 'Pondok Ranji', segment: 'KRL_COMMUTER', lat: -6.27389, lng: 106.74822},
  {code: 'JMG', name: 'Jurangmangu', segment: 'KRL_COMMUTER', lat: -6.2886, lng: 106.7289},
  {code: 'SDM', name: 'Sudimara', segment: 'KRL_COMMUTER', lat: -6.29514, lng: 106.71563},
  {code: 'RWB', name: 'Rawabuntu', segment: 'KRL_COMMUTER', lat: -6.3119, lng: 106.6788},
  {code: 'SRP', name: 'Serpong', segment: 'KRL_COMMUTER', lat: -6.3193, lng: 106.6660},
  {code: 'CSK', name: 'Cisauk', segment: 'KRL_COMMUTER', lat: -6.3234, lng: 106.64399},
  {code: 'CCY', name: 'Cicayur', segment: 'KRL_COMMUTER', lat: -6.33108, lng: 106.61584},
  {code: 'JTK', name: 'Jatake', segment: 'KRL_COMMUTER', lat: -6.33818, lng: 106.59184},
  {code: 'PRP', name: 'Parung Panjang', segment: 'KRL_COMMUTER', lat: -6.3450, lng: 106.5675},
  {code: 'CLJ', name: 'Cilejit', segment: 'KRL_COMMUTER', lat: -6.35436, lng: 106.50958},
  {code: 'DAR', name: 'Daru', segment: 'KRL_COMMUTER', lat: -6.33804, lng: 106.49241},
  {code: 'TEJ', name: 'Tenjo', segment: 'KRL_COMMUTER', lat: -6.32732, lng: 106.46166},
  {code: 'TGS', name: 'Tigaraksa', segment: 'KRL_COMMUTER', lat: -6.32884, lng: 106.43406},
  {code: 'CKY', name: 'Cikoya', segment: 'KRL_COMMUTER', lat: -6.33557, lng: 106.41178},
  {code: 'MJA', name: 'Maja', segment: 'KRL_COMMUTER', lat: -6.33228, lng: 106.39637},
  {code: 'CTR', name: 'Citeras', segment: 'KRL_COMMUTER', lat: -6.3372, lng: 106.3164},
  {code: 'RK', name: 'Rangkasbitung', segment: 'JUNCTION', lat: -6.35308, lng: 106.25121},
  // Segmen KA Lokal Merak (Rangkasbitung s.d. Merak)
  {code: 'JBU', name: 'Jambu Baru', segment: 'LOKAL_MERAK', lat: -6.30301, lng: 106.26058},
  {code: 'CTG', name: 'Catang', segment: 'LOKAL_MERAK', lat: -6.26572, lng: 106.26797},
  {code: 'CKL', name: 'Cikeusal', segment: 'LOKAL_MERAK', lat: -6.21707, lng: 106.24472},
  {code: 'WLT', name: 'Walantaka', segment: 'LOKAL_MERAK', lat: -6.15542, lng: 106.21882},
  {code: 'SG', name: 'Serang', segment: 'LOKAL_MERAK', lat: -6.1157, lng: 106.1642},
  {code: 'KRA', name: 'Karangantu', segment: 'LOKAL_MERAK', lat: -6.03917, lng: 106.16198},
  {code: 'TJB', name: 'Tonjong Baru', segment: 'LOKAL_MERAK', lat: -6.0313, lng: 106.12146},
  {code: 'CLG', name: 'Cilegon', segment: 'LOKAL_MERAK', lat: -6.0178, lng: 106.0469},
  {code: 'KRC', name: 'Krenceng', segment: 'LOKAL_MERAK', lat: -6.00982, lng: 106.02312},
  {code: 'MER', name: 'Merak', segment: 'LOKAL_MERAK', lat: -5.93383, lng: 106.00137},
];

interface TrackVertex extends LatLngPoint {
  routeMeters: number;
}

function haversineMeters(a: LatLngPoint, b: LatLngPoint): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function computeBearingDeg(from: LatLngPoint, to: LatLngPoint): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const lat1 = toRad(from.lat);
  const lat2 = toRad(to.lat);
  const dLng = toRad(to.lng - from.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

// Build continuous curved master track from OpenStreetMap railway=rail geometry (Tanah Abang -> Merak)
const MASTER_VERTICES: TrackVertex[] = (() => {
  const vertices: TrackVertex[] = [];
  let cumulativeMeters = 0;

  for (let i = 0; i < BANTEN_RAIL_COORDINATES.length; i++) {
    const [lat, lng] = BANTEN_RAIL_COORDINATES[i];
    if (i > 0) {
      cumulativeMeters += haversineMeters(vertices[i - 1], {lat, lng});
    }
    vertices.push({lat, lng, routeMeters: cumulativeMeters});
  }
  return vertices;
})();

const MASTER_TOTAL_LENGTH_METERS =
  MASTER_VERTICES.length > 0
    ? MASTER_VERTICES[MASTER_VERTICES.length - 1].routeMeters
    : BANTEN_RAIL_LENGTH_METERS;

function projectPointOntoMasterTrack(point: LatLngPoint): {
  projectedLat: number;
  projectedLng: number;
  routeMeters: number;
} {
  const verts = MASTER_VERTICES;
  if (verts.length < 2) {
    return {
      projectedLat: point.lat,
      projectedLng: point.lng,
      routeMeters: 0,
    };
  }

  let bestDistSq = Infinity;
  let bestLat = point.lat;
  let bestLng = point.lng;
  let bestRouteMeters = 0;

  const refLatRad = (point.lat * Math.PI) / 180;
  const cosLat = Math.cos(refLatRad);

  for (let i = 0; i < verts.length - 1; i++) {
    const a = verts[i];
    const b = verts[i + 1];
    const ax = a.lng * cosLat;
    const ay = a.lat;
    const bx = b.lng * cosLat;
    const by = b.lat;
    const px = point.lng * cosLat;
    const py = point.lat;

    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    const t =
      lenSq > 1e-12
        ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq))
        : 0;

    const projLat = a.lat + t * (b.lat - a.lat);
    const projLng = a.lng + t * (b.lng - a.lng);
    const dLat = projLat - point.lat;
    const dLng = (projLng - point.lng) * cosLat;
    const distSq = dLat * dLat + dLng * dLng;

    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      bestLat = projLat;
      bestLng = projLng;
      bestRouteMeters = a.routeMeters + t * (b.routeMeters - a.routeMeters);
    }
  }

  return {
    projectedLat: bestLat,
    projectedLng: bestLng,
    routeMeters: bestRouteMeters,
  };
}

export const BANTEN_MASTER_RAILWAY_POLYLINE: LatLngPoint[] = MASTER_VERTICES.map((v) => ({
  lat: v.lat,
  lng: v.lng,
}));

export const KRL_RANGKASBITUNG_POLYLINE: LatLngPoint[] = MASTER_VERTICES.slice(
  0,
  Math.min(MASTER_VERTICES.length, BANTEN_RAIL_RK_INDEX + 1)
).map((v) => ({lat: v.lat, lng: v.lng}));

export const KA_LOKAL_MERAK_POLYLINE: LatLngPoint[] = MASTER_VERTICES.slice(
  Math.max(0, BANTEN_RAIL_RK_INDEX)
).map((v) => ({lat: v.lat, lng: v.lng}));

export function getStationOverrideDocId(stationCode: string): string {
  return `station_${stationCode.trim().toUpperCase()}`;
}

export function getPjlOverrideDocId(pjlId: string): string {
  return `pjl_${pjlId.trim()}`;
}

export function resolveBantenStations(
  pointOverrides?: RailwayPointOverrideMap
): RailwayStation[] {
  let prevRouteMeters = -1;
  return RAW_STATIONS.map((raw) => {
    const defaultProj = projectPointOntoMasterTrack({lat: raw.lat, lng: raw.lng});
    const override = pointOverrides?.[getStationOverrideDocId(raw.code)];
    const lat = override ? override.lat : Number(defaultProj.projectedLat.toFixed(6));
    const lng = override ? override.lng : Number(defaultProj.projectedLng.toFixed(6));
    const proj = override ? projectPointOntoMasterTrack({lat, lng}) : defaultProj;
    const monotonicMeters = Math.max(prevRouteMeters + 1, proj.routeMeters);
    prevRouteMeters = monotonicMeters;
    return {
      code: raw.code,
      name: raw.name,
      segment: raw.segment,
      lat,
      lng,
      defaultLat: Number(defaultProj.projectedLat.toFixed(6)),
      defaultLng: Number(defaultProj.projectedLng.toFixed(6)),
      isOverridden: Boolean(override),
      routeMeters: monotonicMeters,
    };
  });
}

export const BANTEN_RAILWAY_STATIONS: RailwayStation[] = resolveBantenStations();

export function interpolatePointAtRouteMeters(
  routeMeters: number,
  direction: TrainDirection
): {lat: number; lng: number; bearingDeg: number} {
  const verts = MASTER_VERTICES;
  if (verts.length === 0) {
    return {lat: -6.2, lng: 106.4, bearingDeg: 270};
  }
  const clamped = Math.max(0, Math.min(MASTER_TOTAL_LENGTH_METERS, routeMeters));

  for (let i = 0; i < verts.length - 1; i++) {
    const a = verts[i];
    const b = verts[i + 1];
    if (clamped >= a.routeMeters && clamped <= b.routeMeters) {
      const span = b.routeMeters - a.routeMeters;
      const t = span > 0.001 ? Math.max(0, Math.min(1, (clamped - a.routeMeters) / span)) : 0;
      const lat = a.lat + t * (b.lat - a.lat);
      const lng = a.lng + t * (b.lng - a.lng);
      const bearingDeg =
        direction === 'TO_MERAK' ? computeBearingDeg(a, b) : computeBearingDeg(b, a);
      return {lat, lng, bearingDeg};
    }
  }

  const last = verts[verts.length - 1];
  const prev = verts[Math.max(0, verts.length - 2)];
  return {
    lat: last.lat,
    lng: last.lng,
    bearingDeg:
      direction === 'TO_MERAK' ? computeBearingDeg(prev, last) : computeBearingDeg(last, prev),
  };
}

const RAW_POS_PJL_LIST: Array<{
  id: string;
  name: string;
  region: string;
  lat: number;
  lng: number;
}> = [
  {id: 'pjl-pondok-ranji', name: 'PJL Pondok Ranji', region: 'Tangerang Selatan', lat: -6.2750, lng: 106.7451},
  {id: 'pjl-sudimara', name: 'PJL Sudimara', region: 'Tangerang Selatan', lat: -6.2995, lng: 106.7112},
  {id: 'pjl-serpong', name: 'PJL Serpong', region: 'Tangerang Selatan', lat: -6.3150, lng: 106.6661},
  {id: 'pjl-cisauk', name: 'PJL Cisauk', region: 'Kab. Tangerang', lat: -6.3262, lng: 106.6455},
  {id: 'pjl-parung-panjang', name: 'PJL Parung Panjang', region: 'Kab. Bogor / Tangerang', lat: -6.3475, lng: 106.5682},
  {id: 'pjl-tigaraksa', name: 'PJL Tigaraksa', region: 'Kab. Tangerang', lat: -6.3412, lng: 106.4674},
  {id: 'pjl-maja', name: 'PJL Maja', region: 'Kab. Lebak', lat: -6.3315, lng: 106.3989},
  {id: 'pjl-citeras', name: 'PJL Citeras', region: 'Kab. Lebak', lat: -6.3361, lng: 106.3156},
  {id: 'pjl-rangkasbitung', name: 'PJL Rangkasbitung', region: 'Kab. Lebak', lat: -6.3533, lng: 106.2481},
  {id: 'pjl-jambu-baru', name: 'PJL Jambu Baru', region: 'Kab. Serang', lat: -6.3030, lng: 106.2606},
  {id: 'pjl-cikeusal', name: 'PJL Cikeusal', region: 'Kab. Serang', lat: -6.2171, lng: 106.2447},
  {id: 'pjl-walantaka', name: 'PJL Walantaka', region: 'Kota Serang', lat: -6.1554, lng: 106.2188},
  {id: 'pjl-serang-timur', name: 'PJL Serang Timur / Terondol', region: 'Kota Serang', lat: -6.1158, lng: 106.1684},
  {id: 'pjl-karangantu', name: 'PJL Karangantu / Kasemen', region: 'Kota Serang', lat: -6.0405, lng: 106.1618},
  {id: 'pjl-tonjong-baru', name: 'PJL Tonjong Baru', region: 'Kota Serang', lat: -6.0313, lng: 106.1215},
  {id: 'pjl-cilegon', name: 'PJL Cilegon', region: 'Kota Cilegon', lat: -6.0178, lng: 106.0469},
  {id: 'pjl-krenceng', name: 'PJL Krenceng', region: 'Kota Cilegon', lat: -6.0098, lng: 106.0231},
  {id: 'pjl-merak', name: 'PJL Merak', region: 'Kota Cilegon', lat: -5.9338, lng: 106.0014},
];

export function resolveBantenPosPjlList(
  pointOverrides?: RailwayPointOverrideMap
): PosPjlMaster[] {
  return RAW_POS_PJL_LIST.map((pjl) => {
    const override = pointOverrides?.[getPjlOverrideDocId(pjl.id)];
    const lat = override ? override.lat : pjl.lat;
    const lng = override ? override.lng : pjl.lng;
    const proj = projectPointOntoMasterTrack({lat, lng});
    return {
      ...pjl,
      lat,
      lng,
      defaultLat: pjl.lat,
      defaultLng: pjl.lng,
      isOverridden: Boolean(override),
      projectedLat: proj.projectedLat,
      projectedLng: proj.projectedLng,
      routeMeters: proj.routeMeters,
    };
  });
}

export const BANTEN_POS_PJL_MASTER: PosPjlMaster[] = resolveBantenPosPjlList();

function parseHhMmToSec(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr) || 0;
  const m = Number(mStr) || 0;
  return h * 3600 + m * 60;
}

export function formatSecToHhMm(totalSec: number): string {
  const clamped = ((Math.round(totalSec) % 86400) + 86400) % 86400;
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatEtaText(etaSeconds: number): string {
  const sec = Math.max(1, Math.round(etaSeconds));
  if (sec < 60) return `~${sec}d`;
  const mins = Math.floor(sec / 60);
  const remSec = sec % 60;
  return remSec > 0 ? `~${mins}m ${remSec}s` : `~${mins}m`;
}

export function formatDistanceKmOrMeters(meters: number): string {
  const m = Math.max(0, Math.round(meters));
  if (m >= 1000) {
    return `~${(m / 1000).toFixed(1)} km`;
  }
  return `~${m} m`;
}

type PinnedStopTimeMap = Record<string, {arr: string; dep: string}>;

/**
 * Builds complete station-by-station stop times honoring verified official Gapeka stop times
 * and proportionally interpolating any intermediate un-pinned stations between consecutive pinned stops.
 */
function buildTimedTripStops(
  stationList: RailwayStation[],
  pinnedStops: PinnedStopTimeMap,
  defaultDwellSeconds: number
): TrainStopSchedule[] {
  const result: Array<TrainStopSchedule | null> = stationList.map((st) => {
    const pinned = pinnedStops[st.code];
    if (!pinned) return null;
    const arrSec = parseHhMmToSec(pinned.arr);
    const depSec = parseHhMmToSec(pinned.dep);
    return {
      stationCode: st.code,
      stationName: st.name,
      lat: st.lat,
      lng: st.lng,
      routeMeters: st.routeMeters,
      arrivalSec: arrSec,
      departureSec: Math.max(arrSec, depSec),
    };
  });

  // Fill any unpinned intermediate spans strictly proportional to track distance
  let startIdx = 0;
  while (startIdx < stationList.length - 1) {
    const anchorStart = result[startIdx];
    let endIdx = startIdx + 1;
    while (endIdx < stationList.length && !result[endIdx]) {
      endIdx++;
    }
    const anchorEnd = result[endIdx];
    if (anchorStart && anchorEnd && endIdx > startIdx + 1) {
      const spanStations = endIdx - startIdx;
      const intermediateCount = spanStations - 1;
      const windowSec = Math.max(
        spanStations * 90,
        anchorEnd.arrivalSec - anchorStart.departureSec
      );
      const dwellEach = Math.min(
        defaultDwellSeconds,
        Math.max(25, Math.floor((windowSec * 0.22) / intermediateCount))
      );
      const totalDwell = dwellEach * intermediateCount;
      const totalRunSec = Math.max(spanStations * 45, windowSec - totalDwell);
      const totalDist = Math.max(
        1,
        Math.abs(stationList[endIdx].routeMeters - stationList[startIdx].routeMeters)
      );

      let cursorSec = anchorStart.departureSec;
      for (let k = startIdx + 1; k < endIdx; k++) {
        const legDist = Math.abs(stationList[k].routeMeters - stationList[k - 1].routeMeters);
        const legSec = (legDist / totalDist) * totalRunSec;
        cursorSec += legSec;
        const arrSec = Math.round(cursorSec);
        const depSec = Math.round(cursorSec + dwellEach);
        cursorSec += dwellEach;
        const st = stationList[k];
        result[k] = {
          stationCode: st.code,
          stationName: st.name,
          lat: st.lat,
          lng: st.lng,
          routeMeters: st.routeMeters,
          arrivalSec: arrSec,
          departureSec: depSec,
        };
      }
    }
    startIdx = endIdx;
  }

  return result.filter((s): s is TrainStopSchedule => s !== null);
}

function buildLinearTripStops(
  stationList: RailwayStation[],
  depHhMm: string,
  arrHhMm: string,
  dwellSecondsPerStop: number,
  longerDwellStationCodes: string[] = []
): TrainStopSchedule[] {
  const depSec = parseHhMmToSec(depHhMm);
  const arrSec = parseHhMmToSec(arrHhMm);
  const totalWindowSec = Math.max(600, arrSec - depSec);

  const legDistances: number[] = [];
  let totalRouteDistance = 0;
  for (let i = 0; i < stationList.length - 1; i++) {
    const dist = Math.abs(stationList[i + 1].routeMeters - stationList[i].routeMeters);
    legDistances.push(dist);
    totalRouteDistance += dist;
  }

  const intermediateDwells = stationList.slice(1, -1).map((st) =>
    longerDwellStationCodes.includes(st.code)
      ? Math.round(dwellSecondsPerStop * 1.75)
      : dwellSecondsPerStop
  );
  const totalDwellSec = intermediateDwells.reduce((a, b) => a + b, 0);
  const totalRunningSec = Math.max(stationList.length * 45, totalWindowSec - totalDwellSec);

  const stops: TrainStopSchedule[] = [];
  let cursorSec = depSec;

  for (let i = 0; i < stationList.length; i++) {
    const st = stationList[i];
    if (i === 0) {
      stops.push({
        stationCode: st.code,
        stationName: st.name,
        lat: st.lat,
        lng: st.lng,
        routeMeters: st.routeMeters,
        arrivalSec: depSec,
        departureSec: depSec,
      });
      continue;
    }

    const legDist = legDistances[i - 1];
    const legSec =
      totalRouteDistance > 0
        ? (legDist / totalRouteDistance) * totalRunningSec
        : totalRunningSec / legDistances.length;
    cursorSec += legSec;

    if (i === stationList.length - 1) {
      const finalArr = Math.max(Math.round(cursorSec), arrSec);
      stops.push({
        stationCode: st.code,
        stationName: st.name,
        lat: st.lat,
        lng: st.lng,
        routeMeters: st.routeMeters,
        arrivalSec: finalArr,
        departureSec: finalArr,
      });
    } else {
      const dwell = intermediateDwells[i - 1] ?? dwellSecondsPerStop;
      const stArr = Math.round(cursorSec);
      const stDep = Math.round(cursorSec + dwell);
      cursorSec += dwell;
      stops.push({
        stationCode: st.code,
        stationName: st.name,
        lat: st.lat,
        lng: st.lng,
        routeMeters: st.routeMeters,
        arrivalSec: stArr,
        departureSec: stDep,
      });
    }
  }

  return stops;
}

function addMinutesToHhMm(hhmm: string, addMinutes: number): string {
  const sec = parseHhMmToSec(hhmm) + addMinutes * 60;
  return formatSecToHhMm(sec);
}

// Verified Official Gapeka 2025/2026 Schedules for KA Lokal Merak (KA 357-370) & Green Line KRL
export function buildBantenTrainSchedules(
  stations: RailwayStation[] = BANTEN_RAILWAY_STATIONS
): TrainScheduleTrip[] {
  const trips: TrainScheduleTrip[] = [];
  const rkIndex = stations.findIndex((s) => s.code === 'RK');
  const krlStations = stations.slice(0, rkIndex + 1);
  const lokalStations = stations.slice(rkIndex);

  const rkToMerakStations = lokalStations;
  const merakToRkStations = [...lokalStations].reverse();
  const thbToRkStations = krlStations;
  const rkToThbStations = [...krlStations].reverse();

  // 1. KA Lokal Merak (Rangkasbitung -> Merak: KA 358, 360, 362, 364, 366, 368, 370) — Gapeka 2025/2026
  const kaToMerakPinned: Array<{num: string; pinned: PinnedStopTimeMap}> = [
    {
      num: 'KA 358',
      pinned: {
        RK: {arr: '05:40', dep: '05:40'},
        JBU: {arr: '05:49', dep: '05:51'},
        CTG: {arr: '05:57', dep: '05:59'},
        CKL: {arr: '06:08', dep: '06:15'},
        WLT: {arr: '06:25', dep: '06:27'},
        SG: {arr: '06:36', dep: '06:38'},
        KRA: {arr: '06:48', dep: '06:50'},
        TJB: {arr: '06:57', dep: '06:59'},
        CLG: {arr: '07:08', dep: '07:10'},
        KRC: {arr: '07:16', dep: '07:18'},
        MER: {arr: '07:30', dep: '07:30'},
      },
    },
    {
      num: 'KA 360',
      pinned: {
        RK: {arr: '07:40', dep: '07:40'},
        JBU: {arr: '07:49', dep: '07:51'},
        CTG: {arr: '07:57', dep: '07:59'},
        CKL: {arr: '08:08', dep: '08:10'},
        WLT: {arr: '08:20', dep: '08:22'},
        SG: {arr: '08:31', dep: '08:33'},
        CLG: {arr: '09:04', dep: '09:06'},
        MER: {arr: '09:26', dep: '09:26'},
      },
    },
    {
      num: 'KA 362',
      pinned: {
        RK: {arr: '10:25', dep: '10:25'},
        JBU: {arr: '10:34', dep: '10:36'},
        SG: {arr: '11:21', dep: '11:23'},
        CLG: {arr: '11:53', dep: '11:55'},
        MER: {arr: '12:15', dep: '12:15'},
      },
    },
    {
      num: 'KA 364',
      pinned: {
        RK: {arr: '13:55', dep: '13:55'},
        JBU: {arr: '14:04', dep: '14:06'},
        SG: {arr: '14:51', dep: '14:53'},
        CLG: {arr: '15:23', dep: '15:25'},
        MER: {arr: '15:45', dep: '15:45'},
      },
    },
    {
      num: 'KA 366',
      pinned: {
        RK: {arr: '16:25', dep: '16:25'},
        JBU: {arr: '16:34', dep: '16:36'},
        SG: {arr: '17:16', dep: '17:18'},
        CLG: {arr: '17:47', dep: '17:49'},
        MER: {arr: '18:08', dep: '18:08'},
      },
    },
    {
      num: 'KA 368',
      pinned: {
        RK: {arr: '18:50', dep: '18:50'},
        JBU: {arr: '18:59', dep: '19:01'},
        SG: {arr: '19:41', dep: '19:43'},
        CLG: {arr: '20:12', dep: '20:14'},
        MER: {arr: '20:34', dep: '20:34'},
      },
    },
    {
      num: 'KA 370',
      pinned: {
        RK: {arr: '21:15', dep: '21:15'},
        SG: {arr: '22:10', dep: '22:12'},
        CLG: {arr: '22:43', dep: '22:45'},
        MER: {arr: '23:05', dep: '23:05'},
      },
    },
  ];

  for (const def of kaToMerakPinned) {
    trips.push({
      id: `lokal-${def.num.replace(/\s+/g, '-').toLowerCase()}`,
      trainNumber: def.num,
      trainName: 'KA Lokal Merak',
      serviceType: 'LOKAL_MERAK',
      direction: 'TO_MERAK',
      originName: 'Rangkasbitung',
      destinationName: 'Merak',
      routeLabel: 'Rangkasbitung → Merak',
      stops: buildTimedTripStops(rkToMerakStations, def.pinned, 120),
    });
  }

  // 2. KA Lokal Merak (Merak -> Rangkasbitung: KA 357, 359, 361, 363, 365, 367, 369) — Gapeka 2025/2026
  const kaToRkPinned: Array<{num: string; pinned: PinnedStopTimeMap}> = [
    {
      num: 'KA 357',
      pinned: {
        MER: {arr: '05:00', dep: '05:00'},
        KRC: {arr: '05:12', dep: '05:14'},
        CLG: {arr: '05:19', dep: '05:21'},
        TJB: {arr: '05:30', dep: '05:32'},
        KRA: {arr: '05:39', dep: '05:41'},
        SG: {arr: '05:50', dep: '05:52'},
        WLT: {arr: '06:01', dep: '06:03'},
        CKL: {arr: '06:13', dep: '06:17'},
        CTG: {arr: '06:26', dep: '06:28'},
        JBU: {arr: '06:35', dep: '06:37'},
        RK: {arr: '06:47', dep: '06:47'},
      },
    },
    {
      num: 'KA 359',
      pinned: {
        MER: {arr: '08:00', dep: '08:00'},
        KRC: {arr: '08:12', dep: '08:14'},
        CLG: {arr: '08:20', dep: '08:22'},
        TJB: {arr: '08:31', dep: '08:33'},
        KRA: {arr: '08:40', dep: '08:47'},
        SG: {arr: '08:57', dep: '08:59'},
        WLT: {arr: '09:09', dep: '09:11'},
        CKL: {arr: '09:21', dep: '09:23'},
        CTG: {arr: '09:32', dep: '09:34'},
        JBU: {arr: '09:40', dep: '09:42'},
        RK: {arr: '09:52', dep: '09:52'},
      },
    },
    {
      num: 'KA 361',
      pinned: {
        MER: {arr: '10:05', dep: '10:05'},
        CLG: {arr: '10:25', dep: '10:27'},
        SG: {arr: '10:57', dep: '10:59'},
        RK: {arr: '11:52', dep: '11:52'},
      },
    },
    {
      num: 'KA 363',
      pinned: {
        MER: {arr: '12:50', dep: '12:50'},
        CLG: {arr: '13:10', dep: '13:12'},
        SG: {arr: '13:42', dep: '13:44'},
        RK: {arr: '14:35', dep: '14:35'},
      },
    },
    {
      num: 'KA 365',
      pinned: {
        MER: {arr: '16:20', dep: '16:20'},
        CLG: {arr: '16:40', dep: '16:42'},
        SG: {arr: '17:12', dep: '17:14'},
        RK: {arr: '18:06', dep: '18:06'},
      },
    },
    {
      num: 'KA 367',
      pinned: {
        MER: {arr: '18:45', dep: '18:45'},
        CLG: {arr: '19:07', dep: '19:09'},
        SG: {arr: '19:44', dep: '19:46'},
        JBU: {arr: '20:27', dep: '20:28'},
        RK: {arr: '20:36', dep: '20:36'},
      },
    },
    {
      num: 'KA 369',
      pinned: {
        MER: {arr: '21:20', dep: '21:20'},
        CLG: {arr: '21:40', dep: '21:42'},
        SG: {arr: '22:12', dep: '22:14'},
        JBU: {arr: '22:57', dep: '22:58'},
        RK: {arr: '23:06', dep: '23:06'},
      },
    },
  ];

  for (const def of kaToRkPinned) {
    trips.push({
      id: `lokal-${def.num.replace(/\s+/g, '-').toLowerCase()}`,
      trainNumber: def.num,
      trainName: 'KA Lokal Merak',
      serviceType: 'LOKAL_MERAK',
      direction: 'TO_JAKARTA',
      originName: 'Merak',
      destinationName: 'Rangkasbitung',
      routeLabel: 'Merak → Rangkasbitung',
      stops: buildTimedTripStops(merakToRkStations, def.pinned, 120),
    });
  }

  // 3. KRL Commuter Line Green Line (Tanah Abang -> Rangkasbitung: 04:51 - 23:20 WIB)
  const krlToRkDefs: Array<{num: string; dep: string; durMin: number}> = [
    {num: 'CL 1602', dep: '04:51', durMin: 105},
    {num: 'CL 1604', dep: '05:25', durMin: 105},
    {num: 'CL 1606', dep: '06:00', durMin: 106},
    {num: 'CL 1608', dep: '06:35', durMin: 108},
    {num: 'CL 1610', dep: '07:15', durMin: 108},
    {num: 'CL 1612', dep: '07:55', durMin: 108},
    {num: 'CL 1614', dep: '08:35', durMin: 106},
    {num: 'CL 1616', dep: '09:15', durMin: 105},
    {num: 'CL 1618', dep: '10:00', durMin: 105},
    {num: 'CL 1620', dep: '10:45', durMin: 105},
    {num: 'CL 1622', dep: '11:30', durMin: 105},
    {num: 'CL 1624', dep: '12:15', durMin: 105},
    {num: 'CL 1626', dep: '13:00', durMin: 105},
    {num: 'CL 1628', dep: '13:45', durMin: 105},
    {num: 'CL 1630', dep: '14:30', durMin: 106},
    {num: 'CL 1632', dep: '15:15', durMin: 108},
    {num: 'CL 1634', dep: '16:00', durMin: 108},
    {num: 'CL 1636', dep: '16:45', durMin: 110},
    {num: 'CL 1638', dep: '17:30', durMin: 110},
    {num: 'CL 1640', dep: '18:15', durMin: 108},
    {num: 'CL 1642', dep: '19:00', durMin: 106},
    {num: 'CL 1644', dep: '19:45', durMin: 105},
    {num: 'CL 1646', dep: '20:35', durMin: 105},
    {num: 'CL 1648', dep: '21:25', durMin: 105},
    {num: 'CL 1650', dep: '22:15', durMin: 102},
    {num: 'CL 1652', dep: '23:20', durMin: 100},
  ];

  for (const def of krlToRkDefs) {
    const arr = addMinutesToHhMm(def.dep, def.durMin);
    trips.push({
      id: `krl-${def.num.replace(/\s+/g, '-').toLowerCase()}`,
      trainNumber: def.num,
      trainName: 'KRL Commuter Line',
      serviceType: 'KRL_COMMUTER',
      direction: 'TO_MERAK',
      originName: 'Tanah Abang',
      destinationName: 'Rangkasbitung',
      routeLabel: 'Tanah Abang → Rangkasbitung',
      stops: buildLinearTripStops(thbToRkStations, def.dep, arr, 45, ['SRP', 'PRP', 'MJA']),
    });
  }

  // 4. KRL Commuter Line Green Line (Rangkasbitung -> Tanah Abang: 04:00 - 22:15 WIB)
  const krlToThbDefs: Array<{num: string; dep: string; durMin: number}> = [
    {num: 'CL 1601', dep: '04:00', durMin: 104},
    {num: 'CL 1603', dep: '04:40', durMin: 105},
    {num: 'CL 1605', dep: '05:20', durMin: 108},
    {num: 'CL 1607', dep: '06:00', durMin: 108},
    {num: 'CL 1609', dep: '06:40', durMin: 110},
    {num: 'CL 1611', dep: '07:25', durMin: 108},
    {num: 'CL 1613', dep: '08:10', durMin: 106},
    {num: 'CL 1615', dep: '08:55', durMin: 105},
    {num: 'CL 1617', dep: '09:40', durMin: 105},
    {num: 'CL 1619', dep: '10:25', durMin: 105},
    {num: 'CL 1621', dep: '11:10', durMin: 105},
    {num: 'CL 1623', dep: '11:55', durMin: 105},
    {num: 'CL 1625', dep: '12:40', durMin: 105},
    {num: 'CL 1627', dep: '13:25', durMin: 105},
    {num: 'CL 1629', dep: '14:10', durMin: 106},
    {num: 'CL 1631', dep: '14:55', durMin: 108},
    {num: 'CL 1633', dep: '15:40', durMin: 108},
    {num: 'CL 1635', dep: '16:25', durMin: 110},
    {num: 'CL 1637', dep: '17:10', durMin: 110},
    {num: 'CL 1639', dep: '17:55', durMin: 108},
    {num: 'CL 1641', dep: '18:40', durMin: 106},
    {num: 'CL 1643', dep: '19:25', durMin: 105},
    {num: 'CL 1645', dep: '20:15', durMin: 105},
    {num: 'CL 1647', dep: '21:10', durMin: 104},
    {num: 'CL 1649', dep: '22:15', durMin: 102},
  ];

  for (const def of krlToThbDefs) {
    const arr = addMinutesToHhMm(def.dep, def.durMin);
    trips.push({
      id: `krl-${def.num.replace(/\s+/g, '-').toLowerCase()}`,
      trainNumber: def.num,
      trainName: 'KRL Commuter Line',
      serviceType: 'KRL_COMMUTER',
      direction: 'TO_JAKARTA',
      originName: 'Rangkasbitung',
      destinationName: 'Tanah Abang',
      routeLabel: 'Rangkasbitung → Tanah Abang',
      stops: buildLinearTripStops(rkToThbStations, def.dep, arr, 45, ['MJA', 'PRP', 'SRP']),
    });
  }

  return trips.filter(
    (t) =>
      typeof t.trainNumber === 'string' &&
      t.trainNumber.trim().length > 0 &&
      t.stops.length >= 2
  );
}

export const BANTEN_TRAIN_SCHEDULES: TrainScheduleTrip[] = buildBantenTrainSchedules();

export function getJakartaWibTimeParts(now: Date = new Date()): {
  secondsOfDay: number;
  timeText: string;
} {
  try {
    const formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    const parts = formatter.formatToParts(now);
    const h = Number(parts.find((p) => p.type === 'hour')?.value ?? '0') % 24;
    const m = Number(parts.find((p) => p.type === 'minute')?.value ?? '0') % 60;
    const s = Number(parts.find((p) => p.type === 'second')?.value ?? '0') % 60;
    return {
      secondsOfDay: h * 3600 + m * 60 + s,
      timeText: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')} WIB`,
    };
  } catch {
    const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
    const wibDate = new Date(utcMs + 7 * 3600000);
    const h = wibDate.getHours();
    const m = wibDate.getMinutes();
    const s = wibDate.getSeconds();
    return {
      secondsOfDay: h * 3600 + m * 60 + s,
      timeText: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')} WIB`,
    };
  }
}

const PJL_WARNING_DISTANCE_METERS = 1500;
const PJL_WARNING_ETA_SECONDS = 120;

/**
 * Stasiun berwesel / jalur belok aktif untuk persilangan KA Lokal Merak (single track RK ↔ MER).
 * Perhentian kecil tanpa jalur persilangan utama (Jambu Baru, Catang, Karangantu, Tonjong Baru)
 * tidak dipakai sebagai titik tunggu persilangan.
 */
export const MERAK_CROSSING_STATION_CODES = new Set<string>([
  'RK',
  'CKL',
  'WLT',
  'SG',
  'CLG',
  'KRC',
  'MER',
]);

/** Buffer waktu aman (detik) setelah KA lawan melewati batas stasiun keluar sebelum kunci dilepas. */
export const CROSSING_RELEASE_BUFFER_SEC = 25;
const CROSSING_EXIT_CLEARANCE_METERS = 30;

interface ActiveMerakCrossingHold {
  tripId: string;
  trainNumber: string;
  heldDirection: MerakTrackDirection;
  holdStationId: string;
  holdStationName: string;
  exitStationId: string;
  exitStationName: string;
  blockId: string;
  blockingTrainId: string;
  blockingTrainNumber: string;
  blockingDirection: MerakTrackDirection;
  blockingDirectionLabel: string;
  clearedAtSec: number | null;
}

const merakCrossingHoldMap = new Map<string, ActiveMerakCrossingHold>();
let lastMerakCrossingEvalSec: number | null = null;
const loggedCrossingTransitions = new Set<string>();

/** Reset status kunci persilangan (dipakai saat uji/simulasi melompat waktu). */
export function resetMerakCrossingLocks(): void {
  merakCrossingHoldMap.clear();
  lastMerakCrossingEvalSec = null;
  loggedCrossingTransitions.clear();
}

export function getCanonicalMerakRouteInfo(dir: MerakTrackDirection): {
  direction: TrainDirection;
  directionLabel: string;
  originName: string;
  destinationName: string;
  routeLabel: string;
} {
  if (dir === 'RK_TO_MRK') {
    return {
      direction: 'TO_MERAK',
      directionLabel: 'Ke Merak',
      originName: 'Rangkasbitung',
      destinationName: 'Merak',
      routeLabel: 'Rangkasbitung → Merak',
    };
  }
  return {
    direction: 'TO_JAKARTA',
    directionLabel: 'Ke Rangkasbitung',
    originName: 'Merak',
    destinationName: 'Rangkasbitung',
    routeLabel: 'Merak → Rangkasbitung',
  };
}

function resolveMerakDirection(tr: ActiveTrainPrediction): MerakTrackDirection {
  if (tr.merakDirection === 'RK_TO_MRK' || tr.merakDirection === 'MRK_TO_RK') {
    return tr.merakDirection;
  }
  return tr.direction === 'TO_MERAK' ? 'RK_TO_MRK' : 'MRK_TO_RK';
}

function logCrossingTransitionOnce(key: string, message: string): void {
  if (typeof console === 'undefined' || typeof console.info !== 'function') return;
  if (loggedCrossingTransitions.has(key)) return;
  if (loggedCrossingTransitions.size > 120) {
    loggedCrossingTransitions.clear();
  }
  loggedCrossingTransitions.add(key);
  console.info(message);
}

/**
 * Single-track crossing controller for KA Lokal Merak (Rangkasbitung ↔ Merak).
 * - Single source of truth for direction: RK_TO_MRK | MRK_TO_RK
 * - Hard-locks yielding train coordinates strictly at wesel stations (RK, CKL, WLT, SG, CLG, KRC, MER)
 * - Releases held train ONLY after opposing train passes the exit wesel station + 25s safety buffer
 * Double-track corridors (KRL Tanah Abang ↔ Rangkasbitung and KA Bandara) pass freely.
 */
export function applySingleTrackCrossingLogic(
  trains: ActiveTrainPrediction[],
  stations: RailwayStation[],
  options?: {evalSecondsOfDay?: number; resetLocks?: boolean; enableLog?: boolean}
): ActiveTrainPrediction[] {
  const rkIdx = stations.findIndex((s) => s.code === 'RK');
  const crossingStations = (rkIdx >= 0 ? stations.slice(rkIdx) : stations)
    .filter((s) => MERAK_CROSSING_STATION_CODES.has(s.code))
    .sort((a, b) => a.routeMeters - b.routeMeters);

  if (crossingStations.length < 2) return trains;

  const evalSec = options?.evalSecondsOfDay;
  const shouldLog = options?.enableLog ?? true;
  if (options?.resetLocks) {
    resetMerakCrossingLocks();
  } else if (typeof evalSec === 'number' && lastMerakCrossingEvalSec !== null) {
    const delta = evalSec - lastMerakCrossingEvalSec;
    // Reset locks cleanly if simulation slider jumps backward or skips > 120s forward
    if (delta < -1 || delta > 120) {
      merakCrossingHoldMap.clear();
      loggedCrossingTransitions.clear();
    }
  }
  if (typeof evalSec === 'number') {
    lastMerakCrossingEvalSec = evalSec;
  }

  const stationByCode = new Map<string, RailwayStation>();
  for (const st of crossingStations) {
    stationByCode.set(st.code, st);
  }

  const findBlockIdx = (routeMeters: number): number => {
    for (let i = 0; i < crossingStations.length - 1; i++) {
      if (
        routeMeters >= crossingStations[i].routeMeters &&
        routeMeters <= crossingStations[i + 1].routeMeters
      ) {
        return i;
      }
    }
    return routeMeters < crossingStations[0].routeMeters ? 0 : crossingStations.length - 2;
  };

  const getBlockId = (bIdx: number): string =>
    `${crossingStations[bIdx].code}-${crossingStations[bIdx + 1].code}`;

  const findNearestCrossingStationIdx = (routeMeters: number): {idx: number; dist: number} => {
    let bestIdx = 0;
    let bestDiff = Infinity;
    for (let i = 0; i < crossingStations.length; i++) {
      const diff = Math.abs(crossingStations[i].routeMeters - routeMeters);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIdx = i;
      }
    }
    return {idx: bestIdx, dist: bestDiff};
  };

  const hasBlockerClearedExit = (
    blocker: ActiveTrainPrediction | undefined,
    hold: ActiveMerakCrossingHold
  ): boolean => {
    if (!blocker) return true;
    const exitSt = stationByCode.get(hold.exitStationId);
    const holdSt = stationByCode.get(hold.holdStationId);
    if (!exitSt || !holdSt) return true;
    // Blocker's exit boundary relative to the held train is the held train's holdStation
    if (hold.blockingDirection === 'RK_TO_MRK') {
      return blocker.routeMeters >= holdSt.routeMeters + CROSSING_EXIT_CLEARANCE_METERS;
    }
    return blocker.routeMeters <= holdSt.routeMeters - CROSSING_EXIT_CLEARANCE_METERS;
  };

  // Normalize canonical direction, origin, destination, and routeLabel for every LOKAL_MERAK train
  const result = trains.map((t) => {
    if (t.serviceType !== 'LOKAL_MERAK') return {...t};
    const mDir = resolveMerakDirection(t);
    const info = getCanonicalMerakRouteInfo(mDir);
    return {
      ...t,
      merakDirection: mDir,
      direction: info.direction,
      directionLabel: info.directionLabel,
      originName: info.originName,
      destinationName: info.destinationName,
      routeLabel: info.routeLabel,
    };
  });

  const lockTrainAtStation = (
    tr: ActiveTrainPrediction,
    hold: ActiveMerakCrossingHold,
    bufferRemainingSec: number
  ): ActiveTrainPrediction => {
    const holdStation = stationByCode.get(hold.holdStationId);
    const exitStation = stationByCode.get(hold.exitStationId);
    const heldDirInfo = getCanonicalMerakRouteInfo(hold.heldDirection);
    const pos = holdStation
      ? {
          lat: Number(holdStation.lat.toFixed(6)),
          lng: Number(holdStation.lng.toFixed(6)),
          bearingDeg: interpolatePointAtRouteMeters(holdStation.routeMeters, heldDirInfo.direction)
            .bearingDeg,
        }
      : interpolatePointAtRouteMeters(tr.routeMeters, heldDirInfo.direction);
    const bufferNote =
      bufferRemainingSec > 0 ? ` · Lepas kunci ${bufferRemainingSec} dtk` : '';
    return {
      ...tr,
      merakDirection: hold.heldDirection,
      direction: heldDirInfo.direction,
      directionLabel: heldDirInfo.directionLabel,
      originName: heldDirInfo.originName,
      destinationName: heldDirInfo.destinationName,
      routeLabel: heldDirInfo.routeLabel,
      status: 'AT_STATION',
      lat: pos.lat,
      lng: pos.lng,
      routeMeters: holdStation ? holdStation.routeMeters : tr.routeMeters,
      bearingDeg: pos.bearingDeg,
      estimatedSpeedKmh: 0,
      currentStationName: hold.holdStationName,
      nextStationName: exitStation ? exitStation.name : tr.nextStationName,
      nextStationEtaSec: Math.max(45 + bufferRemainingSec, tr.nextStationEtaSec),
      waitingForCrossing: true,
      holdStationId: hold.holdStationId,
      blockingTrainId: hold.blockingTrainId,
      crossingBlockId: hold.blockId,
      crossingReleaseBufferSec: bufferRemainingSec,
      crossingStationName: hold.holdStationName,
      crossingOpponentNumber: hold.blockingTrainNumber,
      crossingOpponentDirectionLabel: hold.blockingDirectionLabel,
      crossingStatusText: `Menunggu Persilangan di St. ${hold.holdStationName}${bufferNote}`,
    };
  };

  const lokalIndices: number[] = [];
  const trainByTripId = new Map<string, ActiveTrainPrediction>();
  for (let i = 0; i < result.length; i++) {
    if (result[i].serviceType === 'LOKAL_MERAK') {
      lokalIndices.push(i);
      trainByTripId.set(result[i].tripId, result[i]);
    }
  }
  if (lokalIndices.length < 2) {
    merakCrossingHoldMap.clear();
    return result;
  }

  // Step 1: Honor & event-check existing hard locks first (prevents drift & mid-block swap)
  const lockedTripIds = new Set<string>();
  for (const [tripId, hold] of [...merakCrossingHoldMap.entries()]) {
    const heldIdx = lokalIndices.find((i) => result[i].tripId === tripId);
    if (heldIdx === undefined) {
      merakCrossingHoldMap.delete(tripId);
      continue;
    }
    const heldTr = result[heldIdx];
    if (heldTr.merakDirection !== hold.heldDirection) {
      merakCrossingHoldMap.delete(tripId);
      continue;
    }
    const blocker = trainByTripId.get(hold.blockingTrainId);
    const cleared = hasBlockerClearedExit(blocker, hold);
    if (cleared) {
      if (typeof evalSec === 'number') {
        if (hold.clearedAtSec === null) {
          hold.clearedAtSec = evalSec;
        }
        const elapsed = evalSec - hold.clearedAtSec;
        if (elapsed >= CROSSING_RELEASE_BUFFER_SEC) {
          merakCrossingHoldMap.delete(tripId);
          if (shouldLog) {
            logCrossingTransitionOnce(
              `release:${tripId}:${hold.blockingTrainId}:${hold.blockId}:${Math.floor(evalSec / 60)}`,
              `[Persilangan KA] RELEASE ${hold.trainNumber} dari St. ${hold.holdStationId} (petak ${hold.blockId} bersih setelah ${hold.blockingTrainNumber} lewat + buffer ${CROSSING_RELEASE_BUFFER_SEC} dtk)`
            );
          }
          continue;
        }
        const rem = Math.max(1, Math.ceil(CROSSING_RELEASE_BUFFER_SEC - elapsed));
        result[heldIdx] = lockTrainAtStation(heldTr, hold, rem);
        lockedTripIds.add(tripId);
        continue;
      }
      merakCrossingHoldMap.delete(tripId);
      continue;
    }

    hold.clearedAtSec = null;
    result[heldIdx] = lockTrainAtStation(heldTr, hold, 0);
    lockedTripIds.add(tripId);
  }

  const createHold = (
    loser: ActiveTrainPrediction,
    holdStation: RailwayStation,
    exitStation: RailwayStation,
    blockId: string,
    blocker: ActiveTrainPrediction
  ): ActiveMerakCrossingHold => {
    const heldDir = resolveMerakDirection(loser);
    const blockDir = resolveMerakDirection(blocker);
    const blockDirInfo = getCanonicalMerakRouteInfo(blockDir);
    const hold: ActiveMerakCrossingHold = {
      tripId: loser.tripId,
      trainNumber: loser.trainNumber,
      heldDirection: heldDir,
      holdStationId: holdStation.code,
      holdStationName: holdStation.name,
      exitStationId: exitStation.code,
      exitStationName: exitStation.name,
      blockId,
      blockingTrainId: blocker.tripId,
      blockingTrainNumber: blocker.trainNumber,
      blockingDirection: blockDir,
      blockingDirectionLabel: blockDirInfo.directionLabel,
      clearedAtSec: null,
    };
    merakCrossingHoldMap.set(loser.tripId, hold);
    lockedTripIds.add(loser.tripId);
    if (shouldLog) {
      const bucket = typeof evalSec === 'number' ? Math.floor(evalSec / 60) : 0;
      logCrossingTransitionOnce(
        `hold:${loser.tripId}:${blocker.tripId}:${blockId}:${holdStation.code}:${bucket}`,
        `[Persilangan KA] HOLD ${loser.trainNumber} (${heldDir}) di St. ${holdStation.code} (${holdStation.name}) · petak ${blockId} · blockingTrainId=${blocker.tripId} (${blocker.trainNumber} ${blockDir})`
      );
    }
    return hold;
  };

  // Step 2 (Pass 1): Prevent head-on collision inside the same crossing-station block
  const blockOccupants = new Map<number, number[]>();
  for (const idx of lokalIndices) {
    const tr = result[idx];
    if (lockedTripIds.has(tr.tripId) || tr.status !== 'IN_TRANSIT') continue;
    const bIdx = findBlockIdx(tr.routeMeters);
    const list = blockOccupants.get(bIdx) ?? [];
    list.push(idx);
    blockOccupants.set(bIdx, list);
  }

  for (const [bIdx, idxs] of blockOccupants.entries()) {
    if (idxs.length < 2) continue;
    const hasRkToMrk = idxs.some((i) => result[i].merakDirection === 'RK_TO_MRK');
    const hasMrkToRk = idxs.some((i) => result[i].merakDirection === 'MRK_TO_RK');
    if (!hasRkToMrk || !hasMrkToRk) continue;

    const stLow = crossingStations[bIdx];
    const stHigh = crossingStations[bIdx + 1];
    const blockId = getBlockId(bIdx);
    const span = Math.max(1, stHigh.routeMeters - stLow.routeMeters);

    let winnerIdx = idxs[0];
    let bestProgress = -1;
    for (const i of idxs) {
      const tr = result[i];
      const prog =
        tr.merakDirection === 'RK_TO_MRK'
          ? (tr.routeMeters - stLow.routeMeters) / span
          : (stHigh.routeMeters - tr.routeMeters) / span;
      if (
        prog > bestProgress ||
        (Math.abs(prog - bestProgress) < 0.001 && tr.tripId < result[winnerIdx].tripId)
      ) {
        bestProgress = prog;
        winnerIdx = i;
      }
    }

    const winner = result[winnerIdx];
    for (const i of idxs) {
      if (i === winnerIdx) continue;
      const loser = result[i];
      if (loser.merakDirection === winner.merakDirection) continue;
      const holdStation = loser.merakDirection === 'RK_TO_MRK' ? stLow : stHigh;
      const exitStation = loser.merakDirection === 'RK_TO_MRK' ? stHigh : stLow;
      const hold = createHold(loser, holdStation, exitStation, blockId, winner);
      result[i] = lockTrainAtStation(loser, hold, 0);
    }
  }

  // Step 3 (Pass 2): Hold AT_STATION trains strictly at wesel stations when outgoing block is occupied
  for (const idx of lokalIndices) {
    const tr = result[idx];
    if (lockedTripIds.has(tr.tripId) || tr.status !== 'AT_STATION' || tr.waitingForCrossing) {
      continue;
    }
    const nearest = findNearestCrossingStationIdx(tr.routeMeters);
    const isAtCrossingStation = nearest.dist <= 350;

    if (isAtCrossingStation) {
      const stIdx = nearest.idx;
      const outBlockIdx = tr.merakDirection === 'RK_TO_MRK' ? stIdx : stIdx - 1;
      if (outBlockIdx < 0 || outBlockIdx >= crossingStations.length - 1) continue;
      const st = crossingStations[stIdx];
      const exitStation =
        tr.merakDirection === 'RK_TO_MRK'
          ? crossingStations[stIdx + 1]
          : crossingStations[stIdx - 1];
      const oppIdx = lokalIndices.find((otherIdx) => {
        if (otherIdx === idx) return false;
        const opp = result[otherIdx];
        return (
          !lockedTripIds.has(opp.tripId) &&
          opp.status === 'IN_TRANSIT' &&
          opp.merakDirection !== tr.merakDirection &&
          findBlockIdx(opp.routeMeters) === outBlockIdx
        );
      });
      if (oppIdx !== undefined) {
        const hold = createHold(tr, st, exitStation, getBlockId(outBlockIdx), result[oppIdx]);
        result[idx] = lockTrainAtStation(tr, hold, 0);
      }
    } else {
      // Train paused at a small non-wesel halt: if opposing train occupies the same crossing block,
      // lock it back at the block's entry wesel station.
      const bIdx = findBlockIdx(tr.routeMeters);
      const oppIdx = lokalIndices.find((otherIdx) => {
        if (otherIdx === idx) return false;
        const opp = result[otherIdx];
        return (
          !lockedTripIds.has(opp.tripId) &&
          opp.status === 'IN_TRANSIT' &&
          opp.merakDirection !== tr.merakDirection &&
          findBlockIdx(opp.routeMeters) === bIdx
        );
      });
      if (oppIdx !== undefined) {
        const stLow = crossingStations[bIdx];
        const stHigh = crossingStations[bIdx + 1];
        const holdStation = tr.merakDirection === 'RK_TO_MRK' ? stLow : stHigh;
        const exitStation = tr.merakDirection === 'RK_TO_MRK' ? stHigh : stLow;
        const hold = createHold(tr, holdStation, exitStation, getBlockId(bIdx), result[oppIdx]);
        result[idx] = lockTrainAtStation(tr, hold, 0);
      }
    }
  }

  return result;
}

export function computeBantenRailwaySnapshot(
  now: Date = new Date(),
  simulationOffsetMinutes = 0,
  pointOverrides?: RailwayPointOverrideMap,
  customTrips?: TrainScheduleTrip[] | null
): RailwayPredictionSnapshot {
  const wib = getJakartaWibTimeParts(now);
  const rawSec = wib.secondsOfDay + simulationOffsetMinutes * 60;
  const wibSecondsOfDay = ((Math.round(rawSec) % 86400) + 86400) % 86400;
  const wibTimeText = `${formatSecToHhMm(wibSecondsOfDay)}:${String(wibSecondsOfDay % 60).padStart(2, '0')} WIB`;

  const resolvedStations =
    pointOverrides && Object.keys(pointOverrides).length > 0
      ? resolveBantenStations(pointOverrides)
      : BANTEN_RAILWAY_STATIONS;
  const resolvedPjlList =
    pointOverrides && Object.keys(pointOverrides).length > 0
      ? resolveBantenPosPjlList(pointOverrides)
      : BANTEN_POS_PJL_MASTER;

  const tripsToEvaluate =
    customTrips && customTrips.length > 0
      ? customTrips
      : pointOverrides && Object.keys(pointOverrides).length > 0
        ? buildBantenTrainSchedules(resolvedStations)
        : BANTEN_TRAIN_SCHEDULES;

  const activeTrains: ActiveTrainPrediction[] = [];
  const scheduledTrains: ActiveTrainPrediction[] = [];
  const pjlAlertMap = new Map<string, PjlApproachingAlert[]>();

  for (const pjl of resolvedPjlList) {
    pjlAlertMap.set(pjl.id, []);
  }

  for (const trip of tripsToEvaluate) {
    const firstStop = trip.stops[0];
    const lastStop = trip.stops[trip.stops.length - 1];
    const merakDirection: MerakTrackDirection | undefined =
      trip.serviceType === 'LOKAL_MERAK'
        ? trip.direction === 'TO_MERAK'
          ? 'RK_TO_MRK'
          : 'MRK_TO_RK'
        : undefined;
    const canonicalMerak = merakDirection ? getCanonicalMerakRouteInfo(merakDirection) : null;
    const directionLabel = canonicalMerak ? canonicalMerak.directionLabel : `Ke ${trip.destinationName}`;
    const resolvedOriginName = canonicalMerak ? canonicalMerak.originName : trip.originName;
    const resolvedDestinationName = canonicalMerak ? canonicalMerak.destinationName : trip.destinationName;
    const resolvedRouteLabel = canonicalMerak ? canonicalMerak.routeLabel : trip.routeLabel;
    const depText = formatSecToHhMm(firstStop.departureSec);
    const arrText = formatSecToHhMm(lastStop.arrivalSec);

    // Handle late-night trips crossing midnight gently
    const effectiveEndSec =
      lastStop.arrivalSec < firstStop.departureSec
        ? lastStop.arrivalSec + 86400
        : lastStop.arrivalSec;
    const normalizedNow =
      effectiveEndSec > 86400 && wibSecondsOfDay < 12000
        ? wibSecondsOfDay + 86400
        : wibSecondsOfDay;

    // 1. SCHEDULED: within 20 minutes prior to origin departure
    if (normalizedNow < firstStop.departureSec) {
      const waitSec = firstStop.departureSec - normalizedNow;
      if (waitSec <= 20 * 60) {
        const pos = interpolatePointAtRouteMeters(firstStop.routeMeters, trip.direction);
        scheduledTrains.push({
          tripId: trip.id,
          trainNumber: trip.trainNumber,
          trainName: trip.trainName,
          serviceType: trip.serviceType,
          direction: trip.direction,
          merakDirection,
          directionLabel,
          originName: resolvedOriginName,
          destinationName: resolvedDestinationName,
          routeLabel: resolvedRouteLabel,
          status: 'SCHEDULED',
          lat: pos.lat,
          lng: pos.lng,
          routeMeters: firstStop.routeMeters,
          bearingDeg: pos.bearingDeg,
          estimatedSpeedKmh: 0,
          currentStationName: firstStop.stationName,
          nextStationName: trip.stops[1].stationName,
          nextStationEtaSec: waitSec + Math.max(30, trip.stops[1].arrivalSec - firstStop.departureSec),
          progressPercent: 0,
          departureTimeText: depText,
          arrivalTimeText: arrText,
        });
      }
      continue;
    }

    if (normalizedNow > effectiveEndSec) {
      continue;
    }

    let activePred: ActiveTrainPrediction | null = null;
    const totalTripSec = Math.max(1, effectiveEndSec - firstStop.departureSec);
    const overallProgress = Math.max(
      0,
      Math.min(100, Math.round(((normalizedNow - firstStop.departureSec) / totalTripSec) * 100))
    );

    let secondsUntilStationDeparture = 0;

    for (let i = 0; i < trip.stops.length; i++) {
      const stop = trip.stops[i];
      if (normalizedNow >= stop.arrivalSec && normalizedNow <= stop.departureSec) {
        const nextStop = trip.stops[Math.min(i + 1, trip.stops.length - 1)];
        const pos = interpolatePointAtRouteMeters(stop.routeMeters, trip.direction);
        activePred = {
          tripId: trip.id,
          trainNumber: trip.trainNumber,
          trainName: trip.trainName,
          serviceType: trip.serviceType,
          direction: trip.direction,
          merakDirection,
          directionLabel,
          originName: resolvedOriginName,
          destinationName: resolvedDestinationName,
          routeLabel: resolvedRouteLabel,
          status: 'AT_STATION',
          lat: pos.lat,
          lng: pos.lng,
          routeMeters: stop.routeMeters,
          bearingDeg: pos.bearingDeg,
          estimatedSpeedKmh: 0,
          currentStationName: stop.stationName,
          nextStationName: nextStop.stationName,
          nextStationEtaSec: Math.max(15, nextStop.arrivalSec - normalizedNow),
          progressPercent: overallProgress,
          departureTimeText: depText,
          arrivalTimeText: arrText,
        };
        break;
      }

      if (i < trip.stops.length - 1) {
        const nextStop = trip.stops[i + 1];
        if (normalizedNow > stop.departureSec && normalizedNow < nextStop.arrivalSec) {
          const legDurationSec = Math.max(1, nextStop.arrivalSec - stop.departureSec);
          const alpha = Math.max(
            0,
            Math.min(1, (normalizedNow - stop.departureSec) / legDurationSec)
          );
          const routeMeters =
            stop.routeMeters + alpha * (nextStop.routeMeters - stop.routeMeters);
          const pos = interpolatePointAtRouteMeters(routeMeters, trip.direction);
          const legMeters = Math.abs(nextStop.routeMeters - stop.routeMeters);
          const legSpeedKmh = Math.max(
            42,
            Math.min(75, Math.round((legMeters / 1000 / (legDurationSec / 3600)) * 10) / 10)
          );

          activePred = {
            tripId: trip.id,
            trainNumber: trip.trainNumber,
            trainName: trip.trainName,
            serviceType: trip.serviceType,
            direction: trip.direction,
            merakDirection,
            directionLabel,
            originName: resolvedOriginName,
            destinationName: resolvedDestinationName,
            routeLabel: resolvedRouteLabel,
            status: 'IN_TRANSIT',
            lat: pos.lat,
            lng: pos.lng,
            routeMeters,
            bearingDeg: pos.bearingDeg,
            estimatedSpeedKmh: Math.round(legSpeedKmh || 60),
            currentStationName: null,
            nextStationName: nextStop.stationName,
            nextStationEtaSec: Math.max(5, nextStop.arrivalSec - normalizedNow),
            progressPercent: overallProgress,
            departureTimeText: depText,
            arrivalTimeText: arrText,
          };
          break;
        }
      }
    }

    if (!activePred) continue;
    activeTrains.push(activePred);
  }

  // Enforce single-track block crossing exclusivity for KA Lokal Merak (RK <-> MER)
  // Double-track KRL & KA Bandara pass freely.
  const resolvedActiveTrains = applySingleTrackCrossingLogic(activeTrains, resolvedStations, {
    evalSecondsOfDay: wibSecondsOfDay,
  });

  // Compute PJL approaching alerts AFTER crossing holds so held trains don't falsely trigger ahead PJLs
  for (const activePred of resolvedActiveTrains) {
    if (activePred.waitingForCrossing) continue;
    const canApproachPjl = activePred.status === 'IN_TRANSIT';
    if (!canApproachPjl) continue;

    const trip = tripsToEvaluate.find((t) => t.id === activePred.tripId);
    if (!trip) continue;
    const firstStop = trip.stops[0];
    const lastStop = trip.stops[trip.stops.length - 1];
    const minTripMeters = Math.min(firstStop.routeMeters, lastStop.routeMeters);
    const maxTripMeters = Math.max(firstStop.routeMeters, lastStop.routeMeters);
    const speedMetersPerSec = Math.max(12, ((activePred.estimatedSpeedKmh || 60) * 1000) / 3600);

    for (const pjl of resolvedPjlList) {
      if (pjl.routeMeters < minTripMeters - 200 || pjl.routeMeters > maxTripMeters + 200) {
        continue;
      }

      const signedAheadMeters =
        activePred.direction === 'TO_MERAK'
          ? pjl.routeMeters - activePred.routeMeters
          : activePred.routeMeters - pjl.routeMeters;

      if (signedAheadMeters < -15) {
        continue;
      }

      const distanceMeters = Math.max(0, Math.round(signedAheadMeters));
      const etaSeconds = Math.max(1, Math.round(distanceMeters / speedMetersPerSec));

      if (
        distanceMeters <= PJL_WARNING_DISTANCE_METERS ||
        (etaSeconds <= PJL_WARNING_ETA_SECONDS && distanceMeters <= 2500)
      ) {
        const distLabel = formatDistanceKmOrMeters(distanceMeters);
        const etaLabel = formatEtaText(etaSeconds);
        const alert: PjlApproachingAlert = {
          id: `${activePred.tripId}::${pjl.id}`,
          pjlId: pjl.id,
          pjlName: pjl.name,
          pjlRegion: pjl.region,
          pjlLat: pjl.lat,
          pjlLng: pjl.lng,
          tripId: activePred.tripId,
          trainNumber: activePred.trainNumber,
          trainName: activePred.trainName,
          serviceType: activePred.serviceType,
          direction: activePred.direction,
          directionLabel: activePred.directionLabel,
          trainLat: activePred.lat,
          trainLng: activePred.lng,
          distanceMeters,
          etaSeconds,
          bannerText: `⚠️ PERINGATAN: ${activePred.trainNumber} (${activePred.trainName}) mendekati ${pjl.name} (Jarak: ${distLabel} | ETA: ${etaLabel})`,
        };
        pjlAlertMap.get(pjl.id)?.push(alert);
      }
    }
  }

  const activeAlerts: PjlApproachingAlert[] = [];
  const pjlStates: PjlRuntimeState[] = resolvedPjlList.map((pjl) => {
    const list = (pjlAlertMap.get(pjl.id) || []).sort((a, b) => a.etaSeconds - b.etaSeconds);
    for (const a of list) {
      activeAlerts.push(a);
    }
    return {
      ...pjl,
      isBlinking: list.length > 0,
      approachingAlerts: list,
      nearestAlert: list[0] ?? null,
    };
  });

  activeAlerts.sort((a, b) => a.etaSeconds - b.etaSeconds);

  return {
    wibTimeText,
    wibSecondsOfDay,
    stations: resolvedStations,
    activeTrains: resolvedActiveTrains,
    scheduledTrains,
    pjlStates,
    activeAlerts,
    allTrips: tripsToEvaluate,
  };
}

export function findMatchingPjlStateForCoords(
  lat: number,
  lng: number,
  pjlStates: PjlRuntimeState[],
  maxMeters = 350
): PjlRuntimeState | null {
  let best: PjlRuntimeState | null = null;
  let bestDist = maxMeters;
  for (const pjl of pjlStates) {
    const d = haversineMeters({lat, lng}, {lat: pjl.lat, lng: pjl.lng});
    if (d <= bestDist) {
      bestDist = d;
      best = pjl;
    }
  }
  return best;
}
