import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Check, ChevronDown, Link2, Search, X} from 'lucide-react';
import type {EmployeeMaster} from '../services/employeeSync';
import type {OrgUnitCode} from '../types/posko';
import {ORG_UNIT_DEFINITIONS} from '../lib/dishubStructure';
import {normalizeOfficialIdDigits} from '../lib/employeeDirectory';

interface EmployeeAutocompleteInputProps {
  employees: EmployeeMaster[];
  value: string;
  selectedEmployeeId?: string | null;
  onChangeText: (value: string) => void;
  onSelectEmployee: (employee: EmployeeMaster) => void;
  onClearSelection?: () => void;
  hideNip?: boolean;
  label?: string;
  placeholder?: string;
  helperText?: string;
  disabled?: boolean;
  compact?: boolean;
  showUnitFilter?: boolean;
  autoClearOnSelect?: boolean;
}

export function EmployeeAutocompleteInput({
  employees,
  value,
  selectedEmployeeId = null,
  onChangeText,
  onSelectEmployee,
  onClearSelection,
  hideNip = false,
  label = 'Cari Pegawai Dishub Banten (Nama / NIP / NI PPPK / Jabatan)',
  placeholder = 'Ketik minimal 2 huruf nama, NIP, atau jabatan...',
  helperText,
  disabled = false,
  compact = false,
  showUnitFilter = false,
  autoClearOnSelect = false,
}: EmployeeAutocompleteInputProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [unitFilter, setUnitFilter] = useState<'ALL' | 'STRUCTURAL' | OrgUnitCode>('ALL');
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedMaster = useMemo(() => {
    if (!selectedEmployeeId) return null;
    return employees.find((e) => e.id === selectedEmployeeId || e.sourceBaseId === selectedEmployeeId) || null;
  }, [employees, selectedEmployeeId]);

  const results = useMemo(() => {
    let pool = employees.filter((e) => e.isActive !== false);
    if (unitFilter === 'STRUCTURAL') {
      pool = pool.filter((e) => Boolean(e.officialId));
    } else if (unitFilter !== 'ALL') {
      pool = pool.filter((e) => e.unitCode === unitFilter);
    }

    const q = value.trim().toLowerCase();
    if (!q) {
      const structural = pool.filter((e) => Boolean(e.officialId));
      const others = pool.filter((e) => !e.officialId);
      return [...structural, ...others].slice(0, 40);
    }

    const normNipQuery = normalizeOfficialIdDigits(q);
    const startsWithMatches: EmployeeMaster[] = [];
    const includesMatches: EmployeeMaster[] = [];

    for (const emp of pool) {
      const nameLower = emp.fullName.toLowerCase();
      const nipLower = normalizeOfficialIdDigits(emp.nipOrNiPppk || '');
      const posLower = (emp.positionTitle || '').toLowerCase();
      const rankLower = (emp.rankOrGroup || '').toLowerCase();
      const unitLower = (emp.unit || '').toLowerCase();

      if (
        nameLower.startsWith(q) ||
        (normNipQuery.length >= 2 && nipLower.startsWith(normNipQuery))
      ) {
        startsWithMatches.push(emp);
      } else if (
        nameLower.includes(q) ||
        (normNipQuery.length >= 2 && nipLower.includes(normNipQuery)) ||
        posLower.includes(q) ||
        rankLower.includes(q) ||
        unitLower.includes(q)
      ) {
        includesMatches.push(emp);
      }
    }

    return [...startsWithMatches, ...includesMatches].slice(0, 40);
  }, [employees, unitFilter, value]);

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
  }, [value, unitFilter]);

  const handlePick = (emp: EmployeeMaster) => {
    onSelectEmployee(emp);
    if (autoClearOnSelect) {
      onChangeText('');
    }
    setIsOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;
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

  return (
    <div ref={containerRef} className="relative space-y-1.5">
      {label && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="block text-xs font-semibold text-slate-700 dark:text-stone-200">
            {label}
          </label>
          <span className="text-[11px] font-medium text-slate-500 dark:text-stone-400 tabular-nums">
            {employees.length} Pegawai Terpusat
          </span>
        </div>
      )}

      {showUnitFilter && (
        <select
          aria-label="Filter Bidang / Unit Kerja"
          value={unitFilter}
          disabled={disabled}
          onChange={(e) => {
            setUnitFilter(e.target.value as 'ALL' | 'STRUCTURAL' | OrgUnitCode);
            setIsOpen(true);
          }}
          className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] rounded-lg text-slate-700 dark:text-stone-200 focus:outline-none focus:ring-2 focus:ring-[#C23B26]/20 focus:border-[#C23B26]"
        >
          <option value="ALL">Semua Unit &amp; Pegawai ({employees.length})</option>
          <option value="STRUCTURAL">Hanya Pejabat Struktural Dishub Banten</option>
          {ORG_UNIT_DEFINITIONS.map((u) => (
            <option key={u.code} value={u.code}>
              {u.sectionCode}. {u.label}
            </option>
          ))}
        </select>
      )}

      <div className="relative">
        <Search
          className={`w-4 h-4 text-slate-400 pointer-events-none absolute top-1/2 -translate-y-1/2 ${
            compact ? 'left-2.5' : 'left-3'
          }`}
        />
        <input
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-autocomplete="list"
          disabled={disabled}
          value={value}
          onFocus={() => {
            if (!disabled) setIsOpen(true);
          }}
          onChange={(e) => {
            onChangeText(e.target.value);
            if (selectedEmployeeId && onClearSelection) {
              onClearSelection();
            }
            if (!isOpen) setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className={`w-full bg-white dark:bg-[#1B1B22] border text-slate-900 dark:text-stone-100 placeholder:text-slate-400 dark:placeholder:text-stone-500 focus:outline-none focus:ring-2 transition-colors ${
            selectedMaster
              ? 'border-emerald-500/70 dark:border-emerald-600/70 focus:border-emerald-600 focus:ring-emerald-500/20'
              : 'border-slate-300 dark:border-[#3A3A47] focus:border-[#C23B26] focus:ring-[#C23B26]/20'
          } ${compact ? 'pl-8 pr-14 py-1.5 text-xs rounded-lg' : 'pl-9 pr-16 py-2 text-sm rounded-lg'}`}
        />

        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
          {(value || selectedEmployeeId) && !disabled && (
            <button
              type="button"
              aria-label="Hapus atau putuskan pilihan pegawai"
              onClick={() => {
                onChangeText('');
                if (onClearSelection) onClearSelection();
                setIsOpen(true);
              }}
              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-stone-200 rounded cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            disabled={disabled}
            aria-label={isOpen ? 'Tutup daftar pegawai' : 'Buka daftar pegawai'}
            onClick={() => setIsOpen((prev) => !prev)}
            className="p-1 text-slate-500 dark:text-stone-400 hover:text-slate-800 dark:hover:text-stone-100 rounded cursor-pointer"
          >
            <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
          </button>
        </div>

        {isOpen && !disabled && (
          <div
            role="listbox"
            className="absolute left-0 right-0 z-50 mt-1.5 bg-white dark:bg-[#1E1E24] border border-slate-200 dark:border-[#32323D] rounded-xl shadow-lg max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-[#2C2C36]"
          >
            {results.length === 0 ? (
              <div className="px-3.5 py-3 text-xs text-slate-500 dark:text-stone-400">
                Pegawai dengan kata kunci &ldquo;{value}&rdquo; tidak ditemukan pada data pegawai
                Dishub Banten.
              </div>
            ) : (
              results.map((emp, idx) => {
                const isSelected = selectedEmployeeId === emp.id;
                const isHighlighted = idx === highlightedIndex;
                return (
                  <button
                    key={emp.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setHighlightedIndex(idx)}
                    onClick={() => handlePick(emp)}
                    className={`w-full text-left px-3 py-2.5 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      isHighlighted
                        ? 'bg-[#FFF5F3] dark:bg-[#2A2224]'
                        : 'hover:bg-slate-50 dark:hover:bg-[#25252D]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-slate-900 dark:text-stone-100 truncate">
                        {emp.fullName}
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-stone-400 mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                        {!hideNip && (
                          <span className="font-mono tabular-nums text-slate-700 dark:text-stone-300">
                            {emp.nipOrNiPppk ? `NIP/PPPK: ${emp.nipOrNiPppk}` : 'Non-ASN / Tanpa NIP'}
                          </span>
                        )}
                        {emp.rankOrGroup && (
                          <>
                            {!hideNip && <span aria-hidden="true">·</span>}
                            <span>{emp.rankOrGroup}</span>
                          </>
                        )}
                        {emp.positionTitle && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-slate-700 dark:text-stone-300">
                              {emp.positionTitle}
                            </span>
                          </>
                        )}
                        {emp.unit && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{emp.unit}</span>
                          </>
                        )}
                        {emp.officialId && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-[#C23B26] dark:text-[#FF7863]">
                              Struktural
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                    {isSelected && <Check className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />}
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>

      {selectedMaster ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-emerald-700 dark:text-emerald-400">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Link2 className="w-3.5 h-3.5 shrink-0" />
            <span>
              Terhubung ke ID <span className="font-mono">{selectedMaster.id}</span>
              {!hideNip && selectedMaster.nipOrNiPppk ? ` · ${selectedMaster.nipOrNiPppk}` : ''}
            </span>
          </span>
          {onClearSelection && !disabled && (
            <button
              type="button"
              onClick={() => {
                onClearSelection();
                onChangeText('');
              }}
              className="text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:text-stone-400 dark:hover:text-stone-200 underline cursor-pointer"
            >
              Ganti pegawai
            </button>
          )}
        </div>
      ) : helperText ? (
        <p className="text-[11px] text-slate-500 dark:text-stone-400">{helperText}</p>
      ) : null}
    </div>
  );
}
