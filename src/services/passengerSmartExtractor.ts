import ExcelJS from 'exceljs';
import mammoth from 'mammoth';
import {
  PASSENGER_HUB_TYPES,
  isPassengerLocationType,
  type PassengerHubType,
  type Posko,
  type PoskoAssignment,
  type ShiftKerja,
} from '../types/posko';
import {
  FIELD_LIMITS,
  getCurrentShiftDefault,
  getTodayDateString,
  sanitizeText,
} from '../lib/validation';

export interface ExtractedPassengerDraft {
  id: string;
  selected: boolean;
  hubType: PassengerHubType;
  hubName: string;
  poskoId: string;
  poskoName: string;
  logDate: string;
  shift: ShiftKerja;
  arrivals: number;
  departures: number;
  vehiclesIn: number;
  vehiclesOut: number;
  asdpRoda2: number;
  asdpRoda4: number;
  reporterName: string;
  notes: string;
  confidenceNote: string;
}

export interface PassengerSmartExtractOptions {
  registeredLocations: Posko[];
  assignedPoskos: Posko[];
  assignments?: PoskoAssignment[];
  isAdmin: boolean;
  shiftOptions: string[];
  defaultShift?: string;
  defaultReporterName: string;
  defaultDate?: string;
}

export interface PassengerSmartExtractResult {
  summary: string;
  entries: ExtractedPassengerDraft[];
  sourceKind: 'file' | 'screenshot' | 'text';
  fileName?: string;
  previewImageDataUrl?: string;
}

interface RawServerExtractedEntry {
  hubType?: string;
  hubName?: string;
  logDate?: string;
  shift?: string;
  arrivals?: number;
  departures?: number;
  vehiclesIn?: number;
  vehiclesOut?: number;
  asdpRoda2?: number;
  asdpRoda4?: number;
  reporterName?: string;
  notes?: string;
  confidenceNote?: string;
}

function clampNonNegativeInt(val: unknown, max: number): number {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.min(max, Math.round(num));
}

function normalizeHubType(raw?: string, fallbackName = ''): PassengerHubType {
  const clean = (raw || '').trim().toLowerCase();
  if (clean === 'stasiun' || clean.includes('stasiun') || clean.includes('kereta')) return 'Stasiun';
  if (clean === 'pelabuhan' || clean.includes('pelabuhan') || clean.includes('asdp') || clean.includes('merak')) return 'Pelabuhan';
  if (clean === 'bandara' || clean.includes('bandara') || clean.includes('soekarno') || clean.includes('pesawat')) return 'Bandara';
  if (clean === 'toll' || clean === 'tol' || clean.includes('gerbang tol') || clean.includes('gt ') || clean.includes('astra')) return 'Toll';
  if (clean === 'terminal' || clean.includes('terminal')) return 'Terminal';

  const nameLow = fallbackName.toLowerCase();
  if (nameLow.includes('stasiun') || nameLow.includes('kai')) return 'Stasiun';
  if (nameLow.includes('pelabuhan') || nameLow.includes('asdp') || nameLow.includes('merak')) return 'Pelabuhan';
  if (nameLow.includes('bandara') || nameLow.includes('soetta')) return 'Bandara';
  if (nameLow.includes('tol') || nameLow.includes('gt ')) return 'Toll';
  return 'Terminal';
}

function normalizeLogDate(raw: unknown, fallbackDate: string): string {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      return trimmed;
    }
    const dmy = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](20\d{2})$/);
    if (dmy) {
      return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
    }
  }
  return fallbackDate;
}

function normalizeShift(raw: unknown, shiftOptions: string[], defaultShift?: string): ShiftKerja {
  const opts = shiftOptions.length > 0 ? shiftOptions : [getCurrentShiftDefault()];
  const fallback = defaultShift || opts[0] || getCurrentShiftDefault();
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  const low = raw.trim().toLowerCase();

  const exact = opts.find((o) => o.toLowerCase() === low);
  if (exact) return exact;

  const isShift2 =
    low.includes('shift ii') ||
    low.includes('shift 2') ||
    low.includes('malam') ||
    low.includes('20.00') ||
    low.includes('20:00');
  if (isShift2 && opts.length >= 2) {
    return opts[1];
  }
  if (
    low.includes('shift i') ||
    low.includes('shift 1') ||
    low.includes('siang') ||
    low.includes('pagi') ||
    low.includes('08.00') ||
    low.includes('08:00')
  ) {
    return opts[0];
  }
  return fallback;
}

function normalizeLocationToken(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\b(terminal|stasiun|pelabuhan|bandara|gerbang tol|gt|tipe [a-c])\b/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchPoskoByName(name: string, hubType: PassengerHubType, candidates: Posko[]): Posko | null {
  if (candidates.length === 0) return null;
  const rawLow = name.trim().toLowerCase();
  const normQuery = normalizeLocationToken(name);

  let best: Posko | null = null;
  let bestScore = 0;

  for (const posko of candidates) {
    const pLow = posko.name.trim().toLowerCase();
    const normPos = normalizeLocationToken(posko.name);
    let score = 0;

    if (rawLow && pLow === rawLow) {
      score = 100;
    } else if (normQuery && normPos && (normPos === normQuery || normPos.includes(normQuery) || normQuery.includes(normPos))) {
      score = 85;
    } else if (normQuery && normPos) {
      const qTokens = new Set(normQuery.split(' ').filter((t) => t.length >= 3));
      const pTokens = new Set(normPos.split(' ').filter((t) => t.length >= 3));
      const overlap = [...qTokens].filter((t) => pTokens.has(t));
      if (overlap.length > 0) {
        score = 45 + overlap.length * 18;
      }
    }

    if (posko.type === hubType) {
      score += 12;
    }

    if (score > bestScore) {
      bestScore = score;
      best = posko;
    }
  }

  return bestScore >= 55 ? best : null;
}

function resolveDefaultHubTypeForPosko(
  posko: Posko,
  assignments: PoskoAssignment[],
  fallbackHubType: PassengerHubType
): PassengerHubType {
  if (isPassengerLocationType(posko.type)) {
    return posko.type;
  }
  const asg = assignments.find(
    (a) =>
      a.poskoId === posko.id &&
      a.isActive &&
      PASSENGER_HUB_TYPES.includes(a.hubCategory as PassengerHubType)
  );
  return (asg?.hubCategory as PassengerHubType) || fallbackHubType;
}

function normalizeServerEntries(
  rawEntries: RawServerExtractedEntry[],
  options: PassengerSmartExtractOptions
): ExtractedPassengerDraft[] {
  const defaultDate = options.defaultDate || getTodayDateString();
  const isRestricted = !options.isAdmin;
  const assignments = options.assignments || [];

  return rawEntries.map((item, idx) => {
    const rawHubName = sanitizeText(String(item.hubName || ''), FIELD_LIMITS.nameMax);
    let hubType = normalizeHubType(item.hubType, rawHubName);
    let hubName = rawHubName;
    let poskoId = 'simpul-mandiri';
    let poskoName = 'Pendataan Simpul Mandiri';

    if (isRestricted) {
      const matchedAssigned =
        options.assignedPoskos.length === 1
          ? options.assignedPoskos[0]
          : matchPoskoByName(rawHubName, hubType, options.assignedPoskos) ||
            options.assignedPoskos[0] ||
            null;

      if (matchedAssigned) {
        poskoId = matchedAssigned.id;
        poskoName = matchedAssigned.name;
        hubName = sanitizeText(matchedAssigned.name, FIELD_LIMITS.nameMax);
        hubType = resolveDefaultHubTypeForPosko(matchedAssigned, assignments, hubType);
      }
    } else {
      const matchedKnown = matchPoskoByName(rawHubName, hubType, options.registeredLocations);
      if (matchedKnown) {
        poskoId = matchedKnown.id;
        poskoName = matchedKnown.name;
        hubName = sanitizeText(matchedKnown.name, FIELD_LIMITS.nameMax);
        if (isPassengerLocationType(matchedKnown.type)) {
          hubType = matchedKnown.type;
        }
      } else if (!hubName) {
        hubName = `${hubType} Utama Banten`;
      }
    }

    const arrivals = clampNonNegativeInt(item.arrivals, FIELD_LIMITS.passengerMax);
    const departures = clampNonNegativeInt(item.departures, FIELD_LIMITS.passengerMax);
    const vehiclesIn =
      hubType === 'Terminal' || hubType === 'Stasiun' || hubType === 'Bandara'
        ? clampNonNegativeInt(item.vehiclesIn, FIELD_LIMITS.vehicleMax)
        : 0;
    const vehiclesOut =
      hubType === 'Terminal' || hubType === 'Stasiun' || hubType === 'Bandara'
        ? clampNonNegativeInt(item.vehiclesOut, FIELD_LIMITS.vehicleMax)
        : 0;
    const asdpRoda2 =
      hubType === 'Pelabuhan'
        ? clampNonNegativeInt(item.asdpRoda2, FIELD_LIMITS.vehicleMax)
        : 0;
    const asdpRoda4 =
      hubType === 'Pelabuhan'
        ? clampNonNegativeInt(item.asdpRoda4, FIELD_LIMITS.vehicleMax)
        : 0;

    const reporterName =
      sanitizeText(String(item.reporterName || ''), FIELD_LIMITS.nameMax) ||
      sanitizeText(options.defaultReporterName || 'Petugas Pendataan', FIELD_LIMITS.nameMax);

    return {
      id: `imp_${Date.now()}_${idx}`,
      selected: true,
      hubType,
      hubName,
      poskoId,
      poskoName,
      logDate: normalizeLogDate(item.logDate, defaultDate),
      shift: normalizeShift(item.shift, options.shiftOptions, options.defaultShift),
      arrivals,
      departures,
      vehiclesIn,
      vehiclesOut,
      asdpRoda2,
      asdpRoda4,
      reporterName,
      notes: sanitizeText(String(item.notes || ''), FIELD_LIMITS.notesMax),
      confidenceNote: sanitizeText(String(item.confidenceNote || ''), 200),
    };
  });
}

async function compressImageBlobToPayload(
  blob: Blob
): Promise<{ dataUrl: string; base64: string; mimeType: string }> {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal membaca gambar screenshot.'));
      el.src = objectUrl;
    });

    const maxDim = 1600;
    let targetW = img.naturalWidth || img.width || 1000;
    let targetH = img.naturalHeight || img.height || 1000;
    if (targetW > maxDim || targetH > maxDim) {
      const ratio = Math.min(maxDim / targetW, maxDim / targetH);
      targetW = Math.max(1, Math.round(targetW * ratio));
      targetH = Math.max(1, Math.round(targetH * ratio));
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser tidak mendukung pengolahan gambar canvas.');
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Try PNG first if compact, otherwise JPEG 0.9 for sharp crisp OCR of numbers
    let dataUrl = canvas.toDataURL('image/png');
    let mimeType = 'image/png';
    if (dataUrl.length > 3_200_000) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.9);
      mimeType = 'image/jpeg';
    }

    const base64 = dataUrl.split(',')[1] || '';
    return { dataUrl, base64, mimeType };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function callServerExtractApi(payload: {
  mode: 'image' | 'text';
  imageBase64?: string;
  mimeType?: string;
  text?: string;
  fileName?: string;
  options: PassengerSmartExtractOptions;
}): Promise<{ summary: string; entries: ExtractedPassengerDraft[] }> {
  const knownLocations = payload.options.registeredLocations.slice(0, 60).map((p) => ({
    name: p.name,
    hubType: p.type,
  }));
  const assignedLocations = payload.options.assignedPoskos.slice(0, 20).map((p) => ({
    name: p.name,
    hubType: p.type,
  }));

  const response = await fetch('/api/passenger-extract', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mode: payload.mode,
      imageBase64: payload.imageBase64,
      mimeType: payload.mimeType,
      text: payload.text,
      fileName: payload.fileName,
      knownLocations,
      assignedLocations,
      shiftOptions: payload.options.shiftOptions,
      defaultDate: payload.options.defaultDate || getTodayDateString(),
      defaultReporterName: payload.options.defaultReporterName,
    }),
  });

  const data = (await response.json().catch(() => ({}))) as {
    error?: string;
    summary?: string;
    entries?: RawServerExtractedEntry[];
  };

  if (!response.ok) {
    throw new Error(data.error || `Gagal mengekstrak data (HTTP ${response.status}).`);
  }

  const rawEntries = Array.isArray(data.entries) ? data.entries : [];
  if (rawEntries.length === 0) {
    throw new Error(
      'Tidak ditemukan angka data penumpang/kendaraan yang valid pada sumber tersebut. Pastikan tabel, angka, atau teks laporan terlihat jelas.'
    );
  }

  return {
    summary: data.summary || `Berhasil mengekstrak ${rawEntries.length} baris laporan.`,
    entries: normalizeServerEntries(rawEntries, payload.options),
  };
}

async function extractTextFromSpreadsheet(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);

  const lines: string[] = [];
  for (const ws of wb.worksheets) {
    lines.push(`=== SHEET: ${ws.name} ===`);
    let rowCount = 0;
    ws.eachRow({ includeEmpty: false }, (row) => {
      if (rowCount >= 400) return;
      const cells: string[] = [];
      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        const resolved =
          cell.value && typeof cell.value === 'object' && 'result' in cell.value
            ? cell.value.result
            : cell.value;
        let text = '';
        if (resolved instanceof Date) {
          text = resolved.toISOString().slice(0, 10);
        } else if (resolved && typeof resolved === 'object' && 'richText' in resolved) {
          text = (resolved.richText as Array<{ text: string }>).map((r) => r.text).join('');
        } else if (resolved !== null && resolved !== undefined) {
          text = String(resolved);
        }
        cells[colNumber - 1] = text.replace(/\s+/g, ' ').trim();
      });
      if (cells.some(Boolean)) {
        lines.push(cells.join(' | '));
        rowCount += 1;
      }
    });
  }
  return lines.join('\n');
}

async function extractTextFromDocx(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const htmlResult = await mammoth.convertToHtml({ arrayBuffer: buffer });
  const parser = new DOMParser();
  const doc = parser.parseFromString(htmlResult.value, 'text/html');
  const lines: string[] = [];

  doc.body.childNodes.forEach((node) => {
    if (node instanceof HTMLTableElement) {
      node.querySelectorAll('tr').forEach((tr) => {
        const cells = Array.from(tr.querySelectorAll('th, td')).map((td) =>
          (td.textContent || '').replace(/\s+/g, ' ').trim()
        );
        if (cells.some(Boolean)) {
          lines.push(cells.join(' | '));
        }
      });
    } else {
      const txt = (node.textContent || '').replace(/\s+/g, ' ').trim();
      if (txt) lines.push(txt);
    }
  });

  if (lines.length > 0) return lines.join('\n');
  const raw = await mammoth.extractRawText({ arrayBuffer: buffer });
  return raw.value || '';
}

async function extractFromPdfFile(
  file: File
): Promise<{ kind: 'text'; text: string } | { kind: 'image'; blob: Blob }> {
  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url
  ).toString();

  const buffer = await file.arrayBuffer();
  const doc = await pdfjsLib.getDocument({ data: new Uint8Array(buffer) }).promise;
  const maxPages = Math.min(doc.numPages, 8);
  const pageLines: string[] = [];

  for (let p = 1; p <= maxPages; p++) {
    const page = await doc.getPage(p);
    const textContent = await page.getTextContent();
    const spans: Array<{ str: string; x: number; y: number }> = [];
    for (const item of textContent.items) {
      if ('str' in item && item.str.trim()) {
        spans.push({
          str: item.str,
          x: item.transform[4],
          y: item.transform[5],
        });
      }
    }

    spans.sort((a, b) => b.y - a.y || a.x - b.x);
    const grouped: Array<{ y: number; items: Array<{ str: string; x: number }> }> = [];
    for (const sp of spans) {
      const row = grouped.find((g) => Math.abs(g.y - sp.y) <= 4.5);
      if (row) {
        row.items.push({ str: sp.str, x: sp.x });
      } else {
        grouped.push({ y: sp.y, items: [{ str: sp.str, x: sp.x }] });
      }
    }

    if (grouped.length > 0) {
      pageLines.push(`--- Halaman ${p} ---`);
      for (const g of grouped) {
        const lineTxt = g.items
          .sort((a, b) => a.x - b.x)
          .map((it) => it.str.trim())
          .join(' | ');
        if (lineTxt) pageLines.push(lineTxt);
      }
    }
  }

  const combinedText = pageLines.join('\n').trim();
  if (combinedText.length >= 40) {
    return { kind: 'text', text: combinedText };
  }

  // Fallback for scanned PDF: render page 1 as PNG image so multimodal Gemini reads it visually
  const page1 = await doc.getPage(1);
  const viewport = page1.getViewport({ scale: 1.8 });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('PDF tidak memiliki lapisan teks yang bisa dibaca.');
  }
  await page1.render({ canvasContext: ctx, viewport, canvas }).promise;
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Gagal merender halaman PDF ke gambar.'))),
      'image/png'
    );
  });
  return { kind: 'image', blob };
}

export async function extractPassengerFromImageBlob(
  blob: Blob,
  options: PassengerSmartExtractOptions,
  fileName?: string
): Promise<PassengerSmartExtractResult> {
  const { dataUrl, base64, mimeType } = await compressImageBlobToPayload(blob);
  const res = await callServerExtractApi({
    mode: 'image',
    imageBase64: base64,
    mimeType,
    fileName,
    options,
  });
  return {
    ...res,
    sourceKind: 'screenshot',
    fileName,
    previewImageDataUrl: dataUrl,
  };
}

export async function extractPassengerFromText(
  rawText: string,
  options: PassengerSmartExtractOptions,
  fileName?: string
): Promise<PassengerSmartExtractResult> {
  const cleaned = rawText.trim();
  if (!cleaned) {
    throw new Error('Tempelkan teks laporan terlebih dahulu sebelum mengekstrak.');
  }
  const res = await callServerExtractApi({
    mode: 'text',
    text: cleaned,
    fileName,
    options,
  });
  return {
    ...res,
    sourceKind: 'text',
    fileName,
  };
}

export async function extractPassengerFromFile(
  file: File,
  options: PassengerSmartExtractOptions
): Promise<PassengerSmartExtractResult> {
  const ext = (file.name.split('.').pop() || '').toLowerCase();

  if (
    file.type.startsWith('image/') ||
    ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif'].includes(ext)
  ) {
    const res = await extractPassengerFromImageBlob(file, options, file.name);
    return { ...res, sourceKind: 'file' };
  }

  if (ext === 'xlsx' || ext === 'xls') {
    const text = await extractTextFromSpreadsheet(file);
    if (!text.trim()) {
      throw new Error('File Excel kosong atau tidak mengandung data tabel.');
    }
    const res = await callServerExtractApi({
      mode: 'text',
      text,
      fileName: file.name,
      options,
    });
    return { ...res, sourceKind: 'file', fileName: file.name };
  }

  if (ext === 'csv' || ext === 'txt') {
    const text = await file.text();
    if (!text.trim()) {
      throw new Error('File teks/CSV kosong.');
    }
    const res = await callServerExtractApi({
      mode: 'text',
      text,
      fileName: file.name,
      options,
    });
    return { ...res, sourceKind: 'file', fileName: file.name };
  }

  if (ext === 'docx') {
    const text = await extractTextFromDocx(file);
    if (!text.trim()) {
      throw new Error('File Word (.docx) kosong atau tidak terbaca.');
    }
    const res = await callServerExtractApi({
      mode: 'text',
      text,
      fileName: file.name,
      options,
    });
    return { ...res, sourceKind: 'file', fileName: file.name };
  }

  if (ext === 'pdf') {
    const pdfData = await extractFromPdfFile(file);
    if (pdfData.kind === 'image') {
      const res = await extractPassengerFromImageBlob(pdfData.blob, options, file.name);
      return { ...res, sourceKind: 'file' };
    }
    const res = await callServerExtractApi({
      mode: 'text',
      text: pdfData.text,
      fileName: file.name,
      options,
    });
    return { ...res, sourceKind: 'file', fileName: file.name };
  }

  throw new Error(
    `Format file ".${ext || 'tidak dikenal'}" belum didukung. Gunakan XLSX, CSV, PDF, DOCX, TXT, atau gambar screenshot (PNG/JPG/WEBP).`
  );
}
