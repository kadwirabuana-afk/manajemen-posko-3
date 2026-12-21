import type {LatLngPoint} from './bantenTraffic.ts';
import {formatEtaText, formatSecToHhMm, getJakartaWibTimeParts} from './bantenRailway.ts';

export type AirportId = 'CGK' | 'PCB' | 'BTO';
export type AircraftCategory = 'JET' | 'LIGHT_VFR' | 'HELICOPTER';
export type FlightDirection = 'ARRIVAL' | 'DEPARTURE';
export type FlightPhase =
  | 'SCHEDULED'
  | 'TAXI'
  | 'TAKEOFF_CLIMB'
  | 'CRUISE_APPROACH'
  | 'FINAL_APPROACH'
  | 'LANDED'
  | 'DEPARTED'
  | 'DELAYED';

export type TerminalCode = 'T1' | 'T2' | 'T3' | 'VIP/VFR' | 'HELIPAD';

export interface GeoPoint {
  lat: number;
  lng: number;
  altitudeFt: number;
}

export interface FlightCorridor {
  id: string;
  name: string;
  airportId: AirportId;
  direction: FlightDirection;
  aircraftCategory?: AircraftCategory;
  waypoints: GeoPoint[];
  defaultHeadingDeg: number;
}

export interface FlightScheduleItem {
  id: string;
  flightNumber: string;
  callsign: string;
  airline: string;
  airportTarget: AirportId;
  aircraftCategory: AircraftCategory;
  direction: FlightDirection;
  airportCode: string;
  cityName: string;
  routeLabel: string;
  terminal: TerminalCode;
  runway: string;
  scheduledTimeWIB: string;
  estimatedTimeWIB: string;
  phase: FlightPhase;
  corridorId: string;
  progress: number;
  speedKnots: number;
  isAlertHighlight?: boolean;
}

export interface AirportTrafficSummary {
  airportId: 'CGK' | 'PCB' | 'BDO' | 'BTO';
  airportName: string;
  icaoCode?: string;
  airportType?: string;
  locationLabel?: string;
  operationalStatus?: string;
  runwayInfo?: string;
  activeFlightsCount: number;
  arrivalsNextHour: number;
  departuresNextHour: number;
  terminalLoadLevel: 'NORMAL' | 'PADAT' | 'TINGGI';
  linkedRoadCorridor: string;
}

export interface AirportTerminalMarkerData {
  id: string;
  airportId: AirportId;
  code: string;
  name: string;
  lat: number;
  lng: number;
  terminal?: TerminalCode;
  airportType?: string;
  locationLabel?: string;
  operationalStatus?: string;
  runwayInfo: string;
}

export interface LiveFlightMarker extends FlightScheduleItem {
  lat: number;
  lng: number;
  altitudeFt: number;
  headingDeg: number;
  phaseLabel: string;
  source: 'opensky_live' | 'schedule_sim';
  originCountry?: string;
  verticalRateFpm?: number;
  etaText: string;
  tickerText: string;
}

export interface OpenSkyAircraftState {
  icao24: string;
  callsign: string;
  originCountry: string;
  lat: number;
  lng: number;
  altitudeFt: number;
  onGround: boolean;
  speedKnots: number;
  headingDeg: number;
  verticalRateFpm: number;
  lastContactSec: number;
}

export interface BantenFlightSyncPayload {
  sourceMode: 'opensky_live' | 'schedule_fallback';
  fetchedAtWib: string;
  fetchedAtIso: string;
  airspaceBbox: {
    lamin: number;
    lomin: number;
    lamax: number;
    lomax: number;
  };
  openSkyCount: number;
  liveAircraft: OpenSkyAircraftState[];
  note: string;
}

export interface TerminalLoadBreakdown {
  terminal: 'T1' | 'T2' | 'T3';
  arrivalsCount: number;
  departuresCount: number;
  loadLevel: 'NORMAL' | 'PADAT' | 'TINGGI';
}

export interface BantenFlightSnapshot {
  wibTimeText: string;
  wibSecondsOfDay: number;
  sourceMode: 'opensky_live' | 'schedule_fallback';
  openSkyCount: number;
  syncNote: string;
  activeFlights: LiveFlightMarker[];
  scheduleItems: FlightScheduleItem[];
  cgkSummary: AirportTrafficSummary;
  pondokCabeSummary: AirportTrafficSummary;
  budiartoSummary: AirportTrafficSummary;
  cgkTerminalBreakdown: TerminalLoadBreakdown[];
  linkedTollCorridorAlert: {
    corridorName: string;
    tollName: string;
    level: 'NORMAL' | 'PADAT' | 'TINGGI';
    reason: string;
  };
}

export const BANTEN_AIRSPACE_BBOX = {
  lamin: -6.5,
  lomin: 105.5,
  lamax: -5.8,
  lomax: 106.8,
} as const;

export const CGK_RUNWAY_CENTER: LatLngPoint = {
  lat: -6.1256,
  lng: 106.6558,
};

export const PONDOK_CABE_AIRPORT_CENTER: LatLngPoint = {
  lat: -6.3369,
  lng: 106.765,
};

export const BUDIARTO_AIRPORT_CENTER: LatLngPoint = {
  lat: -6.2925,
  lng: 106.5692,
};

export const BANTEN_AIRPORT_TERMINALS: AirportTerminalMarkerData[] = [
  {
    id: 'cgk-t1',
    airportId: 'CGK',
    code: 'CGK T1',
    name: 'Bandara Soekarno-Hatta Terminal 1',
    lat: -6.1272,
    lng: 106.6524,
    terminal: 'T1',
    airportType: 'Bandara Internasional Utama (Domestik)',
    locationLabel: 'Benda, Kota Tangerang',
    operationalStatus: 'Aktif - 24 Jam',
    runwayInfo: 'Runway 07R / 25L',
  },
  {
    id: 'cgk-t2',
    airportId: 'CGK',
    code: 'CGK T2',
    name: 'Bandara Soekarno-Hatta Terminal 2',
    lat: -6.1229,
    lng: 106.6529,
    terminal: 'T2',
    airportType: 'Bandara Internasional Utama (Domestik & LCC)',
    locationLabel: 'Benda, Kota Tangerang',
    operationalStatus: 'Aktif - 24 Jam',
    runwayInfo: 'Runway 07L / 25R',
  },
  {
    id: 'cgk-t3',
    airportId: 'CGK',
    code: 'CGK T3',
    name: 'Bandara Soekarno-Hatta Terminal 3',
    lat: -6.1188,
    lng: 106.6634,
    terminal: 'T3',
    airportType: 'Bandara Internasional Utama (Full-Service & Int.)',
    locationLabel: 'Benda, Kota Tangerang',
    operationalStatus: 'Aktif - 24 Jam',
    runwayInfo: 'Runway 07L / 25R (Utara)',
  },
  {
    id: 'pcb-wihp',
    airportId: 'PCB',
    code: 'PCB / WIHP',
    name: 'Bandar Udara Pondok Cabe',
    lat: -6.3369,
    lng: 106.765,
    airportType: 'Bandara Umum Khusus / Charter & Helikopter',
    locationLabel: 'Pamulang, Tangerang Selatan',
    operationalStatus: 'Aktif - VFR/Charter',
    runwayInfo: 'Runway 18/36',
  },
  {
    id: 'bto-curug',
    airportId: 'BTO',
    code: 'BTO CURUG',
    name: 'Bandara Budiarto Curug (Tangerang)',
    lat: -6.2925,
    lng: 106.5692,
    airportType: 'Bandara Pendidikan Penerbang & Umum',
    locationLabel: 'Curug, Kab. Tangerang',
    operationalStatus: 'Aktif - Latih & VFR',
    runwayInfo: 'Runway 04/22 & 12/30 (Latih & Umum)',
  },
];

export type ReferenceAirfieldCategory =
  | 'TOURISM_CHARTER'
  | 'MILITARY_TRAINING'
  | 'CIVIL_AIRSTRIP'
  | 'HELIPORT';

export interface ReferenceAirfieldData {
  id: string;
  code: string;
  name: string;
  shortName: string;
  category: ReferenceAirfieldCategory;
  categoryBadge: string;
  statusLabel: string;
  locationLabel: string;
  lat: number;
  lng: number;
  elevationMeters: number;
  elevationFtLabel: string;
  operator: string;
  notes: string;
  coordAccuracyNote?: string;
}

/**
 * Titik referensi landasan udara & heliport non-komersial / khusus di Provinsi Banten.
 * Sengaja dipisahkan dari BANTEN_AIRPORT_TERMINALS (CGK, PCB, BTO) agar TIDAK dihitung
 * dalam counter penerbangan aktif, grafik load bandara, atau jadwal real-time.
 */
export const BANTEN_REFERENCE_AIRFIELDS: ReferenceAirfieldData[] = [
  {
    id: 'ref-wihi-salakanagara',
    code: 'WIHI',
    name: 'Bandara Salakanagara / Tanjung Lesung',
    shortName: 'Salakanagara (WIHI)',
    category: 'TOURISM_CHARTER',
    categoryBadge: 'Wisata / Charter',
    statusLabel: 'Airstrip / Wisata & Charter (Non-Reguler)',
    locationLabel: 'Panimbang, Kab. Pandeglang',
    lat: -6.49155,
    lng: 105.66967,
    elevationMeters: 6,
    elevationFtLabel: '19–20 ft',
    operator: 'KEK Tanjung Lesung / PT Banten West Java (BWJ)',
    notes:
      'Airstrip pendukung kawasan wisata Tanjung Lesung; melayani penerbangan charter/wisata terbatas (tidak terjadwal reguler).',
  },
  {
    id: 'ref-gorda-airfield',
    code: 'GORDA',
    name: 'Lanud / Lapangan Terbang Gorda',
    shortName: 'Lanud Gorda',
    category: 'MILITARY_TRAINING',
    categoryBadge: 'Militer / Latihan',
    statusLabel: 'Airfield Militer / Latihan & Terjun Payung (Non-Komersial)',
    locationLabel: 'Binuang / Cikande, Kab. Serang',
    lat: -6.138,
    lng: 106.345,
    elevationMeters: 20,
    elevationFtLabel: '±65 ft',
    operator: 'TNI AU — Detasemen Gorda (koordinasi Lanud Halim Perdanakusuma)',
    notes:
      'Eks-lapangan terbang bersejarah peninggalan PD II; digunakan untuk latihan terbatas & terjun payung militer/olahraga kedirgantaraan.',
    coordAccuracyNote: 'Titik tengah referensi perkiraan kawasan eks-landasan Gorda.',
  },
  {
    id: 'ref-wiap-banyumas',
    code: 'WIAP',
    name: 'Airstrip Banyumas',
    shortName: 'Airstrip Banyumas (WIAP)',
    category: 'CIVIL_AIRSTRIP',
    categoryBadge: 'Civil Airstrip',
    statusLabel: 'Civil Airstrip Referensi',
    locationLabel: 'Banten Selatan',
    lat: -6.4647,
    lng: 105.9689,
    elevationMeters: 28,
    elevationFtLabel: '92 ft',
    operator: 'Pengelola tidak tercantum dalam feed publik / Referensi sipil',
    notes:
      'Titik referensi airstrip sipil non-reguler di wilayah Banten Selatan; tanpa telemetri ADS-B maupun jadwal komersial aktif.',
  },
  {
    id: 'ref-id0183-heliport-serang',
    code: 'ID-0183',
    name: 'Heliport Serang',
    shortName: 'Heliport Serang',
    category: 'HELIPORT',
    categoryBadge: 'Heliport',
    statusLabel: 'Heliport Referensi',
    locationLabel: 'Kota / Kab. Serang',
    lat: -6.1406,
    lng: 106.1981,
    elevationMeters: 27,
    elevationFtLabel: '89 ft',
    operator: 'Referensi pendaratan helikopter wilayah Serang',
    notes:
      'Titik referensi helipad khusus/non-komersial di wilayah Serang; pergerakan helikopter bergantung pada izin terbang & operasional insidental.',
  },
];

/**
 * Koridor pendekatan & keberangkatan udara wilayah Banten:
 * - Bandara Internasional Soekarno-Hatta (CGK)
 * - Bandar Udara Pondok Cabe (PCB / WIHP) — Runway 18/36 + Koridor Helikopter
 * - Bandara Budiarto Curug (BTO)
 */
export const BANTEN_FLIGHT_CORRIDORS: FlightCorridor[] = [
  {
    id: 'arr-west-serang-07l',
    airportId: 'CGK',
    name: 'Approach Barat (Selat Sunda – Serang – Balaraja – CGK 07L)',
    direction: 'ARRIVAL',
    aircraftCategory: 'JET',
    defaultHeadingDeg: 82,
    waypoints: [
      {lat: -6.02, lng: 105.78, altitudeFt: 14500},
      {lat: -6.07, lng: 106.06, altitudeFt: 10200},
      {lat: -6.13, lng: 106.34, altitudeFt: 5600},
      {lat: -6.124, lng: 106.54, altitudeFt: 2100},
      {lat: -6.1162, lng: 106.647, altitudeFt: 120},
    ],
  },
  {
    id: 'arr-south-lebak-07r',
    airportId: 'CGK',
    name: 'Approach Selatan (Lebak – Tigaraksa – Legok – CGK 07R)',
    direction: 'ARRIVAL',
    aircraftCategory: 'JET',
    defaultHeadingDeg: 48,
    waypoints: [
      {lat: -6.44, lng: 106.16, altitudeFt: 13800},
      {lat: -6.35, lng: 106.38, altitudeFt: 9200},
      {lat: -6.22, lng: 106.51, altitudeFt: 4200},
      {lat: -6.148, lng: 106.575, altitudeFt: 1650},
      {lat: -6.1355, lng: 106.6542, altitudeFt: 100},
    ],
  },
  {
    id: 'arr-north-java-25r',
    airportId: 'CGK',
    name: 'Approach Laut Jawa (Teluk Banten – Kronjo – CGK 25R)',
    direction: 'ARRIVAL',
    aircraftCategory: 'JET',
    defaultHeadingDeg: 118,
    waypoints: [
      {lat: -5.88, lng: 106.18, altitudeFt: 12500},
      {lat: -5.96, lng: 106.42, altitudeFt: 7800},
      {lat: -6.04, lng: 106.62, altitudeFt: 3600},
      {lat: -6.09, lng: 106.74, altitudeFt: 1800},
      {lat: -6.1156, lng: 106.663, altitudeFt: 120},
    ],
  },
  {
    id: 'dep-west-sunda-25l',
    airportId: 'CGK',
    name: 'Departure Barat (CGK 25L – Pasar Kemis – Anyer – Selat Sunda)',
    direction: 'DEPARTURE',
    aircraftCategory: 'JET',
    defaultHeadingDeg: 256,
    waypoints: [
      {lat: -6.1355, lng: 106.6542, altitudeFt: 250},
      {lat: -6.152, lng: 106.53, altitudeFt: 3800},
      {lat: -6.168, lng: 106.28, altitudeFt: 9400},
      {lat: -6.125, lng: 105.98, altitudeFt: 15200},
      {lat: -6.08, lng: 105.66, altitudeFt: 21500},
    ],
  },
  {
    id: 'dep-south-bali-25r',
    airportId: 'CGK',
    name: 'Departure Tenggara (CGK 25R – Serpong – Bogor/Jawa – DPS/SUB)',
    direction: 'DEPARTURE',
    aircraftCategory: 'JET',
    defaultHeadingDeg: 132,
    waypoints: [
      {lat: -6.1156, lng: 106.662, altitudeFt: 250},
      {lat: -6.19, lng: 106.69, altitudeFt: 4500},
      {lat: -6.28, lng: 106.72, altitudeFt: 9600},
      {lat: -6.38, lng: 106.76, altitudeFt: 15000},
      {lat: -6.47, lng: 106.79, altitudeFt: 20400},
    ],
  },
  {
    id: 'dep-north-sumatra-07l',
    airportId: 'CGK',
    name: 'Departure Barat Laut (CGK 07L – Teluk Naga – Laut Jawa – KNO/SIN)',
    direction: 'DEPARTURE',
    aircraftCategory: 'JET',
    defaultHeadingDeg: 308,
    waypoints: [
      {lat: -6.1156, lng: 106.647, altitudeFt: 250},
      {lat: -6.04, lng: 106.56, altitudeFt: 4900},
      {lat: -5.94, lng: 106.35, altitudeFt: 11200},
      {lat: -5.85, lng: 106.08, altitudeFt: 17600},
      {lat: -5.82, lng: 105.84, altitudeFt: 23000},
    ],
  },

  // === KORIDOR PONDOK CABE (PCB / WIHP — Runway 18/36 & Helikopter) ===
  {
    id: 'pcb-arr-north-18',
    airportId: 'PCB',
    name: 'Approach Utara PCB RWY 18 (Halim/Jakarta – Ciputat – Pondok Cabe)',
    direction: 'ARRIVAL',
    aircraftCategory: 'LIGHT_VFR',
    defaultHeadingDeg: 180,
    waypoints: [
      {lat: -6.168, lng: 106.792, altitudeFt: 3200},
      {lat: -6.225, lng: 106.774, altitudeFt: 2100},
      {lat: -6.278, lng: 106.766, altitudeFt: 1150},
      {lat: -6.314, lng: 106.765, altitudeFt: 520},
      {lat: -6.3369, lng: 106.765, altitudeFt: 200},
    ],
  },
  {
    id: 'pcb-dep-south-18',
    airportId: 'PCB',
    name: 'Departure Selatan PCB RWY 18 (Pondok Cabe – Parung – Cilacap)',
    direction: 'DEPARTURE',
    aircraftCategory: 'LIGHT_VFR',
    defaultHeadingDeg: 180,
    waypoints: [
      {lat: -6.3369, lng: 106.765, altitudeFt: 200},
      {lat: -6.375, lng: 106.765, altitudeFt: 1200},
      {lat: -6.425, lng: 106.764, altitudeFt: 2800},
      {lat: -6.478, lng: 106.755, altitudeFt: 4800},
    ],
  },
  {
    id: 'pcb-arr-south-36',
    airportId: 'PCB',
    name: 'Approach Selatan PCB RWY 36 (Selatan/Cilacap – Sawangan – Pondok Cabe)',
    direction: 'ARRIVAL',
    aircraftCategory: 'LIGHT_VFR',
    defaultHeadingDeg: 0,
    waypoints: [
      {lat: -6.485, lng: 106.763, altitudeFt: 3400},
      {lat: -6.436, lng: 106.765, altitudeFt: 2200},
      {lat: -6.388, lng: 106.765, altitudeFt: 1100},
      {lat: -6.355, lng: 106.765, altitudeFt: 480},
      {lat: -6.3369, lng: 106.765, altitudeFt: 200},
    ],
  },
  {
    id: 'pcb-dep-north-36',
    airportId: 'PCB',
    name: 'Departure Utara PCB RWY 36 (Pondok Cabe – Lebak Bulus – Halim/HLP)',
    direction: 'DEPARTURE',
    aircraftCategory: 'LIGHT_VFR',
    defaultHeadingDeg: 0,
    waypoints: [
      {lat: -6.3369, lng: 106.765, altitudeFt: 200},
      {lat: -6.302, lng: 106.765, altitudeFt: 1100},
      {lat: -6.256, lng: 106.771, altitudeFt: 2100},
      {lat: -6.212, lng: 106.795, altitudeFt: 2900},
    ],
  },
  {
    id: 'pcb-heli-merak-arr',
    airportId: 'PCB',
    name: 'Koridor Helikopter Offshore/Merak – Serang – Tangsel (PCB)',
    direction: 'ARRIVAL',
    aircraftCategory: 'HELICOPTER',
    defaultHeadingDeg: 116,
    waypoints: [
      {lat: -5.945, lng: 105.915, altitudeFt: 1800},
      {lat: -6.025, lng: 106.015, altitudeFt: 1600},
      {lat: -6.125, lng: 106.215, altitudeFt: 1500},
      {lat: -6.235, lng: 106.485, altitudeFt: 1400},
      {lat: -6.302, lng: 106.665, altitudeFt: 850},
      {lat: -6.3369, lng: 106.765, altitudeFt: 200},
    ],
  },
  {
    id: 'pcb-heli-merak-dep',
    airportId: 'PCB',
    name: 'Koridor Helikopter Tangsel (PCB) – Cilegon/Merak – Lepas Pantai',
    direction: 'DEPARTURE',
    aircraftCategory: 'HELICOPTER',
    defaultHeadingDeg: 296,
    waypoints: [
      {lat: -6.3369, lng: 106.765, altitudeFt: 200},
      {lat: -6.298, lng: 106.655, altitudeFt: 950},
      {lat: -6.218, lng: 106.455, altitudeFt: 1500},
      {lat: -6.115, lng: 106.195, altitudeFt: 1650},
      {lat: -6.015, lng: 106.005, altitudeFt: 1550},
      {lat: -5.935, lng: 105.895, altitudeFt: 1400},
    ],
  },
  {
    id: 'pcb-heli-hlp-shuttle',
    airportId: 'PCB',
    name: 'Koridor Helikopter VIP Halim (HLP) – Jakarta Selatan – Pondok Cabe',
    direction: 'ARRIVAL',
    aircraftCategory: 'HELICOPTER',
    defaultHeadingDeg: 222,
    waypoints: [
      {lat: -6.246, lng: 106.798, altitudeFt: 1300},
      {lat: -6.278, lng: 106.786, altitudeFt: 1050},
      {lat: -6.308, lng: 106.774, altitudeFt: 680},
      {lat: -6.3369, lng: 106.765, altitudeFt: 200},
    ],
  },
  {
    id: 'pcb-vfr-circuit',
    airportId: 'PCB',
    name: 'Sirkuit Latih VFR Pondok Cabe (Pamulang – BSD – Sawangan RWY 18/36)',
    direction: 'DEPARTURE',
    aircraftCategory: 'LIGHT_VFR',
    defaultHeadingDeg: 180,
    waypoints: [
      {lat: -6.3369, lng: 106.765, altitudeFt: 250},
      {lat: -6.395, lng: 106.762, altitudeFt: 1450},
      {lat: -6.378, lng: 106.705, altitudeFt: 1800},
      {lat: -6.304, lng: 106.718, altitudeFt: 1600},
      {lat: -6.298, lng: 106.765, altitudeFt: 900},
      {lat: -6.3369, lng: 106.765, altitudeFt: 250},
    ],
  },

  // === KORIDOR BUDIARTO CURUG (BTO) ===
  {
    id: 'bto-curug-training',
    airportId: 'BTO',
    name: 'Sirkuit Latih Bandara Budiarto Curug (BTO – Tigaraksa – Cisauk)',
    direction: 'DEPARTURE',
    aircraftCategory: 'LIGHT_VFR',
    defaultHeadingDeg: 220,
    waypoints: [
      {lat: -6.2925, lng: 106.5692, altitudeFt: 200},
      {lat: -6.332, lng: 106.512, altitudeFt: 2200},
      {lat: -6.352, lng: 106.605, altitudeFt: 2600},
      {lat: -6.306, lng: 106.625, altitudeFt: 1800},
      {lat: -6.2925, lng: 106.5692, altitudeFt: 200},
    ],
  },
];

interface RawFlightTemplate {
  id: string;
  flightNumber: string;
  callsign: string;
  airline: string;
  airportTarget: AirportId;
  aircraftCategory: AircraftCategory;
  direction: FlightDirection;
  airportCode: string;
  cityName: string;
  routeLabel: string;
  terminal: TerminalCode;
  runway: string;
  corridorId: string;
  baseMinuteOfDay: number;
  repeatEveryMinutes: number;
  flightDurationMinutes: number;
  speedKnots: number;
  delayMinutes?: number;
}

/**
 * Jadwal rotasi realistis penerbangan di:
 * 1. Bandara Internasional Soekarno-Hatta (CGK)
 * 2. Bandar Udara Pondok Cabe (PCB / WIHP) — Charter/VIP Pelita Air, Pesawat Latih VFR, & Helikopter Operasional/Offshore
 * 3. Bandara Budiarto Curug (BTO)
 */
const FLIGHT_TEMPLATES: RawFlightTemplate[] = [
  // === SOEKARNO-HATTA (CGK) ===
  {
    id: 'ga-402',
    flightNumber: 'GA 402',
    callsign: 'GIA402',
    airline: 'Garuda Indonesia',
    airportTarget: 'CGK',
    aircraftCategory: 'JET',
    direction: 'DEPARTURE',
    airportCode: 'DPS',
    cityName: 'Denpasar (Bali)',
    routeLabel: 'CGK → DPS (Denpasar)',
    terminal: 'T3',
    runway: '25R',
    corridorId: 'dep-south-bali-25r',
    baseMinuteOfDay: 12,
    repeatEveryMinutes: 90,
    flightDurationMinutes: 18,
    speedKnots: 310,
  },
  {
    id: 'jt-688',
    flightNumber: 'JT 688',
    callsign: 'LNI688',
    airline: 'Lion Air',
    airportTarget: 'CGK',
    aircraftCategory: 'JET',
    direction: 'ARRIVAL',
    airportCode: 'SUB',
    cityName: 'Surabaya',
    routeLabel: 'SUB (Surabaya) → CGK',
    terminal: 'T1',
    runway: '07R',
    corridorId: 'arr-south-lebak-07r',
    baseMinuteOfDay: 5,
    repeatEveryMinutes: 75,
    flightDurationMinutes: 18,
    speedKnots: 255,
  },
  {
    id: 'qg-912',
    flightNumber: 'QG 912',
    callsign: 'CTV912',
    airline: 'Citilink',
    airportTarget: 'CGK',
    aircraftCategory: 'JET',
    direction: 'ARRIVAL',
    airportCode: 'KNO',
    cityName: 'Kualanamu (Medan)',
    routeLabel: 'KNO (Medan) → CGK',
    terminal: 'T3',
    runway: '07L',
    corridorId: 'arr-west-serang-07l',
    baseMinuteOfDay: 18,
    repeatEveryMinutes: 80,
    flightDurationMinutes: 17,
    speedKnots: 265,
  },
  {
    id: 'id-6508',
    flightNumber: 'ID 6508',
    callsign: 'BTK6508',
    airline: 'Batik Air',
    airportTarget: 'CGK',
    aircraftCategory: 'JET',
    direction: 'DEPARTURE',
    airportCode: 'UPG',
    cityName: 'Makassar',
    routeLabel: 'CGK → UPG (Makassar)',
    terminal: 'T2',
    runway: '25L',
    corridorId: 'dep-west-sunda-25l',
    baseMinuteOfDay: 24,
    repeatEveryMinutes: 90,
    flightDurationMinutes: 17,
    speedKnots: 295,
  },
  {
    id: 'ga-184',
    flightNumber: 'GA 184',
    callsign: 'GIA184',
    airline: 'Garuda Indonesia',
    airportTarget: 'CGK',
    aircraftCategory: 'JET',
    direction: 'DEPARTURE',
    airportCode: 'KNO',
    cityName: 'Medan',
    routeLabel: 'CGK → KNO (Medan)',
    terminal: 'T3',
    runway: '07L',
    corridorId: 'dep-north-sumatra-07l',
    baseMinuteOfDay: 34,
    repeatEveryMinutes: 95,
    flightDurationMinutes: 16,
    speedKnots: 320,
  },
  {
    id: 'sq-956',
    flightNumber: 'SQ 956',
    callsign: 'SIA956',
    airline: 'Singapore Airlines',
    airportTarget: 'CGK',
    aircraftCategory: 'JET',
    direction: 'ARRIVAL',
    airportCode: 'SIN',
    cityName: 'Singapura',
    routeLabel: 'SIN (Singapura) → CGK',
    terminal: 'T3',
    runway: '25R',
    corridorId: 'arr-north-java-25r',
    baseMinuteOfDay: 42,
    repeatEveryMinutes: 110,
    flightDurationMinutes: 16,
    speedKnots: 270,
  },
  {
    id: 'iu-740',
    flightNumber: 'IU 740',
    callsign: 'SJV740',
    airline: 'Super Air Jet',
    airportTarget: 'CGK',
    aircraftCategory: 'JET',
    direction: 'ARRIVAL',
    airportCode: 'PDG',
    cityName: 'Padang',
    routeLabel: 'PDG (Padang) → CGK',
    terminal: 'T2',
    runway: '07L',
    corridorId: 'arr-west-serang-07l',
    baseMinuteOfDay: 48,
    repeatEveryMinutes: 85,
    flightDurationMinutes: 16,
    speedKnots: 250,
  },
  {
    id: 'ip-204',
    flightNumber: 'IP 204',
    callsign: 'PAS204',
    airline: 'Pelita Air',
    airportTarget: 'CGK',
    aircraftCategory: 'JET',
    direction: 'DEPARTURE',
    airportCode: 'PLM',
    cityName: 'Palembang',
    routeLabel: 'CGK → PLM (Palembang)',
    terminal: 'T3',
    runway: '25L',
    corridorId: 'dep-west-sunda-25l',
    baseMinuteOfDay: 56,
    repeatEveryMinutes: 100,
    flightDurationMinutes: 16,
    speedKnots: 285,
  },
  {
    id: 'jt-716',
    flightNumber: 'JT 716',
    callsign: 'LNI716',
    airline: 'Lion Air',
    airportTarget: 'CGK',
    aircraftCategory: 'JET',
    direction: 'ARRIVAL',
    airportCode: 'BPN',
    cityName: 'Balikpapan',
    routeLabel: 'BPN (Balikpapan) → CGK',
    terminal: 'T1',
    runway: '07R',
    corridorId: 'arr-south-lebak-07r',
    baseMinuteOfDay: 62,
    repeatEveryMinutes: 85,
    flightDurationMinutes: 17,
    speedKnots: 260,
  },
  {
    id: 'qg-802',
    flightNumber: 'QG 802',
    callsign: 'CTV802',
    airline: 'Citilink',
    airportTarget: 'CGK',
    aircraftCategory: 'JET',
    direction: 'DEPARTURE',
    airportCode: 'YIA',
    cityName: 'Yogyakarta (YIA)',
    routeLabel: 'CGK → YIA (Yogyakarta)',
    terminal: 'T3',
    runway: '25R',
    corridorId: 'dep-south-bali-25r',
    baseMinuteOfDay: 68,
    repeatEveryMinutes: 80,
    flightDurationMinutes: 16,
    speedKnots: 290,
  },
  {
    id: 'id-6280',
    flightNumber: 'ID 6280',
    callsign: 'BTK6280',
    airline: 'Batik Air',
    airportTarget: 'CGK',
    aircraftCategory: 'JET',
    direction: 'ARRIVAL',
    airportCode: 'TKG',
    cityName: 'Bandar Lampung',
    routeLabel: 'TKG (Lampung) → CGK',
    terminal: 'T2',
    runway: '07L',
    corridorId: 'arr-west-serang-07l',
    baseMinuteOfDay: 72,
    repeatEveryMinutes: 75,
    flightDurationMinutes: 15,
    speedKnots: 245,
    delayMinutes: 10,
  },

  // === BANDARA PONDOK CABE (PCB / WIHP — Charter/VIP, VFR & Helikopter) ===
  {
    id: 'pcb-pas-801',
    flightNumber: 'PAS 801',
    callsign: 'PAS801',
    airline: 'Pelita Air Charter',
    airportTarget: 'PCB',
    aircraftCategory: 'LIGHT_VFR',
    direction: 'ARRIVAL',
    airportCode: 'HLP',
    cityName: 'Halim Perdanakusuma',
    routeLabel: 'HLP (Halim) → PCB (Pondok Cabe)',
    terminal: 'VIP/VFR',
    runway: '18',
    corridorId: 'pcb-arr-north-18',
    baseMinuteOfDay: 4,
    repeatEveryMinutes: 45,
    flightDurationMinutes: 16,
    speedKnots: 155,
  },
  {
    id: 'pcb-pas-804',
    flightNumber: 'PAS 804',
    callsign: 'PAS804',
    airline: 'Pelita Air Charter',
    airportTarget: 'PCB',
    aircraftCategory: 'LIGHT_VFR',
    direction: 'DEPARTURE',
    airportCode: 'CXP',
    cityName: 'Cilacap (Tunggul Wulung)',
    routeLabel: 'PCB (Pondok Cabe) → CXP (Cilacap)',
    terminal: 'VIP/VFR',
    runway: '18',
    corridorId: 'pcb-dep-south-18',
    baseMinuteOfDay: 18,
    repeatEveryMinutes: 60,
    flightDurationMinutes: 18,
    speedKnots: 168,
  },
  {
    id: 'pcb-pas-812',
    flightNumber: 'PK-PAB',
    callsign: 'PAS812',
    airline: 'Pelita Air VIP Charter',
    airportTarget: 'PCB',
    aircraftCategory: 'LIGHT_VFR',
    direction: 'ARRIVAL',
    airportCode: 'CXP',
    cityName: 'Cilacap',
    routeLabel: 'CXP (Cilacap) → PCB (Pondok Cabe)',
    terminal: 'VIP/VFR',
    runway: '36',
    corridorId: 'pcb-arr-south-36',
    baseMinuteOfDay: 28,
    repeatEveryMinutes: 70,
    flightDurationMinutes: 17,
    speedKnots: 162,
  },
  {
    id: 'pcb-vfr-latih',
    flightNumber: 'PK-PCB',
    callsign: 'PCB01V',
    airline: 'Latih VFR Pondok Cabe',
    airportTarget: 'PCB',
    aircraftCategory: 'LIGHT_VFR',
    direction: 'DEPARTURE',
    airportCode: 'PCB',
    cityName: 'Sirkuit VFR Pamulang–Tangsel',
    routeLabel: 'Sirkuit VFR PCB (RWY 18/36)',
    terminal: 'VIP/VFR',
    runway: '18/36',
    corridorId: 'pcb-vfr-circuit',
    baseMinuteOfDay: 8,
    repeatEveryMinutes: 36,
    flightDurationMinutes: 18,
    speedKnots: 112,
  },
  {
    id: 'pcb-heli-offshore-arr',
    flightNumber: 'PK-HLP',
    callsign: 'HLI301',
    airline: 'Heli Pelita Air (Offshore)',
    airportTarget: 'PCB',
    aircraftCategory: 'HELICOPTER',
    direction: 'ARRIVAL',
    airportCode: 'MRK',
    cityName: 'Lepas Pantai / Cilegon–Merak',
    routeLabel: 'Lepas Pantai / Merak → PCB (Tangsel)',
    terminal: 'HELIPAD',
    runway: 'HELIPAD 18',
    corridorId: 'pcb-heli-merak-arr',
    baseMinuteOfDay: 2,
    repeatEveryMinutes: 42,
    flightDurationMinutes: 22,
    speedKnots: 124,
  },
  {
    id: 'pcb-heli-merak-dep',
    flightNumber: 'PK-HLC',
    callsign: 'HLI302',
    airline: 'Heli Operasional Banten',
    airportTarget: 'PCB',
    aircraftCategory: 'HELICOPTER',
    direction: 'DEPARTURE',
    airportCode: 'MRK',
    cityName: 'Cilegon / Merak & Offshore',
    routeLabel: 'PCB (Tangsel) → Cilegon / Merak',
    terminal: 'HELIPAD',
    runway: 'HELIPAD 36',
    corridorId: 'pcb-heli-merak-dep',
    baseMinuteOfDay: 16,
    repeatEveryMinutes: 48,
    flightDurationMinutes: 22,
    speedKnots: 126,
  },
  {
    id: 'pcb-heli-vip-hlp',
    flightNumber: 'PK-HVP',
    callsign: 'HLI108',
    airline: 'Heli Charter VIP Jakarta–Tangsel',
    airportTarget: 'PCB',
    aircraftCategory: 'HELICOPTER',
    direction: 'ARRIVAL',
    airportCode: 'HLP',
    cityName: 'Halim Perdanakusuma (Jakarta)',
    routeLabel: 'HLP (Halim) → PCB (Helipad)',
    terminal: 'HELIPAD',
    runway: 'HELIPAD 18',
    corridorId: 'pcb-heli-hlp-shuttle',
    baseMinuteOfDay: 22,
    repeatEveryMinutes: 50,
    flightDurationMinutes: 14,
    speedKnots: 118,
  },

  // === BUDIARTO CURUG (BTO) ===
  {
    id: 'pk-bto',
    flightNumber: 'PK-BTO',
    callsign: 'BTO01',
    airline: 'PPI Curug (Budiarto)',
    airportTarget: 'BTO',
    aircraftCategory: 'LIGHT_VFR',
    direction: 'DEPARTURE',
    airportCode: 'BTO',
    cityName: 'Latih Sirkuit Curug',
    routeLabel: 'Sirkuit Latih BTO Curug',
    terminal: 'VIP/VFR',
    runway: '04/22',
    corridorId: 'bto-curug-training',
    baseMinuteOfDay: 10,
    repeatEveryMinutes: 45,
    flightDurationMinutes: 20,
    speedKnots: 118,
  },
];

const CORRIDOR_MAP = new Map<string, FlightCorridor>(
  BANTEN_FLIGHT_CORRIDORS.map((c) => [c.id, c])
);

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

function toDegrees(rad: number): number {
  return (rad * 180) / Math.PI;
}

function haversineMeters(a: LatLngPoint, b: LatLngPoint): number {
  const R = 6371000;
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const s1 = Math.sin(dLat / 2);
  const s2 = Math.sin(dLng / 2);
  const h = s1 * s1 + Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * s2 * s2;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function computeBearingDeg(from: LatLngPoint, to: LatLngPoint): number {
  const lat1 = toRadians(from.lat);
  const lat2 = toRadians(to.lat);
  const dLng = toRadians(to.lng - from.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDegrees(Math.atan2(y, x)) + 360) % 360;
}

function interpolateCorridorPosition(
  corridor: FlightCorridor,
  progress: number
): {lat: number; lng: number; altitudeFt: number; headingDeg: number} {
  const pts = corridor.waypoints;
  if (pts.length === 0) {
    return {
      lat: CGK_RUNWAY_CENTER.lat,
      lng: CGK_RUNWAY_CENTER.lng,
      altitudeFt: 0,
      headingDeg: corridor.defaultHeadingDeg,
    };
  }
  if (pts.length === 1) {
    return {
      lat: pts[0].lat,
      lng: pts[0].lng,
      altitudeFt: pts[0].altitudeFt,
      headingDeg: corridor.defaultHeadingDeg,
    };
  }

  const clamped = Math.max(0, Math.min(1, progress));
  const segLengths: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const len = haversineMeters(pts[i], pts[i + 1]);
    segLengths.push(len);
    totalLen += len;
  }

  if (totalLen <= 0) {
    return {
      lat: pts[0].lat,
      lng: pts[0].lng,
      altitudeFt: pts[0].altitudeFt,
      headingDeg: corridor.defaultHeadingDeg,
    };
  }

  const targetDist = clamped * totalLen;
  let accum = 0;
  for (let i = 0; i < segLengths.length; i++) {
    const segLen = segLengths[i];
    if (accum + segLen >= targetDist || i === segLengths.length - 1) {
      const localRatio = segLen > 0 ? Math.max(0, Math.min(1, (targetDist - accum) / segLen)) : 0;
      const a = pts[i];
      const b = pts[i + 1];
      return {
        lat: a.lat + (b.lat - a.lat) * localRatio,
        lng: a.lng + (b.lng - a.lng) * localRatio,
        altitudeFt: Math.round(a.altitudeFt + (b.altitudeFt - a.altitudeFt) * localRatio),
        headingDeg: Math.round(computeBearingDeg(a, b)),
      };
    }
    accum += segLen;
  }

  const last = pts[pts.length - 1];
  return {
    lat: last.lat,
    lng: last.lng,
    altitudeFt: last.altitudeFt,
    headingDeg: corridor.defaultHeadingDeg,
  };
}

export function formatFlightPhaseLabel(
  phase: FlightPhase,
  airportTarget: AirportId = 'CGK'
): string {
  const airportTitle =
    airportTarget === 'PCB'
      ? 'Pondok Cabe'
      : airportTarget === 'BTO'
        ? 'Budiarto Curug'
        : 'Soekarno-Hatta';
  switch (phase) {
    case 'SCHEDULED':
      return 'Terjadwal';
    case 'TAXI':
      return 'Taxi / Siap Terbang';
    case 'TAKEOFF_CLIMB':
      return 'Lepas Landas';
    case 'CRUISE_APPROACH':
      return 'Approaching (Pendekatan)';
    case 'FINAL_APPROACH':
      return 'Final Approach';
    case 'LANDED':
      return `Mendarat di ${airportTitle}`;
    case 'DEPARTED':
      return airportTarget === 'PCB' ? 'Berangkat / Mengudara' : 'Melintas Udara Banten';
    case 'DELAYED':
      return 'Tertunda';
  }
}

function classifySchedulePhase(direction: FlightDirection, progress: number): FlightPhase {
  if (direction === 'DEPARTURE') {
    if (progress < 0.08) return 'TAXI';
    if (progress < 0.65) return 'TAKEOFF_CLIMB';
    return 'DEPARTED';
  }
  if (progress < 0.62) return 'CRUISE_APPROACH';
  if (progress < 0.94) return 'FINAL_APPROACH';
  return 'LANDED';
}

function formatFlightTickerText(flight: LiveFlightMarker): string {
  const altFormatted = flight.altitudeFt.toLocaleString('id-ID');
  if (flight.airportTarget === 'BTO') {
    return `${flight.flightNumber} · ${flight.phaseLabel} · ${altFormatted} ft (Budiarto Curug)`;
  }
  if (flight.airportTarget === 'PCB') {
    const prefix = flight.aircraftCategory === 'HELICOPTER' ? 'Heli' : 'PCB';
    return `${flight.flightNumber} (${prefix}) ${flight.routeLabel} · ${flight.phaseLabel} · ${altFormatted} ft`;
  }
  if (flight.direction === 'DEPARTURE') {
    return `${flight.flightNumber} CGK → ${flight.airportCode} · ${flight.phaseLabel} · ${altFormatted} ft`;
  }
  if (flight.phase === 'LANDED' || flight.phase === 'FINAL_APPROACH') {
    return `${flight.flightNumber} ${flight.airportCode} → CGK · ${flight.phaseLabel} (ETA ${flight.estimatedTimeWIB} WIB)`;
  }
  return `${flight.flightNumber} ${flight.airportCode} → CGK · ${flight.phaseLabel} · ${altFormatted} ft`;
}

function normalizeCallsign(cs: string): string {
  return cs.replace(/\s+/g, '').trim().toUpperCase();
}

function detectAircraftCategoryFromTrack(
  callsign: string,
  airportTarget: AirportId,
  speedKnots: number,
  altitudeFt: number
): AircraftCategory {
  if (
    callsign.startsWith('HLI') ||
    callsign.startsWith('PKH') ||
    (airportTarget === 'PCB' && speedKnots > 0 && speedKnots <= 135 && altitudeFt <= 3200)
  ) {
    return 'HELICOPTER';
  }
  if (airportTarget === 'BTO' || airportTarget === 'PCB' || speedKnots <= 190) {
    return 'LIGHT_VFR';
  }
  return 'JET';
}

function detectOpenSkyDirection(
  lat: number,
  lng: number,
  headingDeg: number,
  verticalRateFpm: number,
  altitudeFt: number
): {direction: FlightDirection; airportTarget: AirportId; phase: FlightPhase} {
  const distToBto = haversineMeters({lat, lng}, BUDIARTO_AIRPORT_CENTER);
  const distToPcb = haversineMeters({lat, lng}, PONDOK_CABE_AIRPORT_CENTER);
  const distToCgk = haversineMeters({lat, lng}, CGK_RUNWAY_CENTER);

  let airportTarget: AirportId = 'CGK';
  if (distToPcb < 8500 && altitudeFt < 4500 && distToPcb <= distToCgk && distToPcb <= distToBto) {
    airportTarget = 'PCB';
  } else if (distToBto < 8000 && altitudeFt < 4500 && distToBto < distToCgk) {
    airportTarget = 'BTO';
  }

  const target =
    airportTarget === 'PCB'
      ? PONDOK_CABE_AIRPORT_CENTER
      : airportTarget === 'BTO'
        ? BUDIARTO_AIRPORT_CENTER
        : CGK_RUNWAY_CENTER;
  const distToTarget =
    airportTarget === 'PCB' ? distToPcb : airportTarget === 'BTO' ? distToBto : distToCgk;

  const bearingToAirport = computeBearingDeg({lat, lng}, target);
  const angleDiff = Math.abs(((headingDeg - bearingToAirport + 540) % 360) - 180);

  const isDescending = verticalRateFpm < -180 || angleDiff < 70;
  const direction: FlightDirection = isDescending ? 'ARRIVAL' : 'DEPARTURE';

  let phase: FlightPhase = 'DEPARTED';
  if (direction === 'ARRIVAL') {
    if (distToTarget < 2200 || altitudeFt < 400) phase = 'LANDED';
    else if (distToTarget < 16000 && altitudeFt < 4500) phase = 'FINAL_APPROACH';
    else phase = 'CRUISE_APPROACH';
  } else {
    if (distToTarget < 2500 && altitudeFt < 300) phase = 'TAXI';
    else if (distToTarget < 35000 || verticalRateFpm > 300) phase = 'TAKEOFF_CLIMB';
    else phase = 'DEPARTED';
  }

  return {direction, airportTarget, phase};
}

/**
 * Parses OpenSky Network /states/all JSON response inside Banten airspace bbox.
 */
export function parseOpenSkyStatesResponse(rawJson: unknown): OpenSkyAircraftState[] {
  if (!rawJson || typeof rawJson !== 'object') return [];
  const states = (rawJson as {states?: unknown}).states;
  if (!Array.isArray(states)) return [];

  const parsed: OpenSkyAircraftState[] = [];
  for (const row of states) {
    if (!Array.isArray(row) || row.length < 12) continue;
    const icao24 = typeof row[0] === 'string' ? row[0].trim() : '';
    const callsignRaw = typeof row[1] === 'string' ? row[1].trim() : '';
    const originCountry = typeof row[2] === 'string' ? row[2].trim() : 'Indonesia';
    const lastContactSec = typeof row[4] === 'number' ? row[4] : Math.floor(Date.now() / 1000);
    const lng = typeof row[5] === 'number' ? row[5] : null;
    const lat = typeof row[6] === 'number' ? row[6] : null;
    const baroAltMeters = typeof row[7] === 'number' ? row[7] : typeof row[13] === 'number' ? row[13] : 2500;
    const onGround = Boolean(row[8]);
    const velocityMs = typeof row[9] === 'number' ? row[9] : 110;
    const trueTrack = typeof row[10] === 'number' ? row[10] : 0;
    const verticalRateMs = typeof row[11] === 'number' ? row[11] : 0;

    if (lat === null || lng === null || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      continue;
    }

    const callsign = normalizeCallsign(callsignRaw) || icao24.toUpperCase();
    const altitudeFt = onGround ? 0 : Math.max(0, Math.round(baroAltMeters * 3.28084));
    const speedKnots = Math.max(0, Math.round(velocityMs * 1.94384));
    const headingDeg = ((Math.round(trueTrack) % 360) + 360) % 360;
    const verticalRateFpm = Math.round(verticalRateMs * 196.85);

    parsed.push({
      icao24,
      callsign,
      originCountry,
      lat,
      lng,
      altitudeFt,
      onGround,
      speedKnots,
      headingDeg,
      verticalRateFpm,
      lastContactSec,
    });
  }

  return parsed.slice(0, 28);
}

function airlineFromCallsign(cs: string, airportTarget: AirportId): string {
  if (cs.startsWith('GIA')) return 'Garuda Indonesia';
  if (cs.startsWith('LNI')) return 'Lion Air';
  if (cs.startsWith('CTV')) return 'Citilink';
  if (cs.startsWith('BTK')) return 'Batik Air';
  if (cs.startsWith('SJV')) return 'Super Air Jet';
  if (cs.startsWith('PAS')) return airportTarget === 'PCB' ? 'Pelita Air Charter' : 'Pelita Air';
  if (cs.startsWith('AWQ')) return 'Indonesia AirAsia';
  if (cs.startsWith('SIA')) return 'Singapore Airlines';
  if (cs.startsWith('HLI')) return 'Helikopter Operasional PCB';
  if (cs.startsWith('PCB')) return 'Pondok Cabe VFR / Charter';
  if (cs.startsWith('BTO') || cs.startsWith('PK')) {
    return airportTarget === 'PCB' ? 'Penerbangan Umum Pondok Cabe' : 'PPI Budiarto Curug';
  }
  return 'Maskapai Komersial';
}

function formatCallsignFlightNo(cs: string): string {
  const map: Array<[string, string]> = [
    ['GIA', 'GA'],
    ['LNI', 'JT'],
    ['CTV', 'QG'],
    ['BTK', 'ID'],
    ['SJV', 'IU'],
    ['PAS', 'IP'],
    ['AWQ', 'QZ'],
    ['SIA', 'SQ'],
  ];
  for (const [icao, iata] of map) {
    if (cs.startsWith(icao) && cs.length > 3) {
      return `${iata} ${cs.slice(3)}`;
    }
  }
  return cs;
}

/**
 * Computes real-time flight snapshot combining OpenSky live positions (when available)
 * with realistic Banten/CGK/Pondok Cabe (PCB)/Budiarto schedule interpolation & congestion alerts.
 */
export function computeBantenFlightSnapshot(
  nowDate: Date = new Date(),
  syncPayload: BantenFlightSyncPayload | null = null,
  simulationOffsetMinutes = 0
): BantenFlightSnapshot {
  const effectiveWibDate =
    simulationOffsetMinutes !== 0
      ? new Date(nowDate.getTime() + simulationOffsetMinutes * 60_000)
      : nowDate;
  const {secondsOfDay, timeText: hhmmText} = getJakartaWibTimeParts(effectiveWibDate);
  const nowMin = Math.floor(secondsOfDay / 60);

  const scheduleItems: FlightScheduleItem[] = [];
  const simulatedActive: LiveFlightMarker[] = [];

  for (const tpl of FLIGHT_TEMPLATES) {
    const corridor = CORRIDOR_MAP.get(tpl.corridorId) ?? BANTEN_FLIGHT_CORRIDORS[0];
    const interval = tpl.repeatEveryMinutes;

    // Find slot covering nowMin and next upcoming slots within +90 minutes
    const baseCycle = Math.floor((nowMin - tpl.baseMinuteOfDay) / interval);
    for (let offset = -1; offset <= 2; offset++) {
      const cycleIdx = baseCycle + offset;
      const schedStartMin = tpl.baseMinuteOfDay + cycleIdx * interval;
      const delayMin = tpl.delayMinutes ?? 0;
      const estStartMin = schedStartMin + delayMin;
      const durMin = tpl.flightDurationMinutes;
      const startSec = estStartMin * 60;
      const endSec = startSec + durMin * 60;

      // Only collect flights relevant around [-10 min .. +90 min] of current WIB time
      if (endSec < secondsOfDay - 600 || startSec > secondsOfDay + 5400) {
        continue;
      }

      const normStartMin = ((schedStartMin % 1440) + 1440) % 1440;
      const normEstStartMin = ((estStartMin % 1440) + 1440) % 1440;
      const normEtaMin =
        (((tpl.direction === 'ARRIVAL' ? estStartMin + durMin : estStartMin) % 1440) + 1440) %
        1440;
      const schedTimeText = formatSecToHhMm(normStartMin * 60);
      const estTimeText = formatSecToHhMm(
        (tpl.direction === 'ARRIVAL' ? normEtaMin : normEstStartMin) * 60
      );

      const isActive = secondsOfDay >= startSec && secondsOfDay <= endSec;
      const progress = isActive
        ? Math.max(0, Math.min(1, (secondsOfDay - startSec) / (durMin * 60)))
        : secondsOfDay > endSec
          ? 1
          : 0;

      let phase: FlightPhase = 'SCHEDULED';
      if (isActive) {
        phase = classifySchedulePhase(tpl.direction, progress);
      } else if (secondsOfDay > endSec) {
        phase = tpl.direction === 'ARRIVAL' ? 'LANDED' : 'DEPARTED';
      } else if (delayMin > 0) {
        phase = 'DELAYED';
      }

      const instanceId = `${tpl.id}-${cycleIdx}`;
      const item: FlightScheduleItem = {
        id: instanceId,
        flightNumber: tpl.flightNumber,
        callsign: tpl.callsign,
        airline: tpl.airline,
        airportTarget: tpl.airportTarget,
        aircraftCategory: tpl.aircraftCategory,
        direction: tpl.direction,
        airportCode: tpl.airportCode,
        cityName: tpl.cityName,
        routeLabel: tpl.routeLabel,
        terminal: tpl.terminal,
        runway: tpl.runway,
        scheduledTimeWIB: schedTimeText,
        estimatedTimeWIB: estTimeText,
        phase,
        corridorId: tpl.corridorId,
        progress: Number(progress.toFixed(3)),
        speedKnots: tpl.speedKnots,
        isAlertHighlight:
          isActive &&
          (phase === 'FINAL_APPROACH' ||
            phase === 'TAKEOFF_CLIMB' ||
            phase === 'LANDED' ||
            tpl.airportTarget === 'PCB' ||
            tpl.airportTarget === 'BTO'),
      };

      scheduleItems.push(item);

      if (isActive) {
        const pos = interpolateCorridorPosition(corridor, progress);
        const etaSec = Math.max(0, Math.round(endSec - secondsOfDay));
        const marker: LiveFlightMarker = {
          ...item,
          lat: pos.lat,
          lng: pos.lng,
          altitudeFt: pos.altitudeFt,
          headingDeg: pos.headingDeg,
          phaseLabel: formatFlightPhaseLabel(phase, tpl.airportTarget),
          source: 'schedule_sim',
          etaText: tpl.direction === 'ARRIVAL' ? formatEtaText(etaSec) : 'Mengudara',
          tickerText: '',
        };
        marker.tickerText = formatFlightTickerText(marker);
        simulatedActive.push(marker);
      }
    }
  }

  // Merge OpenSky live tracks when available
  const liveByCallsign = new Map<string, LiveFlightMarker>();
  const scheduleByCallsign = new Map<string, LiveFlightMarker>();
  for (const sim of simulatedActive) {
    scheduleByCallsign.set(normalizeCallsign(sim.callsign), sim);
  }

  if (syncPayload && syncPayload.liveAircraft.length > 0) {
    const syncAgeSec = Math.max(
      0,
      Math.min(45, (nowDate.getTime() - new Date(syncPayload.fetchedAtIso).getTime()) / 1000)
    );
    for (const ac of syncPayload.liveAircraft) {
      const normCs = normalizeCallsign(ac.callsign);
      const matchedSim = scheduleByCallsign.get(normCs);
      const {direction, airportTarget: detectedAirport, phase} = detectOpenSkyDirection(
        ac.lat,
        ac.lng,
        ac.headingDeg,
        ac.verticalRateFpm,
        ac.altitudeFt
      );
      const airportTarget = matchedSim?.airportTarget ?? detectedAirport;

      // Gentle dead-reckoning along true track over sync interval
      const speedMps = ac.speedKnots * 0.514444;
      const travelDistMeters = ac.onGround ? 0 : speedMps * syncAgeSec * 0.5;
      const rad = toRadians(ac.headingDeg);
      const dLat = (travelDistMeters * Math.cos(rad)) / 111111;
      const dLng =
        (travelDistMeters * Math.sin(rad)) / (111111 * Math.cos(toRadians(ac.lat)));

      const lat = Math.max(BANTEN_AIRSPACE_BBOX.lamin, Math.min(BANTEN_AIRSPACE_BBOX.lamax, ac.lat + dLat));
      const lng = Math.max(BANTEN_AIRSPACE_BBOX.lomin, Math.min(BANTEN_AIRSPACE_BBOX.lomax, ac.lng + dLng));

      const aircraftCategory =
        matchedSim?.aircraftCategory ??
        detectAircraftCategoryFromTrack(normCs, airportTarget, ac.speedKnots, ac.altitudeFt);
      const flightNumber = matchedSim?.flightNumber ?? formatCallsignFlightNo(normCs);
      const airportCode =
        matchedSim?.airportCode ??
        (airportTarget === 'PCB' ? 'PCB' : airportTarget === 'BTO' ? 'BTO' : 'IDN');
      const routeLabel =
        matchedSim?.routeLabel ??
        (airportTarget === 'PCB'
          ? direction === 'ARRIVAL'
            ? 'Radar Live → PCB (Pondok Cabe)'
            : 'PCB (Pondok Cabe) → Radar Live'
          : airportTarget === 'BTO'
            ? 'Sirkuit BTO Curug (Radar)'
            : direction === 'ARRIVAL'
              ? `${airportCode} → CGK`
              : `CGK → ${airportCode}`);

      const liveItem: LiveFlightMarker = {
        id: `opensky-${ac.icao24}`,
        flightNumber,
        callsign: normCs,
        airline: matchedSim?.airline ?? airlineFromCallsign(normCs, airportTarget),
        airportTarget,
        aircraftCategory,
        direction: matchedSim?.direction ?? direction,
        airportCode,
        cityName: matchedSim?.cityName ?? `${ac.originCountry} (Radar Live)`,
        routeLabel,
        terminal:
          matchedSim?.terminal ??
          (airportTarget === 'PCB'
            ? aircraftCategory === 'HELICOPTER'
              ? 'HELIPAD'
              : 'VIP/VFR'
            : normCs.startsWith('GIA') || normCs.startsWith('CTV')
              ? 'T3'
              : 'T2'),
        runway:
          matchedSim?.runway ??
          (airportTarget === 'PCB'
            ? ac.headingDeg >= 90 && ac.headingDeg <= 270
              ? '18'
              : '36'
            : ac.headingDeg >= 160 && ac.headingDeg <= 340
              ? '25R'
              : '07L'),
        scheduledTimeWIB: matchedSim?.scheduledTimeWIB ?? hhmmText.slice(0, 5),
        estimatedTimeWIB: matchedSim?.estimatedTimeWIB ?? hhmmText.slice(0, 5),
        phase,
        corridorId:
          matchedSim?.corridorId ??
          (airportTarget === 'PCB' ? 'pcb-arr-north-18' : 'arr-west-serang-07l'),
        progress: matchedSim?.progress ?? 0.5,
        speedKnots: ac.speedKnots,
        isAlertHighlight: ac.altitudeFt <= 15000,
        lat,
        lng,
        altitudeFt: ac.altitudeFt,
        headingDeg: ac.headingDeg,
        phaseLabel: formatFlightPhaseLabel(phase, airportTarget),
        source: 'opensky_live',
        originCountry: ac.originCountry,
        verticalRateFpm: ac.verticalRateFpm,
        etaText: (matchedSim?.direction ?? direction) === 'ARRIVAL' ? 'Radar Live' : 'Mengudara',
        tickerText: '',
      };
      liveItem.tickerText = formatFlightTickerText(liveItem);
      liveByCallsign.set(normCs, liveItem);
    }
  }

  // Combine OpenSky tracks + non-duplicated scheduled simulated flights
  const combinedActive: LiveFlightMarker[] = Array.from(liveByCallsign.values());
  for (const sim of simulatedActive) {
    if (!liveByCallsign.has(normalizeCallsign(sim.callsign))) {
      combinedActive.push(sim);
    }
  }

  // Sort scheduleItems chronologically
  scheduleItems.sort((a, b) => a.scheduledTimeWIB.localeCompare(b.scheduledTimeWIB));

  // Terminal & Airport summaries
  const cgkFlights = combinedActive.filter((f) => f.airportTarget === 'CGK');
  const pcbFlights = combinedActive.filter((f) => f.airportTarget === 'PCB');
  const btoFlights = combinedActive.filter((f) => f.airportTarget === 'BTO');

  const cgkNextHourSchedule = scheduleItems.filter(
    (s) => s.airportTarget === 'CGK' && s.phase !== 'DEPARTED'
  );
  const pcbNextHourSchedule = scheduleItems.filter(
    (s) => s.airportTarget === 'PCB' && s.phase !== 'DEPARTED'
  );
  const btoSchedule = scheduleItems.filter((s) => s.airportTarget === 'BTO');

  const arrivalsNextHour = Math.max(
    cgkFlights.filter((f) => f.direction === 'ARRIVAL').length,
    cgkNextHourSchedule.filter((s) => s.direction === 'ARRIVAL').length
  );
  const departuresNextHour = Math.max(
    cgkFlights.filter((f) => f.direction === 'DEPARTURE').length,
    cgkNextHourSchedule.filter((s) => s.direction === 'DEPARTURE').length
  );

  // Determine rush-hour / arrival-wave congestion for CGK & linked road corridors
  const cgkHour = Math.floor(nowMin / 60);
  const isRushWave =
    (cgkHour >= 6 && cgkHour <= 9) ||
    (cgkHour >= 15 && cgkHour <= 20) ||
    arrivalsNextHour >= 7;
  const terminalLoadLevel: AirportTrafficSummary['terminalLoadLevel'] =
    arrivalsNextHour >= 8 || (isRushWave && arrivalsNextHour >= 6)
      ? 'TINGGI'
      : arrivalsNextHour >= 5 || isRushWave
        ? 'PADAT'
        : 'NORMAL';

  const cgkTerminalBreakdown: TerminalLoadBreakdown[] = (['T1', 'T2', 'T3'] as const).map(
    (term) => {
      const termArr = cgkNextHourSchedule.filter(
        (s) => s.terminal === term && s.direction === 'ARRIVAL'
      ).length;
      const termDep = cgkNextHourSchedule.filter(
        (s) => s.terminal === term && s.direction === 'DEPARTURE'
      ).length;
      const total = termArr + termDep;
      const loadLevel: TerminalLoadBreakdown['loadLevel'] =
        total >= 5 || (term === 'T3' && isRushWave)
          ? 'TINGGI'
          : total >= 3
            ? 'PADAT'
            : 'NORMAL';
      return {
        terminal: term,
        arrivalsCount: termArr,
        departuresCount: termDep,
        loadLevel,
      };
    }
  );

  const cgkSummary: AirportTrafficSummary = {
    airportId: 'CGK',
    airportName: 'Bandara Internasional Soekarno-Hatta (CGK)',
    icaoCode: 'CGK / WIII',
    airportType: 'Bandara Internasional Utama',
    locationLabel: 'Benda, Kota Tangerang',
    operationalStatus: 'Aktif - 24 Jam',
    runwayInfo: 'Runway 07L/25R & 07R/25L',
    activeFlightsCount: cgkFlights.length,
    arrivalsNextHour,
    departuresNextHour,
    terminalLoadLevel,
    linkedRoadCorridor: 'Koridor Kota Tangerang – Bandara Soekarno-Hatta & Tol Prof. Dr. Sedyatmo',
  };

  const pcbArrivalsNext = Math.max(
    pcbFlights.filter((f) => f.direction === 'ARRIVAL').length,
    pcbNextHourSchedule.filter((s) => s.direction === 'ARRIVAL').length
  );
  const pcbDeparturesNext = Math.max(
    pcbFlights.filter((f) => f.direction === 'DEPARTURE').length,
    pcbNextHourSchedule.filter((s) => s.direction === 'DEPARTURE').length
  );
  const pondokCabeSummary: AirportTrafficSummary = {
    airportId: 'PCB',
    airportName: 'Bandar Udara Pondok Cabe (PCB / WIHP)',
    icaoCode: 'PCB / WIHP',
    airportType: 'Bandara Umum Khusus / Charter & Helikopter',
    locationLabel: 'Pamulang, Tangerang Selatan',
    operationalStatus: 'Aktif - VFR/Charter',
    runwayInfo: 'Runway 18/36 (Utara–Selatan)',
    activeFlightsCount: pcbFlights.length,
    arrivalsNextHour: pcbArrivalsNext,
    departuresNextHour: pcbDeparturesNext,
    terminalLoadLevel: pcbFlights.length >= 4 ? 'PADAT' : 'NORMAL',
    linkedRoadCorridor:
      'Koridor Pamulang – Ciputat – Jl. RE Martadinata Pondok Cabe & Tol Serpong–Cinere',
  };

  const budiartoSummary: AirportTrafficSummary = {
    airportId: 'BDO',
    airportName: 'Bandara Budiarto Curug (Tangerang)',
    icaoCode: 'BTO / WIRR',
    airportType: 'Bandara Pendidikan Penerbang & Umum',
    locationLabel: 'Curug, Kab. Tangerang',
    operationalStatus: 'Aktif - Latih & VFR',
    runwayInfo: 'Runway 04/22 & 12/30',
    activeFlightsCount: btoFlights.length,
    arrivalsNextHour: btoFlights.length,
    departuresNextHour: btoSchedule.length,
    terminalLoadLevel: btoFlights.length >= 2 ? 'PADAT' : 'NORMAL',
    linkedRoadCorridor: 'Koridor Jalan Raya Serang – Curug / Tol Tangerang–Merak',
  };

  const linkedTollCorridorAlert = {
    corridorName: 'Koridor Kota Tangerang – Bandara Soekarno-Hatta',
    tollName: 'Tol Prof. Dr. Sedyatmo',
    level: terminalLoadLevel,
    reason:
      terminalLoadLevel === 'TINGGI'
        ? `Gelombang kedatangan tinggi (${arrivalsNextHour} kedatangan/jam di T1–T3 CGK) berpotensi memadatkan akses keluar-masuk Tol Prof. Dr. Sedyatmo.`
        : terminalLoadLevel === 'PADAT'
          ? `Aktivitas terminal T1–T3 meningkat (${arrivalsNextHour} kedatangan, ${departuresNextHour} keberangkatan) pada akses Bandara Soetta.`
          : `Arus kedatangan & keberangkatan CGK terkendali (${arrivalsNextHour} kedatangan, ${departuresNextHour} keberangkatan). Pondok Cabe (PCB) ${pcbFlights.length} pergerakan aktif.`,
  };

  return {
    wibTimeText: hhmmText,
    wibSecondsOfDay: secondsOfDay,
    sourceMode:
      syncPayload?.sourceMode === 'opensky_live' && liveByCallsign.size > 0
        ? 'opensky_live'
        : 'schedule_fallback',
    openSkyCount: syncPayload?.openSkyCount ?? 0,
    syncNote:
      syncPayload?.note ??
      'Menggabungkan jadwal penerbangan CGK, Pondok Cabe (PCB/WIHP), & Budiarto Curug (BTO) dengan pantauan udara Banten.',
    activeFlights: combinedActive,
    scheduleItems,
    cgkSummary,
    pondokCabeSummary,
    budiartoSummary,
    cgkTerminalBreakdown,
    linkedTollCorridorAlert,
  };
}
