import React, {useEffect, useMemo, useState} from 'react';
import {
  Ban,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  IdCard,
  Mail,
  MapPin,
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
  type PoskoAssignment,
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
import {
  FIELD_LIMITS,
  formatEffectiveDatesSummary,
  formatShortShiftLabel,
  getAssignmentRoles,
  matchOfficerActiveOperationTask,
  sanitizeText,
} from '../lib/validation';
import type {EmployeeMaster, UpdateEmployeeSyncInput} from '../services/employeeSync';
import type {NipAccountProfile} from '../types/nipAuth';
import {EmployeeAutocompleteInput} from './EmployeeAutocompleteInput';
import {NipRegistrationsPanel} from './NipRegistrationsPanel';

export interface UserPrivateContactInfo {
  email: string;
  phone: string;
}

interface UserManagementPanelProps {
  users: UserBadge[];
  poskos?: Posko[];
  assignments?: PoskoAssignment[];
  activeOperationName?: string;
  privateInfoByUid?: Record<string, UserPrivateContactInfo>;
  currentUserUid: string;
  isLoading: boolean;
  canManageUsers?: boolean;
  canManageAdmins?: boolean;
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
  nipAccounts?: NipAccountProfile[];
  nipAccountsLoading?: boolean;
  onApproveNipAccount?: (id: string) => Promise<void>;
  onRejectNipAccount?: (id: string, reason?: string) => Promise<void>;
  onDeleteNipAccount?: (id: string) => Promise<void>;
  onRefreshNipAccounts?: () => Promise<void>;
}

interface UserRowEditorProps {
  badge: UserBadge;
  poskos?: Posko[];
  assignments?: PoskoAssignment[];
  privateInfo?: UserPrivateContactInfo;
  isSelf: boolean;
  canManageAdmins?: boolean;
  extraEmployees?: CustomDishubEmployee[];
  orgOfficials?: OrgOfficial[];
  onSave: UserManagementPanelProps['onUpdateUserRole'];
  onToggleDisable?: (targetUser: UserBadge, disable: boolean) => Promise<void>;
  onResetUser?: (targetUser: UserBadge) => Promise<void>;
  onDeleteUser?: (targetUser: UserBadge) => Promise<void>;
  onOpenDetail?: (targetUser: UserBadge) => void;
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
  assignments = [],
  privateInfo,
  isSelf,
  canManageAdmins = true,
  extraEmployees = [],
  orgOfficials = [],
  onSave,
  onToggleDisable,
  onResetUser,
  onDeleteUser,
  onOpenDetail,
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
  const isTargetAdmin =
    badge.role === 'komandan' ||
    badge.dutyCategory === 'Admin Posko' ||
    badge.dutyCategory === 'Koordinator Admin';
  const lockRowEdit = saving || (!canManageAdmins && isTargetAdmin && !isSelf);
  const roleOptions = useMemo(
    () =>
      CANONICAL_DUTY_CATEGORIES.filter(
        (opt) => canManageAdmins || opt !== 'Admin Posko' || badge.dutyCategory === 'Admin Posko'
      ),
    [canManageAdmins, badge.dutyCategory]
  );

  const activeMatch = useMemo(
    () =>
      matchOfficerActiveOperationTask({
        nrp: nrp || badge.nrp,
        displayName: badge.displayName,
        poskos,
        assignments,
        customEmployees: extraEmployees,
        orgOfficials,
      }),
    [nrp, badge.nrp, badge.displayName, poskos, assignments, extraEmployees, orgOfficials]
  );

  const hasSubmittedNipAndPhoto = Boolean(
    badge.identitySubmitted && badge.photoDataUrl && (nrp.trim() || badge.nrp?.trim())
  );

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
  const lockDestructive =
    isSelf || isProtectedRootAdmin || saving || !canManageAdmins || isTargetAdmin;
  const lockDelete =
    isSelf || isProtectedRootAdmin || saving || (!canManageAdmins && isTargetAdmin);

  const toggleAssignedPosko = (poskoId: string) => {
    setAssignedPoskoIds((prev) =>
      prev.includes(poskoId)
        ? prev.filter((id) => id !== poskoId)
        : prev.length < 20
          ? [...prev, poskoId]
          : prev
    );
  };

  const handleQuickVerifyAndMatch = async () => {
    if (lockRowEdit) return;
    setSaving(true);
    try {
      const nextDuty: DutyCategory = activeMatch.suggestedDutyCategory;
      const nextSecondary: DutyCategory | '' =
        activeMatch.suggestedSecondaryDutyCategory &&
        activeMatch.suggestedSecondaryDutyCategory !== nextDuty
          ? activeMatch.suggestedSecondaryDutyCategory
          : '';
      const includeKoordinator =
        nextDuty === 'Koordinator Pos' || nextSecondary === 'Koordinator Pos';
      const includeBko =
        isBkoDutyCategory(nextDuty) || (nextSecondary !== '' && isBkoDutyCategory(nextSecondary));

      await onSave(badge, {
        role: 'petugas',
        dutyCategory: nextDuty,
        secondaryDutyCategory: nextSecondary,
        assignedPoskoIds: includeKoordinator
          ? Array.from(new Set([...assignedPoskoIds, ...activeMatch.suggestedAssignedPoskoIds]))
          : [],
        bkoStartDate: includeBko ? bkoStartDate.trim() : '',
        bkoEndDate: includeBko ? bkoEndDate.trim() : '',
        kesatuan,
        pangkat: sanitizeText(pangkat.trim() || activeMatch.suggestedPangkat, FIELD_LIMITS.pangkatMax),
        nrp: normalizeOfficialIdDigits(sanitizeText(nrp || badge.nrp, FIELD_LIMITS.nrpMax)),
        externalInstitution: includeBko
          ? sanitizeText(
              externalInstitution.trim() || activeMatch.suggestedExternalInstitution,
              FIELD_LIMITS.institutionMax
            )
          : '',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRow = async () => {
    if (lockRowEdit) return;
    setSaving(true);
    try {
      const autoPromotingFromPending = isPending;
      const nextDutyCategory: DutyCategory = autoPromotingFromPending
        ? activeMatch.suggestedDutyCategory
        : accountType;
      const cleanSecondary: DutyCategory | '' = autoPromotingFromPending
        ? activeMatch.suggestedSecondaryDutyCategory &&
          activeMatch.suggestedSecondaryDutyCategory !== nextDutyCategory
          ? activeMatch.suggestedSecondaryDutyCategory
          : ''
        : nextDutyCategory === 'Menunggu Penetapan' || secondaryType === nextDutyCategory
          ? ''
          : secondaryType;
      const requestedAdmin =
        nextDutyCategory === 'Admin Posko' || cleanSecondary === 'Admin Posko';
      const nextRole: UserRole =
        canManageAdmins && requestedAdmin ? 'komandan' : !canManageAdmins && isTargetAdmin ? badge.role : 'petugas';
      const includeKoordinator =
        nextDutyCategory === 'Koordinator Pos' || cleanSecondary === 'Koordinator Pos';
      const includeBko =
        isBkoDutyCategory(nextDutyCategory) ||
        (cleanSecondary !== '' && isBkoDutyCategory(cleanSecondary));

      await onSave(badge, {
        role: nextRole,
        dutyCategory: nextDutyCategory,
        secondaryDutyCategory: cleanSecondary,
        assignedPoskoIds: includeKoordinator
          ? autoPromotingFromPending && assignedPoskoIds.length === 0
            ? activeMatch.suggestedAssignedPoskoIds
            : assignedPoskoIds
          : [],
        bkoStartDate: includeBko ? bkoStartDate.trim() : '',
        bkoEndDate: includeBko ? bkoEndDate.trim() : '',
        kesatuan,
        pangkat: sanitizeText(
          pangkat.trim() || (autoPromotingFromPending ? activeMatch.suggestedPangkat : ''),
          FIELD_LIMITS.pangkatMax
        ),
        nrp: normalizeOfficialIdDigits(sanitizeText(nrp, FIELD_LIMITS.nrpMax)),
        externalInstitution: includeBko
          ? sanitizeText(
              externalInstitution.trim() ||
                (autoPromotingFromPending ? activeMatch.suggestedExternalInstitution : ''),
              FIELD_LIMITS.institutionMax
            )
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
    if (!onDeleteUser || lockDelete) return;
    setSaving(true);
    try {
      await onDeleteUser(badge);
    } finally {
      setSaving(false);
      setConfirmDelete(false);
    }
  };

  const identityBlock = (
    <button
      type="button"
      onClick={() => onOpenDetail?.(badge)}
      title="Lihat data diri, penempatan posko & jadwal shift"
      className="group flex items-start gap-2.5 min-w-0 w-full text-left rounded-xl p-1 -m-1 hover:bg-slate-100/80 dark:hover:bg-[#2A2A35]/70 focus:outline-none focus:ring-2 focus:ring-sky-500/40 transition-colors cursor-pointer"
    >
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
          {isPending ? (
            hasSubmittedNipAndPhoto ? (
              <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
                Siap Diverifikasi
              </span>
            ) : (
              <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
                Belum Isi NIP &amp; Foto
              </span>
            )
          ) : badge.profileCompleted && badge.photoDataUrl ? (
            <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
              Profil &amp; Foto OK
            </span>
          ) : (
            <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
              Belum Isi Profil/Foto
            </span>
          )}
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
        {activeMatch.isMatchedInActiveOp ? (
          <div className="mt-1 px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-[10px] text-emerald-900 dark:text-emerald-200 leading-snug">
            <span className="font-bold">Cocok Kegiatan Aktif:</span>{' '}
            {activeMatch.matchedPosko
              ? `${activeMatch.matchedPosko.code} · ${activeMatch.matchedPosko.name}`
              : 'Penugasan Aktif'}{' '}
            → {activeMatch.suggestedDutyCategory}
            {activeMatch.suggestedSecondaryDutyCategory
              ? ` + ${activeMatch.suggestedSecondaryDutyCategory}`
              : ''}
            {activeMatch.suggestedShift ? ` (${activeMatch.suggestedShift})` : ''}
          </div>
        ) : activeMatch.matchedEmployee ? (
          <div className="mt-1 px-2 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/60 text-[10px] text-sky-900 dark:text-sky-200 leading-snug">
            <span className="font-bold">Direktori Dishub:</span> {activeMatch.matchedEmployee.name}{' '}
            <span className="font-mono">({activeMatch.matchedEmployee.nip})</span>
          </div>
        ) : null}
      </div>
    </button>
  );

  const actionButtons = (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      {isPending && !lockRowEdit && (
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleQuickVerifyAndMatch()}
          title="Verifikasi akun dan langsung cocokkan dengan tugas kegiatan aktif"
          className="px-2.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg inline-flex items-center gap-1 transition-colors cursor-pointer"
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>{saving ? 'Memverifikasi...' : 'Verifikasi & Cocokkan'}</span>
        </button>
      )}
      {!lockRowEdit ? (
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSaveRow()}
          className="px-3 py-1.5 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
        >
          {saving ? 'Menyimpan...' : 'Tetapkan'}
        </button>
      ) : (
        <span className="px-2 py-1 text-[10px] font-semibold text-slate-500 dark:text-stone-400 bg-slate-100 dark:bg-[#2A2A35] rounded-lg">
          Admin Utama
        </span>
      )}

      {canManageAdmins && onToggleDisable && !lockDestructive && (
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

      {onDeleteUser && !lockDelete && (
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
            className="px-2 py-1.5 text-xs font-semibold text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800/70 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg inline-flex items-center gap-1 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Hapus</span>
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
              disabled={isSelf || lockRowEdit}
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
              {roleOptions.map((opt) => (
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
                disabled={isSelf || lockRowEdit}
                value={secondaryType}
                onChange={(e) => setSecondaryType(e.target.value as CanonicalDutyCategory | '')}
                className="w-full px-2.5 py-2 text-xs bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-xl"
              >
                <option value="">Tidak Ada Tugas Tambahan</option>
                {roleOptions.filter(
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
          disabled={isSelf || lockRowEdit}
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
          {roleOptions.map((opt) => (
            <option key={opt} value={opt}>
              {formatDutyCategoryLabel(opt)}
            </option>
          ))}
        </select>
        {!isPending && (
          <select
            aria-label={`Tugas Tambahan ${badge.displayName}`}
            disabled={isSelf || lockRowEdit}
            value={secondaryType}
            onChange={(e) => setSecondaryType(e.target.value as CanonicalDutyCategory | '')}
            className="w-full min-w-[215px] px-2.5 py-1.5 text-xs bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg"
          >
            <option value="">+ Tugas Tambahan (Opsional)</option>
            {roleOptions.filter(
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
  assignments = [],
  activeOperationName,
  privateInfoByUid = {},
  currentUserUid,
  isLoading,
  canManageUsers = true,
  canManageAdmins = true,
  customEmployees = [],
  employeeMasters = [],
  orgOfficials = [],
  onAddCustomEmployee,
  onDeleteCustomEmployee,
  onUpdateMasterEmployee,
  onUpdateUserRole,
  onToggleDisable,
  onResetUser,
  onDeleteUser,
  nipAccounts,
  nipAccountsLoading = false,
  onApproveNipAccount,
  onRejectNipAccount,
  onDeleteNipAccount,
  onRefreshNipAccounts,
}: UserManagementPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<string>('ALL');
  const [filterKesatuan, setFilterKesatuan] = useState<string>('ALL');
  const [selectedDetailUid, setSelectedDetailUid] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedDetailUid) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedDetailUid(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedDetailUid]);

  const selectedDetailBadge = useMemo(
    () => (selectedDetailUid ? users.find((u) => u.uid === selectedDetailUid) || null : null),
    [selectedDetailUid, users]
  );

  const selectedDetailMatch = useMemo(() => {
    if (!selectedDetailBadge) return null;
    return matchOfficerActiveOperationTask({
      nrp: selectedDetailBadge.nrp,
      displayName: selectedDetailBadge.displayName,
      poskos,
      assignments,
      customEmployees: customEmployees.filter((e) => e.isActive !== false),
      orgOfficials,
    });
  }, [selectedDetailBadge, poskos, assignments, customEmployees, orgOfficials]);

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
          {nipAccounts && onApproveNipAccount && onRejectNipAccount && (
            <NipRegistrationsPanel
              accounts={nipAccounts}
              isLoading={nipAccountsLoading}
              onApprove={onApproveNipAccount}
              onReject={onRejectNipAccount}
              onDelete={onDeleteNipAccount}
              onRefresh={onRefreshNipAccounts}
            />
          )}

          {pendingCount > 0 && (
            <section className="p-4 bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/60 rounded-xl flex items-start gap-3 text-sm text-amber-950 dark:text-amber-200">
              <ShieldAlert className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">
                  {pendingCount} Petugas Baru Menunggu Verifikasi &amp; Penetapan Tugas
                </div>
                <p className="text-xs text-amber-800 dark:text-amber-300/90 mt-0.5">
                  Periksa NIP &amp; foto diri petugas baru. Klik{' '}
                  <strong>Verifikasi &amp; Cocokkan</strong> agar sistem otomatis mencocokkan
                  tugas serta posisi posko pada kegiatan aktif
                  {activeOperationName ? ` (${activeOperationName})` : ''}, atau pilih peran secara
                  manual lalu klik <strong>Tetapkan</strong>.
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
                      assignments={assignments}
                      privateInfo={privateInfoByUid[badge.uid]}
                      isSelf={badge.uid === currentUserUid}
                      canManageAdmins={canManageAdmins}
                      extraEmployees={activeCustomEmployees}
                      orgOfficials={orgOfficials}
                      onSave={onUpdateUserRole}
                      onToggleDisable={onToggleDisable}
                      onResetUser={onResetUser}
                      onDeleteUser={onDeleteUser}
                      onOpenDetail={(u) => setSelectedDetailUid(u.uid)}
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
                          assignments={assignments}
                          privateInfo={privateInfoByUid[badge.uid]}
                          isSelf={badge.uid === currentUserUid}
                          canManageAdmins={canManageAdmins}
                          extraEmployees={activeCustomEmployees}
                          orgOfficials={orgOfficials}
                          onSave={onUpdateUserRole}
                          onToggleDisable={onToggleDisable}
                          onResetUser={onResetUser}
                          onDeleteUser={onDeleteUser}
                          onOpenDetail={(u) => setSelectedDetailUid(u.uid)}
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

      {/* Modal Detail Data Diri, Penempatan Posko & Shift */}
      {selectedDetailBadge && selectedDetailMatch && (() => {
        const detailBadge = selectedDetailBadge;
        const detailMatch = selectedDetailMatch;
        const detailPrivate = privateInfoByUid[detailBadge.uid];
        const detailPrimary = resolveAccountType(detailBadge);
        const detailSecondary = resolveSecondaryType(detailBadge, detailPrimary);
        const detailIsPending = detailPrimary === 'Menunggu Penetapan';
        const detailHasBko =
          isBkoDutyCategory(detailPrimary) ||
          (detailSecondary !== '' && isBkoDutyCategory(detailSecondary)) ||
          detailBadge.employmentType === 'eksternal' ||
          detailMatch.isBko;
        const detailIdMeta = inspectOfficialEmployeeId(
          detailBadge.nrp || detailMatch.matchedEmployee?.nip || ''
        );
        const matchedPoskoIds = new Set(
          detailMatch.matchedAssignments.map((a) => a.poskoId)
        );
        const extraManualPoskos = (detailBadge.assignedPoskoIds || [])
          .filter((id) => !matchedPoskoIds.has(id))
          .map((id) => poskos.find((p) => p.id === id))
          .filter((p): p is Posko => Boolean(p));

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="officer-detail-title"
            className="fixed inset-0 z-[1200] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setSelectedDetailUid(null)}
          >
            <div
              className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#1E1E24] border border-slate-200 dark:border-[#32323D] shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="sticky top-0 z-10 px-5 py-4 bg-white/95 dark:bg-[#1E1E24]/95 backdrop-blur-sm border-b border-slate-200 dark:border-[#32323D] flex items-start justify-between gap-3">
                <div className="flex items-start gap-3.5 min-w-0">
                  {detailBadge.photoDataUrl ? (
                    <img
                      src={detailBadge.photoDataUrl}
                      alt={detailBadge.displayName}
                      className="w-16 h-16 rounded-2xl object-cover border border-slate-200 dark:border-[#3A3A47] shadow-sm shrink-0"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-[#2A2A35] border border-slate-200 dark:border-[#3A3A47] text-slate-600 dark:text-stone-300 text-lg font-bold flex items-center justify-center shrink-0">
                      {detailBadge.displayName.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 space-y-1">
                    <h3
                      id="officer-detail-title"
                      className="text-base font-bold text-slate-900 dark:text-stone-100 leading-snug"
                    >
                      {detailBadge.displayName}
                    </h3>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {detailBadge.isDisabled ? (
                        <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-300 border border-red-200 dark:border-red-800/60">
                          Dinonaktifkan
                        </span>
                      ) : detailIsPending ? (
                        <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
                          Menunggu Verifikasi
                        </span>
                      ) : detailBadge.profileCompleted && detailBadge.photoDataUrl ? (
                        <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                          Profil &amp; Foto OK
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
                          Profil Belum Lengkap
                        </span>
                      )}
                      {detailBadge.employmentType === 'dishub_banten' ? (
                        <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800/60">
                          Dishub Banten
                        </span>
                      ) : detailHasBko ? (
                        <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-violet-50 dark:bg-violet-950/50 text-violet-800 dark:text-violet-300 border border-violet-200 dark:border-violet-800/60">
                          {detailBadge.externalInstitution
                            ? `BKO · ${detailBadge.externalInstitution}`
                            : 'Petugas BKO'}
                        </span>
                      ) : null}
                      <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-slate-100 dark:bg-[#2A2A35] text-slate-700 dark:text-stone-300 border border-slate-200 dark:border-[#3A3A47]">
                        {formatDutyCategoryLabel(detailPrimary)}
                      </span>
                      {detailSecondary && (
                        <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60">
                          + {formatDutyCategoryLabel(detailSecondary)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDetailUid(null)}
                  aria-label="Tutup detail petugas"
                  className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-stone-200 hover:bg-slate-100 dark:hover:bg-[#2A2A35] rounded-lg cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 space-y-5">
                {/* Section 1: Data Diri */}
                <section className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-stone-400">
                    Data Diri Petugas
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#23232B] border border-slate-200/80 dark:border-[#32323D] space-y-0.5">
                      <div className="text-[11px] font-medium text-slate-500 dark:text-stone-400 inline-flex items-center gap-1.5">
                        <IdCard className="w-3.5 h-3.5 text-slate-400" />
                        <span>{detailIdMeta.idKind === 'PPPK' ? 'NI PPPK' : 'NIP / Identitas Resmi'}</span>
                      </div>
                      <div className="text-sm font-mono font-semibold text-slate-900 dark:text-stone-100 break-all">
                        {detailIdMeta.normalizedId || 'Belum diisi'}
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#23232B] border border-slate-200/80 dark:border-[#32323D] space-y-0.5">
                      <div className="text-[11px] font-medium text-slate-500 dark:text-stone-400 inline-flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-slate-400" />
                        <span>Bidang / Unit Kerja</span>
                      </div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                        {normalizeKesatuan(detailBadge.kesatuan)}
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#23232B] border border-slate-200/80 dark:border-[#32323D] space-y-0.5">
                      <div className="text-[11px] font-medium text-slate-500 dark:text-stone-400 inline-flex items-center gap-1.5">
                        <Briefcase className="w-3.5 h-3.5 text-slate-400" />
                        <span>Jabatan / Pangkat</span>
                      </div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                        {detailBadge.pangkat?.trim() ||
                          detailMatch.matchedAssignment?.jabatan?.trim() ||
                          detailMatch.matchedEmployee?.jabatan?.trim() ||
                          'Belum diisi'}
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#23232B] border border-slate-200/80 dark:border-[#32323D] space-y-0.5">
                      <div className="text-[11px] font-medium text-slate-500 dark:text-stone-400 inline-flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-slate-400" />
                        <span>Email Akun Google</span>
                      </div>
                      <div className="text-sm font-medium text-slate-900 dark:text-stone-100 break-all">
                        {detailPrivate?.email || 'Tidak tersedia'}
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#23232B] border border-slate-200/80 dark:border-[#32323D] space-y-0.5">
                      <div className="text-[11px] font-medium text-slate-500 dark:text-stone-400 inline-flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        <span>Nomor HP / WhatsApp</span>
                      </div>
                      <div className="text-sm font-mono font-semibold text-slate-900 dark:text-stone-100">
                        {detailPrivate?.phone || 'Belum diisi'}
                      </div>
                    </div>

                    {detailHasBko && (
                      <div className="p-3 rounded-xl bg-violet-50/70 dark:bg-violet-950/25 border border-violet-200 dark:border-violet-800/60 space-y-0.5">
                        <div className="text-[11px] font-medium text-violet-700 dark:text-violet-300 inline-flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5" />
                          <span>Asal Instansi &amp; Masa Tugas BKO</span>
                        </div>
                        <div className="text-sm font-semibold text-violet-950 dark:text-violet-100">
                          {detailBadge.externalInstitution ||
                            detailMatch.suggestedExternalInstitution ||
                            'Instansi eksternal'}
                        </div>
                        {(detailBadge.bkoStartDate || detailBadge.bkoEndDate) && (
                          <div className="text-xs text-violet-800 dark:text-violet-300 font-mono">
                            {detailBadge.bkoStartDate || '-'} s/d {detailBadge.bkoEndDate || '-'}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </section>

                {/* Section 2: Penempatan Posko & Shift */}
                <section className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-stone-400">
                      Penempatan Posko &amp; Jadwal Shift
                    </h4>
                    {activeOperationName && (
                      <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800/60">
                        {activeOperationName}
                      </span>
                    )}
                  </div>

                  {detailMatch.matchedAssignments.length > 0 || extraManualPoskos.length > 0 ? (
                    <div className="space-y-2.5">
                      {detailMatch.matchedAssignments.map((asg) => {
                        const targetPosko = poskos.find((p) => p.id === asg.poskoId) || null;
                        const asgRoles = getAssignmentRoles(asg);
                        const shiftText = (asg.shift || '').trim();
                        const shiftShort = shiftText ? formatShortShiftLabel(shiftText) : 'Belum diatur';
                        const dateSummary =
                          asg.assignedDates && asg.assignedDates.length > 0
                            ? formatEffectiveDatesSummary(asg.assignedDates)
                            : 'Mengikuti seluruh tanggal efektif kegiatan';
                        return (
                          <div
                            key={asg.id}
                            className="p-4 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800/60 space-y-2.5"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0 space-y-0.5">
                                <div className="text-sm font-bold text-slate-900 dark:text-stone-100 flex items-center gap-1.5">
                                  <MapPin className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                                  <span>
                                    {targetPosko
                                      ? `${targetPosko.code} · ${targetPosko.name}`
                                      : asg.poskoName}
                                  </span>
                                </div>
                                {targetPosko && (
                                  <div className="text-xs text-slate-600 dark:text-stone-400 pl-5">
                                    {targetPosko.type} · {targetPosko.corridor}
                                  </div>
                                )}
                              </div>
                              <span className="px-2.5 py-1 text-xs font-bold rounded-lg bg-sky-700 text-white inline-flex items-center gap-1.5 shrink-0">
                                <Clock className="w-3.5 h-3.5" />
                                <span>{shiftShort}</span>
                              </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1 border-t border-emerald-200/70 dark:border-emerald-800/50">
                              <div className="flex items-start gap-1.5 text-slate-700 dark:text-stone-200">
                                <Clock className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400 shrink-0 mt-0.5" />
                                <div>
                                  <span className="text-slate-500 dark:text-stone-400">Jadwal Shift: </span>
                                  <span className="font-semibold">
                                    {shiftText || 'Belum ditetapkan'}
                                  </span>
                                </div>
                              </div>
                              <div className="flex items-start gap-1.5 text-slate-700 dark:text-stone-200">
                                <Briefcase className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                                <div>
                                  <span className="text-slate-500 dark:text-stone-400">Peran SPT: </span>
                                  <span className="font-semibold">
                                    {asgRoles.length > 0 ? asgRoles.join(' + ') : asg.officerRole}
                                  </span>
                                </div>
                              </div>
                              <div className="flex items-start gap-1.5 text-slate-700 dark:text-stone-200 sm:col-span-2">
                                <Calendar className="w-3.5 h-3.5 text-slate-500 dark:text-stone-400 shrink-0 mt-0.5" />
                                <div>
                                  <span className="text-slate-500 dark:text-stone-400">Tanggal Tugas: </span>
                                  <span className="font-medium">{dateSummary}</span>
                                </div>
                              </div>
                              {asg.patrolCorridorName && (
                                <div className="sm:col-span-2 text-slate-700 dark:text-stone-200">
                                  <span className="text-slate-500 dark:text-stone-400">Koridor Patroli: </span>
                                  <span className="font-medium">{asg.patrolCorridorName}</span>
                                </div>
                              )}
                              {asg.notes && (
                                <div className="sm:col-span-2 text-slate-600 dark:text-stone-300 italic">
                                  Catatan: {asg.notes}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}

                      {extraManualPoskos.map((p) => (
                        <div
                          key={p.id}
                          className="p-3.5 rounded-xl bg-sky-50/70 dark:bg-sky-950/25 border border-sky-200 dark:border-sky-800/60 flex items-start justify-between gap-2"
                        >
                          <div className="space-y-0.5">
                            <div className="text-sm font-bold text-slate-900 dark:text-stone-100 flex items-center gap-1.5">
                              <MapPin className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0" />
                              <span>
                                {p.code} · {p.name}
                              </span>
                            </div>
                            <div className="text-xs text-slate-600 dark:text-stone-400 pl-5">
                              {p.type} · {p.corridor}
                            </div>
                          </div>
                          <span className="px-2 py-0.5 text-[10px] font-semibold rounded-md bg-sky-100 dark:bg-sky-900/50 text-sky-800 dark:text-sky-200 shrink-0">
                            Wilayah Koordinator
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#23232B] border border-dashed border-slate-300 dark:border-[#3A3A47] text-xs text-slate-600 dark:text-stone-400 space-y-1">
                      <div className="font-semibold text-slate-800 dark:text-stone-200">
                        Belum ada penempatan posko &amp; shift pada kegiatan aktif
                      </div>
                      <p>
                        Nama maupun NIP petugas ini belum terdaftar pada daftar penugasan posko
                        {activeOperationName ? ` "${activeOperationName}"` : ' aktif saat ini'}.
                      </p>
                      {detailMatch.matchedEmployee && (
                        <p className="text-sky-700 dark:text-sky-300 pt-1">
                          Tercatat di Direktori Dishub Banten sebagai{' '}
                          <strong>{detailMatch.matchedEmployee.name}</strong>
                          {detailMatch.matchedEmployee.nip
                            ? ` (${detailMatch.matchedEmployee.nip})`
                            : ''}
                          .
                        </p>
                      )}
                    </div>
                  )}
                </section>
              </div>

              {/* Footer */}
              <div className="sticky bottom-0 px-5 py-3.5 bg-slate-50 dark:bg-[#23232B] border-t border-slate-200 dark:border-[#32323D] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedDetailUid(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-stone-200 bg-white dark:bg-[#2A2A35] hover:bg-slate-100 dark:hover:bg-[#353542] border border-slate-300 dark:border-[#3A3A47] rounded-xl cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
