import React, {useEffect, useState} from 'react';
import {Crosshair, LocateFixed, Plus, ShieldAlert, Trash2, Users, X} from 'lucide-react';
import {
  BANTEN_HUB_PRESETS,
  HOLIDAY_TYPE_OPTIONS,
  HUB_CATEGORY_OPTIONS,
  OFFICER_TASK_ROLES,
  PASSENGER_LOCATION_TYPES,
  POSKO_POST_TYPES,
  SHIFT_OPTIONS,
  isPassengerLocationType,
  type HolidayType,
  type HubCategory,
  type OfficerTaskRole,
  type Operation,
  type OperationStatus,
  type Posko,
  type PoskoAssignment,
  type PoskoType,
  type ShiftKerja,
  type UserBadge,
} from '../types/posko';
import {
  DEFAULT_ATTENDANCE_RADIUS_METERS,
  FIELD_LIMITS,
  clampLat,
  clampLng,
  generateSafeId,
  getTodayDateString,
  sanitizeText,
  validateOperationPayload,
  validatePoskoPayload,
} from '../lib/validation';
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
  officerName: string;
  nip: string;
  officerRole: OfficerTaskRole;
  hubCategory: HubCategory;
  shift: ShiftKerja;
}

export interface OperationFormPayload {
  id: string;
  name: string;
  holidayType: HolidayType;
  startDate: string;
  endDate: string;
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
}

function getDefaultCodePrefix(locationType: PoskoType): string {
  switch (locationType) {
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
    case 'Pos Pantau':
      return 'POS-PNT';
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
  pickedMapCoords,
  onRequestMapPick,
  onSavePosko,
  onSaveOperation,
  operations,
  shiftOptions = SHIFT_OPTIONS,
  registeredUsers = [],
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

  // Assigned officers ("siapa saja petugasnya" — Pengatur Lalu Lintas atau Petugas Pengisian Data)
  const [assignments, setAssignments] = useState<PoskoAssignmentDraft[]>([]);
  const [draftName, setDraftName] = useState('');
  const [draftNip, setDraftNip] = useState('');
  const [draftRole, setDraftRole] = useState<OfficerTaskRole>('Pengatur Lalu Lintas');
  const [draftHub, setDraftHub] = useState<HubCategory>('Jalur Lalu Lintas');
  const [draftShift, setDraftShift] = useState<ShiftKerja>(shiftOptions[0] || SHIFT_OPTIONS[0]);

  // Operation state
  const [opName, setOpName] = useState('');
  const [holidayType, setHolidayType] = useState<HolidayType>('Idul Fitri / Mudik');
  const [startDate, setStartDate] = useState(getTodayDateString());
  const [endDate, setEndDate] = useState(getTodayDateString());
  const [opStatus, setOpStatus] = useState<OperationStatus>('active');

  const [isLocating, setIsLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isDataHub = isPassengerLocationType(type);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setDraftName('');
    setDraftNip('');
    setDraftShift(shiftOptions[0] || SHIFT_OPTIONS[0]);

    if (editingPosko) {
      setOperationId(editingPosko.operationId);
      setCode(editingPosko.code);
      setName(editingPosko.name);
      setType(editingPosko.type);
      setCorridor(editingPosko.corridor);
      setLat(editingPosko.lat);
      setLng(editingPosko.lng);
      setRadiusMeters(editingPosko.radiusMeters);
      setTargetPersonnel(editingPosko.targetPersonnel);
      setCommanderName(editingPosko.commanderName);
      setIsActive(editingPosko.isActive);
      if (isPassengerLocationType(editingPosko.type)) {
        setDraftRole('Pendataan Penumpang');
        setDraftHub(editingPosko.type);
      } else {
        setDraftRole('Pengatur Lalu Lintas');
        setDraftHub('Jalur Lalu Lintas');
      }
      setAssignments(
        existingAssignments.map((a) => ({
          id: a.id,
          officerName: a.officerName,
          nip: a.nip,
          officerRole: a.officerRole,
          hubCategory: a.hubCategory,
          shift: a.shift,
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
      setDraftRole('Pengatur Lalu Lintas');
      setDraftHub('Jalur Lalu Lintas');
      setAssignments([]);
    }

    if (editingOperation) {
      setOpName(editingOperation.name);
      setHolidayType(editingOperation.holidayType);
      setStartDate(editingOperation.startDate);
      setEndDate(editingOperation.endDate);
      setOpStatus(editingOperation.status);
    } else {
      setOpName('');
      setHolidayType('Idul Fitri / Mudik');
      setStartDate(getTodayDateString());
      setEndDate(getTodayDateString());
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
      setDraftRole('Pendataan Penumpang');
      setDraftHub(nextType);
    } else {
      setDraftRole('Pengatur Lalu Lintas');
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

  const handleAddOfficerDraft = () => {
    const cleanName = sanitizeText(draftName, FIELD_LIMITS.nameMax);
    if (cleanName.length < FIELD_LIMITS.nameMin) {
      setError('Masukkan nama petugas minimal 2 karakter sebelum menambahkan.');
      return;
    }
    setError(null);
    setAssignments((prev) => [
      ...prev,
      {
        id: generateSafeId('asg'),
        officerName: cleanName,
        nip: sanitizeText(draftNip, FIELD_LIMITS.nrpMax),
        officerRole: draftRole,
        hubCategory: draftHub,
        shift: draftShift,
      },
    ]);
    setDraftName('');
    setDraftNip('');
  };

  const handleRemoveOfficerDraft = (id: string) => {
    setAssignments((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'operation') {
      const isEditOp = Boolean(editingOperation);
      const payload: OperationFormPayload = {
        id: editingOperation ? editingOperation.id : generateSafeId('ops'),
        name: sanitizeText(opName, FIELD_LIMITS.opNameMax),
        holidayType,
        startDate,
        endDate,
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
      finalAssignments.push({
        id: generateSafeId('asg'),
        officerName: pendingName,
        nip: sanitizeText(draftNip, FIELD_LIMITS.nrpMax),
        officerRole: draftRole,
        hubCategory: draftHub,
        shift: draftShift,
      });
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
                    onChange={(e) => setStartDate(e.target.value)}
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
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm font-mono bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg"
                  />
                </div>
              </div>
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
                  <optgroup label="Pos Pengamanan (Pengatur Lalu Lintas)">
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
                  <input
                    id="pos-cmd"
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.nameMax}
                    value={commanderName}
                    onChange={(e) => setCommanderName(e.target.value)}
                    placeholder="Contoh: Budi Santoso, S.SiT"
                    className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg"
                  />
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
                        ? `Tambahkan petugas pengisian data yang bertugas di ${type} ini. Nama petugas otomatis berwarna biru jika sudah absen hadir dan abu-abu jika belum hadir.`
                        : 'Tambahkan petugas Pengatur Lalu Lintas yang ditempatkan di Pos Pam ini (warna nama berubah biru saat hadir).'}
                    </p>
                  </div>
                </div>

                <div className="bg-slate-50 dark:bg-[#23232B] border border-slate-200 dark:border-[#32323D] rounded-lg p-3 space-y-2.5">
                  <EmployeeDirectorySelect
                    variant="compact"
                    label="Pilih Cepat dari Data Pegawai Dishub Banten"
                    helperText="Cari nama atau NIP pegawai untuk mengisi otomatis kolom petugas di bawah."
                    selectedName={draftName}
                    selectedNip={draftNip}
                    onSelectEmployee={(emp) => {
                      setDraftName(emp.name);
                      setDraftNip(emp.nip);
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
                          setDraftName(picked.displayName);
                          setDraftNip(picked.nrp || '');
                          if (picked.dutyCategory === 'Pendataan Penumpang') {
                            setDraftRole('Pendataan Penumpang');
                          } else if (picked.dutyCategory === 'Pengatur Lalu Lintas') {
                            setDraftRole('Pengatur Lalu Lintas');
                          }
                        }}
                        className="w-full px-3 py-2 text-xs bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] rounded-lg text-slate-700 dark:text-stone-200"
                      >
                        <option value="">
                          + Atau pilih dari akun petugas yang sudah login (opsional)...
                        </option>
                        {registeredUsers.map((u) => (
                          <option key={u.uid} value={u.uid}>
                            {u.displayName} {u.nrp ? `(${u.nrp})` : ''} — {u.dutyCategory}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.nameMax}
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      placeholder="Nama Petugas (contoh: Andi Pratama)"
                      className="px-3 py-2 text-xs bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg"
                    />
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.nrpMax}
                      value={draftNip}
                      onChange={(e) => setDraftNip(e.target.value)}
                      placeholder="NIP / No. Pegawai (opsional)"
                      className="px-3 py-2 text-xs font-mono bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-center">
                    <select
                      aria-label="Peran Petugas"
                      value={draftRole}
                      onChange={(e) => setDraftRole(e.target.value as OfficerTaskRole)}
                      className="px-2.5 py-2 text-xs bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] rounded-lg font-medium text-slate-800 dark:text-stone-100"
                    >
                      {OFFICER_TASK_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r === 'Pendataan Penumpang' ? 'Petugas Pengisian Data' : r}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Kategori Simpul / Jalur"
                      value={draftHub}
                      onChange={(e) => setDraftHub(e.target.value as HubCategory)}
                      className="px-2.5 py-2 text-xs bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] rounded-lg text-slate-700 dark:text-stone-200"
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
                        className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg shrink-0 whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Tambah
                      </button>
                    </div>
                  </div>
                </div>

                {assignments.length > 0 && (
                  <div className="border border-slate-200 dark:border-[#32323D] rounded-lg divide-y divide-slate-200 dark:divide-[#2C2C36] max-h-44 overflow-y-auto">
                    {assignments.map((asg, index) => (
                      <div
                        key={asg.id}
                        className="px-3 py-2 flex items-center justify-between gap-2 text-xs bg-white dark:bg-[#1B1B22]"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-stone-100 truncate">
                            {index + 1}. {asg.officerName}
                            {asg.nip ? (
                              <span className="font-mono font-normal text-slate-500 dark:text-stone-400">
                                {' '}
                                · NIP {asg.nip}
                              </span>
                            ) : null}
                          </div>
                          <div className="text-slate-600 dark:text-stone-400">
                            <span
                              className={
                                asg.officerRole === 'Pengatur Lalu Lintas'
                                  ? 'font-medium text-sky-700 dark:text-sky-400'
                                  : 'font-medium text-emerald-700 dark:text-emerald-400'
                              }
                            >
                              {asg.officerRole === 'Pendataan Penumpang'
                                ? 'Petugas Pengisian Data'
                                : asg.officerRole}
                            </span>{' '}
                            · {asg.hubCategory} · {asg.shift}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveOfficerDraft(asg.id)}
                          aria-label={`Hapus ${asg.officerName}`}
                          className="p-1 text-slate-400 hover:text-red-700 dark:hover:text-red-400 rounded shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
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
