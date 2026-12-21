import type {LatLngPoint} from './bantenTraffic.ts';
import {
  detectAlki1CrossingStatus,
  type Alki1RouteDirectionStatus,
} from './bantenMaritimeCorridors.ts';

export type BantenVesselCategory =
  | 'FERI_RORO'
  | 'KARGO'
  | 'TANKER'
  | 'TUGBOAT'
  | 'PENUMPANG';

export type VesselLayerFilter = 'ALL' | 'ASDP_ONLY' | 'NON_ASDP_ONLY';
export type AisDataSourceMode = 'LIVE_AIS' | 'SIMULASI_JADWAL';
export type AisConnectionState = 'connected' | 'connecting' | 'fallback' | 'error';

export const BANTEN_WATERS_AIS_BBOX = {
  southLat: -7.02,
  westLng: 105.05,
  northLat: -5.75,
  eastLng: 106.55,
} as const;

export const OPENWATERS_REST_VESSELS_URL = 'https://ais.openwaters.io/v1/vessels';
export const OPENWATERS_WS_URL = 'wss://ais.openwaters.io/v1/stream';
export const OPENWATERS_BANTEN_BBOX_PARAM = `${BANTEN_WATERS_AIS_BBOX.southLat},${BANTEN_WATERS_AIS_BBOX.westLng},${BANTEN_WATERS_AIS_BBOX.northLat},${BANTEN_WATERS_AIS_BBOX.eastLng}`;
export const OPENWATERS_BANTEN_BBOX_ARRAY: [[number, number, number, number]] = [
  [
    BANTEN_WATERS_AIS_BBOX.southLat,
    BANTEN_WATERS_AIS_BBOX.westLng,
    BANTEN_WATERS_AIS_BBOX.northLat,
    BANTEN_WATERS_AIS_BBOX.eastLng,
  ],
];

export interface AisLiveVesselRecord {
  mmsi: string;
  vesselName: string;
  shipTypeCode: number | null;
  category: BantenVesselCategory;
  categoryLabel: string;
  lat: number;
  lng: number;
  speedKnots: number;
  headingDeg: number;
  cogDeg: number;
  navStatusCode: number | null;
  navStatusLabel: string;
  destination: string;
  callSign: string;
  imoNumber: number | null;
  lastUpdatedMs: number;
  lastUpdatedIso: string;
}

export interface BantenAisApiSyncPayload {
  sourceMode: 'live_ais' | 'schedule_fallback';
  provider: string;
  attribution: string;
  fetchedAtWib: string;
  fetchedAtIso: string;
  bbox: {
    southLat: number;
    westLng: number;
    northLat: number;
    eastLng: number;
  };
  count: number;
  vessels: AisLiveVesselRecord[];
  note: string;
}

export interface BantenMaritimeVessel {
  id: string;
  mmsi: string;
  vesselName: string;
  category: BantenVesselCategory;
  categoryLabel: string;
  isAsdpFerry: boolean;
  source: 'live_ais' | 'schedule_sim';
  lat: number;
  lng: number;
  speedKnots: number;
  headingDeg: number;
  corridorName: string;
  destination: string;
  navStatusLabel: string;
  syncedTripId?: string;
  syncedAsdpSummary?: string;
  targetPortId?: string | null;
  alki1RouteStatus?: Alki1RouteDirectionStatus | null;
  alki1StatusLabel?: string | null;
  lastUpdatedIso: string;
}

export function getOpenWatersApiKey(): string {
  try {
    const raw =
      (import.meta as unknown as {env?: Record<string, string | undefined>}).env
        ?.VITE_OPENWATERS_API_KEY ?? '';
    return typeof raw === 'string' ? raw.trim() : '';
  } catch {
    return '';
  }
}

export function isPointInBantenWatersBbox(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= BANTEN_WATERS_AIS_BBOX.southLat &&
    lat <= BANTEN_WATERS_AIS_BBOX.northLat &&
    lng >= BANTEN_WATERS_AIS_BBOX.westLng &&
    lng <= BANTEN_WATERS_AIS_BBOX.eastLng
  );
}

/**
 * Simplified coastal land-mask polygons (kept ~200-350m landward of official piers
 * so docked vessels at jetties are never falsely flagged as inland) used to detect
 * and clamp stray AIS / simulated vessel coordinates back onto open sea waypoints.
 */
const BANTEN_LAND_MASK_POLYGONS: Array<Array<[number, number]>> = [
  // Banten mainland coastline + southern interior
  [
    [-6.0545, 106.56],
    [-6.048, 106.472],
    [-6.048, 106.452],
    [-6.038, 106.405],
    [-6.02, 106.34],
    [-5.995, 106.265],
    [-6.015, 106.195],
    [-5.995, 106.14],
    [-5.962, 106.108],
    [-5.9445, 106.0875],
    [-5.918, 106.088],
    [-5.895, 106.082],
    [-5.878, 106.065],
    [-5.879, 106.048],
    [-5.8895, 106.0295],
    [-5.908, 106.013],
    [-5.9218, 105.9995],
    [-5.9298, 105.9992],
    [-5.9355, 106.0012],
    [-5.9405, 106.0018],
    [-5.951, 105.9995],
    [-5.9708, 105.9965],
    [-5.978, 105.9915],
    [-5.998, 105.978],
    [-6.0115, 105.9595],
    [-6.0192, 105.9548],
    [-6.0398, 105.93],
    [-6.068, 105.89],
    [-6.12, 105.872],
    [-6.19, 105.85],
    [-6.27, 105.84],
    [-6.4, 105.825],
    [-6.5, 105.7],
    [-6.62, 105.5],
    [-6.735, 105.33],
    [-6.845, 105.34],
    [-6.86, 105.62],
    [-6.9, 105.95],
    [-6.935, 106.2],
    [-6.949, 106.246],
    [-6.96, 106.35],
    [-7.05, 106.56],
  ],
  // Lampung / Sumatra coastline north of Bakauheni
  [
    [-5.74, 105.5],
    [-5.74, 105.85],
    [-5.835, 105.805],
    [-5.862, 105.762],
    [-5.868, 105.752],
    [-5.882, 105.738],
    [-5.86, 105.67],
    [-5.79, 105.58],
  ],
  // Pulau Sangiang
  [
    [-5.936, 105.846],
    [-5.946, 105.873],
    [-5.975, 105.872],
    [-5.978, 105.842],
  ],
  // Pulau Panaitan
  [
    [-6.518, 105.175],
    [-6.555, 105.265],
    [-6.645, 105.255],
    [-6.635, 105.135],
    [-6.56, 105.128],
  ],
  // Pulau Panjang (Teluk Banten)
  [
    [-5.926, 106.143],
    [-5.928, 106.17],
    [-5.946, 106.168],
    [-5.945, 106.142],
  ],
  // Pulau Merak Besar (contour OSM WAY 110814568)
  [
    [-5.93163, 105.98556],
    [-5.93385, 105.98654],
    [-5.93638, 105.98691],
    [-5.9372, 105.98776],
    [-5.93715, 105.98972],
    [-5.93663, 105.99112],
    [-5.93428, 105.99294],
    [-5.93359, 105.99363],
    [-5.93248, 105.99366],
    [-5.93164, 105.99247],
    [-5.93056, 105.99048],
    [-5.93066, 105.98941],
    [-5.93095, 105.98781],
  ],
  // Pulau Merak Kecil (contour OSM WAY 110814566)
  [
    [-5.94211, 105.99633],
    [-5.94234, 105.99675],
    [-5.94213, 105.99772],
    [-5.9415, 105.99787],
    [-5.9412, 105.99794],
    [-5.94154, 105.99722],
  ],
  // Pulau Sebesi & Sebuku
  [
    [-5.875, 105.475],
    [-5.875, 105.545],
    [-5.955, 105.545],
    [-5.955, 105.475],
  ],
  // Kepulauan Krakatau
  [
    [-6.09, 105.39],
    [-6.09, 105.47],
    [-6.17, 105.47],
    [-6.17, 105.39],
  ],
];

export const SAFE_BANTEN_SEA_WAYPOINTS: Array<{lat: number; lng: number; zoneId?: string}> = [
  {lat: -5.9284, lng: 105.99165, zoneId: 'merak-asdp'},
  {lat: -5.9221, lng: 105.9862, zoneId: 'merak-asdp'},
  {lat: -5.94035, lng: 105.9915, zoneId: 'merak-asdp'},
  {lat: -5.9182, lng: 105.9685},
  {lat: -5.908, lng: 105.915},
  {lat: -5.898, lng: 105.868},
  {lat: -5.8895, lng: 105.822},
  {lat: -5.881, lng: 105.783},
  {lat: -5.9576, lng: 106.1149, zoneId: 'bbj-bojonegara'},
  {lat: -5.932, lng: 106.121, zoneId: 'bbj-bojonegara'},
  {lat: -5.91, lng: 106.112, zoneId: 'bbj-bojonegara'},
  {lat: -5.855, lng: 106.065},
  {lat: -5.8866, lng: 106.0258, zoneId: 'tuks-suralaya'},
  {lat: -5.9192, lng: 105.9943, zoneId: 'tuks-indah-kiat'},
  {lat: -5.9698, lng: 105.9915, zoneId: 'tuks-pertamina-gerem'},
  {lat: -5.9749, lng: 105.9829, zoneId: 'tuks-lotte-chemical'},
  {lat: -6.0097, lng: 105.9557, zoneId: 'kbs-cigading'},
  {lat: -6.0168, lng: 105.9516, zoneId: 'ciwandan-pelindo'},
  {lat: -6.0374, lng: 105.9258, zoneId: 'tuks-chandra-asri'},
  {lat: -6.0389, lng: 106.47, zoneId: 'tuks-pltu-lontar'},
  {lat: -6.028, lng: 106.469, zoneId: 'tuks-pltu-lontar'},
  {lat: -5.968, lng: 106.478},
  {lat: -5.875, lng: 106.155},
  {lat: -5.826, lng: 106.165},
  {lat: -5.945, lng: 105.815},
  {lat: -6.048, lng: 105.805},
  {lat: -6.058, lng: 105.862},
  {lat: -6.105, lng: 105.825},
  {lat: -6.165, lng: 105.802},
  {lat: -6.228, lng: 105.792},
  {lat: -6.15, lng: 105.54},
  {lat: -6.34, lng: 105.33},
  {lat: -6.54, lng: 105.1},
  {lat: -6.92, lng: 104.88},
  {lat: -6.9538, lng: 106.2387, zoneId: 'tuks-cemindo-bayah'},
  {lat: -6.968, lng: 106.205, zoneId: 'tuks-cemindo-bayah'},
  {lat: -6.992, lng: 106.148},
];

function isPointInPolygon(lat: number, lng: number, polygon: Array<[number, number]>): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [yi, xi] = polygon[i];
    const [yj, xj] = polygon[j];
    const intersect =
      yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function isPointOnBantenLand(lat: number, lng: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return true;
  return BANTEN_LAND_MASK_POLYGONS.some((poly) => isPointInPolygon(lat, lng, poly));
}

export function clampVesselPositionToSeaWater(
  lat: number,
  lng: number,
  preferredPortId?: string | null
): {lat: number; lng: number; wasClamped: boolean} {
  if (Number.isFinite(lat) && Number.isFinite(lng) && !isPointOnBantenLand(lat, lng)) {
    return {lat, lng, wasClamped: false};
  }

  let best = SAFE_BANTEN_SEA_WAYPOINTS[0];
  let bestScore = Infinity;
  for (const wp of SAFE_BANTEN_SEA_WAYPOINTS) {
    const dLat = (lat - wp.lat) * 111;
    const dLng = (lng - wp.lng) * 110;
    let distSq = dLat * dLat + dLng * dLng;
    if (preferredPortId && wp.zoneId === preferredPortId) {
      distSq *= 0.25;
    }
    if (distSq < bestScore) {
      bestScore = distSq;
      best = wp;
    }
  }
  return {lat: best.lat, lng: best.lng, wasClamped: true};
}

export function normalizeVesselNameForMatch(name: string): string {
  return name
    .toUpperCase()
    .replace(/\b(KMP|KM|MV|MT|TB|BG|KRI|KN|MS)\b\.?/g, ' ')
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

export function classifyAisShipType(
  shipTypeCode: number | null,
  vesselName: string
): {category: BantenVesselCategory; categoryLabel: string} {
  const upperName = vesselName.toUpperCase();

  if (/\bKMP\b|FERRY|RO-?RO|PORTLINK|JATRA|LEGUNDI|SEBUKU|BATUMANDI|TITIAN|KIRANA|ROYCE/.test(upperName)) {
    return {category: 'FERI_RORO', categoryLabel: 'Feri Ro-Ro'};
  }
  if (/\bTB\b|TUG|TUNDA|ASDP TUG|PATI|KRAKATAU TUG|BANTEN TUG/.test(upperName)) {
    return {category: 'TUGBOAT', categoryLabel: 'Kapal Tunda / Tugboat'};
  }
  if (/\bMT\b|TANKER|PERTAMINA|GAS|CHEM|OIL|PETRO/.test(upperName)) {
    return {category: 'TANKER', categoryLabel: 'Tanker'};
  }

  if (shipTypeCode !== null && Number.isFinite(shipTypeCode)) {
    if (shipTypeCode === 31 || shipTypeCode === 32 || shipTypeCode === 52) {
      return {category: 'TUGBOAT', categoryLabel: 'Kapal Tunda / Tugboat'};
    }
    if (shipTypeCode >= 80 && shipTypeCode <= 89) {
      return {category: 'TANKER', categoryLabel: 'Tanker'};
    }
    if (shipTypeCode >= 60 && shipTypeCode <= 69) {
      if (/KMP|FERRY|RORO/.test(upperName)) {
        return {category: 'FERI_RORO', categoryLabel: 'Feri Ro-Ro'};
      }
      return {category: 'PENUMPANG', categoryLabel: 'Kapal Penumpang'};
    }
    if (shipTypeCode >= 70 && shipTypeCode <= 79) {
      return {category: 'KARGO', categoryLabel: 'Kargo'};
    }
    if (shipTypeCode === 50 || shipTypeCode === 51 || shipTypeCode === 53 || shipTypeCode === 55) {
      return {category: 'PENUMPANG', categoryLabel: 'Kapal Patroli / Pandu'};
    }
  }

  if (/EXPRESS|PERINTIS|SABUK|BAHARI|WISATA/.test(upperName)) {
    return {category: 'PENUMPANG', categoryLabel: 'Kapal Penumpang'};
  }
  return {category: 'KARGO', categoryLabel: 'Kargo'};
}

export function formatAisNavStatus(code: number | null, speedKnots: number): string {
  switch (code) {
    case 0:
      return speedKnots < 0.5 ? 'Sandar / Olah Gerak' : 'Berlayar (Mesin Aktif)';
    case 1:
      return 'Berlabuh / Jangkar';
    case 5:
      return 'Sandar / Tambat Dermaga';
    case 7:
      return 'Aktivitas Perikanan';
    case 8:
      return 'Berlayar';
    default:
      if (speedKnots < 0.5) return 'Sandar / Tambat';
      if (speedKnots < 1.5) return 'Olah Gerak Pelabuhan';
      return 'Berlayar';
  }
}

export function inferBantenSeaZoneLabel(lat: number, lng: number): string {
  if (lat > -5.915 && lng >= 106.005 && lng <= 106.065) {
    return 'Perairan PLTU Suralaya · Merak Utara';
  }
  if (lat > -5.96 && lng >= 105.72 && lng <= 106.015) {
    return 'Selat Sunda · Merak–Bakauheni';
  }
  if (lat >= -5.975 && lng > 106.05 && lng <= 106.24) {
    return 'Bojonegara / Teluk Banten (BBJ)';
  }
  if (lat >= -6.06 && lat < -5.94 && lng >= 105.91 && lng <= 106.04) {
    return 'Perairan Cilegon · Ciwandan / Cigading';
  }
  if (lat >= -6.4 && lat < -6.04 && lng >= 105.7 && lng <= 105.96) {
    return 'Perairan Anyer – Carita';
  }
  if (lat >= -7.02 && lat < -6.78 && lng >= 106.1) {
    return 'Pesisir Selatan Banten · Bayah';
  }
  if (lat >= -6.95 && lat < -6.4) {
    return 'Perairan Labuan – Panimbang – Ujung Kulon';
  }
  if (lat >= -6.12 && lng >= 106.34) {
    return 'Pesisir Utara Tangerang · PLTU Lontar';
  }
  if (lng > 106.1) {
    return 'Laut Jawa Bagian Barat Banten';
  }
  return 'Perairan Selat Sunda Banten';
}

/**
 * Parse a single GeoJSON Feature or flat vessel JSON object from Open Waters AIS
 * (`https://ais.openwaters.io/v1/vessels` or `wss://ais.openwaters.io/v1/stream`).
 */
export function parseOpenWatersVesselObject(
  rawObj: unknown,
  existingByMmsi: Map<string, AisLiveVesselRecord>,
  nowMs: number = Date.now()
): AisLiveVesselRecord | null {
  if (!rawObj || typeof rawObj !== 'object') return null;
  const obj = rawObj as Record<string, unknown>;
  const props =
    obj.properties && typeof obj.properties === 'object'
      ? (obj.properties as Record<string, unknown>)
      : obj;
  const geometry =
    obj.geometry && typeof obj.geometry === 'object'
      ? (obj.geometry as Record<string, unknown>)
      : null;
  const coords = Array.isArray(geometry?.coordinates) ? geometry.coordinates : null;

  const rawMmsi = props.mmsi ?? obj.id ?? props.user_id ?? props.UserID ?? '';
  const mmsi = String(rawMmsi || '').replace(/\D/g, '');
  if (!mmsi) return null;

  const prev = existingByMmsi.get(mmsi);
  const rawLng = Number(
    coords && coords.length >= 2
      ? coords[0]
      : props.lon ?? props.lng ?? props.longitude ?? prev?.lng
  );
  const rawLat = Number(
    coords && coords.length >= 2
      ? coords[1]
      : props.lat ?? props.latitude ?? prev?.lat
  );
  if (!isPointInBantenWatersBbox(rawLat, rawLng)) {
    return null;
  }
  const safeCoords = clampVesselPositionToSeaWater(rawLat, rawLng);

  const rawName =
    typeof props.name === 'string'
      ? props.name.trim()
      : typeof props.shipname === 'string'
        ? props.shipname.trim()
        : '';
  const vesselName = (rawName || prev?.vesselName || `KAPAL ${mmsi}`).replace(/\s+/g, ' ');

  const rawTypeVal = props.type ?? props.ship_type ?? props.shipType;
  const parsedType =
    typeof rawTypeVal === 'number' && Number.isFinite(rawTypeVal)
      ? rawTypeVal
      : typeof rawTypeVal === 'string' && /^\d+$/.test(rawTypeVal.trim())
        ? Number(rawTypeVal.trim())
        : prev?.shipTypeCode ?? null;

  const rawSog = Number(props.sog ?? props.speed ?? prev?.speedKnots ?? 0);
  const speedKnots =
    Number.isFinite(rawSog) && rawSog >= 0 && rawSog < 90
      ? Number(rawSog.toFixed(1))
      : prev?.speedKnots ?? 0;

  const rawCog = Number(props.cog ?? props.course ?? prev?.cogDeg ?? 0);
  const cogDeg =
    Number.isFinite(rawCog) && rawCog >= 0 && rawCog < 360
      ? Math.round(rawCog)
      : prev?.cogDeg ?? 0;

  const rawHeading = Number(props.heading ?? props.true_heading ?? props.TrueHeading);
  const headingDeg =
    Number.isFinite(rawHeading) && rawHeading >= 0 && rawHeading < 360
      ? Math.round(rawHeading)
      : cogDeg || prev?.headingDeg || 0;

  const navStatusRaw = props.nav_status ?? props.navStatus ?? props.NavigationalStatus;
  const navStatusCode =
    typeof navStatusRaw === 'number' && Number.isFinite(navStatusRaw)
      ? navStatusRaw
      : prev?.navStatusCode ?? null;

  const destination =
    typeof props.destination === 'string' && props.destination.trim()
      ? props.destination.trim().replace(/@+$/g, '')
      : prev?.destination ?? '';

  const callSign =
    typeof props.callsign === 'string' && props.callsign.trim()
      ? props.callsign.trim()
      : prev?.callSign ?? '';

  const imoNumber =
    typeof props.imo === 'number' && props.imo > 0
      ? props.imo
      : prev?.imoNumber ?? null;

  const seenIso =
    typeof props.seen === 'string' && props.seen.trim()
      ? props.seen.trim()
      : new Date(nowMs).toISOString();

  const {category, categoryLabel} = classifyAisShipType(parsedType, vesselName);

  const next: AisLiveVesselRecord = {
    mmsi,
    vesselName,
    shipTypeCode: parsedType,
    category,
    categoryLabel,
    lat: safeCoords.lat,
    lng: safeCoords.lng,
    speedKnots,
    headingDeg,
    cogDeg,
    navStatusCode,
    navStatusLabel: formatAisNavStatus(navStatusCode, speedKnots),
    destination,
    callSign,
    imoNumber,
    lastUpdatedMs: nowMs,
    lastUpdatedIso: seenIso,
  };

  existingByMmsi.set(mmsi, next);
  return next;
}

/**
 * Parse a GeoJSON FeatureCollection returned by `GET https://ais.openwaters.io/v1/vessels`.
 */
export function parseOpenWatersVesselsGeoJson(
  rawJson: unknown,
  existingByMmsi: Map<string, AisLiveVesselRecord>,
  nowMs: number = Date.now()
): AisLiveVesselRecord[] {
  if (!rawJson || typeof rawJson !== 'object') return [];
  const doc = rawJson as Record<string, unknown>;
  const features = Array.isArray(doc.features)
    ? doc.features
    : Array.isArray(doc.vessels)
      ? doc.vessels
      : [];

  const parsed: AisLiveVesselRecord[] = [];
  for (const item of features) {
    const rec = parseOpenWatersVesselObject(item, existingByMmsi, nowMs);
    if (rec) {
      parsed.push(rec);
    }
  }
  return parsed;
}

/**
 * Modular WebSocket stream frame parser supporting:
 * 1. Open Waters v1 stream frames (GeoJSON Feature, `{ vessel }`, `{ type: 'snapshot', features }`, or flat vessel payload)
 * 2. Open Waters v0 / aisstream.io-compatible `PositionReport` & `ShipStaticData` frames
 */
export function parseOpenWatersStreamFrame(
  rawJson: unknown,
  existingByMmsi: Map<string, AisLiveVesselRecord>,
  nowMs: number = Date.now()
): {updatedRecords: AisLiveVesselRecord[]; errorMessage: string | null} {
  if (!rawJson || typeof rawJson !== 'object') {
    return {updatedRecords: [], errorMessage: null};
  }
  const frame = rawJson as Record<string, unknown>;
  if (typeof frame.error === 'string' && frame.error.trim().length > 0) {
    return {updatedRecords: [], errorMessage: frame.error.trim()};
  }

  // Case 1: GeoJSON FeatureCollection / snapshot array
  if (Array.isArray(frame.features) || Array.isArray(frame.vessels)) {
    const list = parseOpenWatersVesselsGeoJson(frame, existingByMmsi, nowMs);
    return {updatedRecords: list, errorMessage: null};
  }

  // Case 2: Open Waters v1 single GeoJSON Feature or wrapped `{ vessel / data }` or flat payload
  const candidate =
    frame.vessel && typeof frame.vessel === 'object'
      ? frame.vessel
      : frame.data && typeof frame.data === 'object'
        ? frame.data
        : frame;
  if (
    candidate &&
    typeof candidate === 'object' &&
    !('Message' in (candidate as Record<string, unknown>))
  ) {
    const directRec = parseOpenWatersVesselObject(candidate, existingByMmsi, nowMs);
    if (directRec) {
      return {updatedRecords: [directRec], errorMessage: null};
    }
  }

  // Case 3: Compatible `PositionReport` / `ShipStaticData` schema (`wss://ais.openwaters.io/v0/stream`)
  const msgType = typeof frame.MessageType === 'string' ? frame.MessageType : '';
  const meta =
    frame.MetaData && typeof frame.MetaData === 'object'
      ? (frame.MetaData as Record<string, unknown>)
      : {};
  const message =
    frame.Message && typeof frame.Message === 'object'
      ? (frame.Message as Record<string, unknown>)
      : {};

  const posReport =
    message.PositionReport && typeof message.PositionReport === 'object'
      ? (message.PositionReport as Record<string, unknown>)
      : null;
  const staticData =
    message.ShipStaticData && typeof message.ShipStaticData === 'object'
      ? (message.ShipStaticData as Record<string, unknown>)
      : null;

  const rawMmsi =
    meta.MMSI ?? posReport?.UserID ?? staticData?.UserID ?? meta.MMSI_String ?? '';
  const mmsi = String(rawMmsi || '').replace(/\D/g, '');
  if (!mmsi) {
    return {updatedRecords: [], errorMessage: null};
  }

  const prev = existingByMmsi.get(mmsi);
  const metaName = typeof meta.ShipName === 'string' ? meta.ShipName.trim() : '';
  const staticName = typeof staticData?.Name === 'string' ? staticData.Name.trim() : '';
  const vesselName = (staticName || metaName || prev?.vesselName || `KAPAL ${mmsi}`).replace(
    /\s+/g,
    ' '
  );

  const rawLat = Number(posReport?.Latitude ?? meta.latitude ?? prev?.lat);
  const rawLng = Number(posReport?.Longitude ?? meta.longitude ?? prev?.lng);
  if (!isPointInBantenWatersBbox(rawLat, rawLng)) {
    return {updatedRecords: [], errorMessage: null};
  }
  const safeCoords = clampVesselPositionToSeaWater(rawLat, rawLng);

  const shipTypeCodeRaw =
    typeof staticData?.Type === 'number' && Number.isFinite(staticData.Type)
      ? staticData.Type
      : prev?.shipTypeCode ?? null;

  const rawSog = Number(posReport?.Sog);
  const speedKnots =
    Number.isFinite(rawSog) && rawSog >= 0 && rawSog < 90
      ? Number(rawSog.toFixed(1))
      : prev?.speedKnots ?? 0;

  const rawCog = Number(posReport?.Cog);
  const cogDeg =
    Number.isFinite(rawCog) && rawCog >= 0 && rawCog < 360
      ? Math.round(rawCog)
      : prev?.cogDeg ?? 0;

  const rawTrueHeading = Number(posReport?.TrueHeading);
  const headingDeg =
    Number.isFinite(rawTrueHeading) && rawTrueHeading >= 0 && rawTrueHeading < 360
      ? Math.round(rawTrueHeading)
      : cogDeg || prev?.headingDeg || 0;

  const navStatusCode =
    typeof posReport?.NavigationalStatus === 'number' &&
    Number.isFinite(posReport.NavigationalStatus)
      ? posReport.NavigationalStatus
      : prev?.navStatusCode ?? null;

  const destination =
    typeof staticData?.Destination === 'string' && staticData.Destination.trim()
      ? staticData.Destination.trim().replace(/@+$/g, '')
      : prev?.destination ?? '';

  const callSign =
    typeof staticData?.CallSign === 'string' && staticData.CallSign.trim()
      ? staticData.CallSign.trim()
      : prev?.callSign ?? '';

  const imoNumber =
    typeof staticData?.ImoNumber === 'number' && staticData.ImoNumber > 0
      ? staticData.ImoNumber
      : prev?.imoNumber ?? null;

  const {category, categoryLabel} = classifyAisShipType(shipTypeCodeRaw, vesselName);

  const next: AisLiveVesselRecord = {
    mmsi,
    vesselName,
    shipTypeCode: shipTypeCodeRaw,
    category,
    categoryLabel,
    lat: safeCoords.lat,
    lng: safeCoords.lng,
    speedKnots,
    headingDeg,
    cogDeg,
    navStatusCode,
    navStatusLabel:
      msgType === 'ShipStaticData' && prev
        ? prev.navStatusLabel
        : formatAisNavStatus(navStatusCode, speedKnots),
    destination,
    callSign,
    imoNumber,
    lastUpdatedMs: nowMs,
    lastUpdatedIso: new Date(nowMs).toISOString(),
  };

  existingByMmsi.set(mmsi, next);
  return {updatedRecords: [next], errorMessage: null};
}

interface SimMaritimeRouteDef {
  id: string;
  mmsi: string;
  vesselName: string;
  category: BantenVesselCategory;
  categoryLabel: string;
  corridorName: string;
  destination: string;
  targetPortId?: string;
  speedKnots: number;
  cycleMinutes: number;
  phaseOffsetMinutes: number;
  berthDwellAtEnd?: boolean;
  waypoints: LatLngPoint[];
}

/**
 * Water-only simulated shipping corridors across Provinsi Banten waters
 * covering Pelabuhan Umum (BBJ Bojonegara, Ciwandan, KBS Cigading) and 7 major TUKS terminals
 * plus Selat Sunda TSS, ALKI 1, & Laut Jawa barat Banten.
 */
const BANTEN_SIM_MARITIME_ROUTES: SimMaritimeRouteDef[] = [
  {
    id: 'sim-banten-bbj-ferry-1',
    mmsi: '525019204',
    vesselName: 'KMP BBJ GARUDA',
    category: 'FERI_RORO',
    categoryLabel: 'Feri Ro-Ro Logistik (BBJ)',
    corridorName: 'Lintas Logistik BBJ Bojonegara – Muara Pilu',
    destination: 'PELABUHAN BBJ BOJONEGARA',
    targetPortId: 'bbj-bojonegara',
    speedKnots: 11.8,
    cycleMinutes: 66,
    phaseOffsetMinutes: 6,
    berthDwellAtEnd: true,
    waypoints: [
      {lat: -5.8840, lng: 105.7860}, // Muara Pilu (Bakauheni)
      {lat: -5.8680, lng: 105.8800},
      {lat: -5.8500, lng: 105.9850},
      {lat: -5.8520, lng: 106.0680}, // Clear north of Pulomerak/Suralaya/Tanjung Pujut
      {lat: -5.8980, lng: 106.1020},
      {lat: -5.9320, lng: 106.1210},
      {lat: -5.9480, lng: 106.1200},
      {lat: -5.9576, lng: 106.1149}, // Dermaga Pelabuhan BBJ Bojonegara (berth seaward)
    ],
  },
  {
    id: 'sim-banten-bbj-cargo-2',
    mmsi: '525019312',
    vesselName: 'KM LCT BANTEN LOGISTIK',
    category: 'KARGO',
    categoryLabel: 'LCT / Truk Logistik',
    corridorName: 'Teluk Banten · Pelabuhan BBJ Bojonegara',
    destination: 'DERMAGA BBJ BOJONEGARA',
    targetPortId: 'bbj-bojonegara',
    speedKnots: 9.6,
    cycleMinutes: 44,
    phaseOffsetMinutes: 25,
    berthDwellAtEnd: true,
    waypoints: [
      {lat: -5.8380, lng: 106.2150},
      {lat: -5.8750, lng: 106.1550},
      {lat: -5.9100, lng: 106.1120},
      {lat: -5.9460, lng: 106.1200},
      {lat: -5.9576, lng: 106.1149}, // Dermaga Pelabuhan BBJ Bojonegara (berth seaward)
    ],
  },
  {
    id: 'sim-banten-ciwandan-cargo',
    mmsi: '525104318',
    vesselName: 'MV CIWANDAN NUSANTARA',
    category: 'KARGO',
    categoryLabel: 'General Cargo',
    corridorName: 'Perairan Cilegon · Pelabuhan Ciwandan Pelindo',
    destination: 'PELABUHAN CIWANDAN PELINDO',
    targetPortId: 'ciwandan-pelindo',
    speedKnots: 11.2,
    cycleMinutes: 46,
    phaseOffsetMinutes: 14,
    berthDwellAtEnd: true,
    waypoints: [
      {lat: -5.9750, lng: 105.8900},
      {lat: -5.9950, lng: 105.9120},
      {lat: -6.0080, lng: 105.9320},
      {lat: -6.0168, lng: 105.9516}, // Pelabuhan Ciwandan Pelindo (berth seaward)
    ],
  },
  {
    id: 'sim-banten-kbs-capesize',
    mmsi: '525008742',
    vesselName: 'MV KRAKATAU PANAMAX I',
    category: 'KARGO',
    categoryLabel: 'Bulk Carrier (Panamax)',
    corridorName: 'Alur Curah Dalam KBS / KIP Cigading',
    destination: 'PELABUHAN KBS CIGADING',
    targetPortId: 'kbs-cigading',
    speedKnots: 12.4,
    cycleMinutes: 54,
    phaseOffsetMinutes: 31,
    berthDwellAtEnd: true,
    waypoints: [
      {lat: -5.9200, lng: 105.8550}, // Clear north of Pulau Sangiang
      {lat: -5.9450, lng: 105.9150},
      {lat: -5.9880, lng: 105.9360},
      {lat: -6.0097, lng: 105.9557}, // Pelabuhan KBS / KIP Cigading (berth seaward)
    ],
  },
  {
    id: 'sim-banten-suralaya-coal',
    mmsi: '525309451',
    vesselName: 'MV SURALAYA BARA ENERGI',
    category: 'KARGO',
    categoryLabel: 'Bulk Carrier Batu Bara',
    corridorName: 'Alur Batu Bara PLTU Suralaya & Jawa 9-10',
    destination: 'TUKS PLTU SURALAYA & JAWA 9-10',
    targetPortId: 'tuks-suralaya',
    speedKnots: 11.5,
    cycleMinutes: 48,
    phaseOffsetMinutes: 3,
    berthDwellAtEnd: true,
    waypoints: [
      {lat: -5.7920, lng: 106.2650},
      {lat: -5.8260, lng: 106.1650},
      {lat: -5.8550, lng: 106.0650}, // Clear north of Tanjung Pujut
      {lat: -5.8866, lng: 106.0258}, // TUKS PLTU Suralaya (berth seaward)
    ],
  },
  {
    id: 'sim-banten-chandra-tanker',
    mmsi: '525311805',
    vesselName: 'MT CHANDRA ETHYLENE',
    category: 'TANKER',
    categoryLabel: 'Chemical & LPG Tanker',
    corridorName: 'Perairan Cilegon–Anyer · TUKS Chandra Asri',
    destination: 'TUKS PT CHANDRA ASRI PACIFIC',
    targetPortId: 'tuks-chandra-asri',
    speedKnots: 10.9,
    cycleMinutes: 50,
    phaseOffsetMinutes: 19,
    berthDwellAtEnd: true,
    waypoints: [
      {lat: -6.0620, lng: 105.8050},
      {lat: -6.0480, lng: 105.8620},
      {lat: -6.0410, lng: 105.9020},
      {lat: -6.0374, lng: 105.9258}, // TUKS Chandra Asri Pacific (berth seaward)
    ],
  },
  {
    id: 'sim-banten-lotte-tanker',
    mmsi: '525312940',
    vesselName: 'MT LOTTE NAPHTHA',
    category: 'TANKER',
    categoryLabel: 'Chemical / Gas Tanker',
    corridorName: 'Perairan Gerem · TUKS Lotte Chemical',
    destination: 'TUKS PT LOTTE CHEMICAL INDONESIA',
    targetPortId: 'tuks-lotte-chemical',
    speedKnots: 10.2,
    cycleMinutes: 42,
    phaseOffsetMinutes: 27,
    berthDwellAtEnd: true,
    waypoints: [
      {lat: -5.9650, lng: 105.9050},
      {lat: -5.9710, lng: 105.9480},
      {lat: -5.9740, lng: 105.9740},
      {lat: -5.9749, lng: 105.9829}, // TUKS Lotte Chemical Indonesia (berth seaward)
    ],
  },
  {
    id: 'sim-banten-pertamina-gerem',
    mmsi: '525314022',
    vesselName: 'MT PERTAMINA TANJUNG GEREM',
    category: 'TANKER',
    categoryLabel: 'Oil & LPG Tanker',
    corridorName: 'Perairan Merak · TUKS Pertamina Tanjung Gerem',
    destination: 'TUKS PERTAMINA TANJUNG GEREM',
    targetPortId: 'tuks-pertamina-gerem',
    speedKnots: 11.4,
    cycleMinutes: 40,
    phaseOffsetMinutes: 11,
    berthDwellAtEnd: true,
    waypoints: [
      {lat: -5.9480, lng: 105.9200},
      {lat: -5.9600, lng: 105.9580},
      {lat: -5.9665, lng: 105.9800},
      {lat: -5.9698, lng: 105.9915}, // TUKS Pertamina Tanjung Gerem (berth seaward)
    ],
  },
  {
    id: 'sim-banten-indahkiat-cargo',
    mmsi: '525209551',
    vesselName: 'MV SINAR MERAK CARGO',
    category: 'KARGO',
    categoryLabel: 'General Cargo',
    corridorName: 'Perairan Merak Utara · TUKS Indah Kiat',
    destination: 'TUKS PT INDAH KIAT PULP & PAPER',
    targetPortId: 'tuks-indah-kiat',
    speedKnots: 10.6,
    cycleMinutes: 45,
    phaseOffsetMinutes: 33,
    berthDwellAtEnd: true,
    waypoints: [
      {lat: -5.8880, lng: 105.9250},
      {lat: -5.9040, lng: 105.9640},
      {lat: -5.9150, lng: 105.9850},
      {lat: -5.9192, lng: 105.9943}, // TUKS Indah Kiat (berth seaward)
    ],
  },
  {
    id: 'sim-banten-lontar-barge',
    mmsi: '525099812',
    vesselName: 'TB/BG LONTAR ENERGI 08',
    category: 'TUGBOAT',
    categoryLabel: 'Tongkang & Tugboat Batu Bara',
    corridorName: 'Pesisir Utara Tangerang · TUKS PLTU Lontar',
    destination: 'TUKS PLTU LONTAR TANGERANG',
    targetPortId: 'tuks-pltu-lontar',
    speedKnots: 7.8,
    cycleMinutes: 48,
    phaseOffsetMinutes: 8,
    berthDwellAtEnd: true,
    waypoints: [
      {lat: -5.9150, lng: 106.4950},
      {lat: -5.9680, lng: 106.4780},
      {lat: -6.0280, lng: 106.4690},
      {lat: -6.0389, lng: 106.4700}, // TUKS PLTU Lontar Tangerang (berth inside breakwater)
    ],
  },
  {
    id: 'sim-banten-cemindo-bayah',
    mmsi: '525440915',
    vesselName: 'MV CEMINDO BAYAH I',
    category: 'KARGO',
    categoryLabel: 'Cement & Bulk Carrier',
    corridorName: 'Pesisir Selatan Banten · TUKS Cemindo Bayah',
    destination: 'TUKS PT CEMINDO GEMILANG BAYAH',
    targetPortId: 'tuks-cemindo-bayah',
    speedKnots: 12.1,
    cycleMinutes: 52,
    phaseOffsetMinutes: 16,
    berthDwellAtEnd: true,
    waypoints: [
      {lat: -7.0150, lng: 106.0850},
      {lat: -6.9920, lng: 106.1480},
      {lat: -6.9680, lng: 106.2050},
      {lat: -6.9538, lng: 106.2387}, // TUKS PT Cemindo Gemilang Bayah (berth seaward)
    ],
  },
  {
    id: 'sim-banten-cargo-tss-sunda',
    mmsi: '525221890',
    vesselName: 'MV SELAT SUNDA EXPRESS',
    category: 'KARGO',
    categoryLabel: 'Kargo',
    corridorName: 'Alur TSS Selat Sunda',
    destination: 'TANJUNG PRIOK',
    speedKnots: 13.8,
    cycleMinutes: 56,
    phaseOffsetMinutes: 23,
    waypoints: [
      {lat: -6.285, lng: 105.625},
      {lat: -6.165, lng: 105.712},
      {lat: -6.048, lng: 105.805},
      {lat: -5.945, lng: 105.815}, // Clear west of Pulau Sangiang
      {lat: -5.885, lng: 105.885},
      {lat: -5.835, lng: 105.962},
    ],
  },
  {
    id: 'sim-banten-pax-anyer',
    mmsi: '525033910',
    vesselName: 'KM SANGIANG BAHARI',
    category: 'PENUMPANG',
    categoryLabel: 'Kapal Penumpang',
    corridorName: 'Perairan Anyer – Carita',
    destination: 'DERMAGA ANYER / P. SANGIANG',
    speedKnots: 12.1,
    cycleMinutes: 34,
    phaseOffsetMinutes: 12,
    waypoints: [
      {lat: -6.058, lng: 105.862},
      {lat: -6.105, lng: 105.825},
      {lat: -6.165, lng: 105.802},
      {lat: -6.228, lng: 105.792},
    ],
  },
  {
    id: 'sim-banten-container-alki1',
    mmsi: '525884210',
    vesselName: 'MV NUSANTARA CONTAINER',
    category: 'KARGO',
    categoryLabel: 'Kargo / Kontainer',
    corridorName: 'Koridor ALKI 1 · P. Sangiang – P. Panaitan',
    destination: 'SINGAPURA / SAMUDRA HINDIA (ALKI 1)',
    speedKnots: 16.4,
    cycleMinutes: 64,
    phaseOffsetMinutes: 14,
    waypoints: [
      {lat: -5.58, lng: 106.22},
      {lat: -5.85, lng: 105.88},
      {lat: -6.15, lng: 105.54},
      {lat: -6.54, lng: 105.1},
      {lat: -6.92, lng: 104.88},
    ],
  },
];

function computeRouteBearingDeg(from: LatLngPoint, to: LatLngPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const lat1 = toRad(from.lat);
  const lat2 = toRad(to.lat);
  const dLng = toRad(to.lng - from.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

function interpolatePingPongRoute(
  waypoints: LatLngPoint[],
  ratio0to2: number,
  berthDwellAtEnd = false
): {lat: number; lng: number; headingDeg: number; isDocked: boolean} {
  // Optional berth dwell window in the middle of the ping-pong cycle (ratio 0.72..1.28)
  if (berthDwellAtEnd && ratio0to2 >= 0.72 && ratio0to2 <= 1.28) {
    const last = waypoints[waypoints.length - 1];
    const prev = waypoints[Math.max(0, waypoints.length - 2)];
    return {
      lat: last.lat,
      lng: last.lng,
      headingDeg: Math.round(computeRouteBearingDeg(prev, last)),
      isDocked: true,
    };
  }

  let effectiveRatio = ratio0to2;
  if (berthDwellAtEnd) {
    effectiveRatio =
      ratio0to2 < 0.72 ? ratio0to2 / 0.72 : 1 + (ratio0to2 - 1.28) / 0.72;
  }

  const forward = effectiveRatio <= 1;
  const path = forward ? waypoints : [...waypoints].reverse();
  const t = forward ? effectiveRatio : effectiveRatio - 1;
  const segCount = Math.max(1, path.length - 1);
  const scaled = Math.max(0, Math.min(0.9999, t)) * segCount;
  const idx = Math.min(segCount - 1, Math.floor(scaled));
  const localT = scaled - idx;
  const p1 = path[idx];
  const p2 = path[idx + 1];
  return {
    lat: p1.lat + (p2.lat - p1.lat) * localT,
    lng: p1.lng + (p2.lng - p1.lng) * localT,
    headingDeg: Math.round(computeRouteBearingDeg(p1, p2)),
    isDocked: false,
  };
}

export function buildSimulatedBantenNonAsdpVessels(
  nowMs: number,
  simulationOffsetMinutes = 0
): BantenMaritimeVessel[] {
  const effectiveMinutes = nowMs / 60_000 + simulationOffsetMinutes;
  const iso = new Date(nowMs).toISOString();

  return BANTEN_SIM_MARITIME_ROUTES.map((route) => {
    const doubleCycle = route.cycleMinutes * 2;
    const posInCycle =
      (((effectiveMinutes + route.phaseOffsetMinutes) % doubleCycle) + doubleCycle) % doubleCycle;
    const ratio0to2 = (posInCycle / doubleCycle) * 2;
    const rawPos = interpolatePingPongRoute(route.waypoints, ratio0to2, route.berthDwellAtEnd);
    const clampedPos = clampVesselPositionToSeaWater(
      rawPos.lat,
      rawPos.lng,
      route.targetPortId ?? null
    );
    const alkiDetection = detectAlki1CrossingStatus({
      lat: clampedPos.lat,
      lng: clampedPos.lng,
      headingDeg: rawPos.headingDeg,
      category: route.category,
      isAsdpFerry: false,
    });

    return {
      id: route.id,
      mmsi: route.mmsi,
      vesselName: route.vesselName,
      category: route.category,
      categoryLabel: route.categoryLabel,
      isAsdpFerry: false,
      source: 'schedule_sim',
      lat: clampedPos.lat,
      lng: clampedPos.lng,
      speedKnots: rawPos.isDocked ? 0 : route.speedKnots,
      headingDeg: rawPos.headingDeg,
      corridorName: route.corridorName,
      destination: route.destination,
      navStatusLabel: rawPos.isDocked ? 'Sandar / Bongkar Muat' : 'Berlayar',
      syncedAsdpSummary: alkiDetection.label
        ? `${alkiDetection.label} · ${route.corridorName}`
        : rawPos.isDocked
          ? `Sandar di ${route.destination}`
          : `Koridor ${route.corridorName}`,
      targetPortId: route.targetPortId ?? null,
      alki1RouteStatus: alkiDetection.status,
      alki1StatusLabel: alkiDetection.label,
      lastUpdatedIso: iso,
    };
  });
}
