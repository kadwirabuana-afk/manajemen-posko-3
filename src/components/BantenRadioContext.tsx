import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  BANTEN_RADIO_STATIONS,
  type BantenRadioStation,
} from '../lib/bantenRadioStations';
import {isSafeHttpsUrl, sanitizeText} from '../lib/validation';

const STORAGE_STATION_KEY = 'dishub_banten_radio_station_id';
const STORAGE_VOLUME_KEY = 'dishub_banten_radio_volume';
const STORAGE_CUSTOM_URL_KEY = 'dishub_banten_radio_custom_url';

interface BantenRadioContextValue {
  stations: BantenRadioStation[];
  currentStation: BantenRadioStation;
  isPlaying: boolean;
  isBuffering: boolean;
  errorMessage: string | null;
  volume: number;
  drawerOpen: boolean;
  customUrl: string;
  setDrawerOpen: (open: boolean) => void;
  selectAndPlayStation: (station: BantenRadioStation) => Promise<void>;
  togglePlayPause: () => Promise<void>;
  stopRadio: () => void;
  playNextStation: () => Promise<void>;
  playPreviousStation: () => Promise<void>;
  setVolume: (vol: number) => void;
  playCustomStreamUrl: (url: string, label?: string) => Promise<void>;
}

const BantenRadioContext = createContext<BantenRadioContextValue | null>(null);

export function BantenRadioProvider({children}: {children: React.ReactNode}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [customUrl, setCustomUrl] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_CUSTOM_URL_KEY) || '';
    } catch {
      return '';
    }
  });

  const stations = useMemo(() => {
    if (customUrl && isSafeHttpsUrl(customUrl)) {
      return [
        ...BANTEN_RADIO_STATIONS,
        {
          id: 'custom-banten-stream',
          name: 'Streaming Kustom Petugas',
          frequency: 'HTTPS',
          city: 'Banten',
          category: 'Musik' as const,
          tagline: customUrl,
          streamUrl: customUrl,
        },
      ];
    }
    return BANTEN_RADIO_STATIONS;
  }, [customUrl]);

  const [currentStation, setCurrentStation] = useState<BantenRadioStation>(() => {
    try {
      const savedId = localStorage.getItem(STORAGE_STATION_KEY);
      if (savedId) {
        const found = BANTEN_RADIO_STATIONS.find((s) => s.id === savedId);
        if (found) return found;
      }
    } catch {
      // Ignore storage access errors
    }
    return BANTEN_RADIO_STATIONS[0];
  });

  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [volume, setVolumeState] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(STORAGE_VOLUME_KEY));
      if (Number.isFinite(saved) && saved >= 0 && saved <= 1) return saved;
    } catch {
      // Ignore storage errors
    }
    return 0.85;
  });

  const currentStationRef = useRef(currentStation);
  currentStationRef.current = currentStation;
  const stationsRef = useRef(stations);
  stationsRef.current = stations;
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;

  const updateMediaSession = useCallback(
    (station: BantenRadioStation, playing: boolean) => {
      if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
      try {
        if (typeof MediaMetadata !== 'undefined') {
          navigator.mediaSession.metadata = new MediaMetadata({
            title: `${station.name} (${station.frequency})`,
            artist: `${station.city} · ${station.category}`,
            album: 'Radio PoskoLalin Dishub Banten',
            artwork: [
              {src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png'},
              {src: '/assets/dishub-banten-logo.png', sizes: '512x512', type: 'image/png'},
            ],
          });
        }
        navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
      } catch {
        // Ignore MediaSession unsupported metadata errors
      }
    },
    []
  );

  const playStreamInternal = useCallback(
    async (station: BantenRadioStation) => {
      const audio = audioRef.current;
      if (!audio) return;

      setErrorMessage(null);
      setIsBuffering(true);
      setCurrentStation(station);
      try {
        localStorage.setItem(STORAGE_STATION_KEY, station.id);
      } catch {
        // Ignore storage errors
      }

      if (audio.src !== station.streamUrl) {
        audio.src = station.streamUrl;
        audio.load();
      }
      audio.volume = volume;
      updateMediaSession(station, true);

      try {
        await audio.play();
        setIsPlaying(true);
        setIsBuffering(false);
        updateMediaSession(station, true);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setIsPlaying(false);
        setIsBuffering(false);
        updateMediaSession(station, false);
        if (msg.toLowerCase().includes('notallowed') || msg.toLowerCase().includes('gesture')) {
          setErrorMessage('Ketuk tombol Putar untuk memulai audio radio.');
        } else {
          setErrorMessage(
            `Siaran "${station.name}" sedang gangguan atau tidak dapat dijangkau. Coba stasiun Banten lain.`
          );
        }
      }
    },
    [volume, updateMediaSession]
  );

  const selectAndPlayStation = useCallback(
    async (station: BantenRadioStation) => {
      await playStreamInternal(station);
    },
    [playStreamInternal]
  );

  const togglePlayPause = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlayingRef.current || !audio.paused) {
      audio.pause();
      setIsPlaying(false);
      setIsBuffering(false);
      updateMediaSession(currentStationRef.current, false);
      return;
    }

    await playStreamInternal(currentStationRef.current);
  }, [playStreamInternal, updateMediaSession]);

  const stopRadio = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    setIsPlaying(false);
    setIsBuffering(false);
    setErrorMessage(null);
    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
      try {
        navigator.mediaSession.playbackState = 'none';
      } catch {
        // Ignore
      }
    }
  }, []);

  const playNextStation = useCallback(async () => {
    const list = stationsRef.current;
    const idx = list.findIndex((s) => s.id === currentStationRef.current.id);
    const next = list[(idx + 1) % list.length];
    if (next) await playStreamInternal(next);
  }, [playStreamInternal]);

  const playPreviousStation = useCallback(async () => {
    const list = stationsRef.current;
    const idx = list.findIndex((s) => s.id === currentStationRef.current.id);
    const prevIdx = idx <= 0 ? list.length - 1 : idx - 1;
    const prev = list[prevIdx];
    if (prev) await playStreamInternal(prev);
  }, [playStreamInternal]);

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setVolumeState(clamped);
    if (audioRef.current) {
      audioRef.current.volume = clamped;
    }
    try {
      localStorage.setItem(STORAGE_VOLUME_KEY, String(clamped));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const playCustomStreamUrl = useCallback(
    async (rawUrl: string, label = 'Streaming Kustom Banten') => {
      const clean = sanitizeText(rawUrl, 400);
      if (!isSafeHttpsUrl(clean)) {
        setErrorMessage('URL streaming harus diawali https:// agar aman diputar di aplikasi.');
        return;
      }
      setCustomUrl(clean);
      try {
        localStorage.setItem(STORAGE_CUSTOM_URL_KEY, clean);
      } catch {
        // Ignore
      }
      await playStreamInternal({
        id: 'custom-banten-stream',
        name: sanitizeText(label, 60) || 'Streaming Kustom Banten',
        frequency: 'HTTPS',
        city: 'Banten',
        category: 'Musik',
        tagline: clean,
        streamUrl: clean,
      });
    },
    [playStreamInternal]
  );

  // Sync volume on mount
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
    }
  }, [volume]);

  // Register Media Session handlers for background/lockscreen playback control
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    const safeHandle = (action: MediaSessionAction, handler: () => void) => {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        // Action unsupported in this browser
      }
    };

    safeHandle('play', () => {
      void playStreamInternal(currentStationRef.current);
    });
    safeHandle('pause', () => {
      audioRef.current?.pause();
      setIsPlaying(false);
      setIsBuffering(false);
      updateMediaSession(currentStationRef.current, false);
    });
    safeHandle('stop', () => {
      stopRadio();
    });
    safeHandle('nexttrack', () => {
      void playNextStation();
    });
    safeHandle('previoustrack', () => {
      void playPreviousStation();
    });

    return () => {
      try {
        ms.setActionHandler('play', null);
        ms.setActionHandler('pause', null);
        ms.setActionHandler('stop', null);
        ms.setActionHandler('nexttrack', null);
        ms.setActionHandler('previoustrack', null);
      } catch {
        // Ignore cleanup failures
      }
    };
  }, [playStreamInternal, stopRadio, playNextStation, playPreviousStation, updateMediaSession]);

  // Keep Media Session fresh when switching visibility / returning from background
  useEffect(() => {
    const onVisibility = () => {
      if (isPlayingRef.current) {
        updateMediaSession(currentStationRef.current, true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [updateMediaSession]);

  const value = useMemo<BantenRadioContextValue>(
    () => ({
      stations,
      currentStation,
      isPlaying,
      isBuffering,
      errorMessage,
      volume,
      drawerOpen,
      customUrl,
      setDrawerOpen,
      selectAndPlayStation,
      togglePlayPause,
      stopRadio,
      playNextStation,
      playPreviousStation,
      setVolume,
      playCustomStreamUrl,
    }),
    [
      stations,
      currentStation,
      isPlaying,
      isBuffering,
      errorMessage,
      volume,
      drawerOpen,
      customUrl,
      selectAndPlayStation,
      togglePlayPause,
      stopRadio,
      playNextStation,
      playPreviousStation,
      setVolume,
      playCustomStreamUrl,
    ]
  );

  return (
    <BantenRadioContext.Provider value={value}>
      {/* Persistent background-capable audio element kept mounted across all tabs */}
      <audio
        ref={audioRef}
        playsInline
        preload="none"
        onPlaying={() => {
          setIsPlaying(true);
          setIsBuffering(false);
          setErrorMessage(null);
          updateMediaSession(currentStationRef.current, true);
        }}
        onWaiting={() => {
          setIsBuffering(true);
        }}
        onPause={() => {
          setIsPlaying(false);
          setIsBuffering(false);
          updateMediaSession(currentStationRef.current, false);
        }}
        onError={() => {
          setIsPlaying(false);
          setIsBuffering(false);
          setErrorMessage(
            `Koneksi siaran "${currentStationRef.current.name}" terputus. Pilih stasiun lain atau tekan Putar lagi.`
          );
          updateMediaSession(currentStationRef.current, false);
        }}
      />
      {children}
    </BantenRadioContext.Provider>
  );
}

export function useBantenRadio() {
  const ctx = useContext(BantenRadioContext);
  if (!ctx) {
    throw new Error('useBantenRadio must be used inside BantenRadioProvider');
  }
  return ctx;
}
