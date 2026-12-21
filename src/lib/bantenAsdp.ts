import type {AsdpScheduleOverride, AsdpServiceType} from '../types/posko';
import type {LatLngPoint} from './bantenTraffic';
import {formatEtaText, formatSecToHhMm, getJakartaWibTimeParts} from './bantenRailway';
import {
  buildSimulatedBantenNonAsdpVessels,
  clampVesselPositionToSeaWater,
  inferBantenSeaZoneLabel,
  normalizeVesselNameForMatch,
  type AisConnectionState,
  type AisDataSourceMode,
  type AisLiveVesselRecord,
  type BantenMaritimeVessel,
} from './bantenAis';
import {detectAlki1CrossingStatus} from './bantenMaritimeCorridors';

export type AsdpDirection = 'MERAK_TO_BAKAUHENI' | 'BAKAUHENI_TO_MERAK';
export type AsdpVesselStatus = 'SANDAR_MUAT' | 'BERLAYAR' | 'TIBA';

export type AsdpScheduleOverrideMap = Record<string, AsdpScheduleOverride>;

export interface AsdpPierMaster {
  id: string;
  dermagaNumber: number;
  code: string;
  name: string;
  shortLabel: string;
  serviceType: AsdpServiceType;
  port: 'MERAK' | 'BAKAUHENI';
  lat: number;
  lng: number;
}

export interface AsdpScheduleTrip {
  id: string;
  vesselName: string;
  dermagaNumber: number; // 1..7 at Pelabuhan Merak
  serviceType: AsdpServiceType;
  direction: AsdpDirection;
  /** Jam Sandar / Kedatangan di Dermaga (HH:MM WIB) */
  dockingTime: string;
  /** Jam Keberangkatan / ETD (HH:MM WIB) */
  departureTime: string;
  /** Estimasi Tiba / ETA (HH:MM WIB) */
  arrivalTime: string;
  /** Default trip metadata for modal & reset comparison */
  defaultVesselName: string;
  defaultDermagaNumber: number;
  defaultServiceType: AsdpServiceType;
  defaultDockingTime: string;
  defaultDepartureTime: string;
  defaultArrivalTime: string;
  isOverridden?: boolean;
}

export interface ActiveAsdpVessel {
  tripId: string;
  vesselName: string;
  dermagaNumber: number;
  dermagaLabel: string;
  serviceType: AsdpServiceType;
  serviceLabel: string;
  direction: AsdpDirection;
  directionLabel: 'Merak → Bakauheni' | 'Bakauheni → Merak';
  status: AsdpVesselStatus;
  statusLabel: string;
  dockingTime: string;
  departureTime: string;
  arrivalTime: string;
  lat: number;
  lng: number;
  bearingDeg: number;
  progressPercent: number;
  speedKnots: number;
  etaRemainingSec: number;
  etaText: string;
  isOverridden: boolean;
  mmsi?: string;
  aisSynced?: boolean;
  aisDataSource?: 'live_ais' | 'schedule_sim';
  aisNavStatus?: string;
  aisSyncedNote?: string;
}

export interface AsdpAisSyncInput {
  apiKeyConfigured: boolean;
  connectionState: AisConnectionState;
  sourceMode: AisDataSourceMode;
  statusLabel: string;
  lastMessageIso: string | null;
  errorNote: string | null;
  recordsByMmsi: Map<string, AisLiveVesselRecord>;
}

export interface AsdpPredictionSnapshot {
  wibTimeText: string;
  wibSecondsOfDay: number;
  vessels: ActiveAsdpVessel[];
  nonAsdpVessels: BantenMaritimeVessel[];
  totalSeaVesselsCount: number;
  dockingCount: number;
  sailingCount: number;
  arrivedCount: number;
  executiveCount: number;
  regularCount: number;
  aisMode: AisDataSourceMode;
  aisApiKeyConfigured: boolean;
  aisConnectionState: AisConnectionState;
  aisStatusLabel: string;
  aisLastMessageIso: string | null;
  aisErrorNote: string | null;
  aisMatchedAsdpCount: number;
}

export const ASDP_REGULER_DURATION_MIN = 120; // ±2 jam
export const ASDP_EKSEKUTIF_DURATION_MIN = 75; // ±75 menit

/**
 * Pelabuhan Merak Piers (Dermaga 1–7) along the verified mainland shoreline
 * (OpenStreetMap `amenity=ferry_terminal` positions, ordered cleanly from south near
 * Sosoro/Stasiun Merak up to Dermaga 7 north) and Pelabuhan Bakauheni terminals.
 */
export const ASDP_MERAK_PIERS: AsdpPierMaster[] = [
  {
    id: 'merak-d1',
    dermagaNumber: 1,
    code: 'D1',
    name: 'Dermaga 1 Reguler Merak',
    shortLabel: 'Dermaga 1 (Reg)',
    serviceType: 'REGULER',
    port: 'MERAK',
    lat: -5.931127,
    lng: 105.996748,
  },
  {
    id: 'merak-d2',
    dermagaNumber: 2,
    code: 'D2',
    name: 'Dermaga 2 Reguler Merak',
    shortLabel: 'Dermaga 2 (Reg)',
    serviceType: 'REGULER',
    port: 'MERAK',
    lat: -5.930781,
    lng: 105.995549,
  },
  {
    id: 'merak-d3',
    dermagaNumber: 3,
    code: 'D3',
    name: 'Dermaga 3 Reguler Merak',
    shortLabel: 'Dermaga 3 (Reg)',
    serviceType: 'REGULER',
    port: 'MERAK',
    lat: -5.929456,
    lng: 105.993919,
  },
  {
    id: 'merak-d4',
    dermagaNumber: 4,
    code: 'D4',
    name: 'Dermaga 4 Reguler Merak',
    shortLabel: 'Dermaga 4 (Reg)',
    serviceType: 'REGULER',
    port: 'MERAK',
    lat: -5.928516,
    lng: 105.99343,
  },
  {
    id: 'merak-d5',
    dermagaNumber: 5,
    code: 'D5',
    name: 'Dermaga 5 Reguler Merak',
    shortLabel: 'Dermaga 5 (Reg)',
    serviceType: 'REGULER',
    port: 'MERAK',
    lat: -5.926865,
    lng: 105.99395,
  },
  {
    id: 'merak-d6',
    dermagaNumber: 6,
    code: 'D6 EKS',
    name: 'Dermaga 6 Eksekutif (Anjungan Agung / Sosoro)',
    shortLabel: 'Dermaga 6 Eksekutif',
    serviceType: 'EKSEKUTIF',
    port: 'MERAK',
    lat: -5.935283,
    lng: 105.998956,
  },
  {
    id: 'merak-d7',
    dermagaNumber: 7,
    code: 'D7',
    name: 'Dermaga 7 Reguler Merak',
    shortLabel: 'Dermaga 7 (Reg)',
    serviceType: 'REGULER',
    port: 'MERAK',
    lat: -5.924219,
    lng: 105.992836,
  },
];

export const ASDP_BAKAUHENI_HARBOR: AsdpPierMaster[] = [
  {
    id: 'bakauheni-reg',
    dermagaNumber: 1,
    code: 'BAK REG',
    name: 'Pelabuhan Bakauheni (Dermaga Reguler 1–6)',
    shortLabel: 'Bakauheni Reguler',
    serviceType: 'REGULER',
    port: 'BAKAUHENI',
    lat: -5.870703,
    lng: 105.754576,
  },
  {
    id: 'bakauheni-eks',
    dermagaNumber: 6,
    code: 'BAK EKS',
    name: 'Pelabuhan Bakauheni (Dermaga 7 Eksekutif)',
    shortLabel: 'Bakauheni Eksekutif',
    serviceType: 'EKSEKUTIF',
    port: 'BAKAUHENI',
    lat: -5.866342,
    lng: 105.7573,
  },
];

/**
 * Pure open-water fairway corridors across Sunda Strait:
 * - Reguler (D1–D5 & D7) exits NORTH of Pulau Merak Besar and outside the Merak breakwater
 *   (OSM way 542838206: ~-5.92445, 105.98876 to -5.92970, 105.98904).
 * - Eksekutif (D6 EKS / Sosoro) exits SOUTH of Pulau Merak Besar (between P. Merak Besar &
 *   P. Merak Kecil), rounds clear west of the island, and runs a distinct northern fast lane
 *   to Bakauheni Dermaga 7 Eksekutif without converging into a shared mid-strait hub.
 */
const REGULER_FAIRWAY_SEA_POINTS: LatLngPoint[] = [
  {lat: -5.9234, lng: 105.9906}, // Northern basin mouth north of breakwater tip
  {lat: -5.9221, lng: 105.9862}, // Clear NW outside breakwater (-5.92445, 105.98876)
  {lat: -5.9182, lng: 105.9685}, // Selat Sunda eastern reguler channel
  {lat: -5.9085, lng: 105.922},  // Mid-east fairway (north of Pulau Sangiang)
  {lat: -5.899, lng: 105.872},   // Central open strait reguler lane
  {lat: -5.89, lng: 105.825},    // Mid-west fairway
  {lat: -5.881, lng: 105.786},   // Lampung approach reguler fairway
  {lat: -5.8738, lng: 105.764},  // Bakauheni reguler harbor mouth
  {lat: -5.870703, lng: 105.754576}, // Bakauheni Reguler Pier (D3)
];

const EKSEKUTIF_FAIRWAY_SEA_POINTS: LatLngPoint[] = [
  {lat: -5.935283, lng: 105.998956}, // Merak Dermaga 6 Eksekutif (Sosoro / Anjungan Agung)
  {lat: -5.93785, lng: 105.99635},   // Southward channel clear of mainland & Sosoro
  {lat: -5.93945, lng: 105.99425},   // Safe passage between P. Merak Besar & P. Merak Kecil
  {lat: -5.94035, lng: 105.9915},    // Open water south of Pulau Merak Besar
  {lat: -5.94005, lng: 105.9883},    // Clearing SW corner of Pulau Merak Besar
  {lat: -5.9379, lng: 105.9841},     // Rounding clear west of Pulau Merak Besar
  {lat: -5.9318, lng: 105.9788},     // Sweeping NW well west of breakwater
  {lat: -5.9212, lng: 105.9735},     // Fast lane crossing into open Sunda Strait
  {lat: -5.9102, lng: 105.942},      // Northern fast fairway (clear of Reguler)
  {lat: -5.8985, lng: 105.892},      // Mid-strait fast lane (~0.6 km north of Reguler)
  {lat: -5.8878, lng: 105.842},      // Central-west fast lane
  {lat: -5.8765, lng: 105.796},      // Lampung fast approach
  {lat: -5.869, lng: 105.7725},      // Bakauheni outer fast bay approach
  {lat: -5.8672, lng: 105.7632},     // Bakauheni executive approach
  {lat: -5.866342, lng: 105.7573},   // Bakauheni Dermaga 7 Eksekutif
];

/**
 * Individual curved approach/exit lanes per Merak pier that join staggered waypoints along
 * the northern outer channel instead of merging into one sharp hub point.
 * - D1 curves east & south around the inner breakwater (OSM way 716025588), staying >250 m
 *   clear of Dermaga Pulau Merak Besar and the island's eastern shore.
 */
const MERAK_PIER_APPROACH_PATHS: Record<number, LatLngPoint[]> = {
  1: [
    {lat: -5.931127, lng: 105.996748},
    {lat: -5.93285, lng: 105.99758},
    {lat: -5.93368, lng: 105.99705},
    {lat: -5.93385, lng: 105.99605},
    {lat: -5.9329, lng: 105.9949},
    {lat: -5.9304, lng: 105.9936},
    {lat: -5.9284, lng: 105.99165},
    {lat: -5.9255, lng: 105.99055},
    {lat: -5.9234, lng: 105.9906},
  ],
  2: [
    {lat: -5.930781, lng: 105.995549},
    {lat: -5.93162, lng: 105.99562},
    {lat: -5.93192, lng: 105.99492},
    {lat: -5.93095, lng: 105.99365},
    {lat: -5.9281, lng: 105.99135},
    {lat: -5.925, lng: 105.9902},
    {lat: -5.92305, lng: 105.98965},
  ],
  3: [
    {lat: -5.929456, lng: 105.993919},
    {lat: -5.92985, lng: 105.99325},
    {lat: -5.92855, lng: 105.99115},
    {lat: -5.9254, lng: 105.99},
    {lat: -5.92285, lng: 105.98905},
  ],
  4: [
    {lat: -5.928516, lng: 105.99343},
    {lat: -5.92815, lng: 105.9918},
    {lat: -5.9257, lng: 105.99015},
    {lat: -5.9227, lng: 105.98855},
  ],
  5: [
    {lat: -5.926865, lng: 105.99395},
    {lat: -5.9262, lng: 105.99165},
    {lat: -5.9242, lng: 105.98985},
    {lat: -5.9225, lng: 105.98805},
  ],
  6: EKSEKUTIF_FAIRWAY_SEA_POINTS.slice(0, 7),
  7: [
    {lat: -5.924219, lng: 105.992836},
    {lat: -5.92385, lng: 105.99065},
    {lat: -5.9221, lng: 105.9862},
  ],
};

/** Visual polylines shown on the map for Reguler main sea corridor, Dermaga 1–7 spurs, & Eksekutif corridor */
export const ASDP_REGULER_SEA_POLYLINE: LatLngPoint[] = REGULER_FAIRWAY_SEA_POINTS;

export const ASDP_EKSEKUTIF_SEA_POLYLINE: LatLngPoint[] = EKSEKUTIF_FAIRWAY_SEA_POINTS;

export const ASDP_PIER_BRANCH_POLYLINES: Array<{
  dermagaNumber: number;
  serviceType: AsdpServiceType;
  path: LatLngPoint[];
}> = ASDP_MERAK_PIERS.filter((pier) => pier.serviceType !== 'EKSEKUTIF').map((pier) => ({
  dermagaNumber: pier.dermagaNumber,
  serviceType: pier.serviceType,
  path: MERAK_PIER_APPROACH_PATHS[pier.dermagaNumber] ?? [
    {lat: pier.lat, lng: pier.lng},
    REGULER_FAIRWAY_SEA_POINTS[0],
  ],
}));

/** Build full water-only route polyline for a specific Merak pier 1..7 <-> Bakauheni */
export function buildSeaRouteForTrip(
  dermagaNumber: number,
  serviceType: AsdpServiceType,
  direction: AsdpDirection
): LatLngPoint[] {
  const pier =
    ASDP_MERAK_PIERS.find((p) => p.dermagaNumber === dermagaNumber) ?? ASDP_MERAK_PIERS[0];

  let forwardPath: LatLngPoint[];
  if (serviceType === 'EKSEKUTIF' || dermagaNumber === 6) {
    forwardPath = [
      {lat: pier.lat, lng: pier.lng},
      ...EKSEKUTIF_FAIRWAY_SEA_POINTS.slice(1),
    ];
  } else {
    const approach = MERAK_PIER_APPROACH_PATHS[pier.dermagaNumber] ?? [
      {lat: pier.lat, lng: pier.lng},
      REGULER_FAIRWAY_SEA_POINTS[0],
    ];
    forwardPath =
      pier.dermagaNumber === 7
        ? [...approach, ...REGULER_FAIRWAY_SEA_POINTS.slice(2)]
        : [...approach, ...REGULER_FAIRWAY_SEA_POINTS.slice(1)];
  }

  return direction === 'MERAK_TO_BAKAUHENI' ? forwardPath : [...forwardPath].reverse();
}

export function isValidHhMm24(val: string): boolean {
  return /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(val.trim());
}

export function parseHhMmToSec(hhmm: string): number {
  const [hStr, mStr] = hhmm.trim().split(':');
  const h = Number(hStr) || 0;
  const m = Number(mStr) || 0;
  return h * 3600 + m * 60;
}

export function addMinutesToHhMm(hhmm: string, addMinutes: number): string {
  const total = parseHhMmToSec(hhmm) + addMinutes * 60;
  return formatSecToHhMm(total);
}

export function computeDefaultArrivalHhMm(
  departureTime: string,
  serviceType: AsdpServiceType
): string {
  const mins =
    serviceType === 'EKSEKUTIF' ? ASDP_EKSEKUTIF_DURATION_MIN : ASDP_REGULER_DURATION_MIN;
  return addMinutesToHhMm(departureTime, mins);
}

interface RawAsdpTripDef {
  id: string;
  vesselName: string;
  dermagaNumber: number;
  serviceType: AsdpServiceType;
  direction: AsdpDirection;
  dockingTime: string;
  departureTime: string;
  arrivalTime?: string;
}

/**
 * 24-hour ASDP Merak–Bakauheni master timetable covering Dermaga 1–5 & 7 (Reguler ±2 jam)
 * and Dermaga 6 Anjungan Agung (Eksekutif ±75 menit), both Merak -> Bakauheni and return.
 */
const RAW_ASDP_TRIPS: RawAsdpTripDef[] = [
  // === EKSEKUTIF DERMAGA 6 (Anjungan Agung · ±75 menit) — Merak -> Bakauheni ===
  {id: 'asdp-eks-m2b-0030', vesselName: 'KMP Portlink', dermagaNumber: 6, serviceType: 'EKSEKUTIF', direction: 'MERAK_TO_BAKAUHENI', dockingTime: '23:55', departureTime: '00:30'},
  {id: 'asdp-eks-m2b-0230', vesselName: 'KMP Sebuku', dermagaNumber: 6, serviceType: 'EKSEKUTIF', direction: 'MERAK_TO_BAKAUHENI', dockingTime: '01:55', departureTime: '02:30'},
  {id: 'asdp-eks-m2b-0430', vesselName: 'KMP Legundi', dermagaNumber: 6, serviceType: 'EKSEKUTIF', direction: 'MERAK_TO_BAKAUHENI', dockingTime: '03:55', departureTime: '04:30'},
  {id: 'asdp-eks-m2b-0630', vesselName: 'KMP Portlink', dermagaNumber: 6, serviceType: 'EKSEKUTIF', direction: 'MERAK_TO_BAKAUHENI', dockingTime: '05:55', departureTime: '06:30'},
  {id: 'asdp-eks-m2b-0815', vesselName: 'KMP Batuah', dermagaNumber: 6, serviceType: 'EKSEKUTIF', direction: 'MERAK_TO_BAKAUHENI', dockingTime: '07:40', departureTime: '08:15'},
  {id: 'asdp-eks-m2b-1000', vesselName: 'KMP Batumandi', dermagaNumber: 6, serviceType: 'EKSEKUTIF', direction: 'MERAK_TO_BAKAUHENI', dockingTime: '09:25', departureTime: '10:00'},
  {id: 'asdp-eks-m2b-1145', vesselName: 'KMP Portlink', dermagaNumber: 6, serviceType: 'EKSEKUTIF', direction: 'MERAK_TO_BAKAUHENI', dockingTime: '11:10', departureTime: '11:45'},
  {id: 'asdp-eks-m2b-1330', vesselName: 'KMP Sebuku', dermagaNumber: 6, serviceType: 'EKSEKUTIF', direction: 'MERAK_TO_BAKAUHENI', dockingTime: '12:55', departureTime: '13:30'},
  {id: 'asdp-eks-m2b-1515', vesselName: 'KMP Legundi', dermagaNumber: 6, serviceType: 'EKSEKUTIF', direction: 'MERAK_TO_BAKAUHENI', dockingTime: '14:40', departureTime: '15:15'},
  {id: 'asdp-eks-m2b-1700', vesselName: 'KMP Portlink', dermagaNumber: 6, serviceType: 'EKSEKUTIF', direction: 'MERAK_TO_BAKAUHENI', dockingTime: '16:25', departureTime: '17:00'},
  {id: 'asdp-eks-m2b-1845', vesselName: 'KMP Batumandi', dermagaNumber: 6, serviceType: 'EKSEKUTIF', direction: 'MERAK_TO_BAKAUHENI', dockingTime: '18:10', departureTime: '18:45'},
  {id: 'asdp-eks-m2b-2030', vesselName: 'KMP Sebuku', dermagaNumber: 6, serviceType: 'EKSEKUTIF', direction: 'MERAK_TO_BAKAUHENI', dockingTime: '19:55', departureTime: '20:30'},
  {id: 'asdp-eks-m2b-2215', vesselName: 'KMP Legundi', dermagaNumber: 6, serviceType: 'EKSEKUTIF', direction: 'MERAK_TO_BAKAUHENI', dockingTime: '21:40', departureTime: '22:15'},

  // === EKSEKUTIF DERMAGA 6 — Bakauheni -> Merak ===
  {id: 'asdp-eks-b2m-0115', vesselName: 'KMP Batumandi', dermagaNumber: 6, serviceType: 'EKSEKUTIF', direction: 'BAKAUHENI_TO_MERAK', dockingTime: '00:40', departureTime: '01:15'},
  {id: 'asdp-eks-b2m-0345', vesselName: 'KMP Portlink', dermagaNumber: 6, serviceType: 'EKSEKUTIF', direction: 'BAKAUHENI_TO_MERAK', dockingTime: '03:10', departureTime: '03:45'},
  {id: 'asdp-eks-b2m-0700', vesselName: 'KMP Sebuku', dermagaNumber: 6, serviceType: 'EKSEKUTIF', direction: 'BAKAUHENI_TO_MERAK', dockingTime: '06:25', departureTime: '07:00'},
  {id: 'asdp-eks-b2m-0930', vesselName: 'KMP Legundi', dermagaNumber: 6, serviceType: 'EKSEKUTIF', direction: 'BAKAUHENI_TO_MERAK', dockingTime: '08:55', departureTime: '09:30'},
  {id: 'asdp-eks-b2m-1215', vesselName: 'KMP Batuah', dermagaNumber: 6, serviceType: 'EKSEKUTIF', direction: 'BAKAUHENI_TO_MERAK', dockingTime: '11:40', departureTime: '12:15'},
  {id: 'asdp-eks-b2m-1445', vesselName: 'KMP Portlink', dermagaNumber: 6, serviceType: 'EKSEKUTIF', direction: 'BAKAUHENI_TO_MERAK', dockingTime: '14:10', departureTime: '14:45'},
  {id: 'asdp-eks-b2m-1730', vesselName: 'KMP Sebuku', dermagaNumber: 6, serviceType: 'EKSEKUTIF', direction: 'BAKAUHENI_TO_MERAK', dockingTime: '16:55', departureTime: '17:30'},
  {id: 'asdp-eks-b2m-2000', vesselName: 'KMP Legundi', dermagaNumber: 6, serviceType: 'EKSEKUTIF', direction: 'BAKAUHENI_TO_MERAK', dockingTime: '19:25', departureTime: '20:00'},
  {id: 'asdp-eks-b2m-2245', vesselName: 'KMP Batumandi', dermagaNumber: 6, serviceType: 'EKSEKUTIF', direction: 'BAKAUHENI_TO_MERAK', dockingTime: '22:10', departureTime: '22:45'},

  // === REGULER DERMAGA 1–5 & 7 (±2 jam / 120 menit) — Merak -> Bakauheni ===
  {id: 'asdp-reg-d1-0015', vesselName: 'KMP Jatra III', dermagaNumber: 1, serviceType: 'REGULER', direction: 'MERAK_TO_BAKAUHENI', dockingTime: '23:35', departureTime: '00:15'},
  {id: 'asdp-reg-d2-0120', vesselName: 'KMP Raputra Jaya 888', dermagaNumber: 2, serviceType: 'REGULER', direction: 'MERAK_TO_BAKAUHENI', dockingTime: '00:40', departureTime: '01:20'},
  {id: 'asdp-reg-d3-0225', vesselName: 'KMP Windu Karsa Pratama', dermagaNumber: 3, serviceType: 'REGULER', direction: 'MERAK_TO_BAKAUHENI', dockingTime: '01:45', departureTime: '02:25'},
  {id: 'asdp-reg-d4-0330', vesselName: 'KMP Kirana IX', dermagaNumber: 4, serviceType: 'REGULER', direction: 'MERAK_TO_BAKAUHENI', dockingTime: '02:50', departureTime: '03:30'},
  {id: 'asdp-reg-d5-0445', vesselName: 'KMP Mutiara Persada I', dermagaNumber: 5, serviceType: 'REGULER', direction: 'MERAK_TO_BAKAUHENI', dockingTime: '04:05', departureTime: '04:45'},
  {id: 'asdp-reg-d7-0550', vesselName: 'KMP Dorothy', dermagaNumber: 7, serviceType: 'REGULER', direction: 'MERAK_TO_BAKAUHENI', dockingTime: '05:10', departureTime: '05:50'},
  {id: 'asdp-reg-d1-0645', vesselName: 'KMP Titian Nusantara', dermagaNumber: 1, serviceType: 'REGULER', direction: 'MERAK_TO_BAKAUHENI', dockingTime: '06:05', departureTime: '06:45'},
  {id: 'asdp-reg-d2-0750', vesselName: 'KMP Jatra II', dermagaNumber: 2, serviceType: 'REGULER', direction: 'MERAK_TO_BAKAUHENI', dockingTime: '07:10', departureTime: '07:50'},
  {id: 'asdp-reg-d3-0855', vesselName: 'KMP Salvino', dermagaNumber: 3, serviceType: 'REGULER', direction: 'MERAK_TO_BAKAUHENI', dockingTime: '08:15', departureTime: '08:55'},
  {id: 'asdp-reg-d4-0950', vesselName: 'KMP Trans Jawa 9', dermagaNumber: 4, serviceType: 'REGULER', direction: 'MERAK_TO_BAKAUHENI', dockingTime: '09:10', departureTime: '09:50'},
  {id: 'asdp-reg-d5-1055', vesselName: 'KMP Nusa Bahagia', dermagaNumber: 5, serviceType: 'REGULER', direction: 'MERAK_TO_BAKAUHENI', dockingTime: '10:15', departureTime: '10:55'},
  {id: 'asdp-reg-d7-1155', vesselName: 'KMP Eirene', dermagaNumber: 7, serviceType: 'REGULER', direction: 'MERAK_TO_BAKAUHENI', dockingTime: '11:15', departureTime: '11:55'},
  {id: 'asdp-reg-d1-1255', vesselName: 'KMP Jatra III', dermagaNumber: 1, serviceType: 'REGULER', direction: 'MERAK_TO_BAKAUHENI', dockingTime: '12:15', departureTime: '12:55'},
  {id: 'asdp-reg-d2-1355', vesselName: 'KMP Raputra Jaya 888', dermagaNumber: 2, serviceType: 'REGULER', direction: 'MERAK_TO_BAKAUHENI', dockingTime: '13:15', departureTime: '13:55'},
  {id: 'asdp-reg-d3-1455', vesselName: 'KMP Windu Karsa Dwitya', dermagaNumber: 3, serviceType: 'REGULER', direction: 'MERAK_TO_BAKAUHENI', dockingTime: '14:15', departureTime: '14:55'},
  {id: 'asdp-reg-d4-1555', vesselName: 'KMP Kirana IX', dermagaNumber: 4, serviceType: 'REGULER', direction: 'MERAK_TO_BAKAUHENI', dockingTime: '15:15', departureTime: '15:55'},
  {id: 'asdp-reg-d5-1655', vesselName: 'KMP Mutiara Persada I', dermagaNumber: 5, serviceType: 'REGULER', direction: 'MERAK_TO_BAKAUHENI', dockingTime: '16:15', departureTime: '16:55'},
  {id: 'asdp-reg-d7-1755', vesselName: 'KMP Dorothy', dermagaNumber: 7, serviceType: 'REGULER', direction: 'MERAK_TO_BAKAUHENI', dockingTime: '17:15', departureTime: '17:55'},
  {id: 'asdp-reg-d1-1900', vesselName: 'KMP Titian Nusantara', dermagaNumber: 1, serviceType: 'REGULER', direction: 'MERAK_TO_BAKAUHENI', dockingTime: '18:20', departureTime: '19:00'},
  {id: 'asdp-reg-d2-2005', vesselName: 'KMP Jatra II', dermagaNumber: 2, serviceType: 'REGULER', direction: 'MERAK_TO_BAKAUHENI', dockingTime: '19:25', departureTime: '20:05'},
  {id: 'asdp-reg-d3-2110', vesselName: 'KMP Salvino', dermagaNumber: 3, serviceType: 'REGULER', direction: 'MERAK_TO_BAKAUHENI', dockingTime: '20:30', departureTime: '21:10'},
  {id: 'asdp-reg-d4-2215', vesselName: 'KMP Trans Jawa 9', dermagaNumber: 4, serviceType: 'REGULER', direction: 'MERAK_TO_BAKAUHENI', dockingTime: '21:35', departureTime: '22:15'},
  {id: 'asdp-reg-d5-2320', vesselName: 'KMP Nusa Bahagia', dermagaNumber: 5, serviceType: 'REGULER', direction: 'MERAK_TO_BAKAUHENI', dockingTime: '22:40', departureTime: '23:20'},

  // === REGULER — Bakauheni -> Merak ===
  {id: 'asdp-reg-b2m-0100', vesselName: 'KMP Titian Murni', dermagaNumber: 1, serviceType: 'REGULER', direction: 'BAKAUHENI_TO_MERAK', dockingTime: '00:20', departureTime: '01:00'},
  {id: 'asdp-reg-b2m-0315', vesselName: 'KMP Royce I', dermagaNumber: 2, serviceType: 'REGULER', direction: 'BAKAUHENI_TO_MERAK', dockingTime: '02:35', departureTime: '03:15'},
  {id: 'asdp-reg-b2m-0530', vesselName: 'KMP Jatra III', dermagaNumber: 3, serviceType: 'REGULER', direction: 'BAKAUHENI_TO_MERAK', dockingTime: '04:50', departureTime: '05:30'},
  {id: 'asdp-reg-b2m-0730', vesselName: 'KMP Raputra Jaya 2', dermagaNumber: 4, serviceType: 'REGULER', direction: 'BAKAUHENI_TO_MERAK', dockingTime: '06:50', departureTime: '07:30'},
  {id: 'asdp-reg-b2m-0930', vesselName: 'KMP Kirana II', dermagaNumber: 5, serviceType: 'REGULER', direction: 'BAKAUHENI_TO_MERAK', dockingTime: '08:50', departureTime: '09:30'},
  {id: 'asdp-reg-b2m-1130', vesselName: 'KMP Mutiara Barat', dermagaNumber: 7, serviceType: 'REGULER', direction: 'BAKAUHENI_TO_MERAK', dockingTime: '10:50', departureTime: '11:30'},
  {id: 'asdp-reg-b2m-1330', vesselName: 'KMP Titian Murni', dermagaNumber: 1, serviceType: 'REGULER', direction: 'BAKAUHENI_TO_MERAK', dockingTime: '12:50', departureTime: '13:30'},
  {id: 'asdp-reg-b2m-1530', vesselName: 'KMP Royce I', dermagaNumber: 2, serviceType: 'REGULER', direction: 'BAKAUHENI_TO_MERAK', dockingTime: '14:50', departureTime: '15:30'},
  {id: 'asdp-reg-b2m-1730', vesselName: 'KMP Raputra Jaya 2', dermagaNumber: 3, serviceType: 'REGULER', direction: 'BAKAUHENI_TO_MERAK', dockingTime: '16:50', departureTime: '17:30'},
  {id: 'asdp-reg-b2m-1930', vesselName: 'KMP Kirana II', dermagaNumber: 4, serviceType: 'REGULER', direction: 'BAKAUHENI_TO_MERAK', dockingTime: '18:50', departureTime: '19:30'},
  {id: 'asdp-reg-b2m-2130', vesselName: 'KMP Mutiara Barat', dermagaNumber: 5, serviceType: 'REGULER', direction: 'BAKAUHENI_TO_MERAK', dockingTime: '20:50', departureTime: '21:30'},
  {id: 'asdp-reg-b2m-2330', vesselName: 'KMP Eirene', dermagaNumber: 7, serviceType: 'REGULER', direction: 'BAKAUHENI_TO_MERAK', dockingTime: '22:50', departureTime: '23:30'},
];

export const ASDP_MASTER_TRIPS: AsdpScheduleTrip[] = RAW_ASDP_TRIPS.map((t) => {
  const defaultArrival = t.arrivalTime ?? computeDefaultArrivalHhMm(t.departureTime, t.serviceType);
  return {
    id: t.id,
    vesselName: t.vesselName,
    dermagaNumber: t.dermagaNumber,
    serviceType: t.serviceType,
    direction: t.direction,
    dockingTime: t.dockingTime,
    departureTime: t.departureTime,
    arrivalTime: defaultArrival,
    defaultVesselName: t.vesselName,
    defaultDermagaNumber: t.dermagaNumber,
    defaultServiceType: t.serviceType,
    defaultDockingTime: t.dockingTime,
    defaultDepartureTime: t.departureTime,
    defaultArrivalTime: defaultArrival,
    isOverridden: false,
  };
});

export function getResolvedAsdpTrips(
  scheduleOverrides?: AsdpScheduleOverrideMap | null
): AsdpScheduleTrip[] {
  if (!scheduleOverrides || Object.keys(scheduleOverrides).length === 0) {
    return ASDP_MASTER_TRIPS;
  }
  return ASDP_MASTER_TRIPS.map((trip) => {
    const ov = scheduleOverrides[trip.id];
    if (!ov || ov.isActive === false) {
      return trip;
    }
    const nextService: AsdpServiceType =
      ov.serviceType === 'EKSEKUTIF' || ov.serviceType === 'REGULER'
        ? ov.serviceType
        : trip.serviceType;
    const nextDermaga =
      Number.isInteger(ov.dermagaNumber) && ov.dermagaNumber >= 1 && ov.dermagaNumber <= 7
        ? ov.dermagaNumber
        : trip.dermagaNumber;
    const nextVessel =
      typeof ov.vesselName === 'string' && ov.vesselName.trim().length >= 3
        ? ov.vesselName.trim()
        : trip.vesselName;
    const nextDocking = isValidHhMm24(ov.dockingTime) ? ov.dockingTime.trim() : trip.dockingTime;
    const nextDep = isValidHhMm24(ov.departureTime) ? ov.departureTime.trim() : trip.departureTime;
    const nextArr = isValidHhMm24(ov.arrivalTime)
      ? ov.arrivalTime.trim()
      : computeDefaultArrivalHhMm(nextDep, nextService);

    return {
      ...trip,
      vesselName: nextVessel,
      dermagaNumber: nextDermaga,
      serviceType: nextService,
      dockingTime: nextDocking,
      departureTime: nextDep,
      arrivalTime: nextArr,
      isOverridden: true,
    };
  });
}

function haversineMeters(a: LatLngPoint, b: LatLngPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function computeBearingDeg(from: LatLngPoint, to: LatLngPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const lat1 = toRad(from.lat);
  const lat2 = toRad(to.lat);
  const dLng = toRad(to.lng - from.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

function interpolateSeaPolyline(
  path: LatLngPoint[],
  ratio: number
): {lat: number; lng: number; bearingDeg: number} {
  if (path.length === 0) return {lat: -5.905, lng: 105.875, bearingDeg: 280};
  if (path.length === 1) return {lat: path[0].lat, lng: path[0].lng, bearingDeg: 280};

  const clamped = Math.max(0, Math.min(1, ratio));
  const segLengths: number[] = [];
  let total = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const len = haversineMeters(path[i], path[i + 1]);
    segLengths.push(len);
    total += len;
  }
  if (total <= 1) {
    return {lat: path[0].lat, lng: path[0].lng, bearingDeg: 280};
  }

  const targetDist = clamped * total;
  let acc = 0;
  for (let i = 0; i < segLengths.length; i++) {
    const len = segLengths[i];
    if (acc + len >= targetDist || i === segLengths.length - 1) {
      const localRatio = len > 0 ? Math.max(0, Math.min(1, (targetDist - acc) / len)) : 0;
      const p1 = path[i];
      const p2 = path[i + 1];
      const safe = clampVesselPositionToSeaWater(
        p1.lat + (p2.lat - p1.lat) * localRatio,
        p1.lng + (p2.lng - p1.lng) * localRatio,
        'merak-asdp'
      );
      return {
        lat: safe.lat,
        lng: safe.lng,
        bearingDeg: computeBearingDeg(p1, p2),
      };
    }
    acc += len;
  }

  const last = path[path.length - 1];
  const prev = path[path.length - 2];
  const safeLast = clampVesselPositionToSeaWater(last.lat, last.lng, 'merak-asdp');
  return {
    lat: safeLast.lat,
    lng: safeLast.lng,
    bearingDeg: computeBearingDeg(prev, last),
  };
}

/**
 * Unwraps (dockingSec, departureSec, arrivalSec) onto a monotonic timeline,
 * supporting midnight rollovers (e.g. docking 23:35 -> dep 00:15 -> arr 02:15).
 */
function unwrapTripTimeline(
  dockingTime: string,
  departureTime: string,
  arrivalTime: string,
  serviceType: AsdpServiceType
): {dockingSec: number; departureSec: number; arrivalSec: number} {
  const dockRaw = parseHhMmToSec(dockingTime);
  const depRaw = parseHhMmToSec(departureTime);
  const arrRaw = parseHhMmToSec(arrivalTime);

  const departureSec = depRaw;
  let dockingSec = dockRaw;
  if (dockingSec > departureSec) {
    dockingSec -= 86400;
  }

  let arrivalSec = arrRaw;
  if (arrivalSec <= departureSec) {
    arrivalSec += 86400;
  }

  // Fallback guard if custom arrival equals departure
  if (arrivalSec <= departureSec) {
    arrivalSec =
      departureSec +
      (serviceType === 'EKSEKUTIF' ? ASDP_EKSEKUTIF_DURATION_MIN : ASDP_REGULER_DURATION_MIN) * 60;
  }

  return {dockingSec, departureSec, arrivalSec};
}

const POST_ARRIVAL_DISPLAY_SEC = 18 * 60; // Show "Tiba" at pier for 18 minutes

function findNearestPier(
  lat: number,
  lng: number,
  piers: AsdpPierMaster[]
): {pier: AsdpPierMaster; distanceMeters: number} {
  let bestPier = piers[0];
  let bestDist = Infinity;
  for (const pier of piers) {
    const dist = haversineMeters({lat, lng}, {lat: pier.lat, lng: pier.lng});
    if (dist < bestDist) {
      bestDist = dist;
      bestPier = pier;
    }
  }
  return {pier: bestPier, distanceMeters: bestDist};
}

function circularSecDistance(secA: number, secB: number): number {
  const diff = Math.abs((((secA - secB) % 86400) + 86400) % 86400);
  return Math.min(diff, 86400 - diff);
}

function buildActiveVesselFromTrip(
  trip: AsdpScheduleTrip,
  wibSecondsOfDay: number
): ActiveAsdpVessel {
  const {departureSec, arrivalSec} = unwrapTripTimeline(
    trip.dockingTime,
    trip.departureTime,
    trip.arrivalTime,
    trip.serviceType
  );
  const seaRoute = buildSeaRouteForTrip(trip.dermagaNumber, trip.serviceType, trip.direction);
  const serviceLabel =
    trip.serviceType === 'EKSEKUTIF'
      ? 'Eksekutif Dermaga 6 (±75 mnt)'
      : 'Reguler (±2 jam)';
  const directionLabel =
    trip.direction === 'MERAK_TO_BAKAUHENI' ? 'Merak → Bakauheni' : 'Bakauheni → Merak';
  const dermagaLabel =
    trip.serviceType === 'EKSEKUTIF' || trip.dermagaNumber === 6
      ? 'Dermaga 6 Eksekutif'
      : `Dermaga ${trip.dermagaNumber} Reguler`;

  let candidateNow = wibSecondsOfDay;
  if (candidateNow < departureSec - 3600) {
    candidateNow += 86400;
  }

  if (candidateNow < departureSec) {
    const pos = interpolateSeaPolyline(seaRoute, 0.01);
    const waitSec = Math.max(1, departureSec - candidateNow);
    return {
      tripId: trip.id,
      vesselName: trip.vesselName,
      dermagaNumber: trip.dermagaNumber,
      dermagaLabel,
      serviceType: trip.serviceType,
      serviceLabel,
      direction: trip.direction,
      directionLabel,
      status: 'SANDAR_MUAT',
      statusLabel:
        trip.direction === 'MERAK_TO_BAKAUHENI'
          ? 'Sandar/Muat di Merak'
          : 'Sandar/Muat di Bakauheni',
      dockingTime: trip.dockingTime,
      departureTime: trip.departureTime,
      arrivalTime: trip.arrivalTime,
      lat: pos.lat,
      lng: pos.lng,
      bearingDeg: pos.bearingDeg,
      progressPercent: 0,
      speedKnots: 0,
      etaRemainingSec: Math.max(1, arrivalSec - candidateNow),
      etaText: `Berangkat ${formatEtaText(waitSec)}`,
      isOverridden: Boolean(trip.isOverridden),
      aisDataSource: 'schedule_sim',
    };
  }

  const pos = interpolateSeaPolyline(seaRoute, 0.5);
  return {
    tripId: trip.id,
    vesselName: trip.vesselName,
    dermagaNumber: trip.dermagaNumber,
    dermagaLabel,
    serviceType: trip.serviceType,
    serviceLabel,
    direction: trip.direction,
    directionLabel,
    status: 'BERLAYAR',
    statusLabel: 'Berlayar',
    dockingTime: trip.dockingTime,
    departureTime: trip.departureTime,
    arrivalTime: trip.arrivalTime,
    lat: pos.lat,
    lng: pos.lng,
    bearingDeg: pos.bearingDeg,
    progressPercent: 50,
    speedKnots: trip.serviceType === 'EKSEKUTIF' ? 19.2 : 13.4,
    etaRemainingSec: 1800,
    etaText: 'ETA ±30 mnt',
    isOverridden: Boolean(trip.isOverridden),
    aisDataSource: 'schedule_sim',
  };
}

function applyAisTelemetryToAsdpVessel(
  base: ActiveAsdpVessel,
  ais: AisLiveVesselRecord,
  wibSecondsOfDay: number
): ActiveAsdpVessel {
  const nearestMerak = findNearestPier(ais.lat, ais.lng, ASDP_MERAK_PIERS);
  const nearestBak = findNearestPier(ais.lat, ais.lng, ASDP_BAKAUHENI_HARBOR);

  // Infer crossing direction from heading when actively moving in Selat Sunda
  let direction: AsdpDirection = base.direction;
  if (ais.speedKnots >= 1.5 && nearestMerak.distanceMeters > 450 && nearestBak.distanceMeters > 450) {
    if (ais.headingDeg >= 200 && ais.headingDeg <= 345) {
      direction = 'MERAK_TO_BAKAUHENI';
    } else if (ais.headingDeg >= 20 && ais.headingDeg <= 165) {
      direction = 'BAKAUHENI_TO_MERAK';
    }
  }

  const directionLabel =
    direction === 'MERAK_TO_BAKAUHENI' ? 'Merak → Bakauheni' : 'Bakauheni → Merak';
  const originDist =
    direction === 'MERAK_TO_BAKAUHENI' ? nearestMerak.distanceMeters : nearestBak.distanceMeters;
  const destDist =
    direction === 'MERAK_TO_BAKAUHENI' ? nearestBak.distanceMeters : nearestMerak.distanceMeters;
  const effectivePier =
    nearestMerak.distanceMeters < 400 ? nearestMerak.pier.dermagaNumber : base.dermagaNumber;
  const dermagaLabel =
    base.serviceType === 'EKSEKUTIF' || effectivePier === 6
      ? 'Dermaga 6 Eksekutif'
      : `Dermaga ${effectivePier} Reguler`;

  let status: AsdpVesselStatus = base.status;
  let statusLabel = base.statusLabel;
  let progressPercent = base.progressPercent;
  let etaRemainingSec = base.etaRemainingSec;
  let etaText = base.etaText;
  let arrivalTime = base.arrivalTime;

  if (originDist < 300 && ais.speedKnots < 0.5) {
    status = 'SANDAR_MUAT';
    statusLabel = 'Sandar / Muat';
    progressPercent = 0;
    etaText =
      direction === 'MERAK_TO_BAKAUHENI'
        ? `Sandar D${effectivePier} Merak (AIS)`
        : 'Sandar di Bakauheni (AIS)';
  } else if (
    destDist < 300 ||
    (destDist < 1200 && ais.speedKnots < 8.5)
  ) {
    status = 'TIBA';
    statusLabel = 'Tiba / Proses Sandar';
    progressPercent = 100;
    etaRemainingSec = 0;
    arrivalTime = formatSecToHhMm(wibSecondsOfDay);
    etaText =
      direction === 'MERAK_TO_BAKAUHENI'
        ? 'Tiba / Sandar Bakauheni (AIS)'
        : `Tiba / Sandar D${effectivePier} Merak (AIS)`;
  } else if (ais.speedKnots >= 1.0) {
    status = 'BERLAYAR';
    statusLabel = 'Berlayar';
    const ratio = Math.max(0.02, Math.min(0.98, originDist / Math.max(1, originDist + destDist)));
    progressPercent = Math.round(ratio * 100);
    const speedMps = Math.max(0.5144, ais.speedKnots * 0.514444);
    etaRemainingSec = Math.max(60, Math.round(destDist / speedMps));
    arrivalTime = formatSecToHhMm(wibSecondsOfDay + etaRemainingSec);
    etaText = `ETA ${formatEtaText(etaRemainingSec)} (AIS)`;
  }

  const safeAisPos = clampVesselPositionToSeaWater(ais.lat, ais.lng, 'merak-asdp');
  return {
    ...base,
    dermagaNumber: effectivePier,
    dermagaLabel,
    direction,
    directionLabel,
    status,
    statusLabel,
    arrivalTime,
    lat: safeAisPos.lat,
    lng: safeAisPos.lng,
    bearingDeg: ais.headingDeg,
    progressPercent,
    speedKnots: ais.speedKnots,
    etaRemainingSec,
    etaText,
    mmsi: ais.mmsi,
    aisSynced: true,
    aisDataSource: 'live_ais',
    aisNavStatus: ais.navStatusLabel,
    aisSyncedNote: `Tersinkronisasi Live AIS (${ais.speedKnots.toFixed(1)} kt · Haluan ${ais.headingDeg}°)`,
  };
}

export function computeBantenAsdpSnapshot(
  now: Date = new Date(),
  simulationOffsetMinutes = 0,
  scheduleOverrides?: AsdpScheduleOverrideMap | null,
  aisSync?: AsdpAisSyncInput | null
): AsdpPredictionSnapshot {
  const wib = getJakartaWibTimeParts(now);
  const rawSec = wib.secondsOfDay + simulationOffsetMinutes * 60;
  const wibSecondsOfDay = ((Math.round(rawSec) % 86400) + 86400) % 86400;
  const wibTimeText = `${formatSecToHhMm(wibSecondsOfDay)}:${String(wibSecondsOfDay % 60).padStart(2, '0')} WIB`;

  const resolvedTrips = getResolvedAsdpTrips(scheduleOverrides);
  const vessels: ActiveAsdpVessel[] = [];

  for (const trip of resolvedTrips) {
    const {dockingSec, departureSec, arrivalSec} = unwrapTripTimeline(
      trip.dockingTime,
      trip.departureTime,
      trip.arrivalTime,
      trip.serviceType
    );
    const arrivedCutoffSec = arrivalSec + POST_ARRIVAL_DISPLAY_SEC;

    // Test both today's window and previous-day rollover window (+86400)
    const candidateNow =
      wibSecondsOfDay >= dockingSec && wibSecondsOfDay <= arrivedCutoffSec
        ? wibSecondsOfDay
        : wibSecondsOfDay + 86400 >= dockingSec && wibSecondsOfDay + 86400 <= arrivedCutoffSec
          ? wibSecondsOfDay + 86400
          : wibSecondsOfDay - 86400 >= dockingSec && wibSecondsOfDay - 86400 <= arrivedCutoffSec
            ? wibSecondsOfDay - 86400
            : null;

    if (candidateNow === null) {
      continue;
    }

    const seaRoute = buildSeaRouteForTrip(trip.dermagaNumber, trip.serviceType, trip.direction);
    const serviceLabel =
      trip.serviceType === 'EKSEKUTIF'
        ? 'Eksekutif Dermaga 6 (±75 mnt)'
        : 'Reguler (±2 jam)';
    const directionLabel =
      trip.direction === 'MERAK_TO_BAKAUHENI' ? 'Merak → Bakauheni' : 'Bakauheni → Merak';
    const dermagaLabel =
      trip.serviceType === 'EKSEKUTIF' || trip.dermagaNumber === 6
        ? 'Dermaga 6 Eksekutif'
        : `Dermaga ${trip.dermagaNumber} Reguler`;

    if (candidateNow < departureSec) {
      // SANDAR / MUAT at origin pier
      const pos = interpolateSeaPolyline(seaRoute, 0.01);
      const waitSec = Math.max(1, departureSec - candidateNow);
      const statusLabel =
        trip.direction === 'MERAK_TO_BAKAUHENI'
          ? 'Sandar/Muat di Merak'
          : 'Sandar/Muat di Bakauheni';

      vessels.push({
        tripId: trip.id,
        vesselName: trip.vesselName,
        dermagaNumber: trip.dermagaNumber,
        dermagaLabel,
        serviceType: trip.serviceType,
        serviceLabel,
        direction: trip.direction,
        directionLabel,
        status: 'SANDAR_MUAT',
        statusLabel,
        dockingTime: trip.dockingTime,
        departureTime: trip.departureTime,
        arrivalTime: trip.arrivalTime,
        lat: pos.lat,
        lng: pos.lng,
        bearingDeg: pos.bearingDeg,
        progressPercent: 0,
        speedKnots: 0,
        etaRemainingSec: Math.max(1, arrivalSec - candidateNow),
        etaText: `Berangkat ${formatEtaText(waitSec)}`,
        isOverridden: Boolean(trip.isOverridden),
        aisDataSource: 'schedule_sim',
      });
    } else if (candidateNow < arrivalSec) {
      // BERLAYAR across Selat Sunda
      const totalSailSec = Math.max(60, arrivalSec - departureSec);
      const elapsedSec = candidateNow - departureSec;
      const ratio = Math.max(0.01, Math.min(0.99, elapsedSec / totalSailSec));
      const pos = interpolateSeaPolyline(seaRoute, ratio);
      const etaRemainingSec = Math.max(1, arrivalSec - candidateNow);
      const speedKnots = trip.serviceType === 'EKSEKUTIF' ? 19.2 : 13.4;

      vessels.push({
        tripId: trip.id,
        vesselName: trip.vesselName,
        dermagaNumber: trip.dermagaNumber,
        dermagaLabel,
        serviceType: trip.serviceType,
        serviceLabel,
        direction: trip.direction,
        directionLabel,
        status: 'BERLAYAR',
        statusLabel: 'Berlayar',
        dockingTime: trip.dockingTime,
        departureTime: trip.departureTime,
        arrivalTime: trip.arrivalTime,
        lat: pos.lat,
        lng: pos.lng,
        bearingDeg: pos.bearingDeg,
        progressPercent: Math.round(ratio * 100),
        speedKnots,
        etaRemainingSec,
        etaText: `ETA ${formatEtaText(etaRemainingSec)}`,
        isOverridden: Boolean(trip.isOverridden),
        aisDataSource: 'schedule_sim',
      });
    } else {
      // TIBA at destination port
      const pos = interpolateSeaPolyline(seaRoute, 0.995);
      const arrivedAgoSec = Math.max(0, candidateNow - arrivalSec);
      const statusLabel =
        trip.direction === 'MERAK_TO_BAKAUHENI'
          ? 'Tiba di Bakauheni'
          : 'Tiba di Merak';

      vessels.push({
        tripId: trip.id,
        vesselName: trip.vesselName,
        dermagaNumber: trip.dermagaNumber,
        dermagaLabel,
        serviceType: trip.serviceType,
        serviceLabel,
        direction: trip.direction,
        directionLabel,
        status: 'TIBA',
        statusLabel,
        dockingTime: trip.dockingTime,
        departureTime: trip.departureTime,
        arrivalTime: trip.arrivalTime,
        lat: pos.lat,
        lng: pos.lng,
        bearingDeg: pos.bearingDeg,
        progressPercent: 100,
        speedKnots: 0,
        etaRemainingSec: 0,
        etaText:
          arrivedAgoSec < 60
            ? 'Baru tiba'
            : `Tiba ${Math.floor(arrivedAgoSec / 60)}m lalu`,
        isOverridden: Boolean(trip.isOverridden),
        aisDataSource: 'schedule_sim',
      });
    }
  }

  const aisMode: AisDataSourceMode =
    aisSync?.sourceMode === 'LIVE_AIS' ? 'LIVE_AIS' : 'SIMULASI_JADWAL';
  let aisMatchedAsdpCount = 0;
  const matchedMmsiSet = new Set<string>();
  const matchedTripIds = new Set<string>();
  const vesselIndexByTripId = new Map<string, number>();
  for (let i = 0; i < vessels.length; i += 1) {
    vesselIndexByTripId.set(vessels[i].tripId, i);
  }

  if (aisMode === 'LIVE_AIS' && aisSync && aisSync.recordsByMmsi.size > 0) {
    const aisList = Array.from(aisSync.recordsByMmsi.values());

    // Pass 1: Match active ASDP vessels by normalized name
    for (let i = 0; i < vessels.length; i += 1) {
      const target = vessels[i];
      const targetNorm = normalizeVesselNameForMatch(target.vesselName);
      if (!targetNorm) continue;

      const foundAis = aisList.find((ais) => {
        if (matchedMmsiSet.has(ais.mmsi)) return false;
        const aisNorm = normalizeVesselNameForMatch(ais.vesselName);
        if (aisNorm.length < 4) return false;
        return aisNorm === targetNorm || aisNorm.includes(targetNorm) || targetNorm.includes(aisNorm);
      });

      if (foundAis) {
        vessels[i] = applyAisTelemetryToAsdpVessel(target, foundAis, wibSecondsOfDay);
        matchedMmsiSet.add(foundAis.mmsi);
        matchedTripIds.add(target.tripId);
        aisMatchedAsdpCount += 1;
      }
    }

    // Pass 2: Match remaining live AIS ferries by name across all resolvedTrips or pier proximity (< 300 m)
    for (const ais of aisList) {
      if (matchedMmsiSet.has(ais.mmsi)) continue;
      const aisNorm = normalizeVesselNameForMatch(ais.vesselName);
      const isFerryCandidate =
        ais.category === 'FERI_RORO' ||
        ais.category === 'PENUMPANG' ||
        /\bKMP\b|FERRY/.test(ais.vesselName.toUpperCase());

      let matchedTrip: AsdpScheduleTrip | null = null;
      if (aisNorm.length >= 4) {
        const candidates = resolvedTrips.filter((t) => {
          if (matchedTripIds.has(t.id)) return false;
          const tNorm = normalizeVesselNameForMatch(t.vesselName);
          return tNorm === aisNorm || tNorm.includes(aisNorm) || aisNorm.includes(tNorm);
        });
        if (candidates.length > 0) {
          candidates.sort(
            (a, b) =>
              circularSecDistance(parseHhMmToSec(a.departureTime), wibSecondsOfDay) -
              circularSecDistance(parseHhMmToSec(b.departureTime), wibSecondsOfDay)
          );
          matchedTrip = candidates[0];
        }
      }

      if (!matchedTrip && isFerryCandidate) {
        const nearestMerak = findNearestPier(ais.lat, ais.lng, ASDP_MERAK_PIERS);
        const nearestBak = findNearestPier(ais.lat, ais.lng, ASDP_BAKAUHENI_HARBOR);
        if (nearestMerak.distanceMeters < 300) {
          const pierTrips = resolvedTrips.filter(
            (t) => !matchedTripIds.has(t.id) && t.dermagaNumber === nearestMerak.pier.dermagaNumber
          );
          pierTrips.sort(
            (a, b) =>
              circularSecDistance(parseHhMmToSec(a.departureTime), wibSecondsOfDay) -
              circularSecDistance(parseHhMmToSec(b.departureTime), wibSecondsOfDay)
          );
          matchedTrip = pierTrips[0] ?? null;
        } else if (nearestBak.distanceMeters < 300) {
          const bakTrips = resolvedTrips.filter(
            (t) => !matchedTripIds.has(t.id) && t.direction === 'BAKAUHENI_TO_MERAK'
          );
          bakTrips.sort(
            (a, b) =>
              circularSecDistance(parseHhMmToSec(a.departureTime), wibSecondsOfDay) -
              circularSecDistance(parseHhMmToSec(b.departureTime), wibSecondsOfDay)
          );
          matchedTrip = bakTrips[0] ?? null;
        }
      }

      if (matchedTrip) {
        const existingIdx = vesselIndexByTripId.get(matchedTrip.id);
        if (existingIdx !== undefined) {
          vessels[existingIdx] = applyAisTelemetryToAsdpVessel(
            vessels[existingIdx],
            ais,
            wibSecondsOfDay
          );
        } else {
          const base = buildActiveVesselFromTrip(matchedTrip, wibSecondsOfDay);
          vesselIndexByTripId.set(matchedTrip.id, vessels.length);
          vessels.push(applyAisTelemetryToAsdpVessel(base, ais, wibSecondsOfDay));
        }
        matchedMmsiSet.add(ais.mmsi);
        matchedTripIds.add(matchedTrip.id);
        aisMatchedAsdpCount += 1;
      }
    }
  }

  // Ensure every active ASDP vessel has a strictly unique tripId before sorting/rendering
  const uniqueVesselsMap = new Map<string, ActiveAsdpVessel>();
  for (const vessel of vessels) {
    const prev = uniqueVesselsMap.get(vessel.tripId);
    if (!prev || (!prev.aisSynced && vessel.aisSynced)) {
      uniqueVesselsMap.set(vessel.tripId, vessel);
    }
  }
  const dedupedVessels = Array.from(uniqueVesselsMap.values());
  vessels.length = 0;
  vessels.push(...dedupedVessels);

  // Sort: Berlayar first, then Sandar/Muat, then Tiba
  const statusRank: Record<AsdpVesselStatus, number> = {
    BERLAYAR: 0,
    SANDAR_MUAT: 1,
    TIBA: 2,
  };
  vessels.sort(
    (a, b) =>
      statusRank[a.status] - statusRank[b.status] ||
      a.dermagaNumber - b.dermagaNumber ||
      a.departureTime.localeCompare(b.departureTime)
  );

  // Build non-ASDP vessels across Provinsi Banten waters
  let nonAsdpVessels: BantenMaritimeVessel[];
  if (aisMode === 'LIVE_AIS' && aisSync) {
    nonAsdpVessels = Array.from(aisSync.recordsByMmsi.values())
      .filter((ais) => !matchedMmsiSet.has(ais.mmsi))
      .map((ais) => {
        const safeAisPos = clampVesselPositionToSeaWater(ais.lat, ais.lng);
        const corridorName = inferBantenSeaZoneLabel(safeAisPos.lat, safeAisPos.lng);
        const alkiDetection = detectAlki1CrossingStatus({
          lat: safeAisPos.lat,
          lng: safeAisPos.lng,
          headingDeg: ais.headingDeg,
          category: ais.category,
          isAsdpFerry: false,
        });
        return {
          id: `ais-${ais.mmsi}`,
          mmsi: ais.mmsi,
          vesselName: ais.vesselName,
          category: ais.category,
          categoryLabel: ais.categoryLabel,
          isAsdpFerry: false,
          source: 'live_ais',
          lat: safeAisPos.lat,
          lng: safeAisPos.lng,
          speedKnots: ais.speedKnots,
          headingDeg: ais.headingDeg,
          corridorName,
          destination: ais.destination || corridorName,
          navStatusLabel: ais.navStatusLabel,
          syncedAsdpSummary: alkiDetection.label
            ? `${alkiDetection.label} · ${corridorName}`
            : `${ais.navStatusLabel} · ${corridorName}`,
          alki1RouteStatus: alkiDetection.status,
          alki1StatusLabel: alkiDetection.label,
          lastUpdatedIso: ais.lastUpdatedIso,
        };
      });
  } else {
    nonAsdpVessels = buildSimulatedBantenNonAsdpVessels(now.getTime(), simulationOffsetMinutes);
  }

  return {
    wibTimeText,
    wibSecondsOfDay,
    vessels,
    nonAsdpVessels,
    totalSeaVesselsCount: vessels.length + nonAsdpVessels.length,
    dockingCount: vessels.filter((v) => v.status === 'SANDAR_MUAT').length,
    sailingCount: vessels.filter((v) => v.status === 'BERLAYAR').length,
    arrivedCount: vessels.filter((v) => v.status === 'TIBA').length,
    executiveCount: vessels.filter((v) => v.serviceType === 'EKSEKUTIF').length,
    regularCount: vessels.filter((v) => v.serviceType === 'REGULER').length,
    aisMode,
    aisApiKeyConfigured: Boolean(aisSync?.apiKeyConfigured),
    aisConnectionState: aisSync?.connectionState ?? 'fallback',
    aisStatusLabel: aisSync?.statusLabel ?? 'SIMULASI JADWAL',
    aisLastMessageIso: aisSync?.lastMessageIso ?? null,
    aisErrorNote: aisSync?.errorNote ?? null,
    aisMatchedAsdpCount,
  };
}

