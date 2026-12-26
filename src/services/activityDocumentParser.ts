import ExcelJS from 'exceljs';
import mammoth from 'mammoth';
import {
  ACTIVITY_TASK_ROLES,
  type ActivityTaskRole,
  type HolidayType,
  type Posko,
  type PoskoType,
} from '../types/posko';
import {BANTEN_POSKO_PRESETS, type BantenPoskoPreset} from '../lib/bantenPoskoPresets';
import {
  inspectOfficialEmployeeId,
  isFullOfficialIdLength,
  normalizeOfficialIdDigits,
  normalizePersonNameBase,
  type EmploymentIdKind,
} from '../lib/employeeDirectory';
import {
  DEFAULT_ATTENDANCE_RADIUS_METERS,
  FIELD_LIMITS,
  buildDateRangeList,
  generateSafeId,
  normalizeEffectiveDatesList,
  parseFlexibleDateListInput,
  sanitizeText,
} from '../lib/validation';
import {
  DEFAULT_ACTIVITY_SHIFT_1_HOURS,
  DEFAULT_ACTIVITY_SHIFT_2_HOURS,
  type ActivityPosAssignmentDraft,
  type ActivityPosDraft,
  type EmployeeMaster,
} from './employeeSync';

export type ExtractedSourceFormat = 'pdf' | 'xlsx' | 'csv' | 'docx';

export type ExtractedOfficerMatchStatus =
  | 'matched_nip'
  | 'matched_name'
  | 'matched_fuzzy'
  | 'bko_external'
  | 'unmatched';

export type PoskoLocationMatchStatus =
  | 'matched_preset'
  | 'matched_known'
  | 'matched_existing'
  | 'manual_pinned'
  | 'unrecognized';

export interface ExtractedOfficerDraft {
  id: string;
  rawName: string;
  rawNip: string;
  rawRoleText: string;
  rawInstitution: string;
  rawDatesText: string;
  rawShiftText: string;
  employeeId: string | null;
  officerName: string;
  nip: string;
  agency: string;
  isBko: boolean;
  externalInstitution?: string;
  officerRoles: ActivityTaskRole[];
  shiftChoice: 'shift1' | 'shift2' | 'both';
  shiftLabel: string;
  assignedDates: string[];
  jabatan?: string;
  unit?: string;
  officialId?: string;
  notes: string;
  matchStatus: ExtractedOfficerMatchStatus;
  matchNote?: string;
  idKind?: EmploymentIdKind;
  idNeedsValidation?: boolean;
  idValidationNote?: string;
}

export interface ExtractedPosDraft {
  id: string;
  rawLocation: string;
  matchedPresetCode?: string;
  matchedPoskoId?: string;
  locationMatchStatus: PoskoLocationMatchStatus;
  needsCoordinatePin: boolean;
  code: string;
  name: string;
  type: PoskoType;
  corridor: string;
  lat: number;
  lng: number;
  radiusMeters: number;
  targetPersonnel: number;
  commanderName: string;
  commanderEmployeeId?: string;
  assignments: ExtractedOfficerDraft[];
}

export interface ExtractedActivityPreview {
  sourceFileName: string;
  sourceFormat: ExtractedSourceFormat;
  name: string;
  holidayType: HolidayType;
  skNumber: string;
  startDate: string;
  endDate: string;
  effectiveDates: string[];
  shift1Time: string;
  shift2Time: string;
  posList: ExtractedPosDraft[];
  warnings: string[];
  stats: {
    totalPos: number;
    totalOfficers: number;
    matchedInternalCount: number;
    bkoCount: number;
    unmatchedCount: number;
    unrecognizedPosCount: number;
    invalidIdCount: number;
  };
}

export interface PdfTextSpan {
  str: string;
  x: number;
  y: number;
  width: number;
}

export interface PdfRectBox {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface PdfExtractedPage {
  pageNumber: number;
  width: number;
  height: number;
  spans: PdfTextSpan[];
  cellBoxes: PdfRectBox[];
}

export interface RawExtractedAssignmentRow {
  sectionTitle: string;
  locationRaw: string;
  rowNo?: string;
  nameRaw: string;
  nipRaw: string;
  col3Raw: string;
  jabatanRaw?: string;
  instansiRaw?: string;
  datesRaw: string;
  shiftRaw: string;
  notesRaw?: string;
}

interface ExtractedDocMetadata {
  name: string;
  holidayType: HolidayType;
  skNumber: string;
  shift1Time: string;
  shift2Time: string;
  effectiveDates: string[];
}

const KNOWN_EXTRA_BANTEN_LOCATIONS: Array<{
  keywords: string[];
  code: string;
  name: string;
  type: PoskoType;
  corridor: string;
  lat: number;
  lng: number;
}> = [
  {
    keywords: ['asdp', 'ferry merak'],
    code: 'PLB-01',
    name: 'Pelabuhan Penyeberangan Merak',
    type: 'Pelabuhan',
    corridor: 'Pelabuhan Merak, Tamansari, Pulomerak · Kota Cilegon',
    lat: -5.930722,
    lng: 105.99566,
  },
  {
    keywords: ['kantor dinas perhubungan', 'kantor dishub', 'pos koordinasi', 'kp3b'],
    code: 'POS-KP3B',
    name: 'Pos Koordinasi Dishub Banten (KP3B)',
    type: 'Pos Terpadu',
    corridor: 'Kawasan Pusat Pemerintahan Provinsi Banten (KP3B), Curug · Kota Serang',
    lat: -6.17155,
    lng: 106.15852,
  },
  {
    keywords: ['astra infra', 'toll road', 'cikupa astra'],
    code: 'TOL-ASTRA',
    name: 'PT. Astra Infra Toll Road',
    type: 'Toll',
    corridor: 'Koridor Tol Tangerang–Merak · Serang–Tangerang',
    lat: -6.1438,
    lng: 106.2775,
  },
  {
    keywords: ['terminal kadu banen', 'terminal kadubanen'],
    code: 'TRM-06',
    name: 'Terminal Kadubanen',
    type: 'Terminal',
    corridor: 'Jl. Kadubanen, Pandeglang · Kabupaten Pandeglang',
    lat: -6.317452,
    lng: 106.119202,
  },
  {
    keywords: ['exit tol rangkasbitung', 'tol rangkasbitung'],
    code: 'POS-TOL-RKS',
    name: 'Exit Tol Rangkasbitung',
    type: 'Pos Pam',
    corridor: 'Gerbang Tol Rangkasbitung, Kaduagung · Kabupaten Lebak',
    lat: -6.3652,
    lng: 106.2718,
  },
  {
    keywords: ['modernland', 'cikokol'],
    code: 'POS-GKI-TNG',
    name: 'P. Gereja GKI Modernland Cikokol',
    type: 'Pos Pam',
    corridor: 'Jl. Jenderal Sudirman, Cikokol · Kota Tangerang',
    lat: -6.1973,
    lng: 106.6327,
  },
  {
    keywords: ['simpang parung'],
    code: 'POS-PARUNG',
    name: 'P. Simpang Parung',
    type: 'Pos Pam',
    corridor: 'Simpang Parung · Kota Serang',
    lat: -6.1404,
    lng: 106.1536,
  },
];

const REGENCY_FALLBACK_COORDS: Array<{key: string; lat: number; lng: number}> = [
  {key: 'cilegon', lat: -6.0023, lng: 106.0111},
  {key: 'merak', lat: -5.9329, lng: 105.9997},
  {key: 'pandeglang', lat: -6.3088, lng: 106.1069},
  {key: 'lebak', lat: -6.3542, lng: 106.2471},
  {key: 'rangkasbitung', lat: -6.3542, lng: 106.2471},
  {key: 'kota tangerang', lat: -6.1783, lng: 106.6319},
  {key: 'tangerang selatan', lat: -6.2886, lng: 106.7179},
  {key: 'tangerang', lat: -6.2297, lng: 106.5441},
  {key: 'serang', lat: -6.12, lng: 106.1503},
];

function cleanSpaces(text: string): string {
  return text.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
}

function fixPdfSplitTokens(text: string): string {
  return cleanSpaces(text)
    .replace(/\bP\s+ROVINSI\b/gi, 'PROVINSI')
    .replace(/\bK\s+OTA\b/gi, 'KOTA')
    .replace(/\bK\s+ABUPATEN\b/gi, 'KABUPATEN')
    .replace(/\bSimpa\s+ng\b/gi, 'Simpang')
    .replace(/\bLokasi\s+Pe\s+nugasan\b/gi, 'Lokasi Penugasan')
    .replace(/\bM\s+adya\b/gi, 'Madya')
    .replace(/\bMe\s+ng\s+himpun\b/gi, 'Menghimpun')
    .replace(/\b2\s+8\b/g, '28')
    .replace(/\b0\s+8\s*\.\s*00\b/g, '08.00')
    .replace(/\b20\s*\.\s*00\b/g, '20.00');
}

function normalizeLocationToken(raw: string): string {
  return fixPdfSplitTokens(raw)
    .toLowerCase()
    .replace(/^p\.\s+/i, '')
    .replace(/\b(kota|kabupaten|kab\.?|provinsi|banten)\b/gi, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function inferPoskoTypeFromText(rawName: string): PoskoType {
  const low = rawName.toLowerCase();
  if (low.includes('pjl') || low.includes('perlintasan')) return 'POS PJL';
  if (low.includes('terminal')) return 'Terminal';
  if (low.includes('stasiun') || low.includes('kai')) return 'Stasiun';
  if (low.includes('pelabuhan') || low.includes('asdp')) return 'Pelabuhan';
  if (low.includes('bandara')) return 'Bandara';
  if (low.includes('tol') || low.includes('astra infra')) return 'Toll';
  if (low.includes('terpadu') || low.includes('koordinasi')) return 'Pos Terpadu';
  if (low.includes('yan')) return 'Pos Yan';
  return 'Pos Pam';
}

function matchPresetOrLocation(
  rawLocation: string,
  customCounter: number,
  existingPoskos: Posko[] = []
): {
  matchedPreset?: BantenPoskoPreset;
  matchedPoskoId?: string;
  locationMatchStatus: PoskoLocationMatchStatus;
  needsCoordinatePin: boolean;
  code: string;
  name: string;
  type: PoskoType;
  corridor: string;
  lat: number;
  lng: number;
} {
  const cleanedRaw = fixPdfSplitTokens(rawLocation).replace(/\s*,\s*/g, ', ').trim();
  const basePart = cleanedRaw.split(',')[0]?.trim() || cleanedRaw;
  const regencyPart = cleanedRaw.split(',').slice(1).join(', ').trim();
  const normLoc = normalizeLocationToken(cleanedRaw);
  const normBase = normalizeLocationToken(basePart).replace(/\s+/g, '');

  // 1. Check known extra / explicit Banten locations first (e.g. KP3B, ASDP, Astra, etc.)
  const lowRaw = cleanedRaw.toLowerCase();
  const compactLow = lowRaw.replace(/\s+/g, '');
  for (const extra of KNOWN_EXTRA_BANTEN_LOCATIONS) {
    if (
      extra.keywords.some(
        (kw) => lowRaw.includes(kw) || compactLow.includes(kw.replace(/\s+/g, ''))
      )
    ) {
      const linkedPreset = BANTEN_POSKO_PRESETS.find((p) => p.code === extra.code);
      return {
        matchedPreset: linkedPreset,
        locationMatchStatus: linkedPreset ? 'matched_preset' : 'matched_known',
        needsCoordinatePin: false,
        code: extra.code,
        name: extra.name,
        type: extra.type,
        corridor: extra.corridor,
        lat: extra.lat,
        lng: extra.lng,
      };
    }
  }

  // 2. Check presets by normalized base name or compact name
  let bestPreset: BantenPoskoPreset | undefined;
  let bestScore = 0;

  for (const preset of BANTEN_POSKO_PRESETS) {
    const presetBase = normalizeLocationToken(preset.name);
    const presetCompact = presetBase.replace(/\s+/g, '');
    if (!presetBase) continue;

    let score = 0;
    if (normBase === presetCompact || normLoc === presetBase) {
      score = 100;
    } else if (
      normLoc.includes(presetBase) ||
      presetBase.includes(normLoc) ||
      normBase.includes(presetCompact) ||
      presetCompact.includes(normBase)
    ) {
      score = 88;
    } else {
      // Token overlap (exclude generic words like simpang/gereja/pasar unless paired)
      const tokensA = new Set(normLoc.split(' ').filter((t) => t.length >= 3));
      const tokensB = new Set(presetBase.split(' ').filter((t) => t.length >= 3));
      const common = [...tokensA].filter((t) => tokensB.has(t));
      if (common.length >= 2) {
        score = 60 + common.length * 10;
      } else if (
        common.length === 1 &&
        ![
          'simpang',
          'gereja',
          'pasar',
          'terminal',
          'stasiun',
          'exit',
          'tol',
          'pelabuhan',
          'merak',
          'serang',
          'cilegon',
        ].includes(common[0])
      ) {
        score = 72;
      }
    }

    // Disambiguate Gereja Kristen Indonesia vs Gereja Kristen Pasundan vs Gereja Katolik
    if (normLoc.includes('pasundan') && !presetBase.includes('pasundan')) score -= 40;
    if (normLoc.includes('santa maria') && !presetBase.includes('santa maria')) score -= 40;
    if (normLoc.includes('kristus raja') && !presetBase.includes('kristus raja')) score -= 40;
    if (normLoc.includes('modernland') && presetBase.includes('indonesia')) score -= 50;
    if (normLoc.includes('kadubanen') && normLoc.includes('terminal') && preset.type !== 'Terminal') {
      score -= 40;
    }

    if (score > bestScore) {
      bestScore = score;
      bestPreset = preset;
    }
  }

  if (bestPreset && bestScore >= 70) {
    return {
      matchedPreset: bestPreset,
      locationMatchStatus: 'matched_preset',
      needsCoordinatePin: false,
      code: bestPreset.code,
      name: bestPreset.name,
      type: bestPreset.type,
      corridor: bestPreset.corridor,
      lat: bestPreset.lat,
      lng: bestPreset.lng,
    };
  }

  // 3. Check previously saved custom Poskos in Firestore
  let bestExisting: Posko | undefined;
  let bestExistingScore = 0;
  for (const existing of existingPoskos) {
    const existingBase = normalizeLocationToken(existing.name);
    const existingCompact = existingBase.replace(/\s+/g, '');
    const existingCode = existing.code.trim().toLowerCase();
    if (!existingBase) continue;

    let score = 0;
    if (
      normBase === existingCompact ||
      normLoc === existingBase ||
      (existingCode.length >= 4 && lowRaw.includes(existingCode))
    ) {
      score = 100;
    } else if (
      (normLoc.length >= 6 && existingBase.includes(normLoc)) ||
      (existingBase.length >= 6 && normLoc.includes(existingBase)) ||
      (normBase.length >= 6 && existingCompact.includes(normBase)) ||
      (existingCompact.length >= 6 && normBase.includes(existingCompact))
    ) {
      score = 88;
    } else {
      const tokensA = new Set(normLoc.split(' ').filter((t) => t.length >= 3));
      const tokensB = new Set(existingBase.split(' ').filter((t) => t.length >= 3));
      const common = [...tokensA].filter((t) => tokensB.has(t));
      if (common.length >= 2) {
        score = 65 + common.length * 10;
      }
    }

    if (score > bestExistingScore) {
      bestExistingScore = score;
      bestExisting = existing;
    }
  }

  if (bestExisting && bestExistingScore >= 78) {
    return {
      matchedPoskoId: bestExisting.id,
      locationMatchStatus: 'matched_existing',
      needsCoordinatePin: false,
      code: bestExisting.code,
      name: bestExisting.name,
      type: bestExisting.type,
      corridor: bestExisting.corridor,
      lat: bestExisting.lat,
      lng: bestExisting.lng,
    };
  }

  // 4. Unrecognized location -> mark needsCoordinatePin with regional fallback anchor
  let fallbackLat = -6.12;
  let fallbackLng = 106.1503;
  for (const reg of REGENCY_FALLBACK_COORDS) {
    if (lowRaw.includes(reg.key)) {
      fallbackLat = reg.lat;
      fallbackLng = reg.lng;
      break;
    }
  }

  const inferredType = inferPoskoTypeFromText(cleanedRaw);
  const shortCodeSuffix = String(customCounter).padStart(2, '0');
  const codePrefix =
    inferredType === 'POS PJL'
      ? 'PJL'
      : inferredType === 'Terminal'
        ? 'TRM'
        : inferredType === 'Stasiun'
          ? 'STS'
          : inferredType === 'Pelabuhan'
            ? 'PLB'
            : inferredType === 'Toll'
              ? 'TOL'
              : 'POS';

  return {
    locationMatchStatus: 'unrecognized',
    needsCoordinatePin: true,
    code: `${codePrefix}-IMP${shortCodeSuffix}`,
    name: sanitizeText(basePart || cleanedRaw, FIELD_LIMITS.nameMax),
    type: inferredType,
    corridor: sanitizeText(
      regencyPart ? `${basePart} · ${regencyPart}` : cleanedRaw,
      FIELD_LIMITS.corridorMax
    ),
    lat: fallbackLat,
    lng: fallbackLng,
  };
}

function cleanRawPersonName(raw: string): string {
  const cleaned = fixPdfSplitTokens(raw)
    .replace(/^\d+\s*[.)-]?\s*/, '')
    .replace(/^(?:NI\.?\s*P(?:PPK|3K)|NIPPPK|NIP|NRP)\b.*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (isPlaceholderName(cleaned)) return '';
  return cleaned;
}

function isPlaceholderName(raw: string): boolean {
  const s = cleanSpaces(raw).toLowerCase();
  if (!s) return true;
  if (/^[-_.–—=*]+$/.test(s)) return true;
  if (/^(nihil|kosong|belum\s+terisi|tidak\s+ada|n\/a)$/i.test(s)) return true;
  return false;
}

function extractNipDigits(raw: string): string {
  return normalizeOfficialIdDigits(fixPdfSplitTokens(raw));
}

function extractInlineOfficialIdFromText(raw: string): string {
  const fixed = fixPdfSplitTokens(raw);
  if (!fixed) return '';
  const labeled = fixed.match(
    /(?:NI\.?\s*P(?:PPK|3K)|NIPPPK|NIP|NRP)\s*[.:/-]?\s*[\d.\s'"]{6,30}/i
  );
  if (labeled) return labeled[0].trim();
  const bare18 = fixed.match(
    /\b(?:19|20)\d{6}[\s.]*(?:19|20)\d{4}[\s.]*[12][\s.]*\d{3}\b/
  );
  if (bare18) return bare18[0].trim();
  return '';
}

function isInternalDishubAgencyText(rawText: string): boolean {
  const low = fixPdfSplitTokens(rawText).toLowerCase();
  if (!low) return false;
  // External county/city dishub like "Dishub Kabupaten Pandeglang" is BKO!
  if (
    low.includes('kabupaten') ||
    low.includes('kab.') ||
    (low.includes('kota ') && !low.includes('provinsi banten'))
  ) {
    return false;
  }
  return (
    low.includes('dishub provinsi banten') ||
    low.includes('dinas perhubungan provinsi banten') ||
    low === 'dishub banten' ||
    low === 'dishub'
  );
}

function looksLikeExternalAgency(col3Raw: string): boolean {
  const clean = fixPdfSplitTokens(col3Raw);
  const low = clean.toLowerCase();
  if (!low) return false;
  if (isInternalDishubAgencyText(clean)) return false;

  // Rank / internal duty terms are NOT external agencies
  const internalSignals = [
    'pembina',
    'penata',
    'pengatur',
    'juru',
    'pengadministrasi',
    'pengolah data',
    'gatur lalin',
    'petugas pendukung',
    'koordinator',
    'patroli',
    'pengawasan',
    'driver',
    'pjl',
    '(iv/',
    '(iii/',
    '(ii/',
    '(i/',
  ];
  if (internalSignals.some((sig) => low.includes(sig))) {
    return false;
  }

  return (
    low.includes('pt.') ||
    low.includes('pt ') ||
    low.includes('asdp') ||
    low.includes('indonesia ferry') ||
    low.includes('astra') ||
    low.includes('toll road') ||
    low.includes('kereta api') ||
    low.includes('kai') ||
    low.includes('terminal tipe') ||
    low.includes('dishub kab') ||
    low.includes('dishub kota') ||
    low.includes('dinas perhubungan kab') ||
    low.includes('dinas perhubungan kota') ||
    low.includes('kabupaten pandeglang') ||
    low.includes('kabupaten lebak') ||
    low.includes('kotatangerang') ||
    low.includes('kota tangerang') ||
    low.includes('kota serang') ||
    low.includes('kota cilegon') ||
    low.includes('polri') ||
    low.includes('polres') ||
    low.includes('polda') ||
    low.includes('polsek') ||
    low.includes('tni') ||
    low.includes('kodim') ||
    low.includes('korem') ||
    low.includes('koramil') ||
    low.includes('dinkes') ||
    low.includes('jasa raharja') ||
    low.includes('satpol') ||
    low.includes('bpbd') ||
    low.includes('basarnas') ||
    low.includes('bko') ||
    low.includes('persero') ||
    low.includes('bptd')
  );
}

function matchEmployeeFromMaster(
  _rawName: string,
  rawNip: string,
  rawInstitution: string,
  employees: EmployeeMaster[]
): {
  matchStatus: ExtractedOfficerMatchStatus;
  employee: EmployeeMaster | null;
  isBko: boolean;
  externalInstitution?: string;
  matchNote?: string;
  idKind: EmploymentIdKind;
  idNeedsValidation: boolean;
  idValidationNote?: string;
} {
  const cleanInst = sanitizeText(fixPdfSplitTokens(rawInstitution), FIELD_LIMITS.institutionMax);
  const docIdMeta = inspectOfficialEmployeeId(fixPdfSplitTokens(rawNip));
  const nipDigits = docIdMeta.normalizedId;

  // 1. Fokus utama Generate: pencocokan HANYA berdasarkan NIP / NI PPPK (18 digit) terhadap database pegawai.
  // Tidak mencocokkan berdasarkan nama atau jabatan.
  if (isFullOfficialIdLength(nipDigits)) {
    const byNip = employees.find(
      (e) => e.isActive !== false && normalizeOfficialIdDigits(e.nipOrNiPppk) === nipDigits
    );
    if (byNip) {
      const empIdMeta = inspectOfficialEmployeeId(byNip.nipOrNiPppk);
      return {
        matchStatus: 'matched_nip',
        employee: byNip,
        isBko: false,
        matchNote: `Cocok via ${docIdMeta.idKind === 'PPPK' || empIdMeta.idKind === 'PPPK' ? 'NI PPPK' : 'NIP'} (${docIdMeta.digitLength} digit)`,
        idKind: empIdMeta.idKind === 'PPPK' ? 'PPPK' : docIdMeta.idKind,
        idNeedsValidation: docIdMeta.needsValidation,
        idValidationNote: docIdMeta.validationNote,
      };
    }
  }

  // 2. Jika nomor NIP / NI PPPK tidak ada di dokumen atau tidak terdaftar di database pegawai -> Pegawai BKO.
  const isExternalInst = looksLikeExternalAgency(cleanInst);
  const externalInstitution =
    cleanInst && !isInternalDishubAgencyText(cleanInst)
      ? cleanInst
      : 'BKO (Non-Database NIP / NI PPPK)';

  // Short NRP (<= 10 digits) from explicitly external agency (Polri/TNI) is normal BKO ID, not a truncated NIP.
  const isTruncatedNip =
    docIdMeta.needsValidation && !(isExternalInst && docIdMeta.digitLength <= 10);

  let matchNote = 'Tidak memiliki NIP / NI PPPK — otomatis Pegawai BKO';
  if (nipDigits.length > 0 && docIdMeta.digitLength < 18) {
    matchNote = isTruncatedNip
      ? `NIP / NI PPPK < 18 digit (${docIdMeta.digitLength} digit) dan tidak ada di database — ditandai BKO (perlu validasi ID)`
      : `Personel instansi eksternal (${externalInstitution}) — Pegawai BKO`;
  } else if (nipDigits.length >= 18) {
    matchNote = isExternalInst
      ? `Personel instansi eksternal (${externalInstitution}) — Pegawai BKO`
      : 'NIP / NI PPPK tidak terdaftar di database pegawai — otomatis Pegawai BKO';
  }

  return {
    matchStatus: 'bko_external',
    employee: null,
    isBko: true,
    externalInstitution,
    matchNote,
    idKind: docIdMeta.digitLength > 0 ? docIdMeta.idKind : 'NON_ASN',
    idNeedsValidation: isTruncatedNip,
    idValidationNote: isTruncatedNip
      ? docIdMeta.validationNote ||
        `Perlu validasi: ID di dokumen ${docIdMeta.digitLength} digit (< 18 digit / terpotong)`
      : undefined,
  };
}

function inferOfficerRoles(
  sectionTitle: string,
  col3Raw: string,
  isBko: boolean,
  explicitRoleRaw?: string
): ActivityTaskRole[] {
  if (isBko) return ['Petugas BKO'];

  const combined = `${explicitRoleRaw || ''} ${col3Raw} ${sectionTitle}`.toLowerCase();
  const matched: ActivityTaskRole[] = [];

  if (combined.includes('pengolah data') || combined.includes('pendataan')) {
    matched.push('Pengolah Data');
  }
  if (combined.includes('pjl') || combined.includes('perlintasan')) {
    matched.push('Petugas PJL');
  }
  if (combined.includes('patroli')) {
    matched.push('Petugas Patroli');
  }
  if (combined.includes('pengawasan') || combined.includes('wasdal')) {
    matched.push('Petugas Pengawasan');
  }
  if (combined.includes('driver') || combined.includes('pengemudi')) {
    matched.push('Driver Kendaraan');
  }
  if (
    combined.includes('koordinator pos') ||
    combined.includes('pos koordinasi') ||
    combined.includes('posko koordinasi') ||
    combined.includes('pembina')
  ) {
    matched.push('Koordinator Pos');
  }
  if (combined.includes('gatur') || combined.includes('pengatur lalu lintas')) {
    matched.push('Petugas Gatur Lalin');
  }

  // Exact match check for standard roles
  for (const role of ACTIVITY_TASK_ROLES) {
    if (combined.includes(role.toLowerCase()) && !matched.includes(role)) {
      matched.push(role);
    }
  }

  if (matched.length > 0) return matched;

  const secLow = sectionTitle.toLowerCase();
  if (secLow.includes('pengolah data')) return ['Pengolah Data'];
  if (secLow.includes('koordinasi')) return ['Koordinator Pos'];
  return ['Petugas Gatur Lalin'];
}

function inferShiftChoice(
  rawShift: string,
  shift1Hours: string,
  shift2Hours: string
): {shiftChoice: 'shift1' | 'shift2' | 'both'; shiftLabel: string} {
  const low = fixPdfSplitTokens(rawShift).toLowerCase();
  const hasS1 =
    low.includes('shift i') && !low.includes('shift ii')
      ? true
      : low.includes('shift 1') || low.includes('08.00 - 20') || low.includes('08:00');
  const hasS2 =
    low.includes('shift ii') ||
    low.includes('shift 2') ||
    low.includes('20.00 - 08') ||
    low.includes('20:00');

  if ((low.includes('keduanya') || (hasS1 && hasS2)) && !low.includes('shift i (')) {
    return {shiftChoice: 'both', shiftLabel: 'Keduanya (Shift I & II)'};
  }
  if (hasS2) {
    return {shiftChoice: 'shift2', shiftLabel: `Shift II (${shift2Hours})`};
  }
  return {shiftChoice: 'shift1', shiftLabel: `Shift I (${shift1Hours})`};
}

function inferHolidayType(titleText: string): HolidayType {
  const low = titleText.toLowerCase();
  if (low.includes('natal') || low.includes('nataru') || low.includes('tahun baru')) {
    return 'Natal & Tahun Baru';
  }
  if (low.includes('lebaran') || low.includes('angleb') || low.includes('idul fitri') || low.includes('mudik')) {
    return 'Angkutan Lebaran (Angleb)';
  }
  if (low.includes('arus balik')) return 'Arus Balik';
  if (low.includes('gatur') && low.includes('harian')) return 'Gatur Lalin Harian';
  if (low.includes('khusus')) return 'Operasi Khusus';
  if (low.includes('libur')) return 'Libur Nasional';
  return 'Operasi Khusus';
}

function extractSkMetadataFromText(fullText: string, fallbackTitle: string): ExtractedDocMetadata {
  const normalized = fixPdfSplitTokens(fullText);

  // Activity name: look after TENTANG ... up to DI WILAYAH / KEPALA DINAS / newline
  let opName = '';
  const tentangMatch = normalized.match(
    /TENTANG\s+([A-Z0-9\s.,/&()-]{6,140}?)(?:\s+KEPALA DINAS|\s+Menimbang|\s+MEMUTUSKAN|$)/i
  );
  if (tentangMatch) {
    opName = cleanSpaces(tentangMatch[1])
      .replace(/^PETUGAS\s+/i, '')
      .replace(/^SUSUNAN\s+/i, '');
    if (opName && !/posko|operasi|gatur|angkutan/i.test(opName)) {
      opName = `Posko ${opName}`;
    }
  }
  if (!opName || opName.length < 5) {
    const poskoHeading = normalized.match(
      /POSKO\s+(?:ANGKUTAN\s+)?[A-Z0-9\s&/-]{4,90}20\d{2}/i
    );
    if (poskoHeading) {
      opName = cleanSpaces(poskoHeading[0]);
    }
  }
  if (!opName || opName.length < 4) {
    opName = fallbackTitle.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  }

  // SK Number: check top header block ("SURAT KEPUTUSAN ... NOMOR : ... TENTANG") or Lampiran ("Nomor : ...")
  let skNumber = '';
  const headerSlice = normalized.slice(0, 2200);
  const topSkMatch = headerSlice.match(
    /SURAT\s+KEPUTUSAN[\s\S]{0,120}?NOMOR\s*:\s*([0-9A-Za-z./-]{3,60}?)\s+TENTANG/i
  );
  if (topSkMatch) {
    const candidate = cleanSpaces(topSkMatch[1]);
    if (/\d/.test(candidate)) skNumber = candidate;
  }
  if (!skNumber) {
    const lampSkMatch = normalized.match(
      /Lampiran[\s\S]{0,120}?Nomor\s*:\s*([0-9A-Za-z./-\s]{5,60}?)\s+Tanggal/i
    );
    if (lampSkMatch) {
      const candidate = cleanSpaces(lampSkMatch[1]).replace(/\s+/g, '');
      if (/\d/.test(candidate) && candidate.length >= 6) {
        skNumber = candidate;
      }
    }
  }

  // Shift times
  let shift1Time = DEFAULT_ACTIVITY_SHIFT_1_HOURS;
  let shift2Time = DEFAULT_ACTIVITY_SHIFT_2_HOURS;
  const s1Match = normalized.match(
    /(?:Shift\s*I|Tugas\s*Siang)[^0-9]{0,25}(?:Pukul\s*)?(\d{1,2}[.:]\d{2})\s*(?:WIB\s*)?(?:s\/d|-|–)\s*(\d{1,2}[.:]\d{2}\s*(?:WIB)?)/i
  );
  if (s1Match) {
    shift1Time = `${s1Match[1].replace(':', '.')} - ${s1Match[2].replace(':', '.')}${s1Match[2].toUpperCase().includes('WIB') ? '' : ' WIB'}`.trim();
  }
  const s2Match = normalized.match(
    /(?:Shift\s*II|Tugas\s*Malam)[^0-9]{0,25}(?:Pukul\s*)?(\d{1,2}[.:]\d{2})\s*(?:WIB\s*)?(?:s\/d|-|–)\s*(\d{1,2}[.:]\d{2}\s*(?:WIB)?)/i
  );
  if (s2Match) {
    shift2Time = `${s2Match[1].replace(':', '.')} - ${s2Match[2].replace(':', '.')}${s2Match[2].toUpperCase().includes('WIB') ? '' : ' WIB'}`.trim();
  }

  // Effective dates from Diktum KEDUA or document header (supports ranges "24 s.d 27 Desember 2026" & cross-month Nataru)
  let effectiveDates: string[] = [];
  const monthPat =
    '(?:Januari|Februari|Pebruari|Maret|April|Mei|Juni|Juli|Agustus|September|Oktober|November|Nopember|Desember|Jan|Feb|Peb|Mar|Apr|Mei|Jun|Jul|Ags|Agu|Sep|Sept|Okt|Nov|Nop|Des|Dec)';
  const diktumMatch = normalized.match(
    new RegExp(
      `(?:mulai\\s+tanggal|dilaksanakan\\s+(?:pada\\s+)?tanggal|tanggal\\s+efektif|periode)\\s*:?\\s*([0-9,\\s./-]+(?:(?:s\\.?d\\.?|s\\/d|sampai|dan)\\s*[0-9,\\s./-]+)*${monthPat}(?:\\s+20\\d{2})?(?:\\s*(?:s\\.?d\\.?|s\\/d|sampai|dan|;)\\s*[0-9,\\s./-]+${monthPat}(?:\\s+20\\d{2})?)*)`,
      'i'
    )
  );
  if (diktumMatch) {
    effectiveDates = parseFlexibleDateListInput(diktumMatch[1]);
  }
  if (effectiveDates.length === 0) {
    const rangePat = new RegExp(
      `\\b(\\d{1,2}(?:\\s+${monthPat}(?:\\s+20\\d{2})?)?\\s*(?:s\\.?d\\.?|s\\/d|sampai|-)\\s*\\d{1,2}\\s+${monthPat}\\s+20\\d{2}|\\d{1,2}(?:\\s*[,;]\\s*\\d{1,2})+\\s+${monthPat}\\s+20\\d{2}(?:\\s*(?:dan|;)\\s*\\d{1,2}(?:\\s*[,;]\\s*\\d{1,2})*\\s+${monthPat}\\s+20\\d{2})?)\\b`,
      'gi'
    );
    for (const m of normalized.matchAll(rangePat)) {
      const parsed = parseFlexibleDateListInput(m[1]);
      if (parsed.length > effectiveDates.length) {
        effectiveDates = parsed;
      }
    }
  }

  return {
    name: sanitizeText(opName, FIELD_LIMITS.opNameMax),
    holidayType: inferHolidayType(opName),
    skNumber: sanitizeText(skNumber, FIELD_LIMITS.skNumberMax),
    shift1Time: sanitizeText(shift1Time, 50),
    shift2Time: sanitizeText(shift2Time, 50),
    effectiveDates,
  };
}

// ---------- PDF Spatial Table & Row Extractor ----------

interface PdfLine {
  y: number;
  spans: PdfTextSpan[];
  text: string;
}

function groupPdfSpansIntoLines(spans: PdfTextSpan[], yTolerance = 4.2): PdfLine[] {
  const sorted = [...spans]
    .filter((s) => s.str.trim().length > 0)
    .sort((a, b) => b.y - a.y || a.x - b.x);

  const lines: Array<{ySum: number; count: number; spans: PdfTextSpan[]}> = [];
  for (const sp of sorted) {
    const last = lines.find((l) => Math.abs(l.ySum / l.count - sp.y) <= yTolerance);
    if (last) {
      last.spans.push(sp);
      last.ySum += sp.y;
      last.count += 1;
    } else {
      lines.push({ySum: sp.y, count: 1, spans: [sp]});
    }
  }

  return lines
    .map((l) => {
      const rowSpans = [...l.spans].sort((a, b) => a.x - b.x);
      let text = '';
      for (let i = 0; i < rowSpans.length; i++) {
        const cur = rowSpans[i];
        if (i === 0) {
          text += cur.str;
        } else {
          const prev = rowSpans[i - 1];
          const gap = cur.x - (prev.x + prev.width);
          text += gap <= 2.2 ? cur.str : ` ${cur.str}`;
        }
      }
      return {
        y: l.ySum / l.count,
        spans: rowSpans,
        text: fixPdfSplitTokens(text),
      };
    })
    .sort((a, b) => b.y - a.y);
}

function joinColumnSpans(spans: PdfTextSpan[]): string {
  if (spans.length === 0) return '';
  const sorted = [...spans].sort((a, b) => a.x - b.x);
  let out = '';
  for (let i = 0; i < sorted.length; i++) {
    const cur = sorted[i];
    if (i === 0) {
      out += cur.str;
    } else {
      const prev = sorted[i - 1];
      const gap = cur.x - (prev.x + prev.width);
      out += gap <= 2.2 ? cur.str : ` ${cur.str}`;
    }
  }
  return fixPdfSplitTokens(out);
}

type PdfColumnKey =
  | 'no'
  | 'name'
  | 'nip'
  | 'jabatan'
  | 'instansi'
  | 'date'
  | 'ket'
  | 'notes';

interface PdfColumnInterval {
  key: PdfColumnKey;
  x1: number;
  x2: number;
}

interface PdfColumnLayout {
  headerMaxY?: number;
  headerMinY?: number;
  columns: PdfColumnInterval[];
}

function classifyPdfHeaderText(text: string): PdfColumnKey | null {
  const low = fixPdfSplitTokens(text).toLowerCase();
  if (!low || /\d{4,}/.test(low)) return null;
  if (/^\bno\.?$/i.test(low) || /\bno\.?\s*urut\b/i.test(low)) return 'no';
  if (/\bnama\b/i.test(low)) return 'name';
  if (/\b(ni\.?\s*p(?:ppk|3k)|nipppk|nip|nrp|no\.?\s*pegawai)\b/i.test(low)) return 'nip';
  if (/\b(instansi|dinas|unsur|asal)\b/i.test(low)) return 'instansi';
  if (/\b(jabatan|peran|dalam\s+tugas|pangkat|tugas)\b/i.test(low) && !/tanggal/i.test(low)) {
    return 'jabatan';
  }
  if (/\b(tanggal|penugasan|jadwal|periode)\b/i.test(low)) return 'date';
  if (/\b(ket\.?|keterangan|shift)\b/i.test(low)) return 'ket';
  if (/\b(catatan|notes)\b/i.test(low)) return 'notes';
  return null;
}

function isSkTableHeaderLine(text: string): boolean {
  const low = text.toLowerCase();
  if (/\d{4,}/.test(low) || /^\d{1,3}\.?\s+/.test(low)) return false;
  const hasCore =
    low.includes('nama petugas') ||
    low.includes('nama pegawai') ||
    /\bnama\b/.test(low) ||
    /\b(ni\.?\s*p(?:ppk|3k)|nipppk|nip)\b/.test(low);
  const hasOther =
    low.includes('jabatan') ||
    low.includes('instansi') ||
    low.includes('dinas') ||
    low.includes('tanggal') ||
    low.includes('penugasan') ||
    /\bket\.?\b/.test(low) ||
    low.includes('shift');
  return hasCore && hasOther;
}

function getDefaultPdfColumnLayout(pageWidth: number): PdfColumnLayout {
  const w = pageWidth || 612;
  return {
    columns: [
      {key: 'no', x1: 0, x2: 66},
      {key: 'name', x1: 66, x2: 244},
      {key: 'instansi', x1: 244, x2: Math.min(344, w * 0.58)},
      {key: 'date', x1: Math.min(344, w * 0.58), x2: 472},
      {key: 'ket', x1: 472, x2: w + 100},
    ],
  };
}

function detectColumnLayoutFromLines(
  lines: PdfLine[],
  cellBoxes: PdfRectBox[],
  pageWidth: number,
  fallback: PdfColumnLayout
): PdfColumnLayout {
  const w = pageWidth || 612;

  for (const line of lines) {
    if (!isSkTableHeaderLine(line.text)) continue;

    // Collect multi-line header lines within [-24, +14] vertically of the anchor header line
    const headerClusterLines = lines.filter(
      (l) =>
        l.y >= line.y - 24 &&
        l.y <= line.y + 14 &&
        !/^\d+(\s+\d+){2,}$/.test(l.text.trim()) &&
        !/lokasi\s+penugasan/i.test(l.text)
    );
    const headerMinY = Math.min(...headerClusterLines.map((l) => l.y));
    const headerMaxY = Math.max(...headerClusterLines.map((l) => l.y));
    const allHeaderSpans = headerClusterLines.flatMap((l) => l.spans);

    // 1. Prefer exact header boxes from PDF operator list if they carry classified headers
    const rawHeaderBoxes = cellBoxes
      .filter(
        (b) =>
          line.y >= b.y1 - 14 &&
          line.y <= b.y2 + 14 &&
          b.x2 - b.x1 >= 18 &&
          b.x2 - b.x1 <= 280
      )
      .sort((a, b) => a.x1 - b.x1);

    const dedupBoxes: PdfRectBox[] = [];
    for (const box of rawHeaderBoxes) {
      const last = dedupBoxes[dedupBoxes.length - 1];
      if (!last || Math.abs(last.x1 - box.x1) > 10) {
        dedupBoxes.push(box);
      }
    }

    if (dedupBoxes.length >= 4) {
      const boxMapped: PdfColumnInterval[] = [];
      for (const box of dedupBoxes) {
        const insideSpans = allHeaderSpans.filter((sp) => {
          const cx = sp.x + (sp.width || 8) / 2;
          return cx >= box.x1 - 4 && cx <= box.x2 + 4;
        });
        const label = joinColumnSpans(insideSpans);
        const key = classifyPdfHeaderText(label);
        if (key) {
          boxMapped.push({key, x1: box.x1 - 2, x2: box.x2 + 2});
        }
      }
      if (boxMapped.length >= 4 && boxMapped.some((c) => c.key === 'name')) {
        boxMapped.sort((a, b) => a.x1 - b.x1);
        boxMapped[0].x1 = 0;
        boxMapped[boxMapped.length - 1].x2 = w + 100;
        for (let i = 0; i < boxMapped.length - 1; i++) {
          const mid = (boxMapped[i].x2 + boxMapped[i + 1].x1) / 2;
          boxMapped[i].x2 = mid;
          boxMapped[i + 1].x1 = mid;
        }
        return {headerMinY, headerMaxY, columns: boxMapped};
      }
    }

    // 2. Fallback: cluster header spans by horizontal X overlap across the multi-line header band
    interface HeaderCluster {
      x1: number;
      x2: number;
      spans: PdfTextSpan[];
    }
    const clusters: HeaderCluster[] = [];
    const sortedSpans = [...allHeaderSpans].sort((a, b) => a.x - b.x);
    for (const sp of sortedSpans) {
      const sx1 = sp.x;
      const sx2 = sp.x + Math.max(sp.width || 12, 12);
      const match = clusters.find(
        (c) => Math.min(c.x2, sx2) - Math.max(c.x1, sx1) > -10 && Math.abs((c.x1 + c.x2) / 2 - (sx1 + sx2) / 2) <= 45
      );
      if (match) {
        match.x1 = Math.min(match.x1, sx1);
        match.x2 = Math.max(match.x2, sx2);
        match.spans.push(sp);
      } else {
        clusters.push({x1: sx1, x2: sx2, spans: [sp]});
      }
    }

    const mappedCols: Array<{key: PdfColumnKey; centerX: number; x1: number; x2: number}> = [];
    for (const cl of clusters) {
      const text = joinColumnSpans(cl.spans);
      const key = classifyPdfHeaderText(text);
      if (key && !mappedCols.some((m) => m.key === key)) {
        mappedCols.push({
          key,
          centerX: (cl.x1 + cl.x2) / 2,
          x1: cl.x1,
          x2: cl.x2,
        });
      }
    }

    if (mappedCols.length >= 3 && mappedCols.some((c) => c.key === 'name' || c.key === 'nip')) {
      mappedCols.sort((a, b) => a.centerX - b.centerX);
      const intervals: PdfColumnInterval[] = mappedCols.map((col, idx) => {
        const prev = mappedCols[idx - 1];
        const next = mappedCols[idx + 1];
        const x1 = prev
          ? prev.x2 <= col.x1
            ? (prev.x2 + col.x1) / 2
            : (prev.centerX + col.centerX) / 2
          : 0;
        const x2 = next
          ? col.x2 <= next.x1
            ? (col.x2 + next.x1) / 2
            : (col.centerX + next.centerX) / 2
          : w + 100;
        return {key: col.key, x1, x2};
      });
      return {headerMinY, headerMaxY, columns: intervals};
    }
  }

  return fallback;
}

function getSpansForColumnKey(
  spans: PdfTextSpan[],
  layout: PdfColumnLayout,
  key: PdfColumnKey
): PdfTextSpan[] {
  const interval = layout.columns.find((c) => c.key === key);
  if (!interval) return [];
  return spans.filter((s) => s.x >= interval.x1 && s.x < interval.x2);
}

interface VerticalAnnotation {
  y: number;
  text: string;
  box?: PdfRectBox;
}

function resolveAnnotationForY(
  rowY: number,
  annotations: VerticalAnnotation[]
): VerticalAnnotation | null {
  if (annotations.length === 0) return null;
  // 1. Exact box containment (pixel-accurate merged cell rowspan!)
  const contained = annotations.filter(
    (ann) => ann.box && rowY >= ann.box.y1 - 4 && rowY <= ann.box.y2 + 4
  );
  if (contained.length > 0) {
    return contained[0];
  }
  // 2. Same-row horizontal match (within ~10pt vertically)
  let sameRowBest: VerticalAnnotation | null = null;
  let sameRowDist = 11;
  for (const ann of annotations) {
    const dist = Math.abs(rowY - ann.y);
    if (dist < sameRowDist) {
      sameRowDist = dist;
      sameRowBest = ann;
    }
  }
  if (sameRowBest) return sameRowBest;

  // 3. Downward propagation ONLY for borderless tables (PDF Y increases upward, so ann.y > rowY is above!)
  let aboveBest: VerticalAnnotation | null = null;
  let aboveDist = Infinity;
  for (const ann of annotations) {
    if (ann.y > rowY) {
      const dist = ann.y - rowY;
      if (dist < aboveDist) {
        aboveDist = dist;
        aboveBest = ann;
      }
    }
  }
  return aboveBest;
}

function isSkBoilerplateLine(lineText: string): boolean {
  const low = lineText.toLowerCase();
  return (
    isSkTableHeaderLine(lineText) ||
    low.includes('jabatan dalam') ||
    low.includes('dalam tugas') ||
    low.includes('instansi /') ||
    low.includes('instansi/') ||
    low.includes('pangkat/gol') ||
    low.includes('lokasi penugasan') ||
    low.includes('kepala dinas perhubungan') ||
    low.includes('provinsi banten') ||
    low.includes('tri nurtopo') ||
    low.includes('pembina utama madya') ||
    /^t\s*u\s*g\s*a\s*s$/i.test(low) ||
    /^dinas$/i.test(low) ||
    /^penugasan$/i.test(low) ||
    /^[1-9](\s+[1-9]){2,}$/.test(lineText.trim()) ||
    /^lampiran\s/i.test(low) ||
    /^nomor\s*:/i.test(low) ||
    /^tanggal\s*:/i.test(low)
  );
}

export function extractRawRowsFromPdfPages(pages: PdfExtractedPage[]): {
  fullText: string;
  rows: RawExtractedAssignmentRow[];
} {
  const fullTextParts: string[] = [];
  const extractedRows: RawExtractedAssignmentRow[] = [];

  let currentSectionTitle = 'Petugas Operasional';
  let currentLocationRaw = '';
  let lastActiveShift = '';
  let lastActiveDates = '';
  let lastEmittedRow: RawExtractedAssignmentRow | null = null;
  let colLayout: PdfColumnLayout = getDefaultPdfColumnLayout(612);

  for (const page of pages) {
    const lines = groupPdfSpansIntoLines(page.spans);
    const pageText = lines.map((l) => l.text).join('\n');
    fullTextParts.push(pageText);

    // Skip SK narrative pages (Menimbang / Mengingat / MEMUTUSKAN) that have no officer tables
    const isSkHeaderNarrative =
      /MENIMBANG\b|MENGINGAT\b|MEMUTUSKAN\b|Ditetapkan di/i.test(pageText) &&
      !/Lokasi Penugasan|NAMA PETUGAS|SUSUNAN PETUGAS/i.test(pageText);
    if (isSkHeaderNarrative) continue;

    colLayout = detectColumnLayoutFromLines(
      lines,
      page.cellBoxes,
      page.width || 612,
      colLayout
    );

    const sectionMarkers: Array<{y: number; kind: 'section' | 'location'; value: string}> = [];

    for (const line of lines) {
      const txt = line.text;
      if (
        /PETUGAS POS KOORDINASI|PETUGAS PENDUKUNG PENGOLAH DATA|PETUGAS PENDUKUNG GATUR LALIN|DAFTAR PETUGAS/i.test(
          txt
        )
      ) {
        sectionMarkers.push({y: line.y, kind: 'section', value: txt});
      }
      const locMatch = txt.match(
        /^(?:[IVXLCDM]+\.\s*)?Lokasi\s+Penugasan\s*:\s*(.+)$/i
      );
      if (locMatch) {
        const cleanedLoc = locMatch[1].replace(/\s*,\s*/g, ', ').trim();
        sectionMarkers.push({y: line.y, kind: 'location', value: cleanedLoc});
      } else if (/Kantor Dinas Perhubungan Provinsi Banten/i.test(txt) && !/KEPALA/i.test(txt)) {
        sectionMarkers.push({
          y: line.y,
          kind: 'location',
          value: 'Kantor Dinas Perhubungan Provinsi Banten',
        });
      }
    }

    const segments: Array<{
      yTop: number;
      yBottom: number;
      sectionTitle: string;
      locationRaw: string;
      isCarryOver: boolean;
      lines: PdfLine[];
    }> = [];

    sectionMarkers.sort((a, b) => b.y - a.y);

    const locMarkers = sectionMarkers.filter((m) => m.kind === 'location');
    if (locMarkers.length === 0) {
      for (const sm of sectionMarkers.filter((m) => m.kind === 'section')) {
        currentSectionTitle = sm.value;
      }
      if (currentLocationRaw) {
        segments.push({
          yTop: (page.height || 1000) + 10,
          yBottom: -10,
          sectionTitle: currentSectionTitle,
          locationRaw: currentLocationRaw,
          isCarryOver: true,
          lines,
        });
      }
    } else {
      const firstLocY = locMarkers[0].y;
      const preLines = lines.filter((l) => l.y > firstLocY + 2);
      if (currentLocationRaw && preLines.length > 0) {
        segments.push({
          yTop: (page.height || 1000) + 10,
          yBottom: firstLocY,
          sectionTitle: currentSectionTitle,
          locationRaw: currentLocationRaw,
          isCarryOver: true,
          lines: preLines,
        });
      }

      for (let idx = 0; idx < locMarkers.length; idx++) {
        const marker = locMarkers[idx];
        const nextMarkerY = idx + 1 < locMarkers.length ? locMarkers[idx + 1].y : -10;
        const matchingSec = sectionMarkers
          .filter((m) => m.kind === 'section' && m.y >= marker.y)
          .pop();
        if (matchingSec) {
          currentSectionTitle = matchingSec.value;
        }
        currentLocationRaw = marker.value;
        const segLines = lines.filter((l) => l.y < marker.y && l.y > nextMarkerY);
        segments.push({
          yTop: marker.y,
          yBottom: nextMarkerY,
          sectionTitle: currentSectionTitle,
          locationRaw: currentLocationRaw,
          isCarryOver: false,
          lines: segLines,
        });
      }
    }

    for (const seg of segments) {
      if (!seg.isCarryOver) {
        // New location block starts fresh shift/date propagation & ends previous row wrap
        lastActiveDates = '';
        lastActiveShift = '';
        lastEmittedRow = null;
      }

      colLayout = detectColumnLayoutFromLines(
        seg.lines,
        page.cellBoxes,
        page.width || 612,
        colLayout
      );

      const getInterval = (key: PdfColumnKey) => colLayout.columns.find((c) => c.key === key);
      const jabInt = getInterval('jabatan');
      const instInt = getInterval('instansi');
      const dateInt = getInterval('date');
      const ketInt = getInterval('ket');

      const boxesInSeg = page.cellBoxes.filter(
        (b) => b.y2 <= seg.yTop + 6 && b.y1 >= seg.yBottom - 6
      );
      const boxesForInterval = (iv?: PdfColumnInterval) =>
        iv
          ? boxesInSeg.filter((b) => {
              const cx = (b.x1 + b.x2) / 2;
              return cx >= iv.x1 - 8 && cx <= iv.x2 + 8;
            })
          : [];

      const jabBoxes = boxesForInterval(jabInt);
      const instBoxes = boxesForInterval(instInt);
      const dateBoxes = boxesForInterval(dateInt);
      const shiftBoxes = boxesForInterval(ketInt);

      const jabLines: Array<{y: number; text: string}> = [];
      const instLines: Array<{y: number; text: string}> = [];
      const dateLines: Array<{y: number; text: string}> = [];
      const shiftLines: Array<{y: number; text: string}> = [];
      const subTableHeaders: number[] = [];

      for (const l of seg.lines) {
        if (isSkTableHeaderLine(l.text)) {
          subTableHeaders.push(l.y);
          continue;
        }
        if (isSkBoilerplateLine(l.text)) continue;

        const jabTxt = joinColumnSpans(getSpansForColumnKey(l.spans, colLayout, 'jabatan'));
        if (jabTxt && !/^(jabatan|pangkat|dalam tugas|tugas)$/i.test(jabTxt)) {
          jabLines.push({y: l.y, text: jabTxt});
        }

        const instTxt = joinColumnSpans(getSpansForColumnKey(l.spans, colLayout, 'instansi'));
        if (instTxt && !/^(instansi|dinas|instansi\s*\/\s*dinas)$/i.test(instTxt)) {
          instLines.push({y: l.y, text: instTxt});
        }

        const dateTxt = joinColumnSpans(getSpansForColumnKey(l.spans, colLayout, 'date'));
        if (dateTxt && !/^(tanggal|penugasan|tanggal\s+penugasan)$/i.test(dateTxt)) {
          dateLines.push({y: l.y, text: dateTxt});
        }

        const shiftTxt = joinColumnSpans(getSpansForColumnKey(l.spans, colLayout, 'ket'));
        if (shiftTxt && !/^ket\.?$/i.test(shiftTxt)) {
          shiftLines.push({y: l.y, text: shiftTxt});
        }
      }

      const buildVerticalAnnotations = (
        srcLines: Array<{y: number; text: string}>,
        boxes: PdfRectBox[],
        yDistThreshold: number,
        isShiftMode = false
      ): VerticalAnnotation[] => {
        const out: VerticalAnnotation[] = [];
        for (const item of srcLines) {
          const box = boxes.find((b) => item.y >= b.y1 - 3 && item.y <= b.y2 + 3);
          const isNewShiftHeader = isShiftMode && /\bshift\s*(i|ii|1|2)\b/i.test(item.text);
          const existing = box
            ? out.find((a) => a.box === box)
            : !isNewShiftHeader
              ? out.find((a) => Math.abs(a.y - item.y) <= yDistThreshold)
              : undefined;
          if (existing) {
            existing.text = cleanSpaces(`${existing.text} ${item.text}`);
          } else {
            out.push({y: item.y, text: item.text, box});
          }
        }
        return out;
      };

      const jabAnnotations = buildVerticalAnnotations(jabLines, jabBoxes, 13);
      const instAnnotations = buildVerticalAnnotations(instLines, instBoxes, 13);
      const dateAnnotations = buildVerticalAnnotations(dateLines, dateBoxes, 18);
      const shiftAnnotations = buildVerticalAnnotations(shiftLines, shiftBoxes, 22, true);

      interface PendingRecord {
        y: number;
        rowNo: string;
        nameParts: string[];
        nipRaw: string;
        isCrossPageContinuation?: boolean;
      }

      const records: PendingRecord[] = [];
      let activeRec: PendingRecord | null = null;

      for (const l of seg.lines) {
        if (isSkBoilerplateLine(l.text)) {
          if (isSkTableHeaderLine(l.text)) {
            activeRec = null;
          }
          continue;
        }

        const noTxt = joinColumnSpans(getSpansForColumnKey(l.spans, colLayout, 'no'));
        const nameTxt = joinColumnSpans(getSpansForColumnKey(l.spans, colLayout, 'name'));
        const colNipTxt = joinColumnSpans(getSpansForColumnKey(l.spans, colLayout, 'nip'));
        const lineFallbackNip = !colNipTxt
          ? extractInlineOfficialIdFromText(nameTxt) ||
            extractInlineOfficialIdFromText(
              joinColumnSpans(getSpansForColumnKey(l.spans, colLayout, 'jabatan'))
            ) ||
            extractInlineOfficialIdFromText(
              joinColumnSpans(getSpansForColumnKey(l.spans, colLayout, 'instansi'))
            ) ||
            extractInlineOfficialIdFromText(l.text)
          : '';
        const dedicatedNipTxt = colNipTxt || lineFallbackNip;

        const isRowNum = /^\d{1,3}\.?$/.test(noTxt.replace(/\s+/g, ''));
        const isNipLine = /^(?:NI\.?\s*P(?:PPK|3K)|NIPPPK|NIP|NRP)\b/i.test(nameTxt);

        // Cross-page continuation lines at top of carry-over page BEFORE any new NO. row
        if (
          seg.isCarryOver &&
          records.length === 0 &&
          !isRowNum &&
          lastEmittedRow
        ) {
          if (dedicatedNipTxt) {
            lastEmittedRow.nipRaw = cleanSpaces(`${lastEmittedRow.nipRaw} ${dedicatedNipTxt}`);
          }
          if (isNipLine) {
            lastEmittedRow.nipRaw = cleanSpaces(`${lastEmittedRow.nipRaw} ${nameTxt}`);
          } else if (nameTxt && !isPlaceholderName(nameTxt)) {
            lastEmittedRow.nameRaw = cleanRawPersonName(`${lastEmittedRow.nameRaw} ${nameTxt}`) || lastEmittedRow.nameRaw;
          }
          const contJab = joinColumnSpans(getSpansForColumnKey(l.spans, colLayout, 'jabatan'));
          if (contJab) {
            lastEmittedRow.jabatanRaw = cleanSpaces(`${lastEmittedRow.jabatanRaw || ''} ${contJab}`);
          }
          const contInst = joinColumnSpans(getSpansForColumnKey(l.spans, colLayout, 'instansi'));
          if (contInst) {
            lastEmittedRow.instansiRaw = cleanSpaces(`${lastEmittedRow.instansiRaw || ''} ${contInst}`);
          }
          lastEmittedRow.col3Raw = cleanSpaces(
            `${lastEmittedRow.instansiRaw || ''} ${lastEmittedRow.jabatanRaw || ''}`
          );
          const contDate = joinColumnSpans(getSpansForColumnKey(l.spans, colLayout, 'date'));
          if (contDate) {
            lastEmittedRow.datesRaw = cleanSpaces(`${lastEmittedRow.datesRaw} ${contDate}`);
            lastActiveDates = lastEmittedRow.datesRaw;
          }
          const contShift = joinColumnSpans(getSpansForColumnKey(l.spans, colLayout, 'ket'));
          if (contShift) {
            lastEmittedRow.shiftRaw = cleanSpaces(`${lastEmittedRow.shiftRaw} ${contShift}`);
            lastActiveShift = lastEmittedRow.shiftRaw;
          }
          continue;
        }

        if (isRowNum) {
          if (
            activeRec &&
            !activeRec.rowNo &&
            Math.abs(activeRec.y - l.y) <= 10 &&
            !nameTxt
          ) {
            activeRec.rowNo = noTxt.replace(/\D/g, '');
            if (dedicatedNipTxt) {
              activeRec.nipRaw = cleanSpaces(`${activeRec.nipRaw} ${dedicatedNipTxt}`);
            }
            continue;
          }
          activeRec = {
            y: l.y,
            rowNo: noTxt.replace(/\D/g, ''),
            nameParts: nameTxt && !isNipLine ? [nameTxt] : [],
            nipRaw: dedicatedNipTxt || (isNipLine ? nameTxt : ''),
          };
          records.push(activeRec);
        } else if (isNipLine && activeRec) {
          activeRec.nipRaw = activeRec.nipRaw
            ? cleanSpaces(`${activeRec.nipRaw} ${nameTxt}`)
            : nameTxt;
        } else if (
          dedicatedNipTxt &&
          activeRec &&
          Math.abs(activeRec.y - l.y) <= 16 &&
          (!activeRec.nipRaw ||
            (Boolean(colNipTxt) &&
              !nameTxt &&
              normalizeOfficialIdDigits(activeRec.nipRaw).length < 18))
        ) {
          activeRec.nipRaw = activeRec.nipRaw
            ? cleanSpaces(`${activeRec.nipRaw} ${dedicatedNipTxt}`)
            : dedicatedNipTxt;
        } else if (nameTxt || dedicatedNipTxt) {
          const isWrap =
            Boolean(nameTxt) &&
            activeRec &&
            Math.abs(activeRec.y - l.y) <= 15 &&
            !activeRec.nipRaw &&
            activeRec.nameParts.length > 0;
          if (isWrap && activeRec) {
            activeRec.nameParts.push(nameTxt);
            if (dedicatedNipTxt) {
              activeRec.nipRaw = cleanSpaces(`${activeRec.nipRaw} ${dedicatedNipTxt}`);
            }
          } else {
            activeRec = {
              y: l.y,
              rowNo: '',
              nameParts: nameTxt && !isNipLine ? [nameTxt] : [],
              nipRaw: dedicatedNipTxt || (isNipLine ? nameTxt : ''),
            };
            records.push(activeRec);
          }
        }
      }

      for (const rec of records) {
        const resolveColText = (anns: VerticalAnnotation[]): string => {
          const found = resolveAnnotationForY(rec.y, anns);
          if (!found) return '';
          if (found.box && rec.y >= found.box.y1 - 4 && rec.y <= found.box.y2 + 4) {
            return found.text;
          }
          if (Math.abs(found.y - rec.y) <= 18) return found.text;
          return '';
        };

        const jabRaw = resolveColText(jabAnnotations);
        const instRaw = resolveColText(instAnnotations);
        const col3Raw = cleanSpaces(`${instRaw} ${jabRaw}`) || instRaw || jabRaw;

        let candidateDates = dateAnnotations;
        let candidateShifts = shiftAnnotations;
        if (subTableHeaders.length > 0) {
          const upperHeader = subTableHeaders.filter((hy) => hy > rec.y).pop() ?? seg.yTop;
          const lowerHeader = subTableHeaders.find((hy) => hy < rec.y) ?? seg.yBottom;
          const scopedDates = dateAnnotations.filter(
            (a) => a.y <= upperHeader && a.y >= lowerHeader
          );
          const scopedShifts = shiftAnnotations.filter(
            (a) => a.y <= upperHeader && a.y >= lowerHeader
          );
          if (scopedDates.length > 0) candidateDates = scopedDates;
          if (scopedShifts.length > 0) candidateShifts = scopedShifts;
        }

        const resolvedDateAnn = resolveAnnotationForY(rec.y, candidateDates);
        const resolvedShiftAnn = resolveAnnotationForY(rec.y, candidateShifts);

        if (resolvedDateAnn?.text) lastActiveDates = resolvedDateAnn.text;
        if (resolvedShiftAnn?.text) lastActiveShift = resolvedShiftAnn.text;

        const datesRaw = resolvedDateAnn?.text || lastActiveDates;
        const shiftRaw = resolvedShiftAnn?.text || lastActiveShift;

        const joinedName = cleanRawPersonName(rec.nameParts.join(' '));
        const hasNipDigits = normalizeOfficialIdDigits(rec.nipRaw).length >= 6;
        if ((!joinedName || joinedName.length < 2) && !hasNipDigits) {
          // Empty NO. slot ignored, AFTER letting its merged date/shift seed downward propagation!
          continue;
        }

        const emitted: RawExtractedAssignmentRow = {
          sectionTitle: seg.sectionTitle,
          locationRaw: seg.locationRaw,
          rowNo: rec.rowNo,
          nameRaw: joinedName,
          nipRaw: rec.nipRaw,
          col3Raw,
          jabatanRaw: jabRaw || undefined,
          instansiRaw: instRaw || undefined,
          datesRaw,
          shiftRaw,
        };
        extractedRows.push(emitted);
        lastEmittedRow = emitted;
      }
    }
  }

  return {
    fullText: fullTextParts.join('\n\n'),
    rows: extractedRows,
  };
}

// ---------- Spreadsheet (XLSX / CSV) & HTML/DOCX Table Extractors ----------

function findHeaderColumnIndex(headers: string[], candidates: string[]): number {
  for (const cand of candidates) {
    const idx = headers.findIndex((h) => h.includes(cand));
    if (idx !== -1) return idx;
  }
  return -1;
}

function normalizeGridToRawRows(
  grid: string[][],
  defaultLocation = 'Posko Dishub Banten'
): {fullText: string; rows: RawExtractedAssignmentRow[]} {
  const fullText = grid.map((r) => r.filter(Boolean).join(' ')).join('\n');
  const rows: RawExtractedAssignmentRow[] = [];

  let currentLocation = defaultLocation;
  let currentSection = '';
  let lastActiveDates = '';
  let lastActiveShift = '';
  let lastEmittedRow: RawExtractedAssignmentRow | null = null;
  let activeHeaderMap: {
    noIdx: number;
    nameIdx: number;
    nipIdx: number;
    posIdx: number;
    roleIdx: number;
    instIdx: number;
    shiftIdx: number;
    dateIdx: number;
    notesIdx: number;
  } | null = null;

  for (const rawRow of grid) {
    const cells = rawRow.map((c) => cleanSpaces(c));
    const joined = cells.filter(Boolean).join(' ');
    if (!joined) continue;

    // Check location heading line outside table
    const locMatch = joined.match(/^(?:[IVXLCDM]+\.\s*)?Lokasi\s+Penugasan\s*:\s*(.+)$/i);
    if (locMatch) {
      currentLocation = locMatch[1].trim();
      lastActiveDates = '';
      lastActiveShift = '';
      lastEmittedRow = null;
      continue;
    }

    if (/PETUGAS POS KOORDINASI|PETUGAS PENDUKUNG|SUSUNAN PETUGAS/i.test(joined)) {
      currentSection = joined;
      lastEmittedRow = null;
    }

    // Check if header row (dynamic mapping regardless of column order; ignore cells containing data digits like NIP/dates)
    const lowerCells = cells.map((c) => c.toLowerCase());
    const headerCells = lowerCells.map((c) => (/\d{4,}/.test(c) ? '' : c));
    const nameIdx = findHeaderColumnIndex(headerCells, ['nama petugas', 'nama pegawai', 'nama']);
    const detectedNipIdx = findHeaderColumnIndex(headerCells, [
      'nip',
      'ni pppk',
      'ni p3k',
      'nrp',
      'no. pegawai',
    ]);
    const hasHeaderContext = headerCells.some(
      (c) =>
        c.includes('tugas') ||
        c.includes('peran') ||
        c.includes('jabatan') ||
        c.includes('shift') ||
        /\bket\.?\b/.test(c) ||
        c.includes('keterangan') ||
        c.includes('instansi') ||
        c.includes('dinas') ||
        c.includes('posko') ||
        c.includes('lokasi') ||
        c.includes('tanggal')
    );
    const firstNonEmptyIsRowNo = /^\d{1,3}\.?$/.test(cells[0] || '');
    if ((nameIdx !== -1 || detectedNipIdx !== -1) && hasHeaderContext && !firstNonEmptyIsRowNo) {
      activeHeaderMap = {
        noIdx: headerCells.findIndex((c) => /^\bno\.?$/i.test(c) || c.includes('no urut')),
        nameIdx,
        nipIdx: detectedNipIdx !== nameIdx ? detectedNipIdx : -1,
        posIdx: findHeaderColumnIndex(headerCells, ['lokasi penugasan', 'lokasi', 'pos penugasan', 'posko']),
        roleIdx: findHeaderColumnIndex(headerCells, ['jabatan dalam tugas', 'dalam tugas', 'tugas', 'peran', 'jabatan', 'role']),
        instIdx: findHeaderColumnIndex(headerCells, ['instansi/dinas', 'instansi', 'dinas', 'asal']),
        shiftIdx: findHeaderColumnIndex(headerCells, ['shift', 'ket']),
        dateIdx: findHeaderColumnIndex(headerCells, ['tanggal penugasan', 'tanggal', 'jadwal']),
        notesIdx: findHeaderColumnIndex(headerCells, ['catatan', 'keterangan tambahan', 'notes']),
      };
      lastActiveDates = '';
      lastActiveShift = '';
      lastEmittedRow = null;
      continue;
    }

    if (!activeHeaderMap) continue;
    // Skip column index helper row "1 2 3 4 5"
    if (cells.filter(Boolean).every((c) => /^[1-9]$/.test(c))) continue;

    const noCell = activeHeaderMap.noIdx !== -1 ? cells[activeHeaderMap.noIdx] || '' : '';
    let nameCell = activeHeaderMap.nameIdx !== -1 ? cells[activeHeaderMap.nameIdx] || '' : '';
    if (/^(?:nama(?:\s+(?:petugas|pegawai|lengkap))?|jumlah|total)\s*$/i.test(nameCell)) continue;

    const rawPosCell = activeHeaderMap.posIdx !== -1 ? cells[activeHeaderMap.posIdx] || '' : '';
    if (rawPosCell) {
      currentLocation = rawPosCell;
    }
    const posCell = rawPosCell || currentLocation;
    const roleCell = activeHeaderMap.roleIdx !== -1 ? cells[activeHeaderMap.roleIdx] || '' : '';
    const instCell = activeHeaderMap.instIdx !== -1 ? cells[activeHeaderMap.instIdx] || '' : '';
    const shiftCell = activeHeaderMap.shiftIdx !== -1 ? cells[activeHeaderMap.shiftIdx] || '' : '';
    const dateCell = activeHeaderMap.dateIdx !== -1 ? cells[activeHeaderMap.dateIdx] || '' : '';
    const notesCell = activeHeaderMap.notesIdx !== -1 ? cells[activeHeaderMap.notesIdx] || '' : '';

    let nipCell = activeHeaderMap.nipIdx !== -1 ? cells[activeHeaderMap.nipIdx] || '' : '';
    // Support inline NIP/NI PPPK in Nama, Jabatan/Pangkat, or Instansi cells
    if (!nipCell) {
      const inlineFromName = extractInlineOfficialIdFromText(nameCell);
      if (inlineFromName) {
        nipCell = inlineFromName;
        nameCell = nameCell.replace(inlineFromName, '').trim();
      } else {
        nipCell =
          extractInlineOfficialIdFromText(roleCell) ||
          extractInlineOfficialIdFromText(instCell) ||
          extractInlineOfficialIdFromText(notesCell);
      }
    }

    // Propagate date & shift downward when blank/merged
    if (dateCell) lastActiveDates = dateCell;
    if (shiftCell) lastActiveShift = shiftCell;
    const effectiveDatesRaw = dateCell || lastActiveDates;
    const effectiveShiftRaw = shiftCell || lastActiveShift;

    // Detect continuation line split across rows/page breaks (no NO. cell and either NIP/wrapped role/instansi or wrapped name)
    const isContinuationRow =
      !noCell &&
      lastEmittedRow !== null &&
      ((!cleanRawPersonName(nameCell) &&
        ((Boolean(nipCell) &&
          (!lastEmittedRow.nipRaw ||
            normalizeOfficialIdDigits(lastEmittedRow.nipRaw).length < 18)) ||
          Boolean(roleCell) ||
          Boolean(instCell))) ||
        /^(?:NI\.?\s*P(?:PPK|3K)|NIPPPK|NIP|NRP)\b/i.test(nameCell) ||
        (!dateCell && !shiftCell && !roleCell && !instCell && !rawPosCell && Boolean(nameCell)));

    if (isContinuationRow && lastEmittedRow) {
      if (nipCell) {
        lastEmittedRow.nipRaw = cleanSpaces(`${lastEmittedRow.nipRaw} ${nipCell}`);
      } else if (/^(?:NI\.?\s*P(?:PPK|3K)|NIPPPK|NIP|NRP)\b/i.test(nameCell)) {
        lastEmittedRow.nipRaw = cleanSpaces(`${lastEmittedRow.nipRaw} ${nameCell}`);
      } else if (nameCell && !isPlaceholderName(nameCell)) {
        lastEmittedRow.nameRaw = cleanRawPersonName(`${lastEmittedRow.nameRaw} ${nameCell}`) || lastEmittedRow.nameRaw;
      }
      if (roleCell) {
        lastEmittedRow.jabatanRaw = cleanSpaces(`${lastEmittedRow.jabatanRaw || ''} ${roleCell}`);
      }
      if (instCell) {
        lastEmittedRow.instansiRaw = cleanSpaces(`${lastEmittedRow.instansiRaw || ''} ${instCell}`);
      }
      lastEmittedRow.col3Raw = cleanSpaces(
        `${lastEmittedRow.instansiRaw || ''} ${lastEmittedRow.jabatanRaw || ''}`
      );
      if (dateCell) {
        lastEmittedRow.datesRaw = cleanSpaces(`${lastEmittedRow.datesRaw} ${dateCell}`);
        lastActiveDates = lastEmittedRow.datesRaw;
      }
      if (shiftCell) {
        lastEmittedRow.shiftRaw = cleanSpaces(`${lastEmittedRow.shiftRaw} ${shiftCell}`);
        lastActiveShift = lastEmittedRow.shiftRaw;
      }
      continue;
    }

    const cleanedName = cleanRawPersonName(nameCell);
    const hasNipDigits = normalizeOfficialIdDigits(nipCell).length >= 6;
    if ((!cleanedName || cleanedName.length < 2) && !hasNipDigits) {
      // Ignore empty sequential NO. slot (already updated downward date/shift above)
      continue;
    }

    const combinedCol3 = cleanSpaces(`${instCell} ${roleCell}`) || instCell || roleCell;
    const emitted: RawExtractedAssignmentRow = {
      sectionTitle: currentSection || roleCell || 'Penugasan Operasional',
      locationRaw: posCell || 'Posko Dishub Banten',
      rowNo: noCell.replace(/\D/g, '') || undefined,
      nameRaw: cleanedName,
      nipRaw: nipCell,
      col3Raw: combinedCol3,
      jabatanRaw: roleCell || undefined,
      instansiRaw: instCell || undefined,
      datesRaw: effectiveDatesRaw,
      shiftRaw: effectiveShiftRaw,
      notesRaw: notesCell,
    };
    rows.push(emitted);
    lastEmittedRow = emitted;
  }

  return {fullText, rows};
}

function parseCsvMatrix(csvText: string): string[][] {
  const sampleLine = csvText.split(/\r?\n/).find((l) => l.trim().length > 0) || '';
  const commaCount = (sampleLine.match(/,/g) || []).length;
  const semiCount = (sampleLine.match(/;/g) || []).length;
  const delimiter = semiCount > commaCount ? ';' : ',';

  const matrix: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    if (inQuotes) {
      if (ch === '"') {
        if (csvText[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field.trim());
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && csvText[i + 1] === '\n') i += 1;
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) {
        matrix.push(row);
      }
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((c) => c.length > 0)) {
      matrix.push(row);
    }
  }
  return matrix;
}

function extractRowsFromHtmlDocument(html: string, fallbackTitle: string): {
  fullText: string;
  rows: RawExtractedAssignmentRow[];
} {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const fullText = cleanSpaces(doc.body.textContent || '');
  const rows: RawExtractedAssignmentRow[] = [];

  let currentSection = '';
  let currentLocation = fallbackTitle.replace(/\.[^.]+$/, '');

  const walkElements = Array.from(doc.body.querySelectorAll('p, h1, h2, h3, h4, table'));
  for (const el of walkElements) {
    if (el.tagName !== 'TABLE') {
      // Skip paragraphs nested inside tables
      if (el.closest('table')) continue;
      const txt = cleanSpaces(el.textContent || '');
      if (!txt) continue;
      if (/PETUGAS POS|PETUGAS PENDUKUNG|SUSUNAN PETUGAS/i.test(txt)) {
        currentSection = txt;
      }
      const locMatch = txt.match(/^(?:[IVXLCDM]+\.\s*)?Lokasi\s+Penugasan\s*:\s*(.+)$/i);
      if (locMatch) {
        currentLocation = locMatch[1].trim();
      }
      continue;
    }

    const trList = Array.from(el.querySelectorAll('tr'));
    const tableGrid: string[][] = [];
    const spanOffsets = new Map<number, Map<number, string>>();

    trList.forEach((tr, rIdx) => {
      const rowCells: string[] = [];
      const rowSpans = spanOffsets.get(rIdx) || new Map<number, string>();
      const cells = Array.from(tr.querySelectorAll('th, td'));
      let cIdx = 0;

      const fillSpanned = () => {
        while (rowSpans.has(cIdx)) {
          rowCells.push(rowSpans.get(cIdx) || '');
          cIdx += 1;
        }
      };

      for (const cell of cells) {
        fillSpanned();
        const cellText = cleanSpaces(
          cell.innerHTML
            .replace(/<br\s*\/?>/gi, '\n')
            .replace(/<\/p>/gi, '\n')
            .replace(/<[^>]+>/g, ' ')
        );
        const rowspan = Math.max(1, Number(cell.getAttribute('rowspan') || 1));
        const colspan = Math.max(1, Number(cell.getAttribute('colspan') || 1));

        for (let rs = 0; rs < rowspan; rs++) {
          for (let cs = 0; cs < colspan; cs++) {
            if (rs === 0 && cs === 0) {
              rowCells.push(cellText);
            } else if (rs === 0) {
              rowCells.push(cellText);
            } else {
              const targetRow = spanOffsets.get(rIdx + rs) || new Map<number, string>();
              targetRow.set(cIdx + cs, cellText);
              spanOffsets.set(rIdx + rs, targetRow);
            }
          }
        }
        cIdx += colspan;
      }
      fillSpanned();
      if (rowCells.some(Boolean)) tableGrid.push(rowCells);
    });

    const parsed = normalizeGridToRawRows(tableGrid, currentLocation);
    for (const r of parsed.rows) {
      if (!r.sectionTitle && currentSection) r.sectionTitle = currentSection;
      rows.push(r);
    }
  }

  return {fullText, rows};
}

// ---------- Shared Finalizer & Deduplication ----------

export function buildExtractedActivityPreview(params: {
  sourceFileName: string;
  sourceFormat: ExtractedSourceFormat;
  fullText: string;
  rawRows: RawExtractedAssignmentRow[];
  employees: EmployeeMaster[];
  existingPoskos?: Posko[];
}): ExtractedActivityPreview {
  const {sourceFileName, sourceFormat, fullText, rawRows, employees, existingPoskos = []} = params;
  const warnings: string[] = [];

  const meta = extractSkMetadataFromText(fullText, sourceFileName);

  // Collect all row-level parsed dates as well so effectiveDates covers everything
  const allDiscoveredDates = new Set<string>(meta.effectiveDates);
  const fallbackAnchorDate = meta.effectiveDates[0] || new Date().toISOString().slice(0, 10);

  const rawParsedDatesPerRow = rawRows.map((row) => {
    if (!row.datesRaw) return [];
    const parsed = parseFlexibleDateListInput(
      row.datesRaw,
      meta.effectiveDates[0] || fallbackAnchorDate,
      meta.effectiveDates[meta.effectiveDates.length - 1]
    );
    for (const d of parsed) allDiscoveredDates.add(d);
    return parsed;
  });

  const sortedEffectiveDates =
    allDiscoveredDates.size > 0
      ? Array.from(allDiscoveredDates).sort().slice(0, 62)
      : [fallbackAnchorDate];

  const startDate = sortedEffectiveDates[0];
  const endDate = sortedEffectiveDates[sortedEffectiveDates.length - 1];

  // Group rows into Pos buckets preserving document order
  const posMap = new Map<
    string,
    {
      rawLocation: string;
      resolved: ReturnType<typeof matchPresetOrLocation>;
      assignmentMap: Map<string, ExtractedOfficerDraft>;
    }
  >();

  let customPosCounter = 1;

  rawRows.forEach((row, idx) => {
    const rawLoc = fixPdfSplitTokens(row.locationRaw || 'Posko Dishub Banten');
    const resolvedLoc = matchPresetOrLocation(rawLoc, customPosCounter, existingPoskos);
    const posKey = resolvedLoc.matchedPreset
      ? `preset:${resolvedLoc.matchedPreset.code}`
      : resolvedLoc.matchedPoskoId
        ? `existing:${resolvedLoc.matchedPoskoId}`
        : `custom:${normalizeLocationToken(resolvedLoc.name)}`;

    let posBucket = posMap.get(posKey);
    if (!posBucket) {
      if (resolvedLoc.needsCoordinatePin && resolvedLoc.code.includes('-IMP')) {
        customPosCounter += 1;
      }
      posBucket = {
        rawLocation: rawLoc,
        resolved: resolvedLoc,
        assignmentMap: new Map(),
      };
      posMap.set(posKey, posBucket);
    }

    const instText = row.instansiRaw || row.col3Raw;
    const roleText = row.jabatanRaw || row.col3Raw;

    const match = matchEmployeeFromMaster(
      row.nameRaw,
      row.nipRaw,
      instText,
      employees
    );
    const roles = inferOfficerRoles(
      row.sectionTitle,
      row.col3Raw,
      match.isBko,
      roleText
    );
    const shiftInfo = inferShiftChoice(row.shiftRaw, meta.shift1Time, meta.shift2Time);
    const rowDates =
      rawParsedDatesPerRow[idx].length > 0
        ? rawParsedDatesPerRow[idx]
        : sortedEffectiveDates;

    const canonicalNip = match.employee
      ? normalizeOfficialIdDigits(match.employee.nipOrNiPppk)
      : extractNipDigits(row.nipRaw);
    const canonicalName = match.employee
      ? match.employee.fullName
      : sanitizeText(cleanRawPersonName(row.nameRaw), FIELD_LIMITS.nameMax) ||
        (canonicalNip ? `Petugas (${canonicalNip})` : 'Petugas BKO');
    const canonicalIdMeta = inspectOfficialEmployeeId(canonicalNip);
    const finalNeedsValidation = match.idNeedsValidation;
    const finalValidationNote = match.idValidationNote;

    const dedupeKey = [
      match.employee
        ? `emp:${match.employee.id}`
        : canonicalNip
          ? `nip:${canonicalNip}`
          : `raw:${normalizePersonNameBase(canonicalName)}`,
      shiftInfo.shiftChoice,
      match.isBko ? 'bko' : 'int',
    ].join('|');

    const existing = posBucket.assignmentMap.get(dedupeKey);
    if (existing) {
      existing.assignedDates = normalizeEffectiveDatesList([
        ...existing.assignedDates,
        ...rowDates,
      ]);
      for (const r of roles) {
        if (!existing.officerRoles.includes(r)) {
          existing.officerRoles.push(r);
        }
      }
      if (finalNeedsValidation) {
        existing.idNeedsValidation = true;
        existing.idValidationNote = existing.idValidationNote || finalValidationNote;
      }
    } else {
      posBucket.assignmentMap.set(dedupeKey, {
        id: generateSafeId('asg'),
        rawName: cleanRawPersonName(row.nameRaw),
        rawNip: row.nipRaw,
        rawRoleText: roleText,
        rawInstitution: instText,
        rawDatesText: row.datesRaw,
        rawShiftText: row.shiftRaw,
        employeeId: match.employee?.id || null,
        officerName: canonicalName,
        nip: canonicalNip,
        agency: match.isBko
          ? match.externalInstitution || 'Instansi Eksternal'
          : 'Dinas Perhubungan Provinsi Banten',
        isBko: match.isBko,
        externalInstitution: match.externalInstitution,
        officerRoles: roles,
        shiftChoice: shiftInfo.shiftChoice,
        shiftLabel: shiftInfo.shiftLabel,
        assignedDates: normalizeEffectiveDatesList(rowDates),
        jabatan: match.employee?.positionTitle,
        unit: match.employee?.unit,
        officialId: match.employee?.officialId,
        notes: sanitizeText(row.notesRaw || '', FIELD_LIMITS.notesMax),
        matchStatus: match.matchStatus,
        matchNote: match.matchNote,
        idKind: canonicalNip ? canonicalIdMeta.idKind : match.idKind,
        idNeedsValidation: finalNeedsValidation,
        idValidationNote: finalValidationNote,
      });
    }
  });

  const posList: ExtractedPosDraft[] = [];
  let matchedInternalCount = 0;
  let bkoCount = 0;
  let unmatchedCount = 0;
  let invalidIdCount = 0;

  for (const bucket of posMap.values()) {
    const assignments = Array.from(bucket.assignmentMap.values());
    if (assignments.length === 0) continue;

    for (const a of assignments) {
      if (a.isBko) bkoCount += 1;
      else if (a.employeeId) matchedInternalCount += 1;
      else unmatchedCount += 1;
      if (a.idNeedsValidation) invalidIdCount += 1;
    }

    const firstCommander =
      assignments.find(
        (a) => !a.isBko && a.officerRoles.includes('Koordinator Pos') && a.employeeId
      ) ||
      assignments.find((a) => !a.isBko && a.employeeId) ||
      assignments[0];

    posList.push({
      id: generateSafeId('pos'),
      rawLocation: bucket.rawLocation,
      matchedPresetCode: bucket.resolved.matchedPreset?.code,
      matchedPoskoId: bucket.resolved.matchedPoskoId,
      locationMatchStatus: bucket.resolved.locationMatchStatus,
      needsCoordinatePin: bucket.resolved.needsCoordinatePin,
      code: bucket.resolved.code,
      name: bucket.resolved.name,
      type: bucket.resolved.type,
      corridor: bucket.resolved.corridor,
      lat: bucket.resolved.lat,
      lng: bucket.resolved.lng,
      radiusMeters: DEFAULT_ATTENDANCE_RADIUS_METERS,
      targetPersonnel: Math.max(2, Math.min(FIELD_LIMITS.targetMax, assignments.length)),
      commanderName: firstCommander?.officerName || 'Koordinator Dishub Banten',
      commanderEmployeeId: firstCommander?.employeeId || undefined,
      assignments,
    });
  }

  const unrecognizedPosList = posList.filter((p) => p.needsCoordinatePin);

  if (posList.length === 0) {
    warnings.push(
      'Tidak ada tabel petugas yang berhasil dideteksi dari file ini. Pastikan file berisi daftar lokasi/pos dan kolom NIP / NI PPPK atau Nama Petugas (bukan PDF hasil scan gambar).'
    );
  }
  if (unrecognizedPosList.length > 0) {
    const sampleNames = unrecognizedPosList
      .slice(0, 5)
      .map((p) => `"${p.rawLocation}"`)
      .join(', ');
    const moreSuffix =
      unrecognizedPosList.length > 5
        ? `, dan ${unrecognizedPosList.length - 5} posko lainnya`
        : '';
    warnings.push(
      `${unrecognizedPosList.length} nama posko di dokumen belum dikenali (${sampleNames}${moreSuffix}). Uraikan dan tetapkan titik koordinat posko baru pada peta atau hubungkan ke pos preset di bawah.`
    );
  }
  if (invalidIdCount > 0) {
    warnings.push(
      `${invalidIdCount} baris memiliki nomor NIP / NI PPPK tidak lengkap (< 18 digit / terpotong di dokumen) dan sementara ditandai BKO (perlu validasi ID).`
    );
  }
  if (unmatchedCount > 0) {
    warnings.push(
      `${unmatchedCount} personel belum otomatis terhubung ke data pegawai terpusat. Anda dapat memilih dari dropdown pegawai atau menandainya sebagai Petugas BKO di pratinjau.`
    );
  }

  return {
    sourceFileName,
    sourceFormat,
    name: meta.name,
    holidayType: meta.holidayType,
    skNumber: meta.skNumber,
    startDate,
    endDate,
    effectiveDates: sortedEffectiveDates,
    shift1Time: meta.shift1Time,
    shift2Time: meta.shift2Time,
    posList,
    warnings,
    stats: {
      totalPos: posList.length,
      totalOfficers: matchedInternalCount + bkoCount + unmatchedCount,
      matchedInternalCount,
      bkoCount,
      unmatchedCount,
      unrecognizedPosCount: unrecognizedPosList.length,
      invalidIdCount,
    },
  };
}

// ---------- Browser File Entrypoint ----------

function extractCellBoxesFromPdfOps(
  opList: {fnArray: number[]; argsArray: unknown[]},
  opsEnum: Record<string, number>
): PdfRectBox[] {
  const boxes = new Map<string, PdfRectBox>();
  for (let i = 0; i < opList.fnArray.length; i++) {
    if (opList.fnArray[i] === opsEnum.constructPath) {
      const tuple = opList.argsArray[i] as [unknown, ArrayLike<ArrayLike<number>> | undefined];
      const arr = tuple?.[1]?.[0];
      if (arr && arr.length === 13 && arr[0] === 0 && arr[12] === 4) {
        const x1 = Math.min(arr[1], arr[4], arr[7], arr[10]);
        const x2 = Math.max(arr[1], arr[4], arr[7], arr[10]);
        const y1 = Math.min(arr[2], arr[5], arr[8], arr[11]);
        const y2 = Math.max(arr[2], arr[5], arr[8], arr[11]);
        if (x2 - x1 > 10 && x2 - x1 < 600 && y2 - y1 > 8 && y2 - y1 < 900) {
          const key = `${Math.round(x1)}_${Math.round(y1)}_${Math.round(x2)}_${Math.round(y2)}`;
          boxes.set(key, {x1, y1, x2, y2});
        }
      }
    }
  }
  return Array.from(boxes.values());
}

export async function parseActivityDocumentFile(
  file: File,
  employees: EmployeeMaster[],
  existingPoskos: Posko[] = []
): Promise<ExtractedActivityPreview> {
  const ext = (file.name.split('.').pop() || '').toLowerCase();

  if (ext === 'pdf') {
    const pdfjsLib = await import('pdfjs-dist');
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url
    ).toString();

    const buffer = await file.arrayBuffer();
    const doc = await pdfjsLib.getDocument({data: new Uint8Array(buffer)}).promise;
    const pages: PdfExtractedPage[] = [];

    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const viewport = page.getViewport({scale: 1});
      const textContent = await page.getTextContent();
      const opList = await page.getOperatorList();

      const spans: PdfTextSpan[] = [];
      for (const item of textContent.items) {
        if ('str' in item && item.str.trim().length > 0) {
          spans.push({
            str: item.str,
            x: item.transform[4],
            y: item.transform[5],
            width: item.width || 0,
          });
        }
      }

      pages.push({
        pageNumber: p,
        width: viewport.width,
        height: viewport.height,
        spans,
        cellBoxes: extractCellBoxesFromPdfOps(
          opList as unknown as {fnArray: number[]; argsArray: unknown[]},
          pdfjsLib.OPS as unknown as Record<string, number>
        ),
      });
    }

    const totalTextLen = pages.reduce(
      (sum, pg) => sum + pg.spans.reduce((s, sp) => s + sp.str.trim().length, 0),
      0
    );
    if (totalTextLen < 40) {
      throw new Error(
        'PDF tidak mengandung lapisan teks (kemungkinan hasil scan gambar). Gunakan PDF berbasis teks atau ekspor ke XLSX / DOCX / CSV.'
      );
    }

    const {fullText, rows} = extractRawRowsFromPdfPages(pages);
    return buildExtractedActivityPreview({
      sourceFileName: file.name,
      sourceFormat: 'pdf',
      fullText,
      rawRows: rows,
      employees,
      existingPoskos,
    });
  }

  if (ext === 'xlsx' || ext === 'xls') {
    const buffer = await file.arrayBuffer();
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer);

    const allFullText: string[] = [];
    const allRows: RawExtractedAssignmentRow[] = [];

    for (const ws of wb.worksheets) {
      const grid: string[][] = [];
      ws.eachRow({includeEmpty: false}, (row) => {
        const rowArr: string[] = [];
        row.eachCell({includeEmpty: true}, (cell, colNumber) => {
          const sourceCell = cell.isMerged && cell.master ? cell.master : cell;
          const resolvedVal =
            sourceCell.value && typeof sourceCell.value === 'object' && 'result' in sourceCell.value
              ? sourceCell.value.result
              : sourceCell.value;
          let text = '';
          if (resolvedVal instanceof Date) {
            text = resolvedVal.toISOString().slice(0, 10);
          } else if (resolvedVal && typeof resolvedVal === 'object' && 'richText' in resolvedVal) {
            text = (resolvedVal.richText as Array<{text: string}>).map((r) => r.text).join('');
          } else if (resolvedVal !== null && resolvedVal !== undefined) {
            text = String(resolvedVal);
          }
          rowArr[colNumber - 1] = text.trim();
        });
        if (rowArr.some(Boolean)) grid.push(rowArr);
      });

      const parsed = normalizeGridToRawRows(grid, ws.name || 'Posko Dishub Banten');
      allFullText.push(parsed.fullText);
      allRows.push(...parsed.rows);
    }

    return buildExtractedActivityPreview({
      sourceFileName: file.name,
      sourceFormat: 'xlsx',
      fullText: allFullText.join('\n'),
      rawRows: allRows,
      employees,
      existingPoskos,
    });
  }

  if (ext === 'csv') {
    const csvText = await file.text();
    const matrix = parseCsvMatrix(csvText);
    const {fullText, rows} = normalizeGridToRawRows(matrix, 'Posko Dishub Banten');
    return buildExtractedActivityPreview({
      sourceFileName: file.name,
      sourceFormat: 'csv',
      fullText,
      rawRows: rows,
      employees,
      existingPoskos,
    });
  }

  if (ext === 'docx') {
    const buffer = await file.arrayBuffer();
    const result = await mammoth.convertToHtml({arrayBuffer: buffer});
    const {fullText, rows} = extractRowsFromHtmlDocument(result.value, file.name);
    return buildExtractedActivityPreview({
      sourceFileName: file.name,
      sourceFormat: 'docx',
      fullText,
      rawRows: rows,
      employees,
      existingPoskos,
    });
  }

  throw new Error(
    `Format file ".${ext || 'tidak dikenal'}" belum didukung. Gunakan PDF, XLSX, CSV, atau DOCX.`
  );
}

/**
 * Converts reviewed ExtractedPosDraft items into ActivityPosDraft ready for CreateActivityPage state.
 */
export function convertExtractedPosListToDrafts(
  extractedList: ExtractedPosDraft[],
  shift1Hours: string,
  shift2Hours: string,
  effectiveDates: string[]
): ActivityPosDraft[] {
  const s1Label = `Shift I (${shift1Hours.trim() || DEFAULT_ACTIVITY_SHIFT_1_HOURS})`;
  const s2Label = `Shift II (${shift2Hours.trim() || DEFAULT_ACTIVITY_SHIFT_2_HOURS})`;

  return extractedList.map((pos) => {
    const assignments: ActivityPosAssignmentDraft[] = pos.assignments.map((a) => {
      const shiftString =
        a.shiftChoice === 'shift1'
          ? s1Label
          : a.shiftChoice === 'shift2'
            ? s2Label
            : 'Keduanya (Shift I & II)';
      const cleanDates = normalizeEffectiveDatesList(a.assignedDates);
      return {
        id: a.id,
        employeeId: a.isBko ? null : a.employeeId,
        officerName: a.officerName,
        nip: a.nip,
        agency: a.isBko
          ? a.externalInstitution || a.agency
          : 'Dinas Perhubungan Provinsi Banten',
        isBko: a.isBko,
        externalInstitution: a.isBko
          ? a.externalInstitution || a.agency || 'Instansi Eksternal'
          : undefined,
        officerRole: a.officerRoles[0] || (a.isBko ? 'Petugas BKO' : 'Petugas Gatur Lalin'),
        officerRoles:
          a.officerRoles.length > 0
            ? a.officerRoles
            : [a.isBko ? 'Petugas BKO' : 'Petugas Gatur Lalin'],
        officialId: a.officialId,
        jabatan: a.jabatan,
        unit: a.unit,
        hubCategory:
          pos.type === 'Stasiun' ||
          pos.type === 'Terminal' ||
          pos.type === 'Pelabuhan' ||
          pos.type === 'Bandara' ||
          pos.type === 'Toll'
            ? pos.type
            : 'Jalur Lalu Lintas',
        shift: shiftString,
        assignedDates: cleanDates.length > 0 ? cleanDates : effectiveDates.slice(0, 62),
        notes: a.notes,
      };
    });

    return {
      id: pos.id,
      code: pos.code,
      name: pos.name,
      type: pos.type,
      corridor: pos.corridor,
      lat: pos.lat,
      lng: pos.lng,
      radiusMeters: pos.radiusMeters,
      targetPersonnel: Math.max(pos.targetPersonnel, assignments.length, 2),
      commanderName: pos.commanderName,
      commanderEmployeeId: pos.commanderEmployeeId,
      isActive: true,
      needsCoordinatePin: pos.needsCoordinatePin,
      rawImportedLocation: pos.rawLocation,
      assignments,
    };
  });
}

export function recomputeExtractedPreviewStats(
  posList: ExtractedPosDraft[]
): ExtractedActivityPreview['stats'] {
  let matchedInternalCount = 0;
  let bkoCount = 0;
  let unmatchedCount = 0;
  let unrecognizedPosCount = 0;
  let invalidIdCount = 0;

  for (const pos of posList) {
    if (pos.needsCoordinatePin) {
      unrecognizedPosCount += 1;
    }
    for (const a of pos.assignments) {
      if (a.isBko) bkoCount += 1;
      else if (a.employeeId) matchedInternalCount += 1;
      else unmatchedCount += 1;
      if (a.idNeedsValidation) invalidIdCount += 1;
    }
  }

  return {
    totalPos: posList.length,
    totalOfficers: matchedInternalCount + bkoCount + unmatchedCount,
    matchedInternalCount,
    bkoCount,
    unmatchedCount,
    unrecognizedPosCount,
    invalidIdCount,
  };
}

export {buildDateRangeList, normalizeGridToRawRows};
