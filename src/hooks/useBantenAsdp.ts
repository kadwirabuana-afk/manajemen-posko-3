import {useEffect, useMemo, useState} from 'react';
import {
  computeBantenAsdpSnapshot,
  type AsdpPredictionSnapshot,
  type AsdpScheduleOverrideMap,
} from '../lib/bantenAsdp';
import {subscribeBackgroundInterval} from '../lib/backgroundTicker';
import {useBantenAis} from './useBantenAis';

export interface UseBantenAsdpOptions {
  enabled?: boolean;
  intervalMs?: number;
  simulationOffsetMinutes?: number;
  scheduleOverrides?: AsdpScheduleOverrideMap;
}

export function useBantenAsdp(
  options: UseBantenAsdpOptions = {}
): AsdpPredictionSnapshot | null {
  const {
    enabled = true,
    intervalMs = 5000,
    simulationOffsetMinutes = 0,
    scheduleOverrides,
  } = options;

  const [tick, setTick] = useState<number>(() => Date.now());
  const aisFeed = useBantenAis({enabled});

  useEffect(() => {
    if (!enabled) return;

    const tickNow = () => {
      setTick(Date.now());
    };

    tickNow();
    return subscribeBackgroundInterval(tickNow, Math.max(3000, intervalMs));
  }, [enabled, intervalMs]);

  return useMemo(() => {
    if (!enabled) return null;
    return computeBantenAsdpSnapshot(
      new Date(tick),
      simulationOffsetMinutes,
      scheduleOverrides,
      {
        apiKeyConfigured: aisFeed.apiKeyConfigured,
        connectionState: aisFeed.connectionState,
        sourceMode: aisFeed.sourceMode,
        statusLabel: aisFeed.statusLabel,
        lastMessageIso: aisFeed.lastMessageIso,
        errorNote: aisFeed.errorNote,
        recordsByMmsi: aisFeed.recordsByMmsi,
      }
    );
  }, [
    enabled,
    tick,
    simulationOffsetMinutes,
    scheduleOverrides,
    aisFeed.apiKeyConfigured,
    aisFeed.connectionState,
    aisFeed.sourceMode,
    aisFeed.statusLabel,
    aisFeed.lastMessageIso,
    aisFeed.errorNote,
    aisFeed.recordsByMmsi,
    aisFeed.revision,
  ]);
}

