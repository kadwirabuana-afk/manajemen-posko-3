import type {Posko, PoskoType} from '../types/posko';
import {DEFAULT_ATTENDANCE_RADIUS_METERS, FIELD_LIMITS, sanitizeText} from './validation';

export interface BantenPoskoPreset {
  code: string;
  name: string;
  type: PoskoType;
  address: string;
  regency: string;
  corridor: string;
  lat: number;
  lng: number;
  radiusMeters: number;
  targetPersonnel: number;
  commanderName: string;
}

export const BANTEN_POSKO_PENDING_COORDS = [
  {
    name: 'Terminal Kadubanen',
    regency: 'Kabupaten Tangerang',
    reason: 'Alamat & koordinat belum tersedia',
  },
] as const;

const RAW_PRESETS: Array<{
  code: string;
  name: string;
  type: PoskoType;
  address: string;
  regency: string;
  lat: number;
  lng: number;
}> = [
  {
    code: 'POS-01',
    name: 'P. Exit Tol Merak',
    type: 'Pos Pam',
    address: 'Jl. Tol Jakarta–Merak (Gerbang Tol Merak), Gerem, Gerogol',
    regency: 'Kota Cilegon',
    lat: -5.973085,
    lng: 106.008675,
  },
  {
    code: 'POS-02',
    name: 'P. Exit Tol Cilegon Timur',
    type: 'Pos Pam',
    address: 'Jl. Tol Tangerang–Merak (Exit Tol Cilegon Timur), Kramatwatu',
    regency: 'Kota Cilegon',
    lat: -6.02505,
    lng: 106.09522,
  },
  {
    code: 'POS-03',
    name: 'P. Cikuasa Bawah',
    type: 'Pos Pam',
    address: 'Jl. Cikuasa Bawah, Pulomerak',
    regency: 'Kota Cilegon',
    lat: -5.932907,
    lng: 105.999713,
  },
  {
    code: 'POS-04',
    name: 'P. Simpang JLS',
    type: 'Pos Pam',
    address: 'Jl. Lingkar Selatan (JLS), Kepuh, Ciwandan',
    regency: 'Kota Cilegon',
    lat: -6.02443,
    lng: 105.95072,
  },
  {
    code: 'POS-05',
    name: 'P. Simpang Baros',
    type: 'Pos Pam',
    address: 'Jl. Jaksa Agung R. Soeprapto, Baros',
    regency: 'Kabupaten Serang',
    lat: -6.210108,
    lng: 106.135582,
  },
  {
    code: 'POS-06',
    name: 'P. Simpang Palima',
    type: 'Pos Pam',
    address: 'Jl. Raya Serang–Pandeglang, Sindangsari, Curug',
    regency: 'Kota Serang',
    lat: -6.178926,
    lng: 106.148928,
  },
  {
    code: 'POS-07',
    name: 'P. Simpang Mengger',
    type: 'Pos Pam',
    address: 'Mengger, Batubantar, Cimanuk',
    regency: 'Kabupaten Pandeglang',
    lat: -6.349747,
    lng: 106.043349,
  },
  {
    code: 'POS-08',
    name: 'P. Simpang PCI',
    type: 'Pos Pam',
    address: 'Kedaleman, Cibeber',
    regency: 'Kota Cilegon',
    lat: -6.033593,
    lng: 106.081488,
  },
  {
    code: 'POS-09',
    name: 'P. Mercusuar Anyer',
    type: 'Pos Pam',
    address: 'Jl. Raya Bandulu Anyer Km 131, Cikoneng, Anyar',
    regency: 'Kabupaten Serang',
    lat: -6.070548,
    lng: 105.885074,
  },
  {
    code: 'POS-10',
    name: 'P. Simpang Teneng',
    type: 'Pos Pam',
    address: 'Jl. Raya Karang Bolong, Sindanglaya, Cinangka',
    regency: 'Kabupaten Serang',
    lat: -6.133684,
    lng: 105.864935,
  },
  {
    code: 'POS-11',
    name: 'P. Simpang Ciomas',
    type: 'Pos Pam',
    address: 'Jl. Palka, Sukadana, Ciomas',
    regency: 'Kabupaten Serang',
    lat: -6.215792,
    lng: 106.045631,
  },
  {
    code: 'POS-12',
    name: 'P. Pasar Anyer',
    type: 'Pos Pam',
    address: 'Jl. Raya Anyer–Mancak, Kosambironyok, Anyar',
    regency: 'Kabupaten Serang',
    lat: -6.054329,
    lng: 105.928859,
  },
  {
    code: 'POS-13',
    name: 'P. Simpang Kadubanen',
    type: 'Pos Pam',
    address: 'Jl. Kadubanen, Kabayan, Pandeglang',
    regency: 'Kabupaten Pandeglang',
    lat: -6.317452,
    lng: 106.119202,
  },
  {
    code: 'POS-14',
    name: 'P. Simpang Caringin',
    type: 'Pos Pam',
    address: 'Jl. Raya Jiput Caringin, Pejamben, Carita',
    regency: 'Kabupaten Pandeglang',
    lat: -6.35039,
    lng: 105.826865,
  },
  {
    code: 'POS-15',
    name: 'P. Simpang Bitung',
    type: 'Pos Pam',
    address: 'Jl. Raya Bitung–Curug',
    regency: 'Kabupaten Tangerang',
    lat: -6.255327,
    lng: 106.560428,
  },
  {
    code: 'POS-16',
    name: 'P. Gereja Kristen Indonesia',
    type: 'Pos Pam',
    address: 'Jl. Pangeran Diponegoro No. 4, Kotabaru, Serang',
    regency: 'Kota Serang',
    lat: -6.115182,
    lng: 106.15325,
  },
  {
    code: 'POS-17',
    name: 'P. Gereja Katolik Kristus Raja',
    type: 'Pos Pam',
    address: 'Jl. H. Abdulah No. 2, Cimuncang, Serang',
    regency: 'Kota Serang',
    lat: -6.117199,
    lng: 106.158375,
  },
  {
    code: 'POS-18',
    name: 'P. Gereja HKBP',
    type: 'Pos Pam',
    address: 'Jl. Veteran No. 5, Kotabaru, Serang',
    regency: 'Kota Serang',
    lat: -6.116605,
    lng: 106.153203,
  },
  {
    code: 'POS-19',
    name: 'P. Gereja Katolik Santa Maria',
    type: 'Pos Pam',
    address: 'Jl. Multatuli No. 38, Muara Ciujung Barat, Rangkasbitung',
    regency: 'Kabupaten Lebak',
    lat: -6.354224,
    lng: 106.247098,
  },
  {
    code: 'POS-20',
    name: 'P. Gereja Kristen Pasundan',
    type: 'Pos Pam',
    address: 'Pasir Kembang, Maja',
    regency: 'Kabupaten Lebak',
    lat: -6.350562,
    lng: 106.37677,
  },
  {
    code: 'POS-21',
    name: 'P. Gereja Olivia Citra Raya',
    type: 'Pos Pam',
    address: 'Jl. Citra Raya Utama Timur Blok L2 Kav. 31, Panongan',
    regency: 'Kabupaten Tangerang',
    lat: -6.248381,
    lng: 106.531493,
  },
  {
    code: 'PLB-01',
    name: 'Pelabuhan Penyeberangan Merak',
    type: 'Pelabuhan',
    address: 'Pelabuhan Merak, Tamansari, Pulomerak',
    regency: 'Kota Cilegon',
    lat: -5.930722,
    lng: 105.99566,
  },
  {
    code: 'STS-01',
    name: 'Stasiun Merak',
    type: 'Stasiun',
    address: 'Tamansari, Pulomerak',
    regency: 'Kota Cilegon',
    lat: -5.930121,
    lng: 105.996782,
  },
  {
    code: 'STS-02',
    name: 'Stasiun Serang',
    type: 'Stasiun',
    address: 'Jl. Samaun Bakri, Cimuncang, Serang',
    regency: 'Kota Serang',
    lat: -6.11238,
    lng: 106.15857,
  },
  {
    code: 'STS-03',
    name: 'Stasiun Rangkasbitung',
    type: 'Stasiun',
    address: 'Muara Ciujung Timur, Rangkasbitung',
    regency: 'Kabupaten Lebak',
    lat: -6.35268,
    lng: 106.25153,
  },
  {
    code: 'TOL-01',
    name: 'Tol Gate Merak',
    type: 'Toll',
    address: 'Jl. Tol Jakarta–Merak, Gerem, Gerogol',
    regency: 'Kota Cilegon',
    lat: -5.973085,
    lng: 106.008675,
  },
  {
    code: 'TOL-02',
    name: 'Tol Gate Serang',
    type: 'Toll',
    address: 'Jl. Tol Tangerang–Merak, Panancangan, Cipocok Jaya',
    regency: 'Kota Serang',
    lat: -6.116195,
    lng: 106.182933,
  },
  {
    code: 'TOL-03',
    name: 'Tol Gate Cikupa',
    type: 'Toll',
    address: 'Jl. Nasional 1 No. 1, Pasir Gadung, Cikupa',
    regency: 'Kabupaten Tangerang',
    lat: -6.206188,
    lng: 106.522087,
  },
  {
    code: 'TRM-01',
    name: 'Terminal Terpadu Merak',
    type: 'Terminal',
    address: 'Merak, Mekarsari, Pulomerak',
    regency: 'Kota Cilegon',
    lat: -5.934844,
    lng: 106.000929,
  },
  {
    code: 'TRM-02',
    name: 'Terminal Pakupatan',
    type: 'Terminal',
    address: 'Jl. Raya Serang–Jakarta Km 4 No. 1B, Banjaragung, Cipocok Jaya',
    regency: 'Kota Serang',
    lat: -6.12175,
    lng: 106.19652,
  },
  {
    code: 'TRM-03',
    name: 'Terminal Labuan',
    type: 'Terminal',
    address: 'Bama, Pagelaran',
    regency: 'Kabupaten Pandeglang',
    lat: -6.394228,
    lng: 105.842926,
  },
  {
    code: 'TRM-04',
    name: 'Terminal Kaduagung',
    type: 'Terminal',
    address: 'Jl. Soekarno-Hatta No. 16, Pasar Keong, Cibadak',
    regency: 'Kabupaten Lebak',
    lat: -6.34715,
    lng: 106.230766,
  },
  {
    code: 'TRM-05',
    name: 'Terminal Poris Plawad',
    type: 'Terminal',
    address: 'Jl. Benteng Betawi, Poris Plawad',
    regency: 'Kota Tangerang',
    lat: -6.173067,
    lng: 106.6647,
  },
];

export const BANTEN_POSKO_PRESETS: BantenPoskoPreset[] = RAW_PRESETS.map((item) => ({
  code: sanitizeText(item.code, FIELD_LIMITS.codeMax),
  name: sanitizeText(item.name, FIELD_LIMITS.nameMax),
  type: item.type,
  address: item.address,
  regency: item.regency,
  corridor: sanitizeText(`${item.address} · ${item.regency}`, FIELD_LIMITS.corridorMax),
  lat: Number(item.lat.toFixed(6)),
  lng: Number(item.lng.toFixed(6)),
  radiusMeters: DEFAULT_ATTENDANCE_RADIUS_METERS,
  targetPersonnel: item.type === 'Pos Pam' ? 6 : 4,
  commanderName: 'Koordinator Dishub Banten',
}));

export function buildPublicPreviewPoskos(): Posko[] {
  return BANTEN_POSKO_PRESETS.map((p, idx) => ({
    id: `preview_pos_${String(idx + 1).padStart(2, '0')}`,
    operationId: 'preview_ops_banten',
    code: p.code,
    name: p.name,
    type: p.type,
    corridor: p.corridor,
    lat: p.lat,
    lng: p.lng,
    radiusMeters: p.radiusMeters,
    targetPersonnel: p.targetPersonnel,
    commanderName: p.commanderName,
    isActive: true,
    ownerUid: 'system',
  }));
}
