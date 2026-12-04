import React, {useMemo, useState} from 'react';
import {
  AlertTriangle,
  Bell,
  ChevronUp,
  MoonStar,
  Radio,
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

export interface HighlightFocusTarget {
  lat: number;
  lng: number;
  zoom?: number;
  label: string;
}

interface HighlightTickerItem {
  id: string;
  kind: 'prayer-arrived' | 'notif-red' | 'notif-amber' | 'notif-info' | 'map-red' | 'map-yellow' | 'prayer-next';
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

export function RunningHighlightTicker({
  poskos,
  poskoChats = [],
  bantenTraffic,
  tomTomIncidents = [],
  broadcasts = [],
  unreadBroadcastIds,
  prayerSchedule,
  activePrayerBanner = null,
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
          focusTarget: {lat: posko.lat, lng: posko.lng, zoom: 14, label: posko.name},
        });
      } else if (chat.condition === 'Padat') {
        yellows += 1;
        built.push({
          id: `posko-yellow-${posko.id}`,
          kind: 'map-yellow',
          badge: `${posko.code} · PADAT`,
          title: posko.name,
          meta: chat.message
            ? truncateText(chat.message, 52)
            : chat.templateLabel || 'Arus ramai padat',
          focusTarget: {lat: posko.lat, lng: posko.lng, zoom: 14, label: posko.name},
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
    onOpenPrayerSchedule,
    onSelectBroadcast,
  ]);

  if (items.length === 0) return null;

  const hasUrgentRed = redCount > 0 || items.some((i) => i.kind === 'notif-red');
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
      aria-label="Running Text Highlight Lalu Lintas, Notifikasi, dan Jadwal Sholat"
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
            title={`${redCount} lokasi macet atau darurat`}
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
                  item.kind === 'map-red' || item.kind === 'notif-red'
                    ? 'bg-red-500 ring-2 ring-red-300/60'
                    : item.kind === 'map-yellow' || item.kind === 'notif-amber'
                      ? 'bg-amber-400 ring-2 ring-amber-200/60'
                      : item.kind === 'prayer-arrived'
                        ? 'bg-emerald-300 ring-2 ring-emerald-200/70 animate-pulse'
                        : item.kind === 'prayer-next'
                          ? 'bg-emerald-400'
                          : 'bg-sky-400';

                const badgeClass =
                  item.kind === 'map-red' || item.kind === 'notif-red'
                    ? 'bg-red-500/90 text-white border-red-200/50'
                    : item.kind === 'map-yellow' || item.kind === 'notif-amber'
                      ? 'bg-amber-400 text-slate-950 border-amber-100/70'
                      : item.kind === 'prayer-arrived' || item.kind === 'prayer-next'
                        ? 'bg-emerald-500/90 text-white border-emerald-200/60'
                        : 'bg-sky-500/85 text-white border-sky-200/50';

                return (
                  <button
                    key={`${dupIdx}-${item.id}`}
                    type="button"
                    onClick={() => {
                      if (item.focusTarget && onFocusMap) {
                        onFocusMap(item.focusTarget);
                      } else if (item.onAction) {
                        item.onAction();
                      }
                    }}
                    className="inline-flex items-center gap-1.5 hover:underline text-white whitespace-nowrap cursor-pointer"
                  >
                    <span className={`w-2 h-2 rounded-full shrink-0 ${dotClass}`} />
                    <span
                      className={`px-1.5 py-0.2 rounded border text-[9px] font-extrabold uppercase tracking-wide ${badgeClass}`}
                    >
                      {item.badge}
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
