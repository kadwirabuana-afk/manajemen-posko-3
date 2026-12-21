import {useCallback, useEffect, useMemo, useState} from 'react';
import {
  computeBantenFlightSnapshot,
  type BantenFlightSnapshot,
  type BantenFlightSyncPayload,
} from '../lib/bantenFlights';
import {
  subscribeBackgroundInterval,
  subscribeSyncedClockTick,
} from '../lib/backgroundTicker';

export interface UseBantenFlightsOptions {
  enabled?: boolean;
  intervalMs?: number;
  pollIntervalMs?: number;
  simulationOffsetMinutes?: number;
}

export function useBantenFlights(options: UseBantenFlightsOptions = {}): {
  flightSnapshot: BantenFlightSnapshot | null;
  flightSyncLoading: boolean;
  refreshFlights: (force?: boolean) => Promise<void>;
} {
  const {
    enabled = true,
    intervalMs = 4000,
    pollIntervalMs = 30000,
    simulationOffsetMinutes = 0,
  } = options;

  const [tick, setTick] = useState<number>(() => Date.now());
  const [syncPayload, setSyncPayload] = useState<BantenFlightSyncPayload | null>(null);
  const [flightSyncLoading, setFlightSyncLoading] = useState(false);

  const refreshFlights = useCallback(async (force = false) => {
    setFlightSyncLoading(true);
    try {
      const url = force ? '/api/banten-flights?force=1' : '/api/banten-flights';
      const resp = await fetch(url, {cache: 'no-store'});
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
    return subscribeSyncedClockTick(
      (timestampMs) => {
        setTick(timestampMs);
      },
      Math.max(2000, intervalMs)
    );
  }, [enabled, intervalMs]);

  useEffect(() => {
    if (!enabled) return;
    void refreshFlights(false);

    const unsubPoll = subscribeBackgroundInterval(() => {
      void refreshFlights(false);
    }, Math.max(20000, pollIntervalMs));

    const handleOnline = () => {
      void refreshFlights(false);
    };
    window.addEventListener('online', handleOnline);

    return () => {
      unsubPoll();
      window.removeEventListener('online', handleOnline);
    };
  }, [enabled, pollIntervalMs, refreshFlights]);

  const flightSnapshot = useMemo(() => {
    if (!enabled) return null;
    return computeBantenFlightSnapshot(
      new Date(tick),
      syncPayload,
      simulationOffsetMinutes
    );
  }, [enabled, tick, syncPayload, simulationOffsetMinutes]);

  return {
    flightSnapshot,
    flightSyncLoading,
    refreshFlights,
  };
}
