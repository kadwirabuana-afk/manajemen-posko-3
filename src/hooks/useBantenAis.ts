import {useCallback, useEffect, useRef, useState} from 'react';
import {
  OPENWATERS_BANTEN_BBOX_ARRAY,
  OPENWATERS_BANTEN_BBOX_PARAM,
  OPENWATERS_REST_VESSELS_URL,
  OPENWATERS_WS_URL,
  getOpenWatersApiKey,
  parseOpenWatersStreamFrame,
  parseOpenWatersVesselsGeoJson,
  type AisConnectionState,
  type AisDataSourceMode,
  type AisLiveVesselRecord,
  type BantenAisApiSyncPayload,
} from '../lib/bantenAis';
import {subscribeBackgroundInterval} from '../lib/backgroundTicker';

export interface BantenAisFeedState {
  apiKeyConfigured: boolean;
  connectionState: AisConnectionState;
  sourceMode: AisDataSourceMode;
  statusLabel: string;
  lastMessageIso: string | null;
  errorNote: string | null;
  recordsByMmsi: Map<string, AisLiveVesselRecord>;
  revision: number;
  isRefreshing: boolean;
  refreshAis: (force?: boolean) => Promise<void>;
}

const AIS_STALE_TTL_MS = 12 * 60 * 1000;
const REST_POLL_INTERVAL_MS = 45 * 1000;
const FLUSH_THROTTLE_MS = 5000;
const MAX_AIS_RECORDS = 400;

/**
 * Modular Hybrid Open Waters AIS Hook:
 * 1. Fetches live GeoJSON snapshots via CORS-safe `/api/banten-ais` (backed by `https://ais.openwaters.io/v1/vessels`, works both anonymously and with `VITE_OPENWATERS_API_KEY`).
 * 2. Simultaneously subscribes to `wss://ais.openwaters.io/v1/stream` for real-time Banten bounding-box pushes when WebSocket is reachable.
 * 3. Falls back seamlessly without error to ASDP schedule + Banten waters simulation when offline or when no live targets are received.
 */
export function useBantenAis(options: {enabled?: boolean} = {}): BantenAisFeedState {
  const {enabled = true} = options;
  const apiKey = getOpenWatersApiKey();
  const apiKeyConfigured = apiKey.length > 0;

  const recordsRef = useRef<Map<string, AisLiveVesselRecord>>(new Map());
  const manualRefreshRef = useRef<((force?: boolean) => Promise<void>) | null>(null);
  const [revision, setRevision] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [connectionState, setConnectionState] = useState<AisConnectionState>(() =>
    enabled ? 'connecting' : 'fallback'
  );
  const [lastMessageIso, setLastMessageIso] = useState<string | null>(null);
  const [errorNote, setErrorNote] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') {
      manualRefreshRef.current = null;
      setConnectionState('fallback');
      setErrorNote(null);
      setIsRefreshing(false);
      return;
    }

    let disposed = false;
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let flushTimer: number | null = null;
    let restFailed = false;
    let attempt = 0;
    let pendingFlush = false;
    let latestWsIso: string | null = null;
    let hasWsConnected = false;

    const commitFlush = () => {
      if (disposed || !pendingFlush) return;
      pendingFlush = false;
      if (hasWsConnected) {
        setConnectionState((prev) => (prev === 'connected' ? prev : 'connected'));
        setErrorNote((prev) => (prev === null ? prev : null));
      }
      if (latestWsIso) {
        setLastMessageIso(latestWsIso);
      }
      setRevision((r) => r + 1);
    };

    const scheduleFlush = () => {
      pendingFlush = true;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }
      if (flushTimer !== null) return;
      flushTimer = window.setTimeout(() => {
        flushTimer = null;
        commitFlush();
      }, FLUSH_THROTTLE_MS);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && pendingFlush) {
        commitFlush();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const fetchDirectOpenWaters = async (): Promise<AisLiveVesselRecord[]> => {
      const ctrl = new AbortController();
      const timeoutId = window.setTimeout(() => ctrl.abort(), 10_000);
      try {
        const directUrl = `${OPENWATERS_REST_VESSELS_URL}?bbox=${encodeURIComponent(OPENWATERS_BANTEN_BBOX_PARAM)}`;
        const headers: Record<string, string> = {
          Accept: 'application/geo+json, application/json',
        };
        if (apiKeyConfigured) {
          headers.Authorization = `Bearer ${apiKey}`;
        }
        const directResp = await fetch(directUrl, {
          cache: 'no-store',
          signal: ctrl.signal,
          headers,
        });
        if (!directResp.ok) return [];
        const rawJson = (await directResp.json()) as Record<string, unknown>;
        const tempMap = new Map<string, AisLiveVesselRecord>();
        return parseOpenWatersVesselsGeoJson(rawJson, tempMap, Date.now());
      } catch {
        return [];
      } finally {
        window.clearTimeout(timeoutId);
      }
    };

    const fetchRestSnapshot = async (force = false) => {
      if (disposed) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setConnectionState('fallback');
        setErrorNote('Perangkat offline — otomatis memakai Simulasi Jadwal & Perairan Banten.');
        return;
      }

      if (force) setIsRefreshing(true);
      let serverFallbackNote: string | null = null;
      try {
        const resp = await fetch(force ? '/api/banten-ais?force=1' : '/api/banten-ais', {
          cache: 'no-store',
          headers: {Accept: 'application/json'},
        });
        if (resp.ok) {
          const payload = (await resp.json()) as BantenAisApiSyncPayload;
          if (disposed) return;
          const nowMs = Date.now();
          if (
            payload.sourceMode === 'live_ais' &&
            Array.isArray(payload.vessels) &&
            payload.vessels.length > 0
          ) {
            restFailed = false;
            for (const rec of payload.vessels) {
              recordsRef.current.set(rec.mmsi, {
                ...rec,
                lastUpdatedMs: nowMs,
              });
            }
            setConnectionState('connected');
            setLastMessageIso(payload.fetchedAtIso || new Date(nowMs).toISOString());
            setErrorNote(null);
            setRevision((r) => r + 1);
            return;
          }
          serverFallbackNote = payload.note || null;
        }
      } catch {
        // Proceed to direct CORS-enabled Open Waters AIS fallback below
      } finally {
        if (force && !disposed) setIsRefreshing(false);
      }

      if (disposed) return;
      // Fallback langsung dari browser ke Open Waters AIS (mendukung CORS *) saat /api/banten-ais gagal/rate-limit/statis
      const directVessels = await fetchDirectOpenWaters();
      if (disposed) return;
      if (directVessels.length > 0) {
        const nowMs = Date.now();
        restFailed = false;
        for (const rec of directVessels) {
          recordsRef.current.set(rec.mmsi, {
            ...rec,
            lastUpdatedMs: nowMs,
          });
        }
        setConnectionState('connected');
        setLastMessageIso(new Date(nowMs).toISOString());
        setErrorNote(null);
        setRevision((r) => r + 1);
        return;
      }

      restFailed = true;
      if (recordsRef.current.size === 0) {
        setConnectionState('fallback');
        setErrorNote(
          serverFallbackNote ||
            'Endpoint Open Waters AIS belum dapat dijangkau — berjalan dalam mode Simulasi Jadwal & Perairan Banten.'
        );
      }
    };

    const unsubPrune = subscribeBackgroundInterval(
      () => {
        const cutoff = Date.now() - AIS_STALE_TTL_MS;
        let removed = false;
        for (const [mmsi, rec] of recordsRef.current.entries()) {
          if (rec.lastUpdatedMs < cutoff) {
            recordsRef.current.delete(mmsi);
            removed = true;
          }
        }
        if (recordsRef.current.size > MAX_AIS_RECORDS) {
          const sorted = Array.from(recordsRef.current.entries()).sort(
            (a, b) => b[1].lastUpdatedMs - a[1].lastUpdatedMs
          );
          for (let i = MAX_AIS_RECORDS; i < sorted.length; i++) {
            recordsRef.current.delete(sorted[i][0]);
          }
          removed = true;
        }
        if (removed && !disposed) {
          if (recordsRef.current.size === 0 && restFailed) {
            setConnectionState('fallback');
          }
          scheduleFlush();
        }
      },
      30_000,
      {invokeOnVisible: false}
    );

    const unsubRestPoll = subscribeBackgroundInterval(() => {
      void fetchRestSnapshot();
    }, REST_POLL_INTERVAL_MS);

    const clearReconnect = () => {
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
    };

    const connectWebSocket = () => {
      if (disposed || typeof WebSocket === 'undefined') return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return;
      }

      const wsUrl = apiKeyConfigured
        ? `${OPENWATERS_WS_URL}?key=${encodeURIComponent(apiKey)}`
        : OPENWATERS_WS_URL;

      try {
        ws = new WebSocket(wsUrl);
      } catch {
        return;
      }

      ws.onopen = () => {
        if (disposed || !ws) return;
        attempt = 0;
        try {
          ws.send(
            JSON.stringify({
              type: 'subscribe',
              bbox: OPENWATERS_BANTEN_BBOX_ARRAY,
              snapshot: true,
              ...(apiKeyConfigured ? {token: apiKey} : {}),
            })
          );
        } catch {
          // ignore send errors; REST snapshot remains active
        }
      };

      ws.onmessage = (event) => {
        if (disposed) return;
        const handleText = (rawText: string) => {
          try {
            const parsed = JSON.parse(rawText);
            const {updatedRecords, errorMessage} = parseOpenWatersStreamFrame(
              parsed,
              recordsRef.current,
              Date.now()
            );
            if (errorMessage) {
              if (recordsRef.current.size === 0) {
                setErrorNote(`Open Waters AIS: ${errorMessage}. Memakai fallback simulasi.`);
              }
              try {
                ws?.close();
              } catch {
                // ignore
              }
              return;
            }
            if (updatedRecords.length > 0) {
              hasWsConnected = true;
              latestWsIso = updatedRecords[0].lastUpdatedIso;
              scheduleFlush();
            }
          } catch {
            // Ignore malformed or heartbeat frames
          }
        };

        if (typeof event.data === 'string') {
          handleText(event.data);
        } else if (event.data instanceof Blob) {
          void event.data.text().then(handleText).catch(() => {});
        }
      };

      ws.onerror = () => {
        // Keep REST snapshot / fallback active without surfacing raw WS errors
      };

      ws.onclose = () => {
        if (disposed) return;
        const delayMs = Math.min(45_000, 8_000 * Math.pow(2, attempt));
        attempt = Math.min(3, attempt + 1);
        clearReconnect();
        reconnectTimer = window.setTimeout(connectWebSocket, delayMs);
      };
    };

    const handleOnline = () => {
      if (disposed) return;
      attempt = 0;
      clearReconnect();
      void fetchRestSnapshot();
      if (!ws || ws.readyState === WebSocket.CLOSED) {
        connectWebSocket();
      }
    };

    const handleOffline = () => {
      if (disposed) return;
      setConnectionState('fallback');
      setErrorNote('Jaringan offline — otomatis beralih ke Simulasi Jadwal & Perairan Banten.');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    manualRefreshRef.current = async (force = true) => {
      if (disposed) return;
      await fetchRestSnapshot(force);
      if (!ws || ws.readyState === WebSocket.CLOSED) {
        connectWebSocket();
      }
    };
    void fetchRestSnapshot(false);
    connectWebSocket();

    return () => {
      disposed = true;
      manualRefreshRef.current = null;
      clearReconnect();
      if (flushTimer !== null) {
        window.clearTimeout(flushTimer);
      }
      unsubPrune();
      unsubRestPoll();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (ws) {
        try {
          ws.onopen = null;
          ws.onmessage = null;
          ws.onerror = null;
          ws.onclose = null;
          ws.close();
        } catch {
          // ignore
        }
      }
    };
  }, [enabled, apiKeyConfigured, apiKey]);

  const refreshAis = useCallback(async (force = true) => {
    if (manualRefreshRef.current) {
      await manualRefreshRef.current(force);
    }
  }, []);

  const hasLiveVessels = recordsRef.current.size > 0;
  const isLiveConnected = enabled && connectionState === 'connected' && hasLiveVessels;
  const sourceMode: AisDataSourceMode = isLiveConnected ? 'LIVE_AIS' : 'SIMULASI_JADWAL';
  const statusLabel = isLiveConnected
    ? `LIVE AIS · Open Waters (${recordsRef.current.size} kapal)`
    : enabled && connectionState === 'connecting'
      ? 'MENGHUBUNGKAN OPEN WATERS AIS...'
      : 'SIMULASI JADWAL';

  return {
    apiKeyConfigured,
    connectionState,
    sourceMode,
    statusLabel,
    lastMessageIso,
    errorNote,
    recordsByMmsi: recordsRef.current,
    revision,
    isRefreshing,
    refreshAis,
  };
}
