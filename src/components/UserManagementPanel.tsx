import React, {useEffect, useMemo, useState} from 'react';
import {
  Ban,
  CheckCircle2,
  Mail,
  Phone,
  RotateCcw,
  Search,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserCog,
  Users,
} from 'lucide-react';
import {
  KESATUAN_OPTIONS,
  type DutyCategory,
  type Kesatuan,
  type UserBadge,
  type UserRole,
} from '../types/posko';
import {BOOTSTRAPPED_ADMIN_EMAIL} from '../firebase';
import {searchDishubEmployees} from '../lib/employeeDirectory';
import {FIELD_LIMITS, sanitizeText} from '../lib/validation';

export interface UserPrivateContactInfo {
  email: string;
  phone: string;
}

interface UserManagementPanelProps {
  users: UserBadge[];
  privateInfoByUid?: Record<string, UserPrivateContactInfo>;
  currentUserUid: string;
  isLoading: boolean;
  onUpdateUserRole: (
    targetUser: UserBadge,
    updates: {
      role: UserRole;
      dutyCategory: DutyCategory;
      kesatuan: Kesatuan;
      pangkat: string;
      nrp: string;
    }
  ) => Promise<void>;
  onToggleDisable?: (targetUser: UserBadge, disable: boolean) => Promise<void>;
  onResetUser?: (targetUser: UserBadge) => Promise<void>;
  onDeleteUser?: (targetUser: UserBadge) => Promise<void>;
}

interface UserRowEditorProps {
  badge: UserBadge;
  privateInfo?: UserPrivateContactInfo;
  isSelf: boolean;
  onSave: UserManagementPanelProps['onUpdateUserRole'];
  onToggleDisable?: (targetUser: UserBadge, disable: boolean) => Promise<void>;
  onResetUser?: (targetUser: UserBadge) => Promise<void>;
  onDeleteUser?: (targetUser: UserBadge) => Promise<void>;
}

type AccountTypeOption =
  | 'Menunggu Penetapan'
  | 'Pengatur Lalu Lintas'
  | 'Pendataan Penumpang'
  | 'Petugas Luar Dishub'
  | 'Admin Posko';

function resolveAccountType(badge: UserBadge): AccountTypeOption {
  if (badge.role === 'komandan' || badge.dutyCategory === 'Koordinator Admin') {
    return 'Admin Posko';
  }
  if (badge.dutyCategory === 'Petugas Luar Dishub') {
    return 'Petugas Luar Dishub';
  }
  if (badge.dutyCategory === 'Pendataan Penumpang') {
    return 'Pendataan Penumpang';
  }
  if (badge.dutyCategory === 'Pengatur Lalu Lintas') {
    return 'Pengatur Lalu Lintas';
  }
  return 'Menunggu Penetapan';
}

function UserAccountControls({
  badge,
  privateInfo,
  isSelf,
  onSave,
  onToggleDisable,
  onResetUser,
  onDeleteUser,
  variant,
}: UserRowEditorProps & {variant: 'table' | 'card'}) {
  const [accountType, setAccountType] = useState<AccountTypeOption>(() =>
    resolveAccountType(badge)
  );
  const [kesatuan, setKesatuan] = useState<Kesatuan>(badge.kesatuan);
  const [pangkat, setPangkat] = useState(badge.pangkat || '');
  const [nrp, setNrp] = useState(badge.nrp || '');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setAccountType(resolveAccountType(badge));
    setKesatuan(badge.kesatuan);
    setPangkat(badge.pangkat || '');
    setNrp(badge.nrp || '');
  }, [badge]);

  const matchedEmployeeWithNip = useMemo(() => {
    if (nrp.trim()) return null;
    const candidates = searchDishubEmployees(badge.displayName, 3);
    return candidates.find((c) => Boolean(c.nip)) || null;
  }, [badge.displayName, nrp]);

  const isPending = accountType === 'Menunggu Penetapan';
  const isDisabled = Boolean(badge.isDisabled);
  const isProtectedRootAdmin =
    Boolean(privateInfo?.email) &&
    privateInfo!.email.trim().toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
  const lockDestructive = isSelf || isProtectedRootAdmin || saving;

  const handleSaveRow = async () => {
    setSaving(true);
    try {
      const nextRole: UserRole = accountType === 'Admin Posko' ? 'komandan' : 'petugas';
      const nextDutyCategory: DutyCategory =
        accountType === 'Admin Posko' ? 'Koordinator Admin' : accountType;

      await onSave(badge, {
        role: nextRole,
        dutyCategory: nextDutyCategory,
        kesatuan,
        pangkat: sanitizeText(pangkat, FIELD_LIMITS.pangkatMax),
        nrp: sanitizeText(nrp, FIELD_LIMITS.nrpMax),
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
          ) : badge.employmentType === 'eksternal' || badge.dutyCategory === 'Petugas Luar Dishub' ? (
            <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-violet-50 dark:bg-violet-950/50 text-violet-800 dark:text-violet-300 border border-violet-200 dark:border-violet-800/60">
              {badge.externalInstitution ? `Luar · ${badge.externalInstitution}` : 'Pegawai Luar'}
            </span>
          ) : null}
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
          <select
            aria-label={`Jenis Pengguna ${badge.displayName}`}
            disabled={isSelf || saving}
            value={accountType}
            onChange={(e) => setAccountType(e.target.value as AccountTypeOption)}
            className={`w-full px-2.5 py-2 text-xs font-semibold rounded-xl border ${
              isPending
                ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200'
                : accountType === 'Admin Posko'
                  ? 'bg-slate-900 dark:bg-sky-700 border-slate-900 dark:border-sky-600 text-white'
                  : 'bg-white dark:bg-[#1B1B22] border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100'
            }`}
          >
            <option value="Menunggu Penetapan">Menunggu Penetapan (User Baru)</option>
            <option value="Pengatur Lalu Lintas">Petugas: Pengatur Lalu Lintas (Pos Pam)</option>
            <option value="Pendataan Penumpang">Petugas: Pengambil Data Penumpang</option>
            <option value="Petugas Luar Dishub">
              Petugas Luar Dishub (Absen, Foto, Isi &amp; Rekap Data)
            </option>
            <option value="Admin Posko">Admin Posko</option>
          </select>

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
                onChange={(e) => setNrp(e.target.value)}
                placeholder="NIP"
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

      <td className="py-3 px-3 align-top">
        <select
          aria-label={`Jenis Pengguna ${badge.displayName}`}
          disabled={isSelf || saving}
          value={accountType}
          onChange={(e) => setAccountType(e.target.value as AccountTypeOption)}
          className={`w-full min-w-[210px] px-2.5 py-1.5 text-xs font-semibold rounded-lg border ${
            isPending
              ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200'
              : accountType === 'Admin Posko'
                ? 'bg-slate-900 dark:bg-sky-700 border-slate-900 dark:border-sky-600 text-white'
                : 'bg-white dark:bg-[#1B1B22] border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100'
          }`}
        >
          <option value="Menunggu Penetapan">Menunggu Penetapan (User Baru)</option>
          <option value="Pengatur Lalu Lintas">Petugas: Pengatur Lalu Lintas (Pos Pam)</option>
          <option value="Pendataan Penumpang">Petugas: Pengambil Data Penumpang</option>
          <option value="Petugas Luar Dishub">
            Petugas Luar Dishub (Absen, Foto, Isi &amp; Rekap Data)
          </option>
          <option value="Admin Posko">Admin Posko</option>
        </select>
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
            onChange={(e) => setNrp(e.target.value)}
            placeholder="NIP"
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
  privateInfoByUid = {},
  currentUserUid,
  isLoading,
  onUpdateUserRole,
  onToggleDisable,
  onResetUser,
  onDeleteUser,
}: UserManagementPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<string>('ALL');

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
        if (filterType === 'PENDING' && u.dutyCategory !== 'Menunggu Penetapan') return false;
        if (filterType === 'ADMIN' && u.role !== 'komandan') return false;
        if (filterType === 'LALIN' && u.dutyCategory !== 'Pengatur Lalu Lintas') return false;
        if (filterType === 'PENUMPANG' && u.dutyCategory !== 'Pendataan Penumpang') return false;
        if (filterType === 'LUAR_DISHUB' && u.dutyCategory !== 'Petugas Luar Dishub') return false;
        if (filterType === 'DISABLED' && !u.isDisabled) return false;
        if (q) {
          const pInfo = privateInfoByUid[u.uid];
          const hay = `${u.displayName} ${pInfo?.email || ''} ${pInfo?.phone || ''} ${u.nrp} ${u.pangkat} ${u.kesatuan} ${u.dutyCategory} ${u.externalInstitution || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [users, searchQuery, filterType, privateInfoByUid]);

  return (
    <div className="space-y-5">
      {pendingCount > 0 && (
        <section className="p-4 bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/60 rounded-xl flex items-start gap-3 text-sm text-amber-950 dark:text-amber-200">
          <ShieldAlert className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold">
              {pendingCount} Pengguna Baru Menunggu Penetapan Jenis Tugas
            </div>
            <p className="text-xs text-amber-800 dark:text-amber-300/90 mt-0.5">
              Tentukan apakah pengguna baru bertugas sebagai Petugas Pengatur Lalu Lintas, Petugas
              Data Penumpang Harian, Petugas Luar Dishub (Stasiun/Terminal/Pelabuhan/Tol), atau
              Admin Posko lalu klik Tetapkan.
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
            aria-label="Filter Jenis Pengguna"
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="px-3 py-2 text-sm bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg"
          >
            <option value="ALL">Semua Pengguna ({users.length})</option>
            <option value="PENDING">Menunggu Penetapan ({pendingCount})</option>
            <option value="LALIN">Petugas Pengatur Lalin</option>
            <option value="PENUMPANG">Petugas Data Penumpang</option>
            <option value="LUAR_DISHUB">Petugas Luar Dishub</option>
            <option value="ADMIN">Admin Posko</option>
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
                  privateInfo={privateInfoByUid[badge.uid]}
                  isSelf={badge.uid === currentUserUid}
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
                    <th className="py-2.5 px-3">Jenis Pengguna / Tugas</th>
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
                      privateInfo={privateInfoByUid[badge.uid]}
                      isSelf={badge.uid === currentUserUid}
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
    </div>
  );
}
