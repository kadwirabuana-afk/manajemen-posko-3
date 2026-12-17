import React, {useEffect, useMemo, useState} from 'react';
import {Check, FileSpreadsheet, FileText, Plus, Printer, Search, Trash2, X} from 'lucide-react';
import {
  ACTIVITY_TASK_ROLES,
  type ActivityTaskRole,
  type CustomDishubEmployee,
  type OfficerTaskRole,
  type Operation,
  type OrgOfficial,
  type OrgUnitCode,
  type Posko,
  type PoskoAssignment,
  type ShiftScheduleConfig,
} from '../types/posko';
import {
  ORG_UNIT_DEFINITIONS,
  formatOfficialNameWithJabatan,
  getFullJabatanLabel,
  getOfficialDisplayName,
} from '../lib/dishubStructure';
import {
  inspectOfficialEmployeeId,
  mergeDishubEmployees,
  normalizeOfficialIdDigits,
  normalizePersonNameBase,
} from '../lib/employeeDirectory';
import {
  formatAssignmentRolesLabel,
  formatEffectiveDatesSummary,
  getAssignmentRoles,
  getOperationEffectiveDates,
  getTodayDateString,
  normalizeEffectiveDatesList,
} from '../lib/validation';
import type {EmployeeMaster} from '../services/employeeSync';

interface SuratTugasModalProps {
  isOpen: boolean;
  onClose: () => void;
  operation: Operation | null;
  poskos: Posko[];
  assignments: PoskoAssignment[];
  officials: OrgOfficial[];
  customEmployees?: CustomDishubEmployee[];
  employeeMasters?: EmployeeMaster[];
  shiftConfig?: ShiftScheduleConfig | null;
}

type OutputFormatMode = 'sk_lampiran' | 'spt_ringkas';
type LampiranBucket = 'pos_koord' | 'pengolah_data' | 'gatur_lalin';

interface SuratTugasRow {
  key: string;
  poskoId: string;
  poskoName: string;
  officerName: string;
  nip: string;
  pangkatGol: string;
  jabatanUnit: string;
  institutionLabel: string;
  rolesLabel: string;
  roles: OfficerTaskRole[];
  isBko: boolean;
  shift: string;
  shiftOrder: number;
  shiftDisplayLine1: string;
  shiftDisplayLine2: string;
  assignedDatesLabel: string;
  poskoShiftLabel: string;
  lampiranBucket: LampiranBucket;
  isManual?: boolean;
}

const FULL_INDO_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function toRomanNumeral(num: number): string {
  const table: Array<[number, string]> = [
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let n = Math.max(1, Math.floor(num));
  let out = '';
  for (const [value, symbol] of table) {
    while (n >= value) {
      out += symbol;
      n -= value;
    }
  }
  return out;
}

function formatFullIndoDate(iso?: string | null): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso.slice(0, 10))) return iso || '-';
  const [y, m, d] = iso.slice(0, 10).split('-');
  const monthIdx = Math.max(0, Math.min(11, Number(m) - 1));
  return `${Number(d)} ${FULL_INDO_MONTHS[monthIdx]} ${y}`;
}

function formatFullIndoDatesList(
  dates?: string[] | null,
  fallbackOperation?: Operation | null
): string {
  const effective =
    dates && dates.length > 0
      ? normalizeEffectiveDatesList(dates)
      : getOperationEffectiveDates(fallbackOperation);

  if (effective.length === 0) {
    if (fallbackOperation?.startDate && fallbackOperation?.endDate) {
      return `${formatFullIndoDate(fallbackOperation.startDate)} s/d ${formatFullIndoDate(fallbackOperation.endDate)}`;
    }
    return '-';
  }

  const groups = new Map<string, number[]>();
  for (const iso of effective) {
    const ym = iso.slice(0, 7);
    const day = Number(iso.slice(8, 10));
    const list = groups.get(ym) || [];
    list.push(day);
    groups.set(ym, list);
  }

  const parts: string[] = [];
  for (const [ym, days] of groups.entries()) {
    const [y, m] = ym.split('-');
    const monthName = FULL_INDO_MONTHS[Math.max(0, Math.min(11, Number(m) - 1))];
    parts.push(`${days.join(', ')} ${monthName} ${y}`);
  }
  return parts.join('; ');
}

function formatNipPrefix(rawNip?: string | null): string {
  const trimmed = (rawNip || '').trim();
  if (!trimmed || trimmed === '-') return '';
  const idMeta = inspectOfficialEmployeeId(trimmed);
  const digits = idMeta.normalizedId || normalizeOfficialIdDigits(trimmed);
  if (!digits) return '';
  return `${idMeta.idKind === 'PPPK' ? 'NI PPPK' : 'NIP'}. ${digits}`;
}

function parseShiftDisplay(
  rawShift: string,
  shift1Time: string,
  shift2Time: string
): {order: number; line1: string; line2: string} {
  const s = (rawShift || '').trim();
  const isShift2 = /\b(shift\s*ii|shift\s*2|malam)\b/i.test(s);
  const parenMatch = s.match(/\(([^)]+)\)/);
  if (isShift2) {
    return {
      order: 2,
      line1: 'Shift II',
      line2: parenMatch ? `(${parenMatch[1].trim()})` : `(${shift2Time})`,
    };
  }
  return {
    order: 1,
    line1: 'Shift I',
    line2: parenMatch ? `(${parenMatch[1].trim()})` : `(${shift1Time})`,
  };
}

function classifyLampiranBucket(
  roles: OfficerTaskRole[],
  poskoName: string,
  hubCategory?: string
): LampiranBucket {
  if (
    roles.includes('Koordinator Pos') ||
    /kantor\s+dinas\s+perhubungan/i.test(poskoName)
  ) {
    return 'pos_koord';
  }
  if (
    roles.includes('Pengolah Data') ||
    roles.includes('Pendataan Penumpang') ||
    (hubCategory && hubCategory !== 'Jalur Lalu Lintas' && roles.length === 0)
  ) {
    return 'pengolah_data';
  }
  return 'gatur_lalin';
}

const BANTEN_LOGO_SRC =
  '/assets/aistudio/5bb975c508b6c-63a9cf01e79cf192bf953e37e1d6793e_a5e8989a.png';

function KopSuratDishub() {
  return (
    <div
      className="border-b-[2.5px] border-black pb-[2px] mb-4"
      style={{fontFamily: '"Times New Roman", Times, Georgia, serif'}}
    >
      <div className="flex items-center gap-3 border-b border-black pb-2">
        <img
          src={BANTEN_LOGO_SRC}
          alt="Lambang Provinsi Banten"
          className="w-[70px] h-[74px] object-contain shrink-0"
          style={{printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact'}}
        />
        <div className="flex-1 text-center leading-[1.12] text-black">
          <div className="font-bold tracking-wide uppercase" style={{fontSize: '16.5pt'}}>
            PEMERINTAH PROVINSI BANTEN
          </div>
          <div
            className="font-bold tracking-[0.04em] uppercase mt-0.5"
            style={{fontSize: '29pt', lineHeight: 1.02}}
          >
            DINAS PERHUBUNGAN
          </div>
          <div className="font-bold mt-0.5" style={{fontSize: '11.5pt'}}>
            Kawasan Pusat Pemerintahan Provinsi Banten (KP3B)
          </div>
          <div style={{fontSize: '10.6pt'}}>
            Jl. Syech Nawawi al-Bantani Blok F No. 1 KP3B Curug Serang- Banten Telp./Fax. : (0254) 267117
          </div>
        </div>
      </div>
    </div>
  );
}

export function SuratTugasModal({
  isOpen,
  onClose,
  operation,
  poskos,
  assignments,
  officials,
  customEmployees = [],
  employeeMasters = [],
  shiftConfig = null,
}: SuratTugasModalProps) {
  const defaultSignatory = useMemo(
    () =>
      officials.find((o) => o.id === 'plt-kepala-dinas') ||
      officials.find((o) => o.unitCode === 'PIMPINAN' && o.name.trim()) ||
      officials[0] ||
      null,
    [officials]
  );

  const [outputMode, setOutputMode] = useState<OutputFormatMode>('sk_lampiran');
  const [includeDiktumSk, setIncludeDiktumSk] = useState(true);
  const [nomorSurat, setNomorSurat] = useState(
    `100.3.3/      -Dishub/${new Date().getFullYear()}`
  );
  const [tanggalSurat, setTanggalSurat] = useState(getTodayDateString());
  const [tempatSurat, setTempatSurat] = useState('Serang');
  const [dasarKegiatan, setDasarKegiatan] = useState('');
  const [signatoryId, setSignatoryId] = useState(defaultSignatory?.id || 'plt-kepala-dinas');

  const [filterPoskoId, setFilterPoskoId] = useState<string>('ALL');
  const [filterRole, setFilterRole] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [excludedKeys, setExcludedKeys] = useState<Record<string, boolean>>({});
  const [manualRows, setManualRows] = useState<SuratTugasRow[]>([]);

  // Quick add official or BKO directly into Surat Tugas
  const [showAddForm, setShowAddForm] = useState(false);
  const [addOfficialId, setAddOfficialId] = useState('');
  const [addUnitFilter, setAddUnitFilter] = useState<'ALL' | OrgUnitCode>('ALL');
  const [addRoles, setAddRoles] = useState<ActivityTaskRole[]>(['Petugas Gatur Lalin']);
  const [addPoskoLabel, setAddPoskoLabel] = useState('Posko Induk / Lapangan');
  const [bkoName, setBkoName] = useState('');
  const [bkoOrigin, setBkoOrigin] = useState('');

  useEffect(() => {
    if (operation) {
      if (operation.skNumber?.trim()) {
        setNomorSurat(operation.skNumber.trim());
      } else {
        setNomorSurat(`100.3.3/      -Dishub/${new Date().getFullYear()}`);
      }
      const periodText =
        operation.effectiveDates && operation.effectiveDates.length > 0
          ? formatEffectiveDatesSummary(
              getOperationEffectiveDates(operation),
              operation.startDate,
              operation.endDate
            )
          : `${operation.startDate} s.d. ${operation.endDate}`;
      setDasarKegiatan(
        `Pelaksanaan Pengamanan dan Pengendalian Lalu Lintas pada Kegiatan ${operation.name} (${periodText})`
      );
    }
  }, [operation]);

  useEffect(() => {
    if (defaultSignatory && !officials.some((o) => o.id === signatoryId)) {
      setSignatoryId(defaultSignatory.id);
    }
  }, [defaultSignatory, officials, signatoryId]);

  const employeeLookup = useMemo(
    () => mergeDishubEmployees(customEmployees, officials),
    [customEmployees, officials]
  );

  const masterById = useMemo(() => {
    const map = new Map<string, EmployeeMaster>();
    for (const m of employeeMasters) {
      map.set(m.id, m);
    }
    return map;
  }, [employeeMasters]);

  const shift1TimeLabel = useMemo(() => {
    if (operation?.shift1Time?.trim()) return operation.shift1Time.trim();
    if (shiftConfig?.shift1Start && shiftConfig?.shift1End) {
      return `${shiftConfig.shift1Start.replace(':', '.')} - ${shiftConfig.shift1End.replace(':', '.')} WIB`;
    }
    return '08.00 - 20.00 WIB';
  }, [operation?.shift1Time, shiftConfig?.shift1Start, shiftConfig?.shift1End]);

  const shift2TimeLabel = useMemo(() => {
    if (operation?.shift2Time?.trim()) return operation.shift2Time.trim();
    if (shiftConfig?.shift2Start && shiftConfig?.shift2End) {
      return `${shiftConfig.shift2Start.replace(':', '.')} - ${shiftConfig.shift2End.replace(':', '.')} WIB`;
    }
    return '20.00 - 08.00 WIB';
  }, [operation?.shift2Time, shiftConfig?.shift2Start, shiftConfig?.shift2End]);

  const poskoLookup = useMemo(() => {
    const map = new Map<string, Posko>();
    for (const p of poskos) {
      map.set(p.id, p);
    }
    return map;
  }, [poskos]);

  const assignmentRows = useMemo<SuratTugasRow[]>(() => {
    const q = searchTerm.trim().toLowerCase();
    return assignments
      .filter((a) => a.isActive)
      .filter((a) => {
        if (filterPoskoId !== 'ALL' && a.poskoId !== filterPoskoId) return false;
        const roles = getAssignmentRoles(a);
        if (filterRole !== 'ALL' && !roles.includes(filterRole as OfficerTaskRole)) return false;
        if (!q) return true;
        const hay = `${a.officerName} ${a.nip} ${a.poskoName} ${a.jabatan || ''} ${
          a.unit || ''
        } ${a.externalInstitution || ''} ${roles.join(' ')}`.toLowerCase();
        return hay.includes(q);
      })
      .map((a) => {
        const masterMatch = a.employeeId ? masterById.get(a.employeeId) : undefined;
        const matchedEmp = employeeLookup.find(
          (emp) =>
            (a.employeeId && (emp.employeeId === a.employeeId || emp.sourceBaseId === a.employeeId)) ||
            normalizePersonNameBase(emp.name) === normalizePersonNameBase(a.officerName)
        );
        const resolvedName = a.isBko
          ? a.officerName
          : masterMatch?.fullName?.trim() || a.officerName;
        const resolvedNip = a.isBko
          ? (a.nip || '').trim()
          : masterMatch?.nipOrNiPppk?.trim() || a.nip?.trim() || matchedEmp?.nip?.trim() || '';

        const roles = getAssignmentRoles(a);
        const rolesLabel = formatAssignmentRolesLabel(a);
        const pangkatGol =
          masterMatch?.rankOrGroup?.trim() ||
          matchedEmp?.rankOrGroup?.trim() ||
          a.jabatan?.trim() ||
          rolesLabel;
        const jabatanUnit = a.isBko
          ? `Personel BKO (${a.externalInstitution || a.agency || 'Eksternal Dishub'})`
          : [
              a.jabatan || masterMatch?.positionTitle || matchedEmp?.jabatan,
              a.unit || masterMatch?.unit || matchedEmp?.unit,
            ]
              .filter(Boolean)
              .join(' · ') || 'Pegawai Dishub Provinsi Banten';

        const institutionLabel = a.isBko
          ? a.externalInstitution || a.agency || 'Instansi Luar Dishub'
          : a.agency?.trim() || 'Dishub Provinsi Banten';

        const poskoObj = poskoLookup.get(a.poskoId);
        const displayPoskoName = poskoObj?.name || a.poskoName;
        const shiftParsed = parseShiftDisplay(a.shift, shift1TimeLabel, shift2TimeLabel);
        const assignedDatesLabel = formatFullIndoDatesList(a.assignedDates, operation);
        const lampiranBucket = classifyLampiranBucket(roles, displayPoskoName, a.hubCategory);

        return {
          key: `asg-${a.id}`,
          poskoId: a.poskoId,
          poskoName: displayPoskoName,
          officerName: resolvedName,
          nip: resolvedNip || '-',
          pangkatGol,
          jabatanUnit,
          institutionLabel,
          rolesLabel,
          roles,
          isBko: Boolean(a.isBko),
          shift: a.shift,
          shiftOrder: shiftParsed.order,
          shiftDisplayLine1: shiftParsed.line1,
          shiftDisplayLine2: shiftParsed.line2,
          assignedDatesLabel,
          poskoShiftLabel: `${displayPoskoName} (${a.shift})`,
          lampiranBucket,
        };
      });
  }, [
    assignments,
    employeeLookup,
    filterPoskoId,
    filterRole,
    masterById,
    operation,
    poskoLookup,
    searchTerm,
    shift1TimeLabel,
    shift2TimeLabel,
  ]);

  const allCandidateRows = useMemo(
    () => [...assignmentRows, ...manualRows],
    [assignmentRows, manualRows]
  );

  const printableRows = useMemo(
    () => allCandidateRows.filter((row) => !excludedKeys[row.key]),
    [allCandidateRows, excludedKeys]
  );

  const selectedSignatory = useMemo(
    () => officials.find((o) => o.id === signatoryId) || defaultSignatory,
    [officials, signatoryId, defaultSignatory]
  );

  const lampiranSections = useMemo(() => {
    const groupByPosko = (rows: SuratTugasRow[]) => {
      const map = new Map<string, {poskoName: string; rows: SuratTugasRow[]}>();
      for (const r of rows) {
        const key = r.poskoName.trim().toLowerCase() || r.poskoId;
        const existing = map.get(key);
        if (existing) {
          existing.rows.push(r);
        } else {
          map.set(key, {poskoName: r.poskoName, rows: [r]});
        }
      }
      return Array.from(map.values()).map((loc) => ({
        ...loc,
        rows: [...loc.rows].sort((a, b) => a.shiftOrder - b.shiftOrder),
      }));
    };

    const defs: Array<{
      bucket: LampiranBucket;
      defaultRoman: string;
      heading: string;
      col3Label: string;
    }> = [
      {
        bucket: 'pos_koord',
        defaultRoman: 'I',
        heading: 'PETUGAS POS KOORDINASI / KOORDINATOR POS',
        col3Label: 'PANGKAT/GOL / TUGAS',
      },
      {
        bucket: 'pengolah_data',
        defaultRoman: 'II',
        heading: 'SUSUNAN PETUGAS PENDUKUNG PENGOLAH DATA',
        col3Label: 'INSTANSI / DINAS',
      },
      {
        bucket: 'gatur_lalin',
        defaultRoman: 'III',
        heading: 'PETUGAS PENDUKUNG GATUR LALIN & OPERASIONAL LAPANGAN',
        col3Label: 'JABATAN DALAM TUGAS',
      },
    ];

    return defs
      .map((d) => {
        const bucketRows = printableRows.filter((r) => r.lampiranBucket === d.bucket);
        return {
          ...d,
          locations: groupByPosko(bucketRows),
          totalOfficers: bucketRows.length,
        };
      })
      .filter((sec) => sec.locations.length > 0);
  }, [printableRows]);

  const effectiveDatesFullText = useMemo(
    () => formatFullIndoDatesList(operation?.effectiveDates, operation),
    [operation]
  );

  if (!isOpen) return null;

  const toggleRoleInQuickAdd = (role: ActivityTaskRole) => {
    setAddRoles((prev) =>
      prev.includes(role)
        ? prev.length > 1
          ? prev.filter((r) => r !== role)
          : prev
        : [...prev, role]
    );
  };

  const handleAddManualPerson = () => {
    const isBkoSelected = addRoles.includes('Petugas BKO');
    const targetPosko = addPoskoLabel.trim() || 'Posko Lapangan';
    const shift1Parsed = parseShiftDisplay('Shift I', shift1TimeLabel, shift2TimeLabel);
    const bucket = classifyLampiranBucket(addRoles, targetPosko);

    if (isBkoSelected && !addOfficialId) {
      if (!bkoName.trim() || !bkoOrigin.trim()) return;
      setManualRows((prev) => [
        ...prev,
        {
          key: `man-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          poskoId: `man-${targetPosko.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
          poskoName: targetPosko,
          officerName: bkoName.trim(),
          nip: '-',
          pangkatGol: addRoles.join(', '),
          jabatanUnit: `Personel BKO (${bkoOrigin.trim()})`,
          institutionLabel: bkoOrigin.trim(),
          rolesLabel: addRoles.join(', '),
          roles: [...addRoles],
          isBko: true,
          shift: `Shift I (${shift1TimeLabel})`,
          shiftOrder: shift1Parsed.order,
          shiftDisplayLine1: shift1Parsed.line1,
          shiftDisplayLine2: shift1Parsed.line2,
          assignedDatesLabel: effectiveDatesFullText,
          poskoShiftLabel: targetPosko,
          lampiranBucket: bucket,
          isManual: true,
        },
      ]);
      setBkoName('');
      setBkoOrigin('');
      return;
    }

    const official = officials.find((o) => o.id === addOfficialId);
    if (!official) return;
    const displayName = getOfficialDisplayName(official);
    if (!official.name.trim()) return;

    const matchedEmp = employeeLookup.find(
      (emp) => normalizePersonNameBase(emp.name) === normalizePersonNameBase(displayName)
    );

    setManualRows((prev) => [
      ...prev,
      {
        key: `man-${Date.now()}-${official.id}`,
        poskoId: `man-${targetPosko.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        poskoName: targetPosko,
        officerName: displayName,
        nip: official.nip?.trim() || matchedEmp?.nip?.trim() || '-',
        pangkatGol: matchedEmp?.rankOrGroup?.trim() || getFullJabatanLabel(official),
        jabatanUnit: `${getFullJabatanLabel(official)} · ${official.unit}`,
        institutionLabel: isBkoSelected && bkoOrigin.trim() ? bkoOrigin.trim() : 'Dishub Provinsi Banten',
        rolesLabel: addRoles.join(', '),
        roles: [...addRoles],
        isBko: isBkoSelected,
        shift: `Shift I (${shift1TimeLabel})`,
        shiftOrder: shift1Parsed.order,
        shiftDisplayLine1: shift1Parsed.line1,
        shiftDisplayLine2: shift1Parsed.line2,
        assignedDatesLabel: effectiveDatesFullText,
        poskoShiftLabel:
          isBkoSelected && bkoOrigin.trim()
            ? `${targetPosko} (BKO: ${bkoOrigin.trim()})`
            : targetPosko,
        lampiranBucket: bucket,
        isManual: true,
      },
    ]);
    setAddOfficialId('');
  };

  const formattedTanggalSurat = (() => {
    const d = new Date(`${tanggalSurat}T00:00:00`);
    if (Number.isNaN(d.getTime())) return tanggalSurat;
    return d.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  })();

  const opYear = operation?.startDate?.slice(0, 4) || String(new Date().getFullYear());
  const signatoryHeaderLine = selectedSignatory
    ? `${selectedSignatory.jabatan.toUpperCase()} PERHUBUNGAN`
    : 'KEPALA DINAS PERHUBUNGAN';
  const signatoryDisplayName = selectedSignatory
    ? getOfficialDisplayName(selectedSignatory)
    : 'TRI NURTOPO, MT';
  const signatoryNip = selectedSignatory?.nip?.trim() || '19660530 199003 1 003';
  const signatoryRank =
    employeeLookup.find(
      (e) => normalizePersonNameBase(e.name) === normalizePersonNameBase(signatoryDisplayName)
    )?.rankOrGroup || 'Pembina Utama Madya';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/65 dark:bg-black/75 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white dark:bg-[#1E1E24] border-0 sm:border sm:border-[#EADFD7] dark:sm:border-[#32323D] rounded-none sm:rounded-2xl w-full max-w-5xl h-[100dvh] sm:h-auto sm:max-h-[94vh] shadow-2xl flex flex-col overflow-hidden">
        {/* Top Action Bar */}
        <div className="px-4 sm:px-6 pb-3.5 pt-safe sm:py-4 border-b border-[#EADFD7] dark:border-[#32323D] bg-[#FAF4EB] dark:bg-[#23232B] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#C23B26] text-white flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-[#2B1D18] dark:text-stone-100 truncate">
                Cetak SK / Surat Tugas Posko Resmi
              </h2>
              <p className="text-[11px] sm:text-xs text-[#6B574E] dark:text-stone-400 truncate">
                Format resmi SK &amp; Lampiran I–III ukuran F4 (215 × 330 mm) sesuai dokumen asli Dishub Banten.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#2B1D18] dark:bg-[#C23B26] hover:bg-stone-800 dark:hover:bg-[#A9311E] rounded-xl cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Cetak / Simpan PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup Surat Tugas"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center text-[#6B574E] dark:text-stone-400 hover:bg-white dark:hover:bg-[#2E2D38] rounded-xl cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-stone-50 dark:bg-[#141418] space-y-5">
          {/* Controls Panel (Not Printed) */}
          <div className="bg-white dark:bg-[#1E1E24] border border-[#EADFD7] dark:border-[#32323D] rounded-2xl p-4 space-y-4">
            {/* Format Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EADFD7] dark:border-[#32323D]">
              <div className="inline-flex rounded-xl border border-[#EADFD7] dark:border-[#383642] p-0.5 bg-[#FAF4EB] dark:bg-[#141317]">
                <button
                  type="button"
                  onClick={() => setOutputMode('sk_lampiran')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    outputMode === 'sk_lampiran'
                      ? 'bg-[#C23B26] text-white shadow-xs'
                      : 'text-[#6B574E] dark:text-stone-300 hover:text-[#2B1D18]'
                  }`}
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Format SK &amp; Lampiran Posko (Resmi)
                </button>
                <button
                  type="button"
                  onClick={() => setOutputMode('spt_ringkas')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    outputMode === 'spt_ringkas'
                      ? 'bg-[#C23B26] text-white shadow-xs'
                      : 'text-[#6B574E] dark:text-stone-300 hover:text-[#2B1D18]'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  Format SPT Ringkas (1 Tabel)
                </button>
              </div>

              {outputMode === 'sk_lampiran' && (
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#2B1D18] dark:text-stone-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeDiktumSk}
                    onChange={(e) => setIncludeDiktumSk(e.target.checked)}
                    className="rounded text-[#C23B26]"
                  />
                  <span>Sertakan Halaman Keputusan (Diktum SK)</span>
                </label>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#6B574E] dark:text-stone-400 mb-1">
                  Nomor SK / Surat Tugas
                </label>
                <input
                  type="text"
                  value={nomorSurat}
                  onChange={(e) => setNomorSurat(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#EADFD7] dark:border-[#383642] bg-[#FAF4EB] dark:bg-[#141317] text-[#2B1D18] dark:text-stone-100 font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#6B574E] dark:text-stone-400 mb-1">
                  Tanggal Penetapan
                </label>
                <input
                  type="date"
                  value={tanggalSurat}
                  onChange={(e) => setTanggalSurat(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#EADFD7] dark:border-[#383642] bg-[#FAF4EB] dark:bg-[#141317] text-[#2B1D18] dark:text-stone-100 font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#6B574E] dark:text-stone-400 mb-1">
                  Tempat Ditetapkan
                </label>
                <input
                  type="text"
                  value={tempatSurat}
                  onChange={(e) => setTempatSurat(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#EADFD7] dark:border-[#383642] bg-[#FAF4EB] dark:bg-[#141317] text-[#2B1D18] dark:text-stone-100"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#6B574E] dark:text-stone-400 mb-1">
                  Pejabat Penandatangan
                </label>
                <select
                  value={signatoryId}
                  onChange={(e) => setSignatoryId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#EADFD7] dark:border-[#383642] bg-[#FAF4EB] dark:bg-[#141317] text-[#2B1D18] dark:text-stone-100 font-semibold"
                >
                  {ORG_UNIT_DEFINITIONS.map((unitDef) => {
                    const unitItems = officials.filter(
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
            </div>

            {outputMode === 'spt_ringkas' && (
              <div>
                <label className="block text-[11px] font-bold text-[#6B574E] dark:text-stone-400 mb-1">
                  Dasar / Uraian Tugas
                </label>
                <textarea
                  rows={2}
                  value={dasarKegiatan}
                  onChange={(e) => setDasarKegiatan(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#EADFD7] dark:border-[#383642] bg-[#FAF4EB] dark:bg-[#141317] text-[#2B1D18] dark:text-stone-100"
                />
              </div>
            )}

            {/* Filters + Quick Add Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EADFD7] dark:border-[#32323D]">
              <div className="flex flex-wrap items-center gap-2 flex-1">
                <div className="relative min-w-[190px]">
                  <Search className="w-3.5 h-3.5 text-[#6B574E] absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Cari nama/NIP/unit/posko..."
                    className="pl-8 pr-2.5 py-1.5 text-xs rounded-lg border border-[#EADFD7] dark:border-[#383642] bg-white dark:bg-[#141317] text-[#2B1D18] dark:text-stone-100"
                  />
                </div>
                <select
                  aria-label="Filter Posko"
                  value={filterPoskoId}
                  onChange={(e) => setFilterPoskoId(e.target.value)}
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-[#EADFD7] dark:border-[#383642] bg-white dark:bg-[#141317] text-[#2B1D18] dark:text-stone-100"
                >
                  <option value="ALL">Semua Posko</option>
                  {poskos.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} - {p.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter Peran"
                  value={filterRole}
                  onChange={(e) => setFilterRole(e.target.value)}
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-[#EADFD7] dark:border-[#383642] bg-white dark:bg-[#141317] text-[#2B1D18] dark:text-stone-100"
                >
                  <option value="ALL">Semua Peran Kegiatan</option>
                  {ACTIVITY_TASK_ROLES.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => setShowAddForm((prev) => !prev)}
                className="px-3 py-1.5 rounded-lg bg-[#C23B26] hover:bg-[#A9311E] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {showAddForm ? 'Tutup Tambah Personel' : 'Tambah Pejabat / BKO'}
              </button>
            </div>

            {showAddForm && (
              <div className="p-3.5 rounded-xl bg-[#FAF4EB] dark:bg-[#25242C] border border-[#EADFD7] dark:border-[#383642] space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold mb-1">Filter Unit Struktural</label>
                    <select
                      value={addUnitFilter}
                      onChange={(e) => {
                        setAddUnitFilter(e.target.value as 'ALL' | OrgUnitCode);
                        setAddOfficialId('');
                      }}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#EADFD7] dark:border-[#383642] bg-white dark:bg-[#141317]"
                    >
                      <option value="ALL">Semua Unit Dishub</option>
                      {ORG_UNIT_DEFINITIONS.map((u) => (
                        <option key={u.code} value={u.code}>
                          {u.sectionCode}. {u.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold mb-1">
                      Pilih Pejabat Struktural (termasuk Plt. Kepala Dinas &amp; Sekretaris)
                    </label>
                    <select
                      value={addOfficialId}
                      onChange={(e) => setAddOfficialId(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#EADFD7] dark:border-[#383642] bg-white dark:bg-[#141317]"
                    >
                      <option value="">-- Pilih Pejabat atau Isi BKO Manual --</option>
                      {ORG_UNIT_DEFINITIONS.filter(
                        (u) => addUnitFilter === 'ALL' || u.code === addUnitFilter
                      ).map((unitDef) => {
                        const items = officials.filter(
                          (o) =>
                            o.unitCode === unitDef.code &&
                            o.isActive !== false &&
                            o.name.trim().length > 0
                        );
                        if (items.length === 0) return null;
                        return (
                          <optgroup key={unitDef.code} label={`${unitDef.sectionCode}. ${unitDef.label}`}>
                            {items.map((off) => (
                              <option key={off.id} value={off.id}>
                                {formatOfficialNameWithJabatan(off)}
                              </option>
                            ))}
                          </optgroup>
                        );
                      })}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold mb-1">
                    Tugas Dalam Kegiatan (boleh pilih lebih dari satu peran)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {ACTIVITY_TASK_ROLES.map((role) => {
                      const active = addRoles.includes(role);
                      return (
                        <button
                          key={role}
                          type="button"
                          onClick={() => toggleRoleInQuickAdd(role)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border inline-flex items-center gap-1 cursor-pointer ${
                            active
                              ? 'bg-[#C23B26] text-white border-[#C23B26]'
                              : 'bg-white dark:bg-[#141317] text-[#2B1D18] dark:text-stone-200 border-[#EADFD7] dark:border-[#383642]'
                          }`}
                        >
                          {active && <Check className="w-3 h-3" />}
                          {role}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {addRoles.includes('Petugas BKO') && !addOfficialId && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={bkoName}
                      onChange={(e) => setBkoName(e.target.value)}
                      placeholder="Nama lengkap Petugas BKO (input manual)"
                      className="px-2.5 py-1.5 text-xs rounded-lg border border-[#EADFD7] dark:border-[#383642] bg-white dark:bg-[#141317]"
                    />
                    <input
                      type="text"
                      value={bkoOrigin}
                      onChange={(e) => setBkoOrigin(e.target.value)}
                      placeholder="Asal Instansi (contoh: PT. ASDP / KAI / Ditlantas Polda Banten)"
                      className="px-2.5 py-1.5 text-xs rounded-lg border border-[#EADFD7] dark:border-[#383642] bg-white dark:bg-[#141317]"
                    />
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <input
                    type="text"
                    value={addPoskoLabel}
                    onChange={(e) => setAddPoskoLabel(e.target.value)}
                    placeholder="Lokasi penugasan / Posko"
                    className="flex-1 min-w-[200px] px-2.5 py-1.5 text-xs rounded-lg border border-[#EADFD7] dark:border-[#383642] bg-white dark:bg-[#141317]"
                  />
                  <button
                    type="button"
                    onClick={handleAddManualPerson}
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer"
                  >
                    Masukkan ke Surat Tugas
                  </button>
                </div>
              </div>
            )}

            {/* Checklist seleksi baris */}
            <div className="text-[11px] text-[#6B574E] dark:text-stone-400 flex items-center justify-between">
              <span>
                Daftar kandidat personel ({allCandidateRows.length} baris · {printableRows.length}{' '}
                dipilih untuk dicetak)
              </span>
            </div>
            <div className="max-h-40 overflow-y-auto divide-y divide-[#EADFD7] dark:divide-[#32323D] border border-[#EADFD7] dark:border-[#32323D] rounded-xl">
              {allCandidateRows.length === 0 ? (
                <div className="p-3 text-xs text-center text-[#6B574E] dark:text-stone-400">
                  Belum ada personel yang ditugaskan. Gunakan &ldquo;Tambah Pejabat / BKO&rdquo; di atas.
                </div>
              ) : (
                allCandidateRows.map((row) => (
                  <label
                    key={row.key}
                    className="flex items-center justify-between gap-2 px-3 py-2 text-xs hover:bg-[#FAF4EB]/70 dark:hover:bg-[#26252D] cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={!excludedKeys[row.key]}
                        onChange={() =>
                          setExcludedKeys((prev) => ({
                            ...prev,
                            [row.key]: !prev[row.key],
                          }))
                        }
                        className="rounded text-[#C23B26]"
                      />
                      <span className="font-bold truncate">{row.officerName}</span>
                      <span className="font-mono text-[11px] text-[#6B574E] dark:text-stone-400">
                        ({row.nip || '-'})
                      </span>
                      <span className="text-[11px] text-[#C23B26] font-semibold truncate">
                        · {row.poskoName} · {row.rolesLabel}
                      </span>
                    </div>
                    {row.isManual && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          setManualRows((prev) => prev.filter((r) => r.key !== row.key));
                        }}
                        className="text-red-600 hover:text-red-700 p-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </label>
                ))
              )}
            </div>
          </div>

          {/* Printable F4 Output Preview (215mm x 330mm) */}
          <div className="overflow-x-auto pb-2">
            <div
              id="surat-tugas-print-area"
              className="bg-white border border-[#EADFD7] shadow-sm text-black mx-auto w-[215mm] min-h-[330mm] px-[14mm] py-[12mm] space-y-5"
              style={{
                fontFamily: 'Arial, Helvetica, "Liberation Sans", sans-serif',
                fontSize: '11pt',
                lineHeight: 1.32,
              }}
            >
              {outputMode === 'sk_lampiran' ? (
                <>
                  {/* HALAMAN KEPUTUSAN (DIKTUM SK) */}
                  {includeDiktumSk && (
                    <div className="space-y-3.5">
                      <KopSuratDishub />

                      <div className="text-center space-y-1.5" style={{fontSize: '11pt'}}>
                        <div className="font-bold uppercase leading-[1.25]">
                          SURAT KEPUTUSAN KEPALA DINAS PERHUBUNGAN
                          <br />
                          PROVINSI BANTEN
                        </div>
                        <div className="text-left pl-[46mm] pt-1">
                          NOMOR : {nomorSurat}
                        </div>
                        <div className="uppercase pt-1">TENTANG</div>
                        <div className="font-bold uppercase leading-[1.25] max-w-[160mm] mx-auto">
                          PETUGAS {operation?.name?.toUpperCase() || 'POSKO LALU LINTAS'}
                          <br />
                          DI WILAYAH PROVINSI BANTEN
                        </div>
                        <div className="uppercase pt-1.5">
                          KEPALA DINAS PERHUBUNGAN PROVINSI BANTEN
                        </div>
                      </div>

                      <div className="space-y-2.5 pt-1" style={{fontSize: '11pt', lineHeight: 1.32}}>
                        <div className="grid grid-cols-[118px_14px_1fr] gap-y-1">
                          <div>Menimbang</div>
                          <div>:</div>
                          <div className="space-y-1 text-justify">
                            <div className="grid grid-cols-[20px_1fr]">
                              <span>a.</span>
                              <span>
                                Bahwa dalam rangka menjamin keselamatan, keamanan, ketertiban, dan
                                kelancaran lalu lintas dan angkutan jalan serta mengoptimalkan
                                penggunaan dan pergerakan lalu lintas di wilayah Provinsi Banten
                                selama kegiatan {operation?.name || 'Posko Lalu Lintas'}, perlu
                                dilakukan pengaturan lalu lintas pada kegiatan dimaksud;
                              </span>
                            </div>
                            <div className="grid grid-cols-[20px_1fr]">
                              <span>b.</span>
                              <span>
                                bahwa berdasarkan pertimbangan sebagaimana huruf a perlu ditetapkan
                                dengan Keputusan Kepala Dinas Perhubungan Provinsi Banten tentang
                                Petugas Pendukung Posko pada kegiatan{' '}
                                {operation?.name || 'Posko Lalu Lintas'} di Provinsi Banten.
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-[118px_14px_1fr] gap-y-1">
                          <div>Mengingat</div>
                          <div>:</div>
                          <ol className="list-decimal pl-5 space-y-0.5 text-justify">
                            <li>
                              Undang-Undang Nomor 23 Tahun 2000 tentang Pembentukan Provinsi Banten;
                            </li>
                            <li>
                              Undang-Undang Nomor 22 Tahun 2009 tentang Lalu Lintas dan Angkutan
                              Jalan;
                            </li>
                            <li>
                              Undang-Undang Nomor 23 Tahun 2014 tentang Pemerintahan Daerah;
                            </li>
                            <li>
                              Peraturan Daerah Provinsi Banten Nomor 8 Tahun 2013 tentang
                              Penyelenggaraan Perhubungan.
                            </li>
                          </ol>
                        </div>

                        <div className="text-center font-bold uppercase tracking-wide pt-1">
                          MEMUTUSKAN :
                        </div>

                        <div className="grid grid-cols-[118px_14px_1fr] gap-y-2">
                          <div className="font-bold">Menetapkan</div>
                          <div>:</div>
                          <div />

                          <div>PERTAMA</div>
                          <div>:</div>
                          <div className="space-y-1">
                            <div>
                              Petugas {operation?.name || 'Posko Lalu Lintas'} terdiri dari:
                            </div>
                            <div className="pl-2 space-y-0.5">
                              {lampiranSections.length > 0 ? (
                                lampiranSections.map((sec, sIdx) => (
                                  <div key={sec.bucket}>
                                    {String.fromCharCode(97 + sIdx)}. {sec.heading} (Lampiran{' '}
                                    {toRomanNumeral(sIdx + 1)})
                                  </div>
                                ))
                              ) : (
                                <div>
                                  Susunan petugas sebagaimana tercantum pada lampiran keputusan ini.
                                </div>
                              )}
                            </div>
                          </div>

                          <div>KEDUA</div>
                          <div>:</div>
                          <div className="space-y-1">
                            <div className="text-justify">
                              Petugas Pos Koordinasi, Petugas Pengolah Data, dan Petugas Operasional
                              Lapangan sebagaimana Diktum PERTAMA dilaksanakan mulai tanggal{' '}
                              {effectiveDatesFullText} dengan jadwal pembagian tugas setiap hari
                              sebagai berikut :
                            </div>
                            <div className="pl-2">
                              <div>a. Tugas Siang (Shift I) : Pukul {shift1TimeLabel}</div>
                              <div>b. Tugas Malam (Shift II) : Pukul {shift2TimeLabel}</div>
                            </div>
                          </div>

                          <div>KETIGA</div>
                          <div>:</div>
                          <div className="space-y-1 text-justify">
                            <div>
                              A. Petugas Pos Koordinasi: Melaksanakan pemantauan situasi lalu
                              lintas, mengatur pergerakan personil di lapangan, serta menghimpun
                              data laporan harian penyelenggaraan kegiatan.
                            </div>
                            <div>
                              B. Petugas Pengolah Data: Melaksanakan pengawasan dan menghimpun data
                              laporan harian penyelenggaraan angkutan jalan pada terminal, stasiun,
                              pelabuhan, bandara, dan ruas tol yang ditentukan.
                            </div>
                            <div>
                              C. Petugas Gatur Lalin &amp; Operasional Lapangan: Melaksanakan
                              pengaturan lalu lintas, penjagaan perlintasan sebidang (POS PJL),
                              patroli koridor, dan pengawasan di daerah rawan kemacetan.
                            </div>
                          </div>

                          <div>KEEMPAT</div>
                          <div>:</div>
                          <div className="text-justify">
                            Biaya yang timbul akibat ditetapkannya Keputusan ini, dibebankan kepada
                            Anggaran Pendapatan dan Belanja Daerah (APBD) Provinsi Banten Tahun{' '}
                            {opYear} di Dinas Perhubungan Provinsi Banten;
                          </div>

                          <div>KELIMA</div>
                          <div>:</div>
                          <div className="text-justify">
                            Keputusan ini berlaku sejak tanggal ditetapkan dengan ketentuan apabila
                            dikemudian hari terdapat kekeliruan didalam penetapannya akan diadakan
                            perubahan atau perbaikan sebagaimana mestinya.
                          </div>
                        </div>
                      </div>

                      {/* Signature & Tembusan */}
                      <div className="pt-3 sk-avoid-break" style={{fontSize: '11pt'}}>
                        <div className="flex justify-end">
                          <div className="w-[74mm] space-y-0.5 leading-[1.28]">
                            <div className="grid grid-cols-[105px_12px_1fr]">
                              <span>Ditetapkan di</span>
                              <span>:</span>
                              <span>{tempatSurat || 'Serang'}</span>
                            </div>
                            <div className="grid grid-cols-[105px_12px_1fr] border-b border-black pb-1.5 mb-2">
                              <span>Pada tanggal</span>
                              <span>:</span>
                              <span>{formattedTanggalSurat}</span>
                            </div>
                            <div className="text-center font-bold uppercase leading-[1.22]">
                              {signatoryHeaderLine}
                              <br />
                              PROVINSI BANTEN
                            </div>
                            <div className="h-14" />
                            <div className="text-center leading-[1.22]">
                              <div className="font-bold underline">{signatoryDisplayName}</div>
                              <div>{signatoryRank}</div>
                              <div className="font-bold">NIP. {signatoryNip}</div>
                            </div>
                          </div>
                        </div>

                        <div className="mt-4 space-y-0.5 leading-[1.3]">
                          <div className="font-bold underline">Tembusan Kepada Yth:</div>
                          <ol className="list-decimal pl-5 space-y-0.5">
                            <li>Yth. Gubernur Banten;</li>
                            <li>Yth. Wakil Gubernur Banten;</li>
                            <li>Yth. Sekretaris Daerah Provinsi Banten;</li>
                            <li>Kepala Inspektorat Daerah Provinsi Banten;</li>
                            <li>Kepala BAPPEDA Provinsi Banten;</li>
                            <li>Kepala BPKAD Provinsi Banten.</li>
                          </ol>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* LAMPIRAN I, II, III */}
                  {lampiranSections.length === 0 ? (
                    <div className="border border-black p-6 text-center italic" style={{fontSize: '11pt'}}>
                      Belum ada personel terpilih untuk dicetak pada Lampiran Surat Tugas.
                    </div>
                  ) : (
                    lampiranSections.map((section, secIdx) => {
                      const lampiranRoman = toRomanNumeral(secIdx + 1);
                      const showColNumberRow = section.bucket === 'gatur_lalin';
                      return (
                        <div
                          key={section.bucket}
                          className={
                            includeDiktumSk || secIdx > 0 ? 'sk-page-break space-y-3.5 pt-1' : 'space-y-3.5'
                          }
                          style={{fontSize: '11pt'}}
                        >
                          {/* Header Lampiran */}
                          <div className="leading-[1.25] space-y-0.5 pl-[12mm]">
                            <div>
                              Lampiran {lampiranRoman} Keputusan Kepala Dinas Perhubungan Provinsi
                              Banten
                            </div>
                            <div className="grid grid-cols-[95px_14px_1fr]">
                              <span>Nomor</span>
                              <span>:</span>
                              <span>{nomorSurat}</span>
                            </div>
                            <div className="grid grid-cols-[95px_14px_1fr]">
                              <span>Tanggal</span>
                              <span>:</span>
                              <span>{formattedTanggalSurat}</span>
                            </div>
                          </div>

                          <div className="text-center font-bold uppercase leading-[1.25] pt-1">
                            {section.heading}
                            <br />
                            {operation?.name?.toUpperCase() || 'POSKO LALU LINTAS DISHUB BANTEN'}
                          </div>

                          {/* Lokasi Penugasan Tables */}
                          <div className="space-y-4">
                            {section.locations.map((loc, locIdx) => {
                              const rows = loc.rows;
                              const dateRowSpans = new Array<number>(rows.length).fill(1);
                              const shiftRowSpans = new Array<number>(rows.length).fill(1);

                              for (let i = 0; i < rows.length; ) {
                                let j = i + 1;
                                while (
                                  j < rows.length &&
                                  rows[j].assignedDatesLabel === rows[i].assignedDatesLabel
                                ) {
                                  dateRowSpans[j] = 0;
                                  j++;
                                }
                                dateRowSpans[i] = j - i;
                                i = j;
                              }

                              for (let i = 0; i < rows.length; ) {
                                let j = i + 1;
                                while (
                                  j < rows.length &&
                                  rows[j].shiftDisplayLine1 === rows[i].shiftDisplayLine1 &&
                                  rows[j].shiftDisplayLine2 === rows[i].shiftDisplayLine2
                                ) {
                                  shiftRowSpans[j] = 0;
                                  j++;
                                }
                                shiftRowSpans[i] = j - i;
                                i = j;
                              }

                              return (
                                <div
                                  key={`${section.bucket}-${loc.poskoName}`}
                                  className="space-y-1.5"
                                >
                                  <div className="font-bold">
                                    {toRomanNumeral(locIdx + 1)}.&nbsp;&nbsp;Lokasi Penugasan :{' '}
                                    {loc.poskoName}
                                  </div>
                                  <table
                                    className="w-full border-collapse border border-black"
                                    style={{fontSize: '11pt', lineHeight: 1.2}}
                                  >
                                    <thead>
                                      <tr className="bg-white">
                                        <th className="border border-black px-1.5 py-1.5 text-center w-[6%] font-bold align-middle">
                                          NO.
                                        </th>
                                        <th className="border border-black px-2 py-1.5 text-center w-[34%] font-bold align-middle">
                                          NAMA PETUGAS
                                        </th>
                                        <th className="border border-black px-2 py-1.5 text-center w-[21%] font-bold align-middle">
                                          {section.col3Label}
                                        </th>
                                        <th className="border border-black px-2 py-1.5 text-center w-[19%] font-bold align-middle">
                                          TANGGAL PENUGASAN
                                        </th>
                                        <th className="border border-black px-2 py-1.5 text-center w-[20%] font-bold align-middle">
                                          KET.
                                        </th>
                                      </tr>
                                      {showColNumberRow && (
                                        <tr className="bg-white">
                                          <th className="border border-black px-1.5 py-0.5 text-center font-bold">
                                            1
                                          </th>
                                          <th className="border border-black px-2 py-0.5 text-center font-bold">
                                            2
                                          </th>
                                          <th className="border border-black px-2 py-0.5 text-center font-bold">
                                            3
                                          </th>
                                          <th className="border border-black px-2 py-0.5 text-center font-bold">
                                            4
                                          </th>
                                          <th className="border border-black px-2 py-0.5 text-center font-bold">
                                            5
                                          </th>
                                        </tr>
                                      )}
                                    </thead>
                                    <tbody>
                                      {rows.map((row, rowIdx) => {
                                        const nipLine = formatNipPrefix(row.nip);
                                        const col3Value =
                                          section.bucket === 'pos_koord'
                                            ? row.pangkatGol
                                            : section.bucket === 'pengolah_data'
                                              ? row.institutionLabel
                                              : row.rolesLabel;

                                        return (
                                          <tr key={row.key}>
                                            <td className="border border-black px-1.5 py-1 text-center align-top">
                                              {rowIdx + 1}.
                                            </td>
                                            <td className="border border-black px-2 py-1 align-top">
                                              <div>{row.officerName}</div>
                                              {nipLine && <div>{nipLine}</div>}
                                            </td>
                                            <td className="border border-black px-2 py-1 text-center align-middle">
                                              {col3Value}
                                            </td>
                                            {dateRowSpans[rowIdx] > 0 && (
                                              <td
                                                rowSpan={dateRowSpans[rowIdx]}
                                                className="border border-black px-2 py-1 text-center align-middle"
                                              >
                                                {row.assignedDatesLabel}
                                              </td>
                                            )}
                                            {shiftRowSpans[rowIdx] > 0 && (
                                              <td
                                                rowSpan={shiftRowSpans[rowIdx]}
                                                className="border border-black px-2 py-1 text-center align-middle font-bold"
                                              >
                                                <div>{row.shiftDisplayLine1}</div>
                                                <div>{row.shiftDisplayLine2}</div>
                                              </td>
                                            )}
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                  </table>
                                </div>
                              );
                            })}
                          </div>

                          {/* Signature at end of Lampiran */}
                          <div className="flex justify-end pt-4 sk-avoid-break">
                            <div className="w-[70mm] text-center leading-[1.22]" style={{fontSize: '11pt'}}>
                              <div className="font-bold uppercase">
                                {signatoryHeaderLine}
                                <br />
                                PROVINSI BANTEN
                              </div>
                              <div className="h-14" />
                              <div className="font-bold underline">{signatoryDisplayName}</div>
                              <div>{signatoryRank}</div>
                              <div className="font-bold">NIP. {signatoryNip}</div>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </>
              ) : (
                /* MODE 2: FORMAT SPT RINGKAS (1 TABEL) */
                <div className="space-y-4" style={{fontSize: '11pt', lineHeight: 1.3}}>
                  <KopSuratDishub />

                  <div className="text-center space-y-0.5">
                    <div className="font-bold underline uppercase tracking-wide">
                      SURAT PERINTAH TUGAS
                    </div>
                    <div>Nomor: {nomorSurat}</div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-justify">
                      <span className="font-bold">Dasar:</span> {dasarKegiatan || '-'}
                    </p>
                    <p className="font-bold">MEMERINTAHKAN:</p>
                  </div>

                  <table
                    className="w-full border-collapse border border-black"
                    style={{fontSize: '11pt', lineHeight: 1.2}}
                  >
                    <thead>
                      <tr className="bg-white">
                        <th className="border border-black px-1.5 py-1.5 text-center w-[6%] font-bold">
                          NO.
                        </th>
                        <th className="border border-black px-2 py-1.5 text-center w-[28%] font-bold">
                          NAMA PETUGAS
                        </th>
                        <th className="border border-black px-2 py-1.5 text-center w-[22%] font-bold">
                          JABATAN / INSTANSI
                        </th>
                        <th className="border border-black px-2 py-1.5 text-center w-[20%] font-bold">
                          TUGAS DALAM KEGIATAN
                        </th>
                        <th className="border border-black px-2 py-1.5 text-center w-[24%] font-bold">
                          LOKASI / TANGGAL / SHIFT
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {printableRows.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="border border-black px-3 py-4 text-center italic">
                            Belum ada personel terpilih untuk Surat Tugas ini.
                          </td>
                        </tr>
                      ) : (
                        printableRows.map((row, idx) => {
                          const nipLine = formatNipPrefix(row.nip);
                          return (
                            <tr key={row.key}>
                              <td className="border border-black px-1.5 py-1 text-center align-top">
                                {idx + 1}.
                              </td>
                              <td className="border border-black px-2 py-1 align-top">
                                <div>{row.officerName}</div>
                                {nipLine && <div>{nipLine}</div>}
                              </td>
                              <td className="border border-black px-2 py-1 align-top">
                                {row.jabatanUnit}
                              </td>
                              <td className="border border-black px-2 py-1 align-top text-center">
                                {row.rolesLabel}
                              </td>
                              <td className="border border-black px-2 py-1 align-top">
                                <div className="font-bold">{row.poskoName}</div>
                                <div>{row.assignedDatesLabel}</div>
                                <div className="font-bold">
                                  {row.shiftDisplayLine1} {row.shiftDisplayLine2}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>

                  <p className="text-justify">
                    Demikian Surat Perintah Tugas ini dibuat untuk dilaksanakan dengan penuh tanggung
                    jawab serta melaporkan hasilnya secara berkala melalui Posko Lalu Lintas Dinas
                    Perhubungan Provinsi Banten.
                  </p>

                  {/* Signatory Block */}
                  <div className="flex justify-end pt-4 sk-avoid-break">
                    <div className="w-[74mm] space-y-0.5 leading-[1.25]">
                      <div className="grid grid-cols-[115px_12px_1fr]">
                        <span>Dikeluarkan di</span>
                        <span>:</span>
                        <span>{tempatSurat || 'Serang'}</span>
                      </div>
                      <div className="grid grid-cols-[115px_12px_1fr] border-b border-black pb-1.5 mb-2">
                        <span>Pada tanggal</span>
                        <span>:</span>
                        <span>{formattedTanggalSurat}</span>
                      </div>
                      <div className="text-center font-bold uppercase">
                        {signatoryHeaderLine}
                        <br />
                        PROVINSI BANTEN
                      </div>
                      <div className="h-14" />
                      <div className="text-center">
                        <div className="font-bold underline">{signatoryDisplayName}</div>
                        <div>{signatoryRank}</div>
                        <div className="font-bold">NIP. {signatoryNip}</div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
