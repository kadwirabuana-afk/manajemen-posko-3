import ExcelJS from 'exceljs';
import {toPng} from 'html-to-image';
import type {
  NataruComparisonFilters,
  NataruComparisonResult,
} from './nataruComparisonData';

function formatNumOrDash(val: number | null | undefined, emptyText = '-'): number | string {
  if (val === null || val === undefined) return emptyText;
  return val;
}

export async function exportNataruRecapToExcel({
  result,
  filters,
  periodLabel,
  metricLabel,
}: {
  result: NataruComparisonResult;
  filters: NataruComparisonFilters;
  periodLabel: string;
  metricLabel: string;
}): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'PoskoLalin Dishub Provinsi Banten';
  wb.created = new Date();

  const ws = wb.addWorksheet('Rekap Nataru 2025 vs 2026', {
    pageSetup: {
      paperSize: 9, // A4
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  });

  ws.columns = [
    {width: 6},  // A: No
    {width: 34}, // B: Simpul (2025)
    {width: 26}, // C: Titik Map
    {width: 14}, // D: 2025 Masuk
    {width: 14}, // E: 2025 Keluar
    {width: 15}, // F: 2025 Jumlah
    {width: 15}, // G: 2026 Masuk
    {width: 15}, // H: 2026 Keluar
    {width: 16}, // I: 2026 Jumlah
    {width: 14}, // J: Selisih
    {width: 11}, // K: %
    {width: 24}, // L: Keterangan
  ];

  // Title banner
  ws.mergeCells('A1:L1');
  const titleCell = ws.getCell('A1');
  titleCell.value = 'DATA PENUMPANG DAN JALUR LINTAS TOL NATARU 2026 — DISHUB PROVINSI BANTEN';
  titleCell.font = {name: 'Calibri', size: 13, bold: true, color: {argb: 'FFFFFFFF'}};
  titleCell.fill = {type: 'pattern', pattern: 'solid', fgColor: {argb: 'FF2B1D18'}};
  titleCell.alignment = {vertical: 'middle', horizontal: 'center'};
  ws.getRow(1).height = 28;

  ws.mergeCells('A2:L2');
  const subCell = ws.getCell('A2');
  subCell.value = `Periode: ${periodLabel} | Indikator: ${metricLabel} | Simpul: ${filters.group} | Diunduh: ${new Date().toLocaleString('id-ID')}`;
  subCell.font = {name: 'Calibri', size: 10, italic: true, color: {argb: 'FF475569'}};
  subCell.alignment = {vertical: 'middle', horizontal: 'center'};
  ws.getRow(2).height = 20;

  // Header rows (Row 4 & Row 5)
  ws.mergeCells('A4:A5');
  ws.mergeCells('B4:B5');
  ws.mergeCells('C4:C5');
  ws.mergeCells('D4:F4');
  ws.mergeCells('G4:I4');
  ws.mergeCells('J4:J5');
  ws.mergeCells('K4:K5');
  ws.mergeCells('L4:L5');

  ws.getCell('A4').value = 'No';
  ws.getCell('B4').value = 'Simpul (Data 2025)';
  ws.getCell('C4').value = 'Titik Map (Aplikasi)';
  ws.getCell('D4').value = '2025';
  ws.getCell('G4').value = 'Tahun Ini (2026)';
  ws.getCell('J4').value = 'Selisih';
  ws.getCell('K4').value = '%';
  ws.getCell('L4').value = 'Keterangan';

  ws.getCell('D5').value = 'Masuk';
  ws.getCell('E5').value = 'Keluar';
  ws.getCell('F5').value = 'Jumlah';
  ws.getCell('G5').value = 'Masuk';
  ws.getCell('H5').value = 'Keluar';
  ws.getCell('I5').value = 'Jumlah';

  const headerBorder: Partial<ExcelJS.Borders> = {
    top: {style: 'thin', color: {argb: 'FFCBD5E1'}},
    left: {style: 'thin', color: {argb: 'FFCBD5E1'}},
    bottom: {style: 'thin', color: {argb: 'FFCBD5E1'}},
    right: {style: 'thin', color: {argb: 'FFCBD5E1'}},
  };

  for (const rowNum of [4, 5]) {
    const r = ws.getRow(rowNum);
    r.height = 22;
    r.eachCell({includeEmpty: true}, (cell, colIdx) => {
      if (colIdx > 12) return;
      const is2025Col = colIdx >= 4 && colIdx <= 6;
      const is2026Col = colIdx >= 7 && colIdx <= 9;
      cell.font = {name: 'Calibri', size: 10, bold: true, color: {argb: 'FFFFFFFF'}};
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: {argb: is2025Col ? 'FF475569' : is2026Col ? 'FFC23B26' : 'FF1E293B'},
      };
      cell.alignment = {vertical: 'middle', horizontal: 'center', wrapText: true};
      cell.border = headerBorder;
    });
  }

  const numFmt = '#,##0';
  const applyDataStyle = (
    row: ExcelJS.Row,
    opts?: {isGroup?: boolean; isSubtotal?: boolean; isGrand?: boolean; diffVal?: number | null}
  ) => {
    row.height = opts?.isGrand ? 24 : opts?.isGroup ? 21 : 19;
    row.eachCell({includeEmpty: true}, (cell, colIdx) => {
      if (colIdx > 12) return;
      cell.border = headerBorder;
      cell.font = {
        name: 'Calibri',
        size: 10,
        bold: Boolean(opts?.isGroup || opts?.isSubtotal || opts?.isGrand),
        color: {
          argb: opts?.isGrand
            ? 'FFFFFFFF'
            : colIdx === 10 || colIdx === 11
              ? opts?.diffVal !== null && opts?.diffVal !== undefined
                ? opts.diffVal > 0
                  ? 'FF15803D'
                  : opts.diffVal < 0
                    ? 'FFB91C1C'
                    : 'FF475569'
                : 'FF64748B'
              : 'FF0F172A',
        },
      };

      if (opts?.isGrand) {
        cell.fill = {type: 'pattern', pattern: 'solid', fgColor: {argb: 'FF2B1D18'}};
      } else if (opts?.isGroup) {
        cell.fill = {type: 'pattern', pattern: 'solid', fgColor: {argb: 'FFF1F5F9'}};
      } else if (opts?.isSubtotal) {
        cell.fill = {type: 'pattern', pattern: 'solid', fgColor: {argb: 'FFFEF3C7'}};
      }

      if (colIdx === 1 || colIdx === 11) {
        cell.alignment = {vertical: 'middle', horizontal: 'center'};
      } else if (colIdx >= 4 && colIdx <= 10) {
        cell.alignment = {vertical: 'middle', horizontal: typeof cell.value === 'number' ? 'right' : 'center'};
        if (typeof cell.value === 'number') {
          cell.numFmt = numFmt;
        }
      } else {
        cell.alignment = {vertical: 'middle', horizontal: 'left', wrapText: true};
      }
    });
  };

  let curRow = 6;
  for (const group of result.recapGroups) {
    ws.mergeCells(`A${curRow}:L${curRow}`);
    const grpCell = ws.getCell(`A${curRow}`);
    grpCell.value = group.title;
    applyDataStyle(ws.getRow(curRow), {isGroup: true});
    curRow += 1;

    for (const r of group.rows) {
      const noData26 = !r.y2026.hasData;
      const excelRow = ws.getRow(curRow);
      excelRow.values = [
        r.no,
        r.node.name2025,
        r.mapMatch.presetCode ? `${r.mapMatch.presetCode} · ${r.mapMatch.mapName}` : r.mapMatch.mapName,
        formatNumOrDash(r.y2025.masuk),
        formatNumOrDash(r.y2025.keluar),
        formatNumOrDash(r.y2025.jumlah),
        noData26 ? 'belum ada data' : formatNumOrDash(r.y2026.masuk),
        noData26 ? 'belum ada data' : formatNumOrDash(r.y2026.keluar),
        noData26 ? 'belum ada data' : formatNumOrDash(r.y2026.jumlah),
        r.selisih === null ? 'belum ada data' : r.selisih,
        r.pctDisplay,
        r.keterangan,
      ];
      applyDataStyle(excelRow, {diffVal: r.selisih});
      curRow += 1;
    }

    const sub = group.subtotal;
    const subNo26 = !sub.y2026.hasData;
    const subRow = ws.getRow(curRow);
    subRow.values = [
      '',
      `TOTAL ${group.roman}. ${group.groupId.toUpperCase()}`,
      '',
      formatNumOrDash(sub.y2025.masuk),
      formatNumOrDash(sub.y2025.keluar),
      formatNumOrDash(sub.y2025.jumlah),
      subNo26 ? 'belum ada data' : formatNumOrDash(sub.y2026.masuk),
      subNo26 ? 'belum ada data' : formatNumOrDash(sub.y2026.keluar),
      subNo26 ? 'belum ada data' : formatNumOrDash(sub.y2026.jumlah),
      sub.selisih === null ? 'belum ada data' : sub.selisih,
      sub.pctDisplay,
      sub.keterangan,
    ];
    applyDataStyle(subRow, {isSubtotal: true, diffVal: sub.selisih});
    curRow += 1;
  }

  // Grand total
  const g = result.grandTotal;
  const gNo26 = !g.y2026.hasData;
  const grandRow = ws.getRow(curRow);
  grandRow.values = [
    '',
    'TOTAL (I+II+III+IV)',
    `${result.activeNodes.length} simpul`,
    formatNumOrDash(g.y2025.masuk),
    formatNumOrDash(g.y2025.keluar),
    formatNumOrDash(g.y2025.jumlah),
    gNo26 ? 'belum ada data' : formatNumOrDash(g.y2026.masuk),
    gNo26 ? 'belum ada data' : formatNumOrDash(g.y2026.keluar),
    gNo26 ? 'belum ada data' : formatNumOrDash(g.y2026.jumlah),
    g.selisih === null ? 'belum ada data' : g.selisih,
    g.pctDisplay,
    g.keterangan,
  ];
  applyDataStyle(grandRow, {isGrand: true, diffVal: g.selisih});

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Rekap-Nataru-2025-vs-2026-${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Render an SVG chart element into a high-resolution PNG file and trigger browser download.
 */
export async function downloadSvgChartAsPng({
  svgElement,
  title,
  subtitle,
  filename,
  isDark = false,
}: {
  svgElement: SVGSVGElement | null;
  title: string;
  subtitle?: string;
  filename: string;
  isDark?: boolean;
}): Promise<boolean> {
  if (!svgElement) return false;

  const clone = svgElement.cloneNode(true) as SVGSVGElement;
  const vb = svgElement.viewBox.baseVal;
  const width = (vb && vb.width) || svgElement.clientWidth || 760;
  const height = (vb && vb.height) || svgElement.clientHeight || 320;
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));
  if (!clone.getAttribute('xmlns')) {
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  }

  // Inline computed text/stroke colors onto cloned nodes so standalone SVG renders cleanly
  const srcNodes = svgElement.querySelectorAll('*');
  const dstNodes = clone.querySelectorAll('*');
  srcNodes.forEach((src, i) => {
    const dst = dstNodes[i] as SVGElement | undefined;
    if (!dst) return;
    const cs = window.getComputedStyle(src);
    if (src.tagName.toLowerCase() === 'text') {
      dst.style.fill = cs.fill;
      dst.style.fontFamily = 'Plus Jakarta Sans, system-ui, sans-serif';
      dst.style.fontSize = cs.fontSize;
      dst.style.fontWeight = cs.fontWeight;
    }
  });

  const serializer = new XMLSerializer();
  const svgStr = serializer.serializeToString(clone);
  const svgBlob = new Blob([svgStr], {type: 'image/svg+xml;charset=utf-8'});
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = svgUrl;
    });

    const scale = 2;
    const padX = 28;
    const headerH = subtitle ? 64 : 46;
    const padBottom = 20;
    const canvas = document.createElement('canvas');
    canvas.width = (width + padX * 2) * scale;
    canvas.height = (height + headerH + padBottom) * scale;

    const ctx = canvas.getContext('2d');
    if (!ctx) return false;
    ctx.scale(scale, scale);

    // Background card
    ctx.fillStyle = isDark ? '#18181D' : '#FFFFFF';
    ctx.fillRect(0, 0, width + padX * 2, height + headerH + padBottom);

    // Title + subtitle
    ctx.fillStyle = isDark ? '#F1F5F9' : '#1E293B';
    ctx.font = 'bold 16px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(title, padX, 28);

    if (subtitle) {
      ctx.fillStyle = isDark ? '#94A3B8' : '#64748B';
      ctx.font = '12px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(subtitle, padX, 48);
    }

    ctx.drawImage(img, padX, headerH, width, height);

    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png', 1)
    );
    if (!pngBlob) return false;

    const pngUrl = URL.createObjectURL(pngBlob);
    const a = document.createElement('a');
    a.href = pngUrl;
    a.download = filename.endsWith('.png') ? filename : `${filename}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(pngUrl);
    return true;
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

/**
 * Capture the entire Nataru 2026 dashboard container into a crisp PNG screenshot.
 */
export async function downloadElementScreenshotAsPng({
  element,
  filename,
  isDark = false,
}: {
  element: HTMLElement | null;
  filename: string;
  isDark?: boolean;
}): Promise<boolean> {
  if (!element) return false;

  const dataUrl = await toPng(element, {
    pixelRatio: 2,
    skipFonts: true,
    backgroundColor: isDark ? '#141418' : '#FBF7F4',
    filter: (node) => {
      if (node instanceof HTMLElement && node.dataset.noScreenshot === 'true') {
        return false;
      }
      return true;
    },
  });

  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename.endsWith('.png') ? filename : `${filename}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  return true;
}
