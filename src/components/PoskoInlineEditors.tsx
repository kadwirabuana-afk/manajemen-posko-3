import React, {useEffect, useMemo, useRef, useState} from 'react';
import {AlertTriangle, Calendar, Check, Edit3, Loader2, MapPin, Pencil, Power, Trash2, X} from 'lucide-react';
import {normalizePoskoType, type Posko, type PoskoAssignment} from '../types/posko';
import {
  FIELD_LIMITS,
  findOfficerCrossPosDateConflicts,
  formatAssignmentRolesLabel,
  formatFirestoreFriendlyError,
  formatShortIndoDateLabel,
  getAssignmentDateRangeLabel,
  getAssignmentRoles,
  getBantenBoundsWarning,
  getOfficerAttendanceToday,
  getTodayDateString,
  hasPoskoAttendanceToday,
  isAssignmentScheduledOnDate,
  normalizeEffectiveDatesList,
  parseCoordPairPaste,
  sortAssignmentsBySchedule,
  validatePoskoInlineEdit,
  type PoskoInlineUpdatePayload,
} from '../lib/validation';
import type {Attendance} from '../types/posko';
import {PoskoCoordMapPickerModal} from './PoskoCoordMapPickerModal';

type InlineFieldKey = 'name' | 'corridor' | 'commanderName' | 'coords';

interface PoskoInlineRowProps {
  posko: Posko;
  assigned: PoskoAssignment[];
  allOperationAssignments?: PoskoAssignment[];
  operationEffectiveDates?: string[];
  referenceDate?: string;
  attendances: Attendance[];
  isAdmin: boolean;
  onInlineSave: (posko: Posko, updates: PoskoInlineUpdatePayload) => Promise<void>;
  onFocusMap: (lat: number, lng: number, label: string) => void;
  onOpenModalEdit: (posko: Posko) => void;
  onToggleActive: (posko: Posko) => Promise<void>;
  onDelete: (posko: Posko) => void;
}

export function PoskoInlineTableRow({
  posko,
  assigned,
  allOperationAssignments,
  operationEffectiveDates,
  referenceDate,
  attendances,
  isAdmin,
  onInlineSave,
  onFocusMap,
  onOpenModalEdit,
  onToggleActive,
  onDelete,
}: PoskoInlineRowProps) {
  const effectiveRefDate = referenceDate || getTodayDateString();
  const sortedAssigned = useMemo(() => sortAssignmentsBySchedule(assigned), [assigned]);
  const crossPosConflicts = useMemo(
    () =>
      findOfficerCrossPosDateConflicts(
        allOperationAssignments && allOperationAssignments.length > 0
          ? allOperationAssignments
          : assigned,
        operationEffectiveDates
      ),
    [allOperationAssignments, assigned, operationEffectiveDates]
  );
  const [editingField, setEditingField] = useState<InlineFieldKey | null>(null);
  const [nameDraft, setNameDraft] = useState(posko.name);
  const [corridorDraft, setCorridorDraft] = useState(posko.corridor);
  const [commanderDraft, setCommanderDraft] = useState(posko.commanderName);
  const [latDraft, setLatDraft] = useState(posko.lat.toFixed(6));
  const [lngDraft, setLngDraft] = useState(posko.lng.toFixed(6));
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [mapPickerOpen, setMapPickerOpen] = useState(false);

  const primaryInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!editingField) {
      setNameDraft(posko.name);
      setCorridorDraft(posko.corridor);
      setCommanderDraft(posko.commanderName);
      setLatDraft(posko.lat.toFixed(6));
      setLngDraft(posko.lng.toFixed(6));
    }
  }, [posko.name, posko.corridor, posko.commanderName, posko.lat, posko.lng, editingField]);

  useEffect(() => {
    if (editingField && primaryInputRef.current) {
      primaryInputRef.current.focus();
      primaryInputRef.current.select();
    }
  }, [editingField]);

  const startEdit = (field: InlineFieldKey) => {
    if (!isAdmin || saving) return;
    setNameDraft(posko.name);
    setCorridorDraft(posko.corridor);
    setCommanderDraft(posko.commanderName);
    setLatDraft(posko.lat.toFixed(6));
    setLngDraft(posko.lng.toFixed(6));
    setErrorMsg(null);
    setEditingField(field);
  };

  const cancelEdit = () => {
    if (saving) return;
    setEditingField(null);
    setErrorMsg(null);
    setNameDraft(posko.name);
    setCorridorDraft(posko.corridor);
    setCommanderDraft(posko.commanderName);
    setLatDraft(posko.lat.toFixed(6));
    setLngDraft(posko.lng.toFixed(6));
  };

  const commitEdit = async () => {
    if (!isAdmin || !editingField || saving) return;

    const validation = validatePoskoInlineEdit({
      name: editingField === 'name' ? nameDraft : posko.name,
      corridor: editingField === 'corridor' ? corridorDraft : posko.corridor,
      commanderName: editingField === 'commanderName' ? commanderDraft : posko.commanderName,
      latText: editingField === 'coords' ? latDraft : posko.lat.toFixed(6),
      lngText: editingField === 'coords' ? lngDraft : posko.lng.toFixed(6),
    });

    if (validation.error || !validation.parsed) {
      setErrorMsg(validation.error || 'Isian tidak valid.');
      return;
    }

    const p = validation.parsed;
    const isUnchanged =
      p.name === posko.name &&
      p.corridor === posko.corridor &&
      p.commanderName === posko.commanderName &&
      p.lat === posko.lat &&
      p.lng === posko.lng;

    if (isUnchanged) {
      setEditingField(null);
      setErrorMsg(null);
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      await onInlineSave(posko, p);
      setEditingField(null);
    } catch (err) {
      setErrorMsg(
        formatFirestoreFriendlyError(err, 'Gagal menyimpan perubahan pos. Periksa data lalu coba lagi.')
      );
    } finally {
      setSaving(false);
    }
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      void commitEdit();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      cancelEdit();
    }
  };

  const handleCoordPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData('text');
    const pair = parseCoordPairPaste(text);
    if (pair) {
      e.preventDefault();
      setLatDraft(pair.lat);
      setLngDraft(pair.lng);
      setErrorMsg(null);
    }
  };

  const handleLatChange = (val: string) => {
    const pair = parseCoordPairPaste(val);
    if (pair) {
      setLatDraft(pair.lat);
      setLngDraft(pair.lng);
      setErrorMsg(null);
      return;
    }
    setLatDraft(val);
    setErrorMsg(null);
  };

  const handleLngChange = (val: string) => {
    const pair = parseCoordPairPaste(val);
    if (pair) {
      setLatDraft(pair.lat);
      setLngDraft(pair.lng);
      setErrorMsg(null);
      return;
    }
    setLngDraft(val);
    setErrorMsg(null);
  };

  const isPosPresent = hasPoskoAttendanceToday(posko.id, attendances);
  const coordBoundsWarning =
    editingField === 'coords' ? getBantenBoundsWarning(latDraft, lngDraft) : null;

  return (
    <>
      <tr className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors align-top">
        {/* Kolom 1: Kode & Nama Pos Pam */}
        <td className="py-3 px-4 min-w-[230px]">
          {editingField === 'name' && isAdmin ? (
            <div className="space-y-2">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {posko.code} — Nama Pos (2–100 karakter)
              </div>
              <input
                ref={primaryInputRef}
                type="text"
                disabled={saving}
                maxLength={FIELD_LIMITS.nameMax}
                value={nameDraft}
                onChange={(e) => {
                  setNameDraft(e.target.value);
                  setErrorMsg(null);
                }}
                onKeyDown={handleInputKeyDown}
                aria-label={`Edit nama pos ${posko.code}`}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-sky-500 dark:border-sky-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/30"
              />
              {errorMsg && (
                <div className="text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 rounded-lg px-2.5 py-1.5">
                  {errorMsg}
                </div>
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void commitEdit()}
                  className="min-h-[44px] px-3 py-1.5 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-600 dark:bg-sky-600 dark:hover:bg-sky-500 disabled:opacity-60 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  <span>{saving ? 'Menyimpan...' : 'Simpan'}</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={cancelEdit}
                  className="min-h-[44px] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-60 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Batal</span>
                </button>
              </div>
            </div>
          ) : (
            <div>
              {isAdmin ? (
                <button
                  type="button"
                  onClick={() => startEdit('name')}
                  title="Klik untuk mengedit nama pos"
                  className={`group text-left font-semibold inline-flex items-start gap-1.5 rounded-lg px-1.5 py-1 -mx-1.5 -my-1 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors cursor-pointer ${
                    isPosPresent
                      ? 'text-blue-700 dark:text-blue-400'
                      : 'text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <span>
                    {posko.code} — {posko.name}
                  </span>
                  <Pencil className="w-3.5 h-3.5 mt-0.5 shrink-0 text-slate-400 dark:text-slate-500 group-hover:text-sky-600 dark:group-hover:text-sky-400" />
                </button>
              ) : (
                <div
                  className={`font-semibold ${
                    isPosPresent
                      ? 'text-blue-700 dark:text-blue-400'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {posko.code} — {posko.name}
                </div>
              )}
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {normalizePoskoType(posko.type)} · Radius {posko.radiusMeters}m ·{' '}
                <span
                  className={
                    isPosPresent
                      ? 'font-semibold text-blue-700 dark:text-blue-400'
                      : 'text-slate-400 dark:text-slate-500'
                  }
                >
                  {isPosPresent ? 'Sudah Hadir' : 'Belum Hadir'}
                </span>
              </div>
            </div>
          )}
        </td>

        {/* Kolom 2: Ruas / Simpul */}
        <td className="py-3 px-3 min-w-[200px] text-slate-700 dark:text-slate-300">
          {editingField === 'corridor' && isAdmin ? (
            <div className="space-y-2">
              <input
                ref={primaryInputRef}
                type="text"
                disabled={saving}
                maxLength={FIELD_LIMITS.corridorMax}
                value={corridorDraft}
                onChange={(e) => {
                  setCorridorDraft(e.target.value);
                  setErrorMsg(null);
                }}
                onKeyDown={handleInputKeyDown}
                aria-label={`Edit ruas atau simpul ${posko.code}`}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-sky-500 dark:border-sky-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/30"
              />
              {errorMsg && (
                <div className="text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 rounded-lg px-2.5 py-1.5">
                  {errorMsg}
                </div>
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void commitEdit()}
                  className="min-h-[44px] px-3 py-1.5 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-600 dark:bg-sky-600 dark:hover:bg-sky-500 disabled:opacity-60 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  <span>{saving ? 'Menyimpan...' : 'Simpan'}</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={cancelEdit}
                  className="min-h-[44px] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-60 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Batal</span>
                </button>
              </div>
            </div>
          ) : isAdmin ? (
            <button
              type="button"
              onClick={() => startEdit('corridor')}
              title="Klik untuk mengedit ruas / simpul"
              className="group text-left inline-flex items-start gap-1.5 rounded-lg px-1.5 py-1 -mx-1.5 -my-1 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
            >
              <span>{posko.corridor}</span>
              <Pencil className="w-3.5 h-3.5 mt-0.5 shrink-0 text-slate-400 dark:text-slate-500 group-hover:text-sky-600 dark:group-hover:text-sky-400" />
            </button>
          ) : (
            <span>{posko.corridor}</span>
          )}
        </td>

        {/* Kolom 3: Koordinator */}
        <td className="py-3 px-3 min-w-[160px] text-slate-700 dark:text-slate-300">
          {editingField === 'commanderName' && isAdmin ? (
            <div className="space-y-2">
              <input
                ref={primaryInputRef}
                type="text"
                disabled={saving}
                maxLength={FIELD_LIMITS.nameMax}
                value={commanderDraft}
                placeholder="Boleh kosong"
                onChange={(e) => {
                  setCommanderDraft(e.target.value);
                  setErrorMsg(null);
                }}
                onKeyDown={handleInputKeyDown}
                aria-label={`Edit koordinator ${posko.code}`}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-sky-500 dark:border-sky-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/30"
              />
              {errorMsg && (
                <div className="text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 rounded-lg px-2.5 py-1.5">
                  {errorMsg}
                </div>
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void commitEdit()}
                  className="min-h-[44px] px-3 py-1.5 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-600 dark:bg-sky-600 dark:hover:bg-sky-500 disabled:opacity-60 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  <span>{saving ? 'Menyimpan...' : 'Simpan'}</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={cancelEdit}
                  className="min-h-[44px] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-60 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Batal</span>
                </button>
              </div>
            </div>
          ) : isAdmin ? (
            <button
              type="button"
              onClick={() => startEdit('commanderName')}
              title="Klik untuk mengedit koordinator"
              className="group text-left inline-flex items-start gap-1.5 rounded-lg px-1.5 py-1 -mx-1.5 -my-1 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
            >
              <span className={posko.commanderName ? '' : 'italic text-slate-400 dark:text-slate-500'}>
                {posko.commanderName || 'Belum diisi'}
              </span>
              <Pencil className="w-3.5 h-3.5 mt-0.5 shrink-0 text-slate-400 dark:text-slate-500 group-hover:text-sky-600 dark:group-hover:text-sky-400" />
            </button>
          ) : (
            <span className={posko.commanderName ? '' : 'italic text-slate-400 dark:text-slate-500'}>
              {posko.commanderName || 'Belum diisi'}
            </span>
          )}
        </td>

        {/* Kolom 4: Petugas Ditugaskan (diurutkan per tanggal mulai & shift) */}
        <td className="py-3 px-3">
          {sortedAssigned.length === 0 ? (
            <span className="text-xs text-slate-400 dark:text-slate-500">Belum diisi</span>
          ) : (
            <div className="space-y-1 text-xs">
              {sortedAssigned.map((a) => {
                const isOfficerPresent = Boolean(
                  getOfficerAttendanceToday(posko.id, a.officerName, attendances)
                );
                const rolesLabel = formatAssignmentRolesLabel(a);
                const hasPatrol = getAssignmentRoles(a).includes('Petugas Patroli');
                const normalizedDates = normalizeEffectiveDatesList(a.assignedDates);
                const dateLabel = getAssignmentDateRangeLabel(a.assignedDates, effectiveRefDate);
                const isOnDateToday = isAssignmentScheduledOnDate(a, effectiveRefDate);
                const isUpcoming =
                  !isOnDateToday &&
                  normalizedDates.length > 0 &&
                  normalizedDates[0] > effectiveRefDate;
                const conflicts = crossPosConflicts.get(a.id) || [];
                return (
                  <div
                    key={a.id}
                    className={
                      isOfficerPresent
                        ? 'text-blue-700 dark:text-blue-400 font-semibold'
                        : isOnDateToday
                          ? 'text-slate-700 dark:text-slate-300'
                          : 'text-slate-400 dark:text-slate-500'
                    }
                  >
                    <div>
                      {a.officerName}
                      {a.jabatan ? ` - ${a.jabatan}` : ''}{' '}
                      <span
                        className={
                          isOfficerPresent
                            ? 'text-blue-600 dark:text-blue-300 font-normal'
                            : 'text-slate-400 dark:text-slate-500'
                        }
                      >
                        ({rolesLabel}
                        {a.isBko && a.externalInstitution ? ` · ${a.externalInstitution}` : ''}
                        {hasPatrol && a.patrolCorridorName ? ` · ${a.patrolCorridorName}` : ''}
                        {' · '}
                        {isOfficerPresent
                          ? 'Hadir'
                          : isUpcoming
                            ? 'Belum Mulai'
                            : !isOnDateToday
                              ? 'Selesai'
                              : 'Belum Hadir'}
                        )
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1 mt-0.5 font-normal">
                      <span
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] border ${
                          isUpcoming
                            ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300'
                            : !isOnDateToday
                              ? 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                              : 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        <Calendar className="w-2.5 h-2.5 shrink-0" />
                        <span>{dateLabel}</span>
                      </span>
                      {conflicts.length > 0 && (
                        <span
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200"
                          title={`Tanggal bentrok dengan: ${conflicts
                            .map((c) =>
                              c.allDatesOverlap
                                ? `${c.otherPoskoName} (semua tgl)`
                                : `${c.otherPoskoName} (${c.overlapDates
                                    .map((d) => formatShortIndoDateLabel(d))
                                    .join(', ')})`
                            )
                            .join('; ')}`}
                        >
                          <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
                          <span>
                            Bentrok di {conflicts.map((c) => c.otherPoskoName).join(', ')}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </td>

        {/* Kolom 5: Koordinat */}
        <td className="py-3 px-3 min-w-[230px] font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300">
          {editingField === 'coords' && isAdmin ? (
            <div className="space-y-2 font-sans">
              <div className="grid grid-cols-1 gap-1.5">
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    Lintang (lat)
                  </span>
                  <input
                    ref={primaryInputRef}
                    type="text"
                    inputMode="decimal"
                    disabled={saving}
                    value={latDraft}
                    onChange={(e) => handleLatChange(e.target.value)}
                    onPaste={handleCoordPaste}
                    onKeyDown={handleInputKeyDown}
                    placeholder="-5.930722"
                    aria-label={`Lintang (lat) ${posko.code}`}
                    className="w-full min-h-[44px] px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-sky-500 dark:border-sky-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/30"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    Bujur (lng)
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    disabled={saving}
                    value={lngDraft}
                    onChange={(e) => handleLngChange(e.target.value)}
                    onPaste={handleCoordPaste}
                    onKeyDown={handleInputKeyDown}
                    placeholder="105.995660"
                    aria-label={`Bujur (lng) ${posko.code}`}
                    className="w-full min-h-[44px] px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-sky-500 dark:border-sky-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/30"
                  />
                </label>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Tip: tempel &quot;-5.930722, 105.995660&quot; otomatis terpecah.
              </div>
              {coordBoundsWarning && (
                <div className="flex items-start gap-1.5 text-xs font-medium text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 rounded-lg px-2.5 py-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  <span>{coordBoundsWarning}</span>
                </div>
              )}
              {errorMsg && (
                <div className="text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 rounded-lg px-2.5 py-1.5">
                  {errorMsg}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setMapPickerOpen(true)}
                  className="min-h-[44px] px-2.5 py-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/70 border border-sky-200 dark:border-sky-800 disabled:opacity-60 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Pilih dari peta</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void commitEdit()}
                  className="min-h-[44px] px-3 py-1.5 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-600 dark:bg-sky-600 dark:hover:bg-sky-500 disabled:opacity-60 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  <span>{saving ? 'Menyimpan...' : 'Simpan'}</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={cancelEdit}
                  className="min-h-[44px] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-60 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Batal</span>
                </button>
              </div>
            </div>
          ) : isAdmin ? (
            <button
              type="button"
              onClick={() => startEdit('coords')}
              title="Klik untuk mengedit koordinat"
              className="group text-left inline-flex items-start gap-1.5 rounded-lg px-1.5 py-1 -mx-1.5 -my-1 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
            >
              <span>
                {posko.lat.toFixed(6)}, {posko.lng.toFixed(6)}
              </span>
              <Pencil className="w-3.5 h-3.5 mt-0.5 shrink-0 text-slate-400 dark:text-slate-500 group-hover:text-sky-600 dark:group-hover:text-sky-400" />
            </button>
          ) : (
            <span>
              {posko.lat.toFixed(6)}, {posko.lng.toFixed(6)}
            </span>
          )}
        </td>

        {/* Kolom 6: Aksi (Peta | Ubah & Petugas | Nonaktif | Hapus) */}
        <td className="py-3 px-4 text-right whitespace-nowrap">
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onFocusMap(posko.lat, posko.lng, posko.name)}
              className="min-h-[44px] px-2.5 py-1 text-xs font-medium text-sky-700 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/60 rounded-md cursor-pointer"
            >
              Peta
            </button>
            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => onOpenModalEdit(posko)}
                  className="min-h-[44px] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md cursor-pointer"
                >
                  Ubah &amp; Petugas
                </button>
                <button
                  type="button"
                  onClick={() => void onToggleActive(posko)}
                  className={`min-h-[44px] inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                    posko.isActive
                      ? 'text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/60'
                      : 'text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/60'
                  }`}
                  title={posko.isActive ? 'Nonaktifkan Posko' : 'Aktifkan Posko'}
                >
                  <Power className="w-3.5 h-3.5" />
                  {posko.isActive ? 'Nonaktif' : 'Aktifkan'}
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(posko)}
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center p-1.5 text-slate-500 dark:text-slate-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60 rounded-md cursor-pointer"
                  title="Hapus Pos Pam"
                  aria-label={`Hapus Pos Pam ${posko.code}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </td>
      </tr>

      <PoskoCoordMapPickerModal
        isOpen={mapPickerOpen}
        initialLat={Number(latDraft) || posko.lat}
        initialLng={Number(lngDraft) || posko.lng}
        poskoTitle={`${posko.code} — ${posko.name}`}
        radiusMeters={posko.radiusMeters}
        onClose={() => setMapPickerOpen(false)}
        onConfirm={(coords) => {
          setLatDraft(coords.lat.toFixed(6));
          setLngDraft(coords.lng.toFixed(6));
          setErrorMsg(null);
          setMapPickerOpen(false);
        }}
      />
    </>
  );
}

interface PoskoMobileInlineCardProps {
  posko: Posko;
  assignedCount: number;
  isAdmin: boolean;
  onInlineSave?: (posko: Posko, updates: PoskoInlineUpdatePayload) => Promise<void>;
  onEditPosko?: (posko: Posko) => void;
  onTogglePoskoActive?: (posko: Posko) => Promise<void>;
  onDeletePosko?: (posko: Posko) => void;
}

export function PoskoMobileInlineCard({
  posko,
  assignedCount,
  isAdmin,
  onInlineSave,
  onEditPosko,
  onTogglePoskoActive,
  onDeletePosko,
}: PoskoMobileInlineCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [nameDraft, setNameDraft] = useState(posko.name);
  const [corridorDraft, setCorridorDraft] = useState(posko.corridor);
  const [commanderDraft, setCommanderDraft] = useState(posko.commanderName);
  const [latDraft, setLatDraft] = useState(posko.lat.toFixed(6));
  const [lngDraft, setLngDraft] = useState(posko.lng.toFixed(6));
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [mapPickerOpen, setMapPickerOpen] = useState(false);

  const nameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isEditing) {
      setNameDraft(posko.name);
      setCorridorDraft(posko.corridor);
      setCommanderDraft(posko.commanderName);
      setLatDraft(posko.lat.toFixed(6));
      setLngDraft(posko.lng.toFixed(6));
    }
  }, [posko.name, posko.corridor, posko.commanderName, posko.lat, posko.lng, isEditing]);

  useEffect(() => {
    if (isEditing && nameInputRef.current) {
      nameInputRef.current.focus();
    }
  }, [isEditing]);

  const openEdit = () => {
    if (!isAdmin || !onInlineSave || saving) return;
    setNameDraft(posko.name);
    setCorridorDraft(posko.corridor);
    setCommanderDraft(posko.commanderName);
    setLatDraft(posko.lat.toFixed(6));
    setLngDraft(posko.lng.toFixed(6));
    setErrorMsg(null);
    setIsEditing(true);
  };

  const cancelEdit = () => {
    if (saving) return;
    setIsEditing(false);
    setErrorMsg(null);
  };

  const commitEdit = async () => {
    if (!isAdmin || !onInlineSave || saving) return;
    const validation = validatePoskoInlineEdit({
      name: nameDraft,
      corridor: corridorDraft,
      commanderName: commanderDraft,
      latText: latDraft,
      lngText: lngDraft,
    });

    if (validation.error || !validation.parsed) {
      setErrorMsg(validation.error || 'Isian tidak valid.');
      return;
    }

    const p = validation.parsed;
    const isUnchanged =
      p.name === posko.name &&
      p.corridor === posko.corridor &&
      p.commanderName === posko.commanderName &&
      p.lat === posko.lat &&
      p.lng === posko.lng;

    if (isUnchanged) {
      setIsEditing(false);
      setErrorMsg(null);
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      await onInlineSave(posko, p);
      setIsEditing(false);
    } catch (err) {
      setErrorMsg(
        formatFirestoreFriendlyError(err, 'Gagal menyimpan perubahan pos. Periksa data lalu coba lagi.')
      );
    } finally {
      setSaving(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      void commitEdit();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      cancelEdit();
    }
  };

  const handleCoordPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData('text');
    const pair = parseCoordPairPaste(text);
    if (pair) {
      e.preventDefault();
      setLatDraft(pair.lat);
      setLngDraft(pair.lng);
      setErrorMsg(null);
    }
  };

  const handleLatChange = (val: string) => {
    const pair = parseCoordPairPaste(val);
    if (pair) {
      setLatDraft(pair.lat);
      setLngDraft(pair.lng);
      setErrorMsg(null);
      return;
    }
    setLatDraft(val);
    setErrorMsg(null);
  };

  const handleLngChange = (val: string) => {
    const pair = parseCoordPairPaste(val);
    if (pair) {
      setLatDraft(pair.lat);
      setLngDraft(pair.lng);
      setErrorMsg(null);
      return;
    }
    setLngDraft(val);
    setErrorMsg(null);
  };

  const boundsWarning = isEditing ? getBantenBoundsWarning(latDraft, lngDraft) : null;

  return (
    <>
      <div className="p-3 rounded-2xl bg-[#FBF7F4] dark:bg-[#1B1B21] border border-[#E5D4C8] dark:border-slate-800 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#1C1917] dark:text-slate-100 truncate">
              {posko.code} — {posko.name}
            </div>
            <div className="text-[11px] text-stone-600 dark:text-slate-400 truncate">
              {normalizePoskoType(posko.type)} · Radius {posko.radiusMeters}m · {assignedCount} petugas
            </div>
          </div>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
              posko.isActive
                ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300'
                : 'bg-stone-200 dark:bg-slate-800 text-stone-700 dark:text-slate-300'
            }`}
          >
            {posko.isActive ? 'Aktif' : 'Nonaktif'}
          </span>
        </div>

        {isEditing && isAdmin ? (
          <div className="space-y-2.5 pt-1 border-t border-[#E5D4C8] dark:border-slate-800">
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-stone-700 dark:text-slate-300">
                Nama Pos (2–100 karakter)
              </span>
              <input
                ref={nameInputRef}
                type="text"
                disabled={saving}
                maxLength={FIELD_LIMITS.nameMax}
                value={nameDraft}
                onChange={(e) => {
                  setNameDraft(e.target.value);
                  setErrorMsg(null);
                }}
                onKeyDown={handleKeyDown}
                className="w-full min-h-[44px] px-3 py-2 text-xs bg-white dark:bg-[#24242C] text-[#1C1917] dark:text-slate-100 border border-[#D4BCAE] dark:border-slate-700 rounded-xl focus:outline-none focus:border-sky-500"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-stone-700 dark:text-slate-300">
                Ruas / Simpul
              </span>
              <input
                type="text"
                disabled={saving}
                maxLength={FIELD_LIMITS.corridorMax}
                value={corridorDraft}
                onChange={(e) => {
                  setCorridorDraft(e.target.value);
                  setErrorMsg(null);
                }}
                onKeyDown={handleKeyDown}
                className="w-full min-h-[44px] px-3 py-2 text-xs bg-white dark:bg-[#24242C] text-[#1C1917] dark:text-slate-100 border border-[#D4BCAE] dark:border-slate-700 rounded-xl focus:outline-none focus:border-sky-500"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-stone-700 dark:text-slate-300">
                Koordinator (boleh kosong)
              </span>
              <input
                type="text"
                disabled={saving}
                maxLength={FIELD_LIMITS.nameMax}
                value={commanderDraft}
                placeholder="Nama koordinator pos"
                onChange={(e) => {
                  setCommanderDraft(e.target.value);
                  setErrorMsg(null);
                }}
                onKeyDown={handleKeyDown}
                className="w-full min-h-[44px] px-3 py-2 text-xs bg-white dark:bg-[#24242C] text-[#1C1917] dark:text-slate-100 border border-[#D4BCAE] dark:border-slate-700 rounded-xl focus:outline-none focus:border-sky-500"
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-stone-700 dark:text-slate-300">
                  Lintang (lat)
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  disabled={saving}
                  value={latDraft}
                  onChange={(e) => handleLatChange(e.target.value)}
                  onPaste={handleCoordPaste}
                  onKeyDown={handleKeyDown}
                  className="w-full min-h-[44px] px-2.5 py-2 text-xs font-mono bg-white dark:bg-[#24242C] text-[#1C1917] dark:text-slate-100 border border-[#D4BCAE] dark:border-slate-700 rounded-xl focus:outline-none focus:border-sky-500"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-stone-700 dark:text-slate-300">
                  Bujur (lng)
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  disabled={saving}
                  value={lngDraft}
                  onChange={(e) => handleLngChange(e.target.value)}
                  onPaste={handleCoordPaste}
                  onKeyDown={handleKeyDown}
                  className="w-full min-h-[44px] px-2.5 py-2 text-xs font-mono bg-white dark:bg-[#24242C] text-[#1C1917] dark:text-slate-100 border border-[#D4BCAE] dark:border-slate-700 rounded-xl focus:outline-none focus:border-sky-500"
                />
              </label>
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={() => setMapPickerOpen(true)}
              className="w-full min-h-[44px] px-3 py-2 text-xs font-semibold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>Pilih dari peta</span>
            </button>

            {boundsWarning && (
              <div className="flex items-start gap-1.5 text-xs font-medium text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 rounded-xl px-2.5 py-2">
                <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                <span>{boundsWarning}</span>
              </div>
            )}

            {errorMsg && (
              <div className="text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 rounded-xl px-2.5 py-2">
                {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={cancelEdit}
                className="min-h-[44px] px-3 py-2 text-xs font-semibold text-[#1C1917] dark:text-slate-200 bg-white dark:bg-[#24242C] border border-[#E5D4C8] dark:border-slate-700 rounded-xl inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Batal</span>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void commitEdit()}
                className="min-h-[44px] px-3 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-600 dark:bg-sky-600 dark:hover:bg-sky-500 disabled:opacity-60 rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                <span>{saving ? 'Menyimpan...' : 'Simpan'}</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="space-y-1 text-[11px] text-stone-700 dark:text-slate-300">
              <div className="truncate">
                <span className="font-semibold text-stone-500 dark:text-slate-400">Ruas: </span>
                {posko.corridor}
              </div>
              <div className="truncate">
                <span className="font-semibold text-stone-500 dark:text-slate-400">Koordinator: </span>
                {posko.commanderName || 'Belum diisi'}
              </div>
              <div className="font-mono tabular-nums text-[11px] text-stone-600 dark:text-slate-400">
                {posko.lat.toFixed(6)}, {posko.lng.toFixed(6)}
              </div>
            </div>

            {isAdmin && (
              <div className="flex flex-wrap items-center gap-1.5">
                {onInlineSave && (
                  <button
                    type="button"
                    onClick={openEdit}
                    className="min-h-[44px] px-3 py-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 rounded-xl inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Ubah</span>
                  </button>
                )}
                {onEditPosko && (
                  <button
                    type="button"
                    onClick={() => onEditPosko(posko)}
                    className="flex-1 min-h-[44px] px-2.5 py-1.5 text-xs font-semibold text-[#1C1917] dark:text-slate-200 bg-white dark:bg-[#24242C] border border-[#E5D4C8] dark:border-slate-700 rounded-xl inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Ubah &amp; Petugas</span>
                  </button>
                )}
                {onTogglePoskoActive && (
                  <button
                    type="button"
                    onClick={() => void onTogglePoskoActive(posko)}
                    className="min-h-[44px] px-2.5 py-1.5 text-xs font-semibold text-stone-700 dark:text-slate-200 bg-white dark:bg-[#24242C] border border-[#E5D4C8] dark:border-slate-700 rounded-xl inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>{posko.isActive ? 'Nonaktif' : 'Aktifkan'}</span>
                  </button>
                )}
                {onDeletePosko && (
                  <button
                    type="button"
                    onClick={() => onDeletePosko(posko)}
                    aria-label={`Hapus Posko ${posko.code}`}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 rounded-xl cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>

      <PoskoCoordMapPickerModal
        isOpen={mapPickerOpen}
        initialLat={Number(latDraft) || posko.lat}
        initialLng={Number(lngDraft) || posko.lng}
        poskoTitle={`${posko.code} — ${posko.name}`}
        radiusMeters={posko.radiusMeters}
        onClose={() => setMapPickerOpen(false)}
        onConfirm={(coords) => {
          setLatDraft(coords.lat.toFixed(6));
          setLngDraft(coords.lng.toFixed(6));
          setErrorMsg(null);
          setMapPickerOpen(false);
        }}
      />
    </>
  );
}
