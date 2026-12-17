import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  createFireHotspotSimulationSnapshot,
  type BantenFireHotspotSnapshot,
} from '../lib/bantenFire';
import {subscribeBackgroundInterval} from '../lib/backgroundTicker';

const POLL_INTERVAL_MS = 2 * 60 * 1000;
const SESSION_CACHE_KEY = 'poskolalin_banten_fire_v1';

function readCachedFire(): BantenFireHotspotSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as BantenFireHotspotSnapshot;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCachedFire(snapshot: BantenFireHotspotSnapshot): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota errors
  }
}

export function useBantenFire(enabled = true) {
  const [rawSnapshot, setRawSnapshot] = useState<BantenFireHotspotSnapshot | null>(() =>
    readCachedFire()
  );
  const [loading, setLoading] = useState(false);
  const [simulationActive, setSimulationActive] = useState(false);
  const inflightRef = useRef(false);

  const refreshFire = useCallback(async (force = false) => {
    if (inflightRef.current) return;
    inflightRef.current = true;
    setLoading(true);
    try {
      const res = await fetch(`/api/banten-fire-hotspots${force ? '?force=1' : ''}`, {
        cache: force ? 'no-store' : 'default',
      });
      if (res.ok) {
        const data = (await res.json()) as BantenFireHotspotSnapshot;
        if (data && typeof data === 'object') {
          setRawSnapshot(data);
          writeCachedFire(data);
        }
      }
    } catch {
      // Keep last cached snapshot quietly
    } finally {
      inflightRef.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    void refreshFire(false);
    return subscribeBackgroundInterval(() => {
      void refreshFire(false);
    }, POLL_INTERVAL_MS);
  }, [enabled, refreshFire]);

  const fireSnapshot = useMemo<BantenFireHotspotSnapshot | null>(() => {
    if (simulationActive) {
      return createFireHotspotSimulationSnapshot(rawSnapshot);
    }
    return rawSnapshot;
  }, [rawSnapshot, simulationActive]);

  return {
    fireSnapshot,
    fireLoading: loading,
    fireSimulationActive: simulationActive,
    setFireSimulationActive: setSimulationActive,
    refreshFire,
  };
}
