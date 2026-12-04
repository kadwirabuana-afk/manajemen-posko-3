import {
  DEFAULT_SHIFT_CONFIG,
  type Attendance,
  type CoordSource,
  type DutyStatus,
  type HolidayType,
  type HubCategory,
  type Kesatuan,
  type OfficerTaskRole,
  type OperationStatus,
  type PassengerHubType,
  type PassengerLog,
  type Posko,
  type PoskoAssignment,
  type PoskoType,
  type ShiftKerja,
  type ShiftScheduleConfig,
  type UserBadge,
} from '../types/posko';

// Blueprint-synchronized regex and boundary constants
export const SAFE_ID_REGEX = /^[a-zA-Z0-9_\-]+$/;

export const DEFAULT_ATTENDANCE_RADIUS_METERS = 100;

export const FIELD_LIMITS = {
  idMax: 64,
  uidMax: 128,
  nameMin: 2,
  nameMax: 100,
  opNameMin: 3,
  opNameMax: 120,
  nrpMax: 40,
  pangkatMax: 50,
  institutionMax: 100,
  emailMax: 160,
  phoneMax: 30,
  codeMin: 2,
  codeMax: 24,
  corridorMin: 2,
  corridorMax: 120,
  notesMax: 280,
  photoMax: 240000,
  profilePhotoMax: 200000,
  capturedAtMax: 40,
  dateMin: 10,
  dateMax: 20,
  radiusMin: 10,
  radiusMax: 10000,
  targetMin: 1,
  targetMax: 500,
  accuracyMax: 50000,
  distanceMax: 1000000,
  passengerMax: 1000000,
  vehicleMax: 500000,
  urlMax: 500,
  folderNameMax: 120,
  spreadsheetIdMax: 160,
  titleMax: 120,
  messageMax: 500,
  chatMessageMin: 1,
  chatMessageMax: 400,
  templateLabelMax: 80,
  senderRoleLabelMax: 60,
  chatFirstNameMax: 50,
  chatReplySnippetMax: 120,
  chatAttachmentNameMax: 140,
  chatAttachmentMimeMax: 100,
  chatAttachmentSizeMax: 26214400,
  chatPhotoDataMax: 220000,
} as const;

export function sanitizeText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function isValidSafeId(id: string, maxLength: number = FIELD_LIMITS.idMax): boolean {
  return id.length >= 1 && id.length <= maxLength && SAFE_ID_REGEX.test(id);
}

export function generateSafeId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16) || 'rec';
  const rand = Math.random().toString(36).slice(2, 8);
  return `${cleanPrefix}_${Date.now()}_${rand}`.slice(0, FIELD_LIMITS.idMax);
}

export function clampLat(lat: number): number {
  if (!Number.isFinite(lat)) return 0;
  return Math.max(-90, Math.min(90, Number(lat.toFixed(6))));
}

export function clampLng(lng: number): number {
  if (!Number.isFinite(lng)) return 0;
  return Math.max(-180, Math.min(180, Number(lng.toFixed(6))));
}

export function calculateDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.min(FIELD_LIMITS.distanceMax, Math.max(0, Math.round(R * c)));
}

export function formatDistance(meters: number): string {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(2)} km`;
  }
  return `${Math.round(meters)} m`;
}

export function calculateBearingDegrees(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;
  const dLng = toRad(toLng - fromLng);
  const y = Math.sin(dLng) * Math.cos(toRad(toLat));
  const x =
    Math.cos(toRad(fromLat)) * Math.sin(toRad(toLat)) -
    Math.sin(toRad(fromLat)) * Math.cos(toRad(toLat)) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayDateString(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function isActivePresenceStatus(status: DutyStatus): boolean {
  return status === 'Hadir' || status === 'Patroli Jalur' || status === 'Pengaturan Lalin';
}

export function hasPoskoAttendanceToday(
  poskoId: string,
  attendances: Attendance[],
  todayDate: string = getTodayDateString()
): boolean {
  return attendances.some(
    (att) =>
      att.poskoId === poskoId &&
      att.checkInDate === todayDate &&
      isActivePresenceStatus(att.dutyStatus)
  );
}

export function getOfficerAttendanceToday(
  poskoId: string,
  officerName: string,
  attendances: Attendance[],
  todayDate: string = getTodayDateString()
): Attendance | undefined {
  const normalized = officerName.trim().toLowerCase();
  if (!normalized) return undefined;
  return attendances.find(
    (att) =>
      att.poskoId === poskoId &&
      att.checkInDate === todayDate &&
      isActivePresenceStatus(att.dutyStatus) &&
      att.officerName.trim().toLowerCase() === normalized
  );
}

export const TIME_HHMM_REGEX = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

export function isValidTimeHHMM(val: string): boolean {
  return TIME_HHMM_REGEX.test(val.trim());
}

export function formatShiftLabel(name: string, start: string, end: string): string {
  const cleanName = sanitizeText(name, 26) || 'Shift';
  return sanitizeText(`${cleanName} (${start}-${end})`, 50);
}

export function getShiftOptionsFromConfig(
  config?: Partial<ShiftScheduleConfig> | null
): [string, string] {
  const s1Name = config?.shift1Name || DEFAULT_SHIFT_CONFIG.shift1Name;
  const s1Start =
    config?.shift1Start && isValidTimeHHMM(config.shift1Start)
      ? config.shift1Start
      : DEFAULT_SHIFT_CONFIG.shift1Start;
  const s1End =
    config?.shift1End && isValidTimeHHMM(config.shift1End)
      ? config.shift1End
      : DEFAULT_SHIFT_CONFIG.shift1End;

  const s2Name = config?.shift2Name || DEFAULT_SHIFT_CONFIG.shift2Name;
  const s2Start =
    config?.shift2Start && isValidTimeHHMM(config.shift2Start)
      ? config.shift2Start
      : DEFAULT_SHIFT_CONFIG.shift2Start;
  const s2End =
    config?.shift2End && isValidTimeHHMM(config.shift2End)
      ? config.shift2End
      : DEFAULT_SHIFT_CONFIG.shift2End;

  return [
    formatShiftLabel(s1Name, s1Start, s1End),
    formatShiftLabel(s2Name, s2Start, s2End),
  ];
}

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map((n) => Number(n));
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

function isMinutesInWindow(nowMin: number, startMin: number, endMin: number): boolean {
  if (startMin === endMin) return true;
  if (startMin < endMin) {
    return nowMin >= startMin && nowMin < endMin;
  }
  return nowMin >= startMin || nowMin < endMin;
}

export function getCurrentShiftDefault(
  config?: Partial<ShiftScheduleConfig> | null,
  now: Date = new Date()
): ShiftKerja {
  const options = getShiftOptionsFromConfig(config);
  const s1Start =
    config?.shift1Start && isValidTimeHHMM(config.shift1Start)
      ? config.shift1Start
      : DEFAULT_SHIFT_CONFIG.shift1Start;
  const s1End =
    config?.shift1End && isValidTimeHHMM(config.shift1End)
      ? config.shift1End
      : DEFAULT_SHIFT_CONFIG.shift1End;
  const s2Start =
    config?.shift2Start && isValidTimeHHMM(config.shift2Start)
      ? config.shift2Start
      : DEFAULT_SHIFT_CONFIG.shift2Start;
  const s2End =
    config?.shift2End && isValidTimeHHMM(config.shift2End)
      ? config.shift2End
      : DEFAULT_SHIFT_CONFIG.shift2End;

  const nowMin = now.getHours() * 60 + now.getMinutes();
  if (isMinutesInWindow(nowMin, timeToMinutes(s1Start), timeToMinutes(s1End))) {
    return options[0];
  }
  if (isMinutesInWindow(nowMin, timeToMinutes(s2Start), timeToMinutes(s2End))) {
    return options[1];
  }
  return options[0];
}

export interface ActiveShiftStatusSummary {
  activeShiftIndex: 1 | 2;
  shortName: string;
  fullLabel: string;
  windowLabel: string;
  remainingMinutes: number;
  remainingLabel: string;
}

export function getActiveShiftStatusSummary(
  config?: Partial<ShiftScheduleConfig> | null,
  now: Date = new Date()
): ActiveShiftStatusSummary {
  const s1Name = sanitizeText(
    config?.shift1Name || DEFAULT_SHIFT_CONFIG.shift1Name,
    26
  ) || 'Shift 1';
  const s1Start =
    config?.shift1Start && isValidTimeHHMM(config.shift1Start)
      ? config.shift1Start
      : DEFAULT_SHIFT_CONFIG.shift1Start;
  const s1End =
    config?.shift1End && isValidTimeHHMM(config.shift1End)
      ? config.shift1End
      : DEFAULT_SHIFT_CONFIG.shift1End;

  const s2Name = sanitizeText(
    config?.shift2Name || DEFAULT_SHIFT_CONFIG.shift2Name,
    26
  ) || 'Shift 2';
  const s2Start =
    config?.shift2Start && isValidTimeHHMM(config.shift2Start)
      ? config.shift2Start
      : DEFAULT_SHIFT_CONFIG.shift2Start;
  const s2End =
    config?.shift2End && isValidTimeHHMM(config.shift2End)
      ? config.shift2End
      : DEFAULT_SHIFT_CONFIG.shift2End;

  const nowMin = now.getHours() * 60 + now.getMinutes();
  const s1StartMin = timeToMinutes(s1Start);
  const s1EndMin = timeToMinutes(s1End);
  const s2StartMin = timeToMinutes(s2Start);
  const s2EndMin = timeToMinutes(s2End);

  const inShift1 = isMinutesInWindow(nowMin, s1StartMin, s1EndMin);
  const inShift2 = !inShift1 && isMinutesInWindow(nowMin, s2StartMin, s2EndMin);

  const activeShiftIndex: 1 | 2 = inShift2 ? 2 : 1;
  const shortName = activeShiftIndex === 1 ? s1Name : s2Name;
  const startStr = activeShiftIndex === 1 ? s1Start : s2Start;
  const endStr = activeShiftIndex === 1 ? s1End : s2End;
  const startMin = activeShiftIndex === 1 ? s1StartMin : s2StartMin;
  const endMin = activeShiftIndex === 1 ? s1EndMin : s2EndMin;

  let remainingMinutes = 0;
  if (inShift1 || inShift2) {
    if (startMin < endMin) {
      remainingMinutes = Math.max(0, endMin - nowMin);
    } else if (startMin > endMin) {
      remainingMinutes =
        nowMin >= startMin ? 24 * 60 - nowMin + endMin : Math.max(0, endMin - nowMin);
    }
  } else {
    remainingMinutes =
      nowMin <= startMin ? startMin - nowMin : 24 * 60 - nowMin + startMin;
  }

  const hours = Math.floor(remainingMinutes / 60);
  const mins = remainingMinutes % 60;
  const timeText =
    hours > 0 && mins > 0
      ? `${hours} jam ${mins} menit`
      : hours > 0
        ? `${hours} jam`
        : `${Math.max(1, mins)} menit`;

  const remainingLabel =
    inShift1 || inShift2
      ? `${shortName} berakhir ${timeText} lagi`
      : `${shortName} dimulai ${timeText} lagi`;

  return {
    activeShiftIndex,
    shortName,
    fullLabel: formatShiftLabel(shortName, startStr, endStr),
    windowLabel: `${startStr}–${endStr}`,
    remainingMinutes,
    remainingLabel,
  };
}

export function resolveOfficerAssignedPoskoAndShift(params: {
  userBadge: UserBadge | null;
  poskos: Posko[];
  assignments: PoskoAssignment[];
  shiftConfig?: Partial<ShiftScheduleConfig> | null;
  gpsLat?: number | null;
  gpsLng?: number | null;
}): {
  posko: Posko | null;
  assignment: PoskoAssignment | null;
  shift: ShiftKerja;
  matchedByAssignment: boolean;
} {
  const {userBadge, poskos, assignments, shiftConfig, gpsLat, gpsLng} = params;
  const normNrp = (userBadge?.nrp || '').trim().toLowerCase();
  const normName = (userBadge?.displayName || '').trim().toLowerCase();

  let matchedAssignment: PoskoAssignment | null = null;
  if (normNrp) {
    matchedAssignment =
      assignments.find(
        (a) => a.isActive && a.nip.trim().toLowerCase() === normNrp
      ) || null;
  }
  if (!matchedAssignment && normName) {
    matchedAssignment =
      assignments.find(
        (a) => a.isActive && a.officerName.trim().toLowerCase() === normName
      ) || null;
  }

  let resolvedPosko: Posko | null = null;
  if (matchedAssignment) {
    resolvedPosko = poskos.find((p) => p.id === matchedAssignment.poskoId) || null;
  }

  if (!resolvedPosko && poskos.length > 0) {
    if (typeof gpsLat === 'number' && typeof gpsLng === 'number') {
      let nearest = poskos[0];
      let minDist = calculateDistanceMeters(gpsLat, gpsLng, nearest.lat, nearest.lng);
      for (let i = 1; i < poskos.length; i++) {
        const d = calculateDistanceMeters(gpsLat, gpsLng, poskos[i].lat, poskos[i].lng);
        if (d < minDist) {
          minDist = d;
          nearest = poskos[i];
        }
      }
      resolvedPosko = nearest;
    } else {
      resolvedPosko = poskos[0];
    }
  }

  const resolvedShift =
    matchedAssignment?.shift || getCurrentShiftDefault(shiftConfig);

  return {
    posko: resolvedPosko,
    assignment: matchedAssignment,
    shift: resolvedShift,
    matchedByAssignment: Boolean(matchedAssignment && resolvedPosko),
  };
}

export function getFirstName(fullName?: string | null): string {
  const cleaned = (fullName || '').trim().replace(/\s+/g, ' ');
  if (!cleaned) return 'Petugas';
  return cleaned.split(' ')[0].slice(0, FIELD_LIMITS.chatFirstNameMax) || 'Petugas';
}

export function getUserAssignedPoskos(params: {
  userBadge: UserBadge | null;
  poskos: Posko[];
  assignments: PoskoAssignment[];
  isAdmin?: boolean;
}): Posko[] {
  const {userBadge, poskos, assignments, isAdmin = false} = params;
  if (isAdmin) return poskos;
  if (!userBadge) return [];

  const normNrp = (userBadge.nrp || '').trim().toLowerCase();
  const normName = (userBadge.displayName || '').trim().toLowerCase();

  const matchedPoskoIds = new Set<string>();
  for (const a of assignments) {
    if (!a.isActive) continue;
    const matchNrp = Boolean(normNrp && a.nip.trim().toLowerCase() === normNrp);
    const matchName = Boolean(normName && a.officerName.trim().toLowerCase() === normName);
    if (matchNrp || matchName) {
      matchedPoskoIds.add(a.poskoId);
    }
  }

  return poskos.filter((p) => matchedPoskoIds.has(p.id));
}

export function isUserAssignedToPosko(params: {
  poskoId: string;
  userBadge: UserBadge | null;
  poskos: Posko[];
  assignments: PoskoAssignment[];
  isAdmin?: boolean;
}): boolean {
  if (params.isAdmin) return true;
  if (!params.poskoId) return false;
  return getUserAssignedPoskos(params).some((p) => p.id === params.poskoId);
}

export function formatChatSenderLabel(params: {
  senderName?: string | null;
  senderFirstName?: string | null;
  senderPoskoCode?: string | null;
  poskoCode?: string | null;
  senderRoleLabel?: string | null;
}): string {
  const firstName = getFirstName(params.senderFirstName || params.senderName);
  const poskoTag =
    (params.senderPoskoCode || '').trim() ||
    (params.senderRoleLabel === 'Admin Posko' ? 'ADMIN' : (params.poskoCode || '').trim()) ||
    'POSKO';
  return `${firstName} · ${poskoTag}`;
}

export function validateOperationPayload(input: {
  id: string;
  name: string;
  holidayType: HolidayType;
  startDate: string;
  endDate: string;
  status: OperationStatus;
}): string | null {
  if (!isValidSafeId(input.id)) return 'ID operasi tidak valid.';
  const name = sanitizeText(input.name, FIELD_LIMITS.opNameMax);
  if (name.length < FIELD_LIMITS.opNameMin) return 'Nama operasi minimal 3 karakter.';
  if (input.startDate.length < FIELD_LIMITS.dateMin || input.endDate.length < FIELD_LIMITS.dateMin) {
    return 'Tanggal mulai dan selesai wajib diisi.';
  }
  if (input.endDate < input.startDate) {
    return 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai.';
  }
  return null;
}

export function validatePoskoPayload(input: {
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
}): string | null {
  if (!isValidSafeId(input.id) || !isValidSafeId(input.operationId)) {
    return 'ID Posko atau Operasi tidak valid.';
  }
  if (sanitizeText(input.code, FIELD_LIMITS.codeMax).length < FIELD_LIMITS.codeMin) {
    return 'Kode Posko minimal 2 karakter.';
  }
  if (sanitizeText(input.name, FIELD_LIMITS.nameMax).length < 3) {
    return 'Nama Posko minimal 3 karakter.';
  }
  if (sanitizeText(input.corridor, FIELD_LIMITS.corridorMax).length < FIELD_LIMITS.corridorMin) {
    return 'Koridor/Jalur pengamanan wajib diisi.';
  }
  if (sanitizeText(input.commanderName, FIELD_LIMITS.nameMax).length < FIELD_LIMITS.nameMin) {
    return 'Nama Koordinator Posko wajib diisi.';
  }
  if (!Number.isFinite(input.lat) || input.lat < -90 || input.lat > 90) {
    return 'Latitude Posko harus di antara -90 dan 90.';
  }
  if (!Number.isFinite(input.lng) || input.lng < -180 || input.lng > 180) {
    return 'Longitude Posko harus di antara -180 dan 180.';
  }
  if (input.radiusMeters < FIELD_LIMITS.radiusMin || input.radiusMeters > FIELD_LIMITS.radiusMax) {
    return 'Radius area Posko harus antara 10 m hingga 10.000 m.';
  }
  if (input.targetPersonnel < FIELD_LIMITS.targetMin || input.targetPersonnel > FIELD_LIMITS.targetMax) {
    return 'Target personel harus antara 1 hingga 500.';
  }
  return null;
}

export function validatePoskoAssignmentPayload(input: {
  id: string;
  operationId: string;
  poskoId: string;
  officerName: string;
  officerRole: OfficerTaskRole;
  hubCategory: HubCategory;
  shift: ShiftKerja;
}): string | null {
  if (
    !isValidSafeId(input.id) ||
    !isValidSafeId(input.operationId) ||
    !isValidSafeId(input.poskoId)
  ) {
    return 'Referensi penugasan petugas tidak valid.';
  }
  if (sanitizeText(input.officerName, FIELD_LIMITS.nameMax).length < FIELD_LIMITS.nameMin) {
    return 'Nama petugas minimal 2 karakter.';
  }
  return null;
}

export function validatePassengerLogPayload(input: {
  id: string;
  operationId: string;
  poskoId: string;
  hubType: PassengerHubType;
  hubName: string;
  logDate: string;
  arrivals: number;
  departures: number;
  vehicleCount: number;
  vehiclesIn?: number;
  vehiclesOut?: number;
  asdpRoda2?: number;
  asdpRoda4?: number;
  reporterName: string;
}): string | null {
  if (!isValidSafeId(input.id) || !isValidSafeId(input.operationId)) {
    return 'Referensi Operasi kegiatan tidak valid.';
  }
  if (input.poskoId && !isValidSafeId(input.poskoId)) {
    return 'Referensi lokasi simpul tidak valid.';
  }
  if (sanitizeText(input.hubName, FIELD_LIMITS.nameMax).length < FIELD_LIMITS.nameMin) {
    return 'Nama Stasiun/Terminal/Pelabuhan/Bandara/Toll wajib diisi (min. 2 karakter).';
  }
  if (input.logDate.length < FIELD_LIMITS.dateMin) {
    return 'Tanggal pencatatan penumpang wajib diisi.';
  }
  if (
    !Number.isFinite(input.arrivals) ||
    input.arrivals < 0 ||
    input.arrivals > FIELD_LIMITS.passengerMax
  ) {
    return 'Jumlah datang/turun/keluar harus bernilai 0 hingga 1.000.000.';
  }
  if (
    !Number.isFinite(input.departures) ||
    input.departures < 0 ||
    input.departures > FIELD_LIMITS.passengerMax
  ) {
    return 'Jumlah berangkat/naik/masuk harus bernilai 0 hingga 1.000.000.';
  }
  if (
    !Number.isFinite(input.vehicleCount) ||
    input.vehicleCount < 0 ||
    input.vehicleCount > FIELD_LIMITS.vehicleMax
  ) {
    return 'Jumlah armada/angkutan harus bernilai 0 hingga 500.000.';
  }
  for (const [label, val] of [
    ['Armada datang', input.vehiclesIn],
    ['Armada berangkat', input.vehiclesOut],
    ['Kendaraan Roda-2', input.asdpRoda2],
    ['Kendaraan Roda >= 4', input.asdpRoda4],
  ] as const) {
    if (
      val !== undefined &&
      (!Number.isFinite(val) || val < 0 || val > FIELD_LIMITS.vehicleMax)
    ) {
      return `${label} harus bernilai 0 hingga 500.000.`;
    }
  }
  if (sanitizeText(input.reporterName, FIELD_LIMITS.nameMax).length < FIELD_LIMITS.nameMin) {
    return 'Nama petugas pelapor minimal 2 karakter.';
  }
  return null;
}

export function validateAttendancePayload(input: {
  id: string;
  operationId: string;
  poskoId: string;
  officerName: string;
  kesatuan: Kesatuan;
  shift: ShiftKerja;
  dutyStatus: DutyStatus;
  coordSource: CoordSource;
  lat: number;
  lng: number;
  photoDataUrl: string;
}): string | null {
  if (!isValidSafeId(input.id) || !isValidSafeId(input.operationId) || !isValidSafeId(input.poskoId)) {
    return 'Referensi Posko atau Operasi tidak valid.';
  }
  if (sanitizeText(input.officerName, FIELD_LIMITS.nameMax).length < FIELD_LIMITS.nameMin) {
    return 'Nama petugas minimal 2 karakter.';
  }
  if (!Number.isFinite(input.lat) || input.lat < -90 || input.lat > 90) {
    return 'Koordinat latitude tidak valid.';
  }
  if (!Number.isFinite(input.lng) || input.lng < -180 || input.lng > 180) {
    return 'Koordinat longitude tidak valid.';
  }
  if (input.photoDataUrl.length > FIELD_LIMITS.photoMax) {
    return 'Ukuran foto geotag terlalu besar.';
  }
  return null;
}

function fitCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let clipped = text;
  while (clipped.length > 4 && ctx.measureText(`${clipped}…`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped}…`;
}

export function renderGeotagPhotoToDataUrl(
  source: HTMLVideoElement | HTMLImageElement,
  meta: {
    operationName: string;
    poskoName: string;
    lat: number;
    lng: number;
    accuracyMeters: number;
    distanceMeters: number;
    radiusMeters: number;
    capturedAtLabel: string;
  }
): string {
  const srcWidth =
    source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
  const srcHeight =
    source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;

  const targetWidth = Math.min(540, srcWidth || 480);
  const aspect = srcWidth && srcHeight ? srcHeight / srcWidth : 0.75;
  const targetHeight = Math.round(targetWidth * aspect);

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.drawImage(source, 0, 0, targetWidth, targetHeight);

  // Clean 4-item Geotag Stamp Bar: Nama Kegiatan, Pos Penempatan, Jam, Lokasi
  const barHeight = 84;
  const padX = 12;
  const maxTextWidth = targetWidth - padX * 2;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
  ctx.fillRect(0, targetHeight - barHeight, targetWidth, barHeight);

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText(
    fitCanvasText(ctx, `Kegiatan : ${meta.operationName}`, maxTextWidth),
    padX,
    targetHeight - 64
  );

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(
    fitCanvasText(ctx, `Pos      : ${meta.poskoName}`, maxTextWidth),
    padX,
    targetHeight - 46
  );

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '11px monospace';
  ctx.fillText(
    fitCanvasText(ctx, `Jam      : ${meta.capturedAtLabel}`, maxTextWidth),
    padX,
    targetHeight - 28
  );

  const inRadius = meta.distanceMeters <= meta.radiusMeters;
  ctx.fillStyle = inRadius ? '#4ade80' : '#fbbf24';
  ctx.font = '11px monospace';
  ctx.fillText(
    fitCanvasText(
      ctx,
      `Lokasi   : ${meta.lat.toFixed(6)}, ${meta.lng.toFixed(6)} (±${Math.round(meta.accuracyMeters)}m) · ${meta.distanceMeters}m/${meta.radiusMeters}m`,
      maxTextWidth
    ),
    padX,
    targetHeight - 10
  );

  let quality = 0.65;
  let dataUrl = canvas.toDataURL('image/jpeg', quality);
  while (dataUrl.length > FIELD_LIMITS.photoMax && quality > 0.25) {
    quality -= 0.1;
    dataUrl = canvas.toDataURL('image/jpeg', quality);
  }
  return dataUrl;
}

export function renderProfilePhotoToDataUrl(
  source: HTMLVideoElement | HTMLImageElement
): string {
  const srcWidth =
    source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
  const srcHeight =
    source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;

  const targetWidth = Math.min(360, srcWidth || 320);
  const aspect = srcWidth && srcHeight ? srcHeight / srcWidth : 1;
  const targetHeight = Math.max(160, Math.round(targetWidth * aspect));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.drawImage(source, 0, 0, targetWidth, targetHeight);

  let quality = 0.72;
  let dataUrl = canvas.toDataURL('image/jpeg', quality);
  while (dataUrl.length > FIELD_LIMITS.profilePhotoMax && quality > 0.25) {
    quality -= 0.1;
    dataUrl = canvas.toDataURL('image/jpeg', quality);
  }
  return dataUrl;
}

function escapeCsvCell(val: string | number): string {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportPassengerLogsToCsv(logs: PassengerLog[], operationName: string): void {
  const headers = [
    'Tanggal',
    'Shift',
    'Jenis Simpul',
    'Nama Lokasi Simpul',
    'Armada Datang / Bus-KA Datang',
    'Armada Berangkat / Bus-KA Berangkat',
    'Total Armada',
    'Penumpang Turun / Keluar / Pejalan Kaki',
    'Penumpang Naik / Masuk',
    'Total Penumpang / Arus',
    'ASDP Roda-2',
    'ASDP Roda>=4',
    'Petugas Pengambil Data',
    'Catatan',
  ];

  const rows = logs.map((log) =>
    [
      log.logDate,
      log.shift,
      log.hubType,
      log.hubName,
      log.vehiclesIn ?? 0,
      log.vehiclesOut ?? 0,
      log.vehicleCount,
      log.arrivals,
      log.departures,
      log.totalPassengers,
      log.asdpRoda2 ?? 0,
      log.asdpRoda4 ?? 0,
      log.reporterName,
      log.notes || '',
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], {type: 'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeOp = operationName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'posko';
  link.href = url;
  link.download = `data-penumpang-dishub-banten-${safeOp}-${getTodayDateString()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportAttendancesToCsv(attendances: Attendance[], operationName: string): void {
  const headers = [
    'Tanggal',
    'Posko',
    'Nama Petugas',
    'Jabatan / Golongan',
    'NIP / No. Pegawai',
    'Bidang / Unsur Dishub',
    'Shift',
    'Status Tugas',
    'Latitude',
    'Longitude',
    'Akurasi (m)',
    'Sumber Geotag',
    'Jarak dari Posko (m)',
    'Validasi Radius',
    'Waktu Foto Geotag',
    'Catatan Lapangan',
    'Pembaruan Terakhir',
  ];

  const rows = attendances.map((a) => {
    const updated = a.updatedAt?.toDate ? a.updatedAt.toDate().toLocaleString('id-ID') : '-';
    const sourceLabel =
      a.coordSource === 'gps_camera'
        ? 'Kamera Geotag GPS'
        : a.coordSource === 'gps'
          ? 'GPS Perangkat'
          : 'Pin Peta Manual';

    return [
      a.checkInDate,
      a.poskoName,
      a.officerName,
      a.pangkat || '-',
      a.nrp || '-',
      a.kesatuan,
      a.shift,
      a.dutyStatus,
      a.lat.toFixed(6),
      a.lng.toFixed(6),
      Math.round(a.accuracyMeters),
      sourceLabel,
      Math.round(a.distanceFromPoskoMeters),
      a.geofenceValid ? 'Sesuai Radius' : 'Di Luar Radius',
      a.capturedAtIso || '-',
      a.notes || '',
      updated,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], {type: 'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeOp = operationName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'posko';
  link.href = url;
  link.download = `rekap-dishub-banten-${safeOp}-${getTodayDateString()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function isSafeHttpsUrl(url?: string | null): boolean {
  if (!url) return false;
  return /^https:\/\/[^\s]+$/i.test(url.trim());
}

export function validateAdminBroadcastPayload(input: {
  id: string;
  title: string;
  message: string;
}): string | null {
  if (!isValidSafeId(input.id)) {
    return 'ID instruksi siaga tidak valid.';
  }
  const title = sanitizeText(input.title, FIELD_LIMITS.titleMax);
  if (title.length < 3) {
    return 'Judul instruksi minimal 3 karakter.';
  }
  const message = sanitizeText(input.message, FIELD_LIMITS.messageMax);
  if (message.length < 5) {
    return 'Isi pesan instruksi minimal 5 karakter.';
  }
  return null;
}

export function compressChatImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      resolve('');
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar lampiran.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Gambar lampiran tidak dapat diproses.'));
      img.onload = () => {
        const maxSide = 680;
        const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
        const width = Math.max(1, Math.round((img.width || 480) * scale));
        const height = Math.max(1, Math.round((img.height || 360) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve('');
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        let quality = 0.72;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        while (dataUrl.length > FIELD_LIMITS.chatPhotoDataMax && quality > 0.25) {
          quality -= 0.1;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        if (dataUrl.length > FIELD_LIMITS.chatPhotoDataMax) {
          dataUrl = dataUrl.slice(0, FIELD_LIMITS.chatPhotoDataMax);
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export function validatePoskoChatPayload(input: {
  id: string;
  operationId: string;
  poskoId: string;
  poskoCode: string;
  poskoName: string;
  message: string;
  senderName: string;
  attachmentName?: string;
  attachmentSize?: number;
  attachmentDataUrl?: string;
  driveFileUrl?: string;
  replyToId?: string;
}): string | null {
  if (!isValidSafeId(input.id) || !isValidSafeId(input.operationId) || !isValidSafeId(input.poskoId)) {
    return 'Referensi pos atau operasi tidak valid.';
  }
  if (sanitizeText(input.poskoCode, FIELD_LIMITS.codeMax).length < FIELD_LIMITS.codeMin) {
    return 'Kode pos tidak valid.';
  }
  if (sanitizeText(input.poskoName, FIELD_LIMITS.nameMax).length < FIELD_LIMITS.nameMin) {
    return 'Nama pos tidak valid.';
  }
  if (sanitizeText(input.senderName, FIELD_LIMITS.nameMax).length < FIELD_LIMITS.nameMin) {
    return 'Nama pengirim tidak valid.';
  }
  const msg = sanitizeText(input.message, FIELD_LIMITS.chatMessageMax);
  const attName = sanitizeText(input.attachmentName || '', FIELD_LIMITS.chatAttachmentNameMax);
  if (msg.length < FIELD_LIMITS.chatMessageMin && attName.length === 0) {
    return 'Tulis pesan atau lampirkan foto/file terlebih dahulu.';
  }
  if (
    input.attachmentSize !== undefined &&
    (!Number.isFinite(input.attachmentSize) ||
      input.attachmentSize < 0 ||
      input.attachmentSize > FIELD_LIMITS.chatAttachmentSizeMax)
  ) {
    return 'Ukuran file lampiran maksimal 25 MB.';
  }
  if (input.attachmentDataUrl && input.attachmentDataUrl.length > FIELD_LIMITS.chatPhotoDataMax) {
    return 'Pratinjau foto lampiran melebihi batas ukuran.';
  }
  if (input.driveFileUrl && !isSafeHttpsUrl(input.driveFileUrl)) {
    return 'Tautan Google Drive tidak valid.';
  }
  if (input.replyToId && !isValidSafeId(input.replyToId)) {
    return 'Referensi balasan pesan tidak valid.';
  }
  return null;
}
