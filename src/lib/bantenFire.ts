import type {PoskoChatMessage} from '../types/posko';

export type FireRiskLevel = 'RENDAH' | 'SEDANG' | 'TINGGI' | 'EKSTREM';

export interface SatelliteHotspotPoint {
  id: string;
  lat: number;
  lng: number;
  brightnessK: number;
  confidence: string;
  satellite: string;
  acquiredAtWib: string;
  corridorName: string;
  distanceToCorridorKm: number;
  source: 'nasa_firms' | 'simulation';
}

export interface CorridorFireWeatherZone {
  id: string;
  name: string;
  corridorLabel: string;
  lat: number;
  lng: number;
  temperatureC: number;
  relativeHumidityPct: number;
  windSpeedKmh: number;
  precipitationMm: number;
  vaporPressureDeficitKpa: number;
  riskScore: number;
  riskLevel: FireRiskLevel;
}

export interface BantenDamkarStation {
  id: string;
  name: string;
  regency: string;
  corridor: string;
  phone: string;
  lat: number;
  lng: number;
}

export interface ParsedOfficerFireReport {
  id: string;
  chatId: string;
  poskoId: string;
  poskoCode: string;
  poskoName: string;
  corridorName: string;
  categoryLabel: string;
  message: string;
  senderLabel: string;
  lat: number;
  lng: number;
  createdAtMs: number;
  hasExactGps: boolean;
  attachmentDataUrl?: string;
  driveFileUrl?: string;
  nearestDamkar: BantenDamkarStation;
  distanceToDamkarKm: number;
}

export interface BantenFireHotspotSnapshot {
  fetchedAtIso: string;
  fetchedAtWib: string;
  sourceLabel: string;
  firmsConfigured: boolean;
  hotspots: SatelliteHotspotPoint[];
  fireWeatherZones: CorridorFireWeatherZone[];
  highestRiskLevel: FireRiskLevel;
  alertHeadline: string | null;
  lastError: string | null;
}

export const BANTEN_FIRE_CORRIDOR_ANCHORS: Array<{
  id: string;
  name: string;
  corridorLabel: string;
  lat: number;
  lng: number;
}> = [
  {
    id: 'fire-zone-merak-cilegon',
    name: 'Koridor Industri Merak – Cilegon – Ciwandan',
    corridorLabel: 'Tol Merak / JLS Cilegon / Kawasan Industri',
    lat: -5.988,
    lng: 105.988,
  },
  {
    id: 'fire-zone-serang-cikande',
    name: 'Koridor Serang – Ciruas – Cikande',
    corridorLabel: 'Tol Tangerang–Merak KM 52–77',
    lat: -6.148,
    lng: 106.235,
  },
  {
    id: 'fire-zone-tangerang-cikupa',
    name: 'Koridor Tangerang – Balaraja – Cikupa',
    corridorLabel: 'Tol Tangerang–Merak KM 26–42 & Akses CGK',
    lat: -6.208,
    lng: 106.485,
  },
  {
    id: 'fire-zone-anyer-carita',
    name: 'Koridor Wisata Anyer – Cinangka – Carita',
    corridorLabel: 'Jalur Wisata Pesisir Barat Banten',
    lat: -6.192,
    lng: 105.862,
  },
  {
    id: 'fire-zone-rangkas-lebak',
    name: 'Koridor Rangkasbitung – Tol Serpan – Lebak',
    corridorLabel: 'Tol Serang–Panimbang & Lintas Tengah',
    lat: -6.365,
    lng: 106.238,
  },
  {
    id: 'fire-zone-bayah-selatan',
    name: 'Koridor Selatan Malingping – Bayah',
    corridorLabel: 'Lintas Pantai Selatan Banten',
    lat: -6.878,
    lng: 106.095,
  },
];

// Pos Damkar Utama di Provinsi Banten untuk respon cepat posko lapangan
export const BANTEN_DAMKAR_STATIONS: BantenDamkarStation[] = [
  {
    id: 'damkar-cilegon',
    name: 'Damkar Kota Cilegon (Mako Jombang / Merak)',
    regency: 'Kota Cilegon',
    corridor: 'Merak – Tol Cilegon – Ciwandan',
    phone: '0254-391113',
    lat: -6.0128,
    lng: 106.0462,
  },
  {
    id: 'damkar-serang-kota',
    name: 'Damkar Kota Serang',
    regency: 'Kota Serang',
    corridor: 'Serang Timur – Kemang – Pakupatan',
    phone: '0254-200113',
    lat: -6.1184,
    lng: 106.1538,
  },
  {
    id: 'damkar-serang-anyer',
    name: 'Pos Damkar Kab. Serang (Anyer / Cikande)',
    regency: 'Kab. Serang',
    corridor: 'Pesisir Anyer – Industri Cikande',
    phone: '0254-200718',
    lat: -6.0825,
    lng: 105.9102,
  },
  {
    id: 'damkar-tangerang-kab',
    name: 'BPBD / Damkar Kab. Tangerang (Curug – Cikupa)',
    regency: 'Kab. Tangerang',
    corridor: 'Tol Cikupa – Balaraja – BTO',
    phone: '021-5984343',
    lat: -6.2452,
    lng: 106.5518,
  },
  {
    id: 'damkar-pandeglang',
    name: 'Damkar Kab. Pandeglang (Labuan / Kota)',
    regency: 'Kab. Pandeglang',
    corridor: 'Carita – Labuan – Mengger',
    phone: '0253-201113',
    lat: -6.3105,
    lng: 106.1065,
  },
  {
    id: 'damkar-lebak',
    name: 'Damkar Kab. Lebak (Rangkasbitung)',
    regency: 'Kab. Lebak',
    corridor: 'Rangkasbitung – Tol Serpan',
    phone: '0252-201113',
    lat: -6.3574,
    lng: 106.2498,
  },
  {
    id: 'damkar-bayah',
    name: 'Pos Damkar Lebak Selatan (Malingping / Bayah)',
    regency: 'Kab. Lebak Selatan',
    corridor: 'Binuangeun – Malingping – Bayah',
    phone: '112 / BPBD Lebak',
    lat: -6.8425,
    lng: 105.9952,
  },
];

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function findNearestDamkarStation(
  lat: number,
  lng: number
): {station: BantenDamkarStation; distanceKm: number} {
  let best = BANTEN_DAMKAR_STATIONS[0];
  let bestDist = Infinity;
  for (const st of BANTEN_DAMKAR_STATIONS) {
    const d = haversineKm(lat, lng, st.lat, st.lng);
    if (d < bestDist) {
      bestDist = d;
      best = st;
    }
  }
  return {station: best, distanceKm: Number(bestDist.toFixed(1))};
}

export function findNearestFireCorridor(
  lat: number,
  lng: number
): {corridorName: string; distanceKm: number} {
  let best = BANTEN_FIRE_CORRIDOR_ANCHORS[0];
  let bestDist = Infinity;
  for (const z of BANTEN_FIRE_CORRIDOR_ANCHORS) {
    const d = haversineKm(lat, lng, z.lat, z.lng);
    if (d < bestDist) {
      bestDist = d;
      best = z;
    }
  }
  return {corridorName: best.name, distanceKm: Number(bestDist.toFixed(1))};
}

export function computeFireRiskFromWeather(params: {
  temperatureC: number;
  relativeHumidityPct: number;
  windSpeedKmh: number;
  precipitationMm: number;
  vaporPressureDeficitKpa: number;
}): {riskScore: number; riskLevel: FireRiskLevel} {
  let score = 0;
  if (params.temperatureC >= 35) score += 35;
  else if (params.temperatureC >= 32) score += 24;
  else if (params.temperatureC >= 29) score += 14;
  else score += 5;

  if (params.relativeHumidityPct <= 40) score += 35;
  else if (params.relativeHumidityPct <= 55) score += 22;
  else if (params.relativeHumidityPct <= 70) score += 10;

  if (params.windSpeedKmh >= 28) score += 20;
  else if (params.windSpeedKmh >= 18) score += 12;
  else if (params.windSpeedKmh >= 10) score += 5;

  if (params.vaporPressureDeficitKpa >= 1.8) score += 12;
  else if (params.vaporPressureDeficitKpa >= 1.2) score += 6;

  if (params.precipitationMm >= 2) score = Math.max(5, score - 35);
  else if (params.precipitationMm >= 0.3) score = Math.max(8, score - 18);

  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const riskLevel: FireRiskLevel =
    clamped >= 76 ? 'EKSTREM' : clamped >= 54 ? 'TINGGI' : clamped >= 32 ? 'SEDANG' : 'RENDAH';
  return {riskScore: clamped, riskLevel};
}

export function isFireReportMessage(msg: PoskoChatMessage): boolean {
  if (!msg) return false;
  const tpl = String(msg.templateLabel || '').toLowerCase();
  const text = String(msg.message || '').toLowerCase();
  return (
    tpl.includes('kebakaran') ||
    text.startsWith('[kebakaran]') ||
    (msg.condition === 'Kejadian Darurat' && /kebakaran|titik api|karhutla|damkar/i.test(text))
  );
}

export function extractOfficerFireReports(
  poskoChats: PoskoChatMessage[],
  poskos: Array<{id: string; lat: number; lng: number; corridor: string}>,
  maxAgeMs = 24 * 60 * 60 * 1000
): ParsedOfficerFireReport[] {
  const now = Date.now();
  const poskoMap = new Map(poskos.map((p) => [p.id, p]));
  const out: ParsedOfficerFireReport[] = [];

  for (const msg of poskoChats) {
    if (!isFireReportMessage(msg)) continue;
    const createdMs = msg.createdAt?.toMillis?.() ?? 0;
    if (createdMs > 0 && now - createdMs > maxAgeMs) continue;

    const fallbackPosko = poskoMap.get(msg.poskoId);
    const hasExactGps =
      typeof msg.reportLat === 'number' &&
      Number.isFinite(msg.reportLat) &&
      typeof msg.reportLng === 'number' &&
      Number.isFinite(msg.reportLng);
    const lat = hasExactGps ? msg.reportLat! : fallbackPosko?.lat;
    const lng = hasExactGps ? msg.reportLng! : fallbackPosko?.lng;
    if (typeof lat !== 'number' || typeof lng !== 'number') continue;

    const nearest = findNearestDamkarStation(lat, lng);
    const senderLabel = msg.senderFirstName
      ? `${msg.senderFirstName} · ${msg.senderPoskoCode || msg.poskoCode}`
      : `${msg.senderName} · ${msg.poskoCode}`;

    out.push({
      id: `fire-${msg.id}`,
      chatId: msg.id,
      poskoId: msg.poskoId,
      poskoCode: msg.poskoCode,
      poskoName: msg.poskoName,
      corridorName: msg.corridorName || fallbackPosko?.corridor || msg.poskoName,
      categoryLabel: msg.templateLabel || 'Laporan Kebakaran',
      message: msg.message.replace(/^\[KEBAKARAN\]\s*/i, '').trim(),
      senderLabel,
      lat,
      lng,
      createdAtMs: createdMs || now,
      hasExactGps,
      attachmentDataUrl: msg.attachmentDataUrl,
      driveFileUrl: msg.driveFileUrl,
      nearestDamkar: nearest.station,
      distanceToDamkarKm: nearest.distanceKm,
    });
  }

  return out.sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export function createFireHotspotSimulationSnapshot(
  base: BantenFireHotspotSnapshot | null
): BantenFireHotspotSnapshot {
  const now = new Date();
  const wibTime = `${new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(now)} WIB`;

  const simHotspot: SatelliteHotspotPoint = {
    id: `sim-hotspot-tol-${now.getMinutes()}`,
    lat: -6.0285,
    lng: 106.0385,
    brightnessK: 348.6,
    confidence: 'TINGGI (Uji)',
    satellite: 'SIMULASI VIIRS-SNPP',
    acquiredAtWib: wibTime,
    corridorName: 'Koridor Industri Merak – Cilegon – Ciwandan (Dekat Tol Cilegon Timur)',
    distanceToCorridorKm: 0.9,
    source: 'simulation',
  };

  return {
    fetchedAtIso: now.toISOString(),
    fetchedAtWib: wibTime,
    sourceLabel: 'MODE SIMULASI UJI ALARM · Pemantauan Hotspot & Cuaca Api Banten',
    firmsConfigured: base?.firmsConfigured ?? false,
    hotspots: [simHotspot, ...(base?.hotspots || [])],
    fireWeatherZones: base?.fireWeatherZones || [],
    highestRiskLevel: 'TINGGI',
    alertHeadline:
      '[SIMULASI] Terdeteksi 1 Titik Panas (Hotspot) dekat Jalur Tol Cilegon – Merak (±0.9 km)',
    lastError: null,
  };
}
