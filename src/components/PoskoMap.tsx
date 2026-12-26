import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Activity,
  AlertTriangle,
  Crosshair,
  LocateFixed,
  MessageSquare,
  Minus,
  Plus,
  RefreshCw,
  Users,
} from 'lucide-react';
import {
  isPassengerLocationType,
  isPosPjlType,
  normalizePoskoType,
  type Attendance,
  type DutyCategory,
  type DutyStatus,
  type Operation,
  type Posko,
  type PoskoAssignment,
  type PoskoChatMessage,
  type ShiftScheduleConfig,
  type UserBadge,
} from '../types/posko';
import {
  PoskoChatPopupPanel,
  getTrafficConditionBadgeClass,
  getTrafficConditionDotColor,
  type PoskoChatSendInput,
} from './PoskoChatPopupPanel';
import {
  filterAttendancesForActiveSchedule,
  filterPoskosActiveForSptSchedule,
  formatDistance,
  formatRelativeTimeId,
  formatShortShiftLabel,
  getActiveScheduleDateAndShift,
  getOfficerAttendanceForActiveShift,
  getPoskoAttendancesForActiveShift,
  getPoskoScheduledAssignmentsForNow,
  hasPoskoAttendanceForActiveShift,
  isSafeHttpsUrl,
} from '../lib/validation';
import {subscribeBackgroundInterval} from '../lib/backgroundTicker';
import {
  BANTEN_TRAFFIC_CORRIDORS,
  TOMTOM_BANTEN_INCIDENT_BBOX,
  classifyBantenCongestion,
  formatTrafficMinutes,
  getTomTomApiKey,
  getTomTomLockReason,
  isWithinBantenBounds,
  lockTomTomQuota,
  type BantenCorridorTrafficReport,
  type BantenTrafficSnapshot,
  type LatLngPoint,
  type TomTomTrafficIncident,
} from '../lib/bantenTraffic';
import {
  BANTEN_RAILWAY_STATIONS,
  KA_LOKAL_MERAK_POLYLINE,
  KRL_RANGKASBITUNG_POLYLINE,
  findMatchingPjlStateForCoords,
  getPjlOverrideDocId,
  getStationOverrideDocId,
  type PjlRuntimeState,
  type RailwayPredictionSnapshot,
} from '../lib/bantenRailway';
import {
  BANDARA_SOETTA_RAIL_POLYLINE,
  BANTEN_INDUSTRI_RAIL_POLYLINE,
  DURI_TANAH_ABANG_RAIL_POLYLINE,
  NONAKTIF_BANTEN_RAIL_CORRIDORS,
  TANGERANG_MAIN_RAIL_POLYLINE,
} from '../lib/bantenFreightRail';
import {
  FreightReportPopupCard,
  PosPjlPopupCard,
  StationPopupCard,
  TrainPopupCard,
  buildLeafletFreightReportElement,
  buildLeafletPosPjlElement,
  buildLeafletStationElement,
  buildLeafletTrainMarkerElement,
} from './RailwayMapVisuals';
import {
  ASDP_BAKAUHENI_HARBOR,
  ASDP_EKSEKUTIF_SEA_POLYLINE,
  ASDP_MERAK_PIERS,
  ASDP_PIER_BRANCH_POLYLINES,
  ASDP_REGULER_SEA_POLYLINE,
  type AsdpPredictionSnapshot,
} from '../lib/bantenAsdp';
import type {VesselLayerFilter} from '../lib/bantenAis';
import {
  ALKI_1_CENTERLINE,
  ALKI_1_CORRIDOR_POLYGON,
  ALKI_1_EAST_BOUNDARY,
  ALKI_1_WEST_BOUNDARY,
  SUNDA_CROSSING_ZONE_CENTER,
  SUNDA_CROSSING_ZONE_POLYGON,
  TSS_DIRECTION_ARROWS,
  TSS_SUNDA_NORTHBOUND_LANE,
  TSS_SUNDA_SEPARATION_ZONE,
  TSS_SUNDA_SOUTHBOUND_LANE,
  getAlkiTssRegulatoryDetail,
  type MaritimeCorridorFeatureKind,
} from '../lib/bantenMaritimeCorridors';
import {
  filterVisibleBantenPorts,
  getBantenPortById,
  matchVesselsForBantenPort,
} from '../lib/bantenPorts';
import {
  AlkiTssPopupCard,
  AsdpVesselPopupCard,
  BantenPortPopupCard,
  BantenVesselPopupCard,
  buildLeafletAsdpPierElement,
  getAsdpPierVisualOffset,
  buildLeafletAsdpVesselElement,
  buildLeafletBantenPortElement,
  buildLeafletBantenVesselElement,
  buildLeafletCrossingWarningElement,
  buildLeafletTssArrowElement,
} from './AsdpMapVisuals';
import {
  getMarineZoneById,
  getWeatherRegionById,
  type BantenWeatherSnapshot,
} from '../lib/bantenWeather';
import {
  MarineWavePopupCard,
  PoskoWeatherBadge,
  WeatherRegionPopupCard,
  buildLeafletLandWeatherElement,
  buildLeafletMarineWaveElement,
} from './BantenWeatherWidget';
import {
  BANTEN_AIRPORT_TERMINALS,
  BANTEN_FLIGHT_CORRIDORS,
  BANTEN_REFERENCE_AIRFIELDS,
  type AirportId,
  type BantenFlightSnapshot,
} from '../lib/bantenFlights';
import {
  AirportPopupCard,
  FlightPopupCard,
  ReferenceAirfieldPopupCard,
  buildLeafletAirportElement,
  buildLeafletFlightElement,
  buildLeafletReferenceAirfieldElement,
} from './FlightMapVisuals';
import {
  BANTEN_TSUNAMI_EVACUATION_POINTS,
  BANTEN_TSUNAMI_HAZARD_ZONES,
  type BantenTsunamiSnapshot,
} from '../lib/bantenTsunami';
import {
  BANTEN_DAMKAR_STATIONS,
  extractOfficerFireReports,
  type BantenFireHotspotSnapshot,
} from '../lib/bantenFire';
import {
  DamkarPopupCard,
  EvacuationPointPopupCard,
  FireReportPopupCard,
  HotspotPopupCard,
  TsunamiQuakePopupCard,
  buildLeafletDamkarElement,
  buildLeafletEvacuationPointElement,
  buildLeafletFireReportElement,
  buildLeafletHotspotElement,
  buildLeafletQuakeElement,
} from './DisasterMapVisuals';
import {useTheme} from './ThemeContext';
import {
  SmartMapPopupOverlay,
  getMarkerVisualClearance,
} from './SmartMapPopupOverlay';

// Default viewport center in Banten Province (Serang)
const DEFAULT_CENTER: LatLngPoint = {lat: -6.12, lng: 106.1503};
const TRAFFIC_POLL_INTERVAL_MS = 5 * 60 * 1000;
const CORRIDOR_SNAPSHOT_CACHE_KEY = 'poskolalin_corridor_cache_v1';
const OSRM_BASE_URL = 'https://router.project-osrm.org/route/v1/driving';
const POSKO_GATUR_EMBLEM_SRC = '/assets/aistudio/Perhubungan_Shield_Emblem_f9b09dd0.png';
const KEMENHUB_DATA_EMBLEM_SRC =
  '/assets/aistudio/Kementerian_Perhubungan__Kemenhub__Logo_-_Colored_-_zonalogo.com_d4b03d08.png';

const OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors';
const ESRI_STREET_FALLBACK_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{x}/{y}';
const ESRI_ATTRIBUTION = 'Tiles &copy; Esri &mdash; OpenStreetMap contributors';

export type MapFocusEntityKind =
  | 'posko'
  | 'pjl'
  | 'train'
  | 'asdp_vessel'
  | 'banten_vessel'
  | 'flight'
  | 'airport'
  | 'corridor'
  | 'incident'
  | 'officer'
  | 'banten_port'
  | 'tsunami_quake'
  | 'evacuation_point'
  | 'fire_report'
  | 'fire_hotspot'
  | 'damkar'
  | 'freight_report';

export interface MapFocusTarget {
  lat: number;
  lng: number;
  zoom?: number;
  label?: string;
  targetKind?: MapFocusEntityKind;
  targetId?: string;
  focusNonce?: number;
}

interface PoskoMapProps {
  poskos: Posko[];
  attendances: Attendance[];
  assignments?: PoskoAssignment[];
  activeOperation?: Operation | null;
  shiftConfig?: ShiftScheduleConfig | null;
  poskoChats?: PoskoChatMessage[];
  isAuthenticated?: boolean;
  currentUserUid?: string | null;
  userBadge?: UserBadge | null;
  isAdmin?: boolean;
  effectiveDutyCategory?: DutyCategory;
  onSendPoskoChat?: (input: PoskoChatSendInput) => Promise<void>;
  onDeletePoskoChat?: (msg: PoskoChatMessage) => Promise<void>;
  onBackupChatToDrive?: (msg: PoskoChatMessage) => Promise<void>;
  backingUpChatId?: string | null;
  focusTarget: MapFocusTarget | null;
  pickModeLabel?: string | null;
  pickedCoords?: LatLngPoint | null;
  onMapPick?: (coords: LatLngPoint) => void;
  onSelectAttendance?: (attendance: Attendance) => void;
  onSelectPosko?: (posko: Posko) => void;
  trafficRefreshTrigger?: number;
  onBantenTrafficUpdate?: (snapshot: BantenTrafficSnapshot) => void;
  onTomTomIncidentsUpdate?: (incidents: TomTomTrafficIncident[]) => void;
  fullBleed?: boolean;
  enableTrafficMonitor?: boolean;
  trafficLayerEnabled?: boolean;
  onTrafficLayerChange?: (enabled: boolean) => void;
  railwaySnapshot?: RailwayPredictionSnapshot | null;
  railwayLayerEnabled?: boolean;
  freightLayerEnabled?: boolean;
  onOpenQuickFreightReport?: (prefill?: {pjl?: PjlRuntimeState | null; posko?: Posko | null}) => void;
  asdpSnapshot?: AsdpPredictionSnapshot | null;
  asdpLayerEnabled?: boolean;
  alkiLayerEnabled?: boolean;
  vesselFilter?: VesselLayerFilter;
  tuksLayerEnabled?: boolean;
  tpiLayerEnabled?: boolean;
  selectedPortId?: string | null;
  onOpenAsdpSchedule?: () => void;
  weatherSnapshot?: BantenWeatherSnapshot | null;
  weatherLayerEnabled?: boolean;
  onOpenWeatherModal?: () => void;
  flightSnapshot?: BantenFlightSnapshot | null;
  flightLayerEnabled?: boolean;
  refAirfieldsLayerEnabled?: boolean;
  onOpenFlightSchedule?: () => void;
  tsunamiSnapshot?: BantenTsunamiSnapshot | null;
  tsunamiLayerEnabled?: boolean;
  onOpenTsunamiModal?: () => void;
  fireSnapshot?: BantenFireHotspotSnapshot | null;
  fireLayerEnabled?: boolean;
  onOpenFireModal?: () => void;
  onOpenQuickFireReport?: (prefillPosko?: Posko | null) => void;
  adminDragMode?: boolean;
  onMovePoskoCoords?: (posko: Posko, lat: number, lng: number) => Promise<void>;
  onMoveRailwayPointCoords?: (input: {
    pointId: string;
    pointKind: 'pjl' | 'station';
    targetKey: string;
    label: string;
    lat: number;
    lng: number;
  }) => Promise<void>;
  onResetRailwayPointCoords?: (pointId: string, label: string) => Promise<void>;
  heightClassName?: string;
  zoomControlClassName?: string;
}

type CorridorGeometryRecord = Record<string, LatLngPoint[]>;

const cachedCorridorGeometries: CorridorGeometryRecord = {};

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

async function fetchCorridorViaTomTom(
  origin: LatLngPoint,
  destination: LatLngPoint,
  apiKey: string,
  signal?: AbortSignal
): Promise<{
  distanceMeters: number;
  durationSeconds: number;
  staticDurationSeconds: number;
  geometry: LatLngPoint[];
}> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 7000);
  const onParentAbort = () => controller.abort();
  signal?.addEventListener('abort', onParentAbort, {once: true});

  try {
    const locations = `${origin.lat},${origin.lng}:${destination.lat},${destination.lng}`;
    const url = `https://api.tomtom.com/routing/1/calculateRoute/${locations}/json?key=${encodeURIComponent(
      apiKey
    )}&traffic=true&computeTravelTimeFor=all`;
    const res = await fetch(url, {signal: controller.signal});

    if (res.status === 429) {
      lockTomTomQuota('quota');
      throw new Error('TomTom HTTP 429');
    }
    if (res.status === 403) {
      lockTomTomQuota('invalid_key');
      throw new Error('TomTom HTTP 403');
    }
    if (!res.ok) {
      throw new Error(`TomTom Routing HTTP ${res.status}`);
    }

    const payload = (await res.json()) as {
      routes?: Array<{
        summary?: {
          lengthInMeters?: number;
          travelTimeInSeconds?: number;
          noTrafficTravelTimeInSeconds?: number;
          historicTrafficTravelTimeInSeconds?: number;
        };
        legs?: Array<{
          points?: Array<{latitude: number; longitude: number}>;
        }>;
      }>;
    };

    const route = payload.routes?.[0];
    const summary = route?.summary;
    if (!route || !summary || !summary.travelTimeInSeconds) {
      throw new Error('TomTom route unavailable');
    }

    const durationSeconds = Math.max(60, Math.round(summary.travelTimeInSeconds));
    const staticDurationSeconds = Math.max(
      60,
      Math.round(
        summary.noTrafficTravelTimeInSeconds ||
          summary.historicTrafficTravelTimeInSeconds ||
          durationSeconds
      )
    );
    const distanceMeters = Math.round(
      summary.lengthInMeters ?? haversineMeters(origin, destination)
    );

    const rawPoints = route.legs?.[0]?.points || [];
    // Downsample polyline gently if very dense while preserving start & end
    const step = rawPoints.length > 120 ? Math.ceil(rawPoints.length / 100) : 1;
    const geometry: LatLngPoint[] =
      rawPoints.length >= 2
        ? rawPoints
            .filter((_, i) => i === 0 || i === rawPoints.length - 1 || i % step === 0)
            .map((p) => ({lat: p.latitude, lng: p.longitude}))
        : [origin, destination];

    return {
      distanceMeters,
      durationSeconds,
      staticDurationSeconds,
      geometry,
    };
  } finally {
    window.clearTimeout(timeoutId);
    signal?.removeEventListener('abort', onParentAbort);
  }
}

async function fetchCorridorViaOsrm(
  origin: LatLngPoint,
  destination: LatLngPoint,
  signal?: AbortSignal
): Promise<{
  distanceMeters: number;
  durationSeconds: number;
  geometry: LatLngPoint[];
}> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 6500);
  const onParentAbort = () => controller.abort();
  signal?.addEventListener('abort', onParentAbort, {once: true});

  try {
    const url = `${OSRM_BASE_URL}/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?overview=simplified&geometries=geojson`;
    const res = await fetch(url, {signal: controller.signal});
    if (!res.ok) {
      throw new Error(`OSRM HTTP ${res.status}`);
    }
    const payload = (await res.json()) as {
      code?: string;
      routes?: Array<{
        distance?: number;
        duration?: number;
        geometry?: {coordinates?: Array<[number, number]>};
      }>;
    };
    const route = payload.routes?.[0];
    if (!route || !route.duration) {
      throw new Error('OSRM route unavailable');
    }
    const coords = route.geometry?.coordinates || [];
    const geometry: LatLngPoint[] =
      coords.length >= 2
        ? coords.map(([lng, lat]) => ({lat, lng}))
        : [origin, destination];
    return {
      distanceMeters: Math.round(route.distance ?? haversineMeters(origin, destination)),
      durationSeconds: Math.round(route.duration),
      geometry,
    };
  } finally {
    window.clearTimeout(timeoutId);
    signal?.removeEventListener('abort', onParentAbort);
  }
}

async function fetchTomTomIncidentsInBanten(
  apiKey: string,
  signal?: AbortSignal
): Promise<TomTomTrafficIncident[]> {
  if (!apiKey || getTomTomLockReason()) return [];

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 7000);
  const onParentAbort = () => controller.abort();
  signal?.addEventListener('abort', onParentAbort, {once: true});

  try {
    const fields =
      '{incidents{type,geometry{type,coordinates},properties{id,iconCategory,magnitudeOfDelay,events{description,code},from,to,length,delay}}}';
    const url = `https://api.tomtom.com/traffic/services/5/incidentDetails?key=${encodeURIComponent(
      apiKey
    )}&bbox=${TOMTOM_BANTEN_INCIDENT_BBOX}&fields=${encodeURIComponent(fields)}&language=id-ID`;

    const res = await fetch(url, {signal: controller.signal});
    if (res.status === 429) {
      lockTomTomQuota('quota');
      return [];
    }
    if (res.status === 403) {
      lockTomTomQuota('invalid_key');
      return [];
    }
    if (!res.ok) return [];

    const data = (await res.json()) as {
      incidents?: Array<{
        geometry?: {
          type?: string;
          coordinates?: [number, number] | Array<[number, number]>;
        };
        properties?: {
          id?: string;
          iconCategory?: number;
          magnitudeOfDelay?: number;
          events?: Array<{description?: string}>;
          from?: string;
          to?: string;
          length?: number;
          delay?: number;
        };
      }>;
    };

    const parsed: TomTomTrafficIncident[] = [];
    for (const [idx, inc] of (data.incidents || []).entries()) {
      const props = inc.properties;
      const geom = inc.geometry;
      if (!props || !geom?.coordinates) continue;

      let lngLat: [number, number] | null = null;
      if (geom.type === 'Point' && Array.isArray(geom.coordinates) && typeof geom.coordinates[0] === 'number') {
        lngLat = geom.coordinates as [number, number];
      } else if (
        geom.type === 'LineString' &&
        Array.isArray(geom.coordinates) &&
        Array.isArray(geom.coordinates[0])
      ) {
        const line = geom.coordinates as Array<[number, number]>;
        lngLat = line[Math.floor(line.length / 2)] || line[0];
      }

      if (!lngLat || !isWithinBantenBounds(lngLat[1], lngLat[0])) continue;

      const magnitude = Number(props.magnitudeOfDelay || 0);
      const delaySeconds = Number(props.delay || 0);
      // Keep significant incidents (moderate/major/road closure or >= 3 min delay) to avoid map clutter
      if (magnitude < 2 && delaySeconds < 180) continue;

      parsed.push({
        id: props.id || `tt-inc-${idx}`,
        lat: lngLat[1],
        lng: lngLat[0],
        title: props.events?.[0]?.description || 'Gangguan Lalu Lintas',
        from: props.from || '',
        to: props.to || '',
        delayMinutes: Math.max(0, Math.round(delaySeconds / 60)),
        magnitudeOfDelay: magnitude,
        iconCategory: Number(props.iconCategory || 0),
        lengthMeters: Math.round(Number(props.length || 0)),
      });
    }

    return parsed.slice(0, 14);
  } catch {
    return [];
  } finally {
    window.clearTimeout(timeoutId);
    signal?.removeEventListener('abort', onParentAbort);
  }
}

async function runBantenCorridorCheck(
  onSnapshot: (snapshot: BantenTrafficSnapshot) => void,
  onGeometries?: (geometries: CorridorGeometryRecord) => void,
  onIncidents?: (incidents: TomTomTrafficIncident[]) => void,
  signal?: AbortSignal,
  options?: {preferOsrmOnly?: boolean; forceRefresh?: boolean}
): Promise<void> {
  const preferOsrmOnly = Boolean(options?.preferOsrmOnly);
  const forceRefresh = Boolean(options?.forceRefresh);

  if (!forceRefresh && typeof window !== 'undefined') {
    try {
      const rawCache = window.sessionStorage.getItem(CORRIDOR_SNAPSHOT_CACHE_KEY);
      if (rawCache) {
        const parsed = JSON.parse(rawCache) as {
          timestamp?: number;
          snapshot?: BantenTrafficSnapshot;
          geometries?: CorridorGeometryRecord;
          incidents?: TomTomTrafficIncident[];
        };
        if (
          parsed.timestamp &&
          Date.now() - parsed.timestamp < TRAFFIC_POLL_INTERVAL_MS &&
          parsed.snapshot &&
          parsed.snapshot.corridors.length > 0
        ) {
          if (parsed.geometries) {
            Object.assign(cachedCorridorGeometries, parsed.geometries);
            onGeometries?.(parsed.geometries);
          }
          if (parsed.incidents && onIncidents) {
            onIncidents(parsed.incidents);
          }
          onSnapshot(parsed.snapshot);
          return;
        }
      }
    } catch {
      // Ignore cache parse issues
    }
  }

  const bantenCorridors = BANTEN_TRAFFIC_CORRIDORS.filter(
    (c) =>
      isWithinBantenBounds(c.origin.lat, c.origin.lng) &&
      isWithinBantenBounds(c.destination.lat, c.destination.lng)
  );

  onSnapshot({
    corridors: [],
    lastCheckedAt: null,
    loading: true,
    error: null,
  });

  const tomTomKey = preferOsrmOnly ? '' : getTomTomApiKey();
  const geometries: CorridorGeometryRecord = {...cachedCorridorGeometries};

  const [results, incidents] = await Promise.all([
    Promise.all(
      bantenCorridors.map(async (corridor): Promise<BantenCorridorTrafficReport> => {
        // Primary: TomTom Traffic-Aware Routing (free tier, no credit card)
        if (tomTomKey && !getTomTomLockReason()) {
          try {
            const tt = await fetchCorridorViaTomTom(
              corridor.origin,
              corridor.destination,
              tomTomKey,
              signal
            );
            geometries[corridor.id] = tt.geometry;
            cachedCorridorGeometries[corridor.id] = tt.geometry;

            const {level, delayMinutes, ratio} = classifyBantenCongestion(
              tt.durationSeconds * 1000,
              tt.staticDurationSeconds * 1000
            );

            return {
              ...corridor,
              distanceMeters: tt.distanceMeters,
              durationSeconds: tt.durationSeconds,
              staticDurationSeconds: tt.staticDurationSeconds,
              delayMinutes,
              ratio,
              level,
            };
          } catch {
            // Fall through smoothly to free OSRM
          }
        }

        // Secondary free fallback: OSRM (no key required)
        try {
          const osrm = await fetchCorridorViaOsrm(
            corridor.origin,
            corridor.destination,
            signal
          );
          geometries[corridor.id] = osrm.geometry;
          cachedCorridorGeometries[corridor.id] = osrm.geometry;

          const durationMillis = osrm.durationSeconds * 1000;
          const {level, delayMinutes, ratio} = classifyBantenCongestion(
            durationMillis,
            durationMillis
          );

          return {
            ...corridor,
            distanceMeters: osrm.distanceMeters,
            durationSeconds: osrm.durationSeconds,
            staticDurationSeconds: osrm.durationSeconds,
            delayMinutes,
            ratio,
            level,
          };
        } catch {
          const fallbackDist = Math.round(
            haversineMeters(corridor.origin, corridor.destination) * 1.18
          );
          const fallbackDurationSec = Math.max(300, Math.round(fallbackDist / 13.8));
          if (!geometries[corridor.id]) {
            geometries[corridor.id] = [corridor.origin, corridor.destination];
          }
          return {
            ...corridor,
            distanceMeters: fallbackDist,
            durationSeconds: fallbackDurationSec,
            staticDurationSeconds: fallbackDurationSec,
            delayMinutes: 0,
            ratio: 1,
            level: 'Lancar',
          };
        }
      })
    ),
    tomTomKey && !getTomTomLockReason() && onIncidents
      ? fetchTomTomIncidentsInBanten(tomTomKey, signal)
      : Promise.resolve([] as TomTomTrafficIncident[]),
  ]);

  if (signal?.aborted) return;

  onGeometries?.(geometries);
  onIncidents?.(incidents);

  const nowTime = new Date().toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const snapshotPayload: BantenTrafficSnapshot = {
    corridors: results,
    lastCheckedAt: nowTime,
    loading: false,
    error: null,
  };

  if (typeof window !== 'undefined' && results.length > 0) {
    try {
      window.sessionStorage.setItem(
        CORRIDOR_SNAPSHOT_CACHE_KEY,
        JSON.stringify({
          timestamp: Date.now(),
          snapshot: snapshotPayload,
          geometries,
          incidents,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }

  onSnapshot(snapshotPayload);
}

function BantenTrafficMonitor({
  refreshNonce,
  preferOsrmOnly = false,
  onSnapshot,
  onGeometries,
  onIncidents,
}: {
  refreshNonce: number;
  preferOsrmOnly?: boolean;
  onSnapshot: (snapshot: BantenTrafficSnapshot) => void;
  onGeometries?: (geometries: CorridorGeometryRecord) => void;
  onIncidents?: (incidents: TomTomTrafficIncident[]) => void;
}) {
  const onSnapshotRef = useRef(onSnapshot);
  const onGeometriesRef = useRef(onGeometries);
  const onIncidentsRef = useRef(onIncidents);

  onSnapshotRef.current = onSnapshot;
  onGeometriesRef.current = onGeometries;
  onIncidentsRef.current = onIncidents;

  useEffect(() => {
    const controller = new AbortController();

    const execute = (forceRefresh: boolean) => {
      void runBantenCorridorCheck(
        (snap) => onSnapshotRef.current(snap),
        (geoms) => onGeometriesRef.current?.(geoms),
        (incs) => onIncidentsRef.current?.(incs),
        controller.signal,
        {preferOsrmOnly, forceRefresh}
      );
    };

    execute(refreshNonce > 0);

    const unsubTraffic = subscribeBackgroundInterval(
      () => {
        execute(true);
      },
      TRAFFIC_POLL_INTERVAL_MS,
      {invokeOnVisible: false}
    );

    return () => {
      controller.abort();
      unsubTraffic();
    };
  }, [refreshNonce, preferOsrmOnly]);

  return null;
}

export function BantenTrafficHeadlessMonitor({
  refreshNonce = 0,
  preferOsrmOnly = false,
  onSnapshot,
  onIncidents,
}: {
  refreshNonce?: number;
  preferOsrmOnly?: boolean;
  onSnapshot: (snapshot: BantenTrafficSnapshot) => void;
  onIncidents?: (incidents: TomTomTrafficIncident[]) => void;
}) {
  return (
    <BantenTrafficMonitor
      refreshNonce={refreshNonce}
      preferOsrmOnly={preferOsrmOnly}
      onSnapshot={onSnapshot}
      onIncidents={onIncidents}
    />
  );
}

function statusPinColors(status: DutyStatus): {bg: string; border: string; text: string} {
  switch (status) {
    case 'Hadir':
      return {bg: 'rgba(21,128,61,0.52)', border: 'rgba(20,83,45,0.78)', text: '#ffffff'};
    case 'Patroli Jalur':
      return {bg: 'rgba(3,105,161,0.52)', border: 'rgba(12,74,110,0.78)', text: '#ffffff'};
    case 'Pengaturan Lalin':
      return {bg: 'rgba(29,78,216,0.52)', border: 'rgba(30,58,138,0.78)', text: '#ffffff'};
    case 'Istirahat':
      return {bg: 'rgba(180,83,9,0.52)', border: 'rgba(120,53,15,0.78)', text: '#ffffff'};
    case 'Izin':
      return {bg: 'rgba(185,28,28,0.52)', border: 'rgba(127,29,29,0.78)', text: '#ffffff'};
    case 'Selesai Tugas':
      return {bg: 'rgba(71,85,105,0.52)', border: 'rgba(30,41,59,0.78)', text: '#ffffff'};
  }
}

// Safe DOM builder helpers (never interpolate user strings via innerHTML)
function buildPoskoCompactIconElement(
  posko: Posko,
  latestDotColor: string | null,
  isDraggable = false,
  isPresent = false,
  isEmergency = false,
  isFocusHighlighted = false
): HTMLElement {
  const isDataHub = isPassengerLocationType(posko.type);
  const isPosPjl = isPosPjlType(posko.type);
  const root = document.createElement('div');
  root.className = `relative w-0 h-0 pointer-events-auto select-none group ${
    isDraggable ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
  }`;

  const wrap = document.createElement('div');
  wrap.className =
    'absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center';

  const dotColor =
    latestDotColor ||
    (isPosPjl ? '#EAB308' : isDataHub ? '#0284C7' : isPresent ? '#2563EB' : '#64748B');

  if (isFocusHighlighted) {
    const f1 = document.createElement('span');
    f1.setAttribute('aria-hidden', 'true');
    f1.className = 'focus-target-ring pointer-events-none';
    wrap.appendChild(f1);
    const f2 = document.createElement('span');
    f2.setAttribute('aria-hidden', 'true');
    f2.className = 'focus-target-ring-delay pointer-events-none';
    wrap.appendChild(f2);
  }

  if (isEmergency) {
    const emergencyColor = latestDotColor || '#DC2626';
    const pulse1 = document.createElement('span');
    pulse1.setAttribute('aria-hidden', 'true');
    pulse1.className =
      'posko-compact-pulse pointer-events-none absolute top-1/2 left-1/2 w-6 h-6 rounded-full border-2';
    pulse1.style.borderColor = emergencyColor;
    pulse1.style.backgroundColor = `${emergencyColor}38`;
    wrap.appendChild(pulse1);

    const pulse2 = document.createElement('span');
    pulse2.setAttribute('aria-hidden', 'true');
    pulse2.className =
      'posko-compact-pulse-delay pointer-events-none absolute top-1/2 left-1/2 w-6 h-6 rounded-full border';
    pulse2.style.borderColor = emergencyColor;
    wrap.appendChild(pulse2);

    const emergencyDot = document.createElement('span');
    emergencyDot.className =
      'relative z-10 w-3 h-3 rounded-full border-2 border-white shadow-sm block dishub-pjl-danger-blink';
    emergencyDot.style.backgroundColor = emergencyColor;
    wrap.appendChild(emergencyDot);

    root.appendChild(wrap);
    return root;
  }

  const dot = document.createElement('span');
  dot.className = `relative z-10 w-[8px] h-[8px] rounded-full border-[1.5px] border-white shadow-xs block transition-transform duration-150 group-hover:scale-150 ${
    isFocusHighlighted
      ? 'ring-2 ring-amber-400 scale-150'
      : isDraggable
        ? 'ring-2 ring-sky-500/80'
        : ''
  }`;
  dot.style.backgroundColor = dotColor;
  wrap.appendChild(dot);

  root.appendChild(wrap);
  return root;
}

function buildPoskoDetailedIconElement(opts: {
  posko: Posko;
  isSelected: boolean;
  isPresent: boolean;
  isDataHub: boolean;
  assignedCount: number;
  chatCount: number;
  latestCondition: string | null;
  latestDotColor: string | null;
  isDraggable?: boolean;
  isFocusHighlighted?: boolean;
}): HTMLElement {
  const {
    posko,
    isSelected,
    isPresent,
    isDataHub,
    assignedCount,
    chatCount,
    latestCondition,
    latestDotColor,
    isDraggable = false,
    isFocusHighlighted = false,
  } = opts;

  const isPosPjl = isPosPjlType(posko.type);
  const poskoTypeLabel = normalizePoskoType(posko.type);

  const borderStroke = isDraggable
    ? '#0284C7'
    : isFocusHighlighted
      ? '#F59E0B'
      : isSelected
        ? '#E55039'
        : latestDotColor
          ? latestDotColor
          : isPosPjl
            ? '#CA8A04'
            : isPresent
              ? '#2563eb'
              : '#94a3b8';

  const beaconColor = isFocusHighlighted
    ? '#F59E0B'
    : isSelected
      ? '#E55039'
      : latestDotColor
        ? latestDotColor
        : isPosPjl
          ? '#EAB308'
          : isPresent
            ? '#2563eb'
            : '#94a3b8';

  const root = document.createElement('div');
  root.className = `relative w-0 h-0 pointer-events-auto select-none group ${
    isDraggable ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
  }`;

  const col = document.createElement('div');
  col.className = 'absolute left-0 top-0 -translate-x-1/2 -translate-y-full flex flex-col items-center pb-1.5';

  if (isFocusHighlighted) {
    const fWrap = document.createElement('div');
    fWrap.setAttribute('aria-hidden', 'true');
    fWrap.className = 'pointer-events-none absolute bottom-1.5 left-1/2 -translate-x-1/2 translate-y-1/2';
    const f1 = document.createElement('span');
    f1.className = 'focus-target-ring';
    const f2 = document.createElement('span');
    f2.className = 'focus-target-ring-delay';
    fWrap.appendChild(f1);
    fWrap.appendChild(f2);
    col.appendChild(fWrap);
  }

  const ring1 = document.createElement('span');
  ring1.setAttribute('aria-hidden', 'true');
  ring1.className = 'posko-beacon-ring pointer-events-none absolute bottom-1.5 left-1/2 w-5 h-5 rounded-full border-2';
  ring1.style.borderColor = beaconColor;
  ring1.style.backgroundColor = `${beaconColor}33`;
  col.appendChild(ring1);

  const ring2 = document.createElement('span');
  ring2.setAttribute('aria-hidden', 'true');
  ring2.className = 'posko-beacon-ring-delay pointer-events-none absolute bottom-1.5 left-1/2 w-5 h-5 rounded-full border';
  ring2.style.borderColor = beaconColor;
  col.appendChild(ring2);

  const card = document.createElement('div');
  card.className = `relative z-10 px-2.5 py-1.5 rounded-xl border-2 shadow-sm bg-white/92 flex items-center gap-2 whitespace-nowrap transition-transform duration-150 ${
    isDraggable
      ? 'ring-2 ring-sky-400/75'
      : isFocusHighlighted
        ? 'ring-4 ring-amber-400/70 scale-110'
        : isSelected
          ? 'ring-2 ring-[#E55039]/25 scale-110'
          : 'group-hover:scale-105'
  }`;
  card.style.borderColor = borderStroke;

  const iconBoxWrap = document.createElement('div');
  iconBoxWrap.className = 'relative w-7 h-7 flex items-center justify-center shrink-0';
  if (latestDotColor) {
    const pulse = document.createElement('span');
    pulse.setAttribute('aria-hidden', 'true');
    pulse.className = 'posko-compact-pulse pointer-events-none absolute top-1/2 left-1/2 w-7 h-7 rounded-lg border-2';
    pulse.style.borderColor = latestDotColor;
    pulse.style.backgroundColor = `${latestDotColor}2b`;
    iconBoxWrap.appendChild(pulse);
  }

  const iconFrame = document.createElement('span');
  iconFrame.className = `relative z-10 w-7 h-7 rounded-lg p-0.5 border flex items-center justify-center overflow-hidden ${
    latestDotColor
      ? ''
      : isPosPjl
        ? 'bg-amber-50/35 border-amber-300/70'
        : isPresent
          ? 'bg-blue-50/35 border-blue-200/70'
          : 'bg-transparent border-slate-300/60'
  }`;
  if (latestDotColor) {
    iconFrame.style.borderColor = latestDotColor;
    iconFrame.style.backgroundColor = `${latestDotColor}18`;
  }
  if (isPosPjl) {
    const dot = document.createElement('span');
    dot.className = 'w-3 h-3 rounded-full bg-yellow-400/85 border border-amber-700/80 block';
    iconFrame.appendChild(dot);
  } else {
    const img = document.createElement('img');
    img.src = isDataHub ? KEMENHUB_DATA_EMBLEM_SRC : POSKO_GATUR_EMBLEM_SRC;
    img.alt = isDataHub ? 'Logo Kementerian Perhubungan' : 'Logo Perhubungan Shield';
    img.className = 'w-full h-full object-contain opacity-85 pointer-events-none select-none';
    iconFrame.appendChild(img);
  }
  iconBoxWrap.appendChild(iconFrame);
  card.appendChild(iconBoxWrap);

  const textCol = document.createElement('div');
  textCol.className = 'flex flex-col leading-none';

  const topRow = document.createElement('div');
  topRow.className = 'flex items-center gap-1';

  const codeSpan = document.createElement('span');
  codeSpan.className = `text-[11px] font-bold tracking-tight ${
    isDraggable ? 'text-sky-800' : isPresent ? 'text-blue-800' : 'text-slate-700'
  }`;
  codeSpan.textContent = isDraggable ? `✥ ${posko.code}` : posko.code;
  topRow.appendChild(codeSpan);

  const chatBadge = document.createElement('span');
  chatBadge.className =
    'inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-white/40 border border-slate-300/50 text-slate-800 text-[9px] font-semibold';
  if (latestDotColor) {
    const dot = document.createElement('span');
    dot.className = 'w-1.5 h-1.5 rounded-full shrink-0';
    dot.style.backgroundColor = latestDotColor;
    chatBadge.appendChild(dot);
  }
  const msgLabel = document.createElement('span');
  msgLabel.textContent = chatCount > 0 ? `💬 ${chatCount}` : '💬';
  chatBadge.appendChild(msgLabel);
  topRow.appendChild(chatBadge);

  textCol.appendChild(topRow);

  const subSpan = document.createElement('span');
  subSpan.className = `text-[9px] font-semibold mt-0.5 ${
    latestDotColor ? '' : isPresent ? 'text-blue-700' : 'text-slate-600'
  }`;
  if (latestDotColor) subSpan.style.color = latestDotColor;
  subSpan.textContent = latestCondition
    ? latestCondition
    : `${isPosPjl ? 'POS PJL' : isDataHub ? poskoTypeLabel : 'Pos'} · ${
        assignedCount > 0 ? `${assignedCount} ptgs` : isPresent ? 'Hadir' : 'Belum'
      }`;
  textCol.appendChild(subSpan);

  card.appendChild(textCol);
  col.appendChild(card);

  const pointer = document.createElement('div');
  pointer.className =
    'relative z-10 w-3 h-3 rotate-45 -mt-1.5 border-r-2 border-b-2 bg-white/92';
  pointer.style.borderColor = borderStroke;
  col.appendChild(pointer);

  const anchorDot = document.createElement('span');
  anchorDot.className = 'relative z-10 w-2.5 h-2.5 rounded-full border-2 border-white/75 shadow-sm -mt-0.5';
  anchorDot.style.backgroundColor = beaconColor;
  col.appendChild(anchorDot);

  root.appendChild(col);
  return root;
}

function buildOfficerMarkerElement(
  item: Attendance,
  isSelected: boolean,
  compact = false
): HTMLElement {
  const colors = statusPinColors(item.dutyStatus);
  const initials = item.officerName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || '')
    .join('');

  const root = document.createElement('div');
  root.className = 'relative w-0 h-0 pointer-events-auto cursor-pointer group';

  if (compact && !isSelected) {
    const dot = document.createElement('div');
    dot.className =
      'absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 w-[7px] h-[7px] rounded-full border-[1.5px] border-white shadow-xs transition-transform group-hover:scale-150';
    dot.style.backgroundColor = colors.border;
    root.appendChild(dot);
    return root;
  }

  const circle = document.createElement('div');
  circle.className = `absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center w-8 h-8 rounded-full border-2 text-[11px] font-bold shadow-sm transition-transform ${
    isSelected ? 'scale-125 ring-2 ring-slate-900/30' : 'hover:scale-110'
  }`;
  circle.style.backgroundColor = colors.bg;
  circle.style.borderColor = colors.border;
  circle.style.color = colors.text;
  circle.textContent = initials || 'DH';

  root.appendChild(circle);
  return root;
}

function buildCorridorAlertElement(corridor: BantenCorridorTrafficReport): HTMLElement {
  const isMacet = corridor.level === 'Macet';
  const root = document.createElement('div');
  root.className = 'relative w-0 h-0 pointer-events-auto cursor-pointer';

  const badge = document.createElement('div');
  badge.className = `absolute left-0 top-0 -translate-x-1/2 -translate-y-full px-2 py-1 rounded-lg border-2 shadow-sm text-[10px] font-bold flex items-center gap-1 whitespace-nowrap ${
    isMacet
      ? 'bg-red-600/50 text-white border-white/75 ring-2 ring-red-400/45'
      : 'bg-amber-500/50 text-slate-950 border-white/75 ring-2 ring-amber-300/45'
  }`;
  badge.textContent = `▲ ${corridor.level.toUpperCase()} +${corridor.delayMinutes}m`;

  root.appendChild(badge);
  return root;
}

function buildIncidentMarkerElement(incident: TomTomTrafficIncident): HTMLElement {
  const isSevere = incident.magnitudeOfDelay >= 3;
  const root = document.createElement('div');
  root.className = 'relative w-0 h-0 pointer-events-auto cursor-pointer';

  const pill = document.createElement('div');
  pill.className = `absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full border-2 border-white/85 shadow-sm flex items-center justify-center text-[11px] font-extrabold ${
    isSevere ? 'bg-red-600/55 text-white' : 'bg-amber-500/55 text-slate-950'
  }`;
  pill.textContent = '!';
  root.appendChild(pill);
  return root;
}

function buildFocusBeaconElement(label?: string): HTMLElement {
  const root = document.createElement('div');
  root.className = 'relative w-0 h-0 pointer-events-none select-none';

  const center = document.createElement('div');
  center.className = 'absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center';

  const r1 = document.createElement('span');
  r1.setAttribute('aria-hidden', 'true');
  r1.className = 'focus-target-ring';
  center.appendChild(r1);

  const r2 = document.createElement('span');
  r2.setAttribute('aria-hidden', 'true');
  r2.className = 'focus-target-ring-delay';
  center.appendChild(r2);

  const dot = document.createElement('span');
  dot.className =
    'relative z-10 w-3.5 h-3.5 rounded-full bg-amber-400 border-2 border-white shadow-md block';
  center.appendChild(dot);

  if (label) {
    const chip = document.createElement('div');
    chip.className =
      'absolute bottom-full mb-2 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-md bg-slate-900/90 text-amber-200 border border-amber-400/75 text-[10px] font-bold whitespace-nowrap shadow-md';
    chip.textContent = label.length > 34 ? `${label.slice(0, 33)}…` : label;
    center.appendChild(chip);
  }

  root.appendChild(center);
  return root;
}

function buildPickedCoordsElement(): HTMLElement {
  const root = document.createElement('div');
  root.className = 'relative w-0 h-0 pointer-events-none';

  const wrap = document.createElement('div');
  wrap.className = 'absolute left-0 top-0 -translate-x-1/2 -translate-y-full flex flex-col items-center';

  const label = document.createElement('div');
  label.className =
    'px-2 py-0.5 rounded bg-amber-600/92 text-white text-[11px] font-semibold shadow-sm whitespace-nowrap';
  label.textContent = 'Titik Pos Pam Baru';
  wrap.appendChild(label);

  const pin = document.createElement('div');
  pin.className = 'w-3.5 h-3.5 rounded-full bg-amber-500/75 border-2 border-white/80 shadow mt-0.5';
  wrap.appendChild(pin);

  root.appendChild(wrap);
  return root;
}

function buildPatrolReportMarkerElement(
  msg: PoskoChatMessage,
  isSelected: boolean,
  compact = false
): HTMLElement {
  const root = document.createElement('div');
  root.className = 'relative w-0 h-0 pointer-events-auto cursor-pointer group';
  const dotColor = getTrafficConditionDotColor(msg.condition);

  if (compact && !isSelected && msg.condition !== 'Kejadian Darurat') {
    const dot = document.createElement('div');
    dot.className =
      'absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 w-[7px] h-[7px] rounded-full border-[1.5px] border-white shadow-xs transition-transform group-hover:scale-150';
    dot.style.backgroundColor = dotColor;
    root.appendChild(dot);
    return root;
  }

  const wrap = document.createElement('div');
  wrap.className = `absolute left-0 top-0 -translate-x-1/2 -translate-y-full flex flex-col items-center transition-transform ${
    isSelected ? 'scale-110' : 'hover:scale-105'
  }`;

  const pill = document.createElement('div');
  pill.className =
    'px-2 py-0.5 rounded-full border-2 border-white/85 shadow-sm text-[10px] font-bold text-white whitespace-nowrap flex items-center gap-1';
  pill.style.backgroundColor = `${dotColor}80`;
  pill.textContent = `Patroli · ${msg.condition}`;
  wrap.appendChild(pill);

  const stem = document.createElement('div');
  stem.className = 'w-2.5 h-2.5 rotate-45 -mt-1.5 border-r-2 border-b-2 border-white/75';
  stem.style.backgroundColor = `${dotColor}80`;
  wrap.appendChild(stem);

  root.appendChild(wrap);
  return root;
}

type SelectedItem =
  | {kind: 'posko'; data: Posko}
  | {kind: 'officer'; data: Attendance}
  | {kind: 'traffic'; data: BantenCorridorTrafficReport}
  | {kind: 'incident'; data: TomTomTrafficIncident}
  | {kind: 'patrol_report'; data: PoskoChatMessage}
  | {kind: 'train'; tripId: string}
  | {kind: 'pjl'; pjlId: string}
  | {kind: 'station'; code: string}
  | {kind: 'asdp_vessel'; tripId: string}
  | {kind: 'banten_vessel'; vesselId: string}
  | {kind: 'banten_port'; portId: string}
  | {kind: 'alki_tss'; featureKind: MaritimeCorridorFeatureKind; clickLat?: number; clickLng?: number}
  | {kind: 'weather_region'; regionId: string}
  | {kind: 'marine_wave'; zoneId: string}
  | {kind: 'flight'; flightId: string}
  | {kind: 'airport'; airportId: AirportId}
  | {kind: 'reference_airfield'; airfieldId: string}
  | {kind: 'tsunami_quake'; quakeId: string}
  | {kind: 'evacuation_point'; tesId: string}
  | {kind: 'fire_report'; reportId: string}
  | {kind: 'fire_hotspot'; hotspotId: string}
  | {kind: 'damkar'; stationId: string}
  | {kind: 'freight_report'; reportId: string};

function getSelectedItemKey(item: SelectedItem | null): string {
  if (!item) return '';
  switch (item.kind) {
    case 'posko':
      return `posko:${item.data.id}`;
    case 'officer':
      return `officer:${item.data.id}`;
    case 'traffic':
      return `traffic:${item.data.id}`;
    case 'incident':
      return `incident:${item.data.id}`;
    case 'patrol_report':
      return `patrol_report:${item.data.id}`;
    case 'train':
      return `train:${item.tripId}`;
    case 'pjl':
      return `pjl:${item.pjlId}`;
    case 'station':
      return `station:${item.code}`;
    case 'asdp_vessel':
      return `asdp_vessel:${item.tripId}`;
    case 'banten_vessel':
      return `banten_vessel:${item.vesselId}`;
    case 'reference_airfield':
      return `reference_airfield:${item.airfieldId}`;
    case 'banten_port':
      return `banten_port:${item.portId}`;
    case 'alki_tss':
      return `alki_tss:${item.featureKind}:${item.clickLat ?? ''}:${item.clickLng ?? ''}`;
    case 'weather_region':
      return `weather_region:${item.regionId}`;
    case 'marine_wave':
      return `marine_wave:${item.zoneId}`;
    case 'flight':
      return `flight:${item.flightId}`;
    case 'airport':
      return `airport:${item.airportId}`;
    case 'tsunami_quake':
      return `tsunami_quake:${item.quakeId}`;
    case 'evacuation_point':
      return `evacuation_point:${item.tesId}`;
    case 'fire_report':
      return `fire_report:${item.reportId}`;
    case 'fire_hotspot':
      return `fire_hotspot:${item.hotspotId}`;
    case 'damkar':
      return `damkar:${item.stationId}`;
    case 'freight_report':
      return `freight_report:${item.reportId}`;
  }
}

type LiveMarkerEntry = {
  marker: L.Marker;
  sig: string;
  lat: number;
  lng: number;
  z: number;
  title: string;
  draggable?: boolean;
  onClick: () => void;
};

function upsertLiveMarker(
  group: L.LayerGroup,
  registry: Map<string, LiveMarkerEntry>,
  nextKeys: Set<string>,
  key: string,
  params: {
    lat: number;
    lng: number;
    z: number;
    sig: string;
    title: string;
    draggable?: boolean;
    buildElement: () => HTMLElement;
    onClick: () => void;
    onDragStart?: () => void;
    onDragEnd?: (ll: L.LatLng) => void;
  }
) {
  if (
    !Number.isFinite(params.lat) ||
    !Number.isFinite(params.lng) ||
    Math.abs(params.lat) > 90 ||
    Math.abs(params.lng) > 180
  ) {
    return;
  }
  nextKeys.add(key);
  const existing = registry.get(key);
  const isAttached = existing ? group.hasLayer(existing.marker) : false;
  if (existing && isAttached && Boolean(existing.draggable) === Boolean(params.draggable)) {
    existing.onClick = params.onClick;
    if (existing.lat !== params.lat || existing.lng !== params.lng) {
      existing.lat = params.lat;
      existing.lng = params.lng;
      existing.marker.setLatLng([params.lat, params.lng]);
    }
    if (existing.z !== params.z) {
      existing.z = params.z;
      existing.marker.setZIndexOffset(params.z);
    }
    if (existing.sig !== params.sig) {
      existing.sig = params.sig;
      existing.marker.setIcon(
        L.divIcon({
          html: params.buildElement(),
          className: 'dishub-leaflet-divicon',
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        })
      );
    }
    if (existing.title !== params.title) {
      existing.title = params.title;
      const el = existing.marker.getElement();
      if (el) el.title = params.title;
    }
    return;
  }
  if (existing) {
    if (group.hasLayer(existing.marker)) {
      group.removeLayer(existing.marker);
    }
    registry.delete(key);
  }
  const marker = L.marker([params.lat, params.lng], {
    icon: L.divIcon({
      html: params.buildElement(),
      className: 'dishub-leaflet-divicon',
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    }),
    draggable: Boolean(params.draggable),
    autoPan: Boolean(params.draggable),
    zIndexOffset: params.z,
    title: params.title,
  });
  const entry: LiveMarkerEntry = {
    marker,
    sig: params.sig,
    lat: params.lat,
    lng: params.lng,
    z: params.z,
    title: params.title,
    draggable: params.draggable,
    onClick: params.onClick,
  };
  marker.on('click', (e) => {
    L.DomEvent.stopPropagation(e);
    entry.onClick();
  });
  if (params.draggable) {
    marker.on('dragstart', () => params.onDragStart?.());
    marker.on('dragend', () => params.onDragEnd?.(marker.getLatLng()));
  }
  marker.addTo(group);
  registry.set(key, entry);
}

function pruneLiveMarkers(
  group: L.LayerGroup,
  registry: Map<string, LiveMarkerEntry>,
  nextKeys: Set<string>
) {
  for (const [key, entry] of registry.entries()) {
    if (!nextKeys.has(key)) {
      group.removeLayer(entry.marker);
      registry.delete(key);
    }
  }
}

function PoskoMapInner({
  poskos,
  attendances,
  assignments = [],
  activeOperation = null,
  shiftConfig = null,
  poskoChats = [],
  isAuthenticated = false,
  currentUserUid = null,
  userBadge = null,
  isAdmin = false,
  effectiveDutyCategory,
  onSendPoskoChat,
  onDeletePoskoChat,
  onBackupChatToDrive,
  backingUpChatId = null,
  focusTarget,
  pickModeLabel,
  pickedCoords,
  onMapPick,
  onSelectAttendance,
  onSelectPosko,
  trafficRefreshTrigger = 0,
  onBantenTrafficUpdate,
  onTomTomIncidentsUpdate,
  fullBleed = false,
  enableTrafficMonitor = true,
  trafficLayerEnabled: controlledTrafficLayer,
  onTrafficLayerChange,
  railwaySnapshot = null,
  railwayLayerEnabled = true,
  freightLayerEnabled = true,
  onOpenQuickFreightReport,
  asdpSnapshot = null,
  asdpLayerEnabled = true,
  alkiLayerEnabled = true,
  vesselFilter = 'ALL',
  tuksLayerEnabled = true,
  tpiLayerEnabled = false,
  selectedPortId = null,
  onOpenAsdpSchedule,
  weatherSnapshot = null,
  weatherLayerEnabled = true,
  onOpenWeatherModal,
  flightSnapshot = null,
  flightLayerEnabled = true,
  refAirfieldsLayerEnabled = true,
  onOpenFlightSchedule,
  tsunamiSnapshot = null,
  tsunamiLayerEnabled = true,
  onOpenTsunamiModal,
  fireSnapshot = null,
  fireLayerEnabled = true,
  onOpenFireModal,
  onOpenQuickFireReport,
  adminDragMode = false,
  onMovePoskoCoords,
  onMoveRailwayPointCoords,
  onResetRailwayPointCoords,
  heightClassName = 'h-[440px] lg:h-[520px]',
  zoomControlClassName,
}: PoskoMapProps) {
  const {isDark} = useTheme();
  const tomTomKey = getTomTomApiKey();
  const [tomTomLocked, setTomTomLocked] = useState<'quota' | 'invalid_key' | null>(() =>
    getTomTomLockReason()
  );

  const [selectedItem, setSelectedItem] = useState<SelectedItem | null>(null);
  const [poskoPopupTab, setPoskoPopupTab] = useState<'chat' | 'info'>('chat');
  const [mapZoom, setMapZoom] = useState<number>(focusTarget?.zoom ?? 11);
  const [scheduleClockNow, setScheduleClockNow] = useState<Date>(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => {
      setScheduleClockNow(new Date());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const activeScheduleInfo = useMemo(
    () =>
      getActiveScheduleDateAndShift({
        operation: activeOperation,
        shiftConfig,
        now: scheduleClockNow,
      }),
    [activeOperation, shiftConfig, scheduleClockNow]
  );

  const scheduleVisiblePoskos = useMemo(
    () =>
      filterPoskosActiveForSptSchedule({
        poskos,
        operation: activeOperation,
        assignments,
        shiftConfig,
        now: scheduleClockNow,
      }),
    [poskos, activeOperation, assignments, shiftConfig, scheduleClockNow]
  );

  const scheduleVisiblePoskoIdSet = useMemo(
    () => new Set(scheduleVisiblePoskos.map((p) => p.id)),
    [scheduleVisiblePoskos]
  );

  const [internalTrafficLayerEnabled, setInternalTrafficLayerEnabled] = useState(true);
  const trafficLayerEnabled =
    controlledTrafficLayer !== undefined ? controlledTrafficLayer : internalTrafficLayerEnabled;

  const setTrafficLayerEnabled = useCallback(
    (updater: boolean | ((prev: boolean) => boolean)) => {
      const next =
        typeof updater === 'function' ? updater(trafficLayerEnabled) : updater;
      if (controlledTrafficLayer === undefined) {
        setInternalTrafficLayerEnabled(next);
      }
      onTrafficLayerChange?.(next);
    },
    [controlledTrafficLayer, trafficLayerEnabled, onTrafficLayerChange]
  );

  const [localRefreshNonce, setLocalRefreshNonce] = useState(0);
  const [corridorGeometries, setCorridorGeometries] = useState<CorridorGeometryRecord>(
    () => ({...cachedCorridorGeometries})
  );
  const [tomTomIncidents, setTomTomIncidents] = useState<TomTomTrafficIncident[]>([]);
  const [trafficSnapshot, setTrafficSnapshot] = useState<BantenTrafficSnapshot>({
    corridors: [],
    lastCheckedAt: null,
    loading: false,
    error: null,
  });

  const handleTrafficSnapshot = useCallback((incoming: BantenTrafficSnapshot) => {
    setTrafficSnapshot((prev) => ({
      corridors: incoming.loading ? prev.corridors : incoming.corridors,
      lastCheckedAt: incoming.lastCheckedAt ?? prev.lastCheckedAt,
      loading: incoming.loading,
      error: incoming.error,
    }));
  }, []);

  const handleCorridorGeometries = useCallback((next: CorridorGeometryRecord) => {
    setCorridorGeometries({...next});
  }, []);

  const onBantenTrafficUpdateRef = useRef(onBantenTrafficUpdate);
  const onTomTomIncidentsUpdateRef = useRef(onTomTomIncidentsUpdate);
  onBantenTrafficUpdateRef.current = onBantenTrafficUpdate;
  onTomTomIncidentsUpdateRef.current = onTomTomIncidentsUpdate;

  useEffect(() => {
    onBantenTrafficUpdateRef.current?.(trafficSnapshot);
  }, [trafficSnapshot]);

  useEffect(() => {
    onTomTomIncidentsUpdateRef.current?.(tomTomIncidents);
  }, [tomTomIncidents]);

  useEffect(() => {
    const onQuotaEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{reason?: 'quota' | 'invalid_key'}>).detail;
      setTomTomLocked(detail?.reason || getTomTomLockReason() || 'quota');
    };
    window.addEventListener('tomtom-quota-exceeded', onQuotaEvent);
    return () => window.removeEventListener('tomtom-quota-exceeded', onQuotaEvent);
  }, []);

  const combinedRefreshNonce = trafficRefreshTrigger + localRefreshNonce;

  const macetCorridors = useMemo(
    () => trafficSnapshot.corridors.filter((c) => c.level === 'Macet'),
    [trafficSnapshot.corridors]
  );
  const padatCorridors = useMemo(
    () => trafficSnapshot.corridors.filter((c) => c.level === 'Padat'),
    [trafficSnapshot.corridors]
  );
  const alertMapCorridors = useMemo(
    () => trafficSnapshot.corridors.filter((c) => c.level === 'Macet' || c.level === 'Padat'),
    [trafficSnapshot.corridors]
  );

  const corridorsToDraw = useMemo(() => {
    if (trafficSnapshot.corridors.length > 0) {
      return trafficSnapshot.corridors;
    }
    return BANTEN_TRAFFIC_CORRIDORS.map((c) => ({
      ...c,
      distanceMeters: 0,
      durationSeconds: 0,
      staticDurationSeconds: 0,
      delayMinutes: 0,
      ratio: 1,
      level: 'Lancar' as const,
    }));
  }, [trafficSnapshot.corridors]);

  const chatsByPosko = useMemo(() => {
    const grouped: Record<string, PoskoChatMessage[]> = {};
    for (const msg of poskoChats) {
      if (!grouped[msg.poskoId]) grouped[msg.poskoId] = [];
      grouped[msg.poskoId].push(msg);
    }
    return grouped;
  }, [poskoChats]);

  const liveScheduleAttendances = useMemo(
    () =>
      filterAttendancesForActiveSchedule({
        attendances,
        visiblePoskoIds: scheduleVisiblePoskoIdSet,
        operation: activeOperation,
        shiftConfig,
        now: scheduleClockNow,
      }),
    [attendances, scheduleVisiblePoskoIdSet, activeOperation, shiftConfig, scheduleClockNow]
  );

  const sortedAttendances = useMemo(
    () =>
      liveScheduleAttendances.map((a, idx) => ({
        item: a,
        zIndex: 400 + (liveScheduleAttendances.length - idx),
      })),
    [liveScheduleAttendances]
  );

  // Refs for Leaflet map, layers, and React portal popup
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseTileLayerRef = useRef<L.TileLayer | null>(null);
  const trafficTileLayerRef = useRef<L.TileLayer | null>(null);
  const geofenceLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const corridorLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const railTrackLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const railLiveLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const railLiveMarkersRef = useRef<Map<string, LiveMarkerEntry>>(new Map());
  const alkiTssLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const asdpRouteLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const asdpLiveLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const asdpLiveMarkersRef = useRef<Map<string, LiveMarkerEntry>>(new Map());
  const flightCorridorLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const flightLiveLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const flightLiveMarkersRef = useRef<Map<string, LiveMarkerEntry>>(new Map());
  const weatherLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const tsunamiLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const fireLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const poskoLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const officerLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const patrolReportLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const alertLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const pickLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const focusRingLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const selectedLatLngRef = useRef<[number, number] | null>(null);
  const hasCenteredOnPoskosRef = useRef(false);
  const tileProbeInFlightRef = useRef(false);

  const [markerPixel, setMarkerPixel] = useState<{x: number; y: number} | null>(null);
  const syncMarkerPixel = useCallback(() => {
    const map = mapRef.current;
    const ll = selectedLatLngRef.current;
    if (!map || !ll) {
      setMarkerPixel(null);
      return;
    }
    const pt = map.latLngToContainerPoint(ll);
    if (Number.isFinite(pt.x) && Number.isFinite(pt.y)) {
      setMarkerPixel({x: pt.x, y: pt.y});
    }
  }, []);
  const syncMarkerPixelRef = useRef(syncMarkerPixel);
  syncMarkerPixelRef.current = syncMarkerPixel;
  const [activeFocusHighlight, setActiveFocusHighlight] = useState<{
    lat: number;
    lng: number;
    label?: string;
    targetKind?: MapFocusEntityKind;
    targetId?: string;
    nonce: number;
  } | null>(null);

  const canAdminDrag = Boolean(isAdmin && adminDragMode && !onMapPick);
  const activeMarkerDragRef = useRef(false);

  const onMapPickRef = useRef(onMapPick);
  const onSelectPoskoRef = useRef(onSelectPosko);
  const onSelectAttendanceRef = useRef(onSelectAttendance);
  const onMovePoskoCoordsRef = useRef(onMovePoskoCoords);
  const onMoveRailwayPointCoordsRef = useRef(onMoveRailwayPointCoords);

  useEffect(() => {
    onMapPickRef.current = onMapPick;
    onSelectPoskoRef.current = onSelectPosko;
    onSelectAttendanceRef.current = onSelectAttendance;
    onMovePoskoCoordsRef.current = onMovePoskoCoords;
    onMoveRailwayPointCoordsRef.current = onMoveRailwayPointCoords;
  }, [
    onMapPick,
    onSelectPosko,
    onSelectAttendance,
    onMovePoskoCoords,
    onMoveRailwayPointCoords,
  ]);

  // 1. Initialize Leaflet Map instance once
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container) return;

    const map = L.map(container, {
      center: [
        focusTarget?.lat ?? DEFAULT_CENTER.lat,
        focusTarget?.lng ?? DEFAULT_CENTER.lng,
      ],
      zoom: focusTarget?.zoom ?? (fullBleed ? 10 : 11),
      zoomControl: false,
      attributionControl: true,
      maxZoom: 19,
      minZoom: 5,
    });

    map.attributionControl.setPrefix('');

    // Dedicated z-index panes so railway lines stay crisp above road corridors/geofences and below markers/popups
    const geofencePane = map.createPane('dishubGeofencePane');
    geofencePane.style.zIndex = '380';
    const roadCorridorPane = map.createPane('dishubRoadCorridorPane');
    roadCorridorPane.style.zIndex = '415';
    const railTrackPane = map.createPane('dishubRailTrackPane');
    railTrackPane.style.zIndex = '435';

    const geofences = L.layerGroup().addTo(map);
    const corridors = L.layerGroup().addTo(map);
    const railTrackLayer = L.layerGroup().addTo(map);
    const alkiTssLayer = L.layerGroup().addTo(map);
    const asdpRouteLayer = L.layerGroup().addTo(map);
    const poskoLayer = L.layerGroup().addTo(map);
    const officerLayer = L.layerGroup().addTo(map);
    const patrolReportLayer = L.layerGroup().addTo(map);
    const railLiveLayer = L.layerGroup().addTo(map);
    const asdpLiveLayer = L.layerGroup().addTo(map);
    const flightCorridorLayer = L.layerGroup().addTo(map);
    const flightLiveLayer = L.layerGroup().addTo(map);
    const weatherLayer = L.layerGroup().addTo(map);
    const tsunamiLayer = L.layerGroup().addTo(map);
    const fireLayer = L.layerGroup().addTo(map);
    const alertLayer = L.layerGroup().addTo(map);
    const pickLayer = L.layerGroup().addTo(map);
    const focusRingLayer = L.layerGroup().addTo(map);

    geofenceLayerGroupRef.current = geofences;
    corridorLayerGroupRef.current = corridors;
    railTrackLayerGroupRef.current = railTrackLayer;
    alkiTssLayerGroupRef.current = alkiTssLayer;
    asdpRouteLayerGroupRef.current = asdpRouteLayer;
    poskoLayerGroupRef.current = poskoLayer;
    officerLayerGroupRef.current = officerLayer;
    patrolReportLayerGroupRef.current = patrolReportLayer;
    railLiveLayerGroupRef.current = railLiveLayer;
    asdpLiveLayerGroupRef.current = asdpLiveLayer;
    flightCorridorLayerGroupRef.current = flightCorridorLayer;
    flightLiveLayerGroupRef.current = flightLiveLayer;
    weatherLayerGroupRef.current = weatherLayer;
    tsunamiLayerGroupRef.current = tsunamiLayer;
    fireLayerGroupRef.current = fireLayer;
    alertLayerGroupRef.current = alertLayer;
    pickLayerGroupRef.current = pickLayer;
    focusRingLayerGroupRef.current = focusRingLayer;

    const handleViewportChange = () => {
      syncMarkerPixelRef.current();
    };

    map.on('move', handleViewportChange);
    map.on('zoom', handleViewportChange);
    map.on('viewreset', handleViewportChange);
    map.on('resize', handleViewportChange);

    map.on('zoomend', () => {
      setMapZoom(Math.round(map.getZoom()));
      syncMarkerPixelRef.current();
    });

    map.on('click', (ev: L.LeafletMouseEvent) => {
      if (onMapPickRef.current) {
        onMapPickRef.current({
          lat: Number(ev.latlng.lat.toFixed(6)),
          lng: Number(ev.latlng.lng.toFixed(6)),
        });
        return;
      }
      setSelectedItem(null);
    });

    mapRef.current = map;

    // Ensure crisp layout after container transitions
    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize({animate: false});
      syncMarkerPixelRef.current();
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      map.off('move', handleViewportChange);
      map.off('zoom', handleViewportChange);
      map.off('viewreset', handleViewportChange);
      map.off('resize', handleViewportChange);
      map.remove();
      mapRef.current = null;
      baseTileLayerRef.current = null;
      trafficTileLayerRef.current = null;
      railLiveMarkersRef.current.clear();
      asdpLiveMarkersRef.current.clear();
      flightLiveMarkersRef.current.clear();
      geofenceLayerGroupRef.current = null;
      corridorLayerGroupRef.current = null;
      railTrackLayerGroupRef.current = null;
      railLiveLayerGroupRef.current = null;
      alkiTssLayerGroupRef.current = null;
      asdpRouteLayerGroupRef.current = null;
      asdpLiveLayerGroupRef.current = null;
      flightCorridorLayerGroupRef.current = null;
      flightLiveLayerGroupRef.current = null;
      weatherLayerGroupRef.current = null;
      tsunamiLayerGroupRef.current = null;
      fireLayerGroupRef.current = null;
      poskoLayerGroupRef.current = null;
      officerLayerGroupRef.current = null;
      patrolReportLayerGroupRef.current = null;
      alertLayerGroupRef.current = null;
      pickLayerGroupRef.current = null;
      focusRingLayerGroupRef.current = null;
    };
  }, []);

  // 2. Sync Cursor when in Map Pick Mode
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container) return;
    container.style.cursor = onMapPick ? 'crosshair' : '';
  }, [onMapPick]);

  // 3. Base Map Tile Layer (OpenStreetMap 100% Free, No API Key, with Esri fallback)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (baseTileLayerRef.current) {
      map.removeLayer(baseTileLayerRef.current);
      baseTileLayerRef.current = null;
    }

    let switchedToFallback = false;
    let errorCount = 0;

    const baseLayer = L.tileLayer(OSM_TILE_URL, {
      attribution: OSM_ATTRIBUTION,
      maxZoom: 19,
      zIndex: 100,
      className: isDark ? 'dishub-osm-dark-tiles' : '',
    });

    baseLayer.on('tileerror', () => {
      errorCount += 1;
      if (!switchedToFallback && errorCount >= 4 && mapRef.current === map) {
        switchedToFallback = true;
        map.removeLayer(baseLayer);
        const fallbackLayer = L.tileLayer(ESRI_STREET_FALLBACK_URL, {
          attribution: ESRI_ATTRIBUTION,
          maxZoom: 19,
          zIndex: 100,
          className: isDark ? 'dishub-osm-dark-tiles' : '',
        });
        fallbackLayer.addTo(map);
        baseTileLayerRef.current = fallbackLayer;
      }
    });

    baseLayer.addTo(map);
    baseTileLayerRef.current = baseLayer;
  }, [isDark]);

  // 4. TomTom Real-Time Traffic Flow Tile Overlay (Free Tier Key, Auto-Stops on Quota Hit)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (trafficTileLayerRef.current) {
      map.removeLayer(trafficTileLayerRef.current);
      trafficTileLayerRef.current = null;
    }

    if (!trafficLayerEnabled || !tomTomKey || tomTomLocked) {
      return;
    }

    const style = isDark ? 'relative0-dark' : 'relative0';
    const trafficUrl = `https://api.tomtom.com/traffic/map/4/tile/flow/${style}/{z}/{x}/{y}.png?key=${encodeURIComponent(
      tomTomKey
    )}`;

    const trafficLayer = L.tileLayer(trafficUrl, {
      attribution:
        '&copy; <a href="https://developer.tomtom.com/" target="_blank" rel="noopener noreferrer">TomTom Traffic</a>',
      maxNativeZoom: 22,
      maxZoom: 20,
      opacity: 0.85,
      zIndex: 400,
    });

    trafficLayer.on('tileerror', (ev: L.TileErrorEvent) => {
      if (tileProbeInFlightRef.current || getTomTomLockReason()) return;
      const src = ev.tile?.src;
      if (!src) return;
      tileProbeInFlightRef.current = true;
      void fetch(src)
        .then((res) => {
          if (res.status === 429) {
            lockTomTomQuota('quota');
          } else if (res.status === 403 || res.status === 401) {
            lockTomTomQuota('invalid_key');
          }
        })
        .catch(() => {
          // Ignore transient network errors
        })
        .finally(() => {
          tileProbeInFlightRef.current = false;
        });
    });

    trafficLayer.addTo(map);
    trafficTileLayerRef.current = trafficLayer;

    return () => {
      if (mapRef.current && trafficLayer) {
        mapRef.current.removeLayer(trafficLayer);
      }
      if (trafficTileLayerRef.current === trafficLayer) {
        trafficTileLayerRef.current = null;
      }
    };
  }, [trafficLayerEnabled, tomTomKey, tomTomLocked, isDark]);

  // 5. Center on first loaded Posko or handle external focusTarget
  useEffect(() => {
    const map = mapRef.current;
    if (!map || focusTarget || hasCenteredOnPoskosRef.current) return;
    if (scheduleVisiblePoskos.length > 0) {
      hasCenteredOnPoskosRef.current = true;
      const initialZoom = fullBleed ? 10 : 11;
      map.setView([scheduleVisiblePoskos[0].lat, scheduleVisiblePoskos[0].lng], initialZoom, {
        animate: true,
      });
      setMapZoom(initialZoom);
    }
  }, [scheduleVisiblePoskos, focusTarget, fullBleed]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusTarget) return;
    hasCenteredOnPoskosRef.current = true;
    const nextZoom = focusTarget.zoom ?? Math.max(Math.round(map.getZoom()), 14);
    map.setView([focusTarget.lat, focusTarget.lng], nextZoom, {animate: true});
    setMapZoom(nextZoom);

    setActiveFocusHighlight({
      lat: focusTarget.lat,
      lng: focusTarget.lng,
      label: focusTarget.label,
      targetKind: focusTarget.targetKind,
      targetId: focusTarget.targetId,
      nonce: focusTarget.focusNonce ?? Date.now(),
    });
    const timer = window.setTimeout(() => {
      setActiveFocusHighlight(null);
    }, 7000);
    return () => window.clearTimeout(timer);
  }, [focusTarget]);

  // 6. Render Geofence Circles
  useEffect(() => {
    const group = geofenceLayerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    for (const p of scheduleVisiblePoskos) {
      L.circle([p.lat, p.lng], {
        pane: 'dishubGeofencePane',
        radius: p.radiusMeters,
        color: '#0369a1',
        opacity: 0.7,
        weight: 1.5,
        fillColor: '#0284c7',
        fillOpacity: 0.12,
        interactive: false,
      }).addTo(group);
    }
  }, [scheduleVisiblePoskos]);

  // 7. Render Banten Corridor Polylines & Alerts
  useEffect(() => {
    const corridorGroup = corridorLayerGroupRef.current;
    const alertGroup = alertLayerGroupRef.current;
    if (!corridorGroup || !alertGroup) return;

    corridorGroup.clearLayers();
    alertGroup.clearLayers();

    if (trafficLayerEnabled) {
      for (const corridor of corridorsToDraw) {
        const path = corridorGeometries[corridor.id] ?? [corridor.origin, corridor.destination];
        const latLngs: L.LatLngExpression[] = path.map((pt) => [pt.lat, pt.lng]);
        const strokeColor =
          corridor.level === 'Macet'
            ? '#dc2626'
            : corridor.level === 'Padat'
              ? '#f59e0b'
              : '#10b981';

        const line = L.polyline(latLngs, {
          pane: 'dishubRoadCorridorPane',
          color: strokeColor,
          opacity: corridor.level === 'Lancar' ? 0.68 : 0.88,
          weight: corridor.level === 'Lancar' ? 4 : 5.5,
        });

        line.on('click', (e: L.LeafletMouseEvent) => {
          L.DomEvent.stopPropagation(e);
          if (onMapPickRef.current) {
            onMapPickRef.current({
              lat: Number(e.latlng.lat.toFixed(6)),
              lng: Number(e.latlng.lng.toFixed(6)),
            });
            return;
          }
          if (corridor.durationSeconds > 0) {
            setSelectedItem({kind: 'traffic', data: corridor});
          }
        });

        line.addTo(corridorGroup);
      }

      for (const corridor of alertMapCorridors) {
        const marker = L.marker([corridor.focus.lat, corridor.focus.lng], {
          icon: L.divIcon({
            html: buildCorridorAlertElement(corridor),
            className: 'dishub-leaflet-divicon',
            iconSize: [0, 0],
            iconAnchor: [0, 0],
          }),
          zIndexOffset: corridor.level === 'Macet' ? 1500 : 900,
        });
        marker.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          setSelectedItem({kind: 'traffic', data: corridor});
        });
        marker.addTo(alertGroup);
      }
    }

    // Also render real-time TomTom Traffic Incidents when active
    if (trafficLayerEnabled && !tomTomLocked) {
      for (const incident of tomTomIncidents) {
        const incMarker = L.marker([incident.lat, incident.lng], {
          icon: L.divIcon({
            html: buildIncidentMarkerElement(incident),
            className: 'dishub-leaflet-divicon',
            iconSize: [0, 0],
            iconAnchor: [0, 0],
          }),
          zIndexOffset: 1350,
          title: incident.title,
        });
        incMarker.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          setSelectedItem({kind: 'incident', data: incident});
        });
        incMarker.addTo(alertGroup);
      }
    }
  }, [
    corridorsToDraw,
    corridorGeometries,
    alertMapCorridors,
    tomTomIncidents,
    trafficLayerEnabled,
    tomTomLocked,
  ]);

  const blinkingPjlKey = useMemo(() => {
    if (!railwayLayerEnabled || !railwaySnapshot) return '';
    return railwaySnapshot.pjlStates
      .filter((p) => p.isBlinking)
      .map((p) => p.id)
      .join(',');
  }, [railwayLayerEnabled, railwaySnapshot]);

  const railwaySnapshotRef = useRef(railwaySnapshot);
  railwaySnapshotRef.current = railwaySnapshot;

  const asdpSnapshotRef = useRef(asdpSnapshot);
  asdpSnapshotRef.current = asdpSnapshot;

  const onOpenAsdpScheduleRef = useRef(onOpenAsdpSchedule);
  onOpenAsdpScheduleRef.current = onOpenAsdpSchedule;

  const weatherSnapshotRef = useRef(weatherSnapshot);
  weatherSnapshotRef.current = weatherSnapshot;

  const onOpenWeatherModalRef = useRef(onOpenWeatherModal);
  onOpenWeatherModalRef.current = onOpenWeatherModal;

  const flightSnapshotRef = useRef(flightSnapshot);
  flightSnapshotRef.current = flightSnapshot;

  const onOpenFlightScheduleRef = useRef(onOpenFlightSchedule);
  onOpenFlightScheduleRef.current = onOpenFlightSchedule;

  const tsunamiSnapshotRef = useRef(tsunamiSnapshot);
  tsunamiSnapshotRef.current = tsunamiSnapshot;

  const onOpenTsunamiModalRef = useRef(onOpenTsunamiModal);
  onOpenTsunamiModalRef.current = onOpenTsunamiModal;

  const fireSnapshotRef = useRef(fireSnapshot);
  fireSnapshotRef.current = fireSnapshot;

  const onOpenFireModalRef = useRef(onOpenFireModal);
  onOpenFireModalRef.current = onOpenFireModal;

  const officerFireReports = useMemo(
    () => extractOfficerFireReports(poskoChats, poskos),
    [poskoChats, poskos]
  );
  const officerFireReportsRef = useRef(officerFireReports);
  officerFireReportsRef.current = officerFireReports;

  const railwayStations = railwaySnapshot?.stations ?? BANTEN_RAILWAY_STATIONS;
  const stationsRef = useRef(railwayStations);
  stationsRef.current = railwayStations;
  const stationOverridesSig = useMemo(
    () => railwayStations.map((s) => `${s.code}:${s.lat}:${s.lng}:${s.isOverridden ? 1 : 0}`).join('|'),
    [railwayStations]
  );

  // 8. Render Posko & Simpul Data Markers (Active per SPT Schedule & Active Shift Counts)
  useEffect(() => {
    const group = poskoLayerGroupRef.current;
    if (!group) return;
    group.clearLayers();
    const pjlList = railwaySnapshotRef.current?.pjlStates ?? [];

    scheduleVisiblePoskos.forEach((posko, idx) => {
      const isSelected = selectedItem?.kind === 'posko' && selectedItem.data.id === posko.id;
      const isFocusHighlighted =
        activeFocusHighlight?.targetKind === 'posko' && activeFocusHighlight.targetId === posko.id;
      const isPresent = hasPoskoAttendanceForActiveShift({
        poskoId: posko.id,
        attendances,
        operation: activeOperation,
        shiftConfig,
        now: scheduleClockNow,
      });
      const isDataHub = isPassengerLocationType(posko.type);
      const assignedCount = getPoskoScheduledAssignmentsForNow({
        poskoId: posko.id,
        assignments,
        operation: activeOperation,
        shiftConfig,
        now: scheduleClockNow,
      }).length;
      const poskoChatList = chatsByPosko[posko.id] || [];
      const latestChat =
        poskoChatList.length > 0 ? poskoChatList[poskoChatList.length - 1] : null;
      const matchedPjl =
        railwayLayerEnabled && isPosPjlType(posko.type)
          ? findMatchingPjlStateForCoords(posko.lat, posko.lng, pjlList, 350)
          : null;
      const pjlBlinkingColor = matchedPjl?.isBlinking ? '#DC2626' : null;
      const latestDotColor =
        pjlBlinkingColor || (latestChat ? getTrafficConditionDotColor(latestChat.condition) : null);
      const isEmergency = Boolean(
        matchedPjl?.isBlinking || latestChat?.condition === 'Kejadian Darurat'
      );
      const isCompactZoom = mapZoom <= 11 && !isSelected && !canAdminDrag && !isFocusHighlighted;

      const htmlEl = isCompactZoom
        ? buildPoskoCompactIconElement(
            posko,
            latestDotColor,
            canAdminDrag,
            isPresent,
            isEmergency,
            isFocusHighlighted
          )
        : buildPoskoDetailedIconElement({
            posko,
            isSelected,
            isPresent,
            isDataHub,
            assignedCount,
            chatCount: poskoChatList.length,
            latestCondition: matchedPjl?.isBlinking
              ? `⚠️ ${matchedPjl.nearestAlert?.trainNumber || 'KERETA'} MENDEKAT`
              : latestChat
                ? latestChat.condition
                : null,
            latestDotColor,
            isDraggable: canAdminDrag,
            isFocusHighlighted,
          });

      if (matchedPjl?.isBlinking) {
        htmlEl.classList.add('dishub-pjl-danger-blink');
      }

      const marker = L.marker([posko.lat, posko.lng], {
        icon: L.divIcon({
          html: htmlEl,
          className: 'dishub-leaflet-divicon',
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        }),
        draggable: canAdminDrag,
        autoPan: true,
        zIndexOffset: isFocusHighlighted
          ? 3100
          : matchedPjl?.isBlinking
            ? 2250
            : isSelected
              ? 2000
              : isPresent
                ? 220 + idx
                : 50 + idx,
        title: `${posko.code} - ${posko.name} (${
          isPresent ? 'Sudah Hadir' : 'Belum Hadir'
        })${latestChat ? ` · ${latestChat.condition}` : ''}${
          canAdminDrag ? ' · Seret titik untuk geser geotag' : ''
        }`,
      });

      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        if (onMapPickRef.current) {
          onMapPickRef.current({
            lat: Number(posko.lat.toFixed(6)),
            lng: Number(posko.lng.toFixed(6)),
          });
          return;
        }
        setPoskoPopupTab('chat');
        setSelectedItem({kind: 'posko', data: posko});
        onSelectPoskoRef.current?.(posko);
      });

      if (canAdminDrag) {
        marker.on('dragstart', () => {
          activeMarkerDragRef.current = true;
        });
        marker.on('dragend', () => {
          activeMarkerDragRef.current = false;
          const ll = marker.getLatLng();
          void onMovePoskoCoordsRef.current?.(
            posko,
            Number(ll.lat.toFixed(6)),
            Number(ll.lng.toFixed(6))
          );
        });
      }

      marker.addTo(group);
    });
  }, [
    scheduleVisiblePoskos,
    attendances,
    assignments,
    activeOperation,
    shiftConfig,
    scheduleClockNow,
    chatsByPosko,
    selectedItem,
    activeFocusHighlight,
    mapZoom,
    railwayLayerEnabled,
    blinkingPjlKey,
    canAdminDrag,
  ]);

  // 8b. Render Classic Curved OSM Railway Track Polylines & Station Markers
  const pickModeActive = Boolean(onMapPick);
  useEffect(() => {
    const group = railTrackLayerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (!railwayLayerEnabled) return;

    const isZoomedOut = mapZoom <= 11;
    const isCloseZoom = mapZoom >= 14;
    const haloWeight = isZoomedOut ? 5 : isCloseZoom ? 7.4 : 6;
    const haloOpacity = isDark ? 0.34 : 0.68;
    const haloColor = isDark ? '#0F172A' : '#FFFFFF';
    const bedWeight = isZoomedOut ? 3.2 : isCloseZoom ? 5 : 4.2;
    const bedOpacity = isZoomedOut ? 0.86 : 0.94;
    const dashWeight = isZoomedOut ? 1.3 : isCloseZoom ? 2.1 : 1.7;
    const dashPattern = isZoomedOut ? '5 6' : isCloseZoom ? '8 7' : '6 6';

    const addStyledRailTrack = (
      coords: L.LatLngExpression[],
      options: {
        bedColor: string;
        dashColor: string;
        tooltip?: string;
        weightDelta?: number;
      }
    ) => {
      const delta = options.weightDelta ?? 0;
      L.polyline(coords, {
        pane: 'dishubRailTrackPane',
        color: haloColor,
        weight: Math.max(4, haloWeight + delta),
        opacity: haloOpacity,
        lineCap: 'round',
        lineJoin: 'round',
        smoothFactor: 0.45,
        interactive: false,
      }).addTo(group);

      const bed = L.polyline(coords, {
        pane: 'dishubRailTrackPane',
        color: options.bedColor,
        weight: Math.max(2.6, bedWeight + delta),
        opacity: bedOpacity,
        lineCap: 'butt',
        lineJoin: 'round',
        smoothFactor: 0.45,
        interactive: !pickModeActive,
      });
      if (!pickModeActive && options.tooltip) {
        bed.bindTooltip(options.tooltip, {sticky: true});
      }
      bed.addTo(group);

      L.polyline(coords, {
        pane: 'dishubRailTrackPane',
        color: options.dashColor,
        weight: dashWeight,
        opacity: 0.95,
        dashArray: dashPattern,
        lineCap: 'butt',
        lineJoin: 'round',
        smoothFactor: 0.45,
        interactive: false,
      }).addTo(group);
    };

    // Koridor KRL Commuter Line (Tanah Abang ↔ Rangkasbitung · Double Track)
    const krlLatLngs: L.LatLngExpression[] = KRL_RANGKASBITUNG_POLYLINE.map((p) => [
      p.lat,
      p.lng,
    ]);
    addStyledRailTrack(krlLatLngs, {
      bedColor: '#334155',
      dashColor: '#F8FAFC',
      tooltip: 'KRL Commuter Line (Tanah Abang – Rangkasbitung · Double Track)',
    });

    // Koridor KA Lokal Merak (Rangkasbitung ↔ Merak · Single Track, transit di St. Rangkasbitung)
    const lokalMerakLatLngs: L.LatLngExpression[] = KA_LOKAL_MERAK_POLYLINE.map((p) => [
      p.lat,
      p.lng,
    ]);
    addStyledRailTrack(lokalMerakLatLngs, {
      bedColor: '#0369A1',
      dashColor: '#E0F2FE',
      tooltip: 'KA Lokal Merak (Rangkasbitung – Merak · Single Track)',
    });

    // Tangerang Main Corridor (Poris – Batu Ceper – Tanah Tinggi – Tangerang)
    const tangerangLatLngs: L.LatLngExpression[] = TANGERANG_MAIN_RAIL_POLYLINE.map((p) => [
      p.lat,
      p.lng,
    ]);
    addStyledRailTrack(tangerangLatLngs, {
      bedColor: '#0F766E',
      dashColor: '#F0FDFA',
      tooltip: 'Koridor Rel Tangerang (Poris – Batu Ceper – Tangerang)',
    });

    // Bandara Soekarno-Hatta Branch (Batu Ceper – Perimeter Selatan – Bandara SHIA / BST)
    const bandaraLatLngs: L.LatLngExpression[] = BANDARA_SOETTA_RAIL_POLYLINE.map((p) => [
      p.lat,
      p.lng,
    ]);
    addStyledRailTrack(bandaraLatLngs, {
      bedColor: '#0891B2',
      dashColor: '#ECFEFF',
      tooltip: 'Jalur KA Bandara Soekarno-Hatta (BST – Batu Ceper – Duri – Tanah Abang)',
      weightDelta: -0.3,
    });

    // Kalideres – Rawa Buaya – Pesing – Grogol – Duri – Tanah Abang Connector
    const duriThbLatLngs: L.LatLngExpression[] = DURI_TANAH_ABANG_RAIL_POLYLINE.map((p) => [
      p.lat,
      p.lng,
    ]);
    addStyledRailTrack(duriThbLatLngs, {
      bedColor: '#0891B2',
      dashColor: '#ECFEFF',
      tooltip: 'Sambungan KA Bandara & KRL Tangerang (Batu Ceper – Duri – Tanah Abang)',
      weightDelta: -0.3,
    });

    // Banten Industrial Freight Spur (Krenceng – Cigading) when freightLayerEnabled
    if (freightLayerEnabled) {
      const industriLatLngs: L.LatLngExpression[] = BANTEN_INDUSTRI_RAIL_POLYLINE.map((p) => [
        p.lat,
        p.lng,
      ]);
      addStyledRailTrack(industriLatLngs, {
        bedColor: '#92400E',
        dashColor: '#FEF08A',
        tooltip: 'Jalur KA Barang / Industri (Krenceng – Cigading)',
        weightDelta: -0.2,
      });
    }

    // Jalur Non-Aktif (Jalur Mati) wilayah Banten: garis putus-putus abu-abu tanpa kereta bergerak
    for (const corridor of NONAKTIF_BANTEN_RAIL_CORRIDORS) {
      const latLngs: L.LatLngExpression[] = corridor.coords.map((p) => [p.lat, p.lng]);
      const deadLine = L.polyline(latLngs, {
        pane: 'dishubRailTrackPane',
        color: '#64748B',
        weight: 2.6,
        opacity: 0.72,
        dashArray: '6 7',
        lineCap: 'round',
        lineJoin: 'round',
        smoothFactor: 0.5,
        interactive: !pickModeActive,
      });
      if (!pickModeActive) {
        deadLine.bindTooltip('Non-Aktif', {sticky: true});
        const popupEl = document.createElement('div');
        popupEl.className = 'text-xs leading-snug';
        const titleEl = document.createElement('div');
        titleEl.className = 'font-bold text-slate-700';
        titleEl.textContent = 'Non-Aktif';
        const labelEl = document.createElement('div');
        labelEl.className = 'text-slate-600 mt-0.5';
        labelEl.textContent = corridor.label;
        popupEl.appendChild(titleEl);
        popupEl.appendChild(labelEl);
        deadLine.bindPopup(popupEl);
      }
      deadLine.addTo(group);
    }

    for (const st of stationsRef.current) {
      const isStationSelected = selectedItem?.kind === 'station' && selectedItem.code === st.code;
      const isCompactStation = mapZoom <= 11 && !isStationSelected && !canAdminDrag;
      const stMarker = L.marker([st.lat, st.lng], {
        icon: L.divIcon({
          html: buildLeafletStationElement(st, canAdminDrag, isCompactStation, isStationSelected),
          className: 'dishub-leaflet-divicon',
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        }),
        zIndexOffset: isStationSelected ? 2200 : canAdminDrag ? 840 : 180,
        draggable: canAdminDrag,
        autoPan: true,
        interactive: !pickModeActive || canAdminDrag,
        title: `Stasiun ${st.name} (${st.code})${
          canAdminDrag ? ' · Seret untuk geser geotag stasiun' : ''
        }`,
      });
      stMarker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        if (onMapPickRef.current) {
          onMapPickRef.current({
            lat: Number(st.lat.toFixed(6)),
            lng: Number(st.lng.toFixed(6)),
          });
          return;
        }
        setSelectedItem({kind: 'station', code: st.code});
      });
      if (canAdminDrag) {
        stMarker.on('dragstart', () => {
          activeMarkerDragRef.current = true;
        });
        stMarker.on('dragend', () => {
          activeMarkerDragRef.current = false;
          const ll = stMarker.getLatLng();
          void onMoveRailwayPointCoordsRef.current?.({
            pointId: getStationOverrideDocId(st.code),
            pointKind: 'station',
            targetKey: st.code,
            label: `Stasiun ${st.name}`,
            lat: Number(ll.lat.toFixed(6)),
            lng: Number(ll.lng.toFixed(6)),
          });
        });
      }
      stMarker.addTo(group);
    }
  }, [
    railwayLayerEnabled,
    freightLayerEnabled,
    canAdminDrag,
    stationOverridesSig,
    pickModeActive,
    mapZoom,
    selectedItem,
    isDark,
  ]);

  // 8c. Render Real-Time Active Trains & Priority Pos PJL Markers (In-place updates)
  useEffect(() => {
    const group = railLiveLayerGroupRef.current;
    if (!group) return;
    if (activeMarkerDragRef.current) return;
    const registry = railLiveMarkersRef.current;
    const nextKeys = new Set<string>();

    if (!railwayLayerEnabled || !railwaySnapshot) {
      pruneLiveMarkers(group, registry, nextKeys);
      return;
    }

    const compactPjl = mapZoom <= 11;

    for (const pjl of railwaySnapshot.pjlStates) {
      const isSelected = selectedItem?.kind === 'pjl' && selectedItem.pjlId === pjl.id;
      const isFocusHighlighted =
        activeFocusHighlight?.targetKind === 'pjl' && activeFocusHighlight.targetId === pjl.id;
      const alertKey = pjl.nearestAlert ? `${pjl.nearestAlert.id}:${Math.round(pjl.nearestAlert.distanceMeters / 50)}` : '';
      const sig = `pjl|${compactPjl ? 1 : 0}|${isSelected ? 1 : 0}|${isFocusHighlighted ? 1 : 0}|${pjl.isBlinking ? 1 : 0}|${canAdminDrag ? 1 : 0}|${alertKey}`;
      const z = isFocusHighlighted ? 3100 : pjl.isBlinking ? 2600 : isSelected ? 2200 : 820;
      const title = `${pjl.name} (${pjl.region})${
        pjl.isBlinking && pjl.nearestAlert ? ` — ${pjl.nearestAlert.bannerText}` : ''
      }${canAdminDrag ? ' · Seret untuk geser geotag PJL' : ''}`;
      upsertLiveMarker(group, registry, nextKeys, `pjl:${pjl.id}`, {
        lat: pjl.lat,
        lng: pjl.lng,
        z,
        sig,
        title,
        draggable: canAdminDrag,
        buildElement: () =>
          buildLeafletPosPjlElement(pjl, compactPjl, isSelected, canAdminDrag, isFocusHighlighted),
        onClick: () => {
          if (onMapPickRef.current) {
            onMapPickRef.current({lat: Number(pjl.lat.toFixed(6)), lng: Number(pjl.lng.toFixed(6))});
            return;
          }
          setSelectedItem({kind: 'pjl', pjlId: pjl.id});
        },
        onDragStart: () => {
          activeMarkerDragRef.current = true;
        },
        onDragEnd: (ll) => {
          activeMarkerDragRef.current = false;
          void onMoveRailwayPointCoordsRef.current?.({
            pointId: getPjlOverrideDocId(pjl.id),
            pointKind: 'pjl',
            targetKey: pjl.id,
            label: pjl.name,
            lat: Number(ll.lat.toFixed(6)),
            lng: Number(ll.lng.toFixed(6)),
          });
        },
      });
    }

    const activeAlertTripIds = new Set(railwaySnapshot.activeAlerts.map((a) => a.tripId));
    for (const train of railwaySnapshot.activeTrains) {
      if (train.isFreight && !freightLayerEnabled) continue;
      const isSelected = selectedItem?.kind === 'train' && selectedItem.tripId === train.tripId;
      const isFocusHighlighted =
        activeFocusHighlight?.targetKind === 'train' && activeFocusHighlight.targetId === train.tripId;
      const hasTrainAlert = activeAlertTripIds.has(train.tripId);
      const headingBucket = Math.round((train.bearingDeg ?? 0) / 5);
      const sig = `tr|${isSelected ? 1 : 0}|${isFocusHighlighted ? 1 : 0}|${hasTrainAlert ? 1 : 0}|${train.waitingForCrossing ? 1 : 0}|${train.holdStationId ?? ''}|${train.blockingTrainId ?? ''}|${train.merakDirection ?? ''}|${train.crossingReleaseBufferSec ?? 0}|${headingBucket}|${train.status}`;
      const z = isFocusHighlighted ? 3100 : isSelected ? 2900 : train.isFreight ? 2050 : 1950;
      const crossingOppInfo = train.crossingOpponentNumber
        ? ` · ${train.trainNumber} vs ${train.crossingOpponentNumber}${
            train.crossingOpponentDirectionLabel
              ? ` (${train.crossingOpponentDirectionLabel})`
              : ''
          }`
        : '';
      const debugTag =
        train.waitingForCrossing && (train.holdStationId || train.blockingTrainId)
          ? ` [${train.holdStationId || '-'} ← ${train.blockingTrainId || '-'}]`
          : '';
      const crossingSuffix =
        train.waitingForCrossing && train.crossingStatusText
          ? ` · ${train.crossingStatusText}${crossingOppInfo}${debugTag}`
          : '';
      const title = `${train.trainNumber} (${train.trainName}) · ${train.routeLabel} · St. Berikutnya: ${train.nextStationName}${crossingSuffix}`;
      upsertLiveMarker(group, registry, nextKeys, `train:${train.tripId}`, {
        lat: train.lat,
        lng: train.lng,
        z,
        sig,
        title,
        buildElement: () =>
          buildLeafletTrainMarkerElement(train, isSelected, false, hasTrainAlert, isFocusHighlighted),
        onClick: () => {
          if (onMapPickRef.current) {
            onMapPickRef.current({
              lat: Number(train.lat.toFixed(6)),
              lng: Number(train.lng.toFixed(6)),
            });
            return;
          }
          setSelectedItem({kind: 'train', tripId: train.tripId});
        },
      });
    }

    if (freightLayerEnabled && railwaySnapshot.freightFieldReports) {
      for (const rep of railwaySnapshot.freightFieldReports) {
        if (!rep.isActiveAlert) continue;
        const isSelected = selectedItem?.kind === 'freight_report' && selectedItem.reportId === rep.id;
        const isFocusHighlighted =
          activeFocusHighlight?.targetKind === 'freight_report' &&
          activeFocusHighlight.targetId === rep.id;
        const sig = `fr|${isSelected ? 1 : 0}|${isFocusHighlighted ? 1 : 0}|${rep.cargoCategory}`;
        const z = isFocusHighlighted ? 3120 : isSelected ? 2920 : 2550;
        const title = `${rep.trainCode} (${rep.cargoCategory}) · ${rep.pjlName}`;
        upsertLiveMarker(group, registry, nextKeys, `freight:${rep.id}`, {
          lat: rep.lat,
          lng: rep.lng,
          z,
          sig,
          title,
          buildElement: () =>
            buildLeafletFreightReportElement(rep, isSelected, isFocusHighlighted),
          onClick: () => {
            if (onMapPickRef.current) {
              onMapPickRef.current({lat: rep.lat, lng: rep.lng});
              return;
            }
            setSelectedItem({kind: 'freight_report', reportId: rep.id});
          },
        });
      }
    }

    pruneLiveMarkers(group, registry, nextKeys);
  }, [
    railwayLayerEnabled,
    freightLayerEnabled,
    railwaySnapshot,
    mapZoom,
    selectedItem,
    activeFocusHighlight,
    canAdminDrag,
  ]);

  // 8d. Render ASDP Merak–Bakauheni Sea Crossing Lanes & Dermaga 1–7 Piers
  const showAsdpPierLabels = mapZoom >= 12 || canAdminDrag;
  useEffect(() => {
    const group = asdpRouteLayerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (!asdpLayerEnabled) return;

    // Reguler sea corridor (Dermaga 1–5 & 7, ±2 jam)
    const regLine = L.polyline(
      ASDP_REGULER_SEA_POLYLINE.map((p) => [p.lat, p.lng] as L.LatLngExpression),
      {
        color: '#0284C7',
        weight: 3.5,
        opacity: 0.85,
        dashArray: '8 6',
        interactive: !pickModeActive,
      }
    );
    if (!pickModeActive) {
      regLine.bindTooltip(
        'Jalur Penyeberangan ASDP Reguler Merak–Bakauheni (Dermaga 1–5 & 7 · ±2 jam)',
        {sticky: true}
      );
    }
    regLine.addTo(group);

    // Eksekutif sea corridor (Dermaga 6 Anjungan Agung, ±75 menit)
    const eksLine = L.polyline(
      ASDP_EKSEKUTIF_SEA_POLYLINE.map((p) => [p.lat, p.lng] as L.LatLngExpression),
      {
        color: '#4F46E5',
        weight: 4,
        opacity: 0.9,
        dashArray: '10 5',
        interactive: !pickModeActive,
      }
    );
    if (!pickModeActive) {
      eksLine.bindTooltip(
        'Jalur Eksekutif ASDP Dermaga 6 Anjungan Agung Merak–Bakauheni (±75 menit)',
        {sticky: true}
      );
    }
    eksLine.addTo(group);

    // Pier approach branch spurs from Dermaga 1–7 to fairway
    for (const branch of ASDP_PIER_BRANCH_POLYLINES) {
      L.polyline(
        branch.path.map((p) => [p.lat, p.lng] as L.LatLngExpression),
        {
          color: branch.serviceType === 'EKSEKUTIF' ? '#4F46E5' : '#0EA5E9',
          weight: 2.2,
          opacity: 0.78,
          dashArray: '4 4',
          interactive: false,
        }
      ).addTo(group);
    }

    if (showAsdpPierLabels) {
      const allPiers = [...ASDP_MERAK_PIERS, ...ASDP_BAKAUHENI_HARBOR];
      for (const pier of allPiers) {
        L.marker([pier.lat, pier.lng], {
          icon: L.divIcon({
            html: buildLeafletAsdpPierElement(pier),
            className: 'dishub-leaflet-divicon',
            iconSize: [0, 0],
            iconAnchor: [0, 0],
          }),
          zIndexOffset: getAsdpPierVisualOffset(pier).zIndex,
          interactive: !pickModeActive,
          title: pier.name,
        }).addTo(group);
      }
    }
  }, [asdpLayerEnabled, showAsdpPierLabels, pickModeActive]);

  // 8d-bis. Render ALKI 1 Corridor (50 NM), Sunda Strait TSS Lanes, & Precautionary Crossing Area
  useEffect(() => {
    const group = alkiTssLayerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (!alkiLayerEnabled) return;

    const handleAlkiClick = (
      featureKind: MaritimeCorridorFeatureKind,
      e: L.LeafletMouseEvent
    ) => {
      L.DomEvent.stopPropagation(e);
      const lat = Number(e.latlng.lat.toFixed(6));
      const lng = Number(e.latlng.lng.toFixed(6));
      if (onMapPickRef.current) {
        onMapPickRef.current({lat, lng});
        return;
      }
      setSelectedItem({
        kind: 'alki_tss',
        featureKind,
        clickLat: lat,
        clickLng: lng,
      });
    };

    // 1. ALKI 1 50 NM Corridor Envelope (±25 NM from centerline)
    const corridorPolygon = L.polygon(
      ALKI_1_CORRIDOR_POLYGON.map((p) => [p.lat, p.lng] as L.LatLngExpression),
      {
        color: '#4338CA',
        weight: 0,
        fillColor: '#4F46E5',
        fillOpacity: 0.08,
        interactive: !pickModeActive,
      }
    );
    if (!pickModeActive) {
      corridorPolygon.bindTooltip(
        'Koridor ALKI 1 (Lebar Maks. 50 Mil Laut / ±25 NM) — Klik untuk aturan lintas',
        {sticky: true}
      );
      corridorPolygon.on('click', (e) => handleAlkiClick('alki1_corridor', e));
    }
    corridorPolygon.addTo(group);

    // 2. ALKI 1 West & East Outer Boundaries (±25 NM)
    for (const boundary of [ALKI_1_WEST_BOUNDARY, ALKI_1_EAST_BOUNDARY]) {
      const bLine = L.polyline(
        boundary.map((p) => [p.lat, p.lng] as L.LatLngExpression),
        {
          color: '#6366F1',
          weight: 1.5,
          opacity: 0.65,
          dashArray: '8 8',
          interactive: !pickModeActive,
        }
      );
      if (!pickModeActive) {
        bLine.on('click', (e) => handleAlkiClick('alki1_corridor', e));
      }
      bLine.addTo(group);
    }

    // 3. ALKI 1 Centerline Axis
    const centerline = L.polyline(
      ALKI_1_CENTERLINE.map((p) => [p.lat, p.lng] as L.LatLngExpression),
      {
        color: '#3730A3',
        weight: 2.8,
        opacity: 0.9,
        dashArray: '10 6',
        interactive: !pickModeActive,
      }
    );
    if (!pickModeActive) {
      centerline.bindTooltip('Sumbu Utama ALKI 1 (Laut Jawa – Selat Sunda – Samudra Hindia)', {
        sticky: true,
      });
      centerline.on('click', (e) => handleAlkiClick('alki1_corridor', e));
    }
    centerline.addTo(group);

    // 4. Sunda Strait TSS Separation Zone
    const sepZone = L.polygon(
      TSS_SUNDA_SEPARATION_ZONE.map((p) => [p.lat, p.lng] as L.LatLngExpression),
      {
        color: '#7C3AED',
        weight: 1.5,
        opacity: 0.78,
        dashArray: '4 4',
        fillColor: '#7C3AED',
        fillOpacity: 0.2,
        interactive: !pickModeActive,
      }
    );
    if (!pickModeActive) {
      sepZone.bindTooltip('TSS Selat Sunda · Separation Zone (Zona Pemisah Dilarang Dilintasi)', {
        sticky: true,
      });
      sepZone.on('click', (e) => handleAlkiClick('tss_sunda', e));
    }
    sepZone.addTo(group);

    // 5. TSS Northbound Lane (toward Java Sea)
    const northboundLine = L.polyline(
      TSS_SUNDA_NORTHBOUND_LANE.map((p) => [p.lat, p.lng] as L.LatLngExpression),
      {
        color: '#059669',
        weight: 4.2,
        opacity: 0.9,
        interactive: !pickModeActive,
      }
    );
    if (!pickModeActive) {
      northboundLine.bindTooltip('TSS Selat Sunda · Jalur Utara/Timur Laut (Menuju Laut Jawa)', {
        sticky: true,
      });
      northboundLine.on('click', (e) => handleAlkiClick('tss_sunda', e));
    }
    northboundLine.addTo(group);

    // 6. TSS Southbound Lane (toward Indian Ocean)
    const southboundLine = L.polyline(
      TSS_SUNDA_SOUTHBOUND_LANE.map((p) => [p.lat, p.lng] as L.LatLngExpression),
      {
        color: '#0284C7',
        weight: 4.2,
        opacity: 0.9,
        interactive: !pickModeActive,
      }
    );
    if (!pickModeActive) {
      southboundLine.bindTooltip('TSS Selat Sunda · Jalur Selatan/Barat Daya (Menuju Samudra Hindia)', {
        sticky: true,
      });
      southboundLine.on('click', (e) => handleAlkiClick('tss_sunda', e));
    }
    southboundLine.addTo(group);

    // 7. TSS Directional Arrows
    for (const arrow of TSS_DIRECTION_ARROWS) {
      const arrowMarker = L.marker([arrow.lat, arrow.lng], {
        icon: L.divIcon({
          html: buildLeafletTssArrowElement(arrow, mapZoom <= 11),
          className: 'dishub-leaflet-divicon',
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        }),
        zIndexOffset: 650,
        interactive: !pickModeActive,
        title: arrow.label,
      });
      if (!pickModeActive) {
        arrowMarker.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          setSelectedItem({
            kind: 'alki_tss',
            featureKind: 'tss_sunda',
            clickLat: arrow.lat,
            clickLng: arrow.lng,
          });
        });
      }
      arrowMarker.addTo(group);
    }

    // 8. Precautionary Crossing Area Polygon (ALKI 1 / TSS × ASDP Merak–Bakauheni)
    const crossingPoly = L.polygon(
      SUNDA_CROSSING_ZONE_POLYGON.map((p) => [p.lat, p.lng] as L.LatLngExpression),
      {
        color: '#D97706',
        weight: 2,
        opacity: 0.88,
        dashArray: '6 5',
        fillColor: '#F59E0B',
        fillOpacity: 0.16,
        interactive: !pickModeActive,
      }
    );
    if (!pickModeActive) {
      crossingPoly.bindTooltip(
        'Area Persilangan Kritis: Kapal Lintas ALKI 1 × Feri ASDP Merak–Bakauheni',
        {sticky: true}
      );
      crossingPoly.on('click', (e) => handleAlkiClick('crossing_zone', e));
    }
    crossingPoly.addTo(group);

    // 9. Precautionary Crossing Area Warning Badge Marker
    const isCrossingSelected =
      selectedItem?.kind === 'alki_tss' && selectedItem.featureKind === 'crossing_zone';
    const crossingBadgeMarker = L.marker(
      [SUNDA_CROSSING_ZONE_CENTER.lat, SUNDA_CROSSING_ZONE_CENTER.lng],
      {
        icon: L.divIcon({
          html: buildLeafletCrossingWarningElement(
            isCrossingSelected,
            mapZoom <= 11 && !isCrossingSelected
          ),
          className: 'dishub-leaflet-divicon',
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        }),
        zIndexOffset: isCrossingSelected ? 2935 : 710,
        interactive: !pickModeActive,
        title: 'Zona Kewaspadaan Persilangan ALKI 1 × ASDP Merak–Bakauheni',
      }
    );
    if (!pickModeActive) {
      crossingBadgeMarker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        setSelectedItem({
          kind: 'alki_tss',
          featureKind: 'crossing_zone',
          clickLat: SUNDA_CROSSING_ZONE_CENTER.lat,
          clickLng: SUNDA_CROSSING_ZONE_CENTER.lng,
        });
      });
    }
    crossingBadgeMarker.addTo(group);
  }, [alkiLayerEnabled, pickModeActive, selectedItem, mapZoom]);

  // 8e. Render Pelabuhan Umum, TUKS Kapasitas Besar, ASDP KMP Ferries & Banten AIS Sea Vessels (In-place updates)
  useEffect(() => {
    const group = asdpLiveLayerGroupRef.current;
    if (!group) return;
    const registry = asdpLiveMarkersRef.current;
    const nextKeys = new Set<string>();

    if (!asdpLayerEnabled) {
      pruneLiveMarkers(group, registry, nextKeys);
      return;
    }

    const portsToRender = filterVisibleBantenPorts({
      selectedPortId,
      tuksLayerEnabled,
      tpiLayerEnabled,
    });

    for (const port of portsToRender) {
      const isSelected = selectedItem?.kind === 'banten_port' && selectedItem.portId === port.id;
      const isFocusHighlighted =
        activeFocusHighlight?.targetKind === 'banten_port' &&
        activeFocusHighlight.targetId === port.id;
      if (
        port.layerGroup === 'TPI_KECIL' &&
        mapZoom < 10 &&
        !isSelected &&
        !isFocusHighlighted
      ) {
        continue;
      }
      const sync = matchVesselsForBantenPort(port, asdpSnapshot);
      const isCompactPort = mapZoom <= 11 && !isSelected && !isFocusHighlighted;
      const basePortZ =
        (port.layerGroup === 'TPI_KECIL'
          ? 1815
          : port.layerGroup === 'TUKS_JETTY'
            ? 1855
            : 1890) + (sync.dockedCount > 0 ? 25 : 0);
      const sig = `port|${isCompactPort ? 1 : 0}|${isSelected || isFocusHighlighted ? 1 : 0}|${sync.matches.length}|${sync.dockedCount}`;
      upsertLiveMarker(group, registry, nextKeys, `port:${port.id}`, {
        lat: port.lat,
        lng: port.lng,
        z: isFocusHighlighted ? 3100 : isSelected ? 2960 : basePortZ,
        sig,
        title: `${port.name} (${port.categoryLabel}) · ${port.operator}`,
        buildElement: () =>
          buildLeafletBantenPortElement(
            port,
            sync.matches.length,
            isSelected || isFocusHighlighted,
            isCompactPort,
            sync.dockedCount
          ),
        onClick: () => {
          if (onMapPickRef.current) {
            onMapPickRef.current({
              lat: Number(port.lat.toFixed(6)),
              lng: Number(port.lng.toFixed(6)),
            });
            return;
          }
          setSelectedItem({kind: 'banten_port', portId: port.id});
        },
      });
    }

    if (asdpSnapshot) {
      if (vesselFilter !== 'NON_ASDP_ONLY') {
        for (const vessel of asdpSnapshot.vessels) {
          const isSelected =
            selectedItem?.kind === 'asdp_vessel' && selectedItem.tripId === vessel.tripId;
          const isFocusHighlighted =
            activeFocusHighlight?.targetKind === 'asdp_vessel' &&
            activeFocusHighlight.targetId === vessel.tripId;
          const headingBucket = Math.round((vessel.bearingDeg ?? 0) / 8);
          const sig = `asdp|${isSelected ? 1 : 0}|${isFocusHighlighted ? 1 : 0}|${vessel.status}|${headingBucket}`;
          upsertLiveMarker(group, registry, nextKeys, `asdp:${vessel.tripId}`, {
            lat: vessel.lat,
            lng: vessel.lng,
            z: isFocusHighlighted
              ? 3100
              : isSelected
                ? 2970
                : vessel.status === 'BERLAYAR'
                  ? 1980
                  : 1620,
            sig,
            title: `${vessel.vesselName} (${vessel.dermagaLabel}) · ${vessel.statusLabel} · ${vessel.directionLabel}`,
            buildElement: () =>
              buildLeafletAsdpVesselElement(vessel, isSelected, false, isFocusHighlighted),
            onClick: () => {
              if (onMapPickRef.current) {
                onMapPickRef.current({
                  lat: Number(vessel.lat.toFixed(6)),
                  lng: Number(vessel.lng.toFixed(6)),
                });
                return;
              }
              setSelectedItem({kind: 'asdp_vessel', tripId: vessel.tripId});
            },
          });
        }
      }

      if (vesselFilter !== 'ASDP_ONLY') {
        for (const vessel of asdpSnapshot.nonAsdpVessels) {
          const isSelected =
            selectedItem?.kind === 'banten_vessel' && selectedItem.vesselId === vessel.id;
          const isFocusHighlighted =
            activeFocusHighlight?.targetKind === 'banten_vessel' &&
            activeFocusHighlight.targetId === vessel.id;
          const isDockedVessel =
            vessel.speedKnots < 1.5 || /SANDAR|TAMBAT|BONGKAR/i.test(vessel.navStatusLabel);
          const headingBucket = Math.round((vessel.headingDeg ?? 0) / 10);
          const sig = `ais|${isSelected ? 1 : 0}|${isFocusHighlighted ? 1 : 0}|${isDockedVessel ? 1 : 0}|${headingBucket}|${vessel.category}`;
          upsertLiveMarker(group, registry, nextKeys, `ais:${vessel.id}`, {
            lat: vessel.lat,
            lng: vessel.lng,
            z: isFocusHighlighted
              ? 3100
              : isSelected
                ? 2965
                : isDockedVessel
                  ? 1610
                  : 1740,
            sig,
            title: `${vessel.vesselName} (${vessel.categoryLabel}) · ${vessel.speedKnots.toFixed(1)} kt · Haluan ${Math.round(vessel.headingDeg)}°`,
            buildElement: () =>
              buildLeafletBantenVesselElement(vessel, isSelected, false, isFocusHighlighted),
            onClick: () => {
              if (onMapPickRef.current) {
                onMapPickRef.current({
                  lat: Number(vessel.lat.toFixed(6)),
                  lng: Number(vessel.lng.toFixed(6)),
                });
                return;
              }
              setSelectedItem({kind: 'banten_vessel', vesselId: vessel.id});
            },
          });
        }
      }
    }

    pruneLiveMarkers(group, registry, nextKeys);
  }, [
    asdpLayerEnabled,
    asdpSnapshot,
    vesselFilter,
    tuksLayerEnabled,
    tpiLayerEnabled,
    selectedPortId,
    selectedItem,
    activeFocusHighlight,
    mapZoom,
  ]);

  // 8f. Render Banten Land Weather (8 Regions) & Marine Wave Buoys (5 Sea Points)
  useEffect(() => {
    const group = weatherLayerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (!weatherLayerEnabled || !weatherSnapshot) return;

    for (const region of weatherSnapshot.regions) {
      const isSelected =
        selectedItem?.kind === 'weather_region' && selectedItem.regionId === region.id;
      const marker = L.marker([region.lat, region.lng], {
        icon: L.divIcon({
          html: buildLeafletLandWeatherElement(region, isSelected, mapZoom <= 11 && !isSelected),
          className: 'dishub-leaflet-divicon',
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        }),
        zIndexOffset: isSelected ? 2920 : region.isHeavyRain ? 1860 : 720,
        title: `${region.name}: ${Math.round(region.temperatureC)}°C · ${region.conditionLabel}`,
      });
      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        if (onMapPickRef.current) {
          onMapPickRef.current({
            lat: Number(region.lat.toFixed(6)),
            lng: Number(region.lng.toFixed(6)),
          });
          return;
        }
        setSelectedItem({kind: 'weather_region', regionId: region.id});
      });
      marker.addTo(group);
    }

    for (const zone of weatherSnapshot.marineZones) {
      const isSelected =
        selectedItem?.kind === 'marine_wave' && selectedItem.zoneId === zone.id;
      const marker = L.marker([zone.lat, zone.lng], {
        icon: L.divIcon({
          html: buildLeafletMarineWaveElement(zone, isSelected, mapZoom <= 11 && !isSelected),
          className: 'dishub-leaflet-divicon',
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        }),
        zIndexOffset: isSelected ? 2930 : zone.isHighWave ? 1890 : 750,
        title: `${zone.name}: Gelombang ${zone.waveHeightMeters.toFixed(2)} m (${zone.hazardLabel})`,
      });
      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        if (onMapPickRef.current) {
          onMapPickRef.current({
            lat: Number(zone.lat.toFixed(6)),
            lng: Number(zone.lng.toFixed(6)),
          });
          return;
        }
        setSelectedItem({kind: 'marine_wave', zoneId: zone.id});
      });
      marker.addTo(group);
    }
  }, [weatherLayerEnabled, weatherSnapshot, selectedItem, mapZoom]);

  // 8g. Render Air Corridors & CGK / Pondok Cabe (PCB) / Budiarto Curug (BTO) Airports
  useEffect(() => {
    const group = flightCorridorLayerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (!flightLayerEnabled) return;

    for (const corridor of BANTEN_FLIGHT_CORRIDORS) {
      const isArr = corridor.direction === 'ARRIVAL';
      const isBto = corridor.airportId === 'BTO';
      const isPcb = corridor.airportId === 'PCB';
      const isHeli = corridor.aircraftCategory === 'HELICOPTER';
      const color = isHeli
        ? '#059669'
        : isPcb
          ? '#0284C7'
          : isBto
            ? '#D97706'
            : isArr
              ? '#0D9488'
              : '#4F46E5';
      L.polyline(
        corridor.waypoints.map((w) => [w.lat, w.lng] as L.LatLngExpression),
        {
          color,
          weight: isBto || isPcb ? 1.8 : 2,
          opacity: isHeli ? 0.48 : 0.42,
          dashArray: isHeli ? '3 6' : '5 7',
          interactive: false,
        }
      ).addTo(group);
    }

    const cgkLevel = flightSnapshot?.cgkSummary.terminalLoadLevel ?? 'NORMAL';
    const pcbLevel = flightSnapshot?.pondokCabeSummary.terminalLoadLevel ?? 'NORMAL';
    const btoLevel = flightSnapshot?.budiartoSummary.terminalLoadLevel ?? 'NORMAL';
    for (const airport of BANTEN_AIRPORT_TERMINALS) {
      const loadLevel =
        airport.airportId === 'PCB'
          ? pcbLevel
          : airport.airportId === 'BTO'
            ? btoLevel
            : cgkLevel;
      const isAirportSelected =
        selectedItem?.kind === 'airport' && selectedItem.airportId === airport.airportId;
      const isFocusHighlighted =
        activeFocusHighlight?.targetKind === 'airport' &&
        activeFocusHighlight.targetId === airport.airportId;
      const isCompactAirport = mapZoom <= 11 && !isAirportSelected && !canAdminDrag && !isFocusHighlighted;
      const marker = L.marker([airport.lat, airport.lng], {
        icon: L.divIcon({
          html: buildLeafletAirportElement(
            airport,
            loadLevel,
            isCompactAirport,
            isAirportSelected,
            isFocusHighlighted
          ),
          className: 'dishub-leaflet-divicon',
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        }),
        zIndexOffset: isFocusHighlighted
          ? 3100
          : isAirportSelected
            ? 2200
            : airport.airportId === 'PCB'
              ? 680
              : airport.airportId === 'BTO'
                ? 660
                : 700,
        interactive: !pickModeActive,
        title: `${airport.name} (${airport.runwayInfo})`,
      });
      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        if (onMapPickRef.current) {
          onMapPickRef.current({
            lat: Number(airport.lat.toFixed(6)),
            lng: Number(airport.lng.toFixed(6)),
          });
          return;
        }
        setSelectedItem({kind: 'airport', airportId: airport.airportId});
      });
      marker.addTo(group);
    }

    if (refAirfieldsLayerEnabled) {
      for (const refAf of BANTEN_REFERENCE_AIRFIELDS) {
        const isRefSelected =
          selectedItem?.kind === 'reference_airfield' && selectedItem.airfieldId === refAf.id;
        const isFocusHighlighted =
          activeFocusHighlight?.targetKind === 'airport' &&
          activeFocusHighlight.targetId === refAf.id;
        const isCompactRef =
          mapZoom <= 10 && !isRefSelected && !canAdminDrag && !isFocusHighlighted;
        const refMarker = L.marker([refAf.lat, refAf.lng], {
          icon: L.divIcon({
            html: buildLeafletReferenceAirfieldElement(
              refAf,
              isCompactRef,
              isRefSelected,
              isFocusHighlighted
            ),
            className: 'dishub-leaflet-divicon',
            iconSize: [0, 0],
            iconAnchor: [0, 0],
          }),
          zIndexOffset: isFocusHighlighted ? 3080 : isRefSelected ? 2150 : 560,
          interactive: !pickModeActive,
          title: `${refAf.name} (${refAf.code}) — ${refAf.statusLabel} [Referensi Statis]`,
        });
        refMarker.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          if (onMapPickRef.current) {
            onMapPickRef.current({
              lat: Number(refAf.lat.toFixed(6)),
              lng: Number(refAf.lng.toFixed(6)),
            });
            return;
          }
          setSelectedItem({kind: 'reference_airfield', airfieldId: refAf.id});
        });
        refMarker.addTo(group);
      }
    }
  }, [
    flightLayerEnabled,
    refAirfieldsLayerEnabled,
    flightSnapshot,
    mapZoom,
    canAdminDrag,
    pickModeActive,
    selectedItem,
    activeFocusHighlight,
  ]);

  // 8h. Render Real-Time Transparent Rotated Aircraft in Banten Airspace (In-place updates)
  useEffect(() => {
    const group = flightLiveLayerGroupRef.current;
    if (!group) return;
    const registry = flightLiveMarkersRef.current;
    const nextKeys = new Set<string>();

    if (!flightLayerEnabled || !flightSnapshot) {
      pruneLiveMarkers(group, registry, nextKeys);
      return;
    }

    for (const flight of flightSnapshot.activeFlights) {
      const isSelected = selectedItem?.kind === 'flight' && selectedItem.flightId === flight.id;
      const isFocusHighlighted =
        activeFocusHighlight?.targetKind === 'flight' &&
        activeFocusHighlight.targetId === flight.id;
      const headingBucket = Math.round((flight.headingDeg ?? 0) / 8);
      const sig = `flt|${isSelected ? 1 : 0}|${isFocusHighlighted ? 1 : 0}|${flight.phase}|${headingBucket}`;
      upsertLiveMarker(group, registry, nextKeys, `flight:${flight.id}`, {
        lat: flight.lat,
        lng: flight.lng,
        z: isFocusHighlighted ? 3100 : isSelected ? 2960 : 2020,
        sig,
        title: `${flight.flightNumber} (${flight.airline}) · ${flight.phaseLabel} · ${flight.altitudeFt} ft`,
        buildElement: () =>
          buildLeafletFlightElement(flight, isSelected, false, isFocusHighlighted),
        onClick: () => {
          if (onMapPickRef.current) {
            onMapPickRef.current({
              lat: Number(flight.lat.toFixed(6)),
              lng: Number(flight.lng.toFixed(6)),
            });
            return;
          }
          setSelectedItem({kind: 'flight', flightId: flight.id});
        },
      });
    }

    pruneLiveMarkers(group, registry, nextKeys);
  }, [flightLayerEnabled, flightSnapshot, selectedItem, activeFocusHighlight, mapZoom]);

  // 8i. Render BMKG Tsunami Hazard Zones, Evacuation Routes/TES, and Earthquakes
  useEffect(() => {
    const group = tsunamiLayerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (!tsunamiLayerEnabled) return;

    const isTsunamiThreat =
      tsunamiSnapshot?.warningLevel === 'AWAS' ||
      tsunamiSnapshot?.warningLevel === 'SIAGA' ||
      tsunamiSnapshot?.warningLevel === 'WASPADA';

    for (const zone of BANTEN_TSUNAMI_HAZARD_ZONES) {
      const poly = L.polygon(
        zone.polygon.map((p) => [p.lat, p.lng] as L.LatLngExpression),
        {
          color: isTsunamiThreat
            ? '#DC2626'
            : zone.riskTier === 'Sangat Tinggi'
              ? '#EA580C'
              : '#0891B2',
          weight: isTsunamiThreat ? 2.4 : 1.5,
          opacity: isTsunamiThreat ? 0.9 : 0.65,
          dashArray: '6 5',
          fillColor: isTsunamiThreat ? '#EF4444' : '#06B6D4',
          fillOpacity: isTsunamiThreat ? 0.24 : 0.11,
        }
      );
      poly.bindTooltip(
        `${zone.name} · Run-up ${zone.maxRunupMeters} · ETA ${zone.estimatedArrivalMin}`,
        {sticky: true}
      );
      poly.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onOpenTsunamiModalRef.current?.();
      });
      poly.addTo(group);
    }

    for (const tes of BANTEN_TSUNAMI_EVACUATION_POINTS) {
      L.polyline(
        [
          [tes.coastalOriginLat, tes.coastalOriginLng],
          [tes.lat, tes.lng],
        ],
        {
          color: '#059669',
          weight: isTsunamiThreat ? 2.8 : 2,
          opacity: isTsunamiThreat ? 0.92 : 0.68,
          dashArray: '5 5',
          interactive: false,
        }
      ).addTo(group);

      const isSelected = selectedItem?.kind === 'evacuation_point' && selectedItem.tesId === tes.id;
      const isFocusHighlighted =
        activeFocusHighlight?.targetKind === 'evacuation_point' &&
        activeFocusHighlight.targetId === tes.id;

      const marker = L.marker([tes.lat, tes.lng], {
        icon: L.divIcon({
          html: buildLeafletEvacuationPointElement(
            tes,
            isSelected,
            mapZoom <= 11 && !isTsunamiThreat,
            isFocusHighlighted
          ),
          className: 'dishub-leaflet-divicon',
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        }),
        zIndexOffset: isFocusHighlighted ? 3050 : isSelected ? 2450 : 840,
        title: `${tes.code} ${tes.name} (+${tes.elevationMeters}m mdpl)`,
      });
      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        if (onMapPickRef.current) {
          onMapPickRef.current({lat: tes.lat, lng: tes.lng});
          return;
        }
        setSelectedItem({kind: 'evacuation_point', tesId: tes.id});
      });
      marker.addTo(group);
    }

    const quakesToRender = [...(tsunamiSnapshot?.bantenRelevantQuakes ?? [])];
    if (
      tsunamiSnapshot?.latestAutoGempa &&
      (tsunamiSnapshot.latestAutoGempa.isBantenRelevant ||
        tsunamiSnapshot.latestAutoGempa.isTsunamiPotential) &&
      !quakesToRender.some((q) => q.id === tsunamiSnapshot.latestAutoGempa?.id)
    ) {
      quakesToRender.unshift(tsunamiSnapshot.latestAutoGempa);
    }

    for (const quake of quakesToRender.slice(0, 8)) {
      const radiusMeters = Math.max(8000, Math.round(quake.magnitude * 3800));
      L.circle([quake.lat, quake.lng], {
        radius: radiusMeters,
        color: quake.isTsunamiPotential ? '#DC2626' : '#0891B2',
        weight: quake.isTsunamiPotential ? 2 : 1.2,
        opacity: quake.isTsunamiPotential ? 0.72 : 0.42,
        dashArray: '4 4',
        fillColor: quake.isTsunamiPotential ? '#EF4444' : '#06B6D4',
        fillOpacity: quake.isTsunamiPotential ? 0.14 : 0.06,
        interactive: false,
      }).addTo(group);

      const isSelected =
        selectedItem?.kind === 'tsunami_quake' && selectedItem.quakeId === quake.id;
      const isFocusHighlighted =
        activeFocusHighlight?.targetKind === 'tsunami_quake' &&
        activeFocusHighlight.targetId === quake.id;
      const marker = L.marker([quake.lat, quake.lng], {
        icon: L.divIcon({
          html: buildLeafletQuakeElement(quake, isSelected, isFocusHighlighted),
          className: 'dishub-leaflet-divicon',
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        }),
        zIndexOffset: isFocusHighlighted
          ? 3120
          : isSelected
            ? 2990
            : quake.isTsunamiPotential
              ? 2400
              : 1350,
        title: `Gempa BMKG M${quake.magnitude.toFixed(1)} · ${quake.wilayah}`,
      });
      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        if (onMapPickRef.current) {
          onMapPickRef.current({lat: quake.lat, lng: quake.lng});
          return;
        }
        setSelectedItem({kind: 'tsunami_quake', quakeId: quake.id});
      });
      marker.addTo(group);
    }
  }, [tsunamiLayerEnabled, tsunamiSnapshot, selectedItem, activeFocusHighlight, mapZoom]);

  // 8j. Render Geotagged Fire Reports, Satellite Hotspots, Fire Risk Halos, and Nearest Damkar
  useEffect(() => {
    const group = fireLayerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (!fireLayerEnabled) return;

    if (fireSnapshot) {
      for (const zone of fireSnapshot.fireWeatherZones) {
        if (zone.riskLevel !== 'TINGGI' && zone.riskLevel !== 'EKSTREM') continue;
        L.circle([zone.lat, zone.lng], {
          radius: 4500,
          color: zone.riskLevel === 'EKSTREM' ? '#DC2626' : '#EA580C',
          weight: 1.4,
          opacity: 0.55,
          dashArray: '5 5',
          fillColor: zone.riskLevel === 'EKSTREM' ? '#EF4444' : '#F97316',
          fillOpacity: 0.08,
          interactive: false,
        }).addTo(group);
      }

      for (const hs of fireSnapshot.hotspots) {
        const isSelected = selectedItem?.kind === 'fire_hotspot' && selectedItem.hotspotId === hs.id;
        const isFocusHighlighted =
          activeFocusHighlight?.targetKind === 'fire_hotspot' &&
          activeFocusHighlight.targetId === hs.id;
        const marker = L.marker([hs.lat, hs.lng], {
          icon: L.divIcon({
            html: buildLeafletHotspotElement(hs, isSelected, isFocusHighlighted),
            className: 'dishub-leaflet-divicon',
            iconSize: [0, 0],
            iconAnchor: [0, 0],
          }),
          zIndexOffset: isFocusHighlighted ? 3110 : isSelected ? 2970 : 1920,
          title: `Hotspot Satelit ${hs.corridorName} (${hs.brightnessK.toFixed(1)}K)`,
        });
        marker.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          if (onMapPickRef.current) {
            onMapPickRef.current({lat: hs.lat, lng: hs.lng});
            return;
          }
          setSelectedItem({kind: 'fire_hotspot', hotspotId: hs.id});
        });
        marker.addTo(group);
      }
    }

    for (const report of officerFireReports) {
      L.circle([report.lat, report.lng], {
        radius: 500,
        color: '#DC2626',
        weight: 2,
        opacity: 0.8,
        dashArray: '4 4',
        fillColor: '#EF4444',
        fillOpacity: 0.16,
        interactive: false,
      }).addTo(group);

      const isSelected = selectedItem?.kind === 'fire_report' && selectedItem.reportId === report.id;
      const isFocusHighlighted =
        activeFocusHighlight?.targetKind === 'fire_report' &&
        activeFocusHighlight.targetId === report.id;
      const marker = L.marker([report.lat, report.lng], {
        icon: L.divIcon({
          html: buildLeafletFireReportElement(report, isSelected, isFocusHighlighted),
          className: 'dishub-leaflet-divicon',
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        }),
        zIndexOffset: isFocusHighlighted ? 3140 : isSelected ? 2995 : 2350,
        title: `Laporan Kebakaran · ${report.poskoName}`,
      });
      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        if (onMapPickRef.current) {
          onMapPickRef.current({lat: report.lat, lng: report.lng});
          return;
        }
        setSelectedItem({kind: 'fire_report', reportId: report.id});
      });
      marker.addTo(group);
    }

    for (const station of BANTEN_DAMKAR_STATIONS) {
      const isSelected = selectedItem?.kind === 'damkar' && selectedItem.stationId === station.id;
      const isFocusHighlighted =
        activeFocusHighlight?.targetKind === 'damkar' && activeFocusHighlight.targetId === station.id;
      const marker = L.marker([station.lat, station.lng], {
        icon: L.divIcon({
          html: buildLeafletDamkarElement(
            station,
            isSelected,
            mapZoom <= 11 && officerFireReports.length === 0,
            isFocusHighlighted
          ),
          className: 'dishub-leaflet-divicon',
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        }),
        zIndexOffset: isFocusHighlighted ? 3040 : isSelected ? 2420 : 810,
        title: `${station.name} (${station.phone})`,
      });
      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        if (onMapPickRef.current) {
          onMapPickRef.current({lat: station.lat, lng: station.lng});
          return;
        }
        setSelectedItem({kind: 'damkar', stationId: station.id});
      });
      marker.addTo(group);
    }
  }, [fireLayerEnabled, fireSnapshot, officerFireReports, selectedItem, activeFocusHighlight, mapZoom]);

  // 9. Render Officer Attendance Markers
  useEffect(() => {
    const group = officerLayerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    for (const {item, zIndex} of sortedAttendances) {
      const isSelected = selectedItem?.kind === 'officer' && selectedItem.data.id === item.id;
      const marker = L.marker([item.lat, item.lng], {
        icon: L.divIcon({
          html: buildOfficerMarkerElement(item, isSelected, mapZoom <= 11 && !isSelected),
          className: 'dishub-leaflet-divicon',
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        }),
        zIndexOffset: isSelected ? 2001 : zIndex,
        title: `${item.officerName} (${item.dutyStatus})`,
      });

      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        setSelectedItem({kind: 'officer', data: item});
        onSelectAttendanceRef.current?.(item);
      });

      marker.addTo(group);
    }
  }, [sortedAttendances, selectedItem, mapZoom]);

  // 9b. Render GPS-Pinned Patrol Field Report Markers
  useEffect(() => {
    const group = patrolReportLayerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    for (const msg of poskoChats) {
      if (typeof msg.reportLat !== 'number' || typeof msg.reportLng !== 'number') continue;
      if (msg.condition === 'Kereta Lewat' && /^\[(KA BARANG|LANGSIRAN)\]/i.test(msg.message || '')) {
        continue;
      }
      const isSelected =
        selectedItem?.kind === 'patrol_report' && selectedItem.data.id === msg.id;
      const marker = L.marker([msg.reportLat, msg.reportLng], {
        icon: L.divIcon({
          html: buildPatrolReportMarkerElement(msg, isSelected, mapZoom <= 11 && !isSelected),
          className: 'dishub-leaflet-divicon',
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        }),
        zIndexOffset: isSelected ? 2100 : 1200,
        title: `Laporan Patroli (${msg.condition}) — ${msg.senderFirstName || msg.senderName}`,
      });
      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        setSelectedItem({kind: 'patrol_report', data: msg});
      });
      marker.addTo(group);
    }
  }, [poskoChats, selectedItem, mapZoom]);

  // 10. Render Picked Coordinate Preview Pin
  useEffect(() => {
    const group = pickLayerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (pickedCoords) {
      L.marker([pickedCoords.lat, pickedCoords.lng], {
        icon: L.divIcon({
          html: buildPickedCoordsElement(),
          className: 'dishub-leaflet-divicon',
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        }),
        zIndexOffset: 2500,
        interactive: false,
      }).addTo(group);
    }
  }, [pickedCoords]);

  // 10b. Render Temporary Active Focus Beacon Ring for Corridor/Incident/Officer/Generic Focus
  useEffect(() => {
    const group = focusRingLayerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (!activeFocusHighlight) return;
    const isDedicatedTarget =
      activeFocusHighlight.targetKind === 'posko' ||
      activeFocusHighlight.targetKind === 'pjl' ||
      activeFocusHighlight.targetKind === 'train' ||
      activeFocusHighlight.targetKind === 'asdp_vessel' ||
      activeFocusHighlight.targetKind === 'banten_vessel' ||
      activeFocusHighlight.targetKind === 'flight' ||
      activeFocusHighlight.targetKind === 'airport' ||
      activeFocusHighlight.targetKind === 'banten_port' ||
      activeFocusHighlight.targetKind === 'tsunami_quake' ||
      activeFocusHighlight.targetKind === 'evacuation_point' ||
      activeFocusHighlight.targetKind === 'fire_report' ||
      activeFocusHighlight.targetKind === 'fire_hotspot' ||
      activeFocusHighlight.targetKind === 'damkar' ||
      activeFocusHighlight.targetKind === 'freight_report';

    if (isDedicatedTarget) return;

    L.marker([activeFocusHighlight.lat, activeFocusHighlight.lng], {
      icon: L.divIcon({
        html: buildFocusBeaconElement(activeFocusHighlight.label),
        className: 'dishub-leaflet-divicon',
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      }),
      zIndexOffset: 3150,
      interactive: false,
    }).addTo(group);
  }, [activeFocusHighlight]);

  const selectedLiveTrain = useMemo(() => {
    if (!selectedItem || selectedItem.kind !== 'train' || !railwaySnapshot) return null;
    return railwaySnapshot.activeTrains.find((t) => t.tripId === selectedItem.tripId) ?? null;
  }, [selectedItem, railwaySnapshot]);

  const selectedLivePjl = useMemo(() => {
    if (!selectedItem || selectedItem.kind !== 'pjl' || !railwaySnapshot) return null;
    return railwaySnapshot.pjlStates.find((p) => p.id === selectedItem.pjlId) ?? null;
  }, [selectedItem, railwaySnapshot]);

  const selectedStation = useMemo(() => {
    if (!selectedItem || selectedItem.kind !== 'station') return null;
    const list = railwaySnapshot?.stations ?? BANTEN_RAILWAY_STATIONS;
    return list.find((s) => s.code === selectedItem.code) ?? null;
  }, [selectedItem, railwaySnapshot]);

  const selectedAsdpVessel = useMemo(() => {
    if (!selectedItem || selectedItem.kind !== 'asdp_vessel' || !asdpSnapshot) return null;
    return asdpSnapshot.vessels.find((v) => v.tripId === selectedItem.tripId) ?? null;
  }, [selectedItem, asdpSnapshot]);

  const selectedBantenVessel = useMemo(() => {
    if (!selectedItem || selectedItem.kind !== 'banten_vessel' || !asdpSnapshot) return null;
    return asdpSnapshot.nonAsdpVessels.find((v) => v.id === selectedItem.vesselId) ?? null;
  }, [selectedItem, asdpSnapshot]);

  const selectedBantenPort = useMemo(() => {
    if (!selectedItem || selectedItem.kind !== 'banten_port') return null;
    return getBantenPortById(selectedItem.portId);
  }, [selectedItem]);

  const alkiVesselCount = useMemo(
    () => asdpSnapshot?.nonAsdpVessels.filter((v) => Boolean(v.alki1RouteStatus)).length ?? 0,
    [asdpSnapshot]
  );

  const selectedWeatherRegion = useMemo(() => {
    if (!selectedItem || selectedItem.kind !== 'weather_region') return null;
    return getWeatherRegionById(weatherSnapshot, selectedItem.regionId);
  }, [selectedItem, weatherSnapshot]);

  const selectedMarineWave = useMemo(() => {
    if (!selectedItem || selectedItem.kind !== 'marine_wave') return null;
    return getMarineZoneById(weatherSnapshot, selectedItem.zoneId);
  }, [selectedItem, weatherSnapshot]);

  const selectedFlight = useMemo(() => {
    if (!selectedItem || selectedItem.kind !== 'flight' || !flightSnapshot) return null;
    return flightSnapshot.activeFlights.find((f) => f.id === selectedItem.flightId) ?? null;
  }, [selectedItem, flightSnapshot]);

  const selectedTsunamiQuake = useMemo(() => {
    if (!selectedItem || selectedItem.kind !== 'tsunami_quake' || !tsunamiSnapshot) return null;
    if (tsunamiSnapshot.latestAutoGempa?.id === selectedItem.quakeId) {
      return tsunamiSnapshot.latestAutoGempa;
    }
    return (
      tsunamiSnapshot.bantenRelevantQuakes.find((q) => q.id === selectedItem.quakeId) ?? null
    );
  }, [selectedItem, tsunamiSnapshot]);

  const selectedEvacuationPoint = useMemo(() => {
    if (!selectedItem || selectedItem.kind !== 'evacuation_point') return null;
    return BANTEN_TSUNAMI_EVACUATION_POINTS.find((t) => t.id === selectedItem.tesId) ?? null;
  }, [selectedItem]);

  const selectedFireReport = useMemo(() => {
    if (!selectedItem || selectedItem.kind !== 'fire_report') return null;
    return officerFireReports.find((r) => r.id === selectedItem.reportId) ?? null;
  }, [selectedItem, officerFireReports]);

  const selectedFireHotspot = useMemo(() => {
    if (!selectedItem || selectedItem.kind !== 'fire_hotspot' || !fireSnapshot) return null;
    return fireSnapshot.hotspots.find((h) => h.id === selectedItem.hotspotId) ?? null;
  }, [selectedItem, fireSnapshot]);

  const selectedDamkarStation = useMemo(() => {
    if (!selectedItem || selectedItem.kind !== 'damkar') return null;
    return BANTEN_DAMKAR_STATIONS.find((s) => s.id === selectedItem.stationId) ?? null;
  }, [selectedItem]);

  const selectedFreightReport = useMemo(() => {
    if (!selectedItem || selectedItem.kind !== 'freight_report' || !railwaySnapshot?.freightFieldReports) {
      return null;
    }
    return railwaySnapshot.freightFieldReports.find((r) => r.id === selectedItem.reportId) ?? null;
  }, [selectedItem, railwaySnapshot]);

  // 11. Track selected marker pixel coordinates smoothly for SmartMapPopupOverlay
  useEffect(() => {
    if (!selectedItem) {
      selectedLatLngRef.current = null;
      setMarkerPixel(null);
      return;
    }

    let pos: [number, number] | null = null;
    if (selectedItem.kind === 'traffic') {
      pos = [selectedItem.data.focus.lat, selectedItem.data.focus.lng];
    } else if (selectedItem.kind === 'patrol_report') {
      if (
        typeof selectedItem.data.reportLat === 'number' &&
        typeof selectedItem.data.reportLng === 'number'
      ) {
        pos = [selectedItem.data.reportLat, selectedItem.data.reportLng];
      }
    } else if (selectedItem.kind === 'train') {
      const tr = selectedLiveTrain;
      if (tr) pos = [tr.lat, tr.lng];
    } else if (selectedItem.kind === 'asdp_vessel') {
      const vs = selectedAsdpVessel;
      if (vs) pos = [vs.lat, vs.lng];
    } else if (selectedItem.kind === 'banten_vessel') {
      const bv = selectedBantenVessel;
      if (bv) pos = [bv.lat, bv.lng];
    } else if (selectedItem.kind === 'banten_port') {
      const bp = selectedBantenPort;
      if (bp) pos = [bp.lat, bp.lng];
    } else if (selectedItem.kind === 'alki_tss') {
      const detail = getAlkiTssRegulatoryDetail(selectedItem.featureKind);
      pos = [
        selectedItem.clickLat ?? detail.focusPoint.lat,
        selectedItem.clickLng ?? detail.focusPoint.lng,
      ];
    } else if (selectedItem.kind === 'weather_region') {
      const rg = selectedWeatherRegion;
      if (rg) pos = [rg.lat, rg.lng];
    } else if (selectedItem.kind === 'marine_wave') {
      const mz = selectedMarineWave;
      if (mz) pos = [mz.lat, mz.lng];
    } else if (selectedItem.kind === 'pjl') {
      const pj = selectedLivePjl;
      if (pj) pos = [pj.lat, pj.lng];
    } else if (selectedItem.kind === 'station') {
      const st = selectedStation;
      if (st) pos = [st.lat, st.lng];
    } else if (selectedItem.kind === 'flight') {
      const fl = selectedFlight;
      if (fl) pos = [fl.lat, fl.lng];
    } else if (selectedItem.kind === 'airport') {
      const ap = BANTEN_AIRPORT_TERMINALS.find((a) => a.airportId === selectedItem.airportId);
      if (ap) pos = [ap.lat, ap.lng];
    } else if (selectedItem.kind === 'reference_airfield') {
      const refAf = BANTEN_REFERENCE_AIRFIELDS.find((a) => a.id === selectedItem.airfieldId);
      if (refAf) pos = [refAf.lat, refAf.lng];
    } else if (selectedItem.kind === 'tsunami_quake') {
      const q = selectedTsunamiQuake;
      if (q) pos = [q.lat, q.lng];
    } else if (selectedItem.kind === 'evacuation_point') {
      const tes = selectedEvacuationPoint;
      if (tes) pos = [tes.lat, tes.lng];
    } else if (selectedItem.kind === 'fire_report') {
      const rep = selectedFireReport;
      if (rep) pos = [rep.lat, rep.lng];
    } else if (selectedItem.kind === 'fire_hotspot') {
      const hs = selectedFireHotspot;
      if (hs) pos = [hs.lat, hs.lng];
    } else if (selectedItem.kind === 'damkar') {
      const st = selectedDamkarStation;
      if (st) pos = [st.lat, st.lng];
    } else if (selectedItem.kind === 'freight_report') {
      const fr = selectedFreightReport;
      if (fr) pos = [fr.lat, fr.lng];
    } else {
      pos = [selectedItem.data.lat, selectedItem.data.lng];
    }

    if (!pos) {
      selectedLatLngRef.current = null;
      setSelectedItem(null);
      return;
    }

    selectedLatLngRef.current = pos;
    syncMarkerPixel();
  }, [
    selectedItem,
    selectedLiveTrain,
    selectedAsdpVessel,
    selectedBantenVessel,
    selectedBantenPort,
    selectedWeatherRegion,
    selectedMarineWave,
    selectedLivePjl,
    selectedStation,
    selectedFlight,
    selectedTsunamiQuake,
    selectedEvacuationPoint,
    selectedFireReport,
    selectedFireHotspot,
    selectedDamkarStation,
    selectedFreightReport,
    syncMarkerPixel,
  ]);

  const handlePopupAutoPan = useCallback((dx: number, dy: number) => {
    mapRef.current?.panBy([dx, dy], {animate: true, duration: 0.28});
  }, []);

  const registerLeafletPopupEl = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    L.DomEvent.disableClickPropagation(el);
    L.DomEvent.disableScrollPropagation(el);
  }, []);

  const handleZoomIn = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    map.zoomIn();
  }, []);

  const handleZoomOut = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    map.zoomOut();
  }, []);

  const handleRecenterBanten = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    map.setView([DEFAULT_CENTER.lat, DEFAULT_CENTER.lng], 10, {animate: true});
    setMapZoom(10);
  }, []);

  const selectedPoskoAssignments = useMemo(() => {
    if (!selectedItem || selectedItem.kind !== 'posko') return [];
    return getPoskoScheduledAssignmentsForNow({
      poskoId: selectedItem.data.id,
      assignments,
      operation: activeOperation,
      shiftConfig,
      now: scheduleClockNow,
    });
  }, [selectedItem, assignments, activeOperation, shiftConfig, scheduleClockNow]);

  const selectedPoskoAttendances = useMemo(() => {
    if (!selectedItem || selectedItem.kind !== 'posko') return [];
    return getPoskoAttendancesForActiveShift({
      poskoId: selectedItem.data.id,
      attendances,
      operation: activeOperation,
      shiftConfig,
      now: scheduleClockNow,
    });
  }, [selectedItem, attendances, activeOperation, shiftConfig, scheduleClockNow]);

  const selectedPoskoHasPresent = selectedPoskoAttendances.length > 0;

  const selectedPoskoChats = useMemo(() => {
    if (!selectedItem || selectedItem.kind !== 'posko') return [];
    return chatsByPosko[selectedItem.data.id] || [];
  }, [selectedItem, chatsByPosko]);

  const popupContent = selectedItem ? (
    selectedItem.kind === 'train' ? (
      selectedLiveTrain ? (
        <TrainPopupCard train={selectedLiveTrain} />
      ) : (
        <div className="p-2 text-xs text-slate-600">Perjalanan kereta telah tiba di stasiun tujuan.</div>
      )
    ) : selectedItem.kind === 'asdp_vessel' ? (
      selectedAsdpVessel ? (
        <AsdpVesselPopupCard
          vessel={selectedAsdpVessel}
          onOpenScheduleModal={onOpenAsdpScheduleRef.current}
          marineWave={getMarineZoneById(weatherSnapshot, 'selat-sunda-merak-bakauheni')}
          landWeather={getWeatherRegionById(weatherSnapshot, 'merak-cilegon')}
        />
      ) : (
        <div className="p-2 text-xs text-slate-600">
          Pelayaran KMP ASDP telah menyelesaikan penyeberangan.
        </div>
      )
    ) : selectedItem.kind === 'banten_vessel' ? (
      selectedBantenVessel ? (
        <BantenVesselPopupCard
          vessel={selectedBantenVessel}
          onOpenScheduleModal={onOpenAsdpScheduleRef.current}
          marineWave={getMarineZoneById(weatherSnapshot, 'selat-sunda-merak-bakauheni')}
        />
      ) : (
        <div className="p-2 text-xs text-slate-600">
          Kapal telah keluar dari jangkauan pantauan perairan Banten.
        </div>
      )
    ) : selectedItem.kind === 'banten_port' ? (
      selectedBantenPort ? (
        <BantenPortPopupCard
          port={selectedBantenPort}
          snapshot={asdpSnapshot ?? null}
          marineWave={getMarineZoneById(
            weatherSnapshot,
            selectedBantenPort.id === 'tuks-cemindo-bayah'
              ? 'perairan-labuan-panimbang'
              : selectedBantenPort.id === 'bbj-bojonegara' ||
                  selectedBantenPort.id === 'tuks-pltu-lontar'
                ? 'teluk-banten-bojonegara'
                : selectedBantenPort.id === 'ciwandan-pelindo' ||
                    selectedBantenPort.id === 'kbs-cigading' ||
                    selectedBantenPort.id === 'tuks-chandra-asri' ||
                    selectedBantenPort.id === 'tuks-lotte-chemical'
                  ? 'perairan-ciwandan-panjang'
                  : 'selat-sunda-merak-bakauheni'
          )}
          onOpenScheduleModal={onOpenAsdpScheduleRef.current}
          onFocusVessel={(match) => {
            if (match.asdpVessel) {
              setSelectedItem({kind: 'asdp_vessel', tripId: match.asdpVessel.tripId});
              mapRef.current?.setView([match.asdpVessel.lat, match.asdpVessel.lng], Math.max(mapZoom, 12), {animate: true});
            } else if (match.bantenVessel) {
              setSelectedItem({kind: 'banten_vessel', vesselId: match.bantenVessel.id});
              mapRef.current?.setView([match.bantenVessel.lat, match.bantenVessel.lng], Math.max(mapZoom, 12), {animate: true});
            }
          }}
        />
      ) : null
    ) : selectedItem.kind === 'alki_tss' ? (
      <AlkiTssPopupCard
        kind={selectedItem.featureKind}
        alkiVesselCount={alkiVesselCount}
        onOpenScheduleModal={onOpenAsdpScheduleRef.current}
      />
    ) : selectedItem.kind === 'weather_region' ? (
      selectedWeatherRegion ? (
        <WeatherRegionPopupCard
          region={selectedWeatherRegion}
          fetchedAtWib={weatherSnapshot?.fetchedAtWib}
          onOpenSummary={onOpenWeatherModalRef.current}
        />
      ) : null
    ) : selectedItem.kind === 'marine_wave' ? (
      selectedMarineWave ? (
        <MarineWavePopupCard
          zone={selectedMarineWave}
          fetchedAtWib={weatherSnapshot?.fetchedAtWib}
          onOpenSummary={onOpenWeatherModalRef.current}
        />
      ) : null
    ) : selectedItem.kind === 'flight' ? (
      selectedFlight ? (
        <FlightPopupCard
          flight={selectedFlight}
          onOpenScheduleModal={onOpenFlightScheduleRef.current}
          landWeather={getWeatherRegionById(weatherSnapshot, 'tangerang-raya')}
        />
      ) : (
        <div className="p-2 text-xs text-slate-600">
          Penerbangan telah menyelesaikan fase pantauan wilayah udara Banten.
        </div>
      )
    ) : selectedItem.kind === 'airport' ? (
      flightSnapshot ? (
        <AirportPopupCard
          airportId={selectedItem.airportId}
          snapshot={flightSnapshot}
          onOpenScheduleModal={onOpenFlightScheduleRef.current}
          landWeather={getWeatherRegionById(weatherSnapshot, 'tangerang-raya')}
        />
      ) : null
    ) : selectedItem.kind === 'reference_airfield' ? (
      (() => {
        const refAf = BANTEN_REFERENCE_AIRFIELDS.find((a) => a.id === selectedItem.airfieldId);
        return refAf ? <ReferenceAirfieldPopupCard airfield={refAf} /> : null;
      })()
    ) : selectedItem.kind === 'tsunami_quake' ? (
      selectedTsunamiQuake ? (
        <TsunamiQuakePopupCard
          quake={selectedTsunamiQuake}
          onOpenModal={onOpenTsunamiModalRef.current}
        />
      ) : null
    ) : selectedItem.kind === 'evacuation_point' ? (
      selectedEvacuationPoint ? (
        <EvacuationPointPopupCard
          tes={selectedEvacuationPoint}
          onOpenModal={onOpenTsunamiModalRef.current}
        />
      ) : null
    ) : selectedItem.kind === 'fire_report' ? (
      selectedFireReport ? (
        <FireReportPopupCard
          report={selectedFireReport}
          onOpenModal={onOpenFireModalRef.current}
        />
      ) : null
    ) : selectedItem.kind === 'fire_hotspot' ? (
      selectedFireHotspot ? (
        <HotspotPopupCard
          hotspot={selectedFireHotspot}
          onOpenModal={onOpenFireModalRef.current}
        />
      ) : null
    ) : selectedItem.kind === 'damkar' ? (
      selectedDamkarStation ? (
        <DamkarPopupCard
          station={selectedDamkarStation}
          onOpenModal={onOpenFireModalRef.current}
        />
      ) : null
    ) : selectedItem.kind === 'freight_report' ? (
      selectedFreightReport ? (
        <FreightReportPopupCard
          report={selectedFreightReport}
          onOpenQuickFreightReport={
            onOpenQuickFreightReport
              ? () => {
                  const matchedPjl = selectedFreightReport.pjlId
                    ? railwaySnapshot?.pjlStates.find((p) => p.id === selectedFreightReport.pjlId) ?? null
                    : null;
                  onOpenQuickFreightReport({pjl: matchedPjl});
                }
              : undefined
          }
        />
      ) : null
    ) : selectedItem.kind === 'pjl' ? (
      selectedLivePjl ? (
        <PosPjlPopupCard
          pjl={selectedLivePjl}
          isAdmin={isAdmin}
          onOpenQuickFreightReport={
            onOpenQuickFreightReport
              ? (pjl) => onOpenQuickFreightReport({pjl})
              : undefined
          }
          onResetOverride={() => {
            void onResetRailwayPointCoords?.(
              getPjlOverrideDocId(selectedLivePjl.id),
              selectedLivePjl.name
            );
            setSelectedItem(null);
          }}
        />
      ) : null
    ) : selectedItem.kind === 'station' ? (
      selectedStation ? (
        <StationPopupCard
          station={selectedStation}
          isAdmin={isAdmin}
          onResetOverride={() => {
            void onResetRailwayPointCoords?.(
              getStationOverrideDocId(selectedStation.code),
              `Stasiun ${selectedStation.name}`
            );
            setSelectedItem(null);
          }}
        />
      ) : null
    ) : selectedItem.kind === 'incident' ? (
      <div className="p-1 max-w-[260px] space-y-1.5 text-slate-900">
        <div className="flex items-center justify-between gap-2">
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
              selectedItem.data.magnitudeOfDelay >= 3
                ? 'bg-red-100 text-red-800'
                : 'bg-amber-100 text-amber-800'
            }`}
          >
            Insiden TomTom
          </span>
          {selectedItem.data.delayMinutes > 0 && (
            <span className="text-[11px] font-bold text-red-700 font-mono tabular-nums">
              +{selectedItem.data.delayMinutes} mnt
            </span>
          )}
        </div>
        <div className="text-xs font-bold leading-snug">{selectedItem.data.title}</div>
        {(selectedItem.data.from || selectedItem.data.to) && (
          <div className="text-[11px] text-slate-600">
            {selectedItem.data.from}
            {selectedItem.data.to ? ` → ${selectedItem.data.to}` : ''}
          </div>
        )}
        {selectedItem.data.lengthMeters > 0 && (
          <div className="text-[11px] text-slate-500">
            Panjang antrean: {formatDistance(selectedItem.data.lengthMeters)}
          </div>
        )}
      </div>
    ) : selectedItem.kind === 'traffic' ? (
      <div className="p-1 max-w-[270px] space-y-1.5 text-slate-900">
        <div className="flex items-center justify-between gap-2">
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
              selectedItem.data.level === 'Macet'
                ? 'bg-red-100 text-red-800'
                : selectedItem.data.level === 'Padat'
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-emerald-100 text-emerald-800'
            }`}
          >
            {selectedItem.data.level}
          </span>
          <span className="text-[10px] text-slate-500 font-mono tabular-nums">
            {tomTomKey && !tomTomLocked ? 'TomTom Traffic' : 'Estimasi Jalur'}
          </span>
        </div>
        <div className="text-sm font-bold leading-snug">{selectedItem.data.name}</div>
        <div className="text-[11px] text-slate-600">{selectedItem.data.regencyArea}</div>
        <div className="pt-1 border-t border-slate-200 text-xs space-y-0.5">
          <div>
            Waktu tempuh sekarang:{' '}
            <span className="font-semibold">
              {formatTrafficMinutes(selectedItem.data.durationSeconds)}
            </span>
          </div>
          <div>
            Normal lancar:{' '}
            <span className="font-medium">
              {formatTrafficMinutes(selectedItem.data.staticDurationSeconds)}
            </span>{' '}
            · Jarak{' '}
            <span className="font-mono tabular-nums">
              {(selectedItem.data.distanceMeters / 1000).toFixed(1)} km
            </span>
          </div>
          {selectedItem.data.delayMinutes > 0 && (
            <div
              className={`font-semibold ${
                selectedItem.data.level === 'Macet' ? 'text-red-700' : 'text-amber-700'
              }`}
            >
              Tundaan arus: +{selectedItem.data.delayMinutes} menit
            </div>
          )}
        </div>
      </div>
    ) : selectedItem.kind === 'posko' ? (
      <div className="p-0.5 w-[265px] sm:w-[315px] max-w-full space-y-2 text-slate-900">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-1.5 pr-4">
            <div
              className={`text-[11px] font-semibold ${
                selectedPoskoHasPresent ? 'text-blue-700' : 'text-slate-500'
              }`}
            >
              {selectedItem.data.code} · {normalizePoskoType(selectedItem.data.type)} ·{' '}
              {selectedPoskoHasPresent ? 'Sudah Hadir' : 'Belum Hadir'}
            </div>
            {selectedPoskoChats.length > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${getTrafficConditionBadgeClass(
                  selectedPoskoChats[selectedPoskoChats.length - 1].condition
                )}`}
              >
                {selectedPoskoChats[selectedPoskoChats.length - 1].condition}
              </span>
            )}
          </div>
          <div
            className={`text-sm font-bold leading-snug mt-0.5 ${
              selectedPoskoHasPresent ? 'text-blue-700' : 'text-slate-700'
            }`}
          >
            {selectedItem.data.name}
          </div>
          <div className="text-[11px] text-slate-600 truncate">{selectedItem.data.corridor}</div>
        </div>

        <PoskoWeatherBadge posko={selectedItem.data} weather={weatherSnapshot} />

        {isAuthenticated ? (
          <>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 border border-slate-200">
              <button
                type="button"
                onClick={() => setPoskoPopupTab('chat')}
                className={`py-1.5 px-2 rounded-md text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                  poskoPopupTab === 'chat'
                    ? 'bg-white text-[#C23B26] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                <span>Chat Lalin ({selectedPoskoChats.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setPoskoPopupTab('info')}
                className={`py-1.5 px-2 rounded-md text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                  poskoPopupTab === 'info'
                    ? 'bg-white text-sky-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="w-3.5 h-3.5 shrink-0" />
                <span>Petugas ({selectedPoskoAssignments.length})</span>
              </button>
            </div>

            {poskoPopupTab === 'chat' ? (
              <PoskoChatPopupPanel
                posko={selectedItem.data}
                poskos={poskos}
                assignments={assignments}
                userBadge={userBadge}
                messages={selectedPoskoChats}
                isAuthenticated={isAuthenticated}
                currentUserUid={currentUserUid}
                isAdmin={isAdmin}
                effectiveDutyCategory={effectiveDutyCategory}
                onSendMessage={onSendPoskoChat}
                onDeleteMessage={onDeletePoskoChat}
                onBackupChatToDrive={onBackupChatToDrive}
                backingUpChatId={backingUpChatId}
                onOpenQuickFireReport={onOpenQuickFireReport}
                onOpenQuickFreightReport={
                  onOpenQuickFreightReport
                    ? (posko) => onOpenQuickFreightReport({posko})
                    : undefined
                }
              />
            ) : (
              <div className="space-y-2">
                <div className="text-xs text-slate-700">
                  Koordinator:{' '}
                  <span className="font-semibold text-slate-900">
                    {selectedItem.data.commanderName}
                  </span>
                </div>

                <div className="pt-1.5 border-t border-slate-200 space-y-1">
                  <div className="text-[11px] font-semibold text-slate-800 flex items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                      <Users className="w-3.5 h-3.5 text-sky-700 shrink-0" />
                      <span className="truncate">
                        {isPassengerLocationType(selectedItem.data.type)
                          ? `Petugas Pengisian Data (${selectedPoskoAssignments.length})`
                          : `Nama Petugas Pos Pam (${selectedPoskoAssignments.length})`}
                      </span>
                    </span>
                    <span className="text-[10px] font-medium text-sky-700 shrink-0">
                      {activeScheduleInfo.activeShift.shortName} ({activeScheduleInfo.activeShift.windowLabel})
                    </span>
                  </div>
                  {selectedPoskoAssignments.length > 0 ? (
                    <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                      {selectedPoskoAssignments.map((asg, idx) => {
                        const officerAtt = getOfficerAttendanceForActiveShift({
                          poskoId: selectedItem.data.id,
                          officerName: asg.officerName,
                          officerNip: asg.nip,
                          attendances,
                          operation: activeOperation,
                          shiftConfig,
                          now: scheduleClockNow,
                        });
                        const isOfficerPresent = Boolean(officerAtt);
                        return (
                          <div
                            key={asg.id}
                            className="text-xs flex items-baseline justify-between gap-2"
                          >
                            <span
                              className={`truncate ${
                                isOfficerPresent
                                  ? 'font-semibold text-blue-700'
                                  : 'font-medium text-slate-500'
                              }`}
                            >
                              {idx + 1}. {asg.officerName}
                            </span>
                            <span
                              className={`text-[10px] shrink-0 font-semibold ${
                                isOfficerPresent ? 'text-blue-700' : 'text-slate-400'
                              }`}
                            >
                              {isOfficerPresent ? 'Hadir' : 'Belum Hadir'} ·{' '}
                              {formatShortShiftLabel(asg.shift)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="text-[11px] text-slate-500">
                      Belum ada petugas terjadwal pada {activeScheduleInfo.activeShift.shortName} (
                      {activeScheduleInfo.activeShift.windowLabel}) di{' '}
                      {isPassengerLocationType(selectedItem.data.type) ? 'lokasi' : 'Pos Pam'} ini.
                    </div>
                  )}
                </div>

                {selectedPoskoAttendances.length > 0 && (
                  <div className="pt-1.5 border-t border-slate-200 space-y-1">
                    <div className="text-[11px] font-semibold text-blue-700">
                      Absensi Geotag Shift Ini ({selectedPoskoAttendances.length}):
                    </div>
                    <div className="max-h-24 overflow-y-auto space-y-0.5 pr-1">
                      {selectedPoskoAttendances.map((att) => (
                        <div
                          key={att.id}
                          className="text-[11px] flex items-center justify-between gap-2"
                        >
                          <span className="truncate font-semibold text-blue-700">
                            • {att.officerName}
                          </span>
                          <span className="text-[10px] text-blue-600 font-medium shrink-0">
                            {att.dutyStatus} · {formatRelativeTimeId(att.createdAt || att.capturedAtIso)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="text-[11px] font-mono tabular-nums text-slate-500 pt-1.5 border-t border-slate-200">
                  {selectedItem.data.lat.toFixed(6)}, {selectedItem.data.lng.toFixed(6)} · R{' '}
                  {selectedItem.data.radiusMeters}m
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="text-[11px] text-slate-600 pt-1 border-t border-slate-200 space-y-1">
            <div>Titik simpul transportasi umum wilayah Banten (informasi publik).</div>
            <div className="font-mono tabular-nums text-[10.5px] text-slate-500">
              {selectedItem.data.lat.toFixed(5)}, {selectedItem.data.lng.toFixed(5)}
            </div>
          </div>
        )}
      </div>
    ) : selectedItem.kind === 'patrol_report' ? (
      <div className="p-1 max-w-[260px] space-y-1.5 text-slate-900">
        <div className="flex items-center justify-between gap-2">
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getTrafficConditionBadgeClass(
              selectedItem.data.condition
            )}`}
          >
            {selectedItem.data.condition}
          </span>
          <span className="text-[10px] font-semibold text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded">
            Patroli · {formatRelativeTimeId(selectedItem.data.createdAt)}
          </span>
        </div>
        {selectedItem.data.attachmentDataUrl && (
          <img
            src={selectedItem.data.attachmentDataUrl}
            alt={selectedItem.data.attachmentName || 'Foto laporan patroli'}
            className="w-full h-28 object-cover rounded border border-slate-200"
          />
        )}
        <div className="text-xs font-bold text-slate-900">
          {selectedItem.data.senderName} ({selectedItem.data.senderPoskoCode || selectedItem.data.poskoCode})
        </div>
        {(selectedItem.data.corridorName || selectedItem.data.poskoName) && (
          <div className="text-[11px] font-medium text-sky-800">
            Ruas: {selectedItem.data.corridorName || selectedItem.data.poskoName}
          </div>
        )}
        {selectedItem.data.message && (
          <p className="text-xs text-slate-700 leading-snug break-words">
            {selectedItem.data.message}
          </p>
        )}
        <div className="text-[11px] font-mono tabular-nums text-slate-500 pt-1 border-t border-slate-200">
          {selectedItem.data.reportLat?.toFixed(6)}, {selectedItem.data.reportLng?.toFixed(6)}
        </div>
      </div>
    ) : (
      <div className="p-1 max-w-[250px] space-y-1.5 text-slate-900">
        {selectedItem.data.photoDataUrl ? (
          <img
            src={selectedItem.data.photoDataUrl}
            alt={`Foto geotag ${selectedItem.data.officerName}`}
            referrerPolicy="no-referrer"
            className="w-full h-28 object-cover rounded border border-slate-200"
          />
        ) : isSafeHttpsUrl(selectedItem.data.driveFileUrl) ? (
          <a
            href={selectedItem.data.driveFileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="block w-full py-2 px-2.5 text-center text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded"
          >
            Foto tersimpan di Google Drive Admin ↗
          </a>
        ) : null}
        <div className="text-xs font-semibold text-sky-800">
          {selectedItem.data.dutyStatus} · {selectedItem.data.kesatuan} ·{' '}
          {formatRelativeTimeId(selectedItem.data.createdAt || selectedItem.data.capturedAtIso)}
        </div>
        <div className="text-sm font-semibold">
          {selectedItem.data.pangkat ? `${selectedItem.data.pangkat} ` : ''}
          {selectedItem.data.officerName}
        </div>
        {selectedItem.data.attendanceTaskRole && (
          <div className="text-[11px] font-semibold text-sky-700">
            Tugas: {selectedItem.data.attendanceTaskRole}
          </div>
        )}
        <div className="text-xs text-slate-600">
          {selectedItem.data.poskoName} · {selectedItem.data.shift}
        </div>
        <div className="text-xs text-slate-600">
          {selectedItem.data.validationMode === 'mobile_banten' ? (
            <span className="font-semibold text-sky-700">
              Absensi Mobile / Bergerak (Wilayah Banten)
            </span>
          ) : selectedItem.data.validationMode === 'patrol_corridor' ? (
            <>
              <span className="font-semibold text-emerald-700">Patroli Koridor</span>
              {selectedItem.data.patrolCorridorName
                ? `: ${selectedItem.data.patrolCorridorName}`
                : ''}{' '}
              ({formatDistance(selectedItem.data.distanceFromPoskoMeters)} dari Posko)
            </>
          ) : (
            <>
              Jarak ke Posko: {formatDistance(selectedItem.data.distanceFromPoskoMeters)} (
              {selectedItem.data.geofenceValid ? 'Sesuai Radius' : 'Luar Radius'})
            </>
          )}
        </div>
        {typeof selectedItem.data.distanceMovedMeters === 'number' &&
          selectedItem.data.distanceMovedMeters > 0 && (
            <div className="text-[11px] font-medium text-sky-700">
              Pergerakan GPS: {formatDistance(selectedItem.data.distanceMovedMeters)}
            </div>
          )}
        <div className="text-[11px] font-mono tabular-nums text-slate-500 pt-1 border-t border-slate-200">
          {selectedItem.data.lat.toFixed(6)}, {selectedItem.data.lng.toFixed(6)}
        </div>
      </div>
    )
  ) : null;

  return (
    <div className={fullBleed ? 'relative w-full h-full' : 'space-y-2.5'}>
      {enableTrafficMonitor && (
        <BantenTrafficMonitor
          refreshNonce={combinedRefreshNonce}
          onSnapshot={handleTrafficSnapshot}
          onGeometries={handleCorridorGeometries}
          onIncidents={setTomTomIncidents}
        />
      )}

      {pickModeLabel && (
        <div
          className={
            fullBleed
              ? 'absolute top-20 left-1/2 -translate-x-1/2 z-[500] max-w-[92%] flex items-center justify-between gap-3 px-3.5 py-2 bg-sky-50/90 backdrop-blur-md border border-sky-300 rounded-xl text-xs text-sky-900 shadow-lg'
              : 'flex items-center justify-between gap-3 px-3.5 py-2 bg-sky-50 border border-sky-200 rounded-lg text-xs text-sky-900'
          }
        >
          <div className="flex items-center gap-2 min-w-0">
            <Crosshair className="w-4 h-4 text-sky-700 shrink-0" />
            <span className="truncate font-medium">{pickModeLabel}</span>
          </div>
          {pickedCoords && (
            <span className="font-mono tabular-nums text-sky-800 shrink-0">
              {pickedCoords.lat.toFixed(6)}, {pickedCoords.lng.toFixed(6)}
            </span>
          )}
        </div>
      )}

      {!fullBleed && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setTrafficLayerEnabled((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg font-semibold border transition-colors cursor-pointer ${
                trafficLayerEnabled
                  ? 'bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100'
                  : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  trafficLayerEnabled ? 'bg-emerald-600' : 'bg-slate-400'
                }`}
              />
              <span>
                {`Jalur & Lalin: ${trafficLayerEnabled ? 'Aktif' : 'Nonaktif'}`}
              </span>
            </button>

            <button
              type="button"
              disabled={trafficSnapshot.loading}
              onClick={() => setLocalRefreshNonce((n) => n + 1)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg font-medium bg-white text-slate-700 border border-slate-300 hover:bg-slate-100 disabled:opacity-60 transition-colors cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-sky-700 ${
                  trafficSnapshot.loading ? 'animate-spin' : ''
                }`}
              />
              <span>
                {trafficSnapshot.loading ? 'Memeriksa Jalur Banten...' : 'Muat Jalur Banten'}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2 text-[11px]">
            {macetCorridors.length > 0 ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-100 text-red-900 font-semibold border border-red-200">
                <AlertTriangle className="w-3.5 h-3.5 text-red-700" />
                {macetCorridors.length} Koridor Macet di Banten
              </span>
            ) : padatCorridors.length > 0 ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 font-semibold border border-amber-200">
                <Activity className="w-3.5 h-3.5 text-amber-700" />
                {padatCorridors.length} Koridor Padat di Banten
              </span>
            ) : trafficSnapshot.corridors.length > 0 ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-900 font-semibold border border-emerald-200">
                {tomTomKey && !tomTomLocked
                  ? 'TomTom Traffic Aktif · Koridor Lancar'
                  : 'Peta OSM Aktif · Koridor Lancar'}
              </span>
            ) : null}

            {trafficSnapshot.lastCheckedAt && (
              <span className="text-slate-500 font-mono tabular-nums">
                Update {trafficSnapshot.lastCheckedAt}
              </span>
            )}
          </div>
        </div>
      )}

      <div
        className={
          fullBleed
            ? 'w-full h-full bg-sky-100 dark:bg-stone-950 relative'
            : `${heightClassName} w-full rounded-xl overflow-hidden border border-slate-200 bg-sky-100 dark:bg-stone-950 relative`
        }
      >
        <div ref={mapContainerRef} className="w-full h-full z-0" />

        {/* Compact Translucent Zoom & Recenter Controls */}
        <div
          className={
            zoomControlClassName ||
            (fullBleed
              ? 'absolute top-3 right-3 lg:top-[76px] lg:left-3 lg:right-auto z-[500] flex flex-col gap-1.5'
              : 'absolute bottom-7 right-3 z-[500] flex flex-col gap-1.5')
          }
        >
          <button
            type="button"
            onClick={handleZoomIn}
            title="Perbesar Peta"
            aria-label="Perbesar peta"
            className="w-8 h-8 rounded-xl bg-white/65 dark:bg-stone-900/65 hover:bg-white/90 dark:hover:bg-stone-800/90 backdrop-blur-md border border-white/60 dark:border-stone-700/60 text-slate-800 dark:text-stone-100 shadow-md flex items-center justify-center cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            title="Perkecil Peta"
            aria-label="Perkecil peta"
            className="w-8 h-8 rounded-xl bg-white/65 dark:bg-stone-900/65 hover:bg-white/90 dark:hover:bg-stone-800/90 backdrop-blur-md border border-white/60 dark:border-stone-700/60 text-slate-800 dark:text-stone-100 shadow-md flex items-center justify-center cursor-pointer transition-colors"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleRecenterBanten}
            title="Fokus Wilayah Banten"
            aria-label="Fokus wilayah Banten"
            className="w-8 h-8 rounded-xl bg-white/65 dark:bg-stone-900/65 hover:bg-white/90 dark:hover:bg-stone-800/90 backdrop-blur-md border border-white/60 dark:border-stone-700/60 text-[#EA580C] dark:text-[#FB923C] shadow-md flex items-center justify-center cursor-pointer transition-colors"
          >
            <LocateFixed className="w-4 h-4" />
          </button>
        </div>

        {/* Smart Viewport-Aware Popup Overlay (Auto-Flips Top/Bottom/Left/Right + Auto-Pan + ESC/Click-Outside) */}
        <SmartMapPopupOverlay
          isOpen={Boolean(selectedItem && popupContent)}
          selectionKey={getSelectedItemKey(selectedItem)}
          markerPixel={markerPixel}
          containerEl={mapContainerRef.current}
          fullBleed={fullBleed}
          clearance={getMarkerVisualClearance(
            selectedItem?.kind ?? '',
            mapZoom <= 11 && !canAdminDrag
          )}
          onAutoPan={handlePopupAutoPan}
          onClose={() => setSelectedItem(null)}
          onRegisterElement={registerLeafletPopupEl}
        >
          {popupContent}
        </SmartMapPopupOverlay>
      </div>

      {/* Explicit Status Legend for non-fullBleed panels */}
      {!fullBleed && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-600 pt-0.5">
          <span className="font-medium text-slate-700">Keterangan Peta:</span>
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
            <img
              src={POSKO_GATUR_EMBLEM_SRC}
              alt="Posko Gatur"
              className="w-4 h-4 object-contain"
            />
            Posko Gatur
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
            <svg viewBox="0 0 28 28" className="w-4 h-4 shrink-0" aria-hidden="true">
              <polygon
                points="14,2.5 26,24.5 2,24.5"
                fill="#FACC15"
                stroke="#854D0E"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
            </svg>
            POS PJL
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
            <img
              src={KEMENHUB_DATA_EMBLEM_SRC}
              alt="Simpul Data"
              className="w-4 h-4 object-contain"
            />
            Simpul Data (Stasiun, Terminal, Bandara, Pelabuhan, Tol)
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-blue-700">
            <span className="w-2.5 h-2.5 rounded-sm bg-blue-600 inline-block" />
            Font Biru: Sudah Hadir
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-500">
            <span className="w-2.5 h-2.5 rounded-sm bg-slate-400 inline-block" />
            Font Abu-abu: Belum Hadir (Default)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
            Lalin Lancar
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
            Lalin Padat
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block" />
            Lalin Macet
          </span>
        </div>
      )}
    </div>
  );
}

export const PoskoMap = React.memo(PoskoMapInner);
