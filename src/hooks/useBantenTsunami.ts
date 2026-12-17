import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  createTsunamiTestSimulationSnapshot,
  type BantenTsunamiSnapshot,
} from '../lib/bantenTsunami';
import {subscribeBackgroundInterval} from '../lib/backgroundTicker';

const POLL_INTERVAL_MS = 90 * 1000;
const SESSION_CACHE_KEY = 'poskolalin_banten_tsunami_v1';

function readCachedTsunami(): BantenTsunamiSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as BantenTsunamiSnapshot;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCachedTsunami(snapshot: BantenTsunamiSnapshot): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota errors
  }
}

export function useBantenTsunami(enabled = true) {
  const [rawSnapshot, setRawSnapshot] = useState<BantenTsunamiSnapshot | null>(() =>
    readCachedTsunami()
  );
  const [loading, setLoading] = useState(false);
  const [simulationActive, setSimulationActive] = useState(false);
  const inflightRef = useRef(false);

  const refreshTsunami = useCallback(async (force = false) => {
    if (inflightRef.current) return;
    inflightRef.current = true;
    setLoading(true);
    try {
      const res = await fetch(`/api/banten-tsunami${force ? '?force=1' : ''}`, {
        cache: force ? 'no-store' : 'default',
      });
      if (res.ok) {
        const data = (await res.json()) as BantenTsunamiSnapshot;
        if (data && typeof data === 'object') {
          setRawSnapshot(data);
          writeCachedTsunami(data);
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
    void refreshTsunami(false);
    return subscribeBackgroundInterval(() => {
      void refreshTsunami(false);
    }, POLL_INTERVAL_MS);
  }, [enabled, refreshTsunami]);

  const tsunamiSnapshot = useMemo<BantenTsunamiSnapshot | null>(() => {
    if (simulationActive) {
      return createTsunamiTestSimulationSnapshot(rawSnapshot);
    }
    return rawSnapshot;
  }, [rawSnapshot, simulationActive]);

  return {
    tsunamiSnapshot,
    tsunamiLoading: loading,
    tsunamiSimulationActive: simulationActive,
    setTsunamiSimulationActive: setSimulationActive,
    refreshTsunami,
  };
}
