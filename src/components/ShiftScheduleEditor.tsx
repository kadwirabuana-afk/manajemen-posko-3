import React, {useEffect, useState} from 'react';
import {Clock, RotateCcw, Save} from 'lucide-react';
import {DEFAULT_SHIFT_CONFIG, type ShiftScheduleConfig} from '../types/posko';
import {isValidTimeHHMM, sanitizeText} from '../lib/validation';

interface ShiftScheduleEditorProps {
  shiftConfig: ShiftScheduleConfig | null;
  onSave: (payload: {
    shift1Name: string;
    shift1Start: string;
    shift1End: string;
    shift2Name: string;
    shift2Start: string;
    shift2End: string;
  }) => Promise<void>;
  compact?: boolean;
}

export function ShiftScheduleEditor({
  shiftConfig,
  onSave,
  compact = false,
}: ShiftScheduleEditorProps) {
  const [shift1Name, setShift1Name] = useState(
    shiftConfig?.shift1Name || DEFAULT_SHIFT_CONFIG.shift1Name
  );
  const [shift1Start, setShift1Start] = useState(
    shiftConfig?.shift1Start || DEFAULT_SHIFT_CONFIG.shift1Start
  );
  const [shift1End, setShift1End] = useState(
    shiftConfig?.shift1End || DEFAULT_SHIFT_CONFIG.shift1End
  );
  const [shift2Name, setShift2Name] = useState(
    shiftConfig?.shift2Name || DEFAULT_SHIFT_CONFIG.shift2Name
  );
  const [shift2Start, setShift2Start] = useState(
    shiftConfig?.shift2Start || DEFAULT_SHIFT_CONFIG.shift2Start
  );
  const [shift2End, setShift2End] = useState(
    shiftConfig?.shift2End || DEFAULT_SHIFT_CONFIG.shift2End
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setShift1Name(shiftConfig?.shift1Name || DEFAULT_SHIFT_CONFIG.shift1Name);
    setShift1Start(shiftConfig?.shift1Start || DEFAULT_SHIFT_CONFIG.shift1Start);
    setShift1End(shiftConfig?.shift1End || DEFAULT_SHIFT_CONFIG.shift1End);
    setShift2Name(shiftConfig?.shift2Name || DEFAULT_SHIFT_CONFIG.shift2Name);
    setShift2Start(shiftConfig?.shift2Start || DEFAULT_SHIFT_CONFIG.shift2Start);
    setShift2End(shiftConfig?.shift2End || DEFAULT_SHIFT_CONFIG.shift2End);
  }, [shiftConfig]);

  const handleResetDefault = () => {
    setShift1Name(DEFAULT_SHIFT_CONFIG.shift1Name);
    setShift1Start(DEFAULT_SHIFT_CONFIG.shift1Start);
    setShift1End(DEFAULT_SHIFT_CONFIG.shift1End);
    setShift2Name(DEFAULT_SHIFT_CONFIG.shift2Name);
    setShift2Start(DEFAULT_SHIFT_CONFIG.shift2Start);
    setShift2End(DEFAULT_SHIFT_CONFIG.shift2End);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const s1N = sanitizeText(shift1Name, 30);
    const s2N = sanitizeText(shift2Name, 30);
    if (s1N.length < 2 || s2N.length < 2) {
      setError('Nama shift minimal 2 karakter.');
      return;
    }
    if (
      !isValidTimeHHMM(shift1Start) ||
      !isValidTimeHHMM(shift1End) ||
      !isValidTimeHHMM(shift2Start) ||
      !isValidTimeHHMM(shift2End)
    ) {
      setError('Format jam shift harus HH:MM (contoh: 09:00 dan 21:00).');
      return;
    }

    setError(null);
    setSaving(true);
    try {
      await onSave({
        shift1Name: s1N,
        shift1Start: shift1Start.trim(),
        shift1End: shift1End.trim(),
        shift2Name: s2N,
        shift2Start: shift2Start.trim(),
        shift2End: shift2End.trim(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan jadwal shift.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className={`bg-white dark:bg-[#1E1A18] border ${
        compact
          ? 'border-[#E5D4C8] dark:border-stone-800 rounded-[24px] p-4 shadow-sm'
          : 'border-slate-200 dark:border-stone-800 rounded-xl p-5'
      } space-y-3.5`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-stone-100">
            <Clock className="w-4 h-4 text-[#E55039] shrink-0" />
            <span>Pengaturan Jadwal 2 Shift Petugas Posko</span>
          </div>
          <p className="text-xs text-slate-500 dark:text-stone-400">
            Atur jam Shift 1 &amp; Shift 2 (standar 09:00–21:00 &amp; 21:00–09:00). Perubahan
            otomatis tersinkron real-time ke APK dan Web.
          </p>
        </div>

        <button
          type="button"
          onClick={handleResetDefault}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-stone-200 bg-slate-100 dark:bg-stone-800 hover:bg-slate-200 dark:hover:bg-stone-700 rounded-lg shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset 09-21 / 21-09</span>
        </button>
      </div>

      {error && (
        <div className="p-2.5 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 rounded-lg text-xs text-red-800 dark:text-red-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Shift 1 */}
        <div className="bg-slate-50 dark:bg-stone-900 border border-slate-200 dark:border-stone-700 rounded-xl p-3 space-y-2">
          <div className="text-xs font-semibold text-slate-700 dark:text-stone-300">Shift 1 (Siang)</div>
          <div className="grid grid-cols-3 gap-2">
            <input
              type="text"
              aria-label="Nama Shift 1"
              maxLength={30}
              value={shift1Name}
              onChange={(e) => setShift1Name(e.target.value)}
              placeholder="Shift 1"
              className="px-2.5 py-2 min-h-[40px] text-xs font-medium bg-white dark:bg-stone-800 text-slate-900 dark:text-stone-100 border border-slate-300 dark:border-stone-700 rounded-lg"
            />
            <input
              type="time"
              aria-label="Jam Mulai Shift 1"
              value={shift1Start}
              onChange={(e) => setShift1Start(e.target.value)}
              className="px-2 py-2 min-h-[40px] text-xs font-mono bg-white dark:bg-stone-800 text-slate-900 dark:text-stone-100 border border-slate-300 dark:border-stone-700 rounded-lg"
            />
            <input
              type="time"
              aria-label="Jam Selesai Shift 1"
              value={shift1End}
              onChange={(e) => setShift1End(e.target.value)}
              className="px-2 py-2 min-h-[40px] text-xs font-mono bg-white dark:bg-stone-800 text-slate-900 dark:text-stone-100 border border-slate-300 dark:border-stone-700 rounded-lg"
            />
          </div>
        </div>

        {/* Shift 2 */}
        <div className="bg-slate-50 dark:bg-stone-900 border border-slate-200 dark:border-stone-700 rounded-xl p-3 space-y-2">
          <div className="text-xs font-semibold text-slate-700 dark:text-stone-300">Shift 2 (Malam)</div>
          <div className="grid grid-cols-3 gap-2">
            <input
              type="text"
              aria-label="Nama Shift 2"
              maxLength={30}
              value={shift2Name}
              onChange={(e) => setShift2Name(e.target.value)}
              placeholder="Shift 2"
              className="px-2.5 py-2 min-h-[40px] text-xs font-medium bg-white dark:bg-stone-800 text-slate-900 dark:text-stone-100 border border-slate-300 dark:border-stone-700 rounded-lg"
            />
            <input
              type="time"
              aria-label="Jam Mulai Shift 2"
              value={shift2Start}
              onChange={(e) => setShift2Start(e.target.value)}
              className="px-2 py-2 min-h-[40px] text-xs font-mono bg-white dark:bg-stone-800 text-slate-900 dark:text-stone-100 border border-slate-300 dark:border-stone-700 rounded-lg"
            />
            <input
              type="time"
              aria-label="Jam Selesai Shift 2"
              value={shift2End}
              onChange={(e) => setShift2End(e.target.value)}
              className="px-2 py-2 min-h-[40px] text-xs font-mono bg-white dark:bg-stone-800 text-slate-900 dark:text-stone-100 border border-slate-300 dark:border-stone-700 rounded-lg"
            />
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 text-xs font-semibold text-white bg-[#1C1917] dark:bg-[#C23B26] hover:bg-stone-800 dark:hover:bg-[#A9311E] disabled:opacity-50 rounded-xl cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          <span>{saving ? 'Menyimpan...' : 'Simpan Jam Shift'}</span>
        </button>
      </div>
    </form>
  );
}
