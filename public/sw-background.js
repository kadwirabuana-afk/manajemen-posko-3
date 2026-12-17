/* PoskoLalin Dishub Banten — Background Service Worker Module
 * Loaded via Workbox importScripts in both dev-sw.js and production sw.js.
 * Handles background Periodic Sync, One-Off Sync, Push notifications,
 * Prayer Time & Banten Weather/Wave monitoring, and Notification Click focus.
 */

const BG_STATE_CACHE = 'poskolalin-bg-state-v1';
const BG_AUDIO_CACHE = 'poskolalin-audio-cache-v3';
const BG_STATE_KEY = '/__poskolalin_bg_state__.json';
const BG_PERIODIC_TAG = 'poskolalin-bg-monitor';
const BG_SYNC_TAG = 'poskolalin-bg-sync';
const AUDIO_ASSETS = [
  '/audio/train-horn.mp3',
  '/audio/commuter-horn.mp3',
  '/audio/ship-horn.mp3?v=2',
  '/audio/car-horn.mp3',
  '/audio/aircraft-takeoff.mp3',
  '/audio/aircraft-landing.mp3',
  '/audio/helicopter-rotor.mp3',
  '/audio/adzan-reguler.mp3',
  '/audio/adzan-subuh.mp3',
];

async function precacheOfflineAudioAssets() {
  try {
    const cache = await caches.open(BG_AUDIO_CACHE);
    await Promise.allSettled(
      AUDIO_ASSETS.map(async (assetUrl) => {
        const existing = await cache.match(assetUrl);
        if (existing) return;
        const response = await fetch(assetUrl, {cache: 'no-cache'});
        if (response.ok) {
          await cache.put(assetUrl, response);
        }
      })
    );
  } catch {
    // Ignore cache errors in restricted browser contexts
  }
}

function getDefaultBgState() {
  return {
    prayerNotifEnabled: true,
    prayerLocationLabel: 'Kota Serang · Provinsi Banten',
    timeZoneLabel: 'WIB',
    dateStr: '',
    wajibEntries: [],
    notifiedKeys: [],
    lastWeatherAlertKeys: [],
    lastTsunamiEventKeys: [],
    lastFireAlertKeys: [],
    lastCheckedIso: null,
    updatedAt: null,
  };
}

async function readBgState() {
  try {
    const cache = await caches.open(BG_STATE_CACHE);
    const res = await cache.match(BG_STATE_KEY);
    if (!res) return getDefaultBgState();
    const parsed = await res.json();
    return {
      ...getDefaultBgState(),
      ...(parsed && typeof parsed === 'object' ? parsed : {}),
      wajibEntries: Array.isArray(parsed?.wajibEntries) ? parsed.wajibEntries : [],
      notifiedKeys: Array.isArray(parsed?.notifiedKeys) ? parsed.notifiedKeys.slice(-80) : [],
      lastWeatherAlertKeys: Array.isArray(parsed?.lastWeatherAlertKeys)
        ? parsed.lastWeatherAlertKeys.slice(-60)
        : [],
      lastTsunamiEventKeys: Array.isArray(parsed?.lastTsunamiEventKeys)
        ? parsed.lastTsunamiEventKeys.slice(-40)
        : [],
      lastFireAlertKeys: Array.isArray(parsed?.lastFireAlertKeys)
        ? parsed.lastFireAlertKeys.slice(-40)
        : [],
    };
  } catch {
    return getDefaultBgState();
  }
}

async function writeBgState(nextState) {
  try {
    const cache = await caches.open(BG_STATE_CACHE);
    const body = JSON.stringify({
      ...getDefaultBgState(),
      ...nextState,
      notifiedKeys: Array.isArray(nextState.notifiedKeys) ? nextState.notifiedKeys.slice(-80) : [],
      lastWeatherAlertKeys: Array.isArray(nextState.lastWeatherAlertKeys)
        ? nextState.lastWeatherAlertKeys.slice(-60)
        : [],
      lastTsunamiEventKeys: Array.isArray(nextState.lastTsunamiEventKeys)
        ? nextState.lastTsunamiEventKeys.slice(-40)
        : [],
      lastFireAlertKeys: Array.isArray(nextState.lastFireAlertKeys)
        ? nextState.lastFireAlertKeys.slice(-40)
        : [],
    });
    await cache.put(
      BG_STATE_KEY,
      new Response(body, {
        headers: {'Content-Type': 'application/json'},
      })
    );
  } catch {
    // Ignore cache storage quota failures
  }
}

function getJakartaNowParts() {
  const now = new Date();
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);
    const getVal = (type) => parts.find((p) => p.type === type)?.value || '';
    const year = getVal('year');
    const month = getVal('month');
    const day = getVal('day');
    const hour = Number(getVal('hour') || '0') % 24;
    const minute = Number(getVal('minute') || '0');
    return {
      dateStr: `${year}-${month}-${day}`,
      hour,
      minute,
      nowMinutes: hour * 60 + minute,
    };
  } catch {
    const wib = new Date(now.getTime() + 7 * 60 * 60 * 1000);
    const hour = wib.getUTCHours();
    const minute = wib.getUTCMinutes();
    return {
      dateStr: wib.toISOString().slice(0, 10),
      hour,
      minute,
      nowMinutes: hour * 60 + minute,
    };
  }
}

async function showOsNotification(title, options = {}) {
  try {
    if (!self.registration || typeof self.registration.showNotification !== 'function') {
      return false;
    }
    if (typeof Notification !== 'undefined' && Notification.permission !== 'granted') {
      return false;
    }
    await self.registration.showNotification(title, {
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      vibrate: [180, 90, 180],
      renotify: false,
      ...options,
    });
    return true;
  } catch {
    return false;
  }
}

async function hasVisibleAppClient() {
  try {
    const allClients = await self.clients.matchAll({
      type: 'window',
      includeUncontrolled: true,
    });
    return allClients.some((client) => client.visibilityState === 'visible');
  } catch {
    return false;
  }
}

async function fetchJsonWithTimeout(url, timeoutMs = 6000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {
      signal: ctrl.signal,
      cache: 'no-store',
    });
    if (!resp.ok) return null;
    return await resp.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function runBackgroundMonitoringCheck(options = {}) {
  const state = await readBgState();
  const wibNow = getJakartaNowParts();
  let stateChanged = false;
  const visibleClientOpen = await hasVisibleAppClient();

  // 1) Check synced Prayer Schedule if no visible window is already handling foreground alerts
  if (
    state.prayerNotifEnabled &&
    !visibleClientOpen &&
    state.dateStr === wibNow.dateStr &&
    Array.isArray(state.wajibEntries) &&
    state.wajibEntries.length > 0
  ) {
    for (const entry of state.wajibEntries) {
      if (!entry || typeof entry.minutesFromMidnight !== 'number') continue;
      const diff = wibNow.nowMinutes - entry.minutesFromMidnight;
      if (diff >= 0 && diff <= 2) {
        const dedupKey = `${state.dateStr}:${entry.id}:${state.prayerLocationLabel}`;
        if (!state.notifiedKeys.includes(dedupKey)) {
          const shown = await showOsNotification(
            `Waktu Sholat ${entry.name} · ${entry.time} ${state.timeZoneLabel || 'WIB'}`,
            {
              body: `Telah masuk waktu Sholat ${entry.name} untuk wilayah ${state.prayerLocationLabel}.`,
              tag: `prayer-${entry.id}-${state.dateStr}`,
              data: {kind: 'prayer', prayerId: entry.id, url: '/'},
            }
          );
          if (shown) {
            state.notifiedKeys.push(dedupKey);
            stateChanged = true;
          }
        }
      }
    }
  }

  // 2) Refresh Banten weather & marine wave hazard status in background
  const weatherData = await fetchJsonWithTimeout('/api/banten-weather', 7000);
  if (weatherData && Array.isArray(weatherData.alerts)) {
    const severeOrHighWaveAlerts = weatherData.alerts.filter(
      (a) =>
        a &&
        (a.severity === 'ekstrem' ||
          a.severity === 'tinggi' ||
          a.kind === 'HIGH_WAVE' ||
          a.kind === 'HEAVY_RAIN')
    );
    const hourBucket = `${wibNow.dateStr}T${String(wibNow.hour).padStart(2, '0')}`;
    const newAlerts = [];
    for (const alert of severeOrHighWaveAlerts) {
      const key = `${hourBucket}:${alert.id}`;
      if (!state.lastWeatherAlertKeys.includes(key)) {
        state.lastWeatherAlertKeys.push(key);
        newAlerts.push(alert);
        stateChanged = true;
      }
    }

    if (newAlerts.length > 0 && (!visibleClientOpen || options.forceWeatherNotif)) {
      const top = newAlerts[0];
      const extraCount = newAlerts.length > 1 ? ` (+${newAlerts.length - 1} peringatan lainnya)` : '';
      const alertSummary = top.headline
        ? `${top.headline}: ${top.detail || ''}`
        : `${top.title || 'Peringatan'}: ${top.message || ''}`;
      await showOsNotification(`Peringatan Cuaca / Gelombang Banten — Dishub Banten`, {
        body: `${alertSummary}${extraCount}`,
        tag: `banten-weather-${hourBucket}`,
        renotify: true,
        requireInteraction: true,
        data: {kind: 'weather', alertId: top.id, url: '/'},
      });
    }
  }

  // 3) Check BMKG InaTEWS Tsunami & Earthquake Early Warning for Selat Sunda / Banten
  const tsunamiData = await fetchJsonWithTimeout('/api/banten-tsunami', 6000);
  if (tsunamiData && Array.isArray(tsunamiData.bantenRelevantQuakes)) {
    const isTsunamiThreat =
      tsunamiData.warningLevel === 'AWAS' ||
      tsunamiData.warningLevel === 'SIAGA' ||
      tsunamiData.warningLevel === 'WASPADA';
    const topQuake = tsunamiData.bantenRelevantQuakes[0] || tsunamiData.latestAutoGempa;
    if (
      topQuake &&
      (isTsunamiThreat || (topQuake.isBantenRelevant && Number(topQuake.magnitude || 0) >= 5.0))
    ) {
      const quakeKey = `${tsunamiData.warningLevel}:${topQuake.eventKey || topQuake.id}`;
      if (!state.lastTsunamiEventKeys.includes(quakeKey)) {
        state.lastTsunamiEventKeys.push(quakeKey);
        stateChanged = true;
        if (!visibleClientOpen || isTsunamiThreat) {
          await showOsNotification(
            isTsunamiThreat
              ? `DARURAT TSUNAMI (${tsunamiData.warningLevel}) — BMKG InaTEWS`
              : `Gempa Terkini Sekitar Banten (M ${Number(topQuake.magnitude || 0).toFixed(1)})`,
            {
              body: `${tsunamiData.warningHeadline || topQuake.wilayah} · ${topQuake.potensi || ''}`,
              tag: `banten-tsunami-${topQuake.eventKey || wibNow.dateStr}`,
              renotify: true,
              requireInteraction: true,
              vibrate: [350, 120, 350, 120, 500],
              data: {kind: 'tsunami', url: '/'},
            }
          );
        }
      }
    }
  }

  // 4) Check Banten Satellite Hotspots & Extreme Fire Danger
  const fireData = await fetchJsonWithTimeout('/api/banten-fire-hotspots', 6000);
  if (fireData && typeof fireData === 'object') {
    const hotspots = Array.isArray(fireData.hotspots) ? fireData.hotspots : [];
    const hourBucket = `${wibNow.dateStr}T${String(wibNow.hour).padStart(2, '0')}`;
    if (hotspots.length > 0) {
      const topSpot = hotspots[0];
      const fireKey = `hotspot:${hourBucket}:${topSpot.id}`;
      if (!state.lastFireAlertKeys.includes(fireKey)) {
        state.lastFireAlertKeys.push(fireKey);
        stateChanged = true;
        if (!visibleClientOpen) {
          await showOsNotification(`Peringatan Titik Panas (Hotspot) — Dishub Banten`, {
            body:
              fireData.alertHeadline ||
              `Terdeteksi ${hotspots.length} titik panas dekat ${topSpot.corridorName}.`,
            tag: `banten-fire-hotspot-${hourBucket}`,
            renotify: true,
            requireInteraction: true,
            vibrate: [260, 100, 260, 100, 260],
            data: {kind: 'fire', url: '/'},
          });
        }
      }
    } else if (fireData.highestRiskLevel === 'EKSTREM' && fireData.alertHeadline) {
      const fireKey = `extreme:${hourBucket}`;
      if (!state.lastFireAlertKeys.includes(fireKey)) {
        state.lastFireAlertKeys.push(fireKey);
        stateChanged = true;
        if (!visibleClientOpen) {
          await showOsNotification(`Waspada Bahaya Kebakaran EKSTREM — Banten`, {
            body: fireData.alertHeadline,
            tag: `banten-fire-extreme-${hourBucket}`,
            renotify: true,
            requireInteraction: true,
            data: {kind: 'fire', url: '/'},
          });
        }
      }
    }
  }

  // 5) Warm Banten flight radar snapshot cache quietly
  await fetchJsonWithTimeout('/api/banten-flights', 4500);

  state.lastCheckedIso = new Date().toISOString();
  stateChanged = true;
  if (stateChanged) {
    await writeBgState(state);
  }

  return {
    ok: true,
    lastCheckedIso: state.lastCheckedIso,
    weatherAlertsChecked: Array.isArray(weatherData?.alerts) ? weatherData.alerts.length : 0,
    tsunamiWarningLevel: tsunamiData?.warningLevel || 'AMAN',
  };
}

self.addEventListener('install', (event) => {
  event.waitUntil(precacheOfflineAudioAssets());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(precacheOfflineAudioAssets());
});

self.addEventListener('periodicsync', (event) => {
  if (event.tag === BG_PERIODIC_TAG) {
    event.waitUntil(runBackgroundMonitoringCheck());
  }
});

self.addEventListener('sync', (event) => {
  if (event.tag === BG_SYNC_TAG) {
    event.waitUntil(runBackgroundMonitoringCheck());
  }
});

self.addEventListener('push', (event) => {
  let payload = {
    title: 'PoskoLalin Dishub Provinsi Banten',
    body: 'Pembaruan situasi lalu lintas, penyeberangan ASDP, atau cuaca wilayah Banten.',
    tag: 'poskolalin-push',
    data: {url: '/'},
  };

  if (event.data) {
    try {
      const json = event.data.json();
      payload = {
        ...payload,
        ...(json && typeof json === 'object' ? json : {}),
      };
    } catch {
      try {
        const text = event.data.text();
        if (text) payload.body = text;
      } catch {
        // Ignore invalid push payload
      }
    }
  }

  event.waitUntil(
    showOsNotification(payload.title, {
      body: payload.body,
      tag: payload.tag || 'poskolalin-push',
      data: payload.data || {url: '/'},
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  const notifData = (event.notification && event.notification.data) || {};
  const targetUrl = typeof notifData.url === 'string' ? notifData.url : '/';
  event.notification.close();

  event.waitUntil(
    (async () => {
      const clientList = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });

      for (const client of clientList) {
        if ('focus' in client) {
          await client.focus();
          client.postMessage({
            type: 'POSKOLALIN_NOTIFICATION_CLICKED',
            data: notifData,
          });
          return;
        }
      }

      if (self.clients.openWindow) {
        const opened = await self.clients.openWindow(targetUrl);
        if (opened) {
          opened.postMessage({
            type: 'POSKOLALIN_NOTIFICATION_CLICKED',
            data: notifData,
          });
        }
      }
    })()
  );
});

self.addEventListener('message', (event) => {
  const msg = event.data;
  if (!msg || typeof msg !== 'object') return;

  const reply = (payload) => {
    if (event.ports && event.ports[0]) {
      event.ports[0].postMessage(payload);
    } else if (event.source && typeof event.source.postMessage === 'function') {
      event.source.postMessage(payload);
    }
  };

  if (msg.type === 'PING_BG_SW') {
    event.waitUntil(
      (async () => {
        const state = await readBgState();
        reply({
          type: 'BG_SW_STATUS',
          active: true,
          lastCheckedIso: state.lastCheckedIso,
          updatedAt: state.updatedAt,
        });
      })()
    );
    return;
  }

  if (msg.type === 'SYNC_BG_STATE' && msg.payload && typeof msg.payload === 'object') {
    event.waitUntil(
      (async () => {
        const current = await readBgState();
        const incoming = msg.payload;
        const mergedNotified = Array.from(
          new Set([
            ...(Array.isArray(current.notifiedKeys) ? current.notifiedKeys : []),
            ...(Array.isArray(incoming.notifiedKeys) ? incoming.notifiedKeys : []),
          ])
        ).slice(-80);

        const nextState = {
          ...current,
          ...incoming,
          notifiedKeys: mergedNotified,
          updatedAt: new Date().toISOString(),
        };
        await writeBgState(nextState);
        reply({type: 'SYNC_BG_STATE_ACK', ok: true, updatedAt: nextState.updatedAt});
      })()
    );
    return;
  }

  if (msg.type === 'SHOW_BG_NOTIFICATION' && msg.payload) {
    const {title, options} = msg.payload;
    event.waitUntil(
      (async () => {
        const ok = await showOsNotification(
          title || 'PoskoLalin Dishub Banten',
          options || {}
        );
        reply({type: 'SHOW_BG_NOTIFICATION_ACK', ok});
      })()
    );
    return;
  }

  if (msg.type === 'RUN_BG_CHECK_NOW') {
    event.waitUntil(
      (async () => {
        const result = await runBackgroundMonitoringCheck({
          forceWeatherNotif: Boolean(msg.forceWeatherNotif),
        });
        reply({type: 'RUN_BG_CHECK_ACK', ...result});
      })()
    );
  }
});
