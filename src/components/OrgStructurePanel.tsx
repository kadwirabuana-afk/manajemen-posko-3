import React, {useMemo, useState} from 'react';
import {
  AlertCircle,
  Building2,
  ChevronDown,
  ChevronRight,
  Database,
  Edit3,
  FileText,
  Network,
  Plus,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import type {OrgOfficial, OrgUnitCode} from '../types/posko';
import {
  ORG_UNIT_DEFINITIONS,
  ORG_UNIT_LABEL_MAP,
  VACANT_OFFICIAL_LABEL,
  formatOfficialNameWithJabatan,
  getOfficialDisplayName,
  groupOfficialsByUnit,
} from '../lib/dishubStructure';
import {generateSafeId, validateOrgOfficialPayload} from '../lib/validation';
import type {EmployeeMaster} from '../services/employeeSync';
import {EmployeeAutocompleteInput} from './EmployeeAutocompleteInput';
import {AnimatedCard, ScrollWordRevealTitle} from './MotionEffects';

export interface SaveOrgOfficialInput {
  id: string;
  name: string;
  jabatan: string;
  unit: string;
  unitCode: OrgUnitCode;
  atasanLangsung: string;
  nip: string;
  employeeId?: string;
  sortOrder: number;
  isActive: boolean;
}

interface OrgStructurePanelProps {
  officials: OrgOfficial[];
  employeeMasters?: EmployeeMaster[];
  isAdmin: boolean;
  isSaving?: boolean;
  onSaveOfficial?: (payload: SaveOrgOfficialInput) => Promise<void>;
  onDeleteOfficial?: (officialId: string) => Promise<void>;
  onSeedDefaults?: () => Promise<void>;
  onOpenSuratTugas?: () => void;
  compact?: boolean;
}

const DEFAULT_EXPANDED_UNITS: Record<OrgUnitCode, boolean> = {
  PIMPINAN: true,
  FUNGSIONAL: true,
  UMPEG: true,
  PRASARANA: true,
  LALIN: true,
  ANGKUTAN: true,
  HUBLA_UDARA_KA: true,
  UPTD: true,
};

export function OrgStructurePanel({
  officials,
  employeeMasters = [],
  isAdmin,
  isSaving = false,
  onSaveOfficial,
  onDeleteOfficial,
  onSeedDefaults,
  onOpenSuratTugas,
  compact = false,
}: OrgStructurePanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUnitFilter, setSelectedUnitFilter] = useState<'ALL' | OrgUnitCode>('ALL');
  const [onlyVacant, setOnlyVacant] = useState(false);
  const [expandedUnits, setExpandedUnits] = useState<Record<OrgUnitCode, boolean>>(
    DEFAULT_EXPANDED_UNITS
  );

  // Admin editor state
  const [editingOfficial, setEditingOfficial] = useState<SaveOrgOfficialInput | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const visibleOfficials = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return officials.filter((off) => {
      if (!isAdmin && off.isActive === false) return false;
      if (selectedUnitFilter !== 'ALL' && off.unitCode !== selectedUnitFilter) return false;
      const isVacant = !String(off.name || '').trim();
      if (onlyVacant && !isVacant) return false;
      if (!q) return true;
      const hay = `${off.name} ${off.jabatan} ${off.unit} ${off.atasanLangsung} ${
        isAdmin ? off.nip || '' : ''
      }`.toLowerCase();
      return hay.includes(q);
    });
  }, [officials, isAdmin, selectedUnitFilter, onlyVacant, searchQuery]);

  const groupedUnits = useMemo(() => {
    const baseGroups = groupOfficialsByUnit(visibleOfficials);
    return baseGroups.filter((group) => {
      if (selectedUnitFilter !== 'ALL') {
        return group.unit.code === selectedUnitFilter;
      }
      if (searchQuery.trim() || onlyVacant) {
        return group.officials.length > 0;
      }
      return true;
    });
  }, [visibleOfficials, selectedUnitFilter, searchQuery, onlyVacant]);

  const pltKepalaDinas = useMemo(
    () =>
      officials.find(
        (o) =>
          o.isActive !== false &&
          (o.id === 'plt-kepala-dinas' || o.jabatan.toLowerCase().includes('plt. kepala dinas'))
      ) || null,
    [officials]
  );

  const sekretarisDinas = useMemo(
    () =>
      officials.find(
        (o) =>
          o.isActive !== false &&
          (o.id === 'sekretaris-dinas' || o.jabatan.toLowerCase() === 'sekretaris')
      ) || null,
    [officials]
  );

  const fungsionalGroup = groupedUnits.find((g) => g.unit.code === 'FUNGSIONAL');
  const umpegGroup = groupedUnits.find((g) => g.unit.code === 'UMPEG');
  const bidangAndUptdGroups = groupedUnits.filter(
    (g) =>
      g.unit.code !== 'PIMPINAN' &&
      g.unit.code !== 'FUNGSIONAL' &&
      g.unit.code !== 'UMPEG'
  );

  const totalCount = officials.filter((o) => o.isActive !== false).length;
  const vacantCount = officials.filter(
    (o) => o.isActive !== false && !String(o.name || '').trim()
  ).length;

  const toggleUnit = (code: OrgUnitCode) => {
    setExpandedUnits((prev) => ({...prev, [code]: !prev[code]}));
  };

  const setAllUnitsExpanded = (expanded: boolean) => {
    const next = {...DEFAULT_EXPANDED_UNITS};
    for (const def of ORG_UNIT_DEFINITIONS) {
      next[def.code] = expanded;
    }
    setExpandedUnits(next);
  };

  const openCreateModal = (presetUnitCode: OrgUnitCode = 'LALIN') => {
    const def = ORG_UNIT_DEFINITIONS.find((u) => u.code === presetUnitCode) || ORG_UNIT_DEFINITIONS[0];
    setIsCreatingNew(true);
    setFormError(null);
    setEditingOfficial({
      id: generateSafeId('org'),
      name: '',
      jabatan: '',
      unit: def.label,
      unitCode: def.code,
      atasanLangsung:
        def.code === 'UMPEG'
          ? 'Sekretaris'
          : def.code === 'PIMPINAN'
            ? 'Plt. Kepala Dinas'
            : `Kepala ${def.label}`,
      nip: '',
      employeeId: '',
      sortOrder: (officials.length + 1) * 10,
      isActive: true,
    });
  };

  const openEditModal = (official: OrgOfficial) => {
    setIsCreatingNew(false);
    setFormError(null);
    setEditingOfficial({
      id: official.id,
      name: official.name || '',
      jabatan: official.jabatan,
      unit: official.unit,
      unitCode: official.unitCode,
      atasanLangsung: official.atasanLangsung,
      nip: official.nip || '',
      employeeId: official.employeeId || '',
      sortOrder: official.sortOrder ?? 100,
      isActive: official.isActive !== false,
    });
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOfficial || !onSaveOfficial) return;
    const err = validateOrgOfficialPayload(editingOfficial);
    if (err) {
      setFormError(err);
      return;
    }
    setFormError(null);
    await onSaveOfficial(editingOfficial);
    setEditingOfficial(null);
  };

  const renderOfficialRow = (off: OrgOfficial, highlightTone?: 'leader' | 'sekretaris') => {
    const isVacant = !String(off.name || '').trim();
    const displayName = getOfficialDisplayName(off);
    const cardTone =
      highlightTone === 'leader'
        ? 'bg-gradient-to-br from-[#C23B26] to-[#9E2B19] text-white border-[#8C2616] shadow-md'
        : highlightTone === 'sekretaris'
          ? 'bg-[#FAF4EB] dark:bg-[#272320] border-[#D9C7B8] dark:border-[#413933] text-[#2B1D18] dark:text-stone-100'
          : 'bg-white dark:bg-[#1C1B1E] border-[#EADFD7] dark:border-[#323038] text-[#2B1D18] dark:text-stone-100';

    return (
      <div
        key={off.id}
        className={`rounded-xl border p-3 transition-all ${cardTone} ${
          off.isActive === false ? 'opacity-60' : ''
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`text-xs sm:text-sm font-extrabold leading-snug ${
                  highlightTone === 'leader'
                    ? 'text-white'
                    : isVacant
                      ? 'text-amber-700 dark:text-amber-300 italic'
                      : 'text-[#2B1D18] dark:text-stone-100'
                }`}
              >
                {displayName}
              </span>
              <span
                className={`text-xs font-semibold ${
                  highlightTone === 'leader'
                    ? 'text-rose-100'
                    : 'text-[#6B574E] dark:text-stone-400'
                }`}
              >
                - {off.jabatan}
              </span>
            </div>

            <div
              className={`mt-1 text-[11px] flex flex-wrap items-center gap-x-3 gap-y-1 ${
                highlightTone === 'leader'
                  ? 'text-rose-100/90'
                  : 'text-[#6B574E] dark:text-stone-400'
              }`}
            >
              <span>Atasan langsung: {off.atasanLangsung}</span>
              {isVacant && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 font-semibold text-[10px]">
                  <AlertCircle className="w-3 h-3" />
                  {VACANT_OFFICIAL_LABEL}
                </span>
              )}
              {off.isActive === false && (
                <span className="px-1.5 py-0.5 rounded bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300 text-[10px] font-bold">
                  Nonaktif
                </span>
              )}
            </div>

            {isAdmin && (
              <div
                className={`mt-1.5 text-[11px] font-mono ${
                  highlightTone === 'leader'
                    ? 'text-amber-100'
                    : 'text-emerald-800 dark:text-emerald-300'
                }`}
              >
                NIP: {off.nip && off.nip.trim() ? off.nip : '(Belum diisi)'}
              </div>
            )}
          </div>

          {isAdmin && onSaveOfficial && (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => openEditModal(off)}
                className={`px-2 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  highlightTone === 'leader'
                    ? 'bg-white/20 hover:bg-white/30 text-white'
                    : isVacant
                      ? 'bg-amber-600 hover:bg-amber-700 text-white'
                      : 'bg-stone-100 dark:bg-[#2B2930] hover:bg-stone-200 dark:hover:bg-[#383640] text-[#2B1D18] dark:text-stone-200'
                }`}
                title={isVacant ? 'Isi nama pejabat' : 'Ubah data pejabat'}
              >
                <Edit3 className="w-3.5 h-3.5" />
                {isVacant ? 'Isi Nama' : 'Ubah'}
              </button>

              {onDeleteOfficial && (
                confirmDeleteId === off.id ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => {
                        void onDeleteOfficial(off.id);
                        setConfirmDeleteId(null);
                      }}
                      className="px-2 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[10px] font-bold cursor-pointer"
                    >
                      Ya
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-1.5 py-1 rounded-lg bg-stone-200 dark:bg-stone-700 text-[10px] font-semibold cursor-pointer"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(off.id)}
                    aria-label={`Hapus ${formatOfficialNameWithJabatan(off)}`}
                    className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                      highlightTone === 'leader'
                        ? 'hover:bg-white/20 text-rose-100'
                        : 'hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 dark:text-red-400'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderCollapsibleUnitCard = (group: {
    unit: (typeof ORG_UNIT_DEFINITIONS)[number];
    officials: OrgOfficial[];
  }) => {
    const isExpanded = Boolean(expandedUnits[group.unit.code]);
    const vacantInUnit = group.officials.filter((o) => !String(o.name || '').trim()).length;

    return (
      <div
        key={group.unit.code}
        className="rounded-2xl border border-[#EADFD7] dark:border-[#323038] bg-[#FAF4EB]/65 dark:bg-[#19181C] overflow-hidden shadow-xs"
      >
        <div className="flex items-center justify-between gap-2 px-3.5 py-3 bg-white dark:bg-[#212026] border-b border-[#EADFD7] dark:border-[#323038]">
          <button
            type="button"
            onClick={() => toggleUnit(group.unit.code)}
            className="flex-1 flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
          >
            <div className="w-7 h-7 rounded-lg bg-[#C23B26]/10 dark:bg-[#C23B26]/20 text-[#C23B26] dark:text-rose-300 flex items-center justify-center text-xs font-extrabold shrink-0">
              {group.unit.sectionCode}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs sm:text-sm font-extrabold text-[#2B1D18] dark:text-stone-100 truncate">
                {group.unit.label}
              </div>
              <div className="text-[11px] text-[#6B574E] dark:text-stone-400 truncate">
                Di bawah: {group.unit.parentLeaderLabel} · {group.officials.length} jabatan
                {vacantInUnit > 0 ? ` · ${vacantInUnit} belum diisi` : ''}
              </div>
            </div>
            {isExpanded ? (
              <ChevronDown className="w-4 h-4 text-[#6B574E] dark:text-stone-400 shrink-0" />
            ) : (
              <ChevronRight className="w-4 h-4 text-[#6B574E] dark:text-stone-400 shrink-0" />
            )}
          </button>

          {isAdmin && onSaveOfficial && (
            <button
              type="button"
              onClick={() => openCreateModal(group.unit.code)}
              className="px-2 py-1.5 rounded-lg text-[11px] font-bold bg-[#FAF4EB] dark:bg-[#2C2A33] hover:bg-[#EFE4D5] dark:hover:bg-[#373440] text-[#2B1D18] dark:text-stone-200 border border-[#EADFD7] dark:border-[#3A3844] inline-flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span className="hidden sm:inline">Tambah</span>
            </button>
          )}
        </div>

        {isExpanded && (
          <div className="p-3 space-y-2">
            {group.officials.length === 0 ? (
              <div className="text-xs text-[#6B574E] dark:text-stone-400 italic py-2 text-center">
                Tidak ada jabatan sesuai filter pada unit ini.
              </div>
            ) : (
              group.officials.map((off) => renderOfficialRow(off))
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className={compact ? 'space-y-4' : 'space-y-5'}>
      {/* Header */}
      <AnimatedCard
        hoverable={false}
        className="rounded-2xl border border-[#EADFD7] dark:border-[#323038] bg-white dark:bg-[#1C1B1E] p-4 sm:p-5 shadow-xs"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#C23B26] text-white flex items-center justify-center shrink-0">
              <Network className="w-5 h-5" />
            </div>
            <div>
              <ScrollWordRevealTitle
                as="h2"
                text="Struktur Organisasi Dinas Perhubungan Provinsi Banten"
                className="text-base sm:text-lg font-extrabold text-[#2B1D18] dark:text-stone-100"
              />
              <p className="text-xs text-[#6B574E] dark:text-stone-400 mt-0.5">
                Data master terpusat ({totalCount} posisi struktural
                {vacantCount > 0 ? `, ${vacantCount} belum terisi` : ''}).{' '}
                {isAdmin
                  ? 'Mode Admin aktif: NIP ditampilkan dan struktur dapat dikelola.'
                  : 'Tampilan publik / petugas (NIP disembunyikan sesuai kebijakan privasi).'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenSuratTugas && (
              <button
                type="button"
                onClick={onOpenSuratTugas}
                className="min-h-[38px] px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                Surat Tugas
              </button>
            )}
            {isAdmin && onSeedDefaults && (
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void onSeedDefaults()}
                className="min-h-[38px] px-3 py-2 rounded-xl bg-[#FAF4EB] dark:bg-[#2A2830] hover:bg-[#EFE4D5] dark:hover:bg-[#35323E] text-[#2B1D18] dark:text-stone-100 border border-[#EADFD7] dark:border-[#3C3946] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Database className="w-3.5 h-3.5 text-[#C23B26]" />
                Sinkronkan Data Baku
              </button>
            )}
            {isAdmin && onSaveOfficial && (
              <button
                type="button"
                onClick={() => openCreateModal('LALIN')}
                className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#C23B26] hover:bg-[#A9311E] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                Tambah Pejabat
              </button>
            )}
          </div>
        </div>

        {/* Search & Filter Controls */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="sm:col-span-5 relative">
            <Search className="w-4 h-4 text-[#6B574E] dark:text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama pejabat, jabatan, atau unit..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-[#FAF4EB] dark:bg-[#141316] border border-[#EADFD7] dark:border-[#323038] rounded-xl text-[#2B1D18] dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#C23B26]/30"
            />
          </div>

          <div className="sm:col-span-4">
            <select
              aria-label="Filter Unit Organisasi"
              value={selectedUnitFilter}
              onChange={(e) => setSelectedUnitFilter(e.target.value as 'ALL' | OrgUnitCode)}
              className="w-full px-3 py-2 text-xs bg-[#FAF4EB] dark:bg-[#141316] border border-[#EADFD7] dark:border-[#323038] rounded-xl text-[#2B1D18] dark:text-stone-100 font-semibold"
            >
              <option value="ALL">Semua Unit / Bidang</option>
              {ORG_UNIT_DEFINITIONS.map((u) => (
                <option key={u.code} value={u.code}>
                  {u.sectionCode}. {u.label}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3 flex items-center justify-between gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2B1D18] dark:text-stone-200 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={onlyVacant}
                onChange={(e) => setOnlyVacant(e.target.checked)}
                className="rounded border-[#EADFD7] text-[#C23B26] focus:ring-[#C23B26]"
              />
              <span>Kosong ({vacantCount})</span>
            </label>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setAllUnitsExpanded(true)}
                className="px-2 py-1.5 rounded-lg text-[11px] font-semibold bg-stone-100 dark:bg-[#29272E] hover:bg-stone-200 dark:hover:bg-[#35333C] text-[#2B1D18] dark:text-stone-200 cursor-pointer"
              >
                Buka
              </button>
              <button
                type="button"
                onClick={() => setAllUnitsExpanded(false)}
                className="px-2 py-1.5 rounded-lg text-[11px] font-semibold bg-stone-100 dark:bg-[#29272E] hover:bg-stone-200 dark:hover:bg-[#35333C] text-[#2B1D18] dark:text-stone-200 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      </AnimatedCard>

      {/* Hierarchical Org Chart View */}
      {selectedUnitFilter === 'ALL' && !searchQuery.trim() && !onlyVacant ? (
        <div className="space-y-4">
          {/* Puncak Hierarki: Plt. Kepala Dinas -> Sekretaris */}
          <div className="flex flex-col items-center">
            {pltKepalaDinas && (
              <div className="w-full max-w-xl">
                {renderOfficialRow(pltKepalaDinas, 'leader')}
              </div>
            )}

            {/* Vertical connector */}
            <div className="w-0.5 h-5 bg-[#D4C3B5] dark:bg-[#44404B]" />

            {sekretarisDinas && (
              <div className="w-full max-w-xl">
                {renderOfficialRow(sekretarisDinas, 'sekretaris')}
              </div>
            )}

            {/* Extra PIMPINAN entries added by admin if any */}
            {officials
              .filter(
                (o) =>
                  o.unitCode === 'PIMPINAN' &&
                  o.id !== pltKepalaDinas?.id &&
                  o.id !== sekretarisDinas?.id &&
                  (isAdmin || o.isActive !== false)
              )
              .map((extraLeader) => (
                <div key={extraLeader.id} className="w-full max-w-xl mt-2">
                  {renderOfficialRow(extraLeader)}
                </div>
              ))}
          </div>

          {/* Sub Bagian Umum dan Kepegawaian (di bawah Sekretaris) + Kelompok Jabatan Fungsional */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {umpegGroup && renderCollapsibleUnitCard(umpegGroup)}
            {fungsionalGroup && renderCollapsibleUnitCard(fungsionalGroup)}
          </div>

          {/* Bidang-Bidang (C-F) & UPTD (G) langsung di bawah Plt. Kepala Dinas */}
          <div className="pt-1">
            <div className="flex items-center gap-2 mb-3 text-xs font-bold uppercase tracking-wider text-[#6B574E] dark:text-stone-400">
              <Building2 className="w-4 h-4 text-[#C23B26]" />
              <span>Bidang Teknis &amp; UPTD (Langsung di Bawah Plt. Kepala Dinas)</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {bidangAndUptdGroups.map((group) => renderCollapsibleUnitCard(group))}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {groupedUnits.length === 0 ? (
            <div className="md:col-span-2 rounded-2xl border border-dashed border-[#EADFD7] dark:border-[#323038] p-8 text-center text-xs text-[#6B574E] dark:text-stone-400">
              Tidak ditemukan data pejabat atau jabatan yang sesuai filter.
            </div>
          ) : (
            groupedUnits.map((group) => renderCollapsibleUnitCard(group))
          )}
        </div>
      )}

      {/* Admin Add / Edit / Relocate Official Modal */}
      {isAdmin && editingOfficial && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-black/75 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white dark:bg-[#1E1E24] border border-[#EADFD7] dark:border-[#32323D] rounded-t-2xl sm:rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EADFD7] dark:border-[#32323D] bg-[#FAF4EB] dark:bg-[#24232B] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-[#C23B26]" />
                <h3 className="text-sm sm:text-base font-extrabold text-[#2B1D18] dark:text-stone-100">
                  {isCreatingNew ? 'Tambah Pejabat / Jabatan' : 'Ubah / Pindah Jabatan Struktural'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingOfficial(null)}
                className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-[#32323D] text-[#6B574E] dark:text-stone-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmitForm(e)} className="p-5 space-y-3.5 max-h-[82vh] overflow-y-auto">
              {formError && (
                <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 font-semibold">
                  {formError}
                </div>
              )}

              {employeeMasters.length > 0 && (
                <div className="p-3 rounded-xl bg-[#FAF4EB]/80 dark:bg-[#19181D] border border-[#EADFD7] dark:border-[#34323C]">
                  <EmployeeAutocompleteInput
                    employees={employeeMasters}
                    value={editingOfficial.name}
                    selectedEmployeeId={editingOfficial.employeeId || null}
                    compact
                    label="Hubungkan dari Data Pegawai Terpusat (Opsional)"
                    placeholder="Ketik nama atau NIP untuk menautkan ke ID pegawai..."
                    onChangeText={(txt) =>
                      setEditingOfficial({...editingOfficial, name: txt})
                    }
                    onSelectEmployee={(emp) =>
                      setEditingOfficial({
                        ...editingOfficial,
                        name: emp.fullName,
                        nip: emp.nipOrNiPppk || editingOfficial.nip,
                        employeeId: emp.id,
                        jabatan: editingOfficial.jabatan || emp.positionTitle || '',
                      })
                    }
                    onClearSelection={() =>
                      setEditingOfficial({...editingOfficial, employeeId: ''})
                    }
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#2B1D18] dark:text-stone-200 mb-1">
                  Nama Lengkap &amp; Gelar (kosongkan jika belum terisi)
                </label>
                <input
                  type="text"
                  value={editingOfficial.name}
                  onChange={(e) =>
                    setEditingOfficial({...editingOfficial, name: e.target.value})
                  }
                  placeholder="Contoh: Endad Haryanto, SE., M.Si."
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[#EADFD7] dark:border-[#383642] bg-white dark:bg-[#141317] text-[#2B1D18] dark:text-stone-100"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2B1D18] dark:text-stone-200 mb-1">
                  Jabatan *
                </label>
                <input
                  type="text"
                  required
                  value={editingOfficial.jabatan}
                  onChange={(e) =>
                    setEditingOfficial({...editingOfficial, jabatan: e.target.value})
                  }
                  placeholder="Contoh: Plt. Kepala Dinas / Kepala Bidang"
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[#EADFD7] dark:border-[#383642] bg-white dark:bg-[#141317] text-[#2B1D18] dark:text-stone-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#2B1D18] dark:text-stone-200 mb-1">
                    Unit / Bidang *
                  </label>
                  <select
                    value={editingOfficial.unitCode}
                    onChange={(e) => {
                      const code = e.target.value as OrgUnitCode;
                      setEditingOfficial({
                        ...editingOfficial,
                        unitCode: code,
                        unit: ORG_UNIT_LABEL_MAP[code],
                      });
                    }}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[#EADFD7] dark:border-[#383642] bg-white dark:bg-[#141317] text-[#2B1D18] dark:text-stone-100"
                  >
                    {ORG_UNIT_DEFINITIONS.map((u) => (
                      <option key={u.code} value={u.code}>
                        {u.sectionCode}. {u.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#2B1D18] dark:text-stone-200 mb-1">
                    Atasan Langsung *
                  </label>
                  <input
                    type="text"
                    required
                    value={editingOfficial.atasanLangsung}
                    onChange={(e) =>
                      setEditingOfficial({...editingOfficial, atasanLangsung: e.target.value})
                    }
                    placeholder="Contoh: Plt. Kepala Dinas"
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[#EADFD7] dark:border-[#383642] bg-white dark:bg-[#141317] text-[#2B1D18] dark:text-stone-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#2B1D18] dark:text-stone-200 mb-1">
                    NIP (khusus Admin &amp; Surat Tugas)
                  </label>
                  <input
                    type="text"
                    value={editingOfficial.nip}
                    onChange={(e) =>
                      setEditingOfficial({...editingOfficial, nip: e.target.value})
                    }
                    placeholder="Contoh: 197304032001121003"
                    className="w-full px-3 py-2 text-xs sm:text-sm font-mono rounded-xl border border-[#EADFD7] dark:border-[#383642] bg-white dark:bg-[#141317] text-[#2B1D18] dark:text-stone-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#2B1D18] dark:text-stone-200 mb-1">
                    Urutan Tampil
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    value={editingOfficial.sortOrder}
                    onChange={(e) =>
                      setEditingOfficial({
                        ...editingOfficial,
                        sortOrder: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full px-3 py-2 text-xs sm:text-sm font-mono rounded-xl border border-[#EADFD7] dark:border-[#383642] bg-white dark:bg-[#141317] text-[#2B1D18] dark:text-stone-100"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#2B1D18] dark:text-stone-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingOfficial.isActive}
                  onChange={(e) =>
                    setEditingOfficial({...editingOfficial, isActive: e.target.checked})
                  }
                  className="rounded text-[#C23B26] focus:ring-[#C23B26]"
                />
                <span>Jabatan Aktif</span>
              </label>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-[#EADFD7] dark:border-[#32323D]">
                <button
                  type="button"
                  onClick={() => setEditingOfficial(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-[#6B574E] dark:text-stone-300 bg-stone-100 dark:bg-[#2B2930] hover:bg-stone-200 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#C23B26] hover:bg-[#A9311E] disabled:opacity-60 cursor-pointer"
                >
                  {isSaving ? 'Menyimpan...' : 'Simpan Data'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
