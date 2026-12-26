import {
  DEFAULT_SHIFT_CONFIG,
  hasAnyDutyRole,
  isAssignedSimpulDataType,
  isDataChatDutyCategory,
  isLalinChatDutyCategory,
  isOperationalDutyCategory,
  isPosPjlType,
  isPassengerLocationType,
  normalizeDutyCategory,
  type Attendance,
  type AttendanceValidationMode,
  type CanonicalDutyCategory,
  type ChatCategory,
  type CoordSource,
  type CustomDishubEmployee,
  type DutyCategory,
  type DutyStatus,
  type HolidayType,
  type HubCategory,
  type Kesatuan,
  type OfficerTaskRole,
  type Operation,
  type OperationStatus,
  type OrgOfficial,
  type PassengerHubType,
  type PassengerLog,
  type Posko,
  type PoskoAssignment,
  type PoskoChatMessage,
  type PoskoType,
  type ShiftKerja,
  type ShiftScheduleConfig,
  type UserBadge,
} from '../types/posko';
import {
  inspectOfficialEmployeeId,
  isFullOfficialIdLength,
  matchDishubEmployeeByNip,
  normalizeOfficialIdDigits,
  normalizePersonNameBase,
  type DishubEmployeeRecord,
} from './employeeDirectory';
import {
  MAX_PATROL_CORRIDOR_PROXIMITY_METERS,
  MAX_PATROL_GPS_ACCURACY_METERS,
  calculateDistancePointToCorridorMeters,
  findCorridorByIdOrName,
  isWithinBantenBounds,
} from './bantenTraffic';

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
  skNumberMax: 120,
  nrpMax: 40,
  pangkatMax: 50,
  rankMax: 80,
  jabatanMax: 120,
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

export interface PatrolLocationValidationResult {
  valid: boolean;
  validationMode: AttendanceValidationMode;
  distanceToPoskoMeters: number;
  distanceToCorridorMeters: number | null;
  matchedCorridorName: string;
  withinPoskoRadius: boolean;
  withinCorridor: boolean;
  withinBantenBounds: boolean;
  accuracyAcceptable: boolean;
  reason: string;
}

export function validatePatrolLocation(params: {
  lat: number;
  lng: number;
  accuracyMeters: number;
  anchorPosko?: Posko | null;
  patrolCorridorId?: string | null;
  patrolCorridorName?: string | null;
}): PatrolLocationValidationResult {
  const {lat, lng, accuracyMeters, anchorPosko, patrolCorridorId, patrolCorridorName} = params;

  const distanceToPoskoMeters = anchorPosko
    ? calculateDistanceMeters(lat, lng, anchorPosko.lat, anchorPosko.lng)
    : 0;
  const withinPoskoRadius = Boolean(
    anchorPosko && distanceToPoskoMeters <= anchorPosko.radiusMeters
  );
  const withinBantenBounds =
    Number.isFinite(lat) && Number.isFinite(lng) && isWithinBantenBounds(lat, lng);
  const accuracyAcceptable =
    Number.isFinite(accuracyMeters) &&
    accuracyMeters >= 0 &&
    accuracyMeters <= MAX_PATROL_GPS_ACCURACY_METERS;

  const explicitCorridorName = (patrolCorridorName || '').trim();
  const matchedCorridor = findCorridorByIdOrName(
    patrolCorridorId,
    explicitCorridorName || anchorPosko?.corridor
  );
  const distanceToCorridorMeters = matchedCorridor
    ? calculateDistancePointToCorridorMeters(lat, lng, matchedCorridor)
    : null;
  const resolvedCorridorName = sanitizeText(
    explicitCorridorName || matchedCorridor?.name || anchorPosko?.corridor || 'Koridor Patroli Banten',
    FIELD_LIMITS.corridorMax
  );

  if (withinPoskoRadius) {
    return {
      valid: true,
      validationMode: 'posko_radius',
      distanceToPoskoMeters,
      distanceToCorridorMeters,
      matchedCorridorName: resolvedCorridorName,
      withinPoskoRadius: true,
      withinCorridor:
        distanceToCorridorMeters !== null
          ? distanceToCorridorMeters <= MAX_PATROL_CORRIDOR_PROXIMITY_METERS
          : withinBantenBounds,
      withinBantenBounds,
      accuracyAcceptable,
      reason: `Dalam radius posko induk (${formatDistance(distanceToPoskoMeters)}).`,
    };
  }

  if (!accuracyAcceptable) {
    return {
      valid: false,
      validationMode: 'patrol_corridor',
      distanceToPoskoMeters,
      distanceToCorridorMeters,
      matchedCorridorName: resolvedCorridorName,
      withinPoskoRadius: false,
      withinCorridor: false,
      withinBantenBounds,
      accuracyAcceptable: false,
      reason: `Akurasi GPS terlalu rendah (±${Math.round(accuracyMeters)}m > ${MAX_PATROL_GPS_ACCURACY_METERS}m). Tunggu sinyal GPS stabil.`,
    };
  }

  if (matchedCorridor && distanceToCorridorMeters !== null) {
    const withinCorridor = distanceToCorridorMeters <= MAX_PATROL_CORRIDOR_PROXIMITY_METERS;
    if (withinCorridor) {
      return {
        valid: true,
        validationMode: 'patrol_corridor',
        distanceToPoskoMeters,
        distanceToCorridorMeters,
        matchedCorridorName: resolvedCorridorName,
        withinPoskoRadius: false,
        withinCorridor: true,
        withinBantenBounds,
        accuracyAcceptable: true,
        reason: `Di jalur koridor ${resolvedCorridorName} (${formatDistance(distanceToCorridorMeters)} dari ruas).`,
      };
    }
    return {
      valid: withinBantenBounds,
      validationMode: 'mobile_banten',
      distanceToPoskoMeters,
      distanceToCorridorMeters,
      matchedCorridorName: resolvedCorridorName,
      withinPoskoRadius: false,
      withinCorridor: withinBantenBounds,
      withinBantenBounds,
      accuracyAcceptable: true,
      reason: withinBantenBounds
        ? `Absensi Mobile / Bergerak valid di wilayah Provinsi Banten (${resolvedCorridorName}).`
        : 'Posisi GPS berada di luar wilayah operasional Provinsi Banten.',
    };
  }

  return {
    valid: withinBantenBounds,
    validationMode: 'mobile_banten',
    distanceToPoskoMeters,
    distanceToCorridorMeters: null,
    matchedCorridorName: resolvedCorridorName,
    withinPoskoRadius: false,
    withinCorridor: withinBantenBounds,
    withinBantenBounds,
    accuracyAcceptable: true,
    reason: withinBantenBounds
      ? `Absensi Mobile / Bergerak valid di wilayah Provinsi Banten (${resolvedCorridorName}).`
      : 'Posisi GPS berada di luar wilayah operasional Provinsi Banten.',
  };
}

export function validateMobileBantenLocation(params: {
  lat: number;
  lng: number;
  accuracyMeters: number;
  anchorPosko?: Posko | null;
  taskRoleLabel?: string;
}): PatrolLocationValidationResult {
  const {lat, lng, accuracyMeters, anchorPosko, taskRoleLabel = 'Petugas Mobile'} = params;
  const distanceToPoskoMeters = anchorPosko
    ? calculateDistanceMeters(lat, lng, anchorPosko.lat, anchorPosko.lng)
    : 0;
  const withinPoskoRadius = Boolean(
    anchorPosko && distanceToPoskoMeters <= anchorPosko.radiusMeters
  );
  const withinBantenBounds =
    Number.isFinite(lat) && Number.isFinite(lng) && isWithinBantenBounds(lat, lng);
  const accuracyAcceptable =
    Number.isFinite(accuracyMeters) &&
    accuracyMeters >= 0 &&
    accuracyMeters <= MAX_PATROL_GPS_ACCURACY_METERS;

  if (!accuracyAcceptable) {
    return {
      valid: false,
      validationMode: 'mobile_banten',
      distanceToPoskoMeters,
      distanceToCorridorMeters: null,
      matchedCorridorName: `${taskRoleLabel} · Mobile Banten`,
      withinPoskoRadius,
      withinCorridor: false,
      withinBantenBounds,
      accuracyAcceptable: false,
      reason: `Akurasi GPS terlalu rendah (±${Math.round(accuracyMeters)}m > ${MAX_PATROL_GPS_ACCURACY_METERS}m). Tunggu sinyal GPS stabil.`,
    };
  }

  return {
    valid: withinBantenBounds,
    validationMode: 'mobile_banten',
    distanceToPoskoMeters,
    distanceToCorridorMeters: null,
    matchedCorridorName: `${taskRoleLabel} · Mobile Banten`,
    withinPoskoRadius,
    withinCorridor: withinBantenBounds,
    withinBantenBounds,
    accuracyAcceptable: true,
    reason: withinBantenBounds
      ? `Absensi Mobile / Bergerak (${taskRoleLabel}) valid di wilayah Provinsi Banten (±${Math.round(accuracyMeters)}m).`
      : 'Posisi GPS berada di luar batas wilayah operasional Provinsi Banten.',
  };
}

export function getAssignmentRoles(
  assignment?: Pick<PoskoAssignment, 'officerRole' | 'officerRoles'> | null
): OfficerTaskRole[] {
  if (!assignment) return [];
  const rawList = Array.isArray(assignment.officerRoles)
    ? assignment.officerRoles.filter(Boolean)
    : [];
  const deduped: OfficerTaskRole[] = [];
  for (const role of rawList) {
    if (!deduped.includes(role)) {
      deduped.push(role);
    }
  }
  if (assignment.officerRole && !deduped.includes(assignment.officerRole)) {
    deduped.unshift(assignment.officerRole);
  }
  return deduped;
}

export function formatAssignmentRolesLabel(
  assignment?: Pick<PoskoAssignment, 'officerRole' | 'officerRoles'> | null
): string {
  const roles = getAssignmentRoles(assignment);
  return roles.length > 0 ? roles.join(', ') : '-';
}

export function isBkoAssignment(
  assignment?: Pick<PoskoAssignment, 'officerRole' | 'officerRoles' | 'isBko'> | null
): boolean {
  if (!assignment) return false;
  if (assignment.isBko) return true;
  return getAssignmentRoles(assignment).includes('Petugas BKO');
}

export function isDataCollectionRole(role: OfficerTaskRole): boolean {
  return role === 'Pengolah Data' || role === 'Pendataan Penumpang';
}

export function isPatrolOfficerAssignment(
  userBadge?: UserBadge | null,
  assignment?: PoskoAssignment | null
): boolean {
  return (
    hasAnyDutyRole(userBadge, 'Petugas Patroli') ||
    getAssignmentRoles(assignment).includes('Petugas Patroli')
  );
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

export function isMatchingNormalizedOfficialId(params: {
  idA?: string | null;
  nameA?: string | null;
  idB?: string | null;
  nameB?: string | null;
  allowShortExactId?: boolean;
}): boolean {
  const normA = normalizeOfficialIdDigits(params.idA || '');
  const normB = normalizeOfficialIdDigits(params.idB || '');
  if (!normA || !normB || normA !== normB) return false;
  if (isFullOfficialIdLength(normA)) {
    return true;
  }
  const baseA = normalizePersonNameBase(params.nameA || '');
  const baseB = normalizePersonNameBase(params.nameB || '');
  if (baseA && baseB && baseA === baseB) {
    return true;
  }
  return Boolean(params.allowShortExactId && normA.length >= 6 && (!baseA || !baseB));
}

export interface ActiveOperationTaskMatch {
  matchedAssignment: PoskoAssignment | null;
  matchedAssignments: PoskoAssignment[];
  matchedPosko: Posko | null;
  matchedEmployee: DishubEmployeeRecord | null;
  suggestedDutyCategory: CanonicalDutyCategory;
  suggestedSecondaryDutyCategory: CanonicalDutyCategory | '';
  suggestedAssignedPoskoIds: string[];
  suggestedShift: string;
  suggestedPangkat: string;
  suggestedExternalInstitution: string;
  isMatchedInActiveOp: boolean;
  isBko: boolean;
}

/**
 * Matches an officer (by NIP first, then normalized base name) against the active
 * operation's assignments and the Dishub Banten employee directory so verification
 * immediately assigns the right operational role and posko position.
 */
export function matchOfficerActiveOperationTask(params: {
  nrp?: string | null;
  displayName?: string | null;
  poskos: Posko[];
  assignments: PoskoAssignment[];
  customEmployees?: CustomDishubEmployee[];
  orgOfficials?: OrgOfficial[];
}): ActiveOperationTaskMatch {
  const normNrp = normalizeOfficialIdDigits(params.nrp || '');
  const rawName = (params.displayName || '').trim();
  const normName = rawName.toLowerCase();
  const normBaseName = normalizePersonNameBase(rawName);

  const matchedEmployee = normNrp
    ? matchDishubEmployeeByNip(normNrp, params.customEmployees || [], params.orgOfficials || [])
    : null;
  const effectiveName = matchedEmployee?.name || rawName;
  const effectiveLower = effectiveName.trim().toLowerCase();
  const effectiveBase = normalizePersonNameBase(effectiveName);

  const matchingAssignments: PoskoAssignment[] = [];
  for (const a of params.assignments) {
    if (!a.isActive) continue;
    const asgNip = normalizeOfficialIdDigits(a.nip || '');
    const nipMatch =
      Boolean(normNrp) &&
      isMatchingNormalizedOfficialId({
        idA: asgNip,
        nameA: a.officerName,
        idB: normNrp,
        nameB: effectiveName,
        allowShortExactId: Boolean(a.isBko),
      });
    const hasFullNipConflict =
      isFullOfficialIdLength(normNrp) && isFullOfficialIdLength(asgNip) && normNrp !== asgNip;
    const nameMatch =
      !hasFullNipConflict &&
      ((Boolean(normName) && a.officerName.trim().toLowerCase() === normName) ||
        (Boolean(effectiveLower) && a.officerName.trim().toLowerCase() === effectiveLower) ||
        (Boolean(normBaseName) && normalizePersonNameBase(a.officerName) === normBaseName) ||
        (Boolean(effectiveBase) && normalizePersonNameBase(a.officerName) === effectiveBase));
    if (nipMatch || nameMatch) {
      matchingAssignments.push(a);
    }
  }

  const matchedAssignment = matchingAssignments[0] || null;
  const matchedPosko = matchedAssignment
    ? params.poskos.find((p) => p.id === matchedAssignment.poskoId) || null
    : null;

  const roleSet = new Set<CanonicalDutyCategory>();
  const poskoIdSet = new Set<string>();
  let isBko = false;
  let externalInst = '';
  for (const a of matchingAssignments) {
    if (a.poskoId) poskoIdSet.add(a.poskoId);
    if (a.isBko) isBko = true;
    if (!externalInst && a.externalInstitution) externalInst = a.externalInstitution;
    for (const r of getAssignmentRoles(a)) {
      const normalized = normalizeDutyCategory(r, 'petugas');
      if (normalized !== 'Menunggu Penetapan' && normalized !== 'Admin Posko') {
        roleSet.add(normalized);
      }
    }
  }

  const roles = Array.from(roleSet);
  const suggestedDutyCategory: CanonicalDutyCategory =
    roles[0] || (matchedEmployee ? 'Petugas Gatur Lalin' : isBko ? 'Petugas BKO' : 'Petugas Gatur Lalin');
  const suggestedSecondaryDutyCategory: CanonicalDutyCategory | '' =
    roles[1] && roles[1] !== suggestedDutyCategory ? roles[1] : '';

  const suggestedPangkat =
    matchedAssignment?.jabatan?.trim() ||
    matchedEmployee?.jabatan?.trim() ||
    (isBko ? 'Petugas BKO' : matchedEmployee ? 'Pegawai Dishub Banten' : 'Petugas Posko');

  return {
    matchedAssignment,
    matchedAssignments: matchingAssignments,
    matchedPosko,
    matchedEmployee,
    suggestedDutyCategory,
    suggestedSecondaryDutyCategory,
    suggestedAssignedPoskoIds: Array.from(poskoIdSet).slice(0, 20),
    suggestedShift: matchedAssignment?.shift || '',
    suggestedPangkat,
    suggestedExternalInstitution: externalInst,
    isMatchedInActiveOp: Boolean(matchedAssignment),
    isBko,
  };
}

export function resolveOfficerAssignedPoskoAndShift(params: {
  userBadge: UserBadge | null;
  poskos: Posko[];
  assignments: PoskoAssignment[];
  shiftConfig?: Partial<ShiftScheduleConfig> | null;
  gpsLat?: number | null;
  gpsLng?: number | null;
  preferredTaskRole?: DutyCategory | null;
}): {
  posko: Posko | null;
  assignment: PoskoAssignment | null;
  shift: ShiftKerja;
  matchedByAssignment: boolean;
} {
  const {userBadge, poskos, assignments, shiftConfig, gpsLat, gpsLng, preferredTaskRole} = params;
  const normNrp = normalizeOfficialIdDigits(userBadge?.nrp || '');
  const normName = (userBadge?.displayName || '').trim().toLowerCase();
  const normBaseName = normalizePersonNameBase(userBadge?.displayName || '');

  let matchedAssignment: PoskoAssignment | null = null;
  if (normNrp) {
    matchedAssignment =
      assignments.find(
        (a) =>
          a.isActive &&
          isMatchingNormalizedOfficialId({
            idA: a.nip,
            nameA: a.officerName,
            idB: normNrp,
            nameB: userBadge?.displayName,
            allowShortExactId: Boolean(a.isBko),
          })
      ) || null;
  }
  if (!matchedAssignment && (normName || normBaseName)) {
    matchedAssignment =
      assignments.find((a) => {
        if (!a.isActive) return false;
        const asgNip = normalizeOfficialIdDigits(a.nip || '');
        if (isFullOfficialIdLength(normNrp) && isFullOfficialIdLength(asgNip) && asgNip !== normNrp) {
          return false;
        }
        return (
          a.officerName.trim().toLowerCase() === normName ||
          (normBaseName && normalizePersonNameBase(a.officerName) === normBaseName)
        );
      }) || null;
  }

  let resolvedPosko: Posko | null = null;
  const effectivePreferred = preferredTaskRole
    ? normalizeDutyCategory(preferredTaskRole)
    : userBadge
      ? normalizeDutyCategory(userBadge.dutyCategory, userBadge.role)
      : null;

  // If Petugas PJL, prioritize POS PJL poskos if assignment isn't already a POS PJL
  const pjlPoskos = poskos.filter((p) => isPosPjlType(p.type));
  if (effectivePreferred === 'Petugas PJL' && pjlPoskos.length > 0) {
    if (matchedAssignment) {
      const assignedPjl = pjlPoskos.find((p) => p.id === matchedAssignment?.poskoId) || null;
      if (assignedPjl) resolvedPosko = assignedPjl;
    }
    if (!resolvedPosko && typeof gpsLat === 'number' && typeof gpsLng === 'number') {
      let nearest = pjlPoskos[0];
      let minDist = calculateDistanceMeters(gpsLat, gpsLng, nearest.lat, nearest.lng);
      for (let i = 1; i < pjlPoskos.length; i++) {
        const d = calculateDistanceMeters(gpsLat, gpsLng, pjlPoskos[i].lat, pjlPoskos[i].lng);
        if (d < minDist) {
          minDist = d;
          nearest = pjlPoskos[i];
        }
      }
      resolvedPosko = nearest;
    } else if (!resolvedPosko) {
      resolvedPosko = pjlPoskos[0];
    }
  }

  if (!resolvedPosko && matchedAssignment) {
    resolvedPosko = poskos.find((p) => p.id === matchedAssignment.poskoId) || null;
  }

  if (!resolvedPosko && userBadge?.assignedPoskoIds && userBadge.assignedPoskoIds.length > 0) {
    resolvedPosko =
      poskos.find((p) => userBadge.assignedPoskoIds?.includes(p.id)) || null;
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

  const normNrp = normalizeOfficialIdDigits(userBadge.nrp || '');
  const normName = (userBadge.displayName || '').trim().toLowerCase();
  const normBaseName = normalizePersonNameBase(userBadge.displayName || '');

  const matchedPoskoIds = new Set<string>(userBadge.assignedPoskoIds || []);
  for (const a of assignments) {
    if (!a.isActive) continue;
    const asgNip = normalizeOfficialIdDigits(a.nip || '');
    const asgName = a.officerName.trim().toLowerCase();
    const asgBase = normalizePersonNameBase(a.officerName);
    const matchNrp = isMatchingNormalizedOfficialId({
      idA: asgNip,
      nameA: a.officerName,
      idB: normNrp,
      nameB: userBadge.displayName,
      allowShortExactId: Boolean(a.isBko),
    });
    const hasConflictingFullId =
      isFullOfficialIdLength(normNrp) && isFullOfficialIdLength(asgNip) && normNrp !== asgNip;
    const matchName =
      !hasConflictingFullId &&
      Boolean(
        (normName && asgName === normName) || (normBaseName && asgBase && asgBase === normBaseName)
      );
    if (matchNrp || matchName) {
      matchedPoskoIds.add(a.poskoId);
    }
  }

  return poskos.filter((p) => matchedPoskoIds.has(p.id));
}

export function getUserAssignedPassengerPoskos(params: {
  userBadge: UserBadge | null;
  poskos: Posko[];
  assignments: PoskoAssignment[];
  isAdmin?: boolean;
  hasFullHubRole?: boolean;
}): {
  assignedPoskos: Posko[];
  assignedSimpulDataPoskos: Posko[];
  passengerInputPoskos: Posko[];
} {
  const {
    userBadge,
    poskos,
    assignments,
    isAdmin = false,
    hasFullHubRole = false,
  } = params;

  if (isAdmin) {
    return {
      assignedPoskos: poskos,
      assignedSimpulDataPoskos: poskos.filter((p) => isAssignedSimpulDataType(p.type)),
      passengerInputPoskos: poskos,
    };
  }
  if (!userBadge) {
    return {
      assignedPoskos: [],
      assignedSimpulDataPoskos: [],
      passengerInputPoskos: [],
    };
  }

  const assignedPoskos = getUserAssignedPoskos({
    userBadge,
    poskos,
    assignments,
    isAdmin: false,
  });

  const normNrp = normalizeOfficialIdDigits(userBadge.nrp || '');
  const normName = (userBadge.displayName || '').trim().toLowerCase();
  const normBaseName = normalizePersonNameBase(userBadge.displayName || '');
  const simpulAssignmentPoskoIds = new Set<string>();

  for (const a of assignments) {
    if (!a.isActive) continue;
    if (!isAssignedSimpulDataType(a.hubCategory)) continue;
    const asgNip = normalizeOfficialIdDigits(a.nip || '');
    const asgName = a.officerName.trim().toLowerCase();
    const asgBase = normalizePersonNameBase(a.officerName);
    const matchNrp = isMatchingNormalizedOfficialId({
      idA: asgNip,
      nameA: a.officerName,
      idB: normNrp,
      nameB: userBadge.displayName,
      allowShortExactId: Boolean(a.isBko),
    });
    const hasConflictingFullId =
      isFullOfficialIdLength(normNrp) && isFullOfficialIdLength(asgNip) && normNrp !== asgNip;
    const matchName =
      !hasConflictingFullId &&
      Boolean(
        (normName && asgName === normName) || (normBaseName && asgBase && asgBase === normBaseName)
      );
    if (matchNrp || matchName) {
      simpulAssignmentPoskoIds.add(a.poskoId);
    }
  }

  const assignedSimpulDataPoskos = assignedPoskos.filter(
    (p) => isAssignedSimpulDataType(p.type) || simpulAssignmentPoskoIds.has(p.id)
  );

  const passengerInputPoskos = hasFullHubRole
    ? [...assignedPoskos].sort((a, b) => {
        const aIsHub = isPassengerLocationType(a.type) ? 0 : 1;
        const bIsHub = isPassengerLocationType(b.type) ? 0 : 1;
        return aIsHub - bIsHub;
      })
    : assignedSimpulDataPoskos;

  return {
    assignedPoskos,
    assignedSimpulDataPoskos,
    passengerInputPoskos,
  };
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

export function resolveChatPermissions(params: {
  isAdmin: boolean;
  roles: Array<DutyCategory | CanonicalDutyCategory>;
  isDisabled?: boolean;
}): {
  canUseChat: boolean;
  canDataChat: boolean;
  canLalinChat: boolean;
  canGlobalChat: boolean;
  canPrivateChat: boolean;
} {
  if (params.isDisabled) {
    return {
      canUseChat: false,
      canDataChat: false,
      canLalinChat: false,
      canGlobalChat: false,
      canPrivateChat: false,
    };
  }
  if (params.isAdmin) {
    return {
      canUseChat: true,
      canDataChat: true,
      canLalinChat: true,
      canGlobalChat: true,
      canPrivateChat: true,
    };
  }
  const hasOperational = params.roles.some((r) => isOperationalDutyCategory(r));
  const canDataChat = params.roles.some((r) => isDataChatDutyCategory(r));
  const canLalinChat = params.roles.some((r) => isLalinChatDutyCategory(r));
  return {
    canUseChat: hasOperational,
    canDataChat,
    canLalinChat,
    canGlobalChat: hasOperational,
    canPrivateChat: hasOperational,
  };
}

export function resolveChatMessageCategory(msg: Pick<PoskoChatMessage, 'chatCategory'>): ChatCategory {
  if (
    msg.chatCategory === 'pribadi' ||
    msg.chatCategory === 'grup_data' ||
    msg.chatCategory === 'grup_lalin' ||
    msg.chatCategory === 'global'
  ) {
    return msg.chatCategory;
  }
  return 'grup_lalin';
}

export function canAccessChatMessage(params: {
  msg: Pick<PoskoChatMessage, 'chatCategory' | 'senderUid' | 'recipientUid'>;
  currentUserUid?: string | null;
  isAdmin: boolean;
  canDataChat: boolean;
  canLalinChat: boolean;
  canUseChat: boolean;
}): boolean {
  const cat = resolveChatMessageCategory(params.msg);
  if (cat === 'pribadi') {
    if (!params.currentUserUid || !params.canUseChat) return false;
    return (
      params.msg.senderUid === params.currentUserUid ||
      params.msg.recipientUid === params.currentUserUid
    );
  }
  if (params.isAdmin) return true;
  if (!params.canUseChat) return false;
  if (cat === 'global') return true;
  if (cat === 'grup_data') return params.canDataChat;
  if (cat === 'grup_lalin') return params.canLalinChat;
  return false;
}

export function validateOperationPayload(input: {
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
}): string | null {
  if (!isValidSafeId(input.id)) return 'ID operasi tidak valid.';
  const name = sanitizeText(input.name, FIELD_LIMITS.opNameMax);
  if (name.length < FIELD_LIMITS.opNameMin) return 'Nama kegiatan minimal 3 karakter.';
  if (input.startDate.length < FIELD_LIMITS.dateMin || input.endDate.length < FIELD_LIMITS.dateMin) {
    return 'Tanggal mulai dan selesai wajib diisi.';
  }
  if (input.endDate < input.startDate) {
    return 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai.';
  }
  if (input.effectiveDates !== undefined) {
    if (!Array.isArray(input.effectiveDates) || input.effectiveDates.length > 62) {
      return 'Daftar tanggal efektif kegiatan maksimal 62 hari.';
    }
    if (input.effectiveDates.length === 0) {
      return 'Pilih minimal 1 tanggal efektif pelaksanaan kegiatan.';
    }
    for (const dt of input.effectiveDates) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dt)) {
        return `Format tanggal efektif "${dt}" tidak valid (harus YYYY-MM-DD).`;
      }
    }
  }
  if ((input.skNumber || '').trim().length > FIELD_LIMITS.skNumberMax) {
    return `Dasar / Nomor SK maksimal ${FIELD_LIMITS.skNumberMax} karakter.`;
  }
  if ((input.shift1Time || '').trim().length > 50 || (input.shift2Time || '').trim().length > 50) {
    return 'Keterangan jam shift maksimal 50 karakter.';
  }
  return null;
}

export function buildDateRangeList(startDate: string, endDate: string, maxDays = 62): string[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
    return [];
  }
  if (endDate < startDate) return [];
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return [];
  const out: string[] = [];
  const cur = new Date(start.getTime());
  while (cur.getTime() <= end.getTime() && out.length < maxDays) {
    out.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return out;
}

export function normalizeEffectiveDatesList(
  dates?: string[] | null,
  startDate?: string,
  endDate?: string
): string[] {
  if (!Array.isArray(dates) || dates.length === 0) return [];
  const unique = Array.from(
    new Set(dates.map((d) => (typeof d === 'string' ? d.trim() : '')).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))
  ).sort();
  if (startDate && endDate && /^\d{4}-\d{2}-\d{2}$/.test(startDate) && /^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
    return unique.filter((d) => d >= startDate && d <= endDate).slice(0, 62);
  }
  return unique.slice(0, 62);
}

export function getOperationEffectiveDates(
  op?: {startDate?: string; endDate?: string; effectiveDates?: string[]} | null
): string[] {
  if (!op) return [];
  const explicit = normalizeEffectiveDatesList(op.effectiveDates, op.startDate, op.endDate);
  if (explicit.length > 0) return explicit;
  return buildDateRangeList(op.startDate || '', op.endDate || '', 62);
}

const INDO_MONTH_MAP: Record<string, number> = {
  jan: 1,
  januari: 1,
  feb: 2,
  februari: 2,
  peb: 2,
  pebruari: 2,
  mar: 3,
  maret: 3,
  apr: 4,
  april: 4,
  mei: 5,
  may: 5,
  jun: 6,
  juni: 6,
  jul: 7,
  juli: 7,
  agu: 8,
  ags: 8,
  agustus: 8,
  aug: 8,
  sep: 9,
  sept: 9,
  september: 9,
  okt: 10,
  oktober: 10,
  oct: 10,
  nov: 11,
  november: 11,
  nop: 11,
  nopember: 11,
  des: 12,
  desember: 12,
  dec: 12,
};

const INDO_MONTH_REGEX_PATTERN = Object.keys(INDO_MONTH_MAP)
  .sort((a, b) => b.length - a.length)
  .join('|');

function toValidIsoDate(year: number, month: number, day: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 2000 || year > 2099) {
    return null;
  }
  const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const dt = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(dt.getTime()) || dt.getUTCMonth() + 1 !== month || dt.getUTCDate() !== day) {
    return null;
  }
  return iso;
}

/**
 * Parses flexible date lists and Indonesian SK ranges such as:
 * - "23, 24, 30, 31"
 * - "24 s.d 27 Desember 2026"
 * - "24 Desember 2026 s.d 2 Januari 2027"
 * - "24, 25, 31 Desember 2026 dan 1, 2 Januari 2027"
 * - "2026-12-24 s.d 2026-12-27"
 * - "24/12/2026, 25/12/2026"
 */
export function parseFlexibleDateListInput(
  rawInput: string,
  rangeStartDate?: string,
  rangeEndDate?: string
): string[] {
  const rawText = rawInput.trim();
  if (!rawText) return [];

  const fullRange =
    rangeStartDate && rangeEndDate
      ? buildDateRangeList(rangeStartDate, rangeEndDate, 62)
      : [];

  const fallbackStartYear =
    rangeStartDate && /^\d{4}-\d{2}-\d{2}$/.test(rangeStartDate)
      ? Number(rangeStartDate.slice(0, 4))
      : undefined;
  const fallbackStartMonth =
    rangeStartDate && /^\d{4}-\d{2}-\d{2}$/.test(rangeStartDate)
      ? Number(rangeStartDate.slice(5, 7))
      : undefined;
  const fallbackEndYear =
    rangeEndDate && /^\d{4}-\d{2}-\d{2}$/.test(rangeEndDate)
      ? Number(rangeEndDate.slice(0, 4))
      : fallbackStartYear;

  const collected = new Set<string>();

  // 0. Strip shift labels & clock times so digits like "08.00 - 20.00 WIB" or "Shift I" never leak into dates
  let working = rawText
    .replace(/[–—]/g, '-')
    .replace(/\bs\.?\s*d\.?\b|\bs\s*\/\s*d\b|\bsampai(?:\s+dengan)?\b|\bsd\b/gi, ' s.d ')
    .replace(/\bshift\s*(?:i{1,3}|iv|v|\d+)\b/gi, ' ')
    .replace(/\b(?:jam|pukul)?\s*\d{1,2}[.:]\d{2}\s*(?:s\.d|-)?\s*(?:\d{1,2}[.:]\d{2})?\s*(?:wib|wita|wit)?\b/gi, ' ')
    .replace(/\b(?:wib|wita|wit|pukul|jam|shift|h[+-]\d+)\b/gi, ' ');

  // 1. Explicit ISO date ranges: YYYY-MM-DD s.d YYYY-MM-DD
  working = working.replace(
    /\b(20\d{2})-(\d{1,2})-(\d{1,2})\s*(?:s\.d|-)\s*(20\d{2})-(\d{1,2})-(\d{1,2})\b/gi,
    (_, y1, m1, d1, y2, m2, d2) => {
      const startIso = toValidIsoDate(Number(y1), Number(m1), Number(d1));
      const endIso = toValidIsoDate(Number(y2), Number(m2), Number(d2));
      if (startIso && endIso) {
        buildDateRangeList(startIso, endIso, 62).forEach((iso) => collected.add(iso));
      }
      return ' ';
    }
  );

  // 2. Explicit DD/MM/YYYY ranges: DD/MM/YYYY s.d DD/MM/YYYY
  working = working.replace(
    /\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2})\s*(?:s\.d|-)\s*(\d{1,2})[/-](\d{1,2})[/-](20\d{2})\b/gi,
    (_, d1, m1, y1, d2, m2, y2) => {
      const startIso = toValidIsoDate(Number(y1), Number(m1), Number(d1));
      const endIso = toValidIsoDate(Number(y2), Number(m2), Number(d2));
      if (startIso && endIso) {
        buildDateRangeList(startIso, endIso, 62).forEach((iso) => collected.add(iso));
      }
      return ' ';
    }
  );

  // 3. Cross-month / named-month ranges: "24 Desember 2026 s.d 2 Januari 2027" or "24 Des s.d 2 Jan 2027"
  const crossMonthRangeRegex = new RegExp(
    `\\b(\\d{1,2})\\s+(${INDO_MONTH_REGEX_PATTERN})(?:\\s+(20\\d{2}))?\\s*(?:s\\.d|-)\\s*(\\d{1,2})\\s+(${INDO_MONTH_REGEX_PATTERN})(?:\\s+(20\\d{2}))?\\b`,
    'gi'
  );
  working = working.replace(
    crossMonthRangeRegex,
    (_, d1Str, m1Str, y1Str, d2Str, m2Str, y2Str) => {
      const d1 = Number(d1Str);
      const m1 = INDO_MONTH_MAP[m1Str.toLowerCase()];
      const d2 = Number(d2Str);
      const m2 = INDO_MONTH_MAP[m2Str.toLowerCase()];
      if (!m1 || !m2) return ' ';

      let y1 = y1Str ? Number(y1Str) : undefined;
      let y2 = y2Str ? Number(y2Str) : undefined;
      if (!y1 && y2) {
        y1 = m1 > m2 ? y2 - 1 : y2;
      } else if (y1 && !y2) {
        y2 = m2 < m1 ? y1 + 1 : y1;
      } else if (!y1 && !y2) {
        y1 = fallbackStartYear || new Date().getFullYear();
        y2 = m2 < m1 ? y1 + 1 : y1;
      }

      const startIso = y1 ? toValidIsoDate(y1, m1, d1) : null;
      const endIso = y2 ? toValidIsoDate(y2, m2, d2) : null;
      if (startIso && endIso) {
        buildDateRangeList(startIso, endIso, 62).forEach((iso) => collected.add(iso));
      }
      return ' ';
    }
  );

  // 4. Standalone explicit ISO YYYY-MM-DD
  working = working.replace(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/g, (_, y, m, d) => {
    const iso = toValidIsoDate(Number(y), Number(m), Number(d));
    if (iso) collected.add(iso);
    return ' ';
  });

  // 5. Standalone explicit DD/MM/YYYY or DD-MM-YYYY
  working = working.replace(/\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2})\b/g, (_, d, m, y) => {
    const iso = toValidIsoDate(Number(y), Number(m), Number(d));
    if (iso) collected.add(iso);
    return ' ';
  });

  // 6. Split remaining text into month-anchored clauses (e.g. "24, 25, 31 Desember 2026 dan 1, 2 Januari 2027")
  const clauseBoundaryRegex = new RegExp(
    `(${INDO_MONTH_REGEX_PATTERN})(?:\\s+20\\d{2})?`,
    'gi'
  );
  const rawClauses = working
    .split(/[;\n]+/)
    .flatMap((chunk) => {
      const parts: string[] = [];
      let lastIdx = 0;
      for (const match of chunk.matchAll(clauseBoundaryRegex)) {
        const idx = match.index ?? 0;
        const endIdx = idx + match[0].length;
        parts.push(chunk.slice(lastIdx, endIdx));
        lastIdx = endIdx;
      }
      if (lastIdx < chunk.length) {
        parts.push(chunk.slice(lastIdx));
      }
      return parts;
    })
    .map((c) => c.trim())
    .filter(Boolean);

  // Infer global fallback year across clauses (handles "24 Desember dan 2 Januari 2027" or trailing year)
  const clauseMeta = rawClauses.map((clause) => {
    const lower = clause.toLowerCase();
    let month: number | null = null;
    for (const [key, val] of Object.entries(INDO_MONTH_MAP)) {
      if (new RegExp(`\\b${key}\\b`, 'i').test(lower)) {
        month = val;
        break;
      }
    }
    const yearMatch = lower.match(/\b(20\d{2})\b/);
    const year = yearMatch ? Number(yearMatch[1]) : null;
    return {clause, lower, month, year, explicitYear: Boolean(yearMatch)};
  });

  // Backward-fill year when later clause specifies year (e.g., "31 Des dan 1 Jan 2027" -> 2026 & 2027)
  let nextKnownYear: number | null = fallbackEndYear || null;
  for (let i = clauseMeta.length - 1; i >= 0; i--) {
    const cur = clauseMeta[i];
    if (cur.year) {
      nextKnownYear = cur.year;
    } else if (nextKnownYear && cur.month) {
      const nextClause = clauseMeta[i + 1];
      if (nextClause && nextClause.month && cur.month > nextClause.month) {
        cur.year = nextKnownYear - 1;
      } else {
        cur.year = nextKnownYear;
      }
    }
  }

  let prevKnownYear: number | null = fallbackStartYear || null;
  let prevKnownMonth: number | null = fallbackStartMonth || null;
  for (let i = 0; i < clauseMeta.length; i++) {
    const cur = clauseMeta[i];
    if (!cur.year && prevKnownYear) {
      if (cur.month && prevKnownMonth && cur.month < prevKnownMonth) {
        cur.year = prevKnownYear + 1;
      } else {
        cur.year = prevKnownYear;
      }
    }
    if (cur.year) prevKnownYear = cur.year;
    if (cur.month) prevKnownMonth = cur.month;
  }

  for (const meta of clauseMeta) {
    const hintedMonth = meta.month ?? fallbackStartMonth ?? null;
    const hintedYear = meta.year ?? fallbackStartYear ?? null;

    const strippedClause = meta.lower
      .replace(/\b20\d{2}\b/g, ' ')
      .replace(/\bdan\b/g, ',');

    // Expand day ranges inside clause: "24 s.d 27" or "24-27"
    const rangeExpanded = strippedClause.replace(
      /\b(\d{1,2})\s*(?:s\.d|-)\s*(\d{1,2})\b/gi,
      (_, a, b) => {
        const startD = Number(a);
        const endD = Number(b);
        if (startD >= 1 && endD >= startD && endD <= 31 && endD - startD <= 31) {
          const expanded: number[] = [];
          for (let d = startD; d <= endD; d++) expanded.push(d);
          return expanded.join(',');
        }
        return `${a},${b}`;
      }
    );

    for (const numMatch of rangeExpanded.matchAll(/\b(\d{1,2})\b/g)) {
      const dayNum = Number(numMatch[1]);
      if (dayNum < 1 || dayNum > 31) continue;

      if (fullRange.length > 0 && !meta.explicitYear && !meta.month) {
        const matchedInRange = fullRange.find((iso) => Number(iso.slice(8, 10)) === dayNum);
        if (matchedInRange) {
          collected.add(matchedInRange);
          continue;
        }
      }

      if (hintedYear && hintedMonth) {
        const iso = toValidIsoDate(hintedYear, hintedMonth, dayNum);
        if (iso) collected.add(iso);
      }
    }
  }

  return Array.from(collected).sort().slice(0, 62);
}

const SHORT_INDO_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Ags',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export function formatShortIndoDateLabel(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [, m, d] = isoDate.split('-');
  const idx = Math.max(0, Math.min(11, Number(m) - 1));
  return `${Number(d)} ${SHORT_INDO_MONTHS[idx]}`;
}

export function formatEffectiveDatesSummary(
  dates: string[],
  startDate?: string,
  endDate?: string
): string {
  const clean = normalizeEffectiveDatesList(dates);
  if (clean.length === 0) {
    if (startDate && endDate) return `${startDate} s.d. ${endDate}`;
    return '-';
  }
  const fullRange = startDate && endDate ? buildDateRangeList(startDate, endDate, 62) : [];
  if (fullRange.length > 0 && clean.length === fullRange.length) {
    return `${formatShortIndoDateLabel(clean[0])} – ${formatShortIndoDateLabel(clean[clean.length - 1])} (${clean.length} hari penuh)`;
  }

  // Group by YYYY-MM
  const groups = new Map<string, number[]>();
  for (const iso of clean) {
    const ym = iso.slice(0, 7);
    const day = Number(iso.slice(8, 10));
    const arr = groups.get(ym) || [];
    arr.push(day);
    groups.set(ym, arr);
  }
  const parts: string[] = [];
  for (const [ym, days] of groups.entries()) {
    const [y, m] = ym.split('-');
    const mName = SHORT_INDO_MONTHS[Math.max(0, Math.min(11, Number(m) - 1))];
    parts.push(`${days.join(', ')} ${mName} ${y}`);
  }
  return `${parts.join(' · ')} (${clean.length} hari efektif)`;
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
  if (sanitizeText(input.name, FIELD_LIMITS.nameMax).length < FIELD_LIMITS.nameMin) {
    return `Nama Posko minimal ${FIELD_LIMITS.nameMin} karakter.`;
  }
  if (sanitizeText(input.corridor, FIELD_LIMITS.corridorMax).length < FIELD_LIMITS.corridorMin) {
    return 'Koridor/Jalur pengamanan wajib diisi.';
  }
  if (input.commanderName.trim().length > FIELD_LIMITS.nameMax) {
    return `Nama Koordinator Posko maksimal ${FIELD_LIMITS.nameMax} karakter.`;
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
  officerRoles?: OfficerTaskRole[];
  isBko?: boolean;
  externalInstitution?: string;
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
  const roles = getAssignmentRoles({
    officerRole: input.officerRole,
    officerRoles: input.officerRoles,
  });
  if (roles.length === 0) {
    return 'Minimal 1 tugas dalam kegiatan harus dipilih.';
  }
  if (roles.length > 8) {
    return 'Maksimal 8 tugas dalam kegiatan per penugasan.';
  }
  if (input.isBko || roles.includes('Petugas BKO')) {
    if (sanitizeText(input.externalInstitution || '', FIELD_LIMITS.institutionMax).length < 2) {
      return 'Asal instansi wajib diisi untuk Petugas BKO.';
    }
  }
  return null;
}

export function validateOrgOfficialPayload(input: {
  id: string;
  name: string;
  jabatan: string;
  unit: string;
  atasanLangsung: string;
  nip?: string;
}): string | null {
  if (!isValidSafeId(input.id)) {
    return 'ID jabatan struktural tidak valid.';
  }
  if (input.name.trim().length > 120) {
    return 'Nama pejabat maksimal 120 karakter.';
  }
  if (sanitizeText(input.jabatan, 120).length < 2) {
    return 'Nama jabatan minimal 2 karakter.';
  }
  if (sanitizeText(input.unit, 120).length < 2) {
    return 'Unit / Bidang wajib diisi.';
  }
  if (sanitizeText(input.atasanLangsung, 120).length < 2) {
    return 'Atasan langsung wajib diisi.';
  }
  if ((input.nip || '').trim().length > FIELD_LIMITS.nrpMax) {
    return `NIP maksimal ${FIELD_LIMITS.nrpMax} karakter.`;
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
    validationMode?: AttendanceValidationMode;
    patrolCorridorName?: string;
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

  // Clean 4-item Geotag Stamp Bar: Nama Kegiatan, Pos/Patroli, Jam, Lokasi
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

  const isPatrolMode = meta.validationMode === 'patrol_corridor';
  const isMobileMode = meta.validationMode === 'mobile_banten';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(
    fitCanvasText(
      ctx,
      isPatrolMode
        ? `Patroli  : ${meta.patrolCorridorName || meta.poskoName}`
        : isMobileMode
          ? `Mobile   : ${meta.patrolCorridorName || meta.poskoName}`
          : `Pos      : ${meta.poskoName}`,
      maxTextWidth
    ),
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
  ctx.fillStyle = isPatrolMode || isMobileMode || inRadius ? '#4ade80' : '#fbbf24';
  ctx.font = '11px monospace';
  ctx.fillText(
    fitCanvasText(
      ctx,
      isPatrolMode
        ? `Lokasi   : ${meta.lat.toFixed(6)}, ${meta.lng.toFixed(6)} (±${Math.round(meta.accuracyMeters)}m) · Patroli Koridor`
        : isMobileMode
          ? `Lokasi   : ${meta.lat.toFixed(6)}, ${meta.lng.toFixed(6)} (±${Math.round(meta.accuracyMeters)}m) · Mobile / Bergerak`
          : `Lokasi   : ${meta.lat.toFixed(6)}, ${meta.lng.toFixed(6)} (±${Math.round(meta.accuracyMeters)}m) · ${meta.distanceMeters}m/${meta.radiusMeters}m`,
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
    'Tugas Saat Absen',
    'Jabatan / Golongan',
    'NIP / NI PPPK / No. Pegawai',
    'Jenis ID (PNS/PPPK)',
    'Bidang / Unsur Dishub',
    'Shift',
    'Status Tugas',
    'Latitude',
    'Longitude',
    'Akurasi (m)',
    'Sumber Geotag',
    'Jarak dari Posko (m)',
    'Pergerakan Awal-Akhir (m)',
    'Validasi Lokasi',
    'Koridor Patroli / Area',
    'Waktu Foto Geotag',
    'Catatan Lapangan',
    'Pembaruan Terakhir',
  ];

  const rows = attendances.map((a) => {
    const updated = a.updatedAt?.toDate ? a.updatedAt.toDate().toLocaleString('id-ID') : '-';
    const idMeta = inspectOfficialEmployeeId(a.nrp || '');
    const normalizedIdDisplay = idMeta.normalizedId || (a.nrp || '').trim() || '-';
    const idKindLabel = idMeta.digitLength > 0 ? idMeta.idKind : '-';
    const sourceLabel =
      a.coordSource === 'gps_camera'
        ? 'Kamera Geotag GPS'
        : a.coordSource === 'gps'
          ? 'GPS Perangkat'
          : 'Pin Peta Manual';
    const validationLabel =
      a.validationMode === 'patrol_corridor'
        ? 'Patroli Koridor'
        : a.validationMode === 'mobile_banten'
          ? 'Absensi Mobile / Bergerak'
          : a.geofenceValid
            ? 'Sesuai Radius'
            : 'Di Luar Radius';

    return [
      a.checkInDate,
      a.poskoName,
      a.officerName,
      a.attendanceTaskRole || '-',
      a.pangkat || '-',
      normalizedIdDisplay,
      idKindLabel,
      a.kesatuan,
      a.shift,
      a.dutyStatus,
      a.lat.toFixed(6),
      a.lng.toFixed(6),
      Math.round(a.accuracyMeters),
      sourceLabel,
      Math.round(a.distanceFromPoskoMeters),
      typeof a.distanceMovedMeters === 'number' ? Math.round(a.distanceMovedMeters) : 0,
      validationLabel,
      a.patrolCorridorName || '-',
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
  chatCategory?: ChatCategory;
  poskoId: string;
  poskoCode: string;
  poskoName: string;
  message: string;
  senderName: string;
  recipientUid?: string;
  recipientName?: string;
  attachmentName?: string;
  attachmentSize?: number;
  attachmentDataUrl?: string;
  driveFileUrl?: string;
  replyToId?: string;
  reportLat?: number;
  reportLng?: number;
  corridorName?: string;
}): string | null {
  if (!isValidSafeId(input.id) || !isValidSafeId(input.operationId)) {
    return 'Referensi pesan atau operasi tidak valid.';
  }
  if (input.chatCategory === 'pribadi') {
    if (!input.recipientUid || !isValidSafeId(input.recipientUid, FIELD_LIMITS.uidMax)) {
      return 'Pilih kontak tujuan untuk Chat Pribadi.';
    }
    if (sanitizeText(input.recipientName || '', FIELD_LIMITS.nameMax).length < FIELD_LIMITS.nameMin) {
      return 'Nama penerima tidak valid.';
    }
  } else if (!isValidSafeId(input.poskoId)) {
    return 'Referensi pos atau operasi tidak valid.';
  }
  if (input.chatCategory !== 'pribadi') {
    if (sanitizeText(input.poskoCode, FIELD_LIMITS.codeMax).length < FIELD_LIMITS.codeMin) {
      return 'Kode pos tidak valid.';
    }
    if (sanitizeText(input.poskoName, FIELD_LIMITS.nameMax).length < FIELD_LIMITS.nameMin) {
      return 'Nama pos tidak valid.';
    }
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
  if (
    input.reportLat !== undefined &&
    (!Number.isFinite(input.reportLat) || input.reportLat < -90 || input.reportLat > 90)
  ) {
    return 'Koordinat lintang laporan tidak valid.';
  }
  if (
    input.reportLng !== undefined &&
    (!Number.isFinite(input.reportLng) || input.reportLng < -180 || input.reportLng > 180)
  ) {
    return 'Koordinat bujur laporan tidak valid.';
  }
  if (input.corridorName && input.corridorName.trim().length > FIELD_LIMITS.corridorMax) {
    return `Nama koridor laporan maksimal ${FIELD_LIMITS.corridorMax} karakter.`;
  }
  return null;
}

export interface PoskoInlineUpdatePayload {
  name: string;
  corridor: string;
  commanderName: string;
  lat: number;
  lng: number;
}

export function parseStrictDecimalCoord(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.includes(',')) return null;
  if (!/^[+-]?\d+(?:\.\d+)?$/.test(trimmed)) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

export function parseCoordPairPaste(raw: string): {lat: string; lng: string} | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const commaMatch = trimmed.match(/^\s*([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)\s*$/);
  if (commaMatch) {
    return {lat: commaMatch[1], lng: commaMatch[2]};
  }
  const spaceMatch = trimmed.match(/^\s*([+-]?\d+(?:\.\d+)?)\s+([+-]?\d+(?:\.\d+)?)\s*$/);
  if (spaceMatch) {
    return {lat: spaceMatch[1], lng: spaceMatch[2]};
  }
  return null;
}

export function getBantenBoundsWarning(latText: string, lngText: string): string | null {
  const lat = parseStrictDecimalCoord(latText);
  const lng = parseStrictDecimalCoord(lngText);
  if (lat === null || lng === null) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  if (!isWithinBantenBounds(lat, lng)) {
    return 'Peringatan: koordinat di luar batas Provinsi Banten (-7.15..-5.85, 105.05..106.8). Tetap bisa disimpan.';
  }
  return null;
}

export function validatePoskoInlineEdit(input: {
  name: string;
  corridor: string;
  commanderName: string;
  latText: string;
  lngText: string;
}): {
  error: string | null;
  warning: string | null;
  parsed?: PoskoInlineUpdatePayload;
} {
  const trimmedName = input.name.trim();
  if (trimmedName.length < FIELD_LIMITS.nameMin || trimmedName.length > FIELD_LIMITS.nameMax) {
    return {
      error: `Nama pos wajib ${FIELD_LIMITS.nameMin}–${FIELD_LIMITS.nameMax} karakter.`,
      warning: null,
    };
  }

  const trimmedCorridor = input.corridor.trim();
  if (
    trimmedCorridor.length < FIELD_LIMITS.corridorMin ||
    trimmedCorridor.length > FIELD_LIMITS.corridorMax
  ) {
    return {
      error: `Ruas / Simpul wajib ${FIELD_LIMITS.corridorMin}–${FIELD_LIMITS.corridorMax} karakter.`,
      warning: null,
    };
  }

  const trimmedCommander = input.commanderName.trim();
  if (trimmedCommander.length > FIELD_LIMITS.nameMax) {
    return {
      error: `Koordinator maksimal ${FIELD_LIMITS.nameMax} karakter.`,
      warning: null,
    };
  }

  const lat = parseStrictDecimalCoord(input.latText);
  if (lat === null) {
    return {
      error: 'Lintang (lat) harus berupa angka desimal dengan tanda titik (misal: -5.930722).',
      warning: null,
    };
  }
  if (lat < -90 || lat > 90) {
    return {
      error: 'Lintang (lat) harus di antara -90 sampai 90.',
      warning: null,
    };
  }

  const lng = parseStrictDecimalCoord(input.lngText);
  if (lng === null) {
    return {
      error: 'Bujur (lng) harus berupa angka desimal dengan tanda titik (misal: 105.995660).',
      warning: null,
    };
  }
  if (lng < -180 || lng > 180) {
    return {
      error: 'Bujur (lng) harus di antara -180 sampai 180.',
      warning: null,
    };
  }

  const fixedLat = clampLat(lat);
  const fixedLng = clampLng(lng);
  const warning = isWithinBantenBounds(fixedLat, fixedLng)
    ? null
    : 'Peringatan: koordinat di luar batas Provinsi Banten (-7.15..-5.85, 105.05..106.8). Tetap bisa disimpan.';

  return {
    error: null,
    warning,
    parsed: {
      name: trimmedName,
      corridor: trimmedCorridor,
      commanderName: trimmedCommander,
      lat: fixedLat,
      lng: fixedLng,
    },
  };
}

export function formatFirestoreFriendlyError(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  let extracted = raw;
  let emailVerifiedFlag: boolean | null = null;
  try {
    const parsed = JSON.parse(raw) as {
      error?: string;
      authInfo?: {emailVerified?: boolean | null};
    };
    if (parsed?.error) extracted = parsed.error;
    if (typeof parsed?.authInfo?.emailVerified === 'boolean') {
      emailVerifiedFlag = parsed.authInfo.emailVerified;
    }
  } catch {
    // Plain message
  }
  const lower = extracted.toLowerCase();
  if (lower.includes('permission-denied') || lower.includes('missing or insufficient permissions')) {
    if (emailVerifiedFlag === false) {
      return 'Email akun Google Anda belum terverifikasi. Keluar lalu masuk kembali menggunakan akun Google yang aktif.';
    }
    return 'Izin penyimpanan ditolak oleh sistem keamanan database. Kemungkinan penyebab: status akun dinonaktifkan, masa tugas BKO sudah berakhir, data posko/shift tidak sesuai, atau sesi login perlu diperbarui. Coba muat ulang aplikasi atau hubungi Admin Posko.';
  }
  if (lower.includes('network') || lower.includes('offline') || lower.includes('unavailable')) {
    return 'Koneksi ke server terganggu. Periksa jaringan internet lalu coba simpan kembali.';
  }
  if (lower.includes('resource-exhausted') || lower.includes('quota')) {
    return 'Kuota harian Firestore tercapai. Silakan coba lagi nanti.';
  }
  return extracted || fallback;
}

export function extractTimestampMs(input: unknown): number | null {
  if (input === null || input === undefined) return null;
  if (typeof input === 'number') {
    return Number.isFinite(input) && input > 0 ? input : null;
  }
  if (input instanceof Date) {
    const ms = input.getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) return null;
    const parsed = Date.parse(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  }
  if (typeof input === 'object') {
    const maybe = input as {toMillis?: () => number; toDate?: () => Date; seconds?: number};
    if (typeof maybe.toMillis === 'function') {
      const ms = maybe.toMillis();
      return Number.isFinite(ms) ? ms : null;
    }
    if (typeof maybe.toDate === 'function') {
      const dt = maybe.toDate();
      const ms = dt?.getTime?.();
      return typeof ms === 'number' && Number.isFinite(ms) ? ms : null;
    }
    if (typeof maybe.seconds === 'number' && Number.isFinite(maybe.seconds)) {
      return Math.round(maybe.seconds * 1000);
    }
  }
  return null;
}

export function formatRelativeTimeId(input: unknown, nowMs: number = Date.now()): string {
  const tsMs = extractTimestampMs(input);
  if (tsMs === null) return 'baru saja';
  const diffSec = Math.max(0, Math.floor((nowMs - tsMs) / 1000));
  if (diffSec < 45) return 'baru saja';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 1) return '1 mnt lalu';
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} jam lalu`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays} hr lalu`;
  return new Date(tsMs).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
  });
}

function formatLocalDateYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseShiftTimeWindow(
  raw?: string | null
): {start: string; end: string} | null {
  if (!raw || typeof raw !== 'string') return null;
  const match = raw.match(
    /(\d{1,2})[.:](\d{2})\s*(?:-|–|—|s\.?d\.?|sd|to)\s*(\d{1,2})[.:](\d{2})/i
  );
  if (!match) return null;
  const start = `${String(Number(match[1])).padStart(2, '0')}:${match[2]}`;
  const end = `${String(Number(match[3])).padStart(2, '0')}:${match[4]}`;
  if (!isValidTimeHHMM(start) || !isValidTimeHHMM(end)) return null;
  return {start, end};
}

export function resolveEffectiveShiftConfig(
  shiftConfig?: Partial<ShiftScheduleConfig> | null,
  operation?: Pick<Operation, 'shift1Time' | 'shift2Time'> | null
): ShiftScheduleConfig {
  const opS1 = parseShiftTimeWindow(operation?.shift1Time);
  const opS2 = parseShiftTimeWindow(operation?.shift2Time);

  const hasCustomConfig = Boolean(
    shiftConfig &&
      ((shiftConfig.shift1Start && isValidTimeHHMM(shiftConfig.shift1Start)) ||
        (shiftConfig.shift2Start && isValidTimeHHMM(shiftConfig.shift2Start)))
  );

  const shift1Name =
    sanitizeText(
      shiftConfig?.shift1Name ||
        (opS1 && !hasCustomConfig ? 'Shift I' : DEFAULT_SHIFT_CONFIG.shift1Name),
      26
    ) || DEFAULT_SHIFT_CONFIG.shift1Name;
  const shift1Start =
    shiftConfig?.shift1Start && isValidTimeHHMM(shiftConfig.shift1Start)
      ? shiftConfig.shift1Start
      : opS1?.start || DEFAULT_SHIFT_CONFIG.shift1Start;
  const shift1End =
    shiftConfig?.shift1End && isValidTimeHHMM(shiftConfig.shift1End)
      ? shiftConfig.shift1End
      : opS1?.end || DEFAULT_SHIFT_CONFIG.shift1End;

  const shift2Name =
    sanitizeText(
      shiftConfig?.shift2Name ||
        (opS2 && !hasCustomConfig ? 'Shift II' : DEFAULT_SHIFT_CONFIG.shift2Name),
      26
    ) || DEFAULT_SHIFT_CONFIG.shift2Name;
  const shift2Start =
    shiftConfig?.shift2Start && isValidTimeHHMM(shiftConfig.shift2Start)
      ? shiftConfig.shift2Start
      : opS2?.start || DEFAULT_SHIFT_CONFIG.shift2Start;
  const shift2End =
    shiftConfig?.shift2End && isValidTimeHHMM(shiftConfig.shift2End)
      ? shiftConfig.shift2End
      : opS2?.end || DEFAULT_SHIFT_CONFIG.shift2End;

  return {
    id: shiftConfig?.id || 'global',
    shift1Name,
    shift1Start,
    shift1End,
    shift2Name,
    shift2Start,
    shift2End,
    updatedByUid: shiftConfig?.updatedByUid || '',
  };
}

export function parseAssignmentShiftIndices(
  shiftLabel?: string | null,
  config?: Partial<ShiftScheduleConfig> | null
): Set<1 | 2> {
  const out = new Set<1 | 2>();
  const raw = (shiftLabel || '').trim();
  if (!raw) return out;
  const lower = raw.toLowerCase();

  if (
    lower.includes('keduanya') ||
    lower.includes('semua shift') ||
    lower.includes('all shift') ||
    /\bshift\s*(?:i\s*[&/,+]\s*ii|1\s*[&/,+]\s*2)\b/i.test(raw) ||
    /\b(?:i\s*[&/,+]\s*ii|1\s*[&/,+]\s*2)\b/i.test(raw)
  ) {
    out.add(1);
    out.add(2);
    return out;
  }

  const s1NameLower = (config?.shift1Name || '').trim().toLowerCase();
  const s2NameLower = (config?.shift2Name || '').trim().toLowerCase();
  const matchesShiftNameExact = (nameLower: string): boolean => {
    if (!nameLower || nameLower === 'shift') return false;
    const escaped = nameLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i').test(lower);
  };

  if (
    /\bshift\s*(?:ii|2)\b/i.test(raw) ||
    /^\s*(?:ii|2)(?:\b|\s|\()/i.test(raw) ||
    /&\s*(?:ii|2)\b/i.test(raw) ||
    /\bmalam\b/i.test(raw) ||
    matchesShiftNameExact(s2NameLower)
  ) {
    out.add(2);
  }

  if (
    /\bshift\s*(?:i|1)\b/i.test(raw) ||
    /^\s*(?:i|1)(?:\b|\s|\()/i.test(raw) ||
    /\bpagi\b|\bsiang\b/i.test(raw) ||
    matchesShiftNameExact(s1NameLower)
  ) {
    out.add(1);
  }

  if (out.size === 0) {
    const win = parseShiftTimeWindow(raw);
    if (win) {
      const s1Start =
        config?.shift1Start && isValidTimeHHMM(config.shift1Start)
          ? config.shift1Start
          : DEFAULT_SHIFT_CONFIG.shift1Start;
      const s2Start =
        config?.shift2Start && isValidTimeHHMM(config.shift2Start)
          ? config.shift2Start
          : DEFAULT_SHIFT_CONFIG.shift2Start;
      if (win.start === s2Start) out.add(2);
      else if (win.start === s1Start) out.add(1);
      else {
        const startMin = timeToMinutes(win.start);
        if (startMin >= 17 * 60 || startMin < 4 * 60) out.add(2);
        else out.add(1);
      }
    }
  }

  return out;
}

export function formatShortShiftLabel(shiftLabel?: string | null): string {
  const raw = (shiftLabel || '').trim();
  if (!raw) return 'Shift';
  const indices = parseAssignmentShiftIndices(raw);
  if (indices.has(1) && indices.has(2)) return 'Shift I & II';
  if (/\bshift\s*ii\b/i.test(raw)) return 'Shift II';
  if (/\bshift\s*2\b/i.test(raw)) return 'Shift 2';
  if (/\bshift\s*i\b/i.test(raw)) return 'Shift I';
  if (/\bshift\s*1\b/i.test(raw)) return 'Shift 1';
  if (indices.has(2)) return 'Shift II';
  if (indices.has(1)) return 'Shift I';
  return raw.split('(')[0].trim() || 'Shift';
}

export interface ActiveScheduleDateAndShift {
  operationalDate: string;
  calendarToday: string;
  calendarYesterday: string;
  activeShift: ActiveShiftStatusSummary;
  effectiveShiftConfig: ShiftScheduleConfig;
  operationEffectiveDates: string[];
  isOvernightPostMidnightTail: boolean;
}

export function getActiveScheduleDateAndShift(params: {
  operation?: Pick<Operation, 'startDate' | 'endDate' | 'effectiveDates' | 'shift1Time' | 'shift2Time'> | null;
  shiftConfig?: Partial<ShiftScheduleConfig> | null;
  now?: Date;
}): ActiveScheduleDateAndShift {
  const now = params.now ?? new Date();
  const calendarToday = formatLocalDateYmd(now);
  const yesterdayDateObj = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const calendarYesterday = formatLocalDateYmd(yesterdayDateObj);

  const effectiveShiftConfig = resolveEffectiveShiftConfig(params.shiftConfig, params.operation);
  const activeShift = getActiveShiftStatusSummary(effectiveShiftConfig, now);
  const s2StartMin = timeToMinutes(effectiveShiftConfig.shift2Start);
  const s2EndMin = timeToMinutes(effectiveShiftConfig.shift2End);
  const nowMin = now.getHours() * 60 + now.getMinutes();

  const isOvernightPostMidnightTail =
    activeShift.activeShiftIndex === 2 && s2StartMin > s2EndMin && nowMin < s2EndMin;
  const operationEffectiveDates = getOperationEffectiveDates(params.operation);

  let operationalDate = calendarToday;
  if (isOvernightPostMidnightTail && operationEffectiveDates.length > 0) {
    if (operationEffectiveDates.includes(calendarYesterday)) {
      operationalDate = calendarYesterday;
    } else {
      operationalDate = calendarToday;
    }
  }

  return {
    operationalDate,
    calendarToday,
    calendarYesterday,
    activeShift,
    effectiveShiftConfig,
    operationEffectiveDates,
    isOvernightPostMidnightTail,
  };
}

export function isAssignmentScheduledOnDate(
  assignment: Pick<PoskoAssignment, 'isActive' | 'assignedDates'>,
  dateYmd: string
): boolean {
  if (assignment.isActive === false) return false;
  if (!Array.isArray(assignment.assignedDates) || assignment.assignedDates.length === 0) {
    return true;
  }
  const target = (dateYmd || '').trim();
  if (!target) return true;
  return assignment.assignedDates.some((d) => typeof d === 'string' && d.trim() === target);
}

export function getAssignmentDateRangeLabel(
  assignedDates?: string[] | null,
  referenceDate?: string
): string {
  const clean = normalizeEffectiveDatesList(assignedDates);
  if (clean.length === 0) return 'Semua tanggal';
  if (clean.length === 1) {
    const label = formatShortIndoDateLabel(clean[0]);
    if (referenceDate && clean[0] > referenceDate) return `Mulai ${label}`;
    return label;
  }
  const first = clean[0];
  const last = clean[clean.length - 1];
  const fullSpan = buildDateRangeList(first, last, 62);
  const firstLabel = formatShortIndoDateLabel(first);
  const lastLabel = formatShortIndoDateLabel(last);
  const core =
    fullSpan.length === clean.length
      ? `${firstLabel} – ${lastLabel}`
      : `${firstLabel} – ${lastLabel} (${clean.length} hr)`;
  if (referenceDate && first > referenceDate) {
    return `Mulai ${firstLabel} (${core})`;
  }
  return core;
}

export function sortAssignmentsBySchedule<
  T extends Pick<PoskoAssignment, 'assignedDates' | 'shift' | 'officerName'>
>(items: T[], shiftConfig?: Partial<ShiftScheduleConfig> | null): T[] {
  return [...items].sort((a, b) => {
    const aDates = normalizeEffectiveDatesList(a.assignedDates);
    const bDates = normalizeEffectiveDatesList(b.assignedDates);
    const aStart = aDates[0] || '';
    const bStart = bDates[0] || '';
    if (aStart !== bStart) {
      if (!aStart) return -1;
      if (!bStart) return 1;
      return aStart.localeCompare(bStart);
    }
    const aShift = parseAssignmentShiftIndices(a.shift, shiftConfig);
    const bShift = parseAssignmentShiftIndices(b.shift, shiftConfig);
    const aRank = aShift.has(1) ? 1 : aShift.has(2) ? 2 : 3;
    const bRank = bShift.has(1) ? 1 : bShift.has(2) ? 2 : 3;
    if (aRank !== bRank) return aRank - bRank;
    return (a.officerName || '').localeCompare(b.officerName || '', 'id');
  });
}

export interface OfficerCrossPosConflict {
  otherPoskoId: string;
  otherPoskoName: string;
  overlapDates: string[];
  allDatesOverlap: boolean;
}

function buildOfficerIdentityKey(
  assignment: Pick<PoskoAssignment, 'nip' | 'officerName'>
): string {
  const normDigits = normalizeOfficialIdDigits(assignment.nip || '');
  if (isFullOfficialIdLength(normDigits)) return `id:${normDigits}`;
  const baseName = normalizePersonNameBase(assignment.officerName || '');
  if (baseName) return `name:${baseName}`;
  return `raw:${(assignment.officerName || '').trim().toLowerCase()}`;
}

export function findOfficerCrossPosDateConflicts(
  assignments: PoskoAssignment[],
  operationEffectiveDates?: string[]
): Map<string, OfficerCrossPosConflict[]> {
  const result = new Map<string, OfficerCrossPosConflict[]>();
  const active = assignments.filter((a) => a && a.isActive !== false && a.poskoId);
  const byOfficer = new Map<string, PoskoAssignment[]>();
  for (const a of active) {
    const key = buildOfficerIdentityKey(a);
    if (!key || key === 'raw:') continue;
    const list = byOfficer.get(key) || [];
    list.push(a);
    byOfficer.set(key, list);
  }

  const fallbackDates = normalizeEffectiveDatesList(operationEffectiveDates);

  for (const group of byOfficer.values()) {
    if (group.length < 2) continue;
    const distinctPoskos = new Set(group.map((g) => g.poskoId));
    if (distinctPoskos.size < 2) continue;

    for (let i = 0; i < group.length; i++) {
      const a = group[i];
      const aExplicit = normalizeEffectiveDatesList(a.assignedDates);
      const aDates = aExplicit.length > 0 ? aExplicit : fallbackDates;
      const aDateSet = new Set(aDates);
      const aNip = normalizeOfficialIdDigits(a.nip || '');
      const conflictsByPos = new Map<string, OfficerCrossPosConflict>();

      for (let j = 0; j < group.length; j++) {
        if (i === j) continue;
        const b = group[j];
        if (b.poskoId === a.poskoId) continue;
        const bNip = normalizeOfficialIdDigits(b.nip || '');
        if (isFullOfficialIdLength(aNip) && isFullOfficialIdLength(bNip) && aNip !== bNip) {
          continue;
        }
        const bExplicit = normalizeEffectiveDatesList(b.assignedDates);
        const bDates = bExplicit.length > 0 ? bExplicit : fallbackDates;

        let overlapDates: string[] = [];
        let allDatesOverlap = false;
        if (aDates.length === 0 || bDates.length === 0) {
          // Minimal salah satu belum dibatasi tanggal -> berpotensi bentrok seluruh periode
          allDatesOverlap = true;
        } else {
          overlapDates = bDates.filter((d) => aDateSet.has(d));
          if (overlapDates.length === 0) continue;
        }

        const existing = conflictsByPos.get(b.poskoId);
        if (existing) {
          const mergedSet = new Set([...existing.overlapDates, ...overlapDates]);
          existing.overlapDates = Array.from(mergedSet).sort();
          existing.allDatesOverlap = existing.allDatesOverlap || allDatesOverlap;
        } else {
          conflictsByPos.set(b.poskoId, {
            otherPoskoId: b.poskoId,
            otherPoskoName: b.poskoName || b.poskoId,
            overlapDates: Array.from(new Set(overlapDates)).sort(),
            allDatesOverlap,
          });
        }
      }

      if (conflictsByPos.size > 0) {
        result.set(a.id, Array.from(conflictsByPos.values()));
      }
    }
  }

  return result;
}

export function doesAssignmentMatchActiveSchedule(
  assignment: PoskoAssignment,
  schedule: ActiveScheduleDateAndShift
): boolean {
  if (assignment.isActive === false) return false;

  if (
    schedule.operationEffectiveDates.length > 0 &&
    !schedule.operationEffectiveDates.includes(schedule.operationalDate)
  ) {
    return false;
  }

  if (!isAssignmentScheduledOnDate(assignment, schedule.operationalDate)) {
    return false;
  }

  const shiftIndices = parseAssignmentShiftIndices(
    assignment.shift,
    schedule.effectiveShiftConfig
  );
  if (shiftIndices.size > 0) {
    return shiftIndices.has(schedule.activeShift.activeShiftIndex);
  }
  return assignment.shift.trim().length === 0;
}

export function getPoskoScheduledAssignmentsForNow(params: {
  poskoId: string;
  assignments: PoskoAssignment[];
  operation?: Operation | null;
  shiftConfig?: Partial<ShiftScheduleConfig> | null;
  now?: Date;
}): PoskoAssignment[] {
  const schedule = getActiveScheduleDateAndShift({
    operation: params.operation,
    shiftConfig: params.shiftConfig,
    now: params.now,
  });

  const matched = params.assignments.filter(
    (a) => a.poskoId === params.poskoId && doesAssignmentMatchActiveSchedule(a, schedule)
  );

  const deduped: PoskoAssignment[] = [];
  const seenKeys = new Set<string>();
  for (const item of matched) {
    const normDigits = normalizeOfficialIdDigits(item.nip || '');
    const key =
      normDigits.length >= 6
        ? `id:${normDigits}`
        : `name:${normalizePersonNameBase(item.officerName) || item.officerName.trim().toLowerCase()}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    deduped.push(item);
  }

  return deduped;
}

export function isPoskoActiveForSptSchedule(params: {
  posko: Posko;
  operation?: Operation | null;
  operations?: Operation[];
  assignments?: PoskoAssignment[];
  shiftConfig?: Partial<ShiftScheduleConfig> | null;
  now?: Date;
}): boolean {
  const {posko} = params;
  if (posko.isActive === false) return false;

  const op =
    (params.operation && params.operation.id === posko.operationId
      ? params.operation
      : undefined) ||
    params.operations?.find((o) => o.id === posko.operationId) ||
    params.operation ||
    null;

  if (!op || op.status !== 'active') return false;

  const schedule = getActiveScheduleDateAndShift({
    operation: op,
    shiftConfig: params.shiftConfig,
    now: params.now,
  });

  if (
    schedule.operationEffectiveDates.length === 0 ||
    !schedule.operationEffectiveDates.includes(schedule.operationalDate)
  ) {
    return false;
  }

  // Untuk Pos Pam / Pos Yan / Pos Terpadu / POS PJL yang sudah memiliki penugasan SPT bertanggal,
  // tampilkan hanya bila ada minimal 1 petugas yang jadwal tanggalnya mencakup tanggal operasional aktif.
  if (Array.isArray(params.assignments) && !isPassengerLocationType(posko.type)) {
    const poskoActiveAssignments = params.assignments.filter(
      (a) => a.poskoId === posko.id && a.isActive !== false
    );
    if (poskoActiveAssignments.length > 0) {
      const hasAnyOnDate = poskoActiveAssignments.some((a) =>
        isAssignmentScheduledOnDate(a, schedule.operationalDate)
      );
      if (!hasAnyOnDate) return false;
    }
  }

  return true;
}

export function filterPoskosActiveForSptSchedule(params: {
  poskos: Posko[];
  operation?: Operation | null;
  operations?: Operation[];
  assignments?: PoskoAssignment[];
  shiftConfig?: Partial<ShiftScheduleConfig> | null;
  now?: Date;
}): Posko[] {
  return params.poskos.filter((posko) =>
    isPoskoActiveForSptSchedule({
      posko,
      operation: params.operation,
      operations: params.operations,
      assignments: params.assignments,
      shiftConfig: params.shiftConfig,
      now: params.now,
    })
  );
}

export function getPoskoAttendancesForActiveShift(params: {
  poskoId: string;
  attendances: Attendance[];
  operation?: Operation | null;
  shiftConfig?: Partial<ShiftScheduleConfig> | null;
  now?: Date;
}): Attendance[] {
  const schedule = getActiveScheduleDateAndShift({
    operation: params.operation,
    shiftConfig: params.shiftConfig,
    now: params.now,
  });

  const validDates = new Set<string>([schedule.calendarToday, schedule.operationalDate]);

  return params.attendances.filter((att) => {
    if (att.poskoId !== params.poskoId) return false;
    if (!validDates.has(att.checkInDate)) return false;
    if (!isActivePresenceStatus(att.dutyStatus)) return false;
    const shiftIndices = parseAssignmentShiftIndices(att.shift, schedule.effectiveShiftConfig);
    if (shiftIndices.size > 0) {
      return shiftIndices.has(schedule.activeShift.activeShiftIndex);
    }
    return true;
  });
}

export function hasPoskoAttendanceForActiveShift(params: {
  poskoId: string;
  attendances: Attendance[];
  operation?: Operation | null;
  shiftConfig?: Partial<ShiftScheduleConfig> | null;
  now?: Date;
}): boolean {
  return getPoskoAttendancesForActiveShift(params).length > 0;
}

export function getOfficerAttendanceForActiveShift(params: {
  poskoId: string;
  officerName: string;
  officerNip?: string | null;
  attendances: Attendance[];
  operation?: Operation | null;
  shiftConfig?: Partial<ShiftScheduleConfig> | null;
  now?: Date;
}): Attendance | undefined {
  const activeAtts = getPoskoAttendancesForActiveShift(params);
  const normName = params.officerName.trim().toLowerCase();
  const normBaseName = normalizePersonNameBase(params.officerName);
  const normNip = normalizeOfficialIdDigits(params.officerNip || '');

  return activeAtts.find((att) => {
    if (
      normNip &&
      att.nrp &&
      isMatchingNormalizedOfficialId({
        idA: att.nrp,
        nameA: att.officerName,
        idB: normNip,
        nameB: params.officerName,
        allowShortExactId: true,
      })
    ) {
      return true;
    }
    if (normName && att.officerName.trim().toLowerCase() === normName) {
      return true;
    }
    if (normBaseName && normalizePersonNameBase(att.officerName) === normBaseName) {
      return true;
    }
    return false;
  });
}

export function filterAttendancesForActiveSchedule(params: {
  attendances: Attendance[];
  visiblePoskoIds?: Set<string> | null;
  operation?: Operation | null;
  shiftConfig?: Partial<ShiftScheduleConfig> | null;
  now?: Date;
}): Attendance[] {
  const schedule = getActiveScheduleDateAndShift({
    operation: params.operation,
    shiftConfig: params.shiftConfig,
    now: params.now,
  });
  const validDates = new Set<string>([schedule.calendarToday, schedule.operationalDate]);

  return params.attendances.filter((att) => {
    if (!validDates.has(att.checkInDate)) return false;
    if (att.dutyStatus === 'Selesai Tugas') return false;
    if (
      params.visiblePoskoIds &&
      att.validationMode !== 'mobile_banten' &&
      !params.visiblePoskoIds.has(att.poskoId)
    ) {
      return false;
    }
    const shiftIndices = parseAssignmentShiftIndices(att.shift, schedule.effectiveShiftConfig);
    if (shiftIndices.size > 0) {
      return shiftIndices.has(schedule.activeShift.activeShiftIndex);
    }
    return true;
  });
}


