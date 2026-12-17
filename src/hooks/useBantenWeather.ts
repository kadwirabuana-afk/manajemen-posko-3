import {useCallback, useEffect, useRef, useState} from 'react';
import {
  buildOpenMeteoForecastUrl,
  buildOpenMeteoMarineUrl,
  buildWeatherHazardAlerts,
  formatWeatherWibClock,
  parseOpenMeteoLandResponse,
  parseOpenMeteoMarineResponse,
  type BantenWeatherSnapshot,
} from '../lib/bantenWeather';
import {subscribeBackgroundInterval} from '../lib/backgroundTicker';

const POLL_INTERVAL_MS = 10 * 60 * 1000;
const SESSION_CACHE_KEY = 'poskolalin_banten_weather_v1';

function readCachedWeather(): BantenWeatherSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as BantenWeatherSnapshot;
    if (!parsed || !Array.isArray(parsed.regions)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCachedWeather(snapshot: BantenWeatherSnapshot): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore quota errors
  }
}

async function fetchDirectOpenMeteoFallback(): Promise<BantenWeatherSnapshot | null> {
  const [landRes, marineRes] = await Promise.allSettled([
    fetch(buildOpenMeteoForecastUrl()),
    fetch(buildOpenMeteoMarineUrl()),
  ]);

  let regions: ReturnType<typeof parseOpenMeteoLandResponse> = [];
  if (landRes.status === 'fulfilled' && landRes.value.ok) {
    const json = await landRes.value.json();
    regions = parseOpenMeteoLandResponse(json);
  }

  let marineZones: ReturnType<typeof parseOpenMeteoMarineResponse> = [];
  if (marineRes.status === 'fulfilled' && marineRes.value.ok) {
    const json = await marineRes.value.json();
    marineZones = parseOpenMeteoMarineResponse(json);
  }

  if (regions.length === 0 && marineZones.length === 0) return null;

  const now = new Date();
  return {
    status: regions.length > 0 && marineZones.length > 0 ? 'ok' : 'partial',
    sourceSummary: 'Open-Meteo Weather & Marine (Langsung)',
    openMeteoActive: true,
    bmkgActiveCount: 0,
    fetchedAtIso: now.toISOString(),
    fetchedAtWib: formatWeatherWibClock(now),
    regions,
    marineZones,
    alerts: buildWeatherHazardAlerts(regions, marineZones),
  };
}

export function useBantenWeather(enabled = true) {
  const [weatherSnapshot, setWeatherSnapshot] = useState<BantenWeatherSnapshot | null>(() =>
    readCachedWeather()
  );
  const [loading, setLoading] = useState(false);
  const inflightRef = useRef(false);

  const refreshWeather = useCallback(async (force = false) => {
    if (inflightRef.current) return;
    inflightRef.current = true;
    setLoading(true);
    try {
      let resolved: BantenWeatherSnapshot | null = null;
      try {
        const res = await fetch(`/api/banten-weather${force ? '?force=1' : ''}`, {
          cache: force ? 'no-store' : 'default',
        });
        if (res.ok) {
          const data = (await res.json()) as BantenWeatherSnapshot;
          if (data && (data.regions.length > 0 || data.marineZones.length > 0)) {
            resolved = data;
          }
        }
      } catch {
        // Fallback below
      }

      if (!resolved) {
        resolved = await fetchDirectOpenMeteoFallback();
      }

      if (resolved) {
        setWeatherSnapshot(resolved);
        writeCachedWeather(resolved);
      }
    } finally {
      inflightRef.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    void refreshWeather(false);
    return subscribeBackgroundInterval(() => {
      void refreshWeather(false);
    }, POLL_INTERVAL_MS);
  }, [enabled, refreshWeather]);

  return {
    weatherSnapshot,
    weatherLoading: loading,
    refreshWeather,
  };
}
