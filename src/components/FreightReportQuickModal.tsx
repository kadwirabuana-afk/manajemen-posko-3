import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertTriangle,
  Camera,
  LocateFixed,
  MapPin,
  Send,
  TrainFront,
  Truck,
  X,
} from 'lucide-react';
import {
  BANTEN_POS_PJL_MASTER,
  type FreightCargoCategory,
  type PjlRuntimeState,
} from '../lib/bantenRailway';
import {
  ALL_PJL_CORRIDOR_OPTIONS,
  buildFreightFieldReportPayload,
  estimateRoadQueueImpact,
} from '../lib/bantenFreightRail';
import {haversineKm} from '../lib/bantenTsunami';
import {playPjlWarningSfx} from '../lib/notificationSfx';
import {clampLat, clampLng, getUserAssignedPoskos} from '../lib/validation';
import type {Posko, PoskoAssignment, UserBadge} from '../types/posko';
import type {PoskoChatSendInput} from './PoskoChatPopupPanel';

export interface FreightReportQuickPrefill {
  pjl?: PjlRuntimeState | null;
  posko?: Posko | null;
}

interface FreightReportQuickModalProps {
  open: boolean;
  onClose: () => void;
  poskos: Posko[];
  assignments: PoskoAssignment[];
  userBadge?: UserBadge | null;
  isAdmin: boolean;
  prefill?: FreightReportQuickPrefill | null;
  onSendMessage: (input: PoskoChatSendInput) => Promise<void>;
  onSubmitted?: (lat: number, lng: number, label: string, pjlId: string | null) => void;
}

const CARGO_OPTIONS: Array<{
  id: FreightCargoCategory;
  label: string;
  defaultCode: string;
  defaultDir: string;
}> = [
  {
    id: 'Peti Kemas',
    label: 'Peti Kemas',
    defaultCode: 'KA 2504F',
    defaultDir: 'Merak / Krenceng → Jakarta',
  },
  {
    id: 'Logistik',
    label: 'Logistik / Uji',
    defaultCode: 'KLB 10402',
    defaultDir: 'Poris → Batu Ceper → Bandara SHIA',
  },
  {
    id: 'Curah / Baja',
    label: 'Curah / Baja',
    defaultCode: 'KA 2501F',
    defaultDir: 'Serang / Krenceng → Cigading',
  },
  {
    id: 'Langsir / Khusus',
    label: 'Langsir / Khusus',
    defaultCode: 'LGS-01',
    defaultDir: 'Pergerakan Langsir / Stabling',
  },
];

export function FreightReportQuickModal({
  open,
  onClose,
  poskos,
  assignments,
  userBadge = null,
  isAdmin,
  prefill = null,
  onSendMessage,
  onSubmitted,
}: FreightReportQuickModalProps) {
  const realPoskos = useMemo(() => poskos.filter((p) => !p.id.startsWith('preview_')), [poskos]);
  const eligiblePoskos = useMemo(() => {
    if (isAdmin) return realPoskos;
    return getUserAssignedPoskos({userBadge, poskos: realPoskos, assignments, isAdmin: false});
  }, [isAdmin, realPoskos, userBadge, assignments]);

  const tangerangPjls = useMemo(
    () => ALL_PJL_CORRIDOR_OPTIONS.filter((p) => p.corridorGroup === 'TANGERANG_BANDARA'),
    []
  );
  const bantenPjls = useMemo(
    () => [
      ...ALL_PJL_CORRIDOR_OPTIONS.filter((p) => p.corridorGroup === 'CABANG_INDUSTRI'),
      ...BANTEN_POS_PJL_MASTER,
    ],
    []
  );
  const allPjlOptions = useMemo(() => [...tangerangPjls, ...bantenPjls], [tangerangPjls, bantenPjls]);

  const [cargoCategory, setCargoCategory] = useState<FreightCargoCategory>('Peti Kemas');
  const [selectedPjlId, setSelectedPjlId] = useState<string>('');
  const [selectedPoskoId, setSelectedPoskoId] = useState<string>('');
  const [trainCode, setTrainCode] = useState<string>('KA 2504F');
  const [directionText, setDirectionText] = useState<string>('Ke Cigading / Merak');
  const [queueSeverity, setQueueSeverity] = useState<'RENDAH' | 'SEDANG' | 'TINGGI'>('TINGGI');
  const [notes, setNotes] = useState<string>('');
  const [gpsCoords, setGpsCoords] = useState<{lat: number; lng: number} | null>(null);
  const [locatingGps, setLocatingGps] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const selectedPjl = useMemo(
    () => allPjlOptions.find((p) => p.id === selectedPjlId) || null,
    [allPjlOptions, selectedPjlId]
  );

  const selectedPosko = useMemo(() => {
    const found =
      eligiblePoskos.find((p) => p.id === selectedPoskoId) ||
      prefill?.posko ||
      eligiblePoskos[0] ||
      null;
    return found;
  }, [eligiblePoskos, selectedPoskoId, prefill?.posko]);

  const effectiveCoords = useMemo(() => {
    if (selectedPjl) return {lat: selectedPjl.lat, lng: selectedPjl.lng};
    if (gpsCoords) return gpsCoords;
    if (selectedPosko) return {lat: selectedPosko.lat, lng: selectedPosko.lng};
    return {lat: -6.171, lng: 106.6662};
  }, [selectedPjl, gpsCoords, selectedPosko]);

  const roadQueuePreview = useMemo(
    () =>
      estimateRoadQueueImpact(
        cargoCategory === 'Langsir / Khusus' ? 'LANGSIR_KHUSUS' : 'KA_BARANG',
        cargoCategory,
        queueSeverity
      ),
    [cargoCategory, queueSeverity]
  );

  const selectNearestPoskoForCoords = (lat: number, lng: number) => {
    if (eligiblePoskos.length === 0) return;
    let closest = eligiblePoskos[0];
    let minDist = Infinity;
    for (const p of eligiblePoskos) {
      const d = haversineKm(lat, lng, p.lat, p.lng);
      if (d < minDist) {
        minDist = d;
        closest = p;
      }
    }
    setSelectedPoskoId(closest.id);
  };

  const captureGps = async () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setErrorMsg('Perangkat tidak mendukung GPS otomatis; koordinat PJL/posko digunakan.');
      return;
    }
    setLocatingGps(true);
    setErrorMsg(null);
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 8000,
          maximumAge: 10000,
        });
      });
      const lat = clampLat(pos.coords.latitude);
      const lng = clampLng(pos.coords.longitude);
      setGpsCoords({lat, lng});

      if (!prefill?.pjl) {
        let closestPjl = allPjlOptions[0];
        let minPjlDist = Infinity;
        for (const p of allPjlOptions) {
          const d = haversineKm(lat, lng, p.lat, p.lng);
          if (d < minPjlDist) {
            minPjlDist = d;
            closestPjl = p;
          }
        }
        if (closestPjl && minPjlDist <= 12) {
          setSelectedPjlId(closestPjl.id);
        }
      }
      if (!prefill?.posko) {
        selectNearestPoskoForCoords(lat, lng);
      }
    } catch {
      setErrorMsg('GPS tidak merespons. Menggunakan koordinat Pos PJL / Posko terpilih.');
    } finally {
      setLocatingGps(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setNotes('');
    if (prefill?.pjl) {
      setSelectedPjlId(prefill.pjl.id);
      const isTangerang =
        prefill.pjl.corridorGroup === 'TANGERANG_BANDARA' ||
        prefill.pjl.region.toLowerCase().includes('tangerang');
      setDirectionText(
        isTangerang ? 'Batu Ceper ↔ Tangerang / Bandara SHIA' : 'Serang / Krenceng ↔ Merak / Cigading'
      );
      if (prefill.posko && eligiblePoskos.some((p) => p.id === prefill.posko?.id)) {
        setSelectedPoskoId(prefill.posko.id);
      } else {
        selectNearestPoskoForCoords(prefill.pjl.lat, prefill.pjl.lng);
      }
    } else if (prefill?.posko) {
      if (eligiblePoskos.some((p) => p.id === prefill.posko?.id)) {
        setSelectedPoskoId(prefill.posko.id);
      }
      // Find nearest PJL to prefill.posko
      let closestPjl = allPjlOptions[0];
      let minDist = Infinity;
      for (const p of allPjlOptions) {
        const d = haversineKm(prefill.posko.lat, prefill.posko.lng, p.lat, p.lng);
        if (d < minDist) {
          minDist = d;
          closestPjl = p;
        }
      }
      if (closestPjl) setSelectedPjlId(closestPjl.id);
    } else {
      setSelectedPjlId((prev) => prev || allPjlOptions[0]?.id || '');
      if (eligiblePoskos.length > 0 && !selectedPoskoId) {
        setSelectedPoskoId(eligiblePoskos[0].id);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, prefill?.pjl?.id, prefill?.posko?.id]);

  useEffect(() => {
    if (!photoFile) {
      setPhotoPreview('');
      return;
    }
    const url = URL.createObjectURL(photoFile);
    setPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photoFile]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPosko) {
      setErrorMsg('Akun Anda belum memiliki penugasan Posko aktif untuk mengirim laporan.');
      return;
    }
    const pjlName =
      selectedPjl?.name ||
      prefill?.pjl?.name ||
      selectedPosko.corridor ||
      selectedPosko.name;

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const payload = buildFreightFieldReportPayload({
        cargoCategory,
        trainCode,
        pjlId: selectedPjl?.id ?? prefill?.pjl?.id ?? null,
        pjlName,
        directionText: directionText.trim() || 'Lintas Koridor',
        queueSeverity,
        lat: effectiveCoords.lat,
        lng: effectiveCoords.lng,
        notes,
      });

      await onSendMessage({
        posko: selectedPosko,
        condition: 'Kereta Lewat',
        templateLabel: payload.templateLabel,
        message: payload.message,
        attachmentFile: photoFile,
        reportLat: payload.reportLat,
        reportLng: payload.reportLng,
        corridorName: payload.corridorName,
      });

      playPjlWarningSfx(cargoCategory === 'Langsir / Khusus' ? 'LANGSIR_KHUSUS' : 'KA_BARANG', {
        force: true,
      });
      onSubmitted?.(
        payload.reportLat,
        payload.reportLng,
        `${trainCode.trim() || cargoCategory} · ${pjlName}`,
        selectedPjl?.id ?? prefill?.pjl?.id ?? null
      );
      setPhotoFile(null);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal mengirim laporan lintasan KA Barang.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Catat Lintasan KA Barang atau Langsiran Khusus"
      className="fixed inset-0 z-[1260] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="w-full max-w-lg rounded-2xl bg-white dark:bg-stone-950 border border-amber-300 dark:border-amber-900 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
      >
        <div className="px-4 py-3 bg-gradient-to-r from-amber-700 via-orange-600 to-slate-800 text-white flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-amber-300 text-amber-950 flex items-center justify-center shrink-0">
              <TrainFront className="w-4.5 h-4.5" />
            </span>
            <div>
              <h2 className="text-sm font-extrabold">
                Laporan Pos PJL · KA Barang &amp; Langsiran
              </h2>
              <p className="text-[10.5px] text-white/85">
                Update status perlintasan berkedip, ticker, estimasi antrean jalan &amp; notif posko
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form laporan KA Barang"
            className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-3 text-xs">
          {/* Cargo / Movement Category */}
          <div className="space-y-1">
            <label className="block text-[11px] font-bold text-slate-700 dark:text-stone-300">
              Jenis Rangkaian / Muatan
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {CARGO_OPTIONS.map((opt) => {
                const active = opt.id === cargoCategory;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setCargoCategory(opt.id);
                      setTrainCode(opt.defaultCode);
                      if (opt.id === 'Langsir / Khusus') {
                        setQueueSeverity('TINGGI');
                      }
                    }}
                    className={`px-2 py-2 rounded-lg border text-[11px] font-bold text-center cursor-pointer transition-colors ${
                      active
                        ? 'bg-amber-600 text-white border-amber-700 shadow-xs'
                        : 'bg-slate-50 dark:bg-stone-900 text-slate-700 dark:text-stone-300 border-slate-200 dark:border-stone-700 hover:bg-amber-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* PJL & Posko Selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-slate-700 dark:text-stone-300">
                Lokasi Pos PJL / Perlintasan
              </label>
              <select
                value={selectedPjlId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedPjlId(id);
                  const found = allPjlOptions.find((p) => p.id === id);
                  if (found) {
                    selectNearestPoskoForCoords(found.lat, found.lng);
                    if (found.corridorGroup === 'TANGERANG_BANDARA') {
                      setDirectionText('Poris ↔ Batu Ceper ↔ Bandara/Tangerang');
                    } else if (found.corridorGroup === 'CABANG_INDUSTRI') {
                      setDirectionText('Krenceng ↔ Kawasan Industri Cigading');
                    }
                  }
                }}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-semibold text-slate-900 dark:text-stone-100"
              >
                <optgroup label="Koridor Tangerang – Batu Ceper – Bandara Soetta">
                  {tangerangPjls.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Koridor Banten &amp; Cabang Industri Cigading">
                  {bantenPjls.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-slate-700 dark:text-stone-300">
                Posko Pelapor Terkait
              </label>
              <select
                value={selectedPosko?.id || ''}
                onChange={(e) => setSelectedPoskoId(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-semibold text-slate-900 dark:text-stone-100"
              >
                {eligiblePoskos.length === 0 ? (
                  <option value="">Belum ada posko penugasan</option>
                ) : (
                  eligiblePoskos.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} · {p.name}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          {/* Train Code + Direction */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-slate-700 dark:text-stone-300">
                Nomor / Kode KA Barang
              </label>
              <input
                type="text"
                value={trainCode}
                onChange={(e) => setTrainCode(e.target.value)}
                maxLength={24}
                placeholder="Contoh: KA 2504F / LGS-01"
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-mono font-bold text-slate-900 dark:text-stone-100"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-slate-700 dark:text-stone-300">
                Arah Laju Kereta
              </label>
              <input
                type="text"
                value={directionText}
                onChange={(e) => setDirectionText(e.target.value)}
                maxLength={65}
                placeholder="Contoh: Ke Cigading / Ke Bandara Soetta"
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs text-slate-900 dark:text-stone-100"
              />
            </div>
          </div>

          {/* Estimated Road Queue Impact */}
          <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/75 dark:bg-amber-950/30 p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-bold text-amber-950 dark:text-amber-200">
                <Truck className="w-3.5 h-3.5 text-amber-700 dark:text-amber-300" />
                Estimasi Dampak Antrean Jalan Raya
              </span>
              <div className="flex items-center gap-1">
                {(['RENDAH', 'SEDANG', 'TINGGI'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setQueueSeverity(lvl)}
                    className={`px-2 py-0.5 rounded text-[10px] font-extrabold border cursor-pointer ${
                      queueSeverity === lvl
                        ? lvl === 'TINGGI'
                          ? 'bg-red-600 text-white border-red-700'
                          : lvl === 'SEDANG'
                            ? 'bg-amber-600 text-white border-amber-700'
                            : 'bg-emerald-600 text-white border-emerald-700'
                        : 'bg-white dark:bg-stone-900 text-slate-600 dark:text-stone-300 border-slate-300 dark:border-stone-700'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>
            <div className="text-[11px] font-semibold text-amber-900 dark:text-amber-200">
              {roadQueuePreview.summaryText}
            </div>
            <div className="flex items-center justify-between gap-2 text-[10.5px] text-slate-600 dark:text-stone-400">
              <span className="inline-flex items-center gap-1 font-mono">
                <MapPin className="w-3 h-3 text-amber-600" />
                {effectiveCoords.lat.toFixed(5)}, {effectiveCoords.lng.toFixed(5)}
              </span>
              <button
                type="button"
                disabled={locatingGps}
                onClick={() => void captureGps()}
                className="px-2 py-0.5 rounded bg-white dark:bg-stone-900 border border-amber-300 dark:border-amber-800 text-[10.5px] font-bold text-sky-700 dark:text-sky-300 inline-flex items-center gap-1 cursor-pointer"
              >
                <LocateFixed className="w-3 h-3" />
                <span>{locatingGps ? 'Mencari GPS...' : 'Sesuaikan GPS'}</span>
              </button>
            </div>
          </div>

          {/* Notes */}
          <div className="space-y-1">
            <label className="block text-[11px] font-bold text-slate-700 dark:text-stone-300">
              Catatan Tambahan Lapangan (Opsional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={140}
              className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs text-slate-900 dark:text-stone-100 resize-none"
              placeholder="Contoh: Rangkaian 20 gerbong datar melintas pelan, petugas mengatur pengalihan lalin."
            />
          </div>

          {/* Optional Photo */}
          <div className="space-y-1.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => {
                const f = e.target.files?.[0] || null;
                e.target.value = '';
                if (f) setPhotoFile(f);
              }}
              className="hidden"
            />
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-stone-700 bg-slate-50 dark:bg-stone-900 hover:bg-slate-100 text-xs font-bold text-slate-700 dark:text-stone-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5 text-amber-600" />
                <span>{photoFile ? 'Ganti Foto Perlintasan' : 'Foto Situasi Perlintasan'}</span>
              </button>
              {photoFile && (
                <button
                  type="button"
                  onClick={() => setPhotoFile(null)}
                  className="text-[11px] font-semibold text-red-600 hover:underline cursor-pointer"
                >
                  Hapus Foto
                </button>
              )}
            </div>
            {photoPreview && (
              <img
                src={photoPreview}
                alt="Pratinjau foto perlintasan KA Barang"
                className="w-full max-h-32 object-cover rounded-lg border border-slate-200 dark:border-stone-700"
              />
            )}
          </div>

          {errorMsg && (
            <div className="p-2 rounded-lg bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-200 text-[11px] font-semibold flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        <div className="px-4 py-3 bg-slate-50 dark:bg-stone-900 border-t border-slate-200 dark:border-stone-800 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-3 rounded-lg border border-slate-300 dark:border-stone-700 text-xs font-bold text-slate-700 dark:text-stone-300 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting || !selectedPosko}
            className="h-9 px-4 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{submitting ? 'Mengirim Laporan...' : 'Catat & Aktifkan Alert PJL'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
