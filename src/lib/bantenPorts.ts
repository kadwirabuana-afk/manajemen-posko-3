import type {LatLngPoint} from './bantenTraffic.ts';
import type {ActiveAsdpVessel, AsdpPredictionSnapshot} from './bantenAsdp.ts';
import type {BantenMaritimeVessel} from './bantenAis.ts';

export type BantenPortCategory = 'PELABUHAN_UMUM' | 'TUKS_BESAR';

export interface BantenPortMaster {
  id: string;
  code: string;
  name: string;
  shortLabel: string;
  category: BantenPortCategory;
  categoryLabel: string;
  operator: string;
  mainCommodities: string;
  vesselTypes: string[];
  routeSummary: string;
  regionLabel: string;
  lat: number;
  lng: number;
  matchKeywords: string[];
}

export interface PortMatchedVessel {
  id: string;
  kind: 'asdp' | 'ais';
  vesselName: string;
  categoryLabel: string;
  berthState: 'SANDAR' | 'MENDEKATI';
  berthStateLabel: string;
  speedKnots: number;
  distanceKm: number;
  sourceLabel: string;
  asdpVessel?: ActiveAsdpVessel;
  bantenVessel?: BantenMaritimeVessel;
}

export const BANTEN_MAJOR_PORTS: BantenPortMaster[] = [
  // === PELABUHAN PENYEBERANGAN & UMUM ===
  {
    id: 'merak-asdp',
    code: 'MERAK',
    name: 'Pelabuhan Penyeberangan ASDP Merak',
    shortLabel: 'Pel. ASDP Merak',
    category: 'PELABUHAN_UMUM',
    categoryLabel: 'Pelabuhan Penyeberangan & Umum',
    operator: 'PT ASDP Indonesia Ferry (Persero)',
    mainCommodities: 'Penumpang, Kendaraan Pribadi, Bus & Truk Logistik (Dermaga 1–7)',
    vesselTypes: ['Feri Ro-Ro Reguler (D1–5, D7)', 'Feri Ro-Ro Eksekutif (D6)'],
    routeSummary: 'Lintasan Merak – Bakauheni (Selat Sunda)',
    regionLabel: 'Kota Cilegon',
    lat: -5.9298,
    lng: 105.9932,
    matchKeywords: ['MERAK', 'ASDP'],
  },
  {
    id: 'bbj-bojonegara',
    code: 'BBJ',
    name: 'Pelabuhan BBJ Bojonegara',
    shortLabel: 'Pel. BBJ Bojonegara',
    category: 'PELABUHAN_UMUM',
    categoryLabel: 'Pelabuhan Penyeberangan & Umum',
    operator: 'PT Bandar Bakau Jaya (BBJ)',
    mainCommodities: 'Penyeberangan Truk Logistik, Trailer & Angkutan Barang Berat',
    vesselTypes: ['Feri Ro-Ro Logistik', 'LCT / Kapal Angkut Truk'],
    routeSummary: 'Rute Penyeberangan BBJ Bojonegara – Muara Pilu (Bakauheni)',
    regionLabel: 'Bojonegara, Kab. Serang',
    lat: -5.9445,
    lng: 106.0915,
    matchKeywords: ['BBJ', 'BOJONEGARA', 'MUARA PILU'],
  },
  {
    id: 'ciwandan-pelindo',
    code: 'CIWANDAN',
    name: 'Pelabuhan Ciwandan Pelindo',
    shortLabel: 'Pel. Ciwandan',
    category: 'PELABUHAN_UMUM',
    categoryLabel: 'Pelabuhan Penyeberangan & Umum',
    operator: 'PT Pelabuhan Indonesia (Persero) / Pelindo Regional 2 Banten',
    mainCommodities: 'Kargo Curah, Petikemas & Penyeberangan Penyangga Selat Sunda',
    vesselTypes: ['General Cargo', 'Feri Ro-Ro Penyangga', 'Bulk Carrier'],
    routeSummary: 'Pelabuhan Umum & Penyangga R2/Logistik Ciwandan – Panjang/Bakauheni',
    regionLabel: 'Ciwandan, Kota Cilegon',
    lat: -6.0176,
    lng: 105.9488,
    matchKeywords: ['CIWANDAN', 'CIWADAN', 'PELINDO'],
  },
  {
    id: 'kbs-cigading',
    code: 'KBS/KIP',
    name: 'Pelabuhan KBS / Krakatau International Port Cigading',
    shortLabel: 'KBS Cigading',
    category: 'PELABUHAN_UMUM',
    categoryLabel: 'Pelabuhan Penyeberangan & Umum',
    operator: 'PT Krakatau Bandar Samudera (KIP)',
    mainCommodities: 'Curah Kering Laut Dalam (Bijih Besi, Batu Bara, Baja & Gandum)',
    vesselTypes: ['Bulk Carrier (Capesize / Panamax)', 'Tugboat Pandu'],
    routeSummary: 'Pelabuhan Curah Laut Dalam Terbesar di Selat Sunda',
    regionLabel: 'Cigading, Kota Cilegon',
    lat: -6.0108,
    lng: 105.9558,
    matchKeywords: ['KBS', 'KIP', 'CIGADING', 'KRAKATAU'],
  },

  // === TUKS KAPASITAS BESAR ===
  {
    id: 'tuks-suralaya',
    code: 'TUKS SURALAYA',
    name: 'TUKS PLTU Suralaya & Jawa 9-10',
    shortLabel: 'TUKS Suralaya',
    category: 'TUKS_BESAR',
    categoryLabel: 'TUKS Kapasitas Besar',
    operator: 'PT PLN Indonesia Power & PT Indo Raya Tenaga (Jawa 9-10)',
    mainCommodities: 'Batu Bara Pasokan Pembangkit Listrik (PLTU Suralaya & Jawa 9-10)',
    vesselTypes: ['Bulk Carrier Batu Bara', 'Tongkang & Tugboat'],
    routeSummary: 'Alur Bongkar Batu Bara Energi Strategis Jawa–Bali',
    regionLabel: 'Pulomerak, Kota Cilegon',
    lat: -5.8902,
    lng: 106.0265,
    matchKeywords: ['SURALAYA', 'JAWA 9', 'JAWA 10', 'PLTU SURALAYA'],
  },
  {
    id: 'tuks-chandra-asri',
    code: 'TUKS CAP',
    name: 'TUKS PT Chandra Asri Pacific',
    shortLabel: 'TUKS Chandra Asri',
    category: 'TUKS_BESAR',
    categoryLabel: 'TUKS Kapasitas Besar',
    operator: 'PT Chandra Asri Pacific Tbk',
    mainCommodities: 'Nafta, Olefin, Polimer, Bahan Kimia & Gas Petrokimia',
    vesselTypes: ['Chemical Tanker', 'LPG Tanker'],
    routeSummary: 'Jetty Petrokimia Terpadu Pesisir Ciwandan–Anyer',
    regionLabel: 'Ciwandan, Kota Cilegon',
    lat: -6.0385,
    lng: 105.9265,
    matchKeywords: ['CHANDRA ASRI', 'CHANDRA', 'CAP'],
  },
  {
    id: 'tuks-lotte-chemical',
    code: 'TUKS LOTTE',
    name: 'TUKS PT Lotte Chemical Indonesia',
    shortLabel: 'TUKS Lotte Chem',
    category: 'TUKS_BESAR',
    categoryLabel: 'TUKS Kapasitas Besar',
    operator: 'PT Lotte Chemical Indonesia',
    mainCommodities: 'Nafta, Etilena, Propilena & Bahan Baku Petrokimia Cair/Gas',
    vesselTypes: ['Chemical Tanker', 'Gas Tanker'],
    routeSummary: 'Dermaga Khusus Petrokimia Kawasan Industri Cilegon',
    regionLabel: 'Gerem, Kota Cilegon',
    lat: -5.978,
    lng: 105.9885,
    matchKeywords: ['LOTTE', 'LCI'],
  },
  {
    id: 'tuks-pertamina-gerem',
    code: 'TUKS PERTAMINA',
    name: 'TUKS Pertamina Tanjung Gerem',
    shortLabel: 'TUKS T. Gerem',
    category: 'TUKS_BESAR',
    categoryLabel: 'TUKS Kapasitas Besar',
    operator: 'PT Pertamina Patra Niaga (Fuel & LPG Terminal Tanjung Gerem)',
    mainCommodities: 'Bahan Bakar Minyak (BBM) & Gas LPG Distribusi Banten–Jawa Barat',
    vesselTypes: ['Oil Tanker', 'LPG Tanker'],
    routeSummary: 'Jetty BBM & LPG Nasional Selat Sunda',
    regionLabel: 'Gerem, Kota Cilegon',
    lat: -5.951,
    lng: 105.994,
    matchKeywords: ['PERTAMINA', 'GEREM', 'TANJUNG GEREM'],
  },
  {
    id: 'tuks-indah-kiat',
    code: 'TUKS IKPP',
    name: 'TUKS PT Indah Kiat Pulp & Paper',
    shortLabel: 'TUKS Indah Kiat',
    category: 'TUKS_BESAR',
    categoryLabel: 'TUKS Kapasitas Besar',
    operator: 'PT Indah Kiat Pulp & Paper Tbk (APP Sinar Mas)',
    mainCommodities: 'Pulp, Kertas Industri, Chip Kayu & Bahan Baku Serat',
    vesselTypes: ['General Cargo', 'Breakbulk Carrier'],
    routeSummary: 'Dermaga Khusus Industri Pulp & Kertas Merak',
    regionLabel: 'Pulomerak, Kota Cilegon',
    lat: -5.921,
    lng: 105.999,
    matchKeywords: ['INDAH KIAT', 'IKPP', 'SINAR MERAK'],
  },
  {
    id: 'tuks-pltu-lontar',
    code: 'TUKS LONTAR',
    name: 'TUKS PLTU Lontar Tangerang',
    shortLabel: 'TUKS PLTU Lontar',
    category: 'TUKS_BESAR',
    categoryLabel: 'TUKS Kapasitas Besar',
    operator: 'PT PLN Indonesia Power UBP Banten 3 Lontar',
    mainCommodities: 'Batu Bara Pasokan Pembangkit Listrik Pesisir Utara Tangerang',
    vesselTypes: ['Tongkang Batu Bara', 'Bulk Carrier', 'Tugboat'],
    routeSummary: 'Jetty Batu Bara Pesisir Utara Laut Jawa Bagian Barat Banten',
    regionLabel: 'Kemiri, Kab. Tangerang',
    lat: -6.0505,
    lng: 106.4535,
    matchKeywords: ['LONTAR', 'PLTU LONTAR'],
  },
  {
    id: 'tuks-cemindo-bayah',
    code: 'TUKS CEMINDO',
    name: 'TUKS PT Cemindo Gemilang Bayah',
    shortLabel: 'TUKS Cemindo Bayah',
    category: 'TUKS_BESAR',
    categoryLabel: 'TUKS Kapasitas Besar',
    operator: 'PT Cemindo Gemilang Tbk (Semen Merah Putih)',
    mainCommodities: 'Klinker, Semen Curah & Batu Bara Pesisir Selatan Banten',
    vesselTypes: ['Cement Carrier', 'Bulk Carrier'],
    routeSummary: 'Pelabuhan Khusus Semen & Curah Samudra Hindia Pesisir Bayah',
    regionLabel: 'Bayah, Kab. Lebak',
    lat: -6.9435,
    lng: 106.2455,
    matchKeywords: ['CEMINDO', 'BAYAH', 'SEMEN'],
  },
];

function distanceMeters(a: LatLngPoint, b: LatLngPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6_371_000;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function getBantenPortById(portId: string): BantenPortMaster | null {
  return BANTEN_MAJOR_PORTS.find((p) => p.id === portId) ?? null;
}

export function matchVesselsForBantenPort(
  port: BantenPortMaster,
  snapshot: AsdpPredictionSnapshot | null | undefined
): {
  dockedCount: number;
  approachingCount: number;
  matches: PortMatchedVessel[];
} {
  if (!snapshot) {
    return {dockedCount: 0, approachingCount: 0, matches: []};
  }

  const portPt: LatLngPoint = {lat: port.lat, lng: port.lng};
  const matches: PortMatchedVessel[] = [];
  const seenIds = new Set<string>();

  // 1. Match ASDP Ferries at Merak (and nearby ferries if approaching Merak)
  if (port.id === 'merak-asdp') {
    for (const v of snapshot.vessels) {
      const distM = distanceMeters(portPt, {lat: v.lat, lng: v.lng});
      const isDockingMerak =
        (v.status === 'SANDAR_MUAT' && v.direction === 'MERAK_TO_BAKAUHENI') ||
        (v.status === 'TIBA' && v.direction === 'BAKAUHENI_TO_MERAK') ||
        distM <= 1_800;
      const isApproachingMerak =
        !isDockingMerak && v.direction === 'BAKAUHENI_TO_MERAK' && distM <= 16_000;

      if (!isDockingMerak && !isApproachingMerak) continue;

      const berthState: 'SANDAR' | 'MENDEKATI' = isDockingMerak ? 'SANDAR' : 'MENDEKATI';
      seenIds.add(`asdp-${v.tripId}`);
      matches.push({
        id: `asdp-${v.tripId}`,
        kind: 'asdp',
        vesselName: v.vesselName,
        categoryLabel: v.serviceType === 'EKSEKUTIF' ? 'Feri Eksekutif D6' : `Feri Reguler D${v.dermagaNumber}`,
        berthState,
        berthStateLabel: isDockingMerak ? `Sandar D${v.dermagaNumber}` : `Mendekati (${v.etaText})`,
        speedKnots: v.speedKnots,
        distanceKm: Number((distM / 1000).toFixed(1)),
        sourceLabel: v.aisSynced ? 'LIVE AIS' : 'Jadwal ASDP',
        asdpVessel: v,
      });
    }
  }

  // 2. Match Live AIS & Simulated Banten Sea Vessels by targetPortId, destination keyword, or proximity
  for (const bv of snapshot.nonAsdpVessels) {
    if (seenIds.has(bv.id)) continue;
    const distM = distanceMeters(portPt, {lat: bv.lat, lng: bv.lng});
    const destUpper = `${bv.destination} ${bv.corridorName} ${bv.syncedAsdpSummary ?? ''}`.toUpperCase();
    const keywordMatch = port.matchKeywords.some((kw) => destUpper.includes(kw));
    const explicitTargetMatch = bv.targetPortId === port.id;

    // For close Cilegon cluster (Ciwandan vs KBS Cigading vs Lotte vs Pertamina vs Indah Kiat),
    // prefer explicit target or keyword match unless vessel is physically right beside jetty (< 1.4 km).
    const nearJetty = distM <= 1_400;
    const approachingProximity = distM <= 5_500 && (explicitTargetMatch || keywordMatch || port.category === 'TUKS_BESAR' ? distM <= 2_400 : true);

    if (!explicitTargetMatch && !keywordMatch && !nearJetty && !approachingProximity) {
      continue;
    }

    // Avoid claiming another port's explicit vessel unless it's physically within 900 m
    if (bv.targetPortId && bv.targetPortId !== port.id && distM > 900) {
      continue;
    }

    const isDocked =
      nearJetty && (bv.speedKnots < 1.5 || /SANDAR|TAMBAT|BONGKAR/i.test(bv.navStatusLabel));

    const berthState: 'SANDAR' | 'MENDEKATI' = isDocked ? 'SANDAR' : 'MENDEKATI';
    seenIds.add(bv.id);
    matches.push({
      id: bv.id,
      kind: 'ais',
      vesselName: bv.vesselName,
      categoryLabel: bv.categoryLabel,
      berthState,
      berthStateLabel: isDocked
        ? 'Sandar / Bongkar Muat'
        : distM <= 3_500
          ? 'Mendekati Dermaga'
          : 'Menuju Pelabuhan',
      speedKnots: bv.speedKnots,
      distanceKm: Number((distM / 1000).toFixed(1)),
      sourceLabel: bv.source === 'live_ais' ? 'LIVE AIS' : 'Simulasi Perairan',
      bantenVessel: bv,
    });
  }

  matches.sort((a, b) => {
    if (a.berthState !== b.berthState) {
      return a.berthState === 'SANDAR' ? -1 : 1;
    }
    return a.distanceKm - b.distanceKm;
  });

  return {
    dockedCount: matches.filter((m) => m.berthState === 'SANDAR').length,
    approachingCount: matches.filter((m) => m.berthState === 'MENDEKATI').length,
    matches,
  };
}
