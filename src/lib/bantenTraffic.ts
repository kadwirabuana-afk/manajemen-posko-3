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

// Focused Toll & Arterial Metro Banten BBox (~4,226 km², well under TomTom 10,000 km² limit)
export const TOMTOM_BANTEN_INCIDENT_BBOX = '105.92,-6.32,106.70,-5.88';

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

// Runtime guard: once TomTom daily quota (429) or forbidden key (403) is hit,
// stop calling TomTom endpoints for this session so no further errors or charges occur.
let tomTomQuotaLockedReason: 'quota' | 'invalid_key' | null = null;

export function getTomTomApiKey(): string {
  return String(import.meta.env.VITE_TOMTOM_API_KEY || '').trim();
}

export function getTomTomLockReason(): 'quota' | 'invalid_key' | null {
  return tomTomQuotaLockedReason;
}

export function lockTomTomQuota(reason: 'quota' | 'invalid_key'): void {
  if (tomTomQuotaLockedReason === reason) return;
  tomTomQuotaLockedReason = reason;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('tomtom-quota-exceeded', {detail: {reason}}));
  }
}
