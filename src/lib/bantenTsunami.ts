export type TsunamiWarningLevel =
  | 'AWAS'
  | 'SIAGA'
  | 'WASPADA'
  | 'GEMPA_TERKINI'
  | 'AMAN';

export interface BmkgEarthquakeItem {
  id: string;
  eventKey: string;
  tanggal: string;
  jam: string;
  dateTimeIso: string;
  lat: number;
  lng: number;
  magnitude: number;
  depthKm: number;
  depthLabel: string;
  wilayah: string;
  potensi: string;
  dirasakan: string;
  shakemapUrl: string | null;
  distanceToSundaStraitKm: number;
  distanceToNearestBantenKm: number;
  nearestBantenLandmark: string;
  isBantenRelevant: boolean;
  isTsunamiPotential: boolean;
  tsunamiSeverity: TsunamiWarningLevel;
  sourceFeed: 'autogempa' | 'gempaterkini' | 'gempadirasakan' | 'simulation';
}

export interface BantenTsunamiHazardZone {
  id: string;
  name: string;
  areaLabel: string;
  riskTier: 'Sangat Tinggi' | 'Tinggi';
  maxRunupMeters: string;
  estimatedArrivalMin: string;
  focusLat: number;
  focusLng: number;
  polygon: Array<{lat: number; lng: number}>;
}

export interface BantenTsunamiEvacuationPoint {
  id: string;
  code: string;
  name: string;
  region: string;
  elevationMeters: number;
  capacityLabel: string;
  lat: number;
  lng: number;
  coastalOriginLat: number;
  coastalOriginLng: number;
  corridorAccess: string;
}

export interface BantenTsunamiSnapshot {
  fetchedAtIso: string;
  fetchedAtWib: string;
  sourceLabel: string;
  online: boolean;
  warningLevel: TsunamiWarningLevel;
  warningHeadline: string;
  warningDetail: string;
  latestAutoGempa: BmkgEarthquakeItem | null;
  bantenRelevantQuakes: BmkgEarthquakeItem[];
  recentNationalQuakes: BmkgEarthquakeItem[];
  lastError: string | null;
}

export const SELAT_SUNDA_CENTER = {lat: -6.105, lng: 105.845};

export const BANTEN_COASTAL_REFERENCE_POINTS: Array<{
  name: string;
  lat: number;
  lng: number;
}> = [
  {name: 'Pelabuhan Merak', lat: -5.93, lng: 105.993},
  {name: 'Ciwandan / Cilegon', lat: -6.018, lng: 105.949},
  {name: 'Pantai Anyer', lat: -6.071, lng: 105.882},
  {name: 'Pantai Carita', lat: -6.302, lng: 105.838},
  {name: 'Labuan Pandeglang', lat: -6.378, lng: 105.822},
  {name: 'Panimbang / Tj. Lesung', lat: -6.505, lng: 105.768},
  {name: 'Sumur / Ujung Kulon', lat: -6.662, lng: 105.552},
  {name: 'Binuangeun / Malingping', lat: -6.835, lng: 105.882},
  {name: 'Bayah Lebak Selatan', lat: -6.943, lng: 106.245},
];

// Zona Rawan Tsunami Pesisir Provinsi Banten (Selat Sunda & Samudra Hindia Selatan Banten)
export const BANTEN_TSUNAMI_HAZARD_ZONES: BantenTsunamiHazardZone[] = [
  {
    id: 'zona-merak-ciwandan',
    name: 'Zona Pesisir Merak – Ciwandan – Anyer',
    areaLabel: 'Kota Cilegon & Kab. Serang Barat',
    riskTier: 'Tinggi',
    maxRunupMeters: '3 – 6 m',
    estimatedArrivalMin: '25 – 35 mnt',
    focusLat: -6.015,
    focusLng: 105.925,
    polygon: [
      {lat: -5.885, lng: 105.998},
      {lat: -5.935, lng: 105.988},
      {lat: -6.025, lng: 105.938},
      {lat: -6.115, lng: 105.875},
      {lat: -6.122, lng: 105.845},
      {lat: -6.015, lng: 105.902},
      {lat: -5.928, lng: 105.965},
      {lat: -5.882, lng: 105.982},
    ],
  },
  {
    id: 'zona-carita-labuan',
    name: 'Zona Pesisir Carita – Labuan – Panimbang',
    areaLabel: 'Kab. Pandeglang Barat',
    riskTier: 'Sangat Tinggi',
    maxRunupMeters: '5 – 10 m',
    estimatedArrivalMin: '18 – 28 mnt',
    focusLat: -6.365,
    focusLng: 105.815,
    polygon: [
      {lat: -6.165, lng: 105.858},
      {lat: -6.285, lng: 105.842},
      {lat: -6.382, lng: 105.825},
      {lat: -6.495, lng: 105.792},
      {lat: -6.512, lng: 105.748},
      {lat: -6.375, lng: 105.792},
      {lat: -6.275, lng: 105.812},
      {lat: -6.165, lng: 105.832},
    ],
  },
  {
    id: 'zona-sumur-ujung-kulon',
    name: 'Zona Pesisir Sumur – Tanjung Lesung – Ujung Kulon',
    areaLabel: 'Kab. Pandeglang Selatan',
    riskTier: 'Sangat Tinggi',
    maxRunupMeters: '6 – 12 m',
    estimatedArrivalMin: '12 – 22 mnt',
    focusLat: -6.625,
    focusLng: 105.565,
    polygon: [
      {lat: -6.485, lng: 105.702},
      {lat: -6.585, lng: 105.612},
      {lat: -6.695, lng: 105.525},
      {lat: -6.785, lng: 105.335},
      {lat: -6.825, lng: 105.348},
      {lat: -6.715, lng: 105.558},
      {lat: -6.605, lng: 105.645},
      {lat: -6.505, lng: 105.728},
    ],
  },
  {
    id: 'zona-binuangeun-bayah',
    name: 'Zona Pesisir Malingping – Binuangeun – Bayah',
    areaLabel: 'Kab. Lebak Selatan (Samudra Hindia)',
    riskTier: 'Sangat Tinggi',
    maxRunupMeters: '6 – 14 m',
    estimatedArrivalMin: '15 – 25 mnt',
    focusLat: -6.885,
    focusLng: 106.055,
    polygon: [
      {lat: -6.815, lng: 105.835},
      {lat: -6.845, lng: 105.975},
      {lat: -6.915, lng: 106.155},
      {lat: -6.972, lng: 106.312},
      {lat: -6.998, lng: 106.298},
      {lat: -6.942, lng: 106.135},
      {lat: -6.872, lng: 105.955},
      {lat: -6.842, lng: 105.818},
    ],
  },
];

// Titik Evakuasi Sementara (TES) & Jalur Evakuasi Dataran Tinggi Provinsi Banten
export const BANTEN_TSUNAMI_EVACUATION_POINTS: BantenTsunamiEvacuationPoint[] = [
  {
    id: 'tes-pulomerak',
    code: 'TES-MRK',
    name: 'Dataran Tinggi Bukit Pulomerak / Tamansari',
    region: 'Kota Cilegon (Merak)',
    elevationMeters: 48,
    capacityLabel: '±2.500 Jiwa & Penumpang ASDP',
    lat: -5.9225,
    lng: 106.0125,
    coastalOriginLat: -5.9315,
    coastalOriginLng: 105.9955,
    corridorAccess: 'Jl. Cikuasa Atas / Akses Tol Merak',
  },
  {
    id: 'tes-ciwandan-cilegon',
    code: 'TES-CLG',
    name: 'Kawasan Perbukitan JLS / Mancak Cilegon',
    region: 'Kota Cilegon (Ciwandan–KBS)',
    elevationMeters: 42,
    capacityLabel: '±3.000 Jiwa & Pekerja Pelabuhan',
    lat: -6.0285,
    lng: 105.9795,
    coastalOriginLat: -6.0185,
    coastalOriginLng: 105.9525,
    corridorAccess: 'Jalan Lingkar Selatan (JLS) Cilegon',
  },
  {
    id: 'tes-anyer-mancak',
    code: 'TES-ANY',
    name: 'Pos Evakuasi Bukit Anyer – Simpang Mancak',
    region: 'Kab. Serang (Anyer–Cinangka)',
    elevationMeters: 55,
    capacityLabel: '±2.200 Jiwa & Wisatawan',
    lat: -6.0825,
    lng: 105.9265,
    coastalOriginLat: -6.0715,
    coastalOriginLng: 105.8855,
    corridorAccess: 'Jl. Raya Anyer – Mancak',
  },
  {
    id: 'tes-carita',
    code: 'TES-CRT',
    name: 'Bukit Evakuasi Tahura Carita / Padarincang',
    region: 'Kab. Pandeglang (Carita)',
    elevationMeters: 62,
    capacityLabel: '±2.000 Jiwa & Wisatawan',
    lat: -6.2945,
    lng: 105.8755,
    coastalOriginLat: -6.3025,
    coastalOriginLng: 105.8415,
    corridorAccess: 'Jl. Carita – Padarincang',
  },
  {
    id: 'tes-labuan-menes',
    code: 'TES-LBN',
    name: 'Dataran Tinggi Mengger / Jalur Labuan–Pandeglang',
    region: 'Kab. Pandeglang (Labuan)',
    elevationMeters: 45,
    capacityLabel: '±3.500 Jiwa',
    lat: -6.3745,
    lng: 105.8745,
    coastalOriginLat: -6.3785,
    coastalOriginLng: 105.8255,
    corridorAccess: 'Jl. Raya Labuan – Pandeglang',
  },
  {
    id: 'tes-panimbang',
    code: 'TES-PNB',
    name: 'TES Bukit Sobang / Dataran Tinggi Panimbang',
    region: 'Kab. Pandeglang (Panimbang)',
    elevationMeters: 52,
    capacityLabel: '±2.800 Jiwa',
    lat: -6.5195,
    lng: 105.8265,
    coastalOriginLat: -6.5065,
    coastalOriginLng: 105.7745,
    corridorAccess: 'Jl. Panimbang – Sobang (Akses Tol Serpan)',
  },
  {
    id: 'tes-sumur',
    code: 'TES-SMR',
    name: 'Bukit Evakuasi Sumberjaya Sumur',
    region: 'Kab. Pandeglang (Sumur)',
    elevationMeters: 58,
    capacityLabel: '±1.600 Jiwa',
    lat: -6.6785,
    lng: 105.6095,
    coastalOriginLat: -6.6625,
    coastalOriginLng: 105.5565,
    corridorAccess: 'Jl. Raya Sumur – Cimanggu',
  },
  {
    id: 'tes-malingping',
    code: 'TES-MLP',
    name: 'Alun-Alun & Dataran Tinggi Malingping',
    region: 'Kab. Lebak (Malingping–Binuangeun)',
    elevationMeters: 38,
    capacityLabel: '±3.000 Jiwa',
    lat: -6.7845,
    lng: 106.0125,
    coastalOriginLat: -6.8355,
    coastalOriginLng: 105.8885,
    corridorAccess: 'Jl. Raya Malingping – Saketi / Gunung Kencana',
  },
  {
    id: 'tes-bayah',
    code: 'TES-BYH',
    name: 'Dataran Tinggi Cikotok / Bukit Bayah',
    region: 'Kab. Lebak (Bayah–Cilograng)',
    elevationMeters: 74,
    capacityLabel: '±2.400 Jiwa',
    lat: -6.8985,
    lng: 106.2655,
    coastalOriginLat: -6.9435,
    coastalOriginLng: 106.2455,
    corridorAccess: 'Jl. Bayah – Cikotok – Cibareno',
  },
];

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function parseBmkgCoords(
  coordsStr?: string,
  lintangStr?: string,
  bujurStr?: string
): {lat: number; lng: number} | null {
  if (typeof coordsStr === 'string' && coordsStr.includes(',')) {
    const [rawLat, rawLng] = coordsStr.split(',');
    const lat = Number(rawLat?.trim());
    const lng = Number(rawLng?.trim());
    if (Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90) {
      return {lat, lng};
    }
  }
  const parseCardinal = (raw?: string, negTokens: string[] = ['LS', 'S', 'BB', 'W']) => {
    if (!raw) return null;
    const cleaned = raw.trim().toUpperCase();
    const numMatch = cleaned.match(/[-+]?\d+(?:\.\d+)?/);
    if (!numMatch) return null;
    let val = Number(numMatch[0]);
    if (!Number.isFinite(val)) return null;
    if (negTokens.some((tok) => cleaned.includes(tok)) && val > 0) {
      val = -val;
    }
    return val;
  };
  const lat = parseCardinal(lintangStr, ['LS', 'S']);
  const lng = parseCardinal(bujurStr, ['BB', 'W']);
  if (lat !== null && lng !== null) {
    return {lat, lng};
  }
  return null;
}

export function classifyBmkgTsunamiThreat(params: {
  magnitude: number;
  depthKm: number;
  potensi: string;
  wilayah: string;
  dirasakan?: string;
  lat: number;
  lng: number;
  dateTimeIso?: string;
}): {
  distanceToSundaStraitKm: number;
  distanceToNearestBantenKm: number;
  nearestBantenLandmark: string;
  isBantenRelevant: boolean;
  isTsunamiPotential: boolean;
  tsunamiSeverity: TsunamiWarningLevel;
} {
  const distanceToSundaStraitKm = Math.round(
    haversineKm(params.lat, params.lng, SELAT_SUNDA_CENTER.lat, SELAT_SUNDA_CENTER.lng)
  );

  let nearestDist = Infinity;
  let nearestLandmark = 'Selat Sunda';
  for (const pt of BANTEN_COASTAL_REFERENCE_POINTS) {
    const d = haversineKm(params.lat, params.lng, pt.lat, pt.lng);
    if (d < nearestDist) {
      nearestDist = d;
      nearestLandmark = pt.name;
    }
  }
  const distanceToNearestBantenKm = Math.round(nearestDist);

  const combinedText = `${params.wilayah || ''} ${params.dirasakan || ''} ${params.potensi || ''}`.toLowerCase();
  const mentionsBantenArea =
    /banten|selat sunda|pandeglang|lebak|serang|cilegon|tangerang|merak|anyer|carita|sumur|bayah|malingping|ujung kulon|krakatau|pelabuhanratu|sukabumi|lampung/i.test(
      combinedText
    );
  const isBantenRelevant =
    distanceToNearestBantenKm <= 350 || distanceToSundaStraitKm <= 350 || mentionsBantenArea;

  const potensiLower = (params.potensi || '').toLowerCase();
  const explicitNoTsunami =
    potensiLower.includes('tidak berpotensi tsunami') ||
    potensiLower.includes('tidak berpotensi menimbulkan tsunami');
  const explicitTsunami =
    !explicitNoTsunami &&
    (potensiLower.includes('berpotensi tsunami') ||
      potensiLower.includes('awas') ||
      potensiLower.includes('siaga') ||
      potensiLower.includes('waspada tsunami') ||
      potensiLower.includes('peringatan dini tsunami'));

  let tsunamiSeverity: TsunamiWarningLevel = 'AMAN';
  if (explicitTsunami) {
    if (potensiLower.includes('awas')) {
      tsunamiSeverity = 'AWAS';
    } else if (potensiLower.includes('siaga')) {
      tsunamiSeverity = 'SIAGA';
    } else {
      tsunamiSeverity = 'WASPADA';
    }
  } else if (isBantenRelevant) {
    const ageMs = params.dateTimeIso
      ? Math.max(0, Date.now() - Date.parse(params.dateTimeIso))
      : 0;
    const withinLast12h = !params.dateTimeIso || !Number.isFinite(ageMs) || ageMs <= 12 * 3600 * 1000;
    if (withinLast12h && (params.magnitude >= 4.5 || Boolean(params.dirasakan?.trim()))) {
      tsunamiSeverity = 'GEMPA_TERKINI';
    }
  }

  return {
    distanceToSundaStraitKm,
    distanceToNearestBantenKm,
    nearestBantenLandmark: nearestLandmark,
    isBantenRelevant,
    isTsunamiPotential: explicitTsunami,
    tsunamiSeverity,
  };
}

interface RawBmkgGempaRecord {
  Tanggal?: string;
  Jam?: string;
  DateTime?: string;
  Coordinates?: string;
  Lintang?: string;
  Bujur?: string;
  Magnitude?: string;
  Kedalaman?: string;
  Wilayah?: string;
  Potensi?: string;
  Dirasakan?: string;
  Shakemap?: string;
}

export function normalizeBmkgGempaRecord(
  raw: RawBmkgGempaRecord,
  sourceFeed: 'autogempa' | 'gempaterkini' | 'gempadirasakan',
  idx = 0
): BmkgEarthquakeItem | null {
  const coords = parseBmkgCoords(raw.Coordinates, raw.Lintang, raw.Bujur);
  if (!coords) return null;

  const magnitude = Number.parseFloat(String(raw.Magnitude || '0').replace(',', '.'));
  const depthNumMatch = String(raw.Kedalaman || '').match(/\d+(?:\.\d+)?/);
  const depthKm = depthNumMatch ? Number.parseFloat(depthNumMatch[0]) : 10;
  const dateTimeIso = raw.DateTime || new Date().toISOString();
  const wilayah = String(raw.Wilayah || 'Wilayah Indonesia').trim();
  const potensi = String(raw.Potensi || 'Tidak berpotensi tsunami').trim();
  const dirasakan = String(raw.Dirasakan || '').trim();

  const threat = classifyBmkgTsunamiThreat({
    magnitude: Number.isFinite(magnitude) ? magnitude : 0,
    depthKm: Number.isFinite(depthKm) ? depthKm : 10,
    potensi,
    wilayah,
    dirasakan,
    lat: coords.lat,
    lng: coords.lng,
    dateTimeIso,
  });

  const eventKey = `${dateTimeIso}_${coords.lat.toFixed(2)}_${coords.lng.toFixed(2)}`;
  const shakemapRaw = String(raw.Shakemap || '').trim();
  const shakemapUrl = shakemapRaw
    ? shakemapRaw.startsWith('http')
      ? shakemapRaw
      : `https://data.bmkg.go.id/DataMKG/TEWS/${shakemapRaw.replace(/^\/+/, '')}`
    : null;

  return {
    id: `${sourceFeed}-${idx}-${eventKey}`,
    eventKey,
    tanggal: String(raw.Tanggal || '').trim(),
    jam: String(raw.Jam || '').trim(),
    dateTimeIso,
    lat: coords.lat,
    lng: coords.lng,
    magnitude: Number.isFinite(magnitude) ? magnitude : 0,
    depthKm: Number.isFinite(depthKm) ? depthKm : 10,
    depthLabel: String(raw.Kedalaman || `${depthKm} km`).trim(),
    wilayah,
    potensi,
    dirasakan,
    shakemapUrl,
    ...threat,
    sourceFeed,
  };
}

export function createTsunamiTestSimulationSnapshot(
  base: BantenTsunamiSnapshot | null
): BantenTsunamiSnapshot {
  const now = new Date();
  const wibTime = `${new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(now)} WIB`;

  const simQuake: BmkgEarthquakeItem = {
    id: `sim-tsunami-sunda-${now.getMinutes()}`,
    eventKey: `SIM-TSUNAMI-${now.toISOString().slice(0, 16)}`,
    tanggal: now.toLocaleDateString('id-ID', {timeZone: 'Asia/Jakarta'}),
    jam: wibTime,
    dateTimeIso: now.toISOString(),
    lat: -6.34,
    lng: 105.42,
    magnitude: 7.1,
    depthKm: 12,
    depthLabel: '12 km',
    wilayah: '[SIMULASI UJI] 54 km Barat Daya Sumur-Banten (Selat Sunda)',
    potensi: '[SIMULASI UJI] Berpotensi TSUNAMI (SIAGA) untuk Pesisir Selat Sunda & Banten',
    dirasakan: 'IV-V MMI Cilegon, Merak, Anyer, Carita, Labuan, Bayah',
    shakemapUrl: null,
    distanceToSundaStraitKm: 54,
    distanceToNearestBantenKm: 39,
    nearestBantenLandmark: 'Sumur / Ujung Kulon',
    isBantenRelevant: true,
    isTsunamiPotential: true,
    tsunamiSeverity: 'SIAGA',
    sourceFeed: 'simulation',
  };

  return {
    fetchedAtIso: now.toISOString(),
    fetchedAtWib: wibTime,
    sourceLabel: 'MODE SIMULASI UJI SIRENE · BMKG InaTEWS',
    online: true,
    warningLevel: 'SIAGA',
    warningHeadline: '[SIMULASI] Peringatan Dini Tsunami SIAGA — Selat Sunda & Pesisir Banten',
    warningDetail:
      'Uji coba tampilan evakuasi tsunami Selat Sunda (M 7.1, kedalaman 12 km). Segera arahkan ke TES Dataran Tinggi.',
    latestAutoGempa: simQuake,
    bantenRelevantQuakes: [simQuake, ...(base?.bantenRelevantQuakes || [])],
    recentNationalQuakes: [simQuake, ...(base?.recentNationalQuakes || [])],
    lastError: null,
  };
}
