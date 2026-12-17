type TickSubscriber = {
  callback: () => void;
  invokeOnVisible: boolean;
};

const subscribers = new Map<number, TickSubscriber>();
let nextSubId = 1;
let sharedWorker: Worker | null = null;
let workerFailed = false;
let visibilityBound = false;
const fallbackTimers = new Map<number, number>();

const WORKER_SCRIPT = `
const timers = new Map();
self.onmessage = (e) => {
  const msg = e && e.data;
  if (!msg || typeof msg !== 'object') return;
  if (msg.type === 'start') {
    const prev = timers.get(msg.id);
    if (prev !== undefined) clearInterval(prev);
    const ms = Math.max(250, Number(msg.intervalMs) || 1000);
    const handle = setInterval(() => {
      self.postMessage({ type: 'tick', id: msg.id });
    }, ms);
    timers.set(msg.id, handle);
  } else if (msg.type === 'stop') {
    const prev = timers.get(msg.id);
    if (prev !== undefined) {
      clearInterval(prev);
      timers.delete(msg.id);
    }
  }
};
`;

function ensureVisibilityListener(): void {
  if (typeof document === 'undefined' || visibilityBound) return;
  visibilityBound = true;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      for (const sub of subscribers.values()) {
        if (!sub.invokeOnVisible) continue;
        try {
          sub.callback();
        } catch {
          // Ignore subscriber errors
        }
      }
    }
  });
}

function getOrCreateWorker(): Worker | null {
  if (workerFailed || typeof window === 'undefined' || typeof Worker === 'undefined') {
    return null;
  }
  if (sharedWorker) return sharedWorker;

  try {
    const blob = new Blob([WORKER_SCRIPT], {type: 'application/javascript'});
    const url = URL.createObjectURL(blob);
    const worker = new Worker(url);
    URL.revokeObjectURL(url);

    worker.onmessage = (event: MessageEvent<{type?: string; id?: number}>) => {
      const data = event.data;
      if (!data || data.type !== 'tick' || typeof data.id !== 'number') return;
      const sub = subscribers.get(data.id);
      if (!sub) return;
      try {
        sub.callback();
      } catch {
        // Ignore subscriber runtime errors
      }
    };

    worker.onerror = () => {
      workerFailed = true;
      sharedWorker = null;
      // Migrate active subscribers seamlessly to window.setInterval fallback
      for (const [id] of subscribers.entries()) {
        if (!fallbackTimers.has(id)) {
          const handle = window.setInterval(() => {
            subscribers.get(id)?.callback();
          }, 5000);
          fallbackTimers.set(id, handle);
        }
      }
    };

    sharedWorker = worker;
    return worker;
  } catch {
    workerFailed = true;
    return null;
  }
}

/**
 * Schedules a recurring callback driven by a dedicated Web Worker thread.
 * Unlike main-thread `window.setInterval`, a Web Worker avoids aggressive
 * background-tab throttling when the user opens or switches to other tabs.
 */
export function subscribeBackgroundInterval(
  callback: () => void,
  intervalMs: number,
  options?: {invokeOnVisible?: boolean}
): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  ensureVisibilityListener();
  const id = nextSubId++;
  const safeIntervalMs = Math.max(250, Math.round(intervalMs));
  subscribers.set(id, {
    callback,
    invokeOnVisible: options?.invokeOnVisible !== false,
  });

  const worker = getOrCreateWorker();
  if (worker) {
    try {
      worker.postMessage({type: 'start', id, intervalMs: safeIntervalMs});
    } catch {
      const handle = window.setInterval(() => {
        subscribers.get(id)?.callback();
      }, safeIntervalMs);
      fallbackTimers.set(id, handle);
    }
  } else {
    const handle = window.setInterval(() => {
      subscribers.get(id)?.callback();
    }, safeIntervalMs);
    fallbackTimers.set(id, handle);
  }

  return () => {
    subscribers.delete(id);
    if (sharedWorker) {
      try {
        sharedWorker.postMessage({type: 'stop', id});
      } catch {
        // Ignore worker termination errors
      }
    }
    const fb = fallbackTimers.get(id);
    if (fb !== undefined) {
      window.clearInterval(fb);
      fallbackTimers.delete(id);
    }
  };
}
