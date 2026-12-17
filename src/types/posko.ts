import type {Timestamp} from 'firebase/firestore';

export type Kesatuan =
  | 'Pimpinan Dinas'
  | 'Kelompok Jabatan Fungsional'
  | 'Sub Bagian Umum dan Kepegawaian'
  | 'Bidang Prasarana dan Perlengkapan Jalan'
  | 'Bidang Lalu Lintas Jalan'
  | 'Bidang Angkutan dan Pengembangan Transportasi'
  | 'Bidang Perhubungan Laut, Udara dan Perkeretaapian'
  | 'UPTD Pengelola Prasarana Perhubungan';

export type LegacyKesatuan =
  | 'Bidang Lalu Lintas (LLAJ)'
  | 'Bidang Angkutan & Terminal'
  | 'Pengawasan & Pengendalian (Wasdal)'
  | 'Unit Reaksi Cepat (URC)'
  | 'Teknis Perlengkapan Jalan'
  | 'Sekretariat / Posko Induk';

export type CanonicalDutyCategory =
  | 'Menunggu Penetapan'
  | 'Pengolah Data'
  | 'Petugas Gatur Lalin'
  | 'Petugas PJL'
  | 'Koordinator Pos'
  | 'Petugas Patroli'
  | 'Petugas Pengawasan'
  | 'Driver Kendaraan'
  | 'Petugas BKO'
  | 'Admin Posko';

export type LegacyDutyCategory =
  | 'Pengatur Lalu Lintas'
  | 'Pendataan Penumpang'
  | 'Petugas Luar Dishub'
  | 'Koordinator Admin';

export type DutyCategory = CanonicalDutyCategory | LegacyDutyCategory;

export type AdminPreviewMode =
  | 'auto'
  | 'admin'
  | 'pengolah_data'
  | 'petugas_gatur_lalin'
  | 'petugas_pjl'
  | 'koordinator_pos'
  | 'petugas_patroli'
  | 'petugas_pengawasan'
  | 'driver_kendaraan'
  | 'petugas_bko'
  | 'petugas_lalin'
  | 'petugas_penumpang'
  | 'petugas_luar';

export type EmploymentType = 'dishub_banten' | 'eksternal';

export const ACTIVITY_TASK_ROLES = [
  'Pengolah Data',
  'Petugas Gatur Lalin',
  'Petugas PJL',
  'Koordinator Pos',
  'Petugas Patroli',
  'Petugas Pengawasan',
  'Driver Kendaraan',
  'Petugas BKO',
] as const;

export type ActivityTaskRole = (typeof ACTIVITY_TASK_ROLES)[number];

export type LegacyOfficerTaskRole =
  | 'Pengatur Lalu Lintas'
  | 'Pendataan Penumpang';

export type OfficerTaskRole = ActivityTaskRole | LegacyOfficerTaskRole;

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

export type PoskoPostType = 'Pos Pam' | 'Pos Yan' | 'Pos Terpadu' | 'POS PJL';
export type LegacyPoskoPostType = 'Pos Pantau';
export type PoskoType = PoskoPostType | PassengerHubType;

export type HolidayType =
  | 'Angkutan Lebaran (Angleb)'
  | 'Gatur Lalin Harian'
  | 'Operasi Khusus'
  | 'Idul Fitri / Mudik'
  | 'Natal & Tahun Baru'
  | 'Libur Nasional'
  | 'Arus Balik'
  | 'Kegiatan Khusus';

export type OperationStatus = 'active' | 'completed' | 'planned' | 'archived';

export type CoordSource = 'gps_camera' | 'gps' | 'manual_map';

export type UserRole = 'petugas' | 'komandan';

export type AttendanceVerificationStatus = 'Disetujui' | 'Ditolak';

export type AttendanceValidationMode =
  | 'posko_radius'
  | 'patrol_corridor'
  | 'mobile_banten'
  | 'admin_override';

export type BroadcastPriority = 'Siaga' | 'Penting' | 'Info';

export type BroadcastAudience =
  | 'Semua Petugas'
  | OfficerTaskRole;

export interface UserBadge {
  uid: string;
  displayName: string;
  nrp: string;
  pangkat: string;
  kesatuan: Kesatuan;
  dutyCategory: DutyCategory;
  secondaryDutyCategory?: DutyCategory | '';
  assignedPoskoIds?: string[];
  bkoStartDate?: string;
  bkoEndDate?: string;
  bkoExpiresAt?: Timestamp | null;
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

export interface CustomDishubEmployee {
  id: string;
  name: string;
  nip: string;
  sourceBaseId?: string;
  rankOrGroup?: string;
  positionTitle?: string;
  agency?: string;
  unit?: string;
  unitCode?: OrgUnitCode | '';
  officialId?: string;
  isActive: boolean;
  addedByUid: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Operation {
  id: string;
  name: string;
  holidayType: HolidayType;
  skNumber?: string;
  shift1Time?: string;
  shift2Time?: string;
  startDate: string;
  endDate: string;
  effectiveDates?: string[];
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

export type OrgUnitCode =
  | 'PIMPINAN'
  | 'FUNGSIONAL'
  | 'UMPEG'
  | 'PRASARANA'
  | 'LALIN'
  | 'ANGKUTAN'
  | 'HUBLA_UDARA_KA'
  | 'UPTD';

export interface OrgOfficial {
  id: string;
  name: string;
  jabatan: string;
  unit: string;
  unitCode: OrgUnitCode;
  atasanLangsung: string;
  nip?: string;
  employeeId?: string;
  sortOrder: number;
  isActive: boolean;
  updatedByUid?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PoskoAssignment {
  id: string;
  operationId: string;
  poskoId: string;
  poskoName: string;
  employeeId?: string;
  officerName: string;
  nip: string;
  officerRole: OfficerTaskRole;
  officerRoles?: OfficerTaskRole[];
  officialId?: string;
  jabatan?: string;
  unit?: string;
  agency?: string;
  isBko?: boolean;
  externalInstitution?: string;
  hubCategory: HubCategory;
  patrolCorridorId?: string;
  patrolCorridorName?: string;
  shift: ShiftKerja;
  assignedDates?: string[];
  notes?: string;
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
  patrolCorridorName?: string;
  validationMode?: AttendanceValidationMode;
  attendanceTaskRole?: DutyCategory;
  startLat?: number;
  startLng?: number;
  distanceMovedMeters?: number;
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
  | 'Kereta Lewat'
  | 'Kejadian Darurat';

export type ChatCategory = 'pribadi' | 'grup_data' | 'grup_lalin' | 'global';

export interface SessionContact {
  uid: string;
  operationId: string;
  displayName: string;
  firstName: string;
  roleLabel: string;
  poskoId?: string;
  poskoCode?: string;
  poskoName?: string;
  canDataChat: boolean;
  canLalinChat: boolean;
  isAdmin: boolean;
  isActive: boolean;
  updatedAt?: Timestamp;
}

export interface PoskoChatMessage {
  id: string;
  operationId: string;
  chatCategory?: ChatCategory;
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
  recipientUid?: string;
  recipientName?: string;
  replyToId?: string;
  replyToSender?: string;
  replyToSnippet?: string;
  attachmentName?: string;
  attachmentMimeType?: string;
  attachmentSize?: number;
  attachmentDataUrl?: string;
  driveFileUrl?: string;
  driveFileId?: string;
  reportLat?: number;
  reportLng?: number;
  corridorName?: string;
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
  'Kereta Lewat',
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
    condition: 'Kereta Lewat',
    shortLabel: 'Kereta Lewat',
    templates: [
      {
        label: 'Kereta Api Melintas (Palang Ditutup)',
        text: 'Kereta api sedang melintas di perlintasan sebidang POS PJL, palang pintu ditutup dan arus kendaraan dihentikan sementara.',
      },
      {
        label: 'Kereta Sudah Melintas (Arus Dibuka)',
        text: 'Kereta api telah melintas aman di POS PJL, palang pintu dibuka kembali dan antrean kendaraan mulai terurai.',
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
      {
        label: 'Kebakaran · Kendaraan Jalur',
        text: '[KEBAKARAN] Terjadi kebakaran kendaraan di jalur lalu lintas sekitar pos. Jalur diamankan & butuh bantuan Damkar segera.',
      },
      {
        label: 'Kebakaran · Lahan / Bahu Tol',
        text: '[KEBAKARAN] Terdeteksi kebakaran lahan/semak/sampah dengan asap tebal mengganggu jarak pandang di tepi jalur.',
      },
      {
        label: 'Kebakaran · Fasilitas Posko / Simpul',
        text: '[KEBAKARAN] Laporan darurat kebakaran pada bangunan/kios/fasilitas di area simpul transportasi atau dekat posko.',
      },
    ],
  },
];

export const KESATUAN_OPTIONS: Kesatuan[] = [
  'Pimpinan Dinas',
  'Kelompok Jabatan Fungsional',
  'Sub Bagian Umum dan Kepegawaian',
  'Bidang Prasarana dan Perlengkapan Jalan',
  'Bidang Lalu Lintas Jalan',
  'Bidang Angkutan dan Pengembangan Transportasi',
  'Bidang Perhubungan Laut, Udara dan Perkeretaapian',
  'UPTD Pengelola Prasarana Perhubungan',
];

export const DEFAULT_KESATUAN: Kesatuan = 'Bidang Lalu Lintas Jalan';

export const LEGACY_KESATUAN_MAP: Record<LegacyKesatuan, Kesatuan> = {
  'Bidang Lalu Lintas (LLAJ)': 'Bidang Lalu Lintas Jalan',
  'Bidang Angkutan & Terminal': 'Bidang Angkutan dan Pengembangan Transportasi',
  'Pengawasan & Pengendalian (Wasdal)': 'Bidang Lalu Lintas Jalan',
  'Unit Reaksi Cepat (URC)': 'Bidang Lalu Lintas Jalan',
  'Teknis Perlengkapan Jalan': 'Bidang Prasarana dan Perlengkapan Jalan',
  'Sekretariat / Posko Induk': 'Sub Bagian Umum dan Kepegawaian',
};

export function normalizeKesatuan(raw?: string | null): Kesatuan {
  const trimmed = (raw || '').trim();
  if ((KESATUAN_OPTIONS as readonly string[]).includes(trimmed)) {
    return trimmed as Kesatuan;
  }
  if (trimmed in LEGACY_KESATUAN_MAP) {
    return LEGACY_KESATUAN_MAP[trimmed as LegacyKesatuan];
  }
  return DEFAULT_KESATUAN;
}

export const CANONICAL_DUTY_CATEGORIES: CanonicalDutyCategory[] = [
  'Menunggu Penetapan',
  'Pengolah Data',
  'Petugas Gatur Lalin',
  'Petugas PJL',
  'Koordinator Pos',
  'Petugas Patroli',
  'Petugas Pengawasan',
  'Driver Kendaraan',
  'Petugas BKO',
  'Admin Posko',
];

export const ADMIN_PREVIEW_OPTIONS: Array<{value: AdminPreviewMode; label: string}> = [
  {value: 'auto', label: 'Admin Posko (Penuh)'},
  {value: 'pengolah_data', label: 'Pengolah Data'},
  {value: 'petugas_gatur_lalin', label: 'Petugas Gatur Lalin'},
  {value: 'petugas_pjl', label: 'Petugas PJL'},
  {value: 'koordinator_pos', label: 'Koordinator Pos'},
  {value: 'petugas_patroli', label: 'Petugas Patroli'},
  {value: 'petugas_pengawasan', label: 'Petugas Pengawasan'},
  {value: 'driver_kendaraan', label: 'Driver Kendaraan'},
  {value: 'petugas_bko', label: 'Petugas BKO (di luar Dishub)'},
];

export function normalizeDutyCategory(
  raw?: string | null,
  role?: UserRole
): CanonicalDutyCategory {
  const trimmed = (raw || '').trim();
  if ((CANONICAL_DUTY_CATEGORIES as readonly string[]).includes(trimmed)) {
    return trimmed as CanonicalDutyCategory;
  }
  switch (trimmed) {
    case 'Pengatur Lalu Lintas':
      return 'Petugas Gatur Lalin';
    case 'Pendataan Penumpang':
      return 'Pengolah Data';
    case 'Petugas Luar Dishub':
      return 'Petugas BKO';
    case 'Koordinator Admin':
      return 'Admin Posko';
    default:
      return role === 'komandan' ? 'Admin Posko' : 'Menunggu Penetapan';
  }
}

export function isDataProcessorDutyCategory(cat?: DutyCategory | string | null): boolean {
  const norm = normalizeDutyCategory(cat);
  return norm === 'Pengolah Data';
}

export function isBkoDutyCategory(cat?: DutyCategory | string | null): boolean {
  const norm = normalizeDutyCategory(cat);
  return norm === 'Petugas BKO';
}

export function isAdminDutyCategory(cat?: DutyCategory | string | null): boolean {
  const norm = normalizeDutyCategory(cat);
  return norm === 'Admin Posko';
}

export function isOperationalDutyCategory(cat?: DutyCategory | string | null): boolean {
  const norm = normalizeDutyCategory(cat);
  return norm !== 'Menunggu Penetapan';
}

export const DATA_CHAT_DUTY_CATEGORIES: readonly CanonicalDutyCategory[] = [
  'Pengolah Data',
  'Petugas BKO',
  'Admin Posko',
];

export const LALIN_CHAT_DUTY_CATEGORIES: readonly CanonicalDutyCategory[] = [
  'Petugas Gatur Lalin',
  'Petugas PJL',
  'Koordinator Pos',
  'Petugas Patroli',
  'Petugas Pengawasan',
  'Driver Kendaraan',
  'Admin Posko',
];

export function isDataChatDutyCategory(cat?: DutyCategory | string | null): boolean {
  const norm = normalizeDutyCategory(cat);
  return (DATA_CHAT_DUTY_CATEGORIES as readonly string[]).includes(norm);
}

export function isLalinChatDutyCategory(cat?: DutyCategory | string | null): boolean {
  const norm = normalizeDutyCategory(cat);
  return (LALIN_CHAT_DUTY_CATEGORIES as readonly string[]).includes(norm);
}

export function previewModeToDutyCategory(mode: AdminPreviewMode): CanonicalDutyCategory | null {
  switch (mode) {
    case 'pengolah_data':
    case 'petugas_penumpang':
      return 'Pengolah Data';
    case 'petugas_gatur_lalin':
    case 'petugas_lalin':
      return 'Petugas Gatur Lalin';
    case 'petugas_pjl':
      return 'Petugas PJL';
    case 'koordinator_pos':
      return 'Koordinator Pos';
    case 'petugas_patroli':
      return 'Petugas Patroli';
    case 'petugas_pengawasan':
      return 'Petugas Pengawasan';
    case 'driver_kendaraan':
      return 'Driver Kendaraan';
    case 'petugas_bko':
    case 'petugas_luar':
      return 'Petugas BKO';
    default:
      return null;
  }
}

export function formatDutyCategoryLabel(cat?: DutyCategory | string | null): string {
  const norm = normalizeDutyCategory(cat);
  switch (norm) {
    case 'Menunggu Penetapan':
      return 'Menunggu Penetapan (User Baru)';
    case 'Petugas BKO':
      return 'Petugas BKO (di luar Dishub)';
    case 'Admin Posko':
      return 'Admin Posko';
    default:
      return norm;
  }
}

export function getUserDutyRoles(
  badge?: Pick<UserBadge, 'dutyCategory' | 'secondaryDutyCategory' | 'role'> | null
): CanonicalDutyCategory[] {
  if (!badge) return [];
  const primary = normalizeDutyCategory(badge.dutyCategory, badge.role);
  const roles: CanonicalDutyCategory[] = [primary];
  const rawSecondary = (badge.secondaryDutyCategory || '').trim();
  if (rawSecondary) {
    const secondary = normalizeDutyCategory(rawSecondary, badge.role);
    if (
      secondary !== 'Menunggu Penetapan' &&
      !roles.includes(secondary) &&
      primary !== 'Menunggu Penetapan'
    ) {
      roles.push(secondary);
    }
  }
  return roles;
}

export function hasAnyDutyRole(
  badge: Pick<UserBadge, 'dutyCategory' | 'secondaryDutyCategory' | 'role'> | null | undefined,
  target: CanonicalDutyCategory | CanonicalDutyCategory[]
): boolean {
  const targets = Array.isArray(target) ? target : [target];
  return getUserDutyRoles(badge).some((r) => targets.includes(r));
}

export function isMobileUnrestrictedRole(role?: DutyCategory | string | null): boolean {
  const norm = normalizeDutyCategory(role);
  return (
    norm === 'Driver Kendaraan' ||
    norm === 'Petugas Patroli' ||
    norm === 'Petugas Pengawasan'
  );
}

export function isFixedPoskoRole(role?: DutyCategory | string | null): boolean {
  const norm = normalizeDutyCategory(role);
  return (
    norm === 'Petugas Gatur Lalin' ||
    norm === 'Petugas PJL' ||
    norm === 'Koordinator Pos' ||
    norm === 'Petugas BKO'
  );
}

export function requiresLiveCameraRole(role?: DutyCategory | string | null): boolean {
  const norm = normalizeDutyCategory(role);
  return (
    norm === 'Driver Kendaraan' ||
    norm === 'Petugas Patroli' ||
    norm === 'Petugas Pengawasan'
  );
}

export function hasLiveCameraRequirement(
  badge?: Pick<UserBadge, 'dutyCategory' | 'secondaryDutyCategory' | 'role'> | null,
  selectedTaskRole?: DutyCategory | null
): boolean {
  if (selectedTaskRole) {
    return requiresLiveCameraRole(selectedTaskRole);
  }
  return getUserDutyRoles(badge).some((r) => requiresLiveCameraRole(r));
}

export function computeBkoStartOfDayDate(dateStr?: string | null): Date | null {
  const clean = (dateStr || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return null;
  const parsed = new Date(`${clean}T00:00:00+07:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function computeBkoEndOfDayDate(dateStr?: string | null): Date | null {
  const clean = (dateStr || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return null;
  const parsed = new Date(`${clean}T23:59:59+07:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export type BkoScheduleStatus = 'active' | 'not_started' | 'expired' | 'unscheduled';

export function getBkoScheduleStatus(
  badge?: Pick<
    UserBadge,
    'dutyCategory' | 'secondaryDutyCategory' | 'role' | 'bkoStartDate' | 'bkoEndDate' | 'bkoExpiresAt'
  > | null,
  now: Date = new Date()
): BkoScheduleStatus {
  if (!badge) return 'unscheduled';
  if (!hasAnyDutyRole(badge, 'Petugas BKO')) return 'active';

  const startDt = computeBkoStartOfDayDate(badge.bkoStartDate);
  const endDt =
    computeBkoEndOfDayDate(badge.bkoEndDate) ||
    (badge.bkoExpiresAt?.toDate ? badge.bkoExpiresAt.toDate() : null);

  if (!startDt && !endDt) return 'unscheduled';
  if (endDt && now.getTime() > endDt.getTime()) return 'expired';
  if (startDt && now.getTime() < startDt.getTime()) return 'not_started';
  return 'active';
}

export function isBkoAccessExpired(
  badge?: Pick<
    UserBadge,
    'dutyCategory' | 'secondaryDutyCategory' | 'role' | 'bkoStartDate' | 'bkoEndDate' | 'bkoExpiresAt'
  > | null,
  now: Date = new Date()
): boolean {
  if (!badge || !hasAnyDutyRole(badge, 'Petugas BKO')) return false;
  const status = getBkoScheduleStatus(badge, now);
  return status === 'expired' || status === 'not_started';
}

export const OFFICER_TASK_ROLES: ActivityTaskRole[] = [...ACTIVITY_TASK_ROLES];

export const LEGACY_OFFICER_TASK_ROLES: LegacyOfficerTaskRole[] = [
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

export interface RailwayPointOverride {
  id: string;
  pointKind: 'pjl' | 'station';
  targetKey: string;
  label?: string;
  lat: number;
  lng: number;
  isActive: boolean;
  updatedByUid: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type AsdpServiceType = 'REGULER' | 'EKSEKUTIF';

export interface AsdpScheduleOverride {
  id: string;
  vesselName: string;
  dermagaNumber: number;
  serviceType: AsdpServiceType;
  dockingTime: string;
  departureTime: string;
  arrivalTime: string;
  isActive: boolean;
  updatedByUid: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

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
  'POS PJL',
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

export function normalizePoskoType(raw?: string | null): PoskoType {
  const trimmed = (raw || '').trim();
  if (trimmed === 'Pos Pantau' || trimmed === 'POS PJL') {
    return 'POS PJL';
  }
  if ((POSKO_TYPE_OPTIONS as readonly string[]).includes(trimmed)) {
    return trimmed as PoskoType;
  }
  return 'Pos Pam';
}

export function isPosPjlType(raw?: string | null): boolean {
  const trimmed = (raw || '').trim();
  return trimmed === 'POS PJL' || trimmed === 'Pos Pantau';
}

export function isPassengerLocationType(type: PoskoType | string): type is PassengerHubType {
  return (PASSENGER_LOCATION_TYPES as readonly string[]).includes(type);
}

export const ASSIGNED_SIMPUL_DATA_TYPES: readonly PassengerHubType[] = [
  'Terminal',
  'Stasiun',
  'Pelabuhan',
  'Toll',
];

export function isAssignedSimpulDataType(
  type?: PoskoType | HubCategory | string | null
): type is 'Terminal' | 'Stasiun' | 'Pelabuhan' | 'Toll' {
  return (ASSIGNED_SIMPUL_DATA_TYPES as readonly string[]).includes((type || '').trim());
}

export const HOLIDAY_TYPE_OPTIONS: HolidayType[] = [
  'Angkutan Lebaran (Angleb)',
  'Natal & Tahun Baru',
  'Gatur Lalin Harian',
  'Operasi Khusus',
  'Idul Fitri / Mudik',
  'Libur Nasional',
  'Arus Balik',
  'Kegiatan Khusus',
];
