import {useEffect, useRef, useState, type RefObject} from 'react';

export type CameraSensorMode = 'face' | 'subject';
export type CameraDetectorSource = 'face' | 'canvas_face' | 'canvas_subject';

export interface SensorTrackBox {
  found: boolean;
  /** Normalized center x (0..1) in displayed (already mirrored if front camera) video coordinates */
  cx: number;
  /** Normalized center y (0..1) in displayed video coordinates */
  cy: number;
  /** Normalized box width (0..1) in displayed video coordinates */
  width: number;
  /** Normalized box height (0..1) in displayed video coordinates */
  height: number;
}

export interface CameraCenterSensorResult {
  isCentered: boolean;
  statusLabel: string;
  detailLabel: string;
  /** Normalized offset (-1 to 1) relative to frame center for fine alignment cues */
  offsetX: number;
  offsetY: number;
  /** Tracked face/subject box in displayed viewport coordinates (0..1), accounting for object-cover crop */
  trackBox: SensorTrackBox;
  detectorSource: CameraDetectorSource;
}

interface NativeFaceDetector {
  detect: (source: HTMLVideoElement) => Promise<Array<{boundingBox: DOMRectReadOnly}>>;
}

type NativeFaceDetectorCtor = new (options?: {
  fastMode?: boolean;
  maxDetectedFaces?: number;
}) => NativeFaceDetector;

const DEFAULT_BOX: SensorTrackBox = {
  found: false,
  cx: 0.5,
  cy: 0.48,
  width: 0.44,
  height: 0.48,
};

const INITIAL_STATE: CameraCenterSensorResult = {
  isCentered: false,
  statusLabel: 'ARAHKAN WAJAH',
  detailLabel: 'Posisikan wajah di tengah bingkai hingga biru',
  offsetX: 0,
  offsetY: 0,
  trackBox: DEFAULT_BOX,
  detectorSource: 'canvas_face',
};

const SAMPLE_W = 80;
const SAMPLE_H = 60;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Convert normalized coordinates from the raw video frame (0..1) into
 * the visible container box (0..1) when `<video>` uses `object-cover`.
 */
function mapVideoRectToCoverViewport(
  box: {cx: number; cy: number; width: number; height: number},
  video: HTMLVideoElement
): {cx: number; cy: number; width: number; height: number} {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  const cw = video.clientWidth;
  const ch = video.clientHeight;
  if (!vw || !vh || !cw || !ch) return box;

  const scale = Math.max(cw / vw, ch / vh);
  const renderedW = vw * scale;
  const renderedH = vh * scale;
  const offsetX = (renderedW - cw) / 2;
  const offsetY = (renderedH - ch) / 2;

  return {
    cx: clamp((box.cx * renderedW - offsetX) / cw, 0.12, 0.88),
    cy: clamp((box.cy * renderedH - offsetY) / ch, 0.14, 0.86),
    width: clamp((box.width * renderedW) / cw, 0.2, 0.62),
    height: clamp((box.height * renderedH) / ch, 0.24, 0.66),
  };
}

function getDirectionalCopy(
  dx: number,
  dy: number,
  tooFar: boolean,
  mode: CameraSensorMode,
  isCentered: boolean
): {statusLabel: string; detailLabel: string} {
  const isFace = mode === 'face';
  if (isCentered) {
    return {
      statusLabel: 'PAS TENGAH',
      detailLabel: isFace
        ? 'Wajah pas di tengah · Siap foto'
        : 'Objek pas di tengah · Siap foto',
    };
  }
  if (tooFar) {
    return {
      statusLabel: isFace ? 'DEKATKAN WAJAH' : 'DEKATKAN OBJEK',
      detailLabel: isFace
        ? 'Dekatkan wajah hingga sensor berubah biru'
        : 'Arahkan objek lebih dekat ke tengah',
    };
  }
  if (Math.abs(dx) >= Math.abs(dy)) {
    if (dx > 0.13) {
      return {
        statusLabel: 'GESER KIRI',
        detailLabel: isFace
          ? 'Geser wajah ke kiri hingga kotak berubah biru'
          : 'Geser kamera ke kiri hingga kotak berubah biru',
      };
    }
    if (dx < -0.13) {
      return {
        statusLabel: 'GESER KANAN',
        detailLabel: isFace
          ? 'Geser wajah ke kanan hingga kotak berubah biru'
          : 'Geser kamera ke kanan hingga kotak berubah biru',
      };
    }
  }
  if (dy > 0.14) {
    return {
      statusLabel: 'GESER ATAS',
      detailLabel: isFace
        ? 'Angkat sedikit posisi wajah ke tengah'
        : 'Arahkan kamera sedikit ke atas',
    };
  }
  if (dy < -0.14) {
    return {
      statusLabel: 'GESER BAWAH',
      detailLabel: isFace
        ? 'Turunkan sedikit posisi wajah ke tengah'
        : 'Arahkan kamera sedikit ke bawah',
    };
  }
  return {
    statusLabel: 'ARAHKAN KE TENGAH',
    detailLabel: isFace
      ? 'Ikuti kotak kuning ke tengah hingga biru'
      : 'Ikuti kotak kuning ke tengah hingga biru',
  };
}

function analyzeCanvasFace(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  mirrored: boolean
): {found: boolean; cx: number; cy: number; width: number; height: number; coverage: number} {
  ctx.save();
  ctx.clearRect(0, 0, SAMPLE_W, SAMPLE_H);
  if (mirrored) {
    ctx.translate(SAMPLE_W, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(video, 0, 0, SAMPLE_W, SAMPLE_H);
  ctx.restore();

  const data = ctx.getImageData(0, 0, SAMPLE_W, SAMPLE_H).data;

  // 8x6 spatial skin-density grid to lock sharply onto the face peak instead of background walls
  const GRID_X = 8;
  const GRID_Y = 6;
  const cellCounts = new Float32Array(GRID_X * GRID_Y);
  const skinMask = new Uint8Array(SAMPLE_W * SAMPLE_H);

  // Fallback gradient energy moments for dim lighting, glasses, or full hijab framing
  let totalEnergy = 0;
  let energyXSum = 0;
  let energyYSum = 0;
  let energyX2Sum = 0;
  let energyY2Sum = 0;
  let centerEnergy = 0;
  let centerLumaSum = 0;
  let centerCount = 0;
  let skinPixels = 0;

  for (let y = 1; y < SAMPLE_H - 1; y++) {
    const gy = Math.min(GRID_Y - 1, Math.floor((y / SAMPLE_H) * GRID_Y));
    for (let x = 1; x < SAMPLE_W - 1; x++) {
      const i = (y * SAMPLE_W + x) * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      const nx = x / SAMPLE_W;
      const ny = y / SAMPLE_H;
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
      const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;

      const isCenterBox = nx >= 0.18 && nx <= 0.82 && ny >= 0.12 && ny <= 0.88;
      if (isCenterBox) {
        centerLumaSum += luma;
        centerCount++;
      }

      if (luma > 34 && luma < 248 && cb >= 74 && cb <= 132 && cr >= 129 && cr <= 180) {
        skinMask[y * SAMPLE_W + x] = 1;
        const gx = Math.min(GRID_X - 1, Math.floor((x / SAMPLE_W) * GRID_X));
        cellCounts[gy * GRID_X + gx] += 1;
        skinPixels++;
      }

      const iRight = i + 4;
      const iDown = i + SAMPLE_W * 4;
      const lumaR = 0.299 * data[iRight] + 0.587 * data[iRight + 1] + 0.114 * data[iRight + 2];
      const lumaD = 0.299 * data[iDown] + 0.587 * data[iDown + 1] + 0.114 * data[iDown + 2];
      const grad = Math.abs(luma - lumaR) + Math.abs(luma - lumaD);
      if (grad > 14) {
        totalEnergy += grad;
        energyXSum += nx * grad;
        energyYSum += ny * grad;
        energyX2Sum += nx * nx * grad;
        energyY2Sum += ny * ny * grad;
        if (isCenterBox) centerEnergy += grad;
      }
    }
  }

  const totalSamplePixels = (SAMPLE_W - 2) * (SAMPLE_H - 2);
  const skinRatio = skinPixels / totalSamplePixels;

  if (skinRatio >= 0.024 && skinPixels > 0) {
    // Pick the strongest 2x2 neighborhood cell cluster as the face anchor
    let bestScore = -1;
    let peakX = 0.5;
    let peakY = 0.45;
    for (let gy = 0; gy < GRID_Y; gy++) {
      for (let gx = 0; gx < GRID_X; gx++) {
        let score = 0;
        for (let oy = -1; oy <= 1; oy++) {
          for (let ox = -1; ox <= 1; ox++) {
            const nx = gx + ox;
            const ny = gy + oy;
            if (nx < 0 || nx >= GRID_X || ny < 0 || ny >= GRID_Y) continue;
            const weight = ox === 0 && oy === 0 ? 1.5 : 0.7;
            score += cellCounts[ny * GRID_X + nx] * weight;
          }
        }
        if (score > bestScore) {
          bestScore = score;
          peakX = (gx + 0.5) / GRID_X;
          peakY = (gy + 0.5) / GRID_Y;
        }
      }
    }

    // Refine centroid & bounding box strictly around the peak cluster so the box follows the face tightly
    let wSum = 0;
    let xSum = 0;
    let ySum = 0;
    let x2Sum = 0;
    let y2Sum = 0;
    const radX = 0.24;
    const radY = 0.28;
    for (let y = 1; y < SAMPLE_H - 1; y++) {
      const ny = y / SAMPLE_H;
      const dyPeak = Math.abs(ny - peakY);
      if (dyPeak > radY) continue;
      for (let x = 1; x < SAMPLE_W - 1; x++) {
        if (!skinMask[y * SAMPLE_W + x]) continue;
        const nx = x / SAMPLE_W;
        const dxPeak = Math.abs(nx - peakX);
        if (dxPeak > radX) continue;
        const distNorm = Math.sqrt((dxPeak / radX) ** 2 + (dyPeak / radY) ** 2);
        if (distNorm > 1.05) continue;
        const w = 1.2 - distNorm * 0.6;
        wSum += w;
        xSum += nx * w;
        ySum += ny * w;
        x2Sum += nx * nx * w;
        y2Sum += ny * ny * w;
      }
    }

    if (wSum > 0) {
      const cx = xSum / wSum;
      const cy = ySum / wSum;
      const varX = Math.max(0.0022, x2Sum / wSum - cx * cx);
      const varY = Math.max(0.0025, y2Sum / wSum - cy * cy);
      const width = clamp(Math.sqrt(varX) * 3.1, 0.24, 0.54);
      const height = clamp(Math.sqrt(varY) * 3.35, 0.28, 0.6);
      return {
        found: true,
        cx,
        cy,
        width,
        height,
        coverage: skinRatio,
      };
    }
  }

  const avgCenterLuma = centerCount > 0 ? centerLumaSum / centerCount : 0;
  if (totalEnergy > 1600 && avgCenterLuma > 26 && centerEnergy / Math.max(1, totalEnergy) > 0.3) {
    const cx = energyXSum / totalEnergy;
    const cy = energyYSum / totalEnergy;
    const varX = Math.max(0.004, energyX2Sum / totalEnergy - cx * cx);
    const varY = Math.max(0.004, energyY2Sum / totalEnergy - cy * cy);
    return {
      found: true,
      cx,
      cy,
      width: clamp(Math.sqrt(varX) * 2.8, 0.32, 0.62),
      height: clamp(Math.sqrt(varY) * 2.8, 0.34, 0.66),
      coverage: clamp(centerEnergy / Math.max(1, totalEnergy), 0, 1),
    };
  }

  return {found: false, cx: 0.5, cy: 0.48, width: 0.44, height: 0.48, coverage: 0};
}

function analyzeCanvasSubject(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement
): {found: boolean; cx: number; cy: number; width: number; height: number; coverage: number} {
  ctx.clearRect(0, 0, SAMPLE_W, SAMPLE_H);
  ctx.drawImage(video, 0, 0, SAMPLE_W, SAMPLE_H);
  const data = ctx.getImageData(0, 0, SAMPLE_W, SAMPLE_H).data;

  let centerEnergy = 0;
  let totalEnergy = 0;
  let xSum = 0;
  let ySum = 0;
  let x2Sum = 0;
  let y2Sum = 0;
  let lumaSum = 0;
  let count = 0;

  for (let y = 1; y < SAMPLE_H - 1; y++) {
    for (let x = 1; x < SAMPLE_W - 1; x++) {
      const i = (y * SAMPLE_W + x) * 4;
      const nx = x / SAMPLE_W;
      const ny = y / SAMPLE_H;
      const luma = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      const iR = i + 4;
      const iD = i + SAMPLE_W * 4;
      const lumaR = 0.299 * data[iR] + 0.587 * data[iR + 1] + 0.114 * data[iR + 2];
      const lumaD = 0.299 * data[iD] + 0.587 * data[iD + 1] + 0.114 * data[iD + 2];
      const grad = Math.abs(luma - lumaR) + Math.abs(luma - lumaD);

      lumaSum += luma;
      count++;

      if (grad > 12) {
        totalEnergy += grad;
        xSum += nx * grad;
        ySum += ny * grad;
        x2Sum += nx * nx * grad;
        y2Sum += ny * ny * grad;
        if (nx >= 0.22 && nx <= 0.78 && ny >= 0.18 && ny <= 0.82) {
          centerEnergy += grad;
        }
      }
    }
  }

  const avgLuma = count > 0 ? lumaSum / count : 0;
  if (avgLuma < 20 || totalEnergy < 900) {
    return {found: false, cx: 0.5, cy: 0.5, width: 0.48, height: 0.48, coverage: 0};
  }
  const cx = xSum / totalEnergy;
  const cy = ySum / totalEnergy;
  const varX = Math.max(0.004, x2Sum / totalEnergy - cx * cx);
  const varY = Math.max(0.004, y2Sum / totalEnergy - cy * cy);
  const centerRatio = centerEnergy / totalEnergy;
  return {
    found: centerRatio >= 0.24,
    cx,
    cy,
    width: clamp(Math.sqrt(varX) * 2.5, 0.34, 0.64),
    height: clamp(Math.sqrt(varY) * 2.5, 0.34, 0.64),
    coverage: centerRatio,
  };
}

export function useCameraCenterSensor(options: {
  videoRef: RefObject<HTMLVideoElement | null>;
  enabled: boolean;
  mirrored: boolean;
  mode: CameraSensorMode;
}): CameraCenterSensorResult {
  const {videoRef, enabled, mirrored, mode} = options;
  const [state, setState] = useState<CameraCenterSensorResult>(() => ({
    ...INITIAL_STATE,
    statusLabel: mode === 'face' ? 'ARAHKAN WAJAH' : 'ARAHKAN OBJEK',
    detailLabel:
      mode === 'face'
        ? 'Ikuti kotak kuning ke tengah hingga biru'
        : 'Ikuti kotak kuning ke tengah hingga biru',
    detectorSource: mode === 'face' ? 'canvas_face' : 'canvas_subject',
  }));

  const smoothRef = useRef({cx: 0.5, cy: 0.48, width: 0.44, height: 0.48});
  const streakRef = useRef({good: 0, bad: 0, locked: false});

  useEffect(() => {
    streakRef.current = {good: 0, bad: 0, locked: false};
    smoothRef.current = {cx: 0.5, cy: mode === 'face' ? 0.48 : 0.5, width: 0.44, height: 0.48};

    if (!enabled) {
      setState({
        ...INITIAL_STATE,
        statusLabel: mode === 'face' ? 'ARAHKAN WAJAH' : 'ARAHKAN OBJEK',
        detailLabel:
          mode === 'face'
            ? 'Ikuti kotak kuning ke tengah hingga biru'
            : 'Ikuti kotak kuning ke tengah hingga biru',
        detectorSource: mode === 'face' ? 'canvas_face' : 'canvas_subject',
      });
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = SAMPLE_W;
    canvas.height = SAMPLE_H;
    const ctx = canvas.getContext('2d', {willReadFrequently: true});

    let nativeDetector: NativeFaceDetector | null = null;
    if (mode === 'face' && typeof window !== 'undefined' && 'FaceDetector' in window) {
      try {
        const Ctor = (window as unknown as {FaceDetector: NativeFaceDetectorCtor}).FaceDetector;
        nativeDetector = new Ctor({fastMode: true, maxDetectedFaces: 1});
      } catch {
        nativeDetector = null;
      }
    }

    let cancelled = false;
    let busy = false;

    const tick = async () => {
      if (cancelled || busy) return;
      if (typeof document !== 'undefined' && document.hidden) return;
      const video = videoRef.current;
      if (!video || video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
        return;
      }

      busy = true;
      try {
        let found = false;
        let rawBox = {cx: 0.5, cy: mode === 'face' ? 0.48 : 0.5, width: 0.44, height: 0.48};
        let tooFar = false;
        let source: CameraDetectorSource = mode === 'face' ? 'canvas_face' : 'canvas_subject';

        if (nativeDetector && mode === 'face') {
          try {
            const faces = await nativeDetector.detect(video);
            if (faces.length > 0) {
              const best = faces.reduce((prev, cur) =>
                cur.boundingBox.width * cur.boundingBox.height >
                prev.boundingBox.width * prev.boundingBox.height
                  ? cur
                  : prev
              );
              const box = best.boundingBox;
              const normX = (box.x + box.width / 2) / video.videoWidth;
              const normY = (box.y + box.height / 2) / video.videoHeight;
              rawBox = {
                cx: mirrored ? 1 - normX : normX,
                cy: normY,
                // Hug the face tightly so the single sensor box tracks every movement crisply
                width: clamp((box.width / video.videoWidth) * 1.18, 0.22, 0.58),
                height: clamp((box.height / video.videoHeight) * 1.24, 0.24, 0.64),
              };
              const boxHeightRatio = box.height / video.videoHeight;
              tooFar = boxHeightRatio < 0.14;
              found = true;
              source = 'face';
            }
          } catch {
            // Fall through to canvas heuristic if FaceDetector throws on this device
          }
        }

        if (!found && ctx) {
          if (mode === 'face') {
            const res = analyzeCanvasFace(ctx, video, mirrored);
            found = res.found;
            rawBox = {cx: res.cx, cy: res.cy, width: res.width, height: res.height};
            tooFar = res.found && res.coverage < 0.04;
            source = 'canvas_face';
          } else {
            const res = analyzeCanvasSubject(ctx, video);
            found = res.found;
            rawBox = {cx: res.cx, cy: res.cy, width: res.width, height: res.height};
            source = 'canvas_subject';
          }
        }

        if (cancelled) return;

        // Map raw normalized video coordinates into the visible object-cover viewport
        const viewBox = found ? mapVideoRectToCoverViewport(rawBox, video) : rawBox;

        // Responsive smoothing so the single sensor box follows face movement sensitively
        const alpha = found ? 0.62 : 0.18;
        const sm = {
          cx: smoothRef.current.cx + (viewBox.cx - smoothRef.current.cx) * alpha,
          cy: smoothRef.current.cy + (viewBox.cy - smoothRef.current.cy) * alpha,
          width: smoothRef.current.width + (viewBox.width - smoothRef.current.width) * alpha,
          height: smoothRef.current.height + (viewBox.height - smoothRef.current.height) * alpha,
        };
        smoothRef.current = sm;

        const targetY = mode === 'face' ? 0.48 : 0.5;
        const dx = sm.cx - 0.5;
        const dy = sm.cy - targetY;

        // Crisp centering tolerance with light hysteresis so blue lock feels responsive and stable
        const tolX = streakRef.current.locked ? 0.165 : 0.125;
        const tolY = streakRef.current.locked ? 0.185 : 0.14;
        const frameCentered = found && !tooFar && Math.abs(dx) <= tolX && Math.abs(dy) <= tolY;

        if (frameCentered) {
          streakRef.current.good += 1;
          streakRef.current.bad = 0;
          if (streakRef.current.good >= 2) {
            streakRef.current.locked = true;
          }
        } else {
          streakRef.current.bad += 1;
          streakRef.current.good = 0;
          if (streakRef.current.bad >= 2) {
            streakRef.current.locked = false;
          }
        }

        const isCentered = streakRef.current.locked;
        const copy = found
          ? getDirectionalCopy(dx, dy, tooFar, mode, isCentered)
          : {
              statusLabel: mode === 'face' ? 'ARAHKAN WAJAH' : 'ARAHKAN OBJEK',
              detailLabel:
                mode === 'face'
                  ? 'Wajah belum terdeteksi · Arahkan ke tengah'
                  : 'Cahaya/objek kurang jelas · Arahkan ke tengah',
            };

        setState({
          isCentered,
          statusLabel: copy.statusLabel,
          detailLabel: copy.detailLabel,
          offsetX: found ? clamp(dx / 0.3, -1, 1) : 0,
          offsetY: found ? clamp(dy / 0.3, -1, 1) : 0,
          trackBox: {
            found,
            cx: sm.cx,
            cy: sm.cy,
            width: sm.width,
            height: sm.height,
          },
          detectorSource: source,
        });
      } finally {
        busy = false;
      }
    };

    const timer = window.setInterval(() => {
      void tick();
    }, 60);
    void tick();

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [videoRef, enabled, mirrored, mode]);

  return state;
}
