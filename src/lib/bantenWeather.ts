export type WeatherCategory =
  | 'cerah'
  | 'berawan'
  | 'kabut'
  | 'gerimis'
  | 'hujan_ringan'
  | 'hujan_sedang'
  | 'hujan_lebat'
  | 'badai_petir';

export type WaveHazardLevel = 'aman' | 'waspada' | 'tinggi' | 'ekstrem';

export type WeatherAlertSeverity = 'tinggi' | 'ekstrem';

export interface BantenWeatherRegionMaster {
  id: string;
  name: string;
  shortName: string;
  areaLabel: string;
  lat: number;
  lng: number;
  bmkgAdm4: string;
  coastalKeywords: string[];
}

export interface BantenMarineZoneMaster {
  id: string;
  name: string;
  shortName: string;
  areaLabel: string;
  lat: number;
  lng: number;
  keywords: string[];
}

export interface LandWeatherObservation {
  id: string;
  name: string;
  shortName: string;
  areaLabel: string;
  lat: number;
  lng: number;
  bmkgAdm4: string;
  temperatureC: number;
  apparentTempC: number;
  humidityPct: number;
  precipitationMm: number;
  rainMm: number;
  precipProbPct: number | null;
  windSpeedKmh: number;
  windGustKmh: number;
  windDirectionDeg: number;
  windCompass: string;
  wmoCode: number;
  conditionLabel: string;
  category: WeatherCategory;
  isHeavyRain: boolean;
  bmkgConditionLabel: string | null;
  bmkgHumidityPct: number | null;
  bmkgTempC: number | null;
  observedAtIso: string;
}

export interface MarineWaveObservation {
  id: string;
  name: string;
  shortName: string;
  areaLabel: string;
  lat: number;
  lng: number;
  waveHeightMeters: number;
  wavePeriodSec: number | null;
  waveDirectionDeg: number | null;
  waveCompass: string;
  windWaveHeightMeters: number | null;
  swellWaveHeightMeters: number | null;
  hazardLevel: WaveHazardLevel;
  hazardLabel: string;
  isHighWave: boolean; // true strictly when waveHeightMeters > 1.5
  observedAtIso: string;
}

export interface WeatherHazardAlert {
  id: string;
  kind: 'HEAVY_RAIN' | 'HIGH_WAVE';
  severity: WeatherAlertSeverity;
  targetId: string;
  targetName: string;
  lat: number;
  lng: number;
  headline: string;
  detail: string;
  metricValue: string;
}

export interface BantenWeatherSnapshot {
  status: 'ok' | 'partial' | 'error';
  sourceSummary: string;
  openMeteoActive: boolean;
  bmkgActiveCount: number;
  fetchedAtIso: string;
  fetchedAtWib: string;
  regions: LandWeatherObservation[];
  marineZones: MarineWaveObservation[];
  alerts: WeatherHazardAlert[];
  errorMessage?: string;
}

export const WAVE_ALERT_THRESHOLD_METERS = 1.5;
export const HEAVY_RAIN_MM_THRESHOLD = 7.5;
export const HEAVY_RAIN_WMO_CODES = new Set([65, 82, 95, 96, 99]);

export const BANTEN_WEATHER_REGIONS: BantenWeatherRegionMaster[] = [
  {
    id: 'merak-cilegon',
    name: 'Merak / Kota Cilegon',
    shortName: 'Merak–Cilegon',
    areaLabel: 'Pelabuhan Merak, Ciwandan & Tol Cilegon',
    lat: -5.9334,
    lng: 105.9989,
    bmkgAdm4: '36.72.03.1001',
    coastalKeywords: ['merak', 'cilegon', 'ciwandan', 'pulomerak', 'bakauheni', 'grogol'],
  },
  {
    id: 'kota-serang',
    name: 'Kota Serang',
    shortName: 'Kota Serang',
    areaLabel: 'Pakupatan, Serang Timur & Pusat Kota',
    lat: -6.1158,
    lng: 106.1502,
    bmkgAdm4: '36.73.01.1001',
    coastalKeywords: ['pakupatan', 'serang', 'kasemen', 'karangantu', 'walantaka'],
  },
  {
    id: 'kab-serang',
    name: 'Kab. Serang (Ciruas–Bojonegara)',
    shortName: 'Kab. Serang',
    areaLabel: 'Koridor Cikande, Ciruas, Bojonegara & Tol Serang',
    lat: -6.118,
    lng: 106.265,
    bmkgAdm4: '36.04.09.2001',
    coastalKeywords: ['ciruas', 'cikande', 'bojonegara', 'kramatwatu', 'kragilan', 'baros'],
  },
  {
    id: 'pandeglang',
    name: 'Kab. Pandeglang',
    shortName: 'Pandeglang',
    areaLabel: 'Kadubanen, Menes, Saketi & Jalur Selatan',
    lat: -6.3086,
    lng: 106.1069,
    bmkgAdm4: '36.01.21.1001',
    coastalKeywords: ['pandeglang', 'mengger', 'saketi', 'menes', 'majasari'],
  },
  {
    id: 'lebak-rangkas',
    name: 'Lebak / Rangkasbitung',
    shortName: 'Lebak–Rangkas',
    areaLabel: 'Stasiun Rangkasbitung, Mandala & Jalur Lebak',
    lat: -6.3533,
    lng: 106.2481,
    bmkgAdm4: '36.02.14.1001',
    coastalKeywords: ['rangkasbitung', 'lebak', 'maja', 'citeras', 'bayah', 'malimping'],
  },
  {
    id: 'tangerang-raya',
    name: 'Tangerang Raya',
    shortName: 'Tangerang Raya',
    areaLabel: 'Tangerang, Tangsel, Bandara Soetta, Cikupa–Bitung',
    lat: -6.1783,
    lng: 106.6319,
    bmkgAdm4: '36.71.01.1001',
    coastalKeywords: ['tangerang', 'cikupa', 'bitung', 'balaraja', 'serpong', 'tangsel', 'soetta', 'poris'],
  },
  {
    id: 'wisata-anyer',
    name: 'Jalur Wisata Anyer',
    shortName: 'Wisata Anyer',
    areaLabel: 'Pantai Anyer, Cinangka & Jalur Lingkar Barat',
    lat: -6.0715,
    lng: 105.8842,
    bmkgAdm4: '36.04.30.2001',
    coastalKeywords: ['anyer', 'cinangka', 'karang bolong', 'pasauran'],
  },
  {
    id: 'wisata-carita-labuan',
    name: 'Jalur Wisata Carita–Labuan',
    shortName: 'Carita–Labuan',
    areaLabel: 'Pantai Carita, Tarogong, Labuan & Panimbang',
    lat: -6.2845,
    lng: 105.8295,
    bmkgAdm4: '36.01.16.2001',
    coastalKeywords: ['carita', 'labuan', 'panimbang', 'tarogong', 'tanjung lesung'],
  },
];

export const BANTEN_MARINE_ZONES: BantenMarineZoneMaster[] = [
  {
    id: 'selat-sunda-merak-bakauheni',
    name: 'Selat Sunda (Merak–Bakauheni)',
    shortName: 'Selat Sunda',
    areaLabel: 'Lintasan Penyeberangan ASDP Merak–Bakauheni',
    lat: -5.902,
    lng: 105.875,
    keywords: ['merak', 'bakauheni', 'asdp', 'dermaga', 'pelabuhan merak', 'bbj'],
  },
  {
    id: 'perairan-ciwandan-panjang',
    name: 'Perairan Ciwandan–Panjang',
    shortName: 'Ciwandan–Panjang',
    areaLabel: 'Pelabuhan Ciwandan, Cigading & Selatan Merak',
    lat: -6.015,
    lng: 105.925,
    keywords: ['ciwandan', 'cigading', 'panjang', 'pelabuhan ciwandan', 'krakatau'],
  },
  {
    id: 'teluk-banten-bojonegara',
    name: 'Teluk Banten / Bojonegara',
    shortName: 'Teluk Banten',
    areaLabel: 'Pelabuhan Bojonegara, Karangantu & Pesisir Utara Serang',
    lat: -5.955,
    lng: 106.135,
    keywords: ['bojonegara', 'karangantu', 'teluk banten', 'kasemen', 'bbj', 'pulau panjang'],
  },
  {
    id: 'pesisir-anyer-carita',
    name: 'Pesisir Anyer–Carita',
    shortName: 'Anyer–Carita',
    areaLabel: 'Perairan Wisata Pantai Anyer, Cinangka & Carita',
    lat: -6.155,
    lng: 105.845,
    keywords: ['anyer', 'cinangka', 'carita', 'pasauran', 'sambolo'],
  },
  {
    id: 'perairan-labuan-panimbang',
    name: 'Perairan Labuan–Panimbang',
    shortName: 'Labuan–Panimbang',
    areaLabel: 'Pesisir Labuan, Panimbang & Kawasan Tanjung Lesung',
    lat: -6.435,
    lng: 105.785,
    keywords: ['labuan', 'panimbang', 'tanjung lesung', 'sumur', 'pandeglang'],
  },
];

export const BANTEN_WEATHER_POINT_TOTAL =
  BANTEN_WEATHER_REGIONS.length + BANTEN_MARINE_ZONES.length;

export function formatWeatherWibClock(date: Date = new Date()): string {
  try {
    return `${new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date)} WIB`;
  } catch {
    return `${date.getUTCHours().toString().padStart(2, '0')}:${date
      .getUTCMinutes()
      .toString()
      .padStart(2, '0')} WIB`;
  }
}

export function degToCompassId(deg: number | null | undefined): string {
  if (typeof deg !== 'number' || !Number.isFinite(deg)) return '—';
  const dirs = ['U', 'TL', 'T', 'TG', 'S', 'BD', 'B', 'BL'];
  const normalized = ((deg % 360) + 360) % 360;
  return dirs[Math.round(normalized / 45) % 8] || 'U';
}

export function decodeWmoWeatherCode(
  code: number,
  precipMm = 0,
  rainMm = 0
): {
  label: string;
  category: WeatherCategory;
  isHeavyRain: boolean;
} {
  const maxRain = Math.max(Number(precipMm) || 0, Number(rainMm) || 0);
  const codeIsHeavy = HEAVY_RAIN_WMO_CODES.has(code);
  const amountIsHeavy = maxRain >= HEAVY_RAIN_MM_THRESHOLD;

  if (code === 95 || code === 96 || code === 99) {
    return {
      label: code === 95 ? 'Hujan Petir' : 'Badai Petir & Hujan Es',
      category: 'badai_petir',
      isHeavyRain: true,
    };
  }
  if (code === 65 || code === 82 || amountIsHeavy) {
    return {
      label: code === 82 ? 'Hujan Lebat (Curah Tinggi)' : 'Hujan Lebat',
      category: 'hujan_lebat',
      isHeavyRain: true,
    };
  }
  if (code === 63 || code === 81 || code === 67) {
    return {
      label: 'Hujan Sedang',
      category: 'hujan_sedang',
      isHeavyRain: codeIsHeavy || amountIsHeavy,
    };
  }
  if (code === 61 || code === 80 || code === 66) {
    return {
      label: 'Hujan Ringan',
      category: 'hujan_ringan',
      isHeavyRain: false,
    };
  }
  if (code >= 51 && code <= 57) {
    return {
      label: 'Gerimis / Hujan Tipis',
      category: 'gerimis',
      isHeavyRain: false,
    };
  }
  if (code === 45 || code === 48) {
    return {
      label: 'Berkabut',
      category: 'kabut',
      isHeavyRain: false,
    };
  }
  if (code === 3) {
    return {
      label: 'Mendung / Berawan Tebal',
      category: 'berawan',
      isHeavyRain: false,
    };
  }
  if (code === 1 || code === 2) {
    return {
      label: 'Cerah Berawan',
      category: 'berawan',
      isHeavyRain: false,
    };
  }
  return {
    label: 'Cerah',
    category: 'cerah',
    isHeavyRain: false,
  };
}

export function classifyWaveHazard(waveHeightMeters: number): {
  level: WaveHazardLevel;
  label: string;
  isHighWave: boolean;
} {
  const h = Number.isFinite(waveHeightMeters) ? Math.max(0, waveHeightMeters) : 0;
  if (h >= 2.5) {
    return {
      level: 'ekstrem',
      label: 'Sangat Tinggi / Ekstrem',
      isHighWave: true,
    };
  }
  if (h > WAVE_ALERT_THRESHOLD_METERS) {
    return {
      level: 'tinggi',
      label: 'Gelombang Tinggi (>1,5 m)',
      isHighWave: true,
    };
  }
  if (h >= 1.25) {
    return {
      level: 'waspada',
      label: 'Sedang / Waspada',
      isHighWave: false,
    };
  }
  return {
    level: 'aman',
    label: 'Tenang–Rendah',
    isHighWave: false,
  };
}

export function buildWeatherHazardAlerts(
  regions: LandWeatherObservation[],
  marineZones: MarineWaveObservation[]
): WeatherHazardAlert[] {
  const alerts: WeatherHazardAlert[] = [];

  for (const zone of marineZones) {
    if (zone.isHighWave) {
      const severity: WeatherAlertSeverity =
        zone.waveHeightMeters >= 2.5 ? 'ekstrem' : 'tinggi';
      alerts.push({
        id: `wave-${zone.id}`,
        kind: 'HIGH_WAVE',
        severity,
        targetId: zone.id,
        targetName: zone.name,
        lat: zone.lat,
        lng: zone.lng,
        headline: `Gelombang Tinggi di ${zone.name}`,
        detail: `Tinggi gelombang ${zone.waveHeightMeters.toFixed(1)} m (ambang batas > 1,5 m)${
          zone.wavePeriodSec ? ` · Periode ${zone.wavePeriodSec.toFixed(0)} dtk` : ''
        } · Waspada pelayaran & pesisir.`,
        metricValue: `${zone.waveHeightMeters.toFixed(1)} m`,
      });
    }
  }

  for (const region of regions) {
    if (region.isHeavyRain) {
      const severity: WeatherAlertSeverity =
        region.category === 'badai_petir' || region.precipitationMm >= 15
          ? 'ekstrem'
          : 'tinggi';
      alerts.push({
        id: `rain-${region.id}`,
        kind: 'HEAVY_RAIN',
        severity,
        targetId: region.id,
        targetName: region.name,
        lat: region.lat,
        lng: region.lng,
        headline: `${region.conditionLabel} di ${region.name}`,
        detail: `Curah hujan ${region.precipitationMm.toFixed(1)} mm/jam · Angin ${Math.round(
          region.windSpeedKmh
        )} km/jam (${region.windCompass}) · Antisipasi genangan & jarak pandang.`,
        metricValue: `${region.precipitationMm.toFixed(1)} mm`,
      });
    }
  }

  // Sort critical/extreme alerts first, then high wave before heavy rain
  alerts.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'ekstrem' ? -1 : 1;
    if (a.kind !== b.kind) return a.kind === 'HIGH_WAVE' ? -1 : 1;
    return a.targetName.localeCompare(b.targetName);
  });

  return alerts;
}

interface OpenMeteoForecastResult {
  latitude?: number;
  longitude?: number;
  current?: {
    time?: string;
    temperature_2m?: number;
    relative_humidity_2m?: number;
    apparent_temperature?: number;
    precipitation?: number;
    rain?: number;
    weather_code?: number;
    wind_speed_10m?: number;
    wind_direction_10m?: number;
    wind_gusts_10m?: number;
  };
  hourly?: {
    time?: string[];
    precipitation_probability?: Array<number | null>;
  };
}

interface OpenMeteoMarineResult {
  latitude?: number;
  longitude?: number;
  current?: {
    time?: string;
    wave_height?: number;
    wave_direction?: number;
    wave_period?: number;
    wind_wave_height?: number;
    swell_wave_height?: number;
  };
}

export function buildOpenMeteoForecastUrl(): string {
  const lats = BANTEN_WEATHER_REGIONS.map((r) => r.lat.toFixed(4)).join(',');
  const lngs = BANTEN_WEATHER_REGIONS.map((r) => r.lng.toFixed(4)).join(',');
  return (
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${lats}` +
    `&longitude=${lngs}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m` +
    `&hourly=precipitation_probability` +
    `&timezone=Asia%2FJakarta` +
    `&forecast_days=1`
  );
}

export function buildOpenMeteoMarineUrl(): string {
  const lats = BANTEN_MARINE_ZONES.map((z) => z.lat.toFixed(4)).join(',');
  const lngs = BANTEN_MARINE_ZONES.map((z) => z.lng.toFixed(4)).join(',');
  return (
    `https://marine-api.open-meteo.com/v1/marine` +
    `?latitude=${lats}` +
    `&longitude=${lngs}` +
    `&current=wave_height,wave_direction,wave_period,wind_wave_height,swell_wave_height` +
    `&timezone=Asia%2FJakarta` +
    `&forecast_days=1`
  );
}

export function parseOpenMeteoLandResponse(
  rawPayload: unknown,
  bmkgByAdm4: Record<
    string,
    {weatherDesc?: string; tempC?: number; humidityPct?: number}
  > = {}
): LandWeatherObservation[] {
  const items: OpenMeteoForecastResult[] = Array.isArray(rawPayload)
    ? rawPayload
    : rawPayload && typeof rawPayload === 'object'
      ? [rawPayload as OpenMeteoForecastResult]
      : [];

  return BANTEN_WEATHER_REGIONS.map((region, idx) => {
    const entry = items[idx] || {};
    const cur = entry.current || {};
    const wmoCode = typeof cur.weather_code === 'number' ? cur.weather_code : 1;
    const precipMm = typeof cur.precipitation === 'number' ? cur.precipitation : 0;
    const rainMm = typeof cur.rain === 'number' ? cur.rain : 0;
    const decoded = decodeWmoWeatherCode(wmoCode, precipMm, rainMm);

    // Match current hour index in hourly.precipitation_probability
    let precipProbPct: number | null = null;
    if (Array.isArray(entry.hourly?.precipitation_probability)) {
      const curTimePrefix = typeof cur.time === 'string' ? cur.time.slice(0, 13) : '';
      let hourIdx = -1;
      if (curTimePrefix && Array.isArray(entry.hourly?.time)) {
        hourIdx = entry.hourly.time.findIndex((t) => String(t).startsWith(curTimePrefix));
      }
      if (hourIdx < 0) hourIdx = 0;
      const probVal = entry.hourly.precipitation_probability[hourIdx];
      if (typeof probVal === 'number' && Number.isFinite(probVal)) {
        precipProbPct = Math.round(probVal);
      }
    }

    const bmkg = bmkgByAdm4[region.bmkgAdm4];
    const bmkgHeavyHint =
      typeof bmkg?.weatherDesc === 'string' &&
      /hujan lebat|petir|badai/i.test(bmkg.weatherDesc);

    const windDeg = typeof cur.wind_direction_10m === 'number' ? cur.wind_direction_10m : 0;
    return {
      id: region.id,
      name: region.name,
      shortName: region.shortName,
      areaLabel: region.areaLabel,
      lat: region.lat,
      lng: region.lng,
      bmkgAdm4: region.bmkgAdm4,
      temperatureC:
        typeof cur.temperature_2m === 'number' ? Number(cur.temperature_2m.toFixed(1)) : 28,
      apparentTempC:
        typeof cur.apparent_temperature === 'number'
          ? Number(cur.apparent_temperature.toFixed(1))
          : 31,
      humidityPct:
        typeof cur.relative_humidity_2m === 'number'
          ? Math.round(cur.relative_humidity_2m)
          : 78,
      precipitationMm: Number(precipMm.toFixed(1)),
      rainMm: Number(rainMm.toFixed(1)),
      precipProbPct,
      windSpeedKmh:
        typeof cur.wind_speed_10m === 'number' ? Number(cur.wind_speed_10m.toFixed(1)) : 10,
      windGustKmh:
        typeof cur.wind_gusts_10m === 'number' ? Number(cur.wind_gusts_10m.toFixed(1)) : 18,
      windDirectionDeg: windDeg,
      windCompass: degToCompassId(windDeg),
      wmoCode,
      conditionLabel: decoded.label,
      category: decoded.category,
      isHeavyRain: decoded.isHeavyRain || bmkgHeavyHint,
      bmkgConditionLabel: bmkg?.weatherDesc || null,
      bmkgHumidityPct: typeof bmkg?.humidityPct === 'number' ? bmkg.humidityPct : null,
      bmkgTempC: typeof bmkg?.tempC === 'number' ? bmkg.tempC : null,
      observedAtIso: typeof cur.time === 'string' ? cur.time : new Date().toISOString(),
    };
  });
}

export function parseOpenMeteoMarineResponse(rawPayload: unknown): MarineWaveObservation[] {
  const items: OpenMeteoMarineResult[] = Array.isArray(rawPayload)
    ? rawPayload
    : rawPayload && typeof rawPayload === 'object'
      ? [rawPayload as OpenMeteoMarineResult]
      : [];

  return BANTEN_MARINE_ZONES.map((zone, idx) => {
    const entry = items[idx] || {};
    const cur = entry.current || {};
    const waveHeight =
      typeof cur.wave_height === 'number' && Number.isFinite(cur.wave_height)
        ? Number(cur.wave_height.toFixed(2))
        : 0;
    const wavePeriod =
      typeof cur.wave_period === 'number' && Number.isFinite(cur.wave_period)
        ? Number(cur.wave_period.toFixed(1))
        : null;
    const waveDeg =
      typeof cur.wave_direction === 'number' && Number.isFinite(cur.wave_direction)
        ? Math.round(cur.wave_direction)
        : null;
    const windWave =
      typeof cur.wind_wave_height === 'number' && Number.isFinite(cur.wind_wave_height)
        ? Number(cur.wind_wave_height.toFixed(2))
        : null;
    const swellWave =
      typeof cur.swell_wave_height === 'number' && Number.isFinite(cur.swell_wave_height)
        ? Number(cur.swell_wave_height.toFixed(2))
        : null;

    const hazard = classifyWaveHazard(waveHeight);
    return {
      id: zone.id,
      name: zone.name,
      shortName: zone.shortName,
      areaLabel: zone.areaLabel,
      lat: zone.lat,
      lng: zone.lng,
      waveHeightMeters: waveHeight,
      wavePeriodSec: wavePeriod,
      waveDirectionDeg: waveDeg,
      waveCompass: degToCompassId(waveDeg),
      windWaveHeightMeters: windWave,
      swellWaveHeightMeters: swellWave,
      hazardLevel: hazard.level,
      hazardLabel: hazard.label,
      isHighWave: hazard.isHighWave,
      observedAtIso: typeof cur.time === 'string' ? cur.time : new Date().toISOString(),
    };
  });
}

export function parseBmkgAdm4Response(rawPayload: unknown): {
  weatherDesc?: string;
  tempC?: number;
  humidityPct?: number;
} | null {
  try {
    const root = rawPayload as {
      data?: Array<{
        cuaca?: Array<
          Array<{
            weather_desc?: string;
            t?: number;
            hu?: number;
          }>
        >;
      }>;
    };
    const firstBlock = root?.data?.[0]?.cuaca?.[0]?.[0];
    if (!firstBlock || typeof firstBlock !== 'object') return null;
    return {
      weatherDesc:
        typeof firstBlock.weather_desc === 'string' && firstBlock.weather_desc.trim()
          ? firstBlock.weather_desc.trim()
          : undefined,
      tempC: typeof firstBlock.t === 'number' ? firstBlock.t : undefined,
      humidityPct: typeof firstBlock.hu === 'number' ? firstBlock.hu : undefined,
    };
  } catch {
    return null;
  }
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export interface MatchedPoskoWeather {
  land: LandWeatherObservation | null;
  marine: MarineWaveObservation | null;
}

export function findNearestWeatherForPosko(
  posko: {lat: number; lng: number; name?: string; corridor?: string; type?: string},
  snapshot: BantenWeatherSnapshot | null | undefined
): MatchedPoskoWeather {
  if (!snapshot || (snapshot.regions.length === 0 && snapshot.marineZones.length === 0)) {
    return {land: null, marine: null};
  }

  const haystack = `${posko.name || ''} ${posko.corridor || ''} ${posko.type || ''}`.toLowerCase();

  let nearestLand: LandWeatherObservation | null = null;
  let bestLandDist = Number.POSITIVE_INFINITY;
  for (const region of snapshot.regions) {
    const d = haversineKm(posko.lat, posko.lng, region.lat, region.lng);
    if (d < bestLandDist) {
      bestLandDist = d;
      nearestLand = region;
    }
  }

  // Match marine observation for Pelabuhan, coastal Poskos, or locations within 16 km of Banten marine points
  const isPortOrCoastal =
    /pelabuhan|asdp|merak|ciwandan|bakauheni|bojonegara|karangantu|anyer|cinangka|carita|labuan|panimbang|tanjung lesung|bbj|cigading/.test(
      haystack
    );

  let nearestMarine: MarineWaveObservation | null = null;
  let bestMarineDist = Number.POSITIVE_INFINITY;
  for (const zone of snapshot.marineZones) {
    const master = BANTEN_MARINE_ZONES.find((m) => m.id === zone.id);
    const keywordMatch = master?.keywords.some((kw) => haystack.includes(kw));
    const d = haversineKm(posko.lat, posko.lng, zone.lat, zone.lng);
    const effectiveDist = keywordMatch ? d * 0.35 : d;
    if (effectiveDist < bestMarineDist) {
      bestMarineDist = effectiveDist;
      nearestMarine = zone;
    }
  }

  const rawMarineDist = nearestMarine
    ? haversineKm(posko.lat, posko.lng, nearestMarine.lat, nearestMarine.lng)
    : Number.POSITIVE_INFINITY;

  const includeMarine = Boolean(nearestMarine && (isPortOrCoastal || rawMarineDist <= 16));

  return {
    land: nearestLand,
    marine: includeMarine ? nearestMarine : null,
  };
}

export function getMarineZoneById(
  snapshot: BantenWeatherSnapshot | null | undefined,
  zoneId: string
): MarineWaveObservation | null {
  if (!snapshot) return null;
  return snapshot.marineZones.find((z) => z.id === zoneId) || null;
}

export function getWeatherRegionById(
  snapshot: BantenWeatherSnapshot | null | undefined,
  regionId: string
): LandWeatherObservation | null {
  if (!snapshot) return null;
  return snapshot.regions.find((r) => r.id === regionId) || null;
}
