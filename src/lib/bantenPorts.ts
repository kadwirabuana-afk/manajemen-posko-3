import type {LatLngPoint} from './bantenTraffic.ts';
import type {ActiveAsdpVessel, AsdpPredictionSnapshot} from './bantenAsdp.ts';
import type {BantenMaritimeVessel} from './bantenAis.ts';

export type BantenPortCategory =
  | 'PELABUHAN_UMUM'
  | 'PELABUHAN_PERIKANAN'
  | 'TUKS_BESAR'
  | 'TPI_PANGKALAN';

export type BantenPortLayerGroup = 'PRIMARY' | 'TUKS_JETTY' | 'TPI_KECIL';

export interface BantenPortMaster {
  id: string;
  code: string;
  name: string;
  shortLabel: string;
  category: BantenPortCategory;
  layerGroup: BantenPortLayerGroup;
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
  // === 1. KATEGORI PELABUHAN UTAMA (UMUM, PENYEBERANGAN, PERIKANAN UTAMA & PULAU) ===
  {
    id: 'merak-asdp',
    code: 'MERAK',
    name: 'Pelabuhan Penyeberangan ASDP Merak',
    shortLabel: 'ASDP Merak',
    category: 'PELABUHAN_UMUM',
    layerGroup: 'PRIMARY',
    categoryLabel: 'Pelabuhan Penyeberangan & Umum',
    operator: 'PT ASDP Indonesia Ferry (Persero)',
    mainCommodities: 'Penumpang, Kendaraan Pribadi, Bus & Truk Logistik (Dermaga 1–7)',
    vesselTypes: ['Feri Ro-Ro Reguler (D1–5, D7)', 'Feri Ro-Ro Eksekutif (D6)'],
    routeSummary: 'Lintasan Merak – Bakauheni (Selat Sunda)',
    regionLabel: 'Kota Cilegon',
    lat: -5.9292,
    lng: 105.9964,
    matchKeywords: ['MERAK', 'ASDP'],
  },
  {
    id: 'bbj-bojonegara',
    code: 'BBJ',
    name: 'Pelabuhan BBJ Bojonegara',
    shortLabel: 'BBJ',
    category: 'PELABUHAN_UMUM',
    layerGroup: 'PRIMARY',
    categoryLabel: 'Pelabuhan Penyeberangan & Umum',
    operator: 'PT Bandar Bakau Jaya (BBJ)',
    mainCommodities: 'Penyeberangan Truk Logistik, Trailer & Angkutan Barang Berat',
    vesselTypes: ['Feri Ro-Ro Logistik', 'LCT / Kapal Angkut Truk'],
    routeSummary: 'Rute Penyeberangan BBJ Bojonegara – Muara Pilu (Bakauheni)',
    regionLabel: 'Bojonegara, Kab. Serang',
    lat: -5.9589,
    lng: 106.1136,
    matchKeywords: ['BBJ', 'MUARA PILU', 'BANDAR BAKAU'],
  },
  {
    id: 'pelindo-bojonegara',
    code: 'PELINDO BBJ',
    name: 'Dermaga Pelindo Bojonegara',
    shortLabel: 'Pelindo BBJ',
    category: 'PELABUHAN_UMUM',
    layerGroup: 'PRIMARY',
    categoryLabel: 'Pelabuhan Umum & Terminal Multipurpose',
    operator: 'PT Pelabuhan Indonesia (Persero) Regional 2 Banten',
    mainCommodities: 'Kargo Umum, Curah Kering, Petikemas & Sandar Kapal Niaga Teluk Banten',
    vesselTypes: ['General Cargo', 'Bulk Carrier', 'Tugboat & Tongkang'],
    routeSummary: 'Terminal Umum Pelindo Kawasan Pelabuhan Bojonegara',
    regionLabel: 'Bojonegara, Kab. Serang',
    lat: -5.9082,
    lng: 106.0943,
    matchKeywords: ['PELINDO BOJONEGARA', 'BOJONEGARA PORT'],
  },
  {
    id: 'ciwandan-pelindo',
    code: 'CIWANDAN',
    name: 'Pelabuhan Ciwandan Pelindo',
    shortLabel: 'Ciwandan',
    category: 'PELABUHAN_UMUM',
    layerGroup: 'PRIMARY',
    categoryLabel: 'Pelabuhan Penyeberangan & Umum',
    operator: 'PT Pelabuhan Indonesia (Persero) / Pelindo Regional 2 Banten',
    mainCommodities: 'Kargo Curah, Petikemas & Penyeberangan Penyangga Selat Sunda',
    vesselTypes: ['General Cargo', 'Feri Ro-Ro Penyangga', 'Bulk Carrier'],
    routeSummary: 'Pelabuhan Umum & Penyangga R2/Logistik Ciwandan – Panjang/Bakauheni',
    regionLabel: 'Ciwandan, Kota Cilegon',
    lat: -6.0177,
    lng: 105.9522,
    matchKeywords: ['CIWANDAN', 'CIWADAN', 'PELINDO CIWANDAN'],
  },
  {
    id: 'kbs-cigading',
    code: 'KBS/KIP',
    name: 'Pelabuhan KBS / Krakatau International Port Cigading',
    shortLabel: 'KBS',
    category: 'PELABUHAN_UMUM',
    layerGroup: 'PRIMARY',
    categoryLabel: 'Pelabuhan Penyeberangan & Umum',
    operator: 'PT Krakatau Bandar Samudera (KIP)',
    mainCommodities: 'Curah Kering Laut Dalam (Bijih Besi, Batu Bara, Baja & Gandum)',
    vesselTypes: ['Bulk Carrier (Capesize / Panamax)', 'Tugboat Pandu'],
    routeSummary: 'Pelabuhan Curah Laut Dalam Terbesar di Selat Sunda',
    regionLabel: 'Cigading, Kota Cilegon',
    lat: -6.0105,
    lng: 105.9566,
    matchKeywords: ['KBS', 'KIP', 'CIGADING', 'KRAKATAU'],
  },
  {
    id: 'ppn-karangantu',
    code: 'PPN KARANGANTU',
    name: 'Pelabuhan Perikanan Nusantara (PPN) Karangantu',
    shortLabel: 'Karangantu',
    category: 'PELABUHAN_PERIKANAN',
    layerGroup: 'PRIMARY',
    categoryLabel: 'Pelabuhan Perikanan Utama',
    operator: 'Kementerian Kelautan dan Perikanan (KKP) / UPTD Karangantu',
    mainCommodities: 'Hasil Tangkapan Laut, Logistik Ikan & Penyeberangan Pulau Tunda/Panjang',
    vesselTypes: ['Kapal Ikan 5–30 GT', 'Kapal Penyeberangan Rakyat'],
    routeSummary: 'Pelabuhan Perikanan Utama & Hub Wisata Bahari Teluk Banten',
    regionLabel: 'Kasemen, Kota Serang',
    lat: -6.0286,
    lng: 106.1538,
    matchKeywords: ['KARANGANTU', 'PPN KARANGANTU'],
  },
  {
    id: 'ppp-labuan',
    code: 'PPP LABUAN',
    name: 'Pelabuhan Perikanan Pantai (PPP) Labuan',
    shortLabel: 'Labuan',
    category: 'PELABUHAN_PERIKANAN',
    layerGroup: 'PRIMARY',
    categoryLabel: 'Pelabuhan Perikanan Utama',
    operator: 'Dinas Kelautan dan Perikanan Provinsi Banten (UPTD PPP Labuan)',
    mainCommodities: 'Perikanan Tangkap Selat Sunda, Es Balok & Logistik Nelayan',
    vesselTypes: ['Kapal Motor Nelayan', 'Purse Seine / Payang'],
    routeSummary: 'Pangkalan Pendaratan Ikan Pesisir Barat Pandeglang',
    regionLabel: 'Labuan, Kab. Pandeglang',
    lat: -6.3778,
    lng: 105.8224,
    matchKeywords: ['LABUAN', 'PPP LABUAN'],
  },
  {
    id: 'ppp-binuangeun',
    code: 'PPP BINUANGEUN',
    name: 'Pelabuhan Perikanan Pantai (PPP) Binuangeun',
    shortLabel: 'Binuangeun',
    category: 'PELABUHAN_PERIKANAN',
    layerGroup: 'PRIMARY',
    categoryLabel: 'Pelabuhan Perikanan Utama',
    operator: 'Dinas Kelautan dan Perikanan Provinsi Banten (UPTD PPP Binuangeun)',
    mainCommodities: 'Tuna, Tongkol, Cakalang & Perikanan Laut Selatan Banten',
    vesselTypes: ['Kapal Rawai Tuna', 'Perahu Motor Tempel'],
    routeSummary: 'Pelabuhan Perikanan Utama Pesisir Selatan Lebak (Samudra Hindia)',
    regionLabel: 'Wanasalam, Kab. Lebak',
    lat: -6.8374,
    lng: 105.8838,
    matchKeywords: ['BINUANGEUN', 'WANASALAM'],
  },
  {
    id: 'ppp-kronjo',
    code: 'PPP KRONJO',
    name: 'Pelabuhan Perikanan Pantai (PPP) Kronjo',
    shortLabel: 'Kronjo',
    category: 'PELABUHAN_PERIKANAN',
    layerGroup: 'PRIMARY',
    categoryLabel: 'Pelabuhan Perikanan Utama',
    operator: 'UPP Karangantu / DKP Kab. Tangerang',
    mainCommodities: 'Ikan Pelagis Laut Jawa, Rajungan & Udang Pesisir Utara Tangerang',
    vesselTypes: ['Kapal Nelayan < 15 GT', 'Perahu Jaring Rajungan'],
    routeSummary: 'Pelabuhan Pengumpan Lokal Muara Pasilian – Laut Jawa',
    regionLabel: 'Kronjo, Kab. Tangerang',
    lat: -6.0408,
    lng: 106.4182,
    matchKeywords: ['KRONJO', 'PPP KRONJO', 'PPI KRONJO'],
  },
  {
    id: 'pp-cituis',
    code: 'PP CITUIS',
    name: 'Pelabuhan Perikanan / Pangkalan Cituis',
    shortLabel: 'Cituis',
    category: 'PELABUHAN_PERIKANAN',
    layerGroup: 'PRIMARY',
    categoryLabel: 'Pelabuhan Perikanan Utama',
    operator: 'Dinas Perikanan Kab. Tangerang / TPI Cituis',
    mainCommodities: 'Perikanan Tangkap Laut Jawa & Penyeberangan Kepulauan Seribu Barat',
    vesselTypes: ['Kapal Nelayan', 'Kapal Motor Wisata Pulau'],
    routeSummary: 'Pangkalan Pendaratan Ikan & Dermaga Nelayan Surya Bahari',
    regionLabel: 'Pakuhaji, Kab. Tangerang',
    lat: -6.0258,
    lng: 106.5784,
    matchKeywords: ['CITUIS', 'PAKUHAJI'],
  },
  {
    id: 'dermaga-anyer',
    code: 'DERMAGA ANYER',
    name: 'Dermaga Wisata & Pesisir Anyer',
    shortLabel: 'Anyer',
    category: 'PELABUHAN_UMUM',
    layerGroup: 'PRIMARY',
    categoryLabel: 'Dermaga Wisata & Pengumpan Lokal',
    operator: 'UPTD Pariwisata & Syahbandar Pesisir Anyer',
    mainCommodities: 'Angkutan Wisata Bahari, Kapal Patroli & Perahu Nelayan Pesisir Anyer',
    vesselTypes: ['Kapal Wisata', 'Speedboat / Perahu Motor'],
    routeSummary: 'Titik Sandar Wisata Bahari Pesisir Anyer – Sangiang',
    regionLabel: 'Anyer, Kab. Serang',
    lat: -6.0533,
    lng: 105.9152,
    matchKeywords: ['ANYER', 'SANGIANG'],
  },
  {
    id: 'dermaga-carita',
    code: 'DERMAGA CARITA',
    name: 'Dermaga Wisata Pantai Carita',
    shortLabel: 'Carita',
    category: 'PELABUHAN_UMUM',
    layerGroup: 'PRIMARY',
    categoryLabel: 'Dermaga Wisata & Pengumpan Lokal',
    operator: 'Pengelola Dermaga Wisata Carita / Polairud',
    mainCommodities: 'Wisata Bahari Selat Sunda, Kapal Penyeberangan Krakatau & Nelayan',
    vesselTypes: ['Kapal Wisata Krakatau', 'Perahu Nelayan'],
    routeSummary: 'Lintasan Wisata Bahari Carita – Kepulauan Krakatau',
    regionLabel: 'Carita, Kab. Pandeglang',
    lat: -6.2912,
    lng: 105.8384,
    matchKeywords: ['CARITA', 'KRAKATAU'],
  },
  {
    id: 'dermaga-pulau-tunda',
    code: 'DERMAGA P. TUNDA',
    name: 'Dermaga Penyeberangan Pulau Tunda',
    shortLabel: 'P. Tunda',
    category: 'PELABUHAN_UMUM',
    layerGroup: 'PRIMARY',
    categoryLabel: 'Dermaga Pulau Terluar / Pengumpan',
    operator: 'Dishub / Pemerintah Desa Wargasara & UPP Karangantu',
    mainCommodities: 'Penumpang Warga Pulau, Logistik Kebutuhan Pokok & Wisata Selam',
    vesselTypes: ['Kapal Perintis / KM Rakyat', 'Perahu Motor Penumpang'],
    routeSummary: 'Rute Penyeberangan Pulau Tunda – PPN Karangantu (Teluk Banten)',
    regionLabel: 'Tirtayasa, Kab. Serang',
    lat: -5.8165,
    lng: 106.2725,
    matchKeywords: ['PULAU TUNDA', 'P. TUNDA', 'WARGASARA'],
  },
  {
    id: 'dermaga-pulau-panjang',
    code: 'DERMAGA P. PANJANG',
    name: 'Dermaga Pulau Panjang Teluk Banten',
    shortLabel: 'P. Panjang',
    category: 'PELABUHAN_UMUM',
    layerGroup: 'PRIMARY',
    categoryLabel: 'Dermaga Pulau / Pengumpan Lokal',
    operator: 'Pemerintah Desa Pulau Panjang & UPP Bojonegara/Karangantu',
    mainCommodities: 'Penumpang Lokal, Ikan Segar & Logistik Pulau Panjang Teluk Banten',
    vesselTypes: ['Perahu Penyeberangan Rakyat', 'Kapal Nelayan'],
    routeSummary: 'Lintasan Pulau Panjang – Grenyang / Karangantu (Teluk Banten)',
    regionLabel: 'Puloampel, Kab. Serang',
    lat: -5.9368,
    lng: 106.1482,
    matchKeywords: ['PULAU PANJANG', 'P. PANJANG', 'GRENYANG'],
  },

  // === 2. SUB-LAYER TUKS & JETTY INDUSTRI PRIORITAS ===
  {
    id: 'tuks-suralaya',
    code: 'TUKS SURALAYA',
    name: 'TUKS PLTU Suralaya & Jawa 9-10',
    shortLabel: 'Suralaya',
    category: 'TUKS_BESAR',
    layerGroup: 'TUKS_JETTY',
    categoryLabel: 'TUKS Kapasitas Besar',
    operator: 'PT PLN Indonesia Power & PT Indo Raya Tenaga (Jawa 9-10)',
    mainCommodities: 'Batu Bara Pasokan Pembangkit Listrik (PLTU Suralaya & Jawa 9-10)',
    vesselTypes: ['Bulk Carrier Batu Bara', 'Tongkang & Tugboat'],
    routeSummary: 'Alur Bongkar Batu Bara Energi Strategis Jawa–Bali',
    regionLabel: 'Pulomerak, Kota Cilegon',
    lat: -5.8878,
    lng: 106.0261,
    matchKeywords: ['SURALAYA', 'JAWA 9', 'JAWA 10', 'PLTU SURALAYA'],
  },
  {
    id: 'tuks-pltu-jawa-7',
    code: 'TUKS JAWA 7',
    name: 'TUKS PLTU Jawa 7 (Bojonegara / Kramatwatu)',
    shortLabel: 'Jawa 7',
    category: 'TUKS_BESAR',
    layerGroup: 'TUKS_JETTY',
    categoryLabel: 'TUKS & Jetty Energi',
    operator: 'PT Shenhua Guohua Pembangkitan Jawa Bali (PLTU Jawa 7)',
    mainCommodities: 'Batu Bara Pembangkit Listrik 2x1000 MW Ultra-Supercritical',
    vesselTypes: ['Bulk Carrier Batu Bara', 'Tongkang Jumbo & Tugboat'],
    routeSummary: 'Coal Unloading Jetty PLTU Jawa 7 Teluk Banten',
    regionLabel: 'Kramatwatu / Bojonegara, Kab. Serang',
    lat: -5.8732,
    lng: 106.0504,
    matchKeywords: ['JAWA 7', 'PLTU JAWA 7', 'SHENHUA', 'TERATE'],
  },
  {
    id: 'tuks-sulfindo',
    code: 'TUKS SULFINDO',
    name: 'TUKS PT Sulfindo Adiusaha',
    shortLabel: 'Sulfindo',
    category: 'TUKS_BESAR',
    layerGroup: 'TUKS_JETTY',
    categoryLabel: 'TUKS & Jetty Petrokimia',
    operator: 'PT Sulfindo Adiusaha (Puloampel)',
    mainCommodities: 'EDC, VCM, Soda Kaustik & Bahan Kimia Industri Klor-Alkali',
    vesselTypes: ['Chemical Tanker', 'Gas Carrier'],
    routeSummary: 'Jetty Khusus Petrokimia Pesisir Puloampel – Bojonegara',
    regionLabel: 'Puloampel, Kab. Serang',
    lat: -5.8748,
    lng: 106.0667,
    matchKeywords: ['SULFINDO', 'SALIRA', 'MANGUNREJO'],
  },
  {
    id: 'jetty-bahtera-kharisma',
    code: 'JETTY BKA',
    name: 'Jetty PT Bahtera Kharisma Abadi Bojonegara',
    shortLabel: 'BKA',
    category: 'TUKS_BESAR',
    layerGroup: 'TUKS_JETTY',
    categoryLabel: 'Jetty / Terminal Area Bojonegara',
    operator: 'PT Bahtera Kharisma Abadi',
    mainCommodities: 'Material Curah, Jasa Kepelabuhanan & Bongkar Muat Logistik Laut',
    vesselTypes: ['Tongkang Curah', 'Landing Craft (LCT)', 'Tugboat'],
    routeSummary: 'Jetty Industri Pesisir Salira – Bojonegara',
    regionLabel: 'Puloampel / Bojonegara, Kab. Serang',
    lat: -5.8842,
    lng: 106.0428,
    matchKeywords: ['BAHTERA KHARISMA', 'BKA'],
  },
  {
    id: 'jetty-diaz-bojonegara',
    code: 'JETTY DIAZ',
    name: 'Jetty PT Diaz Pratama Utama Bojonegara',
    shortLabel: 'Diaz',
    category: 'TUKS_BESAR',
    layerGroup: 'TUKS_JETTY',
    categoryLabel: 'Jetty / Terminal Area Bojonegara',
    operator: 'PT Diaz Pratama Utama',
    mainCommodities: 'Curah Tambang/Mineral, Split Batu & Jasa Sandar Tongkang',
    vesselTypes: ['Tongkang Split/Pasir', 'Tugboat Penarik', 'LCT'],
    routeSummary: 'Jetty Bongkar Muat Kawasan Teluk Bojonegara (Margasari)',
    regionLabel: 'Bojonegara / Puloampel, Kab. Serang',
    lat: -5.9154,
    lng: 106.0918,
    matchKeywords: ['DIAZ', 'JETTY DIAZ', 'MARGASARI'],
  },
  {
    id: 'tuks-chandra-asri',
    code: 'TUKS CAP',
    name: 'TUKS PT Chandra Asri Pacific',
    shortLabel: 'C. Asri',
    category: 'TUKS_BESAR',
    layerGroup: 'TUKS_JETTY',
    categoryLabel: 'TUKS Kapasitas Besar',
    operator: 'PT Chandra Asri Pacific Tbk',
    mainCommodities: 'Nafta, Olefin, Polimer, Bahan Kimia & Gas Petrokimia',
    vesselTypes: ['Chemical Tanker', 'LPG Tanker'],
    routeSummary: 'Jetty Petrokimia Terpadu Pesisir Ciwandan–Anyer',
    regionLabel: 'Ciwandan, Kota Cilegon',
    lat: -6.0381,
    lng: 105.9267,
    matchKeywords: ['CHANDRA ASRI', 'CHANDRA', 'CAP'],
  },
  {
    id: 'tuks-asahimas',
    code: 'TUKS ASAHIMAS',
    name: 'TUKS PT Asahimas Chemical (Ciwandan / Anyer)',
    shortLabel: 'Asahimas',
    category: 'TUKS_BESAR',
    layerGroup: 'TUKS_JETTY',
    categoryLabel: 'TUKS & Jetty Petrokimia',
    operator: 'PT Asahimas Chemical (ASC)',
    mainCommodities: 'PVC, VCM, EDC, Caustic Soda & Bahan Kimia Cair',
    vesselTypes: ['Chemical Tanker', 'Gas Tanker'],
    routeSummary: 'Jetty Khusus Kimia Kawasan Ciwandan – Anyer Km 122',
    regionLabel: 'Ciwandan / Anyer, Kota Cilegon',
    lat: -6.0235,
    lng: 105.934,
    matchKeywords: ['ASAHIMAS', 'ASC', 'GUNUNG SUGIH'],
  },
  {
    id: 'tuks-lotte-chemical',
    code: 'TUKS LOTTE',
    name: 'TUKS PT Lotte Chemical Indonesia',
    shortLabel: 'Lotte',
    category: 'TUKS_BESAR',
    layerGroup: 'TUKS_JETTY',
    categoryLabel: 'TUKS Kapasitas Besar',
    operator: 'PT Lotte Chemical Indonesia',
    mainCommodities: 'Nafta, Etilena, Propilena & Bahan Baku Petrokimia Cair/Gas',
    vesselTypes: ['Chemical Tanker', 'Gas Tanker'],
    routeSummary: 'Dermaga Khusus Petrokimia Kawasan Industri Cilegon',
    regionLabel: 'Gerem, Kota Cilegon',
    lat: -5.9757,
    lng: 105.9837,
    matchKeywords: ['LOTTE', 'LCI'],
  },
  {
    id: 'tuks-pertamina-gerem',
    code: 'TUKS BBM GEREM',
    name: 'TUKS Pertamina Fuel Terminal Tanjung Gerem',
    shortLabel: 'BBM Gerem',
    category: 'TUKS_BESAR',
    layerGroup: 'TUKS_JETTY',
    categoryLabel: 'TUKS Kapasitas Besar',
    operator: 'PT Pertamina Patra Niaga (Fuel Terminal Tanjung Gerem)',
    mainCommodities: 'Bahan Bakar Minyak (Pertalite, Pertamax, Solar & Avtur)',
    vesselTypes: ['Oil Tanker', 'Product Tanker'],
    routeSummary: 'Jetty Distribusi BBM Strategis Banten – Jawa Barat',
    regionLabel: 'Gerem, Kota Cilegon',
    lat: -5.9705,
    lng: 105.9924,
    matchKeywords: ['FUEL TERMINAL', 'BBM GEREM', 'PERTAMINA GEREM', 'TANJUNG GEREM'],
  },
  {
    id: 'tuks-pertamina-lpg-gerem',
    code: 'TUKS LPG GEREM',
    name: 'TUKS Pertamina Terminal LPG Tanjung Gerem / Sekong',
    shortLabel: 'LPG Gerem',
    category: 'TUKS_BESAR',
    layerGroup: 'TUKS_JETTY',
    categoryLabel: 'TUKS & Jetty Gas Energi',
    operator: 'PT Pertamina Energy Terminal / Patra Niaga (LPG Terminal)',
    mainCommodities: 'Gas Elpiji (LPG Propana & Butana) Suplai Jawa Bagian Barat',
    vesselTypes: ['LPG Tanker', 'Pressurized Gas Carrier'],
    routeSummary: 'Jetty Terminal LPG Pesisir Tanjung Gerem – Tanjung Sekong',
    regionLabel: 'Gerem / Pulomerak, Kota Cilegon',
    lat: -5.9668,
    lng: 105.9938,
    matchKeywords: ['LPG GEREM', 'TANJUNG SEKONG', 'LPG TERMINAL', 'GAS CARRIER'],
  },
  {
    id: 'tuks-indah-kiat',
    code: 'TUKS IKPP',
    name: 'TUKS PT Indah Kiat Pulp & Paper',
    shortLabel: 'Indah Kiat',
    category: 'TUKS_BESAR',
    layerGroup: 'TUKS_JETTY',
    categoryLabel: 'TUKS Kapasitas Besar',
    operator: 'PT Indah Kiat Pulp & Paper Tbk (APP Sinar Mas)',
    mainCommodities: 'Pulp, Kertas Industri, Chip Kayu & Bahan Baku Serat',
    vesselTypes: ['General Cargo', 'Breakbulk Carrier'],
    routeSummary: 'Dermaga Khusus Industri Pulp & Kertas Merak',
    regionLabel: 'Pulomerak, Kota Cilegon',
    lat: -5.9200,
    lng: 105.9951,
    matchKeywords: ['INDAH KIAT', 'IKPP', 'SINAR MERAK'],
  },
  {
    id: 'tuks-pltu-lontar',
    code: 'TUKS LONTAR',
    name: 'TUKS PLTU Lontar Tangerang',
    shortLabel: 'PLTU Lontar',
    category: 'TUKS_BESAR',
    layerGroup: 'TUKS_JETTY',
    categoryLabel: 'TUKS Kapasitas Besar',
    operator: 'PT PLN Indonesia Power UBP Banten 3 Lontar',
    mainCommodities: 'Batu Bara Pasokan Pembangkit Listrik Pesisir Utara Tangerang',
    vesselTypes: ['Tongkang Batu Bara', 'Bulk Carrier', 'Tugboat'],
    routeSummary: 'Jetty Batu Bara Pesisir Utara Laut Jawa Bagian Barat Banten',
    regionLabel: 'Kemiri, Kab. Tangerang',
    lat: -6.0405,
    lng: 106.4697,
    matchKeywords: ['PLTU LONTAR', 'UBP LONTAR'],
  },
  {
    id: 'tuks-cemindo-bayah',
    code: 'TUKS CEMINDO',
    name: 'TUKS PT Cemindo Gemilang Bayah',
    shortLabel: 'Cemindo',
    category: 'TUKS_BESAR',
    layerGroup: 'TUKS_JETTY',
    categoryLabel: 'TUKS Kapasitas Besar',
    operator: 'PT Cemindo Gemilang Tbk (Semen Merah Putih)',
    mainCommodities: 'Klinker, Semen Curah & Batu Bara Pesisir Selatan Banten',
    vesselTypes: ['Cement Carrier', 'Bulk Carrier'],
    routeSummary: 'Pelabuhan Khusus Semen & Curah Samudra Hindia Pesisir Bayah',
    regionLabel: 'Bayah, Kab. Lebak',
    lat: -6.9530,
    lng: 106.2395,
    matchKeywords: ['CEMINDO', 'SEMEN MERAH PUTIH'],
  },

  // === 3. SUB-LAYER OPSIONAL TPI / PANGKALAN KECIL (DEFAULT OFF DI ZOOM JAUH) ===
  {
    id: 'tpi-tanjung-kait',
    code: 'TPI TJ. KAIT',
    name: 'TPI / Pangkalan Nelayan Tanjung Kait',
    shortLabel: 'Tj. Kait',
    category: 'TPI_PANGKALAN',
    layerGroup: 'TPI_KECIL',
    categoryLabel: 'TPI / Pangkalan Kecil',
    operator: 'KUD / Pengelola TPI Tanjung Kait (Mauk)',
    mainCommodities: 'Ikan Segar Laut Jawa, Udang & Kepiting Rajungan',
    vesselTypes: ['Perahu Motor Nelayan < 10 GT'],
    routeSummary: 'Pangkalan Pendaratan Ikan Pesisir Mauk – Laut Jawa',
    regionLabel: 'Mauk, Kab. Tangerang',
    lat: -6.0129,
    lng: 106.6809,
    matchKeywords: ['TANJUNG KAIT', 'MAUK'],
  },
  {
    id: 'tpi-dadap',
    code: 'TPI DADAP',
    name: 'TPI / Pangkalan Nelayan Dadap',
    shortLabel: 'Dadap',
    category: 'TPI_PANGKALAN',
    layerGroup: 'TPI_KECIL',
    categoryLabel: 'TPI / Pangkalan Kecil',
    operator: 'Pengelola TPI Dadap (Kosambi)',
    mainCommodities: 'Tangkapan Ikan Harian & Kerang Hijau Teluk Jakarta Barat',
    vesselTypes: ['Perahu Nelayan Tradisional'],
    routeSummary: 'Pangkalan Nelayan Muara Dadap – Kosambi',
    regionLabel: 'Kosambi, Kab. Tangerang',
    lat: -6.0828,
    lng: 106.7124,
    matchKeywords: ['DADAP', 'KOSAMBI'],
  },
  {
    id: 'tpi-lontar',
    code: 'TPI LONTAR',
    name: 'TPI / Pangkalan Nelayan Lontar',
    shortLabel: 'TPI Lontar',
    category: 'TPI_PANGKALAN',
    layerGroup: 'TPI_KECIL',
    categoryLabel: 'TPI / Pangkalan Kecil',
    operator: 'Pengelola TPI Lontar (Tirtayasa)',
    mainCommodities: 'Ikan Pelagis Kecil, Rajungan & Udang Teluk Banten Timur',
    vesselTypes: ['Perahu Motor Nelayan'],
    routeSummary: 'Pangkalan Pendaratan Ikan Desa Lontar',
    regionLabel: 'Tirtayasa, Kab. Serang',
    lat: -5.9718,
    lng: 106.2882,
    matchKeywords: ['TPI LONTAR', 'DESA LONTAR'],
  },
  {
    id: 'tpi-pontang',
    code: 'TPI PONTANG',
    name: 'TPI / Pangkalan Nelayan Pontang',
    shortLabel: 'Pontang',
    category: 'TPI_PANGKALAN',
    layerGroup: 'TPI_KECIL',
    categoryLabel: 'TPI / Pangkalan Kecil',
    operator: 'Pengelola TPI Pontang (Tanjung Pontang)',
    mainCommodities: 'Hasil Tangkapan Laut & Tambak Pesisir Teluk Banten',
    vesselTypes: ['Perahu Nelayan Tradisional'],
    routeSummary: 'Pangkalan Pendaratan Ikan Tanjung Pontang',
    regionLabel: 'Pontang, Kab. Serang',
    lat: -6.0168,
    lng: 106.2654,
    matchKeywords: ['PONTANG', 'TANJUNG PONTANG'],
  },
  {
    id: 'tpi-bojonegara',
    code: 'TPI BOJONEGARA',
    name: 'TPI / Pangkalan Nelayan Bojonegara',
    shortLabel: 'Bojonegara',
    category: 'TPI_PANGKALAN',
    layerGroup: 'TPI_KECIL',
    categoryLabel: 'TPI / Pangkalan Kecil',
    operator: 'Kelompok Nelayan & TPI Bojonegara',
    mainCommodities: 'Ikan Karang & Tangkapan Harian Teluk Bojonegara',
    vesselTypes: ['Perahu Motor Tempel'],
    routeSummary: 'Pangkalan Nelayan Tradisional Teluk Bojonegara',
    regionLabel: 'Bojonegara, Kab. Serang',
    lat: -5.9046,
    lng: 106.0958,
    matchKeywords: ['TPI BOJONEGARA'],
  },
  {
    id: 'tpi-panimbang',
    code: 'TPI PANIMBANG',
    name: 'TPI / Pangkalan Nelayan Panimbang',
    shortLabel: 'Panimbang',
    category: 'TPI_PANGKALAN',
    layerGroup: 'TPI_KECIL',
    categoryLabel: 'TPI / Pangkalan Kecil',
    operator: 'Pengelola TPI Panimbang / Muara Ciseukeut',
    mainCommodities: 'Ikan Tangkapan Teluk Lada & Perahu Wisata Tanjung Lesung',
    vesselTypes: ['Perahu Nelayan', 'Perahu Wisata'],
    routeSummary: 'Pangkalan Pendaratan Ikan Teluk Lada – Panimbang',
    regionLabel: 'Panimbang, Kab. Pandeglang',
    lat: -6.4842,
    lng: 105.6848,
    matchKeywords: ['PANIMBANG', 'TANJUNG LESUNG'],
  },
  {
    id: 'tpi-sumur',
    code: 'TPI SUMUR',
    name: 'TPI / Pangkalan Nelayan Sumur',
    shortLabel: 'Sumur',
    category: 'TPI_PANGKALAN',
    layerGroup: 'TPI_KECIL',
    categoryLabel: 'TPI / Pangkalan Kecil',
    operator: 'Pengelola TPI Sumur / Gerbang Ujung Kulon',
    mainCommodities: 'Ikan Karang, Tongkol & Angkutan Wisata Pulau Peucang/Panaitan',
    vesselTypes: ['Perahu Motor Nelayan', 'Kapal Wisata Ujung Kulon'],
    routeSummary: 'Pangkalan Nelayan & Penyeberangan Wisata Taman Nasional Ujung Kulon',
    regionLabel: 'Sumur, Kab. Pandeglang',
    lat: -6.6618,
    lng: 105.5812,
    matchKeywords: ['SUMUR', 'UJUNG KULON', 'PEUCANG'],
  },
  {
    id: 'tpi-bayah',
    code: 'TPI BAYAH',
    name: 'TPI / Pangkalan Nelayan Bayah',
    shortLabel: 'Bayah',
    category: 'TPI_PANGKALAN',
    layerGroup: 'TPI_KECIL',
    categoryLabel: 'TPI / Pangkalan Kecil',
    operator: 'Pengelola TPI Pantai Bayah',
    mainCommodities: 'Ikan Layur, Tuna & Lobster Pesisir Selatan Lebak',
    vesselTypes: ['Perahu Jukung / Motor Tempel'],
    routeSummary: 'Pangkalan Pendaratan Ikan Tradisional Pesisir Bayah',
    regionLabel: 'Bayah, Kab. Lebak',
    lat: -6.9372,
    lng: 106.253,
    matchKeywords: ['TPI BAYAH', 'PANTAI BAYAH'],
  },
  {
    id: 'tpi-sawarna',
    code: 'TPI SAWARNA',
    name: 'TPI / Pangkalan Nelayan Sawarna',
    shortLabel: 'Sawarna',
    category: 'TPI_PANGKALAN',
    layerGroup: 'TPI_KECIL',
    categoryLabel: 'TPI / Pangkalan Kecil',
    operator: 'Pengelola TPI Ciantir / Sawarna',
    mainCommodities: 'Lobster, Layur & Hasil Tangkapan Samudra Hindia',
    vesselTypes: ['Perahu Jukung Nelayan Selatan'],
    routeSummary: 'Pangkalan Nelayan Pesisir Pantai Sawarna',
    regionLabel: 'Bayah (Sawarna), Kab. Lebak',
    lat: -6.9852,
    lng: 106.3045,
    matchKeywords: ['SAWARNA', 'CIANTIR'],
  },
];

export const BANTEN_PRIMARY_PORTS: BantenPortMaster[] = BANTEN_MAJOR_PORTS.filter(
  (p) => p.layerGroup === 'PRIMARY'
);

export const BANTEN_TUKS_JETTY_PORTS: BantenPortMaster[] = BANTEN_MAJOR_PORTS.filter(
  (p) => p.layerGroup === 'TUKS_JETTY'
);

export const BANTEN_TPI_PORTS: BantenPortMaster[] = BANTEN_MAJOR_PORTS.filter(
  (p) => p.layerGroup === 'TPI_KECIL'
);

export function filterVisibleBantenPorts(options: {
  selectedPortId?: string | null;
  tuksLayerEnabled: boolean;
  tpiLayerEnabled: boolean;
}): BantenPortMaster[] {
  const {selectedPortId, tuksLayerEnabled, tpiLayerEnabled} = options;
  if (selectedPortId) {
    return BANTEN_MAJOR_PORTS.filter((p) => p.id === selectedPortId);
  }
  return BANTEN_MAJOR_PORTS.filter((p) => {
    if (p.layerGroup === 'TUKS_JETTY') return tuksLayerEnabled;
    if (p.layerGroup === 'TPI_KECIL') return tpiLayerEnabled;
    return true;
  });
}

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
        categoryLabel:
          v.serviceType === 'EKSEKUTIF' ? 'Feri Eksekutif D6' : `Feri Reguler D${v.dermagaNumber}`,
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
  const isTpiSmall = port.layerGroup === 'TPI_KECIL';
  const nearJettyRadiusM = isTpiSmall ? 700 : 1_250;
  const maxApproachRadiusM = isTpiSmall ? 1_800 : port.layerGroup === 'TUKS_JETTY' ? 2_200 : 4_800;

  for (const bv of snapshot.nonAsdpVessels) {
    if (seenIds.has(bv.id)) continue;
    const distM = distanceMeters(portPt, {lat: bv.lat, lng: bv.lng});
    const destUpper = `${bv.destination} ${bv.corridorName} ${bv.syncedAsdpSummary ?? ''}`.toUpperCase();
    const keywordMatch = port.matchKeywords.some((kw) => destUpper.includes(kw));
    const explicitTargetMatch = bv.targetPortId === port.id;

    // For dense Cilegon & Bojonegara jetty clusters, avoid claiming another berth's vessel
    if (bv.targetPortId && bv.targetPortId !== port.id && distM > 700) {
      continue;
    }

    const nearJetty = distM <= nearJettyRadiusM;
    const approachingProximity =
      distM <= maxApproachRadiusM &&
      (explicitTargetMatch || keywordMatch || port.layerGroup === 'PRIMARY');

    if (!explicitTargetMatch && !keywordMatch && !nearJetty && !approachingProximity) {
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
