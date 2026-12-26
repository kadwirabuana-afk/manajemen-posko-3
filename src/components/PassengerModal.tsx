import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bus,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  Hash,
  History,
  Lock,
  MapPin,
  Plane,
  Route,
  ShieldAlert,
  Ship,
  Train,
  UserCheck,
  X,
} from 'lucide-react';
import {InputGuidelinesModal} from './InputGuidelinesModal';
import {
  BANTEN_HUB_PRESETS,
  PASSENGER_HUB_TYPES,
  SHIFT_OPTIONS,
  isPassengerLocationType,
  type PassengerHubType,
  type PassengerLog,
  type Posko,
  type PoskoAssignment,
  type ShiftKerja,
} from '../types/posko';
import {
  FIELD_LIMITS,
  generateSafeId,
  getCurrentShiftDefault,
  getTodayDateString,
  sanitizeText,
  validatePassengerLogPayload,
} from '../lib/validation';
import {
  PassengerSmartImportSection,
  type SmartImportInputMode,
} from './PassengerSmartImportSection';
import type { ExtractedPassengerDraft } from '../services/passengerSmartExtractor';

export interface PassengerLogFormPayload {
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
  isPublished: boolean;
  notes: string;
}

interface PassengerModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeOperationId: string;
  defaultReporterName: string;
  registeredLocations?: Posko[];
  isAdmin?: boolean;
  assignedPoskos?: Posko[];
  assignments?: PoskoAssignment[];
  shiftOptions?: string[];
  defaultShift?: string;
  editingLog?: PassengerLog | null;
  initialSmartMode?: SmartImportInputMode | null;
  existingLogs?: PassengerLog[];
  currentUserUid?: string;
  onSwitchToEdit?: (log: PassengerLog) => void;
  onSave: (payload: PassengerLogFormPayload, isEdit: boolean) => Promise<void>;
  onSaveBatch?: (payloads: PassengerLogFormPayload[]) => Promise<void>;
}

function HubIcon({type}: {type: PassengerHubType}) {
  switch (type) {
    case 'Stasiun':
      return <Train className="w-4 h-4 shrink-0" />;
    case 'Terminal':
      return <Bus className="w-4 h-4 shrink-0" />;
    case 'Pelabuhan':
      return <Ship className="w-4 h-4 shrink-0" />;
    case 'Bandara':
      return <Plane className="w-4 h-4 shrink-0" />;
    case 'Toll':
      return <Route className="w-4 h-4 shrink-0" />;
  }
}

export function PassengerModal({
  isOpen,
  onClose,
  activeOperationId,
  defaultReporterName,
  registeredLocations = [],
  isAdmin = true,
  assignedPoskos = [],
  assignments = [],
  shiftOptions = SHIFT_OPTIONS,
  defaultShift,
  editingLog,
  initialSmartMode = null,
  existingLogs = [],
  currentUserUid = '',
  onSwitchToEdit,
  onSave,
  onSaveBatch,
}: PassengerModalProps) {
  const [hubType, setHubType] = useState<PassengerHubType>('Terminal');
  const [hubName, setHubName] = useState('');
  const [linkedPoskoId, setLinkedPoskoId] = useState('simpul-mandiri');
  const [linkedPoskoName, setLinkedPoskoName] = useState('Pendataan Simpul Mandiri');
  const [logDate, setLogDate] = useState(getTodayDateString());
  const [shift, setShift] = useState<ShiftKerja>(defaultShift || shiftOptions[0] || getCurrentShiftDefault());
  const [arrivals, setArrivals] = useState<string>('');
  const [departures, setDepartures] = useState<string>('');
  const [vehiclesIn, setVehiclesIn] = useState<string>('');
  const [vehiclesOut, setVehiclesOut] = useState<string>('');
  const [asdpRoda2, setAsdpRoda2] = useState<string>('');
  const [asdpRoda4, setAsdpRoda4] = useState<string>('');
  const [reporterName, setReporterName] = useState(defaultReporterName);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(1);
  const [smartApplyNotice, setSmartApplyNotice] = useState<string | null>(null);
  const [smartImportExpanded, setSmartImportExpanded] = useState<boolean>(Boolean(initialSmartMode));
  const [inputGuideOpen, setInputGuideOpen] = useState(false);
  const bodyScrollRef = useRef<HTMLDivElement | null>(null);

  const toNumericInputString = (
    val: number | undefined | null,
    preserveZero = false
  ): string => {
    if (val === undefined || val === null || !Number.isFinite(val) || val < 0) return '';
    if (val === 0) return preserveZero ? '0' : '';
    return String(Math.round(val));
  };

  const sanitizeDigitInput = (raw: string, max: number): string => {
    const digits = raw.replace(/[^\d]/g, '').replace(/^0+(?=\d)/, '');
    if (digits === '') return '';
    const num = Number(digits);
    if (!Number.isFinite(num)) return '';
    return String(Math.min(max, Math.max(0, Math.round(num))));
  };

  const isValidRequiredNumber = (raw: string): boolean => {
    const trimmed = raw.trim();
    if (trimmed === '' || !/^\d+$/.test(trimmed)) return false;
    const num = Number(trimmed);
    return Number.isFinite(num) && num >= 0;
  };

  const parseNumericInput = (raw: string): number => {
    if (!raw.trim()) return 0;
    const num = Number(raw);
    return Number.isFinite(num) ? Math.max(0, Math.round(num)) : 0;
  };

  const isRestrictedOfficer = !isAdmin;

  const resolveDefaultHubTypeForPosko = (posko: Posko): PassengerHubType => {
    if (isPassengerLocationType(posko.type)) {
      return posko.type;
    }
    const asg = assignments.find(
      (a) =>
        a.poskoId === posko.id &&
        a.isActive &&
        PASSENGER_HUB_TYPES.includes(a.hubCategory as PassengerHubType)
    );
    return (asg?.hubCategory as PassengerHubType) || 'Terminal';
  };

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setSmartApplyNotice(null);
    setCurrentStep(1);
    setSmartImportExpanded(!editingLog && Boolean(initialSmartMode));
    if (editingLog) {
      const assignedMatch = isRestrictedOfficer
        ? assignedPoskos.find((p) => p.id === editingLog.poskoId) || null
        : null;
      const lockedHubType =
        assignedMatch && isPassengerLocationType(assignedMatch.type)
          ? assignedMatch.type
          : editingLog.hubType;

      setHubType(lockedHubType);
      setHubName(assignedMatch ? assignedMatch.name : editingLog.hubName);
      setLinkedPoskoId(assignedMatch ? assignedMatch.id : editingLog.poskoId || 'simpul-mandiri');
      setLinkedPoskoName(
        assignedMatch ? assignedMatch.name : editingLog.poskoName || 'Pendataan Simpul Mandiri'
      );
      setLogDate(editingLog.logDate);
      setShift(editingLog.shift);
      setArrivals(toNumericInputString(editingLog.arrivals, true));
      setDepartures(toNumericInputString(editingLog.departures, true));

      const hasExplicitVeh =
        editingLog.vehiclesIn !== undefined || editingLog.vehiclesOut !== undefined;
      setVehiclesIn(
        hasExplicitVeh
          ? toNumericInputString(editingLog.vehiclesIn ?? 0, true)
          : toNumericInputString(editingLog.vehicleCount ?? 0, true)
      );
      setVehiclesOut(
        hasExplicitVeh ? toNumericInputString(editingLog.vehiclesOut ?? 0, true) : '0'
      );

      const hasExplicitAsdp =
        editingLog.asdpRoda2 !== undefined || editingLog.asdpRoda4 !== undefined;
      setAsdpRoda2(
        hasExplicitAsdp ? toNumericInputString(editingLog.asdpRoda2 ?? 0, true) : ''
      );
      setAsdpRoda4(
        hasExplicitAsdp ? toNumericInputString(editingLog.asdpRoda4 ?? 0, true) : ''
      );

      setReporterName(editingLog.reporterName);
      setNotes(editingLog.notes);
    } else if (isRestrictedOfficer) {
      const firstAssigned = assignedPoskos[0] || null;
      if (firstAssigned) {
        setHubType(resolveDefaultHubTypeForPosko(firstAssigned));
        setHubName(firstAssigned.name);
        setLinkedPoskoId(firstAssigned.id);
        setLinkedPoskoName(firstAssigned.name);
      } else {
        setHubType('Terminal');
        setHubName('');
        setLinkedPoskoId('');
        setLinkedPoskoName('');
      }
      setLogDate(getTodayDateString());
      setShift(defaultShift || shiftOptions[0] || getCurrentShiftDefault());
      setArrivals('');
      setDepartures('');
      setVehiclesIn('');
      setVehiclesOut('');
      setAsdpRoda2('');
      setAsdpRoda4('');
      setReporterName(defaultReporterName || '');
      setNotes('');
    } else {
      setHubType('Terminal');
      setHubName('');
      setLinkedPoskoId('simpul-mandiri');
      setLinkedPoskoName('Pendataan Simpul Mandiri');
      setLogDate(getTodayDateString());
      setShift(defaultShift || shiftOptions[0] || getCurrentShiftDefault());
      setArrivals('');
      setDepartures('');
      setVehiclesIn('');
      setVehiclesOut('');
      setAsdpRoda2('');
      setAsdpRoda4('');
      setReporterName(defaultReporterName || '');
      setNotes('');
    }
    // Initialize form fields only when modal opens or editing item changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editingLog?.id, initialSmartMode]);

  useEffect(() => {
    if (!isOpen) return;
    bodyScrollRef.current?.scrollTo({top: 0, behavior: 'smooth'});
  }, [isOpen, currentStep]);

  const effectiveLocationPoskoId = isRestrictedOfficer
    ? (assignedPoskos.find((p) => p.id === linkedPoskoId) || assignedPoskos[0] || null)?.id || ''
    : linkedPoskoId;
  const effectiveLocationNameNorm = (
    isRestrictedOfficer
      ? (assignedPoskos.find((p) => p.id === linkedPoskoId) || assignedPoskos[0] || null)?.name || ''
      : hubName
  )
    .trim()
    .toLowerCase();

  const matchesCurrentLocation = (log: PassengerLog) => {
    if (
      effectiveLocationPoskoId &&
      effectiveLocationPoskoId !== 'simpul-mandiri' &&
      log.poskoId === effectiveLocationPoskoId
    ) {
      return true;
    }
    if (!effectiveLocationNameNorm) return false;
    const logHubNorm = (log.hubName || '').trim().toLowerCase();
    const logPoskoNorm = (log.poskoName || '').trim().toLowerCase();
    return (
      logHubNorm === effectiveLocationNameNorm ||
      logPoskoNorm === effectiveLocationNameNorm ||
      (effectiveLocationNameNorm.length >= 4 &&
        (logHubNorm.includes(effectiveLocationNameNorm) ||
          effectiveLocationNameNorm.includes(logHubNorm)))
    );
  };

  const {
    logsSameLocationAndDate,
    recentLogsForLocation,
    duplicateShiftLog,
  } = useMemo(() => {
    if (!isOpen || existingLogs.length === 0) {
      return {
        logsSameLocationAndDate: [] as PassengerLog[],
        recentLogsForLocation: [] as PassengerLog[],
        duplicateShiftLog: null as PassengerLog | null,
      };
    }
    const sorted = [...existingLogs].sort((a, b) => {
      if (a.logDate !== b.logDate) return b.logDate.localeCompare(a.logDate);
      return (a.shift || '').localeCompare(b.shift || '');
    });
    const hasLocFilter =
      Boolean(effectiveLocationNameNorm) ||
      (Boolean(effectiveLocationPoskoId) && effectiveLocationPoskoId !== 'simpul-mandiri');
    const byLoc = hasLocFilter ? sorted.filter(matchesCurrentLocation) : sorted;
    const sameLocAndDate = byLoc.filter(
      (l) => l.logDate === logDate && l.id !== editingLog?.id
    );
    const sameDateAll = sorted.filter(
      (l) => l.logDate === logDate && l.id !== editingLog?.id
    );
    const exactShift =
      !editingLog && hasLocFilter
        ? sameLocAndDate.find(
            (l) => (l.shift || '').trim().toLowerCase() === (shift || '').trim().toLowerCase()
          ) || null
        : null;

    return {
      logsSameLocationAndDate: hasLocFilter ? sameLocAndDate : sameDateAll.slice(0, 6),
      recentLogsForLocation: byLoc.filter((l) => l.id !== editingLog?.id).slice(0, 5),
      duplicateShiftLog: exactShift,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isOpen,
    existingLogs,
    effectiveLocationPoskoId,
    effectiveLocationNameNorm,
    logDate,
    shift,
    editingLog?.id,
  ]);

  if (!isOpen) return null;

  const canEditExistingLog = (log: PassengerLog) => {
    if (isAdmin) return true;
    return (
      Boolean(currentUserUid) &&
      log.recordedByUid === currentUserUid &&
      assignedPoskos.some((p) => p.id === log.poskoId)
    );
  };

  const formatExistingMetricSummary = (log: PassengerLog) => {
    if (log.hubType === 'Toll') {
      return `Keluar ${log.arrivals.toLocaleString('id-ID')} · Masuk ${log.departures.toLocaleString('id-ID')} · Total ${log.totalPassengers.toLocaleString('id-ID')} kend.`;
    }
    if (log.hubType === 'Pelabuhan') {
      const r2 = log.asdpRoda2 ?? 0;
      const r4 = log.asdpRoda4 ?? 0;
      return `PK ${log.arrivals.toLocaleString('id-ID')} · Dlm Kend ${log.departures.toLocaleString('id-ID')} (Total ${log.totalPassengers.toLocaleString('id-ID')} jiwa) · R2 ${r2.toLocaleString('id-ID')} · R≥4 ${r4.toLocaleString('id-ID')}`;
    }
    const vIn = log.vehiclesIn ?? 0;
    const vOut = log.vehiclesOut ?? 0;
    return `Turun ${log.arrivals.toLocaleString('id-ID')} · Naik ${log.departures.toLocaleString('id-ID')} (Total ${log.totalPassengers.toLocaleString('id-ID')} jiwa) · Armada ${vIn}/${vOut}`;
  };

  const hasAssignedLocations = assignedPoskos.length > 0;
  const selectedAssignedPosko = isRestrictedOfficer
    ? assignedPoskos.find((p) => p.id === linkedPoskoId) || assignedPoskos[0] || null
    : null;
  const editingOutsideAssignment = Boolean(
    isRestrictedOfficer &&
      editingLog &&
      !assignedPoskos.some((p) => p.id === editingLog.poskoId)
  );
  const isAssignedHubTypeLocked = Boolean(
    isRestrictedOfficer && selectedAssignedPosko && isPassengerLocationType(selectedAssignedPosko.type)
  );
  const isBlockedByAssignment =
    isRestrictedOfficer && (!hasAssignedLocations || editingOutsideAssignment);

  const safeArrivals = parseNumericInput(arrivals);
  const safeDepartures = parseNumericInput(departures);
  const safeVehIn = parseNumericInput(vehiclesIn);
  const safeVehOut = parseNumericInput(vehiclesOut);
  const safeRoda2 = parseNumericInput(asdpRoda2);
  const safeRoda4 = parseNumericInput(asdpRoda4);

  const totalPassengers = safeArrivals + safeDepartures;
  const computedVehicleCount =
    hubType === 'Toll'
      ? totalPassengers
      : hubType === 'Pelabuhan'
        ? safeRoda2 + safeRoda4
        : safeVehIn + safeVehOut;

  const matchingAdminLocations = registeredLocations.filter((loc) => loc.type === hubType);

  const step1Missing: string[] = [];
  if (isBlockedByAssignment) {
    step1Missing.push('Penugasan lokasi dari Admin');
  }
  if (!reporterName.trim()) step1Missing.push('Nama Petugas');
  if (!logDate.trim()) step1Missing.push('Tanggal Laporan');
  if (!shift.trim()) step1Missing.push('Shift Tugas');
  const isStep1Valid = step1Missing.length === 0;

  const effectiveHubNameForCheck = isRestrictedOfficer
    ? selectedAssignedPosko?.name || ''
    : hubName;
  const step2Missing: string[] = [];
  if (isRestrictedOfficer && !selectedAssignedPosko) {
    step2Missing.push('Lokasi Penugasan');
  }
  if (!hubType) step2Missing.push('Jenis Simpul');
  if (!effectiveHubNameForCheck.trim()) step2Missing.push(`Nama Lokasi ${hubType}`);
  const isStep2Valid = isStep1Valid && step2Missing.length === 0;

  const step3Missing: string[] = [];
  if (hubType === 'Toll') {
    if (!isValidRequiredNumber(arrivals)) step3Missing.push('Kendaraan Keluar');
    if (!isValidRequiredNumber(departures)) step3Missing.push('Kendaraan Masuk');
  } else if (hubType === 'Pelabuhan') {
    if (!isValidRequiredNumber(arrivals)) step3Missing.push('Pejalan Kaki');
    if (!isValidRequiredNumber(departures)) step3Missing.push('Penumpang Dalam Kendaraan');
    if (!isValidRequiredNumber(asdpRoda2)) step3Missing.push('Kendaraan Roda - 2');
    if (!isValidRequiredNumber(asdpRoda4)) step3Missing.push('Kendaraan Roda >= 4');
  } else if (hubType === 'Stasiun') {
    if (!isValidRequiredNumber(vehiclesIn)) step3Missing.push('Kereta Datang');
    if (!isValidRequiredNumber(vehiclesOut)) step3Missing.push('Kereta Berangkat');
    if (!isValidRequiredNumber(departures)) step3Missing.push('Penumpang Naik');
    if (!isValidRequiredNumber(arrivals)) step3Missing.push('Penumpang Turun');
  } else {
    const vehWord = hubType === 'Bandara' ? 'Pesawat' : 'Bus';
    if (!isValidRequiredNumber(vehiclesIn)) step3Missing.push(`${vehWord} Datang`);
    if (!isValidRequiredNumber(vehiclesOut)) step3Missing.push(`${vehWord} Berangkat`);
    if (!isValidRequiredNumber(arrivals)) step3Missing.push('Penumpang Turun');
    if (!isValidRequiredNumber(departures)) step3Missing.push('Penumpang Naik');
  }
  const isStep3Valid = isStep2Valid && step3Missing.length === 0;

  const canProceedCurrentStep =
    currentStep === 1
      ? isStep1Valid
      : currentStep === 2
        ? isStep2Valid
        : currentStep === 3
          ? isStep3Valid
          : isStep3Valid;

  const currentMissingFields =
    currentStep === 1
      ? step1Missing
      : currentStep === 2
        ? step2Missing
        : currentStep === 3
          ? step3Missing
          : [];

  const maxUnlockedStep: 1 | 2 | 3 | 4 = !isStep1Valid
    ? 1
    : !isStep2Valid
      ? 2
      : !isStep3Valid
        ? 3
        : 4;

  const goToStep = (target: 1 | 2 | 3 | 4) => {
    if (target <= maxUnlockedStep) {
      setError(null);
      setCurrentStep(target);
    }
  };

  const handleNextStep = () => {
    if (!canProceedCurrentStep) return;
    setError(null);
    if (currentStep < 4) {
      setCurrentStep((prev) => (prev < 4 ? ((prev + 1) as 1 | 2 | 3 | 4) : prev));
    }
  };

  const handlePrevStep = () => {
    setError(null);
    if (currentStep > 1) {
      setCurrentStep((prev) => (prev > 1 ? ((prev - 1) as 1 | 2 | 3 | 4) : prev));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (currentStep < 4) {
      handleNextStep();
      return;
    }
    if (!isStep3Valid) {
      setError('Masih ada kolom wajib yang belum lengkap. Periksa kembali langkah sebelumnya.');
      setCurrentStep(!isStep1Valid ? 1 : !isStep2Valid ? 2 : 3);
      return;
    }
    if (!activeOperationId && !editingLog?.operationId) {
      setError('Belum ada kegiatan operasi yang aktif.');
      return;
    }

    if (isRestrictedOfficer) {
      if (!selectedAssignedPosko) {
        setError(
          'Lokasi penugasan Anda belum ditetapkan oleh Admin Posko. Anda tidak dapat mengisi data sebelum ditugaskan ke lokasi.'
        );
        return;
      }
      if (editingLog && !assignedPoskos.some((p) => p.id === editingLog.poskoId)) {
        setError(
          'Data ini berasal dari lokasi di luar penugasan Anda saat ini dan tidak dapat diubah.'
        );
        return;
      }
    }

    const effectiveHubType =
      isRestrictedOfficer && selectedAssignedPosko && isPassengerLocationType(selectedAssignedPosko.type)
        ? selectedAssignedPosko.type
        : hubType;

    const cleanHubName = isRestrictedOfficer && selectedAssignedPosko
      ? sanitizeText(selectedAssignedPosko.name, FIELD_LIMITS.nameMax)
      : sanitizeText(hubName, FIELD_LIMITS.nameMax);
    const matchedLocation = isRestrictedOfficer
      ? selectedAssignedPosko
      : matchingAdminLocations.find(
          (loc) => loc.name.trim().toLowerCase() === cleanHubName.toLowerCase()
        );

    const payload: PassengerLogFormPayload = {
      id: editingLog ? editingLog.id : generateSafeId('pax'),
      operationId: activeOperationId || editingLog?.operationId || '',
      poskoId: matchedLocation?.id || linkedPoskoId || 'simpul-mandiri',
      poskoName: matchedLocation?.name || linkedPoskoName || 'Pendataan Simpul Mandiri',
      hubType: effectiveHubType,
      hubName: cleanHubName,
      logDate,
      shift,
      arrivals: safeArrivals,
      departures: safeDepartures,
      totalPassengers,
      vehicleCount: computedVehicleCount,
      vehiclesIn:
        effectiveHubType === 'Terminal' ||
        effectiveHubType === 'Stasiun' ||
        effectiveHubType === 'Bandara'
          ? safeVehIn
          : 0,
      vehiclesOut:
        effectiveHubType === 'Terminal' ||
        effectiveHubType === 'Stasiun' ||
        effectiveHubType === 'Bandara'
          ? safeVehOut
          : 0,
      asdpRoda2: effectiveHubType === 'Pelabuhan' ? safeRoda2 : 0,
      asdpRoda4: effectiveHubType === 'Pelabuhan' ? safeRoda4 : 0,
      reporterName: sanitizeText(reporterName, FIELD_LIMITS.nameMax),
      isPublished: true,
      notes: sanitizeText(notes, FIELD_LIMITS.notesMax),
    };

    const validationError = validatePassengerLogPayload(payload);
    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      await onSave(payload, Boolean(editingLog));
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data penumpang.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const buildPayloadFromDraft = (entry: ExtractedPassengerDraft): PassengerLogFormPayload => {
    const matchedRestricted = isRestrictedOfficer
      ? assignedPoskos.find((p) => p.id === entry.poskoId) || selectedAssignedPosko
      : null;
    const effectiveType =
      matchedRestricted && isPassengerLocationType(matchedRestricted.type)
        ? matchedRestricted.type
        : entry.hubType;
    const cleanHubName = matchedRestricted
      ? sanitizeText(matchedRestricted.name, FIELD_LIMITS.nameMax)
      : sanitizeText(entry.hubName, FIELD_LIMITS.nameMax);
    const matchingLoc = isRestrictedOfficer
      ? matchedRestricted
      : registeredLocations.find(
          (loc) =>
            loc.type === effectiveType &&
            loc.name.trim().toLowerCase() === cleanHubName.toLowerCase()
        );

    const sArr = Math.max(0, Math.round(entry.arrivals || 0));
    const sDep = Math.max(0, Math.round(entry.departures || 0));
    const sVIn =
      effectiveType === 'Terminal' || effectiveType === 'Stasiun' || effectiveType === 'Bandara'
        ? Math.max(0, Math.round(entry.vehiclesIn || 0))
        : 0;
    const sVOut =
      effectiveType === 'Terminal' || effectiveType === 'Stasiun' || effectiveType === 'Bandara'
        ? Math.max(0, Math.round(entry.vehiclesOut || 0))
        : 0;
    const sR2 = effectiveType === 'Pelabuhan' ? Math.max(0, Math.round(entry.asdpRoda2 || 0)) : 0;
    const sR4 = effectiveType === 'Pelabuhan' ? Math.max(0, Math.round(entry.asdpRoda4 || 0)) : 0;
    const totPax = sArr + sDep;
    const totVeh =
      effectiveType === 'Toll'
        ? totPax
        : effectiveType === 'Pelabuhan'
          ? sR2 + sR4
          : sVIn + sVOut;

    return {
      id: generateSafeId('pax'),
      operationId: activeOperationId || '',
      poskoId: matchingLoc?.id || entry.poskoId || 'simpul-mandiri',
      poskoName: matchingLoc?.name || entry.poskoName || 'Pendataan Simpul Mandiri',
      hubType: effectiveType,
      hubName: cleanHubName,
      logDate: entry.logDate,
      shift: entry.shift,
      arrivals: sArr,
      departures: sDep,
      totalPassengers: totPax,
      vehicleCount: totVeh,
      vehiclesIn: sVIn,
      vehiclesOut: sVOut,
      asdpRoda2: sR2,
      asdpRoda4: sR4,
      reporterName: sanitizeText(entry.reporterName || reporterName || defaultReporterName, FIELD_LIMITS.nameMax),
      isPublished: true,
      notes: sanitizeText(entry.notes || '', FIELD_LIMITS.notesMax),
    };
  };

  const handleApplyExtractedEntry = (entry: ExtractedPassengerDraft) => {
    setError(null);
    const payload = buildPayloadFromDraft(entry);
    setHubType(payload.hubType);
    setHubName(payload.hubName);
    setLinkedPoskoId(payload.poskoId);
    setLinkedPoskoName(payload.poskoName);
    setLogDate(payload.logDate);
    setShift(payload.shift);
    setArrivals(toNumericInputString(payload.arrivals, true));
    setDepartures(toNumericInputString(payload.departures, true));
    setVehiclesIn(toNumericInputString(payload.vehiclesIn ?? 0, true));
    setVehiclesOut(toNumericInputString(payload.vehiclesOut ?? 0, true));
    setAsdpRoda2(toNumericInputString(payload.asdpRoda2 ?? 0, true));
    setAsdpRoda4(toNumericInputString(payload.asdpRoda4 ?? 0, true));
    if (payload.reporterName) {
      setReporterName(payload.reporterName);
    }
    setNotes(payload.notes);
    setSmartApplyNotice(
      `Data ${payload.hubType} "${payload.hubName}" (${payload.logDate} · ${payload.shift}) telah diisi otomatis. Klik "Lanjut" untuk meninjau tiap langkah.`
    );
  };

  const handleSaveBatchExtracted = async (entries: ExtractedPassengerDraft[]) => {
    if (!activeOperationId) {
      throw new Error('Belum ada kegiatan operasi yang aktif.');
    }
    const payloads = entries.map(buildPayloadFromDraft);
    for (let i = 0; i < payloads.length; i++) {
      const errMsg = validatePassengerLogPayload(payloads[i]);
      if (errMsg) {
        throw new Error(`Baris ke-${i + 1} (${payloads[i].hubName}): ${errMsg}`);
      }
    }
    if (onSaveBatch) {
      await onSaveBatch(payloads);
    } else {
      for (const p of payloads) {
        await onSave(p, false);
      }
    }
    onClose();
  };

  const presets = BANTEN_HUB_PRESETS[hubType] || [];
  const inputCls =
    'w-full px-3 py-2.5 text-sm bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600';
  const numInputCls =
    'w-full px-3 py-2.5 text-sm font-mono tabular-nums bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600';

  const wizardSteps: Array<{
    step: 1 | 2 | 3 | 4;
    shortLabel: string;
    title: string;
    description: string;
    Icon: React.ComponentType<{className?: string}>;
  }> = [
    {
      step: 1,
      shortLabel: 'Petugas & Shift',
      title: 'Langkah 1 — Identitas Petugas, Tanggal & Shift',
      description:
        'Isi nama petugas pengambil data, tanggal laporan, dan shift tugas sesuai jadwal operasional. Kolom bertanda * wajib dilengkapi untuk lanjut ke pemilihan lokasi.',
      Icon: UserCheck,
    },
    {
      step: 2,
      shortLabel: 'Simpul & Lokasi',
      title: 'Langkah 2 — Jenis Simpul & Nama Lokasi',
      description:
        'Pilih jenis simpul transportasi dan tentukan nama lokasinya. Jika jenis simpul diganti, nama lokasi akan direset otomatis agar tidak salah titik. Periksa riwayat input di bawah untuk mencegah data ganda.',
      Icon: MapPin,
    },
    {
      step: 3,
      shortLabel: 'Input Angka',
      title: `Langkah 3 — Input Data Angka (${hubType})`,
      description:
        hubType === 'Toll'
          ? 'Masukkan jumlah kendaraan keluar dan masuk gerbang tol pada shift ini. Seluruh kolom wajib diisi (ketik 0 jika tidak ada arus).'
          : hubType === 'Pelabuhan'
            ? 'Masukkan jumlah penumpang pejalan kaki, penumpang dalam kendaraan, serta kendaraan Roda-2 dan Roda ≥ 4 (ASDP). Seluruh kolom wajib diisi (ketik 0 jika tidak ada pergerakan).'
            : hubType === 'Stasiun'
              ? 'Masukkan jumlah kereta datang/berangkat serta penumpang naik/turun. Seluruh kolom wajib diisi (ketik 0 jika tidak ada pergerakan).'
              : `Masukkan jumlah ${hubType === 'Bandara' ? 'pesawat' : 'bus'} datang/berangkat serta penumpang turun/naik. Seluruh kolom wajib diisi (ketik 0 jika tidak ada pergerakan).`,
      Icon: Hash,
    },
    {
      step: 4,
      shortLabel: 'Ringkasan',
      title: 'Langkah 4 — Keterangan Opsional & Ringkasan',
      description:
        'Tambahkan keterangan lapangan bila diperlukan (opsional), lalu periksa kembali seluruh ringkasan data di bawah sebelum menekan tombol Simpan.',
      Icon: ClipboardCheck,
    },
  ];

  const activeStepMeta = wizardSteps[currentStep - 1];
  const progressPercent = (currentStep / 4) * 100;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 dark:bg-black/70 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white dark:bg-[#1E1E24] border-0 sm:border sm:border-slate-200 dark:sm:border-slate-700/80 rounded-none sm:rounded-2xl w-full max-w-xl h-[100dvh] sm:h-auto sm:max-h-[92vh] shadow-xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 pb-3 pt-safe sm:py-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E1E24] shrink-0">
          <div className="min-w-0 pr-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 truncate">
              {editingLog ? 'Koreksi Data Penumpang' : 'Pengisian Data Penumpang'}
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
              {editingLog
                ? `Mengoreksi laporan ${editingLog.hubName} (${editingLog.logDate} · ${editingLog.shift}).`
                : 'Formulir bertahap 4 langkah sesuai standar rekap resmi Dishub Provinsi Banten.'}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setInputGuideOpen(true)}
              className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/70 border border-sky-200 dark:border-sky-800 text-[11px] font-bold text-[#1D4ED8] dark:text-sky-300 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Pedoman Input</span>
              <span className="sm:hidden">Pedoman</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup formulir penumpang"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 4-Step Progress Indicator */}
        <div className="px-4 sm:px-6 pt-3 pb-2.5 bg-slate-50/90 dark:bg-[#16161B] border-b border-slate-200 dark:border-slate-800 shrink-0 space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold text-slate-800 dark:text-slate-100">
              Langkah {currentStep} dari 4
            </span>
            <span className="font-semibold text-sky-700 dark:text-sky-400 tabular-nums">
              {Math.round(progressPercent)}%
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#E55039] transition-all duration-300 ease-out"
              style={{width: `${progressPercent}%`}}
            />
          </div>
          <div className="grid grid-cols-4 gap-1.5 pt-0.5">
            {wizardSteps.map((s) => {
              const isActive = currentStep === s.step;
              const isCompleted =
                (s.step === 1 && isStep1Valid && currentStep > 1) ||
                (s.step === 2 && isStep2Valid && currentStep > 2) ||
                (s.step === 3 && isStep3Valid && currentStep > 3);
              const isReachable = s.step <= maxUnlockedStep;
              return (
                <button
                  key={s.step}
                  type="button"
                  disabled={!isReachable}
                  onClick={() => goToStep(s.step)}
                  className={`flex flex-col items-center gap-1 rounded-lg px-1 py-1.5 transition-colors text-center ${
                    isActive
                      ? 'bg-white dark:bg-[#24242C] border border-[#E55039]/50 shadow-2xs cursor-pointer'
                      : isReachable
                        ? 'hover:bg-white/70 dark:hover:bg-[#24242C]/70 border border-transparent cursor-pointer'
                        : 'opacity-50 border border-transparent cursor-not-allowed'
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold transition-colors ${
                      isCompleted
                        ? 'bg-emerald-600 text-white'
                        : isActive
                          ? 'bg-[#E55039] text-white'
                          : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {isCompleted ? <Check className="w-3.5 h-3.5" /> : s.step}
                  </span>
                  <span
                    className={`text-[10px] leading-tight font-semibold truncate max-w-full ${
                      isActive
                        ? 'text-slate-900 dark:text-slate-100'
                        : isCompleted
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {s.shortLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
          <div ref={bodyScrollRef} className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-4">
            {/* Step Page Title & Description Banner */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/80 dark:bg-[#16161B] px-3.5 py-3 flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-sky-100 dark:bg-sky-950/80 text-sky-700 dark:text-sky-300 flex items-center justify-center shrink-0 mt-0.5">
                <activeStepMeta.Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0 space-y-0.5">
                <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                  {activeStepMeta.title}
                </div>
                <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {activeStepMeta.description}
                </p>
              </div>
            </div>

            {error && (
              <div className="p-3 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800/70 rounded-lg text-sm text-red-800 dark:text-red-200 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* ==================== STEP 1: PETUGAS, TANGGAL, SHIFT ==================== */}
            {currentStep === 1 && (
              <div className="space-y-4">
                {isRestrictedOfficer && !hasAssignedLocations && (
                  <div className="p-3.5 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800/70 rounded-xl text-xs text-red-900 dark:text-red-200 flex items-start gap-2.5">
                    <ShieldAlert className="w-4 h-4 text-red-700 dark:text-red-400 mt-0.5 shrink-0" />
                    <div className="space-y-1">
                      <div className="font-bold">Lokasi Penugasan Belum Ditetapkan</div>
                      <p className="leading-relaxed">
                        Petugas pengisian data hanya dapat mengisi data di lokasi/simpul yang sudah
                        ditetapkan oleh Admin Posko. Hubungi Admin agar nama/NIP Anda dimasukkan ke
                        titik simpul penugasan.
                      </p>
                    </div>
                  </div>
                )}

                {editingOutsideAssignment && (
                  <div className="p-3.5 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 rounded-xl text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
                    <Lock className="w-4 h-4 text-amber-700 dark:text-amber-400 mt-0.5 shrink-0" />
                    <div>
                      Data ini tercatat untuk lokasi <strong>{editingLog?.hubName}</strong> yang
                      berada di luar lokasi penugasan Anda saat ini.
                    </div>
                  </div>
                )}

                {isRestrictedOfficer && selectedAssignedPosko && !editingOutsideAssignment && (
                  <div className="p-3 bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800/70 rounded-xl text-xs text-sky-900 dark:text-sky-200 flex items-start gap-2.5">
                    <Lock className="w-4 h-4 text-sky-700 dark:text-sky-400 mt-0.5 shrink-0" />
                    <div className="space-y-0.5">
                      <div className="font-bold">Lokasi Terkunci Sesuai Penugasan Admin</div>
                      <p>
                        Anda hanya dapat mengisi data untuk titik lokasi tempat Anda ditugaskan (
                        {assignedPoskos.length} lokasi).
                      </p>
                    </div>
                  </div>
                )}

                {editingLog && !editingOutsideAssignment && (
                  <div className="p-3 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/70 rounded-xl text-xs text-indigo-950 dark:text-indigo-200 flex items-start gap-2.5">
                    <Edit3 className="w-4 h-4 text-indigo-700 dark:text-indigo-400 mt-0.5 shrink-0" />
                    <div className="space-y-0.5">
                      <div className="font-bold">Mode Koreksi Data</div>
                      <p>
                        Anda sedang memperbarui laporan tersimpan milik{' '}
                        <strong>{editingLog.reporterName || 'Petugas'}</strong> untuk{' '}
                        <strong>{editingLog.hubName}</strong> ({editingLog.logDate} ·{' '}
                        {editingLog.shift}). Data lain tidak akan tertimpa.
                      </p>
                    </div>
                  </div>
                )}

                {!editingLog && !isBlockedByAssignment && (
                  <PassengerSmartImportSection
                    isExpanded={smartImportExpanded}
                    onToggleExpand={() => setSmartImportExpanded((v) => !v)}
                    initialMode={initialSmartMode}
                    disabled={isSubmitting || isBlockedByAssignment}
                    registeredLocations={registeredLocations}
                    assignedPoskos={assignedPoskos}
                    assignments={assignments}
                    isAdmin={isAdmin}
                    shiftOptions={shiftOptions}
                    defaultShift={defaultShift}
                    defaultReporterName={reporterName || defaultReporterName}
                    onApplyEntry={handleApplyExtractedEntry}
                    onSaveBatch={handleSaveBatchExtracted}
                  />
                )}

                {smartApplyNotice && (
                  <div className="p-3 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                    <span>{smartApplyNotice}</span>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label
                    htmlFor="pax-reporter"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Nama Petugas Pengambil Data <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="pax-reporter"
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.nameMax}
                    value={reporterName}
                    onChange={(e) => setReporterName(e.target.value)}
                    placeholder="Nama petugas pendataan"
                    className={inputCls}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="pax-date"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Tanggal Laporan <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="pax-date"
                      type="date"
                      required
                      value={logDate}
                      onChange={(e) => setLogDate(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2.5 text-sm font-mono bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-xl"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="pax-shift"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Shift Tugas <span className="text-red-500">*</span>
                    </label>
                    <select
                      id="pax-shift"
                      value={shift}
                      onChange={(e) => setShift(e.target.value as ShiftKerja)}
                      className="w-full min-h-[44px] px-3 py-2.5 text-sm bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-xl"
                    >
                      {shiftOptions.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== STEP 2: JENIS SIMPUL, LOKASI & RIWAYAT ==================== */}
            {currentStep === 2 && (
              <div className="space-y-4">
                {isRestrictedOfficer ? (
                  selectedAssignedPosko && (
                    <div className="space-y-3">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="pax-assigned-posko"
                          className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                        >
                          Lokasi Penugasan Anda <span className="text-red-500">*</span>
                        </label>
                        {assignedPoskos.length === 1 ? (
                          <div className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#24242C] border border-slate-300 dark:border-slate-700 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <MapPin className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0" />
                              <div className="min-w-0">
                                <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                                  {selectedAssignedPosko.name}
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                  {selectedAssignedPosko.code} · {selectedAssignedPosko.type}
                                </div>
                              </div>
                            </div>
                            <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-sky-100 dark:bg-sky-900/60 text-sky-800 dark:text-sky-200 shrink-0">
                              Terkunci
                            </span>
                          </div>
                        ) : (
                          <select
                            id="pax-assigned-posko"
                            value={selectedAssignedPosko.id}
                            onChange={(e) => {
                              const picked = assignedPoskos.find((p) => p.id === e.target.value);
                              if (!picked) return;
                              setLinkedPoskoId(picked.id);
                              setLinkedPoskoName(picked.name);
                              setHubName(picked.name);
                              setHubType(resolveDefaultHubTypeForPosko(picked));
                            }}
                            className="w-full min-h-[44px] px-3 py-2.5 text-sm font-semibold bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-xl"
                          >
                            {assignedPoskos.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.code} · {p.name} ({p.type})
                              </option>
                            ))}
                          </select>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                          Jenis Simpul / Lokasi <span className="text-red-500">*</span>
                        </span>
                        {isAssignedHubTypeLocked ? (
                          <div className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#1C1917] dark:bg-sky-600 text-white text-xs font-semibold">
                            <HubIcon type={hubType} />
                            <span>{hubType} (Sesuai Titik Penugasan)</span>
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                            {PASSENGER_HUB_TYPES.map((t) => {
                              const active = hubType === t;
                              return (
                                <button
                                  key={t}
                                  type="button"
                                  onClick={() => setHubType(t)}
                                  className={`min-h-[44px] flex items-center justify-center gap-1.5 px-2.5 py-2.5 text-xs font-semibold rounded-xl border transition-colors cursor-pointer ${
                                    active
                                      ? 'bg-[#1C1917] dark:bg-sky-600 text-white border-[#1C1917] dark:border-sky-500'
                                      : 'bg-white dark:bg-[#24242C] text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                                  }`}
                                >
                                  <HubIcon type={t} />
                                  <span>{t}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  )
                ) : (
                  <>
                    {/* Admin: Full Hub Type Selector & Auto-Reset Location on Change */}
                    <div className="space-y-1.5">
                      <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Jenis Simpul / Lokasi <span className="text-red-500">*</span>
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                        {PASSENGER_HUB_TYPES.map((t) => {
                          const active = hubType === t;
                          return (
                            <button
                              key={t}
                              type="button"
                              onClick={() => {
                                if (t !== hubType) {
                                  setHubType(t);
                                  setHubName('');
                                  setLinkedPoskoId('simpul-mandiri');
                                  setLinkedPoskoName('Pendataan Simpul Mandiri');
                                  setError(null);
                                }
                              }}
                              className={`min-h-[44px] flex items-center justify-center gap-1.5 px-2.5 py-2.5 text-xs font-semibold rounded-xl border transition-colors cursor-pointer ${
                                active
                                  ? 'bg-[#1C1917] dark:bg-sky-600 text-white border-[#1C1917] dark:border-sky-500'
                                  : 'bg-white dark:bg-[#24242C] text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                              }`}
                            >
                              <HubIcon type={t} />
                              <span>{t}</span>
                            </button>
                          );
                        })}
                      </div>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        Mengganti jenis simpul akan mereset otomatis kolom nama lokasi.
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="pax-hub-name"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                      >
                        Nama Lokasi {hubType} <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="pax-hub-name"
                        type="text"
                        required
                        maxLength={FIELD_LIMITS.nameMax}
                        value={hubName}
                        onChange={(e) => {
                          setHubName(e.target.value);
                          setLinkedPoskoId('simpul-mandiri');
                          setLinkedPoskoName('Pendataan Simpul Mandiri');
                        }}
                        placeholder={`Contoh: ${matchingAdminLocations[0]?.name || presets[0] || `${hubType} Utama Banten`}`}
                        className={inputCls}
                      />
                      {matchingAdminLocations.length > 0 && (
                        <div className="space-y-1 pt-1">
                          <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Titik Terdaftar ({hubType})
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {matchingAdminLocations.map((loc) => (
                              <button
                                key={loc.id}
                                type="button"
                                onClick={() => {
                                  setHubName(loc.name);
                                  setLinkedPoskoId(loc.id);
                                  setLinkedPoskoName(loc.name);
                                }}
                                className="px-2 py-1 text-[11px] font-semibold text-sky-800 dark:text-sky-200 bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/70 rounded border border-sky-200 dark:border-sky-800 cursor-pointer"
                              >
                                {loc.code} · {loc.name}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                      {presets.length > 0 && (
                        <div className="space-y-1 pt-1">
                          <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Pilihan Cepat Wilayah Banten
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {presets.map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => {
                                  setHubName(preset);
                                  setLinkedPoskoId('simpul-mandiri');
                                  setLinkedPoskoName('Pendataan Simpul Mandiri');
                                }}
                                className="px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"
                              >
                                {preset}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                )}

                {/* Duplicate Shift Warning */}
                {duplicateShiftLog && (
                  <div className="p-3.5 bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 rounded-xl text-xs text-amber-950 dark:text-amber-100 space-y-2">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                      <div className="space-y-0.5 min-w-0">
                        <div className="font-bold">
                          Data untuk {duplicateShiftLog.hubName} · {duplicateShiftLog.logDate} ·{' '}
                          {duplicateShiftLog.shift} sudah ada!
                        </div>
                        <p className="text-[11px] leading-snug text-amber-900 dark:text-amber-200">
                          {formatExistingMetricSummary(duplicateShiftLog)} (oleh{' '}
                          {duplicateShiftLog.reporterName || 'Petugas'}). Untuk mencegah data
                          ganda/tertimpa, silakan koreksi data lama bila Anda ingin memperbaiki
                          angka.
                        </p>
                      </div>
                    </div>
                    {onSwitchToEdit && canEditExistingLog(duplicateShiftLog) && (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => onSwitchToEdit(duplicateShiftLog)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Koreksi Data Lama</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Existing Entered Data / Input History Panel */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/80 dark:bg-[#16161B] p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                      <History className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                      <span>
                        {logsSameLocationAndDate.length > 0
                          ? `Data Sudah Diinput (${logDate})`
                          : recentLogsForLocation.length > 0
                            ? 'Riwayat Input Sebelumnya di Lokasi Ini'
                            : 'Riwayat Input'}
                      </span>
                    </div>
                    <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                      {(logsSameLocationAndDate.length > 0
                        ? logsSameLocationAndDate
                        : recentLogsForLocation
                      ).length}{' '}
                      data
                    </span>
                  </div>

                  {logsSameLocationAndDate.length === 0 && recentLogsForLocation.length === 0 ? (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Belum ada laporan tersimpan untuk lokasi dan tanggal yang dipilih.
                    </p>
                  ) : (
                    <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                      {(logsSameLocationAndDate.length > 0
                        ? logsSameLocationAndDate
                        : recentLogsForLocation
                      ).map((item) => {
                        const editable = onSwitchToEdit && canEditExistingLog(item);
                        const isSameDateAndShift =
                          item.logDate === logDate &&
                          (item.shift || '').trim().toLowerCase() ===
                            (shift || '').trim().toLowerCase();
                        return (
                          <div
                            key={item.id}
                            className={`rounded-lg border px-2.5 py-2 flex items-start justify-between gap-2 ${
                              isSameDateAndShift
                                ? 'bg-amber-50/90 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700'
                                : 'bg-white dark:bg-[#24242C] border-slate-200 dark:border-slate-700/70'
                            }`}
                          >
                            <div className="min-w-0 space-y-0.5 text-[11px]">
                              <div className="font-bold text-slate-900 dark:text-slate-100 truncate">
                                {item.hubName} · <span className="font-mono">{item.logDate}</span> ·{' '}
                                {item.shift}
                              </div>
                              <div className="text-[10px] font-mono text-slate-700 dark:text-slate-300">
                                {formatExistingMetricSummary(item)}
                              </div>
                              <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                                Oleh: {item.reporterName || 'Petugas'}
                                {item.notes ? ` · ${item.notes}` : ''}
                              </div>
                            </div>
                            {editable && (
                              <button
                                type="button"
                                onClick={() => onSwitchToEdit(item)}
                                className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-sky-50 dark:bg-sky-950/70 hover:bg-sky-100 dark:hover:bg-sky-900 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800 text-[10px] font-bold cursor-pointer"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>Koreksi</span>
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ==================== STEP 3: INPUT ANGKA DINAMIS (MIN. 0) ==================== */}
            {currentStep === 3 && (
              <div className="space-y-4">
                <div className="rounded-xl bg-sky-50/80 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/70 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0 font-semibold text-sky-950 dark:text-sky-100">
                    <HubIcon type={hubType} />
                    <span className="truncate">
                      {hubType} — {effectiveHubNameForCheck}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-sky-800 dark:text-sky-300 shrink-0">
                    {logDate} · {shift}
                  </span>
                </div>

                {(hubType === 'Terminal' || hubType === 'Bandara') && (
                  <div className="space-y-4">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                        1. Kolom Kendaraan ({hubType === 'Bandara' ? 'Pesawat' : 'Bus'})
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label
                            htmlFor="pax-veh-in"
                            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                          >
                            {hubType === 'Bandara' ? 'Pesawat Datang' : 'Bus Datang'}{' '}
                            <span className="text-red-500">*</span>
                          </label>
                          <input
                            id="pax-veh-in"
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            placeholder="Wajib diisi (min. 0)"
                            value={vehiclesIn}
                            onChange={(e) =>
                              setVehiclesIn(sanitizeDigitInput(e.target.value, FIELD_LIMITS.vehicleMax))
                            }
                            className={numInputCls}
                          />
                        </div>
                        <div className="space-y-1">
                          <label
                            htmlFor="pax-veh-out"
                            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                          >
                            {hubType === 'Bandara' ? 'Pesawat Berangkat' : 'Bus Berangkat'}{' '}
                            <span className="text-red-500">*</span>
                          </label>
                          <input
                            id="pax-veh-out"
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            placeholder="Wajib diisi (min. 0)"
                            value={vehiclesOut}
                            onChange={(e) =>
                              setVehiclesOut(
                                sanitizeDigitInput(e.target.value, FIELD_LIMITS.vehicleMax)
                              )
                            }
                            className={numInputCls}
                          />
                        </div>
                      </div>
                    </div>

                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                        2. Kolom Penumpang
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label
                            htmlFor="pax-arrivals"
                            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                          >
                            Penumpang Turun <span className="text-red-500">*</span>
                          </label>
                          <input
                            id="pax-arrivals"
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            placeholder="Wajib diisi (min. 0)"
                            value={arrivals}
                            onChange={(e) =>
                              setArrivals(
                                sanitizeDigitInput(e.target.value, FIELD_LIMITS.passengerMax)
                              )
                            }
                            className={numInputCls}
                          />
                        </div>
                        <div className="space-y-1">
                          <label
                            htmlFor="pax-departures"
                            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                          >
                            Penumpang Naik <span className="text-red-500">*</span>
                          </label>
                          <input
                            id="pax-departures"
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            placeholder="Wajib diisi (min. 0)"
                            value={departures}
                            onChange={(e) =>
                              setDepartures(
                                sanitizeDigitInput(e.target.value, FIELD_LIMITS.passengerMax)
                              )
                            }
                            className={numInputCls}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {hubType === 'Stasiun' && (
                  <div className="space-y-4">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                        1. Jumlah Kereta
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label
                            htmlFor="pax-veh-in"
                            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                          >
                            Kereta Datang <span className="text-red-500">*</span>
                          </label>
                          <input
                            id="pax-veh-in"
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            placeholder="Wajib diisi (min. 0)"
                            value={vehiclesIn}
                            onChange={(e) =>
                              setVehiclesIn(sanitizeDigitInput(e.target.value, FIELD_LIMITS.vehicleMax))
                            }
                            className={numInputCls}
                          />
                        </div>
                        <div className="space-y-1">
                          <label
                            htmlFor="pax-veh-out"
                            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                          >
                            Kereta Berangkat <span className="text-red-500">*</span>
                          </label>
                          <input
                            id="pax-veh-out"
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            placeholder="Wajib diisi (min. 0)"
                            value={vehiclesOut}
                            onChange={(e) =>
                              setVehiclesOut(
                                sanitizeDigitInput(e.target.value, FIELD_LIMITS.vehicleMax)
                              )
                            }
                            className={numInputCls}
                          />
                        </div>
                      </div>
                    </div>

                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                        2. Jumlah Penumpang
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label
                            htmlFor="pax-departures"
                            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                          >
                            Penumpang Naik <span className="text-red-500">*</span>
                          </label>
                          <input
                            id="pax-departures"
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            placeholder="Wajib diisi (min. 0)"
                            value={departures}
                            onChange={(e) =>
                              setDepartures(
                                sanitizeDigitInput(e.target.value, FIELD_LIMITS.passengerMax)
                              )
                            }
                            className={numInputCls}
                          />
                        </div>
                        <div className="space-y-1">
                          <label
                            htmlFor="pax-arrivals"
                            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                          >
                            Penumpang Turun <span className="text-red-500">*</span>
                          </label>
                          <input
                            id="pax-arrivals"
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            placeholder="Wajib diisi (min. 0)"
                            value={arrivals}
                            onChange={(e) =>
                              setArrivals(
                                sanitizeDigitInput(e.target.value, FIELD_LIMITS.passengerMax)
                              )
                            }
                            className={numInputCls}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {hubType === 'Toll' && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Arus Lalu Lintas Kendaraan Jalan Tol ({shift})
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label
                          htmlFor="pax-arrivals"
                          className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                        >
                          Kendaraan Keluar <span className="text-red-500">*</span>
                        </label>
                        <input
                          id="pax-arrivals"
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          placeholder="Wajib diisi (min. 0)"
                          value={arrivals}
                          onChange={(e) =>
                            setArrivals(
                              sanitizeDigitInput(e.target.value, FIELD_LIMITS.passengerMax)
                            )
                          }
                          className={numInputCls}
                        />
                      </div>
                      <div className="space-y-1">
                        <label
                          htmlFor="pax-departures"
                          className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                        >
                          Kendaraan Masuk <span className="text-red-500">*</span>
                        </label>
                        <input
                          id="pax-departures"
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          placeholder="Wajib diisi (min. 0)"
                          value={departures}
                          onChange={(e) =>
                            setDepartures(
                              sanitizeDigitInput(e.target.value, FIELD_LIMITS.passengerMax)
                            )
                          }
                          className={numInputCls}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {hubType === 'Pelabuhan' && (
                  <div className="space-y-4">
                    {editingLog &&
                      editingLog.asdpRoda2 === undefined &&
                      editingLog.asdpRoda4 === undefined &&
                      (editingLog.vehicleCount || 0) > 0 && (
                        <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-900 dark:text-amber-200">
                          Data lama ini menyimpan total kendaraan gabungan{' '}
                          <strong>{editingLog.vehicleCount.toLocaleString('id-ID')} unit</strong>{' '}
                          tanpa pemisahan R2/R≥4. Silakan isi rincian Roda - 2 dan Roda ≥ 4 secara
                          manual.
                        </div>
                      )}
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                        1. Pejalan Kaki dan Dalam Kendaraan (ASDP)
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label
                            htmlFor="pax-arrivals"
                            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                          >
                            Pejalan Kaki <span className="text-red-500">*</span>
                          </label>
                          <input
                            id="pax-arrivals"
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            placeholder="Wajib diisi (min. 0)"
                            value={arrivals}
                            onChange={(e) =>
                              setArrivals(
                                sanitizeDigitInput(e.target.value, FIELD_LIMITS.passengerMax)
                              )
                            }
                            className={numInputCls}
                          />
                        </div>
                        <div className="space-y-1">
                          <label
                            htmlFor="pax-departures"
                            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                          >
                            Penumpang Dalam Kendaraan <span className="text-red-500">*</span>
                          </label>
                          <input
                            id="pax-departures"
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            placeholder="Wajib diisi (min. 0)"
                            value={departures}
                            onChange={(e) =>
                              setDepartures(
                                sanitizeDigitInput(e.target.value, FIELD_LIMITS.passengerMax)
                              )
                            }
                            className={numInputCls}
                          />
                        </div>
                      </div>
                    </div>

                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                        2. Kendaraan Penyeberangan (Roda 2 & Roda &gt;= 4)
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label
                            htmlFor="pax-asdp-r2"
                            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                          >
                            Kendaraan Roda - 2 <span className="text-red-500">*</span>
                          </label>
                          <input
                            id="pax-asdp-r2"
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            placeholder="Wajib diisi (min. 0)"
                            value={asdpRoda2}
                            onChange={(e) =>
                              setAsdpRoda2(
                                sanitizeDigitInput(e.target.value, FIELD_LIMITS.vehicleMax)
                              )
                            }
                            className={numInputCls}
                          />
                        </div>
                        <div className="space-y-1">
                          <label
                            htmlFor="pax-asdp-r4"
                            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                          >
                            Kendaraan Roda &gt;= 4 <span className="text-red-500">*</span>
                          </label>
                          <input
                            id="pax-asdp-r4"
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            placeholder="Wajib diisi (min. 0)"
                            value={asdpRoda4}
                            onChange={(e) =>
                              setAsdpRoda4(
                                sanitizeDigitInput(e.target.value, FIELD_LIMITS.vehicleMax)
                              )
                            }
                            className={numInputCls}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Live Totals Summary Box */}
                <div className="bg-slate-50 dark:bg-[#16161B] border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                      {hubType === 'Toll'
                        ? 'Jumlah Kendaraan Shift Ini'
                        : hubType === 'Pelabuhan'
                          ? 'Total Penumpang ASDP'
                          : 'Total Penumpang (Naik + Turun)'}
                    </span>
                    <span className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {totalPassengers.toLocaleString('id-ID')}{' '}
                      {hubType === 'Toll' ? 'kendaraan' : 'jiwa'}
                    </span>
                  </div>
                  {hubType !== 'Toll' && (
                    <div className="sm:text-right">
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                        {hubType === 'Pelabuhan'
                          ? 'Total Kendaraan (R2 + R>=4)'
                          : hubType === 'Stasiun'
                            ? 'Total Kereta (Datang + Berangkat)'
                            : hubType === 'Bandara'
                              ? 'Total Pesawat (Datang + Berangkat)'
                              : 'Total Bus (Datang + Berangkat)'}
                      </span>
                      <span className="text-lg font-bold font-mono tabular-nums text-sky-700 dark:text-sky-400">
                        {computedVehicleCount.toLocaleString('id-ID')} unit
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ==================== STEP 4: KETERANGAN OPSIONAL & RINGKASAN ==================== */}
            {currentStep === 4 && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="pax-notes"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Keterangan Tambahan (Opsional)
                  </label>
                  <textarea
                    id="pax-notes"
                    rows={3}
                    maxLength={FIELD_LIMITS.notesMax}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Contoh: Arus keberangkatan penumpang padat namun terkendali."
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>

                {duplicateShiftLog && (
                  <div className="p-3 bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 rounded-xl text-xs text-amber-950 dark:text-amber-100 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                    <div className="space-y-1 min-w-0">
                      <div className="font-bold">Perhatian: Data shift yang sama sudah ada</div>
                      <p className="text-[11px] leading-snug text-amber-900 dark:text-amber-200">
                        Menyimpan akan membuat entri baru tambahan untuk{' '}
                        <strong>{duplicateShiftLog.hubName}</strong> ({duplicateShiftLog.logDate} ·{' '}
                        {duplicateShiftLog.shift}).
                      </p>
                    </div>
                  </div>
                )}

                {/* Complete Summary Card */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/80 dark:bg-[#16161B] divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden">
                  {/* Section 1: Petugas, Tanggal, Shift */}
                  <div className="p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        1. Petugas &amp; Jadwal
                      </span>
                      <button
                        type="button"
                        onClick={() => goToStep(1)}
                        className="text-[11px] font-semibold text-sky-700 dark:text-sky-400 hover:underline cursor-pointer"
                      >
                        Ubah
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                      <div>
                        <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                          Petugas
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100 break-words">
                          {reporterName.trim() || '-'}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                          Tanggal
                        </span>
                        <span className="font-semibold font-mono text-slate-900 dark:text-slate-100">
                          {logDate}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                          Shift
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {shift}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Section 2: Jenis Simpul & Lokasi */}
                  <div className="p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        2. Simpul &amp; Lokasi
                      </span>
                      <button
                        type="button"
                        onClick={() => goToStep(2)}
                        className="text-[11px] font-semibold text-sky-700 dark:text-sky-400 hover:underline cursor-pointer"
                      >
                        Ubah
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                          Jenis Simpul
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                          <HubIcon type={hubType} />
                          {hubType}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                          Nama Lokasi
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100 break-words">
                          {effectiveHubNameForCheck.trim() || '-'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Section 3: Rincian Angka */}
                  <div className="p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        3. Rincian Angka ({hubType})
                      </span>
                      <button
                        type="button"
                        onClick={() => goToStep(3)}
                        className="text-[11px] font-semibold text-sky-700 dark:text-sky-400 hover:underline cursor-pointer"
                      >
                        Ubah
                      </button>
                    </div>

                    {hubType === 'Toll' ? (
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="rounded-lg bg-white dark:bg-[#24242C] border border-slate-200 dark:border-slate-700/70 px-3 py-2">
                          <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                            Kendaraan Keluar
                          </span>
                          <span className="font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                            {safeArrivals.toLocaleString('id-ID')}
                          </span>
                        </div>
                        <div className="rounded-lg bg-white dark:bg-[#24242C] border border-slate-200 dark:border-slate-700/70 px-3 py-2">
                          <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                            Kendaraan Masuk
                          </span>
                          <span className="font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                            {safeDepartures.toLocaleString('id-ID')}
                          </span>
                        </div>
                      </div>
                    ) : hubType === 'Pelabuhan' ? (
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="rounded-lg bg-white dark:bg-[#24242C] border border-slate-200 dark:border-slate-700/70 px-3 py-2">
                          <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                            Pejalan Kaki
                          </span>
                          <span className="font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                            {safeArrivals.toLocaleString('id-ID')}
                          </span>
                        </div>
                        <div className="rounded-lg bg-white dark:bg-[#24242C] border border-slate-200 dark:border-slate-700/70 px-3 py-2">
                          <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                            Dalam Kendaraan
                          </span>
                          <span className="font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                            {safeDepartures.toLocaleString('id-ID')}
                          </span>
                        </div>
                        <div className="rounded-lg bg-white dark:bg-[#24242C] border border-slate-200 dark:border-slate-700/70 px-3 py-2">
                          <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                            Kendaraan Roda - 2
                          </span>
                          <span className="font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                            {safeRoda2.toLocaleString('id-ID')}
                          </span>
                        </div>
                        <div className="rounded-lg bg-white dark:bg-[#24242C] border border-slate-200 dark:border-slate-700/70 px-3 py-2">
                          <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                            Kendaraan Roda &gt;= 4
                          </span>
                          <span className="font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                            {safeRoda4.toLocaleString('id-ID')}
                          </span>
                        </div>
                      </div>
                    ) : hubType === 'Stasiun' ? (
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="rounded-lg bg-white dark:bg-[#24242C] border border-slate-200 dark:border-slate-700/70 px-3 py-2">
                          <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                            Kereta Datang
                          </span>
                          <span className="font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                            {safeVehIn.toLocaleString('id-ID')}
                          </span>
                        </div>
                        <div className="rounded-lg bg-white dark:bg-[#24242C] border border-slate-200 dark:border-slate-700/70 px-3 py-2">
                          <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                            Kereta Berangkat
                          </span>
                          <span className="font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                            {safeVehOut.toLocaleString('id-ID')}
                          </span>
                        </div>
                        <div className="rounded-lg bg-white dark:bg-[#24242C] border border-slate-200 dark:border-slate-700/70 px-3 py-2">
                          <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                            Penumpang Naik
                          </span>
                          <span className="font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                            {safeDepartures.toLocaleString('id-ID')}
                          </span>
                        </div>
                        <div className="rounded-lg bg-white dark:bg-[#24242C] border border-slate-200 dark:border-slate-700/70 px-3 py-2">
                          <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                            Penumpang Turun
                          </span>
                          <span className="font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                            {safeArrivals.toLocaleString('id-ID')}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="rounded-lg bg-white dark:bg-[#24242C] border border-slate-200 dark:border-slate-700/70 px-3 py-2">
                          <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                            {hubType === 'Bandara' ? 'Pesawat Datang' : 'Bus Datang'}
                          </span>
                          <span className="font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                            {safeVehIn.toLocaleString('id-ID')}
                          </span>
                        </div>
                        <div className="rounded-lg bg-white dark:bg-[#24242C] border border-slate-200 dark:border-slate-700/70 px-3 py-2">
                          <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                            {hubType === 'Bandara' ? 'Pesawat Berangkat' : 'Bus Berangkat'}
                          </span>
                          <span className="font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                            {safeVehOut.toLocaleString('id-ID')}
                          </span>
                        </div>
                        <div className="rounded-lg bg-white dark:bg-[#24242C] border border-slate-200 dark:border-slate-700/70 px-3 py-2">
                          <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                            Penumpang Turun
                          </span>
                          <span className="font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                            {safeArrivals.toLocaleString('id-ID')}
                          </span>
                        </div>
                        <div className="rounded-lg bg-white dark:bg-[#24242C] border border-slate-200 dark:border-slate-700/70 px-3 py-2">
                          <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                            Penumpang Naik
                          </span>
                          <span className="font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                            {safeDepartures.toLocaleString('id-ID')}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Totals Highlight */}
                    <div className="rounded-lg bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800/70 px-3.5 py-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <span className="text-[10px] font-medium text-sky-800 dark:text-sky-300 block">
                          {hubType === 'Toll'
                            ? 'Total Kendaraan Shift Ini'
                            : hubType === 'Pelabuhan'
                              ? 'Total Penumpang ASDP'
                              : 'Total Penumpang (Naik + Turun)'}
                        </span>
                        <span className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                          {totalPassengers.toLocaleString('id-ID')}{' '}
                          {hubType === 'Toll' ? 'kendaraan' : 'jiwa'}
                        </span>
                      </div>
                      {hubType !== 'Toll' && (
                        <div className="sm:text-right">
                          <span className="text-[10px] font-medium text-sky-800 dark:text-sky-300 block">
                            {hubType === 'Pelabuhan'
                              ? 'Total Kendaraan (R2 + R>=4)'
                              : hubType === 'Stasiun'
                                ? 'Total Kereta'
                                : hubType === 'Bandara'
                                  ? 'Total Pesawat'
                                  : 'Total Bus'}
                          </span>
                          <span className="text-base font-bold font-mono tabular-nums text-sky-700 dark:text-sky-300">
                            {computedVehicleCount.toLocaleString('id-ID')} unit
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Wizard Footer Navigation */}
          <div className="px-4 sm:px-6 pt-2.5 pb-safe sm:py-3.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E1E24] shrink-0 space-y-2">
            {currentStep < 4 && currentMissingFields.length > 0 && (
              <p className="text-[11px] text-amber-700 dark:text-amber-300 font-medium">
                Lengkapi kolom wajib untuk lanjut:{' '}
                <span className="font-semibold">{currentMissingFields.join(', ')}</span>.
              </p>
            )}
            <div className="flex items-center justify-between gap-2.5">
              {currentStep === 1 ? (
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Batal
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handlePrevStep}
                  disabled={isSubmitting}
                  className="min-h-[44px] px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 rounded-xl transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Kembali</span>
                </button>
              )}

              {currentStep < 4 ? (
                <button
                  type="button"
                  onClick={handleNextStep}
                  disabled={!canProceedCurrentStep}
                  className="flex-1 sm:flex-initial min-h-[44px] px-5 py-2 text-sm font-semibold text-white bg-[#1D4E89] hover:bg-[#163D6C] disabled:bg-slate-300 dark:disabled:bg-slate-700 disabled:text-slate-500 dark:disabled:text-slate-400 disabled:cursor-not-allowed rounded-xl transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Lanjut</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={isSubmitting || !isStep3Valid}
                  className="flex-1 sm:flex-initial min-h-[44px] px-5 py-2 text-sm font-semibold text-white bg-[#E55039] hover:bg-[#D1412A] disabled:opacity-50 disabled:cursor-not-allowed rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isSubmitting
                    ? 'Menyimpan...'
                    : editingLog
                      ? 'Simpan Koreksi Data'
                      : duplicateShiftLog
                        ? 'Simpan Sebagai Data Baru'
                        : 'Simpan Data Penumpang'}
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
      <InputGuidelinesModal
        isOpen={inputGuideOpen}
        onClose={() => setInputGuideOpen(false)}
        initialSection="simpul"
      />
    </div>
  );
}
