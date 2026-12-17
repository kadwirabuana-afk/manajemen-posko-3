import React, {useEffect, useRef, useState} from 'react';
import {
  Bell,
  BellOff,
  CheckCircle2,
  Clock,
  Compass,
  Crosshair,
  MapPin,
  MoonStar,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import {type Posko} from '../types/posko';
import {
  type ComputedPrayerSchedule,
  type PrayerLocationTarget,
  type WajibPrayerId,
} from '../lib/prayerSchedule';
import {
  isPrayerAdzanPlaying,
  stopPrayerAdzanSfx,
  subscribeAdzanPlayback,
} from '../lib/notificationSfx';

interface PrayerScheduleWidgetProps {
  variant?: 'header-pill' | 'card';
  schedule: ComputedPrayerSchedule;
  poskos: Posko[];
  assignedPosko?: Posko | null;
  locationPref: string;
  onChangeLocationPref: (pref: string) => void;
  gpsLoading?: boolean;
  gpsAvailable?: boolean;
  onRequestGpsLocation?: () => void;
  prayerNotifEnabled: boolean;
  onTogglePrayerNotif: () => void;
  browserNotifPerm?: NotificationPermission | 'unsupported';
  onRequestBrowserNotif?: () => void;
  onTestPrayerAlert?: (prayerId?: WajibPrayerId) => void;
  onFocusLocationOnMap?: (lat: number, lng: number, label: string) => void;
  externalOpenNonce?: number;
}

function shortenLocationLabel(location: PrayerLocationTarget): string {
  if (location.source === 'gps') return 'GPS';
  if (location.source === 'assigned') return location.label.split('·')[0].trim();
  if (location.source === 'posko') return location.label.split('·')[0].trim();
  return 'Serang';
}

export function PrayerScheduleWidget({
  variant = 'header-pill',
  schedule,
  poskos,
  assignedPosko = null,
  locationPref,
  onChangeLocationPref,
  gpsLoading = false,
  gpsAvailable = false,
  onRequestGpsLocation,
  prayerNotifEnabled,
  onTogglePrayerNotif,
  browserNotifPerm = 'unsupported',
  onRequestBrowserNotif,
  onTestPrayerAlert,
  onFocusLocationOnMap,
  externalOpenNonce = 0,
}: PrayerScheduleWidgetProps) {
  const [open, setOpen] = useState(false);
  const [adzanPlaying, setAdzanPlaying] = useState<boolean>(() => isPrayerAdzanPlaying());
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setAdzanPlaying(isPrayerAdzanPlaying());
    return subscribeAdzanPlayback((playing) => {
      setAdzanPlaying(playing);
    });
  }, []);

  useEffect(() => {
    if (externalOpenNonce > 0) {
      setOpen(true);
    }
  }, [externalOpenNonce]);

  useEffect(() => {
    if (!open || variant !== 'header-pill') return;
    const onPointerDown = (ev: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(ev.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [open, variant]);

  const {arrivedPrayer, nextPrayer, entries, location, dateLabel, timeZoneLabel} = schedule;
  const shortLoc = shortenLocationLabel(location);

  const panelBody = (
    <div className="space-y-3 text-xs">
      {/* Header */}
      <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-200/80 dark:border-stone-800">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            <MoonStar className="w-3.5 h-3.5 shrink-0" />
            <span>Jadwal Sholat Sesuai Lokasi</span>
          </div>
          <div className="text-sm font-bold text-slate-900 dark:text-stone-100 truncate mt-0.5">
            {location.label}
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-slate-500 dark:text-stone-400 mt-0.5">
            <span>{dateLabel} · {timeZoneLabel}</span>
            <span className="font-mono tabular-nums">
              {location.lat.toFixed(4)}, {location.lng.toFixed(4)}
            </span>
          </div>
        </div>
        {variant === 'header-pill' && (
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Tutup jadwal sholat"
            className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Live Arrival or Next Prayer Banner */}
      {arrivedPrayer ? (
        <div className="rounded-xl bg-emerald-600 text-white px-3 py-2 flex items-center justify-between gap-2 shadow-sm">
          <div className="min-w-0">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-100">
              Waktu Sholat Telah Tiba
            </div>
            <div className="text-sm font-extrabold truncate">
              {arrivedPrayer.name} · {arrivedPrayer.time} {timeZoneLabel}
            </div>
          </div>
          <CheckCircle2 className="w-5 h-5 text-emerald-100 shrink-0" />
        </div>
      ) : (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/80 px-3 py-2 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              Sholat Berikutnya {nextPrayer.isTomorrow ? '(Besok)' : ''}
            </div>
            <div className="text-sm font-extrabold text-emerald-950 dark:text-emerald-100">
              {nextPrayer.name} ·{' '}
              <span className="font-mono tabular-nums">
                {nextPrayer.time} {timeZoneLabel}
              </span>
            </div>
          </div>
          <span className="px-2 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-bold whitespace-nowrap shrink-0">
            {nextPrayer.countdownLabel}
          </span>
        </div>
      )}

      {/* Location Selector */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-stone-400">
            Titik Lokasi Jadwal
          </label>
          {onFocusLocationOnMap && (
            <button
              type="button"
              onClick={() => onFocusLocationOnMap(location.lat, location.lng, location.label)}
              className="inline-flex items-center gap-1 text-[10px] font-bold text-[#EA580C] hover:underline cursor-pointer"
            >
              <MapPin className="w-3 h-3" />
              <span>Fokus Peta</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {onRequestGpsLocation && (
            <button
              type="button"
              onClick={() => {
                onChangeLocationPref('gps');
                onRequestGpsLocation();
              }}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 border cursor-pointer transition-colors ${
                location.source === 'gps'
                  ? 'bg-emerald-600 text-white border-emerald-700'
                  : 'bg-slate-50 dark:bg-stone-800 text-slate-700 dark:text-stone-200 border-slate-200 dark:border-stone-700 hover:bg-slate-100'
              }`}
            >
              <Crosshair className={`w-3 h-3 ${gpsLoading ? 'animate-spin' : ''}`} />
              <span>{gpsAvailable ? 'GPS Saya' : 'Pakai GPS'}</span>
            </button>
          )}

          {assignedPosko && (
            <button
              type="button"
              onClick={() => onChangeLocationPref('assigned')}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 border cursor-pointer transition-colors ${
                location.source === 'assigned'
                  ? 'bg-[#EA580C] text-white border-[#C2410C]'
                  : 'bg-slate-50 dark:bg-stone-800 text-slate-700 dark:text-stone-200 border-slate-200 dark:border-stone-700 hover:bg-slate-100'
              }`}
            >
              <Compass className="w-3 h-3" />
              <span>Posko Saya ({assignedPosko.code})</span>
            </button>
          )}
        </div>

        <select
          aria-label="Pilih titik lokasi jadwal sholat"
          value={locationPref}
          onChange={(e) => {
            const next = e.target.value;
            onChangeLocationPref(next);
            if (next === 'gps') {
              onRequestGpsLocation?.();
            }
          }}
          className="w-full px-2.5 py-1.5 text-xs font-semibold bg-slate-50 dark:bg-stone-800 border border-slate-200 dark:border-stone-700 rounded-lg text-slate-900 dark:text-stone-100"
        >
          <option value="auto">Otomatis (Posko Tugas / GPS / Serang)</option>
          <option value="gps">GPS Perangkat Saat Ini</option>
          {assignedPosko && (
            <option value="assigned">
              Posko Penugasan ({assignedPosko.code} · {assignedPosko.name})
            </option>
          )}
          <option value="default">Kota Serang · Posko Induk Banten</option>
          {poskos.map((p) => (
            <option key={p.id} value={`posko:${p.id}`}>
              {p.code} · {p.name}
            </option>
          ))}
        </select>
      </div>

      {/* 5 Daily Wajib Times + Imsak/Terbit */}
      <div className="space-y-1.5">
        <div className="grid grid-cols-5 gap-1">
          {entries
            .filter((e) => e.isWajib)
            .map((entry) => {
              const isArrived = arrivedPrayer?.id === entry.id;
              const isNext = !isArrived && nextPrayer.id === entry.id && !nextPrayer.isTomorrow;
              return (
                <div
                  key={entry.id}
                  className={`rounded-xl px-1.5 py-2 text-center border transition-colors ${
                    isArrived
                      ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                      : isNext
                        ? 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-950 dark:text-emerald-100 border-emerald-400 dark:border-emerald-700'
                        : 'bg-slate-50/90 dark:bg-stone-800/80 text-slate-800 dark:text-stone-200 border-slate-200/70 dark:border-stone-700/70'
                  }`}
                >
                  <div
                    className={`text-[10px] font-bold ${
                      isArrived
                        ? 'text-emerald-100'
                        : isNext
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-slate-500 dark:text-stone-400'
                    }`}
                  >
                    {entry.name}
                  </div>
                  <div className="text-xs font-extrabold font-mono tabular-nums mt-0.5">
                    {entry.time}
                  </div>
                </div>
              );
            })}
        </div>

        <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-stone-400 px-1">
          {entries
            .filter((e) => !e.isWajib)
            .map((entry) => (
              <span key={entry.id} className="font-mono tabular-nums">
                {entry.name}: <strong className="text-slate-700 dark:text-stone-200">{entry.time}</strong>
              </span>
            ))}
          <span>Standar Kemenag RI</span>
        </div>
      </div>

      {/* Prayer Notification Controls */}
      <div className="pt-2 border-t border-slate-200/80 dark:border-stone-800 flex flex-wrap items-center justify-between gap-1.5">
        <button
          type="button"
          onClick={onTogglePrayerNotif}
          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 border cursor-pointer ${
            prayerNotifEnabled
              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
              : 'bg-slate-100 dark:bg-stone-800 text-slate-500 dark:text-stone-400 border-slate-200 dark:border-stone-700'
          }`}
        >
          {prayerNotifEnabled ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
          <span>{prayerNotifEnabled ? 'Notif Sholat Aktif' : 'Notif Nonaktif'}</span>
        </button>

        <div className="flex flex-wrap items-center gap-1.5">
          {browserNotifPerm === 'default' && onRequestBrowserNotif && (
            <button
              type="button"
              onClick={onRequestBrowserNotif}
              className="px-2 py-1.5 rounded-lg text-[10px] font-bold bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-800 cursor-pointer"
            >
              Izin Notif Browser
            </button>
          )}
          {adzanPlaying && (
            <button
              type="button"
              onClick={() => stopPrayerAdzanSfx()}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-rose-50 dark:bg-rose-950/70 hover:bg-rose-100 text-rose-700 dark:text-rose-200 border border-rose-300 dark:border-rose-800 inline-flex items-center gap-1 cursor-pointer"
            >
              <Square className="w-3 h-3 fill-current" />
              <span>Stop Adzan</span>
            </button>
          )}
          {onTestPrayerAlert && (
            <>
              <button
                type="button"
                onClick={() => onTestPrayerAlert(nextPrayer.id)}
                title={`Putar suara Adzan ${nextPrayer.id === 'subuh' ? 'Subuh' : 'Reguler'}`}
                className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-stone-800 hover:bg-slate-200 dark:hover:bg-stone-700 text-slate-800 dark:text-stone-100 border border-slate-200 dark:border-stone-700 inline-flex items-center gap-1 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Tes Adzan</span>
              </button>
              <button
                type="button"
                onClick={() => onTestPrayerAlert('subuh')}
                title="Putar suara khusus Adzan Subuh"
                className="px-2 py-1.5 rounded-lg text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 inline-flex items-center gap-1 cursor-pointer"
              >
                <Volume2 className="w-3 h-3" />
                <span>Subuh</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );

  if (variant === 'card') {
    return (
      <div className="dishub-apk-card p-4 backdrop-blur-md">
        {panelBody}
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        title={`Jadwal Sholat ${location.label} — Berikutnya ${nextPrayer.name} ${nextPrayer.time} ${timeZoneLabel} (${nextPrayer.countdownLabel})`}
        className={`h-8 px-2 rounded-full border backdrop-blur-sm inline-flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
          arrivedPrayer
            ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-400 shadow-sm'
            : 'bg-white/55 dark:bg-stone-900/55 hover:bg-white/80 dark:hover:bg-stone-800/80 text-slate-900 dark:text-stone-100 border-white/65 dark:border-stone-700/60'
        }`}
      >
        <MoonStar
          className={`w-3.5 h-3.5 shrink-0 ${
            arrivedPrayer ? 'text-amber-200 animate-pulse' : 'text-emerald-700 dark:text-emerald-400'
          }`}
        />
        <span className="font-bold">
          {arrivedPrayer ? arrivedPrayer.name : nextPrayer.name}
        </span>
        <span className="font-mono tabular-nums font-bold">
          {arrivedPrayer ? arrivedPrayer.time : nextPrayer.time}
        </span>
        <span
          className={`hidden 2xl:inline text-[10px] font-medium max-w-[96px] truncate ${
            arrivedPrayer ? 'text-emerald-100' : 'text-slate-500 dark:text-stone-400'
          }`}
        >
          · {shortLoc}
        </span>
        <Clock
          className={`w-3 h-3 hidden 2xl:inline ${
            arrivedPrayer ? 'text-emerald-100' : 'text-slate-400'
          }`}
        />
      </button>

      {open && (
        <div className="absolute right-0 top-11 w-[345px] max-w-[calc(100vw-1.5rem)] max-h-[82vh] overflow-y-auto bg-white/92 dark:bg-stone-950/92 backdrop-blur-xl border border-white/75 dark:border-stone-700/75 rounded-2xl shadow-2xl p-3.5 z-50">
          {panelBody}
        </div>
      )}
    </div>
  );
}
