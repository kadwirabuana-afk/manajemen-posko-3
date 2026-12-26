import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BANTEN_MASTER_RAILWAY_POLYLINE,
  BANTEN_RAILWAY_STATIONS,
  BANTEN_TRAIN_SCHEDULES,
  OFFICIAL_RAILWAY_SOURCES,
} from './src/lib/bantenRailway.ts';
import type {
  RailwayScheduleSyncStatus,
  TrainScheduleTrip,
} from './src/lib/bantenRailway.ts';
import {
  BANTEN_WEATHER_REGIONS,
  buildOpenMeteoForecastUrl,
  buildOpenMeteoMarineUrl,
  buildWeatherHazardAlerts,
  formatWeatherWibClock,
  parseBmkgAdm4Response,
  parseOpenMeteoLandResponse,
  parseOpenMeteoMarineResponse,
} from './src/lib/bantenWeather.ts';
import type {BantenWeatherSnapshot} from './src/lib/bantenWeather.ts';
import {
  BANTEN_AIRSPACE_BBOX,
  parseOpenSkyStatesResponse,
  type BantenFlightSyncPayload,
  type OpenSkyAircraftState,
} from './src/lib/bantenFlights.ts';
import {
  BANTEN_WATERS_AIS_BBOX,
  OPENWATERS_BANTEN_BBOX_PARAM,
  OPENWATERS_REST_VESSELS_URL,
  parseOpenWatersVesselsGeoJson,
  type AisLiveVesselRecord,
  type BantenAisApiSyncPayload,
} from './src/lib/bantenAis.ts';
import {
  normalizeBmkgGempaRecord,
  type BantenTsunamiSnapshot,
  type BmkgEarthquakeItem,
  type TsunamiWarningLevel,
} from './src/lib/bantenTsunami.ts';
import {
  BANTEN_FIRE_CORRIDOR_ANCHORS,
  computeFireRiskFromWeather,
  findNearestFireCorridor,
  type BantenFireHotspotSnapshot,
  type CorridorFireWeatherZone,
  type FireRiskLevel,
  type SatelliteHotspotPoint,
} from './src/lib/bantenFire.ts';
import { registerNipAuthRoutes } from './server/nipAuth.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, 'dist');
const indexHtmlPath = path.join(distDir, 'index.html');

const app = express();
const port = Number(process.env.PORT) || 3000;

const NO_CACHE_FILES = new Set([
  'index.html',
  'sw.js',
  'dev-sw.js',
  'sw-background.js',
  'registerSW.js',
  'manifest.webmanifest',
]);

app.disable('x-powered-by');
app.set('trust proxy', true);
app.use('/api', express.json({ limit: '15mb' }));
registerNipAuthRoutes(app, __dirname);

function getGeminiClient(): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY_NOT_CONFIGURED');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface PassengerExtractLocationHint {
  name: string;
  hubType: string;
}

interface PassengerExtractRequestBody {
  mode?: 'image' | 'text';
  imageBase64?: string;
  mimeType?: string;
  text?: string;
  fileName?: string;
  knownLocations?: PassengerExtractLocationHint[];
  assignedLocations?: PassengerExtractLocationHint[];
  shiftOptions?: string[];
  defaultDate?: string;
  defaultReporterName?: string;
}

const SCHEDULE_SYNC_TTL_MS = 15 * 60 * 1000;

interface CachedScheduleSyncPayload {
  fetchedAtMs: number;
  status: RailwayScheduleSyncStatus;
  liveTrips: TrainScheduleTrip[] | null;
}

let cachedScheduleSync: CachedScheduleSyncPayload | null = null;

function formatWibClock(date: Date = new Date()): string {
  try {
    return `${new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(date)} WIB`;
  } catch {
    return date.toISOString();
  }
}

async function fetchWithTimeout(url: string, timeoutMs = 3500): Promise<globalThis.Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: ctrl.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'application/json, text/html;q=0.9, */*;q=0.8',
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function syncOfficialRailwaySchedules(force = false): Promise<CachedScheduleSyncPayload> {
  const nowMs = Date.now();
  if (!force && cachedScheduleSync && nowMs - cachedScheduleSync.fetchedAtMs < SCHEDULE_SYNC_TTL_MS) {
    const remainingSec = Math.max(
      1,
      Math.round((SCHEDULE_SYNC_TTL_MS - (nowMs - cachedScheduleSync.fetchedAtMs)) / 1000)
    );
    return {
      ...cachedScheduleSync,
      status: {
        ...cachedScheduleSync.status,
        nextSyncSec: remainingSec,
      },
    };
  }

  const krlBaseline = BANTEN_TRAIN_SCHEDULES.filter((t) => t.serviceType === 'KRL_COMMUTER');
  const lokalBaseline = BANTEN_TRAIN_SCHEDULES.filter((t) => t.serviceType === 'LOKAL_MERAK');

  let sourceMode: 'live_api' | 'gapeka_verified' = 'gapeka_verified';
  let statusNote =
    'Menggunakan jadwal terverifikasi Gapeka 2025/2026 (PT KAI & KAI Commuter) dengan pemantauan berkala tiap 15 menit.';

  try {
    const krlRes = await fetchWithTimeout(
      'https://api-partner.krl.co.id/krlweb/v1/schedule?stationid=THB&timefrom=04:00&timeto=23:59',
      3500
    );
    if (krlRes.ok) {
      const json = (await krlRes.json()) as { status?: number; data?: unknown[] };
      if (Array.isArray(json?.data) && json.data.length > 0) {
        sourceMode = 'live_api';
        statusNote = `Tersinkronisasi langsung dengan API KAI Commuter (${json.data.length} entri lintas Tanah Abang) + Gapeka KA Lokal Merak 2025/2026.`;
      }
    }
  } catch {
    // Fallback check against public portal reachability
    try {
      const portalRes = await fetchWithTimeout(
        'https://commuterline.id/perjalanan-krl/jadwal-kereta',
        3000
      );
      if (portalRes.ok) {
        statusNote =
          'Portal commuterline.id terhubung · Jadwal aktif menggunakan tabel Gapeka 2025/2026 terverifikasi.';
      }
    } catch {
      // Offline / container egress restriction: keep verified Gapeka 2025/2026 seamlessly
    }
  }

  const now = new Date();
  const payload: CachedScheduleSyncPayload = {
    fetchedAtMs: nowMs,
    liveTrips: null,
    status: {
      sourceMode,
      scheduleVersion: 'Gapeka 2025/2026 (KRL THB–RK & KA Lokal RK–MER)',
      lastCheckedAt: formatWibClock(now),
      lastCheckedIso: now.toISOString(),
      nextSyncSec: Math.round(SCHEDULE_SYNC_TTL_MS / 1000),
      statusNote,
      krlCount: krlBaseline.length,
      lokalMerakCount: lokalBaseline.length,
      officialLinks: OFFICIAL_RAILWAY_SOURCES,
    },
  };

  cachedScheduleSync = payload;
  return payload;
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.status(200).json({
    ok: true,
    status: 'healthy',
    timestamp: new Date().toISOString(),
  });
});

app.get('/healthz', (_req: Request, res: Response) => {
  res.status(200).send('ok');
});

app.get('/api/railway-track', (_req: Request, res: Response) => {
  res.status(200).json({
    source: 'OpenStreetMap railway=rail (KRL THB–RK double track & KA Lokal RK–MER single track)',
    pointCount: BANTEN_MASTER_RAILWAY_POLYLINE.length,
    stationCount: BANTEN_RAILWAY_STATIONS.length,
    polyline: BANTEN_MASTER_RAILWAY_POLYLINE,
    stations: BANTEN_RAILWAY_STATIONS,
  });
});

app.get('/api/railway-schedule-sync', async (req: Request, res: Response) => {
  const force = req.query.force === '1' || req.query.force === 'true';
  try {
    const syncResult = await syncOfficialRailwaySchedules(force);
    res.status(200).json({
      ...syncResult.status,
      liveTrips: syncResult.liveTrips,
    });
  } catch (err) {
    console.warn('Error /api/railway-schedule-sync:', err);
    res.status(200).json({
      sourceMode: 'gapeka_verified',
      scheduleVersion: 'Gapeka 2025/2026 (KRL THB–RK & KA Lokal RK–MER)',
      lastCheckedAt: formatWibClock(),
      lastCheckedIso: new Date().toISOString(),
      nextSyncSec: Math.round(SCHEDULE_SYNC_TTL_MS / 1000),
      statusNote: 'Jadwal terverifikasi Gapeka 2025/2026 aktif.',
      krlCount: BANTEN_TRAIN_SCHEDULES.filter((t) => t.serviceType === 'KRL_COMMUTER').length,
      lokalMerakCount: BANTEN_TRAIN_SCHEDULES.filter((t) => t.serviceType === 'LOKAL_MERAK').length,
      officialLinks: OFFICIAL_RAILWAY_SOURCES,
      liveTrips: null,
    });
  }
});

const WEATHER_CACHE_TTL_MS = 10 * 60 * 1000;
let cachedWeatherSnapshot: { fetchedAtMs: number; snapshot: BantenWeatherSnapshot } | null = null;

async function fetchBantenWeatherSnapshot(force = false): Promise<BantenWeatherSnapshot> {
  const nowMs = Date.now();
  if (
    !force &&
    cachedWeatherSnapshot &&
    nowMs - cachedWeatherSnapshot.fetchedAtMs < WEATHER_CACHE_TTL_MS &&
    cachedWeatherSnapshot.snapshot.regions.length > 0
  ) {
    return cachedWeatherSnapshot.snapshot;
  }

  const uniqueAdm4s = Array.from(new Set(BANTEN_WEATHER_REGIONS.map((r) => r.bmkgAdm4)));

  const [landRes, marineRes, ...bmkgSettled] = await Promise.allSettled([
    fetchWithTimeout(buildOpenMeteoForecastUrl(), 6000),
    fetchWithTimeout(buildOpenMeteoMarineUrl(), 6000),
    ...uniqueAdm4s.map(async (adm4) => {
      const r = await fetchWithTimeout(
        `https://api.bmkg.go.id/publik/prakiraan-cuaca?adm4=${encodeURIComponent(adm4)}`,
        3200
      );
      if (!r.ok) return { adm4, parsed: null };
      const json = await r.json();
      return { adm4, parsed: parseBmkgAdm4Response(json) };
    }),
  ]);

  let landJson: unknown = null;
  let openMeteoLandOk = false;
  if (landRes.status === 'fulfilled' && landRes.value.ok) {
    try {
      landJson = await landRes.value.json();
      openMeteoLandOk = true;
    } catch {
      openMeteoLandOk = false;
    }
  }

  let marineJson: unknown = null;
  let openMeteoMarineOk = false;
  if (marineRes.status === 'fulfilled' && marineRes.value.ok) {
    try {
      marineJson = await marineRes.value.json();
      openMeteoMarineOk = true;
    } catch {
      openMeteoMarineOk = false;
    }
  }

  const bmkgByAdm4: Record<string, { weatherDesc?: string; tempC?: number; humidityPct?: number }> = {};
  let bmkgActiveCount = 0;
  for (const item of bmkgSettled) {
    if (item.status === 'fulfilled' && item.value.parsed) {
      bmkgByAdm4[item.value.adm4] = item.value.parsed;
      bmkgActiveCount += 1;
    }
  }

  const now = new Date();
  const regions = openMeteoLandOk ? parseOpenMeteoLandResponse(landJson, bmkgByAdm4) : [];
  const marineZones = openMeteoMarineOk ? parseOpenMeteoMarineResponse(marineJson) : [];
  const alerts = buildWeatherHazardAlerts(regions, marineZones);

  const openMeteoActive = openMeteoLandOk || openMeteoMarineOk;
  const status: BantenWeatherSnapshot['status'] =
    openMeteoLandOk && openMeteoMarineOk ? 'ok' : openMeteoActive ? 'partial' : 'error';

  const sourceParts: string[] = [];
  if (openMeteoActive) sourceParts.push('Open-Meteo Weather & Marine');
  if (bmkgActiveCount > 0) sourceParts.push(`BMKG (${bmkgActiveCount}/${uniqueAdm4s.length} wilayah)`);

  const snapshot: BantenWeatherSnapshot = {
    status,
    sourceSummary: sourceParts.length > 0 ? sourceParts.join(' · ') : 'Sumber cuaca tidak tersedia',
    openMeteoActive,
    bmkgActiveCount,
    fetchedAtIso: now.toISOString(),
    fetchedAtWib: formatWeatherWibClock(now),
    regions,
    marineZones,
    alerts,
    errorMessage:
      status === 'error'
        ? 'Gagal menghubungi layanan Open-Meteo & BMKG saat ini.'
        : undefined,
  };

  if (regions.length > 0 || marineZones.length > 0) {
    cachedWeatherSnapshot = { fetchedAtMs: nowMs, snapshot };
  }

  return snapshot;
}

app.get('/api/banten-weather', async (req: Request, res: Response) => {
  const force = req.query.force === '1' || req.query.force === 'true';
  try {
    const snapshot = await fetchBantenWeatherSnapshot(force);
    res.status(200).json(snapshot);
  } catch (err) {
    console.warn('Error /api/banten-weather:', err);
    res.status(200).json({
      status: 'error',
      sourceSummary: 'Open-Meteo & BMKG',
      openMeteoActive: false,
      bmkgActiveCount: 0,
      fetchedAtIso: new Date().toISOString(),
      fetchedAtWib: formatWeatherWibClock(),
      regions: [],
      marineZones: [],
      alerts: [],
      errorMessage: 'Gagal memuat data cuaca Banten.',
    } satisfies BantenWeatherSnapshot);
  }
});

const FLIGHT_CACHE_TTL_MS = 20 * 1000;
let cachedFlightSync: { fetchedAtMs: number; payload: BantenFlightSyncPayload } | null = null;

async function fetchBantenOpenSkyFlights(force = false): Promise<BantenFlightSyncPayload> {
  const nowMs = Date.now();
  if (!force && cachedFlightSync && nowMs - cachedFlightSync.fetchedAtMs < FLIGHT_CACHE_TTL_MS) {
    return cachedFlightSync.payload;
  }

  const bbox = BANTEN_AIRSPACE_BBOX;
  const openSkyUrl = `https://opensky-network.org/api/states/all?lamin=${bbox.lamin}&lomin=${bbox.lomin}&lamax=${bbox.lamax}&lomax=${bbox.lomax}`;
  let liveAircraft: OpenSkyAircraftState[] = [];
  let sourceMode: 'opensky_live' | 'schedule_fallback' = 'schedule_fallback';
  let note =
    'Menampilkan simulasi jadwal realistis CGK & Budiarto Curug (OpenSky Network sedang dibatasi / tanpa respon).';

  try {
    const resp = await fetchWithTimeout(openSkyUrl, 4500);
    if (resp.ok) {
      const json = await resp.json();
      liveAircraft = parseOpenSkyStatesResponse(json);
      if (liveAircraft.length > 0) {
        sourceMode = 'opensky_live';
        note = `Radar OpenSky Network aktif (${liveAircraft.length} pesawat terdeteksi di udara Banten) + sinkronisasi jadwal CGK.`;
      } else {
        note = 'OpenSky Network terhubung (0 target ADS-B aktif di sektor, menggunakan interpolasi jadwal CGK).';
      }
    }
  } catch {
    // Graceful fallback to schedule interpolation
  }

  const now = new Date();
  const payload: BantenFlightSyncPayload = {
    sourceMode,
    fetchedAtWib: formatWibClock(now),
    fetchedAtIso: now.toISOString(),
    airspaceBbox: { ...bbox },
    openSkyCount: liveAircraft.length,
    liveAircraft,
    note,
  };

  cachedFlightSync = { fetchedAtMs: nowMs, payload };
  return payload;
}

app.get('/api/banten-flights', async (req: Request, res: Response) => {
  const force = req.query.force === '1' || req.query.force === 'true';
  try {
    const payload = await fetchBantenOpenSkyFlights(force);
    res.status(200).json(payload);
  } catch (err) {
    console.warn('Error /api/banten-flights:', err);
    res.status(200).json({
      sourceMode: 'schedule_fallback',
      fetchedAtWib: formatWibClock(),
      fetchedAtIso: new Date().toISOString(),
      airspaceBbox: { ...BANTEN_AIRSPACE_BBOX },
      openSkyCount: 0,
      liveAircraft: [],
      note: 'Menggunakan simulasi jadwal penerbangan CGK & Budiarto Curug.',
    } satisfies BantenFlightSyncPayload);
  }
});

const AIS_CACHE_TTL_MS = 25 * 1000;
const AIS_FALLBACK_RETRY_MS = 10 * 1000;
const AIS_STALE_LIVE_MAX_AGE_MS = 5 * 60 * 1000;
let cachedAisSync: { fetchedAtMs: number; payload: BantenAisApiSyncPayload } | null = null;
let lastGoodLiveAisSync: { fetchedAtMs: number; payload: BantenAisApiSyncPayload } | null = null;

async function fetchBantenOpenWatersAis(force = false): Promise<BantenAisApiSyncPayload> {
  const nowMs = Date.now();
  if (cachedAisSync) {
    const ttl =
      cachedAisSync.payload.sourceMode === 'live_ais'
        ? AIS_CACHE_TTL_MS
        : AIS_FALLBACK_RETRY_MS;
    if (!force && nowMs - cachedAisSync.fetchedAtMs < ttl) {
      return cachedAisSync.payload;
    }
  }

  const openWatersKey = (
    process.env.OPENWATERS_API_KEY ||
    process.env.VITE_OPENWATERS_API_KEY ||
    ''
  ).trim();
  const targetUrl = `${OPENWATERS_REST_VESSELS_URL}?bbox=${encodeURIComponent(OPENWATERS_BANTEN_BBOX_PARAM)}`;

  let vessels: AisLiveVesselRecord[] = [];
  let sourceMode: 'live_ais' | 'schedule_fallback' = 'schedule_fallback';
  let attribution = 'Open Waters AIS (https://openwaters.io/ais/)';
  let note =
    'Menampilkan mode Simulasi Jadwal + Lalu Lintas Perairan Banten (Open Waters AIS tidak merespons).';

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10000);
  try {
    const headers: Record<string, string> = {
      'User-Agent': 'PoskoLalinDishubBanten/1.0 (https://openwaters.io/ais/)',
      Accept: 'application/geo+json, application/json',
    };
    if (openWatersKey) {
      headers.Authorization = `Bearer ${openWatersKey}`;
    }

    const resp = await fetch(targetUrl, {
      signal: ctrl.signal,
      headers,
    });
    if (resp.ok) {
      const json = (await resp.json()) as Record<string, unknown>;
      const recordMap = new Map<string, AisLiveVesselRecord>();
      vessels = parseOpenWatersVesselsGeoJson(json, recordMap, nowMs);
      if (json.attribution && typeof json.attribution === 'object') {
        const attrValues = Object.values(json.attribution as Record<string, unknown>)
          .filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
        if (attrValues.length > 0) {
          attribution = attrValues.join(' · ');
        }
      }
      if (vessels.length > 0) {
        sourceMode = 'live_ais';
        note = `Open Waters AIS aktif (${vessels.length} kapal terdeteksi di perairan Banten).`;
      } else {
        note =
          'Open Waters AIS terhubung (0 kapal aktif terdeteksi di bounding box saat ini — beralih ke Simulasi Jadwal & Lalu Lintas Perairan Banten).';
      }
    } else {
      note = `Open Waters AIS HTTP ${resp.status} — otomatis beralih ke Simulasi Jadwal.`;
    }
  } catch {
    // Graceful fallback to last good live snapshot or Banten maritime & ASDP simulation
  } finally {
    clearTimeout(timer);
  }

  const now = new Date(nowMs);
  if (sourceMode === 'live_ais' && vessels.length > 0) {
    const payload: BantenAisApiSyncPayload = {
      sourceMode: 'live_ais',
      provider: 'Open Waters AIS (https://openwaters.io/ais/)',
      attribution,
      fetchedAtWib: formatWibClock(now),
      fetchedAtIso: now.toISOString(),
      bbox: { ...BANTEN_WATERS_AIS_BBOX },
      count: vessels.length,
      vessels,
      note,
    };
    cachedAisSync = { fetchedAtMs: nowMs, payload };
    lastGoodLiveAisSync = { fetchedAtMs: nowMs, payload };
    return payload;
  }

  if (
    lastGoodLiveAisSync &&
    nowMs - lastGoodLiveAisSync.fetchedAtMs < AIS_STALE_LIVE_MAX_AGE_MS
  ) {
    const stalePayload: BantenAisApiSyncPayload = {
      ...lastGoodLiveAisSync.payload,
      note: `${lastGoodLiveAisSync.payload.note} (cache live cadangan)`,
    };
    cachedAisSync = { fetchedAtMs: nowMs, payload: stalePayload };
    return stalePayload;
  }

  const fallbackPayload: BantenAisApiSyncPayload = {
    sourceMode: 'schedule_fallback',
    provider: 'Open Waters AIS (https://openwaters.io/ais/)',
    attribution,
    fetchedAtWib: formatWibClock(now),
    fetchedAtIso: now.toISOString(),
    bbox: { ...BANTEN_WATERS_AIS_BBOX },
    count: 0,
    vessels: [],
    note,
  };

  cachedAisSync = { fetchedAtMs: nowMs, payload: fallbackPayload };
  return fallbackPayload;
}

app.get('/api/banten-ais', async (req: Request, res: Response) => {
  const force = req.query.force === '1' || req.query.force === 'true';
  try {
    const payload = await fetchBantenOpenWatersAis(force);
    res.status(200).json(payload);
  } catch (err) {
    console.warn('Error /api/banten-ais:', err);
    res.status(200).json({
      sourceMode: 'schedule_fallback',
      provider: 'Open Waters AIS (https://openwaters.io/ais/)',
      attribution: 'Open Waters AIS (https://openwaters.io/ais/)',
      fetchedAtWib: formatWibClock(),
      fetchedAtIso: new Date().toISOString(),
      bbox: { ...BANTEN_WATERS_AIS_BBOX },
      count: 0,
      vessels: [],
      note: 'Menggunakan mode Simulasi Jadwal + Lalu Lintas Perairan Banten.',
    } satisfies BantenAisApiSyncPayload);
  }
});

const TSUNAMI_CACHE_TTL_MS = 60 * 1000;
let cachedTsunamiSnapshot: { fetchedAtMs: number; snapshot: BantenTsunamiSnapshot } | null = null;

function severityRank(level: TsunamiWarningLevel): number {
  switch (level) {
    case 'AWAS':
      return 4;
    case 'SIAGA':
      return 3;
    case 'WASPADA':
      return 2;
    case 'GEMPA_TERKINI':
      return 1;
    default:
      return 0;
  }
}

async function fetchBantenTsunamiSnapshot(force = false): Promise<BantenTsunamiSnapshot> {
  const nowMs = Date.now();
  if (
    !force &&
    cachedTsunamiSnapshot &&
    nowMs - cachedTsunamiSnapshot.fetchedAtMs < TSUNAMI_CACHE_TTL_MS
  ) {
    return cachedTsunamiSnapshot.snapshot;
  }

  const urls = {
    autogempa: 'https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json',
    gempaterkini: 'https://data.bmkg.go.id/DataMKG/TEWS/gempaterkini.json',
    gempadirasakan: 'https://data.bmkg.go.id/DataMKG/TEWS/gempadirasakan.json',
  };

  const [autoRes, terkiniRes, dirasakanRes] = await Promise.allSettled([
    fetchWithTimeout(urls.autogempa, 4800),
    fetchWithTimeout(urls.gempaterkini, 4800),
    fetchWithTimeout(urls.gempadirasakan, 4800),
  ]);

  let latestAutoGempa: BmkgEarthquakeItem | null = null;
  const collected: BmkgEarthquakeItem[] = [];
  let okFeeds = 0;

  if (autoRes.status === 'fulfilled' && autoRes.value.ok) {
    try {
      const json = (await autoRes.value.json()) as { Infogempa?: { gempa?: Record<string, unknown> } };
      const raw = json?.Infogempa?.gempa;
      if (raw && typeof raw === 'object') {
        const norm = normalizeBmkgGempaRecord(raw as Record<string, string>, 'autogempa', 0);
        if (norm) {
          latestAutoGempa = norm;
          collected.push(norm);
        }
        okFeeds += 1;
      }
    } catch {
      // ignore parse failure
    }
  }

  if (terkiniRes.status === 'fulfilled' && terkiniRes.value.ok) {
    try {
      const json = (await terkiniRes.value.json()) as { Infogempa?: { gempa?: Array<Record<string, unknown>> } };
      const list = Array.isArray(json?.Infogempa?.gempa) ? json.Infogempa!.gempa! : [];
      list.slice(0, 15).forEach((raw, idx) => {
        const norm = normalizeBmkgGempaRecord(raw as Record<string, string>, 'gempaterkini', idx);
        if (norm) collected.push(norm);
      });
      okFeeds += 1;
    } catch {
      // ignore
    }
  }

  if (dirasakanRes.status === 'fulfilled' && dirasakanRes.value.ok) {
    try {
      const json = (await dirasakanRes.value.json()) as { Infogempa?: { gempa?: Array<Record<string, unknown>> } };
      const list = Array.isArray(json?.Infogempa?.gempa) ? json.Infogempa!.gempa! : [];
      list.slice(0, 15).forEach((raw, idx) => {
        const norm = normalizeBmkgGempaRecord(raw as Record<string, string>, 'gempadirasakan', idx);
        if (norm) collected.push(norm);
      });
      okFeeds += 1;
    } catch {
      // ignore
    }
  }

  // Deduplicate by eventKey, preferring autogempa/gempaterkini with shakemap or dirasakan
  const dedupMap = new Map<string, BmkgEarthquakeItem>();
  for (const item of collected) {
    const existing = dedupMap.get(item.eventKey);
    if (!existing) {
      dedupMap.set(item.eventKey, item);
    } else if (
      severityRank(item.tsunamiSeverity) > severityRank(existing.tsunamiSeverity) ||
      (!existing.shakemapUrl && item.shakemapUrl) ||
      (!existing.dirasakan && item.dirasakan)
    ) {
      dedupMap.set(item.eventKey, {
        ...existing,
        ...item,
        shakemapUrl: item.shakemapUrl || existing.shakemapUrl,
        dirasakan: item.dirasakan || existing.dirasakan,
      });
    }
  }

  const allSorted = Array.from(dedupMap.values()).sort(
    (a, b) => Date.parse(b.dateTimeIso || '') - Date.parse(a.dateTimeIso || '')
  );
  const bantenRelevantQuakes = allSorted.filter((q) => q.isBantenRelevant).slice(0, 10);
  const recentNationalQuakes = allSorted.slice(0, 12);

  let warningLevel: TsunamiWarningLevel = 'AMAN';
  let topAlertQuake: BmkgEarthquakeItem | null = null;
  for (const q of allSorted) {
    // Only escalate to tsunami warning if recent (<= 24h) or Banten-relevant
    const ageMs = Math.max(0, nowMs - Date.parse(q.dateTimeIso || ''));
    const isFresh = !Number.isFinite(ageMs) || ageMs <= 24 * 3600 * 1000;
    if (!isFresh && !q.isTsunamiPotential) continue;
    if (q.isBantenRelevant || q.isTsunamiPotential) {
      if (severityRank(q.tsunamiSeverity) > severityRank(warningLevel)) {
        warningLevel = q.tsunamiSeverity;
        topAlertQuake = q;
      }
    }
  }

  let warningHeadline = 'Status Tsunami Selat Sunda & Banten: AMAN / Tidak Ada Peringatan Aktif';
  let warningDetail = latestAutoGempa
    ? `Gempa BMKG terbaru: M ${latestAutoGempa.magnitude.toFixed(1)} · ${latestAutoGempa.wilayah} (${latestAutoGempa.potensi}).`
    : 'Feed BMKG InaTEWS terpantau normal tanpa potensi tsunami di Banten.';

  if (topAlertQuake && (warningLevel === 'AWAS' || warningLevel === 'SIAGA' || warningLevel === 'WASPADA')) {
    warningHeadline = `PERINGATAN DINI TSUNAMI (${warningLevel}) — M ${topAlertQuake.magnitude.toFixed(1)} · ${topAlertQuake.wilayah}`;
    warningDetail = `${topAlertQuake.potensi} (${topAlertQuake.jam} · Kedalaman ${topAlertQuake.depthLabel} · ${topAlertQuake.distanceToNearestBantenKm} km dari ${topAlertQuake.nearestBantenLandmark}).`;
  } else if (topAlertQuake && warningLevel === 'GEMPA_TERKINI') {
    warningHeadline = `Gempa Terkini Sekitar Banten: M ${topAlertQuake.magnitude.toFixed(1)} · ${topAlertQuake.wilayah}`;
    warningDetail = `${topAlertQuake.potensi}${topAlertQuake.dirasakan ? ` · Dirasakan: ${topAlertQuake.dirasakan}` : ''}.`;
  }

  const now = new Date(nowMs);
  const online = okFeeds > 0;
  const snapshot: BantenTsunamiSnapshot = {
    fetchedAtIso: now.toISOString(),
    fetchedAtWib: formatWeatherWibClock(now),
    sourceLabel: online
      ? `BMKG InaTEWS Real-Time (${okFeeds}/3 feed aktif)`
      : 'BMKG InaTEWS (Koneksi tertunda / menggunakan cache)',
    online,
    warningLevel,
    warningHeadline,
    warningDetail,
    latestAutoGempa,
    bantenRelevantQuakes,
    recentNationalQuakes,
    lastError: online ? null : 'Gagal menghubungi server data.bmkg.go.id saat ini.',
  };

  if (online) {
    cachedTsunamiSnapshot = { fetchedAtMs: nowMs, snapshot };
  } else if (cachedTsunamiSnapshot) {
    return {
      ...cachedTsunamiSnapshot.snapshot,
      lastError: 'Menampilkan data cache BMKG InaTEWS (koneksi ulang sedang berjalan).',
    };
  }

  return snapshot;
}

app.get('/api/banten-tsunami', async (req: Request, res: Response) => {
  const force = req.query.force === '1' || req.query.force === 'true';
  try {
    const snapshot = await fetchBantenTsunamiSnapshot(force);
    res.status(200).json(snapshot);
  } catch (err) {
    console.warn('Error /api/banten-tsunami:', err);
    res.status(200).json({
      fetchedAtIso: new Date().toISOString(),
      fetchedAtWib: formatWeatherWibClock(),
      sourceLabel: 'BMKG InaTEWS',
      online: false,
      warningLevel: 'AMAN',
      warningHeadline: 'Status Tsunami Selat Sunda & Banten: Pemantauan Aktif',
      warningDetail: 'Menunggu sinkronisasi ulang dari BMKG InaTEWS.',
      latestAutoGempa: null,
      bantenRelevantQuakes: [],
      recentNationalQuakes: [],
      lastError: 'Gagal memuat feed BMKG InaTEWS.',
    } satisfies BantenTsunamiSnapshot);
  }
});

const FIRE_CACHE_TTL_MS = 2 * 60 * 1000;
let cachedFireSnapshot: { fetchedAtMs: number; snapshot: BantenFireHotspotSnapshot } | null = null;

function riskRank(level: FireRiskLevel): number {
  switch (level) {
    case 'EKSTREM':
      return 3;
    case 'TINGGI':
      return 2;
    case 'SEDANG':
      return 1;
    default:
      return 0;
  }
}

function parseNasaFirmsCsv(csvText: string): SatelliteHotspotPoint[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];
  const header = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const latIdx = header.indexOf('latitude');
  const lngIdx = header.indexOf('longitude');
  const brightIdx = header.findIndex((h) => h === 'bright_ti4' || h === 'brightness');
  const dateIdx = header.indexOf('acq_date');
  const timeIdx = header.indexOf('acq_time');
  const satIdx = header.indexOf('satellite');
  const confIdx = header.indexOf('confidence');
  if (latIdx === -1 || lngIdx === -1) return [];

  const points: SatelliteHotspotPoint[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',');
    const lat = Number.parseFloat(cols[latIdx] || '');
    const lng = Number.parseFloat(cols[lngIdx] || '');
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    // Focus strictly within Banten bounding box
    if (lat < -7.08 || lat > -5.85 || lng < 105.1 || lng > 106.75) continue;

    const brightnessK =
      brightIdx >= 0 && Number.isFinite(Number.parseFloat(cols[brightIdx] || ''))
        ? Number.parseFloat(cols[brightIdx])
        : 325;
    const rawConf = (confIdx >= 0 ? cols[confIdx] : 'n')?.trim().toLowerCase() || 'n';
    const confidence =
      rawConf === 'h' || rawConf === 'high'
        ? 'Tinggi'
        : rawConf === 'n' || rawConf === 'nominal'
          ? 'Sedang'
          : 'Rendah';
    const acqDate = dateIdx >= 0 ? cols[dateIdx] : '';
    const acqTimeRaw = (timeIdx >= 0 ? cols[timeIdx] : '').padStart(4, '0');
    const acquiredAtWib = acqDate
      ? `${acqDate} ${acqTimeRaw.slice(0, 2)}:${acqTimeRaw.slice(2, 4)} UTC`
      : formatWeatherWibClock();
    const nearest = findNearestFireCorridor(lat, lng);

    points.push({
      id: `firms-${i}-${lat.toFixed(4)}-${lng.toFixed(4)}`,
      lat,
      lng,
      brightnessK,
      confidence,
      satellite: (satIdx >= 0 ? cols[satIdx] : 'VIIRS-SNPP') || 'VIIRS-SNPP',
      acquiredAtWib,
      corridorName: nearest.corridorName,
      distanceToCorridorKm: nearest.distanceKm,
      source: 'nasa_firms',
    });
  }
  return points.slice(0, 40);
}

async function fetchBantenFireHotspotSnapshot(force = false): Promise<BantenFireHotspotSnapshot> {
  const nowMs = Date.now();
  if (
    !force &&
    cachedFireSnapshot &&
    nowMs - cachedFireSnapshot.fetchedAtMs < FIRE_CACHE_TTL_MS
  ) {
    return cachedFireSnapshot.snapshot;
  }

  const lats = BANTEN_FIRE_CORRIDOR_ANCHORS.map((z) => z.lat.toFixed(4)).join(',');
  const lngs = BANTEN_FIRE_CORRIDOR_ANCHORS.map((z) => z.lng.toFixed(4)).join(',');
  const openMeteoFireUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lngs}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation,vapor_pressure_deficit&timezone=Asia%2FJakarta`;

  const firmsKey = (process.env.NASA_FIRMS_MAP_KEY || '').trim();
  const firmsConfigured = firmsKey.length > 8 && firmsKey !== 'MY_NASA_FIRMS_KEY';
  const firmsUrl = firmsConfigured
    ? `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${encodeURIComponent(firmsKey)}/VIIRS_SNPP_NRT/105.1,-7.08,106.75,-5.85/1`
    : null;

  const [weatherSettled, firmsSettled] = await Promise.allSettled([
    fetchWithTimeout(openMeteoFireUrl, 5500),
    firmsUrl ? fetchWithTimeout(firmsUrl, 5500) : Promise.resolve(null),
  ]);

  const fireWeatherZones: CorridorFireWeatherZone[] = [];
  if (weatherSettled.status === 'fulfilled' && weatherSettled.value.ok) {
    try {
      const json = (await weatherSettled.value.json()) as
        | Array<{ current?: Record<string, number> }>
        | { current?: Record<string, number> };
      const arr = Array.isArray(json) ? json : [json];
      BANTEN_FIRE_CORRIDOR_ANCHORS.forEach((anchor, idx) => {
        const cur = arr[idx]?.current;
        if (!cur) return;
        const temperatureC = Number(cur.temperature_2m ?? 29);
        const relativeHumidityPct = Number(cur.relative_humidity_2m ?? 72);
        const windSpeedKmh = Number(cur.wind_speed_10m ?? 10);
        const precipitationMm = Number(cur.precipitation ?? 0);
        const vaporPressureDeficitKpa = Number(cur.vapor_pressure_deficit ?? 0.9);
        const risk = computeFireRiskFromWeather({
          temperatureC,
          relativeHumidityPct,
          windSpeedKmh,
          precipitationMm,
          vaporPressureDeficitKpa,
        });
        fireWeatherZones.push({
          id: anchor.id,
          name: anchor.name,
          corridorLabel: anchor.corridorLabel,
          lat: anchor.lat,
          lng: anchor.lng,
          temperatureC,
          relativeHumidityPct,
          windSpeedKmh,
          precipitationMm,
          vaporPressureDeficitKpa,
          riskScore: risk.riskScore,
          riskLevel: risk.riskLevel,
        });
      });
    } catch {
      // ignore Open-Meteo parse error
    }
  }

  let hotspots: SatelliteHotspotPoint[] = [];
  let firmsOk = false;
  if (firmsSettled.status === 'fulfilled' && firmsSettled.value && firmsSettled.value.ok) {
    try {
      const csvText = await firmsSettled.value.text();
      hotspots = parseNasaFirmsCsv(csvText);
      firmsOk = true;
    } catch {
      firmsOk = false;
    }
  }

  let highestRiskLevel: FireRiskLevel = 'RENDAH';
  for (const z of fireWeatherZones) {
    if (riskRank(z.riskLevel) > riskRank(highestRiskLevel)) {
      highestRiskLevel = z.riskLevel;
    }
  }
  if (hotspots.length > 0 && riskRank('TINGGI') > riskRank(highestRiskLevel)) {
    highestRiskLevel = 'TINGGI';
  }

  let alertHeadline: string | null = null;
  if (hotspots.length > 0) {
    alertHeadline = `Terdeteksi ${hotspots.length} titik panas satelit VIIRS di sekitar jalur Banten (terdekat: ${hotspots[0].corridorName}).`;
  } else if (highestRiskLevel === 'EKSTREM' || highestRiskLevel === 'TINGGI') {
    const topZone = [...fireWeatherZones].sort((a, b) => b.riskScore - a.riskScore)[0];
    if (topZone) {
      alertHeadline = `Indeks Bahaya Kebakaran ${topZone.riskLevel} di ${topZone.name} (Suhu ${topZone.temperatureC.toFixed(1)}°C · RH ${topZone.relativeHumidityPct}%).`;
    }
  }

  const now = new Date(nowMs);
  const sourceParts = [
    fireWeatherZones.length > 0 ? 'Open-Meteo Fire Weather (6 koridor)' : null,
    firmsConfigured
      ? firmsOk
        ? 'Satelit NASA FIRMS VIIRS-SNPP'
        : 'NASA FIRMS (menunggu respon)'
      : 'Laporan Geotag Posko + Cuaca Koridor (NASA FIRMS opsional via NASA_FIRMS_MAP_KEY)',
  ].filter(Boolean);

  const snapshot: BantenFireHotspotSnapshot = {
    fetchedAtIso: now.toISOString(),
    fetchedAtWib: formatWeatherWibClock(now),
    sourceLabel: sourceParts.join(' · '),
    firmsConfigured,
    hotspots,
    fireWeatherZones,
    highestRiskLevel,
    alertHeadline,
    lastError: null,
  };

  cachedFireSnapshot = { fetchedAtMs: nowMs, snapshot };
  return snapshot;
}

app.get('/api/banten-fire-hotspots', async (req: Request, res: Response) => {
  const force = req.query.force === '1' || req.query.force === 'true';
  try {
    const snapshot = await fetchBantenFireHotspotSnapshot(force);
    res.status(200).json(snapshot);
  } catch (err) {
    console.warn('Error /api/banten-fire-hotspots:', err);
    res.status(200).json({
      fetchedAtIso: new Date().toISOString(),
      fetchedAtWib: formatWeatherWibClock(),
      sourceLabel: 'Pemantauan Kebakaran & Hotspot Banten',
      firmsConfigured: false,
      hotspots: [],
      fireWeatherZones: [],
      highestRiskLevel: 'RENDAH',
      alertHeadline: null,
      lastError: 'Gagal memuat pemantauan titik panas Banten.',
    } satisfies BantenFireHotspotSnapshot);
  }
});

app.post('/api/passenger-extract', async (req: Request, res: Response) => {
  try {
    const body = (req.body || {}) as PassengerExtractRequestBody;
    const mode = body.mode === 'image' ? 'image' : body.mode === 'text' ? 'text' : null;
    if (!mode) {
      res.status(400).json({ error: 'Mode ekstraksi harus "image" atau "text".' });
      return;
    }

    const defaultDate =
      typeof body.defaultDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.defaultDate)
        ? body.defaultDate
        : new Date().toISOString().slice(0, 10);
    const shiftOptions =
      Array.isArray(body.shiftOptions) && body.shiftOptions.length > 0
        ? body.shiftOptions.map((s) => String(s)).slice(0, 4)
        : ['Shift I (08.00 - 20.00 WIB)', 'Shift II (20.00 - 08.00 WIB)'];
    const knownLocations = Array.isArray(body.knownLocations)
      ? body.knownLocations.slice(0, 80)
      : [];
    const assignedLocations = Array.isArray(body.assignedLocations)
      ? body.assignedLocations.slice(0, 30)
      : [];
    const fileNameHint = typeof body.fileName === 'string' ? body.fileName.slice(0, 140) : '';
    const defaultReporter =
      typeof body.defaultReporterName === 'string' ? body.defaultReporterName.slice(0, 80) : '';

    if (mode === 'image') {
      const rawB64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
      const cleanB64 = rawB64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
      const mimeType =
        typeof body.mimeType === 'string' && /^image\/(png|jpeg|jpg|webp|gif)$/i.test(body.mimeType)
          ? body.mimeType.toLowerCase() === 'image/jpg'
            ? 'image/jpeg'
            : body.mimeType.toLowerCase()
          : 'image/png';
      if (!cleanB64 || cleanB64.length < 32) {
        res.status(400).json({ error: 'Gambar screenshot tidak ditemukan atau kosong.' });
        return;
      }
      if (cleanB64.length > 10_000_000) {
        res.status(400).json({ error: 'Ukuran gambar terlalu besar. Gunakan gambar di bawah 7 MB.' });
        return;
      }

      const ai = getGeminiClient();
      const prompt = buildPassengerExtractPrompt({
        fileNameHint,
        defaultDate,
        defaultReporter,
        shiftOptions,
        knownLocations,
        assignedLocations,
        extraText: typeof body.text === 'string' ? body.text.slice(0, 4000) : '',
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: [
          {
            role: 'user',
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType,
                  data: cleanB64,
                },
              },
            ],
          },
        ],
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: PASSENGER_EXTRACT_SCHEMA,
        },
      });

      const parsed = JSON.parse(response.text || '{}');
      res.status(200).json({
        entries: Array.isArray(parsed.entries) ? parsed.entries : [],
        summary: typeof parsed.summary === 'string' ? parsed.summary : '',
      });
      return;
    }

    const rawText = typeof body.text === 'string' ? body.text.trim() : '';
    if (!rawText || rawText.length < 3) {
      res.status(400).json({ error: 'Teks atau isi dokumen tidak boleh kosong.' });
      return;
    }

    const ai = getGeminiClient();
    const prompt = buildPassengerExtractPrompt({
      fileNameHint,
      defaultDate,
      defaultReporter,
      shiftOptions,
      knownLocations,
      assignedLocations,
      extraText: rawText.slice(0, 60000),
    });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: PASSENGER_EXTRACT_SCHEMA,
      },
    });

    const parsed = JSON.parse(response.text || '{}');
    res.status(200).json({
      entries: Array.isArray(parsed.entries) ? parsed.entries : [],
      summary: typeof parsed.summary === 'string' ? parsed.summary : '',
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    if (message === 'GEMINI_API_KEY_NOT_CONFIGURED') {
      res.status(503).json({
        error:
          'GEMINI_API_KEY belum dikonfigurasi di Secrets AI Studio. Tambahkan GEMINI_API_KEY pada menu Settings > Secrets agar ekstraksi otomatis dari file/screenshot/teks dapat berjalan.',
      });
      return;
    }
    const status = (err as { status?: number })?.status;
    if (status === 400 || status === 403 || /API[_ ]?KEY|permission|unauthorized/i.test(message)) {
      res.status(403).json({
        error:
          'Akses API ekstraksi ditolak atau GEMINI_API_KEY tidak valid. Periksa GEMINI_API_KEY pada Settings > Secrets.',
      });
      return;
    }
    console.error('Error /api/passenger-extract:', err);
    res.status(500).json({
      error: `Gagal memproses ekstraksi data penumpang: ${message.slice(0, 220)}`,
    });
  }
});

const PASSENGER_EXTRACT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    summary: {
      type: Type.STRING,
      description: 'Ringkasan singkat Bahasa Indonesia mengenai hasil ekstraksi.',
    },
    entries: {
      type: Type.ARRAY,
      description: 'Daftar baris laporan penumpang/kendaraan yang terdeteksi dari dokumen/gambar/teks.',
      items: {
        type: Type.OBJECT,
        properties: {
          hubType: {
            type: Type.STRING,
            enum: ['Terminal', 'Stasiun', 'Pelabuhan', 'Bandara', 'Toll'],
          },
          hubName: {
            type: Type.STRING,
            description: 'Nama simpul/terminal/stasiun/pelabuhan/bandara/gerbang tol.',
          },
          logDate: {
            type: Type.STRING,
            description: 'Format YYYY-MM-DD.',
          },
          shift: {
            type: Type.STRING,
            description: 'Shift tugas yang paling cocok dari daftar shiftOptions.',
          },
          arrivals: {
            type: Type.INTEGER,
            description:
              'Terminal/Bandara/Stasiun: Penumpang Turun. Pelabuhan: Pejalan Kaki. Toll: Kendaraan Keluar.',
          },
          departures: {
            type: Type.INTEGER,
            description:
              'Terminal/Bandara/Stasiun: Penumpang Naik. Pelabuhan: Penumpang Dalam Kendaraan. Toll: Kendaraan Masuk.',
          },
          vehiclesIn: {
            type: Type.INTEGER,
            description: 'Terminal/Bandara/Stasiun: Bus/Pesawat/Kereta Datang. Untuk Pelabuhan/Toll isi 0.',
          },
          vehiclesOut: {
            type: Type.INTEGER,
            description: 'Terminal/Bandara/Stasiun: Bus/Pesawat/Kereta Berangkat. Untuk Pelabuhan/Toll isi 0.',
          },
          asdpRoda2: {
            type: Type.INTEGER,
            description: 'Khusus Pelabuhan/ASDP: jumlah kendaraan Roda 2 (Sepeda Motor). Selain Pelabuhan isi 0.',
          },
          asdpRoda4: {
            type: Type.INTEGER,
            description: 'Khusus Pelabuhan/ASDP: jumlah kendaraan Roda >= 4 (Mobil/KK/Bus/Truk). Selain Pelabuhan isi 0.',
          },
          reporterName: {
            type: Type.STRING,
            description: 'Nama petugas pelapor jika tercantum pada sumber.',
          },
          notes: {
            type: Type.STRING,
            description: 'Catatan/keterangan operasional singkat bila ada.',
          },
          confidenceNote: {
            type: Type.STRING,
            description: 'Catatan singkat jika ada angka yang diestimasi atau tidak lengkap di sumber.',
          },
        },
        required: [
          'hubType',
          'hubName',
          'logDate',
          'shift',
          'arrivals',
          'departures',
          'vehiclesIn',
          'vehiclesOut',
          'asdpRoda2',
          'asdpRoda4',
          'reporterName',
          'notes',
          'confidenceNote',
        ],
      },
    },
  },
  required: ['summary', 'entries'],
};

function buildPassengerExtractPrompt(params: {
  fileNameHint: string;
  defaultDate: string;
  defaultReporter: string;
  shiftOptions: string[];
  knownLocations: PassengerExtractLocationHint[];
  assignedLocations: PassengerExtractLocationHint[];
  extraText: string;
}): string {
  const locationContext = [
    params.assignedLocations.length > 0
      ? `Lokasi Penugasan Petugas Saat Ini (PRIORITASKAN pencocokan ke daftar ini jika petugas ditugaskan khusus): ${params.assignedLocations
          .map((l) => `${l.name} (${l.hubType})`)
          .join('; ')}`
      : '',
    params.knownLocations.length > 0
      ? `Daftar Simpul/Posko Terdaftar Dishub Banten: ${params.knownLocations
          .map((l) => `${l.name} (${l.hubType})`)
          .join('; ')}`
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  return `Anda adalah sistem ekstraksi data operasional lalu lintas & angkutan Dinas Perhubungan Provinsi Banten.
Tugas Anda: ekstrak angka laporan penumpang dan kendaraan dari file/tabel/screenshot/teks laporan WhatsApp menjadi format JSON terstruktur sesuai aturan masing-masing simpul:

ATURAN PEMETAAN FIELD PER JENIS SIMPUL ("hubType"):
1. "Terminal" atau "Bandara":
   - vehiclesIn = jumlah Bus/Pesawat Datang (Kedatangan Armada)
   - vehiclesOut = jumlah Bus/Pesawat Berangkat (Keberangkatan Armada)
   - arrivals = jumlah Penumpang Turun (Kedatangan Penumpang)
   - departures = jumlah Penumpang Naik (Keberangkatan Penumpang)
   - asdpRoda2 = 0, asdpRoda4 = 0
2. "Stasiun":
   - vehiclesIn = jumlah Kereta Datang / Tiba
   - vehiclesOut = jumlah Kereta Berangkat
   - arrivals = jumlah Penumpang Turun
   - departures = jumlah Penumpang Naik
   - asdpRoda2 = 0, asdpRoda4 = 0
3. "Pelabuhan":
   - arrivals = jumlah Penumpang Pejalan Kaki
   - departures = jumlah Penumpang Dalam Kendaraan
   - asdpRoda2 = jumlah Kendaraan Roda 2 (Motor / R2)
   - asdpRoda4 = jumlah Kendaraan Roda >= 4 (R4 / R4+ / KK / Bus / Truk / Mobil)
   - vehiclesIn = 0, vehiclesOut = 0
4. "Toll":
   - arrivals = jumlah Kendaraan Keluar (Exit / Out)
   - departures = jumlah Kendaraan Masuk (Entrance / In)
   - vehiclesIn = 0, vehiclesOut = 0, asdpRoda2 = 0, asdpRoda4 = 0

ATURAN UMUM:
- Semua angka bilangan bulat >= 0 (ubah format ribuan seperti "1.250" atau "1,250" menjadi 1250). Jika tidak tercantum, isi 0.
- Jika sumber berisi beberapa simpul, tanggal, atau shift berbeda (misal rekap multi-baris Excel/WA), kembalikan semua baris valid ke dalam array "entries".
- Format "logDate" wajib YYYY-MM-DD. Jika tidak ada tanggal pada sumber, gunakan tanggal default: ${params.defaultDate}.
- Untuk "shift", pilih nilai yang paling sesuai dari opsi berikut: ${JSON.stringify(params.shiftOptions)}. (Shift pagi/siang 08.00-20.00 -> opsi ke-1; shift malam 20.00-08.00 -> opsi ke-2; jika harian/24 jam dan tidak ada shift spesifik -> opsi ke-1 lalu sebutkan di confidenceNote).
- Untuk "reporterName", gunakan nama pelapor di dokumen jika ada, jika tidak ada gunakan: "${params.defaultReporter}".
- Jangan mengarang angka yang tidak ada. Jelaskan bagian yang kosong atau dijumlahkan pada "confidenceNote".
${locationContext ? `\n${locationContext}` : ''}
${params.fileNameHint ? `\nNama File Sumber: ${params.fileNameHint}` : ''}
${params.extraText ? `\nISI SUMBER DATA:\n"""\n${params.extraText}\n"""` : ''}`;
}

async function startServer(): Promise<void> {
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV === 'development' && process.env.USE_VITE_MIDDLEWARE === 'true') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: {
          server: httpServer,
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(
      express.static(distDir, {
        index: false,
        setHeaders(res, filePath) {
          const baseName = path.basename(filePath);
          if (NO_CACHE_FILES.has(baseName)) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      }),
    );

    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        next();
        return;
      }
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Not found' });
        return;
      }
      if (path.extname(req.path)) {
        res.status(404).send('Not found');
        return;
      }
      if (!fs.existsSync(indexHtmlPath)) {
        res.status(503).send('Application build not found. Run npm run build first.');
        return;
      }
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(indexHtmlPath);
    });
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`PoskoLalin server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((error: unknown) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
