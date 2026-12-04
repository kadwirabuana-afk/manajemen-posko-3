import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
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
  type Attendance,
  type DutyStatus,
  type Posko,
  type PoskoAssignment,
  type PoskoChatMessage,
  type UserBadge,
} from '../types/posko';
import {
  PoskoChatPopupPanel,
  getTrafficConditionBadgeClass,
  getTrafficConditionDotColor,
  type PoskoChatSendInput,
} from './PoskoChatPopupPanel';
import {
  formatDistance,
  getOfficerAttendanceToday,
  hasPoskoAttendanceToday,
  isSafeHttpsUrl,
} from '../lib/validation';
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
import {useTheme} from './ThemeContext';

// Default viewport center in Banten Province (Serang)
const DEFAULT_CENTER: LatLngPoint = {lat: -6.12, lng: 106.1503};
const TRAFFIC_POLL_INTERVAL_MS = 5 * 60 * 1000;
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

export interface MapFocusTarget {
  lat: number;
  lng: number;
  zoom?: number;
  label?: string;
}

interface PoskoMapProps {
  poskos: Posko[];
  attendances: Attendance[];
  assignments?: PoskoAssignment[];
  poskoChats?: PoskoChatMessage[];
  isAuthenticated?: boolean;
  currentUserUid?: string | null;
  userBadge?: UserBadge | null;
  isAdmin?: boolean;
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
  signal?: AbortSignal
): Promise<void> {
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

  const tomTomKey = getTomTomApiKey();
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

  onSnapshot({
    corridors: results,
    lastCheckedAt: nowTime,
    loading: false,
    error: null,
  });
}

function BantenTrafficMonitor({
  refreshNonce,
  onSnapshot,
  onGeometries,
  onIncidents,
}: {
  refreshNonce: number;
  onSnapshot: (snapshot: BantenTrafficSnapshot) => void;
  onGeometries?: (geometries: CorridorGeometryRecord) => void;
  onIncidents?: (incidents: TomTomTrafficIncident[]) => void;
}) {
  useEffect(() => {
    const controller = new AbortController();

    const execute = () => {
      void runBantenCorridorCheck(onSnapshot, onGeometries, onIncidents, controller.signal);
    };

    execute();

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        execute();
      }
    }, TRAFFIC_POLL_INTERVAL_MS);

    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [refreshNonce, onSnapshot, onGeometries, onIncidents]);

  return null;
}

export function BantenTrafficHeadlessMonitor({
  refreshNonce = 0,
  onSnapshot,
}: {
  refreshNonce?: number;
  onSnapshot: (snapshot: BantenTrafficSnapshot) => void;
}) {
  return <BantenTrafficMonitor refreshNonce={refreshNonce} onSnapshot={onSnapshot} />;
}

function statusPinColors(status: DutyStatus): {bg: string; border: string; text: string} {
  switch (status) {
    case 'Hadir':
      return {bg: '#15803d', border: '#14532d', text: '#ffffff'};
    case 'Patroli Jalur':
      return {bg: '#0369a1', border: '#0c4a6e', text: '#ffffff'};
    case 'Pengaturan Lalin':
      return {bg: '#1d4ed8', border: '#1e3a8a', text: '#ffffff'};
    case 'Istirahat':
      return {bg: '#b45309', border: '#78350f', text: '#ffffff'};
    case 'Izin':
      return {bg: '#b91c1c', border: '#7f1d1d', text: '#ffffff'};
    case 'Selesai Tugas':
      return {bg: '#475569', border: '#1e293b', text: '#ffffff'};
  }
}

// Safe DOM builder helpers (never interpolate user strings via innerHTML)
function buildPoskoCompactIconElement(
  posko: Posko,
  latestDotColor: string | null
): HTMLElement {
  const isDataHub = isPassengerLocationType(posko.type);
  const root = document.createElement('div');
  root.className = 'relative w-0 h-0 pointer-events-auto cursor-pointer select-none group';

  const wrap = document.createElement('div');
  wrap.className =
    'absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center';

  if (latestDotColor) {
    const pulse1 = document.createElement('span');
    pulse1.setAttribute('aria-hidden', 'true');
    pulse1.className =
      'posko-compact-pulse pointer-events-none absolute top-1/2 left-1/2 w-7 h-7 rounded-full border-2';
    pulse1.style.borderColor = latestDotColor;
    pulse1.style.backgroundColor = `${latestDotColor}38`;
    wrap.appendChild(pulse1);

    const pulse2 = document.createElement('span');
    pulse2.setAttribute('aria-hidden', 'true');
    pulse2.className =
      'posko-compact-pulse-delay pointer-events-none absolute top-1/2 left-1/2 w-7 h-7 rounded-full border';
    pulse2.style.borderColor = latestDotColor;
    wrap.appendChild(pulse2);
  }

  const iconWrap = document.createElement('div');
  iconWrap.className =
    'relative z-10 w-7 h-7 flex items-center justify-center transition-transform duration-150 group-hover:scale-120';
  iconWrap.style.filter = latestDotColor
    ? `drop-shadow(0 0 4px ${latestDotColor}) drop-shadow(0 1px 2px rgba(15,23,42,0.45))`
    : 'drop-shadow(0 1px 2px rgba(15,23,42,0.38))';

  const img = document.createElement('img');
  img.src = isDataHub ? KEMENHUB_DATA_EMBLEM_SRC : POSKO_GATUR_EMBLEM_SRC;
  img.alt = isDataHub ? 'Logo Kementerian Perhubungan' : 'Logo Perhubungan Shield';
  img.className = 'w-full h-full object-contain pointer-events-none select-none';
  iconWrap.appendChild(img);
  wrap.appendChild(iconWrap);

  if (latestDotColor) {
    const badgeDot = document.createElement('span');
    badgeDot.className =
      'relative z-20 -ml-2 -mt-5 w-2.5 h-2.5 rounded-full border border-white shadow-2xs shrink-0';
    badgeDot.style.backgroundColor = latestDotColor;
    wrap.appendChild(badgeDot);
  }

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
  } = opts;

  const borderStroke = isSelected
    ? '#E55039'
    : latestDotColor
      ? latestDotColor
      : isPresent
        ? '#2563eb'
        : '#94a3b8';

  const beaconColor = isSelected
    ? '#E55039'
    : latestDotColor
      ? latestDotColor
      : isPresent
        ? '#2563eb'
        : '#94a3b8';

  const root = document.createElement('div');
  root.className = 'relative w-0 h-0 pointer-events-auto cursor-pointer select-none group';

  const col = document.createElement('div');
  col.className = 'absolute left-0 top-0 -translate-x-1/2 -translate-y-full flex flex-col items-center pb-1.5';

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
  card.className = `relative z-10 px-2.5 py-1.5 rounded-xl border-2 shadow-md bg-white/95 flex items-center gap-2 whitespace-nowrap transition-transform duration-150 ${
    isSelected ? 'ring-2 ring-[#E55039]/25 scale-110' : 'group-hover:scale-105'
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
    latestDotColor ? '' : isPresent ? 'bg-blue-50 border-blue-200' : 'bg-white border-slate-200'
  }`;
  if (latestDotColor) {
    iconFrame.style.borderColor = latestDotColor;
    iconFrame.style.backgroundColor = `${latestDotColor}18`;
  }
  const img = document.createElement('img');
  img.src = isDataHub ? KEMENHUB_DATA_EMBLEM_SRC : POSKO_GATUR_EMBLEM_SRC;
  img.alt = isDataHub ? 'Logo Kementerian Perhubungan' : 'Logo Perhubungan Shield';
  img.className = 'w-full h-full object-contain pointer-events-none select-none';
  iconFrame.appendChild(img);
  iconBoxWrap.appendChild(iconFrame);
  card.appendChild(iconBoxWrap);

  const textCol = document.createElement('div');
  textCol.className = 'flex flex-col leading-none';

  const topRow = document.createElement('div');
  topRow.className = 'flex items-center gap-1';

  const codeSpan = document.createElement('span');
  codeSpan.className = `text-[11px] font-bold tracking-tight ${
    isPresent ? 'text-blue-700' : 'text-slate-500'
  }`;
  codeSpan.textContent = posko.code;
  topRow.appendChild(codeSpan);

  const chatBadge = document.createElement('span');
  chatBadge.className =
    'inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-slate-100 text-slate-600 text-[9px] font-semibold';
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
    latestDotColor ? '' : isPresent ? 'text-blue-600' : 'text-slate-400'
  }`;
  if (latestDotColor) subSpan.style.color = latestDotColor;
  subSpan.textContent = latestCondition
    ? latestCondition
    : `${isDataHub ? posko.type : 'Pos'} · ${
        assignedCount > 0 ? `${assignedCount} ptgs` : isPresent ? 'Hadir' : 'Belum'
      }`;
  textCol.appendChild(subSpan);

  card.appendChild(textCol);
  col.appendChild(card);

  const pointer = document.createElement('div');
  pointer.className = 'relative z-10 w-3 h-3 rotate-45 -mt-1.5 border-r-2 border-b-2 bg-white';
  pointer.style.borderColor = borderStroke;
  col.appendChild(pointer);

  const anchorDot = document.createElement('span');
  anchorDot.className = 'relative z-10 w-2.5 h-2.5 rounded-full border-2 border-white shadow-sm -mt-0.5';
  anchorDot.style.backgroundColor = beaconColor;
  col.appendChild(anchorDot);

  root.appendChild(col);
  return root;
}

function buildOfficerMarkerElement(item: Attendance, isSelected: boolean): HTMLElement {
  const colors = statusPinColors(item.dutyStatus);
  const initials = item.officerName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || '')
    .join('');

  const root = document.createElement('div');
  root.className = 'relative w-0 h-0 pointer-events-auto cursor-pointer';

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
  badge.className = `absolute left-0 top-0 -translate-x-1/2 -translate-y-full px-2 py-1 rounded-lg border-2 shadow-md text-[10px] font-bold flex items-center gap-1 whitespace-nowrap ${
    isMacet
      ? 'bg-red-600 text-white border-white ring-2 ring-red-400/60'
      : 'bg-amber-500 text-slate-950 border-white ring-2 ring-amber-300/60'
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
  pill.className = `absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full border-2 border-white shadow-md flex items-center justify-center text-[11px] font-extrabold ${
    isSevere ? 'bg-red-600 text-white' : 'bg-amber-500 text-slate-950'
  }`;
  pill.textContent = '!';
  root.appendChild(pill);
  return root;
}

function buildPickedCoordsElement(): HTMLElement {
  const root = document.createElement('div');
  root.className = 'relative w-0 h-0 pointer-events-none';

  const wrap = document.createElement('div');
  wrap.className = 'absolute left-0 top-0 -translate-x-1/2 -translate-y-full flex flex-col items-center';

  const label = document.createElement('div');
  label.className =
    'px-2 py-0.5 rounded bg-amber-600 text-white text-[11px] font-semibold shadow whitespace-nowrap';
  label.textContent = 'Titik Pos Pam Baru';
  wrap.appendChild(label);

  const pin = document.createElement('div');
  pin.className = 'w-3.5 h-3.5 rounded-full bg-amber-500 border-2 border-white shadow mt-0.5';
  wrap.appendChild(pin);

  root.appendChild(wrap);
  return root;
}

type SelectedItem =
  | {kind: 'posko'; data: Posko}
  | {kind: 'officer'; data: Attendance}
  | {kind: 'traffic'; data: BantenCorridorTrafficReport}
  | {kind: 'incident'; data: TomTomTrafficIncident};

export function PoskoMap({
  poskos,
  attendances,
  assignments = [],
  poskoChats = [],
  isAuthenticated = false,
  currentUserUid = null,
  userBadge = null,
  isAdmin = false,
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

  useEffect(() => {
    onBantenTrafficUpdate?.(trafficSnapshot);
  }, [trafficSnapshot, onBantenTrafficUpdate]);

  useEffect(() => {
    onTomTomIncidentsUpdate?.(tomTomIncidents);
  }, [tomTomIncidents, onTomTomIncidentsUpdate]);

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

  const sortedAttendances = useMemo(
    () =>
      attendances.map((a, idx) => ({
        item: a,
        zIndex: 400 + (attendances.length - idx),
      })),
    [attendances]
  );

  // Refs for Leaflet map, layers, and React portal popup
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseTileLayerRef = useRef<L.TileLayer | null>(null);
  const trafficTileLayerRef = useRef<L.TileLayer | null>(null);
  const geofenceLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const corridorLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const poskoLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const officerLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const alertLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const pickLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const popupRef = useRef<L.Popup | null>(null);
  const suppressPopupRemoveRef = useRef(false);
  const hasCenteredOnPoskosRef = useRef(false);
  const tileProbeInFlightRef = useRef(false);

  const [popupContainer, setPopupContainer] = useState<HTMLDivElement | null>(null);

  const onMapPickRef = useRef(onMapPick);
  const onSelectPoskoRef = useRef(onSelectPosko);
  const onSelectAttendanceRef = useRef(onSelectAttendance);

  useEffect(() => {
    onMapPickRef.current = onMapPick;
    onSelectPoskoRef.current = onSelectPosko;
    onSelectAttendanceRef.current = onSelectAttendance;
  }, [onMapPick, onSelectPosko, onSelectAttendance]);

  // 1. Initialize Leaflet Map instance once
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container) return;

    const map = L.map(container, {
      center: [
        focusTarget?.lat ?? DEFAULT_CENTER.lat,
        focusTarget?.lng ?? DEFAULT_CENTER.lng,
      ],
      zoom: focusTarget?.zoom ?? 11,
      zoomControl: false,
      attributionControl: true,
      maxZoom: 19,
      minZoom: 5,
    });

    map.attributionControl.setPrefix('');

    const geofences = L.layerGroup().addTo(map);
    const corridors = L.layerGroup().addTo(map);
    const poskoLayer = L.layerGroup().addTo(map);
    const officerLayer = L.layerGroup().addTo(map);
    const alertLayer = L.layerGroup().addTo(map);
    const pickLayer = L.layerGroup().addTo(map);

    geofenceLayerGroupRef.current = geofences;
    corridorLayerGroupRef.current = corridors;
    poskoLayerGroupRef.current = poskoLayer;
    officerLayerGroupRef.current = officerLayer;
    alertLayerGroupRef.current = alertLayer;
    pickLayerGroupRef.current = pickLayer;

    const popup = L.popup({
      maxWidth: 360,
      minWidth: 250,
      closeButton: true,
      autoPan: true,
      className: 'dishub-leaflet-popup',
    });
    popup.on('remove', () => {
      if (!suppressPopupRemoveRef.current) {
        setSelectedItem(null);
      }
    });
    popupRef.current = popup;

    map.on('zoomend', () => {
      setMapZoom(Math.round(map.getZoom()));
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
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      suppressPopupRemoveRef.current = true;
      map.remove();
      mapRef.current = null;
      baseTileLayerRef.current = null;
      trafficTileLayerRef.current = null;
      popupRef.current = null;
      suppressPopupRemoveRef.current = false;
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
    if (poskos.length > 0) {
      hasCenteredOnPoskosRef.current = true;
      map.setView([poskos[0].lat, poskos[0].lng], 11, {animate: true});
      setMapZoom(11);
    }
  }, [poskos, focusTarget]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusTarget) return;
    hasCenteredOnPoskosRef.current = true;
    const nextZoom = focusTarget.zoom ?? Math.max(Math.round(map.getZoom()), 14);
    map.setView([focusTarget.lat, focusTarget.lng], nextZoom, {animate: true});
    setMapZoom(nextZoom);
  }, [focusTarget]);

  // 6. Render Geofence Circles
  useEffect(() => {
    const group = geofenceLayerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    for (const p of poskos) {
      L.circle([p.lat, p.lng], {
        radius: p.radiusMeters,
        color: '#0369a1',
        opacity: 0.7,
        weight: 1.5,
        fillColor: '#0284c7',
        fillOpacity: 0.12,
        interactive: false,
      }).addTo(group);
    }
  }, [poskos]);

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
          color: strokeColor,
          opacity: corridor.level === 'Lancar' ? 0.55 : 0.85,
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

  // 8. Render Posko & Simpul Data Markers
  useEffect(() => {
    const group = poskoLayerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    poskos.forEach((posko, idx) => {
      const isSelected = selectedItem?.kind === 'posko' && selectedItem.data.id === posko.id;
      const isPresent = hasPoskoAttendanceToday(posko.id, attendances);
      const isDataHub = isPassengerLocationType(posko.type);
      const assignedCount = assignments.filter((a) => a.poskoId === posko.id).length;
      const poskoChatList = chatsByPosko[posko.id] || [];
      const latestChat =
        poskoChatList.length > 0 ? poskoChatList[poskoChatList.length - 1] : null;
      const latestDotColor = latestChat
        ? getTrafficConditionDotColor(latestChat.condition)
        : null;
      const isCompactZoom = mapZoom < 13 && !isSelected;

      const htmlEl = isCompactZoom
        ? buildPoskoCompactIconElement(posko, latestDotColor)
        : buildPoskoDetailedIconElement({
            posko,
            isSelected,
            isPresent,
            isDataHub,
            assignedCount,
            chatCount: poskoChatList.length,
            latestCondition: latestChat ? latestChat.condition : null,
            latestDotColor,
          });

      const marker = L.marker([posko.lat, posko.lng], {
        icon: L.divIcon({
          html: htmlEl,
          className: 'dishub-leaflet-divicon',
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        }),
        zIndexOffset: isSelected ? 2000 : isPresent ? 220 + idx : 50 + idx,
        title: `${posko.code} - ${posko.name} (${
          isPresent ? 'Sudah Hadir' : 'Belum Hadir'
        })${latestChat ? ` · ${latestChat.condition}` : ''}`,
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

      marker.addTo(group);
    });
  }, [poskos, attendances, assignments, chatsByPosko, selectedItem, mapZoom]);

  // 9. Render Officer Attendance Markers
  useEffect(() => {
    const group = officerLayerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    for (const {item, zIndex} of sortedAttendances) {
      const isSelected = selectedItem?.kind === 'officer' && selectedItem.data.id === item.id;
      const marker = L.marker([item.lat, item.lng], {
        icon: L.divIcon({
          html: buildOfficerMarkerElement(item, isSelected),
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
  }, [sortedAttendances, selectedItem]);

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

  // 11. Anchor Leaflet Popup with React Portal whenever selectedItem changes
  useEffect(() => {
    const map = mapRef.current;
    const popup = popupRef.current;
    if (!map || !popup) return;

    if (!selectedItem) {
      suppressPopupRemoveRef.current = true;
      map.closePopup(popup);
      suppressPopupRemoveRef.current = false;
      setPopupContainer(null);
      return;
    }

    const pos: L.LatLngExpression =
      selectedItem.kind === 'traffic'
        ? [selectedItem.data.focus.lat, selectedItem.data.focus.lng]
        : [selectedItem.data.lat, selectedItem.data.lng];

    const offset: L.PointExpression =
      selectedItem.kind === 'posko'
        ? [0, mapZoom < 13 ? -16 : -54]
        : selectedItem.kind === 'officer'
          ? [0, -16]
          : selectedItem.kind === 'incident'
            ? [0, -14]
            : [0, -24];

    const el = document.createElement('div');
    popup.options.offset = offset;
    suppressPopupRemoveRef.current = true;
    popup.setLatLng(pos).setContent(el).openOn(map);
    suppressPopupRemoveRef.current = false;
    setPopupContainer(el);
  }, [selectedItem, mapZoom]);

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
    return assignments.filter((a) => a.poskoId === selectedItem.data.id);
  }, [selectedItem, assignments]);

  const selectedPoskoAttendances = useMemo(() => {
    if (!selectedItem || selectedItem.kind !== 'posko') return [];
    return attendances.filter((a) => a.poskoId === selectedItem.data.id);
  }, [selectedItem, attendances]);

  const selectedPoskoChats = useMemo(() => {
    if (!selectedItem || selectedItem.kind !== 'posko') return [];
    return chatsByPosko[selectedItem.data.id] || [];
  }, [selectedItem, chatsByPosko]);

  const popupContent = selectedItem ? (
    selectedItem.kind === 'incident' ? (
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
                hasPoskoAttendanceToday(selectedItem.data.id, attendances)
                  ? 'text-blue-700'
                  : 'text-slate-500'
              }`}
            >
              {selectedItem.data.code} · {selectedItem.data.type} ·{' '}
              {hasPoskoAttendanceToday(selectedItem.data.id, attendances)
                ? 'Sudah Hadir'
                : 'Belum Hadir'}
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
              hasPoskoAttendanceToday(selectedItem.data.id, attendances)
                ? 'text-blue-700'
                : 'text-slate-700'
            }`}
          >
            {selectedItem.data.name}
          </div>
          <div className="text-[11px] text-slate-600 truncate">{selectedItem.data.corridor}</div>
        </div>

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
            onSendMessage={onSendPoskoChat}
            onDeleteMessage={onDeletePoskoChat}
            onBackupChatToDrive={onBackupChatToDrive}
            backingUpChatId={backingUpChatId}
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
              <div className="text-[11px] font-semibold text-slate-800 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-sky-700 shrink-0" />
                <span>
                  {isPassengerLocationType(selectedItem.data.type)
                    ? `Petugas Pengisian Data (${selectedPoskoAssignments.length})`
                    : `Nama Petugas Pos Pam (${selectedPoskoAssignments.length})`}
                </span>
              </div>
              {selectedPoskoAssignments.length > 0 ? (
                <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                  {selectedPoskoAssignments.map((asg, idx) => {
                    const officerAtt = getOfficerAttendanceToday(
                      selectedItem.data.id,
                      asg.officerName,
                      attendances
                    );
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
                          {isOfficerPresent ? 'Hadir' : 'Belum Hadir'} · {asg.shift.split(' ')[0]}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-[11px] text-slate-500">
                  {isPassengerLocationType(selectedItem.data.type)
                    ? 'Belum ada petugas pengisian data ditugaskan di lokasi ini.'
                    : 'Belum ada petugas ditugaskan pada Pos Pam ini.'}
                </div>
              )}
            </div>

            {selectedPoskoAttendances.length > 0 && (
              <div className="pt-1.5 border-t border-slate-200 space-y-1">
                <div className="text-[11px] font-semibold text-blue-700">
                  Absensi Geotag di Lokasi ({selectedPoskoAttendances.length}):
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
                        {att.dutyStatus}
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
          {selectedItem.data.dutyStatus} · {selectedItem.data.kesatuan}
        </div>
        <div className="text-sm font-semibold">
          {selectedItem.data.pangkat ? `${selectedItem.data.pangkat} ` : ''}
          {selectedItem.data.officerName}
        </div>
        <div className="text-xs text-slate-600">
          {selectedItem.data.poskoName} · {selectedItem.data.shift}
        </div>
        <div className="text-xs text-slate-600">
          Jarak ke Posko: {formatDistance(selectedItem.data.distanceFromPoskoMeters)} (
          {selectedItem.data.geofenceValid ? 'Sesuai Radius' : 'Luar Radius'})
        </div>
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
                {tomTomLocked === 'quota'
                  ? 'Jalur Aktif (Kuota TomTom Habis)'
                  : `Jalur & Lalin: ${trafficLayerEnabled ? 'Aktif' : 'Nonaktif'}`}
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

        {/* React Portal Popup inside Leaflet Popup */}
        {popupContainer && popupContent ? createPortal(popupContent, popupContainer) : null}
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
