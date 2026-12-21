import React, {useMemo, useState} from 'react';
import {
  AlertTriangle,
  Bell,
  ChevronUp,
  Flame,
  MoonStar,
  Package,
  Plane,
  Radio,
  Ship,
  TrainFront,
  Waves,
  X,
} from 'lucide-react';
import {
  type AdminBroadcast,
  type Posko,
  type PoskoChatMessage,
} from '../types/posko';
import {
  formatTrafficMinutes,
  type BantenTrafficSnapshot,
  type TomTomTrafficIncident,
} from '../lib/bantenTraffic';
import {type ComputedPrayerSchedule} from '../lib/prayerSchedule';
import {
  formatDistanceKmOrMeters,
  formatEtaText,
  type RailwayPredictionSnapshot,
} from '../lib/bantenRailway';
import {type AsdpPredictionSnapshot} from '../lib/bantenAsdp';
import {type VesselLayerFilter} from '../lib/bantenAis';
import {CGK_RUNWAY_CENTER, type BantenFlightSnapshot} from '../lib/bantenFlights';
import type {BantenTsunamiSnapshot} from '../lib/bantenTsunami';
import {extractOfficerFireReports, type BantenFireHotspotSnapshot} from '../lib/bantenFire';
import type {MapFocusEntityKind} from './PoskoMap';

export interface HighlightFocusTarget {
  lat: number;
  lng: number;
  zoom?: number;
  label: string;
  targetKind?: MapFocusEntityKind;
  targetId?: string;
  focusNonce?: number;
}

interface HighlightTickerItem {
  id: string;
  kind:
    | 'prayer-arrived'
    | 'notif-red'
    | 'notif-amber'
    | 'notif-info'
    | 'map-red'
    | 'map-yellow'
    | 'prayer-next'
    | 'train-alert'
    | 'freight-alert'
    | 'tsunami-alert'
    | 'fire-alert'
    | 'hotspot-alert'
    | 'train-live'
    | 'freight-live'
    | 'asdp-live'
    | 'flight-live'
    | 'airport-alert';
  badge: string;
  title: string;
  meta: string;
  focusTarget?: HighlightFocusTarget;
  onAction?: () => void;
}

interface RunningHighlightTickerProps {
  poskos: Posko[];
  poskoChats?: PoskoChatMessage[];
  bantenTraffic: BantenTrafficSnapshot;
  tomTomIncidents?: TomTomTrafficIncident[];
  broadcasts?: AdminBroadcast[];
  unreadBroadcastIds?: Set<string>;
  prayerSchedule: ComputedPrayerSchedule;
  activePrayerBanner?: {
    prayerName: string;
    time: string;
    locationLabel: string;
  } | null;
  railwaySnapshot?: RailwayPredictionSnapshot | null;
  railwayLayerEnabled?: boolean;
  freightLayerEnabled?: boolean;
  asdpSnapshot?: AsdpPredictionSnapshot | null;
  asdpLayerEnabled?: boolean;
  vesselFilter?: VesselLayerFilter;
  flightSnapshot?: BantenFlightSnapshot | null;
  flightLayerEnabled?: boolean;
  tsunamiSnapshot?: BantenTsunamiSnapshot | null;
  tsunamiLayerEnabled?: boolean;
  fireSnapshot?: BantenFireHotspotSnapshot | null;
  fireLayerEnabled?: boolean;
  onOpenTsunamiModal?: () => void;
  onOpenFireModal?: () => void;
  onDismissPrayerBanner?: () => void;
  onFocusMap?: (target: HighlightFocusTarget) => void;
  onOpenPrayerSchedule?: () => void;
  onSelectBroadcast?: (broadcast: AdminBroadcast) => void;
  compact?: boolean;
}

function truncateText(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1)}…`;
}

function RunningHighlightTickerInner({
  poskos,
  poskoChats = [],
  bantenTraffic,
  tomTomIncidents = [],
  broadcasts = [],
  unreadBroadcastIds,
  prayerSchedule,
  activePrayerBanner = null,
  railwaySnapshot = null,
  railwayLayerEnabled = true,
  freightLayerEnabled = true,
  asdpSnapshot = null,
  asdpLayerEnabled = true,
  vesselFilter = 'ALL',
  flightSnapshot = null,
  flightLayerEnabled = true,
  tsunamiSnapshot = null,
  tsunamiLayerEnabled = true,
  fireSnapshot = null,
  fireLayerEnabled = true,
  onOpenTsunamiModal,
  onOpenFireModal,
  onDismissPrayerBanner,
  onFocusMap,
  onOpenPrayerSchedule,
  onSelectBroadcast,
  compact = false,
}: RunningHighlightTickerProps) {
  const [collapsed, setCollapsed] = useState(false);

  const {items, redCount, yellowCount, notifCount} = useMemo(() => {
    const built: HighlightTickerItem[] = [];
    let reds = 0;
    let yellows = 0;
    let notifs = 0;

    // 00. BMKG InaTEWS Tsunami Warning / Banten Relevant Earthquakes
    if (tsunamiLayerEnabled && tsunamiSnapshot) {
      const isTsunamiWarn =
        tsunamiSnapshot.warningLevel === 'AWAS' ||
        tsunamiSnapshot.warningLevel === 'SIAGA' ||
        tsunamiSnapshot.warningLevel === 'WASPADA';
      const leadQuake =
        tsunamiSnapshot.bantenRelevantQuakes[0] ||
        (tsunamiSnapshot.latestAutoGempa &&
        (tsunamiSnapshot.latestAutoGempa.isBantenRelevant ||
          tsunamiSnapshot.latestAutoGempa.isTsunamiPotential)
          ? tsunamiSnapshot.latestAutoGempa
          : null);

      if (isTsunamiWarn || (leadQuake && leadQuake.magnitude >= 4.0)) {
        if (isTsunamiWarn) {
          reds += 1;
        } else {
          yellows += 1;
        }
        notifs += 1;
        built.push({
          id: `tsunami-ticker-${leadQuake?.id || tsunamiSnapshot.warningLevel}`,
          kind: 'tsunami-alert',
          badge: isTsunamiWarn
            ? `TSUNAMI · ${tsunamiSnapshot.warningLevel}`
            : `BMKG M ${leadQuake ? leadQuake.magnitude.toFixed(1) : 'GEMPA'}`,
          title: leadQuake
            ? truncateText(leadQuake.wilayah, 44)
            : truncateText(tsunamiSnapshot.warningHeadline, 44),
          meta: leadQuake
            ? `${leadQuake.depthLabel} · ±${leadQuake.distanceToNearestBantenKm} km dari ${leadQuake.nearestBantenLandmark}`
            : tsunamiSnapshot.warningDetail,
          focusTarget: leadQuake
            ? {
                lat: leadQuake.lat,
                lng: leadQuake.lng,
                zoom: 9,
                label: `Gempa BMKG M ${leadQuake.magnitude.toFixed(1)} · ${leadQuake.wilayah}`,
                targetKind: 'tsunami_quake',
                targetId: leadQuake.id,
              }
            : undefined,
          onAction: onOpenTsunamiModal,
        });
      }
    }

    // 00B. Geotagged Officer Fire Reports & NASA FIRMS Satellite Hotspots
    if (fireLayerEnabled) {
      const fireReports = extractOfficerFireReports(poskoChats, poskos);
      for (const rep of fireReports.slice(0, 4)) {
        reds += 1;
        notifs += 1;
        built.push({
          id: `fire-rep-ticker-${rep.id}`,
          kind: 'fire-alert',
          badge: `KEBAKARAN · ${rep.poskoCode}`,
          title: `${rep.categoryLabel} · ${truncateText(rep.corridorName, 32)}`,
          meta: `Damkar ${rep.nearestDamkar.name} (${rep.nearestDamkar.phone})`,
          focusTarget: {
            lat: rep.lat,
            lng: rep.lng,
            zoom: 15,
            label: `${rep.categoryLabel} · ${rep.corridorName}`,
            targetKind: 'fire_report',
            targetId: rep.id,
          },
          onAction: onOpenFireModal,
        });
      }

      if (fireSnapshot && fireSnapshot.hotspots.length > 0) {
        for (const hs of fireSnapshot.hotspots.slice(0, 4)) {
          yellows += 1;
          notifs += 1;
          built.push({
            id: `hotspot-ticker-${hs.id}`,
            kind: 'hotspot-alert',
            badge: `HOTSPOT ${Math.round(hs.brightnessK)}K`,
            title: truncateText(hs.corridorName, 38),
            meta: `${hs.satellite} (±${hs.distanceToCorridorKm} km) · ${hs.acquiredAtWib}`,
            focusTarget: {
              lat: hs.lat,
              lng: hs.lng,
              zoom: 14,
              label: `Hotspot ${hs.satellite} (${hs.brightnessK.toFixed(1)}K)`,
              targetKind: 'fire_hotspot',
              targetId: hs.id,
            },
            onAction: onOpenFireModal,
          });
        }
      }
    }

    // 0A. Real-time Train & Freight PJL Approaching Alerts + Officer Freight Field Reports
    if (railwayLayerEnabled && railwaySnapshot) {
      for (const al of railwaySnapshot.activeAlerts) {
        const isFreight = Boolean(al.isFreight || al.isFieldReport);
        if (isFreight && !freightLayerEnabled) continue;
        reds += 1;
        notifs += 1;
        built.push({
          id: `pjl-alert-${al.id}`,
          kind: isFreight ? 'freight-alert' : 'train-alert',
          badge: isFreight
            ? `🚧 ${al.isFieldReport ? 'LAPORAN KA BARANG' : 'PJL KA BARANG'} · ${al.trainNumber}`
            : `⚠️ PJL · ${al.trainNumber}`,
          title: `Mendekati ${al.pjlName}`,
          meta: al.isFieldReport
            ? al.roadQueueEstimate?.summaryText || `Laporan Posko (${al.reporterLabel || 'Petugas'})`
            : `${formatDistanceKmOrMeters(al.distanceMeters)} · ETA ${formatEtaText(al.etaSeconds)}${
                al.roadQueueEstimate ? ` · Dampak ${al.roadQueueEstimate.severity}` : ''
              }`,
          focusTarget: {
            lat: al.pjlLat,
            lng: al.pjlLng,
            zoom: 15,
            label: `${al.trainNumber} → ${al.pjlName}`,
            targetKind: al.isFieldReport ? 'freight_report' : 'pjl',
            targetId: al.isFieldReport ? al.tripId : al.pjlId,
          },
        });
      }

      if (freightLayerEnabled && railwaySnapshot.freightFieldReports) {
        for (const rep of railwaySnapshot.freightFieldReports.slice(0, 4)) {
          if (built.some((b) => b.focusTarget?.targetKind === 'freight_report' && b.focusTarget?.targetId === rep.id)) {
            continue;
          }
          yellows += 1;
          notifs += 1;
          built.push({
            id: `freight-rep-${rep.id}`,
            kind: 'freight-alert',
            badge: `${rep.cargoCategory === 'Langsir / Khusus' ? 'LANGSIR' : 'KA BARANG'} · ${rep.trainCode}`,
            title: `${rep.pjlName} (${rep.directionText})`,
            meta: `${rep.queueImpact.summaryText} · ${rep.senderLabel}`,
            focusTarget: {
              lat: rep.lat,
              lng: rep.lng,
              zoom: 15,
              label: `${rep.trainCode} · ${rep.pjlName}`,
              targetKind: 'freight_report',
              targetId: rep.id,
            },
          });
        }
      }
    }

    // 1. Live Prayer Arrival Alert (Highest Visibility)
    if (activePrayerBanner) {
      notifs += 1;
      built.push({
        id: `prayer-arrived-banner-${activePrayerBanner.prayerName}`,
        kind: 'prayer-arrived',
        badge: 'WAKTU SHOLAT',
        title: `Telah masuk waktu Sholat ${activePrayerBanner.prayerName} (${activePrayerBanner.time} ${prayerSchedule.timeZoneLabel})`,
        meta: activePrayerBanner.locationLabel,
        onAction: onOpenPrayerSchedule,
      });
    } else if (prayerSchedule.arrivedPrayer) {
      notifs += 1;
      built.push({
        id: `prayer-arrived-${prayerSchedule.arrivedPrayer.dedupKey}`,
        kind: 'prayer-arrived',
        badge: 'WAKTU SHOLAT',
        title: `Telah masuk waktu Sholat ${prayerSchedule.arrivedPrayer.name} (${prayerSchedule.arrivedPrayer.time} ${prayerSchedule.timeZoneLabel})`,
        meta: prayerSchedule.location.label,
        onAction: onOpenPrayerSchedule,
      });
    }

    // 2. Map Posko Icons Marked RED (Macet / Kejadian Darurat) & YELLOW (Padat)
    const latestChatByPosko = new Map<string, PoskoChatMessage>();
    for (const chat of poskoChats) {
      const prev = latestChatByPosko.get(chat.poskoId);
      const prevMs = prev?.createdAt?.toMillis?.() ?? 0;
      const curMs = chat.createdAt?.toMillis?.() ?? 0;
      if (!prev || curMs >= prevMs) {
        latestChatByPosko.set(chat.poskoId, chat);
      }
    }

    const poskoById = new Map<string, Posko>();
    for (const p of poskos) {
      poskoById.set(p.id, p);
    }

    latestChatByPosko.forEach((chat, poskoId) => {
      const posko = poskoById.get(poskoId);
      if (!posko) return;

      if (chat.condition === 'Macet' || chat.condition === 'Kejadian Darurat') {
        reds += 1;
        built.push({
          id: `posko-red-${posko.id}`,
          kind: 'map-red',
          badge: `${posko.code} · ${chat.condition.toUpperCase()}`,
          title: posko.name,
          meta: chat.message
            ? truncateText(chat.message, 52)
            : chat.templateLabel || 'Pantauan petugas posko',
          focusTarget: {
            lat: posko.lat,
            lng: posko.lng,
            zoom: 14,
            label: posko.name,
            targetKind: 'posko',
            targetId: posko.id,
          },
        });
      } else if (chat.condition === 'Padat' || chat.condition === 'Kereta Lewat') {
        yellows += 1;
        built.push({
          id: `posko-yellow-${posko.id}`,
          kind: 'map-yellow',
          badge: `${posko.code} · ${chat.condition === 'Kereta Lewat' ? 'KERETA LEWAT' : 'PADAT'}`,
          title: posko.name,
          meta: chat.message
            ? truncateText(chat.message, 52)
            : chat.templateLabel ||
              (chat.condition === 'Kereta Lewat' ? 'Kereta api melintas POS PJL' : 'Arus ramai padat'),
          focusTarget: {
            lat: posko.lat,
            lng: posko.lng,
            zoom: 14,
            label: posko.name,
            targetKind: 'posko',
            targetId: posko.id,
          },
        });
      }
    });

    // 3. Map Corridors Marked RED (Macet) & YELLOW (Padat)
    for (const corridor of bantenTraffic.corridors) {
      if (corridor.level === 'Macet') {
        reds += 1;
        built.push({
          id: `corridor-red-${corridor.id}`,
          kind: 'map-red',
          badge: 'MACET',
          title: corridor.name,
          meta: `+${corridor.delayMinutes} mnt · ${formatTrafficMinutes(corridor.durationSeconds)}`,
          focusTarget: {
            lat: corridor.focus.lat,
            lng: corridor.focus.lng,
            zoom: 13,
            label: corridor.name,
            targetKind: 'corridor',
            targetId: corridor.id,
          },
        });
      } else if (corridor.level === 'Padat') {
        yellows += 1;
        built.push({
          id: `corridor-yellow-${corridor.id}`,
          kind: 'map-yellow',
          badge: 'PADAT',
          title: corridor.name,
          meta: `+${corridor.delayMinutes} mnt · ${formatTrafficMinutes(corridor.durationSeconds)}`,
          focusTarget: {
            lat: corridor.focus.lat,
            lng: corridor.focus.lng,
            zoom: 13,
            label: corridor.name,
            targetKind: 'corridor',
            targetId: corridor.id,
          },
        });
      }
    }

    // 4. TomTom Map Incidents Marked RED (magnitude >= 3) & YELLOW (magnitude < 3)
    for (const inc of tomTomIncidents) {
      const isSevere = inc.magnitudeOfDelay >= 3;
      if (isSevere) {
        reds += 1;
      } else {
        yellows += 1;
      }
      built.push({
        id: `inc-${inc.id}`,
        kind: isSevere ? 'map-red' : 'map-yellow',
        badge: isSevere ? 'INSIDEN BERAT' : 'GANGGUAN LALIN',
        title: truncateText(inc.title, 48),
        meta:
          inc.delayMinutes > 0
            ? `+${inc.delayMinutes} mnt${inc.from ? ` · ${truncateText(inc.from, 28)}` : ''}`
            : inc.from || 'Pantauan peta langsung',
        focusTarget: {
          lat: inc.lat,
          lng: inc.lng,
          zoom: 14,
          label: inc.title,
          targetKind: 'incident',
          targetId: inc.id,
        },
      });
    }

    // 5. Admin Notifications / Instruksi Siaga (prioritize unread, then recent 5)
    const sortedBroadcasts = [...broadcasts].sort((a, b) => {
      const aUnread = unreadBroadcastIds?.has(a.id) ? 1 : 0;
      const bUnread = unreadBroadcastIds?.has(b.id) ? 1 : 0;
      if (aUnread !== bUnread) return bUnread - aUnread;
      return (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0);
    });

    for (const b of sortedBroadcasts.slice(0, 6)) {
      notifs += 1;
      const isUnread = unreadBroadcastIds?.has(b.id);
      const kind: HighlightTickerItem['kind'] =
        b.priority === 'Siaga'
          ? 'notif-red'
          : b.priority === 'Penting'
            ? 'notif-amber'
            : 'notif-info';
      built.push({
        id: `broadcast-${b.id}`,
        kind,
        badge: `${isUnread ? 'BARU · ' : ''}${b.priority.toUpperCase()}`,
        title: truncateText(b.title, 48),
        meta: truncateText(b.message, 58),
        onAction: onSelectBroadcast ? () => onSelectBroadcast(b) : undefined,
      });
    }

    // 5B. Active Trains (KRL Tanah Abang–Rangkasbitung, KA Lokal Merak Rangkasbitung–Merak, Tangerang–Bandara Soetta, & KA Barang)
    if (railwayLayerEnabled && railwaySnapshot && railwaySnapshot.activeTrains.length > 0) {
      const visibleTrains = railwaySnapshot.activeTrains.filter(
        (t) => !t.isFreight || freightLayerEnabled
      );
      const sortedTrains = [...visibleTrains].sort((a, b) => {
        if (Boolean(a.isFreight) !== Boolean(b.isFreight)) {
          return a.isFreight ? -1 : 1;
        }
        const aPriority =
          a.serviceType === 'LOKAL_MERAK' || a.serviceType === 'KA_BANDARA';
        const bPriority =
          b.serviceType === 'LOKAL_MERAK' || b.serviceType === 'KA_BANDARA';
        if (aPriority !== bPriority) {
          return aPriority ? -1 : 1;
        }
        if (a.status !== b.status) {
          return a.status === 'IN_TRANSIT' ? -1 : 1;
        }
        return a.nextStationEtaSec - b.nextStationEtaSec;
      });
      for (const train of sortedTrains.slice(0, 12)) {
        const isFreight = Boolean(train.isFreight);
        const isShunting = train.serviceType === 'LANGSIR_KHUSUS';
        const isBandara = train.serviceType === 'KA_BANDARA';
        const isLokalMerak = train.serviceType === 'LOKAL_MERAK';
        const isKrl = train.serviceType === 'KRL_COMMUTER';
        const badgePrefix = isShunting
          ? 'KHUSUS · LANGSIR'
          : isFreight
            ? `KA BARANG${train.simulationTag ? ' (SIM)' : ''}`
            : isBandara
              ? 'KA BANDARA'
              : isLokalMerak
                ? 'KA LOKAL MERAK'
                : isKrl
                  ? 'KRL'
                  : 'KA';
        const tickerTitle = isLokalMerak && train.merakDirection
          ? train.merakDirection === 'MRK_TO_RK'
            ? 'Merak → Rangkasbitung'
            : 'Rangkasbitung → Merak'
          : `${train.originName} → ${train.destinationName}`;
        built.push({
          id: `train-live-${train.tripId}`,
          kind: isFreight ? 'freight-live' : 'train-live',
          badge: `${badgePrefix} · ${train.trainNumber}`,
          title: tickerTitle,
          meta:
            train.waitingForCrossing && train.crossingStatusText
              ? `${train.crossingStatusText}${
                  train.crossingOpponentNumber
                    ? ` · ${train.trainNumber} vs ${train.crossingOpponentNumber}${
                        train.crossingOpponentDirectionLabel
                          ? ` (${train.crossingOpponentDirectionLabel})`
                          : ''
                      }`
                    : ''
                }${train.holdStationId ? ` [${train.holdStationId}]` : ''}`
              : train.status === 'AT_STATION'
                ? `Di ${train.currentStationName || train.nextStationName}`
                : `Menuju ${train.nextStationName} (ETA ${formatEtaText(train.nextStationEtaSec)})${
                    train.cargoCategory ? ` · ${train.cargoCategory}` : ''
                  }`,
          focusTarget: {
            lat: train.lat,
            lng: train.lng,
            zoom: 13,
            label: `${train.trainNumber} (${train.trainName})`,
            targetKind: 'train',
            targetId: train.tripId,
          },
        });
      }
    }

    // 5C. ASDP Ferry Crossings (Merak - Bakauheni) & Banten AIS Sea Traffic
    if (asdpLayerEnabled && asdpSnapshot) {
      if (vesselFilter !== 'NON_ASDP_ONLY' && asdpSnapshot.vessels.length > 0) {
        const priorityRank = (status: string) =>
          status === 'BERLAYAR' ? 0 : status === 'SANDAR_MUAT' ? 1 : 2;
        const sortedVessels = [...asdpSnapshot.vessels].sort(
          (a, b) => priorityRank(a.status) - priorityRank(b.status)
        );
        for (const vessel of sortedVessels.slice(0, 8)) {
          if (vessel.status === 'BERLAYAR' || vessel.status === 'SANDAR_MUAT') {
            notifs += 1;
          }
          built.push({
            id: `asdp-live-${vessel.tripId}`,
            kind: 'asdp-live',
            badge: `${vessel.aisSynced ? 'AIS · ' : ''}${
              vessel.serviceType === 'EKSEKUTIF'
                ? 'ASDP EKS D6'
                : `ASDP REG D${vessel.dermagaNumber}`
            }`,
            title: `${vessel.vesselName} · ${vessel.statusLabel}`,
            meta:
              vessel.status === 'BERLAYAR'
                ? `${vessel.directionLabel} (${vessel.progressPercent}%) · ETA ${vessel.arrivalTime} WIB`
                : `${vessel.directionLabel} · ETD ${vessel.departureTime} / ETA ${vessel.arrivalTime} WIB`,
            focusTarget: {
              lat: vessel.lat,
              lng: vessel.lng,
              zoom: 13,
              label: `${vessel.vesselName} (${vessel.dermagaLabel})`,
              targetKind: 'asdp_vessel',
              targetId: vessel.tripId,
            },
          });
        }
      }

      if (vesselFilter !== 'ASDP_ONLY' && asdpSnapshot.nonAsdpVessels.length > 0) {
        const sortedSeaVessels = [...asdpSnapshot.nonAsdpVessels].sort(
          (a, b) => b.speedKnots - a.speedKnots
        );
        for (const vessel of sortedSeaVessels.slice(0, 5)) {
          built.push({
            id: `banten-sea-${vessel.id}`,
            kind: 'asdp-live',
            badge: `${vessel.source === 'live_ais' ? 'LIVE AIS · ' : 'LAUT · '}${
              vessel.alki1StatusLabel
                ? vessel.alki1StatusLabel.toUpperCase()
                : vessel.categoryLabel.toUpperCase()
            }`,
            title: `${vessel.vesselName} · ${vessel.corridorName}`,
            meta: `${vessel.speedKnots.toFixed(1)} kt · Haluan ${Math.round(vessel.headingDeg)}° · ${vessel.navStatusLabel}`,
            focusTarget: {
              lat: vessel.lat,
              lng: vessel.lng,
              zoom: 12,
              label: `${vessel.vesselName} (${vessel.categoryLabel})`,
              targetKind: 'banten_vessel',
              targetId: vessel.id,
            },
          });
        }
      }
    }

    // 5D. Airspace & Soekarno-Hatta (CGK) / Budiarto (BTO) Flights
    if (flightLayerEnabled && flightSnapshot) {
      const linkAlert = flightSnapshot.linkedTollCorridorAlert;
      if (linkAlert.level !== 'NORMAL') {
        if (linkAlert.level === 'TINGGI') {
          yellows += 1;
        }
        notifs += 1;
        built.push({
          id: `airport-wave-${linkAlert.level}`,
          kind: 'airport-alert',
          badge: `BANDARA CGK · ${linkAlert.level}`,
          title: `${linkAlert.tollName}`,
          meta: linkAlert.reason,
          focusTarget: {
            lat: CGK_RUNWAY_CENTER.lat,
            lng: CGK_RUNWAY_CENTER.lng,
            zoom: 12,
            label: 'Bandara Soekarno-Hatta (CGK)',
            targetKind: 'airport',
            targetId: 'CGK',
          },
        });
      }

      // Interleave CGK, PCB, and BTO so Pondok Cabe flights/helicopters always surface in ticker
      const prioritizedFlights = [
        ...flightSnapshot.activeFlights.filter((f) => f.airportTarget === 'PCB').slice(0, 3),
        ...flightSnapshot.activeFlights.filter((f) => f.airportTarget === 'CGK').slice(0, 5),
        ...flightSnapshot.activeFlights.filter((f) => f.airportTarget === 'BTO').slice(0, 2),
      ];

      for (const flight of prioritizedFlights) {
        const isPcb = flight.airportTarget === 'PCB';
        const isBto = flight.airportTarget === 'BTO';
        const isHeli = flight.aircraftCategory === 'HELICOPTER';
        const altFmt =
          flight.altitudeFt > 0 ? `${flight.altitudeFt.toLocaleString('id-ID')} ft` : 'Landas';
        const routeStr = flight.routeLabel || `${flight.airportCode} → ${flight.airportTarget}`;
        const badgePrefix =
          flight.phase === 'FINAL_APPROACH' || flight.phase === 'LANDED'
            ? 'BANDARA'
            : isHeli
              ? 'HELI'
              : 'UDARA';
        const landingAirportName = isPcb
          ? 'Pondok Cabe (PCB)'
          : isBto
            ? 'Budiarto Curug'
            : 'Soekarno-Hatta';

        built.push({
          id: `flight-live-${flight.id}`,
          kind: 'flight-live',
          badge: `${badgePrefix} · ${flight.flightNumber} ${routeStr}`,
          title:
            flight.phase === 'FINAL_APPROACH' || flight.phase === 'LANDED'
              ? `Mendarat di ${landingAirportName} (ETA ${flight.estimatedTimeWIB} WIB)`
              : `${flight.phaseLabel} · Ketinggian ${altFmt}`,
          meta: isPcb
            ? `${flight.airline} · PCB RWY ${flight.runway}`
            : isBto
              ? `${flight.airline} · RWY ${flight.runway}`
              : `${flight.terminal} · ${flight.speedKnots} kts`,
          focusTarget: {
            lat: flight.lat,
            lng: flight.lng,
            zoom: 12,
            label: `${flight.flightNumber} · ${routeStr}`,
            targetKind: 'flight',
            targetId: flight.id,
          },
        });
      }
    }

    // 6. Always include Upcoming Location-Based Jadwal Sholat Highlight
    built.push({
      id: `prayer-next-${prayerSchedule.nextPrayer.id}-${prayerSchedule.location.key}`,
      kind: 'prayer-next',
      badge: `SHOLAT · ${prayerSchedule.location.label.split('·')[0].trim().toUpperCase()}`,
      title: `${prayerSchedule.nextPrayer.name} ${prayerSchedule.nextPrayer.time} ${prayerSchedule.timeZoneLabel}`,
      meta: prayerSchedule.nextPrayer.countdownLabel,
      onAction: onOpenPrayerSchedule,
    });

    return {items: built, redCount: reds, yellowCount: yellows, notifCount: notifs};
  }, [
    activePrayerBanner,
    prayerSchedule,
    poskos,
    poskoChats,
    bantenTraffic.corridors,
    tomTomIncidents,
    broadcasts,
    unreadBroadcastIds,
    railwaySnapshot,
    railwayLayerEnabled,
    freightLayerEnabled,
    asdpSnapshot,
    asdpLayerEnabled,
    vesselFilter,
    flightSnapshot,
    flightLayerEnabled,
    tsunamiSnapshot,
    tsunamiLayerEnabled,
    fireSnapshot,
    fireLayerEnabled,
    onOpenTsunamiModal,
    onOpenFireModal,
    onOpenPrayerSchedule,
    onSelectBroadcast,
  ]);

  if (items.length === 0) return null;

  const hasUrgentRed =
    redCount > 0 ||
    items.some(
      (i) =>
        i.kind === 'notif-red' ||
        i.kind === 'train-alert' ||
        i.kind === 'freight-alert' ||
        i.kind === 'tsunami-alert' ||
        i.kind === 'fire-alert'
    );
  const hasPrayerNow = Boolean(activePrayerBanner || prayerSchedule.arrivedPrayer);
  const hasYellow = yellowCount > 0 || items.some((i) => i.kind === 'notif-amber');

  const barToneClass = hasPrayerNow
    ? 'bg-[#065F46]/92 border-emerald-400/55 text-white'
    : hasUrgentRed
      ? 'bg-[#991B1B]/92 border-red-400/50 text-white'
      : hasYellow
        ? 'bg-[#78350F]/92 border-amber-400/45 text-white'
        : 'bg-slate-900/86 dark:bg-stone-950/90 border-white/15 text-white';

  if (collapsed) {
    return (
      <div className="pointer-events-auto flex items-center justify-end px-2.5 pt-1 z-40 shrink-0">
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          className="px-2.5 py-0.5 rounded-full bg-slate-900/80 hover:bg-slate-900 text-white border border-white/25 backdrop-blur-md text-[10px] font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
        >
          <Radio className="w-3 h-3 text-amber-300" />
          <span>Running Highlight</span>
          {redCount > 0 && (
            <span className="inline-flex items-center gap-0.5 text-red-300">
              <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
              {redCount}
            </span>
          )}
          {yellowCount > 0 && (
            <span className="inline-flex items-center gap-0.5 text-amber-200">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-300" />
              {yellowCount}
            </span>
          )}
        </button>
      </div>
    );
  }

  return (
    <div
      role="region"
      aria-label="Running Text Highlight Lalu Lintas, Kereta Api, Kapal ASDP, Notifikasi, dan Jadwal Sholat"
      className={`pointer-events-auto backdrop-blur-md border-b px-2.5 sm:px-3 ${
        compact ? 'py-1.5' : 'py-1'
      } flex items-center gap-2 z-40 shrink-0 ${barToneClass}`}
    >
      {/* Left Compact Status Counter Pill */}
      <div className="inline-flex items-center gap-1.5 bg-black/30 border border-white/20 rounded-full px-2 py-0.5 text-[10px] font-extrabold tracking-wide whitespace-nowrap shrink-0">
        {hasUrgentRed ? (
          <AlertTriangle className="w-3 h-3 text-amber-300 banten-alert-blink shrink-0" />
        ) : hasPrayerNow ? (
          <MoonStar className="w-3 h-3 text-emerald-200 animate-pulse shrink-0" />
        ) : (
          <Radio className="w-3 h-3 text-amber-300 shrink-0" />
        )}
        <span className="hidden sm:inline">HIGHLIGHT</span>
        {redCount > 0 && (
          <span
            title={`${redCount} peringatan darurat / macet / PJL`}
            className="inline-flex items-center gap-0.5 px-1 rounded bg-red-500/85 text-white font-mono tabular-nums"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-white" />
            {redCount}
          </span>
        )}
        {yellowCount > 0 && (
          <span
            title={`${yellowCount} lokasi arus padat`}
            className="inline-flex items-center gap-0.5 px-1 rounded bg-amber-400 text-slate-950 font-mono tabular-nums"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-slate-950" />
            {yellowCount}
          </span>
        )}
        {notifCount > 0 && (
          <span
            title={`${notifCount} notifikasi aktif`}
            className="inline-flex items-center gap-0.5 text-sky-200 font-mono tabular-nums"
          >
            <Bell className="w-2.5 h-2.5" />
            {notifCount}
          </span>
        )}
      </div>

      {/* Continuous Marquee Track */}
      <div className="banten-marquee-wrap flex-1 min-w-0 overflow-hidden">
        <div className="banten-marquee-track items-center gap-8 text-[11px] font-semibold">
          {[0, 1].map((dupIdx) => (
            <div key={dupIdx} className="inline-flex items-center gap-5 shrink-0 pr-5">
              {items.map((item) => {
                const dotClass =
                  item.kind === 'map-red' ||
                  item.kind === 'notif-red' ||
                  item.kind === 'train-alert' ||
                  item.kind === 'freight-alert' ||
                  item.kind === 'tsunami-alert' ||
                  item.kind === 'fire-alert'
                    ? 'bg-red-500 ring-2 ring-red-300/60'
                    : item.kind === 'map-yellow' ||
                        item.kind === 'notif-amber' ||
                        item.kind === 'hotspot-alert'
                      ? 'bg-amber-400 ring-2 ring-amber-200/60'
                      : item.kind === 'prayer-arrived'
                        ? 'bg-emerald-300 ring-2 ring-emerald-200/70 animate-pulse'
                        : item.kind === 'prayer-next'
                          ? 'bg-emerald-400'
                          : item.kind === 'asdp-live'
                            ? 'bg-cyan-400'
                            : item.kind === 'flight-live'
                              ? 'bg-teal-300'
                              : item.kind === 'airport-alert'
                                ? 'bg-amber-300 ring-2 ring-amber-200/60'
                                : item.kind === 'freight-live'
                                  ? 'bg-amber-400'
                                  : item.kind === 'train-live'
                                    ? 'bg-yellow-300'
                                    : 'bg-sky-400';

                const badgeClass =
                  item.kind === 'map-red' ||
                  item.kind === 'notif-red' ||
                  item.kind === 'train-alert' ||
                  item.kind === 'tsunami-alert' ||
                  item.kind === 'fire-alert'
                    ? 'bg-red-500/90 text-white border-yellow-200/75'
                    : item.kind === 'freight-alert'
                      ? 'bg-amber-600/95 text-white border-yellow-300/85'
                      : item.kind === 'map-yellow' ||
                          item.kind === 'notif-amber' ||
                          item.kind === 'airport-alert' ||
                          item.kind === 'hotspot-alert'
                        ? 'bg-amber-400 text-slate-950 border-amber-100/70'
                        : item.kind === 'prayer-arrived' || item.kind === 'prayer-next'
                          ? 'bg-emerald-500/90 text-white border-emerald-200/60'
                          : item.kind === 'asdp-live'
                            ? 'bg-cyan-600/85 text-white border-cyan-200/55'
                            : item.kind === 'flight-live'
                              ? 'bg-teal-700/85 text-white border-teal-200/60'
                              : item.kind === 'freight-live'
                                ? 'bg-amber-700/90 text-amber-100 border-amber-300/70'
                                : item.kind === 'train-live'
                                  ? 'bg-rose-700/85 text-amber-100 border-amber-300/55'
                                  : 'bg-sky-500/85 text-white border-sky-200/50';

                return (
                  <button
                    key={`${dupIdx}-${item.id}`}
                    type="button"
                    onClick={() => {
                      if (item.focusTarget && onFocusMap) {
                        onFocusMap({
                          ...item.focusTarget,
                          focusNonce: Date.now(),
                        });
                      } else if (item.onAction) {
                        item.onAction();
                      }
                    }}
                    className="inline-flex items-center gap-1.5 hover:underline text-white whitespace-nowrap cursor-pointer"
                  >
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${dotClass} ${
                        item.kind === 'train-alert' ||
                        item.kind === 'freight-alert' ||
                        item.kind === 'tsunami-alert' ||
                        item.kind === 'fire-alert'
                          ? 'banten-alert-blink'
                          : ''
                      }`}
                    />
                    <span
                      className={`px-1.5 py-0.2 rounded border text-[9px] font-extrabold uppercase tracking-wide inline-flex items-center gap-1 ${badgeClass}`}
                    >
                      {item.kind === 'tsunami-alert' && <Waves className="w-2.5 h-2.5 shrink-0" />}
                      {(item.kind === 'fire-alert' || item.kind === 'hotspot-alert') && (
                        <Flame className="w-2.5 h-2.5 shrink-0" />
                      )}
                      {(item.kind === 'freight-alert' || item.kind === 'freight-live') && (
                        <Package className="w-2.5 h-2.5 shrink-0" />
                      )}
                      {(item.kind === 'train-alert' || item.kind === 'train-live') && (
                        <TrainFront className="w-2.5 h-2.5 shrink-0" />
                      )}
                      {item.kind === 'asdp-live' && <Ship className="w-2.5 h-2.5 shrink-0" />}
                      {(item.kind === 'flight-live' || item.kind === 'airport-alert') && (
                        <Plane className="w-2.5 h-2.5 shrink-0" />
                      )}
                      <span>{item.badge}</span>
                    </span>
                    <span className="font-bold">{item.title}</span>
                    <span className="text-white/80 font-medium">· {item.meta}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Dismiss active prayer banner or collapse ticker */}
      <div className="flex items-center gap-1 shrink-0">
        {activePrayerBanner && onDismissPrayerBanner && (
          <button
            type="button"
            onClick={onDismissPrayerBanner}
            aria-label="Tutup pengingat sholat"
            title="Tutup pengingat masuk waktu sholat"
            className="p-0.5 text-emerald-100 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={() => setCollapsed(true)}
          aria-label="Sembunyikan running text highlight"
          title="Sembunyikan sementara"
          className="p-0.5 text-white/75 hover:text-white cursor-pointer"
        >
          <ChevronUp className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

export const RunningHighlightTicker = React.memo(RunningHighlightTickerInner);
