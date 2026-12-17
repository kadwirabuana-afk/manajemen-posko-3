export type TrafficCongestionLevel = 'Lancar' | 'Padat' | 'Macet';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface BantenTrafficCorridorConfig {
  id: string;
  name: string;
  regencyArea: string;
  origin: LatLngPoint;
  destination: LatLngPoint;
  focus: LatLngPoint;
}

export interface BantenCorridorTrafficReport extends BantenTrafficCorridorConfig {
  distanceMeters: number;
  durationSeconds: number;
  staticDurationSeconds: number;
  delayMinutes: number;
  ratio: number;
  level: TrafficCongestionLevel;
}

export interface TomTomTrafficIncident {
  id: string;
  lat: number;
  lng: number;
  title: string;
  from: string;
  to: string;
  delayMinutes: number;
  magnitudeOfDelay: number; // 0: unknown, 1: minor, 2: moderate, 3: major, 4: indefinite/road closed
  iconCategory: number;
  lengthMeters: number;
}

export interface BantenTrafficSnapshot {
  corridors: BantenCorridorTrafficReport[];
  lastCheckedAt: string | null;
  loading: boolean;
  error: string | null;
}

// Strict geographic bounding box of Banten Province
export const BANTEN_BOUNDS = {
  minLat: -7.15,
  maxLat: -5.85,
  minLng: 105.05,
  maxLng: 106.8,
} as const;

// Focused Toll & Arterial Banten BBox (~5,725 km², under TomTom 10,000 km² limit; covers Palka & Labuan)
export const TOMTOM_BANTEN_INCIDENT_BBOX = '105.80,-6.40,106.70,-5.88';

export function isWithinBantenBounds(lat: number, lng: number): boolean {
  return (
    lat >= BANTEN_BOUNDS.minLat &&
    lat <= BANTEN_BOUNDS.maxLat &&
    lng >= BANTEN_BOUNDS.minLng &&
    lng <= BANTEN_BOUNDS.maxLng
  );
}

// Core strategic arterial & toll corridors inside Banten Province
export const BANTEN_TRAFFIC_CORRIDORS: BantenTrafficCorridorConfig[] = [
  {
    id: 'tol-tangerang-merak',
    name: 'Tol Tangerang–Merak (Cikupa – Serang Timur)',
    regencyArea: 'Kab. Tangerang – Kota Serang, Banten',
    origin: {lat: -6.2248, lng: 106.5174},
    destination: {lat: -6.1225, lng: 106.1912},
    focus: {lat: -6.165, lng: 106.355},
  },
  {
    id: 'cilegon-merak',
    name: 'Jalur Arteri Cilegon – Pelabuhan Merak',
    regencyArea: 'Kota Cilegon, Banten',
    origin: {lat: -6.0175, lng: 106.0537},
    destination: {lat: -5.9324, lng: 105.9998},
    focus: {lat: -5.975, lng: 106.026},
  },
  {
    id: 'serang-pandeglang',
    name: 'Koridor Serang – Pandeglang – Rangkasbitung',
    regencyArea: 'Serang – Pandeglang – Lebak, Banten',
    origin: {lat: -6.12, lng: 106.1503},
    destination: {lat: -6.3085, lng: 106.1066},
    focus: {lat: -6.215, lng: 106.128},
  },
  {
    id: 'tangerang-soetta',
    name: 'Koridor Kota Tangerang – Bandara Soekarno-Hatta',
    regencyArea: 'Kota Tangerang, Banten',
    origin: {lat: -6.1783, lng: 106.6319},
    destination: {lat: -6.1275, lng: 106.6537},
    focus: {lat: -6.152, lng: 106.643},
  },
  {
    id: 'cilegon-anyer',
    name: 'Ruas Cilegon – Anyer',
    regencyArea: 'Kota Cilegon – Kab. Serang, Banten',
    origin: {lat: -6.0024, lng: 106.0111},
    destination: {lat: -6.0600, lng: 105.9250},
    focus: {lat: -6.031, lng: 105.968},
  },
  {
    id: 'anyer-labuan',
    name: 'Ruas Anyer – Labuan',
    regencyArea: 'Kab. Serang – Kab. Pandeglang, Banten',
    origin: {lat: -6.0600, lng: 105.9250},
    destination: {lat: -6.3700, lng: 105.8250},
    focus: {lat: -6.215, lng: 105.875},
  },
  {
    id: 'labuan-pandeglang',
    name: 'Ruas Labuan – Pandeglang',
    regencyArea: 'Kab. Pandeglang, Banten',
    origin: {lat: -6.3700, lng: 105.8250},
    destination: {lat: -6.3085, lng: 106.1066},
    focus: {lat: -6.339, lng: 105.966},
  },
  {
    id: 'pandeglang-serang',
    name: 'Ruas Pandeglang – Serang',
    regencyArea: 'Kab. Pandeglang – Kota Serang, Banten',
    origin: {lat: -6.3085, lng: 106.1066},
    destination: {lat: -6.12, lng: 106.1503},
    focus: {lat: -6.214, lng: 106.128},
  },
  {
    id: 'jalan-raya-labuan',
    name: 'Koridor Jalan Raya Labuan (Pandeglang – Saketi – Labuan)',
    regencyArea: 'Kab. Pandeglang, Banten',
    origin: {lat: -6.3085, lng: 106.1066},
    destination: {lat: -6.3700, lng: 105.8250},
    focus: {lat: -6.355, lng: 105.955},
  },
  {
    id: 'jalan-raya-palka',
    name: 'Koridor Jalan Raya Palka (Palima – Padarincang – Cinangka)',
    regencyArea: 'Kota Serang – Kab. Serang, Banten',
    origin: {lat: -6.1786, lng: 106.1490},
    destination: {lat: -6.1408, lng: 105.8643},
    focus: {lat: -6.198, lng: 105.985},
  },
];

export function classifyBantenCongestion(
  durationMillis: number,
  staticDurationMillis: number
): {
  level: TrafficCongestionLevel;
  delayMinutes: number;
  ratio: number;
} {
  const safeStatic = staticDurationMillis > 0 ? staticDurationMillis : durationMillis;
  const delayMillis = Math.max(0, durationMillis - safeStatic);
  const delayMinutes = Math.round(delayMillis / 60000);
  const ratio = safeStatic > 0 ? durationMillis / safeStatic : 1;

  if (ratio >= 1.45 || delayMinutes >= 12) {
    return {level: 'Macet', delayMinutes, ratio};
  }
  if (ratio >= 1.18 || delayMinutes >= 4) {
    return {level: 'Padat', delayMinutes, ratio};
  }
  return {level: 'Lancar', delayMinutes, ratio};
}

export function formatTrafficMinutes(seconds: number): string {
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins < 60) return `${mins} mnt`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs} j ${rem} mnt` : `${hrs} j`;
}

// Runtime + daily-persisted guard: once TomTom daily quota (429) or forbidden key (403) is hit,
// stop calling TomTom endpoints for today so no further 429 errors occur.
const TOMTOM_LOCK_STORAGE_KEY = 'poskolalin_tomtom_lock_v1';
let tomTomQuotaLockedReason: 'quota' | 'invalid_key' | null = null;

function readPersistedTomTomLock(): 'quota' | 'invalid_key' | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(TOMTOM_LOCK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {date?: string; reason?: string};
    const today = new Date().toISOString().slice(0, 10);
    if (parsed.date === today && (parsed.reason === 'quota' || parsed.reason === 'invalid_key')) {
      return parsed.reason;
    }
    window.localStorage.removeItem(TOMTOM_LOCK_STORAGE_KEY);
    return null;
  } catch {
    return null;
  }
}

export function getTomTomApiKey(): string {
  return String(import.meta.env.VITE_TOMTOM_API_KEY || '').trim();
}

export function hasGoogleMapsApiKey(): boolean {
  return Boolean(String(import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim());
}

export function getTomTomLockReason(): 'quota' | 'invalid_key' | null {
  if (!tomTomQuotaLockedReason) {
    tomTomQuotaLockedReason = readPersistedTomTomLock();
  }
  return tomTomQuotaLockedReason;
}

export const MAX_PATROL_CORRIDOR_PROXIMITY_METERS = 2500;
export const MAX_PATROL_GPS_ACCURACY_METERS = 300;

function haversinePointMeters(a: LatLngPoint, b: LatLngPoint): number {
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

function distancePointToSegmentMeters(
  point: LatLngPoint,
  segStart: LatLngPoint,
  segEnd: LatLngPoint
): number {
  const refLatRad = (((segStart.lat + segEnd.lat) / 2) * Math.PI) / 180;
  const metersPerDegLat = 111320;
  const metersPerDegLng = 111320 * Math.cos(refLatRad);

  const ax = 0;
  const ay = 0;
  const bx = (segEnd.lng - segStart.lng) * metersPerDegLng;
  const by = (segEnd.lat - segStart.lat) * metersPerDegLat;
  const px = (point.lng - segStart.lng) * metersPerDegLng;
  const py = (point.lat - segStart.lat) * metersPerDegLat;

  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 0.0001) {
    return haversinePointMeters(point, segStart);
  }
  const t = Math.max(0, Math.min(1, (px * dx + py * dy) / lenSq));
  const closestPoint: LatLngPoint = {
    lat: segStart.lat + t * (segEnd.lat - segStart.lat),
    lng: segStart.lng + t * (segEnd.lng - segStart.lng),
  };
  return haversinePointMeters(point, closestPoint);
}

export function calculateDistancePointToCorridorMeters(
  lat: number,
  lng: number,
  corridor: BantenTrafficCorridorConfig
): number {
  const pt: LatLngPoint = {lat, lng};
  const leg1 = distancePointToSegmentMeters(pt, corridor.origin, corridor.focus);
  const leg2 = distancePointToSegmentMeters(pt, corridor.focus, corridor.destination);
  return Math.round(Math.min(leg1, leg2));
}

export function findCorridorByIdOrName(
  corridorId?: string | null,
  corridorName?: string | null
): BantenTrafficCorridorConfig | null {
  const cleanId = (corridorId || '').trim();
  if (cleanId) {
    const byId = BANTEN_TRAFFIC_CORRIDORS.find((c) => c.id === cleanId);
    if (byId) return byId;
  }
  const cleanName = (corridorName || '').trim().toLowerCase();
  if (cleanName) {
    const exact = BANTEN_TRAFFIC_CORRIDORS.find((c) => c.name.toLowerCase() === cleanName);
    if (exact) return exact;
    const partial = BANTEN_TRAFFIC_CORRIDORS.find(
      (c) =>
        c.name.toLowerCase().includes(cleanName) || cleanName.includes(c.name.toLowerCase())
    );
    if (partial) return partial;
  }
  return null;
}

export function lockTomTomQuota(reason: 'quota' | 'invalid_key'): void {
  if (tomTomQuotaLockedReason === reason) return;
  tomTomQuotaLockedReason = reason;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        TOMTOM_LOCK_STORAGE_KEY,
        JSON.stringify({
          date: new Date().toISOString().slice(0, 10),
          reason,
        })
      );
    } catch {
      // Ignore storage errors
    }
    window.dispatchEvent(new CustomEvent('tomtom-quota-exceeded', {detail: {reason}}));
  }
}

export type MapEngineOption = 'osm' | 'google';
const MAP_ENGINE_STORAGE_KEY = 'poskolalin_map_engine_v1';

export function getStoredMapEngine(): MapEngineOption {
  if (typeof window === 'undefined') return 'osm';
  try {
    const raw = window.localStorage.getItem(MAP_ENGINE_STORAGE_KEY);
    if (raw === 'google') return 'google';
    if (raw === 'osm') {
      return getTomTomLockReason() && hasGoogleMapsApiKey() ? 'google' : 'osm';
    }
    if ((!getTomTomApiKey() || getTomTomLockReason()) && hasGoogleMapsApiKey()) {
      return 'google';
    }
    return 'osm';
  } catch {
    return 'osm';
  }
}

export function saveStoredMapEngine(engine: MapEngineOption): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MAP_ENGINE_STORAGE_KEY, engine);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

