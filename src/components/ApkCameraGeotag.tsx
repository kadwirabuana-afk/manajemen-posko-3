import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Camera,
  CheckCircle2,
  LocateFixed,
  Lock,
  RefreshCw,
  ShieldAlert,
  SwitchCamera,
  Upload,
  X,
} from 'lucide-react';
import {
  type Posko,
  type PoskoAssignment,
  type ShiftScheduleConfig,
  type UserBadge,
} from '../types/posko';
import {
  DEFAULT_ATTENDANCE_RADIUS_METERS,
  FIELD_LIMITS,
  calculateBearingDegrees,
  calculateDistanceMeters,
  clampLat,
  clampLng,
  formatDistance,
  generateSafeId,
  getTodayDateString,
  renderGeotagPhotoToDataUrl,
  resolveOfficerAssignedPoskoAndShift,
  sanitizeText,
  validateAttendancePayload,
} from '../lib/validation';
import {type CheckInModalMode, type CheckInSubmission} from './CheckInModal';

interface ApkCameraGeotagProps {
  isOpen: boolean;
  onClose: () => void;
  poskos: Posko[];
  assignments: PoskoAssignment[];
  activeOperationId: string;
  activeOperationName: string;
  shiftConfig: ShiftScheduleConfig | null;
  currentUserUid: string;
  isAdmin: boolean;
  userBadge: UserBadge | null;
  mode: CheckInModalMode;
  onSubmit: (payload: CheckInSubmission) => Promise<void>;
}

function formatWibClockLabel(date: Date): string {
  const formatted = date.toLocaleString('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  return `${formatted} WIB`;
}

function formatShortTime(date: Date): string {
  return date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ApkCameraGeotag({
  isOpen,
  onClose,
  poskos,
  assignments,
  activeOperationId,
  activeOperationName,
  shiftConfig,
  currentUserUid,
  isAdmin,
  userBadge,
  mode,
  onSubmit,
}: ApkCameraGeotagProps) {
  const isActivityReport = mode === 'activity_report';

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const watchIdRef = useRef<number | null>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  // Start null until the first real GPS fix arrives so the UI shows "mencari GPS…"
  const [accuracyMeters, setAccuracyMeters] = useState<number | null>(null);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [isLocating, setIsLocating] = useState(true);

  const [now, setNow] = useState<Date>(() => new Date());
  const [adminOverrideOutside, setAdminOverrideOutside] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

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
    async (camMode: 'environment' | 'user') => {
      stopCameraStream();
      setCameraError(null);
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError('Kamera langsung tidak tersedia. Gunakan tombol Kamera Perangkat.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {facingMode: {ideal: camMode}, width: {ideal: 1280}, height: {ideal: 960}},
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraActive(true);
      } catch {
        setCameraError('Izin kamera belum aktif. Izinkan kamera atau gunakan Kamera Perangkat.');
      }
    },
    [stopCameraStream]
  );

  const applyGpsFix = useCallback((pos: GeolocationPosition) => {
    setLat(clampLat(pos.coords.latitude));
    setLng(clampLng(pos.coords.longitude));
    const rawAcc =
      typeof pos.coords.accuracy === 'number' && Number.isFinite(pos.coords.accuracy)
        ? Math.max(1, Math.round(pos.coords.accuracy))
        : 15;
    setAccuracyMeters(Math.min(FIELD_LIMITS.accuracyMax, rawAcc));
    setIsLocating(false);
    setGeoError(null);
  }, []);

  const refreshSingleGps = useCallback(() => {
    if (!navigator.geolocation) {
      setGeoError('GPS perangkat tidak didukung.');
      setIsLocating(false);
      return;
    }
    setIsLocating(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      applyGpsFix,
      () => {
        setIsLocating(false);
        setGeoError('Sinyal GPS belum terkunci. Pastikan GPS HP aktif.');
      },
      {enableHighAccuracy: true, timeout: 10000, maximumAge: 0}
    );
  }, [applyGpsFix]);

  useEffect(() => {
    if (!isOpen) {
      stopCameraStream();
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      return;
    }

    setLat(null);
    setLng(null);
    setAccuracyMeters(null);
    setAdminOverrideOutside(false);
    setSavedBanner(null);
    setSubmitError(null);
    setGeoError(null);
    setIsLocating(true);

    void startCameraStream(facingMode);
    refreshSingleGps();

    if (navigator.geolocation) {
      watchIdRef.current = navigator.geolocation.watchPosition(
        applyGpsFix,
        () => {
          setIsLocating(false);
        },
        {enableHighAccuracy: true, maximumAge: 0, timeout: 15000}
      );
    }

    const clockTimer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);

    return () => {
      window.clearInterval(clockTimer);
      stopCameraStream();
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, mode]);

  const resolvedAssignment = useMemo(
    () =>
      resolveOfficerAssignedPoskoAndShift({
        userBadge,
        poskos,
        assignments,
        shiftConfig,
        gpsLat: lat,
        gpsLng: lng,
      }),
    [userBadge, poskos, assignments, shiftConfig, lat, lng]
  );

  if (!isOpen) return null;

  const targetPosko = resolvedAssignment.posko;
  const radiusMeters = targetPosko?.radiusMeters ?? DEFAULT_ATTENDANCE_RADIUS_METERS;
  const distanceMeters =
    targetPosko && lat !== null && lng !== null
      ? calculateDistanceMeters(lat, lng, targetPosko.lat, targetPosko.lng)
      : null;
  const gpsReady =
    lat !== null && lng !== null && accuracyMeters !== null && distanceMeters !== null;
  const withinRadius = gpsReady && distanceMeters <= radiusMeters;

  const isLockedOutsideRadius =
    !isActivityReport && (!gpsReady || (!withinRadius && !(isAdmin && adminOverrideOutside)));

  const canCapture =
    Boolean(targetPosko) &&
    gpsReady &&
    !isSaving &&
    !savedBanner &&
    !isLockedOutsideRadius;

  // Radar dot normalized offset (center = Posko, dashed ring = radiusMeters)
  let officerDotOffset = {x: 0, y: 0};
  if (targetPosko && lat !== null && lng !== null && distanceMeters !== null) {
    const ratio = Math.min(1.18, distanceMeters / Math.max(1, radiusMeters));
    const maxPxRadius = 72; // matches w-44/2 dashed ring
    const distPx = ratio * maxPxRadius;
    const bearingDeg = calculateBearingDegrees(targetPosko.lat, targetPosko.lng, lat, lng);
    const rad = ((bearingDeg - 90) * Math.PI) / 180;
    officerDotOffset = {
      x: Math.round(Math.cos(rad) * distPx),
      y: Math.round(Math.sin(rad) * distPx),
    };
  }

  const operationLabel = activeOperationName || 'Operasi Posko Dishub Banten';
  const poskoLabel = targetPosko
    ? `${targetPosko.code} — ${targetPosko.name}`
    : 'Belum ada Pos Penempatan aktif';
  const liveClockLabel = formatWibClockLabel(now);
  const shortTimeLabel = formatShortTime(now);
  const dutyStatusLabel = isActivityReport ? 'Pengaturan Lalin' : 'Hadir';

  const finalizeAndSubmitPhoto = async (
    source: HTMLVideoElement | HTMLImageElement,
    captureTime: Date,
    useLat: number,
    useLng: number,
    useAcc: number
  ) => {
    if (!targetPosko) {
      setSubmitError('Pos penempatan belum ditetapkan oleh Admin.');
      return;
    }

    const dist = calculateDistanceMeters(useLat, useLng, targetPosko.lat, targetPosko.lng);
    const isGeofenceValid = dist <= radiusMeters;

    if (!isActivityReport && !isGeofenceValid && !(isAdmin && adminOverrideOutside)) {
      setSubmitError(
        `Terkunci: Anda berada ${formatDistance(dist)} dari posko (batas radius ${radiusMeters} m).`
      );
      return;
    }

    const stampedDataUrl = renderGeotagPhotoToDataUrl(source, {
      operationName: operationLabel,
      poskoName: poskoLabel,
      lat: useLat,
      lng: useLng,
      accuracyMeters: useAcc,
      distanceMeters: dist,
      radiusMeters,
      capturedAtLabel: formatWibClockLabel(captureTime),
    });

    if (!stampedDataUrl) {
      setSubmitError('Gagal memproses foto geotag dari kamera.');
      return;
    }

    const officerName = sanitizeText(
      userBadge?.displayName || 'Petugas Dishub Banten',
      FIELD_LIMITS.nameMax
    );
    const cleanPayload: CheckInSubmission = {
      id: generateSafeId('att'),
      operationId: activeOperationId,
      poskoId: targetPosko.id,
      poskoName: sanitizeText(targetPosko.name, FIELD_LIMITS.nameMax),
      userId: currentUserUid,
      officerName: officerName.length >= 2 ? officerName : 'Petugas Dishub Banten',
      nrp: sanitizeText(userBadge?.nrp || '', FIELD_LIMITS.nrpMax),
      pangkat: sanitizeText(userBadge?.pangkat || '', FIELD_LIMITS.pangkatMax),
      kesatuan: userBadge?.kesatuan || 'Bidang Lalu Lintas (LLAJ)',
      shift: resolvedAssignment.shift,
      dutyStatus: dutyStatusLabel,
      lat: clampLat(useLat),
      lng: clampLng(useLng),
      accuracyMeters: Math.max(0, Math.min(FIELD_LIMITS.accuracyMax, Math.round(useAcc))),
      coordSource: 'gps_camera',
      distanceFromPoskoMeters: dist,
      geofenceValid: isGeofenceValid,
      photoDataUrl: stampedDataUrl,
      driveFileUrl: '',
      capturedAtIso: captureTime.toISOString(),
      notes: isActivityReport ? 'Bukti Laporan Kegiatan Lapangan' : '',
      checkInDate: getTodayDateString(),
      verificationStatus: 'Disetujui',
      verificationNote: '',
    };

    const validationError = validateAttendancePayload(cleanPayload);
    if (validationError) {
      setSubmitError(validationError);
      return;
    }

    setIsSaving(true);
    setSubmitError(null);
    try {
      await onSubmit(cleanPayload);
      setSavedBanner(
        isActivityReport ? 'Foto bukti tugas tersimpan!' : 'Absensi geotag berhasil tercatat!'
      );
      stopCameraStream();
      window.setTimeout(() => {
        onClose();
      }, 900);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal mengirim data absensi.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleTapCapture = async () => {
    if (!canCapture || lat === null || lng === null || accuracyMeters === null) return;
    if (!videoRef.current || !cameraActive) {
      fileInputRef.current?.click();
      return;
    }
    await finalizeAndSubmitPhoto(videoRef.current, new Date(), lat, lng, accuracyMeters);
  };

  const handleFallbackFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || lat === null || lng === null || accuracyMeters === null) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        void finalizeAndSubmitPhoto(img, new Date(), lat, lng, accuracyMeters);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleSwitchCamera = () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    void startCameraStream(next);
  };

  const buttonReady = isActivityReport
    ? gpsReady
    : withinRadius || (isAdmin && adminOverrideOutside);

  return (
    <div className="fixed inset-0 z-50 bg-[#111111] text-white flex flex-col justify-between overflow-hidden select-none">
      {/* Fullscreen Live Camera Video */}
      <video
        ref={videoRef}
        playsInline
        muted
        className={`absolute inset-0 w-full h-full object-cover ${
          cameraActive ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {!cameraActive && (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#141413] gap-3">
          <Camera className="w-10 h-10 text-stone-400" />
          <p className="text-xs text-stone-300 max-w-xs leading-relaxed">
            {cameraError || 'Membuka kamera geotag penuh...'}
          </p>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] px-4 py-2 rounded-full bg-white/15 border border-white/25 text-xs font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>Buka Kamera Perangkat</span>
          </button>
        </div>
      )}

      {/* Top Scrim Header (Posko Name + Live Time + Camera/GPS Controls) */}
      <div className="relative z-10 px-6 pt-safe pb-4 bg-gradient-to-b from-black/80 via-black/40 to-transparent">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                stopCameraStream();
                onClose();
              }}
              aria-label="Tutup layar absen"
              className="min-h-[44px] min-w-[44px] -ml-2 rounded-full hover:bg-white/10 flex items-center justify-center text-white shrink-0 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="text-[15px] font-bold text-white truncate">
                {targetPosko ? targetPosko.name : 'Pos Pam Dishub Banten'}
              </div>
              <div className="text-[11px] text-white/70 truncate">{operationLabel}</div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <span className="text-[15px] font-bold font-mono tabular-nums text-white mr-1">
              {shortTimeLabel}
            </span>
            <button
              type="button"
              onClick={refreshSingleGps}
              aria-label="Segarkan GPS"
              className="min-h-[44px] min-w-[44px] rounded-full hover:bg-white/10 flex items-center justify-center text-white/90 cursor-pointer"
            >
              <LocateFixed className={`w-4 h-4 ${isLocating ? 'text-amber-300' : ''}`} />
            </button>
            <button
              type="button"
              onClick={handleSwitchCamera}
              aria-label="Ganti kamera depan atau belakang"
              className="min-h-[44px] min-w-[44px] -mr-2 rounded-full hover:bg-white/10 flex items-center justify-center text-white/90 cursor-pointer"
            >
              <SwitchCamera className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Center Dashed Geofence Circle + Live Status & Coordinates */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 pointer-events-none">
        <div className="relative w-[264px] h-[264px] flex items-center justify-center">
          <svg
            viewBox="0 0 280 280"
            className="w-full h-full"
            role="img"
            aria-label="Petugas berada di dalam lingkaran posko"
          >
            <circle
              cx="140"
              cy="140"
              r="128"
              fill="none"
              stroke={!gpsReady ? '#ffffff' : withinRadius ? '#ffffff' : '#fca5a5'}
              strokeWidth="2"
              strokeDasharray="6 8"
              opacity="0.85"
            />
            <circle cx="140" cy="140" r="8" fill="#ffffff" />
          </svg>

          {gpsReady && (
            <div
              aria-hidden="true"
              style={{
                transform: `translate(${officerDotOffset.x * 1.4}px, ${officerDotOffset.y * 1.4}px)`,
              }}
              className={`absolute w-3.5 h-3.5 rounded-full border-2 border-[#111111] shadow-md transition-transform duration-300 ${
                withinRadius ? 'bg-emerald-400' : 'bg-amber-300'
              }`}
            />
          )}
        </div>

        <div className="mt-4 text-center space-y-1.5 drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
          <div
            className={`text-base font-bold ${
              !gpsReady
                ? 'text-white'
                : withinRadius
                  ? 'text-white'
                  : isActivityReport
                    ? 'text-sky-200'
                    : 'text-red-300'
            }`}
          >
            {!gpsReady ? (
              <span className="inline-flex items-center gap-2">
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Mencari GPS…</span>
              </span>
            ) : withinRadius ? (
              `Di dalam radius · ${formatDistance(distanceMeters)} dari posko`
            ) : isActivityReport ? (
              `Jarak ${formatDistance(distanceMeters)} dari posko`
            ) : (
              `Di luar radius · ${formatDistance(distanceMeters)} dari posko`
            )}
          </div>

          <div className="text-[13px] text-[#BDB1AA] font-mono tabular-nums">
            {gpsReady
              ? `${lat.toFixed(4)}, ${lng.toFixed(4)} · akurasi ${Math.round(accuracyMeters)} m`
              : `${liveClockLabel} · radius ${radiusMeters} m`}
          </div>
        </div>
      </div>

      {/* Saved Banner */}
      {savedBanner && (
        <div className="absolute inset-x-6 top-1/2 -translate-y-1/2 z-30 px-5 py-4 rounded-2xl bg-emerald-700 text-white shadow-xl flex items-center justify-center gap-3">
          <CheckCircle2 className="w-6 h-6 shrink-0" />
          <span className="text-sm font-bold">{savedBanner}</span>
        </div>
      )}

      {/* Bottom Controls Dock Matching Mockup */}
      <div className="relative z-20 rounded-t-[28px] px-6 pt-5 pb-safe bg-gradient-to-t from-black/95 via-black/75 to-transparent space-y-4">
        {(geoError || submitError) && (
          <div className="px-3.5 py-2.5 rounded-2xl bg-red-950/90 border border-red-400/40 text-xs text-red-100 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 text-red-300 shrink-0 mt-0.5" />
            <span>{submitError || geoError}</span>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 text-sm text-white">
          <span className="font-medium truncate">
            {resolvedAssignment.shift} · {dutyStatusLabel}
          </span>
          <span className="text-xs font-mono tabular-nums text-white/70 shrink-0">
            {shortTimeLabel} WIB
          </span>
        </div>

        {/* Admin Override when Outside Radius */}
        {!isActivityReport && isAdmin && gpsReady && !withinRadius && (
          <button
            type="button"
            onClick={() => setAdminOverrideOutside((v) => !v)}
            className={`w-full min-h-[40px] px-3 py-1.5 rounded-2xl text-xs font-bold border cursor-pointer ${
              adminOverrideOutside
                ? 'bg-amber-400 text-[#2B1D18] border-amber-300'
                : 'bg-white/15 text-amber-200 border-white/25'
            }`}
          >
            {adminOverrideOutside
              ? 'Override Admin Aktif (Izinkan di Luar Radius)'
              : 'Mode Admin: Buka Kunci di Luar Radius'}
          </button>
        )}

        {/* Hidden Native Camera Fallback Input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFallbackFileChange}
          className="hidden"
        />

        {/* Shutter + Kirim Absen Row */}
        <div className="flex items-center gap-4">
          <button
            type="button"
            disabled={!canCapture}
            onClick={() => void handleTapCapture()}
            aria-label={
              buttonReady
                ? 'Ambil foto'
                : 'Tombol rana terkunci di luar radius absensi'
            }
            className={`w-[68px] h-[68px] rounded-full border-[3px] flex items-center justify-center shrink-0 transition-transform cursor-pointer disabled:cursor-not-allowed ${
              buttonReady
                ? 'border-[#2B1D18] bg-white active:scale-95'
                : 'border-white/30 bg-white/15'
            }`}
          >
            {isSaving ? (
              <RefreshCw className="w-6 h-6 text-[#2B1D18] animate-spin" />
            ) : buttonReady ? (
              <span className="block w-[50px] h-[50px] rounded-full bg-[#2B1D18]" />
            ) : (
              <Lock className="w-5 h-5 text-white/75" />
            )}
          </button>

          <button
            type="button"
            disabled={!canCapture}
            onClick={() => void handleTapCapture()}
            className={`flex-1 h-[56px] px-5 rounded-[28px] font-extrabold text-[17px] flex items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed ${
              buttonReady
                ? 'bg-[#C23B26] hover:bg-[#A9311E] text-white'
                : 'bg-white/20 text-white/75'
            }`}
          >
            {isSaving
              ? 'Menyimpan...'
              : !gpsReady
                ? 'Menunggu GPS…'
                : isLockedOutsideRadius
                  ? `Terkunci (${radiusMeters} m)`
                  : isActivityReport
                    ? 'Kirim Bukti'
                    : 'Kirim Absen'}
          </button>
        </div>

        <div className="text-[10px] text-white/55 text-center tracking-wide pb-1">
          © Copyright Diky Wirabuana
        </div>
      </div>
    </div>
  );
}
