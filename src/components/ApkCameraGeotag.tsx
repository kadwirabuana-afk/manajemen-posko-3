import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  BookOpen,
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
import {InputGuidelinesModal} from './InputGuidelinesModal';
import {
  getUserDutyRoles,
  isAdminDutyCategory,
  isMobileUnrestrictedRole,
  isOperationalDutyCategory,
  normalizeKesatuan,
  requiresLiveCameraRole,
  type AttendanceValidationMode,
  type DutyCategory,
  type Posko,
  type PoskoAssignment,
  type ShiftScheduleConfig,
  type UserBadge,
} from '../types/posko';
import {
  DEFAULT_ATTENDANCE_RADIUS_METERS,
  FIELD_LIMITS,
  calculateDistanceMeters,
  clampLat,
  clampLng,
  formatDistance,
  formatFirestoreFriendlyError,
  generateSafeId,
  getTodayDateString,
  isPatrolOfficerAssignment,
  renderGeotagPhotoToDataUrl,
  resolveOfficerAssignedPoskoAndShift,
  sanitizeText,
  validateAttendancePayload,
  validateMobileBantenLocation,
  validatePatrolLocation,
} from '../lib/validation';
import {useCameraCenterSensor} from '../lib/cameraCenterSensor';
import {normalizeOfficialIdDigits} from '../lib/employeeDirectory';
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
  effectiveDutyCategory?: DutyCategory;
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
  effectiveDutyCategory,
  mode,
  onSubmit,
}: ApkCameraGeotagProps) {
  const isActivityReport = mode === 'activity_report';

  const selectableTaskRoles = useMemo(() => {
    const roles = getUserDutyRoles(userBadge).filter(
      (r) => isOperationalDutyCategory(r) && !isAdminDutyCategory(r)
    );
    if (roles.length === 0 && effectiveDutyCategory && isOperationalDutyCategory(effectiveDutyCategory)) {
      return [effectiveDutyCategory];
    }
    return roles;
  }, [userBadge, effectiveDutyCategory]);

  const [selectedTaskRole, setSelectedTaskRole] = useState<DutyCategory>(
    () => effectiveDutyCategory || selectableTaskRoles[0] || 'Petugas Gatur Lalin'
  );

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const watchIdRef = useRef<number | null>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>(() =>
    isActivityReport ? 'environment' : 'user'
  );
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
  const [inputGuideOpen, setInputGuideOpen] = useState(false);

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
        setCameraError('Kamera langsung tidak tersedia pada perangkat ini.');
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
        setCameraError('Izin kamera belum aktif. Izinkan akses kamera perangkat untuk melanjutkan.');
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

    const defaultRole =
      (effectiveDutyCategory && selectableTaskRoles.includes(effectiveDutyCategory)
        ? effectiveDutyCategory
        : selectableTaskRoles[0]) ||
      effectiveDutyCategory ||
      'Petugas Gatur Lalin';
    setSelectedTaskRole(defaultRole);
    setLat(null);
    setLng(null);
    setAccuracyMeters(null);
    setAdminOverrideOutside(false);
    setSavedBanner(null);
    setSubmitError(null);
    setGeoError(null);
    setIsLocating(true);

    const initialFacing: 'environment' | 'user' = isActivityReport ? 'environment' : 'user';
    setFacingMode(initialFacing);
    void startCameraStream(initialFacing);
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

  const activeTaskRole: DutyCategory =
    selectableTaskRoles.length > 0 ? selectedTaskRole : effectiveDutyCategory || userBadge?.dutyCategory || 'Petugas Gatur Lalin';

  const resolvedAssignment = useMemo(
    () =>
      resolveOfficerAssignedPoskoAndShift({
        userBadge,
        poskos,
        assignments,
        shiftConfig,
        gpsLat: lat,
        gpsLng: lng,
        preferredTaskRole: activeTaskRole,
      }),
    [userBadge, poskos, assignments, shiftConfig, lat, lng, activeTaskRole]
  );

  const isFrontCamera = facingMode === 'user';
  const sensorMode = isActivityReport || !isFrontCamera ? 'subject' : 'face';
  const sensor = useCameraCenterSensor({
    videoRef,
    enabled: isOpen && cameraActive && !savedBanner,
    mirrored: isFrontCamera,
    mode: sensorMode,
  });

  if (!isOpen) return null;

  const targetPosko = resolvedAssignment.posko;
  const hasMultipleTaskRoles = selectableTaskRoles.length > 1;
  const isPatrolOfficer =
    activeTaskRole === 'Petugas Patroli' ||
    (!hasMultipleTaskRoles && isPatrolOfficerAssignment(userBadge, resolvedAssignment.assignment));
  const isMobileUnrestricted = isMobileUnrestrictedRole(activeTaskRole) || isPatrolOfficer;
  const mustUseLiveCamera = requiresLiveCameraRole(activeTaskRole) || (!hasMultipleTaskRoles && isPatrolOfficer);

  const activePatrolCorridorName = isMobileUnrestricted
    ? resolvedAssignment.assignment?.patrolCorridorName || targetPosko?.corridor
    : undefined;
  const radiusMeters = targetPosko?.radiusMeters ?? DEFAULT_ATTENDANCE_RADIUS_METERS;
  const distanceMeters =
    targetPosko && lat !== null && lng !== null
      ? calculateDistanceMeters(lat, lng, targetPosko.lat, targetPosko.lng)
      : null;
  const gpsReady =
    lat !== null && lng !== null && accuracyMeters !== null && distanceMeters !== null;
  const withinRadius = gpsReady && distanceMeters <= radiusMeters;

  const evaluateLocation = (useLat: number, useLng: number, useAcc: number) => {
    if (isPatrolOfficer) {
      return validatePatrolLocation({
        lat: useLat,
        lng: useLng,
        accuracyMeters: useAcc,
        anchorPosko: targetPosko,
        patrolCorridorId: resolvedAssignment.assignment?.patrolCorridorId,
        patrolCorridorName: activePatrolCorridorName,
      });
    }
    if (isMobileUnrestricted) {
      return validateMobileBantenLocation({
        lat: useLat,
        lng: useLng,
        accuracyMeters: useAcc,
        anchorPosko: targetPosko,
        taskRoleLabel: activeTaskRole,
      });
    }
    return null;
  };

  const mobileEval = gpsReady ? evaluateLocation(lat, lng, accuracyMeters) : null;
  const locationValid = mobileEval ? mobileEval.valid : withinRadius;

  const isLockedOutsideRadius =
    !isActivityReport && (!gpsReady || (!locationValid && !(isAdmin && adminOverrideOutside)));

  const needsCenterLock = cameraActive && !sensor.isCentered;

  const canCapture =
    Boolean(targetPosko) &&
    gpsReady &&
    !isSaving &&
    !savedBanner &&
    !isLockedOutsideRadius &&
    !needsCenterLock &&
    (!mustUseLiveCamera || cameraActive);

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
    const evalAtCapture = evaluateLocation(useLat, useLng, useAcc);
    const isGeofenceValid = evalAtCapture ? evalAtCapture.valid : dist <= radiusMeters;
    const resolvedValidationMode: AttendanceValidationMode = evalAtCapture
      ? evalAtCapture.valid
        ? evalAtCapture.validationMode
        : isAdmin && adminOverrideOutside
          ? 'admin_override'
          : evalAtCapture.validationMode
      : isGeofenceValid
        ? 'posko_radius'
        : isAdmin && adminOverrideOutside
          ? 'admin_override'
          : 'posko_radius';

    if (!isActivityReport && !isGeofenceValid && !(isAdmin && adminOverrideOutside)) {
      setSubmitError(
        evalAtCapture
          ? evalAtCapture.reason
          : `Terkunci: Anda berada ${formatDistance(dist)} dari posko (batas radius ${radiusMeters} m).`
      );
      return;
    }

    const resolvedCorridorLabel = sanitizeText(
      evalAtCapture?.matchedCorridorName || activePatrolCorridorName || '',
      FIELD_LIMITS.corridorMax
    );
    const stampedDataUrl = renderGeotagPhotoToDataUrl(source, {
      operationName: operationLabel,
      poskoName: poskoLabel,
      lat: useLat,
      lng: useLng,
      accuracyMeters: useAcc,
      distanceMeters: dist,
      radiusMeters,
      capturedAtLabel: formatWibClockLabel(captureTime),
      validationMode: resolvedValidationMode,
      patrolCorridorName: resolvedCorridorLabel || undefined,
    });

    if (!stampedDataUrl) {
      setSubmitError('Gagal memproses foto geotag dari kamera.');
      return;
    }

    const officerName = sanitizeText(
      userBadge?.displayName || 'Petugas Dishub Banten',
      FIELD_LIMITS.nameMax
    );
    const clampedLat = clampLat(useLat);
    const clampedLng = clampLng(useLng);
    const cleanPayload: CheckInSubmission = {
      id: generateSafeId('att'),
      operationId: activeOperationId,
      poskoId: targetPosko.id,
      poskoName: sanitizeText(targetPosko.name, FIELD_LIMITS.nameMax),
      userId: currentUserUid,
      officerName: officerName.length >= 2 ? officerName : 'Petugas Dishub Banten',
      nrp: normalizeOfficialIdDigits(sanitizeText(userBadge?.nrp || '', FIELD_LIMITS.nrpMax)),
      pangkat: sanitizeText(userBadge?.pangkat || '', FIELD_LIMITS.pangkatMax),
      kesatuan: normalizeKesatuan(userBadge?.kesatuan),
      shift: resolvedAssignment.shift,
      dutyStatus: dutyStatusLabel,
      lat: clampedLat,
      lng: clampedLng,
      startLat: clampedLat,
      startLng: clampedLng,
      distanceMovedMeters: 0,
      attendanceTaskRole: activeTaskRole,
      accuracyMeters: Math.max(0, Math.min(FIELD_LIMITS.accuracyMax, Math.round(useAcc))),
      coordSource: 'gps_camera',
      distanceFromPoskoMeters: dist,
      geofenceValid: isGeofenceValid,
      validationMode: resolvedValidationMode,
      ...(isMobileUnrestricted && resolvedCorridorLabel
        ? {patrolCorridorName: resolvedCorridorLabel}
        : {}),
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
      setSubmitError(formatFirestoreFriendlyError(err, 'Gagal mengirim data absensi.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleTapCapture = async () => {
    if (!canCapture || lat === null || lng === null || accuracyMeters === null) return;
    if (!videoRef.current || !cameraActive) {
      if (mustUseLiveCamera) {
        setSubmitError('Kamera langsung wajib aktif untuk peran ini (galeri dinonaktifkan).');
        return;
      }
      fileInputRef.current?.click();
      return;
    }
    if (!sensor.isCentered) {
      setSubmitError(
        sensorMode === 'face'
          ? 'Posisikan wajah di tengah bingkai hingga berwarna biru untuk mengambil absen.'
          : 'Posisikan objek di tengah bingkai hingga berwarna biru untuk mengambil foto.'
      );
      return;
    }
    await finalizeAndSubmitPhoto(videoRef.current, new Date(), lat, lng, accuracyMeters);
  };

  const handleFallbackFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (mustUseLiveCamera) return;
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
    ? gpsReady && !needsCenterLock && (!mustUseLiveCamera || cameraActive)
    : (locationValid || (isAdmin && adminOverrideOutside)) &&
      !needsCenterLock &&
      (!mustUseLiveCamera || cameraActive);

  const isFrameBlue = cameraActive && sensor.isCentered;
  const trackBorderColor = isFrameBlue ? 'border-[#2563EB]' : 'border-[#FACC15]';
  const trackLeft = `${(sensor.trackBox.cx * 100).toFixed(2)}%`;
  const trackTop = `${(sensor.trackBox.cy * 100).toFixed(2)}%`;
  const trackWidth = `${(sensor.trackBox.width * 100).toFixed(2)}%`;
  const trackHeight = `${(sensor.trackBox.height * 100).toFixed(2)}%`;
  const goldHeaderLabel = targetPosko
    ? `Bingkai Emas Provinsi Banten · ${targetPosko.name}`
    : 'Bingkai Emas Provinsi Banten · Posko Dishub Banten';

  return (
    <div className="fixed inset-0 z-50 bg-[#0B1222] text-white flex flex-col overflow-hidden select-none">
      {/* Top Gold Frame Header Strip */}
      <div className="relative z-20 bg-[#FEF9E7] text-slate-900 border-b-2 border-[#EAB308] pt-safe px-3 pb-2 shrink-0">
        <div className="flex items-center justify-between gap-2 min-h-[44px]">
          <button
            type="button"
            onClick={() => {
              stopCameraStream();
              onClose();
            }}
            aria-label="Tutup layar absen"
            className="min-h-[44px] min-w-[44px] -ml-1 rounded-full hover:bg-amber-200/60 flex items-center justify-center text-slate-900 shrink-0 cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex-1 min-w-0 text-center sm:text-left">
            <div className="text-[12px] sm:text-[13px] font-bold tracking-tight text-slate-900 truncate">
              {goldHeaderLabel}
            </div>
            <div className="text-[10px] text-slate-600 truncate">
              {isMobileUnrestricted
                ? `${activeTaskRole} · ${activePatrolCorridorName || 'Wilayah Banten'}`
                : operationLabel}
            </div>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setInputGuideOpen(true)}
              aria-label="Pedoman Input Petugas"
              title="Pedoman Input Petugas"
              className="min-h-[40px] px-2 rounded-lg hover:bg-amber-200/60 flex items-center gap-1 text-[10px] font-bold text-slate-800 cursor-pointer transition-colors"
            >
              <BookOpen className="w-4 h-4" />
              <span className="hidden sm:inline">Pedoman</span>
            </button>
            <button
              type="button"
              onClick={refreshSingleGps}
              aria-label="Segarkan GPS"
              title="Segarkan GPS"
              className="min-h-[44px] min-w-[44px] rounded-full hover:bg-amber-200/60 flex items-center justify-center text-slate-900 cursor-pointer transition-colors"
            >
              <LocateFixed
                className={`w-4 h-4 ${
                  isLocating
                    ? 'text-amber-600 animate-pulse'
                    : gpsReady && locationValid
                      ? 'text-blue-600'
                      : 'text-rose-600'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={handleSwitchCamera}
              aria-label="Ganti kamera depan atau belakang"
              title="Ganti kamera"
              className="min-h-[44px] min-w-[44px] -mr-1 rounded-full hover:bg-amber-200/60 flex items-center justify-center text-slate-900 cursor-pointer transition-colors"
            >
              <SwitchCamera className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Multi-role Task Selector in APK Camera Screen */}
        {hasMultipleTaskRoles && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-semibold text-slate-700 mr-1">Absen sbg:</span>
            {selectableTaskRoles.map((roleOpt) => {
              const active = activeTaskRole === roleOpt;
              return (
                <button
                  key={roleOpt}
                  type="button"
                  onClick={() => setSelectedTaskRole(roleOpt)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#2563EB] text-white border-[#1D4ED8]'
                      : 'bg-white/80 text-slate-700 border-amber-300 hover:bg-amber-100/70'
                  }`}
                >
                  {roleOpt}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main Live Camera Viewport Framed in Gold */}
      <div className="relative flex-1 min-h-0 bg-black border-x-[5px] border-b-[5px] border-[#EAB308] overflow-hidden">
        <video
          ref={videoRef}
          playsInline
          muted
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-200 ${
            isFrontCamera ? 'scale-x-[-1]' : ''
          } ${cameraActive ? 'opacity-100' : 'opacity-0'}`}
        />

        {!cameraActive && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#0F172A] gap-3">
            <Camera className="w-10 h-10 text-slate-400" />
            <p className="text-xs text-slate-300 max-w-xs leading-relaxed">
              {cameraError || 'Membuka kamera geotag penuh...'}
            </p>
            {mustUseLiveCamera ? (
              <button
                type="button"
                onClick={() => void startCameraStream(facingMode)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-xs font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Aktifkan Kamera Langsung</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white/15 border border-white/25 text-xs font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>Buka Kamera Perangkat</span>
              </button>
            )}
          </div>
        )}

        {/* Fixed Center Target Zone + Moving Yellow-to-Blue Face Tracking Sensor Box */}
        <div className="relative z-10 w-full h-full pointer-events-none">
          {/* Top-left/right compact GPS badge bar inside viewfinder */}
          <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums z-20">
            <span
              className={`px-2.5 py-1 rounded-md backdrop-blur-sm border font-sans font-semibold ${
                !gpsReady
                  ? 'bg-slate-900/75 border-amber-400/50 text-amber-200'
                  : locationValid
                    ? 'bg-blue-950/75 border-blue-400/60 text-blue-100'
                    : isActivityReport
                      ? 'bg-slate-900/75 border-sky-400/50 text-sky-100'
                      : 'bg-rose-950/80 border-rose-400/60 text-rose-100'
              }`}
            >
              {!gpsReady
                ? 'Mencari GPS…'
                : mobileEval
                  ? mobileEval.valid
                    ? mobileEval.validationMode === 'posko_radius'
                      ? `GPS OK · ${formatDistance(distanceMeters)}`
                      : mobileEval.validationMode === 'mobile_banten'
                        ? 'GPS OK · Mobile Banten'
                        : `GPS OK · ${mobileEval.matchedCorridorName}`
                    : 'GPS Di Luar Area'
                  : withinRadius
                    ? `GPS OK · ${formatDistance(distanceMeters)}`
                    : isActivityReport
                      ? `GPS · ${formatDistance(distanceMeters)}`
                      : `Di Luar Radius · ${formatDistance(distanceMeters)}`}
            </span>
            <span className="px-2 py-1 rounded-md bg-black/55 text-white/90 backdrop-blur-sm">
              {shortTimeLabel} WIB
            </span>
          </div>

          {/* Single Sensitive Tracking Sensor Box that Follows the Face (Yellow -> Blue when centered) */}
          {cameraActive && (
            <div
              style={{
                left: trackLeft,
                top: trackTop,
                width: trackWidth,
                height: trackHeight,
                transform: 'translate(-50%, -50%)',
              }}
              className={`absolute rounded-[20px] transition-[left,top,width,height,box-shadow,background-color] duration-75 ease-out ${
                isFrameBlue
                  ? 'bg-blue-500/[0.08] ring-1 ring-[#3B82F6]/70 shadow-[inset_0_0_24px_rgba(37,99,235,0.28),0_0_26px_rgba(37,99,235,0.42)]'
                  : 'bg-amber-400/[0.06] ring-1 ring-[#FACC15]/70 shadow-[inset_0_0_18px_rgba(250,204,21,0.2),0_0_20px_rgba(250,204,21,0.3)]'
              }`}
            >
              {/* 4 Rounded Corner Brackets */}
              <span
                aria-hidden="true"
                className={`absolute -top-[2px] -left-[2px] w-9 h-9 border-t-[4px] border-l-[4px] rounded-tl-[18px] transition-colors duration-150 ${trackBorderColor}`}
              />
              <span
                aria-hidden="true"
                className={`absolute -top-[2px] -right-[2px] w-9 h-9 border-t-[4px] border-r-[4px] rounded-tr-[18px] transition-colors duration-150 ${trackBorderColor}`}
              />
              <span
                aria-hidden="true"
                className={`absolute -bottom-[2px] -left-[2px] w-9 h-9 border-b-[4px] border-l-[4px] rounded-bl-[18px] transition-colors duration-150 ${trackBorderColor}`}
              />
              <span
                aria-hidden="true"
                className={`absolute -bottom-[2px] -right-[2px] w-9 h-9 border-b-[4px] border-r-[4px] rounded-br-[18px] transition-colors duration-150 ${trackBorderColor}`}
              />

              {/* Top Floating Label on the Moving Sensor Box */}
              <div
                className={`absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-md text-[10px] font-extrabold tracking-wide whitespace-nowrap shadow-md transition-colors duration-150 ${
                  isFrameBlue
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-[#FACC15] text-slate-950'
                }`}
              >
                {sensor.statusLabel}
              </div>

              {/* Center Dot inside the Moving Sensor Box */}
              <span
                aria-hidden="true"
                className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full border border-white transition-colors duration-150 ${
                  isFrameBlue ? 'bg-[#3B82F6]' : 'bg-[#FACC15]'
                }`}
              />
            </div>
          )}

          {/* Bottom Viewfinder Status Chip & Coordinates */}
          <div className="absolute bottom-3 inset-x-3 flex flex-col items-center gap-1.5 z-20">
            <div
              className={`px-4 py-1.5 rounded-lg text-[12px] font-bold text-center shadow-md transition-colors duration-200 ${
                !gpsReady
                  ? 'bg-slate-900/90 text-amber-200 border border-amber-400/40'
                  : !isActivityReport && !locationValid && !(isAdmin && adminOverrideOutside)
                    ? 'bg-rose-700 text-white'
                    : isFrameBlue
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-slate-900/90 text-[#FDE047] border border-[#FACC15]/60'
              }`}
            >
              {!gpsReady ? (
                <span className="inline-flex items-center gap-2">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Mencari sinyal GPS…</span>
                </span>
              ) : !isActivityReport && !locationValid && !(isAdmin && adminOverrideOutside) ? (
                mobileEval ? mobileEval.reason : `Di luar radius · ${formatDistance(distanceMeters)} dari posko`
              ) : (
                sensor.detailLabel
              )}
            </div>

            <div className="text-[11px] font-mono tabular-nums text-white/90 bg-black/50 px-2.5 py-0.5 rounded backdrop-blur-sm">
              {gpsReady
                ? `${lat.toFixed(4)}, ${lng.toFixed(4)} · akurasi ${Math.round(accuracyMeters)} m`
                : liveClockLabel}
            </div>

            {mustUseLiveCamera && (
              <div className="text-[10px] font-semibold text-amber-200 bg-black/55 px-2 py-0.5 rounded">
                Wajib Kamera Langsung (Galeri Dinonaktifkan)
              </div>
            )}
          </div>
        </div>

        {/* Saved Banner */}
        {savedBanner && (
          <div className="absolute inset-x-6 top-1/2 -translate-y-1/2 z-30 px-5 py-4 rounded-2xl bg-[#2563EB] text-white shadow-xl flex items-center justify-center gap-3">
            <CheckCircle2 className="w-6 h-6 shrink-0" />
            <span className="text-sm font-bold">{savedBanner}</span>
          </div>
        )}
      </div>

      {/* Bottom Dark Navy Shutter Dock */}
      <div className="relative z-20 bg-[#0B1222] px-5 pt-3.5 pb-safe shrink-0 space-y-2.5">
        {(geoError || submitError) && (
          <div className="px-3 py-2 rounded-xl bg-red-950/90 border border-red-400/40 text-[11px] text-red-100 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 text-red-300 shrink-0 mt-0.5" />
            <span className="leading-snug">{submitError || geoError}</span>
          </div>
        )}

        {/* Admin Override when Outside Radius */}
        {!isActivityReport && isAdmin && gpsReady && !locationValid && (
          <button
            type="button"
            onClick={() => setAdminOverrideOutside((v) => !v)}
            className={`w-full min-h-[38px] px-3 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer transition-colors ${
              adminOverrideOutside
                ? 'bg-amber-400 text-slate-950 border-amber-300'
                : 'bg-white/10 text-amber-200 border-white/20'
            }`}
          >
            {adminOverrideOutside
              ? 'Override Admin Aktif (Izinkan di Luar Radius)'
              : 'Mode Admin: Buka Kunci di Luar Radius'}
          </button>
        )}

        {/* Hidden Native Camera Fallback Input (only when not live-camera restricted) */}
        {!mustUseLiveCamera && (
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFallbackFileChange}
            className="hidden"
          />
        )}

        {/* Centered Blue Circular Shutter Button */}
        <div className="flex flex-col items-center gap-2 pt-0.5">
          <button
            type="button"
            disabled={!canCapture}
            onClick={() => void handleTapCapture()}
            aria-label={
              buttonReady
                ? 'Ambil foto absen'
                : needsCenterLock
                  ? 'Posisikan wajah di tengah hingga bingkai biru'
                  : 'Tombol foto terkunci menunggu GPS atau lokasi valid'
            }
            className={`w-[74px] h-[74px] rounded-full border-[4px] border-[#0B1222] flex items-center justify-center transition-all duration-200 cursor-pointer disabled:cursor-not-allowed ${
              buttonReady
                ? 'bg-[#2563EB] hover:bg-[#1D4ED8] ring-[3px] ring-[#3B82F6] shadow-[0_0_24px_rgba(59,130,246,0.55)] text-white active:scale-95'
                : 'bg-slate-800 ring-[2px] ring-slate-600/70 text-slate-400'
            }`}
          >
            {isSaving ? (
              <RefreshCw className="w-7 h-7 animate-spin" />
            ) : buttonReady ? (
              <Camera className="w-7 h-7" />
            ) : (
              <Lock className="w-6 h-6" />
            )}
          </button>

          <div
            className={`text-[12px] font-bold text-center transition-colors duration-200 ${
              isSaving
                ? 'text-sky-300'
                : buttonReady
                  ? 'text-[#60A5FA]'
                  : !gpsReady || isLockedOutsideRadius
                    ? 'text-slate-300'
                    : 'text-amber-300'
            }`}
          >
            {isSaving
              ? 'Menyimpan foto & GPS...'
              : !gpsReady
                ? 'Menunggu sinyal GPS perangkat…'
                : mustUseLiveCamera && !cameraActive
                  ? 'Aktifkan kamera langsung…'
                  : isLockedOutsideRadius
                    ? isMobileUnrestricted
                      ? 'Di luar Banten / akurasi GPS lemah'
                      : `Terkunci di luar radius ${radiusMeters} m`
                    : needsCenterLock
                      ? 'Belum di tengah · Bingkai harus biru untuk absen'
                      : sensorMode === 'face'
                        ? isActivityReport
                          ? 'Wajah pas di tengah · Ketuk untuk kirim bukti'
                          : 'Wajah pas di tengah · Ketuk untuk absen'
                        : isActivityReport
                          ? 'Objek pas di tengah · Ketuk untuk kirim bukti'
                          : 'Objek pas di tengah · Ketuk untuk absen'}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400 border-t border-white/10 pt-2">
          <span className="truncate">
            {resolvedAssignment.shift} · {dutyStatusLabel} ({activeTaskRole})
          </span>
          <span className="text-[10px] text-slate-500 whitespace-nowrap shrink-0">
            © Diky Wirabuana
          </span>
        </div>
      </div>

      <InputGuidelinesModal
        isOpen={inputGuideOpen}
        onClose={() => setInputGuideOpen(false)}
        initialSection="absen"
        activeOperationName={activeOperationName}
      />
    </div>
  );
}
