import type {ComputedPrayerSchedule} from './prayerSchedule';

export const BG_PERIODIC_SYNC_TAG = 'poskolalin-bg-monitor';
export const BG_ONE_OFF_SYNC_TAG = 'poskolalin-bg-sync';

export interface SwBackgroundPrayerEntry {
  id: string;
  name: string;
  time: string;
  minutesFromMidnight: number;
}

export interface SwBackgroundSyncedState {
  prayerNotifEnabled?: boolean;
  prayerLocationLabel?: string;
  timeZoneLabel?: string;
  dateStr?: string;
  wajibEntries?: SwBackgroundPrayerEntry[];
  notifiedKeys?: string[];
}

export interface SwNotificationPayload {
  title: string;
  body?: string;
  tag?: string;
  data?: Record<string, unknown>;
  silent?: boolean;
  renotify?: boolean;
  requireInteraction?: boolean;
  vibrate?: number[];
}

interface PeriodicSyncManagerLike {
  register: (tag: string, options?: {minInterval?: number}) => Promise<void>;
  getTags?: () => Promise<string[]>;
}

interface SyncManagerLike {
  register: (tag: string) => Promise<void>;
}

type ExtendedRegistration = ServiceWorkerRegistration & {
  periodicSync?: PeriodicSyncManagerLike;
  sync?: SyncManagerLike;
};

let activeRegistration: ExtendedRegistration | null = null;
let visibilityListenerRegistered = false;
let pendingStateToSync: SwBackgroundSyncedState | null = null;

async function getReadyRegistration(): Promise<ExtendedRegistration | null> {
  if (activeRegistration) return activeRegistration;
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    const ready = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500)),
    ]);
    if (ready) {
      activeRegistration = ready as ExtendedRegistration;
      return activeRegistration;
    }
  } catch {
    // Ignore when SW is unavailable
  }
  return null;
}

async function postMessageToSw(type: string, payload?: unknown): Promise<void> {
  const reg = await getReadyRegistration();
  const target =
    (typeof navigator !== 'undefined' && navigator.serviceWorker?.controller) ||
    reg?.active ||
    reg?.waiting ||
    reg?.installing;
  if (!target) return;
  try {
    target.postMessage({type, payload});
  } catch {
    // Ignore disconnected worker errors
  }
}

export async function registerBackgroundSyncCapabilities(
  reg?: ExtendedRegistration | null,
  options?: {includeOneOffSync?: boolean}
): Promise<{periodic: boolean; oneOff: boolean}> {
  const registration = reg ?? (await getReadyRegistration());
  if (!registration) return {periodic: false, oneOff: false};

  let periodic = false;
  let oneOff = false;

  if (registration.periodicSync) {
    try {
      let permissionGranted = true;
      if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
        try {
          const perm = await navigator.permissions.query({
            name: 'periodic-background-sync' as PermissionName,
          });
          permissionGranted = perm.state === 'granted';
        } catch {
          // Some browsers expose periodicSync without permissions.query support
        }
      }
      if (permissionGranted) {
        await registration.periodicSync.register(BG_PERIODIC_SYNC_TAG, {
          minInterval: 15 * 60 * 1000,
        });
        periodic = true;
      }
    } catch {
      // Periodic Background Sync requires installed PWA or engagement score
    }
  }

  if (options?.includeOneOffSync !== false && registration.sync) {
    try {
      await registration.sync.register(BG_ONE_OFF_SYNC_TAG);
      oneOff = true;
    } catch {
      // Ignore if one-off sync is restricted
    }
  }

  return {periodic, oneOff};
}

export function initBackgroundServiceWorker(registration: ServiceWorkerRegistration): void {
  activeRegistration = registration as ExtendedRegistration;

  if (pendingStateToSync) {
    void postMessageToSw('SYNC_BG_STATE', pendingStateToSync);
    pendingStateToSync = null;
  }

  void registerBackgroundSyncCapabilities(activeRegistration, {includeOneOffSync: false});

  if (typeof document !== 'undefined' && !visibilityListenerRegistered) {
    visibilityListenerRegistered = true;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        void registerBackgroundSyncCapabilities(undefined, {includeOneOffSync: true});
      } else {
        void postMessageToSw('PING_BG_SW');
      }
    });
  }
}

export async function syncPrayerScheduleToSw(
  schedule: ComputedPrayerSchedule,
  prayerNotifEnabled: boolean
): Promise<void> {
  const payload: SwBackgroundSyncedState = {
    prayerNotifEnabled,
    prayerLocationLabel: schedule.location.label,
    timeZoneLabel: schedule.timeZoneLabel,
    dateStr: schedule.dateStr,
    wajibEntries: schedule.wajibEntries.map((entry) => ({
      id: entry.id,
      name: entry.name,
      time: entry.time,
      minutesFromMidnight: entry.minutesFromMidnight,
    })),
  };

  pendingStateToSync = payload;
  await postMessageToSw('SYNC_BG_STATE', payload);
}

export async function requestBackgroundSyncNow(): Promise<void> {
  await registerBackgroundSyncCapabilities();
  await postMessageToSw('RUN_BG_CHECK_NOW', {forceWeatherNotif: false});
}

export async function showSwNotification({
  title,
  body,
  tag,
  data,
  silent,
  renotify,
  requireInteraction,
  vibrate,
}: SwNotificationPayload): Promise<boolean> {
  if (
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    Notification.permission !== 'granted'
  ) {
    return false;
  }

  const options: NotificationOptions & {renotify?: boolean; vibrate?: number[]} = {
    body,
    tag,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    silent: Boolean(silent),
    requireInteraction: Boolean(requireInteraction),
    ...(typeof renotify === 'boolean' ? {renotify} : {}),
    ...(Array.isArray(vibrate) && vibrate.length > 0 ? {vibrate} : {}),
    data: {url: '/', ...(data || {})},
  };

  const reg = await getReadyRegistration();
  if (reg && typeof reg.showNotification === 'function') {
    try {
      await reg.showNotification(title, options);
      return true;
    } catch {
      // Fallback below
    }
  }

  try {
    new Notification(title, options);
    return true;
  } catch {
    return false;
  }
}
