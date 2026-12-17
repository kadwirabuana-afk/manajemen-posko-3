import type {TrafficSituationCondition} from '../types/posko';
import type {AircraftCategory} from './bantenFlights';
import type {TrainServiceType} from './bantenRailway';
import type {WajibPrayerId} from './prayerSchedule';

const SFX_MUTE_STORAGE_KEY = 'poskolalin_sfx_muted';
const FLIGHT_AUDIO_COOLDOWN_MS = 20_000;
const CROSS_MODAL_GUARD_MS = 4_500;

export const AUDIO_CLIP_PATHS = {
  trainHorn: '/audio/train-horn.mp3',
  commuterHorn: '/audio/commuter-horn.mp3',
  shipHorn: '/audio/ship-horn.mp3?v=2',
  carHorn: '/audio/car-horn.mp3',
  aircraftTakeoff: '/audio/aircraft-takeoff.mp3',
  aircraftLanding: '/audio/aircraft-landing.mp3',
  helicopterRotor: '/audio/helicopter-rotor.mp3',
  adzanReguler: '/audio/adzan-reguler.mp3',
  adzanSubuh: '/audio/adzan-subuh.mp3',
} as const;

let sharedAudioCtx: AudioContext | null = null;
let unlockRegistered = false;
let preloadedShortClips = false;

let activeShortAudio: HTMLAudioElement | null = null;
let activeSynthStopFn: (() => void) | null = null;
let activeAdzanAudio: HTMLAudioElement | null = null;
let activeAdzanPrayerId: WajibPrayerId | null = null;

const preloadedAudioCache = new Map<string, HTMLAudioElement>();
const adzanPlaybackListeners = new Set<
  (playing: boolean, prayerId: WajibPrayerId | null) => void
>();

const lastCategoryPlayMs: Record<
  'train' | 'ship' | 'car' | 'airport' | 'flight' | 'tsunami' | 'fire',
  number
> = {
  train: 0,
  ship: 0,
  car: 0,
  airport: 0,
  flight: 0,
  tsunami: 0,
  fire: 0,
};

function notifyAdzanListeners(): void {
  const playing = isPrayerAdzanPlaying();
  for (const listener of adzanPlaybackListeners) {
    try {
      listener(playing, activeAdzanPrayerId);
    } catch {
      // Ignore subscriber errors
    }
  }
}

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
  if (muted) {
    stopAllNotificationSfx();
  }
}

function preloadShortHornClips(): void {
  if (typeof window === 'undefined' || typeof Audio === 'undefined' || preloadedShortClips) {
    return;
  }
  preloadedShortClips = true;
  const shortPaths = [
    AUDIO_CLIP_PATHS.carHorn,
    AUDIO_CLIP_PATHS.trainHorn,
    AUDIO_CLIP_PATHS.commuterHorn,
    AUDIO_CLIP_PATHS.shipHorn,
    AUDIO_CLIP_PATHS.aircraftTakeoff,
    AUDIO_CLIP_PATHS.aircraftLanding,
    AUDIO_CLIP_PATHS.helicopterRotor,
  ];
  for (const src of shortPaths) {
    try {
      const audio = new Audio(src);
      audio.preload = 'auto';
      preloadedAudioCache.set(src, audio);
    } catch {
      // Ignore audio preload error
    }
  }
}

export function unlockNotificationAudio(): void {
  const ctx = getAudioContext();
  if (ctx && ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
  preloadShortHornClips();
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

/** Creates reusable stereo/mono pink-noise buffer for layered jet/rotor Web Audio synthesis */
function createPinkNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.12;
    b6 = white * 0.115926;
  }
  return buffer;
}

/** Layered Web Audio API Takeoff synthesis: turbine spool-up + bandpass jet roar + Doppler sweep */
function playAircraftTakeoffSynth(ctx: AudioContext): void {
  stopActiveSynth();
  const dur = 3.6;
  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.linearRampToValueAtTime(0.45, now + 0.35);
  master.gain.linearRampToValueAtTime(0.62, now + 2.1);
  master.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  master.connect(ctx.destination);

  const noiseSrc = ctx.createBufferSource();
  noiseSrc.buffer = createPinkNoiseBuffer(ctx, dur + 0.1);
  const bpFilter = ctx.createBiquadFilter();
  bpFilter.type = 'bandpass';
  bpFilter.Q.setValueAtTime(1.1, now);
  bpFilter.frequency.setValueAtTime(240, now);
  bpFilter.frequency.exponentialRampToValueAtTime(1450, now + 2.15);
  bpFilter.frequency.exponentialRampToValueAtTime(620, now + dur);

  const lowFilter = ctx.createBiquadFilter();
  lowFilter.type = 'lowpass';
  lowFilter.frequency.setValueAtTime(190, now);
  lowFilter.frequency.linearRampToValueAtTime(340, now + 2.0);
  lowFilter.frequency.linearRampToValueAtTime(150, now + dur);

  const turbineOsc = ctx.createOscillator();
  turbineOsc.type = 'sawtooth';
  turbineOsc.frequency.setValueAtTime(195, now);
  turbineOsc.frequency.exponentialRampToValueAtTime(660, now + 2.1);
  turbineOsc.frequency.exponentialRampToValueAtTime(480, now + dur);
  const turbineGain = ctx.createGain();
  turbineGain.gain.setValueAtTime(0.02, now);
  turbineGain.gain.linearRampToValueAtTime(0.075, now + 1.9);
  turbineGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  const rumbleOsc = ctx.createOscillator();
  rumbleOsc.type = 'triangle';
  rumbleOsc.frequency.setValueAtTime(64, now);
  rumbleOsc.frequency.linearRampToValueAtTime(92, now + 2.1);
  const rumbleGain = ctx.createGain();
  rumbleGain.gain.setValueAtTime(0.08, now);
  rumbleGain.gain.linearRampToValueAtTime(0.16, now + 2.0);
  rumbleGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  noiseSrc.connect(bpFilter).connect(master);
  noiseSrc.connect(lowFilter).connect(master);
  turbineOsc.connect(turbineGain).connect(master);
  rumbleOsc.connect(rumbleGain).connect(master);

  noiseSrc.start(now);
  turbineOsc.start(now);
  rumbleOsc.start(now);
  noiseSrc.stop(now + dur + 0.05);
  turbineOsc.stop(now + dur + 0.05);
  rumbleOsc.stop(now + dur + 0.05);

  activeSynthStopFn = () => {
    try {
      master.disconnect();
      noiseSrc.stop();
      turbineOsc.stop();
      rumbleOsc.stop();
    } catch {
      // Ignore already stopped nodes
    }
  };
}

/** Layered Web Audio API Landing synthesis: descending turbine -> touchdown thud -> thrust reverser */
function playAircraftLandingSynth(ctx: AudioContext): void {
  stopActiveSynth();
  const dur = 3.6;
  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.linearRampToValueAtTime(0.32, now + 0.25);
  master.gain.linearRampToValueAtTime(0.65, now + 1.32);
  master.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  master.connect(ctx.destination);

  const noiseSrc = ctx.createBufferSource();
  noiseSrc.buffer = createPinkNoiseBuffer(ctx, dur + 0.1);
  const bpFilter = ctx.createBiquadFilter();
  bpFilter.type = 'bandpass';
  bpFilter.Q.setValueAtTime(0.9, now);
  bpFilter.frequency.setValueAtTime(720, now);
  bpFilter.frequency.exponentialRampToValueAtTime(340, now + 1.0);
  bpFilter.frequency.exponentialRampToValueAtTime(1080, now + 1.35);
  bpFilter.frequency.exponentialRampToValueAtTime(280, now + dur);

  const turbineOsc = ctx.createOscillator();
  turbineOsc.type = 'sine';
  turbineOsc.frequency.setValueAtTime(520, now);
  turbineOsc.frequency.exponentialRampToValueAtTime(210, now + 1.25);
  turbineOsc.frequency.exponentialRampToValueAtTime(145, now + dur);
  const turbineGain = ctx.createGain();
  turbineGain.gain.setValueAtTime(0.09, now);
  turbineGain.gain.exponentialRampToValueAtTime(0.015, now + dur);

  // Touchdown thump at 1.04s
  const thumpOsc = ctx.createOscillator();
  thumpOsc.type = 'sine';
  thumpOsc.frequency.setValueAtTime(86, now + 1.04);
  thumpOsc.frequency.exponentialRampToValueAtTime(36, now + 1.26);
  const thumpGain = ctx.createGain();
  thumpGain.gain.setValueAtTime(0.0001, now);
  thumpGain.gain.setValueAtTime(0.42, now + 1.04);
  thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.28);

  noiseSrc.connect(bpFilter).connect(master);
  turbineOsc.connect(turbineGain).connect(master);
  thumpOsc.connect(thumpGain).connect(master);

  noiseSrc.start(now);
  turbineOsc.start(now);
  thumpOsc.start(now + 1.02);
  noiseSrc.stop(now + dur + 0.05);
  turbineOsc.stop(now + dur + 0.05);
  thumpOsc.stop(now + 1.3);

  activeSynthStopFn = () => {
    try {
      master.disconnect();
      noiseSrc.stop();
      turbineOsc.stop();
      thumpOsc.stop();
    } catch {
      // Ignore already stopped nodes
    }
  };
}

/** Layered Web Audio API Helicopter synthesis: 13.2 Hz rhythmic rotor chop + tail rotor hum */
function playHelicopterRotorSynth(ctx: AudioContext): void {
  stopActiveSynth();
  const dur = 3.2;
  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.linearRampToValueAtTime(0.55, now + 0.25);
  master.gain.linearRampToValueAtTime(0.5, now + 2.65);
  master.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  master.connect(ctx.destination);

  const noiseSrc = ctx.createBufferSource();
  noiseSrc.buffer = createPinkNoiseBuffer(ctx, dur + 0.1);
  const lpFilter = ctx.createBiquadFilter();
  lpFilter.type = 'lowpass';
  lpFilter.frequency.setValueAtTime(520, now);
  lpFilter.Q.setValueAtTime(1.6, now);

  // Rhythmic chopper thump modulation (~13.2 Hz blade pass)
  const chopGain = ctx.createGain();
  chopGain.gain.setValueAtTime(0.45, now);
  const lfoOsc = ctx.createOscillator();
  lfoOsc.type = 'sine';
  lfoOsc.frequency.setValueAtTime(13.2, now);
  const lfoDepth = ctx.createGain();
  lfoDepth.gain.setValueAtTime(0.42, now);
  lfoOsc.connect(lfoDepth).connect(chopGain.gain);

  // Tail rotor harmonic buzz
  const tailOsc = ctx.createOscillator();
  tailOsc.type = 'triangle';
  tailOsc.frequency.setValueAtTime(52.8, now);
  const tailGain = ctx.createGain();
  tailGain.gain.setValueAtTime(0.08, now);

  noiseSrc.connect(lpFilter).connect(chopGain).connect(master);
  tailOsc.connect(tailGain).connect(master);

  noiseSrc.start(now);
  lfoOsc.start(now);
  tailOsc.start(now);
  noiseSrc.stop(now + dur + 0.05);
  lfoOsc.stop(now + dur + 0.05);
  tailOsc.stop(now + dur + 0.05);

  activeSynthStopFn = () => {
    try {
      master.disconnect();
      noiseSrc.stop();
      lfoOsc.stop();
      tailOsc.stop();
    } catch {
      // Ignore already stopped nodes
    }
  };
}

function playSynthFallback(fn: (ctx: AudioContext) => void): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    void ctx.resume().then(() => fn(ctx)).catch(() => {});
  } else {
    fn(ctx);
  }
}

function stopActiveSynth(): void {
  if (!activeSynthStopFn) return;
  try {
    activeSynthStopFn();
  } catch {
    // Ignore cleanup errors
  }
  activeSynthStopFn = null;
}

function stopShortAudio(): void {
  stopActiveSynth();
  if (!activeShortAudio) return;
  try {
    activeShortAudio.pause();
    activeShortAudio.currentTime = 0;
  } catch {
    // Ignore pause errors
  }
  activeShortAudio = null;
}

function isAnyAudioCurrentlyPlaying(): boolean {
  if (isPrayerAdzanPlaying()) return true;
  if (activeShortAudio && !activeShortAudio.paused && !activeShortAudio.ended) {
    return true;
  }
  return false;
}

function canTriggerAutoFlightAudio(now: number): boolean {
  if (isPosReportSfxMuted()) return false;
  if (isAnyAudioCurrentlyPlaying()) return false;
  if (now - lastCategoryPlayMs.flight < FLIGHT_AUDIO_COOLDOWN_MS) return false;
  const lastOtherModal = Math.max(
    lastCategoryPlayMs.train,
    lastCategoryPlayMs.ship,
    lastCategoryPlayMs.car,
    lastCategoryPlayMs.airport
  );
  if (now - lastOtherModal < CROSS_MODAL_GUARD_MS) return false;
  return true;
}

export function stopPrayerAdzanSfx(): void {
  if (!activeAdzanAudio && activeAdzanPrayerId === null) return;
  if (activeAdzanAudio) {
    try {
      activeAdzanAudio.pause();
      activeAdzanAudio.currentTime = 0;
    } catch {
      // Ignore pause errors
    }
    activeAdzanAudio = null;
  }
  activeAdzanPrayerId = null;
  notifyAdzanListeners();
}

export function stopAllNotificationSfx(): void {
  stopShortAudio();
  stopPrayerAdzanSfx();
}

export function isPrayerAdzanPlaying(): boolean {
  return Boolean(activeAdzanAudio && !activeAdzanAudio.paused && !activeAdzanAudio.ended);
}

export function getActiveAdzanPrayerId(): WajibPrayerId | null {
  return isPrayerAdzanPlaying() ? activeAdzanPrayerId : null;
}

export function subscribeAdzanPlayback(
  listener: (playing: boolean, prayerId: WajibPrayerId | null) => void
): () => void {
  adzanPlaybackListeners.add(listener);
  return () => {
    adzanPlaybackListeners.delete(listener);
  };
}

function playRealShortAudio(
  src: string,
  volume: number,
  fallbackSynth?: (ctx: AudioContext) => void
): void {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') {
    if (fallbackSynth) playSynthFallback(fallbackSynth);
    return;
  }

  stopShortAudio();

  try {
    const cached = preloadedAudioCache.get(src);
    const audio = cached ? (cached.cloneNode(true) as HTMLAudioElement) : new Audio(src);
    audio.volume = Math.max(0, Math.min(1, volume));
    audio.currentTime = 0;
    activeShortAudio = audio;

    let handledFailure = false;
    const clearIfCurrent = () => {
      if (activeShortAudio === audio) {
        activeShortAudio = null;
      }
    };

    audio.addEventListener('ended', clearIfCurrent, {once: true});
    audio.addEventListener(
      'error',
      () => {
        clearIfCurrent();
        if (!handledFailure && fallbackSynth) {
          handledFailure = true;
          playSynthFallback(fallbackSynth);
        }
      },
      {once: true}
    );

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      void playPromise.catch((err: unknown) => {
        clearIfCurrent();
        const errName = err instanceof Error ? err.name : '';
        if (errName !== 'NotAllowedError' && !handledFailure && fallbackSynth) {
          handledFailure = true;
          playSynthFallback(fallbackSynth);
        }
      });
    }
  } catch {
    if (fallbackSynth) playSynthFallback(fallbackSynth);
  }
}

/**
 * Real locomotive / KRL commuter horn audio.
 * Differentiates KRL Commuter Line from KA Lokal Merak locomotive horn.
 */
export function playTrainHornSfx(
  serviceType: TrainServiceType = 'LOKAL_MERAK',
  options?: {force?: boolean}
): void {
  if (!options?.force && isPosReportSfxMuted()) return;
  const now = Date.now();
  if (!options?.force && now - lastCategoryPlayMs.train < 3500) return;
  lastCategoryPlayMs.train = now;

  const src =
    serviceType === 'KRL_COMMUTER' || serviceType === 'KA_BANDARA'
      ? AUDIO_CLIP_PATHS.commuterHorn
      : AUDIO_CLIP_PATHS.trainHorn;

  playRealShortAudio(src, 0.78, (ctx) => {
    scheduleTone(ctx, 0.0, 311.13, 0.45, 0.14, 'sawtooth');
    scheduleTone(ctx, 0.0, 392.0, 0.45, 0.12, 'sawtooth');
    scheduleTone(ctx, 0.55, 311.13, 0.65, 0.14, 'sawtooth');
    scheduleTone(ctx, 0.55, 392.0, 0.65, 0.12, 'sawtooth');
  });
}

/**
 * Real ship / ferry foghorn audio for ASDP Merak–Bakauheni vessel movements.
 */
export function playShipHornSfx(options?: {force?: boolean}): void {
  if (!options?.force && isPosReportSfxMuted()) return;
  const now = Date.now();
  if (!options?.force && now - lastCategoryPlayMs.ship < 4000) return;
  lastCategoryPlayMs.ship = now;

  playRealShortAudio(AUDIO_CLIP_PATHS.shipHorn, 0.9, (ctx) => {
    scheduleTone(ctx, 0.0, 110.0, 1.1, 0.18, 'sawtooth');
    scheduleTone(ctx, 0.0, 164.81, 1.1, 0.12, 'triangle');
  });
}

/**
 * Real car horn double-honk when an officer reports traffic jam (Macet).
 */
export function playCarHornSfx(options?: {force?: boolean}): void {
  if (!options?.force && isPosReportSfxMuted()) return;
  const now = Date.now();
  if (!options?.force && now - lastCategoryPlayMs.car < 2500) return;
  lastCategoryPlayMs.car = now;

  playRealShortAudio(AUDIO_CLIP_PATHS.carHorn, 0.85, (ctx) => {
    scheduleTone(ctx, 0.0, 440.0, 0.22, 0.16, 'sawtooth');
    scheduleTone(ctx, 0.0, 554.37, 0.22, 0.14, 'sawtooth');
    scheduleTone(ctx, 0.34, 440.0, 0.38, 0.16, 'sawtooth');
    scheduleTone(ctx, 0.34, 554.37, 0.38, 0.14, 'sawtooth');
  });
}

/**
 * Urgent Dishub command-center chime for high-priority Siaga broadcasts.
 */
export function playUrgentBroadcastSfx(options?: {force?: boolean}): void {
  if (!options?.force && isPosReportSfxMuted()) return;
  playSynthFallback((ctx) => {
    scheduleTone(ctx, 0.0, 987.77, 0.14, 0.22, 'triangle');
    scheduleTone(ctx, 0.15, 783.99, 0.14, 0.2, 'triangle');
    scheduleTone(ctx, 0.34, 987.77, 0.16, 0.24, 'triangle');
    scheduleTone(ctx, 0.52, 1174.66, 0.22, 0.22, 'sine');
  });
}

/**
 * Gentle 4-note harmonic airport announcement chime (soft PA bell) for CGK/PCB/BTO alerts.
 */
export function playAirportChimeSfx(options?: {force?: boolean}): void {
  if (!options?.force && isPosReportSfxMuted()) return;
  const now = Date.now();
  if (!options?.force && now - lastCategoryPlayMs.airport < 8000) return;
  lastCategoryPlayMs.airport = now;

  playSynthFallback((ctx) => {
    scheduleTone(ctx, 0.0, 587.33, 0.35, 0.11, 'sine'); // D5
    scheduleTone(ctx, 0.22, 739.99, 0.35, 0.11, 'sine'); // F#5
    scheduleTone(ctx, 0.44, 880.0, 0.42, 0.12, 'sine'); // A5
    scheduleTone(ctx, 0.68, 1174.66, 0.65, 0.13, 'sine'); // D6
  });
}

/**
 * Realistic aircraft takeoff spool-up + jet roar (or helicopter rotor for helicopter flights).
 */
export function playFlightTakeoffSfx(options?: {
  force?: boolean;
  aircraftCategory?: AircraftCategory;
}): void {
  if (!options?.force) {
    const now = Date.now();
    if (!canTriggerAutoFlightAudio(now)) return;
    lastCategoryPlayMs.flight = now;
  } else {
    unlockNotificationAudio();
  }

  if (options?.aircraftCategory === 'HELICOPTER') {
    playRealShortAudio(AUDIO_CLIP_PATHS.helicopterRotor, 0.78, playHelicopterRotorSynth);
    return;
  }

  playRealShortAudio(AUDIO_CLIP_PATHS.aircraftTakeoff, 0.78, playAircraftTakeoffSynth);
}

/**
 * Realistic aircraft approach + touchdown + thrust reverser audio (or helicopter rotor for heli).
 */
export function playFlightLandingSfx(options?: {
  force?: boolean;
  aircraftCategory?: AircraftCategory;
}): void {
  if (!options?.force) {
    const now = Date.now();
    if (!canTriggerAutoFlightAudio(now)) return;
    lastCategoryPlayMs.flight = now;
  } else {
    unlockNotificationAudio();
  }

  if (options?.aircraftCategory === 'HELICOPTER') {
    playRealShortAudio(AUDIO_CLIP_PATHS.helicopterRotor, 0.78, playHelicopterRotorSynth);
    return;
  }

  playRealShortAudio(AUDIO_CLIP_PATHS.aircraftLanding, 0.8, playAircraftLandingSynth);
}

/**
 * Realistic helicopter rotor blade-slap sound (13.2 Hz chopper thump) for Pondok Cabe helicopters.
 */
export function playHelicopterRotorSfx(options?: {force?: boolean}): void {
  if (!options?.force) {
    const now = Date.now();
    if (!canTriggerAutoFlightAudio(now)) return;
    lastCategoryPlayMs.flight = now;
  } else {
    unlockNotificationAudio();
  }

  playRealShortAudio(AUDIO_CLIP_PATHS.helicopterRotor, 0.8, playHelicopterRotorSynth);
}

/**
 * Plays authentic notification audio for incoming Posko officer reports:
 * - 'Macet': real car horn
 * - 'Kereta Lewat': real train horn
 * - 'Kejadian Darurat' / 'Padat': crisp 3-pulse Dishub radio alert chime
 * - Other conditions ('Lancar', etc.): clean 2-note chime
 */
export function playPosReportNotificationSfx(
  condition?: TrafficSituationCondition,
  options?: {force?: boolean}
): void {
  if (!options?.force && isPosReportSfxMuted()) return;

  if (condition === 'Macet') {
    playCarHornSfx(options);
    return;
  }

  if (condition === 'Kereta Lewat') {
    playTrainHornSfx('LOKAL_MERAK', options);
    return;
  }

  playSynthFallback((ctx) => {
    if (condition === 'Kejadian Darurat' || condition === 'Padat') {
      scheduleTone(ctx, 0.0, 987.77, 0.14, 0.22, 'triangle');
      scheduleTone(ctx, 0.15, 783.99, 0.14, 0.2, 'triangle');
      scheduleTone(ctx, 0.34, 987.77, 0.16, 0.24, 'triangle');
      scheduleTone(ctx, 0.52, 1174.66, 0.22, 0.22, 'sine');
    } else {
      scheduleTone(ctx, 0.0, 783.99, 0.16, 0.18, 'sine');
      scheduleTone(ctx, 0.16, 1046.5, 0.26, 0.2, 'sine');
    }
  });
}

/**
 * Plays real Adzan audio when entering a scheduled prayer time.
 * Uses Adzan Subuh (Fajr) when prayerId === 'subuh', and regular Adzan for Dzuhur/Ashar/Maghrib/Isya.
 */
export function playPrayerTimeNotificationSfx(
  prayerIdOrOptions?: WajibPrayerId | {force?: boolean},
  maybeOptions?: {force?: boolean}
): void {
  const prayerId: WajibPrayerId =
    typeof prayerIdOrOptions === 'string' ? prayerIdOrOptions : 'dzuhur';
  const options =
    typeof prayerIdOrOptions === 'object' && prayerIdOrOptions !== null
      ? prayerIdOrOptions
      : maybeOptions;

  if (!options?.force && isPosReportSfxMuted()) return;

  const src =
    prayerId === 'subuh' ? AUDIO_CLIP_PATHS.adzanSubuh : AUDIO_CLIP_PATHS.adzanReguler;

  if (typeof window === 'undefined' || typeof Audio === 'undefined') {
    playSynthFallback((ctx) => {
      scheduleTone(ctx, 0.0, 523.25, 0.28, 0.14, 'sine');
      scheduleTone(ctx, 0.22, 659.25, 0.28, 0.15, 'sine');
      scheduleTone(ctx, 0.44, 783.99, 0.34, 0.16, 'sine');
      scheduleTone(ctx, 0.7, 1046.5, 0.55, 0.17, 'sine');
    });
    return;
  }

  stopPrayerAdzanSfx();

  try {
    const audio = new Audio(src);
    audio.preload = 'auto';
    audio.volume = 0.85;
    activeAdzanAudio = audio;
    activeAdzanPrayerId = prayerId;
    notifyAdzanListeners();

    let handledFailure = false;
    const clearIfCurrent = () => {
      if (activeAdzanAudio === audio) {
        activeAdzanAudio = null;
        activeAdzanPrayerId = null;
        notifyAdzanListeners();
      }
    };

    audio.addEventListener('ended', clearIfCurrent, {once: true});
    audio.addEventListener(
      'error',
      () => {
        clearIfCurrent();
        if (!handledFailure) {
          handledFailure = true;
          playSynthFallback((ctx) => {
            scheduleTone(ctx, 0.0, 523.25, 0.28, 0.14, 'sine');
            scheduleTone(ctx, 0.22, 659.25, 0.28, 0.15, 'sine');
            scheduleTone(ctx, 0.44, 783.99, 0.34, 0.16, 'sine');
            scheduleTone(ctx, 0.7, 1046.5, 0.55, 0.17, 'sine');
          });
        }
      },
      {once: true}
    );

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      void playPromise.catch((err: unknown) => {
        clearIfCurrent();
        const errName = err instanceof Error ? err.name : '';
        if (errName !== 'NotAllowedError' && !handledFailure) {
          handledFailure = true;
          playSynthFallback((ctx) => {
            scheduleTone(ctx, 0.0, 523.25, 0.28, 0.14, 'sine');
            scheduleTone(ctx, 0.22, 659.25, 0.28, 0.15, 'sine');
            scheduleTone(ctx, 0.44, 783.99, 0.34, 0.16, 'sine');
            scheduleTone(ctx, 0.7, 1046.5, 0.55, 0.17, 'sine');
          });
        }
      });
    }
  } catch {
    activeAdzanAudio = null;
    activeAdzanPrayerId = null;
    notifyAdzanListeners();
  }
}

/**
 * Distinct railway / commuter horn warning when a train enters 1,500m / 2-min PJL range.
 */
export function playPjlWarningSfx(
  serviceTypeOrOptions?: TrainServiceType | {force?: boolean},
  maybeOptions?: {force?: boolean}
): void {
  const serviceType: TrainServiceType =
    typeof serviceTypeOrOptions === 'string' ? serviceTypeOrOptions : 'LOKAL_MERAK';
  const options =
    typeof serviceTypeOrOptions === 'object' && serviceTypeOrOptions !== null
      ? serviceTypeOrOptions
      : maybeOptions;

  playTrainHornSfx(serviceType, options);
}

/**
 * High-urgency oscillating civil-defense tsunami siren (BMKG InaTEWS alert).
 */
export function playTsunamiSirenSfx(options?: {force?: boolean}): void {
  if (!options?.force && isPosReportSfxMuted()) return;
  const nowMs = Date.now();
  if (!options?.force && nowMs - lastCategoryPlayMs.tsunami < 12_000) return;
  lastCategoryPlayMs.tsunami = nowMs;

  if (options?.force) {
    unlockNotificationAudio();
  }

  playSynthFallback((ctx) => {
    const now = ctx.currentTime;
    const dur = 3.4;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(0.26, now + 0.12);
    master.gain.setValueAtTime(0.26, now + dur - 0.3);
    master.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    master.connect(ctx.destination);

    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(420, now);
    osc1.frequency.exponentialRampToValueAtTime(920, now + 0.9);
    osc1.frequency.exponentialRampToValueAtTime(440, now + 1.75);
    osc1.frequency.exponentialRampToValueAtTime(960, now + 2.65);
    osc1.frequency.exponentialRampToValueAtTime(460, now + dur);

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(210, now);
    osc2.frequency.exponentialRampToValueAtTime(460, now + 0.9);
    osc2.frequency.exponentialRampToValueAtTime(220, now + 1.75);
    osc2.frequency.exponentialRampToValueAtTime(480, now + 2.65);
    osc2.frequency.exponentialRampToValueAtTime(230, now + dur);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, now);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(master);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + dur + 0.04);
    osc2.stop(now + dur + 0.04);

    activeSynthStopFn = () => {
      try {
        master.disconnect();
        osc1.stop();
        osc2.stop();
      } catch {
        // Ignore already stopped
      }
    };
  });
}

/**
 * Rapid 3-pulse fire alarm cadence for Posko geotagged fire reports & VIIRS hotspots.
 */
export function playFireAlarmSfx(options?: {force?: boolean}): void {
  if (!options?.force && isPosReportSfxMuted()) return;
  const nowMs = Date.now();
  if (!options?.force && nowMs - lastCategoryPlayMs.fire < 8_000) return;
  lastCategoryPlayMs.fire = nowMs;

  if (options?.force) {
    unlockNotificationAudio();
  }

  playSynthFallback((ctx) => {
    const pulses = [0.0, 0.32, 0.64, 1.15, 1.47, 1.79];
    pulses.forEach((offset) => {
      scheduleTone(ctx, offset, 880, 0.19, 0.22, 'square');
      scheduleTone(ctx, offset + 0.08, 1174.66, 0.16, 0.2, 'triangle');
    });
  });
}

