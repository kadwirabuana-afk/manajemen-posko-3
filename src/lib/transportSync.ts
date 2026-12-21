import {
  BANTEN_TRAIN_SCHEDULES,
  formatSecToHhMm,
  type RailwayScheduleSyncStatus,
  type TrainScheduleTrip,
} from './bantenRailway';
import {getAirportRailPredictions} from './bantenFreightRail';
import type {AsdpPredictionSnapshot} from './bantenAsdp';
import type {BantenFlightSnapshot} from './bantenFlights';

export interface IntermodalTrainConnection {
  trainNumber: string;
  directionLabel: string;
  timeHhMm: string;
  actionLabel: string;
  minutesAway: number;
  stationName: string;
}

export interface UnifiedTransportSyncSummary {
  allModesSynced: boolean;
  liveFeedCount: number;
  wibClockText: string;
  railwayLive: boolean;
  seaLive: boolean;
  airLive: boolean;
  isSyncingAny: boolean;
  tooltipText: string;
}

function getNextStopConnectionFromTrips(
  trips: TrainScheduleTrip[],
  stationCode: string,
  wibSecondsOfDay: number,
  stationDisplayName: string
): IntermodalTrainConnection | null {
  let best: IntermodalTrainConnection | null = null;
  let bestDeltaSec = Number.POSITIVE_INFINITY;

  for (const trip of trips) {
    const first = trip.stops[0];
    const last = trip.stops[trip.stops.length - 1];
    if (!first || !last) continue;

    let targetSec: number | null = null;
    let actionLabel = '';
    if (first.stationCode === stationCode) {
      targetSec = first.departureSec;
      actionLabel = `Berangkat ke ${trip.destinationName}`;
    } else if (last.stationCode === stationCode) {
      targetSec = last.arrivalSec;
      actionLabel = `Tiba dari ${trip.originName}`;
    } else {
      const mid = trip.stops.find((s) => s.stationCode === stationCode);
      if (mid) {
        targetSec = mid.departureSec;
        actionLabel = `Melintas (${trip.routeLabel})`;
      }
    }

    if (targetSec === null) continue;
    let deltaSec = targetSec - wibSecondsOfDay;
    if (deltaSec < -120) {
      deltaSec += 86400;
    }
    const clampedDelta = Math.max(0, deltaSec);
    if (clampedDelta < bestDeltaSec) {
      bestDeltaSec = clampedDelta;
      best = {
        trainNumber: trip.trainNumber,
        directionLabel: trip.routeLabel,
        timeHhMm: formatSecToHhMm(targetSec),
        actionLabel,
        minutesAway: Math.max(0, Math.round(clampedDelta / 60)),
        stationName: stationDisplayName,
      };
    }
  }

  return best;
}

/**
 * Finds the nearest KA Lokal Merak arrival/departure at Stasiun Merak (MER)
 * to keep ASDP ferry arrivals & departures synchronized with onward rail connections.
 */
export function getNextMerakIntermodalTrain(
  wibSecondsOfDay: number
): IntermodalTrainConnection | null {
  const lokalMerakTrips = BANTEN_TRAIN_SCHEDULES.filter(
    (t) => t.serviceType === 'LOKAL_MERAK'
  );
  return getNextStopConnectionFromTrips(
    lokalMerakTrips,
    'MER',
    wibSecondsOfDay,
    'Stasiun Merak (MER)'
  );
}

/**
 * Finds the nearest KA Bandara Soekarno-Hatta (SHIA) train
 * synchronized with CGK flight arrival/departure waves at current WIB time.
 */
export function getNextAirportRailConnection(
  wibSecondsOfDay: number
): IntermodalTrainConnection | null {
  const activeAirportTrains = getAirportRailPredictions(wibSecondsOfDay);
  if (activeAirportTrains.length === 0) return null;

  const sorted = [...activeAirportTrains].sort(
    (a, b) => a.nextStationEtaSec - b.nextStationEtaSec
  );
  const nearest = sorted[0];
  const etaSec = Math.max(0, Math.round(nearest.nextStationEtaSec));
  const targetClockSec = (wibSecondsOfDay + etaSec) % 86400;

  return {
    trainNumber: nearest.trainNumber,
    directionLabel: nearest.routeLabel,
    timeHhMm: formatSecToHhMm(targetClockSec),
    actionLabel: `${nearest.directionLabel} · Menuju ${nearest.nextStationName}`,
    minutesAway: Math.max(0, Math.round(etaSec / 60)),
    stationName: nearest.nextStationName,
  };
}

export function buildUnifiedTransportSyncSummary(params: {
  syncStatus: RailwayScheduleSyncStatus;
  asdpSnapshot: AsdpPredictionSnapshot | null;
  asdpSyncLoading?: boolean;
  flightSnapshot: BantenFlightSnapshot | null;
  flightSyncLoading?: boolean;
}): UnifiedTransportSyncSummary {
  const {
    syncStatus,
    asdpSnapshot,
    asdpSyncLoading = false,
    flightSnapshot,
    flightSyncLoading = false,
  } = params;

  const railwayLive = syncStatus.sourceMode === 'live_api';
  const seaLive = asdpSnapshot?.aisMode === 'LIVE_AIS';
  const airLive = flightSnapshot?.sourceMode === 'opensky_live';
  const liveFeedCount = Number(railwayLive) + Number(seaLive) + Number(airLive);
  const wibClockText =
    asdpSnapshot?.wibTimeText ||
    flightSnapshot?.wibTimeText ||
    syncStatus.lastCheckedAt ||
    'WIB';
  const isSyncingAny = Boolean(
    syncStatus.isSyncing || asdpSyncLoading || flightSyncLoading
  );

  const railLabel = railwayLive ? 'KAI Live' : 'Gapeka WIB';
  const seaLabel = seaLive ? 'AIS Live' : 'Jadwal ASDP WIB';
  const airLabel = airLive ? 'OpenSky Live' : 'Jadwal CGK/PCB/BTO WIB';

  return {
    allModesSynced: Boolean(asdpSnapshot || flightSnapshot || syncStatus.lastCheckedIso),
    liveFeedCount,
    wibClockText,
    railwayLive,
    seaLive,
    airLive,
    isSyncingAny,
    tooltipText: `Sinkron 3 Moda (${wibClockText}) · Kereta: ${railLabel} · Laut: ${seaLabel} · Udara: ${airLabel}`,
  };
}
