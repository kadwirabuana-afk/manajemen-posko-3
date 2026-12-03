import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  Camera,
  CheckCircle2,
  LocateFixed,
  RefreshCw,
  ShieldAlert,
  SwitchCamera,
  Upload,
  X,
} from 'lucide-react';
import {
  DUTY_STATUS_OPTIONS,
  KESATUAN_OPTIONS,
  SHIFT_OPTIONS,
  type AttendanceVerificationStatus,
  type CoordSource,
  type DutyStatus,
  type Kesatuan,
  type Posko,
  type ShiftKerja,
  type UserBadge,
} from '../types/posko';
import {
  DEFAULT_ATTENDANCE_RADIUS_METERS,
  FIELD_LIMITS,
  calculateDistanceMeters,
  clampLat,
  clampLng,
  formatDistance,
  generateSafeId,
  getCurrentShiftDefault,
  getTodayDateString,
  renderGeotagPhotoToDataUrl,
  sanitizeText,
  validateAttendancePayload,
} from '../lib/validation';

export interface CheckInSubmission {
  id: string;
  operationId: string;
  poskoId: string;
  poskoName: string;
  userId: string;
  officerName: string;
  nrp: string;
  pangkat: string;
  kesatuan: Kesatuan;
  shift: ShiftKerja;
  dutyStatus: DutyStatus;
  lat: number;
  lng: number;
  accuracyMeters: number;
  coordSource: CoordSource;
  distanceFromPoskoMeters: number;
  geofenceValid: boolean;
  photoDataUrl: string;
  driveFileUrl?: string;
  capturedAtIso: string;
  notes: string;
  checkInDate: string;
  verificationStatus: AttendanceVerificationStatus;
  verificationNote: string;
}

export type CheckInModalMode = 'attendance' | 'activity_report';

const ACTIVITY_NOTE_PRESETS = [
  'Pengaturan arus lalu lintas di simpul padat',
  'Patroli jalur rawan kemacetan & hambatan samping',
  'Dokumentasi kesiapan Pos Pam & personel siaga',
];

interface CheckInModalProps {
  isOpen: boolean;
  onClose: () => void;
  poskos: Posko[];
  activeOperationId: string;
  activeOperationName?: string;
  shiftOptions?: string[];
  defaultShift?: string;
  currentUserUid: string;
  isAdmin: boolean;
  userBadge: UserBadge | null;
  mode?: CheckInModalMode;
  onSubmit: (payload: CheckInSubmission) => Promise<void>;
}

export function CheckInModal({
  isOpen,
  onClose,
  poskos,
  activeOperationId,
  activeOperationName = 'Operasi Posko Dishub Banten',
  shiftOptions = SHIFT_OPTIONS,
  defaultShift,
  currentUserUid,
  isAdmin,
  userBadge,
  mode = 'attendance',
  onSubmit,
}: CheckInModalProps) {
  const isActivityReport = mode === 'activity_report';
  const [poskoId, setPoskoId] = useState<string>(poskos[0]?.id || '');
  const [officerName, setOfficerName] = useState<string>(userBadge?.displayName || '');
  const [pangkat, setPangkat] = useState<string>(userBadge?.pangkat || '');
  const [nrp, setNrp] = useState<string>(userBadge?.nrp || '');
  const [kesatuan, setKesatuan] = useState<Kesatuan>(
    userBadge?.kesatuan || 'Bidang Lalu Lintas (LLAJ)'
  );
  const [shift, setShift] = useState<ShiftKerja>(defaultShift || shiftOptions[0] || getCurrentShiftDefault());
  const [dutyStatus, setDutyStatus] = useState<DutyStatus>('Hadir');
  const [notes, setNotes] = useState<string>('');

  // GPS & Camera Geotag State
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [accuracyMeters, setAccuracyMeters] = useState<number>(15);
  const [coordSource, setCoordSource] = useState<CoordSource>('gps_camera');
  const [photoDataUrl, setPhotoDataUrl] = useState<string>('');
  const [capturedAtIso, setCapturedAtIso] = useState<string>('');
  const [isLocating, setIsLocating] = useState(false);
  const [gpsConsentGiven, setGpsConsentGiven] = useState(true);
  const [geoError, setGeoError] = useState<string | null>(null);

  // Camera stream state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('environment');

  // Admin out-of-radius override (for testing/command logging only)
  const [adminAllowOutsideRadius, setAdminAllowOutsideRadius] = useState(false);

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const startCameraStream = useCallback(
    async (mode: 'user' | 'environment') => {
      stopCameraStream();
      setCameraError(null);
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(
          'Kamera langsung tidak didukung peramban ini. Gunakan tombol Unggah / Kamera Perangkat.'
        );
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {facingMode: {ideal: mode}, width: {ideal: 960}, height: {ideal: 720}},
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraActive(true);
      } catch {
        setCameraError(
          'Akses kamera ditolak atau tidak ditemukan. Berikan izin kamera atau gunakan unggah kamera perangkat.'
        );
      }
    },
    [stopCameraStream]
  );

  const fetchFreshGps = useCallback(async (): Promise<{
    lat: number;
    lng: number;
    accuracy: number;
  } | null> => {
    if (!gpsConsentGiven) {
      setGeoError('Centang persetujuan akses lokasi & kamera terlebih dahulu.');
      return null;
    }
    if (!navigator.geolocation) {
      setGeoError('Peramban tidak mendukung GPS perangkat.');
      return null;
    }
    setIsLocating(true);
    setGeoError(null);
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 12000,
          maximumAge: 0,
        });
      });
      const nextLat = clampLat(pos.coords.latitude);
      const nextLng = clampLng(pos.coords.longitude);
      const nextAcc = Math.min(FIELD_LIMITS.accuracyMax, Math.round(pos.coords.accuracy || 15));
      setLat(nextLat);
      setLng(nextLng);
      setAccuracyMeters(nextAcc);
      setIsLocating(false);
      return {lat: nextLat, lng: nextLng, accuracy: nextAcc};
    } catch {
      setIsLocating(false);
      setGeoError(
        'Sinyal GPS tidak terbaca. Pastikan GPS aktif dan izin lokasi browser diizinkan.'
      );
      return null;
    }
  }, [gpsConsentGiven]);

  useEffect(() => {
    if (isOpen && !poskoId && poskos.length > 0) {
      setPoskoId(poskos[0].id);
    }
  }, [isOpen, poskoId, poskos]);

  useEffect(() => {
    if (!isOpen) {
      stopCameraStream();
      return;
    }
    setAdminAllowOutsideRadius(false);
    setShift(defaultShift || shiftOptions[0] || getCurrentShiftDefault());
    setDutyStatus(mode === 'activity_report' ? 'Pengaturan Lalin' : 'Hadir');
    setNotes('');
    setPhotoDataUrl('');
    setCapturedAtIso('');
    setSubmitError(null);
    void fetchFreshGps();
    void startCameraStream(facingMode);
    // Only initialize GPS and camera when modal opens or mode changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, mode]);

  useEffect(() => {
    if (userBadge) {
      setOfficerName((prev) => prev || userBadge.displayName);
      setPangkat((prev) => prev || userBadge.pangkat);
      setNrp((prev) => prev || userBadge.nrp);
      setKesatuan(userBadge.kesatuan);
    }
  }, [userBadge]);

  useEffect(() => {
    return () => stopCameraStream();
  }, [stopCameraStream]);

  if (!isOpen) return null;

  const selectedPosko = poskos.find((p) => p.id === poskoId) || poskos[0];
  const activeRadiusLimit = selectedPosko?.radiusMeters ?? DEFAULT_ATTENDANCE_RADIUS_METERS;
  const distanceMeters =
    selectedPosko && lat !== null && lng !== null
      ? calculateDistanceMeters(lat, lng, selectedPosko.lat, selectedPosko.lng)
      : null;
  const withinRadius = distanceMeters !== null && distanceMeters <= activeRadiusLimit;

  const handleCaptureCameraGeotag = async () => {
    if (!selectedPosko) return;
    setSubmitError(null);

    const freshGps = await fetchFreshGps();
    const useLat = freshGps ? freshGps.lat : lat;
    const useLng = freshGps ? freshGps.lng : lng;
    const useAcc = freshGps ? freshGps.accuracy : accuracyMeters;

    if (useLat === null || useLng === null) {
      setSubmitError('Koordinat GPS wajib didapatkan sebelum mengambil foto geotag.');
      return;
    }

    if (!videoRef.current || !cameraActive) {
      setCameraError('Kamera belum aktif. Klik Buka Kamera atau gunakan Unggah Kamera.');
      return;
    }

    const dist = calculateDistanceMeters(useLat, useLng, selectedPosko.lat, selectedPosko.lng);
    const now = new Date();
    const capturedLabel = now.toLocaleString('id-ID', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

    const dataUrl = renderGeotagPhotoToDataUrl(videoRef.current, {
      operationName: activeOperationName,
      poskoName: `${selectedPosko.code} — ${selectedPosko.name}`,
      lat: useLat,
      lng: useLng,
      accuracyMeters: useAcc,
      distanceMeters: dist,
      radiusMeters: activeRadiusLimit,
      capturedAtLabel: `${capturedLabel} WIB`,
    });

    if (dataUrl) {
      setPhotoDataUrl(dataUrl);
      setCapturedAtIso(now.toISOString());
      setCoordSource('gps_camera');
      stopCameraStream();
    }
  };

  const handleFallbackPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedPosko) return;

    const freshGps = await fetchFreshGps();
    const useLat = freshGps ? freshGps.lat : lat;
    const useLng = freshGps ? freshGps.lng : lng;
    const useAcc = freshGps ? freshGps.accuracy : accuracyMeters;

    if (useLat === null || useLng === null) {
      setSubmitError('Koordinat GPS wajib didapatkan untuk menempelkan geotag pada foto.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const dist = calculateDistanceMeters(
          useLat,
          useLng,
          selectedPosko.lat,
          selectedPosko.lng
        );
        const now = new Date();
        const capturedLabel = now.toLocaleString('id-ID', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        });
        const stamped = renderGeotagPhotoToDataUrl(img, {
          operationName: activeOperationName,
          poskoName: `${selectedPosko.code} — ${selectedPosko.name}`,
          lat: useLat,
          lng: useLng,
          accuracyMeters: useAcc,
          distanceMeters: dist,
          radiusMeters: activeRadiusLimit,
          capturedAtLabel: `${capturedLabel} WIB`,
        });
        if (stamped) {
          setPhotoDataUrl(stamped);
          setCapturedAtIso(now.toISOString());
          setCoordSource('gps_camera');
          stopCameraStream();
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleRetakePhoto = () => {
    setPhotoDataUrl('');
    setCapturedAtIso('');
    void startCameraStream(facingMode);
  };

  const handleSwitchCamera = () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    void startCameraStream(next);
  };

  const canSubmit =
    Boolean(selectedPosko) &&
    lat !== null &&
    lng !== null &&
    Boolean(photoDataUrl) &&
    (isActivityReport || withinRadius || (isAdmin && adminAllowOutsideRadius)) &&
    (!isActivityReport || notes.trim().length >= 3);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPosko || lat === null || lng === null) {
      setSubmitError('Posko dan koordinat GPS wajib tersedia.');
      return;
    }
    if (!photoDataUrl) {
      setSubmitError(
        isActivityReport
          ? 'Foto kamera geotag bukti kegiatan wajib diambil terlebih dahulu.'
          : 'Foto kamera geotag wajib diambil untuk validasi absensi petugas.'
      );
      return;
    }
    if (isActivityReport && notes.trim().length < 3) {
      setSubmitError('Isi uraian singkat laporan kegiatan lapangan terlebih dahulu.');
      return;
    }

    const computedDist = calculateDistanceMeters(
      lat,
      lng,
      selectedPosko.lat,
      selectedPosko.lng
    );
    const isGeofenceValid = computedDist <= activeRadiusLimit;

    if (!isActivityReport && !isGeofenceValid && !(isAdmin && adminAllowOutsideRadius)) {
      setSubmitError(
        `Jarak Anda ${computedDist} m dari titik Posko (melebihi radius ${activeRadiusLimit} m). Mendekatlah ke lokasi penugasan lalu ambil ulang foto geotag.`
      );
      return;
    }

    const cleanId = generateSafeId('att');
    const cleanPayload: CheckInSubmission = {
      id: cleanId,
      operationId: activeOperationId,
      poskoId: selectedPosko.id,
      poskoName: sanitizeText(selectedPosko.name, FIELD_LIMITS.nameMax),
      userId: currentUserUid,
      officerName: sanitizeText(officerName, FIELD_LIMITS.nameMax),
      nrp: sanitizeText(nrp, FIELD_LIMITS.nrpMax),
      pangkat: sanitizeText(pangkat, FIELD_LIMITS.pangkatMax),
      kesatuan,
      shift,
      dutyStatus,
      lat: clampLat(lat),
      lng: clampLng(lng),
      accuracyMeters: Math.max(0, Math.min(FIELD_LIMITS.accuracyMax, Math.round(accuracyMeters))),
      coordSource,
      distanceFromPoskoMeters: computedDist,
      geofenceValid: isGeofenceValid,
      photoDataUrl,
      driveFileUrl: '',
      capturedAtIso: sanitizeText(
        capturedAtIso || new Date().toISOString(),
        FIELD_LIMITS.capturedAtMax
      ),
      notes: sanitizeText(notes, FIELD_LIMITS.notesMax),
      checkInDate: getTodayDateString(),
      verificationStatus: 'Disetujui',
      verificationNote: '',
    };

    const validationError = validateAttendancePayload(cleanPayload);
    if (validationError) {
      setSubmitError(validationError);
      return;
    }

    setSubmitError(null);
    setIsSubmitting(true);
    try {
      await onSubmit(cleanPayload);
      setNotes('');
      setPhotoDataUrl('');
      stopCameraStream();
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal menyimpan data absensi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 dark:bg-black/75 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white dark:bg-[#1E1E24] border-0 sm:border sm:border-slate-200 dark:sm:border-[#32323D] rounded-none sm:rounded-2xl w-full max-w-2xl h-[100dvh] sm:h-auto sm:max-h-[90vh] shadow-xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 sm:px-6 pb-3.5 pt-safe sm:py-4 border-b border-slate-200 dark:border-[#32323D] bg-white dark:bg-[#1E1E24] shrink-0">
          <div className="min-w-0 pr-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-stone-100 truncate">
              {isActivityReport
                ? 'Kamera Geotag Bukti Laporan Kegiatan'
                : 'Absensi Kamera Geotag Dishub Banten'}
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-stone-400 mt-0.5 line-clamp-2">
              {isActivityReport
                ? 'Ambil foto langsung dari kamera HP dengan stempel GPS & waktu sebagai bukti kegiatan lapangan.'
                : `Ambil foto kamera perangkat untuk verifikasi radius ${activeRadiusLimit} meter Posko penugasan.`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCameraStream();
              onClose();
            }}
            aria-label="Tutup formulir absensi"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 dark:text-stone-400 hover:text-slate-900 dark:hover:text-stone-100 hover:bg-slate-100 dark:hover:bg-[#2A2A35] rounded-xl transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-5">
          {poskos.length === 0 && (
            <div className="p-3.5 bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/60 rounded-lg text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0 text-amber-700 dark:text-amber-400" />
              <span>
                Belum ada titik Pos Pam aktif pada kegiatan ini. Hubungi Admin Posko Dishub Banten
                untuk menambahkan lokasi Posko terlebih dahulu sebelum melakukan absensi geotag.
              </span>
            </div>
          )}

          {submitError && (
            <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-lg text-sm text-red-800 dark:text-red-300 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          {/* Posko & Shift */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="att-posko" className="block text-xs font-semibold text-slate-700 dark:text-stone-300">
                Posko Penugasan
              </label>
              <select
                id="att-posko"
                value={poskoId}
                disabled={poskos.length === 0}
                onChange={(e) => setPoskoId(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 disabled:bg-slate-100 dark:disabled:bg-[#23232B] rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
              >
                {poskos.length === 0 ? (
                  <option value="">Belum ada Pos Pam aktif</option>
                ) : (
                  poskos.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} — {p.name} (Radius {p.radiusMeters}m)
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="att-shift" className="block text-xs font-semibold text-slate-700 dark:text-stone-300">
                Regu / Shift Jaga
              </label>
              <select
                id="att-shift"
                value={shift}
                onChange={(e) => setShift(e.target.value as ShiftKerja)}
                className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
              >
                {shiftOptions.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Officer Identity */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="att-name" className="block text-xs font-semibold text-slate-700 dark:text-stone-300">
                Nama Lengkap Petugas
              </label>
              <input
                id="att-name"
                type="text"
                required
                maxLength={FIELD_LIMITS.nameMax}
                value={officerName}
                onChange={(e) => setOfficerName(e.target.value)}
                placeholder="Contoh: Diky Wirabuana"
                className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="att-pangkat" className="block text-xs font-semibold text-slate-700 dark:text-stone-300">
                  Jabatan
                </label>
                <input
                  id="att-pangkat"
                  type="text"
                  maxLength={FIELD_LIMITS.pangkatMax}
                  value={pangkat}
                  onChange={(e) => setPangkat(e.target.value)}
                  placeholder="Pengatur Lalin"
                  className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="att-nrp" className="block text-xs font-semibold text-slate-700 dark:text-stone-300">
                  NIP / No. Pegawai
                </label>
                <input
                  id="att-nrp"
                  type="text"
                  maxLength={FIELD_LIMITS.nrpMax}
                  value={nrp}
                  onChange={(e) => setNrp(e.target.value)}
                  placeholder="19920412..."
                  className="w-full px-3 py-2.5 text-sm font-mono bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="att-kesatuan" className="block text-xs font-semibold text-slate-700 dark:text-stone-300">
                Bidang / Unsur Dishub Banten
              </label>
              <select
                id="att-kesatuan"
                value={kesatuan}
                onChange={(e) => setKesatuan(e.target.value as Kesatuan)}
                className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
              >
                {KESATUAN_OPTIONS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="att-status" className="block text-xs font-semibold text-slate-700 dark:text-stone-300">
                Status Tugas
              </label>
              <select
                id="att-status"
                value={dutyStatus}
                onChange={(e) => setDutyStatus(e.target.value as DutyStatus)}
                className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
              >
                {DUTY_STATUS_OPTIONS.filter((s) => s !== 'Selesai Tugas').map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Camera Geotag + Radius Validation */}
          <div className="pt-4 border-t border-slate-200 dark:border-[#32323D] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                  Kamera Geotag & Verifikasi Radius {activeRadiusLimit} Meter
                </h3>
                <p className="text-xs text-slate-500 dark:text-stone-400">
                  Foto kamera otomatis menyematkan koordinat GPS, waktu, dan jarak ke Posko.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void fetchFreshGps()}
                disabled={isLocating}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] text-xs font-semibold text-sky-800 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/40 hover:bg-sky-100 dark:hover:bg-sky-900/50 border border-sky-200 dark:border-sky-800/60 rounded-xl whitespace-nowrap shrink-0"
              >
                <LocateFixed className="w-4 h-4" />
                {isLocating ? 'Mengunci GPS...' : 'Segarkan GPS'}
              </button>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-stone-400 cursor-pointer py-1">
              <input
                type="checkbox"
                checked={gpsConsentGiven}
                onChange={(e) => setGpsConsentGiven(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-slate-300 dark:border-[#3A3A47] text-sky-700 focus:ring-sky-600"
              />
              <span>
                Saya menyetujui akses kamera dan koordinat GPS perangkat untuk verifikasi geotag
                Dishub Provinsi Banten.
              </span>
            </label>

            {geoError && (
              <div className="p-3 bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/60 rounded-xl text-xs text-amber-900 dark:text-amber-200">
                {geoError}
              </div>
            )}

            {/* Live Distance & Geofence Status Readout */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 dark:bg-[#23232B] border border-slate-200 dark:border-[#32323D] rounded-xl p-3">
              <div>
                <div className="text-[11px] text-slate-500 dark:text-stone-400">Koordinat GPS Perangkat</div>
                <div className="text-xs font-mono tabular-nums font-medium text-slate-900 dark:text-stone-100 mt-0.5">
                  {lat !== null && lng !== null
                    ? `${lat.toFixed(6)}, ${lng.toFixed(6)}`
                    : 'Menunggu sinyal GPS...'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-stone-400 mt-0.5">
                  Akurasi ±{Math.round(accuracyMeters)} m
                </div>
              </div>

              <div>
                <div className="text-[11px] text-slate-500 dark:text-stone-400">Jarak ke Titik Posko</div>
                <div className="text-sm font-mono tabular-nums font-semibold text-slate-900 dark:text-stone-100 mt-0.5">
                  {distanceMeters !== null ? formatDistance(distanceMeters) : '—'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-stone-400 mt-0.5">
                  {isActivityReport
                    ? 'Mode Bukti Kegiatan (patroli/jalur)'
                    : `Batas radius: ${activeRadiusLimit} m`}
                </div>
              </div>

              <div>
                <div className="text-[11px] text-slate-500 dark:text-stone-400">
                  {isActivityReport ? 'Status Lokasi Kegiatan' : 'Status Geofence'}
                </div>
                {distanceMeters === null ? (
                  <div className="text-xs font-medium text-slate-600 dark:text-stone-400 mt-1">Belum terkunci</div>
                ) : withinRadius ? (
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 mt-1">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Di Area Posko (≤ {activeRadiusLimit}m)</span>
                  </div>
                ) : isActivityReport ? (
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 dark:text-sky-400 mt-1">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Lokasi Jalur ({formatDistance(distanceMeters)})</span>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 dark:text-red-400 mt-1">
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>Di Luar Radius ({formatDistance(distanceMeters)})</span>
                  </div>
                )}
              </div>
            </div>

            {/* Admin-only override if testing remotely */}
            {!isActivityReport && isAdmin && distanceMeters !== null && !withinRadius && (
              <label className="flex items-start gap-2.5 p-3 bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/60 rounded-xl text-xs text-amber-900 dark:text-amber-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={adminAllowOutsideRadius}
                  onChange={(e) => setAdminAllowOutsideRadius(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-amber-400 text-amber-700"
                />
                <span>
                  Mode Admin / Koordinator: Izinkan pencatatan meskipun perangkat berada di luar
                  radius {activeRadiusLimit} m (tetap ditandai sebagai Di Luar Radius).
                </span>
              </label>
            )}

            {/* Camera Viewport or Captured Photo Preview */}
            <div className="border border-slate-200 dark:border-[#32323D] rounded-xl overflow-hidden bg-slate-900">
              {photoDataUrl ? (
                <div className="relative">
                  <img
                    src={photoDataUrl}
                    alt="Hasil foto geotag absensi"
                    referrerPolicy="no-referrer"
                    className="w-full max-h-72 object-contain bg-slate-950"
                  />
                  <div className="p-3 bg-white dark:bg-[#23232B] border-t border-slate-200 dark:border-[#32323D] flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      Foto geotag siap disimpan
                    </span>
                    <button
                      type="button"
                      onClick={handleRetakePhoto}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-stone-200 bg-slate-100 dark:bg-[#2E2E38] hover:bg-slate-200 dark:hover:bg-[#3A3A47] rounded-lg"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Ambil Ulang Foto
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-0">
                  <div className="relative aspect-video max-h-64 w-full bg-slate-950 flex items-center justify-center overflow-hidden">
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
                    />
                    {!cameraActive && (
                      <div className="p-6 text-center space-y-2 max-w-sm">
                        <Camera className="w-8 h-8 text-slate-400 mx-auto" />
                        <p className="text-xs text-slate-300">
                          {cameraError || 'Menghubungkan ke kamera perangkat...'}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="p-3 bg-white dark:bg-[#23232B] border-t border-slate-200 dark:border-[#32323D] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                    <div className="grid grid-cols-2 sm:flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleSwitchCamera}
                        className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-stone-200 bg-slate-100 dark:bg-[#2E2E38] hover:bg-slate-200 dark:hover:bg-[#3A3A47] rounded-xl whitespace-nowrap"
                      >
                        <SwitchCamera className="w-4 h-4" />
                        {facingMode === 'environment' ? 'Kamera Belakang' : 'Kamera Depan'}
                      </button>

                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={handleFallbackPhotoUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-stone-200 bg-white dark:bg-[#1B1B22] hover:bg-slate-50 dark:hover:bg-[#2A2A35] border border-slate-300 dark:border-[#3A3A47] rounded-xl whitespace-nowrap"
                      >
                        <Upload className="w-4 h-4" />
                        Kamera HP / Galeri
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={!cameraActive || isLocating}
                      onClick={handleCaptureCameraGeotag}
                      className={`w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50 rounded-xl whitespace-nowrap transition-colors ${
                        withinRadius || isActivityReport
                          ? 'bg-emerald-600 hover:bg-emerald-700'
                          : 'bg-[#1C1917] dark:bg-stone-700 hover:bg-stone-800 dark:hover:bg-stone-600'
                      }`}
                    >
                      <Camera className="w-4 h-4" />
                      {isActivityReport
                        ? 'Ambil Foto Geotag Kegiatan'
                        : withinRadius
                          ? 'Masuk Radius · Ambil Foto Absen'
                          : 'Ambil Foto Geotag Absensi'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Notes */}
          <div className="space-y-2">
            <label htmlFor="att-notes" className="block text-xs font-semibold text-slate-700 dark:text-stone-300">
              {isActivityReport
                ? 'Uraian Kegiatan Lapangan (Wajib diisi)'
                : 'Catatan Situasi Arus / Keterangan (Opsional)'}
            </label>
            {isActivityReport && (
              <div className="flex flex-wrap gap-1.5">
                {ACTIVITY_NOTE_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setNotes(preset)}
                    className="px-2.5 py-1.5 text-[11px] font-medium text-stone-700 dark:text-stone-200 bg-stone-100 dark:bg-[#2A2A35] hover:bg-stone-200 dark:hover:bg-[#353542] rounded-lg border border-stone-200 dark:border-[#3A3A47] text-left"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            )}
            <textarea
              id="att-notes"
              rows={2}
              required={isActivityReport}
              maxLength={FIELD_LIMITS.notesMax}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                isActivityReport
                  ? 'Tuliskan uraian kegiatan lapangan yang didokumentasikan...'
                  : 'Contoh: Pengaturan arus lalu lintas persimpangan terpantau lancar.'
              }
              className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#1B1B22] border border-slate-300 dark:border-[#3A3A47] text-slate-900 dark:text-stone-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>
          </div>

          <div className="px-4 sm:px-6 pt-3 pb-safe sm:py-3.5 border-t border-slate-200 dark:border-[#32323D] bg-white dark:bg-[#1E1E24] flex items-center justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                stopCameraStream();
                onClose();
              }}
              className="min-h-[44px] px-4 py-2 text-sm font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-[#2A2A35] rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !canSubmit}
              className="flex-1 sm:flex-initial min-h-[44px] px-5 py-2 text-sm font-semibold text-white bg-[#E55039] hover:bg-[#D1412A] disabled:opacity-50 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              {isSubmitting
                ? 'Menyimpan...'
                : isActivityReport
                  ? 'Kirim Bukti Laporan Kegiatan'
                  : 'Kirim Absensi Geotag'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
