import {useCallback, useEffect, useMemo, useState} from 'react';
import {
  computeBantenFlightSnapshot,
  type BantenFlightSnapshot,
  type BantenFlightSyncPayload,
} from '../lib/bantenFlights';
import {subscribeBackgroundInterval} from '../lib/backgroundTicker';

export interface UseBantenFlightsOptions {
  enabled?: boolean;
  intervalMs?: number;
  pollIntervalMs?: number;
}

export function useBantenFlights(options: UseBantenFlightsOptions = {}): {
  flightSnapshot: BantenFlightSnapshot | null;
  flightSyncLoading: boolean;
  refreshFlights: (force?: boolean) => Promise<void>;
} {
  const {
    enabled = true,
    intervalMs = 5000,
    pollIntervalMs = 30000,
  } = options;

  const [tick, setTick] = useState<number>(() => Date.now());
  const [syncPayload, setSyncPayload] = useState<BantenFlightSyncPayload | null>(null);
  const [flightSyncLoading, setFlightSyncLoading] = useState(false);

  const refreshFlights = useCallback(async (force = false) => {
    setFlightSyncLoading(true);
    try {
      const url = force ? '/api/banten-flights?force=1' : '/api/banten-flights';
      const resp = await fetch(url);
      if (resp.ok) {
        const data = (await resp.json()) as BantenFlightSyncPayload;
        if (data && Array.isArray(data.liveAircraft)) {
          setSyncPayload(data);
        }
      }
    } catch {
      // Keep seamless schedule interpolation fallback
    } finally {
      setFlightSyncLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;

    const tickNow = () => {
      setTick(Date.now());
    };

    tickNow();
    return subscribeBackgroundInterval(tickNow, Math.max(3000, intervalMs));
  }, [enabled, intervalMs]);

  useEffect(() => {
    if (!enabled) return;
    void refreshFlights(false);

    return subscribeBackgroundInterval(() => {
      void refreshFlights(false);
    }, Math.max(20000, pollIntervalMs));
  }, [enabled, pollIntervalMs, refreshFlights]);

  const flightSnapshot = useMemo(() => {
    if (!enabled) return null;
    return computeBantenFlightSnapshot(new Date(tick), syncPayload);
  }, [enabled, tick, syncPayload]);

  return {
    flightSnapshot,
    flightSyncLoading,
    refreshFlights,
  };
}
