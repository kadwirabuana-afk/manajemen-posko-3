import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  CheckCircle2,
  ClipboardPaste,
  FileSpreadsheet,
  FileUp,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type { Posko, PoskoAssignment } from '../types/posko';
import {
  extractPassengerFromFile,
  extractPassengerFromImageBlob,
  extractPassengerFromText,
  type ExtractedPassengerDraft,
  type PassengerSmartExtractOptions,
} from '../services/passengerSmartExtractor';

export type SmartImportInputMode = 'file' | 'screenshot' | 'text';

interface PassengerSmartImportSectionProps {
  isExpanded: boolean;
  onToggleExpand: () => void;
  initialMode?: SmartImportInputMode | null;
  disabled?: boolean;
  registeredLocations: Posko[];
  assignedPoskos: Posko[];
  assignments: PoskoAssignment[];
  isAdmin: boolean;
  shiftOptions: string[];
  defaultShift?: string;
  defaultReporterName: string;
  onApplyEntry: (entry: ExtractedPassengerDraft) => void;
  onSaveBatch: (entries: ExtractedPassengerDraft[]) => Promise<void>;
}

export function PassengerSmartImportSection({
  isExpanded,
  onToggleExpand,
  initialMode,
  disabled = false,
  registeredLocations,
  assignedPoskos,
  assignments,
  isAdmin,
  shiftOptions,
  defaultShift,
  defaultReporterName,
  onApplyEntry,
  onSaveBatch,
}: PassengerSmartImportSectionProps) {
  const [mode, setMode] = useState<SmartImportInputMode>(initialMode || 'file');
  const [pastedText, setPastedText] = useState('');
  const [screenshotPreview, setScreenshotPreview] = useState<string | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isSavingBatch, setIsSavingBatch] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [extractSummary, setExtractSummary] = useState<string | null>(null);
  const [extractedEntries, setExtractedEntries] = useState<ExtractedPassengerDraft[]>([]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const screenshotInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (initialMode) {
      setMode(initialMode);
    }
  }, [initialMode]);

  const extractOptions: PassengerSmartExtractOptions = {
    registeredLocations,
    assignedPoskos,
    assignments,
    isAdmin,
    shiftOptions,
    defaultShift,
    defaultReporterName,
  };

  const handleExtractedResult = (summary: string, entries: ExtractedPassengerDraft[], previewImg?: string) => {
    setExtractSummary(summary);
    setExtractedEntries(entries);
    if (previewImg) {
      setScreenshotPreview(previewImg);
    }
    if (entries.length === 1) {
      onApplyEntry(entries[0]);
    }
  };

  const processFile = async (file: File) => {
    if (disabled) return;
    setExtractError(null);
    setExtractSummary(null);
    setSelectedFileName(file.name);
    setIsExtracting(true);
    try {
      const res = await extractPassengerFromFile(file, extractOptions);
      handleExtractedResult(res.summary, res.entries, res.previewImageDataUrl);
    } catch (err) {
      setExtractError(err instanceof Error ? err.message : 'Gagal membaca file.');
    } finally {
      setIsExtracting(false);
    }
  };

  const processScreenshotBlob = async (blob: Blob, name = 'screenshot.png') => {
    if (disabled) return;
    setExtractError(null);
    setExtractSummary(null);
    setSelectedFileName(name);
    setIsExtracting(true);
    try {
      const res = await extractPassengerFromImageBlob(blob, extractOptions, name);
      handleExtractedResult(res.summary, res.entries, res.previewImageDataUrl);
    } catch (err) {
      setExtractError(err instanceof Error ? err.message : 'Gagal membaca screenshot.');
    } finally {
      setIsExtracting(false);
    }
  };

  const processPastedText = async (textOverride?: string) => {
    if (disabled) return;
    const textToParse = (textOverride ?? pastedText).trim();
    if (!textToParse) {
      setExtractError('Tempelkan teks laporan WhatsApp, tabel, atau rekap angka terlebih dahulu.');
      return;
    }
    setExtractError(null);
    setExtractSummary(null);
    setIsExtracting(true);
    try {
      const res = await extractPassengerFromText(textToParse, extractOptions);
      handleExtractedResult(res.summary, res.entries);
    } catch (err) {
      setExtractError(err instanceof Error ? err.message : 'Gagal mengekstrak teks.');
    } finally {
      setIsExtracting(false);
    }
  };

  const handlePasteEvent = (e: React.ClipboardEvent) => {
    if (disabled || isExtracting) return;
    const items = e.clipboardData?.items;
    if (items) {
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            setMode('screenshot');
            void processScreenshotBlob(blob, 'clipboard-screenshot.png');
            return;
          }
        }
      }
    }
  };

  const handleReadClipboardButton = async (target: 'screenshot' | 'text') => {
    setExtractError(null);
    if (!navigator.clipboard) {
      setExtractError('Browser tidak mengizinkan akses clipboard otomatis. Tekan Ctrl+V langsung pada area di bawah.');
      return;
    }
    try {
      if (target === 'text') {
        const txt = await navigator.clipboard.readText();
        if (!txt.trim()) {
          setExtractError('Clipboard tidak berisi teks.');
          return;
        }
        setPastedText(txt);
        return;
      }
      if (navigator.clipboard.read) {
        const clipItems = await navigator.clipboard.read();
        for (const clipItem of clipItems) {
          const imgType = clipItem.types.find((t) => t.startsWith('image/'));
          if (imgType) {
            const blob = await clipItem.getType(imgType);
            await processScreenshotBlob(blob, 'clipboard-screenshot.png');
            return;
          }
        }
      }
      setExtractError('Tidak ada gambar screenshot di clipboard. Tekan Ctrl+V atau unggah file gambar.');
    } catch {
      setExtractError(
        target === 'screenshot'
          ? 'Izin clipboard ditolak browser. Gunakan Ctrl+V langsung pada kotak atau pilih gambar dari galeri.'
          : 'Izin clipboard ditolak browser. Tekan Ctrl+V di kolom teks.'
      );
    }
  };

  const selectedCount = extractedEntries.filter((e) => e.selected).length;

  const handleBatchSubmit = async () => {
    const picked = extractedEntries.filter((e) => e.selected);
    if (picked.length === 0) return;
    setIsSavingBatch(true);
    setExtractError(null);
    try {
      await onSaveBatch(picked);
    } catch (err) {
      setExtractError(err instanceof Error ? err.message : 'Gagal menyimpan data hasil impor.');
    } finally {
      setIsSavingBatch(false);
    }
  };

  const renderEntryMetrics = (entry: ExtractedPassengerDraft) => {
    const totalPax = entry.arrivals + entry.departures;
    if (entry.hubType === 'Pelabuhan') {
      return `Pejalan Kaki: ${entry.arrivals.toLocaleString('id-ID')} · Dlm Kend: ${entry.departures.toLocaleString('id-ID')} · R2: ${entry.asdpRoda2.toLocaleString('id-ID')} · R≥4: ${entry.asdpRoda4.toLocaleString('id-ID')}`;
    }
    if (entry.hubType === 'Toll') {
      return `Kend. Keluar: ${entry.arrivals.toLocaleString('id-ID')} · Kend. Masuk: ${entry.departures.toLocaleString('id-ID')} · Total: ${totalPax.toLocaleString('id-ID')}`;
    }
    const vehLabel = entry.hubType === 'Stasiun' ? 'KA' : entry.hubType === 'Bandara' ? 'Pswt' : 'Bus';
    return `${vehLabel} Dtg/Brkt: ${entry.vehiclesIn.toLocaleString('id-ID')}/${entry.vehiclesOut.toLocaleString('id-ID')} · Pnp Turun/Naik: ${entry.arrivals.toLocaleString('id-ID')}/${entry.departures.toLocaleString('id-ID')}`;
  };

  return (
    <div
      onPaste={handlePasteEvent}
      className="rounded-xl border border-sky-200 dark:border-sky-800/70 bg-sky-50/70 dark:bg-sky-950/25 overflow-hidden"
    >
      <button
        type="button"
        onClick={onToggleExpand}
        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-sky-100/60 dark:hover:bg-sky-900/30 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
              Isi Otomatis dari File, Screenshot, atau Copy-Paste Teks
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
              Unggah XLSX/CSV/PDF/DOCX, tempel screenshot (Ctrl+V), atau paste laporan WhatsApp
            </div>
          </div>
        </div>
        <span className="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-white dark:bg-[#24242C] text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800 shrink-0">
          {isExpanded ? 'Tutup' : 'Buka'}
        </span>
      </button>

      {isExpanded && (
        <div className="px-3.5 pb-3.5 pt-2 border-t border-sky-200/80 dark:border-sky-800/60 space-y-3 bg-white/80 dark:bg-[#1A1A20]">
          {/* Mode Switcher */}
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              disabled={disabled || isExtracting}
              onClick={() => setMode('file')}
              className={`min-h-[40px] px-2 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 border transition-colors cursor-pointer ${
                mode === 'file'
                  ? 'bg-sky-700 text-white border-sky-700'
                  : 'bg-white dark:bg-[#24242C] text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
              <span>File</span>
            </button>
            <button
              type="button"
              disabled={disabled || isExtracting}
              onClick={() => setMode('screenshot')}
              className={`min-h-[40px] px-2 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 border transition-colors cursor-pointer ${
                mode === 'screenshot'
                  ? 'bg-sky-700 text-white border-sky-700'
                  : 'bg-white dark:bg-[#24242C] text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Camera className="w-3.5 h-3.5 shrink-0" />
              <span>Screenshot</span>
            </button>
            <button
              type="button"
              disabled={disabled || isExtracting}
              onClick={() => setMode('text')}
              className={`min-h-[40px] px-2 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 border transition-colors cursor-pointer ${
                mode === 'text'
                  ? 'bg-sky-700 text-white border-sky-700'
                  : 'bg-white dark:bg-[#24242C] text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <ClipboardPaste className="w-3.5 h-3.5 shrink-0" />
              <span>Paste Teks</span>
            </button>
          </div>

          {/* Mode 1: File */}
          {mode === 'file' && (
            <div className="space-y-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv,.pdf,.docx,.txt,.png,.jpg,.jpeg,.webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) void processFile(file);
                }}
              />
              <button
                type="button"
                disabled={disabled || isExtracting}
                onClick={() => fileInputRef.current?.click()}
                className="w-full min-h-[72px] px-4 py-3 rounded-xl border-2 border-dashed border-sky-300 dark:border-sky-700 bg-sky-50/50 dark:bg-sky-950/30 hover:bg-sky-100/60 dark:hover:bg-sky-900/40 disabled:opacity-50 flex flex-col items-center justify-center gap-1 text-center transition-colors cursor-pointer"
              >
                {isExtracting ? (
                  <>
                    <Loader2 className="w-5 h-5 text-sky-700 dark:text-sky-400 animate-spin" />
                    <span className="text-xs font-semibold text-sky-900 dark:text-sky-200">
                      Membaca &amp; mengekstrak {selectedFileName || 'file'}...
                    </span>
                  </>
                ) : (
                  <>
                    <FileUp className="w-5 h-5 text-sky-700 dark:text-sky-400" />
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                      Pilih File Laporan (XLSX, CSV, PDF, DOCX, TXT, atau Gambar)
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {selectedFileName
                        ? `Terakhir dipilih: ${selectedFileName}`
                        : 'Mendukung laporan tunggal maupun rekap multi-simpul'}
                    </span>
                  </>
                )}
              </button>
            </div>
          )}

          {/* Mode 2: Screenshot */}
          {mode === 'screenshot' && (
            <div className="space-y-2.5">
              <input
                ref={screenshotInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) void processScreenshotBlob(file, file.name);
                }}
              />
              <div className="p-3 rounded-xl border-2 border-dashed border-sky-300 dark:border-sky-700 bg-sky-50/50 dark:bg-sky-950/30 space-y-2.5 text-center">
                {screenshotPreview ? (
                  <div className="relative inline-block max-w-full">
                    <img
                      src={screenshotPreview}
                      alt="Pratinjau screenshot laporan"
                      className="max-h-40 rounded-lg border border-slate-200 dark:border-slate-700 mx-auto object-contain bg-white"
                    />
                  </div>
                ) : (
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Tekan <strong>Ctrl+V</strong> untuk menempel screenshot langsung, atau pilih gambar dari perangkat:
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={disabled || isExtracting}
                    onClick={() => screenshotInputRef.current?.click()}
                    className="min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg bg-sky-700 hover:bg-sky-800 text-white inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    {isExtracting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    <span>{isExtracting ? 'Mengekstrak...' : 'Pilih Gambar / Galeri'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={disabled || isExtracting}
                    onClick={() => void handleReadClipboardButton('screenshot')}
                    className="min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg bg-white dark:bg-[#24242C] text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    <ClipboardPaste className="w-3.5 h-3.5" />
                    <span>Tempel Screenshot</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Mode 3: Paste Text */}
          {mode === 'text' && (
            <div className="space-y-2">
              <textarea
                rows={4}
                disabled={disabled || isExtracting}
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                placeholder={
                  'Tempelkan teks laporan di sini, contoh:\nLaporan Terminal Pakupatan, 18 Maret 2026 Shift I\nBus Datang: 48 | Bus Berangkat: 52\nPenumpang Turun: 640 | Penumpang Naik: 715'
                }
                className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={disabled || isExtracting}
                    onClick={() => void handleReadClipboardButton('text')}
                    className="min-h-[38px] px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-white dark:bg-[#24242C] text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ClipboardPaste className="w-3.5 h-3.5" />
                    <span>Tempel Clipboard</span>
                  </button>
                  {pastedText && (
                    <button
                      type="button"
                      disabled={isExtracting}
                      onClick={() => setPastedText('')}
                      className="min-h-[38px] px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:text-red-600 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Bersihkan</span>
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  disabled={disabled || isExtracting || !pastedText.trim()}
                  onClick={() => void processPastedText()}
                  className="min-h-[40px] px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-sky-700 hover:bg-sky-800 disabled:opacity-50 text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {isExtracting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>{isExtracting ? 'Memproses...' : 'Ekstrak Data Teks'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Error Display */}
          {extractError && (
            <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800/70 text-xs text-red-800 dark:text-red-200">
              {extractError}
            </div>
          )}

          {/* Extracted Entries Preview */}
          {extractedEntries.length > 0 && (
            <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2 min-w-0">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div className="text-xs text-emerald-950 dark:text-emerald-200">
                    <div className="font-bold">
                      {extractedEntries.length === 1
                        ? '1 data berhasil diekstrak dan diisikan ke formulir di bawah'
                        : `${extractedEntries.length} data laporan terdeteksi`}
                    </div>
                    {extractSummary && (
                      <div className="text-[11px] text-emerald-800 dark:text-emerald-300 mt-0.5">
                        {extractSummary}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
                {extractedEntries.map((entry, idx) => (
                  <div
                    key={entry.id}
                    className="p-2.5 rounded-lg bg-white dark:bg-[#24242C] border border-emerald-200/80 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <label className="flex items-start gap-2 min-w-0 cursor-pointer flex-1">
                      <input
                        type="checkbox"
                        checked={entry.selected}
                        onChange={(e) =>
                          setExtractedEntries((prev) =>
                            prev.map((row, rIdx) =>
                              rIdx === idx ? { ...row, selected: e.target.checked } : row
                            )
                          )
                        }
                        className="mt-0.5 rounded border-slate-300 text-sky-700"
                      />
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                          {entry.hubName} ({entry.hubType})
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          {entry.logDate} · {entry.shift}
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-sky-800 dark:text-sky-300">
                          {renderEntryMetrics(entry)}
                        </div>
                        {entry.confidenceNote && (
                          <div className="text-[10px] text-amber-700 dark:text-amber-400">
                            Catatan: {entry.confidenceNote}
                          </div>
                        )}
                      </div>
                    </label>
                    <button
                      type="button"
                      onClick={() => onApplyEntry(entry)}
                      className="min-h-[34px] px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 inline-flex items-center justify-center gap-1 shrink-0 cursor-pointer"
                    >
                      <Check className="w-3 h-3" />
                      <span>Pakai ke Form</span>
                    </button>
                  </div>
                ))}
              </div>

              {extractedEntries.length > 1 && (
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isSavingBatch || selectedCount === 0}
                    onClick={() => void handleBatchSubmit()}
                    className="min-h-[40px] px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {isSavingBatch ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {isSavingBatch
                        ? 'Menyimpan...'
                        : `Simpan Semua Terpilih (${selectedCount})`}
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
