import type {LatLngPoint} from './bantenTraffic.ts';
import type {BantenVesselCategory} from './bantenAis.ts';

export type MaritimeCorridorFeatureKind = 'alki1_corridor' | 'tss_sunda' | 'crossing_zone';

export type Alki1RouteDirectionStatus = 'LINTAS_UTARA' | 'LINTAS_SELATAN';

const EARTH_RADIUS_METERS = 6_371_000;
const NAUTICAL_MILE_METERS = 1_852;
export const ALKI1_MAX_HALF_WIDTH_NM = 25;
export const ALKI1_MAX_HALF_WIDTH_METERS = ALKI1_MAX_HALF_WIDTH_NM * NAUTICAL_MILE_METERS; // 46,300 m (25 NM)

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function toDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

export function haversineDistanceMeters(a: LatLngPoint, b: LatLngPoint): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_METERS * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function computeBearingDegrees(from: LatLngPoint, to: LatLngPoint): number {
  const lat1 = toRad(from.lat);
  const lat2 = toRad(to.lat);
  const dLng = toRad(to.lng - from.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

function destinationPoint(origin: LatLngPoint, bearingDeg: number, distanceMeters: number): LatLngPoint {
  const angDist = distanceMeters / EARTH_RADIUS_METERS;
  const brng = toRad(bearingDeg);
  const lat1 = toRad(origin.lat);
  const lng1 = toRad(origin.lng);

  const sinLat2 =
    Math.sin(lat1) * Math.cos(angDist) + Math.cos(lat1) * Math.sin(angDist) * Math.cos(brng);
  const lat2 = Math.asin(Math.max(-1, Math.min(1, sinLat2)));
  const y = Math.sin(brng) * Math.sin(angDist) * Math.cos(lat1);
  const x = Math.cos(angDist) - Math.sin(lat1) * Math.sin(lat2);
  const lng2 = lng1 + Math.atan2(y, x);

  return {
    lat: Number(toDeg(lat2).toFixed(5)),
    lng: Number(toDeg(lng2).toFixed(5)),
  };
}

/**
 * Sumbu Utama (Centerline) ALKI 1 melewati Perairan Laut Lepas Banten & Selat Sunda:
 * Laut Jawa bagian barat (-5.48, 106.32) -> Selat Sunda utara (-5.78, 105.94)
 * -> Laut lepas barat laut Merak & P. Sangiang (-5.89, 105.84 s/d -6.03, 105.72)
 * -> Antara Krakatau & P. Panaitan (-6.18, 105.52 s/d -6.54, 105.10)
 * -> Samudra Hindia lepas (-7.14, 104.74)
 */
export const ALKI_1_CENTERLINE: LatLngPoint[] = [
  {lat: -5.48, lng: 106.32},
  {lat: -5.64, lng: 106.10},
  {lat: -5.78, lng: 105.94},
  {lat: -5.89, lng: 105.84},
  {lat: -6.03, lng: 105.72},
  {lat: -6.18, lng: 105.52},
  {lat: -6.38, lng: 105.31},
  {lat: -6.54, lng: 105.10},
  {lat: -6.72, lng: 104.96},
  {lat: -6.94, lng: 104.84},
  {lat: -7.14, lng: 104.74},
];

// Asymmetric coastal-cleared half-widths (in meters) so the rendered corridor stays strictly over open sea water
// (while still informing mariners of the statutory ±25 NM ALKI 1 envelope in open waters).
const ALKI_1_SEA_HALF_WIDTHS: Array<{westMeters: number; eastMeters: number}> = [
  {westMeters: 16_000, eastMeters: 16_000}, // -5.48, 106.32 (Laut Jawa lepas)
  {westMeters: 13_000, eastMeters: 11_000}, // -5.64, 106.10 (Utara Bojonegara/Suralaya)
  {westMeters: 7_500, eastMeters: 5_200},   // -5.78, 105.94 (Mulut utara Selat Sunda, jauh dr Merak)
  {westMeters: 5_200, eastMeters: 4_800},   // -5.89, 105.84 (Barat laut Merak & utara P. Sangiang)
  {westMeters: 6_500, eastMeters: 6_000},   // -6.03, 105.72 (Barat Anyer, laut terbuka)
  {westMeters: 8_500, eastMeters: 9_500},   // -6.18, 105.52 (Barat Carita / timur Krakatau)
  {westMeters: 10_500, eastMeters: 11_000}, // -6.38, 105.31 (Selat Sunda tengah, barat Labuan)
  {westMeters: 11_000, eastMeters: 4_500},  // -6.54, 105.10 (Barat laut P. Panaitan)
  {westMeters: 14_000, eastMeters: 11_000}, // -6.72, 104.96 (Barat daya P. Panaitan)
  {westMeters: 18_000, eastMeters: 15_000}, // -6.94, 104.84 (Samudra Hindia lepas)
  {westMeters: 20_000, eastMeters: 18_000}, // -7.14, 104.74 (Samudra Hindia lepas)
];

function buildAlki1Envelope(centerline: LatLngPoint[]): {
  westBoundary: LatLngPoint[];
  eastBoundary: LatLngPoint[];
  polygon: LatLngPoint[];
} {
  const westBoundary: LatLngPoint[] = [];
  const eastBoundary: LatLngPoint[] = [];

  for (let i = 0; i < centerline.length; i += 1) {
    const prev = centerline[Math.max(0, i - 1)];
    const next = centerline[Math.min(centerline.length - 1, i + 1)];
    const axisBrng = computeBearingDegrees(prev, next);
    const eastNorm = (axisBrng - 90 + 360) % 360;
    const westNorm = (axisBrng + 90) % 360;
    const widths = ALKI_1_SEA_HALF_WIDTHS[i] ?? {westMeters: 10_000, eastMeters: 8_000};

    westBoundary.push(destinationPoint(centerline[i], westNorm, widths.westMeters));
    eastBoundary.push(destinationPoint(centerline[i], eastNorm, widths.eastMeters));
  }

  return {
    westBoundary,
    eastBoundary,
    polygon: [...westBoundary, ...[...eastBoundary].reverse()],
  };
}

const alki1Envelope = buildAlki1Envelope(ALKI_1_CENTERLINE);

export const ALKI_1_WEST_BOUNDARY: LatLngPoint[] = alki1Envelope.westBoundary;
export const ALKI_1_EAST_BOUNDARY: LatLngPoint[] = alki1Envelope.eastBoundary;
export const ALKI_1_CORRIDOR_POLYGON: LatLngPoint[] = alki1Envelope.polygon;

/**
 * Skema Pemisah Lalu Lintas (TSS - Traffic Separation Scheme) Selat Sunda
 * ditempatkan di alur laut dalam terbuka (barat laut P. Sangiang & jauh dari garis pantai Cilegon–Merak–Anyer):
 * - Jalur Utara / Timur Laut (Northbound menuju Laut Jawa)
 * - Jalur Selatan / Barat Daya (Southbound menuju Samudra Hindia)
 * - Zona Pemisah (Separation Zone) di tengah antara kedua jalur
 */
export const TSS_SUNDA_NORTHBOUND_LANE: LatLngPoint[] = [
  {lat: -6.16, lng: 105.62},
  {lat: -6.04, lng: 105.735},
  {lat: -5.925, lng: 105.835},
  {lat: -5.845, lng: 105.915},
  {lat: -5.745, lng: 106.005},
];

export const TSS_SUNDA_SOUTHBOUND_LANE: LatLngPoint[] = [
  {lat: -5.715, lng: 105.965},
  {lat: -5.815, lng: 105.88},
  {lat: -5.898, lng: 105.8},
  {lat: -6.01, lng: 105.698},
  {lat: -6.135, lng: 105.582},
];

export const TSS_SUNDA_SEPARATION_ZONE: LatLngPoint[] = [
  {lat: -6.146, lng: 105.598},
  {lat: -6.024, lng: 105.712},
  {lat: -5.91, lng: 105.814},
  {lat: -5.828, lng: 105.894},
  {lat: -5.728, lng: 105.982},
  {lat: -5.738, lng: 105.994},
  {lat: -5.836, lng: 105.905},
  {lat: -5.918, lng: 105.825},
  {lat: -6.032, lng: 105.724},
  {lat: -6.154, lng: 105.61},
];

export interface TssDirectionArrowPoint {
  id: string;
  lane: 'NORTHBOUND' | 'SOUTHBOUND';
  lat: number;
  lng: number;
  bearingDeg: number;
  label: string;
}

function buildLaneArrows(
  lane: 'NORTHBOUND' | 'SOUTHBOUND',
  points: LatLngPoint[]
): TssDirectionArrowPoint[] {
  const arrows: TssDirectionArrowPoint[] = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    arrows.push({
      id: `tss-arrow-${lane.toLowerCase()}-${i}`,
      lane,
      lat: Number(((a.lat + b.lat) / 2).toFixed(5)),
      lng: Number(((a.lng + b.lng) / 2).toFixed(5)),
      bearingDeg: Math.round(computeBearingDegrees(a, b)),
      label:
        lane === 'NORTHBOUND'
          ? 'TSS Utara / Timur Laut → Laut Jawa'
          : 'TSS Selatan / Barat Daya → Samudra Hindia',
    });
  }
  return arrows;
}

export const TSS_DIRECTION_ARROWS: TssDirectionArrowPoint[] = [
  ...buildLaneArrows('NORTHBOUND', TSS_SUNDA_NORTHBOUND_LANE),
  ...buildLaneArrows('SOUTHBOUND', TSS_SUNDA_SOUTHBOUND_LANE),
];

/**
 * Area Persilangan Kritis (Precautionary / Crossing Area) di laut terbuka Selat Sunda antara:
 * - Jalur Internasional ALKI 1 & TSS Selat Sunda (Utara–Selatan)
 * - Lintasan Penyeberangan Feri ASDP Merak–Bakauheni (Timur–Barat)
 */
export const SUNDA_CROSSING_ZONE_CENTER: LatLngPoint = {
  lat: -5.895,
  lng: 105.855,
};

export const SUNDA_CROSSING_ZONE_POLYGON: LatLngPoint[] = [
  {lat: -5.85, lng: 105.815},
  {lat: -5.835, lng: 105.905},
  {lat: -5.915, lng: 105.925},
  {lat: -5.94, lng: 105.845},
  {lat: -5.915, lng: 105.79},
];

export const ALKI_1_INFO_FOCUS_POINT: LatLngPoint = {
  lat: -6.18,
  lng: 105.52,
};

export const TSS_SUNDA_INFO_FOCUS_POINT: LatLngPoint = {
  lat: -5.91,
  lng: 105.835,
};

export interface AlkiTssRegulatoryDetail {
  kind: MaritimeCorridorFeatureKind;
  title: string;
  subtitle: string;
  regulation: string;
  maxWidthRule: string;
  navigationRules: string[];
  crossingWarning: string;
  focusPoint: LatLngPoint;
}

export function getAlkiTssRegulatoryDetail(
  kind: MaritimeCorridorFeatureKind
): AlkiTssRegulatoryDetail {
  if (kind === 'crossing_zone') {
    return {
      kind,
      title: 'Zona Kewaspadaan Persilangan (Crossing Area)',
      subtitle: 'Pertemuan Jalur Internasional ALKI 1 × Lintasan Feri ASDP Merak–Bakauheni',
      regulation: 'PP No. 37 Tahun 2002 & IMO TSS Selat Sunda (COLREG Aturan 10 & 15)',
      maxWidthRule: 'Area persilangan padat Utara–Selatan (kargo/tanker) & Timur–Barat (feri Ro-Ro)',
      navigationRules: [
        'Kapal feri penyeberangan Merak–Bakauheni memotong jalur TSS pada sudut sedekat mungkin tegak lurus.',
        'Kapal lintas ALKI 1 (kargo, kontainer, tanker) wajib memantau radar ARPA, AIS, dan VTS Merak.',
        'Jaga jarak aman lintas & kecepatan terkendali saat gelombang tinggi atau visibilitas menurun.',
      ],
      crossingWarning:
        'WASPADA TINGGI: Persilangan utama kapal internasional ALKI 1 (Utara–Selatan) dengan puluhan trip feri ASDP Merak–Bakauheni (Timur–Barat).',
      focusPoint: SUNDA_CROSSING_ZONE_CENTER,
    };
  }

  if (kind === 'tss_sunda') {
    return {
      kind,
      title: 'TSS Selat Sunda (Traffic Separation Scheme)',
      subtitle: 'Skema Pemisah Lalu Lintas Perairan Pulau Sangiang – Merak – Cilegon',
      regulation: 'IMO Res. MSC.452(99) · COLREG Aturan 10 & PP No. 37 Tahun 2002',
      maxWidthRule: '2 jalur searah (Utara/Timur Laut & Selatan/Barat Daya) dipisahkan Separation Zone',
      navigationRules: [
        'Jalur Timur (hijau): khusus arus kapal menuju Timur Laut / Laut Jawa (ALKI 1 Utara).',
        'Jalur Barat (biru): khusus arus kapal menuju Barat Daya / Samudra Hindia (ALKI 1 Selatan).',
        'Dilarang berlabuh jangkar atau memotong tanpa keperluan darurat di dalam Separation Zone.',
      ],
      crossingWarning:
        'Persilangan kritis dengan koridor feri ASDP Merak–Bakauheni di sektor utara Pulau Sangiang — wajib koordinasi VTS Merak (Ch. 16 / 68).',
      focusPoint: TSS_SUNDA_INFO_FOCUS_POINT,
    };
  }

  return {
    kind: 'alki1_corridor',
    title: 'Koridor ALKI 1 (Alur Laut Kepulauan Indonesia I)',
    subtitle: 'Laut Jawa Barat → Selat Sunda (P. Sangiang – P. Panaitan) → Samudra Hindia',
    regulation: 'PP No. 37 Tahun 2002 tentang Hak & Kewajiban Kapal/Pesawat Asing (UNCLOS 1982)',
    maxWidthRule: 'Lebar koridor maksimal 50 mil laut (±25 NM ke kiri dan ±25 NM ke kanan sumbu alur)',
    navigationRules: [
      'Kapal wajib melintas secara terus-menerus, langsung, dan secepat mungkin tanpa berlabuh tanpa alasan darurat.',
      'Tidak boleh menyimpang melebihi 25 mil laut dari garis sumbu alur atau memasuki wilayah perairan pantai di luar koridor.',
      'Wajib mengaktifkan transponder AIS dan mematuhi Skema Pemisah Lalu Lintas (TSS) di Selat Sunda.',
    ],
    crossingWarning:
      'Memotong jalur penyeberangan feri ASDP Merak–Bakauheni dan akses terminal industri Cilegon–Bojonegara.',
    focusPoint: ALKI_1_INFO_FOCUS_POINT,
  };
}

function pointToSegmentDistanceMeters(p: LatLngPoint, a: LatLngPoint, b: LatLngPoint): number {
  const cosLat = Math.cos(toRad((a.lat + b.lat) / 2));
  const mPerLat = 111_132;
  const mPerLng = 111_320 * Math.max(0.2, cosLat);

  const ax = 0;
  const ay = 0;
  const bx = (b.lng - a.lng) * mPerLng;
  const by = (b.lat - a.lat) * mPerLat;
  const px = (p.lng - a.lng) * mPerLng;
  const py = (p.lat - a.lat) * mPerLat;

  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1) {
    return Math.hypot(px, py);
  }
  const t = Math.max(0, Math.min(1, (px * dx + py * dy) / lenSq));
  const projX = ax + t * dx;
  const projY = ay + t * dy;
  return Math.hypot(px - projX, py - projY);
}

export function distanceToAlki1CenterlineMeters(point: LatLngPoint): number {
  let minMeters = Infinity;
  for (let i = 0; i < ALKI_1_CENTERLINE.length - 1; i += 1) {
    const d = pointToSegmentDistanceMeters(
      point,
      ALKI_1_CENTERLINE[i],
      ALKI_1_CENTERLINE[i + 1]
    );
    if (d < minMeters) minMeters = d;
  }
  return minMeters;
}

/**
 * Mendeteksi apakah kapal (terutama kargo besar, tanker, kontainer, penumpang)
 * berada di dalam koridor navigasi ALKI 1 / TSS Selat Sunda dan menentukan arah lintasnya.
 */
export function detectAlki1CrossingStatus(params: {
  lat: number;
  lng: number;
  headingDeg: number;
  category: BantenVesselCategory;
  isAsdpFerry?: boolean;
}): {
  status: Alki1RouteDirectionStatus | null;
  label: string | null;
} {
  const {lat, lng, headingDeg, category, isAsdpFerry = false} = params;
  if (isAsdpFerry || category === 'FERI_RORO') {
    return {status: null, label: null};
  }
  // Tugboat lokal hanya ditandai ALKI jika berada dekat sumbu TSS Selat Sunda, sedangkan Kargo/Tanker/Penumpang dalam radius 14 NM (±26 km) dari sumbu
  const distMeters = distanceToAlki1CenterlineMeters({lat, lng});
  const thresholdMeters = category === 'TUGBOAT' ? 6_500 : 26_000;
  if (distMeters > thresholdMeters) {
    return {status: null, label: null};
  }

  // Sumbu ALKI 1 berorientasi Timur Laut (~40°) <-> Barat Daya (~220°)
  const normHeading = ((headingDeg % 360) + 360) % 360;
  const isNorthbound = normHeading >= 305 || normHeading <= 115;

  if (isNorthbound) {
    return {
      status: 'LINTAS_UTARA',
      label: 'Lintas ALKI 1 (Utara)',
    };
  }
  return {
    status: 'LINTAS_SELATAN',
    label: 'Lintas ALKI 1 (Selatan)',
  };
}
