import {useCallback, useEffect, useRef, useState} from 'react';
import {
  BANTEN_TRAIN_SCHEDULES,
  OFFICIAL_RAILWAY_SOURCES,
  computeBantenRailwaySnapshot,
  type FreightSimScenario,
  type RailwayPointOverrideMap,
  type RailwayPredictionSnapshot,
  type RailwayScheduleSyncStatus,
  type TrainScheduleTrip,
} from '../lib/bantenRailway';
import {enrichRailwaySnapshotWithTangerangAndFreight} from '../lib/bantenFreightRail';
import {
  subscribeBackgroundInterval,
  subscribeSyncedClockTick,
} from '../lib/backgroundTicker';
import type {Posko, PoskoChatMessage} from '../types/posko';

const DEFAULT_TICK_MS = 4000;
const SCHEDULE_SYNC_INTERVAL_MS = 15 * 60 * 1000;

const DEFAULT_SYNC_STATUS: RailwayScheduleSyncStatus = {
  sourceMode: 'gapeka_verified',
  scheduleVersion: 'Gapeka 2025/2026 (KRL THB–RK & KA Lokal RK–MER + TNG–SHIA)',
  lastCheckedAt: 'Gapeka Aktif',
  lastCheckedIso: '',
  nextSyncSec: 900,
  statusNote: 'Pemantauan jadwal resmi KAI Commuter, KA Bandara & Simulasi KA Barang aktif.',
  krlCount: BANTEN_TRAIN_SCHEDULES.filter((t) => t.serviceType === 'KRL_COMMUTER').length,
  lokalMerakCount: BANTEN_TRAIN_SCHEDULES.filter((t) => t.serviceType === 'LOKAL_MERAK').length,
  officialLinks: OFFICIAL_RAILWAY_SOURCES,
};

export interface BantenRailwayHookState extends RailwayPredictionSnapshot {
  syncStatus: RailwayScheduleSyncStatus;
  refreshOfficialSchedules: (force?: boolean) => Promise<void>;
}

export function useBantenRailway(options?: {
  enabled?: boolean;
  intervalMs?: number;
  simulationOffsetMinutes?: number;
  pointOverrides?: RailwayPointOverrideMap;
  freightLayerEnabled?: boolean;
  freightSimEnabled?: boolean;
  freightSimScenario?: FreightSimScenario;
  poskoChats?: PoskoChatMessage[];
  poskos?: Posko[];
}): BantenRailwayHookState {
  const enabled = options?.enabled ?? true;
  const intervalMs = Math.max(2000, options?.intervalMs ?? DEFAULT_TICK_MS);
  const simulationOffsetMinutes = options?.simulationOffsetMinutes ?? 0;
  const pointOverrides = options?.pointOverrides;
  const freightLayerEnabled = options?.freightLayerEnabled ?? true;
  const freightSimEnabled = options?.freightSimEnabled ?? true;
  const freightSimScenario = options?.freightSimScenario ?? 'ALL_SIM';
  const poskoChats = options?.poskoChats;
  const poskos = options?.poskos;

  const [syncedTrips, setSyncedTrips] = useState<TrainScheduleTrip[] | null>(null);
  const [syncStatus, setSyncStatus] = useState<RailwayScheduleSyncStatus>(DEFAULT_SYNC_STATUS);

  const offsetRef = useRef(simulationOffsetMinutes);
  offsetRef.current = simulationOffsetMinutes;
  const overridesRef = useRef(pointOverrides);
  overridesRef.current = pointOverrides;
  const syncedTripsRef = useRef(syncedTrips);
  syncedTripsRef.current = syncedTrips;
  const freightLayerRef = useRef(freightLayerEnabled);
  freightLayerRef.current = freightLayerEnabled;
  const freightSimRef = useRef(freightSimEnabled);
  freightSimRef.current = freightSimEnabled;
  const freightScenarioRef = useRef(freightSimScenario);
  freightScenarioRef.current = freightSimScenario;
  const poskoChatsRef = useRef(poskoChats);
  poskoChatsRef.current = poskoChats;
  const poskosRef = useRef(poskos);
  poskosRef.current = poskos;

  const buildFullSnapshot = useCallback((nowDate: Date = new Date()) => {
    const base = computeBantenRailwaySnapshot(
      nowDate,
      offsetRef.current,
      overridesRef.current,
      syncedTripsRef.current
    );
    return enrichRailwaySnapshotWithTangerangAndFreight(base, {
      freightLayerEnabled: freightLayerRef.current,
      freightSimEnabled: freightSimRef.current,
      freightSimScenario: freightScenarioRef.current,
      pointOverrides: overridesRef.current,
      poskoChats: poskoChatsRef.current,
      poskos: poskosRef.current,
    });
  }, []);

  const [snapshot, setSnapshot] = useState<RailwayPredictionSnapshot>(() => buildFullSnapshot());

  const refreshOfficialSchedules = useCallback(async (force = false) => {
    setSyncStatus((prev) => ({...prev, isSyncing: true}));
    try {
      const res = await fetch(
        `/api/railway-schedule-sync${force ? '?force=1' : ''}`,
        {headers: {Accept: 'application/json'}}
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as RailwayScheduleSyncStatus & {
        liveTrips?: TrainScheduleTrip[] | null;
      };
      if (Array.isArray(data.liveTrips) && data.liveTrips.length > 0) {
        setSyncedTrips(data.liveTrips);
      }
      setSyncStatus({
        sourceMode: data.sourceMode === 'live_api' ? 'live_api' : 'gapeka_verified',
        scheduleVersion: data.scheduleVersion || DEFAULT_SYNC_STATUS.scheduleVersion,
        lastCheckedAt: data.lastCheckedAt || 'Baru saja',
        lastCheckedIso: data.lastCheckedIso || new Date().toISOString(),
        nextSyncSec: typeof data.nextSyncSec === 'number' ? data.nextSyncSec : 900,
        statusNote: data.statusNote || DEFAULT_SYNC_STATUS.statusNote,
        krlCount: typeof data.krlCount === 'number' ? data.krlCount : DEFAULT_SYNC_STATUS.krlCount,
        lokalMerakCount:
          typeof data.lokalMerakCount === 'number'
            ? data.lokalMerakCount
            : DEFAULT_SYNC_STATUS.lokalMerakCount,
        isSyncing: false,
        officialLinks:
          Array.isArray(data.officialLinks) && data.officialLinks.length > 0
            ? data.officialLinks
            : OFFICIAL_RAILWAY_SOURCES,
      });
    } catch {
      setSyncStatus((prev) => ({
        ...prev,
        isSyncing: false,
      }));
    }
  }, []);

  // Recompute immediately whenever overrides, freight toggles, chats, poskos, or syncedTrips change
  useEffect(() => {
    setSnapshot(buildFullSnapshot());
  }, [
    buildFullSnapshot,
    pointOverrides,
    syncedTrips,
    simulationOffsetMinutes,
    freightLayerEnabled,
    freightSimEnabled,
    freightSimScenario,
    poskoChats,
    poskos,
  ]);

  // Aligned live train position interpolation & PJL proximity detection (runs in background tabs too)
  useEffect(() => {
    const recomputeAt = (timestampMs: number) => {
      setSnapshot(buildFullSnapshot(new Date(timestampMs)));
    };
    recomputeAt(Date.now());
    if (!enabled) return;

    return subscribeSyncedClockTick(recomputeAt, intervalMs);
  }, [enabled, intervalMs, simulationOffsetMinutes, buildFullSnapshot]);

  // Periodic background check against official KAI Commuter schedule endpoint (15-min interval + online recovery)
  useEffect(() => {
    if (!enabled) return;
    void refreshOfficialSchedules(false);
    const unsubInterval = subscribeBackgroundInterval(() => {
      void refreshOfficialSchedules(false);
    }, SCHEDULE_SYNC_INTERVAL_MS);

    const handleOnline = () => {
      void refreshOfficialSchedules(false);
    };
    window.addEventListener('online', handleOnline);

    return () => {
      unsubInterval();
      window.removeEventListener('online', handleOnline);
    };
  }, [enabled, refreshOfficialSchedules]);

  return {
    ...snapshot,
    syncStatus,
    refreshOfficialSchedules,
  };
}
