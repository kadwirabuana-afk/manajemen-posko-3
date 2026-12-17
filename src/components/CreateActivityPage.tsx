import React, {useMemo, useRef, useState} from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Calendar,
  Check,
  Clock,
  Copy,
  Crosshair,
  FileSpreadsheet,
  FileText,
  Loader2,
  MapPin,
  Plus,
  Save,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  ACTIVITY_TASK_ROLES,
  HOLIDAY_TYPE_OPTIONS,
  POSKO_TYPE_OPTIONS,
  type ActivityTaskRole,
  type HolidayType,
  type HubCategory,
  type OfficerTaskRole,
  type Operation,
  type OperationStatus,
  type Posko,
  type PoskoType,
} from '../types/posko';
import {BANTEN_POSKO_PRESETS} from '../lib/bantenPoskoPresets';
import {BANTEN_TRAFFIC_CORRIDORS} from '../lib/bantenTraffic';
import {
  DEFAULT_ATTENDANCE_RADIUS_METERS,
  FIELD_LIMITS,
  buildDateRangeList,
  clampLat,
  clampLng,
  formatEffectiveDatesSummary,
  formatShortIndoDateLabel,
  generateSafeId,
  getBantenBoundsWarning,
  normalizeEffectiveDatesList,
  parseCoordPairPaste,
  parseFlexibleDateListInput,
  sanitizeText,
  validateOperationPayload,
  validatePoskoAssignmentPayload,
  validatePoskoPayload,
} from '../lib/validation';
import {
  DEFAULT_ACTIVITY_SHIFT_1_HOURS,
  DEFAULT_ACTIVITY_SHIFT_2_HOURS,
  type ActivityPosAssignmentDraft,
  type ActivityPosDraft,
  type CreateFullActivityPayload,
  type EmployeeMaster,
} from '../services/employeeSync';
import {
  convertExtractedPosListToDrafts,
  parseActivityDocumentFile,
  recomputeExtractedPreviewStats,
  type ExtractedActivityPreview,
  type ExtractedOfficerDraft,
  type ExtractedPosDraft,
} from '../services/activityDocumentParser';
import {
  inspectOfficialEmployeeId,
  normalizeOfficialIdDigits,
} from '../lib/employeeDirectory';
import {EmployeeAutocompleteInput} from './EmployeeAutocompleteInput';
import {
  PoskoPinPickerModal,
  type PoskoPinPickerConfirmResult,
  type PoskoPinPickerInitialData,
} from './PoskoPinPickerModal';

interface CreateActivityPageProps {
  employees: EmployeeMaster[];
  existingOperations: Operation[];
  existingPoskos: Posko[];
  hideNip?: boolean;
  onCancel: () => void;
  onSaveActivity: (payload: CreateFullActivityPayload) => Promise<void>;
}

function posTypeToHubCategory(type: PoskoType): HubCategory {
  if (
    type === 'Stasiun' ||
    type === 'Terminal' ||
    type === 'Pelabuhan' ||
    type === 'Bandara' ||
    type === 'Toll'
  ) {
    return type;
  }
  return 'Jalur Lalu Lintas';
}

function buildShiftLabel(prefix: string, hours: string, fallback: string): string {
  const cleanHours = hours.trim().replace(/\s+/g, ' ');
  const full = cleanHours ? `${prefix} (${cleanHours})` : fallback;
  return sanitizeText(full, 50);
}

export function CreateActivityPage({
  employees,
  existingOperations,
  existingPoskos,
  hideNip = false,
  onCancel,
  onSaveActivity,
}: CreateActivityPageProps) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const plus7Iso = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

  // Section 1: Informasi Umum & Tanggal Efektif (bisa loncat)
  const [name, setName] = useState('');
  const [holidayType, setHolidayType] = useState<HolidayType>('Angkutan Lebaran (Angleb)');
  const [skNumber, setSkNumber] = useState('');
  const [startDate, setStartDate] = useState(todayIso);
  const [endDate, setEndDate] = useState(plus7Iso);
  const [effectiveDates, setEffectiveDates] = useState<string[]>(() =>
    buildDateRangeList(todayIso, plus7Iso, 62)
  );
  const [effectiveDateTextInput, setEffectiveDateTextInput] = useState('');
  const [status, setStatus] = useState<OperationStatus>('active');
  const [shift1Time, setShift1Time] = useState(DEFAULT_ACTIVITY_SHIFT_1_HOURS);
  const [shift2Time, setShift2Time] = useState(DEFAULT_ACTIVITY_SHIFT_2_HOURS);

  // File Import & Preview State
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [parsingFile, setParsingFile] = useState(false);
  const [extractionPreview, setExtractionPreview] = useState<ExtractedActivityPreview | null>(
    null
  );
  const [previewSelectedPosId, setPreviewSelectedPosId] = useState<string | null>(null);
  const [editingPreviewOfficerId, setEditingPreviewOfficerId] = useState<string | null>(null);

  // Section 2: Daftar Pos & Petugas per Pos
  const [posList, setPosList] = useState<ActivityPosDraft[]>([]);
  const [selectedPosId, setSelectedPosId] = useState<string | null>(null);

  // Add Preset / Copy / Custom Pos UI State
  const [selectedPresetCode, setSelectedPresetCode] = useState<string>(
    BANTEN_POSKO_PRESETS[0]?.code || ''
  );
  const [copyFromOperationId, setCopyFromOperationId] = useState<string>('');
  const [customPosOpen, setCustomPosOpen] = useState(false);
  const [editingPosMetadataId, setEditingPosMetadataId] = useState<string | null>(null);

  // Custom / Edit Pos Form State
  const [posCode, setPosCode] = useState('');
  const [posName, setPosName] = useState('');
  const [posType, setPosType] = useState<PoskoType>('Pos Pam');
  const [posCorridor, setPosCorridor] = useState('');
  const [posLat, setPosLat] = useState('-6.120000');
  const [posLng, setPosLng] = useState('106.150000');
  const [posRadius, setPosRadius] = useState(String(DEFAULT_ATTENDANCE_RADIUS_METERS));
  const [posTarget, setPosTarget] = useState('6');
  const [posCommanderName, setPosCommanderName] = useState('');
  const [posCommanderEmployeeId, setPosCommanderEmployeeId] = useState<string | null>(null);
  const [customCoordPasteInput, setCustomCoordPasteInput] = useState('');
  const [pinPickerContext, setPinPickerContext] = useState<{
    target: 'preview_pos' | 'draft_pos' | 'custom_form';
    initialData: PoskoPinPickerInitialData;
  } | null>(null);

  // Add Officer Form State for Selected Pos
  const [officerSourceMode, setOfficerSourceMode] = useState<'dishub' | 'bko'>('dishub');
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeMaster | null>(null);
  const [officerNameInput, setOfficerNameInput] = useState('');
  const [officerNipInput, setOfficerNipInput] = useState('');
  const [externalInstitutionInput, setExternalInstitutionInput] = useState('');
  const [selectedRoles, setSelectedRoles] = useState<ActivityTaskRole[]>([
    'Petugas Gatur Lalin',
  ]);
  const [shiftChoice, setShiftChoice] = useState<'shift1' | 'shift2' | 'both'>('shift1');
  const [patrolCorridorId, setPatrolCorridorId] = useState<string>(
    BANTEN_TRAFFIC_CORRIDORS[0]?.id || ''
  );
  const [assignedDates, setAssignedDates] = useState<string[]>(() =>
    buildDateRangeList(todayIso, plus7Iso, 62)
  );
  const [officerDateQuickInput, setOfficerDateQuickInput] = useState('');
  const [officerNotes, setOfficerNotes] = useState('');

  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const rangeDates = useMemo(
    () => buildDateRangeList(startDate, endDate, 62),
    [startDate, endDate]
  );

  const skippedDates = useMemo(
    () => rangeDates.filter((dt) => !effectiveDates.includes(dt)),
    [rangeDates, effectiveDates]
  );

  const shift1Label = useMemo(
    () => buildShiftLabel('Shift I', shift1Time, 'Shift I (08.00-20.00 WIB)'),
    [shift1Time]
  );
  const shift2Label = useMemo(
    () => buildShiftLabel('Shift II', shift2Time, 'Shift II (20.00-08.00 WIB)'),
    [shift2Time]
  );

  const activePos = useMemo(
    () => posList.find((p) => p.id === selectedPosId) || null,
    [posList, selectedPosId]
  );

  const totalOfficers = useMemo(
    () => posList.reduce((sum, p) => sum + p.assignments.length, 0),
    [posList]
  );

  const previewActivePos = useMemo(
    () =>
      extractionPreview?.posList.find((p) => p.id === previewSelectedPosId) ||
      extractionPreview?.posList[0] ||
      null,
    [extractionPreview, previewSelectedPosId]
  );

  const unrecognizedPreviewPosList = useMemo(
    () => (extractionPreview ? extractionPreview.posList.filter((p) => p.needsCoordinatePin) : []),
    [extractionPreview]
  );

  const unpinnedDraftPosList = useMemo(
    () => posList.filter((p) => p.needsCoordinatePin),
    [posList]
  );

  const customPosBoundsWarning = useMemo(
    () => getBantenBoundsWarning(posLat, posLng),
    [posLat, posLng]
  );

  const syncEffectiveDatesEverywhere = (nextEffective: string[]) => {
    const sorted = normalizeEffectiveDatesList(nextEffective);
    setEffectiveDates(sorted);
    setAssignedDates((prev) => {
      const preserved = prev.filter((d) => sorted.includes(d));
      return preserved.length > 0 ? preserved : sorted;
    });
    setPosList((prev) =>
      prev.map((pos) => ({
        ...pos,
        assignments: pos.assignments.map((asg) => {
          const filtered = asg.assignedDates.filter((d) => sorted.includes(d));
          return {
            ...asg,
            assignedDates: filtered.length > 0 ? filtered : sorted,
          };
        }),
      }))
    );
  };

  const handleDateRangeChange = (nextStart: string, nextEnd: string) => {
    setStartDate(nextStart);
    setEndDate(nextEnd);
    const updatedRange = buildDateRangeList(nextStart, nextEnd, 62);
    if (updatedRange.length > 0) {
      const preserved = effectiveDates.filter((d) => updatedRange.includes(d));
      syncEffectiveDatesEverywhere(preserved.length > 0 ? preserved : updatedRange);
    } else {
      syncEffectiveDatesEverywhere([]);
    }
  };

  const handleToggleEffectiveDate = (isoDate: string) => {
    if (effectiveDates.includes(isoDate)) {
      if (effectiveDates.length <= 1) {
        setFormError('Minimal 1 tanggal efektif kegiatan harus dipilih.');
        return;
      }
      setFormError('');
      syncEffectiveDatesEverywhere(effectiveDates.filter((d) => d !== isoDate));
    } else {
      setFormError('');
      syncEffectiveDatesEverywhere([...effectiveDates, isoDate]);
    }
  };

  const handleApplyEffectiveDateText = () => {
    const parsed = parseFlexibleDateListInput(effectiveDateTextInput, startDate, endDate);
    if (parsed.length === 0) {
      setFormError(
        'Format tanggal tidak dikenali. Contoh valid: "23, 24, 30, 31" atau "24, 25, 26, 27, 28, 30, 31 Desember 2025".'
      );
      return;
    }
    const minDate = parsed[0];
    const maxDate = parsed[parsed.length - 1];
    if (minDate < startDate || maxDate > endDate || buildDateRangeList(startDate, endDate, 62).length === 0) {
      setStartDate(minDate < startDate ? minDate : startDate);
      setEndDate(maxDate > endDate ? maxDate : endDate);
    }
    syncEffectiveDatesEverywhere(parsed);
    setEffectiveDateTextInput('');
    setFormError('');
  };

  const handleApplyOfficerQuickDates = () => {
    const parsed = parseFlexibleDateListInput(
      officerDateQuickInput,
      effectiveDates[0] || startDate,
      effectiveDates[effectiveDates.length - 1] || endDate
    );
    const validInActivity = parsed.filter((d) => effectiveDates.includes(d));
    if (validInActivity.length === 0) {
      setFormError(
        'Tanggal yang dimasukkan tidak termasuk dalam Tanggal Efektif Kegiatan yang aktif.'
      );
      return;
    }
    setAssignedDates(validInActivity);
    setOfficerDateQuickInput('');
    setFormError('');
  };

  // ---------- Document Import & Preview Handlers ----------

  const handlePickDocumentFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setFormError('');
    setParsingFile(true);
    try {
      const preview = await parseActivityDocumentFile(file, employees, existingPoskos);
      setExtractionPreview(preview);
      setPreviewSelectedPosId(preview.posList[0]?.id || null);
      setEditingPreviewOfficerId(null);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Gagal membaca dokumen jadwal kegiatan.'
      );
    } finally {
      setParsingFile(false);
    }
  };

  const updatePreviewPosItem = (
    posId: string,
    updater: (cur: ExtractedPosDraft) => ExtractedPosDraft
  ) => {
    setExtractionPreview((prev) => {
      if (!prev) return prev;
      const nextPosList = prev.posList.map((p) => (p.id === posId ? updater(p) : p));
      return {
        ...prev,
        posList: nextPosList,
        stats: recomputeExtractedPreviewStats(nextPosList),
      };
    });
  };

  const handleLinkPreviewPosToPreset = (posId: string, presetCode: string) => {
    const preset = BANTEN_POSKO_PRESETS.find((p) => p.code === presetCode);
    if (!preset) return;
    updatePreviewPosItem(posId, (cur) => ({
      ...cur,
      matchedPresetCode: preset.code,
      matchedPoskoId: undefined,
      locationMatchStatus: 'matched_preset',
      needsCoordinatePin: false,
      code: preset.code,
      name: preset.name,
      type: preset.type,
      corridor: preset.corridor,
      lat: preset.lat,
      lng: preset.lng,
      radiusMeters: preset.radiusMeters || DEFAULT_ATTENDANCE_RADIUS_METERS,
    }));
  };

  const openPinPickerForPreviewPos = (pos: ExtractedPosDraft) => {
    setPinPickerContext({
      target: 'preview_pos',
      initialData: {
        id: pos.id,
        rawLocation: pos.rawLocation,
        code: pos.code,
        name: pos.name,
        type: pos.type,
        corridor: pos.corridor,
        lat: pos.lat,
        lng: pos.lng,
        radiusMeters: pos.radiusMeters,
        needsCoordinatePin: pos.needsCoordinatePin,
      },
    });
  };

  const openPinPickerForDraftPos = (pos: ActivityPosDraft) => {
    setPinPickerContext({
      target: 'draft_pos',
      initialData: {
        id: pos.id,
        rawLocation: pos.rawImportedLocation || pos.name,
        code: pos.code,
        name: pos.name,
        type: pos.type,
        corridor: pos.corridor,
        lat: pos.lat,
        lng: pos.lng,
        radiusMeters: pos.radiusMeters,
        needsCoordinatePin: pos.needsCoordinatePin,
      },
    });
  };

  const openPinPickerForCustomForm = () => {
    const parsedLat = Number(posLat);
    const parsedLng = Number(posLng);
    const parsedRad = Number(posRadius);
    setPinPickerContext({
      target: 'custom_form',
      initialData: {
        id: editingPosMetadataId || 'custom_form_draft',
        code: posCode || 'POS-NEW',
        name: posName || 'Posko Baru',
        type: posType,
        corridor: posCorridor || 'Provinsi Banten',
        lat: Number.isFinite(parsedLat) ? parsedLat : -6.12,
        lng: Number.isFinite(parsedLng) ? parsedLng : 106.1503,
        radiusMeters: Number.isFinite(parsedRad) ? parsedRad : DEFAULT_ATTENDANCE_RADIUS_METERS,
        needsCoordinatePin: !editingPosMetadataId,
      },
    });
  };

  const handleConfirmPinPicker = (result: PoskoPinPickerConfirmResult) => {
    if (!pinPickerContext) return;

    if (pinPickerContext.target === 'preview_pos') {
      updatePreviewPosItem(result.id, (cur) => ({
        ...cur,
        code: result.code,
        name: result.name,
        type: result.type,
        corridor: result.corridor,
        lat: result.lat,
        lng: result.lng,
        radiusMeters: result.radiusMeters,
        matchedPresetCode: result.linkedPresetCode,
        matchedPoskoId: result.linkedExistingPoskoId,
        locationMatchStatus: result.linkedPresetCode
          ? 'matched_preset'
          : result.linkedExistingPoskoId
            ? 'matched_existing'
            : 'manual_pinned',
        needsCoordinatePin: false,
      }));
    } else if (pinPickerContext.target === 'draft_pos') {
      setPosList((prev) =>
        prev.map((item) =>
          item.id === result.id
            ? {
                ...item,
                code: result.code,
                name: result.name,
                type: result.type,
                corridor: result.corridor,
                lat: result.lat,
                lng: result.lng,
                radiusMeters: result.radiusMeters,
                needsCoordinatePin: false,
              }
            : item
        )
      );
      if (editingPosMetadataId === result.id && customPosOpen) {
        setPosCode(result.code);
        setPosName(result.name);
        setPosType(result.type);
        setPosCorridor(result.corridor);
        setPosLat(String(result.lat));
        setPosLng(String(result.lng));
        setPosRadius(String(result.radiusMeters));
      }
    } else if (pinPickerContext.target === 'custom_form') {
      setPosCode(result.code);
      setPosName(result.name);
      setPosType(result.type);
      setPosCorridor(result.corridor);
      setPosLat(String(result.lat));
      setPosLng(String(result.lng));
      setPosRadius(String(result.radiusMeters));
    }

    setPinPickerContext(null);
  };

  const handleApplyCustomCoordPaste = () => {
    const parsed = parseCoordPairPaste(customCoordPasteInput);
    if (!parsed) {
      setFormError('Format tempel koordinat tidak valid. Contoh: -6.120000, 106.150300');
      return;
    }
    const la = Number(parsed.lat);
    const ln = Number(parsed.lng);
    if (!Number.isFinite(la) || la < -90 || la > 90 || !Number.isFinite(ln) || ln < -180 || ln > 180) {
      setFormError('Nilai koordinat di luar rentang Latitude/Longitude yang valid.');
      return;
    }
    setPosLat(String(clampLat(la)));
    setPosLng(String(clampLng(ln)));
    setCustomCoordPasteInput('');
    setFormError('');
  };

  const updatePreviewPosOfficer = (
    posId: string,
    officerId: string,
    updater: (cur: ExtractedOfficerDraft) => ExtractedOfficerDraft
  ) => {
    setExtractionPreview((prev) => {
      if (!prev) return prev;
      const nextPosList = prev.posList.map((p) =>
        p.id === posId
          ? {
              ...p,
              assignments: p.assignments.map((a) => (a.id === officerId ? updater(a) : a)),
            }
          : p
      );
      return {
        ...prev,
        posList: nextPosList,
        stats: recomputeExtractedPreviewStats(nextPosList),
      };
    });
  };

  const removePreviewPosOfficer = (posId: string, officerId: string) => {
    setExtractionPreview((prev) => {
      if (!prev) return prev;
      const nextPosList = prev.posList.map((p) =>
        p.id === posId
          ? {...p, assignments: p.assignments.filter((a) => a.id !== officerId)}
          : p
      );
      return {
        ...prev,
        posList: nextPosList,
        stats: recomputeExtractedPreviewStats(nextPosList),
      };
    });
  };

  const handleTogglePreviewEffectiveDate = (isoDate: string) => {
    setExtractionPreview((prev) => {
      if (!prev) return prev;
      const exists = prev.effectiveDates.includes(isoDate);
      if (exists && prev.effectiveDates.length <= 1) return prev;
      const nextDates = normalizeEffectiveDatesList(
        exists
          ? prev.effectiveDates.filter((d) => d !== isoDate)
          : [...prev.effectiveDates, isoDate]
      );
      return {
        ...prev,
        effectiveDates: nextDates,
        startDate: nextDates[0] || prev.startDate,
        endDate: nextDates[nextDates.length - 1] || prev.endDate,
      };
    });
  };

  const handleApplyExtractionPreview = () => {
    if (!extractionPreview) return;
    const cleanEffective = normalizeEffectiveDatesList(extractionPreview.effectiveDates);
    const drafts = convertExtractedPosListToDrafts(
      extractionPreview.posList,
      extractionPreview.shift1Time,
      extractionPreview.shift2Time,
      cleanEffective
    );

    setName(extractionPreview.name);
    setHolidayType(extractionPreview.holidayType);
    setSkNumber(extractionPreview.skNumber);
    setStartDate(extractionPreview.startDate);
    setEndDate(extractionPreview.endDate);
    setEffectiveDates(cleanEffective);
    setShift1Time(extractionPreview.shift1Time);
    setShift2Time(extractionPreview.shift2Time);
    setPosList(drafts);
    setSelectedPosId(drafts[0]?.id || null);
    setAssignedDates(cleanEffective);
    setExtractionPreview(null);
    setEditingPreviewOfficerId(null);
    setFormError('');
  };

  // ---------- Pos & Officer Manual Handlers ----------

  const resetOfficerForm = (keepDates = true) => {
    setSelectedEmployee(null);
    setOfficerNameInput('');
    setOfficerNipInput('');
    setExternalInstitutionInput('');
    setSelectedRoles(
      officerSourceMode === 'bko' ? ['Petugas BKO'] : ['Petugas Gatur Lalin']
    );
    setShiftChoice('shift1');
    setOfficerNotes('');
    if (!keepDates) {
      setAssignedDates(effectiveDates);
    }
  };

  const handleAddPresetPos = () => {
    const preset = BANTEN_POSKO_PRESETS.find((p) => p.code === selectedPresetCode);
    if (!preset) return;
    if (posList.some((p) => p.code.toLowerCase() === preset.code.toLowerCase())) {
      setFormError(`Pos ${preset.code} (${preset.name}) sudah ada dalam daftar kegiatan.`);
      return;
    }
    const newPos: ActivityPosDraft = {
      id: generateSafeId('pos'),
      code: preset.code,
      name: preset.name,
      type: preset.type,
      corridor: preset.corridor,
      lat: preset.lat,
      lng: preset.lng,
      radiusMeters: preset.radiusMeters,
      targetPersonnel: preset.targetPersonnel,
      commanderName: preset.commanderName,
      isActive: true,
      assignments: [],
    };
    setPosList((prev) => [...prev, newPos]);
    setSelectedPosId(newPos.id);
    setFormError('');
  };

  const handleLoadAllBantenPresets = () => {
    const existingCodes = new Set(posList.map((p) => p.code.toLowerCase()));
    const additions: ActivityPosDraft[] = [];
    for (const preset of BANTEN_POSKO_PRESETS) {
      if (existingCodes.has(preset.code.toLowerCase())) continue;
      additions.push({
        id: generateSafeId('pos'),
        code: preset.code,
        name: preset.name,
        type: preset.type,
        corridor: preset.corridor,
        lat: preset.lat,
        lng: preset.lng,
        radiusMeters: preset.radiusMeters,
        targetPersonnel: preset.targetPersonnel,
        commanderName: preset.commanderName,
        isActive: true,
        assignments: [],
      });
    }
    if (additions.length === 0) {
      setFormError('Seluruh 33 Pos preset Dishub Banten sudah ditambahkan.');
      return;
    }
    setPosList((prev) => [...prev, ...additions]);
    if (!selectedPosId && additions[0]) {
      setSelectedPosId(additions[0].id);
    }
    setFormError('');
  };

  const handleCopyPosFromOperation = () => {
    if (!copyFromOperationId) return;
    const sourcePoskos = existingPoskos.filter((p) => p.operationId === copyFromOperationId);
    if (sourcePoskos.length === 0) {
      setFormError('Kegiatan sumber tidak memiliki daftar Pos.');
      return;
    }
    const existingKeys = new Set(posList.map((p) => p.code.toLowerCase()));
    const additions: ActivityPosDraft[] = [];
    for (const src of sourcePoskos) {
      if (existingKeys.has(src.code.toLowerCase())) continue;
      additions.push({
        id: generateSafeId('pos'),
        code: src.code,
        name: src.name,
        type: src.type,
        corridor: src.corridor,
        lat: src.lat,
        lng: src.lng,
        radiusMeters: src.radiusMeters,
        targetPersonnel: src.targetPersonnel,
        commanderName: src.commanderName,
        isActive: true,
        assignments: [],
      });
    }
    if (additions.length === 0) {
      setFormError('Semua Pos dari kegiatan tersebut sudah ada di daftar.');
      return;
    }
    setPosList((prev) => [...prev, ...additions]);
    if (!selectedPosId && additions[0]) {
      setSelectedPosId(additions[0].id);
    }
    setFormError('');
  };

  const openCustomPosCreator = () => {
    setEditingPosMetadataId(null);
    const nextIndex = posList.length + 1;
    setPosCode(`POS-${String(nextIndex).padStart(2, '0')}`);
    setPosName('');
    setPosType('Pos Pam');
    setPosCorridor('');
    setPosLat('-6.120000');
    setPosLng('106.150000');
    setPosRadius(String(DEFAULT_ATTENDANCE_RADIUS_METERS));
    setPosTarget('6');
    setPosCommanderName('');
    setPosCommanderEmployeeId(null);
    setCustomPosOpen(true);
  };

  const openEditPosMetadata = (pos: ActivityPosDraft) => {
    setEditingPosMetadataId(pos.id);
    setPosCode(pos.code);
    setPosName(pos.name);
    setPosType(pos.type);
    setPosCorridor(pos.corridor);
    setPosLat(String(pos.lat));
    setPosLng(String(pos.lng));
    setPosRadius(String(pos.radiusMeters));
    setPosTarget(String(pos.targetPersonnel));
    setPosCommanderName(pos.commanderName);
    setPosCommanderEmployeeId(pos.commanderEmployeeId || null);
    setCustomPosOpen(true);
  };

  const handleSavePosMetadata = () => {
    const cleanCode = sanitizeText(posCode.toUpperCase(), FIELD_LIMITS.codeMax);
    const cleanName = sanitizeText(posName, FIELD_LIMITS.nameMax);
    const cleanCorridor = sanitizeText(posCorridor, FIELD_LIMITS.corridorMax);
    const cleanCommander = sanitizeText(
      posCommanderName || 'Koordinator Posko',
      FIELD_LIMITS.nameMax
    );
    const numLat = Number(posLat);
    const numLng = Number(posLng);
    const numRadius = Math.max(
      FIELD_LIMITS.radiusMin,
      Math.min(FIELD_LIMITS.radiusMax, Math.round(Number(posRadius) || 100))
    );
    const numTarget = Math.max(
      FIELD_LIMITS.targetMin,
      Math.min(FIELD_LIMITS.targetMax, Math.round(Number(posTarget) || 4))
    );

    const candidateId = editingPosMetadataId || generateSafeId('pos');
    const err = validatePoskoPayload({
      id: candidateId,
      operationId: 'op_preview',
      code: cleanCode,
      name: cleanName,
      type: posType,
      corridor: cleanCorridor,
      lat: numLat,
      lng: numLng,
      radiusMeters: numRadius,
      targetPersonnel: numTarget,
      commanderName: cleanCommander,
    });
    if (err) {
      setFormError(err);
      return;
    }

    if (editingPosMetadataId) {
      setPosList((prev) =>
        prev.map((item) =>
          item.id === editingPosMetadataId
            ? {
                ...item,
                code: cleanCode,
                name: cleanName,
                type: posType,
                corridor: cleanCorridor,
                lat: Number(numLat.toFixed(6)),
                lng: Number(numLng.toFixed(6)),
                radiusMeters: numRadius,
                targetPersonnel: numTarget,
                commanderName: cleanCommander,
                commanderEmployeeId: posCommanderEmployeeId || undefined,
                needsCoordinatePin: false,
              }
            : item
        )
      );
      setSelectedPosId(editingPosMetadataId);
    } else {
      const created: ActivityPosDraft = {
        id: candidateId,
        code: cleanCode,
        name: cleanName,
        type: posType,
        corridor: cleanCorridor,
        lat: Number(numLat.toFixed(6)),
        lng: Number(numLng.toFixed(6)),
        radiusMeters: numRadius,
        targetPersonnel: numTarget,
        commanderName: cleanCommander,
        commanderEmployeeId: posCommanderEmployeeId || undefined,
        isActive: true,
        assignments: [],
      };
      setPosList((prev) => [...prev, created]);
      setSelectedPosId(created.id);
    }

    setCustomPosOpen(false);
    setEditingPosMetadataId(null);
    setFormError('');
  };

  const handleRemovePos = (posId: string) => {
    setPosList((prev) => {
      const next = prev.filter((p) => p.id !== posId);
      if (selectedPosId === posId) {
        setSelectedPosId(next[0]?.id || null);
      }
      return next;
    });
  };

  const handleToggleRole = (role: ActivityTaskRole) => {
    setSelectedRoles((prev) => {
      if (prev.includes(role)) {
        if (prev.length === 1) return prev;
        return prev.filter((r) => r !== role);
      }
      return [...prev, role];
    });
    if (role === 'Petugas BKO') {
      setOfficerSourceMode('bko');
    }
  };

  const handleToggleDate = (isoDate: string) => {
    setAssignedDates((prev) =>
      prev.includes(isoDate) ? prev.filter((d) => d !== isoDate) : [...prev, isoDate].sort()
    );
  };

  const handleAddOfficerToPos = () => {
    if (!activePos) {
      setFormError('Pilih salah satu Pos di panel kiri terlebih dahulu.');
      return;
    }

    const isBko =
      officerSourceMode === 'bko' || selectedRoles.includes('Petugas BKO');
    const resolvedName =
      officerSourceMode === 'dishub' && selectedEmployee
        ? selectedEmployee.fullName
        : sanitizeText(officerNameInput, FIELD_LIMITS.nameMax);
    const resolvedNip =
      officerSourceMode === 'dishub' && selectedEmployee
        ? normalizeOfficialIdDigits(selectedEmployee.nipOrNiPppk)
        : normalizeOfficialIdDigits(sanitizeText(officerNipInput, FIELD_LIMITS.nrpMax));
    const resolvedInstitution = isBko
      ? sanitizeText(externalInstitutionInput, FIELD_LIMITS.institutionMax)
      : 'Dinas Perhubungan Provinsi Banten';

    const effectiveRoles: OfficerTaskRole[] =
      selectedRoles.length > 0
        ? selectedRoles
        : [isBko ? 'Petugas BKO' : 'Petugas Gatur Lalin'];

    const shiftString =
      shiftChoice === 'shift1'
        ? shift1Label
        : shiftChoice === 'shift2'
          ? shift2Label
          : 'Keduanya (Shift I & II)';

    const matchedCorridor = effectiveRoles.includes('Petugas Patroli')
      ? BANTEN_TRAFFIC_CORRIDORS.find((c) => c.id === patrolCorridorId)
      : undefined;

    const draftId = generateSafeId('asg');
    const validationErr = validatePoskoAssignmentPayload({
      id: draftId,
      operationId: 'op_preview',
      poskoId: activePos.id,
      officerName: resolvedName,
      officerRole: effectiveRoles[0],
      officerRoles: effectiveRoles,
      isBko,
      externalInstitution: isBko ? resolvedInstitution : undefined,
      hubCategory: posTypeToHubCategory(activePos.type),
      shift: shiftString,
    });

    if (validationErr) {
      setFormError(validationErr);
      return;
    }

    if (officerSourceMode === 'dishub' && !selectedEmployee && resolvedName.length < 2) {
      setFormError('Pilih pegawai Dishub dari autocomplete atau isi nama petugas.');
      return;
    }

    const scopedDates = assignedDates.filter((d) => effectiveDates.includes(d));
    const newAssignment: ActivityPosAssignmentDraft = {
      id: draftId,
      employeeId:
        officerSourceMode === 'dishub' && selectedEmployee ? selectedEmployee.id : null,
      officerName: resolvedName,
      nip: resolvedNip,
      agency: resolvedInstitution,
      isBko,
      externalInstitution: isBko ? resolvedInstitution : undefined,
      officerRole: effectiveRoles[0],
      officerRoles: effectiveRoles,
      officialId: selectedEmployee?.officialId,
      jabatan: selectedEmployee?.positionTitle,
      unit: selectedEmployee?.unit,
      hubCategory: posTypeToHubCategory(activePos.type),
      shift: shiftString,
      assignedDates:
        scopedDates.length > 0
          ? [...scopedDates].sort().slice(0, 62)
          : effectiveDates.slice(0, 62),
      patrolCorridorId: matchedCorridor?.id,
      patrolCorridorName: matchedCorridor?.name,
      notes: sanitizeText(officerNotes, FIELD_LIMITS.notesMax),
    };

    setPosList((prev) =>
      prev.map((p) =>
        p.id === activePos.id
          ? {...p, assignments: [...p.assignments, newAssignment]}
          : p
      )
    );
    resetOfficerForm(true);
    setFormError('');
  };

  const handleRemoveOfficerFromPos = (posId: string, assignmentId: string) => {
    setPosList((prev) =>
      prev.map((p) =>
        p.id === posId
          ? {...p, assignments: p.assignments.filter((a) => a.id !== assignmentId)}
          : p
      )
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const operationId = generateSafeId('ops');
    const cleanName = sanitizeText(name, FIELD_LIMITS.opNameMax);
    const cleanSk = sanitizeText(skNumber, FIELD_LIMITS.skNumberMax);
    const cleanEffective = normalizeEffectiveDatesList(effectiveDates, startDate, endDate);

    const opErr = validateOperationPayload({
      id: operationId,
      name: cleanName,
      holidayType,
      skNumber: cleanSk,
      shift1Time: shift1Time.trim(),
      shift2Time: shift2Time.trim(),
      startDate,
      endDate,
      effectiveDates: cleanEffective,
      status,
    });
    if (opErr) {
      setFormError(opErr);
      return;
    }

    if (posList.length === 0) {
      setFormError(
        'Tambahkan minimal 1 Pos / Lokasi Penugasan sebelum menyimpan kegiatan.'
      );
      return;
    }

    setSubmitting(true);
    try {
      await onSaveActivity({
        id: operationId,
        name: cleanName,
        holidayType,
        skNumber: cleanSk,
        startDate,
        endDate,
        effectiveDates: cleanEffective,
        status,
        shift1Time: sanitizeText(shift1Time, 50),
        shift2Time: sanitizeText(shift2Time, 50),
        posList,
      });
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal menyimpan kegiatan operasional.'
      );
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF4EB] dark:bg-[#141418] text-slate-900 dark:text-stone-100 flex flex-col">
      {/* Hidden Multi-Format File Picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.xlsx,.xls,.csv,.docx"
        onChange={handlePickDocumentFile}
        className="hidden"
      />

      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#1E1E24]/95 backdrop-blur border-b border-slate-200 dark:border-[#2E2E38]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-stone-200 bg-slate-100 dark:bg-[#2A2A35] hover:bg-slate-200 dark:hover:bg-[#343442] rounded-lg transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Kembali</span>
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-stone-100 truncate">
                Buat Kegiatan Operasional Baru
              </h1>
              <div className="text-xs text-slate-500 dark:text-stone-400 flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                <span>{posList.length} Pos penugasan</span>
                <span aria-hidden="true">·</span>
                <span>{totalOfficers} Petugas terjadwal</span>
                {effectiveDates.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{effectiveDates.length} Hari efektif</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={parsingFile || submitting}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-800 dark:text-stone-100 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/50 disabled:opacity-60 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              {parsingFile ? (
                <Loader2 className="w-4 h-4 animate-spin text-amber-700 dark:text-amber-300" />
              ) : (
                <Upload className="w-4 h-4 text-amber-700 dark:text-amber-300" />
              )}
              <span>
                {parsingFile ? 'Membaca Dokumen...' : 'Generate dari File'}
              </span>
            </button>
            <button
              type="button"
              onClick={onCancel}
              disabled={submitting}
              className="px-4 py-2 text-xs sm:text-sm font-medium text-slate-700 dark:text-stone-300 bg-white dark:bg-[#25252E] border border-slate-300 dark:border-[#3A3A47] hover:bg-slate-50 dark:hover:bg-[#2E2E3A] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#C23B26] hover:bg-[#A6311E] disabled:opacity-60 rounded-lg shadow-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              <Save className="w-4 h-4" />
              <span>{submitting ? 'Menyimpan Kegiatan...' : 'Simpan Kegiatan'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 space-y-6">
        {formError && (
          <div className="px-4 py-3 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-xl text-xs sm:text-sm font-medium text-rose-800 dark:text-rose-200 flex items-start justify-between gap-3">
            <span>{formError}</span>
            <button
              type="button"
              onClick={() => setFormError('')}
              className="text-rose-600 dark:text-rose-300 hover:underline text-xs font-semibold shrink-0 cursor-pointer"
            >
              Tutup
            </button>
          </div>
        )}

        {/* Section 1: Informasi Umum, Tanggal Efektif (Bisa Loncat) & Shift */}
        <section className="bg-white dark:bg-[#1E1E24] border border-slate-200 dark:border-[#2E2E38] rounded-xl p-4 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-[#2C2C36] pb-3">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-stone-100">
                01. Informasi Kegiatan &amp; Jadwal Shift
              </h2>
              <p className="text-xs text-slate-500 dark:text-stone-400 mt-0.5">
                Isi manual atau gunakan <span className="font-semibold">Generate dari File</span>{' '}
                (PDF SK, XLSX, CSV, atau DOCX) untuk mengisi daftar Pos, petugas, dan jadwal loncat
                secara otomatis.
              </p>
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={parsingFile}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-stone-200 bg-slate-100 dark:bg-[#262630] hover:bg-slate-200 dark:hover:bg-[#31313D] rounded-lg transition-colors cursor-pointer shrink-0"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#C23B26]" />
              <span>Impor PDF / XLSX / CSV / DOCX</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-stone-200 mb-1">
                Nama Kegiatan Operasional <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={FIELD_LIMITS.opNameMax}
                placeholder="Misal: Operasi Angkutan Lebaran 2026 / Gatur Lalin Harian"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C23B26]/20 focus:border-[#C23B26]"
              />
            </div>

            <div className="md:col-span-4">
              <label className="block text-xs font-semibold text-slate-700 dark:text-stone-200 mb-1">
                Jenis Kegiatan
              </label>
              <select
                value={holidayType}
                onChange={(e) => setHolidayType(e.target.value as HolidayType)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C23B26]/20 focus:border-[#C23B26]"
              >
                {HOLIDAY_TYPE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 dark:text-stone-200 mb-1">
                Status Kegiatan
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as OperationStatus)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C23B26]/20 focus:border-[#C23B26]"
              >
                <option value="active">Aktif Berjalan</option>
                <option value="planned">Terjadwal</option>
                <option value="completed">Selesai</option>
                <option value="archived">Diarsipkan</option>
              </select>
            </div>

            <div className="md:col-span-4">
              <label className="block text-xs font-semibold text-slate-700 dark:text-stone-200 mb-1">
                Dasar / Nomor SK (Opsional)
              </label>
              <div className="relative">
                <FileText className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={skNumber}
                  onChange={(e) => setSkNumber(e.target.value)}
                  maxLength={FIELD_LIMITS.skNumberMax}
                  placeholder="Misal: 551.1/Kep.112-Dishub/2026"
                  className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-[#C23B26]/20 focus:border-[#C23B26]"
                />
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-stone-200 mb-1">
                Tanggal Mulai
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => handleDateRangeChange(e.target.value, endDate)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#C23B26]/20 focus:border-[#C23B26]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-stone-200 mb-1">
                Tanggal Selesai
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => handleDateRangeChange(startDate, e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#C23B26]/20 focus:border-[#C23B26]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-stone-200 mb-1">
                Jam Shift I
              </label>
              <div className="relative">
                <Clock className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={shift1Time}
                  onChange={(e) => setShift1Time(e.target.value)}
                  maxLength={35}
                  placeholder="08.00 - 20.00 WIB"
                  className="w-full pl-8 pr-2.5 py-2 text-sm bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#C23B26]/20 focus:border-[#C23B26]"
                />
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-stone-200 mb-1">
                Jam Shift II
              </label>
              <div className="relative">
                <Clock className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={shift2Time}
                  onChange={(e) => setShift2Time(e.target.value)}
                  maxLength={35}
                  placeholder="20.00 - 08.00 WIB"
                  className="w-full pl-8 pr-2.5 py-2 text-sm bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#C23B26]/20 focus:border-[#C23B26]"
                />
              </div>
            </div>
          </div>

          {/* Non-Consecutive / Jumping Effective Dates Selector */}
          <div className="bg-slate-50/90 dark:bg-[#18181D] border border-slate-200 dark:border-[#2E2E38] rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <label className="text-xs font-bold text-slate-800 dark:text-stone-100 inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#C23B26]" />
                  <span>
                    Tanggal Efektif Pelaksanaan (Bisa Loncat / Tidak Beruntun)
                  </span>
                </label>
                <p className="text-[11px] text-slate-500 dark:text-stone-400 mt-0.5">
                  Klik tanggal untuk mengaktifkan/melewati hari, atau tempel daftar tanggal
                  yang dipisah koma (misal <span className="font-mono">23, 24, 30, 31</span>).
                  Daftar hari pada bagian 03. Penugasan Petugas akan mengikuti tanggal efektif ini.
                </p>
              </div>

              <div className="flex items-center gap-2 text-xs shrink-0">
                <span className="font-semibold text-slate-700 dark:text-stone-200 tabular-nums">
                  {effectiveDates.length} hari aktif
                </span>
                {rangeDates.length > 0 && effectiveDates.length < rangeDates.length && (
                  <button
                    type="button"
                    onClick={() => syncEffectiveDatesEverywhere(rangeDates)}
                    className="font-semibold text-[#C23B26] hover:underline cursor-pointer"
                  >
                    Pilih Semua Rentang
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={effectiveDateTextInput}
                onChange={(e) => setEffectiveDateTextInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleApplyEffectiveDateText();
                  }
                }}
                placeholder="Tempel / ketik tanggal efektif: misal 23, 24, 30, 31 atau 24, 25, 26, 27, 28, 30, 31 Des 2025"
                className="flex-1 min-w-[240px] px-3 py-1.5 text-xs bg-white dark:bg-[#1E1E24] border border-slate-300 dark:border-[#3A3A47] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C23B26]/20"
              />
              <button
                type="button"
                onClick={handleApplyEffectiveDateText}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 dark:bg-[#C23B26] hover:bg-slate-800 dark:hover:bg-[#A6311E] rounded-lg transition-colors cursor-pointer shrink-0"
              >
                Terapkan Daftar Tanggal
              </button>
            </div>

            {rangeDates.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1 max-h-36 overflow-y-auto">
                {rangeDates.map((dt) => {
                  const active = effectiveDates.includes(dt);
                  return (
                    <button
                      key={dt}
                      type="button"
                      onClick={() => handleToggleEffectiveDate(dt)}
                      title={active ? 'Klik untuk melewati tanggal ini' : 'Klik untuk mengaktifkan tanggal ini'}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono tabular-nums rounded-lg border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#C23B26] text-white border-[#C23B26] font-semibold'
                          : 'bg-white dark:bg-[#1E1E24] text-slate-400 dark:text-stone-500 border-dashed border-slate-300 dark:border-[#3A3A47] line-through hover:text-slate-700'
                      }`}
                    >
                      <span>{formatShortIndoDateLabel(dt)}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="text-[11px] text-slate-600 dark:text-stone-300 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>
                Jadwal aktif:{' '}
                <strong className="text-slate-900 dark:text-stone-100">
                  {formatEffectiveDatesSummary(effectiveDates, startDate, endDate)}
                </strong>
              </span>
              {skippedDates.length > 0 && (
                <span className="text-amber-700 dark:text-amber-400">
                  Dilewati ({skippedDates.length} hari):{' '}
                  {skippedDates.map((d) => formatShortIndoDateLabel(d)).join(', ')}
                </span>
              )}
            </div>
          </div>
        </section>

        {/* Section 2: 2-Column Struktur Pos & Petugas per Pos */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* LEFT PANEL: Daftar Pos / Lokasi Penugasan */}
          <div className="lg:col-span-5 bg-white dark:bg-[#1E1E24] border border-slate-200 dark:border-[#2E2E38] rounded-xl p-4 sm:p-5 flex flex-col gap-4">
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 dark:border-[#2C2C36] pb-3">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-stone-100">
                  02. Daftar Pos / Lokasi Penugasan
                </h2>
                <p className="text-xs text-slate-500 dark:text-stone-400 mt-0.5">
                  Tambahkan satu atau beberapa titik Pos, lalu klik Pos untuk mengatur petugasnya.
                </p>
              </div>
              <button
                type="button"
                onClick={openCustomPosCreator}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 dark:bg-[#C23B26] hover:bg-slate-800 dark:hover:bg-[#A6311E] rounded-lg transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Pos Custom</span>
              </button>
            </div>

            {/* Quick Add from Banten Presets */}
            <div className="space-y-2.5 bg-slate-50 dark:bg-[#18181D] border border-slate-200 dark:border-[#2E2E38] rounded-lg p-3">
              <label className="block text-xs font-semibold text-slate-700 dark:text-stone-300">
                Tambah Cepat dari Titik Pos Banten ({BANTEN_POSKO_PRESETS.length} Lokasi)
              </label>
              <div className="flex gap-2">
                <select
                  value={selectedPresetCode}
                  onChange={(e) => setSelectedPresetCode(e.target.value)}
                  className="flex-1 min-w-0 px-2.5 py-2 text-xs bg-white dark:bg-[#1E1E24] border border-slate-300 dark:border-[#3A3A47] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C23B26]/20"
                >
                  {BANTEN_POSKO_PRESETS.map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.code} — {p.name} ({p.type})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleAddPresetPos}
                  className="px-3 py-2 text-xs font-semibold text-white bg-[#C23B26] hover:bg-[#A6311E] rounded-lg transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                >
                  + Tambah
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleLoadAllBantenPresets}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-stone-200 bg-white dark:bg-[#23232C] border border-slate-300 dark:border-[#3A3A47] hover:bg-slate-100 dark:hover:bg-[#2C2C36] rounded-lg cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5 text-[#C23B26]" />
                  <span>Muat Semua 33 Pos Banten</span>
                </button>

                {existingOperations.length > 0 && (
                  <div className="flex items-center gap-1.5 flex-1 min-w-[200px]">
                    <select
                      aria-label="Salin Pos dari Kegiatan Sebelumnya"
                      value={copyFromOperationId}
                      onChange={(e) => setCopyFromOperationId(e.target.value)}
                      className="flex-1 min-w-0 px-2 py-1.5 text-[11px] bg-white dark:bg-[#1E1E24] border border-slate-300 dark:border-[#3A3A47] rounded-lg"
                    >
                      <option value="">Salin Pos dari kegiatan...</option>
                      {existingOperations.map((op) => (
                        <option key={op.id} value={op.id}>
                          {op.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleCopyPosFromOperation}
                      disabled={!copyFromOperationId}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-stone-200 bg-white dark:bg-[#23232C] border border-slate-300 dark:border-[#3A3A47] disabled:opacity-50 rounded-lg cursor-pointer shrink-0"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Salin</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Collapsible Custom / Edit Pos Form */}
            {customPosOpen && (
              <div className="border border-slate-300 dark:border-[#3E3E4C] bg-[#FAF7F2] dark:bg-[#191920] rounded-lg p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-stone-100">
                    {editingPosMetadataId ? 'Ubah Detail Pos Terpilih' : 'Tambah Pos Custom Baru'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomPosOpen(false);
                      setEditingPosMetadataId(null);
                    }}
                    className="text-xs text-slate-500 hover:text-slate-800 dark:text-stone-400 cursor-pointer"
                  >
                    Tutup
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-stone-300 mb-1">
                      Kode Pos <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={posCode}
                      onChange={(e) => setPosCode(e.target.value)}
                      maxLength={FIELD_LIMITS.codeMax}
                      placeholder="POS-PJL-01"
                      className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#1E1E24] border border-slate-300 dark:border-[#3A3A47] rounded-lg font-mono uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-stone-300 mb-1">
                      Tipe Pos
                    </label>
                    <select
                      value={posType}
                      onChange={(e) => setPosType(e.target.value as PoskoType)}
                      className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#1E1E24] border border-slate-300 dark:border-[#3A3A47] rounded-lg"
                    >
                      {POSKO_TYPE_OPTIONS.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-stone-300 mb-1">
                    Nama Pos / Lokasi <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={posName}
                    onChange={(e) => setPosName(e.target.value)}
                    maxLength={FIELD_LIMITS.nameMax}
                    placeholder="Misal: POS PJL Kemang / Pos Pam Exit Tol Serang Timur"
                    className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#1E1E24] border border-slate-300 dark:border-[#3A3A47] rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-stone-300 mb-1">
                    Koridor / Alamat Lokasi <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={posCorridor}
                    onChange={(e) => setPosCorridor(e.target.value)}
                    maxLength={FIELD_LIMITS.corridorMax}
                    placeholder="Jl. Raya Serang–Cilegon Km 12"
                    className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#1E1E24] border border-slate-300 dark:border-[#3A3A47] rounded-lg"
                  />
                </div>

                <div className="bg-white dark:bg-[#1E1E24] border border-slate-200 dark:border-[#343442] rounded-lg p-2.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-700 dark:text-stone-200 inline-flex items-center gap-1">
                      <Crosshair className="w-3.5 h-3.5 text-[#C23B26]" />
                      <span>Titik Koordinat &amp; Radius Posko</span>
                    </span>
                    <button
                      type="button"
                      onClick={openPinPickerForCustomForm}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-[#C23B26] hover:bg-[#A6311E] rounded-md cursor-pointer"
                    >
                      <MapPin className="w-3 h-3" />
                      <span>Pilih Titik di Peta</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-stone-300 mb-1">
                        Latitude
                      </label>
                      <input
                        type="number"
                        step="0.000001"
                        value={posLat}
                        onChange={(e) => setPosLat(e.target.value)}
                        className="w-full px-2 py-1.5 text-xs bg-white dark:bg-[#1E1E24] border border-slate-300 dark:border-[#3A3A47] rounded-lg font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-stone-300 mb-1">
                        Longitude
                      </label>
                      <input
                        type="number"
                        step="0.000001"
                        value={posLng}
                        onChange={(e) => setPosLng(e.target.value)}
                        className="w-full px-2 py-1.5 text-xs bg-white dark:bg-[#1E1E24] border border-slate-300 dark:border-[#3A3A47] rounded-lg font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-stone-300 mb-1">
                        Radius (m)
                      </label>
                      <input
                        type="number"
                        min={FIELD_LIMITS.radiusMin}
                        max={FIELD_LIMITS.radiusMax}
                        value={posRadius}
                        onChange={(e) => setPosRadius(e.target.value)}
                        className="w-full px-2 py-1.5 text-xs bg-white dark:bg-[#1E1E24] border border-slate-300 dark:border-[#3A3A47] rounded-lg tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-stone-300 mb-1">
                        Target Pers.
                      </label>
                      <input
                        type="number"
                        min={FIELD_LIMITS.targetMin}
                        max={FIELD_LIMITS.targetMax}
                        value={posTarget}
                        onChange={(e) => setPosTarget(e.target.value)}
                        className="w-full px-2 py-1.5 text-xs bg-white dark:bg-[#1E1E24] border border-slate-300 dark:border-[#3A3A47] rounded-lg tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={customCoordPasteInput}
                      onChange={(e) => setCustomCoordPasteInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleApplyCustomCoordPaste();
                        }
                      }}
                      placeholder="Tempel koordinat Google Maps: -6.120000, 106.150300"
                      className="flex-1 min-w-0 px-2.5 py-1 text-[11px] bg-slate-50 dark:bg-[#18181D] border border-slate-300 dark:border-[#3A3A47] rounded font-mono"
                    />
                    <button
                      type="button"
                      onClick={handleApplyCustomCoordPaste}
                      className="px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-stone-200 bg-slate-100 dark:bg-[#2A2A35] hover:bg-slate-200 rounded cursor-pointer shrink-0"
                    >
                      Pakai
                    </button>
                  </div>

                  {customPosBoundsWarning && (
                    <div className="text-[11px] text-amber-700 dark:text-amber-300 flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>{customPosBoundsWarning}</span>
                    </div>
                  )}
                </div>

                <EmployeeAutocompleteInput
                  employees={employees}
                  value={posCommanderName}
                  selectedEmployeeId={posCommanderEmployeeId}
                  onChangeText={setPosCommanderName}
                  onSelectEmployee={(emp) => {
                    setPosCommanderName(emp.fullName);
                    setPosCommanderEmployeeId(emp.id);
                  }}
                  onClearSelection={() => setPosCommanderEmployeeId(null)}
                  hideNip={hideNip}
                  compact
                  label="Koordinator Pos (Opsional — Autocomplete Pegawai)"
                  placeholder="Ketik nama atau NIP koordinator pos..."
                />

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setCustomPosOpen(false);
                      setEditingPosMetadataId(null);
                    }}
                    className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-stone-300 hover:bg-slate-200/70 dark:hover:bg-[#2C2C36] rounded-lg cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={handleSavePosMetadata}
                    className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#C23B26] hover:bg-[#A6311E] rounded-lg cursor-pointer"
                  >
                    {editingPosMetadataId ? 'Perbarui Pos' : 'Simpan Pos ke Daftar'}
                  </button>
                </div>
              </div>
            )}

            {/* Unrecognized / Unpinned Imported Posko Breakdown Banner */}
            {unpinnedDraftPosList.length > 0 && (
              <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700/70 rounded-xl p-3 space-y-2">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-amber-950 dark:text-amber-200">
                      {unpinnedDraftPosList.length} Posko Baru Belum Dititikkan di Peta
                    </div>
                    <p className="text-[11px] text-amber-800 dark:text-amber-300 mt-0.5">
                      Klik <span className="font-semibold">Titikkan Peta</span> untuk menentukan koordinat GPS akurat sebelum kegiatan disimpan.
                    </p>
                  </div>
                </div>
                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
                  {unpinnedDraftPosList.map((uPos) => (
                    <div
                      key={uPos.id}
                      className="flex items-center justify-between gap-2 bg-white dark:bg-[#1E1E24] border border-amber-200 dark:border-amber-800/60 rounded-lg px-2.5 py-1.5"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 dark:text-stone-100 truncate">
                          {uPos.name}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-stone-400 truncate font-mono">
                          {uPos.code} · {uPos.lat.toFixed(4)}, {uPos.lng.toFixed(4)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => openPinPickerForDraftPos(uPos)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-[#C23B26] hover:bg-[#A6311E] rounded-md cursor-pointer shrink-0"
                      >
                        <MapPin className="w-3 h-3" />
                        <span>Titikkan Peta</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* List of Added Pos */}
            <div className="flex-1 min-h-[260px] max-h-[540px] overflow-y-auto space-y-2 pr-0.5">
              {posList.length === 0 ? (
                <div className="h-full min-h-[220px] border border-dashed border-slate-300 dark:border-[#383846] rounded-xl flex flex-col items-center justify-center p-6 text-center">
                  <MapPin className="w-8 h-8 text-slate-400 dark:text-stone-500 mb-2" />
                  <p className="text-sm font-semibold text-slate-700 dark:text-stone-200">
                    Belum ada Pos penugasan ditambahkan
                  </p>
                  <p className="text-xs text-slate-500 dark:text-stone-400 mt-1 max-w-xs">
                    Gunakan <span className="font-semibold">Generate dari File</span> di atas,
                    pilih preset Banten, atau klik <span className="font-semibold">Pos Custom</span>.
                  </p>
                </div>
              ) : (
                posList.map((pos) => {
                  const isSelected = pos.id === selectedPosId;
                  const isPjl = pos.type === 'POS PJL';
                  return (
                    <div
                      key={pos.id}
                      onClick={() => setSelectedPosId(pos.id)}
                      className={`group rounded-xl border p-3 transition-colors cursor-pointer ${
                        isSelected
                          ? 'border-[#C23B26] bg-[#FFF6F4] dark:bg-[#281E1E]'
                          : pos.needsCoordinatePin
                            ? 'border-amber-300 dark:border-amber-700/70 bg-amber-50/40 dark:bg-amber-950/15 hover:border-amber-400'
                            : 'border-slate-200 dark:border-[#2E2E38] bg-white dark:bg-[#1B1B22] hover:border-slate-300 dark:hover:border-[#3E3E4C]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5 text-xs">
                            <span className="font-mono font-bold text-[#C23B26] dark:text-[#FF7863]">
                              {pos.code}
                            </span>
                            <span aria-hidden="true" className="text-slate-400">
                              ·
                            </span>
                            <span className="inline-flex items-center gap-1 font-medium text-slate-600 dark:text-stone-300">
                              {isPjl && (
                                <AlertTriangle className="w-3.5 h-3.5 text-amber-500 fill-amber-400/30 shrink-0" />
                              )}
                              <span>{pos.type}</span>
                            </span>
                            {pos.needsCoordinatePin && (
                              <span className="text-[10px] font-semibold text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-900/50 px-1.5 py-0.5 rounded">
                                Perlu Titik Peta
                              </span>
                            )}
                          </div>
                          <div className="text-sm font-bold text-slate-900 dark:text-stone-100 truncate mt-0.5">
                            {pos.name}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-stone-400 truncate mt-0.5">
                            {pos.corridor}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openPinPickerForDraftPos(pos);
                            }}
                            title="Titikkan atau ubah lokasi posko di peta"
                            className={`px-2 py-1 text-[11px] font-semibold rounded cursor-pointer inline-flex items-center gap-1 ${
                              pos.needsCoordinatePin
                                ? 'bg-amber-600 text-white hover:bg-amber-700'
                                : 'text-slate-600 dark:text-stone-300 hover:bg-slate-100 dark:hover:bg-[#2D2D38]'
                            }`}
                          >
                            <MapPin className="w-3 h-3" />
                            <span>Peta</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditPosMetadata(pos);
                            }}
                            className="px-2 py-1 text-[11px] font-semibold text-slate-600 dark:text-stone-300 hover:bg-slate-100 dark:hover:bg-[#2D2D38] rounded cursor-pointer"
                          >
                            Ubah
                          </button>
                          <button
                            type="button"
                            aria-label={`Hapus Pos ${pos.name}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemovePos(pos.id);
                            }}
                            className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-2 pt-2 border-t border-slate-100 dark:border-[#2C2C36] flex items-center justify-between text-[11px] text-slate-600 dark:text-stone-400 tabular-nums">
                        <span>
                          Petugas terjadwal:{' '}
                          <strong className="text-slate-900 dark:text-stone-100">
                            {pos.assignments.length}
                          </strong>{' '}
                          / {pos.targetPersonnel}
                        </span>
                        <span className="font-mono text-[10px]">
                          {pos.lat.toFixed(4)}, {pos.lng.toFixed(4)} · {pos.radiusMeters} m
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* RIGHT PANEL: Pengaturan Petugas pada Pos Terpilih */}
          <div className="lg:col-span-7 bg-white dark:bg-[#1E1E24] border border-slate-200 dark:border-[#2E2E38] rounded-xl p-4 sm:p-5 flex flex-col gap-5">
            {!activePos ? (
              <div className="h-full min-h-[380px] flex flex-col items-center justify-center text-center p-8">
                <Users className="w-10 h-10 text-slate-300 dark:text-stone-600 mb-3" />
                <h2 className="text-base font-bold text-slate-800 dark:text-stone-200">
                  Pilih Pos di Sebelah Kiri
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-stone-400 mt-1 max-w-md">
                  Setelah Pos ditambahkan, pilih Pos tersebut untuk mencari pegawai Dishub Banten
                  dengan autocomplete atau menambahkan Petugas BKO ke dalam Pos.
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-[#2C2C36] pb-3">
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-500 dark:text-stone-400 flex items-center gap-1.5">
                      <span className="font-mono font-bold text-[#C23B26] dark:text-[#FF7863]">
                        {activePos.code}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{activePos.type}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{activePos.corridor}</span>
                    </div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-stone-100 mt-0.5 truncate">
                      03. Penugasan Petugas — {activePos.name}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openPinPickerForDraftPos(activePos)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
                        activePos.needsCoordinatePin
                          ? 'bg-amber-600 text-white hover:bg-amber-700'
                          : 'bg-slate-100 dark:bg-[#262630] text-slate-700 dark:text-stone-200 hover:bg-slate-200'
                      }`}
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      <span>
                        {activePos.needsCoordinatePin ? 'Titikkan Lokasi Baru' : 'Ubah Titik Peta'}
                      </span>
                    </button>
                    <div className="text-xs font-semibold text-slate-600 dark:text-stone-300 tabular-nums">
                      {activePos.assignments.length} Petugas Terdaftar
                    </div>
                  </div>
                </div>

                {/* Add Officer Card inside Selected Pos */}
                <div className="bg-slate-50/80 dark:bg-[#18181D] border border-slate-200 dark:border-[#2E2E38] rounded-xl p-4 space-y-4">
                  {/* Source Mode Toggle: Dishub Autocomplete vs External BKO */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800 dark:text-stone-200 inline-flex items-center gap-1.5">
                      <UserPlus className="w-4 h-4 text-[#C23B26]" />
                      <span>Tambah Petugas ke {activePos.code}</span>
                    </span>

                    <div className="inline-flex items-center p-1 bg-white dark:bg-[#23232C] border border-slate-200 dark:border-[#343442] rounded-lg">
                      <button
                        type="button"
                        onClick={() => {
                          setOfficerSourceMode('dishub');
                          setSelectedRoles((prev) =>
                            prev.length === 1 && prev[0] === 'Petugas BKO'
                              ? ['Petugas Gatur Lalin']
                              : prev.filter((r) => r !== 'Petugas BKO').length > 0
                                ? prev.filter((r) => r !== 'Petugas BKO')
                                : ['Petugas Gatur Lalin']
                          );
                        }}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                          officerSourceMode === 'dishub'
                            ? 'bg-[#C23B26] text-white'
                            : 'text-slate-600 dark:text-stone-300 hover:text-slate-900'
                        }`}
                      >
                        Pegawai Dishub Banten
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOfficerSourceMode('bko');
                          setSelectedEmployee(null);
                          setSelectedRoles(['Petugas BKO']);
                        }}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                          officerSourceMode === 'bko'
                            ? 'bg-amber-600 text-white'
                            : 'text-slate-600 dark:text-stone-300 hover:text-slate-900'
                        }`}
                      >
                        Petugas BKO (Luar Dishub)
                      </button>
                    </div>
                  </div>

                  {officerSourceMode === 'dishub' ? (
                    <EmployeeAutocompleteInput
                      employees={employees}
                      value={officerNameInput}
                      selectedEmployeeId={selectedEmployee?.id || null}
                      showUnitFilter
                      hideNip={hideNip}
                      label="Pilih Pegawai Dishub Banten (Autocomplete Nama / NIP / NI PPPK)"
                      placeholder="Ketik beberapa huruf nama pegawai atau NIP / NI PPPK..."
                      helperText="Ketik beberapa karakter untuk mencari nama pegawai, NIP / NI PPPK, dan jabatannya."
                      onChangeText={(txt) => setOfficerNameInput(txt)}
                      onSelectEmployee={(emp) => {
                        setSelectedEmployee(emp);
                        setOfficerNameInput(emp.fullName);
                        setOfficerNipInput(emp.nipOrNiPppk);
                      }}
                      onClearSelection={() => {
                        setSelectedEmployee(null);
                        setOfficerNipInput('');
                      }}
                    />
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/60 rounded-lg p-3">
                      <div>
                        <label className="block text-xs font-semibold text-amber-950 dark:text-amber-200 mb-1">
                          Nama Petugas BKO <span className="text-rose-600">*</span>
                        </label>
                        <input
                          type="text"
                          value={officerNameInput}
                          onChange={(e) => setOfficerNameInput(e.target.value)}
                          maxLength={FIELD_LIMITS.nameMax}
                          placeholder="Nama lengkap personel BKO"
                          className="w-full px-3 py-1.5 text-xs bg-white dark:bg-[#1E1E24] border border-amber-300 dark:border-amber-700 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-amber-950 dark:text-amber-200 mb-1">
                          Asal Instansi <span className="text-rose-600">*</span>
                        </label>
                        <div className="relative">
                          <Building2 className="w-3.5 h-3.5 text-amber-600 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={externalInstitutionInput}
                            onChange={(e) => setExternalInstitutionInput(e.target.value)}
                            maxLength={FIELD_LIMITS.institutionMax}
                            placeholder="Polri, TNI, Dinkes, Jasa Raharja..."
                            className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white dark:bg-[#1E1E24] border border-amber-300 dark:border-amber-700 rounded-lg"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-amber-950 dark:text-amber-200 mb-1">
                          NRP / NIP / ID (Opsional)
                        </label>
                        <input
                          type="text"
                          value={officerNipInput}
                          onChange={(e) => setOfficerNipInput(normalizeOfficialIdDigits(e.target.value))}
                          maxLength={FIELD_LIMITS.nrpMax}
                          placeholder="Opsional"
                          className="w-full px-3 py-1.5 text-xs bg-white dark:bg-[#1E1E24] border border-amber-300 dark:border-amber-700 rounded-lg font-mono"
                        />
                      </div>
                    </div>
                  )}

                  {/* Roles Selector */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-stone-300 mb-1.5">
                      Tugas dalam Kegiatan (bisa pilih lebih dari 1 peran)
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {ACTIVITY_TASK_ROLES.map((role) => {
                        const active = selectedRoles.includes(role);
                        return (
                          <button
                            key={role}
                            type="button"
                            onClick={() => handleToggleRole(role)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#C23B26] text-white border-[#C23B26]'
                                : 'bg-white dark:bg-[#1E1E24] text-slate-700 dark:text-stone-300 border-slate-300 dark:border-[#3A3A47] hover:border-slate-400'
                            }`}
                          >
                            {active && <Check className="w-3 h-3 shrink-0" />}
                            <span>{role}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Shift + Patrol Corridor + Notes */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-stone-300 mb-1">
                        Shift Penugasan
                      </label>
                      <select
                        value={shiftChoice}
                        onChange={(e) =>
                          setShiftChoice(e.target.value as 'shift1' | 'shift2' | 'both')
                        }
                        className="w-full px-3 py-2 text-xs bg-white dark:bg-[#1E1E24] border border-slate-300 dark:border-[#3A3A47] rounded-lg"
                      >
                        <option value="shift1">{shift1Label}</option>
                        <option value="shift2">{shift2Label}</option>
                        <option value="both">Keduanya (Shift I &amp; II)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-stone-300 mb-1">
                        Keterangan Tugas (Opsional)
                      </label>
                      <input
                        type="text"
                        value={officerNotes}
                        onChange={(e) => setOfficerNotes(e.target.value)}
                        maxLength={FIELD_LIMITS.notesMax}
                        placeholder="Catatan pos / area jaga..."
                        className="w-full px-3 py-2 text-xs bg-white dark:bg-[#1E1E24] border border-slate-300 dark:border-[#3A3A47] rounded-lg"
                      />
                    </div>
                  </div>

                  {selectedRoles.includes('Petugas Patroli') && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-stone-300 mb-1">
                        Koridor / Ruas Patroli
                      </label>
                      <select
                        value={patrolCorridorId}
                        onChange={(e) => setPatrolCorridorId(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-white dark:bg-[#1E1E24] border border-slate-300 dark:border-[#3A3A47] rounded-lg"
                      >
                        {BANTEN_TRAFFIC_CORRIDORS.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} ({c.regencyArea})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Tanggal Penugasan — Synced Strictly to effectiveDates */}
                  {effectiveDates.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="text-xs font-semibold text-slate-700 dark:text-stone-300 inline-flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-slate-500" />
                          <span>
                            Tanggal Penugasan Petugas ({assignedDates.length} /{' '}
                            {effectiveDates.length} hari efektif)
                          </span>
                        </label>
                        <div className="flex items-center gap-2 text-[11px]">
                          <button
                            type="button"
                            onClick={() => setAssignedDates(effectiveDates)}
                            className="font-semibold text-[#C23B26] hover:underline cursor-pointer"
                          >
                            Pilih Semua Efektif
                          </button>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <button
                            type="button"
                            onClick={() => setAssignedDates([])}
                            className="font-medium text-slate-500 hover:underline cursor-pointer"
                          >
                            Reset
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-1">
                        {effectiveDates.map((dt) => {
                          const picked = assignedDates.includes(dt);
                          return (
                            <button
                              key={dt}
                              type="button"
                              onClick={() => handleToggleDate(dt)}
                              className={`px-2 py-1 text-[11px] font-mono tabular-nums rounded border transition-colors cursor-pointer ${
                                picked
                                  ? 'bg-slate-900 dark:bg-stone-100 text-white dark:text-slate-900 border-slate-900 dark:border-stone-100'
                                  : 'bg-white dark:bg-[#1E1E24] text-slate-600 dark:text-stone-400 border-slate-300 dark:border-[#3A3A47]'
                              }`}
                            >
                              {formatShortIndoDateLabel(dt)}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={officerDateQuickInput}
                          onChange={(e) => setOfficerDateQuickInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleApplyOfficerQuickDates();
                            }
                          }}
                          placeholder="Ketik cepat tanggal loncat petugas: misal 24, 25, 26 atau 27, 28, 30, 31"
                          className="flex-1 px-2.5 py-1 text-[11px] bg-white dark:bg-[#1E1E24] border border-slate-300 dark:border-[#3A3A47] rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={handleApplyOfficerQuickDates}
                          className="px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-stone-200 bg-white dark:bg-[#23232C] border border-slate-300 dark:border-[#3A3A47] hover:bg-slate-100 rounded-lg cursor-pointer shrink-0"
                        >
                          Terapkan
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={handleAddOfficerToPos}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#C23B26] hover:bg-[#A6311E] rounded-lg transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Tambahkan Petugas ke {activePos.code}</span>
                    </button>
                  </div>
                </div>

                {/* Assigned Officers List for Active Pos */}
                <div className="space-y-2.5">
                  <h3 className="text-xs font-bold text-slate-800 dark:text-stone-200">
                    Daftar Petugas pada {activePos.name}
                  </h3>

                  {activePos.assignments.length === 0 ? (
                    <div className="border border-dashed border-slate-300 dark:border-[#383846] rounded-xl p-6 text-center text-xs text-slate-500 dark:text-stone-400">
                      Belum ada petugas ditambahkan ke Pos ini. Gunakan form di atas untuk
                      memilih pegawai Dishub Banten atau menambahkan Petugas BKO.
                    </div>
                  ) : (
                    <div className="border border-slate-200 dark:border-[#2E2E38] rounded-xl overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-slate-50 dark:bg-[#191920] border-b border-slate-200 dark:border-[#2E2E38] text-[11px] font-semibold text-slate-600 dark:text-stone-400">
                              <th className="px-3 py-2.5">Petugas &amp; NIP / Instansi</th>
                              <th className="px-3 py-2.5">Tugas</th>
                              <th className="px-3 py-2.5">Shift &amp; Jadwal</th>
                              <th className="px-3 py-2.5 text-right">Aksi</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-[#2C2C36] text-xs">
                            {activePos.assignments.map((asg, idx) => (
                              <tr
                                key={asg.id}
                                className="hover:bg-slate-50/80 dark:hover:bg-[#23232C] transition-colors"
                              >
                                <td className="px-3 py-2.5 align-top">
                                  <div className="font-semibold text-slate-900 dark:text-stone-100">
                                    {idx + 1}. {asg.officerName}
                                  </div>
                                  <div className="text-[11px] text-slate-500 dark:text-stone-400 mt-0.5 flex flex-wrap items-center gap-x-1.5">
                                    {!hideNip && asg.nip && (
                                      <span className="font-mono tabular-nums">{asg.nip}</span>
                                    )}
                                    {asg.isBko ? (
                                      <span className="font-medium text-amber-700 dark:text-amber-400">
                                        BKO · {asg.externalInstitution || asg.agency}
                                      </span>
                                    ) : (
                                      <span>
                                        {asg.jabatan || asg.agency}
                                        {asg.employeeId ? ` · ID:${asg.employeeId}` : ''}
                                      </span>
                                    )}
                                  </div>
                                  {asg.notes && (
                                    <div className="text-[11px] text-slate-500 dark:text-stone-400 italic mt-0.5">
                                      Catatan: {asg.notes}
                                    </div>
                                  )}
                                </td>
                                <td className="px-3 py-2.5 align-top text-slate-700 dark:text-stone-200 font-medium">
                                  {asg.officerRoles.join(', ')}
                                  {asg.patrolCorridorName && (
                                    <div className="text-[11px] font-normal text-slate-500 dark:text-stone-400 mt-0.5">
                                      Ruas: {asg.patrolCorridorName}
                                    </div>
                                  )}
                                </td>
                                <td className="px-3 py-2.5 align-top text-[11px] text-slate-600 dark:text-stone-300">
                                  <div className="font-medium">{asg.shift}</div>
                                  <div className="text-slate-500 dark:text-stone-400 tabular-nums mt-0.5">
                                    {asg.assignedDates.length > 0
                                      ? asg.assignedDates
                                          .map((d) => formatShortIndoDateLabel(d))
                                          .join(', ')
                                      : `${effectiveDates.length} hari efektif`}
                                  </div>
                                </td>
                                <td className="px-3 py-2.5 align-top text-right">
                                  <button
                                    type="button"
                                    aria-label={`Hapus petugas ${asg.officerName}`}
                                    onClick={() =>
                                      handleRemoveOfficerFromPos(activePos.id, asg.id)
                                    }
                                    className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </section>
      </main>

      {/* Extraction Preview Modal */}
      {extractionPreview && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="extraction-preview-title"
        >
          <div className="bg-white dark:bg-[#1E1E24] border border-slate-200 dark:border-[#2E2E38] rounded-2xl shadow-2xl w-full max-w-6xl max-h-[90vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-slate-200 dark:border-[#2E2E38] flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#C23B26]">
                  Pratinjau Hasil Ekstraksi ({extractionPreview.sourceFormat.toUpperCase()})
                </div>
                <h2
                  id="extraction-preview-title"
                  className="text-base sm:text-lg font-bold text-slate-900 dark:text-stone-100 truncate"
                >
                  {extractionPreview.sourceFileName}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setExtractionPreview(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-stone-200 rounded-lg cursor-pointer"
                aria-label="Tutup pratinjau"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
              {/* Summary Stats */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                <div className="bg-slate-50 dark:bg-[#18181D] border border-slate-200 dark:border-[#2E2E38] rounded-xl p-3">
                  <div className="text-[11px] text-slate-500">Total Pos / Lokasi</div>
                  <div className="text-lg font-bold tabular-nums text-slate-900 dark:text-stone-100">
                    {extractionPreview.stats.totalPos}
                  </div>
                </div>
                <div
                  className={`border rounded-xl p-3 ${
                    extractionPreview.stats.unrecognizedPosCount > 0
                      ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700'
                      : 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/50'
                  }`}
                >
                  <div className="text-[11px] text-slate-600 dark:text-stone-300">
                    Pos Belum Dititikkan
                  </div>
                  <div className="text-lg font-bold tabular-nums text-slate-900 dark:text-stone-100">
                    {extractionPreview.stats.unrecognizedPosCount}
                  </div>
                </div>
                <div className="bg-slate-50 dark:bg-[#18181D] border border-slate-200 dark:border-[#2E2E38] rounded-xl p-3">
                  <div className="text-[11px] text-slate-500">Total Penugasan</div>
                  <div className="text-lg font-bold tabular-nums text-slate-900 dark:text-stone-100">
                    {extractionPreview.stats.totalOfficers}
                  </div>
                </div>
                <div className="bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/50 rounded-xl p-3">
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-300">
                    Cocok NIP / NI PPPK
                  </div>
                  <div className="text-lg font-bold tabular-nums text-emerald-800 dark:text-emerald-200">
                    {extractionPreview.stats.matchedInternalCount}
                  </div>
                </div>
                <div className="bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/50 rounded-xl p-3">
                  <div className="text-[11px] text-amber-800 dark:text-amber-300">
                    Petugas BKO (Non-DB)
                  </div>
                  <div className="text-lg font-bold tabular-nums text-amber-900 dark:text-amber-200">
                    {extractionPreview.stats.bkoCount}
                  </div>
                </div>
                <div
                  className={`border rounded-xl p-3 ${
                    extractionPreview.stats.unmatchedCount > 0 ||
                    extractionPreview.stats.invalidIdCount > 0
                      ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800'
                      : 'bg-slate-50 dark:bg-[#18181D] border-slate-200 dark:border-[#2E2E38]'
                  }`}
                >
                  <div className="text-[11px] text-slate-600 dark:text-stone-400">
                    Perlu Tinjau / Validasi ID
                  </div>
                  <div className="text-lg font-bold tabular-nums text-slate-900 dark:text-stone-100">
                    {extractionPreview.stats.unmatchedCount > 0 ? (
                      <>
                        {extractionPreview.stats.unmatchedCount}
                        {extractionPreview.stats.invalidIdCount > 0 && (
                          <span className="ml-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                            ({extractionPreview.stats.invalidIdCount} ID &lt;18 digit)
                          </span>
                        )}
                      </>
                    ) : extractionPreview.stats.invalidIdCount > 0 ? (
                      <span className="text-sm font-bold text-amber-700 dark:text-amber-300">
                        {extractionPreview.stats.invalidIdCount} ID &lt;18 digit
                      </span>
                    ) : (
                      0
                    )}
                  </div>
                </div>
              </div>

              {extractionPreview.warnings.filter(
                (w) =>
                  extractionPreview.stats.unrecognizedPosCount > 0 ||
                  !w.includes('nama posko di dokumen belum dikenali')
              ).length > 0 && (
                <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl p-3 text-xs text-amber-900 dark:text-amber-200 space-y-1">
                  {extractionPreview.warnings
                    .filter(
                      (w) =>
                        extractionPreview.stats.unrecognizedPosCount > 0 ||
                        !w.includes('nama posko di dokumen belum dikenali')
                    )
                    .map((w, idx) => (
                      <div key={idx}>{w}</div>
                    ))}
                </div>
              )}

              {/* Breakdown of Unrecognized Posko Names for New Coordinate Plotting */}
              {unrecognizedPreviewPosList.length > 0 && (
                <div className="bg-[#FFF9F0] dark:bg-[#231D15] border border-amber-300 dark:border-amber-700/80 rounded-xl p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-amber-950 dark:text-amber-200 inline-flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-[#C23B26]" />
                        <span>
                          Uraian Posko Tidak Dikenali di Dokumen ({unrecognizedPreviewPosList.length} Lokasi Baru)
                        </span>
                      </div>
                      <p className="text-[11px] text-amber-900/90 dark:text-amber-300/90 mt-0.5">
                        Posko di bawah belum ada di daftar 33 preset Banten atau posko tersimpan.
                        Sesuaikan detailnya, buat titik koordinat baru di peta, atau hubungkan ke preset yang sesuai.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                    {unrecognizedPreviewPosList.map((uPos) => (
                      <div
                        key={uPos.id}
                        className="bg-white dark:bg-[#1E1E24] border border-amber-200 dark:border-amber-800/70 rounded-xl p-3 space-y-2"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-[11px] text-slate-500 dark:text-stone-400">
                              Teks dokumen:{' '}
                              <span className="font-semibold text-slate-800 dark:text-stone-200">
                                {uPos.rawLocation}
                              </span>{' '}
                              · <span className="tabular-nums">{uPos.assignments.length} petugas</span>
                            </div>
                            <div className="text-[11px] font-mono text-amber-700 dark:text-amber-300 mt-0.5">
                              Koordinat sementara: {uPos.lat.toFixed(5)}, {uPos.lng.toFixed(5)}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => openPinPickerForPreviewPos(uPos)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold text-white bg-[#C23B26] hover:bg-[#A6311E] rounded-lg cursor-pointer"
                            >
                              <MapPin className="w-3.5 h-3.5" />
                              <span>Titikkan Posko Baru di Peta</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updatePreviewPosItem(uPos.id, (cur) => ({
                                  ...cur,
                                  locationMatchStatus: 'manual_pinned',
                                  needsCoordinatePin: false,
                                }))
                              }
                              title="Tandai koordinat perkiraan wilayah ini sudah sesuai"
                              className="px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-stone-200 bg-slate-100 dark:bg-[#2A2A35] hover:bg-slate-200 rounded-lg cursor-pointer"
                            >
                              Konfirmasi Titik Ini
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                          <div className="sm:col-span-2">
                            <input
                              type="text"
                              value={uPos.code}
                              onChange={(e) =>
                                updatePreviewPosItem(uPos.id, (cur) => ({
                                  ...cur,
                                  code: e.target.value.toUpperCase(),
                                }))
                              }
                              maxLength={FIELD_LIMITS.codeMax}
                              placeholder="Kode"
                              className="w-full px-2 py-1 text-xs bg-slate-50 dark:bg-[#18181D] border border-slate-300 dark:border-[#3A3A47] rounded font-mono uppercase"
                            />
                          </div>
                          <div className="sm:col-span-4">
                            <input
                              type="text"
                              value={uPos.name}
                              onChange={(e) =>
                                updatePreviewPosItem(uPos.id, (cur) => ({
                                  ...cur,
                                  name: e.target.value,
                                }))
                              }
                              maxLength={FIELD_LIMITS.nameMax}
                              placeholder="Nama Posko Baru"
                              className="w-full px-2 py-1 text-xs bg-slate-50 dark:bg-[#18181D] border border-slate-300 dark:border-[#3A3A47] rounded"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <select
                              value={uPos.type}
                              onChange={(e) =>
                                updatePreviewPosItem(uPos.id, (cur) => ({
                                  ...cur,
                                  type: e.target.value as PoskoType,
                                }))
                              }
                              className="w-full px-2 py-1 text-xs bg-slate-50 dark:bg-[#18181D] border border-slate-300 dark:border-[#3A3A47] rounded"
                            >
                              {POSKO_TYPE_OPTIONS.map((t) => (
                                <option key={t} value={t}>
                                  {t}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="sm:col-span-4">
                            <select
                              value=""
                              onChange={(e) => {
                                if (e.target.value) {
                                  handleLinkPreviewPosToPreset(uPos.id, e.target.value);
                                }
                              }}
                              className="w-full px-2 py-1 text-xs bg-slate-50 dark:bg-[#18181D] border border-slate-300 dark:border-[#3A3A47] rounded"
                            >
                              <option value="">Atau hubungkan ke preset Banten...</option>
                              {BANTEN_POSKO_PRESETS.map((pr) => (
                                <option key={pr.code} value={pr.code}>
                                  {pr.code} — {pr.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Activity Metadata + Jumping Effective Dates Review */}
              <div className="bg-slate-50 dark:bg-[#18181D] border border-slate-200 dark:border-[#2E2E38] rounded-xl p-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-5">
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-stone-300 mb-1">
                      Nama Kegiatan
                    </label>
                    <input
                      type="text"
                      value={extractionPreview.name}
                      onChange={(e) =>
                        setExtractionPreview((prev) =>
                          prev ? {...prev, name: e.target.value} : prev
                        )
                      }
                      className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#1E1E24] border border-slate-300 dark:border-[#3A3A47] rounded-lg"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-stone-300 mb-1">
                      Jenis Kegiatan
                    </label>
                    <select
                      value={extractionPreview.holidayType}
                      onChange={(e) =>
                        setExtractionPreview((prev) =>
                          prev
                            ? {...prev, holidayType: e.target.value as HolidayType}
                            : prev
                        )
                      }
                      className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#1E1E24] border border-slate-300 dark:border-[#3A3A47] rounded-lg"
                    >
                      {HOLIDAY_TYPE_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-stone-300 mb-1">
                      Nomor SK
                    </label>
                    <input
                      type="text"
                      value={extractionPreview.skNumber}
                      onChange={(e) =>
                        setExtractionPreview((prev) =>
                          prev ? {...prev, skNumber: e.target.value} : prev
                        )
                      }
                      className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#1E1E24] border border-slate-300 dark:border-[#3A3A47] rounded-lg font-mono"
                    />
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-semibold text-slate-600 dark:text-stone-300 mb-1.5">
                    Tanggal Efektif Terdeteksi (klik untuk hapus/sesuaikan):{' '}
                    <span className="font-bold text-slate-900 dark:text-stone-100">
                      {formatEffectiveDatesSummary(
                        extractionPreview.effectiveDates,
                        extractionPreview.startDate,
                        extractionPreview.endDate
                      )}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {buildDateRangeList(
                      extractionPreview.startDate,
                      extractionPreview.endDate,
                      62
                    ).map((dt) => {
                      const active = extractionPreview.effectiveDates.includes(dt);
                      return (
                        <button
                          key={dt}
                          type="button"
                          onClick={() => handleTogglePreviewEffectiveDate(dt)}
                          className={`px-2 py-0.5 text-[11px] font-mono tabular-nums rounded border cursor-pointer ${
                            active
                              ? 'bg-[#C23B26] text-white border-[#C23B26] font-semibold'
                              : 'bg-white dark:bg-[#1E1E24] text-slate-400 border-dashed border-slate-300 dark:border-[#3A3A47] line-through'
                          }`}
                        >
                          {formatShortIndoDateLabel(dt)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Extracted Pos & Officers Split View */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-4 border border-slate-200 dark:border-[#2E2E38] rounded-xl max-h-[380px] overflow-y-auto divide-y divide-slate-100 dark:divide-[#2C2C36]">
                  {extractionPreview.posList.map((pos) => {
                    const active = pos.id === previewActivePos?.id;
                    const posUnmatched = pos.assignments.filter(
                      (a) => !a.isBko && !a.employeeId
                    ).length;
                    return (
                      <button
                        key={pos.id}
                        type="button"
                        onClick={() => {
                          setPreviewSelectedPosId(pos.id);
                          setEditingPreviewOfficerId(null);
                        }}
                        className={`w-full text-left px-3 py-2.5 transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#FFF6F4] dark:bg-[#281E1E]'
                            : pos.needsCoordinatePin
                              ? 'bg-amber-50/50 dark:bg-amber-950/15 hover:bg-amber-50'
                              : 'hover:bg-slate-50 dark:hover:bg-[#23232C]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-mono font-bold text-[#C23B26] dark:text-[#FF7863]">
                            {pos.code} · {pos.type}
                          </span>
                          <span className="text-slate-500 tabular-nums">
                            {pos.assignments.length} org
                          </span>
                        </div>
                        <div className="text-xs font-bold text-slate-900 dark:text-stone-100 truncate mt-0.5">
                          {pos.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-stone-400 truncate">
                          {pos.needsCoordinatePin ? (
                            <span className="text-amber-700 dark:text-amber-400 font-semibold">
                              Belum dikenali · Perlu titik peta
                            </span>
                          ) : pos.locationMatchStatus === 'manual_pinned' ? (
                            <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                              Titik peta ditetapkan
                            </span>
                          ) : pos.locationMatchStatus === 'matched_existing' ? (
                            `Cocok posko tersimpan (${pos.code})`
                          ) : pos.matchedPresetCode ? (
                            `Cocok preset ${pos.matchedPresetCode}`
                          ) : (
                            'Cocok lokasi Banten'
                          )}
                          {posUnmatched > 0 && (
                            <span className="text-rose-600 font-semibold">
                              {' '}
                              · {posUnmatched} perlu tinjau
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="lg:col-span-8 border border-slate-200 dark:border-[#2E2E38] rounded-xl max-h-[380px] overflow-y-auto p-3 space-y-2">
                  {previewActivePos ? (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-[#2C2C36]">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-stone-100">
                            {previewActivePos.code} — {previewActivePos.name}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            Asal teks: {previewActivePos.rawLocation} ·{' '}
                            <span className="font-mono">
                              {previewActivePos.lat.toFixed(5)}, {previewActivePos.lng.toFixed(5)}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => openPinPickerForPreviewPos(previewActivePos)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
                              previewActivePos.needsCoordinatePin
                                ? 'bg-[#C23B26] text-white hover:bg-[#A6311E]'
                                : 'bg-slate-100 dark:bg-[#2A2A35] text-slate-700 dark:text-stone-200 hover:bg-slate-200'
                            }`}
                          >
                            <MapPin className="w-3 h-3" />
                            <span>
                              {previewActivePos.needsCoordinatePin
                                ? 'Titikkan Koordinat'
                                : 'Ubah Titik Peta'}
                            </span>
                          </button>
                          <div className="text-[11px] text-slate-500 tabular-nums">
                            {previewActivePos.assignments.length} personel
                          </div>
                        </div>
                      </div>

                      {previewActivePos.assignments.map((off, idx) => {
                        const isEditingRow = editingPreviewOfficerId === off.id;
                        return (
                          <div
                            key={off.id}
                            className={`rounded-lg border p-2.5 text-xs space-y-2 ${
                              off.matchStatus === 'unmatched'
                                ? 'border-rose-300 bg-rose-50/50 dark:bg-rose-950/20'
                                : 'border-slate-200 dark:border-[#2E2E38] bg-white dark:bg-[#1B1B22]'
                            }`}
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <div className="font-semibold text-slate-900 dark:text-stone-100 flex flex-wrap items-center gap-1.5">
                                  <span>
                                    {idx + 1}. {off.officerName}
                                  </span>
                                  {off.isBko ? (
                                    <span className="text-[10px] font-semibold text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-900/40 px-1.5 py-0.5 rounded">
                                      BKO · {off.externalInstitution || off.agency}
                                    </span>
                                  ) : off.employeeId ? (
                                    <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-900/40 px-1.5 py-0.5 rounded">
                                      <UserCheck className="w-3 h-3" />
                                      <span>ID:{off.employeeId}</span>
                                    </span>
                                  ) : (
                                    <span className="text-[10px] font-semibold text-rose-700 dark:text-rose-300 bg-rose-100 dark:bg-rose-900/40 px-1.5 py-0.5 rounded">
                                      Belum Cocok
                                    </span>
                                  )}
                                  {off.idNeedsValidation && (
                                    <span
                                      title={off.idValidationNote || 'Nomor ID < 18 digit / terpotong'}
                                      className="text-[10px] font-semibold text-amber-900 dark:text-amber-200 bg-amber-100 dark:bg-amber-900/50 border border-amber-300 dark:border-amber-700 px-1.5 py-0.5 rounded"
                                    >
                                      Perlu Validasi ID
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-stone-400 mt-0.5 flex flex-wrap gap-x-2">
                                  {!hideNip && off.nip && (
                                    <span className="font-mono">
                                      {off.idKind === 'PPPK' ? 'NI PPPK' : 'NIP'} {off.nip}
                                    </span>
                                  )}
                                  <span>{off.officerRoles.join(', ')}</span>
                                  <span>·</span>
                                  <span>{off.shiftLabel}</span>
                                  <span>·</span>
                                  <span className="tabular-nums">
                                    Tgl:{' '}
                                    {off.assignedDates
                                      .map((d) => formatShortIndoDateLabel(d))
                                      .join(', ')}
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingPreviewOfficerId(isEditingRow ? null : off.id)
                                  }
                                  className="px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-stone-200 bg-slate-100 dark:bg-[#2A2A35] hover:bg-slate-200 rounded cursor-pointer"
                                >
                                  {isEditingRow ? 'Tutup' : 'Sesuaikan'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    removePreviewPosOfficer(previewActivePos.id, off.id)
                                  }
                                  className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                                  aria-label={`Hapus ${off.officerName} dari pratinjau`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            {isEditingRow && (
                              <div className="pt-2 border-t border-slate-100 dark:border-[#2C2C36] space-y-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updatePreviewPosOfficer(
                                        previewActivePos.id,
                                        off.id,
                                        (cur) => {
                                          const idMeta = inspectOfficialEmployeeId(cur.nip);
                                          return {
                                            ...cur,
                                            isBko: false,
                                            idKind: idMeta.idKind,
                                            idNeedsValidation: idMeta.needsValidation,
                                            idValidationNote: idMeta.validationNote,
                                            officerRoles: cur.officerRoles.filter(
                                              (r) => r !== 'Petugas BKO'
                                            ).length
                                              ? cur.officerRoles.filter((r) => r !== 'Petugas BKO')
                                              : ['Petugas Gatur Lalin'],
                                            matchStatus: cur.employeeId
                                              ? 'matched_nip'
                                              : 'unmatched',
                                          };
                                        }
                                      )
                                    }
                                    className={`px-2 py-1 text-[11px] font-semibold rounded cursor-pointer ${
                                      !off.isBko
                                        ? 'bg-[#C23B26] text-white'
                                        : 'bg-slate-100 dark:bg-[#2A2A35] text-slate-600'
                                    }`}
                                  >
                                    Pegawai Dishub Banten
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updatePreviewPosOfficer(
                                        previewActivePos.id,
                                        off.id,
                                        (cur) => ({
                                          ...cur,
                                          isBko: true,
                                          employeeId: null,
                                          officerRoles: ['Petugas BKO'],
                                          externalInstitution:
                                            cur.externalInstitution ||
                                            cur.rawInstitution ||
                                            'Instansi Eksternal',
                                          idNeedsValidation: false,
                                          idValidationNote: undefined,
                                          matchStatus: 'bko_external',
                                        })
                                      )
                                    }
                                    className={`px-2 py-1 text-[11px] font-semibold rounded cursor-pointer ${
                                      off.isBko
                                        ? 'bg-amber-600 text-white'
                                        : 'bg-slate-100 dark:bg-[#2A2A35] text-slate-600'
                                    }`}
                                  >
                                    Tandai Petugas BKO
                                  </button>
                                </div>

                                {!off.isBko ? (
                                  <EmployeeAutocompleteInput
                                    employees={employees}
                                    value={off.officerName}
                                    selectedEmployeeId={off.employeeId}
                                    hideNip={hideNip}
                                    compact
                                    label="Hubungkan ke Data Pegawai Terpusat"
                                    placeholder="Ketik nama / NIP pegawai Dishub..."
                                    onChangeText={(txt) =>
                                      updatePreviewPosOfficer(
                                        previewActivePos.id,
                                        off.id,
                                        (cur) => {
                                          const idMeta = inspectOfficialEmployeeId(cur.nip);
                                          return {
                                            ...cur,
                                            officerName: txt,
                                            employeeId: null,
                                            idKind: idMeta.idKind,
                                            idNeedsValidation: idMeta.needsValidation,
                                            idValidationNote: idMeta.validationNote,
                                            matchStatus: 'unmatched',
                                          };
                                        }
                                      )
                                    }
                                    onSelectEmployee={(emp) =>
                                      updatePreviewPosOfficer(
                                        previewActivePos.id,
                                        off.id,
                                        (cur) => {
                                          const normalizedId = normalizeOfficialIdDigits(
                                            emp.nipOrNiPppk
                                          );
                                          const idMeta = inspectOfficialEmployeeId(normalizedId);
                                          const prevDigits = normalizeOfficialIdDigits(cur.nip);
                                          const isExactNipMatch =
                                            normalizedId.length >= 18 &&
                                            prevDigits === normalizedId;
                                          return {
                                            ...cur,
                                            employeeId: emp.id,
                                            officerName: emp.fullName,
                                            nip: normalizedId,
                                            jabatan: emp.positionTitle,
                                            unit: emp.unit,
                                            officialId: emp.officialId,
                                            agency: 'Dinas Perhubungan Provinsi Banten',
                                            isBko: false,
                                            idKind: idMeta.idKind,
                                            idNeedsValidation: idMeta.needsValidation,
                                            idValidationNote: idMeta.validationNote,
                                            matchStatus: isExactNipMatch
                                              ? 'matched_nip'
                                              : 'matched_name',
                                          };
                                        }
                                      )
                                    }
                                    onClearSelection={() =>
                                      updatePreviewPosOfficer(
                                        previewActivePos.id,
                                        off.id,
                                        (cur) => {
                                          const idMeta = inspectOfficialEmployeeId(cur.nip);
                                          return {
                                            ...cur,
                                            employeeId: null,
                                            idKind: idMeta.idKind,
                                            idNeedsValidation: idMeta.needsValidation,
                                            idValidationNote: idMeta.validationNote,
                                            matchStatus: 'unmatched',
                                          };
                                        }
                                      )
                                    }
                                  />
                                ) : (
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <input
                                      type="text"
                                      value={off.officerName}
                                      onChange={(e) =>
                                        updatePreviewPosOfficer(
                                          previewActivePos.id,
                                          off.id,
                                          (cur) => ({...cur, officerName: e.target.value})
                                        )
                                      }
                                      placeholder="Nama petugas BKO"
                                      className="px-2.5 py-1.5 text-xs bg-white dark:bg-[#1E1E24] border border-amber-300 dark:border-amber-700 rounded-lg"
                                    />
                                    <input
                                      type="text"
                                      value={off.externalInstitution || ''}
                                      onChange={(e) =>
                                        updatePreviewPosOfficer(
                                          previewActivePos.id,
                                          off.id,
                                          (cur) => ({
                                            ...cur,
                                            externalInstitution: e.target.value,
                                            agency: e.target.value,
                                          })
                                        )
                                      }
                                      placeholder="Asal instansi BKO"
                                      className="px-2.5 py-1.5 text-xs bg-white dark:bg-[#1E1E24] border border-amber-300 dark:border-amber-700 rounded-lg"
                                    />
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </>
                  ) : (
                    <div className="py-12 text-center text-xs text-slate-500">
                      Tidak ada Pos yang berhasil diekstrak dari dokumen ini.
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-[#2E2E38] bg-slate-50/70 dark:bg-[#18181D] flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500 dark:text-stone-400">
                Data akan dimasukkan ke formulir kegiatan terlebih dahulu agar Anda dapat
                memeriksa atau menambahkan detail sebelum disimpan ke Firestore.
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setExtractionPreview(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-stone-300 bg-white dark:bg-[#23232C] border border-slate-300 dark:border-[#3A3A47] rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={extractionPreview.posList.length === 0}
                  onClick={handleApplyExtractionPreview}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#C23B26] hover:bg-[#A6311E] disabled:opacity-50 rounded-lg cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>Terapkan ke Form Kegiatan</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Interactive Map Pin Picker Modal */}
      {pinPickerContext && (
        <PoskoPinPickerModal
          initialData={pinPickerContext.initialData}
          existingPoskos={existingPoskos}
          onClose={() => setPinPickerContext(null)}
          onConfirm={handleConfirmPinPicker}
        />
      )}
    </div>
  );
}
