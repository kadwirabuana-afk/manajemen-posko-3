import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Check, ChevronDown, Search, UserCheck, X} from 'lucide-react';
import type {CustomDishubEmployee, OrgOfficial, OrgUnitCode} from '../types/posko';
import {
  ORG_UNIT_DEFINITIONS,
  formatOfficialNameWithJabatan,
} from '../lib/dishubStructure';
import {
  isFullOfficialIdLength,
  mergeDishubEmployees,
  normalizeOfficialIdDigits,
  searchDishubEmployees,
  type DishubEmployeeRecord,
} from '../lib/employeeDirectory';

interface EmployeeDirectorySelectProps {
  onSelectEmployee: (employee: DishubEmployeeRecord) => void;
  extraEmployees?: CustomDishubEmployee[];
  orgOfficials?: OrgOfficial[];
  hideNip?: boolean;
  selectedName?: string;
  selectedNip?: string;
  variant?: 'desktop' | 'mobile' | 'compact';
  label?: string;
  placeholder?: string;
  helperText?: string;
}

export function EmployeeDirectorySelect({
  onSelectEmployee,
  extraEmployees = [],
  orgOfficials = [],
  hideNip = false,
  selectedName = '',
  selectedNip = '',
  variant = 'desktop',
  label = 'Sumber Data Pegawai & Struktural Dishub Banten',
  placeholder,
  helperText = 'Pilih nama pejabat struktural atau pegawai untuk mengisi otomatis.',
}: EmployeeDirectorySelectProps) {
  const [query, setQuery] = useState('');
  const [unitFilter, setUnitFilter] = useState<'ALL' | 'STRUCTURAL' | OrgUnitCode>('ALL');
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [lastPicked, setLastPicked] = useState<DishubEmployeeRecord | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const allEmployees = useMemo(
    () => mergeDishubEmployees(extraEmployees, orgOfficials),
    [extraEmployees, orgOfficials]
  );

  const effectivePlaceholder =
    placeholder || `Cari nama, jabatan, unit, atau NIP (${allEmployees.length} pegawai)...`;

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (unitFilter === 'ALL' && !q) {
      // Tampilkan pejabat struktural (termasuk Plt. Kepala Dinas & Sekretaris) di bagian atas, lalu daftar pegawai
      const structuralFirst = allEmployees.filter((emp) => Boolean(emp.officialId));
      const others = allEmployees.filter((emp) => !emp.officialId);
      return [...structuralFirst, ...others].slice(0, 45);
    }

    let pool = allEmployees;
    if (unitFilter === 'STRUCTURAL') {
      pool = pool.filter((emp) => Boolean(emp.officialId));
    } else if (unitFilter !== 'ALL') {
      pool = pool.filter((emp) => emp.unitCode === unitFilter);
    }

    if (!q) {
      return pool.slice(0, 45);
    }

    const baseSearch = searchDishubEmployees(query, 80, extraEmployees, orgOfficials);
    const allowedNos = new Set(pool.map((p) => `${p.no}-${p.name}`));
    const filteredBase = baseSearch.filter((emp) => allowedNos.has(`${emp.no}-${emp.name}`));

    // Tambahkan match berdasarkan jabatan atau unit struktural
    const structuralMatches = pool.filter((emp) => {
      if (filteredBase.some((b) => b.name === emp.name && b.nip === emp.nip)) return false;
      const hay = `${emp.jabatan || ''} ${emp.unit || ''}`.toLowerCase();
      return hay.includes(q);
    });

    return [...filteredBase, ...structuralMatches].slice(0, 45);
  }, [query, unitFilter, allEmployees, extraEmployees, orgOfficials]);

  const matchedCurrent = useMemo(() => {
    const cleanName = selectedName.trim().toLowerCase();
    const cleanNip = normalizeOfficialIdDigits(selectedNip);
    if (!cleanName && !cleanNip) return null;
    return (
      allEmployees.find((emp) => {
        const empNip = normalizeOfficialIdDigits(emp.nip);
        if (isFullOfficialIdLength(cleanNip) && empNip === cleanNip) {
          return true;
        }
        return cleanName !== '' && emp.name.toLowerCase() === cleanName;
      }) || null
    );
  }, [allEmployees, selectedName, selectedNip]);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
    };
  }, [isOpen]);

  useEffect(() => {
    setHighlightedIndex(0);
  }, [query]);

  const handlePick = (employee: DishubEmployeeRecord) => {
    onSelectEmployee(employee);
    setLastPicked(employee);
    setQuery('');
    setIsOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      setIsOpen(true);
      return;
    }
    if (!isOpen) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (results.length === 0 ? 0 : (prev + 1) % results.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        results.length === 0 ? 0 : (prev - 1 + results.length) % results.length
      );
    } else if (e.key === 'Enter') {
      if (results[highlightedIndex]) {
        e.preventDefault();
        handlePick(results[highlightedIndex]);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  const isMobile = variant === 'mobile';
  const isCompact = variant === 'compact';

  const containerStyle = isMobile
    ? 'bg-[#FBF7F4] dark:bg-[#23232B] border border-[#E5D4C8] dark:border-[#32323D] rounded-xl p-3 space-y-2'
    : isCompact
      ? 'space-y-1.5'
      : 'bg-sky-50/60 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/60 rounded-lg p-3.5 space-y-2';

  const inputPadding = isMobile
    ? 'min-h-[44px] pl-9 pr-16 py-2 text-sm rounded-xl border-stone-300 dark:border-[#3A3A47] focus:border-[#C23B26] focus:ring-[#C23B26]/20'
    : isCompact
      ? 'pl-8 pr-14 py-2 text-xs rounded-lg border-slate-300 dark:border-[#3A3A47] focus:border-sky-600 focus:ring-sky-500/20'
      : 'pl-9 pr-16 py-2 text-sm rounded-lg border-slate-300 dark:border-[#3A3A47] focus:border-sky-600 focus:ring-sky-500/20';

  const activeBadge = lastPicked || matchedCurrent;

  return (
    <div ref={containerRef} className={`relative ${containerStyle}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-semibold text-slate-800 dark:text-stone-200 inline-flex items-center gap-1.5">
          <UserCheck
            className={`w-3.5 h-3.5 shrink-0 ${isMobile ? 'text-[#C23B26] dark:text-[#FF7863]' : 'text-sky-700 dark:text-sky-400'}`}
          />
          <span>{label}</span>
        </label>
        <span
          className={`text-[11px] font-medium px-2 py-0.5 rounded border ${
            isMobile
              ? 'bg-white dark:bg-[#2A2A35] text-[#6B574E] dark:text-stone-300 border-[#E5D4C8] dark:border-[#3A3A47]'
              : 'bg-white dark:bg-[#2A2A35] text-slate-600 dark:text-stone-300 border-slate-200 dark:border-[#3A3A47]'
          }`}
        >
          {allEmployees.length} Pegawai Terdata
        </span>
      </div>

      {orgOfficials.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter Unit atau Jabatan Struktural"
            value={unitFilter}
            onChange={(e) => {
              setUnitFilter(e.target.value as 'ALL' | 'STRUCTURAL' | OrgUnitCode);
              setIsOpen(true);
            }}
            className="w-full sm:w-auto flex-1 px-2.5 py-1.5 text-xs bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] rounded-lg text-slate-700 dark:text-stone-200 font-medium"
          >
            <option value="ALL">Semua Pegawai &amp; Struktural ({allEmployees.length})</option>
            <option value="STRUCTURAL">Hanya Pejabat Struktural Dishub Banten</option>
            {ORG_UNIT_DEFINITIONS.map((u) => (
              <option key={u.code} value={u.code}>
                {u.sectionCode}. {u.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Pilih Langsung dari Daftar Struktural per Unit"
            value=""
            onChange={(e) => {
              const pickedOff = orgOfficials.find((o) => o.id === e.target.value);
              if (!pickedOff || !pickedOff.name.trim()) return;
              const matched =
                allEmployees.find((emp) => emp.officialId === pickedOff.id) ||
                ({
                  no: 0,
                  name: pickedOff.name,
                  nip: pickedOff.nip || '',
                  jabatan: pickedOff.jabatan,
                  unit: pickedOff.unit,
                  unitCode: pickedOff.unitCode,
                  officialId: pickedOff.id,
                } as DishubEmployeeRecord);
              handlePick(matched);
            }}
            className="w-full sm:w-auto flex-1 px-2.5 py-1.5 text-xs bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] rounded-lg text-slate-700 dark:text-stone-200"
          >
            <option value="">-- Pilih per Unit Struktural --</option>
            {ORG_UNIT_DEFINITIONS.map((unitDef) => {
              const unitItems = orgOfficials.filter(
                (o) => o.unitCode === unitDef.code && o.isActive !== false && o.name.trim()
              );
              if (unitItems.length === 0) return null;
              return (
                <optgroup key={unitDef.code} label={`${unitDef.sectionCode}. ${unitDef.label}`}>
                  {unitItems.map((off) => (
                    <option key={off.id} value={off.id}>
                      {formatOfficialNameWithJabatan(off)}
                    </option>
                  ))}
                </optgroup>
              );
            })}
          </select>
        </div>
      )}

      <div className="relative">
        <Search
          className={`w-4 h-4 text-slate-400 pointer-events-none absolute top-1/2 -translate-y-1/2 ${
            isCompact ? 'left-2.5' : 'left-3'
          }`}
        />
        <input
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-autocomplete="list"
          value={query}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={effectivePlaceholder}
          className={`w-full bg-white dark:bg-[#1B1B22] border text-slate-900 dark:text-stone-100 placeholder:text-slate-400 dark:placeholder:text-stone-500 focus:outline-none focus:ring-2 ${inputPadding}`}
        />
        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
          {query && (
            <button
              type="button"
              aria-label="Hapus pencarian pegawai"
              onClick={() => {
                setQuery('');
                setIsOpen(true);
              }}
              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-stone-200 rounded cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            aria-label={isOpen ? 'Tutup daftar pegawai' : 'Buka daftar pegawai'}
            onClick={() => setIsOpen((prev) => !prev)}
            className="p-1 text-slate-500 dark:text-stone-400 hover:text-slate-800 dark:hover:text-stone-100 rounded cursor-pointer"
          >
            <ChevronDown
              className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`}
            />
          </button>
        </div>

        {isOpen && (
          <div
            role="listbox"
            className="absolute left-0 right-0 z-50 mt-1.5 bg-white dark:bg-[#1E1E24] border border-slate-200 dark:border-[#32323D] rounded-xl shadow-lg max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-[#2C2C36]"
          >
            {results.length === 0 ? (
              <div className="px-3.5 py-3 text-xs text-slate-500 dark:text-stone-400">
                Pegawai dengan kata kunci &ldquo;{query}&rdquo; tidak ditemukan di daftar. Anda tetap
                dapat mengisi Nama &amp; NIP secara manual di bawah.
              </div>
            ) : (
              results.map((emp, idx) => {
                const isSelected = matchedCurrent?.name === emp.name && matchedCurrent?.no === emp.no;
                const isHighlighted = idx === highlightedIndex;
                return (
                  <button
                    key={emp.customId || emp.officialId || `emp-${emp.no}-${emp.name}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setHighlightedIndex(idx)}
                    onClick={() => handlePick(emp)}
                    className={`w-full text-left px-3 py-2.5 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      isHighlighted
                        ? isMobile
                          ? 'bg-[#FBF7F4] dark:bg-[#2A2A35]'
                          : 'bg-sky-50 dark:bg-sky-950/40'
                        : 'hover:bg-slate-50 dark:hover:bg-[#25252D]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-stone-100 truncate flex items-center gap-1.5">
                        {emp.no > 0 && (
                          <span className="text-slate-400 dark:text-stone-500 font-mono">#{emp.no}</span>
                        )}
                        <span className="truncate">
                          {emp.name}
                          {emp.jabatan ? ` - ${emp.jabatan}` : ''}
                        </span>
                        {emp.officialId && (
                          <span className="px-1.5 py-0.5 text-[9px] font-bold rounded bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800 shrink-0">
                            Struktural
                          </span>
                        )}
                        {emp.isCustom && (
                          <span className="px-1.5 py-0.5 text-[9px] font-bold rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 shrink-0">
                            Baru
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-stone-400 mt-0.5 flex flex-wrap gap-x-2">
                        {emp.unit && <span className="font-medium">{emp.unit}</span>}
                        {!hideNip && (
                          <span className="font-mono">
                            {emp.nip ? `NIP: ${emp.nip}` : 'Non-ASN / NIP belum terdata'}
                          </span>
                        )}
                      </div>
                    </div>
                    {isSelected && (
                      <Check
                        className={`w-4 h-4 shrink-0 ${
                          isMobile ? 'text-[#C23B26] dark:text-[#FF7863]' : 'text-sky-700 dark:text-sky-400'
                        }`}
                      />
                    )}
                  </button>
                );
              })
            )}
            {results.length >= 45 && (
              <div className="px-3 py-1.5 bg-slate-50 dark:bg-[#25252D] text-[11px] text-slate-500 dark:text-stone-400 text-center">
                Menampilkan 45 hasil teratas. Ketik nama, jabatan, atau NIP untuk menyaring.
              </div>
            )}
          </div>
        )}
      </div>

      {activeBadge ? (
        <div
          className={`text-[11px] flex flex-wrap items-center gap-1.5 ${
            isMobile ? 'text-[#6B574E] dark:text-stone-400' : 'text-slate-600 dark:text-stone-400'
          }`}
        >
          <span className="font-semibold text-emerald-700 dark:text-emerald-400">Terhubung data pegawai:</span>
          <span className="font-medium text-slate-900 dark:text-stone-100">
            {activeBadge.name}
            {activeBadge.jabatan ? ` - ${activeBadge.jabatan}` : ''}
          </span>
          {!hideNip && (
            <span className="font-mono text-slate-500 dark:text-stone-400">
              ({activeBadge.nip || 'NIP belum terdata'})
            </span>
          )}
        </div>
      ) : (
        <p className={`text-[11px] ${isMobile ? 'text-[#6B574E] dark:text-stone-400' : 'text-slate-500 dark:text-stone-400'}`}>
          {helperText}
        </p>
      )}
    </div>
  );
}
