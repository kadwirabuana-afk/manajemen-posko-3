import React, {useEffect, useMemo, useState} from 'react';
import {
  Ban,
  CheckCircle2,
  Edit3,
  Mail,
  Phone,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserCog,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  CANONICAL_DUTY_CATEGORIES,
  KESATUAN_OPTIONS,
  formatDutyCategoryLabel,
  getBkoScheduleStatus,
  getUserDutyRoles,
  isBkoDutyCategory,
  normalizeDutyCategory,
  normalizeKesatuan,
  type CanonicalDutyCategory,
  type CustomDishubEmployee,
  type DutyCategory,
  type Kesatuan,
  type OrgOfficial,
  type OrgUnitCode,
  type Posko,
  type UserBadge,
  type UserRole,
} from '../types/posko';
import {BOOTSTRAPPED_ADMIN_EMAIL} from '../firebase';
import {ORG_UNIT_DEFINITIONS, ORG_UNIT_LABEL_MAP} from '../lib/dishubStructure';
import {
  inspectOfficialEmployeeId,
  normalizeOfficialIdDigits,
  searchDishubEmployees,
} from '../lib/employeeDirectory';
import {FIELD_LIMITS, sanitizeText} from '../lib/validation';
import type {EmployeeMaster, UpdateEmployeeSyncInput} from '../services/employeeSync';
import {EmployeeAutocompleteInput} from './EmployeeAutocompleteInput';

export interface UserPrivateContactInfo {
  email: string;
  phone: string;
}

interface UserManagementPanelProps {
  users: UserBadge[];
  poskos?: Posko[];
  privateInfoByUid?: Record<string, UserPrivateContactInfo>;
  currentUserUid: string;
  isLoading: boolean;
  canManageUsers?: boolean;
  customEmployees?: CustomDishubEmployee[];
  employeeMasters?: EmployeeMaster[];
  orgOfficials?: OrgOfficial[];
  onAddCustomEmployee?: (payload: {name: string; nip: string}) => Promise<void>;
  onDeleteCustomEmployee?: (emp: CustomDishubEmployee) => Promise<void>;
  onUpdateMasterEmployee?: (input: UpdateEmployeeSyncInput) => Promise<void>;
  onUpdateUserRole: (
    targetUser: UserBadge,
    updates: {
      role: UserRole;
      dutyCategory: DutyCategory;
      secondaryDutyCategory?: DutyCategory | '';
      assignedPoskoIds?: string[];
      bkoStartDate?: string;
      bkoEndDate?: string;
      kesatuan: Kesatuan;
      pangkat: string;
      nrp: string;
      externalInstitution?: string;
    }
  ) => Promise<void>;
  onToggleDisable?: (targetUser: UserBadge, disable: boolean) => Promise<void>;
  onResetUser?: (targetUser: UserBadge) => Promise<void>;
  onDeleteUser?: (targetUser: UserBadge) => Promise<void>;
}

interface UserRowEditorProps {
  badge: UserBadge;
  poskos?: Posko[];
  privateInfo?: UserPrivateContactInfo;
  isSelf: boolean;
  extraEmployees?: CustomDishubEmployee[];
  onSave: UserManagementPanelProps['onUpdateUserRole'];
  onToggleDisable?: (targetUser: UserBadge, disable: boolean) => Promise<void>;
  onResetUser?: (targetUser: UserBadge) => Promise<void>;
  onDeleteUser?: (targetUser: UserBadge) => Promise<void>;
}

type AccountTypeOption = CanonicalDutyCategory;

function resolveAccountType(badge: UserBadge): AccountTypeOption {
  return normalizeDutyCategory(badge.dutyCategory, badge.role);
}

function resolveSecondaryType(badge: UserBadge, primary: AccountTypeOption): CanonicalDutyCategory | '' {
  const raw = (badge.secondaryDutyCategory || '').trim();
  if (!raw || primary === 'Menunggu Penetapan') return '';
  const norm = normalizeDutyCategory(raw, badge.role);
  if (norm === 'Menunggu Penetapan' || norm === primary) return '';
  return norm;
}

function UserAccountControls({
  badge,
  poskos = [],
  privateInfo,
  isSelf,
  extraEmployees = [],
  onSave,
  onToggleDisable,
  onResetUser,
  onDeleteUser,
  variant,
}: UserRowEditorProps & {variant: 'table' | 'card'}) {
  const [accountType, setAccountType] = useState<AccountTypeOption>(() =>
    resolveAccountType(badge)
  );
  const [secondaryType, setSecondaryType] = useState<CanonicalDutyCategory | ''>(() =>
    resolveSecondaryType(badge, resolveAccountType(badge))
  );
  const [assignedPoskoIds, setAssignedPoskoIds] = useState<string[]>(
    () => badge.assignedPoskoIds || []
  );
  const [bkoStartDate, setBkoStartDate] = useState(badge.bkoStartDate || '');
  const [bkoEndDate, setBkoEndDate] = useState(badge.bkoEndDate || '');
  const [kesatuan, setKesatuan] = useState<Kesatuan>(() => normalizeKesatuan(badge.kesatuan));
  const [pangkat, setPangkat] = useState(badge.pangkat || '');
  const [nrp, setNrp] = useState(badge.nrp || '');
  const [externalInstitution, setExternalInstitution] = useState(badge.externalInstitution || '');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    const primary = resolveAccountType(badge);
    setAccountType(primary);
    setSecondaryType(resolveSecondaryType(badge, primary));
    setAssignedPoskoIds(badge.assignedPoskoIds || []);
    setBkoStartDate(badge.bkoStartDate || '');
    setBkoEndDate(badge.bkoEndDate || '');
    setKesatuan(normalizeKesatuan(badge.kesatuan));
    setPangkat(badge.pangkat || '');
    setNrp(badge.nrp || '');
    setExternalInstitution(badge.externalInstitution || '');
  }, [badge]);

  const matchedEmployeeWithNip = useMemo(() => {
    if (nrp.trim()) return null;
    const candidates = searchDishubEmployees(badge.displayName, 3, extraEmployees);
    return candidates.find((c) => Boolean(c.nip)) || null;
  }, [badge.displayName, nrp, extraEmployees]);

  const isPending = accountType === 'Menunggu Penetapan';
  const isDisabled = Boolean(badge.isDisabled);
  const hasBkoRole =
    isBkoDutyCategory(accountType) || (secondaryType !== '' && isBkoDutyCategory(secondaryType));
  const hasKoordinatorRole =
    accountType === 'Koordinator Pos' || secondaryType === 'Koordinator Pos';
  const bkoStatus = useMemo(
    () =>
      getBkoScheduleStatus({
        dutyCategory: accountType,
        secondaryDutyCategory: secondaryType,
        role: badge.role,
        bkoStartDate,
        bkoEndDate,
        bkoExpiresAt: badge.bkoExpiresAt,
      }),
    [accountType, secondaryType, badge.role, bkoStartDate, bkoEndDate, badge.bkoExpiresAt]
  );

  const isProtectedRootAdmin =
    Boolean(privateInfo?.email) &&
    privateInfo!.email.trim().toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
  const lockDestructive = isSelf || isProtectedRootAdmin || saving;

  const toggleAssignedPosko = (poskoId: string) => {
    setAssignedPoskoIds((prev) =>
      prev.includes(poskoId)
        ? prev.filter((id) => id !== poskoId)
        : prev.length < 20
          ? [...prev, poskoId]
          : prev
    );
  };

  const handleSaveRow = async () => {
    setSaving(true);
    try {
      const cleanSecondary: DutyCategory | '' =
        accountType === 'Menunggu Penetapan' || secondaryType === accountType
          ? ''
          : secondaryType;
      const nextRole: UserRole =
        accountType === 'Admin Posko' || cleanSecondary === 'Admin Posko' ? 'komandan' : 'petugas';
      const nextDutyCategory: DutyCategory = accountType;
      const includeKoordinator =
        nextDutyCategory === 'Koordinator Pos' || cleanSecondary === 'Koordinator Pos';
      const includeBko =
        isBkoDutyCategory(nextDutyCategory) ||
        (cleanSecondary !== '' && isBkoDutyCategory(cleanSecondary));

      await onSave(badge, {
        role: nextRole,
        dutyCategory: nextDutyCategory,
        secondaryDutyCategory: cleanSecondary,
        assignedPoskoIds: includeKoordinator ? assignedPoskoIds : [],
        bkoStartDate: includeBko ? bkoStartDate.trim() : '',
        bkoEndDate: includeBko ? bkoEndDate.trim() : '',
        kesatuan,
        pangkat: sanitizeText(pangkat, FIELD_LIMITS.pangkatMax),
        nrp: normalizeOfficialIdDigits(sanitizeText(nrp, FIELD_LIMITS.nrpMax)),
        externalInstitution: includeBko
          ? sanitizeText(externalInstitution, FIELD_LIMITS.institutionMax)
          : '',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleDisableClick = async () => {
    if (!onToggleDisable || lockDestructive) return;
    setSaving(true);
    try {
      await onToggleDisable(badge, !isDisabled);
    } finally {
      setSaving(false);
    }
  };

  const handleResetClick = async () => {
    if (!onResetUser || lockDestructive) return;
    setSaving(true);
    try {
      await onResetUser(badge);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteClick = async () => {
    if (!onDeleteUser || lockDestructive) return;
    setSaving(true);
    try {
      await onDeleteUser(badge);
    } finally {
      setSaving(false);
      setConfirmDelete(false);
    }
  };

  const identityBlock = (
    <div className="flex items-start gap-2.5 min-w-0">
      {badge.photoDataUrl ? (
        <img
          src={badge.photoDataUrl}
          alt={badge.displayName}
          className="w-10 h-10 rounded-xl object-cover border border-slate-200 dark:border-[#3A3A47] shrink-0"
        />
      ) : (
        <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-[#2A2A35] border border-slate-200 dark:border-[#3A3A47] text-slate-600 dark:text-stone-300 text-xs font-bold flex items-center justify-center shrink-0">
          {badge.displayName.slice(0, 2).toUpperCase()}
        </div>
      )}
      <div className="space-y-0.5 min-w-0">
        <div className="font-semibold text-slate-900 dark:text-stone-100 flex flex-wrap items-center gap-1.5">
          <span className={isDisabled ? 'line-through text-slate-500 dark:text-stone-500' : ''}>
            {badge.displayName}
          </span>
          {isSelf && <span className="text-xs font-normal text-sky-700 dark:text-sky-400">(Anda)</span>}
          {badge.profileCompleted && badge.photoDataUrl ? (
            <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
              Profil &amp; Foto OK
            </span>
          ) : !isPending ? (
            <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
              Belum Isi Profil/Foto
            </span>
          ) : null}
          {badge.employmentType === 'dishub_banten' ? (
            <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800/60">
              Dishub Banten
            </span>
          ) : badge.employmentType === 'eksternal' || hasBkoRole ? (
            <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-violet-50 dark:bg-violet-950/50 text-violet-800 dark:text-violet-300 border border-violet-200 dark:border-violet-800/60">
              {badge.externalInstitution ? `BKO · ${badge.externalInstitution}` : 'Petugas BKO'}
            </span>
          ) : null}
          {secondaryType && (
            <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60">
              + {secondaryType}
            </span>
          )}
          {hasBkoRole && bkoStatus === 'expired' && (
            <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-300 border border-red-200 dark:border-red-800/60">
              Masa BKO Habis
            </span>
          )}
          {hasBkoRole && bkoStatus === 'not_started' && (
            <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
              BKO Terjadwal
            </span>
          )}
          {isDisabled && (
            <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-300 border border-red-200 dark:border-red-800/60">
              Dinonaktifkan
            </span>
          )}
        </div>
        {privateInfo?.email ? (
          <div className="text-[11px] text-slate-600 dark:text-stone-400 inline-flex items-center gap-1 truncate max-w-[230px]">
            <Mail className="w-3 h-3 text-slate-400 dark:text-stone-500 shrink-0" />
            <span className="truncate">{privateInfo.email}</span>
          </div>
        ) : (
          <div className="text-[11px] text-slate-400 dark:text-stone-500 font-mono truncate max-w-[180px]">
            UID: {badge.uid.slice(0, 12)}...
          </div>
        )}
        {privateInfo?.phone && (
          <div className="text-[11px] text-slate-500 dark:text-stone-400 inline-flex items-center gap-1 ml-0 sm:ml-2">
            <Phone className="w-3 h-3 text-slate-400 dark:text-stone-500 shrink-0" />
            <span className="font-mono">{privateInfo.phone}</span>
          </div>
        )}
      </div>
    </div>
  );

  const actionButtons = (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      <button
        type="button"
        disabled={saving}
        onClick={() => void handleSaveRow()}
        className="px-3 py-1.5 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
      >
        {saving ? 'Menyimpan...' : 'Tetapkan'}
      </button>

      {onToggleDisable && !lockDestructive && (
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleToggleDisableClick()}
          title={isDisabled ? 'Aktifkan kembali akun petugas' : 'Nonaktifkan akun petugas'}
          className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border inline-flex items-center gap-1 cursor-pointer ${
            isDisabled
              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/50'
              : 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/60 hover:bg-amber-100 dark:hover:bg-amber-900/50'
          }`}
        >
          {isDisabled ? <UserCheck className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
          <span>{isDisabled ? 'Aktifkan' : 'Nonaktifkan'}</span>
        </button>
      )}

      {onResetUser && !lockDestructive && (
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleResetClick()}
          title="Reset peran ke Menunggu Penetapan"
          className="px-2 py-1.5 text-xs font-medium text-slate-700 dark:text-stone-200 bg-slate-100 dark:bg-[#2A2A35] hover:bg-slate-200 dark:hover:bg-[#353542] border border-slate-200 dark:border-[#3A3A47] rounded-lg inline-flex items-center gap-1 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset</span>
        </button>
      )}

      {onDeleteUser && !lockDestructive && (
        confirmDelete ? (
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleDeleteClick()}
              className="px-2 py-1.5 text-xs font-bold text-white bg-red-700 hover:bg-red-800 rounded-lg cursor-pointer"
            >
              Ya, Hapus
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="px-2 py-1.5 text-xs font-medium text-slate-700 dark:text-stone-200 bg-white dark:bg-[#2A2A35] border border-slate-300 dark:border-[#3A3A47] rounded-lg cursor-pointer"
            >
              Batal
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={saving}
            onClick={() => setConfirmDelete(true)}
            title="Hapus akun petugas dari daftar"
            className="p-1.5 text-slate-500 dark:text-stone-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )
      )}
    </div>
  );

  if (variant === 'card') {
    return (
      <div
        className={`p-3.5 rounded-2xl border space-y-2.5 ${
          isDisabled
            ? 'bg-red-50/40 dark:bg-red-950/25 border-red-200 dark:border-red-800/60'
            : isPending
              ? 'bg-amber-50/70 dark:bg-amber-950/25 border-amber-200 dark:border-amber-800/60'
              : 'bg-white dark:bg-[#23232B] border-slate-200 dark:border-[#32323D]'
        }`}
      >
        {identityBlock}

        <div className="grid grid-cols-1 gap-2">
          <div className="space-y-1">
            <label className="block text-[10px] font-semibold text-slate-500 dark:text-stone-400">
              Tugas Utama
            </label>
            <select
              aria-label={`Tugas Utama ${badge.displayName}`}
              disabled={isSelf || saving}
              value={accountType}
              onChange={(e) => {
                const next = e.target.value as AccountTypeOption;
                setAccountType(next);
                if (next === 'Menunggu Penetapan' || secondaryType === next) {
                  setSecondaryType('');
                }
              }}
              className={`w-full px-2.5 py-2 text-xs font-semibold rounded-xl border ${
                isPending
                  ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200'
                  : accountType === 'Admin Posko'
                    ? 'bg-slate-900 dark:bg-sky-700 border-slate-900 dark:border-sky-600 text-white'
                    : 'bg-white dark:bg-[#1B1B22] border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100'
              }`}
            >
              {CANONICAL_DUTY_CATEGORIES.map((opt) => (
                <option key={opt} value={opt}>
                  {formatDutyCategoryLabel(opt)}
                </option>
              ))}
            </select>
          </div>

          {!isPending && (
            <div className="space-y-1">
              <label className="block text-[10px] font-semibold text-slate-500 dark:text-stone-400">
                Tugas Tambahan (Opsional, Maks 2 Tugas)
              </label>
              <select
                aria-label={`Tugas Tambahan ${badge.displayName}`}
                disabled={isSelf || saving}
                value={secondaryType}
                onChange={(e) => setSecondaryType(e.target.value as CanonicalDutyCategory | '')}
                className="w-full px-2.5 py-2 text-xs bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-xl"
              >
                <option value="">Tidak Ada Tugas Tambahan</option>
                {CANONICAL_DUTY_CATEGORIES.filter(
                  (opt) => opt !== 'Menunggu Penetapan' && opt !== accountType
                ).map((opt) => (
                  <option key={opt} value={opt}>
                    {formatDutyCategoryLabel(opt)}
                  </option>
                ))}
              </select>
            </div>
          )}

          {hasKoordinatorRole && poskos.length > 0 && (
            <div className="p-2.5 rounded-xl bg-sky-50/70 dark:bg-sky-950/25 border border-sky-200 dark:border-sky-800/60 space-y-1.5">
              <div className="text-[10px] font-bold text-sky-900 dark:text-sky-200">
                Posko Wilayah Koordinator ({assignedPoskoIds.length} dipilih):
              </div>
              <div className="max-h-28 overflow-y-auto flex flex-wrap gap-1.5">
                {poskos.map((p) => {
                  const checked = assignedPoskoIds.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={saving}
                      onClick={() => toggleAssignedPosko(p.id)}
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold border cursor-pointer ${
                        checked
                          ? 'bg-sky-700 text-white border-sky-700'
                          : 'bg-white dark:bg-[#1B1B22] text-slate-700 dark:text-stone-300 border-slate-300 dark:border-[#3A3A47]'
                      }`}
                    >
                      {p.code} · {p.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {hasBkoRole && (
            <div className="p-2.5 rounded-xl bg-violet-50/70 dark:bg-violet-950/25 border border-violet-200 dark:border-violet-800/60 space-y-2">
              <input
                type="text"
                aria-label={`Asal Instansi ${badge.displayName}`}
                disabled={saving}
                maxLength={FIELD_LIMITS.institutionMax}
                value={externalInstitution}
                onChange={(e) => setExternalInstitution(e.target.value)}
                placeholder="Asal Instansi BKO (mis: Polda Banten / Jasa Raharja)"
                className="w-full px-2.5 py-2 text-xs bg-white dark:bg-[#1B1B22] border border-violet-300 dark:border-violet-700 text-slate-900 dark:text-stone-100 rounded-xl"
              />
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-0.5">
                  <label className="block text-[10px] font-semibold text-violet-900 dark:text-violet-200">
                    Mulai Tugas BKO
                  </label>
                  <input
                    type="date"
                    aria-label={`Tanggal Mulai BKO ${badge.displayName}`}
                    disabled={saving}
                    value={bkoStartDate}
                    onChange={(e) => setBkoStartDate(e.target.value)}
                    className="w-full px-2 py-1.5 text-[11px] bg-white dark:bg-[#1B1B22] border border-violet-300 dark:border-violet-700 text-slate-900 dark:text-stone-100 rounded-lg"
                  />
                </div>
                <div className="space-y-0.5">
                  <label className="block text-[10px] font-semibold text-violet-900 dark:text-violet-200">
                    Berakhir Tugas BKO
                  </label>
                  <input
                    type="date"
                    aria-label={`Tanggal Berakhir BKO ${badge.displayName}`}
                    disabled={saving}
                    value={bkoEndDate}
                    onChange={(e) => setBkoEndDate(e.target.value)}
                    className="w-full px-2 py-1.5 text-[11px] bg-white dark:bg-[#1B1B22] border border-violet-300 dark:border-violet-700 text-slate-900 dark:text-stone-100 rounded-lg"
                  />
                </div>
              </div>
            </div>
          )}

          <select
            aria-label={`Bidang ${badge.displayName}`}
            disabled={saving}
            value={kesatuan}
            onChange={(e) => setKesatuan(e.target.value as Kesatuan)}
            className="w-full px-2.5 py-2 text-xs bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-xl"
          >
            {KESATUAN_OPTIONS.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              aria-label={`Jabatan ${badge.displayName}`}
              disabled={saving}
              maxLength={FIELD_LIMITS.pangkatMax}
              value={pangkat}
              onChange={(e) => setPangkat(e.target.value)}
              placeholder="Jabatan"
              className="w-full px-2.5 py-2 text-xs bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-xl"
            />
            <div className="space-y-1">
              <input
                type="text"
                aria-label={`NIP ${badge.displayName}`}
                disabled={saving}
                maxLength={FIELD_LIMITS.nrpMax}
                value={nrp}
                onChange={(e) => setNrp(normalizeOfficialIdDigits(e.target.value))}
                placeholder="NIP / NI PPPK (18 digit)"
                className="w-full px-2.5 py-2 text-xs font-mono bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-xl"
              />
              {matchedEmployeeWithNip && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setNrp(matchedEmployeeWithNip.nip)}
                  className="text-[10px] font-medium text-sky-700 dark:text-sky-400 hover:text-sky-900 dark:hover:text-sky-300 underline cursor-pointer text-left"
                >
                  Isi NIP {matchedEmployeeWithNip.name}
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="pt-1 border-t border-slate-100 dark:border-[#32323D]">{actionButtons}</div>
      </div>
    );
  }

  return (
    <tr
      className={
        isDisabled
          ? 'bg-red-50/40 dark:bg-red-950/20'
          : isPending
            ? 'bg-amber-50/60 dark:bg-amber-950/20'
            : 'hover:bg-slate-50/80 dark:hover:bg-[#25252D] transition-colors'
      }
    >
      <td className="py-3 px-4 align-top">{identityBlock}</td>

      <td className="py-3 px-3 align-top space-y-1.5">
        <select
          aria-label={`Tugas Utama ${badge.displayName}`}
          disabled={isSelf || saving}
          value={accountType}
          onChange={(e) => {
            const next = e.target.value as AccountTypeOption;
            setAccountType(next);
            if (next === 'Menunggu Penetapan' || secondaryType === next) {
              setSecondaryType('');
            }
          }}
          className={`w-full min-w-[215px] px-2.5 py-1.5 text-xs font-semibold rounded-lg border ${
            isPending
              ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200'
              : accountType === 'Admin Posko'
                ? 'bg-slate-900 dark:bg-sky-700 border-slate-900 dark:border-sky-600 text-white'
                : 'bg-white dark:bg-[#1B1B22] border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100'
          }`}
        >
          {CANONICAL_DUTY_CATEGORIES.map((opt) => (
            <option key={opt} value={opt}>
              {formatDutyCategoryLabel(opt)}
            </option>
          ))}
        </select>
        {!isPending && (
          <select
            aria-label={`Tugas Tambahan ${badge.displayName}`}
            disabled={isSelf || saving}
            value={secondaryType}
            onChange={(e) => setSecondaryType(e.target.value as CanonicalDutyCategory | '')}
            className="w-full min-w-[215px] px-2.5 py-1.5 text-xs bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg"
          >
            <option value="">+ Tugas Tambahan (Opsional)</option>
            {CANONICAL_DUTY_CATEGORIES.filter(
              (opt) => opt !== 'Menunggu Penetapan' && opt !== accountType
            ).map((opt) => (
              <option key={opt} value={opt}>
                Tambahan: {formatDutyCategoryLabel(opt)}
              </option>
            ))}
          </select>
        )}
        {hasKoordinatorRole && poskos.length > 0 && (
          <div className="p-2 rounded-lg bg-sky-50/70 dark:bg-sky-950/25 border border-sky-200 dark:border-sky-800/60 space-y-1 max-w-[250px]">
            <div className="text-[10px] font-bold text-sky-900 dark:text-sky-200">
              Posko Koordinator ({assignedPoskoIds.length}):
            </div>
            <div className="max-h-24 overflow-y-auto flex flex-wrap gap-1">
              {poskos.map((p) => {
                const checked = assignedPoskoIds.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={saving}
                    onClick={() => toggleAssignedPosko(p.id)}
                    title={p.name}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border cursor-pointer ${
                      checked
                        ? 'bg-sky-700 text-white border-sky-700'
                        : 'bg-white dark:bg-[#1B1B22] text-slate-700 dark:text-stone-300 border-slate-300 dark:border-[#3A3A47]'
                    }`}
                  >
                    {p.code}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {hasBkoRole && (
          <div className="p-2 rounded-lg bg-violet-50/70 dark:bg-violet-950/25 border border-violet-200 dark:border-violet-800/60 space-y-1.5 max-w-[250px]">
            <input
              type="text"
              aria-label={`Asal Instansi ${badge.displayName}`}
              disabled={saving}
              maxLength={FIELD_LIMITS.institutionMax}
              value={externalInstitution}
              onChange={(e) => setExternalInstitution(e.target.value)}
              placeholder="Asal Instansi BKO..."
              className="w-full px-2 py-1 text-xs bg-white dark:bg-[#1B1B22] border border-violet-300 dark:border-violet-700 text-slate-900 dark:text-stone-100 rounded-md"
            />
            <div className="grid grid-cols-2 gap-1">
              <div>
                <span className="block text-[9px] font-semibold text-violet-900 dark:text-violet-200">
                  Mulai
                </span>
                <input
                  type="date"
                  aria-label={`Mulai BKO ${badge.displayName}`}
                  disabled={saving}
                  value={bkoStartDate}
                  onChange={(e) => setBkoStartDate(e.target.value)}
                  className="w-full px-1.5 py-1 text-[10px] bg-white dark:bg-[#1B1B22] border border-violet-300 dark:border-violet-700 text-slate-900 dark:text-stone-100 rounded"
                />
              </div>
              <div>
                <span className="block text-[9px] font-semibold text-violet-900 dark:text-violet-200">
                  Selesai
                </span>
                <input
                  type="date"
                  aria-label={`Berakhir BKO ${badge.displayName}`}
                  disabled={saving}
                  value={bkoEndDate}
                  onChange={(e) => setBkoEndDate(e.target.value)}
                  className="w-full px-1.5 py-1 text-[10px] bg-white dark:bg-[#1B1B22] border border-violet-300 dark:border-violet-700 text-slate-900 dark:text-stone-100 rounded"
                />
              </div>
            </div>
          </div>
        )}
      </td>

      <td className="py-3 px-3 align-top">
        <select
          aria-label={`Bidang ${badge.displayName}`}
          disabled={saving}
          value={kesatuan}
          onChange={(e) => setKesatuan(e.target.value as Kesatuan)}
          className="w-full min-w-[170px] px-2.5 py-1.5 text-xs bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg"
        >
          {KESATUAN_OPTIONS.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
      </td>

      <td className="py-3 px-3 align-top">
        <input
          type="text"
          aria-label={`Jabatan ${badge.displayName}`}
          disabled={saving}
          maxLength={FIELD_LIMITS.pangkatMax}
          value={pangkat}
          onChange={(e) => setPangkat(e.target.value)}
          placeholder="Jabatan"
          className="w-32 px-2.5 py-1.5 text-xs bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg"
        />
      </td>

      <td className="py-3 px-3 align-top">
        <div className="space-y-1">
          <input
            type="text"
            aria-label={`NIP ${badge.displayName}`}
            disabled={saving}
            maxLength={FIELD_LIMITS.nrpMax}
            value={nrp}
            onChange={(e) => setNrp(normalizeOfficialIdDigits(e.target.value))}
            placeholder="NIP / NI PPPK"
            className="w-28 px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg"
          />
          {matchedEmployeeWithNip && (
            <button
              type="button"
              disabled={saving}
              onClick={() => setNrp(matchedEmployeeWithNip.nip)}
              title={`Gunakan NIP ${matchedEmployeeWithNip.nip} (${matchedEmployeeWithNip.name})`}
              className="block text-[10px] font-medium text-sky-700 dark:text-sky-400 hover:text-sky-900 dark:hover:text-sky-300 underline cursor-pointer text-left"
            >
              Isi NIP Pegawai
            </button>
          )}
        </div>
      </td>

      <td className="py-3 px-4 align-top text-right whitespace-nowrap">{actionButtons}</td>
    </tr>
  );
}

export function UserManagementPanel({
  users,
  poskos = [],
  privateInfoByUid = {},
  currentUserUid,
  isLoading,
  canManageUsers = true,
  customEmployees = [],
  employeeMasters = [],
  onAddCustomEmployee,
  onDeleteCustomEmployee,
  onUpdateMasterEmployee,
  onUpdateUserRole,
  onToggleDisable,
  onResetUser,
  onDeleteUser,
}: UserManagementPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<string>('ALL');
  const [filterKesatuan, setFilterKesatuan] = useState<string>('ALL');

  const [newEmpName, setNewEmpName] = useState('');
  const [newEmpNip, setNewEmpNip] = useState('');
  const [empSubmitting, setEmpSubmitting] = useState(false);
  const [empError, setEmpError] = useState<string | null>(null);
  const [confirmDeleteEmpId, setConfirmDeleteEmpId] = useState<string | null>(null);

  // Centralized master employee editor (syncs Struktur Dinas, Posko Assignments, Users)
  const [masterLookupText, setMasterLookupText] = useState('');
  const [editingMaster, setEditingMaster] = useState<{
    employeeId: string;
    sourceBaseId?: string;
    officialId?: string;
    previousName: string;
    previousNip: string;
    fullName: string;
    nipOrNiPppk: string;
    rankOrGroup: string;
    positionTitle: string;
    unitCode: OrgUnitCode | '';
    unit: string;
  } | null>(null);
  const [masterSyncSaving, setMasterSyncSaving] = useState(false);
  const [masterSyncError, setMasterSyncError] = useState<string | null>(null);

  const openMasterEditor = (emp: EmployeeMaster) => {
    setMasterSyncError(null);
    setEditingMaster({
      employeeId: emp.id,
      sourceBaseId: emp.sourceBaseId,
      officialId: emp.officialId,
      previousName: emp.fullName,
      previousNip: emp.nipOrNiPppk,
      fullName: emp.fullName,
      nipOrNiPppk: emp.nipOrNiPppk,
      rankOrGroup: emp.rankOrGroup || '',
      positionTitle: emp.positionTitle || '',
      unitCode: emp.unitCode || '',
      unit: emp.unit || '',
    });
  };

  const handleSaveMasterEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMaster || !onUpdateMasterEmployee) return;
    const cleanName = sanitizeText(editingMaster.fullName, FIELD_LIMITS.nameMax);
    if (cleanName.length < FIELD_LIMITS.nameMin) {
      setMasterSyncError('Nama pegawai minimal 2 karakter.');
      return;
    }
    setMasterSyncError(null);
    setMasterSyncSaving(true);
    try {
      await onUpdateMasterEmployee({
        employeeId: editingMaster.employeeId,
        sourceBaseId: editingMaster.sourceBaseId,
        officialId: editingMaster.officialId,
        previousName: editingMaster.previousName,
        previousNip: editingMaster.previousNip,
        fullName: cleanName,
        nipOrNiPppk: normalizeOfficialIdDigits(
          sanitizeText(editingMaster.nipOrNiPppk, FIELD_LIMITS.nrpMax)
        ),
        rankOrGroup: editingMaster.rankOrGroup,
        positionTitle: editingMaster.positionTitle,
        unitCode: editingMaster.unitCode,
        unit: editingMaster.unit,
      });
      setEditingMaster(null);
      setMasterLookupText('');
    } catch (err) {
      setMasterSyncError(
        err instanceof Error ? err.message : 'Gagal memperbarui dan menyinkronkan pegawai.'
      );
    } finally {
      setMasterSyncSaving(false);
    }
  };

  const handleAddEmployeeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddCustomEmployee) return;
    const cleanName = sanitizeText(newEmpName, FIELD_LIMITS.nameMax);
    const cleanNip = normalizeOfficialIdDigits(sanitizeText(newEmpNip, FIELD_LIMITS.nrpMax));

    if (cleanName.length < 2) {
      setEmpError('Nama pegawai harus diisi minimal 2 huruf (tulis tanpa gelar).');
      return;
    }
    if (cleanNip.length > 0 && cleanNip.length < 8) {
      setEmpError(
        'NIP minimal 8 karakter tanpa spasi (disarankan 18 digit) agar verifikasi otomatis aktif, atau kosongkan jika belum ada NIP.'
      );
      return;
    }

    setEmpError(null);
    setEmpSubmitting(true);
    try {
      await onAddCustomEmployee({name: cleanName, nip: cleanNip});
      setNewEmpName('');
      setNewEmpNip('');
    } catch (err) {
      setEmpError(err instanceof Error ? err.message : 'Gagal menambahkan pegawai baru.');
    } finally {
      setEmpSubmitting(false);
    }
  };

  const pendingCount = useMemo(
    () => users.filter((u) => u.dutyCategory === 'Menunggu Penetapan' && !u.isDisabled).length,
    [users]
  );

  const disabledCount = useMemo(() => users.filter((u) => Boolean(u.isDisabled)).length, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...users]
      .sort((a, b) => {
        if (Boolean(a.isDisabled) !== Boolean(b.isDisabled)) {
          return a.isDisabled ? 1 : -1;
        }
        if (a.dutyCategory === 'Menunggu Penetapan' && b.dutyCategory !== 'Menunggu Penetapan') {
          return -1;
        }
        if (b.dutyCategory === 'Menunggu Penetapan' && a.dutyCategory !== 'Menunggu Penetapan') {
          return 1;
        }
        return a.displayName.localeCompare(b.displayName);
      })
      .filter((u) => {
        const userRoles = getUserDutyRoles(u);
        const normDuty = normalizeDutyCategory(u.dutyCategory, u.role);
        if (filterType === 'PENDING' && normDuty !== 'Menunggu Penetapan') return false;
        if (filterType === 'DISABLED' && !u.isDisabled) return false;
        if (
          filterType !== 'ALL' &&
          filterType !== 'PENDING' &&
          filterType !== 'DISABLED' &&
          !userRoles.includes(filterType as CanonicalDutyCategory)
        ) {
          return false;
        }
        if (filterKesatuan !== 'ALL' && normalizeKesatuan(u.kesatuan) !== filterKesatuan) {
          return false;
        }
        if (q) {
          const pInfo = privateInfoByUid[u.uid];
          const hay = `${u.displayName} ${pInfo?.email || ''} ${pInfo?.phone || ''} ${u.nrp} ${u.pangkat} ${u.kesatuan} ${u.dutyCategory} ${u.secondaryDutyCategory || ''} ${u.externalInstitution || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [users, searchQuery, filterType, filterKesatuan, privateInfoByUid]);

  const activeCustomEmployees = useMemo(
    () => customEmployees.filter((e) => e.isActive !== false),
    [customEmployees]
  );

  return (
    <div className="space-y-5">
      {/* Tambah Pegawai Baru ke Direktori Dishub Banten */}
      {onAddCustomEmployee && (
        <section className="bg-white dark:bg-[#1E1E24] border border-slate-200 dark:border-[#32323D] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-[#32323D] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-stone-100 inline-flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-[#C23B26] dark:text-[#FF785E]" />
                Tambah Pegawai Baru Dishub Banten
              </h2>
              <p className="text-xs text-slate-500 dark:text-stone-400 mt-0.5">
                Pegawai yang ditambahkan langsung masuk ke direktori penugasan &amp; mendukung
                verifikasi otomatis saat login pertama.
              </p>
            </div>
            <span className="px-2.5 py-1 text-[11px] font-mono font-semibold rounded-full bg-slate-100 dark:bg-[#2A2A35] text-slate-700 dark:text-stone-300">
              {activeCustomEmployees.length} Pegawai Tambahan
            </span>
          </div>

          <form onSubmit={handleAddEmployeeSubmit} className="p-4 sm:p-5 space-y-3">
            {empError && (
              <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800/70 text-xs text-red-800 dark:text-red-200">
                {empError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label
                  htmlFor="admin-add-emp-name"
                  className="block text-xs font-semibold text-slate-700 dark:text-stone-300"
                >
                  Nama Pegawai (Tanpa Gelar) *
                </label>
                <input
                  id="admin-add-emp-name"
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.nameMax}
                  value={newEmpName}
                  onChange={(e) => setNewEmpName(e.target.value)}
                  placeholder="Contoh: Budi Santoso"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
                <p className="text-[11px] text-slate-500 dark:text-stone-400">
                  Tulis nama lengkap tanpa gelar depan/belakang.
                </p>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="admin-add-emp-nip"
                  className="block text-xs font-semibold text-slate-700 dark:text-stone-300"
                >
                  Nomor NIP / NI PPPK (18 Digit Angka)
                </label>
                <input
                  id="admin-add-emp-nip"
                  type="text"
                  maxLength={FIELD_LIMITS.nrpMax}
                  value={newEmpNip}
                  onChange={(e) => setNewEmpNip(normalizeOfficialIdDigits(e.target.value))}
                  placeholder="Contoh: 198501012010011001"
                  className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
                {(() => {
                  const meta = inspectOfficialEmployeeId(newEmpNip);
                  if (meta.needsValidation) {
                    return (
                      <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                        {meta.validationNote} — verifikasi otomatis membutuhkan tepat 18 digit.
                      </p>
                    );
                  }
                  if (meta.isValid18) {
                    return (
                      <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                        Valid 18 digit ({meta.idKind === 'PPPK' ? 'NI PPPK' : 'NIP PNS'}).
                      </p>
                    );
                  }
                  return (
                    <p className="text-[11px] text-slate-500 dark:text-stone-400">
                      Masukkan 18 digit NIP/NI PPPK (spasi, titik, tanda kutip, atau awalan label otomatis dihapus).
                    </p>
                  );
                })()}
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={empSubmitting}
                className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-[#C23B26] hover:bg-[#A9311E] disabled:opacity-50 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{empSubmitting ? 'Menyimpan...' : 'Tambah Pegawai Baru'}</span>
              </button>
            </div>
          </form>

          {activeCustomEmployees.length > 0 && (
            <div className="px-4 sm:px-5 pb-4 pt-2 border-t border-slate-100 dark:border-[#2C2C36] space-y-2">
              <div className="text-[11px] font-semibold text-slate-600 dark:text-stone-400">
                Daftar Pegawai Ditambahkan Admin ({activeCustomEmployees.length}):
              </div>
              <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-[#2C2C36] border border-slate-200 dark:border-[#32323D] rounded-lg">
                {activeCustomEmployees.map((emp) => {
                  const idMeta = inspectOfficialEmployeeId(emp.nip || '');
                  return (
                  <div
                    key={emp.id}
                    className="px-3 py-2 flex items-center justify-between gap-2 bg-slate-50/50 dark:bg-[#23232B]/70 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 dark:text-stone-100 truncate">
                        {emp.name}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 dark:text-stone-400 truncate flex flex-wrap items-center gap-1.5">
                        <span>
                          {idMeta.normalizedId
                            ? `${idMeta.idKind === 'PPPK' ? 'NI PPPK' : 'NIP'} ${idMeta.normalizedId}`
                            : 'Tanpa NIP'}
                        </span>
                        {idMeta.needsValidation && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-sans font-semibold text-[10px]">
                            Perlu validasi ({idMeta.digitLength} digit)
                          </span>
                        )}
                      </div>
                    </div>
                    {onDeleteCustomEmployee && (
                      confirmDeleteEmpId === emp.id ? (
                        <div className="inline-flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              void onDeleteCustomEmployee(emp).finally(() =>
                                setConfirmDeleteEmpId(null)
                              );
                            }}
                            className="px-2 py-1 text-[11px] font-bold text-white bg-red-700 hover:bg-red-800 rounded cursor-pointer"
                          >
                            Ya, Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteEmpId(null)}
                            className="px-2 py-1 text-[11px] text-slate-700 dark:text-stone-300 bg-white dark:bg-[#2A2A35] border border-slate-300 dark:border-[#3A3A47] rounded cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteEmpId(emp.id)}
                          title={`Hapus ${emp.name}`}
                          className="p-1.5 text-slate-500 dark:text-stone-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )
                    )}
                  </div>
                  );
                })}
              </div>
            </div>
          )}
          {employeeMasters.length > 0 && onUpdateMasterEmployee && (
            <div className="px-4 sm:px-5 pb-4 pt-3 border-t border-slate-100 dark:border-[#2C2C36] space-y-3 bg-slate-50/60 dark:bg-[#191920]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-stone-100 inline-flex items-center gap-1.5">
                    <RefreshCw className="w-3.5 h-3.5 text-[#C23B26]" />
                    <span>
                      Ubah &amp; Sinkronkan Data Pegawai Master ({employeeMasters.length} Pegawai)
                    </span>
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-stone-400">
                    Pembaruan nama, gelar, NIP/NI PPPK, atau jabatan otomatis tersinkron ke Struktur
                    Dinas, daftar petugas pos kegiatan, dan akun pengguna.
                  </p>
                </div>
              </div>

              <EmployeeAutocompleteInput
                employees={employeeMasters}
                value={masterLookupText}
                selectedEmployeeId={editingMaster?.employeeId || null}
                compact
                label="Cari Pegawai yang Akan Diperbarui"
                placeholder="Ketik beberapa huruf nama pegawai, NIP, atau jabatan..."
                onChangeText={setMasterLookupText}
                onSelectEmployee={(emp) => {
                  setMasterLookupText(emp.fullName);
                  openMasterEditor(emp);
                }}
                onClearSelection={() => setEditingMaster(null)}
              />

              {editingMaster && (
                <form
                  onSubmit={(e) => void handleSaveMasterEmployee(e)}
                  className="bg-white dark:bg-[#1E1E24] border border-slate-300 dark:border-[#3A3A47] rounded-xl p-3.5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-bold text-slate-900 dark:text-stone-100">
                      Edit Data Pegawai: {editingMaster.previousName}{' '}
                      <span className="font-mono text-[11px] text-slate-500 font-normal">
                        (ID: {editingMaster.employeeId})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingMaster(null)}
                      className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-stone-200 rounded cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {masterSyncError && (
                    <div className="p-2 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
                      {masterSyncError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-stone-300 mb-1">
                        Nama Lengkap &amp; Gelar *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={FIELD_LIMITS.nameMax}
                        value={editingMaster.fullName}
                        onChange={(e) =>
                          setEditingMaster({...editingMaster, fullName: e.target.value})
                        }
                        className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-stone-300 mb-1">
                        NIP / NI PPPK (Tanpa Spasi)
                      </label>
                      <input
                        type="text"
                        maxLength={FIELD_LIMITS.nrpMax}
                        value={editingMaster.nipOrNiPppk}
                        onChange={(e) =>
                          setEditingMaster({
                            ...editingMaster,
                            nipOrNiPppk: normalizeOfficialIdDigits(e.target.value),
                          })
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-stone-300 mb-1">
                        Jabatan
                      </label>
                      <input
                        type="text"
                        maxLength={FIELD_LIMITS.jabatanMax}
                        value={editingMaster.positionTitle}
                        onChange={(e) =>
                          setEditingMaster({...editingMaster, positionTitle: e.target.value})
                        }
                        placeholder="Contoh: Kepala Seksi Pengawasan..."
                        className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-stone-300 mb-1">
                        Pangkat / Golongan
                      </label>
                      <input
                        type="text"
                        maxLength={FIELD_LIMITS.rankMax}
                        value={editingMaster.rankOrGroup}
                        onChange={(e) =>
                          setEditingMaster({...editingMaster, rankOrGroup: e.target.value})
                        }
                        placeholder="Contoh: Penata Tk. I (III/d)"
                        className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] rounded-lg"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-stone-300 mb-1">
                        Bidang / Unit Kerja
                      </label>
                      <select
                        value={editingMaster.unitCode}
                        onChange={(e) => {
                          const code = e.target.value as OrgUnitCode | '';
                          setEditingMaster({
                            ...editingMaster,
                            unitCode: code,
                            unit: code ? ORG_UNIT_LABEL_MAP[code] : '',
                          });
                        }}
                        className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] rounded-lg"
                      >
                        <option value="">-- Pilih Bidang / Unit Kerja --</option>
                        {ORG_UNIT_DEFINITIONS.map((u) => (
                          <option key={u.code} value={u.code}>
                            {u.sectionCode}. {u.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setEditingMaster(null)}
                      className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-stone-300 bg-slate-100 dark:bg-[#2A2A35] rounded-lg cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={masterSyncSaving}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#C23B26] hover:bg-[#A6311E] disabled:opacity-60 rounded-lg cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>
                        {masterSyncSaving ? 'Menyinkronkan...' : 'Simpan & Sinkronkan Semua'}
                      </span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </section>
      )}

      {!canManageUsers ? (
        <section className="bg-white dark:bg-[#1E1E24] border border-slate-200 dark:border-[#32323D] rounded-xl p-5 space-y-1.5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-stone-100">
            Manajemen Jenis Pengguna &amp; Akun Login
          </h2>
          <p className="text-xs text-slate-600 dark:text-stone-400">
            Daftar seluruh akun Google yang login dan penetapan hak akses Admin Utama dikelola oleh{' '}
            {BOOTSTRAPPED_ADMIN_EMAIL}.
          </p>
        </section>
      ) : (
        <>
          {pendingCount > 0 && (
            <section className="p-4 bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/60 rounded-xl flex items-start gap-3 text-sm text-amber-950 dark:text-amber-200">
              <ShieldAlert className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">
                  {pendingCount} Pengguna Baru Menunggu Penetapan Jenis Tugas
                </div>
                <p className="text-xs text-amber-800 dark:text-amber-300/90 mt-0.5">
                  Pilih salah satu tugas pengguna baru secara terpisah (Pengolah Data, Petugas Gatur
                  Lalin, Petugas PJL, Koordinator Pos, Petugas Patroli, Petugas Pengawasan, Driver
                  Kendaraan, Petugas BKO, atau Admin Posko) lalu klik Tetapkan.
                </p>
              </div>
            </section>
          )}

          <section className="bg-white dark:bg-[#1E1E24] border border-slate-200 dark:border-[#32323D] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-[#32323D] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-stone-100 inline-flex items-center gap-2">
                  <UserCog className="w-4 h-4 text-sky-700 dark:text-sky-400" />
                  Manajemen Pengguna, Email Akun &amp; Penetapan Tugas
                </h2>
                <p className="text-xs text-slate-500 dark:text-stone-400 mt-0.5">
                  Pantau email Google petugas untuk membedakan nama yang sama, tetapkan peran,
                  nonaktifkan, reset, atau hapus petugas yang sudah selesai bertugas.
                </p>
              </div>
              <div className="text-xs text-slate-600 dark:text-stone-300 font-mono tabular-nums inline-flex items-center gap-1.5">
                <Users className="w-4 h-4 text-slate-500 dark:text-stone-400" />
                {users.length} Pengguna ({disabledCount} nonaktif)
              </div>
            </div>

            <div className="p-4 border-b border-slate-200 dark:border-[#32323D] bg-slate-50/70 dark:bg-[#23232B] flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama, email Google, NIP, atau bidang..."
                  className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg"
                />
              </div>

              <select
                aria-label="Filter Bidang atau Unit"
                value={filterKesatuan}
                onChange={(e) => setFilterKesatuan(e.target.value)}
                className="px-3 py-2 text-sm bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg"
              >
                <option value="ALL">Semua Unit / Bidang</option>
                {KESATUAN_OPTIONS.map((unitOpt) => (
                  <option key={unitOpt} value={unitOpt}>
                    {unitOpt}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter Jenis Pengguna"
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="px-3 py-2 text-sm bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg"
              >
                <option value="ALL">Semua Pengguna ({users.length})</option>
                <option value="PENDING">Menunggu Penetapan ({pendingCount})</option>
                {CANONICAL_DUTY_CATEGORIES.filter((c) => c !== 'Menunggu Penetapan').map((cat) => (
                  <option key={cat} value={cat}>
                    {formatDutyCategoryLabel(cat)}
                  </option>
                ))}
                <option value="DISABLED">Dinonaktifkan ({disabledCount})</option>
              </select>
            </div>

            {isLoading ? (
              <div className="p-5 space-y-3">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-12 bg-slate-100 dark:bg-[#2A2A35] rounded" />
                ))}
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-stone-400">
                Belum ada pengguna yang sesuai dengan filter pencarian.
              </div>
            ) : (
              <>
                {/* Mobile / APK Card View */}
                <div className="md:hidden p-3 space-y-3">
                  {filteredUsers.map((badge) => (
                    <UserAccountControls
                      key={badge.uid}
                      variant="card"
                      badge={badge}
                      poskos={poskos}
                      privateInfo={privateInfoByUid[badge.uid]}
                      isSelf={badge.uid === currentUserUid}
                      extraEmployees={activeCustomEmployees}
                      onSave={onUpdateUserRole}
                      onToggleDisable={onToggleDisable}
                      onResetUser={onResetUser}
                      onDeleteUser={onDeleteUser}
                    />
                  ))}
                </div>

                {/* Desktop Table View */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-[#32323D] bg-slate-50 dark:bg-[#23232B] text-xs font-semibold text-slate-600 dark:text-stone-300">
                        <th className="py-2.5 px-4">Nama &amp; Email Akun</th>
                        <th className="py-2.5 px-3">Tugas Utama &amp; Tambahan (Maks 2)</th>
                        <th className="py-2.5 px-3">Bidang Dishub</th>
                        <th className="py-2.5 px-3">Jabatan</th>
                        <th className="py-2.5 px-3">NIP</th>
                        <th className="py-2.5 px-4 text-right">Aksi Admin</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-[#2C2C36] text-sm">
                      {filteredUsers.map((badge) => (
                        <UserAccountControls
                          key={badge.uid}
                          variant="table"
                          badge={badge}
                          poskos={poskos}
                          privateInfo={privateInfoByUid[badge.uid]}
                          isSelf={badge.uid === currentUserUid}
                          extraEmployees={activeCustomEmployees}
                          onSave={onUpdateUserRole}
                          onToggleDisable={onToggleDisable}
                          onResetUser={onResetUser}
                          onDeleteUser={onDeleteUser}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            <div className="px-5 py-3 bg-slate-50 dark:bg-[#23232B] border-t border-slate-200 dark:border-[#32323D] text-xs text-slate-500 dark:text-stone-400 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <span>
                Admin utama ({BOOTSTRAPPED_ADMIN_EMAIL}) selalu aktif. Perubahan peran atau status
                nonaktif langsung berlaku secara real-time di perangkat pengguna terkait.
              </span>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
