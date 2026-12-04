import type {TrafficSituationCondition} from '../types/posko';

const SFX_MUTE_STORAGE_KEY = 'poskolalin_sfx_muted';

let sharedAudioCtx: AudioContext | null = null;
let unlockRegistered = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

export function isPosReportSfxMuted(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SFX_MUTE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setPosReportSfxMuted(muted: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SFX_MUTE_STORAGE_KEY, muted ? '1' : '0');
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export function unlockNotificationAudio(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
}

export function registerGlobalAudioUnlock(): () => void {
  if (typeof window === 'undefined' || unlockRegistered) {
    return () => {};
  }
  unlockRegistered = true;
  const onGesture = () => {
    unlockNotificationAudio();
  };
  window.addEventListener('pointerdown', onGesture, {passive: true});
  window.addEventListener('keydown', onGesture, {passive: true});
  return () => {
    unlockRegistered = false;
    window.removeEventListener('pointerdown', onGesture);
    window.removeEventListener('keydown', onGesture);
  };
}

function scheduleTone(
  ctx: AudioContext,
  startOffsetSec: number,
  freqHz: number,
  durationSec: number,
  peakGain: number,
  type: OscillatorType = 'sine'
) {
  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freqHz, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

/**
 * Synthesizes an audible Web Audio API SFX alert for incoming Posko reports.
 * Urgent conditions (Macet, Kejadian Darurat, Padat) play a crisp 3-pulse alert;
 * normal/info conditions play a friendly 2-note chime.
 */
export function playPosReportNotificationSfx(
  condition?: TrafficSituationCondition,
  options?: {force?: boolean}
): void {
  if (!options?.force && isPosReportSfxMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const fire = () => {
    if (
      condition === 'Macet' ||
      condition === 'Kejadian Darurat' ||
      condition === 'Padat'
    ) {
      // Crisp 3-pulse Dishub radio alert chime
      scheduleTone(ctx, 0.0, 987.77, 0.14, 0.22, 'triangle');
      scheduleTone(ctx, 0.15, 783.99, 0.14, 0.2, 'triangle');
      scheduleTone(ctx, 0.34, 987.77, 0.16, 0.24, 'triangle');
      scheduleTone(ctx, 0.52, 1174.66, 0.22, 0.22, 'sine');
    } else {
      // Clean 2-note notification bell chime
      scheduleTone(ctx, 0.0, 783.99, 0.16, 0.18, 'sine');
      scheduleTone(ctx, 0.16, 1046.5, 0.26, 0.2, 'sine');
    }
  };

  if (ctx.state === 'suspended') {
    void ctx.resume().then(fire).catch(() => {});
  } else {
    fire();
  }
}

/**
 * Gentle harmonic 4-note chime when entering a scheduled prayer time.
 */
export function playPrayerTimeNotificationSfx(options?: {force?: boolean}): void {
  if (!options?.force && isPosReportSfxMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const fire = () => {
    scheduleTone(ctx, 0.0, 523.25, 0.28, 0.14, 'sine'); // C5
    scheduleTone(ctx, 0.22, 659.25, 0.28, 0.15, 'sine'); // E5
    scheduleTone(ctx, 0.44, 783.99, 0.34, 0.16, 'sine'); // G5
    scheduleTone(ctx, 0.7, 1046.5, 0.55, 0.17, 'sine'); // C6
  };

  if (ctx.state === 'suspended') {
    void ctx.resume().then(fire).catch(() => {});
  } else {
    fire();
  }
}

