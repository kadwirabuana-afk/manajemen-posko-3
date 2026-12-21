import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  APILoadingStatus,
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  Crosshair,
  Layers,
  LocateFixed,
  MessageSquare,
  Minus,
  Plus,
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
import type {LatLngPoint} from '../lib/bantenTraffic';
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
  FreightReportMarkerBadge,
  FreightReportPopupCard,
  PosPjlMarkerBadge,
  PosPjlPopupCard,
  RailwayStationMarkerBadge,
  StationPopupCard,
  TrainMarkerBadge,
  TrainPopupCard,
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
  AsdpPierMarkerBadge,
  getAsdpPierVisualOffset,
  AsdpVesselMarkerBadge,
  AsdpVesselPopupCard,
  BantenPortMarkerBadge,
  BantenPortPopupCard,
  BantenVesselMarkerBadge,
  BantenVesselPopupCard,
  CrossingWarningMarkerBadge,
  TssArrowMarkerBadge,
} from './AsdpMapVisuals';
import {
  getMarineZoneById,
  getWeatherRegionById,
  type BantenWeatherSnapshot,
} from '../lib/bantenWeather';
import {
  LandWeatherMarkerBadge,
  MarineWaveMarkerBadge,
  MarineWavePopupCard,
  PoskoWeatherBadge,
  WeatherRegionPopupCard,
} from './BantenWeatherWidget';
import {
  BANTEN_AIRPORT_TERMINALS,
  BANTEN_FLIGHT_CORRIDORS,
  BANTEN_REFERENCE_AIRFIELDS,
  type AirportId,
  type BantenFlightSnapshot,
} from '../lib/bantenFlights';
import {
  AirportMarkerBadge,
  AirportPopupCard,
  FlightMarkerBadge,
  FlightPopupCard,
  ReferenceAirfieldMarkerBadge,
  ReferenceAirfieldPopupCard,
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
  type ParsedOfficerFireReport,
} from '../lib/bantenFire';
import {
  DamkarMarkerBadge,
  DamkarPopupCard,
  EvacuationPointMarkerBadge,
  EvacuationPointPopupCard,
  FireReportMarkerBadge,
  FireReportPopupCard,
  HotspotMarkerBadge,
  HotspotPopupCard,
  QuakeMarkerBadge,
  TsunamiQuakePopupCard,
} from './DisasterMapVisuals';
import type {MapFocusEntityKind, MapFocusTarget} from './PoskoMap';
import {useTheme} from './ThemeContext';
import {
  SmartMapPopupOverlay,
  getMarkerVisualClearance,
} from './SmartMapPopupOverlay';

const DEFAULT_CENTER: LatLngPoint = {lat: -6.12, lng: 106.1503};
const POSKO_GATUR_EMBLEM_SRC = '/assets/aistudio/Perhubungan_Shield_Emblem_f9b09dd0.png';
const KEMENHUB_DATA_EMBLEM_SRC =
  '/assets/aistudio/Kementerian_Perhubungan__Kemenhub__Logo_-_Colored_-_zonalogo.com_d4b03d08.png';

const GOOGLE_MAPS_API_KEY = String(import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
const GOOGLE_MAP_ID =
  String(import.meta.env.VITE_GOOGLE_MAPS_MAP_ID || 'DEMO_MAP_ID').trim() || 'DEMO_MAP_ID';
const GOOGLE_MAP_LIBRARIES: ('marker')[] = ['marker'];

type GoogleSelectedItem =
  | {kind: 'posko'; data: Posko}
  | {kind: 'officer'; data: Attendance}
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

function getGoogleSelectedItemKey(item: GoogleSelectedItem | null): string {
  if (!item) return '';
  switch (item.kind) {
    case 'posko':
      return `posko:${item.data.id}`;
    case 'officer':
      return `officer:${item.data.id}`;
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
    case 'banten_port':
      return `banten_port:${item.portId}`;
    case 'reference_airfield':
      return `reference_airfield:${item.airfieldId}`;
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

function GoogleMapPixelProjector({
  position,
  onPixelChange,
}: {
  position: LatLngPoint | null;
  onPixelChange: (pt: {x: number; y: number} | null) => void;
}) {
  const map = useMap();
  const coreLib = useMapsLibrary('core');
  const overlayRef = useRef<google.maps.OverlayView | null>(null);
  const posRef = useRef<LatLngPoint | null>(position);
  posRef.current = position;
  const onPixelChangeRef = useRef(onPixelChange);
  onPixelChangeRef.current = onPixelChange;
  const coreLibRef = useRef(coreLib);
  coreLibRef.current = coreLib;

  const projectCurrent = useCallback(() => {
    const overlay = overlayRef.current;
    const pos = posRef.current;
    if (!overlay || !pos) {
      onPixelChangeRef.current(null);
      return;
    }
    const projection = overlay.getProjection();
    if (!projection) return;
    const LatLngCtor = coreLibRef.current?.LatLng ?? window.google?.maps?.LatLng;
    if (!LatLngCtor) return;
    const pixel = projection.fromLatLngToContainerPixel(new LatLngCtor(pos.lat, pos.lng));
    if (pixel && Number.isFinite(pixel.x) && Number.isFinite(pixel.y)) {
      onPixelChangeRef.current({x: pixel.x, y: pixel.y});
    }
  }, []);

  useEffect(() => {
    if (!map || typeof window === 'undefined' || !window.google?.maps?.OverlayView) {
      return;
    }
    class ProjectorOverlay extends window.google.maps.OverlayView {
      onAdd() {}
      draw() {
        projectCurrent();
      }
      onRemove() {}
    }
    const overlay = new ProjectorOverlay();
    overlay.setMap(map);
    overlayRef.current = overlay;

    const listeners = [
      map.addListener('bounds_changed', projectCurrent),
      map.addListener('center_changed', projectCurrent),
      map.addListener('zoom_changed', projectCurrent),
      map.addListener('idle', projectCurrent),
    ];

    return () => {
      for (const l of listeners) l.remove();
      overlay.setMap(null);
      if (overlayRef.current === overlay) {
        overlayRef.current = null;
      }
    };
  }, [map, projectCurrent]);

  useEffect(() => {
    projectCurrent();
  }, [position?.lat, position?.lng, coreLib, projectCurrent]);

  return null;
}

function extractDragLatLng(ev: google.maps.MapMouseEvent): {lat: number; lng: number} | null {
  const ll = ev.latLng;
  if (!ll) return null;
  const rawLat = typeof ll.lat === 'function' ? ll.lat() : Number(ll.lat);
  const rawLng = typeof ll.lng === 'function' ? ll.lng() : Number(ll.lng);
  if (!Number.isFinite(rawLat) || !Number.isFinite(rawLng)) return null;
  return {
    lat: Number(rawLat.toFixed(6)),
    lng: Number(rawLng.toFixed(6)),
  };
}

interface PoskoGoogleMapProps {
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
  fullBleed?: boolean;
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
  onFallbackToOsm?: () => void;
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

function GoogleMapStatusBadge({onFallbackToOsm}: {onFallbackToOsm?: () => void}) {
  const status = useApiLoadingStatus();

  useEffect(() => {
    if (status === APILoadingStatus.AUTH_FAILURE && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
  }, [status]);

  if (status === APILoadingStatus.LOADED) return null;

  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="absolute inset-0 z-20 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4">
        <div className="max-w-sm w-full bg-white dark:bg-stone-900 border border-amber-300 dark:border-amber-700 rounded-2xl p-4 shadow-xl text-center space-y-2.5">
          <AlertTriangle className="w-7 h-7 text-amber-600 mx-auto" />
          <div className="text-sm font-bold text-slate-900 dark:text-stone-100">
            Gagal Memuat Google Maps
          </div>
          <p className="text-xs text-slate-600 dark:text-stone-300 leading-relaxed">
            Pastikan koneksi internet aktif dan API Key Google Maps Platform tersedia. Anda tetap
            dapat menggunakan peta pilihan pertama (OSM / TomTom).
          </p>
          {onFallbackToOsm && (
            <button
              type="button"
              onClick={onFallbackToOsm}
              className="px-3.5 py-2 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-bold cursor-pointer"
            >
              Kembali ke Peta OSM / TomTom
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-20 px-3 py-1.5 rounded-full bg-white/85 dark:bg-stone-900/85 backdrop-blur-md border border-slate-200 dark:border-stone-700 shadow text-[11px] font-semibold text-slate-700 dark:text-stone-200">
      Memuat Google Maps &amp; Info Lalin...
    </div>
  );
}

function GoogleMapImperativeLayers({
  trafficLayerEnabled,
  railwayLayerEnabled,
  freightLayerEnabled,
  asdpLayerEnabled,
  alkiLayerEnabled,
  flightLayerEnabled,
  tsunamiLayerEnabled,
  tsunamiSnapshot,
  fireLayerEnabled,
  fireSnapshot,
  officerFireReports,
  poskos,
  focusLat,
  focusLng,
  focusZoom,
  focusNonce,
  onMapReady,
  onSelectAlkiTss,
  onOpenTsunamiModal,
}: {
  trafficLayerEnabled: boolean;
  railwayLayerEnabled: boolean;
  freightLayerEnabled: boolean;
  asdpLayerEnabled: boolean;
  alkiLayerEnabled: boolean;
  flightLayerEnabled: boolean;
  tsunamiLayerEnabled: boolean;
  tsunamiSnapshot: BantenTsunamiSnapshot | null;
  fireLayerEnabled: boolean;
  fireSnapshot: BantenFireHotspotSnapshot | null;
  officerFireReports: ParsedOfficerFireReport[];
  poskos: Posko[];
  focusLat: number | null;
  focusLng: number | null;
  focusZoom: number | null;
  focusNonce?: number | null;
  onMapReady: (map: google.maps.Map | null) => void;
  onSelectAlkiTss?: (featureKind: MaritimeCorridorFeatureKind, lat: number, lng: number) => void;
  onOpenTsunamiModal?: () => void;
}) {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const trafficLayerRef = useRef<google.maps.TrafficLayer | null>(null);
  const geofenceCirclesRef = useRef<google.maps.Circle[]>([]);
  const railPolylinesRef = useRef<google.maps.Polyline[]>([]);
  const alkiShapesRef = useRef<Array<google.maps.Polyline | google.maps.Polygon>>([]);
  const asdpPolylinesRef = useRef<google.maps.Polyline[]>([]);
  const flightPolylinesRef = useRef<google.maps.Polyline[]>([]);
  const tsunamiShapesRef = useRef<Array<google.maps.Polyline | google.maps.Polygon | google.maps.Circle>>([]);
  const fireShapesRef = useRef<google.maps.Circle[]>([]);
  const hasCenteredRef = useRef(false);
  const [railZoomBucket, setRailZoomBucket] = useState<'far' | 'mid' | 'close'>('mid');

  const onMapReadyRef = useRef(onMapReady);
  onMapReadyRef.current = onMapReady;
  const onSelectAlkiTssRef = useRef(onSelectAlkiTss);
  onSelectAlkiTssRef.current = onSelectAlkiTss;
  const onOpenTsunamiModalRef = useRef(onOpenTsunamiModal);
  onOpenTsunamiModalRef.current = onOpenTsunamiModal;

  useEffect(() => {
    onMapReadyRef.current(map ?? null);
    if (!map) return;
    const syncZoomBucket = () => {
      const z = map.getZoom() ?? 11;
      const nextBucket: 'far' | 'mid' | 'close' = z <= 11 ? 'far' : z >= 14 ? 'close' : 'mid';
      setRailZoomBucket((prev) => (prev === nextBucket ? prev : nextBucket));
    };
    syncZoomBucket();
    const zoomListener = map.addListener('zoom_changed', syncZoomBucket);
    return () => {
      zoomListener.remove();
      onMapReadyRef.current(null);
    };
  }, [map]);

  // Attach / detach Google Maps live TrafficLayer
  useEffect(() => {
    if (!map || !mapsLib) return;
    if (!trafficLayerRef.current) {
      trafficLayerRef.current = new mapsLib.TrafficLayer({autoRefresh: true});
    }
    trafficLayerRef.current.setMap(trafficLayerEnabled ? map : null);
    return () => {
      trafficLayerRef.current?.setMap(null);
    };
  }, [map, mapsLib, trafficLayerEnabled]);

  // Render Posko Geofence Circles via imperative SDK refs (never in React state)
  useEffect(() => {
    for (const c of geofenceCirclesRef.current) {
      c.setMap(null);
    }
    geofenceCirclesRef.current = [];

    if (!map || !mapsLib) return;

    const created: google.maps.Circle[] = poskos.map(
      (p) =>
        new mapsLib.Circle({
          map,
          center: {lat: p.lat, lng: p.lng},
          radius: Math.max(25, p.radiusMeters || 100),
          strokeColor: '#0369a1',
          strokeOpacity: 0.7,
          strokeWeight: 1.5,
          fillColor: '#0284c7',
          fillOpacity: 0.12,
          clickable: false,
        })
    );
    geofenceCirclesRef.current = created;

    return () => {
      for (const c of created) {
        c.setMap(null);
      }
      geofenceCirclesRef.current = [];
    };
  }, [map, mapsLib, poskos]);

  // Render Curved OSM Railway Polylines: KRL (THB↔RK double track), KA Lokal Merak (RK↔MER single track), Tangerang, SHIA, Industri
  useEffect(() => {
    for (const line of railPolylinesRef.current) {
      line.setMap(null);
    }
    railPolylinesRef.current = [];

    if (!map || !mapsLib || !railwayLayerEnabled) return;

    const haloWeight = railZoomBucket === 'far' ? 5 : railZoomBucket === 'close' ? 7.2 : 6;
    const bedWeight = railZoomBucket === 'far' ? 3.2 : railZoomBucket === 'close' ? 5 : 4.2;
    const bedOpacity = railZoomBucket === 'far' ? 0.88 : 0.94;
    const dashScale = railZoomBucket === 'far' ? 1.45 : railZoomBucket === 'close' ? 2.1 : 1.75;
    const dashRepeat = railZoomBucket === 'far' ? '10px' : railZoomBucket === 'close' ? '14px' : '12px';

    const created: google.maps.Polyline[] = [];
    const pushStyledRailLine = (
      path: ReadonlyArray<LatLngPoint>,
      bedColor: string,
      dashColor: string,
      weightDelta = 0
    ) => {
      const mutablePath = [...path];
      created.push(
        new mapsLib.Polyline({
          map,
          path: mutablePath,
          geodesic: false,
          strokeColor: '#FFFFFF',
          strokeOpacity: 0.62,
          strokeWeight: Math.max(4, haloWeight + weightDelta),
          clickable: false,
          zIndex: 20,
        }),
        new mapsLib.Polyline({
          map,
          path: mutablePath,
          geodesic: false,
          strokeColor: bedColor,
          strokeOpacity: bedOpacity,
          strokeWeight: Math.max(2.6, bedWeight + weightDelta),
          clickable: false,
          zIndex: 21,
        }),
        new mapsLib.Polyline({
          map,
          path: mutablePath,
          geodesic: false,
          strokeColor: dashColor,
          strokeOpacity: 0,
          strokeWeight: 2,
          clickable: false,
          zIndex: 22,
          icons: [
            {
              icon: {
                path: 'M 0,-1 0,1',
                strokeOpacity: 0.95,
                scale: dashScale,
                strokeColor: dashColor,
              },
              offset: '0',
              repeat: dashRepeat,
            },
          ],
        })
      );
    };

    // KRL Commuter Line (Tanah Abang ↔ Rangkasbitung · Double Track)
    pushStyledRailLine(KRL_RANGKASBITUNG_POLYLINE, '#334155', '#F8FAFC');

    // KA Lokal Merak (Rangkasbitung ↔ Merak · Single Track, transit di St. Rangkasbitung)
    pushStyledRailLine(KA_LOKAL_MERAK_POLYLINE, '#0369A1', '#E0F2FE');

    // Tangerang Main Corridor (Poris – Batu Ceper – Tanah Tinggi – Tangerang)
    pushStyledRailLine(TANGERANG_MAIN_RAIL_POLYLINE, '#0F766E', '#F0FDFA');

    // Bandara Soekarno-Hatta Branch (Batu Ceper – Perimeter Selatan – Bandara SHIA)
    pushStyledRailLine(BANDARA_SOETTA_RAIL_POLYLINE, '#0891B2', '#ECFEFF', -0.25);

    // Kalideres – Rawa Buaya – Pesing – Grogol – Duri – Tanah Abang Connector
    pushStyledRailLine(DURI_TANAH_ABANG_RAIL_POLYLINE, '#0891B2', '#ECFEFF', -0.25);

    // Banten Industrial Freight Spur (Krenceng – Cigading) when freightLayerEnabled
    if (freightLayerEnabled) {
      pushStyledRailLine(BANTEN_INDUSTRI_RAIL_POLYLINE, '#92400E', '#FEF08A', -0.2);
    }

    // Jalur Non-Aktif (Jalur Mati) wilayah Banten: garis putus-putus abu-abu tanpa kereta bergerak
    const nonAktifInfoWindow = new mapsLib.InfoWindow();
    let pinnedNonAktif = false;
    const closeListener = nonAktifInfoWindow.addListener('closeclick', () => {
      pinnedNonAktif = false;
    });
    const showNonAktifTooltip = (
      corridorLabel: string,
      latLng: google.maps.LatLng | null,
      pin: boolean
    ) => {
      const content = document.createElement('div');
      content.style.fontSize = '12px';
      content.style.lineHeight = '1.35';
      const titleEl = document.createElement('div');
      titleEl.style.fontWeight = '700';
      titleEl.style.color = '#334155';
      titleEl.textContent = 'Non-Aktif';
      const labelEl = document.createElement('div');
      labelEl.style.color = '#475569';
      labelEl.style.marginTop = '2px';
      labelEl.textContent = corridorLabel;
      content.appendChild(titleEl);
      content.appendChild(labelEl);
      nonAktifInfoWindow.setContent(content);
      if (latLng) {
        nonAktifInfoWindow.setPosition(latLng);
      }
      pinnedNonAktif = pin;
      nonAktifInfoWindow.open({map});
    };
    const listeners: google.maps.MapsEventListener[] = [closeListener];
    for (const corridor of NONAKTIF_BANTEN_RAIL_CORRIDORS) {
      const deadLine = new mapsLib.Polyline({
        map,
        path: [...corridor.coords],
        geodesic: false,
        strokeColor: '#64748B',
        strokeOpacity: 0,
        strokeWeight: 6,
        clickable: true,
        zIndex: 18,
        icons: [
          {
            icon: {
              path: 'M 0,-1 0,1',
              strokeOpacity: 0.72,
              strokeWeight: 2.6,
              scale: 2.6,
              strokeColor: '#64748B',
            },
            offset: '0',
            repeat: '12px',
          },
        ],
      });
      listeners.push(
        deadLine.addListener('mouseover', (evt: google.maps.MapMouseEvent) => {
          if (!pinnedNonAktif) {
            showNonAktifTooltip(corridor.label, evt.latLng ?? null, false);
          }
        }),
        deadLine.addListener('mouseout', () => {
          if (!pinnedNonAktif) {
            nonAktifInfoWindow.close();
          }
        }),
        deadLine.addListener('click', (evt: google.maps.MapMouseEvent) => {
          showNonAktifTooltip(corridor.label, evt.latLng ?? null, true);
        })
      );
      created.push(deadLine);
    }

    railPolylinesRef.current = created;

    return () => {
      nonAktifInfoWindow.close();
      for (const listener of listeners) {
        listener.remove();
      }
      for (const line of created) {
        line.setMap(null);
      }
      railPolylinesRef.current = [];
    };
  }, [map, mapsLib, railwayLayerEnabled, freightLayerEnabled, railZoomBucket]);

  // Render ASDP Merak–Bakauheni Sea Crossing Polylines (Reguler & Eksekutif Dermaga 6)
  useEffect(() => {
    for (const line of asdpPolylinesRef.current) {
      line.setMap(null);
    }
    asdpPolylinesRef.current = [];

    if (!map || !mapsLib || !asdpLayerEnabled) return;

    const regLine = new mapsLib.Polyline({
      map,
      path: ASDP_REGULER_SEA_POLYLINE,
      geodesic: true,
      strokeColor: '#0284C7',
      strokeOpacity: 0,
      strokeWeight: 3.5,
      clickable: false,
      zIndex: 15,
      icons: [
        {
          icon: {
            path: 'M 0,-1 0,1',
            strokeOpacity: 0.9,
            scale: 2.5,
            strokeColor: '#0284C7',
          },
          offset: '0',
          repeat: '16px',
        },
      ],
    });

    const eksLine = new mapsLib.Polyline({
      map,
      path: ASDP_EKSEKUTIF_SEA_POLYLINE,
      geodesic: true,
      strokeColor: '#4F46E5',
      strokeOpacity: 0,
      strokeWeight: 4,
      clickable: false,
      zIndex: 16,
      icons: [
        {
          icon: {
            path: 'M 0,-1 0,1',
            strokeOpacity: 0.95,
            scale: 2.8,
            strokeColor: '#4F46E5',
          },
          offset: '0',
          repeat: '16px',
        },
      ],
    });

    const branchLines = ASDP_PIER_BRANCH_POLYLINES.map(
      (b) =>
        new mapsLib.Polyline({
          map,
          path: b.path,
          geodesic: true,
          strokeColor: b.serviceType === 'EKSEKUTIF' ? '#4F46E5' : '#0EA5E9',
          strokeOpacity: 0.8,
          strokeWeight: 2.2,
          clickable: false,
          zIndex: 14,
        })
    );

    const created = [regLine, eksLine, ...branchLines];
    asdpPolylinesRef.current = created;

    return () => {
      for (const line of created) {
        line.setMap(null);
      }
      asdpPolylinesRef.current = [];
    };
  }, [map, mapsLib, asdpLayerEnabled]);

  // Render ALKI 1 Corridor (50 NM), Sunda Strait TSS Lanes, & Crossing Area
  useEffect(() => {
    for (const shape of alkiShapesRef.current) {
      shape.setMap(null);
    }
    alkiShapesRef.current = [];

    if (!map || !mapsLib || !alkiLayerEnabled) return;

    const created: Array<google.maps.Polyline | google.maps.Polygon> = [];
    const bindShapeClick = (
      shape: google.maps.Polyline | google.maps.Polygon,
      featureKind: MaritimeCorridorFeatureKind,
      fallback: {lat: number; lng: number}
    ) => {
      shape.addListener('click', (ev: google.maps.MapMouseEvent) => {
        const pt = extractDragLatLng(ev) ?? fallback;
        onSelectAlkiTssRef.current?.(featureKind, pt.lat, pt.lng);
      });
    };

    const alkiCorridorPoly = new mapsLib.Polygon({
      map,
      paths: ALKI_1_CORRIDOR_POLYGON,
      strokeOpacity: 0,
      strokeWeight: 0,
      fillColor: '#4F46E5',
      fillOpacity: 0.08,
      clickable: true,
      zIndex: 8,
    });
    bindShapeClick(alkiCorridorPoly, 'alki1_corridor', {lat: -6.15, lng: 105.6});
    created.push(alkiCorridorPoly);

    for (const boundary of [ALKI_1_WEST_BOUNDARY, ALKI_1_EAST_BOUNDARY]) {
      const bLine = new mapsLib.Polyline({
        map,
        path: boundary,
        geodesic: true,
        strokeColor: '#6366F1',
        strokeOpacity: 0,
        strokeWeight: 1.5,
        clickable: true,
        zIndex: 9,
        icons: [
          {
            icon: {
              path: 'M 0,-1 0,1',
              strokeOpacity: 0.65,
              scale: 1.8,
              strokeColor: '#6366F1',
            },
            offset: '0',
            repeat: '16px',
          },
        ],
      });
      bindShapeClick(bLine, 'alki1_corridor', {lat: -6.15, lng: 105.6});
      created.push(bLine);
    }

    const centerline = new mapsLib.Polyline({
      map,
      path: ALKI_1_CENTERLINE,
      geodesic: true,
      strokeColor: '#3730A3',
      strokeOpacity: 0,
      strokeWeight: 2.8,
      clickable: true,
      zIndex: 10,
      icons: [
        {
          icon: {
            path: 'M 0,-1 0,1',
            strokeOpacity: 0.9,
            scale: 2.3,
            strokeColor: '#3730A3',
          },
          offset: '0',
          repeat: '18px',
        },
      ],
    });
    bindShapeClick(centerline, 'alki1_corridor', {lat: -6.15, lng: 105.6});
    created.push(centerline);

    const sepZone = new mapsLib.Polygon({
      map,
      paths: TSS_SUNDA_SEPARATION_ZONE,
      strokeColor: '#7C3AED',
      strokeOpacity: 0.78,
      strokeWeight: 1.5,
      fillColor: '#7C3AED',
      fillOpacity: 0.2,
      clickable: true,
      zIndex: 11,
    });
    bindShapeClick(sepZone, 'tss_sunda', {lat: -6.01, lng: 105.845});
    created.push(sepZone);

    const northbound = new mapsLib.Polyline({
      map,
      path: TSS_SUNDA_NORTHBOUND_LANE,
      geodesic: true,
      strokeColor: '#059669',
      strokeOpacity: 0.9,
      strokeWeight: 4.2,
      clickable: true,
      zIndex: 12,
    });
    bindShapeClick(northbound, 'tss_sunda', {lat: -6.01, lng: 105.845});
    created.push(northbound);

    const southbound = new mapsLib.Polyline({
      map,
      path: TSS_SUNDA_SOUTHBOUND_LANE,
      geodesic: true,
      strokeColor: '#0284C7',
      strokeOpacity: 0.9,
      strokeWeight: 4.2,
      clickable: true,
      zIndex: 12,
    });
    bindShapeClick(southbound, 'tss_sunda', {lat: -6.01, lng: 105.845});
    created.push(southbound);

    const crossingPoly = new mapsLib.Polygon({
      map,
      paths: SUNDA_CROSSING_ZONE_POLYGON,
      strokeColor: '#D97706',
      strokeOpacity: 0.88,
      strokeWeight: 2,
      fillColor: '#F59E0B',
      fillOpacity: 0.16,
      clickable: true,
      zIndex: 13,
    });
    bindShapeClick(crossingPoly, 'crossing_zone', SUNDA_CROSSING_ZONE_CENTER);
    created.push(crossingPoly);

    alkiShapesRef.current = created;

    return () => {
      for (const shape of created) {
        shape.setMap(null);
      }
      alkiShapesRef.current = [];
    };
  }, [map, mapsLib, alkiLayerEnabled]);

  // Draw dashed flight corridors for CGK, Pondok Cabe (PCB), & Budiarto Curug (BTO)
  useEffect(() => {
    for (const line of flightPolylinesRef.current) {
      line.setMap(null);
    }
    flightPolylinesRef.current = [];

    if (!map || !mapsLib || !flightLayerEnabled) return;

    const created = BANTEN_FLIGHT_CORRIDORS.map((corridor) => {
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
      return new mapsLib.Polyline({
        map,
        path: corridor.waypoints.map((w) => ({lat: w.lat, lng: w.lng})),
        geodesic: true,
        strokeColor: color,
        strokeOpacity: 0,
        strokeWeight: isBto || isPcb ? 1.8 : 2,
        clickable: false,
        zIndex: 13,
        icons: [
          {
            icon: {
              path: 'M 0,-1 0,1',
              strokeOpacity: isHeli ? 0.52 : 0.45,
              scale: 2,
              strokeColor: color,
            },
            offset: '0',
            repeat: isHeli ? '11px' : '14px',
          },
        ],
      });
    });

    flightPolylinesRef.current = created;

    return () => {
      for (const line of created) {
        line.setMap(null);
      }
      flightPolylinesRef.current = [];
    };
  }, [map, mapsLib, flightLayerEnabled]);

  // Draw BMKG Tsunami Hazard Polygons, Evacuation Routes, and Seismic Circles
  useEffect(() => {
    for (const shape of tsunamiShapesRef.current) {
      shape.setMap(null);
    }
    tsunamiShapesRef.current = [];

    if (!map || !mapsLib || !tsunamiLayerEnabled) return;

    const isTsunamiThreat =
      tsunamiSnapshot?.warningLevel === 'AWAS' ||
      tsunamiSnapshot?.warningLevel === 'SIAGA' ||
      tsunamiSnapshot?.warningLevel === 'WASPADA';

    const created: Array<google.maps.Polyline | google.maps.Polygon | google.maps.Circle> = [];

    for (const zone of BANTEN_TSUNAMI_HAZARD_ZONES) {
      const poly = new mapsLib.Polygon({
        map,
        paths: zone.polygon,
        strokeColor: isTsunamiThreat
          ? '#DC2626'
          : zone.riskTier === 'Sangat Tinggi'
            ? '#EA580C'
            : '#0891B2',
        strokeOpacity: isTsunamiThreat ? 0.9 : 0.65,
        strokeWeight: isTsunamiThreat ? 2.4 : 1.5,
        fillColor: isTsunamiThreat ? '#EF4444' : '#06B6D4',
        fillOpacity: isTsunamiThreat ? 0.24 : 0.11,
        clickable: true,
        zIndex: 14,
      });
      poly.addListener('click', () => {
        onOpenTsunamiModalRef.current?.();
      });
      created.push(poly);
    }

    for (const tes of BANTEN_TSUNAMI_EVACUATION_POINTS) {
      const line = new mapsLib.Polyline({
        map,
        path: [
          {lat: tes.coastalOriginLat, lng: tes.coastalOriginLng},
          {lat: tes.lat, lng: tes.lng},
        ],
        geodesic: true,
        strokeColor: '#059669',
        strokeOpacity: 0,
        strokeWeight: isTsunamiThreat ? 2.8 : 2,
        clickable: false,
        zIndex: 15,
        icons: [
          {
            icon: {
              path: 'M 0,-1 0,1',
              strokeOpacity: isTsunamiThreat ? 0.92 : 0.72,
              scale: 2.2,
              strokeColor: '#059669',
            },
            offset: '0',
            repeat: '12px',
          },
        ],
      });
      created.push(line);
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
      const circle = new mapsLib.Circle({
        map,
        center: {lat: quake.lat, lng: quake.lng},
        radius: Math.max(8000, Math.round(quake.magnitude * 3800)),
        strokeColor: quake.isTsunamiPotential ? '#DC2626' : '#0891B2',
        strokeOpacity: quake.isTsunamiPotential ? 0.72 : 0.42,
        strokeWeight: quake.isTsunamiPotential ? 2 : 1.2,
        fillColor: quake.isTsunamiPotential ? '#EF4444' : '#06B6D4',
        fillOpacity: quake.isTsunamiPotential ? 0.14 : 0.06,
        clickable: false,
        zIndex: 15,
      });
      created.push(circle);
    }

    tsunamiShapesRef.current = created;

    return () => {
      for (const shape of created) {
        shape.setMap(null);
      }
      tsunamiShapesRef.current = [];
    };
  }, [map, mapsLib, tsunamiLayerEnabled, tsunamiSnapshot]);

  // Draw Geotagged Fire Report 500m Perimeters & High Fire Weather Risk Halos
  useEffect(() => {
    for (const shape of fireShapesRef.current) {
      shape.setMap(null);
    }
    fireShapesRef.current = [];

    if (!map || !mapsLib || !fireLayerEnabled) return;

    const created: google.maps.Circle[] = [];

    if (fireSnapshot) {
      for (const zone of fireSnapshot.fireWeatherZones) {
        if (zone.riskLevel !== 'TINGGI' && zone.riskLevel !== 'EKSTREM') continue;
        created.push(
          new mapsLib.Circle({
            map,
            center: {lat: zone.lat, lng: zone.lng},
            radius: 4500,
            strokeColor: zone.riskLevel === 'EKSTREM' ? '#DC2626' : '#EA580C',
            strokeOpacity: 0.55,
            strokeWeight: 1.4,
            fillColor: zone.riskLevel === 'EKSTREM' ? '#EF4444' : '#F97316',
            fillOpacity: 0.08,
            clickable: false,
            zIndex: 14,
          })
        );
      }
    }

    for (const report of officerFireReports) {
      created.push(
        new mapsLib.Circle({
          map,
          center: {lat: report.lat, lng: report.lng},
          radius: 500,
          strokeColor: '#DC2626',
          strokeOpacity: 0.8,
          strokeWeight: 2,
          fillColor: '#EF4444',
          fillOpacity: 0.16,
          clickable: false,
          zIndex: 16,
        })
      );
    }

    fireShapesRef.current = created;

    return () => {
      for (const shape of created) {
        shape.setMap(null);
      }
      fireShapesRef.current = [];
    };
  }, [map, mapsLib, fireLayerEnabled, fireSnapshot, officerFireReports]);

  // Initial focus on first loaded Posko if no explicit focusTarget
  const firstPoskoLat = poskos[0]?.lat ?? null;
  const firstPoskoLng = poskos[0]?.lng ?? null;
  useEffect(() => {
    if (!map || focusLat !== null || hasCenteredRef.current) return;
    if (firstPoskoLat !== null && firstPoskoLng !== null) {
      hasCenteredRef.current = true;
      map.panTo({lat: firstPoskoLat, lng: firstPoskoLng});
      map.setZoom(11);
    }
  }, [map, focusLat, firstPoskoLat, firstPoskoLng]);

  // External focus target synchronization (primitive deps only)
  useEffect(() => {
    if (!map || focusLat === null || focusLng === null) return;
    hasCenteredRef.current = true;
    map.panTo({lat: focusLat, lng: focusLng});
    const currentZoom = map.getZoom() ?? 11;
    const nextZoom = focusZoom ?? Math.max(Math.round(currentZoom), 14);
    map.setZoom(nextZoom);
  }, [map, focusLat, focusLng, focusZoom, focusNonce]);

  return null;
}

function PoskoGoogleMapInner({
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
  fullBleed = false,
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
  onFallbackToOsm,
}: PoskoGoogleMapProps) {
  const {isDark} = useTheme();
  const canAdminDrag = Boolean(isAdmin && adminDragMode && !onMapPick);
  const [selectedItem, setSelectedItem] = useState<GoogleSelectedItem | null>(null);
  const [poskoPopupTab, setPoskoPopupTab] = useState<'chat' | 'info'>('chat');
  const [mapZoom, setMapZoom] = useState<number>(focusTarget?.zoom ?? 11);
  const [mapTypeId, setMapTypeId] = useState<'roadmap' | 'hybrid'>('roadmap');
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

  const [internalTrafficLayerEnabled, setInternalTrafficLayerEnabled] = useState(true);
  const trafficLayerEnabled =
    controlledTrafficLayer !== undefined ? controlledTrafficLayer : internalTrafficLayerEnabled;

  const setTrafficLayerEnabled = useCallback(
    (updater: boolean | ((prev: boolean) => boolean)) => {
      const next = typeof updater === 'function' ? updater(trafficLayerEnabled) : updater;
      if (controlledTrafficLayer === undefined) {
        setInternalTrafficLayerEnabled(next);
      }
      onTrafficLayerChange?.(next);
    },
    [controlledTrafficLayer, trafficLayerEnabled, onTrafficLayerChange]
  );

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<google.maps.Map | null>(null);
  const [markerPixel, setMarkerPixel] = useState<{x: number; y: number} | null>(null);
  const handleMapReady = useCallback((instance: google.maps.Map | null) => {
    mapInstanceRef.current = instance;
  }, []);
  const handlePopupAutoPan = useCallback((dx: number, dy: number) => {
    mapInstanceRef.current?.panBy(dx, dy);
  }, []);

  const [activeFocusHighlight, setActiveFocusHighlight] = useState<{
    lat: number;
    lng: number;
    label?: string;
    targetKind?: MapFocusEntityKind;
    targetId?: string;
    nonce: number;
  } | null>(null);

  useEffect(() => {
    if (!focusTarget) return;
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

  const chatsByPosko = useMemo(() => {
    const grouped: Record<string, PoskoChatMessage[]> = {};
    for (const msg of poskoChats) {
      if (!grouped[msg.poskoId]) grouped[msg.poskoId] = [];
      grouped[msg.poskoId].push(msg);
    }
    return grouped;
  }, [poskoChats]);

  const patrolReportChats = useMemo(
    () =>
      poskoChats.filter(
        (msg) => typeof msg.reportLat === 'number' && typeof msg.reportLng === 'number'
      ),
    [poskoChats]
  );

  const officerFireReports = useMemo(
    () => extractOfficerFireReports(poskoChats, poskos),
    [poskoChats, poskos]
  );

  const tsunamiQuakesToRender = useMemo(() => {
    const list = [...(tsunamiSnapshot?.bantenRelevantQuakes ?? [])];
    if (
      tsunamiSnapshot?.latestAutoGempa &&
      (tsunamiSnapshot.latestAutoGempa.isBantenRelevant ||
        tsunamiSnapshot.latestAutoGempa.isTsunamiPotential) &&
      !list.some((q) => q.id === tsunamiSnapshot.latestAutoGempa?.id)
    ) {
      list.unshift(tsunamiSnapshot.latestAutoGempa);
    }
    return list.slice(0, 8);
  }, [tsunamiSnapshot]);

  const isTsunamiThreatActive =
    tsunamiSnapshot?.warningLevel === 'AWAS' ||
    tsunamiSnapshot?.warningLevel === 'SIAGA' ||
    tsunamiSnapshot?.warningLevel === 'WASPADA';

  const handleZoomIn = useCallback(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const nextZoom = Math.min(20, (map.getZoom() ?? 11) + 1);
    map.setZoom(nextZoom);
    setMapZoom(Math.round(nextZoom));
  }, []);

  const handleZoomOut = useCallback(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const nextZoom = Math.max(5, (map.getZoom() ?? 11) - 1);
    map.setZoom(nextZoom);
    setMapZoom(Math.round(nextZoom));
  }, []);

  const handleRecenterBanten = useCallback(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    map.panTo({lat: DEFAULT_CENTER.lat, lng: DEFAULT_CENTER.lng});
    map.setZoom(10);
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

  const handleSelectAlkiTss = useCallback(
    (featureKind: MaritimeCorridorFeatureKind, lat: number, lng: number) => {
      if (onMapPick) {
        onMapPick({lat, lng});
        return;
      }
      setSelectedItem({
        kind: 'alki_tss',
        featureKind,
        clickLat: lat,
        clickLng: lng,
      });
    },
    [onMapPick]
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

  const selectedInfoPosition = useMemo<LatLngPoint | null>(() => {
    if (!selectedItem) return null;
    if (selectedItem.kind === 'train') {
      return selectedLiveTrain ? {lat: selectedLiveTrain.lat, lng: selectedLiveTrain.lng} : null;
    }
    if (selectedItem.kind === 'asdp_vessel') {
      return selectedAsdpVessel
        ? {lat: selectedAsdpVessel.lat, lng: selectedAsdpVessel.lng}
        : null;
    }
    if (selectedItem.kind === 'banten_vessel') {
      return selectedBantenVessel
        ? {lat: selectedBantenVessel.lat, lng: selectedBantenVessel.lng}
        : null;
    }
    if (selectedItem.kind === 'banten_port') {
      return selectedBantenPort
        ? {lat: selectedBantenPort.lat, lng: selectedBantenPort.lng}
        : null;
    }
    if (selectedItem.kind === 'alki_tss') {
      const detail = getAlkiTssRegulatoryDetail(selectedItem.featureKind);
      return {
        lat: selectedItem.clickLat ?? detail.focusPoint.lat,
        lng: selectedItem.clickLng ?? detail.focusPoint.lng,
      };
    }
    if (selectedItem.kind === 'flight') {
      return selectedFlight ? {lat: selectedFlight.lat, lng: selectedFlight.lng} : null;
    }
    if (selectedItem.kind === 'airport') {
      const ap = BANTEN_AIRPORT_TERMINALS.find((a) => a.airportId === selectedItem.airportId);
      return ap ? {lat: ap.lat, lng: ap.lng} : null;
    }
    if (selectedItem.kind === 'reference_airfield') {
      const refAf = BANTEN_REFERENCE_AIRFIELDS.find((a) => a.id === selectedItem.airfieldId);
      return refAf ? {lat: refAf.lat, lng: refAf.lng} : null;
    }
    if (selectedItem.kind === 'weather_region') {
      return selectedWeatherRegion
        ? {lat: selectedWeatherRegion.lat, lng: selectedWeatherRegion.lng}
        : null;
    }
    if (selectedItem.kind === 'marine_wave') {
      return selectedMarineWave
        ? {lat: selectedMarineWave.lat, lng: selectedMarineWave.lng}
        : null;
    }
    if (selectedItem.kind === 'pjl') {
      return selectedLivePjl ? {lat: selectedLivePjl.lat, lng: selectedLivePjl.lng} : null;
    }
    if (selectedItem.kind === 'station') {
      return selectedStation ? {lat: selectedStation.lat, lng: selectedStation.lng} : null;
    }
    if (selectedItem.kind === 'tsunami_quake') {
      return selectedTsunamiQuake
        ? {lat: selectedTsunamiQuake.lat, lng: selectedTsunamiQuake.lng}
        : null;
    }
    if (selectedItem.kind === 'evacuation_point') {
      return selectedEvacuationPoint
        ? {lat: selectedEvacuationPoint.lat, lng: selectedEvacuationPoint.lng}
        : null;
    }
    if (selectedItem.kind === 'fire_report') {
      return selectedFireReport ? {lat: selectedFireReport.lat, lng: selectedFireReport.lng} : null;
    }
    if (selectedItem.kind === 'fire_hotspot') {
      return selectedFireHotspot
        ? {lat: selectedFireHotspot.lat, lng: selectedFireHotspot.lng}
        : null;
    }
    if (selectedItem.kind === 'damkar') {
      return selectedDamkarStation
        ? {lat: selectedDamkarStation.lat, lng: selectedDamkarStation.lng}
        : null;
    }
    if (selectedItem.kind === 'freight_report') {
      return selectedFreightReport
        ? {lat: selectedFreightReport.lat, lng: selectedFreightReport.lng}
        : null;
    }
    if (selectedItem.kind === 'patrol_report') {
      if (
        typeof selectedItem.data.reportLat === 'number' &&
        typeof selectedItem.data.reportLng === 'number'
      ) {
        return {lat: selectedItem.data.reportLat, lng: selectedItem.data.reportLng};
      }
      return null;
    }
    return {lat: selectedItem.data.lat, lng: selectedItem.data.lng};
  }, [
    selectedItem,
    selectedLiveTrain,
    selectedAsdpVessel,
    selectedBantenVessel,
    selectedBantenPort,
    selectedFlight,
    selectedWeatherRegion,
    selectedMarineWave,
    selectedLivePjl,
    selectedStation,
    selectedTsunamiQuake,
    selectedEvacuationPoint,
    selectedFireReport,
    selectedFireHotspot,
    selectedDamkarStation,
  ]);

  if (!GOOGLE_MAPS_API_KEY) {
    return (
      <div
        className={
          fullBleed
            ? 'w-full h-full flex items-center justify-center bg-slate-100 dark:bg-stone-950 p-4'
            : `${heightClassName} w-full rounded-xl border border-amber-300 bg-amber-50 flex items-center justify-center p-4`
        }
      >
        <div className="max-w-md w-full bg-white dark:bg-stone-900 border border-amber-200 dark:border-amber-800 rounded-2xl p-5 shadow-lg text-center space-y-2.5">
          <AlertTriangle className="w-8 h-8 text-amber-600 mx-auto" />
          <div className="text-sm font-bold text-slate-900 dark:text-stone-100">
            API Key Google Maps Belum Dikonfigurasi
          </div>
          <p className="text-xs text-slate-600 dark:text-stone-300 leading-relaxed">
            Google Maps &amp; lapisan lalu lintas memerlukan konfigurasi kunci API Google Maps
            Platform. Silakan gunakan peta pilihan pertama (OSM / TomTom).
          </p>
          {onFallbackToOsm && (
            <button
              type="button"
              onClick={onFallbackToOsm}
              className="px-4 py-2 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-bold cursor-pointer"
            >
              Gunakan Peta OSM / TomTom
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={fullBleed ? 'relative w-full h-full' : 'space-y-2.5'}>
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
                Google Traffic: {trafficLayerEnabled ? 'Aktif' : 'Nonaktif'}
              </span>
            </button>
            <button
              type="button"
              onClick={() =>
                setMapTypeId((prev) => (prev === 'roadmap' ? 'hybrid' : 'roadmap'))
              }
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg font-medium bg-white text-slate-700 border border-slate-300 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 text-[#EA580C]" />
              <span>{mapTypeId === 'hybrid' ? 'Mode Satelit' : 'Mode Jalan'}</span>
            </button>
          </div>
          <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
            Google Maps + Info Lalin Real-Time
          </span>
        </div>
      )}

      <div
        ref={mapContainerRef}
        className={
          fullBleed
            ? 'w-full h-full bg-sky-100 dark:bg-stone-950 relative'
            : `${heightClassName} w-full rounded-xl overflow-hidden border border-slate-200 bg-sky-100 dark:bg-stone-950 relative`
        }
      >
        <APIProvider apiKey={GOOGLE_MAPS_API_KEY} libraries={GOOGLE_MAP_LIBRARIES} language="id" region="ID">
          <GoogleMapStatusBadge onFallbackToOsm={onFallbackToOsm} />
          <GoogleMap
            key={isDark && mapTypeId === 'roadmap' ? 'gm-dark' : 'gm-light'}
            mapId={GOOGLE_MAP_ID}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            defaultCenter={{
              lat: focusTarget?.lat ?? DEFAULT_CENTER.lat,
              lng: focusTarget?.lng ?? DEFAULT_CENTER.lng,
            }}
            defaultZoom={focusTarget?.zoom ?? 11}
            minZoom={5}
            maxZoom={20}
            mapTypeId={mapTypeId}
            colorScheme={isDark && mapTypeId === 'roadmap' ? 'DARK' : 'LIGHT'}
            disableDefaultUI
            gestureHandling="greedy"
            clickableIcons={false}
            style={{
              width: '100%',
              height: '100%',
              cursor: onMapPick ? 'crosshair' : undefined,
            }}
            onZoomChanged={(ev) => {
              const z = ev.map.getZoom();
              if (typeof z === 'number' && Number.isFinite(z)) {
                const rounded = Math.round(z);
                setMapZoom((prev) => (prev === rounded ? prev : rounded));
              }
            }}
            onClick={(ev) => {
              const latLng = ev.detail?.latLng;
              if (onMapPick && latLng) {
                onMapPick({
                  lat: Number(latLng.lat.toFixed(6)),
                  lng: Number(latLng.lng.toFixed(6)),
                });
                return;
              }
              setSelectedItem(null);
            }}
          >
            <GoogleMapImperativeLayers
              trafficLayerEnabled={trafficLayerEnabled}
              railwayLayerEnabled={railwayLayerEnabled}
              freightLayerEnabled={freightLayerEnabled}
              asdpLayerEnabled={asdpLayerEnabled}
              alkiLayerEnabled={alkiLayerEnabled}
              flightLayerEnabled={flightLayerEnabled}
              tsunamiLayerEnabled={tsunamiLayerEnabled}
              tsunamiSnapshot={tsunamiSnapshot}
              fireLayerEnabled={fireLayerEnabled}
              fireSnapshot={fireSnapshot}
              officerFireReports={officerFireReports}
              poskos={scheduleVisiblePoskos}
              focusLat={focusTarget?.lat ?? null}
              focusLng={focusTarget?.lng ?? null}
              focusZoom={focusTarget?.zoom ?? null}
              focusNonce={focusTarget?.focusNonce ?? null}
              onMapReady={handleMapReady}
              onSelectAlkiTss={handleSelectAlkiTss}
              onOpenTsunamiModal={onOpenTsunamiModal}
            />

            {/* Posko & Simpul Data Markers via AdvancedMarker (Active per SPT Schedule & Active Shift Counts) */}
            {scheduleVisiblePoskos.map((posko, idx) => {
              const isSelected =
                selectedItem?.kind === 'posko' && selectedItem.data.id === posko.id;
              const isFocusHighlighted =
                activeFocusHighlight?.targetKind === 'posko' &&
                activeFocusHighlight.targetId === posko.id;
              const isPresent = hasPoskoAttendanceForActiveShift({
                poskoId: posko.id,
                attendances,
                operation: activeOperation,
                shiftConfig,
                now: scheduleClockNow,
              });
              const isDataHub = isPassengerLocationType(posko.type);
              const isPosPjl = isPosPjlType(posko.type);
              const poskoTypeLabel = normalizePoskoType(posko.type);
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
                railwayLayerEnabled && isPosPjl && railwaySnapshot
                  ? findMatchingPjlStateForCoords(
                      posko.lat,
                      posko.lng,
                      railwaySnapshot.pjlStates,
                      350
                    )
                  : null;
              const isPjlBlinking = Boolean(matchedPjl?.isBlinking);
              const latestDotColor = isPjlBlinking
                ? '#DC2626'
                : latestChat
                  ? getTrafficConditionDotColor(latestChat.condition)
                  : null;
              const isEmergency = isPjlBlinking || latestChat?.condition === 'Kejadian Darurat';
              const isCompactZoom =
                mapZoom <= 11 && !isSelected && !canAdminDrag && !isFocusHighlighted;
              const compactDotColor =
                latestDotColor ||
                (isPosPjl
                  ? '#EAB308'
                  : isDataHub
                    ? '#0284C7'
                    : isPresent
                      ? '#2563EB'
                      : '#64748B');

              const borderStroke = isPjlBlinking
                ? '#DC2626'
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

              return (
                <AdvancedMarker
                  key={posko.id}
                  position={{lat: posko.lat, lng: posko.lng}}
                  draggable={canAdminDrag}
                  onDragEnd={(ev) => {
                    const pt = extractDragLatLng(ev);
                    if (pt) {
                      void onMovePoskoCoords?.(posko, pt.lat, pt.lng);
                    }
                  }}
                  zIndex={
                    isFocusHighlighted
                      ? 3100
                      : isPjlBlinking
                        ? 2250
                        : isSelected
                          ? 2000
                          : isPresent
                            ? 220 + idx
                            : 50 + idx
                  }
                  title={`${posko.code} - ${posko.name} (${
                    isPresent ? 'Sudah Hadir' : 'Belum Hadir'
                  })${latestChat ? ` · ${latestChat.condition}` : ''}${
                    canAdminDrag ? ' · Seret untuk geser geotag' : ''
                  }`}
                  onClick={() => {
                    if (onMapPick) {
                      onMapPick({
                        lat: Number(posko.lat.toFixed(6)),
                        lng: Number(posko.lng.toFixed(6)),
                      });
                      return;
                    }
                    setPoskoPopupTab('chat');
                    setSelectedItem({kind: 'posko', data: posko});
                    onSelectPosko?.(posko);
                  }}
                >
                  {isCompactZoom ? (
                    isEmergency ? (
                      <div className="translate-y-1/2 relative flex items-center justify-center select-none cursor-pointer">
                        <span
                          aria-hidden="true"
                          className="posko-compact-pulse pointer-events-none absolute top-1/2 left-1/2 w-6 h-6 rounded-full border-2"
                          style={{
                            borderColor: latestDotColor || '#DC2626',
                            backgroundColor: `${latestDotColor || '#DC2626'}38`,
                          }}
                        />
                        <span
                          aria-hidden="true"
                          className="posko-compact-pulse-delay pointer-events-none absolute top-1/2 left-1/2 w-6 h-6 rounded-full border"
                          style={{borderColor: latestDotColor || '#DC2626'}}
                        />
                        <span
                          className="relative z-10 w-3 h-3 rounded-full border-2 border-white shadow-sm block dishub-pjl-danger-blink"
                          style={{backgroundColor: latestDotColor || '#DC2626'}}
                        />
                      </div>
                    ) : (
                      <div
                        className="translate-y-1/2 w-2 h-2 rounded-full border-[1.5px] border-white shadow-xs cursor-pointer select-none transition-transform duration-150 hover:scale-150"
                        style={{backgroundColor: compactDotColor}}
                      />
                    )
                  ) : (
                    <div
                      className={`relative flex flex-col items-center pb-0.5 select-none group ${
                        canAdminDrag ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                      }`}
                    >
                      {isFocusHighlighted && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute bottom-1.5 left-1/2 -translate-x-1/2 translate-y-1/2"
                        >
                          <span className="focus-target-ring" />
                          <span className="focus-target-ring-delay" />
                        </div>
                      )}
                      <span
                        aria-hidden="true"
                        className="posko-beacon-ring pointer-events-none absolute bottom-1.5 left-1/2 w-5 h-5 rounded-full border-2"
                        style={{
                          borderColor: beaconColor,
                          backgroundColor: `${beaconColor}33`,
                        }}
                      />
                      <span
                        aria-hidden="true"
                        className="posko-beacon-ring-delay pointer-events-none absolute bottom-1.5 left-1/2 w-5 h-5 rounded-full border"
                        style={{borderColor: beaconColor}}
                      />
                      <div
                        className={`relative z-10 px-2.5 py-1.5 rounded-xl border-2 shadow-sm bg-white/92 flex items-center gap-2 whitespace-nowrap transition-transform duration-150 ${
                          isPjlBlinking
                            ? 'dishub-pjl-danger-blink'
                            : canAdminDrag
                              ? 'ring-2 ring-sky-400/75'
                              : isFocusHighlighted
                                ? 'ring-4 ring-amber-400/70 scale-110'
                                : isSelected
                                  ? 'ring-2 ring-[#E55039]/25 scale-110'
                                  : 'group-hover:scale-105'
                        }`}
                        style={{borderColor: canAdminDrag ? '#0284C7' : borderStroke}}
                      >
                        <div className="relative w-7 h-7 flex items-center justify-center shrink-0">
                          {latestDotColor && (
                            <span
                              aria-hidden="true"
                              className="posko-compact-pulse pointer-events-none absolute top-1/2 left-1/2 w-7 h-7 rounded-lg border-2"
                              style={{
                                borderColor: latestDotColor,
                                backgroundColor: `${latestDotColor}2b`,
                              }}
                            />
                          )}
                          <span
                            className={`relative z-10 w-7 h-7 rounded-lg p-0.5 border flex items-center justify-center overflow-hidden ${
                              latestDotColor
                                ? ''
                                : isPosPjl
                                  ? 'bg-amber-50/35 border-amber-300/70'
                                  : isPresent
                                    ? 'bg-blue-50/35 border-blue-200/70'
                                    : 'bg-transparent border-slate-300/60'
                            }`}
                            style={
                              latestDotColor
                                ? {
                                    borderColor: latestDotColor,
                                    backgroundColor: `${latestDotColor}18`,
                                  }
                                : undefined
                            }
                          >
                            {isPosPjl ? (
                              <span className="w-3 h-3 rounded-full bg-yellow-400/85 border border-amber-700/80 block" />
                            ) : (
                              <img
                                src={isDataHub ? KEMENHUB_DATA_EMBLEM_SRC : POSKO_GATUR_EMBLEM_SRC}
                                alt={
                                  isDataHub
                                    ? 'Logo Kementerian Perhubungan'
                                    : 'Logo Perhubungan Shield'
                                }
                                className="w-full h-full object-contain opacity-85 pointer-events-none select-none"
                              />
                            )}
                          </span>
                        </div>
                        <div className="flex flex-col leading-none">
                          <div className="flex items-center gap-1">
                            <span
                              className={`text-[11px] font-bold tracking-tight ${
                                canAdminDrag
                                  ? 'text-sky-800'
                                  : isPresent
                                    ? 'text-blue-800'
                                    : 'text-slate-700'
                              }`}
                            >
                              {canAdminDrag ? `✥ ${posko.code}` : posko.code}
                            </span>
                            <span className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-white/40 border border-slate-300/50 text-slate-800 text-[9px] font-semibold">
                              {latestDotColor && (
                                <span
                                  className="w-1.5 h-1.5 rounded-full shrink-0"
                                  style={{backgroundColor: latestDotColor}}
                                />
                              )}
                              <span>
                                {poskoChatList.length > 0 ? `💬 ${poskoChatList.length}` : '💬'}
                              </span>
                            </span>
                          </div>
                          <span
                            className={`text-[9px] font-semibold mt-0.5 ${
                              latestDotColor ? '' : isPresent ? 'text-blue-700' : 'text-slate-600'
                            }`}
                            style={latestDotColor ? {color: latestDotColor} : undefined}
                          >
                            {isPjlBlinking && matchedPjl?.nearestAlert
                              ? `⚠️ ${matchedPjl.nearestAlert.trainNumber} MENDEKAT`
                              : latestChat
                                ? latestChat.condition
                                : `${isPosPjl ? 'POS PJL' : isDataHub ? poskoTypeLabel : 'Pos'} · ${
                                    assignedCount > 0
                                      ? `${assignedCount} ptgs`
                                      : isPresent
                                        ? 'Hadir'
                                        : 'Belum'
                                  }`}
                          </span>
                        </div>
                      </div>
                      <div
                        className="relative z-10 w-3 h-3 rotate-45 -mt-1.5 border-r-2 border-b-2 bg-white/92"
                        style={{borderColor: borderStroke}}
                      />
                      <span
                        className="relative z-10 w-2.5 h-2.5 rounded-full border-2 border-white/75 shadow-sm -mt-0.5"
                        style={{backgroundColor: beaconColor}}
                      />
                    </div>
                  )}
                </AdvancedMarker>
              );
            })}

            {/* Live Officer Attendance Markers (Active Shift & SPT Date) */}
            {liveScheduleAttendances.map((item, idx) => {
              const isSelected =
                selectedItem?.kind === 'officer' && selectedItem.data.id === item.id;
              const colors = statusPinColors(item.dutyStatus);
              const initials =
                item.officerName
                  .split(' ')
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((s) => s[0]?.toUpperCase() || '')
                  .join('') || 'DH';

              return (
                <AdvancedMarker
                  key={item.id}
                  position={{lat: item.lat, lng: item.lng}}
                  zIndex={isSelected ? 2001 : 400 + (liveScheduleAttendances.length - idx)}
                  title={`${item.officerName} (${item.dutyStatus})`}
                  onClick={() => {
                    setSelectedItem({kind: 'officer', data: item});
                    onSelectAttendance?.(item);
                  }}
                >
                  {mapZoom <= 11 && !isSelected ? (
                    <div
                      className="translate-y-1/2 w-[7px] h-[7px] rounded-full border-[1.5px] border-white shadow-xs cursor-pointer select-none transition-transform hover:scale-150"
                      style={{backgroundColor: colors.border}}
                    />
                  ) : (
                    <div
                      className={`translate-y-1/2 flex items-center justify-center w-8 h-8 rounded-full border-2 text-[11px] font-bold shadow-sm transition-transform cursor-pointer select-none ${
                        isSelected ? 'scale-125 ring-2 ring-slate-900/30' : 'hover:scale-110'
                      }`}
                      style={{
                        backgroundColor: colors.bg,
                        borderColor: colors.border,
                        color: colors.text,
                      }}
                    >
                      {initials}
                    </div>
                  )}
                </AdvancedMarker>
              );
            })}

            {/* GPS-Pinned Patrol Field Report Markers */}
            {patrolReportChats
              .filter(
                (msg) =>
                  !(
                    msg.condition === 'Kereta Lewat' &&
                    /^\[(KA BARANG|LANGSIRAN)\]/i.test(msg.message || '')
                  )
              )
              .map((msg) => {
              const isSelected =
                selectedItem?.kind === 'patrol_report' && selectedItem.data.id === msg.id;
              const dotColor = getTrafficConditionDotColor(msg.condition);
              const isCompactPatrol =
                mapZoom <= 11 && !isSelected && msg.condition !== 'Kejadian Darurat';
              return (
                <AdvancedMarker
                  key={`patrol-${msg.id}`}
                  position={{lat: msg.reportLat!, lng: msg.reportLng!}}
                  zIndex={isSelected ? 2100 : 1200}
                  title={`Laporan Patroli (${msg.condition}) — ${msg.senderFirstName || msg.senderName}`}
                  onClick={() => setSelectedItem({kind: 'patrol_report', data: msg})}
                >
                  {isCompactPatrol ? (
                    <div
                      className="translate-y-1/2 w-[7px] h-[7px] rounded-full border-[1.5px] border-white shadow-xs cursor-pointer select-none transition-transform hover:scale-150"
                      style={{backgroundColor: dotColor}}
                    />
                  ) : (
                    <div
                      className={`flex flex-col items-center cursor-pointer select-none transition-transform ${
                        isSelected ? 'scale-110' : 'hover:scale-105'
                      }`}
                    >
                      <div
                        className="px-2 py-0.5 rounded-full border-2 border-white/85 shadow-sm text-[10px] font-bold text-white whitespace-nowrap"
                        style={{backgroundColor: `${dotColor}80`}}
                      >
                        Patroli · {msg.condition}
                      </div>
                      <div
                        className="w-2.5 h-2.5 rotate-45 -mt-1.5 border-r-2 border-b-2 border-white/75"
                        style={{backgroundColor: `${dotColor}80`}}
                      />
                    </div>
                  )}
                </AdvancedMarker>
              );
            })}

            {/* Picked Coordinate Preview Pin */}
            {pickedCoords && (
              <AdvancedMarker
                position={{lat: pickedCoords.lat, lng: pickedCoords.lng}}
                zIndex={2500}
                title="Titik Pos Pam Baru"
              >
                <div className="flex flex-col items-center pointer-events-none">
                  <div className="px-2 py-0.5 rounded bg-amber-600/92 text-white text-[11px] font-semibold shadow-sm whitespace-nowrap">
                    Titik Pos Pam Baru
                  </div>
                  <div className="w-3.5 h-3.5 rounded-full bg-amber-500/75 border-2 border-white/80 shadow mt-0.5" />
                </div>
              </AdvancedMarker>
            )}

            {/* Railway Stations (Minimalist dot at zoom <= 11, full label at zoom >= 12 or selected) */}
            {railwayLayerEnabled &&
              (railwaySnapshot?.stations ?? BANTEN_RAILWAY_STATIONS).map((station) => {
                const isStationSelected =
                  selectedItem?.kind === 'station' && selectedItem.code === station.code;
                return (
                  <AdvancedMarker
                    key={`st-${station.code}`}
                    position={{lat: station.lat, lng: station.lng}}
                    draggable={canAdminDrag}
                    onDragEnd={(ev) => {
                      const pt = extractDragLatLng(ev);
                      if (pt) {
                        void onMoveRailwayPointCoords?.({
                          pointId: getStationOverrideDocId(station.code),
                          pointKind: 'station',
                          targetKey: station.code,
                          label: `Stasiun ${station.name}`,
                          lat: pt.lat,
                          lng: pt.lng,
                        });
                      }
                    }}
                    zIndex={isStationSelected ? 2200 : canAdminDrag ? 840 : 120}
                    title={`Stasiun ${station.name} (${station.code})${
                      canAdminDrag ? ' · Seret untuk geser geotag stasiun' : ''
                    }`}
                    onClick={() => {
                      if (onMapPick) {
                        onMapPick({
                          lat: Number(station.lat.toFixed(6)),
                          lng: Number(station.lng.toFixed(6)),
                        });
                        return;
                      }
                      setSelectedItem({kind: 'station', code: station.code});
                    }}
                  >
                    <RailwayStationMarkerBadge
                      station={station}
                      compact={mapZoom <= 11 && !isStationSelected && !canAdminDrag}
                      isSelected={isStationSelected}
                      isDraggable={canAdminDrag}
                    />
                  </AdvancedMarker>
                );
              })}

            {/* 18 Priority Pos PJL Markers with Danger Blinking */}
            {railwayLayerEnabled &&
              railwaySnapshot?.pjlStates.map((pjl) => {
                const isSelected =
                  selectedItem?.kind === 'pjl' && selectedItem.pjlId === pjl.id;
                const isFocusHighlighted =
                  activeFocusHighlight?.targetKind === 'pjl' &&
                  activeFocusHighlight.targetId === pjl.id;
                return (
                  <AdvancedMarker
                    key={pjl.id}
                    position={{lat: pjl.lat, lng: pjl.lng}}
                    draggable={canAdminDrag}
                    onDragEnd={(ev) => {
                      const pt = extractDragLatLng(ev);
                      if (pt) {
                        void onMoveRailwayPointCoords?.({
                          pointId: getPjlOverrideDocId(pjl.id),
                          pointKind: 'pjl',
                          targetKey: pjl.id,
                          label: pjl.name,
                          lat: pt.lat,
                          lng: pt.lng,
                        });
                      }
                    }}
                    zIndex={
                      isFocusHighlighted ? 3100 : pjl.isBlinking ? 2600 : isSelected ? 2200 : 820
                    }
                    title={`${pjl.name} (${pjl.region})${
                      pjl.isBlinking && pjl.nearestAlert ? ` — ${pjl.nearestAlert.bannerText}` : ''
                    }${canAdminDrag ? ' · Seret untuk geser geotag PJL' : ''}`}
                    onClick={() => {
                      if (onMapPick) {
                        onMapPick({
                          lat: Number(pjl.lat.toFixed(6)),
                          lng: Number(pjl.lng.toFixed(6)),
                        });
                        return;
                      }
                      setSelectedItem({kind: 'pjl', pjlId: pjl.id});
                    }}
                  >
                    <PosPjlMarkerBadge
                      pjl={pjl}
                      compact={mapZoom <= 11}
                      isSelected={isSelected}
                      isDraggable={canAdminDrag}
                      focusHighlighted={isFocusHighlighted}
                    />
                  </AdvancedMarker>
                );
              })}

            {/* Real-Time Interpolated Train Markers */}
            {railwayLayerEnabled &&
              railwaySnapshot?.activeTrains
                .filter((train) => !train.isFreight || freightLayerEnabled)
                .map((train) => {
                  const isSelected =
                    selectedItem?.kind === 'train' && selectedItem.tripId === train.tripId;
                  const isFocusHighlighted =
                    activeFocusHighlight?.targetKind === 'train' &&
                    activeFocusHighlight.targetId === train.tripId;
                  const hasTrainAlert = railwaySnapshot.activeAlerts.some(
                    (a) => a.tripId === train.tripId
                  );
                  return (
                    <AdvancedMarker
                      key={train.tripId}
                      position={{lat: train.lat, lng: train.lng}}
                      zIndex={isFocusHighlighted ? 3100 : isSelected ? 2900 : train.isFreight ? 2050 : 1950}
                      title={`${train.trainNumber} (${train.trainName}) · ${train.routeLabel}${
                        train.waitingForCrossing && train.crossingStatusText
                          ? ` · ${train.crossingStatusText}${
                              train.crossingOpponentNumber
                                ? ` · ${train.trainNumber} vs ${train.crossingOpponentNumber}${
                                    train.crossingOpponentDirectionLabel
                                      ? ` (${train.crossingOpponentDirectionLabel})`
                                      : ''
                                  }`
                                : ''
                            }${
                              train.holdStationId || train.blockingTrainId
                                ? ` [${train.holdStationId || '-'} ← ${train.blockingTrainId || '-'}]`
                                : ''
                            }`
                          : ''
                      }`}
                      onClick={() => {
                        if (onMapPick) {
                          onMapPick({
                            lat: Number(train.lat.toFixed(6)),
                            lng: Number(train.lng.toFixed(6)),
                          });
                          return;
                        }
                        setSelectedItem({kind: 'train', tripId: train.tripId});
                      }}
                    >
                      <TrainMarkerBadge
                        train={train}
                        isSelected={isSelected}
                        hasAlert={hasTrainAlert}
                        focusHighlighted={isFocusHighlighted}
                      />
                    </AdvancedMarker>
                  );
                })}

            {/* Active Officer Field Freight / Shunting Report Markers */}
            {railwayLayerEnabled &&
              freightLayerEnabled &&
              railwaySnapshot?.freightFieldReports
                ?.filter((rep) => rep.isActiveAlert)
                .map((rep) => {
                  const isSelected =
                    selectedItem?.kind === 'freight_report' && selectedItem.reportId === rep.id;
                  const isFocusHighlighted =
                    activeFocusHighlight?.targetKind === 'freight_report' &&
                    activeFocusHighlight.targetId === rep.id;
                  return (
                    <AdvancedMarker
                      key={rep.id}
                      position={{lat: rep.lat, lng: rep.lng}}
                      zIndex={isFocusHighlighted ? 3120 : isSelected ? 2920 : 2550}
                      title={`${rep.trainCode} (${rep.cargoCategory}) · ${rep.pjlName}`}
                      onClick={() => {
                        if (onMapPick) {
                          onMapPick({lat: rep.lat, lng: rep.lng});
                          return;
                        }
                        setSelectedItem({kind: 'freight_report', reportId: rep.id});
                      }}
                    >
                      <FreightReportMarkerBadge
                        report={rep}
                        isSelected={isSelected}
                        focusHighlighted={isFocusHighlighted}
                      />
                    </AdvancedMarker>
                  );
                })}

            {/* Pelabuhan Utama, Perikanan, TUKS & Jetty Prioritas, serta Sub-Layer Opsional TPI */}
            {asdpLayerEnabled &&
              filterVisibleBantenPorts({
                selectedPortId,
                tuksLayerEnabled,
                tpiLayerEnabled,
              }).map((port) => {
                const isSelected =
                  selectedItem?.kind === 'banten_port' && selectedItem.portId === port.id;
                const isFocusHighlighted =
                  activeFocusHighlight?.targetKind === 'banten_port' &&
                  activeFocusHighlight.targetId === port.id;
                if (
                  port.layerGroup === 'TPI_KECIL' &&
                  mapZoom < 10 &&
                  !isSelected &&
                  !isFocusHighlighted
                ) {
                  return null;
                }
                const sync = matchVesselsForBantenPort(port, asdpSnapshot);
                const basePortZ =
                  (port.layerGroup === 'TPI_KECIL'
                    ? 1815
                    : port.layerGroup === 'TUKS_JETTY'
                      ? 1855
                      : 1890) + (sync.dockedCount > 0 ? 25 : 0);
                return (
                  <AdvancedMarker
                    key={`port-${port.id}`}
                    position={{lat: port.lat, lng: port.lng}}
                    zIndex={
                      isFocusHighlighted
                        ? 3100
                        : isSelected
                          ? 2960
                          : basePortZ
                    }
                    title={`${port.name} (${port.categoryLabel}) · ${port.operator}`}
                    onClick={() => {
                      if (onMapPick) {
                        onMapPick({
                          lat: Number(port.lat.toFixed(6)),
                          lng: Number(port.lng.toFixed(6)),
                        });
                        return;
                      }
                      setSelectedItem({kind: 'banten_port', portId: port.id});
                    }}
                  >
                    <BantenPortMarkerBadge
                      port={port}
                      activeVesselsCount={sync.matches.length}
                      dockedCount={sync.dockedCount}
                      selected={isSelected || isFocusHighlighted}
                      compact={mapZoom <= 11 && !isSelected && !isFocusHighlighted}
                    />
                  </AdvancedMarker>
                );
              })}

            {/* ASDP Pelabuhan Merak (Dermaga 1–7) & Bakauheni Pier Badges */}
            {asdpLayerEnabled &&
              (mapZoom >= 12 || canAdminDrag) &&
              [...ASDP_MERAK_PIERS, ...ASDP_BAKAUHENI_HARBOR].map((pier) => (
                <AdvancedMarker
                  key={pier.id}
                  position={{lat: pier.lat, lng: pier.lng}}
                  zIndex={getAsdpPierVisualOffset(pier).zIndex}
                  title={pier.name}
                >
                  <AsdpPierMarkerBadge pier={pier} />
                </AdvancedMarker>
              ))}

            {/* Real-Time Interpolated ASDP KMP Ferries */}
            {asdpLayerEnabled &&
              vesselFilter !== 'NON_ASDP_ONLY' &&
              asdpSnapshot?.vessels.map((vessel) => {
                const isSelected =
                  selectedItem?.kind === 'asdp_vessel' && selectedItem.tripId === vessel.tripId;
                const isFocusHighlighted =
                  activeFocusHighlight?.targetKind === 'asdp_vessel' &&
                  activeFocusHighlight.targetId === vessel.tripId;
                return (
                  <AdvancedMarker
                    key={vessel.tripId}
                    position={{lat: vessel.lat, lng: vessel.lng}}
                    zIndex={
                      isFocusHighlighted
                        ? 3100
                        : isSelected
                          ? 2970
                          : vessel.status === 'BERLAYAR'
                            ? 1980
                            : 1620
                    }
                    title={`${vessel.vesselName} (${vessel.dermagaLabel}) · ${vessel.statusLabel}`}
                    onClick={() => {
                      if (onMapPick) {
                        onMapPick({
                          lat: Number(vessel.lat.toFixed(6)),
                          lng: Number(vessel.lng.toFixed(6)),
                        });
                        return;
                      }
                      setSelectedItem({kind: 'asdp_vessel', tripId: vessel.tripId});
                    }}
                  >
                    <AsdpVesselMarkerBadge
                      vessel={vessel}
                      selected={isSelected}
                      focusHighlighted={isFocusHighlighted}
                    />
                  </AdvancedMarker>
                );
              })}

            {/* Non-ASDP / Banten Waters Maritime Vessels (Cargo, Tanker, Tugboat, Pax) */}
            {asdpLayerEnabled &&
              vesselFilter !== 'ASDP_ONLY' &&
              asdpSnapshot?.nonAsdpVessels.map((vessel) => {
                const isSelected =
                  selectedItem?.kind === 'banten_vessel' && selectedItem.vesselId === vessel.id;
                const isFocusHighlighted =
                  activeFocusHighlight?.targetKind === 'banten_vessel' &&
                  activeFocusHighlight.targetId === vessel.id;
                const isDockedVessel =
                  vessel.speedKnots < 1.5 ||
                  /SANDAR|TAMBAT|BONGKAR/i.test(vessel.navStatusLabel);
                return (
                  <AdvancedMarker
                    key={vessel.id}
                    position={{lat: vessel.lat, lng: vessel.lng}}
                    zIndex={
                      isFocusHighlighted
                        ? 3100
                        : isSelected
                          ? 2965
                          : isDockedVessel
                            ? 1610
                            : 1740
                    }
                    title={`${vessel.vesselName} (${vessel.categoryLabel}) · ${vessel.speedKnots.toFixed(1)} kt`}
                    onClick={() => {
                      if (onMapPick) {
                        onMapPick({
                          lat: Number(vessel.lat.toFixed(6)),
                          lng: Number(vessel.lng.toFixed(6)),
                        });
                        return;
                      }
                      setSelectedItem({kind: 'banten_vessel', vesselId: vessel.id});
                    }}
                  >
                    <BantenVesselMarkerBadge
                      vessel={vessel}
                      selected={isSelected}
                      focusHighlighted={isFocusHighlighted}
                    />
                  </AdvancedMarker>
                );
              })}

            {/* ALKI 1 & TSS Sunda Strait Directional Arrows + Crossing Warning Badge */}
            {alkiLayerEnabled &&
              TSS_DIRECTION_ARROWS.map((arrow) => (
                <AdvancedMarker
                  key={arrow.id}
                  position={{lat: arrow.lat, lng: arrow.lng}}
                  zIndex={650}
                  title={arrow.label}
                  onClick={() => handleSelectAlkiTss('tss_sunda', arrow.lat, arrow.lng)}
                >
                  <TssArrowMarkerBadge arrow={arrow} compact={mapZoom <= 11} />
                </AdvancedMarker>
              ))}

            {alkiLayerEnabled && (
              <AdvancedMarker
                position={{
                  lat: SUNDA_CROSSING_ZONE_CENTER.lat,
                  lng: SUNDA_CROSSING_ZONE_CENTER.lng,
                }}
                zIndex={
                  selectedItem?.kind === 'alki_tss' &&
                  selectedItem.featureKind === 'crossing_zone'
                    ? 2935
                    : 710
                }
                title="Zona Kewaspadaan Persilangan ALKI 1 × ASDP Merak–Bakauheni"
                onClick={() =>
                  handleSelectAlkiTss(
                    'crossing_zone',
                    SUNDA_CROSSING_ZONE_CENTER.lat,
                    SUNDA_CROSSING_ZONE_CENTER.lng
                  )
                }
              >
                <CrossingWarningMarkerBadge
                  selected={
                    selectedItem?.kind === 'alki_tss' &&
                    selectedItem.featureKind === 'crossing_zone'
                  }
                  compact={
                    mapZoom <= 11 &&
                    !(
                      selectedItem?.kind === 'alki_tss' &&
                      selectedItem.featureKind === 'crossing_zone'
                    )
                  }
                />
              </AdvancedMarker>
            )}

            {/* Banten Land Weather Markers (8 Regions) */}
            {weatherLayerEnabled &&
              weatherSnapshot?.regions.map((region) => {
                const isSelected =
                  selectedItem?.kind === 'weather_region' && selectedItem.regionId === region.id;
                return (
                  <AdvancedMarker
                    key={`wx-${region.id}`}
                    position={{lat: region.lat, lng: region.lng}}
                    zIndex={isSelected ? 2920 : region.isHeavyRain ? 1860 : 720}
                    title={`${region.name}: ${Math.round(region.temperatureC)}°C · ${region.conditionLabel}`}
                    onClick={() => {
                      if (onMapPick) {
                        onMapPick({
                          lat: Number(region.lat.toFixed(6)),
                          lng: Number(region.lng.toFixed(6)),
                        });
                        return;
                      }
                      setSelectedItem({kind: 'weather_region', regionId: region.id});
                    }}
                  >
                    <LandWeatherMarkerBadge
                      region={region}
                      selected={isSelected}
                      compact={mapZoom <= 11 && !isSelected}
                    />
                  </AdvancedMarker>
                );
              })}

            {/* Banten Marine Wave Buoy Markers (5 Sea Points) */}
            {weatherLayerEnabled &&
              weatherSnapshot?.marineZones.map((zone) => {
                const isSelected =
                  selectedItem?.kind === 'marine_wave' && selectedItem.zoneId === zone.id;
                return (
                  <AdvancedMarker
                    key={`wave-${zone.id}`}
                    position={{lat: zone.lat, lng: zone.lng}}
                    zIndex={isSelected ? 2930 : zone.isHighWave ? 1890 : 750}
                    title={`${zone.name}: Gelombang ${zone.waveHeightMeters.toFixed(2)} m`}
                    onClick={() => {
                      if (onMapPick) {
                        onMapPick({
                          lat: Number(zone.lat.toFixed(6)),
                          lng: Number(zone.lng.toFixed(6)),
                        });
                        return;
                      }
                      setSelectedItem({kind: 'marine_wave', zoneId: zone.id});
                    }}
                  >
                    <MarineWaveMarkerBadge
                      zone={zone}
                      selected={isSelected}
                      compact={mapZoom <= 11 && !isSelected}
                    />
                  </AdvancedMarker>
                );
              })}

            {/* CGK, Pondok Cabe (PCB), & Budiarto Curug (BTO) Airport Markers */}
            {flightLayerEnabled &&
              BANTEN_AIRPORT_TERMINALS.map((airport) => {
                const loadLevel =
                  airport.airportId === 'PCB'
                    ? flightSnapshot?.pondokCabeSummary.terminalLoadLevel ?? 'NORMAL'
                    : airport.airportId === 'BTO'
                      ? flightSnapshot?.budiartoSummary.terminalLoadLevel ?? 'NORMAL'
                      : flightSnapshot?.cgkSummary.terminalLoadLevel ?? 'NORMAL';
                const isAirportSelected =
                  selectedItem?.kind === 'airport' && selectedItem.airportId === airport.airportId;
                const isFocusHighlighted =
                  activeFocusHighlight?.targetKind === 'airport' &&
                  activeFocusHighlight.targetId === airport.airportId;
                return (
                  <AdvancedMarker
                    key={airport.id}
                    position={{lat: airport.lat, lng: airport.lng}}
                    zIndex={
                      isFocusHighlighted
                        ? 3100
                        : isAirportSelected
                          ? 2200
                          : airport.airportId === 'PCB'
                            ? 680
                            : airport.airportId === 'BTO'
                              ? 660
                              : 700
                    }
                    title={`${airport.name} (${airport.runwayInfo})`}
                    onClick={() => {
                      if (onMapPick) {
                        onMapPick({
                          lat: Number(airport.lat.toFixed(6)),
                          lng: Number(airport.lng.toFixed(6)),
                        });
                        return;
                      }
                      setSelectedItem({kind: 'airport', airportId: airport.airportId});
                    }}
                  >
                    <AirportMarkerBadge
                      airport={airport}
                      loadLevel={loadLevel}
                      compact={mapZoom <= 11 && !isAirportSelected && !canAdminDrag && !isFocusHighlighted}
                      selected={isAirportSelected}
                      focusHighlighted={isFocusHighlighted}
                    />
                  </AdvancedMarker>
                );
              })}

            {/* Non-Commercial / Special Reference Airfields & Heliports (Static Ref Layer) */}
            {flightLayerEnabled &&
              refAirfieldsLayerEnabled &&
              BANTEN_REFERENCE_AIRFIELDS.map((refAf) => {
                const isRefSelected =
                  selectedItem?.kind === 'reference_airfield' &&
                  selectedItem.airfieldId === refAf.id;
                const isFocusHighlighted =
                  activeFocusHighlight?.targetKind === 'airport' &&
                  activeFocusHighlight.targetId === refAf.id;
                return (
                  <AdvancedMarker
                    key={refAf.id}
                    position={{lat: refAf.lat, lng: refAf.lng}}
                    zIndex={isFocusHighlighted ? 3080 : isRefSelected ? 2150 : 560}
                    title={`${refAf.name} (${refAf.code}) — ${refAf.statusLabel} [Referensi Statis]`}
                    onClick={() => {
                      if (onMapPick) {
                        onMapPick({
                          lat: Number(refAf.lat.toFixed(6)),
                          lng: Number(refAf.lng.toFixed(6)),
                        });
                        return;
                      }
                      setSelectedItem({kind: 'reference_airfield', airfieldId: refAf.id});
                    }}
                  >
                    <ReferenceAirfieldMarkerBadge
                      airfield={refAf}
                      compact={
                        mapZoom <= 10 && !isRefSelected && !canAdminDrag && !isFocusHighlighted
                      }
                      selected={isRefSelected}
                      focusHighlighted={isFocusHighlighted}
                    />
                  </AdvancedMarker>
                );
              })}

            {/* Real-Time Transparent Rotated Aircraft Markers */}
            {flightLayerEnabled &&
              flightSnapshot?.activeFlights.map((flight) => {
                const isSelected =
                  selectedItem?.kind === 'flight' && selectedItem.flightId === flight.id;
                const isFocusHighlighted =
                  activeFocusHighlight?.targetKind === 'flight' &&
                  activeFocusHighlight.targetId === flight.id;
                return (
                  <AdvancedMarker
                    key={flight.id}
                    position={{lat: flight.lat, lng: flight.lng}}
                    zIndex={isFocusHighlighted ? 3100 : isSelected ? 2960 : 2020}
                    title={`${flight.flightNumber} (${flight.airline}) · ${flight.phaseLabel} · ${flight.altitudeFt} ft`}
                    onClick={() => {
                      if (onMapPick) {
                        onMapPick({
                          lat: Number(flight.lat.toFixed(6)),
                          lng: Number(flight.lng.toFixed(6)),
                        });
                        return;
                      }
                      setSelectedItem({kind: 'flight', flightId: flight.id});
                    }}
                  >
                    <FlightMarkerBadge
                      flight={flight}
                      selected={isSelected}
                      focusHighlighted={isFocusHighlighted}
                    />
                  </AdvancedMarker>
                );
              })}

            {/* BMKG InaTEWS Tsunami Evacuation Shelters (TES) & Quake Epicenters */}
            {tsunamiLayerEnabled &&
              BANTEN_TSUNAMI_EVACUATION_POINTS.map((tes) => {
                const isSelected =
                  selectedItem?.kind === 'evacuation_point' && selectedItem.tesId === tes.id;
                const isFocusHighlighted =
                  activeFocusHighlight?.targetKind === 'evacuation_point' &&
                  activeFocusHighlight.targetId === tes.id;
                return (
                  <AdvancedMarker
                    key={tes.id}
                    position={{lat: tes.lat, lng: tes.lng}}
                    zIndex={isFocusHighlighted ? 3050 : isSelected ? 2450 : 840}
                    title={`${tes.code} ${tes.name} (+${tes.elevationMeters}m mdpl)`}
                    onClick={() => {
                      if (onMapPick) {
                        onMapPick({lat: tes.lat, lng: tes.lng});
                        return;
                      }
                      setSelectedItem({kind: 'evacuation_point', tesId: tes.id});
                    }}
                  >
                    <EvacuationPointMarkerBadge
                      tes={tes}
                      compact={mapZoom <= 11 && !isTsunamiThreatActive}
                      selected={isSelected}
                      focusHighlighted={isFocusHighlighted}
                    />
                  </AdvancedMarker>
                );
              })}

            {tsunamiLayerEnabled &&
              tsunamiQuakesToRender.map((quake) => {
                const isSelected =
                  selectedItem?.kind === 'tsunami_quake' && selectedItem.quakeId === quake.id;
                const isFocusHighlighted =
                  activeFocusHighlight?.targetKind === 'tsunami_quake' &&
                  activeFocusHighlight.targetId === quake.id;
                return (
                  <AdvancedMarker
                    key={quake.id}
                    position={{lat: quake.lat, lng: quake.lng}}
                    zIndex={
                      isFocusHighlighted
                        ? 3120
                        : isSelected
                          ? 2990
                          : quake.isTsunamiPotential
                            ? 2400
                            : 1350
                    }
                    title={`Gempa BMKG M${quake.magnitude.toFixed(1)} · ${quake.wilayah}`}
                    onClick={() => {
                      if (onMapPick) {
                        onMapPick({lat: quake.lat, lng: quake.lng});
                        return;
                      }
                      setSelectedItem({kind: 'tsunami_quake', quakeId: quake.id});
                    }}
                  >
                    <QuakeMarkerBadge
                      quake={quake}
                      selected={isSelected}
                      focusHighlighted={isFocusHighlighted}
                    />
                  </AdvancedMarker>
                );
              })}

            {/* Nearest Damkar Stations, Satellite Hotspots & Geotagged Officer Fire Reports */}
            {fireLayerEnabled &&
              BANTEN_DAMKAR_STATIONS.map((station) => {
                const isSelected =
                  selectedItem?.kind === 'damkar' && selectedItem.stationId === station.id;
                const isFocusHighlighted =
                  activeFocusHighlight?.targetKind === 'damkar' &&
                  activeFocusHighlight.targetId === station.id;
                return (
                  <AdvancedMarker
                    key={station.id}
                    position={{lat: station.lat, lng: station.lng}}
                    zIndex={isFocusHighlighted ? 3040 : isSelected ? 2420 : 810}
                    title={`${station.name} (${station.phone})`}
                    onClick={() => {
                      if (onMapPick) {
                        onMapPick({lat: station.lat, lng: station.lng});
                        return;
                      }
                      setSelectedItem({kind: 'damkar', stationId: station.id});
                    }}
                  >
                    <DamkarMarkerBadge
                      station={station}
                      compact={mapZoom <= 11 && officerFireReports.length === 0}
                      selected={isSelected}
                      focusHighlighted={isFocusHighlighted}
                    />
                  </AdvancedMarker>
                );
              })}

            {fireLayerEnabled &&
              fireSnapshot?.hotspots.map((hs) => {
                const isSelected =
                  selectedItem?.kind === 'fire_hotspot' && selectedItem.hotspotId === hs.id;
                const isFocusHighlighted =
                  activeFocusHighlight?.targetKind === 'fire_hotspot' &&
                  activeFocusHighlight.targetId === hs.id;
                return (
                  <AdvancedMarker
                    key={hs.id}
                    position={{lat: hs.lat, lng: hs.lng}}
                    zIndex={isFocusHighlighted ? 3110 : isSelected ? 2970 : 1920}
                    title={`Hotspot Satelit ${hs.corridorName} (${hs.brightnessK.toFixed(1)}K)`}
                    onClick={() => {
                      if (onMapPick) {
                        onMapPick({lat: hs.lat, lng: hs.lng});
                        return;
                      }
                      setSelectedItem({kind: 'fire_hotspot', hotspotId: hs.id});
                    }}
                  >
                    <HotspotMarkerBadge
                      hotspot={hs}
                      selected={isSelected}
                      focusHighlighted={isFocusHighlighted}
                    />
                  </AdvancedMarker>
                );
              })}

            {fireLayerEnabled &&
              officerFireReports.map((report) => {
                const isSelected =
                  selectedItem?.kind === 'fire_report' && selectedItem.reportId === report.id;
                const isFocusHighlighted =
                  activeFocusHighlight?.targetKind === 'fire_report' &&
                  activeFocusHighlight.targetId === report.id;
                return (
                  <AdvancedMarker
                    key={report.id}
                    position={{lat: report.lat, lng: report.lng}}
                    zIndex={isFocusHighlighted ? 3140 : isSelected ? 2995 : 2350}
                    title={`Laporan Kebakaran · ${report.poskoName}`}
                    onClick={() => {
                      if (onMapPick) {
                        onMapPick({lat: report.lat, lng: report.lng});
                        return;
                      }
                      setSelectedItem({kind: 'fire_report', reportId: report.id});
                    }}
                  >
                    <FireReportMarkerBadge
                      report={report}
                      selected={isSelected}
                      focusHighlighted={isFocusHighlighted}
                    />
                  </AdvancedMarker>
                );
              })}

            {/* Temporary Active Focus Beacon Ring for Corridor / Incident / Officer / Generic Focus */}
            {activeFocusHighlight &&
              activeFocusHighlight.targetKind !== 'posko' &&
              activeFocusHighlight.targetKind !== 'pjl' &&
              activeFocusHighlight.targetKind !== 'train' &&
              activeFocusHighlight.targetKind !== 'asdp_vessel' &&
              activeFocusHighlight.targetKind !== 'banten_vessel' &&
              activeFocusHighlight.targetKind !== 'flight' &&
              activeFocusHighlight.targetKind !== 'airport' &&
              activeFocusHighlight.targetKind !== 'banten_port' &&
              activeFocusHighlight.targetKind !== 'tsunami_quake' &&
              activeFocusHighlight.targetKind !== 'evacuation_point' &&
              activeFocusHighlight.targetKind !== 'fire_report' &&
              activeFocusHighlight.targetKind !== 'fire_hotspot' &&
              activeFocusHighlight.targetKind !== 'damkar' &&
              activeFocusHighlight.targetKind !== 'freight_report' && (
                <AdvancedMarker
                  key={`focus-beacon-${activeFocusHighlight.nonce}`}
                  position={{lat: activeFocusHighlight.lat, lng: activeFocusHighlight.lng}}
                  zIndex={3150}
                >
                  <div className="relative w-0 h-0 pointer-events-none select-none">
                    <div className="absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center">
                      <span aria-hidden="true" className="focus-target-ring" />
                      <span aria-hidden="true" className="focus-target-ring-delay" />
                      <span className="relative z-10 w-3.5 h-3.5 rounded-full bg-amber-400 border-2 border-white shadow-md block" />
                      {activeFocusHighlight.label && (
                        <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-md bg-slate-900/90 text-amber-200 border border-amber-400/75 text-[10px] font-bold whitespace-nowrap shadow-md">
                          {activeFocusHighlight.label.length > 34
                            ? `${activeFocusHighlight.label.slice(0, 33)}…`
                            : activeFocusHighlight.label}
                        </div>
                      )}
                    </div>
                  </div>
                </AdvancedMarker>
              )}

            <GoogleMapPixelProjector
              position={selectedItem ? selectedInfoPosition : null}
              onPixelChange={setMarkerPixel}
            />
          </GoogleMap>
        </APIProvider>

        {/* Smart Viewport-Aware Popup Overlay (Auto-Flips Top/Bottom/Left/Right + Auto-Pan + ESC/Click-Outside) */}
        <SmartMapPopupOverlay
          isOpen={Boolean(selectedItem && selectedInfoPosition)}
          selectionKey={getGoogleSelectedItemKey(selectedItem)}
          markerPixel={markerPixel}
          containerEl={mapContainerRef.current}
          fullBleed={fullBleed}
          clearance={getMarkerVisualClearance(
            selectedItem?.kind ?? '',
            mapZoom <= 11 && !canAdminDrag
          )}
          onAutoPan={handlePopupAutoPan}
          onClose={() => setSelectedItem(null)}
        >
          {selectedItem && (
            <>
                {selectedItem.kind === 'train' ? (
                  selectedLiveTrain ? (
                    <TrainPopupCard train={selectedLiveTrain} />
                  ) : (
                    <div className="p-2 text-xs text-slate-600">
                      Perjalanan kereta telah tiba di stasiun tujuan.
                    </div>
                  )
                ) : selectedItem.kind === 'asdp_vessel' ? (
                  selectedAsdpVessel ? (
                    <AsdpVesselPopupCard
                      vessel={selectedAsdpVessel}
                      onOpenScheduleModal={onOpenAsdpSchedule}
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
                      onOpenScheduleModal={onOpenAsdpSchedule}
                      marineWave={getMarineZoneById(weatherSnapshot, 'selat-sunda-merak-bakauheni')}
                    />
                  ) : (
                    <div className="p-2 text-xs text-slate-600">
                      Kapal telah keluar dari area pantauan perairan Banten.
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
                      onOpenScheduleModal={onOpenAsdpSchedule}
                      onFocusVessel={(match) => {
                        if (match.asdpVessel) {
                          setSelectedItem({kind: 'asdp_vessel', tripId: match.asdpVessel.tripId});
                        } else if (match.bantenVessel) {
                          setSelectedItem({kind: 'banten_vessel', vesselId: match.bantenVessel.id});
                        }
                      }}
                    />
                  ) : null
                ) : selectedItem.kind === 'alki_tss' ? (
                  <AlkiTssPopupCard
                    kind={selectedItem.featureKind}
                    alkiVesselCount={alkiVesselCount}
                    onOpenScheduleModal={onOpenAsdpSchedule}
                  />
                ) : selectedItem.kind === 'flight' ? (
                  selectedFlight ? (
                    <FlightPopupCard
                      flight={selectedFlight}
                      onOpenScheduleModal={onOpenFlightSchedule}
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
                      onOpenScheduleModal={onOpenFlightSchedule}
                      landWeather={getWeatherRegionById(weatherSnapshot, 'tangerang-raya')}
                    />
                  ) : null
                ) : selectedItem.kind === 'reference_airfield' ? (
                  (() => {
                    const refAf = BANTEN_REFERENCE_AIRFIELDS.find(
                      (a) => a.id === selectedItem.airfieldId
                    );
                    return refAf ? <ReferenceAirfieldPopupCard airfield={refAf} /> : null;
                  })()
                ) : selectedItem.kind === 'weather_region' ? (
                  selectedWeatherRegion ? (
                    <WeatherRegionPopupCard
                      region={selectedWeatherRegion}
                      fetchedAtWib={weatherSnapshot?.fetchedAtWib}
                      onOpenSummary={onOpenWeatherModal}
                    />
                  ) : null
                ) : selectedItem.kind === 'marine_wave' ? (
                  selectedMarineWave ? (
                    <MarineWavePopupCard
                      zone={selectedMarineWave}
                      fetchedAtWib={weatherSnapshot?.fetchedAtWib}
                      onOpenSummary={onOpenWeatherModal}
                    />
                  ) : null
                ) : selectedItem.kind === 'tsunami_quake' ? (
                  selectedTsunamiQuake ? (
                    <TsunamiQuakePopupCard
                      quake={selectedTsunamiQuake}
                      onOpenModal={onOpenTsunamiModal}
                    />
                  ) : null
                ) : selectedItem.kind === 'evacuation_point' ? (
                  selectedEvacuationPoint ? (
                    <EvacuationPointPopupCard
                      tes={selectedEvacuationPoint}
                      onOpenModal={onOpenTsunamiModal}
                    />
                  ) : null
                ) : selectedItem.kind === 'fire_report' ? (
                  selectedFireReport ? (
                    <FireReportPopupCard
                      report={selectedFireReport}
                      onOpenModal={onOpenFireModal}
                    />
                  ) : null
                ) : selectedItem.kind === 'fire_hotspot' ? (
                  selectedFireHotspot ? (
                    <HotspotPopupCard
                      hotspot={selectedFireHotspot}
                      onOpenModal={onOpenFireModal}
                    />
                  ) : null
                ) : selectedItem.kind === 'damkar' ? (
                  selectedDamkarStation ? (
                    <DamkarPopupCard
                      station={selectedDamkarStation}
                      onOpenModal={onOpenFireModal}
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
                                ? railwaySnapshot?.pjlStates.find(
                                    (p) => p.id === selectedFreightReport.pjlId
                                  ) ?? null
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
                      <div className="text-[11px] text-slate-600 truncate">
                        {selectedItem.data.corridor}
                      </div>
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
                                  {activeScheduleInfo.activeShift.shortName} (
                                  {activeScheduleInfo.activeShift.windowLabel})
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
                                  Belum ada petugas terjadwal pada{' '}
                                  {activeScheduleInfo.activeShift.shortName} (
                                  {activeScheduleInfo.activeShift.windowLabel}) di{' '}
                                  {isPassengerLocationType(selectedItem.data.type)
                                    ? 'lokasi'
                                    : 'Pos Pam'}{' '}
                                  ini.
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
                                        {att.dutyStatus} ·{' '}
                                        {formatRelativeTimeId(att.createdAt || att.capturedAtIso)}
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
                      {selectedItem.data.senderName} (
                      {selectedItem.data.senderPoskoCode || selectedItem.data.poskoCode})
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
                      {selectedItem.data.reportLat?.toFixed(6)},{' '}
                      {selectedItem.data.reportLng?.toFixed(6)}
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
                      {formatRelativeTimeId(
                        selectedItem.data.createdAt || selectedItem.data.capturedAtIso
                      )}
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
                          Jarak ke Posko: {formatDistance(selectedItem.data.distanceFromPoskoMeters)}{' '}
                          ({selectedItem.data.geofenceValid ? 'Sesuai Radius' : 'Luar Radius'})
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
                )}
            </>
          )}
        </SmartMapPopupOverlay>

        {/* Compact Translucent Zoom, Recenter & MapType Controls */}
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
            title="Perbesar Google Maps"
            aria-label="Perbesar Google Maps"
            className="w-8 h-8 rounded-xl bg-white/75 dark:bg-stone-900/75 hover:bg-white/95 dark:hover:bg-stone-800/95 backdrop-blur-md border border-white/70 dark:border-stone-700/60 text-slate-800 dark:text-stone-100 shadow-md flex items-center justify-center cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            title="Perkecil Google Maps"
            aria-label="Perkecil Google Maps"
            className="w-8 h-8 rounded-xl bg-white/75 dark:bg-stone-900/75 hover:bg-white/95 dark:hover:bg-stone-800/95 backdrop-blur-md border border-white/70 dark:border-stone-700/60 text-slate-800 dark:text-stone-100 shadow-md flex items-center justify-center cursor-pointer transition-colors"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleRecenterBanten}
            title="Fokus Wilayah Banten"
            aria-label="Fokus wilayah Banten"
            className="w-8 h-8 rounded-xl bg-white/75 dark:bg-stone-900/75 hover:bg-white/95 dark:hover:bg-stone-800/95 backdrop-blur-md border border-white/70 dark:border-stone-700/60 text-[#EA580C] dark:text-[#FB923C] shadow-md flex items-center justify-center cursor-pointer transition-colors"
          >
            <LocateFixed className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() =>
              setMapTypeId((prev) => (prev === 'roadmap' ? 'hybrid' : 'roadmap'))
            }
            title={
              mapTypeId === 'hybrid'
                ? 'Ubah ke Tampilan Peta Jalan Google Maps'
                : 'Ubah ke Tampilan Satelit Google Maps'
            }
            aria-label="Ganti tipe peta Google Maps"
            className={`w-8 h-8 rounded-xl backdrop-blur-md border shadow-md flex items-center justify-center cursor-pointer transition-colors ${
              mapTypeId === 'hybrid'
                ? 'bg-sky-600 text-white border-sky-400'
                : 'bg-white/75 dark:bg-stone-900/75 hover:bg-white/95 dark:hover:bg-stone-800/95 border-white/70 dark:border-stone-700/60 text-slate-800 dark:text-stone-100'
            }`}
          >
            <Layers className="w-4 h-4" />
          </button>
        </div>
      </div>

      {!fullBleed && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-600 pt-0.5">
          <span className="font-medium text-slate-700">Keterangan Google Traffic:</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
            Lancar
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
            Padat / Melambat
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block" />
            Macet / Padat Merayap
          </span>
        </div>
      )}
    </div>
  );
}

export const PoskoGoogleMap = React.memo(PoskoGoogleMapInner);
