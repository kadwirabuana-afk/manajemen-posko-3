import React, {useEffect, useMemo, useState} from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  Crosshair,
  LocateFixed,
  Plus,
  ShieldAlert,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  ACTIVITY_TASK_ROLES,
  BANTEN_HUB_PRESETS,
  HOLIDAY_TYPE_OPTIONS,
  HUB_CATEGORY_OPTIONS,
  PASSENGER_LOCATION_TYPES,
  POSKO_POST_TYPES,
  SHIFT_OPTIONS,
  formatDutyCategoryLabel,
  isPassengerLocationType,
  normalizeDutyCategory,
  normalizePoskoType,
  type ActivityTaskRole,
  type CustomDishubEmployee,
  type HolidayType,
  type HubCategory,
  type OfficerTaskRole,
  type Operation,
  type OperationStatus,
  type OrgOfficial,
  type Posko,
  type PoskoAssignment,
  type PoskoType,
  type ShiftKerja,
  type UserBadge,
} from '../types/posko';
import {
  DEFAULT_ATTENDANCE_RADIUS_METERS,
  FIELD_LIMITS,
  buildDateRangeList,
  clampLat,
  clampLng,
  findOfficerCrossPosDateConflicts,
  formatAssignmentRolesLabel,
  formatEffectiveDatesSummary,
  formatShortIndoDateLabel,
  generateSafeId,
  getAssignmentDateRangeLabel,
  getAssignmentRoles,
  getOperationEffectiveDates,
  getTodayDateString,
  normalizeEffectiveDatesList,
  parseFlexibleDateListInput,
  sanitizeText,
  sortAssignmentsBySchedule,
  validateOperationPayload,
  validatePoskoPayload,
} from '../lib/validation';
import {BANTEN_TRAFFIC_CORRIDORS} from '../lib/bantenTraffic';
import {ORG_UNIT_DEFINITIONS, formatOfficialNameWithJabatan} from '../lib/dishubStructure';
import {inspectOfficialEmployeeId, normalizeOfficialIdDigits} from '../lib/employeeDirectory';
import {EmployeeDirectorySelect} from './EmployeeDirectorySelect';

export interface PoskoFormPayload {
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
}

export interface PoskoAssignmentDraft {
  id: string;
  employeeId?: string;
  officerName: string;
  nip: string;
  officerRole: OfficerTaskRole;
  officerRoles?: OfficerTaskRole[];
  officialId?: string;
  jabatan?: string;
  unit?: string;
  isBko?: boolean;
  externalInstitution?: string;
  hubCategory: HubCategory;
  shift: ShiftKerja;
  assignedDates?: string[];
  notes?: string;
  patrolCorridorId?: string;
  patrolCorridorName?: string;
}

export interface OperationFormPayload {
  id: string;
  name: string;
  holidayType: HolidayType;
  startDate: string;
  endDate: string;
  effectiveDates?: string[];
  status: OperationStatus;
}

interface PoskoModalProps {
  isOpen: boolean;
  mode: 'posko' | 'operation';
  onClose: () => void;
  activeOperationId: string;
  editingOperation?: Operation | null;
  editingPosko?: Posko | null;
  existingAssignments?: PoskoAssignment[];
  allOperationAssignments?: PoskoAssignment[];
  pickedMapCoords: {lat: number; lng: number} | null;
  onRequestMapPick: () => void;
  onSavePosko: (
    payload: PoskoFormPayload,
    isEdit: boolean,
    assignments: PoskoAssignmentDraft[]
  ) => Promise<void>;
  onSaveOperation: (payload: OperationFormPayload, isEdit: boolean) => Promise<void>;
  operations: Operation[];
  shiftOptions?: string[];
  registeredUsers?: UserBadge[];
  extraEmployees?: CustomDishubEmployee[];
  orgOfficials?: OrgOfficial[];
}

function getDefaultCodePrefix(locationType: PoskoType | string): string {
  switch (normalizePoskoType(locationType)) {
    case 'Terminal':
      return 'TRM';
    case 'Bandara':
      return 'BND';
    case 'Pelabuhan':
      return 'PLB';
    case 'Toll':
      return 'TOL';
    case 'Stasiun':
      return 'STS';
    case 'Pos Yan':
      return 'POS-YAN';
    case 'Pos Terpadu':
      return 'POS-TPD';
    case 'POS PJL':
      return 'POS-PJL';
    default:
      return 'POS-PAM';
  }
}

export function PoskoModal({
  isOpen,
  mode,
  onClose,
  activeOperationId,
  editingOperation,
  editingPosko,
  existingAssignments = [],
  allOperationAssignments = [],
  pickedMapCoords,
  onRequestMapPick,
  onSavePosko,
  onSaveOperation,
  operations,
  shiftOptions = SHIFT_OPTIONS,
  registeredUsers = [],
  extraEmployees = [],
  orgOfficials = [],
}: PoskoModalProps) {
  // Posko / Lokasi state
  const [operationId, setOperationId] = useState(activeOperationId);
  const [code, setCode] = useState('POS-PAM-01');
  const [name, setName] = useState('');
  const [type, setType] = useState<PoskoType>('Pos Pam');
  const [corridor, setCorridor] = useState('');
  const [lat, setLat] = useState(-6.1200);
  const [lng, setLng] = useState(106.1503);
  const [radiusMeters, setRadiusMeters] = useState(DEFAULT_ATTENDANCE_RADIUS_METERS);
  const [targetPersonnel, setTargetPersonnel] = useState(8);
  const [commanderName, setCommanderName] = useState('');
  const [isActive, setIsActive] = useState(true);

  // Assigned officers (multi-role across 8 canonical tasks + BKO external institution)
  const [assignments, setAssignments] = useState<PoskoAssignmentDraft[]>([]);
  const [draftEmployeeId, setDraftEmployeeId] = useState('');
  const [draftName, setDraftName] = useState('');
  const [draftNip, setDraftNip] = useState('');
  const [draftRoles, setDraftRoles] = useState<OfficerTaskRole[]>(['Petugas Gatur Lalin']);
  const [draftOfficialId, setDraftOfficialId] = useState('');
  const [draftJabatan, setDraftJabatan] = useState('');
  const [draftUnit, setDraftUnit] = useState('');
  const [draftExternalInstitution, setDraftExternalInstitution] = useState('');
  const [draftHub, setDraftHub] = useState<HubCategory>('Jalur Lalu Lintas');
  const [draftShift, setDraftShift] = useState<ShiftKerja>(shiftOptions[0] || SHIFT_OPTIONS[0]);
  const [draftAssignedDates, setDraftAssignedDates] = useState<string[]>([]);
  const [editingOfficerDatesId, setEditingOfficerDatesId] = useState<string | null>(null);
  const [draftPatrolCorridorId, setDraftPatrolCorridorId] = useState<string>('');
  const [draftPatrolCorridorCustom, setDraftPatrolCorridorCustom] = useState<string>('');

  // Operation state
  const [opName, setOpName] = useState('');
  const [holidayType, setHolidayType] = useState<HolidayType>('Idul Fitri / Mudik');
  const [startDate, setStartDate] = useState(getTodayDateString());
  const [endDate, setEndDate] = useState(getTodayDateString());
  const [effectiveDates, setEffectiveDates] = useState<string[]>([getTodayDateString()]);
  const [effectiveDateInput, setEffectiveDateInput] = useState('');
  const [opStatus, setOpStatus] = useState<OperationStatus>('active');

  const [isLocating, setIsLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isDataHub = isPassengerLocationType(type);
  const draftHasPatrol = draftRoles.includes('Petugas Patroli');
  const draftHasBko = draftRoles.includes('Petugas BKO');
  const todayYmd = getTodayDateString();

  const parentOperation = useMemo(
    () =>
      operations.find((o) => o.id === (operationId || activeOperationId)) || null,
    [operations, operationId, activeOperationId]
  );

  const opEffectiveDates = useMemo(
    () => getOperationEffectiveDates(parentOperation),
    [parentOperation]
  );

  const sortedAssignments = useMemo(
    () => sortAssignmentsBySchedule(assignments),
    [assignments]
  );

  const modalCrossPosConflicts = useMemo(() => {
    const currentPoskoId = editingPosko?.id || '__draft_posko__';
    const currentPoskoName = name.trim() || editingPosko?.name || 'Posko ini';
    const otherAssignments = allOperationAssignments.filter(
      (a) => a.poskoId !== currentPoskoId && a.isActive !== false
    );
    const localAsPoskoAssignments: PoskoAssignment[] = assignments.map((d) => ({
      id: d.id,
      operationId: operationId || activeOperationId,
      poskoId: currentPoskoId,
      poskoName: currentPoskoName,
      officerName: d.officerName,
      nip: d.nip || '',
      officerRole: d.officerRole,
      officerRoles: d.officerRoles,
      hubCategory: d.hubCategory,
      shift: d.shift,
      assignedDates: d.assignedDates,
      isActive: true,
      ownerUid: '',
    }));
    return findOfficerCrossPosDateConflicts(
      [...otherAssignments, ...localAsPoskoAssignments],
      opEffectiveDates
    );
  }, [
    allOperationAssignments,
    assignments,
    editingPosko?.id,
    editingPosko?.name,
    name,
    operationId,
    activeOperationId,
    opEffectiveDates,
  ]);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setDraftEmployeeId('');
    setDraftName('');
    setDraftNip('');
    setDraftOfficialId('');
    setDraftJabatan('');
    setDraftUnit('');
    setDraftExternalInstitution('');
    setDraftShift(shiftOptions[0] || SHIFT_OPTIONS[0]);
    setEditingOfficerDatesId(null);
    const targetOp =
      operations.find(
        (o) => o.id === (editingPosko?.operationId || activeOperationId || operations[0]?.id)
      ) || null;
    setDraftAssignedDates(getOperationEffectiveDates(targetOp));

    if (editingPosko) {
      setOperationId(editingPosko.operationId);
      setCode(editingPosko.code);
      setName(editingPosko.name);
      setType(normalizePoskoType(editingPosko.type));
      setCorridor(editingPosko.corridor);
      setLat(editingPosko.lat);
      setLng(editingPosko.lng);
      setRadiusMeters(editingPosko.radiusMeters);
      setTargetPersonnel(editingPosko.targetPersonnel);
      setCommanderName(editingPosko.commanderName);
      setIsActive(editingPosko.isActive);
      if (isPassengerLocationType(editingPosko.type)) {
        setDraftRoles(['Pengolah Data']);
        setDraftHub(editingPosko.type);
      } else {
        setDraftRoles(['Petugas Gatur Lalin']);
        setDraftHub('Jalur Lalu Lintas');
      }
      setDraftPatrolCorridorId('');
      setDraftPatrolCorridorCustom('');
      setAssignments(
        existingAssignments.map((a) => ({
          id: a.id,
          ...(a.employeeId ? {employeeId: a.employeeId} : {}),
          officerName: a.officerName,
          nip: a.nip,
          officerRole: a.officerRole,
          officerRoles: getAssignmentRoles(a),
          ...(a.officialId ? {officialId: a.officialId} : {}),
          ...(a.jabatan ? {jabatan: a.jabatan} : {}),
          ...(a.unit ? {unit: a.unit} : {}),
          ...(a.isBko ? {isBko: a.isBko} : {}),
          ...(a.externalInstitution ? {externalInstitution: a.externalInstitution} : {}),
          hubCategory: a.hubCategory,
          shift: a.shift,
          ...(Array.isArray(a.assignedDates) ? {assignedDates: a.assignedDates} : {}),
          ...(a.notes ? {notes: a.notes} : {}),
          ...(a.patrolCorridorId ? {patrolCorridorId: a.patrolCorridorId} : {}),
          ...(a.patrolCorridorName ? {patrolCorridorName: a.patrolCorridorName} : {}),
        }))
      );
    } else {
      setOperationId(activeOperationId || operations[0]?.id || '');
      setCode(`POS-PAM-${String(Math.floor(10 + Math.random() * 89))}`);
      setName('');
      setType('Pos Pam');
      setCorridor('');
      if (!pickedMapCoords) {
        setLat(-6.1200);
        setLng(106.1503);
      }
      setRadiusMeters(DEFAULT_ATTENDANCE_RADIUS_METERS);
      setTargetPersonnel(8);
      setCommanderName('');
      setIsActive(true);
      setDraftRoles(['Petugas Gatur Lalin']);
      setDraftHub('Jalur Lalu Lintas');
      setDraftPatrolCorridorId('');
      setDraftPatrolCorridorCustom('');
      setAssignments([]);
    }

    if (editingOperation) {
      setOpName(editingOperation.name);
      setHolidayType(editingOperation.holidayType);
      setStartDate(editingOperation.startDate);
      setEndDate(editingOperation.endDate);
      setEffectiveDates(getOperationEffectiveDates(editingOperation));
      setEffectiveDateInput('');
      setOpStatus(editingOperation.status);
    } else {
      const today = getTodayDateString();
      setOpName('');
      setHolidayType('Idul Fitri / Mudik');
      setStartDate(today);
      setEndDate(today);
      setEffectiveDates([today]);
      setEffectiveDateInput('');
      setOpStatus('active');
    }
    // Initialize form fields only when modal opens or editing target changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editingPosko?.id, editingOperation?.id, mode]);

  useEffect(() => {
    if (pickedMapCoords) {
      setLat(pickedMapCoords.lat);
      setLng(pickedMapCoords.lng);
    }
  }, [pickedMapCoords]);

  if (!isOpen) return null;

  const handleChangeLocationType = (nextType: PoskoType) => {
    setType(nextType);
    const nextIsDataHub = isPassengerLocationType(nextType);
    if (nextIsDataHub) {
      setDraftRoles(['Pengolah Data']);
      setDraftHub(nextType);
    } else {
      setDraftRoles(['Petugas Gatur Lalin']);
      setDraftHub('Jalur Lalu Lintas');
    }
    if (!editingPosko) {
      const prefix = getDefaultCodePrefix(nextType);
      setCode(`${prefix}-${String(Math.floor(10 + Math.random() * 89))}`);
    }
  };

  const handleUseMyGps = () => {
    if (!navigator.geolocation) {
      setError('Peramban tidak mendukung GPS.');
      return;
    }
    setIsLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(clampLat(pos.coords.latitude));
        setLng(clampLng(pos.coords.longitude));
        setIsLocating(false);
      },
      () => {
        setIsLocating(false);
        setError('Gagal membaca GPS perangkat. Gunakan tombol Titik di Peta.');
      },
      {enableHighAccuracy: true, timeout: 10000}
    );
  };

  const toggleDraftRole = (role: ActivityTaskRole) => {
    setDraftRoles((prev) => {
      const exists = prev.includes(role);
      const next = exists
        ? prev.length > 1
          ? prev.filter((r) => r !== role)
          : prev
        : [...prev, role];
      if (next.includes('Petugas Patroli')) {
        setDraftHub('Jalur Lalu Lintas');
      }
      return next;
    });
  };

  const resolveDraftPatrolFields = (): {
    patrolCorridorId?: string;
    patrolCorridorName?: string;
  } => {
    if (!draftRoles.includes('Petugas Patroli')) return {};
    if (draftPatrolCorridorId === '__custom__') {
      const customName = sanitizeText(draftPatrolCorridorCustom, FIELD_LIMITS.corridorMax);
      const fallbackCorridor = sanitizeText(corridor, FIELD_LIMITS.corridorMax);
      const resolvedName = customName || fallbackCorridor;
      return resolvedName ? {patrolCorridorName: resolvedName} : {};
    }
    if (draftPatrolCorridorId) {
      const matched = BANTEN_TRAFFIC_CORRIDORS.find((c) => c.id === draftPatrolCorridorId);
      if (matched) {
        return {
          patrolCorridorId: matched.id,
          patrolCorridorName: sanitizeText(matched.name, FIELD_LIMITS.corridorMax),
        };
      }
    }
    const anchorCorridor = sanitizeText(corridor, FIELD_LIMITS.corridorMax);
    return anchorCorridor ? {patrolCorridorName: anchorCorridor} : {};
  };

  const buildDraftPayload = (cleanName: string): PoskoAssignmentDraft => {
    const primaryRole = draftRoles[0] || 'Petugas Gatur Lalin';
    const patrolFields = resolveDraftPatrolFields();
    const isBko = draftRoles.includes('Petugas BKO');
    const cleanInstitution = sanitizeText(draftExternalInstitution, FIELD_LIMITS.institutionMax);

    const cleanDates = normalizeEffectiveDatesList(draftAssignedDates);

    return {
      id: generateSafeId('asg'),
      ...(draftEmployeeId && !isBko ? {employeeId: draftEmployeeId} : {}),
      officerName: cleanName,
      nip: normalizeOfficialIdDigits(sanitizeText(draftNip, FIELD_LIMITS.nrpMax)),
      officerRole: primaryRole,
      officerRoles: [...draftRoles],
      ...(draftOfficialId ? {officialId: draftOfficialId} : {}),
      ...(draftJabatan ? {jabatan: sanitizeText(draftJabatan, 120)} : {}),
      ...(draftUnit ? {unit: sanitizeText(draftUnit, 120)} : {}),
      ...(isBko ? {isBko: true, externalInstitution: cleanInstitution} : {}),
      hubCategory: draftRoles.includes('Petugas Patroli') ? 'Jalur Lalu Lintas' : draftHub,
      shift: draftShift,
      ...(cleanDates.length > 0 ? {assignedDates: cleanDates} : {}),
      ...patrolFields,
    };
  };

  const toggleDraftAssignedDate = (dateStr: string) => {
    setDraftAssignedDates((prev) =>
      prev.includes(dateStr)
        ? prev.filter((d) => d !== dateStr)
        : [...prev, dateStr].sort()
    );
  };

  const toggleOfficerAssignedDate = (officerId: string, dateStr: string) => {
    setAssignments((prev) =>
      prev.map((item) => {
        if (item.id !== officerId) return item;
        const base =
          Array.isArray(item.assignedDates) && item.assignedDates.length > 0
            ? item.assignedDates
            : opEffectiveDates;
        const next = base.includes(dateStr)
          ? base.filter((d) => d !== dateStr)
          : [...base, dateStr].sort();
        return {...item, assignedDates: normalizeEffectiveDatesList(next)};
      })
    );
  };

  const setOfficerAssignedDatesAll = (officerId: string, dates: string[]) => {
    setAssignments((prev) =>
      prev.map((item) =>
        item.id === officerId
          ? {...item, assignedDates: normalizeEffectiveDatesList(dates)}
          : item
      )
    );
  };

  const handleAddOfficerDraft = () => {
    const cleanName = sanitizeText(draftName, FIELD_LIMITS.nameMax);
    if (cleanName.length < FIELD_LIMITS.nameMin) {
      setError('Masukkan nama petugas minimal 2 karakter sebelum menambahkan.');
      return;
    }
    if (draftHasBko && sanitizeText(draftExternalInstitution, FIELD_LIMITS.institutionMax).length < 2) {
      setError('Untuk Petugas BKO, kolom Asal Instansi wajib diisi minimal 2 karakter.');
      return;
    }
    setError(null);
    setAssignments((prev) => [...prev, buildDraftPayload(cleanName)]);
    setDraftEmployeeId('');
    setDraftName('');
    setDraftNip('');
    setDraftOfficialId('');
    setDraftJabatan('');
    setDraftUnit('');
    setDraftExternalInstitution('');
  };

  const handleRemoveOfficerDraft = (id: string) => {
    setAssignments((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'operation') {
      const isEditOp = Boolean(editingOperation);
      const normalizedExplicit = normalizeEffectiveDatesList(effectiveDates, startDate, endDate);
      const cleanEffectiveDates =
        normalizedExplicit.length > 0
          ? normalizedExplicit
          : effectiveDates.length > 0
            ? buildDateRangeList(startDate, endDate, 62)
            : [];
      const payload: OperationFormPayload = {
        id: editingOperation ? editingOperation.id : generateSafeId('ops'),
        name: sanitizeText(opName, FIELD_LIMITS.opNameMax),
        holidayType,
        startDate,
        endDate,
        effectiveDates: cleanEffectiveDates,
        status: opStatus,
      };
      const errMsg = validateOperationPayload(payload);
      if (errMsg) {
        setError(errMsg);
        return;
      }
      setIsSubmitting(true);
      try {
        await onSaveOperation(payload, isEditOp);
        setOpName('');
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal menyimpan kegiatan operasi.');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // If admin typed an officer name in the quick input and forgot to click "+", auto-include it
    const finalAssignments = [...assignments];
    const pendingName = sanitizeText(draftName, FIELD_LIMITS.nameMax);
    if (pendingName.length >= FIELD_LIMITS.nameMin) {
      if (draftHasBko && sanitizeText(draftExternalInstitution, FIELD_LIMITS.institutionMax).length < 2) {
        setError('Untuk Petugas BKO yang sedang diisi, Asal Instansi wajib diisi minimal 2 karakter.');
        return;
      }
      finalAssignments.push(buildDraftPayload(pendingName));
    }

    const payload: PoskoFormPayload = {
      id: editingPosko ? editingPosko.id : generateSafeId('pos'),
      operationId,
      code: sanitizeText(code, FIELD_LIMITS.codeMax).toUpperCase(),
      name: sanitizeText(name, FIELD_LIMITS.nameMax),
      type,
      corridor: sanitizeText(corridor, FIELD_LIMITS.corridorMax),
      lat: clampLat(lat),
      lng: clampLng(lng),
      radiusMeters: Number(radiusMeters),
      targetPersonnel: Math.max(Number(targetPersonnel), finalAssignments.length || 1),
      commanderName: sanitizeText(commanderName, FIELD_LIMITS.nameMax),
      isActive,
    };

    const errMsg = validatePoskoPayload(payload);
    if (errMsg) {
      setError(errMsg);
      return;
    }

    setIsSubmitting(true);
    try {
      await onSavePosko(payload, Boolean(editingPosko), finalAssignments);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data lokasi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const presets = isDataHub ? BANTEN_HUB_PRESETS[type] || [] : [];

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 dark:bg-black/75 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white dark:bg-[#1E1E24] border-0 sm:border sm:border-slate-200 dark:sm:border-[#32323D] rounded-none sm:rounded-2xl w-full max-w-2xl h-[100dvh] sm:h-auto sm:max-h-[90vh] shadow-xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 sm:px-6 pb-3.5 pt-safe sm:py-4 border-b border-slate-200 dark:border-[#32323D] bg-white dark:bg-[#1E1E24] shrink-0">
          <div className="min-w-0 pr-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-stone-100 truncate">
              {mode === 'operation'
                ? editingOperation
                  ? 'Ubah / Kelola Kegiatan Pengamanan'
                  : 'Tambah Kegiatan Pengamanan'
                : editingPosko
                  ? 'Perbarui Pos / Simpul & Petugas'
                  : 'Tambah Pos Pam / Simpul'}
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-stone-400 mt-0.5 line-clamp-2">
              {mode === 'operation'
                ? 'Tentukan periode pengamanan lalu lintas hari besar Dinas Perhubungan Banten.'
                : 'Tambahkan Pos Pam (Pengatur Lalin) atau Terminal, Bandara, Pelabuhan & Toll.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 dark:text-stone-400 hover:text-slate-900 dark:hover:text-stone-100 hover:bg-slate-100 dark:hover:bg-[#2A2A35] rounded-xl transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-lg text-sm text-red-800 dark:text-red-300 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {mode === 'operation' ? (
            <>
              <div className="space-y-1.5">
                <label htmlFor="op-name" className="block text-xs font-semibold text-slate-700 dark:text-stone-300">
                  Nama Kegiatan Pengamanan
                </label>
                <input
                  id="op-name"
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.opNameMax}
                  value={opName}
                  onChange={(e) => setOpName(e.target.value)}
                  placeholder="Contoh: Posko Angkutan Lebaran Dishub Banten 2026"
                  className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="op-holiday" className="block text-xs font-semibold text-slate-700 dark:text-stone-300">
                    Momentum Hari Besar
                  </label>
                  <select
                    id="op-holiday"
                    value={holidayType}
                    onChange={(e) => setHolidayType(e.target.value as HolidayType)}
                    className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg"
                  >
                    {HOLIDAY_TYPE_OPTIONS.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="op-status" className="block text-xs font-semibold text-slate-700 dark:text-stone-300">
                    Status Operasi
                  </label>
                  <select
                    id="op-status"
                    value={opStatus}
                    onChange={(e) => setOpStatus(e.target.value as OperationStatus)}
                    className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg"
                  >
                    <option value="active">Aktif Berjalan</option>
                    <option value="planned">Terjadwal</option>
                    <option value="completed">Selesai</option>
                    <option value="archived">Diarsipkan</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="op-start" className="block text-xs font-semibold text-slate-700 dark:text-stone-300">
                    Tanggal Mulai
                  </label>
                  <input
                    id="op-start"
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => {
                      const nextStart = e.target.value;
                      setStartDate(nextStart);
                      const nextEnd = nextStart > endDate ? nextStart : endDate;
                      if (nextStart > endDate) setEndDate(nextEnd);
                      const range = buildDateRangeList(nextStart, nextEnd, 62);
                      setEffectiveDates((prev) => {
                        const kept = prev.filter((d) => range.includes(d));
                        return kept.length > 0 ? kept : range;
                      });
                    }}
                    className="w-full px-3 py-2.5 text-sm font-mono bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="op-end" className="block text-xs font-semibold text-slate-700 dark:text-stone-300">
                    Tanggal Selesai
                  </label>
                  <input
                    id="op-end"
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => {
                      const nextEnd = e.target.value;
                      setEndDate(nextEnd);
                      const range = buildDateRangeList(startDate, nextEnd, 62);
                      setEffectiveDates((prev) => {
                        const kept = prev.filter((d) => range.includes(d));
                        return kept.length > 0 ? kept : range;
                      });
                    }}
                    className="w-full px-3 py-2.5 text-sm font-mono bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg"
                  />
                </div>
              </div>

              {(() => {
                const allRangeDates = buildDateRangeList(startDate, endDate, 62);
                const selectedSet = new Set(effectiveDates);
                const skippedCount = Math.max(0, allRangeDates.length - effectiveDates.length);
                return (
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#1B1B22] border border-slate-200 dark:border-[#32323D] space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-slate-800 dark:text-stone-200">
                          Tanggal Efektif Pelaksanaan (Bisa Loncat)
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-stone-400">
                          {formatEffectiveDatesSummary(effectiveDates, startDate, endDate)}
                          {skippedCount > 0 ? ` · ${skippedCount} hari libur/dilewati` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEffectiveDates(allRangeDates)}
                          className="px-2.5 py-1 text-[11px] font-semibold bg-white dark:bg-[#24242C] border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-stone-200 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          Pilih Semua
                        </button>
                        <button
                          type="button"
                          onClick={() => setEffectiveDates([])}
                          className="px-2.5 py-1 text-[11px] font-semibold bg-white dark:bg-[#24242C] border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-stone-300 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          Kosongkan
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={effectiveDateInput}
                        onChange={(e) => setEffectiveDateInput(e.target.value)}
                        placeholder="Tempel daftar tanggal, misal: 23, 24, 30, 31"
                        className="flex-1 px-2.5 py-1.5 text-xs bg-white dark:bg-[#141419] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-stone-100 rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const parsed = parseFlexibleDateListInput(effectiveDateInput, startDate, endDate);
                          if (parsed.length === 0) {
                            setError('Daftar tanggal tidak dikenali. Gunakan format angka hari seperti "23, 24, 30, 31".');
                            return;
                          }
                          setError(null);
                          setEffectiveDates(parsed);
                        }}
                        className="px-3 py-1.5 text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white rounded-lg shrink-0"
                      >
                        Terapkan
                      </button>
                    </div>

                    {allRangeDates.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pt-0.5">
                        {allRangeDates.map((iso) => {
                          const active = selectedSet.has(iso);
                          return (
                            <button
                              key={iso}
                              type="button"
                              onClick={() =>
                                setEffectiveDates((prev) =>
                                  prev.includes(iso)
                                    ? prev.filter((d) => d !== iso)
                                    : [...prev, iso].sort()
                                )
                              }
                              className={`px-2 py-1 text-[11px] font-medium rounded-md border transition-colors ${
                                active
                                  ? 'bg-sky-600 border-sky-600 text-white'
                                  : 'bg-white dark:bg-[#141419] border-slate-300 dark:border-slate-700 text-slate-500 dark:text-stone-400 line-through'
                              }`}
                            >
                              {formatShortIndoDateLabel(iso)}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()}
              {opStatus === 'active' && (() => {
                const today = getTodayDateString();
                const currentEffective =
                  effectiveDates.length > 0
                    ? effectiveDates
                    : buildDateRangeList(startDate, endDate, 62);
                if (currentEffective.includes(today)) return null;
                return (
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700/70 flex flex-wrap items-center justify-between gap-2.5 text-xs text-amber-950 dark:text-amber-100">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="font-bold">
                        Hari ini ({formatShortIndoDateLabel(today)}) belum masuk tanggal efektif
                      </div>
                      <p className="text-[11px] text-amber-800 dark:text-amber-200/90 leading-snug">
                        Titik posko hanya tampil pada tanggal efektif yang aktif. Tambahkan hari ini agar titik posko langsung tampil di peta.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const nextStart = startDate && startDate < today ? startDate : today;
                        const nextEnd = endDate && endDate > today ? endDate : today;
                        setStartDate(nextStart);
                        setEndDate(nextEnd);
                        setEffectiveDates((prev) =>
                          Array.from(new Set([...prev, today])).sort()
                        );
                      }}
                      className="px-3 py-1.5 text-[11px] font-bold text-white bg-amber-700 hover:bg-amber-800 rounded-lg shrink-0 cursor-pointer"
                    >
                      Sertakan Hari Ini
                    </button>
                  </div>
                );
              })()}
            </>
          ) : (
            <>
              {/* Location Category Selector */}
              <div className="space-y-1.5">
                <label htmlFor="pos-type" className="block text-xs font-semibold text-slate-700 dark:text-stone-300">
                  Jenis Lokasi / Posko
                </label>
                <select
                  id="pos-type"
                  value={type}
                  onChange={(e) => handleChangeLocationType(e.target.value as PoskoType)}
                  className="w-full px-3 py-2.5 text-sm font-medium bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                >
                  <optgroup label="Pos Pengamanan / Pelayanan / Terpadu / POS PJL">
                    {POSKO_POST_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Simpul / Titik Petugas Pengisian Data">
                    {PASSENGER_LOCATION_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t} (Petugas Pengisian Data)
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="pos-code" className="block text-xs font-semibold text-slate-700 dark:text-stone-300">
                    {isDataHub ? `Kode ${type}` : 'Kode Posko / Pos Pam'}
                  </label>
                  <input
                    id="pos-code"
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.codeMax}
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder={isDataHub ? 'TRM-01' : 'POS-PAM-01'}
                    className="w-full px-3 py-2.5 text-sm font-mono bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1.5">
                  <label htmlFor="pos-name" className="block text-xs font-semibold text-slate-700 dark:text-stone-300">
                    {isDataHub ? `Nama Lokasi ${type}` : 'Nama Pos Pam / Posko'}
                  </label>
                  <input
                    id="pos-name"
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.nameMax}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={
                      isDataHub
                        ? `Contoh: ${presets[0] || `${type} Utama Banten`}`
                        : 'Contoh: Pos Pam Alun-Alun Serang'
                    }
                    className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg"
                  />
                </div>
              </div>

              {isDataHub && presets.length > 0 && (
                <div className="space-y-1">
                  <span className="block text-[11px] font-medium text-slate-500 dark:text-stone-400">
                    Pilih Cepat Lokasi {type} di Provinsi Banten:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {presets.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setName(preset);
                          if (!corridor.trim()) {
                            setCorridor(`Simpul ${type} · Provinsi Banten`);
                          }
                        }}
                        className="px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-stone-200 bg-slate-100 dark:bg-[#2A2A35] hover:bg-slate-200 dark:hover:bg-[#353542] rounded border border-slate-200 dark:border-[#3A3A47] cursor-pointer"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="pos-corridor" className="block text-xs font-semibold text-slate-700 dark:text-stone-300">
                    {isDataHub
                      ? `Alamat / Ruas Simpul ${type}`
                      : 'Ruas Jalan / Koridor Pengamanan Lalu Lintas'}
                  </label>
                  <input
                    id="pos-corridor"
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.corridorMax}
                    value={corridor}
                    onChange={(e) => setCorridor(e.target.value)}
                    placeholder={
                      isDataHub
                        ? `Contoh: Wilayah ${type} Provinsi Banten`
                        : 'Contoh: Jalur Mudik Serang — Merak KM 95'
                    }
                    className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="pos-cmd" className="block text-xs font-semibold text-slate-700 dark:text-stone-300">
                    {isDataHub ? `Koordinator ${type}` : 'Koordinator Pos Pam'}
                  </label>
                  <div className="space-y-1.5">
                    {orgOfficials.length > 0 && (
                      <select
                        aria-label="Pilih Koordinator dari Data Struktural"
                        value=""
                        onChange={(e) => {
                          const picked = orgOfficials.find((o) => o.id === e.target.value);
                          if (picked && picked.name.trim()) {
                            setCommanderName(picked.name);
                          }
                        }}
                        className="w-full px-2.5 py-2 text-xs bg-slate-50 dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-700 dark:text-stone-200 rounded-lg"
                      >
                        <option value="">-- Pilih cepat dari Pejabat Struktural (opsional) --</option>
                        {ORG_UNIT_DEFINITIONS.map((unitDef) => {
                          const items = orgOfficials.filter(
                            (o) => o.unitCode === unitDef.code && o.isActive !== false && o.name.trim()
                          );
                          if (items.length === 0) return null;
                          return (
                            <optgroup key={unitDef.code} label={`${unitDef.sectionCode}. ${unitDef.label}`}>
                              {items.map((off) => (
                                <option key={off.id} value={off.id}>
                                  {formatOfficialNameWithJabatan(off)}
                                </option>
                              ))}
                            </optgroup>
                          );
                        })}
                      </select>
                    )}
                    <input
                      id="pos-cmd"
                      type="text"
                      maxLength={FIELD_LIMITS.nameMax}
                      value={commanderName}
                      onChange={(e) => setCommanderName(e.target.value)}
                      placeholder="Contoh: Entis Basari Ilyas, S.Pd., M.M."
                      className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg"
                    />
                  </div>
                </div>
              </div>

              {/* Map Coordinates */}
              <div className="pt-3 border-t border-slate-200 dark:border-[#32323D] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700 dark:text-stone-300">
                    Titik Lokasi {isDataHub ? type : 'Pos Pam'} di Peta
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleUseMyGps}
                      disabled={isLocating}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-white bg-sky-700 hover:bg-sky-800 rounded-lg whitespace-nowrap shrink-0"
                    >
                      <LocateFixed className="w-3.5 h-3.5" />
                      {isLocating ? 'Mengambil...' : 'GPS Saat Ini'}
                    </button>
                    <button
                      type="button"
                      onClick={onRequestMapPick}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-stone-200 bg-slate-100 dark:bg-[#2A2A35] hover:bg-slate-200 dark:hover:bg-[#353542] border border-slate-300 dark:border-[#3A3A47] rounded-lg whitespace-nowrap shrink-0"
                    >
                      <Crosshair className="w-3.5 h-3.5" />
                      Titik di Peta
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="space-y-1">
                    <label htmlFor="pos-lat" className="block text-xs text-slate-600 dark:text-stone-400">
                      Latitude
                    </label>
                    <input
                      id="pos-lat"
                      type="number"
                      step="0.000001"
                      required
                      value={lat}
                      onChange={(e) => setLat(Number(e.target.value))}
                      className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-slate-50 dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="pos-lng" className="block text-xs text-slate-600 dark:text-stone-400">
                      Longitude
                    </label>
                    <input
                      id="pos-lng"
                      type="number"
                      step="0.000001"
                      required
                      value={lng}
                      onChange={(e) => setLng(Number(e.target.value))}
                      className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-slate-50 dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="pos-radius" className="block text-xs text-slate-600 dark:text-stone-400">
                      Radius (m)
                    </label>
                    <input
                      id="pos-radius"
                      type="number"
                      min={FIELD_LIMITS.radiusMin}
                      max={FIELD_LIMITS.radiusMax}
                      required
                      value={radiusMeters}
                      onChange={(e) => setRadiusMeters(Number(e.target.value))}
                      className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="pos-target" className="block text-xs text-slate-600 dark:text-stone-400">
                      Target Personel
                    </label>
                    <input
                      id="pos-target"
                      type="number"
                      min={FIELD_LIMITS.targetMin}
                      max={FIELD_LIMITS.targetMax}
                      required
                      value={targetPersonnel}
                      onChange={(e) => setTargetPersonnel(Number(e.target.value))}
                      className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg"
                    />
                  </div>
                </div>
              </div>

              {/* Assigned Officers Section */}
              <div className="pt-4 border-t border-slate-200 dark:border-[#32323D] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-stone-100 inline-flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-sky-700 dark:text-sky-400" />
                      {isDataHub
                        ? `Daftar Petugas Pengisian Data (${assignments.length} petugas)`
                        : `Daftar Petugas Pos Pam (${assignments.length} petugas)`}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-stone-400">
                      {isDataHub
                        ? `Tambahkan petugas yang bertugas di ${type} ini (semua petugas yang ditugaskan di Terminal, Stasiun, Pelabuhan, dan Toll dapat mengisi data di lokasi penugasan). Nama petugas otomatis berwarna biru jika sudah absen hadir dan abu-abu jika belum hadir.`
                        : 'Tambahkan personel sesuai Tugas Dalam Kegiatan (Gatur Lalin, PJL, Koordinator Pos, Patroli, Pengawasan, Driver, Pengolah Data, atau BKO).'}
                    </p>
                  </div>
                </div>

                <div className="bg-slate-50 dark:bg-[#23232B] border border-slate-200 dark:border-[#32323D] rounded-lg p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-1.5 pb-1 border-b border-slate-200/80 dark:border-[#32323D]">
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-stone-400 mr-1">
                      Sumber Personel:
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setDraftRoles((prev) => {
                          const withoutBko = prev.filter((r) => r !== 'Petugas BKO');
                          return withoutBko.length > 0
                            ? withoutBko
                            : [isDataHub ? 'Pengolah Data' : 'Petugas Gatur Lalin'];
                        });
                        setDraftExternalInstitution('');
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                        !draftHasBko
                          ? 'bg-slate-900 dark:bg-sky-700 text-white border-slate-900 dark:border-sky-600'
                          : 'bg-white dark:bg-[#1B1B22] text-slate-700 dark:text-stone-200 border-slate-300 dark:border-[#3A3A47]'
                      }`}
                    >
                      Pegawai Dishub Banten
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDraftOfficialId('');
                        setDraftJabatan('');
                        setDraftUnit('');
                        setDraftRoles((prev) =>
                          prev.includes('Petugas BKO') ? prev : [...prev, 'Petugas BKO']
                        );
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                        draftHasBko
                          ? 'bg-violet-700 text-white border-violet-700'
                          : 'bg-white dark:bg-[#1B1B22] text-slate-700 dark:text-stone-200 border-slate-300 dark:border-[#3A3A47]'
                      }`}
                    >
                      Petugas BKO (Luar Dishub)
                    </button>
                  </div>

                  {!draftHasBko && (
                    <>
                      <EmployeeDirectorySelect
                        variant="compact"
                        label="Pilih Cepat dari Struktural & Pegawai Dishub Banten"
                        helperText="Cari atau filter per unit (termasuk Plt. Kepala Dinas & Sekretaris) untuk mengisi otomatis."
                        selectedName={draftName}
                        selectedNip={draftNip}
                        extraEmployees={extraEmployees}
                        orgOfficials={orgOfficials}
                        onSelectEmployee={(emp) => {
                          setDraftEmployeeId(emp.employeeId || emp.customId || emp.sourceBaseId || '');
                          setDraftName(emp.name);
                          setDraftNip(emp.nip);
                          setDraftOfficialId(emp.officialId || '');
                          setDraftJabatan(emp.jabatan || '');
                          setDraftUnit(emp.unit || '');
                        }}
                      />

                      {registeredUsers.length > 0 && (
                        <div>
                          <select
                            aria-label="Pilih dari akun petugas terdaftar"
                            value=""
                            onChange={(e) => {
                              const picked = registeredUsers.find((u) => u.uid === e.target.value);
                              if (!picked) return;
                              setDraftEmployeeId('');
                              setDraftName(picked.displayName);
                              setDraftNip(picked.nrp || '');
                              setDraftOfficialId('');
                              setDraftJabatan(picked.pangkat || '');
                              setDraftUnit(picked.kesatuan || '');
                              const normDuty = normalizeDutyCategory(picked.dutyCategory, picked.role);
                              if ((ACTIVITY_TASK_ROLES as readonly string[]).includes(normDuty)) {
                                const taskRole = normDuty as OfficerTaskRole;
                                setDraftRoles([taskRole]);
                                if (taskRole === 'Petugas Patroli') {
                                  setDraftHub('Jalur Lalu Lintas');
                                }
                                if (taskRole === 'Petugas BKO') {
                                  setDraftExternalInstitution(picked.externalInstitution || '');
                                }
                              }
                            }}
                            className="w-full px-3 py-2 text-xs bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] rounded-lg text-slate-700 dark:text-stone-200"
                          >
                            <option value="">
                              + Atau pilih dari akun petugas yang sudah login (opsional)...
                            </option>
                            {registeredUsers.map((u) => (
                              <option key={u.uid} value={u.uid}>
                                {u.displayName} {u.nrp ? `(${u.nrp})` : ''} —{' '}
                                {formatDutyCategoryLabel(u.dutyCategory)}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.nameMax}
                      value={draftName}
                      onChange={(e) => {
                        setDraftName(e.target.value);
                        if (!e.target.value.trim()) {
                          setDraftEmployeeId('');
                          setDraftOfficialId('');
                          setDraftJabatan('');
                          setDraftUnit('');
                        }
                      }}
                      placeholder={
                        draftHasBko
                          ? 'Nama Petugas BKO * (input manual)'
                          : 'Nama Petugas / Pejabat Struktural'
                      }
                      className="px-3 py-2 text-xs bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg"
                    />
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.nrpMax}
                      value={draftNip}
                      onChange={(e) => setDraftNip(normalizeOfficialIdDigits(e.target.value))}
                      placeholder="NIP / NI PPPK / NRP (angka saja)"
                      className="px-3 py-2 text-xs font-mono bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg"
                    />
                  </div>

                  {/* Multi-role Tugas Dalam Kegiatan */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-slate-700 dark:text-stone-300">
                      Tugas Dalam Kegiatan (1 orang boleh memilih lebih dari 1 peran):
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {ACTIVITY_TASK_ROLES.map((role) => {
                        const selected = draftRoles.includes(role);
                        return (
                          <button
                            key={role}
                            type="button"
                            onClick={() => toggleDraftRole(role)}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border inline-flex items-center gap-1 cursor-pointer transition-colors ${
                              selected
                                ? role === 'Petugas BKO'
                                  ? 'bg-violet-700 text-white border-violet-700'
                                  : role === 'Petugas Patroli'
                                    ? 'bg-amber-600 text-white border-amber-600'
                                    : 'bg-[#C23B26] text-white border-[#C23B26]'
                                : 'bg-white dark:bg-[#1B1B22] text-slate-700 dark:text-stone-200 border-slate-300 dark:border-[#3A3A47] hover:bg-slate-100 dark:hover:bg-[#2A2A35]'
                            }`}
                          >
                            {selected && <Check className="w-3 h-3 shrink-0" />}
                            <span>{role}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {draftHasBko && (
                    <div className="p-2.5 rounded-lg bg-violet-50 dark:bg-violet-950/35 border border-violet-200 dark:border-violet-800/70 space-y-1.5">
                      <div className="text-[11px] font-bold text-violet-900 dark:text-violet-200">
                        Petugas BKO (di luar Dinas Perhubungan Provinsi Banten)
                      </div>
                      <input
                        type="text"
                        maxLength={FIELD_LIMITS.institutionMax}
                        value={draftExternalInstitution}
                        onChange={(e) => setDraftExternalInstitution(e.target.value)}
                        placeholder="Asal Instansi * (contoh: Ditlantas Polda Banten / Kodim / Jasa Raharja)"
                        className="w-full px-3 py-2 text-xs bg-white dark:bg-[#1B1B22] border border-violet-300 dark:border-violet-700 text-slate-900 dark:text-stone-100 rounded-lg"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
                    <select
                      aria-label="Kategori Simpul / Jalur"
                      value={draftHub}
                      disabled={draftHasPatrol}
                      onChange={(e) => setDraftHub(e.target.value as HubCategory)}
                      className="px-2.5 py-2 text-xs bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] rounded-lg text-slate-700 dark:text-stone-200 disabled:opacity-60"
                    >
                      {HUB_CATEGORY_OPTIONS.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>

                    <div className="flex items-center gap-2">
                      <select
                        aria-label="Shift Petugas"
                        value={draftShift}
                        onChange={(e) => setDraftShift(e.target.value as ShiftKerja)}
                        className="flex-1 min-w-0 px-2.5 py-2 text-xs bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg"
                      >
                        {shiftOptions.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={handleAddOfficerDraft}
                        className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg shrink-0 whitespace-nowrap cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Tambah
                      </button>
                    </div>
                  </div>

                  {opEffectiveDates.length > 0 && (
                    <div className="pt-2 border-t border-slate-200 dark:border-[#32323D] space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="font-semibold text-slate-700 dark:text-stone-300 inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                          Tanggal Penugasan Petugas ({draftAssignedDates.length}/{opEffectiveDates.length} hari)
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setDraftAssignedDates([...opEffectiveDates])}
                            className="text-sky-700 dark:text-sky-300 hover:underline font-medium cursor-pointer"
                          >
                            Semua
                          </button>
                          <button
                            type="button"
                            onClick={() => setDraftAssignedDates([])}
                            className="text-slate-500 dark:text-stone-400 hover:underline font-medium cursor-pointer"
                          >
                            Kosongkan
                          </button>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {opEffectiveDates.map((dt) => {
                          const picked = draftAssignedDates.includes(dt);
                          return (
                            <button
                              key={dt}
                              type="button"
                              onClick={() => toggleDraftAssignedDate(dt)}
                              className={`px-2 py-1 rounded text-[10px] font-semibold border cursor-pointer transition-colors ${
                                picked
                                  ? 'bg-sky-700 text-white border-sky-700'
                                  : 'bg-white dark:bg-[#1B1B22] text-slate-600 dark:text-stone-300 border-slate-300 dark:border-[#3A3A47] hover:bg-slate-100 dark:hover:bg-[#2A2A35]'
                              }`}
                            >
                              {formatShortIndoDateLabel(dt)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {draftHasPatrol && (
                    <div className="pt-2 border-t border-slate-200 dark:border-[#32323D] space-y-2">
                      <div className="text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                        Ruas / Koridor Patroli Dinamis (Posko ini menjadi titik pelaporan induk):
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <select
                          aria-label="Koridor Patroli Petugas"
                          value={draftPatrolCorridorId}
                          onChange={(e) => setDraftPatrolCorridorId(e.target.value)}
                          className="w-full px-2.5 py-2 text-xs bg-white dark:bg-[#1B1B22] border border-amber-300 dark:border-amber-700/70 rounded-lg text-slate-900 dark:text-stone-100"
                        >
                          <option value="">
                            Ikuti Ruas Posko Induk ({corridor.trim() || 'Ruas Posko'})
                          </option>
                          {BANTEN_TRAFFIC_CORRIDORS.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                          <option value="__custom__">+ Tulis Ruas Patroli Manual...</option>
                        </select>
                        {draftPatrolCorridorId === '__custom__' && (
                          <input
                            type="text"
                            maxLength={FIELD_LIMITS.corridorMax}
                            value={draftPatrolCorridorCustom}
                            onChange={(e) => setDraftPatrolCorridorCustom(e.target.value)}
                            placeholder="Contoh: Jalur Wisata Anyer – Cinangka"
                            className="w-full px-2.5 py-2 text-xs bg-white dark:bg-[#1B1B22] border border-amber-300 dark:border-amber-700/70 rounded-lg text-slate-900 dark:text-stone-100"
                          />
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {sortedAssignments.length > 0 && (
                  <div className="border border-slate-200 dark:border-[#32323D] rounded-lg divide-y divide-slate-200 dark:divide-[#2C2C36] max-h-64 overflow-y-auto">
                    {sortedAssignments.map((asg, index) => {
                      const rolesLabel = formatAssignmentRolesLabel(asg);
                      const hasPatrol = getAssignmentRoles(asg).includes('Petugas Patroli');
                      const dateLabel = getAssignmentDateRangeLabel(asg.assignedDates, todayYmd);
                      const conflicts = modalCrossPosConflicts.get(asg.id) || [];
                      const isEditingDates = editingOfficerDatesId === asg.id;
                      const currentDates =
                        Array.isArray(asg.assignedDates) && asg.assignedDates.length > 0
                          ? asg.assignedDates
                          : opEffectiveDates;
                      return (
                        <div
                          key={asg.id}
                          className="px-3 py-2 space-y-1.5 text-xs bg-white dark:bg-[#1B1B22]"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 dark:text-stone-100 truncate">
                                {index + 1}. {asg.officerName}
                                {asg.jabatan ? (
                                  <span className="font-normal text-slate-600 dark:text-stone-300">
                                    {' '}
                                    - {asg.jabatan}
                                  </span>
                                ) : null}
                                {(() => {
                                  const idMeta = inspectOfficialEmployeeId(asg.nip || '');
                                  if (!idMeta.normalizedId) return null;
                                  return (
                                    <span className="font-mono font-normal text-slate-500 dark:text-stone-400">
                                      {' '}
                                      · {idMeta.idKind === 'PPPK' ? 'NI PPPK' : 'NIP'}{' '}
                                      {idMeta.normalizedId}
                                    </span>
                                  );
                                })()}
                              </div>
                              <div className="text-slate-600 dark:text-stone-400">
                                <span className="font-medium text-[#C23B26] dark:text-[#FF785E]">
                                  {rolesLabel}
                                </span>
                                {asg.isBko && asg.externalInstitution ? (
                                  <span className="font-medium text-violet-700 dark:text-violet-300">
                                    {' '}
                                    · Instansi: {asg.externalInstitution}
                                  </span>
                                ) : null}
                                {' · '}
                                {hasPatrol
                                  ? `Koridor: ${asg.patrolCorridorName || corridor || 'Posko Induk'}`
                                  : asg.hubCategory}{' '}
                                · {asg.shift}
                              </div>
                              <div className="flex flex-wrap items-center gap-1 mt-1">
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-sky-800 dark:text-sky-200">
                                  <Calendar className="w-2.5 h-2.5 shrink-0" />
                                  <span>{dateLabel}</span>
                                </span>
                                {conflicts.length > 0 && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200">
                                    <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
                                    <span>
                                      Bentrok tgl dengan{' '}
                                      {conflicts
                                        .map((c) =>
                                          c.allDatesOverlap
                                            ? `${c.otherPoskoName} (semua tgl)`
                                            : `${c.otherPoskoName} (${c.overlapDates
                                                .slice(0, 3)
                                                .map((d) => formatShortIndoDateLabel(d))
                                                .join(', ')}${c.overlapDates.length > 3 ? '…' : ''})`
                                        )
                                        .join('; ')}
                                    </span>
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              {opEffectiveDates.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingOfficerDatesId(isEditingDates ? null : asg.id)
                                  }
                                  title="Atur tanggal mulai/selesai petugas"
                                  aria-label={`Atur tanggal ${asg.officerName}`}
                                  className={`p-1 rounded cursor-pointer ${
                                    isEditingDates
                                      ? 'bg-sky-100 dark:bg-sky-900/50 text-sky-700 dark:text-sky-300'
                                      : 'text-slate-400 hover:text-sky-700 dark:hover:text-sky-300'
                                  }`}
                                >
                                  <Calendar className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleRemoveOfficerDraft(asg.id)}
                                aria-label={`Hapus ${asg.officerName}`}
                                className="p-1 text-slate-400 hover:text-red-700 dark:hover:text-red-400 rounded cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          {isEditingDates && opEffectiveDates.length > 0 && (
                            <div className="pt-1.5 border-t border-slate-100 dark:border-[#2C2C36] space-y-1">
                              <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500 dark:text-stone-400">
                                <span>Pilih tanggal tugas {asg.officerName}:</span>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setOfficerAssignedDatesAll(asg.id, [...opEffectiveDates])
                                    }
                                    className="text-sky-700 dark:text-sky-300 hover:underline font-medium cursor-pointer"
                                  >
                                    Semua
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingOfficerDatesId(null)}
                                    className="text-slate-600 dark:text-stone-300 hover:underline font-medium cursor-pointer"
                                  >
                                    Selesai
                                  </button>
                                </div>
                              </div>
                              <div className="flex flex-wrap gap-1">
                                {opEffectiveDates.map((dt) => {
                                  const picked = currentDates.includes(dt);
                                  return (
                                    <button
                                      key={dt}
                                      type="button"
                                      onClick={() => toggleOfficerAssignedDate(asg.id, dt)}
                                      className={`px-2 py-0.5 rounded text-[10px] font-semibold border cursor-pointer ${
                                        picked
                                          ? 'bg-sky-700 text-white border-sky-700'
                                          : 'bg-white dark:bg-[#16161B] text-slate-600 dark:text-stone-300 border-slate-300 dark:border-[#3A3A47]'
                                      }`}
                                    >
                                      {formatShortIndoDateLabel(dt)}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}

          </div>

          <div className="px-4 sm:px-6 pt-3 pb-safe sm:py-3.5 border-t border-slate-200 dark:border-[#32323D] bg-white dark:bg-[#1E1E24] flex items-center justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 text-sm font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-[#2A2A35] rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 sm:flex-initial min-h-[44px] px-5 py-2 text-sm font-semibold text-white bg-[#E55039] hover:bg-[#D1412A] disabled:opacity-50 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              {isSubmitting
                ? 'Menyimpan...'
                : mode === 'operation'
                  ? editingOperation
                    ? 'Perbarui Kegiatan'
                    : 'Simpan Kegiatan'
                  : isDataHub
                    ? `Simpan ${type} & Petugas`
                    : 'Simpan Pos Pam & Petugas'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
