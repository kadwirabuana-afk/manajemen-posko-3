import type {Timestamp} from 'firebase/firestore';

export type Kesatuan =
  | 'Bidang Lalu Lintas (LLAJ)'
  | 'Bidang Angkutan & Terminal'
  | 'Pengawasan & Pengendalian (Wasdal)'
  | 'Unit Reaksi Cepat (URC)'
  | 'Teknis Perlengkapan Jalan'
  | 'Sekretariat / Posko Induk';

export type DutyCategory =
  | 'Menunggu Penetapan'
  | 'Pengatur Lalu Lintas'
  | 'Pendataan Penumpang'
  | 'Petugas Luar Dishub'
  | 'Koordinator Admin';

export type EmploymentType = 'dishub_banten' | 'eksternal';

export type OfficerTaskRole = 'Pengatur Lalu Lintas' | 'Pendataan Penumpang';

export type HubCategory =
  | 'Jalur Lalu Lintas'
  | 'Stasiun'
  | 'Terminal'
  | 'Pelabuhan'
  | 'Bandara'
  | 'Toll';

export type PassengerHubType = 'Stasiun' | 'Terminal' | 'Pelabuhan' | 'Bandara' | 'Toll';

export type ShiftKerja = string;

export interface ShiftScheduleConfig {
  id: string;
  shift1Name: string;
  shift1Start: string;
  shift1End: string;
  shift2Name: string;
  shift2Start: string;
  shift2End: string;
  updatedByUid: string;
  updatedAt?: Timestamp;
}

export type DutyStatus =
  | 'Hadir'
  | 'Patroli Jalur'
  | 'Pengaturan Lalin'
  | 'Istirahat'
  | 'Izin'
  | 'Selesai Tugas';

export type PoskoPostType = 'Pos Pam' | 'Pos Yan' | 'Pos Terpadu' | 'Pos Pantau';
export type PoskoType = PoskoPostType | PassengerHubType;

export type HolidayType =
  | 'Idul Fitri / Mudik'
  | 'Natal & Tahun Baru'
  | 'Libur Nasional'
  | 'Arus Balik'
  | 'Kegiatan Khusus';

export type OperationStatus = 'active' | 'completed' | 'planned' | 'archived';

export type CoordSource = 'gps_camera' | 'gps' | 'manual_map';

export type UserRole = 'petugas' | 'komandan';

export type AttendanceVerificationStatus = 'Disetujui' | 'Ditolak';

export type BroadcastPriority = 'Siaga' | 'Penting' | 'Info';

export type BroadcastAudience =
  | 'Semua Petugas'
  | 'Pengatur Lalu Lintas'
  | 'Pendataan Penumpang';

export interface UserBadge {
  uid: string;
  displayName: string;
  nrp: string;
  pangkat: string;
  kesatuan: Kesatuan;
  dutyCategory: DutyCategory;
  role: UserRole;
  employmentType?: EmploymentType;
  externalInstitution?: string;
  identitySubmitted?: boolean;
  isDisabled?: boolean;
  photoDataUrl?: string;
  profileCompleted?: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  phone: string;
  updatedAt?: Timestamp;
}

export interface Operation {
  id: string;
  name: string;
  holidayType: HolidayType;
  startDate: string;
  endDate: string;
  status: OperationStatus;
  ownerUid: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Posko {
  id: string;
  operationId: string;
  code: string;
  name: string;
  type: PoskoType;
  corridor: string;
  lat: number;
  lng: number;
  radiusMeters: number;
  targetPersonnel: number;
  commanderName: string;
  isActive: boolean;
  ownerUid: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PoskoAssignment {
  id: string;
  operationId: string;
  poskoId: string;
  poskoName: string;
  officerName: string;
  nip: string;
  officerRole: OfficerTaskRole;
  hubCategory: HubCategory;
  shift: ShiftKerja;
  isActive: boolean;
  ownerUid: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PassengerLog {
  id: string;
  operationId: string;
  poskoId: string;
  poskoName: string;
  hubType: PassengerHubType;
  hubName: string;
  logDate: string;
  shift: ShiftKerja;
  arrivals: number;
  departures: number;
  totalPassengers: number;
  vehicleCount: number;
  vehiclesIn?: number;
  vehiclesOut?: number;
  asdpRoda2?: number;
  asdpRoda4?: number;
  reporterName: string;
  recordedByUid: string;
  isPublished: boolean;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Attendance {
  id: string;
  operationId: string;
  poskoId: string;
  poskoName: string;
  userId: string;
  recordedByUid: string;
  officerName: string;
  nrp: string;
  pangkat: string;
  kesatuan: Kesatuan;
  shift: ShiftKerja;
  dutyStatus: DutyStatus;
  lat: number;
  lng: number;
  accuracyMeters: number;
  coordSource: CoordSource;
  distanceFromPoskoMeters: number;
  geofenceValid: boolean;
  photoDataUrl: string;
  driveFileUrl?: string;
  capturedAtIso: string;
  notes: string;
  checkInDate: string;
  verificationStatus?: AttendanceVerificationStatus;
  verificationNote?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AdminBroadcast {
  id: string;
  title: string;
  message: string;
  priority: BroadcastPriority;
  targetAudience: BroadcastAudience;
  senderName: string;
  senderUid: string;
  createdAt?: Timestamp;
}

export interface BroadcastReadReceipt {
  uid: string;
  broadcastId?: string;
  officerName: string;
  readAt?: Timestamp;
}

export type TrafficSituationCondition =
  | 'Lancar'
  | 'Ramai Lancar'
  | 'Padat'
  | 'Macet'
  | 'Rekayasa Lalin'
  | 'Kejadian Darurat';

export interface PoskoChatMessage {
  id: string;
  operationId: string;
  poskoId: string;
  poskoCode: string;
  poskoName: string;
  condition: TrafficSituationCondition;
  templateLabel: string;
  message: string;
  senderUid: string;
  senderName: string;
  senderFirstName?: string;
  senderPoskoCode?: string;
  senderRoleLabel: string;
  replyToId?: string;
  replyToSender?: string;
  replyToSnippet?: string;
  attachmentName?: string;
  attachmentMimeType?: string;
  attachmentSize?: number;
  attachmentDataUrl?: string;
  driveFileUrl?: string;
  driveFileId?: string;
  isActive: boolean;
  createdAt?: Timestamp;
}

export interface TrafficChatTemplateOption {
  condition: TrafficSituationCondition;
  shortLabel: string;
  templates: Array<{
    label: string;
    text: string;
  }>;
}

export const TRAFFIC_CONDITION_OPTIONS: TrafficSituationCondition[] = [
  'Lancar',
  'Ramai Lancar',
  'Padat',
  'Macet',
  'Rekayasa Lalin',
  'Kejadian Darurat',
];

export const TRAFFIC_CHAT_TEMPLATES: TrafficChatTemplateOption[] = [
  {
    condition: 'Lancar',
    shortLabel: 'Lancar',
    templates: [
      {
        label: 'Arus Lancar 2 Arah',
        text: 'Situasi arus lalu lintas di sekitar pos terpantau lancar di kedua arah, tidak ada antrean kendaraan.',
      },
      {
        label: 'Volume Normal',
        text: 'Volume kendaraan normal dan terkendali, petugas tetap bersiaga di titik pengamatan.',
      },
    ],
  },
  {
    condition: 'Ramai Lancar',
    shortLabel: 'Ramai Lancar',
    templates: [
      {
        label: 'Ramai Lancar Terkendali',
        text: 'Arus lalu lintas terpantau ramai lancar, kecepatan kendaraan stabil tanpa hambatan berarti.',
      },
      {
        label: 'Peningkatan Volume',
        text: 'Terjadi peningkatan volume kendaraan melintas di depan pos, namun arus tetap mengalir lancar.',
      },
    ],
  },
  {
    condition: 'Padat',
    shortLabel: 'Padat',
    templates: [
      {
        label: 'Kepadatan Simpang / Exit',
        text: 'Arus lalu lintas terpantau padat dengan antrean ±500 meter. Petugas sedang melakukan pengaturan manual.',
      },
      {
        label: 'Tersendat Aktivitas Simpul',
        text: 'Terjadi kepadatan akibat aktivitas keluar-masuk kendaraan umum/penumpang di sekitar pos.',
      },
    ],
  },
  {
    condition: 'Macet',
    shortLabel: 'Macet',
    templates: [
      {
        label: 'Antrean Panjang >1 KM',
        text: 'Terjadi kemacetan panjang (>1 km) di koridor pos. Tim sedang melaksanakan penguraian arus intensif.',
      },
      {
        label: 'Butuh Perbantuan Personel',
        text: 'Kepadatan tinggi mengarah ke kemacetan total di simpang utama, mohon dukungan perbantuan pengaturan.',
      },
    ],
  },
  {
    condition: 'Rekayasa Lalin',
    shortLabel: 'Rekayasa',
    templates: [
      {
        label: 'Pengalihan / One Way',
        text: 'Diberlakukan rekayasa lalu lintas (pengalihan arus / sistem satu arah sementara) untuk mengurai antrean.',
      },
      {
        label: 'Penutupan U-Turn',
        text: 'Dilakukan penutupan sementara putaran balik (U-turn) di sekitar pos guna memperlancar lajur utama.',
      },
    ],
  },
  {
    condition: 'Kejadian Darurat',
    shortLabel: 'Darurat',
    templates: [
      {
        label: 'Kendaraan Mogok / Gangguan',
        text: 'Terdapat kendaraan mogok/gangguan di badan jalan sekitar pos, sedang dilakukan pengamanan dan evakuasi.',
      },
      {
        label: 'Laka / Cuaca / Hambatan',
        text: 'Terjadi insiden lalu lintas / hambatan jalan di dekat lokasi pos. Petugas siaga mengamankan jalur.',
      },
    ],
  },
];

export const KESATUAN_OPTIONS: Kesatuan[] = [
  'Bidang Lalu Lintas (LLAJ)',
  'Bidang Angkutan & Terminal',
  'Pengawasan & Pengendalian (Wasdal)',
  'Unit Reaksi Cepat (URC)',
  'Teknis Perlengkapan Jalan',
  'Sekretariat / Posko Induk',
];

export const OFFICER_TASK_ROLES: OfficerTaskRole[] = [
  'Pengatur Lalu Lintas',
  'Pendataan Penumpang',
];

export const HUB_CATEGORY_OPTIONS: HubCategory[] = [
  'Jalur Lalu Lintas',
  'Stasiun',
  'Terminal',
  'Pelabuhan',
  'Bandara',
  'Toll',
];

export const PASSENGER_HUB_TYPES: PassengerHubType[] = [
  'Stasiun',
  'Terminal',
  'Pelabuhan',
  'Bandara',
  'Toll',
];

export const BANTEN_HUB_PRESETS: Record<PassengerHubType, string[]> = {
  Stasiun: [
    'Stasiun Merak',
    'Stasiun Serang',
    'Stasiun Rangkasbitung',
    'Stasiun Tigaraksa',
    'Stasiun Tangerang',
  ],
  Terminal: [
    'Terminal Terpadu Merak',
    'Terminal Pakupatan',
    'Terminal Labuan',
    'Terminal Kaduagung',
    'Terminal Poris Plawad',
    'Terminal Kadubanen',
    'Terminal Mandala Rangkasbitung',
  ],
  Pelabuhan: [
    'Pelabuhan Penyeberangan Merak',
    'Pelabuhan Ciwandan',
    'Pelabuhan Bandar Bakau Jaya (BBJ)',
    'Pelabuhan Karangantu',
  ],
  Bandara: ['Bandara Internasional Soekarno-Hatta', 'Bandara Pondok Cabe'],
  Toll: [
    'Tol Gate Merak',
    'Tol Gate Serang',
    'Tol Gate Cikupa',
    'Gerbang Tol Serang Barat',
    'Rest Area KM 43 / KM 68 Tol Tangerang-Merak',
  ],
};

export const DEFAULT_SHIFT_CONFIG: Omit<ShiftScheduleConfig, 'updatedAt'> = {
  id: 'global',
  shift1Name: 'Shift 1',
  shift1Start: '09:00',
  shift1End: '21:00',
  shift2Name: 'Shift 2',
  shift2Start: '21:00',
  shift2End: '09:00',
  updatedByUid: 'system',
};

export const SHIFT_OPTIONS: ShiftKerja[] = [
  'Shift 1 (09:00-21:00)',
  'Shift 2 (21:00-09:00)',
];

export const DUTY_STATUS_OPTIONS: DutyStatus[] = [
  'Hadir',
  'Patroli Jalur',
  'Pengaturan Lalin',
  'Istirahat',
  'Izin',
  'Selesai Tugas',
];

export const POSKO_POST_TYPES: PoskoPostType[] = [
  'Pos Pam',
  'Pos Yan',
  'Pos Terpadu',
  'Pos Pantau',
];

export const PASSENGER_LOCATION_TYPES: PassengerHubType[] = [
  'Terminal',
  'Bandara',
  'Pelabuhan',
  'Toll',
  'Stasiun',
];

export const POSKO_TYPE_OPTIONS: PoskoType[] = [
  ...POSKO_POST_TYPES,
  ...PASSENGER_LOCATION_TYPES,
];

export function isPassengerLocationType(type: PoskoType): type is PassengerHubType {
  return (PASSENGER_LOCATION_TYPES as readonly string[]).includes(type);
}

export const HOLIDAY_TYPE_OPTIONS: HolidayType[] = [
  'Idul Fitri / Mudik',
  'Natal & Tahun Baru',
  'Libur Nasional',
  'Arus Balik',
  'Kegiatan Khusus',
];
