import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  BookOpen,
  Camera,
  CheckCircle2,
  LocateFixed,
  RefreshCw,
  ShieldAlert,
  SwitchCamera,
  Upload,
  X,
} from 'lucide-react';
import {InputGuidelinesModal} from './InputGuidelinesModal';
import {
  DUTY_STATUS_OPTIONS,
  KESATUAN_OPTIONS,
  SHIFT_OPTIONS,
  getUserDutyRoles,
  isAdminDutyCategory,
  isMobileUnrestrictedRole,
  isOperationalDutyCategory,
  isPosPjlType,
  normalizeKesatuan,
  requiresLiveCameraRole,
  type AttendanceValidationMode,
  type AttendanceVerificationStatus,
  type CoordSource,
  type DutyCategory,
  type DutyStatus,
  type Kesatuan,
  type Posko,
  type PoskoAssignment,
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
  formatFirestoreFriendlyError,
  generateSafeId,
  getCurrentShiftDefault,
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
import {SimastenBkdLink} from './SimastenBkdLink';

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
  patrolCorridorName?: string;
  validationMode?: AttendanceValidationMode;
  attendanceTaskRole?: DutyCategory;
  startLat?: number;
  startLng?: number;
  distanceMovedMeters?: number;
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
  assignments?: PoskoAssignment[];
  activeOperationId: string;
  activeOperationName?: string;
  shiftOptions?: string[];
  defaultShift?: string;
  currentUserUid: string;
  isAdmin: boolean;
  userBadge: UserBadge | null;
  effectiveDutyCategory?: DutyCategory;
  mode?: CheckInModalMode;
  onSubmit: (payload: CheckInSubmission) => Promise<void>;
}

export function CheckInModal({
  isOpen,
  onClose,
  poskos,
  assignments = [],
  activeOperationId,
  activeOperationName = 'Operasi Posko Dishub Banten',
  shiftOptions = SHIFT_OPTIONS,
  defaultShift,
  currentUserUid,
  isAdmin,
  userBadge,
  effectiveDutyCategory,
  mode = 'attendance',
  onSubmit,
}: CheckInModalProps) {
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
  const [poskoId, setPoskoId] = useState<string>(poskos[0]?.id || '');
  const [officerName, setOfficerName] = useState<string>(userBadge?.displayName || '');
  const [pangkat, setPangkat] = useState<string>(userBadge?.pangkat || '');
  const [nrp, setNrp] = useState<string>(userBadge?.nrp || '');
  const [kesatuan, setKesatuan] = useState<Kesatuan>(() =>
    normalizeKesatuan(userBadge?.kesatuan)
  );
  const [shift, setShift] = useState<ShiftKerja>(defaultShift || shiftOptions[0] || getCurrentShiftDefault());
  const [dutyStatus, setDutyStatus] = useState<DutyStatus>('Hadir');
  const [notes, setNotes] = useState<string>('');
  const [inputGuideOpen, setInputGuideOpen] = useState(false);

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
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>(() =>
    isActivityReport ? 'environment' : 'user'
  );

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
    async (camMode: 'user' | 'environment') => {
      stopCameraStream();
      setCameraError(null);
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(
          'Kamera langsung tidak didukung peramban ini.'
        );
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {facingMode: {ideal: camMode}, width: {ideal: 960}, height: {ideal: 720}},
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
          'Akses kamera ditolak atau tidak ditemukan. Aktifkan izin kamera perangkat untuk melanjutkan.'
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
      const preferred = resolveOfficerAssignedPoskoAndShift({
        userBadge,
        poskos,
        assignments,
        shiftConfig: null,
        preferredTaskRole: selectedTaskRole,
      });
      setPoskoId(preferred.posko?.id || poskos[0].id);
    }
  }, [isOpen, poskoId, poskos, userBadge, assignments, selectedTaskRole]);

  useEffect(() => {
    if (!isOpen) {
      stopCameraStream();
      return;
    }
    const defaultRole =
      (effectiveDutyCategory && selectableTaskRoles.includes(effectiveDutyCategory)
        ? effectiveDutyCategory
        : selectableTaskRoles[0]) ||
      effectiveDutyCategory ||
      'Petugas Gatur Lalin';
    setSelectedTaskRole(defaultRole);
    setAdminAllowOutsideRadius(false);
    setShift(defaultShift || shiftOptions[0] || getCurrentShiftDefault());
    setDutyStatus(mode === 'activity_report' ? 'Pengaturan Lalin' : 'Hadir');
    setNotes('');
    setPhotoDataUrl('');
    setCapturedAtIso('');
    setSubmitError(null);
    const initialFacing: 'user' | 'environment' =
      mode === 'activity_report' ? 'environment' : 'user';
    setFacingMode(initialFacing);
    void fetchFreshGps();
    void startCameraStream(initialFacing);
    // Only initialize GPS and camera when modal opens or mode changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, mode]);

  useEffect(() => {
    if (userBadge) {
      setOfficerName((prev) => prev || userBadge.displayName);
      setPangkat((prev) => prev || userBadge.pangkat);
      setNrp((prev) => prev || userBadge.nrp);
      setKesatuan(normalizeKesatuan(userBadge.kesatuan));
    }
  }, [userBadge]);

  useEffect(() => {
    return () => stopCameraStream();
  }, [stopCameraStream]);

  // Auto-select POS PJL when switching task role to Petugas PJL
  useEffect(() => {
    if (!isOpen || poskos.length === 0) return;
    if (selectedTaskRole === 'Petugas PJL') {
      const currentPosko = poskos.find((p) => p.id === poskoId);
      if (!currentPosko || !isPosPjlType(currentPosko.type)) {
        const pjl = poskos.find((p) => isPosPjlType(p.type));
        if (pjl) setPoskoId(pjl.id);
      }
    }
  }, [isOpen, selectedTaskRole, poskos, poskoId]);

  const isFrontCamera = facingMode === 'user';
  const sensorMode = isActivityReport || !isFrontCamera ? 'subject' : 'face';
  const sensor = useCameraCenterSensor({
    videoRef,
    enabled: isOpen && !photoDataUrl && cameraActive,
    mirrored: isFrontCamera,
    mode: sensorMode,
  });
  const isFrameBlue = cameraActive && sensor.isCentered;

  if (!isOpen) return null;

  const selectedPosko = poskos.find((p) => p.id === poskoId) || poskos[0];
  const resolvedForPosko = resolveOfficerAssignedPoskoAndShift({
    userBadge,
    poskos: selectedPosko ? [selectedPosko] : poskos,
    assignments,
    shiftConfig: null,
    gpsLat: lat,
    gpsLng: lng,
    preferredTaskRole: selectedTaskRole,
  });
  const matchedAssignment = resolvedForPosko.assignment;
  const activeTaskRole: DutyCategory =
    selectableTaskRoles.length > 0 ? selectedTaskRole : effectiveDutyCategory || userBadge?.dutyCategory || 'Petugas Gatur Lalin';
  const hasMultipleTaskRoles = selectableTaskRoles.length > 1;
  const isPatrolOfficer =
    activeTaskRole === 'Petugas Patroli' ||
    (!hasMultipleTaskRoles && isPatrolOfficerAssignment(userBadge, matchedAssignment));
  const isMobileUnrestricted = isMobileUnrestrictedRole(activeTaskRole) || isPatrolOfficer;
  const mustUseLiveCamera = requiresLiveCameraRole(activeTaskRole) || (!hasMultipleTaskRoles && isPatrolOfficer);

  const activePatrolCorridorName = isMobileUnrestricted
    ? matchedAssignment?.patrolCorridorName || selectedPosko?.corridor
    : undefined;
  const activeRadiusLimit = selectedPosko?.radiusMeters ?? DEFAULT_ATTENDANCE_RADIUS_METERS;
  const distanceMeters =
    selectedPosko && lat !== null && lng !== null
      ? calculateDistanceMeters(lat, lng, selectedPosko.lat, selectedPosko.lng)
      : null;
  const withinRadius = distanceMeters !== null && distanceMeters <= activeRadiusLimit;

  const evaluateLocationForCapture = (
    useLat: number,
    useLng: number,
    useAcc: number
  ) => {
    if (isPatrolOfficer) {
      return validatePatrolLocation({
        lat: useLat,
        lng: useLng,
        accuracyMeters: useAcc,
        anchorPosko: selectedPosko,
        patrolCorridorId: matchedAssignment?.patrolCorridorId,
        patrolCorridorName: activePatrolCorridorName,
      });
    }
    if (isMobileUnrestricted) {
      return validateMobileBantenLocation({
        lat: useLat,
        lng: useLng,
        accuracyMeters: useAcc,
        anchorPosko: selectedPosko,
        taskRoleLabel: activeTaskRole,
      });
    }
    return null;
  };

  const mobileEval =
    isMobileUnrestricted && selectedPosko && lat !== null && lng !== null
      ? evaluateLocationForCapture(lat, lng, accuracyMeters)
      : null;
  const locationValid = mobileEval ? mobileEval.valid : withinRadius;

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
      setCameraError('Kamera belum aktif. Klik Buka Kamera Ulang.');
      return;
    }

    if (!sensor.isCentered) {
      setSubmitError(
        sensorMode === 'face'
          ? 'Posisikan wajah di tengah bingkai hingga berwarna biru untuk mengambil foto.'
          : 'Posisikan objek di tengah bingkai hingga berwarna biru untuk mengambil foto.'
      );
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

    const evalSnapshot = evaluateLocationForCapture(useLat, useLng, useAcc);
    const dataUrl = renderGeotagPhotoToDataUrl(videoRef.current, {
      operationName: activeOperationName,
      poskoName: `${selectedPosko.code} — ${selectedPosko.name}`,
      lat: useLat,
      lng: useLng,
      accuracyMeters: useAcc,
      distanceMeters: dist,
      radiusMeters: activeRadiusLimit,
      capturedAtLabel: `${capturedLabel} WIB`,
      validationMode: evalSnapshot
        ? evalSnapshot.valid
          ? evalSnapshot.validationMode
          : isAdmin && adminAllowOutsideRadius
            ? 'admin_override'
            : evalSnapshot.validationMode
        : dist <= activeRadiusLimit
          ? 'posko_radius'
          : isAdmin && adminAllowOutsideRadius
            ? 'admin_override'
            : 'posko_radius',
      patrolCorridorName: evalSnapshot?.matchedCorridorName || activePatrolCorridorName,
    });

    if (dataUrl) {
      setPhotoDataUrl(dataUrl);
      setCapturedAtIso(now.toISOString());
      setCoordSource('gps_camera');
      stopCameraStream();
    }
  };

  const handleFallbackPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (mustUseLiveCamera) return;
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
        const evalSnapshot = evaluateLocationForCapture(useLat, useLng, useAcc);
        const stamped = renderGeotagPhotoToDataUrl(img, {
          operationName: activeOperationName,
          poskoName: `${selectedPosko.code} — ${selectedPosko.name}`,
          lat: useLat,
          lng: useLng,
          accuracyMeters: useAcc,
          distanceMeters: dist,
          radiusMeters: activeRadiusLimit,
          capturedAtLabel: `${capturedLabel} WIB`,
          validationMode: evalSnapshot
            ? evalSnapshot.valid
              ? evalSnapshot.validationMode
              : isAdmin && adminAllowOutsideRadius
                ? 'admin_override'
                : evalSnapshot.validationMode
            : dist <= activeRadiusLimit
              ? 'posko_radius'
              : isAdmin && adminAllowOutsideRadius
                ? 'admin_override'
                : 'posko_radius',
          patrolCorridorName: evalSnapshot?.matchedCorridorName || activePatrolCorridorName,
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
    (isActivityReport || locationValid || (isAdmin && adminAllowOutsideRadius)) &&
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
    const evalResult = evaluateLocationForCapture(lat, lng, accuracyMeters);
    const isGeofenceValid = evalResult ? evalResult.valid : computedDist <= activeRadiusLimit;
    const resolvedValidationMode: AttendanceValidationMode = evalResult
      ? evalResult.valid
        ? evalResult.validationMode
        : isAdmin && adminAllowOutsideRadius
          ? 'admin_override'
          : evalResult.validationMode
      : isGeofenceValid
        ? 'posko_radius'
        : isAdmin && adminAllowOutsideRadius
          ? 'admin_override'
          : 'posko_radius';

    if (!isActivityReport && !isGeofenceValid && !(isAdmin && adminAllowOutsideRadius)) {
      setSubmitError(
        evalResult
          ? evalResult.reason
          : `Jarak Anda ${computedDist} m dari titik Posko (melebihi radius ${activeRadiusLimit} m). Mendekatlah ke lokasi penugasan lalu ambil ulang foto geotag.`
      );
      return;
    }

    const cleanId = generateSafeId('att');
    const resolvedCorridorLabel = sanitizeText(
      evalResult?.matchedCorridorName || activePatrolCorridorName || '',
      FIELD_LIMITS.corridorMax
    );
    const clampedLat = clampLat(lat);
    const clampedLng = clampLng(lng);
    const cleanPayload: CheckInSubmission = {
      id: cleanId,
      operationId: activeOperationId,
      poskoId: selectedPosko.id,
      poskoName: sanitizeText(selectedPosko.name, FIELD_LIMITS.nameMax),
      userId: currentUserUid,
      officerName: sanitizeText(officerName, FIELD_LIMITS.nameMax),
      nrp: normalizeOfficialIdDigits(sanitizeText(nrp, FIELD_LIMITS.nrpMax)),
      pangkat: sanitizeText(pangkat, FIELD_LIMITS.pangkatMax),
      kesatuan,
      shift,
      dutyStatus,
      lat: clampedLat,
      lng: clampedLng,
      startLat: clampedLat,
      startLng: clampedLng,
      distanceMovedMeters: 0,
      attendanceTaskRole: activeTaskRole,
      accuracyMeters: Math.max(0, Math.min(FIELD_LIMITS.accuracyMax, Math.round(accuracyMeters))),
      coordSource,
      distanceFromPoskoMeters: computedDist,
      geofenceValid: isGeofenceValid,
      validationMode: resolvedValidationMode,
      ...(isMobileUnrestricted && resolvedCorridorLabel
        ? {patrolCorridorName: resolvedCorridorLabel}
        : {}),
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
      setSubmitError(formatFirestoreFriendlyError(err, 'Gagal menyimpan data absensi.'));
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
                : isMobileUnrestricted
                  ? `Absensi Mobile / Bergerak (${activeTaskRole}) — bebas radius posko di seluruh wilayah Provinsi Banten.`
                  : `Terkunci lokasi: Wajib berada dalam radius ${activeRadiusLimit} meter dari ${selectedPosko?.code || 'Posko'} penugasan.`}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setInputGuideOpen(true)}
              className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/70 border border-sky-200 dark:border-sky-800 text-[11px] font-bold text-[#1D4ED8] dark:text-sky-300 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Pedoman Input</span>
              <span className="sm:hidden">Pedoman</span>
            </button>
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

          {/* Multi-role Selector: Absen Sebagai Tugas Apa */}
          {selectableTaskRoles.length > 1 && (
            <div className="p-3.5 rounded-xl bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/60 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-sky-950 dark:text-sky-200">
                  Absen Sebagai Tugas Apa?
                </span>
                <span className="text-[11px] font-medium text-sky-800 dark:text-sky-300">
                  {isMobileUnrestricted ? 'Bebas Lokasi (Banten)' : 'Terkunci Radius Posko'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {selectableTaskRoles.map((roleOpt) => {
                  const chosen = activeTaskRole === roleOpt;
                  const roleFree = isMobileUnrestrictedRole(roleOpt);
                  return (
                    <button
                      key={roleOpt}
                      type="button"
                      onClick={() => setSelectedTaskRole(roleOpt)}
                      className={`px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                        chosen
                          ? 'bg-sky-700 text-white border-sky-800 shadow-xs'
                          : 'bg-white dark:bg-[#1B1B22] text-slate-800 dark:text-stone-200 border-slate-300 dark:border-[#3A3A47] hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-bold">{roleOpt}</div>
                      <div
                        className={`text-[10px] mt-0.5 ${
                          chosen ? 'text-sky-100' : 'text-slate-500 dark:text-stone-400'
                        }`}
                      >
                        {roleFree
                          ? 'Absensi Mobile / Bergerak + Kamera Langsung'
                          : roleOpt === 'Petugas PJL'
                            ? 'Terkunci Radius POS PJL (Segitiga Kuning)'
                            : 'Terkunci Radius Titik Posko'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Posko & Shift */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="att-posko" className="block text-xs font-semibold text-slate-700 dark:text-stone-300">
                {activeTaskRole === 'Petugas PJL'
                  ? 'Titik POS PJL / Posko Penugasan'
                  : isMobileUnrestricted
                    ? 'Posko Induk / Referensi Wilayah'
                    : 'Posko Penugasan'}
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
                      {p.code} — {p.name} ({p.type}, R {p.radiusMeters}m)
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
                  onChange={(e) => setNrp(normalizeOfficialIdDigits(e.target.value))}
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
                  {isMobileUnrestricted
                    ? `Kamera Geotag Langsung · ${activeTaskRole}`
                    : `Kamera Geotag & Verifikasi Radius ${activeRadiusLimit} Meter`}
                </h3>
                <p className="text-xs text-slate-500 dark:text-stone-400">
                  {mustUseLiveCamera
                    ? 'Kamera langsung wajib untuk peran ini — unggah galeri dinonaktifkan & GPS awal tercatat otomatis.'
                    : 'Foto kamera otomatis menyematkan koordinat GPS, waktu, dan jarak ke Posko.'}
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
                    ? 'Mode Bukti Kegiatan (lapangan)'
                    : isMobileUnrestricted
                      ? 'Bebas Radius (Wilayah Banten)'
                      : `Batas radius: ${activeRadiusLimit} m`}
                </div>
              </div>

              <div>
                <div className="text-[11px] text-slate-500 dark:text-stone-400">
                  {isActivityReport
                    ? 'Status Lokasi Kegiatan'
                    : isMobileUnrestricted
                      ? 'Validasi Lokasi Mobile'
                      : 'Status Geofence'}
                </div>
                {distanceMeters === null ? (
                  <div className="text-xs font-medium text-slate-600 dark:text-stone-400 mt-1">Belum terkunci</div>
                ) : mobileEval ? (
                  mobileEval.valid ? (
                    <div className="space-y-0.5 mt-1">
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>
                          {mobileEval.validationMode === 'posko_radius'
                            ? `Posko Induk (≤ ${activeRadiusLimit}m)`
                            : mobileEval.validationMode === 'mobile_banten'
                              ? 'Absensi Mobile / Bergerak'
                              : 'Di Koridor Patroli'}
                        </span>
                      </div>
                      <div className="text-[10px] text-emerald-700/90 dark:text-emerald-300/90 leading-snug">
                        {mobileEval.reason}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-0.5 mt-1">
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 dark:text-red-400">
                        <ShieldAlert className="w-4 h-4 shrink-0" />
                        <span>Lokasi Belum Memenuhi Syarat</span>
                      </div>
                      <div className="text-[10px] text-red-700/90 dark:text-red-300/90 leading-snug">
                        {mobileEval.reason}
                      </div>
                    </div>
                  )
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
            {!isActivityReport && isAdmin && distanceMeters !== null && !locationValid && (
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
            <div className="border-[3px] border-[#EAB308] rounded-xl overflow-hidden bg-[#0B1222]">
              {photoDataUrl ? (
                <div className="relative">
                  <div className="bg-[#FEF9E7] text-slate-900 border-b border-[#EAB308] px-3 py-1.5 text-[11px] font-bold truncate">
                    Bingkai Emas Provinsi Banten · {selectedPosko?.name || 'Posko Dishub Banten'}
                  </div>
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
                  <div className="bg-[#FEF9E7] text-slate-900 border-b border-[#EAB308] px-3 py-1.5 text-[11px] font-bold truncate">
                    Bingkai Emas Provinsi Banten · {selectedPosko?.name || 'Posko Dishub Banten'}
                  </div>
                  <div className="relative aspect-[4/3] max-h-80 w-full bg-slate-950 flex items-center justify-center overflow-hidden">
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      className={`w-full h-full object-cover ${
                        isFrontCamera ? 'scale-x-[-1]' : ''
                      } ${cameraActive ? 'block' : 'hidden'}`}
                    />
                    {cameraActive && (
                      <div className="absolute inset-0 pointer-events-none">
                        {/* Single Sensitive Tracking Sensor Box (Yellow -> Blue when centered) */}
                        <div
                          style={{
                            left: `${(sensor.trackBox.cx * 100).toFixed(2)}%`,
                            top: `${(sensor.trackBox.cy * 100).toFixed(2)}%`,
                            width: `${(sensor.trackBox.width * 100).toFixed(2)}%`,
                            height: `${(sensor.trackBox.height * 100).toFixed(2)}%`,
                            transform: 'translate(-50%, -50%)',
                          }}
                          className={`absolute rounded-[18px] transition-[left,top,width,height,box-shadow,background-color] duration-75 ease-out ${
                            isFrameBlue
                              ? 'bg-blue-500/[0.08] ring-1 ring-[#3B82F6]/70 shadow-[inset_0_0_20px_rgba(37,99,235,0.28)]'
                              : 'bg-amber-400/[0.06] ring-1 ring-[#FACC15]/70 shadow-[inset_0_0_16px_rgba(250,204,21,0.2)]'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`absolute -top-[2px] -left-[2px] w-7 h-7 border-t-[3px] border-l-[3px] rounded-tl-[16px] ${
                              isFrameBlue ? 'border-[#2563EB]' : 'border-[#FACC15]'
                            }`}
                          />
                          <span
                            aria-hidden="true"
                            className={`absolute -top-[2px] -right-[2px] w-7 h-7 border-t-[3px] border-r-[3px] rounded-tr-[16px] ${
                              isFrameBlue ? 'border-[#2563EB]' : 'border-[#FACC15]'
                            }`}
                          />
                          <span
                            aria-hidden="true"
                            className={`absolute -bottom-[2px] -left-[2px] w-7 h-7 border-b-[3px] border-l-[3px] rounded-bl-[16px] ${
                              isFrameBlue ? 'border-[#2563EB]' : 'border-[#FACC15]'
                            }`}
                          />
                          <span
                            aria-hidden="true"
                            className={`absolute -bottom-[2px] -right-[2px] w-7 h-7 border-b-[3px] border-r-[3px] rounded-br-[16px] ${
                              isFrameBlue ? 'border-[#2563EB]' : 'border-[#FACC15]'
                            }`}
                          />
                          <span
                            className={`absolute -top-3 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-md text-[10px] font-extrabold tracking-wide whitespace-nowrap ${
                              isFrameBlue
                                ? 'bg-[#2563EB] text-white'
                                : 'bg-[#FACC15] text-slate-950'
                            }`}
                          >
                            {sensor.statusLabel}
                          </span>
                          <span
                            aria-hidden="true"
                            className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full border border-white ${
                              isFrameBlue ? 'bg-[#3B82F6]' : 'bg-[#FACC15]'
                            }`}
                          />
                        </div>

                        <div
                          className={`absolute bottom-2.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-md text-[11px] font-bold shadow whitespace-nowrap ${
                            isFrameBlue
                              ? 'bg-[#2563EB] text-white'
                              : 'bg-slate-900/90 text-[#FDE047] border border-[#FACC15]/50'
                          }`}
                        >
                          {sensor.detailLabel}
                        </div>
                      </div>
                    )}
                    {!cameraActive && (
                      <div className="p-6 text-center space-y-2 max-w-sm">
                        <Camera className="w-8 h-8 text-slate-400 mx-auto" />
                        <p className="text-xs text-slate-300">
                          {cameraError || 'Menghubungkan ke kamera perangkat...'}
                        </p>
                        {mustUseLiveCamera && (
                          <button
                            type="button"
                            onClick={() => void startCameraStream(facingMode)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>Buka Kamera Ulang</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="p-3 bg-[#0B1222] border-t border-white/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                    <div className={mustUseLiveCamera ? 'flex items-center gap-2' : 'grid grid-cols-2 sm:flex items-center gap-2'}>
                      <button
                        type="button"
                        onClick={handleSwitchCamera}
                        className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-white/10 hover:bg-white/20 rounded-xl whitespace-nowrap cursor-pointer"
                      >
                        <SwitchCamera className="w-4 h-4" />
                        {facingMode === 'environment' ? 'Kamera Belakang' : 'Kamera Depan'}
                      </button>

                      {mustUseLiveCamera ? (
                        <span className="text-[11px] font-semibold text-amber-200 px-2.5 py-1 rounded-lg bg-amber-950/60 border border-amber-400/40">
                          Wajib Kamera Langsung
                        </span>
                      ) : (
                        <>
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
                            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-white/10 hover:bg-white/20 border border-white/15 rounded-xl whitespace-nowrap cursor-pointer"
                          >
                            <Upload className="w-4 h-4" />
                            Kamera HP / Galeri
                          </button>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={!cameraActive || isLocating || !sensor.isCentered}
                      onClick={handleCaptureCameraGeotag}
                      className={`w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50 rounded-full whitespace-nowrap transition-all cursor-pointer disabled:cursor-not-allowed ${
                        isFrameBlue
                          ? 'bg-[#2563EB] hover:bg-[#1D4ED8] shadow-[0_0_18px_rgba(59,130,246,0.45)]'
                          : 'bg-slate-700'
                      }`}
                    >
                      <Camera className="w-4 h-4" />
                      {!sensor.isCentered
                        ? 'Posisikan ke Tengah (Biru)'
                        : isActivityReport
                          ? 'Pas Tengah · Ambil Bukti'
                          : 'Pas Tengah · Ambil Foto Absen'}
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

          {!isActivityReport && <SimastenBkdLink variant="inline" />}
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
      <InputGuidelinesModal
        isOpen={inputGuideOpen}
        onClose={() => setInputGuideOpen(false)}
        initialSection="absen"
        activeOperationName={activeOperationName}
      />
    </div>
  );
}
