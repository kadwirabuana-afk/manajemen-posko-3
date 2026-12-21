import {useEffect, useMemo, useState} from 'react';
import {
  computeBantenAsdpSnapshot,
  type AsdpPredictionSnapshot,
  type AsdpScheduleOverrideMap,
} from '../lib/bantenAsdp';
import {subscribeSyncedClockTick} from '../lib/backgroundTicker';
import {useBantenAis} from './useBantenAis';

export interface UseBantenAsdpOptions {
  enabled?: boolean;
  intervalMs?: number;
  simulationOffsetMinutes?: number;
  scheduleOverrides?: AsdpScheduleOverrideMap;
}

export interface BantenAsdpControllerState {
  asdpSnapshot: AsdpPredictionSnapshot | null;
  asdpSyncLoading: boolean;
  refreshAsdp: (force?: boolean) => Promise<void>;
}

export function useBantenAsdpController(
  options: UseBantenAsdpOptions = {}
): BantenAsdpControllerState {
  const {
    enabled = true,
    intervalMs = 4000,
    simulationOffsetMinutes = 0,
    scheduleOverrides,
  } = options;

  const [tick, setTick] = useState<number>(() => Date.now());
  const aisFeed = useBantenAis({enabled});

  useEffect(() => {
    if (!enabled) return;
    return subscribeSyncedClockTick(
      (timestampMs) => {
        setTick(timestampMs);
      },
      Math.max(2000, intervalMs)
    );
  }, [enabled, intervalMs]);

  const asdpSnapshot = useMemo(() => {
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

  return {
    asdpSnapshot,
    asdpSyncLoading: aisFeed.isRefreshing,
    refreshAsdp: aisFeed.refreshAis,
  };
}

export function useBantenAsdp(
  options: UseBantenAsdpOptions = {}
): AsdpPredictionSnapshot | null {
  return useBantenAsdpController(options).asdpSnapshot;
}
