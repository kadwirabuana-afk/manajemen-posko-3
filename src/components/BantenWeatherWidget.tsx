import React, {useMemo, useState} from 'react';
import {
  AlertTriangle,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  Compass,
  Droplets,
  MapPin,
  RefreshCw,
  Sun,
  Waves,
  Wind,
  X,
} from 'lucide-react';
import {
  WAVE_ALERT_THRESHOLD_METERS,
  findNearestWeatherForPosko,
  type BantenWeatherSnapshot,
  type LandWeatherObservation,
  type MarineWaveObservation,
  type WeatherCategory,
  type WeatherHazardAlert,
} from '../lib/bantenWeather';

export function WeatherCategoryIcon({
  category,
  className = 'w-4 h-4',
}: {
  category: WeatherCategory;
  className?: string;
}) {
  switch (category) {
    case 'badai_petir':
      return <CloudLightning className={`${className} text-red-600 dark:text-red-400`} />;
    case 'hujan_lebat':
      return <CloudRain className={`${className} text-red-600 dark:text-red-400`} />;
    case 'hujan_sedang':
      return <CloudRain className={`${className} text-sky-600 dark:text-sky-400`} />;
    case 'hujan_ringan':
      return <CloudDrizzle className={`${className} text-sky-600 dark:text-sky-400`} />;
    case 'gerimis':
      return <CloudDrizzle className={`${className} text-slate-600 dark:text-slate-300`} />;
    case 'kabut':
      return <CloudFog className={`${className} text-slate-500 dark:text-slate-400`} />;
    case 'berawan':
      return <CloudSun className={`${className} text-amber-500 dark:text-amber-300`} />;
    case 'cerah':
    default:
      return <Sun className={`${className} text-amber-500 dark:text-amber-300`} />;
  }
}

function getWaveBadgeTone(zone: MarineWaveObservation): string {
  if (zone.hazardLevel === 'ekstrem') {
    return 'bg-red-600 text-white border-red-700';
  }
  if (zone.isHighWave) {
    return 'bg-red-100 text-red-900 border-red-300 dark:bg-red-950/70 dark:text-red-200 dark:border-red-800';
  }
  if (zone.hazardLevel === 'waspada') {
    return 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-800';
  }
  return 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/50 dark:text-sky-200 dark:border-sky-800';
}

export const WeatherHazardAlertBanner: React.FC<{
  alerts: WeatherHazardAlert[];
  dismissedIds: Set<string>;
  onDismissAlert: (id: string) => void;
  onFocusAlert?: (alert: WeatherHazardAlert) => void;
  onOpenDetail?: () => void;
  compact?: boolean;
}> = ({alerts, dismissedIds, onDismissAlert, onFocusAlert, onOpenDetail, compact = false}) => {
  const visible = useMemo(
    () => alerts.filter((a) => !dismissedIds.has(a.id)),
    [alerts, dismissedIds]
  );

  if (visible.length === 0) return null;
  const primary = visible[0];
  const isWave = primary.kind === 'HIGH_WAVE';
  const isExtreme = primary.severity === 'ekstrem';

  return (
    <div
      role="alert"
      className={`pointer-events-auto rounded-2xl border backdrop-blur-md shadow-md ${
        isExtreme
          ? 'bg-red-700/95 text-white border-red-400/70'
          : isWave
            ? 'bg-amber-950/92 text-amber-50 border-amber-400/70'
            : 'bg-red-600/92 text-white border-red-300/70'
      } ${compact ? 'px-3 py-2 text-[11px]' : 'px-3.5 py-2 text-xs'}`}
    >
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            {isWave ? (
              <Waves className="w-4 h-4 text-amber-300" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-300" />
            )}
          </div>
          <div className="min-w-0">
            <div className="font-bold flex flex-wrap items-center gap-x-2 gap-y-0.5 leading-snug">
              <span className="uppercase tracking-wide text-[10px] text-amber-200">
                {isWave ? 'Peringatan Gelombang Tinggi' : 'Peringatan Hujan Lebat'}
              </span>
              <span className="truncate">{primary.headline}</span>
              <span className="font-mono tabular-nums font-extrabold text-amber-200">
                {primary.metricValue}
              </span>
              {visible.length > 1 && (
                <span className="text-[10px] font-semibold text-white/85">
                  (+{visible.length - 1} peringatan lain)
                </span>
              )}
            </div>
            {!compact && (
              <div className="text-[11px] text-white/90 truncate">{primary.detail}</div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onFocusAlert && (
            <button
              type="button"
              onClick={() => onFocusAlert(primary)}
              className="px-2.5 py-1 rounded-lg bg-white text-slate-900 hover:bg-slate-100 text-[11px] font-bold whitespace-nowrap cursor-pointer"
            >
              Lihat Peta
            </button>
          )}
          {onOpenDetail && (
            <button
              type="button"
              onClick={onOpenDetail}
              className="hidden sm:inline-flex px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold whitespace-nowrap cursor-pointer"
            >
              Ringkasan
            </button>
          )}
          <button
            type="button"
            onClick={() => onDismissAlert(primary.id)}
            aria-label="Tutup peringatan cuaca"
            className="p-1 rounded-lg text-white/80 hover:text-white hover:bg-white/15 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

export const BantenWeatherHeaderPill: React.FC<{
  snapshot: BantenWeatherSnapshot | null;
  loading?: boolean;
  onOpenModal: () => void;
}> = ({snapshot, loading = false, onOpenModal}) => {
  const regions = snapshot?.regions || [];
  const marineZones = snapshot?.marineZones || [];
  const alerts = snapshot?.alerts || [];

  const avgTemp =
    regions.length > 0
      ? Math.round(regions.reduce((sum, r) => sum + r.temperatureC, 0) / regions.length)
      : null;
  const maxWave =
    marineZones.length > 0
      ? Math.max(...marineZones.map((z) => z.waveHeightMeters))
      : null;
  const hasAlerts = alerts.length > 0;
  const leadRegion = regions[0];

  return (
    <button
      type="button"
      onClick={onOpenModal}
      title="Buka Ringkasan Cuaca Darat & Gelombang Laut Provinsi Banten (Open-Meteo & BMKG)"
      className={`h-8 px-2 rounded-full border backdrop-blur-sm inline-flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
        hasAlerts
          ? 'bg-red-600/90 hover:bg-red-700 text-white border-red-300/80 shadow-xs'
          : 'bg-white/55 dark:bg-stone-900/55 hover:bg-white/80 dark:hover:bg-stone-800/80 text-slate-900 dark:text-stone-100 border-white/65 dark:border-stone-700/60'
      }`}
    >
      {hasAlerts ? (
        <AlertTriangle className="w-3.5 h-3.5 text-amber-200 shrink-0" />
      ) : leadRegion ? (
        <WeatherCategoryIcon category={leadRegion.category} className="w-3.5 h-3.5 shrink-0" />
      ) : (
        <CloudSun className={`w-3.5 h-3.5 text-sky-600 shrink-0 ${loading ? 'animate-pulse' : ''}`} />
      )}
      <span className="font-mono tabular-nums">
        {avgTemp !== null ? `${avgTemp}°C` : 'Cuaca'}
      </span>
      {maxWave !== null && (
        <span
          className={`hidden md:inline font-mono tabular-nums ${
            hasAlerts ? 'text-amber-100' : 'text-sky-700 dark:text-sky-300'
          }`}
        >
          · {maxWave.toFixed(1)}m
        </span>
      )}
      {hasAlerts && (
        <span className="hidden 2xl:inline text-[10px] font-bold uppercase tracking-wide text-amber-200">
          · Siaga ({alerts.length})
        </span>
      )}
    </button>
  );
};

export const BantenWeatherDetailContent: React.FC<{
  snapshot: BantenWeatherSnapshot | null;
  loading?: boolean;
  onRefresh?: () => void;
  onFocusLocation?: (lat: number, lng: number, label: string) => void;
  compact?: boolean;
}> = ({snapshot, loading = false, onRefresh, onFocusLocation, compact = false}) => {
  const [tab, setTab] = useState<'darat' | 'laut'>('darat');
  const regions = snapshot?.regions || [];
  const marineZones = snapshot?.marineZones || [];
  const alerts = snapshot?.alerts || [];

  const maxWave = useMemo(
    () => (marineZones.length > 0 ? Math.max(...marineZones.map((z) => z.waveHeightMeters)) : 0),
    [marineZones]
  );
  const heavyRainCount = useMemo(
    () => regions.filter((r) => r.isHeavyRain).length,
    [regions]
  );

  return (
    <div className="space-y-3">
      {/* Header Metadata + Refresh */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/80 dark:border-stone-800">
        <div className="min-w-0">
          <div className="text-xs font-bold text-slate-900 dark:text-stone-100 flex items-center gap-1.5">
            <CloudSun className="w-4 h-4 text-sky-600 shrink-0" />
            <span>Cuaca &amp; Gelombang Laut Provinsi Banten</span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-stone-400 truncate mt-0.5">
            {snapshot
              ? `${snapshot.sourceSummary} · Update ${snapshot.fetchedAtWib}`
              : 'Mengambil data Open-Meteo & BMKG...'}
          </div>
        </div>
        {onRefresh && (
          <button
            type="button"
            disabled={loading}
            onClick={onRefresh}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-stone-700 bg-slate-50 dark:bg-stone-800 hover:bg-slate-100 dark:hover:bg-stone-700 text-xs font-semibold text-slate-800 dark:text-stone-100 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-sky-600 ${loading ? 'animate-spin' : ''}`} />
            <span>Perbarui</span>
          </button>
        )}
      </div>

      {/* Status Alert Strip */}
      {alerts.length > 0 ? (
        <div className="rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/60 p-2.5 space-y-1">
          <div className="text-xs font-bold text-red-900 dark:text-red-100 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
            <span>{alerts.length} Peringatan Cuaca / Gelombang Aktif</span>
          </div>
          {alerts.slice(0, 3).map((al) => (
            <div
              key={al.id}
              className="text-[11px] text-red-800 dark:text-red-200 flex items-center justify-between gap-2"
            >
              <span className="truncate">
                {al.headline} ({al.metricValue})
              </span>
              {onFocusLocation && (
                <button
                  type="button"
                  onClick={() => onFocusLocation(al.lat, al.lng, al.targetName)}
                  className="text-[10px] font-bold underline text-red-900 dark:text-red-100 shrink-0 cursor-pointer"
                >
                  Peta
                </button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/75 dark:bg-emerald-950/35 px-3 py-2 text-[11px] text-emerald-900 dark:text-emerald-200 flex items-center justify-between gap-2">
          <span>
            Kondisi umum kondusif · Tidak ada hujan lebat maupun gelombang &gt; 1,5 m saat ini.
          </span>
          <span className="font-mono tabular-nums font-bold shrink-0">
            Maks {maxWave.toFixed(1)} m
          </span>
        </div>
      )}

      {/* Segmented Switch: 8 Wilayah Darat vs 5 Perairan */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-stone-900 border border-slate-200 dark:border-stone-800">
        <button
          type="button"
          onClick={() => setTab('darat')}
          className={`py-1.5 px-2.5 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
            tab === 'darat'
              ? 'bg-white dark:bg-stone-800 text-slate-900 dark:text-white shadow-2xs'
              : 'text-slate-600 dark:text-stone-400 hover:text-slate-900'
          }`}
        >
          <CloudSun className="w-3.5 h-3.5 text-amber-500" />
          <span>8 Wilayah Darat</span>
          {heavyRainCount > 0 && (
            <span className="font-mono tabular-nums text-[10px] text-red-600 dark:text-red-400">
              ({heavyRainCount} lebat)
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setTab('laut')}
          className={`py-1.5 px-2.5 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
            tab === 'laut'
              ? 'bg-white dark:bg-stone-800 text-sky-800 dark:text-sky-300 shadow-2xs'
              : 'text-slate-600 dark:text-stone-400 hover:text-slate-900'
          }`}
        >
          <Waves className="w-3.5 h-3.5 text-sky-600" />
          <span>5 Perairan Laut</span>
          {maxWave > WAVE_ALERT_THRESHOLD_METERS && (
            <span className="font-mono tabular-nums text-[10px] text-red-600 dark:text-red-400">
              ({maxWave.toFixed(1)}m)
            </span>
          )}
        </button>
      </div>

      {/* Loading skeleton or empty state */}
      {(!snapshot || (regions.length === 0 && marineZones.length === 0)) && (
        <div className="rounded-xl border border-slate-200 dark:border-stone-800 p-4 text-center text-xs text-slate-500 dark:text-stone-400">
          {loading
            ? 'Memuat data cuaca & tinggi gelombang Provinsi Banten...'
            : snapshot?.errorMessage || 'Belum ada data cuaca tersedia.'}
        </div>
      )}

      {/* Tab 1: 8 Banten Land Regions */}
      {tab === 'darat' && regions.length > 0 && (
        <div className={`grid gap-2 ${compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
          {regions.map((r) => (
            <div
              key={r.id}
              className={`rounded-xl border p-2.5 space-y-1.5 ${
                r.isHeavyRain
                  ? 'border-red-300 dark:border-red-800 bg-red-50/70 dark:bg-red-950/35'
                  : 'border-slate-200 dark:border-stone-800 bg-white/80 dark:bg-stone-900/60'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-stone-100 truncate">
                    {r.name}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-stone-400 truncate">
                    {r.areaLabel}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <WeatherCategoryIcon category={r.category} className="w-4 h-4" />
                  <span className="text-sm font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                    {Math.round(r.temperatureC)}°C
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span
                  className={`font-semibold ${
                    r.isHeavyRain
                      ? 'text-red-700 dark:text-red-300'
                      : 'text-slate-700 dark:text-stone-200'
                  }`}
                >
                  {r.conditionLabel}
                  {r.bmkgConditionLabel ? ` · BMKG: ${r.bmkgConditionLabel}` : ''}
                </span>
                {onFocusLocation && (
                  <button
                    type="button"
                    onClick={() => onFocusLocation(r.lat, r.lng, r.name)}
                    className="text-[10px] font-semibold text-sky-700 dark:text-sky-400 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    <MapPin className="w-3 h-3" />
                    <span>Peta</span>
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-stone-800/80 text-[10px] font-mono tabular-nums text-slate-600 dark:text-stone-300">
                <span className="inline-flex items-center gap-1">
                  <Droplets className="w-3 h-3 text-sky-600" />
                  {r.precipitationMm.toFixed(1)} mm · RH {r.humidityPct}%
                </span>
                <span className="inline-flex items-center gap-1">
                  <Wind className="w-3 h-3 text-slate-500" />
                  {Math.round(r.windSpeedKmh)} km/j {r.windCompass}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab 2: 5 Marine Wave Zones */}
      {tab === 'laut' && marineZones.length > 0 && (
        <div className="space-y-2">
          {marineZones.map((z) => (
            <div
              key={z.id}
              className={`rounded-xl border p-2.5 space-y-1.5 ${
                z.isHighWave
                  ? 'border-red-300 dark:border-red-800 bg-red-50/70 dark:bg-red-950/35'
                  : 'border-slate-200 dark:border-stone-800 bg-white/80 dark:bg-stone-900/60'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-stone-100 truncate">
                    {z.name}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-stone-400 truncate">
                    {z.areaLabel}
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-lg border text-xs font-extrabold font-mono tabular-nums shrink-0 ${getWaveBadgeTone(
                    z
                  )}`}
                >
                  {z.waveHeightMeters.toFixed(2)} m
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span
                  className={`font-semibold ${
                    z.isHighWave
                      ? 'text-red-700 dark:text-red-300'
                      : z.hazardLevel === 'waspada'
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {z.hazardLabel}
                </span>
                {onFocusLocation && (
                  <button
                    type="button"
                    onClick={() => onFocusLocation(z.lat, z.lng, z.name)}
                    className="text-[10px] font-semibold text-sky-700 dark:text-sky-400 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    <MapPin className="w-3 h-3" />
                    <span>Fokus</span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-stone-800/80 text-[10px] font-mono tabular-nums text-slate-600 dark:text-stone-300">
                <span className="inline-flex items-center gap-1">
                  <Waves className="w-3 h-3 text-sky-600" />
                  Periode {z.wavePeriodSec !== null ? `${z.wavePeriodSec.toFixed(1)} dtk` : '—'}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Compass className="w-3 h-3 text-slate-500" />
                  Arah {z.waveCompass}
                  {z.swellWaveHeightMeters !== null
                    ? ` · Swell ${z.swellWaveHeightMeters.toFixed(1)} m`
                    : ''}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/** Compact Summary Card for NataruSidebarWidget & Mobile Views */
export const BantenWeatherSummaryCard: React.FC<{
  snapshot: BantenWeatherSnapshot | null;
  loading?: boolean;
  onRefresh?: () => void;
  onOpenDetail?: () => void;
  onFocusLocation?: (lat: number, lng: number, label: string) => void;
  variant?: 'sidebar' | 'mobile-card';
}> = ({
  snapshot,
  loading = false,
  onRefresh,
  onOpenDetail,
  onFocusLocation,
  variant = 'sidebar',
}) => {
  const regions = snapshot?.regions || [];
  const marineZones = snapshot?.marineZones || [];
  const alerts = snapshot?.alerts || [];

  const selatSunda = marineZones.find((z) => z.id === 'selat-sunda-merak-bakauheni') || marineZones[0];
  const merakWeather = regions.find((r) => r.id === 'merak-cilegon') || regions[0];
  const maxWave =
    marineZones.length > 0
      ? marineZones.reduce((best, z) => (z.waveHeightMeters > best.waveHeightMeters ? z : best), marineZones[0])
      : null;

  if (variant === 'mobile-card') {
    return (
      <section className="dishub-apk-card p-4 space-y-3">
        <BantenWeatherDetailContent
          snapshot={snapshot}
          loading={loading}
          onRefresh={onRefresh}
          onFocusLocation={onFocusLocation}
          compact
        />
      </section>
    );
  }

  return (
    <div className="rounded-xl border border-white/65 dark:border-stone-700/60 bg-white/50 dark:bg-stone-900/50 p-2.5 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11px] font-bold text-slate-900 dark:text-stone-100 flex items-center gap-1.5">
            <CloudSun className="w-3.5 h-3.5 text-sky-600 shrink-0" />
            <span className="truncate">Cuaca &amp; Gelombang Banten</span>
          </div>
          <div className="text-[10px] text-slate-500 dark:text-stone-400 truncate">
            {snapshot
              ? `${regions.length} wilayah · ${marineZones.length} perairan · ${snapshot.fetchedAtWib}`
              : 'Memuat Open-Meteo & BMKG...'}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {onRefresh && (
            <button
              type="button"
              disabled={loading}
              onClick={onRefresh}
              aria-label="Segarkan cuaca Banten"
              className="p-1 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            </button>
          )}
          {onOpenDetail && (
            <button
              type="button"
              onClick={onOpenDetail}
              className="px-2 py-0.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[10px] font-bold cursor-pointer"
            >
              Detail
            </button>
          )}
        </div>
      </div>

      {alerts.length > 0 && (
        <div className="rounded-lg bg-red-600/90 text-white px-2 py-1 text-[10px] font-bold flex items-center justify-between gap-1.5">
          <span className="truncate flex items-center gap-1">
            <AlertTriangle className="w-3 h-3 text-amber-200 shrink-0" />
            {alerts[0].headline}
          </span>
          <span className="font-mono tabular-nums shrink-0">{alerts[0].metricValue}</span>
        </div>
      )}

      {regions.length > 0 && (
        <div className="grid grid-cols-2 gap-1.5 text-[10px]">
          <button
            type="button"
            onClick={() =>
              merakWeather &&
              onFocusLocation?.(merakWeather.lat, merakWeather.lng, merakWeather.name)
            }
            className="text-left rounded-lg border border-slate-200/80 dark:border-stone-700/70 bg-white/60 dark:bg-stone-800/60 px-2 py-1.5 hover:bg-white dark:hover:bg-stone-800 cursor-pointer"
          >
            <div className="text-slate-500 dark:text-stone-400 truncate">
              {merakWeather?.shortName || 'Merak'}
            </div>
            <div className="font-bold text-slate-900 dark:text-stone-100 flex items-center justify-between gap-1 mt-0.5">
              <span className="truncate">{merakWeather?.conditionLabel}</span>
              <span className="font-mono tabular-nums shrink-0">
                {merakWeather ? `${Math.round(merakWeather.temperatureC)}°C` : '—'}
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              (maxWave || selatSunda) &&
              onFocusLocation?.(
                (maxWave || selatSunda)!.lat,
                (maxWave || selatSunda)!.lng,
                (maxWave || selatSunda)!.name
              )
            }
            className={`text-left rounded-lg border px-2 py-1.5 cursor-pointer ${
              (maxWave?.isHighWave ?? false)
                ? 'border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/50'
                : 'border-slate-200/80 dark:border-stone-700/70 bg-white/60 dark:bg-stone-800/60 hover:bg-white dark:hover:bg-stone-800'
            }`}
          >
            <div className="text-slate-500 dark:text-stone-400 truncate">
              {maxWave?.isHighWave ? maxWave.shortName : selatSunda?.shortName || 'Selat Sunda'}
            </div>
            <div
              className={`font-bold flex items-center justify-between gap-1 mt-0.5 ${
                maxWave?.isHighWave
                  ? 'text-red-700 dark:text-red-300'
                  : 'text-sky-800 dark:text-sky-300'
              }`}
            >
              <span className="truncate">Gel. Laut</span>
              <span className="font-mono tabular-nums shrink-0">
                {(maxWave?.isHighWave ? maxWave : selatSunda)
                  ? `${(maxWave?.isHighWave ? maxWave : selatSunda)!.waveHeightMeters.toFixed(1)} m`
                  : '—'}
              </span>
            </div>
          </button>
        </div>
      )}
    </div>
  );
};

export const BantenWeatherModal: React.FC<{
  open: boolean;
  onClose: () => void;
  snapshot: BantenWeatherSnapshot | null;
  loading?: boolean;
  onRefresh?: () => void;
  onFocusLocation?: (lat: number, lng: number, label: string) => void;
}> = ({open, onClose, snapshot, loading, onRefresh, onFocusLocation}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
      <div className="bg-white dark:bg-[#1E1E24] border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <CloudSun className="w-5 h-5 text-sky-600 shrink-0" />
            <span className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
              Ringkasan Cuaca &amp; Gelombang Laut Banten
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel cuaca Banten"
            className="p-1.5 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          <BantenWeatherDetailContent
            snapshot={snapshot}
            loading={loading}
            onRefresh={onRefresh}
            onFocusLocation={(lat, lng, label) => {
              onFocusLocation?.(lat, lng, label);
              onClose();
            }}
          />
        </div>
      </div>
    </div>
  );
};

/** Weather + Sea Wave indicator rendered inside every Posko / Pelabuhan map popup */
export const PoskoWeatherBadge: React.FC<{
  posko: {lat: number; lng: number; name?: string; corridor?: string; type?: string};
  weather: BantenWeatherSnapshot | null | undefined;
}> = ({posko, weather}) => {
  const matched = useMemo(() => findNearestWeatherForPosko(posko, weather), [posko, weather]);
  if (!matched.land && !matched.marine) return null;

  const {land, marine} = matched;
  const hasHazard = Boolean(land?.isHeavyRain || marine?.isHighWave);

  return (
    <div
      className={`rounded-lg border px-2 py-1.5 text-[11px] space-y-1 ${
        hasHazard
          ? 'bg-red-50 border-red-200 text-red-950'
          : 'bg-sky-50/75 border-sky-200/80 text-slate-800'
      }`}
    >
      {land && (
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <WeatherCategoryIcon category={land.category} className="w-3.5 h-3.5 shrink-0" />
            <span className="font-bold truncate">
              {land.shortName}: {land.conditionLabel}
            </span>
          </div>
          <span className="font-mono tabular-nums font-bold shrink-0">
            {Math.round(land.temperatureC)}°C · {land.precipitationMm.toFixed(1)}mm ·{' '}
            {Math.round(land.windSpeedKmh)}km/j
          </span>
        </div>
      )}

      {marine && (
        <div
          className={`flex items-center justify-between gap-2 pt-1 border-t ${
            marine.isHighWave
              ? 'border-red-200 text-red-800 font-bold'
              : 'border-sky-200/70 text-sky-900'
          }`}
        >
          <span className="inline-flex items-center gap-1 min-w-0 truncate">
            <Waves className="w-3.5 h-3.5 shrink-0 text-sky-700" />
            <span className="truncate">{marine.shortName}</span>
          </span>
          <span className="font-mono tabular-nums font-bold shrink-0">
            Gel {marine.waveHeightMeters.toFixed(2)} m
            {marine.isHighWave ? ' (>1,5m!)' : ''}
          </span>
        </div>
      )}
    </div>
  );
};

const WX_SVG_NS = 'http://www.w3.org/2000/svg';

function createMinimalWeatherSvg(category: WeatherCategory, strokeColor: string): SVGSVGElement {
  const svg = document.createElementNS(WX_SVG_NS, 'svg');
  svg.setAttribute('width', '12');
  svg.setAttribute('height', '12');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', strokeColor);
  svg.setAttribute('stroke-width', '2.2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');

  if (category === 'cerah') {
    const sun = document.createElementNS(WX_SVG_NS, 'circle');
    sun.setAttribute('cx', '12');
    sun.setAttribute('cy', '12');
    sun.setAttribute('r', '4.5');
    svg.appendChild(sun);
    const rays = [
      'M12 2v2',
      'M12 20v2',
      'M4.93 4.93l1.41 1.41',
      'M17.66 17.66l1.41 1.41',
      'M2 12h2',
      'M20 12h2',
      'M4.93 19.07l1.41-1.41',
      'M17.66 6.34l1.41-1.41',
    ];
    for (const d of rays) {
      const p = document.createElementNS(WX_SVG_NS, 'path');
      p.setAttribute('d', d);
      svg.appendChild(p);
    }
    return svg;
  }

  const cloud = document.createElementNS(WX_SVG_NS, 'path');
  cloud.setAttribute('d', 'M17.5 16H9a4.5 4.5 0 1 1 .8-8.93A5.5 5.5 0 0 1 20 10.5a3.5 3.5 0 0 1-2.5 5.5z');
  svg.appendChild(cloud);

  if (
    category === 'hujan_lebat' ||
    category === 'hujan_sedang' ||
    category === 'hujan_ringan' ||
    category === 'gerimis'
  ) {
    const drop1 = document.createElementNS(WX_SVG_NS, 'path');
    drop1.setAttribute('d', 'M9 19l-1 3M14 19l-1 3');
    svg.appendChild(drop1);
  } else if (category === 'badai_petir') {
    const bolt = document.createElementNS(WX_SVG_NS, 'path');
    bolt.setAttribute('d', 'M13 15l-2 4h3l-1.5 3');
    svg.appendChild(bolt);
  }

  return svg;
}

function createMinimalWaveSvg(strokeColor: string): SVGSVGElement {
  const svg = document.createElementNS(WX_SVG_NS, 'svg');
  svg.setAttribute('width', '12');
  svg.setAttribute('height', '12');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', strokeColor);
  svg.setAttribute('stroke-width', '2.2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');

  const w1 = document.createElementNS(WX_SVG_NS, 'path');
  w1.setAttribute('d', 'M2 10c2.5-2.2 4.5-2.2 7 0s4.5 2.2 7 0 4.5-2.2 6 0');
  svg.appendChild(w1);

  const w2 = document.createElementNS(WX_SVG_NS, 'path');
  w2.setAttribute('d', 'M2 16c2.5-2.2 4.5-2.2 7 0s4.5 2.2 7 0 4.5-2.2 6 0');
  svg.appendChild(w2);

  return svg;
}

/** Safe DOM builder (no innerHTML) for ultra-minimalist transparent Weather Marker (NO region name) */
export function buildLeafletLandWeatherElement(
  region: LandWeatherObservation,
  isSelected: boolean,
  compact = false
): HTMLElement {
  const isCompactMode = compact && !isSelected && !region.isHeavyRain;
  const root = document.createElement('div');
  root.className = 'select-none pointer-events-auto cursor-pointer group';
  root.style.transform = 'translate(-50%, -50%)';
  root.title = `${region.name}: ${Math.round(region.temperatureC)}°C · ${region.conditionLabel}`;

  const isRain =
    region.category === 'hujan_sedang' ||
    region.category === 'hujan_ringan' ||
    region.category === 'gerimis';

  if (isCompactMode) {
    const dot = document.createElement('div');
    dot.className =
      'w-[7px] h-[7px] rounded-full border-[1.5px] border-white shadow-xs transition-transform duration-150 group-hover:scale-150';
    dot.style.backgroundColor = isRain
      ? '#0284C7'
      : region.category === 'cerah'
        ? '#F59E0B'
        : '#38BDF8';
    root.appendChild(dot);
    return root;
  }

  const pill = document.createElement('div');
  pill.className = `transition-transform duration-150 group-hover:scale-115${
    region.isHeavyRain ? ' banten-alert-blink' : ''
  }`;
  pill.style.display = 'inline-flex';
  pill.style.alignItems = 'center';
  pill.style.justifyContent = 'center';
  pill.style.gap = '3px';
  pill.style.padding = '1.5px 5.5px';
  pill.style.borderRadius = '9999px';
  pill.style.fontSize = '9.5px';
  pill.style.fontWeight = '800';
  pill.style.lineHeight = '12px';
  pill.style.whiteSpace = 'nowrap';
  pill.style.backdropFilter = 'blur(3px)';
  pill.style.boxShadow = isSelected
    ? '0 0 0 2px rgba(14,165,233,0.55)'
    : '0 1px 3px rgba(15,23,42,0.16)';

  let iconColor = '#D97706';
  if (region.isHeavyRain) {
    pill.style.backgroundColor = 'rgba(220,38,38,0.68)';
    pill.style.color = '#FFFFFF';
    pill.style.border = '1px solid rgba(253,224,71,0.85)';
    iconColor = '#FEF08A';
  } else if (isRain) {
    pill.style.backgroundColor = 'rgba(3,105,161,0.38)';
    pill.style.color = '#FFFFFF';
    pill.style.border = '1px solid rgba(186,230,253,0.6)';
    iconColor = '#E0F2FE';
  } else {
    pill.style.backgroundColor = 'rgba(255,255,255,0.22)';
    pill.style.color = '#0F172A';
    pill.style.border = '1px solid rgba(14,165,233,0.45)';
    pill.style.textShadow = '0 0 3px rgba(255,255,255,0.9)';
    iconColor = region.category === 'cerah' ? '#D97706' : '#0284C7';
  }

  pill.appendChild(createMinimalWeatherSvg(region.category, iconColor));

  const tempSpan = document.createElement('span');
  tempSpan.textContent = `${Math.round(region.temperatureC)}°`;
  tempSpan.style.fontVariantNumeric = 'tabular-nums';
  pill.appendChild(tempSpan);

  root.appendChild(pill);
  return root;
}

/** Safe DOM builder (no innerHTML) for ultra-minimalist transparent Marine Wave Marker (NO zone name) */
export function buildLeafletMarineWaveElement(
  zone: MarineWaveObservation,
  isSelected: boolean,
  compact = false
): HTMLElement {
  const isCompactMode = compact && !isSelected && !zone.isHighWave;
  const root = document.createElement('div');
  root.className = 'select-none pointer-events-auto cursor-pointer group';
  root.style.transform = 'translate(-50%, -50%)';
  root.title = `${zone.name}: Gelombang ${zone.waveHeightMeters.toFixed(2)} m`;

  if (isCompactMode) {
    const dot = document.createElement('div');
    dot.className =
      'w-[7px] h-[7px] rounded-full border-[1.5px] border-white shadow-xs transition-transform duration-150 group-hover:scale-150';
    dot.style.backgroundColor = zone.hazardLevel === 'waspada' ? '#D97706' : '#0EA5E9';
    root.appendChild(dot);
    return root;
  }

  const pill = document.createElement('div');
  pill.className = `transition-transform duration-150 group-hover:scale-115${
    zone.isHighWave ? ' banten-alert-blink' : ''
  }`;
  pill.style.display = 'inline-flex';
  pill.style.alignItems = 'center';
  pill.style.justifyContent = 'center';
  pill.style.gap = '3px';
  pill.style.padding = '1.5px 5.5px';
  pill.style.borderRadius = '9999px';
  pill.style.fontSize = '9.5px';
  pill.style.fontWeight = '800';
  pill.style.lineHeight = '12px';
  pill.style.whiteSpace = 'nowrap';
  pill.style.backdropFilter = 'blur(3px)';
  pill.style.boxShadow = isSelected
    ? '0 0 0 2px rgba(2,132,199,0.55)'
    : '0 1px 3px rgba(15,23,42,0.18)';

  let iconColor = '#BAE6FD';
  if (zone.isHighWave) {
    pill.style.backgroundColor = 'rgba(185,28,28,0.70)';
    pill.style.color = '#FFFFFF';
    pill.style.border = '1px solid rgba(253,224,71,0.85)';
    iconColor = '#FEF08A';
  } else if (zone.hazardLevel === 'waspada') {
    pill.style.backgroundColor = 'rgba(217,119,6,0.42)';
    pill.style.color = '#FFFFFF';
    pill.style.border = '1px solid rgba(254,243,199,0.65)';
    iconColor = '#FEF3C7';
  } else {
    pill.style.backgroundColor = 'rgba(12,74,110,0.34)';
    pill.style.color = '#E0F2FE';
    pill.style.border = '1px solid rgba(56,189,248,0.5)';
  }

  pill.appendChild(createMinimalWaveSvg(iconColor));

  const labelSpan = document.createElement('span');
  labelSpan.textContent = `${zone.waveHeightMeters.toFixed(1)}m`;
  labelSpan.style.fontVariantNumeric = 'tabular-nums';
  pill.appendChild(labelSpan);

  root.appendChild(pill);
  return root;
}

export const LandWeatherMarkerBadge: React.FC<{
  region: LandWeatherObservation;
  selected?: boolean;
  compact?: boolean;
}> = ({region, selected = false, compact = false}) => {
  const isRain =
    region.category === 'hujan_sedang' ||
    region.category === 'hujan_ringan' ||
    region.category === 'gerimis';
  const isCompactMode = compact && !selected && !region.isHeavyRain;

  if (isCompactMode) {
    return (
      <div
        title={`${region.name}: ${Math.round(region.temperatureC)}°C · ${region.conditionLabel}`}
        className={`w-[7px] h-[7px] rounded-full border-[1.5px] border-white shadow-xs cursor-pointer select-none transition-transform hover:scale-150 ${
          isRain
            ? 'bg-sky-600'
            : region.category === 'cerah'
              ? 'bg-amber-500'
              : 'bg-sky-400'
        }`}
      />
    );
  }

  return (
    <div
      title={`${region.name}: ${Math.round(region.temperatureC)}°C · ${region.conditionLabel}`}
      className={`px-1.5 py-0.5 gap-0.5 rounded-full text-[9.5px] font-extrabold whitespace-nowrap border backdrop-blur-xs inline-flex items-center select-none cursor-pointer transition-transform hover:scale-115 ${
        selected ? 'ring-2 ring-sky-400/75 scale-105' : ''
      } ${
        region.isHeavyRain
          ? 'bg-red-600/70 text-white border-amber-300/85 banten-alert-blink'
          : isRain
            ? 'bg-sky-700/40 text-white border-sky-100/60'
            : 'bg-white/25 text-slate-900 border-sky-500/45'
      }`}
    >
      <WeatherCategoryIcon category={region.category} className="w-3 h-3 shrink-0" />
      <span className="font-mono tabular-nums">{Math.round(region.temperatureC)}°</span>
    </div>
  );
};

export const MarineWaveMarkerBadge: React.FC<{
  zone: MarineWaveObservation;
  selected?: boolean;
  compact?: boolean;
}> = ({zone, selected = false, compact = false}) => {
  const isCompactMode = compact && !selected && !zone.isHighWave;

  if (isCompactMode) {
    return (
      <div
        title={`${zone.name}: Gelombang ${zone.waveHeightMeters.toFixed(2)} m`}
        className={`w-[7px] h-[7px] rounded-full border-[1.5px] border-white shadow-xs cursor-pointer select-none transition-transform hover:scale-150 ${
          zone.hazardLevel === 'waspada' ? 'bg-amber-600' : 'bg-sky-500'
        }`}
      />
    );
  }

  return (
    <div
      title={`${zone.name}: Gelombang ${zone.waveHeightMeters.toFixed(2)} m`}
      className={`px-1.5 py-0.5 gap-0.5 rounded-full text-[9.5px] font-extrabold whitespace-nowrap border backdrop-blur-xs inline-flex items-center select-none cursor-pointer font-mono tabular-nums transition-transform hover:scale-115 ${
        selected ? 'ring-2 ring-sky-400/75 scale-105' : ''
      } ${
        zone.isHighWave
          ? 'bg-red-700/70 text-white border-amber-300/85 banten-alert-blink'
          : zone.hazardLevel === 'waspada'
            ? 'bg-amber-600/42 text-white border-amber-100/65'
            : 'bg-sky-950/35 text-sky-100 border-sky-400/50'
      }`}
    >
      <Waves className="w-3 h-3 shrink-0" />
      <span>{zone.waveHeightMeters.toFixed(1)}m</span>
    </div>
  );
};

export const WeatherRegionPopupCard: React.FC<{
  region: LandWeatherObservation;
  fetchedAtWib?: string;
  onOpenSummary?: () => void;
}> = ({region, fetchedAtWib, onOpenSummary}) => (
  <div className="min-w-[235px] max-w-[285px] text-slate-900 space-y-2 p-0.5">
    <div className="flex items-start justify-between gap-2 pr-3">
      <div className="min-w-0">
        <div className="text-[10px] font-bold uppercase tracking-wider text-sky-700">
          Cuaca Wilayah Banten
        </div>
        <h4 className="text-sm font-extrabold text-slate-900 leading-tight mt-0.5">
          {region.name}
        </h4>
        <div className="text-[11px] text-slate-500">{region.areaLabel}</div>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <WeatherCategoryIcon category={region.category} className="w-5 h-5" />
        <span className="text-base font-extrabold font-mono tabular-nums">
          {Math.round(region.temperatureC)}°C
        </span>
      </div>
    </div>

    <div
      className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold ${
        region.isHeavyRain
          ? 'bg-red-50 border-red-200 text-red-900'
          : 'bg-slate-50 border-slate-200 text-slate-800'
      }`}
    >
      <div>{region.conditionLabel}</div>
      {region.bmkgConditionLabel && (
        <div className="text-[10px] text-slate-600 mt-0.5">
          BMKG: {region.bmkgConditionLabel}
          {region.bmkgTempC !== null ? ` · ${region.bmkgTempC}°C` : ''}
        </div>
      )}
    </div>

    <div className="grid grid-cols-3 gap-1 text-center bg-sky-50/70 border border-sky-100 rounded-xl p-1.5 text-[10px] font-mono tabular-nums">
      <div>
        <div className="text-slate-500">Hujan</div>
        <div className="font-extrabold text-slate-900">{region.precipitationMm.toFixed(1)} mm</div>
      </div>
      <div>
        <div className="text-slate-500">Angin</div>
        <div className="font-extrabold text-slate-900">
          {Math.round(region.windSpeedKmh)} km/j
        </div>
      </div>
      <div>
        <div className="text-slate-500">Lembap</div>
        <div className="font-extrabold text-slate-900">{region.humidityPct}%</div>
      </div>
    </div>

    <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500">
      <span>{fetchedAtWib ? `Update ${fetchedAtWib}` : 'Open-Meteo & BMKG'}</span>
      {onOpenSummary && (
        <button
          type="button"
          onClick={onOpenSummary}
          className="font-bold text-sky-700 hover:underline cursor-pointer"
        >
          Semua Wilayah →
        </button>
      )}
    </div>
  </div>
);

export const MarineWavePopupCard: React.FC<{
  zone: MarineWaveObservation;
  fetchedAtWib?: string;
  onOpenSummary?: () => void;
}> = ({zone, fetchedAtWib, onOpenSummary}) => (
  <div className="min-w-[235px] max-w-[285px] text-slate-900 space-y-2 p-0.5">
    <div className="flex items-start justify-between gap-2 pr-3">
      <div className="min-w-0">
        <div className="text-[10px] font-bold uppercase tracking-wider text-sky-700">
          Gelombang Perairan Banten
        </div>
        <h4 className="text-sm font-extrabold text-slate-900 leading-tight mt-0.5">
          {zone.name}
        </h4>
        <div className="text-[11px] text-slate-500">{zone.areaLabel}</div>
      </div>
      <span
        className={`px-2 py-0.5 rounded-lg border text-xs font-extrabold font-mono tabular-nums shrink-0 ${getWaveBadgeTone(
          zone
        )}`}
      >
        {zone.waveHeightMeters.toFixed(2)} m
      </span>
    </div>

    <div
      className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold ${
        zone.isHighWave
          ? 'bg-red-50 border-red-200 text-red-900'
          : zone.hazardLevel === 'waspada'
            ? 'bg-amber-50 border-amber-200 text-amber-900'
            : 'bg-emerald-50 border-emerald-200 text-emerald-900'
      }`}
    >
      Status: {zone.hazardLabel}
    </div>

    <div className="grid grid-cols-3 gap-1 text-center bg-sky-50/70 border border-sky-100 rounded-xl p-1.5 text-[10px] font-mono tabular-nums">
      <div>
        <div className="text-slate-500">Periode</div>
        <div className="font-extrabold text-slate-900">
          {zone.wavePeriodSec !== null ? `${zone.wavePeriodSec.toFixed(1)} s` : '—'}
        </div>
      </div>
      <div>
        <div className="text-slate-500">Arah</div>
        <div className="font-extrabold text-slate-900">{zone.waveCompass}</div>
      </div>
      <div>
        <div className="text-slate-500">Swell</div>
        <div className="font-extrabold text-slate-900">
          {zone.swellWaveHeightMeters !== null ? `${zone.swellWaveHeightMeters.toFixed(1)}m` : '—'}
        </div>
      </div>
    </div>

    <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500">
      <span>{fetchedAtWib ? `Update ${fetchedAtWib}` : 'Open-Meteo Marine'}</span>
      {onOpenSummary && (
        <button
          type="button"
          onClick={onOpenSummary}
          className="font-bold text-sky-700 hover:underline cursor-pointer"
        >
          Semua Perairan →
        </button>
      )}
    </div>
  </div>
);

