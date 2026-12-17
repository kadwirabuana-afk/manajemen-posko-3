import {
  doc,
  serverTimestamp,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import {
  DISHUB_BANTEN_EMPLOYEES,
  getDeterministicBaseEmployeeId,
  inspectOfficialEmployeeId,
  isFullOfficialIdLength,
  mergeDishubEmployees,
  normalizeOfficialIdDigits,
  normalizePersonNameBase,
  type DishubEmployeeRecord,
  type EmploymentIdKind,
} from '../lib/employeeDirectory';
import {FIELD_LIMITS, generateSafeId, sanitizeText} from '../lib/validation';
import type {
  ActivityTaskRole,
  CustomDishubEmployee,
  HolidayType,
  HubCategory,
  OfficerTaskRole,
  OperationStatus,
  OrgOfficial,
  OrgUnitCode,
  Posko,
  PoskoAssignment,
  PoskoType,
  UserBadge,
} from '../types/posko';

export interface EmployeeMaster {
  id: string;
  sourceBaseId?: string;
  fullName: string;
  nipOrNiPppk: string;
  idKind?: EmploymentIdKind;
  idNeedsValidation?: boolean;
  rankOrGroup?: string;
  positionTitle?: string;
  unit?: string;
  unitCode?: OrgUnitCode;
  agency: string;
  officialId?: string;
  isExternalBko?: boolean;
  isCustom?: boolean;
  isActive: boolean;
}

export interface ActivityPosAssignmentDraft {
  id: string;
  employeeId: string | null;
  officerName: string;
  nip: string;
  agency: string;
  isBko: boolean;
  externalInstitution?: string;
  officerRole: OfficerTaskRole;
  officerRoles: OfficerTaskRole[];
  officialId?: string;
  jabatan?: string;
  unit?: string;
  hubCategory: HubCategory;
  shift: string;
  assignedDates: string[];
  patrolCorridorId?: string;
  patrolCorridorName?: string;
  notes: string;
}

export interface ActivityPosDraft {
  id: string;
  code: string;
  name: string;
  type: PoskoType;
  corridor: string;
  lat: number;
  lng: number;
  radiusMeters: number;
  targetPersonnel: number;
  commanderName: string;
  commanderEmployeeId?: string;
  isActive: boolean;
  needsCoordinatePin?: boolean;
  rawImportedLocation?: string;
  assignments: ActivityPosAssignmentDraft[];
}

export interface CreateFullActivityPayload {
  id: string;
  name: string;
  holidayType: HolidayType;
  skNumber: string;
  startDate: string;
  endDate: string;
  effectiveDates?: string[];
  status: OperationStatus;
  shift1Time: string;
  shift2Time: string;
  posList: ActivityPosDraft[];
}

export const DEFAULT_ACTIVITY_SHIFT_1 = 'Shift I (08.00-20.00 WIB)';
export const DEFAULT_ACTIVITY_SHIFT_2 = 'Shift II (20.00-08.00 WIB)';
export const DEFAULT_ACTIVITY_SHIFT_1_HOURS = '08.00 - 20.00 WIB';
export const DEFAULT_ACTIVITY_SHIFT_2_HOURS = '20.00 - 08.00 WIB';

export function dishubRecordToEmployeeMaster(rec: DishubEmployeeRecord): EmployeeMaster {
  const id =
    rec.employeeId ||
    rec.customId ||
    rec.sourceBaseId ||
    (rec.no > 0 && rec.no <= DISHUB_BANTEN_EMPLOYEES.length
      ? getDeterministicBaseEmployeeId(rec.no)
      : rec.officialId || `emp_no_${rec.no}`);
  const idMeta = inspectOfficialEmployeeId(rec.nip || '');
  return {
    id,
    sourceBaseId: rec.sourceBaseId,
    fullName: rec.name,
    nipOrNiPppk: idMeta.normalizedId || (rec.nip || '').trim(),
    idKind: idMeta.idKind,
    idNeedsValidation: idMeta.needsValidation,
    rankOrGroup: rec.rankOrGroup,
    positionTitle: rec.jabatan,
    unit: rec.unit,
    unitCode: rec.unitCode,
    agency: rec.agency || 'Dinas Perhubungan Provinsi Banten',
    officialId: rec.officialId,
    isExternalBko: false,
    isCustom: Boolean(rec.isCustom),
    isActive: true,
  };
}

export function buildCentralizedEmployeeMasters(
  customEmployees: CustomDishubEmployee[] = [],
  orgOfficials: OrgOfficial[] = []
): EmployeeMaster[] {
  return mergeDishubEmployees(customEmployees, orgOfficials).map(dishubRecordToEmployeeMaster);
}

export interface UpdateEmployeeSyncInput {
  employeeId?: string;
  sourceBaseId?: string;
  previousName?: string;
  previousNip?: string;
  fullName: string;
  nipOrNiPppk: string;
  rankOrGroup?: string;
  positionTitle?: string;
  unit?: string;
  unitCode?: OrgUnitCode | '';
  agency?: string;
  officialId?: string;
}

export interface EmployeeSyncDependencies {
  db: Firestore;
  currentUserUid: string;
  isAdmin: boolean;
  customEmployees: CustomDishubEmployee[];
  orgOfficials: OrgOfficial[];
  poskoAssignments: PoskoAssignment[];
  poskos: Posko[];
  allUsers: UserBadge[];
}

function isSameEmployeeIdentity(params: {
  recordEmployeeId?: string;
  recordName?: string;
  recordNip?: string;
  targetEmployeeId?: string;
  targetSourceBaseId?: string;
  previousName?: string;
  previousNip?: string;
}): boolean {
  const recEmpId = (params.recordEmployeeId || '').trim();
  const targetId = (params.targetEmployeeId || '').trim();
  const targetBaseId = (params.targetSourceBaseId || '').trim();
  if (recEmpId && ((targetId && recEmpId === targetId) || (targetBaseId && recEmpId === targetBaseId))) {
    return true;
  }

  const prevNip = normalizeOfficialIdDigits(params.previousNip || '');
  const recNip = normalizeOfficialIdDigits(params.recordNip || '');
  if (isFullOfficialIdLength(prevNip) && recNip === prevNip) {
    return true;
  }

  const prevBase = normalizePersonNameBase(params.previousName || '');
  const recBase = normalizePersonNameBase(params.recordName || '');
  if (prevBase.length >= 3 && recBase === prevBase) {
    if (
      isFullOfficialIdLength(prevNip) &&
      isFullOfficialIdLength(recNip) &&
      prevNip !== recNip
    ) {
      return false;
    }
    return true;
  }

  return false;
}

/**
 * Updates centralized employee data and propagates changes to:
 * - dishubEmployees (master / override doc)
 * - orgOfficials (+ /private/nip when Admin)
 * - poskoAssignments (officerName, nip, jabatan, unit, employeeId)
 * - poskos.commanderName
 * - users (displayName, nrp, pangkat)
 */
export async function updateEmployeeAndSyncEverywhere(
  deps: EmployeeSyncDependencies,
  input: UpdateEmployeeSyncInput
): Promise<{
  employeeDocId: string;
  syncedOrgOfficials: number;
  syncedAssignments: number;
  syncedPoskos: number;
  syncedUsers: number;
}> {
  if (!deps.isAdmin) {
    throw new Error('Hanya Admin yang dapat memperbarui data pegawai terpusat.');
  }

  const cleanName = sanitizeText(input.fullName, FIELD_LIMITS.nameMax);
  if (cleanName.length < FIELD_LIMITS.nameMin) {
    throw new Error('Nama pegawai minimal 2 karakter.');
  }
  const cleanNip = normalizeOfficialIdDigits(sanitizeText(input.nipOrNiPppk, FIELD_LIMITS.nrpMax));
  const cleanRank = sanitizeText(input.rankOrGroup || '', FIELD_LIMITS.rankMax);
  const cleanPosition = sanitizeText(input.positionTitle || '', FIELD_LIMITS.jabatanMax);
  const cleanUnit = sanitizeText(input.unit || '', FIELD_LIMITS.jabatanMax);
  const cleanAgency = sanitizeText(
    input.agency || 'Dinas Perhubungan Provinsi Banten',
    FIELD_LIMITS.institutionMax
  );
  const cleanUnitCode = input.unitCode || '';

  const prevName = (input.previousName || '').trim() || cleanName;
  const prevNip = (input.previousNip || '').trim();
  const baseSourceId = (input.sourceBaseId || '').trim();

  // Determine target doc ID in dishubEmployees
  const existingOverride = deps.customEmployees.find(
    (c) =>
      (input.employeeId && c.id === input.employeeId) ||
      (baseSourceId && c.sourceBaseId === baseSourceId)
  );
  const employeeDocId = existingOverride?.id || input.employeeId || baseSourceId || generateSafeId('emp');

  type BatchOp = (batch: ReturnType<typeof writeBatch>) => void;
  const ops: BatchOp[] = [];

  // 1. Upsert centralized dishubEmployees record
  const empRef = doc(deps.db, 'dishubEmployees', employeeDocId);
  if (existingOverride) {
    ops.push((batch) =>
      batch.update(empRef, {
        name: cleanName,
        nip: cleanNip,
        ...(baseSourceId ? {sourceBaseId: baseSourceId} : {}),
        rankOrGroup: cleanRank,
        positionTitle: cleanPosition,
        unit: cleanUnit,
        unitCode: cleanUnitCode,
        agency: cleanAgency,
        ...(input.officialId ? {officialId: input.officialId} : {}),
        isActive: true,
        updatedAt: serverTimestamp(),
      })
    );
  } else {
    ops.push((batch) =>
      batch.set(empRef, {
        id: employeeDocId,
        name: cleanName,
        nip: cleanNip,
        ...(baseSourceId ? {sourceBaseId: baseSourceId} : {}),
        rankOrGroup: cleanRank,
        positionTitle: cleanPosition,
        unit: cleanUnit,
        unitCode: cleanUnitCode,
        agency: cleanAgency,
        ...(input.officialId ? {officialId: input.officialId} : {}),
        isActive: true,
        addedByUid: deps.currentUserUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  }

  // 2. Sync matching Struktur Dinas officials
  let syncedOrgOfficials = 0;
  for (const off of deps.orgOfficials) {
    const matchesOfficial =
      (input.officialId && off.id === input.officialId) ||
      isSameEmployeeIdentity({
        recordEmployeeId: off.employeeId,
        recordName: off.name,
        recordNip: off.nip,
        targetEmployeeId: employeeDocId,
        targetSourceBaseId: baseSourceId,
        previousName: prevName,
        previousNip: prevNip,
      });

    if (!matchesOfficial) continue;
    syncedOrgOfficials += 1;

    const officialRef = doc(deps.db, 'orgOfficials', off.id);
    const officialPayload = {
      id: off.id,
      name: cleanName,
      jabatan: cleanPosition || off.jabatan,
      unit: cleanUnit || off.unit,
      unitCode: cleanUnitCode || off.unitCode,
      atasanLangsung: off.atasanLangsung,
      employeeId: employeeDocId,
      sortOrder: off.sortOrder ?? 100,
      isActive: off.isActive !== false,
      updatedByUid: deps.currentUserUid,
      updatedAt: serverTimestamp(),
    };
    ops.push((batch) =>
      batch.set(
        officialRef,
        {
          ...officialPayload,
          createdAt: off.createdAt || serverTimestamp(),
        },
        {merge: true}
      )
    );

    if (cleanNip) {
      const privateNipRef = doc(deps.db, 'orgOfficials', off.id, 'private', 'nip');
      ops.push((batch) =>
        batch.set(privateNipRef, {
          officialId: off.id,
          nip: cleanNip,
          updatedByUid: deps.currentUserUid,
          updatedAt: serverTimestamp(),
        })
      );
    }
  }

  // 3. Sync matching PoskoAssignments (skip BKO external officers)
  let syncedAssignments = 0;
  for (const asg of deps.poskoAssignments) {
    if (asg.isBko) continue;
    const matchesAsg = isSameEmployeeIdentity({
      recordEmployeeId: asg.employeeId,
      recordName: asg.officerName,
      recordNip: asg.nip,
      targetEmployeeId: employeeDocId,
      targetSourceBaseId: baseSourceId,
      previousName: prevName,
      previousNip: prevNip,
    });
    if (!matchesAsg) continue;
    syncedAssignments += 1;

    const asgRef = doc(deps.db, 'poskoAssignments', asg.id);
    const updateData: Record<string, unknown> = {
      employeeId: employeeDocId,
      officerName: cleanName,
      nip: cleanNip,
      updatedAt: serverTimestamp(),
    };
    if (cleanPosition) updateData.jabatan = cleanPosition;
    if (cleanUnit) updateData.unit = cleanUnit;
    if (input.officialId) updateData.officialId = input.officialId;
    ops.push((batch) => batch.update(asgRef, updateData));
  }

  // 4. Sync matching Posko commanderName
  let syncedPoskos = 0;
  const prevBase = normalizePersonNameBase(prevName);
  for (const posko of deps.poskos) {
    const cmdBase = normalizePersonNameBase(posko.commanderName || '');
    if (
      prevBase.length >= 3 &&
      cmdBase === prevBase &&
      posko.commanderName.trim() !== cleanName
    ) {
      syncedPoskos += 1;
      const posRef = doc(deps.db, 'poskos', posko.id);
      ops.push((batch) =>
        batch.update(posRef, {
          commanderName: cleanName,
          updatedAt: serverTimestamp(),
        })
      );
    }
  }

  // 5. Sync matching UserBadge accounts
  let syncedUsers = 0;
  for (const u of deps.allUsers) {
    if (u.employmentType === 'eksternal') continue;
    const matchesUser = isSameEmployeeIdentity({
      recordName: u.displayName,
      recordNip: u.nrp,
      previousName: prevName,
      previousNip: prevNip,
    });
    if (!matchesUser) continue;
    syncedUsers += 1;

    const userRef = doc(deps.db, 'users', u.uid);
    const userUpdate: Record<string, unknown> = {
      displayName: cleanName,
      nrp: cleanNip,
      updatedAt: serverTimestamp(),
    };
    if (cleanPosition) {
      userUpdate.pangkat = sanitizeText(cleanPosition, FIELD_LIMITS.pangkatMax);
    }
    ops.push((batch) => batch.update(userRef, userUpdate));
  }

  const MAX_PER_BATCH = 400;
  for (let i = 0; i < ops.length; i += MAX_PER_BATCH) {
    const chunk = ops.slice(i, i + MAX_PER_BATCH);
    const batch = writeBatch(deps.db);
    chunk.forEach((applyOp) => applyOp(batch));
    await batch.commit();
  }

  return {
    employeeDocId,
    syncedOrgOfficials,
    syncedAssignments,
    syncedPoskos,
    syncedUsers,
  };
}

export function resolveRoleLabelSummary(roles: ActivityTaskRole[]): string {
  return roles.join(' + ');
}
