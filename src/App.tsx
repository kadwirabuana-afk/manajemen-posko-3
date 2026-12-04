import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Capacitor} from '@capacitor/core';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AlertTriangle,
  Ban,
  BarChart3,
  Bell,
  Building2,
  Camera,
  ClipboardCheck,
  Clock,
  Compass,
  Copy,
  Download,
  Edit3,
  Eye,
  FileText,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Plus,
  Power,
  Trash2,
  UserCheck,
  UserCog,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  OperationType,
  auth,
  captureDriveTokenFromUserCredential,
  clearDriveAccessToken,
  connectGoogleDriveAccount,
  db,
  formatFirebaseAuthError,
  getAuthEnvironmentInfo,
  getDriveAccessToken,
  googleProvider,
  handleFirestoreError,
  signInWithGoogleNative,
  signOutGoogleNative,
  subscribeDriveAccessToken,
  type FormattedAuthError,
} from './firebase';
import {
  KESATUAN_OPTIONS,
  isPassengerLocationType,
  type AdminBroadcast,
  type Attendance,
  type AttendanceVerificationStatus,
  type BroadcastAudience,
  type BroadcastPriority,
  type BroadcastReadReceipt,
  type DutyCategory,
  type DutyStatus,
  type EmploymentType,
  type Kesatuan,
  type Operation,
  type PassengerLog,
  type Posko,
  type PoskoAssignment,
  type PoskoChatMessage,
  type ShiftScheduleConfig,
  type UserBadge,
  type UserRole,
} from './types/posko';
import {
  DEFAULT_ATTENDANCE_RADIUS_METERS,
  FIELD_LIMITS,
  calculateDistanceMeters,
  clampLat,
  clampLng,
  compressChatImageToDataUrl,
  exportPassengerLogsToCsv,
  generateSafeId,
  getCurrentShiftDefault,
  getFirstName,
  getOfficerAttendanceToday,
  getShiftOptionsFromConfig,
  getTodayDateString,
  getUserAssignedPoskos,
  hasPoskoAttendanceToday,
  isUserAssignedToPosko,
  resolveOfficerAssignedPoskoAndShift,
  sanitizeText,
  validateAdminBroadcastPayload,
  validatePoskoChatPayload,
} from './lib/validation';
import {type BantenTrafficSnapshot, type TomTomTrafficIncident} from './lib/bantenTraffic';
import {
  computePrayerScheduleForLocation,
  DEFAULT_BANTEN_PRAYER_LOCATION,
  hasPrayerNotifFired,
  isPrayerNotificationEnabled,
  loadPrayerLocationPref,
  markPrayerNotifFired,
  savePrayerLocationPref,
  setPrayerNotificationEnabled,
  type PrayerLocationTarget,
} from './lib/prayerSchedule';
import {
  BANTEN_POSKO_PENDING_COORDS,
  BANTEN_POSKO_PRESETS,
  buildPublicPreviewPoskos,
} from './lib/bantenPoskoPresets';
import {
  deleteDriveFile,
  formatGoogleDriveError,
  isDriveAuthExpiredError,
  listDriveAttendancePhotos,
  uploadAttendancePhotoToDrive,
  uploadChatAttachmentToDrive,
  uploadChatDataUrlToDrive,
  uploadFileToDrive,
  type AttendanceForDrive,
  type DrivePhotoFile,
} from './lib/googleDrive';
import {
  deleteLocalGalleryPhoto,
  listLocalGalleryPhotos,
  savePhotoToLocalGallery,
  updateLocalGalleryDriveStatus,
  type LocalActivityPhoto,
} from './lib/localActivityGallery';
import {type MapFocusTarget} from './components/PoskoMap';
import {AdminBroadcastSection} from './components/AdminBroadcastSection';
import {ApkCameraGeotag} from './components/ApkCameraGeotag';
import {
  CheckInModal,
  type CheckInModalMode,
  type CheckInSubmission,
} from './components/CheckInModal';
import {GoogleDriveStorageCard} from './components/GoogleDriveStorageCard';
import {DailyLeadershipReportModal} from './components/DailyLeadershipReportModal';
import {EmployeeDirectorySelect} from './components/EmployeeDirectorySelect';
import {LocalActivityGalleryCard} from './components/LocalActivityGalleryCard';
import {type PoskoChatSendInput} from './components/PoskoChatPopupPanel';
import {PrayerScheduleWidget} from './components/PrayerScheduleWidget';
import {RunningHighlightTicker} from './components/RunningHighlightTicker';
import {
  PoskoModal,
  type OperationFormPayload,
  type PoskoAssignmentDraft,
  type PoskoFormPayload,
} from './components/PoskoModal';
import {PassengerModal, type PassengerLogFormPayload} from './components/PassengerModal';
import {PassengerPanel} from './components/PassengerPanel';
import {NataruComparisonTab} from './components/NataruComparisonTab';
import {RecapPanel} from './components/RecapPanel';
import {ShiftScheduleEditor} from './components/ShiftScheduleEditor';
import {UserManagementPanel, type UserPrivateContactInfo} from './components/UserManagementPanel';
import {PublicMapDashboard} from './components/PublicMapDashboard';
import {MobileLoginScreen} from './components/MobileLoginScreen';
import {MobileApkShell} from './components/MobileApkShell';
import {OfflineIndicator, PWAInstallButton} from './components/PWAInstallButton';
import {BantenRadioProvider} from './components/BantenRadioContext';
import {
  BantenRadioDrawerModal,
  BantenRadioMiniStrip,
  BantenRadioTriggerButton,
} from './components/BantenRadioPlayer';
import {ThemeToggleButton} from './components/ThemeContext';
import {
  DisabledAccountGate,
  IdentityVerificationGate,
  PendingVerificationGate,
  ProfileAndPhotoSetupGate,
  ProfilePhotoCaptureBox,
} from './components/UserOnboardingGates';
import {matchDishubEmployeeByNameAndNip} from './lib/employeeDirectory';
import {
  isPosReportSfxMuted,
  playPosReportNotificationSfx,
  playPrayerTimeNotificationSfx,
  registerGlobalAudioUnlock,
  setPosReportSfxMuted,
} from './lib/notificationSfx';

type NavTab = 'overview' | 'nataru' | 'passengers' | 'recap' | 'posko' | 'users' | 'profile';
type AdminPreviewMode =
  | 'auto'
  | 'admin'
  | 'petugas_lalin'
  | 'petugas_penumpang'
  | 'petugas_luar';

function DishubLogo({className = 'h-12 w-auto'}: {className?: string}) {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return (
      <div className="inline-flex items-center gap-2 text-[#1C1917] font-bold">
        <Compass className="w-6 h-6 text-[#E55039] shrink-0" />
        <span className="tracking-tight">Dishub Provinsi Banten</span>
      </div>
    );
  }

  return (
    <img
      src="/assets/dishub-banten-logo.png"
      alt="Logo Dinas Perhubungan Provinsi Banten"
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className={`${className} object-contain select-none`}
    />
  );
}

export default function App() {
  return (
    <BantenRadioProvider>
      <AppContent />
      <BantenRadioDrawerModal />
    </BantenRadioProvider>
  );
}

function AppContent() {
  // TomTom Free Daily Traffic Quota Notice State (stops automatically without billing)
  const [trafficQuotaStatus, setTrafficQuotaStatus] = useState<'quota' | 'invalid_key' | null>(null);

  // Auth & User State
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<FormattedAuthError | null>(null);
  const [userBadge, setUserBadge] = useState<UserBadge | null>(null);
  const [userPhone, setUserPhone] = useState('');
  const [adminPreviewMode, setAdminPreviewMode] = useState<AdminPreviewMode>('auto');

  // Firestore Real-Time Collections
  const [operations, setOperations] = useState<Operation[]>([]);
  const [poskos, setPoskos] = useState<Posko[]>([]);
  const [poskoAssignments, setPoskoAssignments] = useState<PoskoAssignment[]>([]);
  const [poskoChats, setPoskoChats] = useState<PoskoChatMessage[]>([]);
  const [passengerLogs, setPassengerLogs] = useState<PassengerLog[]>([]);
  const [attendances, setAttendances] = useState<Attendance[]>([]);
  const [allUsers, setAllUsers] = useState<UserBadge[]>([]);
  const [userPrivateInfoByUid, setUserPrivateInfoByUid] = useState<
    Record<string, UserPrivateContactInfo>
  >({});
  const [broadcasts, setBroadcasts] = useState<AdminBroadcast[]>([]);
  const [readReceiptsByBroadcast, setReadReceiptsByBroadcast] = useState<
    Record<string, BroadcastReadReceipt[]>
  >({});
  const [shiftConfig, setShiftConfig] = useState<ShiftScheduleConfig | null>(null);
  const [dataLoading, setDataLoading] = useState(true);

  // Active Navigation & Selection
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [previewMenuOpen, setPreviewMenuOpen] = useState(false);
  const [selectedOperationId, setSelectedOperationId] = useState<string>('');
  const [mapFocusTarget, setMapFocusTarget] = useState<MapFocusTarget | null>(null);
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false
  );
  const [shellPreference, setShellPreference] = useState<'auto' | 'mobile' | 'desktop'>('auto');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 1023px)');
    const sync = () => setIsMobileViewport(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Modals & Coordinate Picking
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [checkInMode, setCheckInMode] = useState<CheckInModalMode>('attendance');
  const [passengerModalState, setPassengerModalState] = useState<{
    open: boolean;
    editing: PassengerLog | null;
  }>({open: false, editing: null});
  const [poskoModalState, setPoskoModalState] = useState<{
    open: boolean;
    mode: 'posko' | 'operation';
    editing: Posko | null;
    editingOperation: Operation | null;
  }>({open: false, mode: 'posko', editing: null, editingOperation: null});
  const [leadershipReportOpen, setLeadershipReportOpen] = useState(false);

  const [mapPickForPosko, setMapPickForPosko] = useState(false);
  const [pickedCoords, setPickedCoords] = useState<{lat: number; lng: number} | null>(null);

  // Action feedback & inline confirmations
  const [updatingAttendanceId, setUpdatingAttendanceId] = useState<string | null>(null);
  const [duplicatingOpId, setDuplicatingOpId] = useState<string | null>(null);
  const [importingPresets, setImportingPresets] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<
    | {kind: 'attendance'; item: Attendance}
    | {kind: 'posko'; item: Posko}
    | {kind: 'passengerLog'; item: PassengerLog}
    | {kind: 'operation'; item: Operation}
    | {kind: 'user'; item: UserBadge}
    | null
  >(null);

  // Banten Live Traffic & Congestion Notification State
  const [bantenTraffic, setBantenTraffic] = useState<BantenTrafficSnapshot>({
    corridors: [],
    lastCheckedAt: null,
    loading: false,
    error: null,
  });
  const [trafficRefreshTrigger, setTrafficRefreshTrigger] = useState(0);
  const [browserNotifPerm, setBrowserNotifPerm] = useState<NotificationPermission | 'unsupported'>(
    () => (typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported')
  );
  const notifiedMacetIdsRef = useRef<Set<string>>(new Set());
  const [sfxMuted, setSfxMuted] = useState<boolean>(() => isPosReportSfxMuted());
  const [tomTomIncidents, setTomTomIncidents] = useState<TomTomTrafficIncident[]>([]);
  const [prayerGpsCoords, setPrayerGpsCoords] = useState<{lat: number; lng: number} | null>(null);
  const [prayerGpsLoading, setPrayerGpsLoading] = useState(false);
  const [prayerLocationPref, setPrayerLocationPref] = useState<string>(() =>
    loadPrayerLocationPref()
  );
  const [prayerNotifEnabled, setPrayerNotifEnabled] = useState<boolean>(() =>
    isPrayerNotificationEnabled()
  );
  const [prayerClockNow, setPrayerClockNow] = useState<Date>(() => new Date());
  const [activePrayerBanner, setActivePrayerBanner] = useState<{
    prayerName: string;
    time: string;
    locationLabel: string;
  } | null>(null);
  const prayerNotifiedKeysRef = useRef<Set<string>>(new Set());
  const posChatsInitializedRef = useRef(false);
  const seenPoskoChatIdsRef = useRef<Set<string>>(new Set());
  const isExternalOfficerRef = useRef(false);
  const isPendingOrDisabledRef = useRef(true);

  useEffect(() => registerGlobalAudioUnlock(), []);

  // Profile Form State
  const [profName, setProfName] = useState('');
  const [profPangkat, setProfPangkat] = useState('');
  const [profNrp, setProfNrp] = useState('');
  const [profKesatuan, setProfKesatuan] = useState<Kesatuan>('Bidang Lalu Lintas (LLAJ)');
  const [profDutyCategory, setProfDutyCategory] = useState<DutyCategory>('Pengatur Lalu Lintas');
  const [profPhotoDataUrl, setProfPhotoDataUrl] = useState('');
  const [profSaving, setProfSaving] = useState(false);

  // Personal Google Drive File & Photo Storage State (in-memory OAuth token)
  const [driveAccessToken, setDriveAccessTokenState] = useState<string | null>(() =>
    getDriveAccessToken()
  );
  const [driveConnecting, setDriveConnecting] = useState(false);
  const [driveFiles, setDriveFiles] = useState<DrivePhotoFile[]>([]);
  const [driveLoadingFiles, setDriveLoadingFiles] = useState(false);
  const [uploadingDriveAttId, setUploadingDriveAttId] = useState<string | null>(null);
  const [uploadingDriveFile, setUploadingDriveFile] = useState(false);
  const [deletingDriveFileId, setDeletingDriveFileId] = useState<string | null>(null);
  const [backingUpChatId, setBackingUpChatId] = useState<string | null>(null);
  const [driveError, setDriveError] = useState<string | null>(null);

  // Per-Device Local Activity Gallery State (stored locally in IndexedDB)
  const [localGalleryPhotos, setLocalGalleryPhotos] = useState<LocalActivityPhoto[]>([]);
  const [localGalleryLoading, setLocalGalleryLoading] = useState(true);

  const isBootstrappedAdmin = Boolean(
    user?.emailVerified &&
      user.email?.trim().toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
  );
  const isActualAdmin = isBootstrappedAdmin || userBadge?.role === 'komandan';

  // Effective UI role (supports Admin previewing either Petugas role)
  const effectiveIsAdmin =
    isActualAdmin && (adminPreviewMode === 'auto' || adminPreviewMode === 'admin');
  const effectiveDutyCategory: DutyCategory = useMemo(() => {
    if (isActualAdmin && adminPreviewMode === 'petugas_lalin') return 'Pengatur Lalu Lintas';
    if (isActualAdmin && adminPreviewMode === 'petugas_penumpang') return 'Pendataan Penumpang';
    if (isActualAdmin && adminPreviewMode === 'petugas_luar') return 'Petugas Luar Dishub';
    return (
      userBadge?.dutyCategory || (isActualAdmin ? 'Koordinator Admin' : 'Menunggu Penetapan')
    );
  }, [isActualAdmin, adminPreviewMode, userBadge]);

  const isUserDisabled = Boolean(userBadge?.isDisabled) && !isBootstrappedAdmin;
  const isExternalOfficer = !effectiveIsAdmin && effectiveDutyCategory === 'Petugas Luar Dishub';

  useEffect(() => {
    isExternalOfficerRef.current = isExternalOfficer;
    isPendingOrDisabledRef.current =
      isUserDisabled || (!effectiveIsAdmin && effectiveDutyCategory === 'Menunggu Penetapan');
  }, [isExternalOfficer, isUserDisabled, effectiveIsAdmin, effectiveDutyCategory]);

  const canAttend =
    !isUserDisabled &&
    (effectiveIsAdmin ||
      effectiveDutyCategory === 'Pengatur Lalu Lintas' ||
      effectiveDutyCategory === 'Pendataan Penumpang' ||
      effectiveDutyCategory === 'Petugas Luar Dishub');
  const canViewPassengerData =
    !isUserDisabled &&
    (effectiveIsAdmin ||
      effectiveDutyCategory === 'Pendataan Penumpang' ||
      effectiveDutyCategory === 'Petugas Luar Dishub');
  const canInputPassengerData =
    !isUserDisabled &&
    (effectiveDutyCategory === 'Pendataan Penumpang' ||
      effectiveDutyCategory === 'Petugas Luar Dishub');

  useEffect(() => {
    if (isExternalOfficer && !['recap', 'passengers', 'nataru', 'profile'].includes(activeTab)) {
      setActiveTab('recap');
    } else if (activeTab === 'passengers' && !canViewPassengerData) {
      setActiveTab('overview');
    } else if (activeTab === 'recap' && !canAttend) {
      setActiveTab('overview');
    } else if ((activeTab === 'posko' || activeTab === 'users') && !effectiveIsAdmin) {
      setActiveTab('overview');
    }
  }, [activeTab, isExternalOfficer, canViewPassengerData, canAttend, effectiveIsAdmin]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 4000);
  }, []);

  const handleToggleSfxMute = useCallback(() => {
    const nextMuted = !sfxMuted;
    setPosReportSfxMuted(nextMuted);
    setSfxMuted(nextMuted);
    if (!nextMuted) {
      playPosReportNotificationSfx('Lancar', {force: true});
      showToast('Suara notifikasi laporan Pos diaktifkan.');
    } else {
      showToast('Suara notifikasi laporan Pos dibisukan.');
    }
  }, [sfxMuted, showToast]);

  const handleTestPoskoSfx = useCallback(() => {
    playPosReportNotificationSfx('Macet', {force: true});
  }, []);

  const handleRequestBrowserNotif = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const perm = await Notification.requestPermission();
      setBrowserNotifPerm(perm);
      if (perm === 'granted') {
        showToast('Notifikasi kemacetan wilayah Banten pada peramban diaktifkan.');
      }
    } catch {
      // Ignore permission rejection in restricted iframes
    }
  }, [showToast]);

  const handleBantenTrafficUpdate = useCallback(
    (snapshot: BantenTrafficSnapshot) => {
      setBantenTraffic(snapshot);
      if (snapshot.loading) return;

      const macetCorridors = snapshot.corridors.filter((c) => c.level === 'Macet');
      const nextIds = new Set(macetCorridors.map((c) => c.id));
      const newlyMacet = macetCorridors.filter((c) => !notifiedMacetIdsRef.current.has(c.id));
      notifiedMacetIdsRef.current = nextIds;

      if (newlyMacet.length > 0) {
        const summaryText = newlyMacet
          .map((c) => `${c.name} (+${c.delayMinutes} mnt)`)
          .join(', ');
        showToast(`PERINGATAN MACET BANTEN: ${summaryText}`);

        if (
          typeof window !== 'undefined' &&
          'Notification' in window &&
          Notification.permission === 'granted'
        ) {
          try {
            new Notification('Terpantau Macet di Wilayah Banten — Dishub Banten', {
              body: summaryText,
            });
          } catch {
            // Ignore browser notification errors in restricted contexts
          }
        }
      }
    },
    [showToast]
  );

  useEffect(() => {
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<{reason?: 'quota' | 'invalid_key'}>).detail;
      setTrafficQuotaStatus(detail?.reason || 'quota');
    };
    window.addEventListener('tomtom-quota-exceeded', handler);
    return () => window.removeEventListener('tomtom-quota-exceeded', handler);
  }, []);

  // Subscribe to in-memory Google Drive access token
  useEffect(() => {
    return subscribeDriveAccessToken((token) => {
      setDriveAccessTokenState(token);
      if (!token) {
        setDriveFiles([]);
      }
    });
  }, []);

  // Auth listener & Redirect result + User Badge initialization
  useEffect(() => {
    void getRedirectResult(auth)
      .then((res) => {
        captureDriveTokenFromUserCredential(res);
      })
      .catch((err) => {
        setAuthError(formatFirebaseAuthError(err));
      });

    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        setAuthError(null);
      }

      if (!currentUser) {
        clearDriveAccessToken();
        setDriveError(null);
        setUserBadge(null);
        setAllUsers([]);
        setOperations([]);
        setPoskos([]);
        setPoskoAssignments([]);
        setPassengerLogs([]);
        setAttendances([]);
        setDataLoading(false);
        return;
      }

      try {
        const badgeRef = doc(db, 'users', currentUser.uid);
        const badgeSnap = await getDoc(badgeRef);

        if (badgeSnap.exists()) {
          const data = badgeSnap.data() as Partial<UserBadge>;
          const validKesatuan =
            data.kesatuan && KESATUAN_OPTIONS.includes(data.kesatuan)
              ? data.kesatuan
              : 'Bidang Lalu Lintas (LLAJ)';
          const role = data.role === 'komandan' ? 'komandan' : 'petugas';
          const dutyCategory: DutyCategory =
            data.dutyCategory &&
            [
              'Menunggu Penetapan',
              'Pengatur Lalu Lintas',
              'Pendataan Penumpang',
              'Petugas Luar Dishub',
              'Koordinator Admin',
            ].includes(data.dutyCategory)
              ? data.dutyCategory
              : role === 'komandan'
                ? 'Koordinator Admin'
                : 'Menunggu Penetapan';
          const employmentType: EmploymentType | undefined =
            data.employmentType === 'dishub_banten' || data.employmentType === 'eksternal'
              ? data.employmentType
              : undefined;

          const resolved: UserBadge = {
            uid: data.uid || currentUser.uid,
            displayName: data.displayName || currentUser.displayName || 'Petugas Dishub Banten',
            nrp: data.nrp || '',
            pangkat: data.pangkat || '',
            kesatuan: validKesatuan,
            dutyCategory,
            role,
            employmentType,
            externalInstitution:
              typeof data.externalInstitution === 'string' ? data.externalInstitution : '',
            identitySubmitted: Boolean(data.identitySubmitted),
            isDisabled: Boolean(data.isDisabled),
            photoDataUrl: typeof data.photoDataUrl === 'string' ? data.photoDataUrl : '',
            profileCompleted: Boolean(data.profileCompleted),
          };
          setUserBadge(resolved);
          setProfName(resolved.displayName);
          setProfPangkat(resolved.pangkat);
          setProfNrp(resolved.nrp);
          setProfKesatuan(resolved.kesatuan);
          setProfDutyCategory(resolved.dutyCategory);
          setProfPhotoDataUrl(resolved.photoDataUrl || '');
        } else {
          const defaultName = sanitizeText(
            currentUser.displayName || 'Petugas Dishub Banten',
            FIELD_LIMITS.nameMax
          );
          const role =
            currentUser.emailVerified &&
            currentUser.email?.trim().toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
              ? 'komandan'
              : 'petugas';
          const dutyCategory: DutyCategory =
            role === 'komandan' ? 'Koordinator Admin' : 'Menunggu Penetapan';

          const newBadge = {
            uid: currentUser.uid,
            displayName: defaultName.length >= 2 ? defaultName : 'Petugas Dishub Banten',
            nrp: '',
            pangkat: role === 'komandan' ? 'Admin Posko Dishub' : 'Petugas Baru',
            kesatuan: 'Bidang Lalu Lintas (LLAJ)' as Kesatuan,
            dutyCategory,
            role,
            ...(role === 'komandan' ? {employmentType: 'dishub_banten' as EmploymentType} : {}),
            externalInstitution: '',
            identitySubmitted: role === 'komandan',
            photoDataUrl: '',
            profileCompleted: role === 'komandan',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(badgeRef, newBadge);
          setUserBadge({
            uid: newBadge.uid,
            displayName: newBadge.displayName,
            nrp: newBadge.nrp,
            pangkat: newBadge.pangkat,
            kesatuan: newBadge.kesatuan,
            dutyCategory: newBadge.dutyCategory,
            role: newBadge.role as 'petugas' | 'komandan',
            employmentType: role === 'komandan' ? 'dishub_banten' : undefined,
            externalInstitution: '',
            identitySubmitted: role === 'komandan',
            photoDataUrl: '',
            profileCompleted: newBadge.profileCompleted,
          });
          setProfName(newBadge.displayName);
          setProfPangkat(newBadge.pangkat);
          setProfNrp(newBadge.nrp);
          setProfKesatuan(newBadge.kesatuan);
          setProfDutyCategory(newBadge.dutyCategory);
          setProfPhotoDataUrl('');
        }

        // Sync isolated PII record
        const privateRef = doc(db, 'users', currentUser.uid, 'private', 'info');
        const privateSnap = await getDoc(privateRef);
        if (privateSnap.exists()) {
          setUserPhone(String(privateSnap.data().phone || ''));
        } else if (currentUser.email) {
          await setDoc(privateRef, {
            uid: currentUser.uid,
            email: sanitizeText(currentUser.email, FIELD_LIMITS.emailMax),
            phone: '',
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `users/${currentUser.uid}`);
      }
    });

    return () => unsub();
  }, []);

  // Public & Shared Operational Subscriptions (active operations & active poskos)
  useEffect(() => {
    if (!authReady) return;
    setDataLoading(true);

    const opsQuery = isBootstrappedAdmin
      ? collection(db, 'operations')
      : query(collection(db, 'operations'), where('status', '==', 'active'));

    const unsubOps = onSnapshot(
      opsQuery,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as Operation);
        list.sort((a, b) => (b.startDate || '').localeCompare(a.startDate || ''));
        setOperations(list);
        setSelectedOperationId((prev) => {
          if (prev && list.some((o) => o.id === prev)) return prev;
          const activeOp = list.find((o) => o.status === 'active');
          return activeOp?.id || list[0]?.id || '';
        });
        if (!user) {
          setDataLoading(false);
        }
      },
      (err) => {
        if (user) {
          handleFirestoreError(err, OperationType.LIST, 'operations');
        } else {
          console.warn('Public operations subscription error:', err);
          setDataLoading(false);
        }
      }
    );

    const unsubPoskos = user
      ? onSnapshot(
          isBootstrappedAdmin
            ? collection(db, 'poskos')
            : query(collection(db, 'poskos'), where('isActive', '==', true)),
          (snap) => {
            const list = snap.docs.map((d) => d.data() as Posko);
            list.sort((a, b) => a.code.localeCompare(b.code));
            setPoskos(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'poskos')
        )
      : () => {};

    const unsubShiftConfig = onSnapshot(
      doc(db, 'shiftConfigs', 'global'),
      (snap) => {
        if (snap.exists()) {
          setShiftConfig(snap.data() as ShiftScheduleConfig);
        } else {
          setShiftConfig(null);
        }
      },
      (err) => {
        console.warn('ShiftConfig subscription warning:', err);
      }
    );

    posChatsInitializedRef.current = false;
    seenPoskoChatIdsRef.current = new Set();

    const unsubPoskoChats = user
      ? onSnapshot(
          isBootstrappedAdmin
            ? collection(db, 'poskoChats')
            : query(collection(db, 'poskoChats'), where('isActive', '==', true)),
          (snap) => {
            const list = snap.docs.map((d) => d.data() as PoskoChatMessage);
            list.sort((a, b) => (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0));
            setPoskoChats(list);

            if (!posChatsInitializedRef.current) {
              seenPoskoChatIdsRef.current = new Set(list.map((m) => m.id));
              posChatsInitializedRef.current = true;
              return;
            }

            const incomingNew = list.filter(
              (m) => !seenPoskoChatIdsRef.current.has(m.id) && m.senderUid !== user.uid
            );
            seenPoskoChatIdsRef.current = new Set(list.map((m) => m.id));

            if (
              incomingNew.length > 0 &&
              !isExternalOfficerRef.current &&
              !isPendingOrDisabledRef.current
            ) {
              const latest = incomingNew[incomingNew.length - 1];
              playPosReportNotificationSfx(latest.condition);
              showToast(`Laporan Pos ${latest.poskoCode} (${latest.condition}): ${latest.senderName}`);
            }
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'poskoChats')
        )
      : () => {};

    return () => {
      unsubOps();
      unsubPoskos();
      unsubShiftConfig();
      unsubPoskoChats();
    };
  }, [authReady, user, isBootstrappedAdmin, showToast]);

  // Load local device activity photo gallery (IndexedDB)
  useEffect(() => {
    let active = true;
    setLocalGalleryLoading(true);
    listLocalGalleryPhotos()
      .then((items) => {
        if (active) setLocalGalleryPhotos(items);
      })
      .finally(() => {
        if (active) setLocalGalleryLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.uid]);

  // Authenticated-Only Subscriptions (assignments, user profiles, geotag attendances)
  useEffect(() => {
    if (!authReady || !user) return;

    const assignmentsQuery = isBootstrappedAdmin
      ? collection(db, 'poskoAssignments')
      : query(collection(db, 'poskoAssignments'), where('isActive', '==', true));

    const unsubAssignments = onSnapshot(
      assignmentsQuery,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as PoskoAssignment);
        list.sort((a, b) => a.officerName.localeCompare(b.officerName));
        setPoskoAssignments(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'poskoAssignments')
    );

    const attQuery = isBootstrappedAdmin
      ? collection(db, 'attendances')
      : query(collection(db, 'attendances'), where('recordedByUid', '==', user.uid));

    const unsubSelfBadge = onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data() as Partial<UserBadge>;
        const validKesatuan =
          data.kesatuan && KESATUAN_OPTIONS.includes(data.kesatuan)
            ? data.kesatuan
            : 'Bidang Lalu Lintas (LLAJ)';
        const role = data.role === 'komandan' ? 'komandan' : 'petugas';
        const dutyCategory: DutyCategory =
          data.dutyCategory &&
          [
            'Menunggu Penetapan',
            'Pengatur Lalu Lintas',
            'Pendataan Penumpang',
            'Petugas Luar Dishub',
            'Koordinator Admin',
          ].includes(data.dutyCategory)
            ? data.dutyCategory
            : role === 'komandan'
              ? 'Koordinator Admin'
              : 'Menunggu Penetapan';
        const employmentType: EmploymentType | undefined =
          data.employmentType === 'dishub_banten' || data.employmentType === 'eksternal'
            ? data.employmentType
            : undefined;

        const resolved: UserBadge = {
          uid: data.uid || user.uid,
          displayName: data.displayName || user.displayName || 'Petugas Dishub Banten',
          nrp: data.nrp || '',
          pangkat: data.pangkat || '',
          kesatuan: validKesatuan,
          dutyCategory,
          role,
          employmentType,
          externalInstitution:
            typeof data.externalInstitution === 'string' ? data.externalInstitution : '',
          identitySubmitted: Boolean(data.identitySubmitted),
          isDisabled: Boolean(data.isDisabled),
          photoDataUrl: typeof data.photoDataUrl === 'string' ? data.photoDataUrl : '',
          profileCompleted: Boolean(data.profileCompleted),
        };
        setUserBadge(resolved);
        setProfName(resolved.displayName);
        setProfPangkat(resolved.pangkat);
        setProfNrp(resolved.nrp);
        setProfKesatuan(resolved.kesatuan);
        setProfDutyCategory(resolved.dutyCategory);
        setProfPhotoDataUrl(resolved.photoDataUrl || '');
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${user.uid}`)
    );

    const unsubAllUsers = isBootstrappedAdmin
      ? onSnapshot(
          collection(db, 'users'),
          (snap) => {
            const list = snap.docs.map((d) => {
              const data = d.data() as Partial<UserBadge>;
              const employmentType: EmploymentType | undefined =
                data.employmentType === 'dishub_banten' || data.employmentType === 'eksternal'
                  ? data.employmentType
                  : undefined;
              return {
                uid: data.uid || d.id,
                displayName: data.displayName || 'Petugas Dishub Banten',
                nrp: data.nrp || '',
                pangkat: data.pangkat || '',
                kesatuan:
                  data.kesatuan && KESATUAN_OPTIONS.includes(data.kesatuan)
                    ? data.kesatuan
                    : 'Bidang Lalu Lintas (LLAJ)',
                dutyCategory:
                  data.dutyCategory &&
                  [
                    'Menunggu Penetapan',
                    'Pengatur Lalu Lintas',
                    'Pendataan Penumpang',
                    'Petugas Luar Dishub',
                    'Koordinator Admin',
                  ].includes(data.dutyCategory)
                    ? data.dutyCategory
                    : 'Menunggu Penetapan',
                role: data.role === 'komandan' ? 'komandan' : 'petugas',
                employmentType,
                externalInstitution:
                  typeof data.externalInstitution === 'string' ? data.externalInstitution : '',
                identitySubmitted: Boolean(data.identitySubmitted),
                isDisabled: Boolean(data.isDisabled),
                photoDataUrl: typeof data.photoDataUrl === 'string' ? data.photoDataUrl : '',
                profileCompleted: Boolean(data.profileCompleted),
              } satisfies UserBadge;
            });
            setAllUsers(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'users')
        )
      : () => {};

    const unsubAtt = onSnapshot(
      attQuery,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as Attendance);
        list.sort((a, b) => (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0));
        setAttendances(list);
        setDataLoading(false);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'attendances')
    );

    const unsubBroadcasts = user.emailVerified
      ? onSnapshot(
          collection(db, 'adminBroadcasts'),
          (snap) => {
            const list = snap.docs.map((d) => d.data() as AdminBroadcast);
            list.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
            setBroadcasts(list);
          },
          (err) => {
            console.warn('AdminBroadcasts subscription warning:', err);
          }
        )
      : () => {};

    return () => {
      unsubAssignments();
      unsubSelfBadge();
      unsubAllUsers();
      unsubAtt();
      unsubBroadcasts();
    };
  }, [authReady, user, isBootstrappedAdmin]);

  // Fetch private email & phone for Admin User Management
  useEffect(() => {
    if (!authReady || !user || !isBootstrappedAdmin || allUsers.length === 0) {
      if (!isBootstrappedAdmin) setUserPrivateInfoByUid({});
      return;
    }
    let active = true;
    void Promise.allSettled(
      allUsers.map(async (u) => {
        const snap = await getDoc(doc(db, 'users', u.uid, 'private', 'info'));
        if (!snap.exists()) return null;
        const d = snap.data() as {email?: string; phone?: string};
        return {
          uid: u.uid,
          email: String(d.email || ''),
          phone: String(d.phone || ''),
        };
      })
    ).then((results) => {
      if (!active) return;
      const next: Record<string, UserPrivateContactInfo> = {};
      for (const res of results) {
        if (res.status === 'fulfilled' && res.value) {
          next[res.value.uid] = {
            email: res.value.email,
            phone: res.value.phone,
          };
        }
      }
      setUserPrivateInfoByUid(next);
    });
    return () => {
      active = false;
    };
  }, [authReady, user, isBootstrappedAdmin, allUsers]);

  // Subscribe to per-broadcast read receipts (Admin sees all receipts; Officer checks own receipt)
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified || broadcasts.length === 0) {
      setReadReceiptsByBroadcast({});
      return;
    }

    const unsubscribers = broadcasts.map((b) => {
      if (isBootstrappedAdmin) {
        return onSnapshot(
          collection(db, 'adminBroadcasts', b.id, 'reads'),
          (snap) => {
            const list = snap.docs.map((d) => d.data() as BroadcastReadReceipt);
            setReadReceiptsByBroadcast((prev) => ({...prev, [b.id]: list}));
          },
          (err) => {
            console.warn(`Broadcast reads subscription warning (${b.id}):`, err);
          }
        );
      }
      return onSnapshot(
        doc(db, 'adminBroadcasts', b.id, 'reads', user.uid),
        (snap) => {
          setReadReceiptsByBroadcast((prev) => ({
            ...prev,
            [b.id]: snap.exists() ? [snap.data() as BroadcastReadReceipt] : [],
          }));
        },
        (err) => {
          console.warn(`Broadcast self read subscription warning (${b.id}):`, err);
        }
      );
    });

    return () => {
      for (const u of unsubscribers) {
        u();
      }
    };
  }, [authReady, user, isBootstrappedAdmin, broadcasts]);

  // Passenger Logs subscription: published summary on pre-login dashboard and read-only Nataru comparison tab
  useEffect(() => {
    if (!authReady) return;
    const isDisabledAccount = Boolean(userBadge?.isDisabled) && !isBootstrappedAdmin;
    const canSubscribePassengers = !user || !isDisabledAccount;
    if (!canSubscribePassengers) {
      setPassengerLogs([]);
      return;
    }

    const passengerQuery =
      user && isBootstrappedAdmin
        ? collection(db, 'passengerLogs')
        : query(collection(db, 'passengerLogs'), where('isPublished', '==', true));

    const unsubPassengerLogs = onSnapshot(
      passengerQuery,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as PassengerLog);
        list.sort((a, b) => {
          const dateCmp = (b.logDate || '').localeCompare(a.logDate || '');
          if (dateCmp !== 0) return dateCmp;
          return (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0);
        });
        setPassengerLogs(list);
      },
      (err) => {
        if (user) {
          handleFirestoreError(err, OperationType.LIST, 'passengerLogs');
        } else {
          console.warn('Public passengerLogs subscription error:', err);
        }
      }
    );

    return () => unsubPassengerLogs();
  }, [authReady, user, isBootstrappedAdmin, userBadge?.isDisabled]);

  const shiftOptions = useMemo(
    () => getShiftOptionsFromConfig(shiftConfig),
    [shiftConfig]
  );

  const activeOperation = useMemo(
    () => operations.find((o) => o.id === selectedOperationId) || operations[0] || null,
    [operations, selectedOperationId]
  );

  const activePoskos = useMemo(() => {
    if (!activeOperation) return poskos;
    return poskos.filter((p) => p.operationId === activeOperation.id);
  }, [poskos, activeOperation]);

  const registeredHubLocations = useMemo(
    () => activePoskos.filter((p) => isPassengerLocationType(p.type)),
    [activePoskos]
  );

  const activeAssignments = useMemo(() => {
    if (!activeOperation) return poskoAssignments;
    return poskoAssignments.filter((a) => a.operationId === activeOperation.id);
  }, [poskoAssignments, activeOperation]);

  const activePoskoChats = useMemo(() => {
    if (!activeOperation) return poskoChats;
    return poskoChats.filter((c) => c.operationId === activeOperation.id);
  }, [poskoChats, activeOperation]);

  const activePassengerLogs = useMemo(() => {
    if (!activeOperation) return passengerLogs;
    return passengerLogs.filter((l) => l.operationId === activeOperation.id);
  }, [passengerLogs, activeOperation]);

  const activeAttendances = useMemo(() => {
    if (!activeOperation) return attendances;
    return attendances.filter((a) => a.operationId === activeOperation.id);
  }, [attendances, activeOperation]);

  const assignmentsByPosko = useMemo(() => {
    const map = new Map<string, PoskoAssignment[]>();
    for (const asg of activeAssignments) {
      const list = map.get(asg.poskoId) || [];
      list.push(asg);
      map.set(asg.poskoId, list);
    }
    return map;
  }, [activeAssignments]);

  // Location-Based Prayer Schedule & Arrival Notifications
  const requestPrayerGpsLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      showToast('GPS peramban tidak tersedia di perangkat ini.');
      return;
    }
    setPrayerGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPrayerGpsCoords({
          lat: clampLat(pos.coords.latitude),
          lng: clampLng(pos.coords.longitude),
        });
        setPrayerGpsLoading(false);
      },
      () => {
        setPrayerGpsLoading(false);
        showToast('Gagal mengambil GPS perangkat. Menggunakan koordinat Posko/wilayah Banten.');
      },
      {enableHighAccuracy: true, timeout: 10000, maximumAge: 30000}
    );
  }, [showToast]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setPrayerClockNow(new Date());
    }, 15000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (
      (prayerLocationPref === 'gps' || prayerLocationPref === 'auto') &&
      typeof navigator !== 'undefined' &&
      navigator.geolocation &&
      !prayerGpsCoords
    ) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setPrayerGpsCoords({
            lat: clampLat(pos.coords.latitude),
            lng: clampLng(pos.coords.longitude),
          });
        },
        () => {
          // Fallback seamlessly to assigned Posko or default Banten coordinates
        },
        {enableHighAccuracy: false, timeout: 8000, maximumAge: 60000}
      );
    }
  }, [prayerLocationPref, prayerGpsCoords]);

  const assignedPrayerPosko = useMemo(
    () =>
      resolveOfficerAssignedPoskoAndShift({
        userBadge,
        poskos: activePoskos,
        assignments: activeAssignments,
        shiftConfig,
        gpsLat: prayerGpsCoords?.lat ?? null,
        gpsLng: prayerGpsCoords?.lng ?? null,
      }).posko,
    [userBadge, activePoskos, activeAssignments, shiftConfig, prayerGpsCoords]
  );

  const activePrayerLocation: PrayerLocationTarget = useMemo(() => {
    if (prayerLocationPref === 'gps' && prayerGpsCoords) {
      return {
        key: `gps-${prayerGpsCoords.lat.toFixed(2)}-${prayerGpsCoords.lng.toFixed(2)}`,
        label: 'Lokasi GPS Anda',
        subLabel: 'Koordinat Perangkat Langsung',
        lat: prayerGpsCoords.lat,
        lng: prayerGpsCoords.lng,
        source: 'gps',
      };
    }

    if (prayerLocationPref.startsWith('posko:')) {
      const targetId = prayerLocationPref.slice('posko:'.length);
      const matched = activePoskos.find((p) => p.id === targetId);
      if (matched) {
        return {
          key: `posko-${matched.id}`,
          label: `${matched.code} · ${matched.name}`,
          subLabel: matched.corridor,
          lat: matched.lat,
          lng: matched.lng,
          source: 'posko',
          poskoId: matched.id,
        };
      }
    }

    if (
      (prayerLocationPref === 'assigned' || prayerLocationPref === 'auto') &&
      assignedPrayerPosko
    ) {
      return {
        key: `posko-${assignedPrayerPosko.id}`,
        label: `${assignedPrayerPosko.code} · ${assignedPrayerPosko.name}`,
        subLabel: assignedPrayerPosko.corridor,
        lat: assignedPrayerPosko.lat,
        lng: assignedPrayerPosko.lng,
        source: 'assigned',
        poskoId: assignedPrayerPosko.id,
      };
    }

    if (prayerLocationPref === 'auto' && prayerGpsCoords) {
      return {
        key: `gps-${prayerGpsCoords.lat.toFixed(2)}-${prayerGpsCoords.lng.toFixed(2)}`,
        label: 'Lokasi GPS Anda',
        subLabel: 'Koordinat Perangkat Langsung',
        lat: prayerGpsCoords.lat,
        lng: prayerGpsCoords.lng,
        source: 'gps',
      };
    }

    if (prayerLocationPref !== 'default' && activePoskos.length > 0) {
      const first = activePoskos[0];
      return {
        key: `posko-${first.id}`,
        label: `${first.code} · ${first.name}`,
        subLabel: first.corridor,
        lat: first.lat,
        lng: first.lng,
        source: 'posko',
        poskoId: first.id,
      };
    }

    return DEFAULT_BANTEN_PRAYER_LOCATION;
  }, [prayerLocationPref, prayerGpsCoords, activePoskos, assignedPrayerPosko]);

  const prayerSchedule = useMemo(
    () => computePrayerScheduleForLocation(activePrayerLocation, prayerClockNow),
    [activePrayerLocation, prayerClockNow]
  );

  const handleChangePrayerLocationPref = useCallback((nextPref: string) => {
    setPrayerLocationPref(nextPref);
    savePrayerLocationPref(nextPref);
  }, []);

  const handleTogglePrayerNotif = useCallback(() => {
    setPrayerNotifEnabled((prev) => {
      const next = !prev;
      setPrayerNotificationEnabled(next);
      showToast(
        next
          ? 'Notifikasi masuk waktu sholat sesuai lokasi diaktifkan.'
          : 'Notifikasi masuk waktu sholat dinonaktifkan.'
      );
      return next;
    });
  }, [showToast]);

  const handleTestPrayerAlert = useCallback(() => {
    playPrayerTimeNotificationSfx({force: true});
    const label = prayerSchedule.location.label;
    const prayerName = prayerSchedule.nextPrayer.name;
    const prayerTime = prayerSchedule.nextPrayer.time;
    setActivePrayerBanner({
      prayerName,
      time: prayerTime,
      locationLabel: label,
    });
    showToast(
      `Simulasi Notif Sholat: ${prayerName} (${prayerTime} ${prayerSchedule.timeZoneLabel}) · ${label}`
    );
  }, [prayerSchedule, showToast]);

  useEffect(() => {
    const arrived = prayerSchedule.arrivedPrayer;
    if (!arrived || !prayerNotifEnabled || !user) return;
    if (
      prayerNotifiedKeysRef.current.has(arrived.dedupKey) ||
      hasPrayerNotifFired(arrived.dedupKey)
    ) {
      return;
    }

    prayerNotifiedKeysRef.current.add(arrived.dedupKey);
    markPrayerNotifFired(arrived.dedupKey);

    setActivePrayerBanner({
      prayerName: arrived.name,
      time: arrived.time,
      locationLabel: prayerSchedule.location.label,
    });
    playPrayerTimeNotificationSfx();
    showToast(
      `Waktu Sholat ${arrived.name} (${arrived.time} ${prayerSchedule.timeZoneLabel}) telah tiba untuk ${prayerSchedule.location.label}.`
    );

    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      try {
        new Notification(
          `Waktu Sholat ${arrived.name} · ${arrived.time} ${prayerSchedule.timeZoneLabel}`,
          {
            body: `Telah masuk waktu Sholat ${arrived.name} untuk wilayah ${prayerSchedule.location.label}.`,
            tag: arrived.dedupKey,
          }
        );
      } catch {
        // Ignore restricted browser notification error
      }
    }
  }, [prayerSchedule, prayerNotifEnabled, user, showToast]);

  const handleSignIn = async () => {
    setAuthError(null);
    if (Capacitor.isNativePlatform()) {
      try {
        await signInWithGoogleNative();
        return;
      } catch (nativeErr) {
        setAuthError(formatFirebaseAuthError(nativeErr));
        return;
      }
    }

    const env = getAuthEnvironmentInfo();
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as {code?: string} | null)?.code || '';
      const shouldFallbackToRedirect =
        !env.isInIframe &&
        (code === 'auth/popup-blocked' ||
          code === 'auth/operation-not-supported-in-this-environment' ||
          code === 'auth/internal-error');

      if (shouldFallbackToRedirect) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          setAuthError(formatFirebaseAuthError(redirectErr));
          return;
        }
      }

      setAuthError(formatFirebaseAuthError(err));
    }
  };

  const handleSignInRedirect = async () => {
    setAuthError(null);
    if (Capacitor.isNativePlatform()) {
      await handleSignIn();
      return;
    }
    try {
      await signInWithRedirect(auth, googleProvider);
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
    }
  };

  const handleSignOut = async () => {
    clearDriveAccessToken();
    setDriveError(null);
    await signOutGoogleNative();
    await signOut(auth);
  };

  const refreshDriveFilesWithToken = useCallback(async (token: string) => {
    setDriveLoadingFiles(true);
    setDriveError(null);
    try {
      const files = await listDriveAttendancePhotos(token);
      setDriveFiles(files);
    } catch (err) {
      if (isDriveAuthExpiredError(err)) {
        clearDriveAccessToken();
      }
      setDriveError(formatGoogleDriveError(err));
    } finally {
      setDriveLoadingFiles(false);
    }
  }, []);

  const handleConnectGoogleDrive = useCallback(async () => {
    setDriveConnecting(true);
    setDriveError(null);
    try {
      const token = await connectGoogleDriveAccount();
      await refreshDriveFilesWithToken(token);
      showToast('Google Drive berhasil terhubung ke folder PoskoLalin Dishub Banten.');
    } catch (err) {
      const msg = formatGoogleDriveError(err);
      setDriveError(msg);
      showToast(msg);
    } finally {
      setDriveConnecting(false);
    }
  }, [refreshDriveFilesWithToken, showToast]);

  const handleDisconnectGoogleDriveSession = useCallback(() => {
    clearDriveAccessToken();
    setDriveError(null);
    showToast('Sesi Google Drive di aplikasi diputuskan.');
  }, [showToast]);

  const handleRefreshDriveFiles = useCallback(async () => {
    const token = getDriveAccessToken();
    if (!token) return;
    await refreshDriveFilesWithToken(token);
  }, [refreshDriveFilesWithToken]);

  const handleUploadAttendanceToDrive = useCallback(
    async (att: AttendanceForDrive) => {
      const localPhoto = localGalleryPhotos.find((p) => p.id === att.id)?.photoDataUrl || '';
      const photoDataUrl = att.photoDataUrl || localPhoto;
      if (!photoDataUrl) {
        showToast('Catatan ini tidak memiliki foto geotag untuk diunggah.');
        return;
      }
      setUploadingDriveAttId(att.id);
      setDriveError(null);
      try {
        let token = getDriveAccessToken();
        if (!token) {
          token = await connectGoogleDriveAccount();
        }
        const uploaded = await uploadAttendancePhotoToDrive(token, {...att, photoDataUrl});
        setDriveFiles((prev) => [uploaded, ...prev.filter((f) => f.id !== uploaded.id)]);

        const nextDriveUrl = uploaded.webViewLink || '';
        if (nextDriveUrl && isActualAdmin) {
          await updateDoc(doc(db, 'attendances', att.id), {
            driveFileUrl: nextDriveUrl,
            updatedAt: serverTimestamp(),
          });
        }
        await updateLocalGalleryDriveStatus(att.id, {
          syncedToAdminDrive: true,
          driveFileUrl: nextDriveUrl || undefined,
        });
        setLocalGalleryPhotos((prev) =>
          prev.map((p) =>
            p.id === att.id
              ? {...p, syncedToAdminDrive: true, driveFileUrl: nextDriveUrl || p.driveFileUrl}
              : p
          )
        );
        showToast(`Foto ${att.officerName} tersimpan di Google Drive Anda.`);
      } catch (err) {
        if (isDriveAuthExpiredError(err)) {
          clearDriveAccessToken();
        }
        const msg = formatGoogleDriveError(err);
        setDriveError(msg);
        showToast(msg);
      } finally {
        setUploadingDriveAttId(null);
      }
    },
    [isActualAdmin, localGalleryPhotos, showToast]
  );

  const handleUploadGenericFileToDrive = useCallback(
    async (file: File) => {
      setUploadingDriveFile(true);
      setDriveError(null);
      try {
        let token = getDriveAccessToken();
        if (!token) {
          token = await connectGoogleDriveAccount();
        }
        const uploaded = await uploadFileToDrive(token, file);
        setDriveFiles((prev) => [uploaded, ...prev.filter((f) => f.id !== uploaded.id)]);
        showToast(`"${uploaded.name}" berhasil disimpan ke Google Drive Anda.`);
      } catch (err) {
        if (isDriveAuthExpiredError(err)) {
          clearDriveAccessToken();
        }
        const msg = formatGoogleDriveError(err);
        setDriveError(msg);
        showToast(msg);
      } finally {
        setUploadingDriveFile(false);
      }
    },
    [showToast]
  );

  const handleDeleteLocalGalleryPhoto = useCallback(
    async (photoId: string) => {
      await deleteLocalGalleryPhoto(photoId);
      setLocalGalleryPhotos((prev) => prev.filter((p) => p.id !== photoId));
      showToast('Foto kegiatan dihapus dari galeri lokal perangkat ini.');
    },
    [showToast]
  );

  const handleDeleteDriveFile = useCallback(
    async (file: DrivePhotoFile) => {
      const token = getDriveAccessToken();
      if (!token) {
        setDriveError('Hubungkan ulang Google Drive untuk menghapus file.');
        return;
      }
      setDeletingDriveFileId(file.id);
      setDriveError(null);
      try {
        await deleteDriveFile(token, file.id);
        setDriveFiles((prev) => prev.filter((f) => f.id !== file.id));
        showToast(`File "${file.name}" dihapus dari Google Drive.`);
      } catch (err) {
        if (isDriveAuthExpiredError(err)) {
          clearDriveAccessToken();
        }
        const msg = formatGoogleDriveError(err);
        setDriveError(msg);
        showToast(msg);
      } finally {
        setDeletingDriveFileId(null);
      }
    },
    [showToast]
  );

  const publicPreviewPoskos = useMemo(() => buildPublicPreviewPoskos(), []);

  // Import 33 Banten Pos Pam & Simpul presets atomically into Firestore
  const handleImportBantenPoskoPresets = async () => {
    if (!user || !isActualAdmin || importingPresets) return;
    setImportingPresets(true);
    try {
      let targetOpId = activeOperation?.id || '';
      if (!targetOpId) {
        const today = getTodayDateString();
        targetOpId = generateSafeId('ops');
        await setDoc(doc(db, 'operations', targetOpId), {
          id: targetOpId,
          name: 'Posko Pengamanan Hari Besar — Dishub Provinsi Banten',
          holidayType: 'Idul Fitri / Mudik',
          startDate: today,
          endDate: today,
          status: 'active',
          ownerUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setSelectedOperationId(targetOpId);
      }

      const existingInOp = poskos.filter((p) => p.operationId === targetOpId);
      const existingNames = new Set(existingInOp.map((p) => p.name.trim().toLowerCase()));
      const existingCodes = new Set(existingInOp.map((p) => p.code.trim().toLowerCase()));

      const toInsert = BANTEN_POSKO_PRESETS.filter(
        (preset) =>
          !existingNames.has(preset.name.trim().toLowerCase()) &&
          !existingCodes.has(preset.code.trim().toLowerCase())
      );

      if (toInsert.length === 0) {
        showToast('Seluruh 33 data Pos & Simpul Banten sudah terdaftar pada kegiatan ini.');
        return;
      }

      const batch = writeBatch(db);
      for (const preset of toInsert) {
        const poskoId = generateSafeId('pos');
        batch.set(doc(db, 'poskos', poskoId), {
          id: poskoId,
          operationId: targetOpId,
          code: preset.code,
          name: preset.name,
          type: preset.type,
          corridor: preset.corridor,
          lat: preset.lat,
          lng: preset.lng,
          radiusMeters: preset.radiusMeters,
          targetPersonnel: preset.targetPersonnel,
          commanderName: userBadge?.displayName || preset.commanderName,
          isActive: true,
          ownerUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      setMapFocusTarget({
        lat: -6.12,
        lng: 106.1503,
        zoom: 10,
        label: 'Provinsi Banten',
      });
      const pendingNote =
        BANTEN_POSKO_PENDING_COORDS.length > 0
          ? ` (${BANTEN_POSKO_PENDING_COORDS.map((x) => x.name).join(', ')} menunggu koordinat)`
          : '';
      showToast(`${toInsert.length} data Pos & Simpul Banten berhasil disimpan.${pendingNote}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'poskos');
    } finally {
      setImportingPresets(false);
    }
  };

  // Quick-start Dishub Banten Operation + all 33 Banten Posko presets
  const handleQuickInitialize = async () => {
    await handleImportBantenPoskoPresets();
  };

  const handleSaveShiftConfig = async (payload: {
    shift1Name: string;
    shift1Start: string;
    shift1End: string;
    shift2Name: string;
    shift2Start: string;
    shift2End: string;
  }) => {
    if (!user || !isActualAdmin) return;
    const configRef = doc(db, 'shiftConfigs', 'global');
    try {
      const existingSnap = await getDoc(configRef);
      if (existingSnap.exists()) {
        await updateDoc(configRef, {
          ...payload,
          updatedByUid: user.uid,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(configRef, {
          id: 'global',
          ...payload,
          updatedByUid: user.uid,
          updatedAt: serverTimestamp(),
        });
      }
      showToast(
        `Jadwal 2 Shift diperbarui (${payload.shift1Start}-${payload.shift1End} & ${payload.shift2Start}-${payload.shift2End}) dan tersinkron ke APK & Web.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'shiftConfigs/global');
    }
  };

  const handleSaveOperation = async (payload: OperationFormPayload, isEdit: boolean) => {
    if (!user) return;
    try {
      if (isEdit) {
        await updateDoc(doc(db, 'operations', payload.id), {
          name: payload.name,
          holidayType: payload.holidayType,
          startDate: payload.startDate,
          endDate: payload.endDate,
          status: payload.status,
          updatedAt: serverTimestamp(),
        });
        showToast(`Kegiatan "${payload.name}" berhasil diperbarui.`);
      } else {
        await setDoc(doc(db, 'operations', payload.id), {
          ...payload,
          ownerUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setSelectedOperationId(payload.id);
        showToast(`Kegiatan "${payload.name}" berhasil ditambahkan.`);
      }
    } catch (err) {
      handleFirestoreError(
        err,
        isEdit ? OperationType.UPDATE : OperationType.CREATE,
        `operations/${payload.id}`
      );
    }
  };

  const handleDuplicateOperation = async (op: Operation) => {
    if (!user || !isActualAdmin) return;
    setDuplicatingOpId(op.id);
    const newOpId = generateSafeId('ops');
    const newOpName = sanitizeText(`${op.name} (Salinan)`, FIELD_LIMITS.opNameMax);
    try {
      await setDoc(doc(db, 'operations', newOpId), {
        id: newOpId,
        name: newOpName,
        holidayType: op.holidayType,
        startDate: op.startDate,
        endDate: op.endDate,
        status: 'active',
        ownerUid: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const sourcePoskos = poskos.filter((p) => p.operationId === op.id);
      const poskoIdMap = new Map<string, {newId: string; name: string}>();
      for (const p of sourcePoskos) {
        const newPoskoId = generateSafeId('pos');
        poskoIdMap.set(p.id, {newId: newPoskoId, name: p.name});
        await setDoc(doc(db, 'poskos', newPoskoId), {
          id: newPoskoId,
          operationId: newOpId,
          code: p.code,
          name: p.name,
          type: p.type,
          corridor: p.corridor,
          lat: p.lat,
          lng: p.lng,
          radiusMeters: p.radiusMeters,
          targetPersonnel: p.targetPersonnel,
          commanderName: p.commanderName,
          isActive: p.isActive,
          ownerUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const sourceAssignments = poskoAssignments.filter((a) => a.operationId === op.id);
      for (const a of sourceAssignments) {
        const mapped = poskoIdMap.get(a.poskoId);
        if (!mapped) continue;
        const newAsgId = generateSafeId('asg');
        await setDoc(doc(db, 'poskoAssignments', newAsgId), {
          id: newAsgId,
          operationId: newOpId,
          poskoId: mapped.newId,
          poskoName: mapped.name,
          officerName: a.officerName,
          nip: a.nip,
          officerRole: a.officerRole,
          hubCategory: a.hubCategory,
          shift: a.shift,
          isActive: a.isActive,
          ownerUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      setSelectedOperationId(newOpId);
      showToast(
        `Kegiatan "${op.name}" diduplikasi beserta ${sourcePoskos.length} titik Posko & ${sourceAssignments.length} penugasan.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `operations/${newOpId}`);
    } finally {
      setDuplicatingOpId(null);
    }
  };

  const handleTogglePoskoActive = async (posko: Posko) => {
    if (!user || !isActualAdmin) return;
    try {
      await updateDoc(doc(db, 'poskos', posko.id), {
        isActive: !posko.isActive,
        updatedAt: serverTimestamp(),
      });
      showToast(
        `${posko.code} (${posko.name}) ${!posko.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `poskos/${posko.id}`);
    }
  };

  const handleSavePosko = async (
    payload: PoskoFormPayload,
    isEdit: boolean,
    draftAssignments: PoskoAssignmentDraft[]
  ) => {
    if (!user) return;
    try {
      if (isEdit) {
        await updateDoc(doc(db, 'poskos', payload.id), {
          code: payload.code,
          name: payload.name,
          type: payload.type,
          corridor: payload.corridor,
          lat: payload.lat,
          lng: payload.lng,
          radiusMeters: payload.radiusMeters,
          targetPersonnel: payload.targetPersonnel,
          commanderName: payload.commanderName,
          isActive: payload.isActive,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'poskos', payload.id), {
          ...payload,
          ownerUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      // Sync Pos Pam officer assignments
      const existingForPosko = poskoAssignments.filter((a) => a.poskoId === payload.id);
      const keepIds = new Set(draftAssignments.map((d) => d.id));

      for (const oldItem of existingForPosko) {
        if (!keepIds.has(oldItem.id)) {
          await deleteDoc(doc(db, 'poskoAssignments', oldItem.id));
        }
      }

      for (const draft of draftAssignments) {
        const existsAlready = existingForPosko.some((a) => a.id === draft.id);
        if (existsAlready) {
          await updateDoc(doc(db, 'poskoAssignments', draft.id), {
            poskoName: payload.name,
            officerName: draft.officerName,
            nip: draft.nip,
            officerRole: draft.officerRole,
            hubCategory: draft.hubCategory,
            shift: draft.shift,
            isActive: true,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'poskoAssignments', draft.id), {
            id: draft.id,
            operationId: payload.operationId,
            poskoId: payload.id,
            poskoName: payload.name,
            officerName: draft.officerName,
            nip: draft.nip,
            officerRole: draft.officerRole,
            hubCategory: draft.hubCategory,
            shift: draft.shift,
            isActive: true,
            ownerUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }

      setPickedCoords(null);
      setMapFocusTarget({lat: payload.lat, lng: payload.lng, zoom: 16, label: payload.name});
      showToast(
        `${payload.code} (${draftAssignments.length} petugas) berhasil ${
          isEdit ? 'diperbarui' : 'ditambahkan'
        }.`
      );
    } catch (err) {
      handleFirestoreError(
        err,
        isEdit ? OperationType.UPDATE : OperationType.CREATE,
        `poskos/${payload.id}`
      );
    }
  };

  const handleSavePassengerLog = async (payload: PassengerLogFormPayload, isEdit: boolean) => {
    if (!user) return;
    try {
      if (isEdit) {
        await updateDoc(doc(db, 'passengerLogs', payload.id), {
          poskoId: payload.poskoId,
          poskoName: payload.poskoName,
          hubType: payload.hubType,
          hubName: payload.hubName,
          logDate: payload.logDate,
          shift: payload.shift,
          arrivals: payload.arrivals,
          departures: payload.departures,
          totalPassengers: payload.totalPassengers,
          vehicleCount: payload.vehicleCount,
          vehiclesIn: payload.vehiclesIn ?? 0,
          vehiclesOut: payload.vehiclesOut ?? 0,
          asdpRoda2: payload.asdpRoda2 ?? 0,
          asdpRoda4: payload.asdpRoda4 ?? 0,
          notes: payload.notes,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'passengerLogs', payload.id), {
          ...payload,
          vehiclesIn: payload.vehiclesIn ?? 0,
          vehiclesOut: payload.vehiclesOut ?? 0,
          asdpRoda2: payload.asdpRoda2 ?? 0,
          asdpRoda4: payload.asdpRoda4 ?? 0,
          recordedByUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      showToast(
        isEdit
          ? `Data penumpang ${payload.hubName} diperbarui.`
          : `Data penumpang ${payload.hubName} (${payload.totalPassengers.toLocaleString('id-ID')} jiwa) tersimpan.`
      );
    } catch (err) {
      handleFirestoreError(
        err,
        isEdit ? OperationType.UPDATE : OperationType.CREATE,
        `passengerLogs/${payload.id}`
      );
    }
  };

  const handleCreateAttendance = async (payload: CheckInSubmission) => {
    if (!user) return;
    try {
      // 1. Always save full geotagged photo locally on the officer's device Galeri Kegiatan
      if (payload.photoDataUrl) {
        const localEntry: LocalActivityPhoto = {
          id: payload.id,
          officerName: payload.officerName,
          poskoName: payload.poskoName,
          operationName: activeOperation?.name,
          shift: payload.shift,
          dutyStatus: payload.dutyStatus,
          kind: checkInMode === 'activity_report' ? 'activity_report' : 'attendance',
          lat: payload.lat,
          lng: payload.lng,
          distanceFromPoskoMeters: payload.distanceFromPoskoMeters,
          geofenceValid: payload.geofenceValid,
          notes: payload.notes,
          checkInDate: payload.checkInDate,
          capturedAtIso: payload.capturedAtIso,
          photoDataUrl: payload.photoDataUrl,
          syncedToAdminDrive: false,
          createdAtMs: Date.now(),
        };
        await savePhotoToLocalGallery(localEntry);
        setLocalGalleryPhotos((prev) => [localEntry, ...prev.filter((p) => p.id !== localEntry.id)]);
      }

      // 2. Upload photo directly to the connected user's Google Drive when active
      let driveFileUrl = '';
      let uploadedToDrive = false;
      const activeDriveToken = getDriveAccessToken();

      if (activeDriveToken && payload.photoDataUrl) {
        try {
          const uploaded = await uploadAttendancePhotoToDrive(activeDriveToken, payload);
          setDriveFiles((prev) => [uploaded, ...prev.filter((f) => f.id !== uploaded.id)]);
          if (uploaded.webViewLink) {
            driveFileUrl = uploaded.webViewLink;
          }
          uploadedToDrive = true;
        } catch (driveErr) {
          if (isDriveAuthExpiredError(driveErr)) {
            clearDriveAccessToken();
          }
          setDriveError(formatGoogleDriveError(driveErr));
        }
      }

      if (uploadedToDrive && payload.photoDataUrl) {
        await updateLocalGalleryDriveStatus(payload.id, {
          syncedToAdminDrive: true,
          driveFileUrl: driveFileUrl || undefined,
        });
        setLocalGalleryPhotos((prev) =>
          prev.map((p) =>
            p.id === payload.id
              ? {...p, syncedToAdminDrive: true, driveFileUrl: driveFileUrl || p.driveFileUrl}
              : p
          )
        );
      }

      await setDoc(doc(db, 'attendances', payload.id), {
        ...payload,
        driveFileUrl,
        verificationStatus: payload.verificationStatus || 'Disetujui',
        verificationNote: payload.verificationNote || '',
        recordedByUid: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setMapFocusTarget({
        lat: payload.lat,
        lng: payload.lng,
        zoom: 17,
        label: payload.officerName,
      });

      const statusNotes = [
        'tersimpan di Galeri Lokal',
        uploadedToDrive ? 'tersimpan di Google Drive Anda' : '',
      ]
        .filter(Boolean)
        .join(' & ');

      showToast(
        checkInMode === 'activity_report'
          ? `Bukti kegiatan ${payload.officerName} ${statusNotes}.`
          : `Absensi ${payload.officerName} ${statusNotes}.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `attendances/${payload.id}`);
    }
  };

  const handleUpdateAttendanceStatus = async (att: Attendance, nextStatus: DutyStatus) => {
    setUpdatingAttendanceId(att.id);
    try {
      await updateDoc(doc(db, 'attendances', att.id), {
        dutyStatus: nextStatus,
        updatedAt: serverTimestamp(),
      });
      showToast(`Status ${att.officerName} diubah menjadi ${nextStatus}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `attendances/${att.id}`);
    } finally {
      setUpdatingAttendanceId(null);
    }
  };

  const handleRefreshOfficerGps = async (att: Attendance) => {
    if (!navigator.geolocation) {
      showToast('Peramban tidak mendukung GPS.');
      return;
    }
    setUpdatingAttendanceId(att.id);
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0,
        });
      });
      const newLat = clampLat(pos.coords.latitude);
      const newLng = clampLng(pos.coords.longitude);
      const newAcc = Math.min(FIELD_LIMITS.accuracyMax, Math.round(pos.coords.accuracy || 15));
      const posko = poskos.find((p) => p.id === att.poskoId);
      const dist = posko
        ? calculateDistanceMeters(newLat, newLng, posko.lat, posko.lng)
        : att.distanceFromPoskoMeters;
      const geofenceValid = posko ? dist <= posko.radiusMeters : att.geofenceValid;

      await updateDoc(doc(db, 'attendances', att.id), {
        lat: newLat,
        lng: newLng,
        accuracyMeters: newAcc,
        coordSource: 'gps',
        distanceFromPoskoMeters: dist,
        geofenceValid,
        updatedAt: serverTimestamp(),
      });
      setMapFocusTarget({lat: newLat, lng: newLng, zoom: 17, label: att.officerName});
      showToast(`Koordinat GPS ${att.officerName} diperbarui.`);
    } catch (err) {
      if (err && typeof err === 'object' && 'code' in err) {
        showToast('Gagal mengambil sinyal GPS perangkat.');
      } else {
        handleFirestoreError(err, OperationType.UPDATE, `attendances/${att.id}`);
      }
    } finally {
      setUpdatingAttendanceId(null);
    }
  };

  const handleConfirmedDelete = async () => {
    if (!confirmDelete) return;
    if (confirmDelete.kind === 'attendance') {
      const att = confirmDelete.item;
      setUpdatingAttendanceId(att.id);
      try {
        await deleteDoc(doc(db, 'attendances', att.id));
        showToast(`Catatan absensi ${att.officerName} dihapus.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `attendances/${att.id}`);
      } finally {
        setUpdatingAttendanceId(null);
        setConfirmDelete(null);
      }
    } else if (confirmDelete.kind === 'passengerLog') {
      const log = confirmDelete.item;
      try {
        await deleteDoc(doc(db, 'passengerLogs', log.id));
        showToast(`Data penumpang ${log.hubName} dihapus.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `passengerLogs/${log.id}`);
      } finally {
        setConfirmDelete(null);
      }
    } else if (confirmDelete.kind === 'operation') {
      const op = confirmDelete.item;
      try {
        const linkedAssignments = poskoAssignments.filter((a) => a.operationId === op.id);
        for (const asg of linkedAssignments) {
          await deleteDoc(doc(db, 'poskoAssignments', asg.id));
        }
        const linkedPoskos = poskos.filter((p) => p.operationId === op.id);
        for (const p of linkedPoskos) {
          await deleteDoc(doc(db, 'poskos', p.id));
        }
        await deleteDoc(doc(db, 'operations', op.id));
        if (selectedOperationId === op.id) {
          const fallbackOp = operations.find((o) => o.id !== op.id);
          setSelectedOperationId(fallbackOp?.id || '');
        }
        showToast(
          `Kegiatan "${op.name}" beserta ${linkedPoskos.length} Posko terkait dihapus.`
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `operations/${op.id}`);
      } finally {
        setConfirmDelete(null);
      }
    } else if (confirmDelete.kind === 'user') {
      const targetUser = confirmDelete.item;
      try {
        await deleteDoc(doc(db, 'users', targetUser.uid, 'private', 'info')).catch(() => {});
        if (isBootstrappedAdmin && targetUser.uid !== user?.uid) {
          await deleteDoc(doc(db, 'admins', targetUser.uid)).catch(() => {});
        }
        await deleteDoc(doc(db, 'users', targetUser.uid));
        setUserPrivateInfoByUid((prev) => {
          const next = {...prev};
          delete next[targetUser.uid];
          return next;
        });
        showToast(`Akun ${targetUser.displayName} dihapus dari sistem.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `users/${targetUser.uid}`);
      } finally {
        setConfirmDelete(null);
      }
    } else {
      const posko = confirmDelete.item;
      try {
        const linked = poskoAssignments.filter((a) => a.poskoId === posko.id);
        for (const asg of linked) {
          await deleteDoc(doc(db, 'poskoAssignments', asg.id));
        }
        await deleteDoc(doc(db, 'poskos', posko.id));
        showToast(`Posko ${posko.code} dan penugasan petugasnya dihapus.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `poskos/${posko.id}`);
      } finally {
        setConfirmDelete(null);
      }
    }
  };

  const handleVerifyAttendance = async (
    att: Attendance,
    status: AttendanceVerificationStatus,
    note: string
  ) => {
    if (!user || !isActualAdmin) return;
    setUpdatingAttendanceId(att.id);
    try {
      await updateDoc(doc(db, 'attendances', att.id), {
        verificationStatus: status,
        verificationNote: sanitizeText(note, FIELD_LIMITS.notesMax),
        updatedAt: serverTimestamp(),
      });
      showToast(`Verifikasi absensi ${att.officerName} disimpan (${status}).`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `attendances/${att.id}`);
    } finally {
      setUpdatingAttendanceId(null);
    }
  };

  const handleUpdateUserRole = async (
    targetUser: UserBadge,
    updates: {
      role: UserRole;
      dutyCategory: DutyCategory;
      kesatuan: Kesatuan;
      pangkat: string;
      nrp: string;
    }
  ) => {
    if (!user || !isActualAdmin) return;
    try {
      await updateDoc(doc(db, 'users', targetUser.uid), {
        role: updates.role,
        dutyCategory: updates.dutyCategory,
        kesatuan: updates.kesatuan,
        pangkat: updates.pangkat,
        nrp: updates.nrp,
        updatedAt: serverTimestamp(),
      });

      if (isBootstrappedAdmin && targetUser.uid !== user.uid) {
        if (updates.role === 'komandan') {
          await setDoc(doc(db, 'admins', targetUser.uid), {
            uid: targetUser.uid,
            grantedAt: serverTimestamp(),
          });
        } else {
          await deleteDoc(doc(db, 'admins', targetUser.uid));
        }
      }

      const roleText = updates.role === 'komandan' ? 'Admin Posko' : updates.dutyCategory;
      showToast(`Jenis pengguna ${targetUser.displayName} ditetapkan sebagai ${roleText}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${targetUser.uid}`);
    }
  };

  const handleToggleUserDisabled = async (targetUser: UserBadge, disable: boolean) => {
    if (!user || !isBootstrappedAdmin || targetUser.uid === user.uid) return;
    try {
      await updateDoc(doc(db, 'users', targetUser.uid), {
        isDisabled: disable,
        updatedAt: serverTimestamp(),
      });
      showToast(
        `Akun ${targetUser.displayName} ${disable ? 'dinonaktifkan' : 'diaktifkan kembali'}.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${targetUser.uid}`);
    }
  };

  const handleResetUser = async (targetUser: UserBadge) => {
    if (!user || !isBootstrappedAdmin || targetUser.uid === user.uid) return;
    try {
      await updateDoc(doc(db, 'users', targetUser.uid), {
        role: 'petugas',
        dutyCategory: 'Menunggu Penetapan',
        identitySubmitted: false,
        externalInstitution: '',
        isDisabled: false,
        updatedAt: serverTimestamp(),
      });
      await deleteDoc(doc(db, 'admins', targetUser.uid)).catch(() => {});
      showToast(`Peran akun ${targetUser.displayName} direset ke Menunggu Penetapan.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${targetUser.uid}`);
    }
  };

  const handleSendBroadcast = async (payload: {
    id: string;
    title: string;
    message: string;
    priority: BroadcastPriority;
    targetAudience: BroadcastAudience;
  }) => {
    if (!user || !isActualAdmin) return;
    const validationErr = validateAdminBroadcastPayload(payload);
    if (validationErr) {
      showToast(validationErr);
      throw new Error(validationErr);
    }
    try {
      await setDoc(doc(db, 'adminBroadcasts', payload.id), {
        id: payload.id,
        title: sanitizeText(payload.title, FIELD_LIMITS.titleMax),
        message: sanitizeText(payload.message, FIELD_LIMITS.messageMax),
        priority: payload.priority,
        targetAudience: payload.targetAudience,
        senderName: sanitizeText(
          userBadge?.displayName || user.displayName || 'Admin Posko Dishub Banten',
          FIELD_LIMITS.nameMax
        ),
        senderUid: user.uid,
        createdAt: serverTimestamp(),
      });
      showToast(`Instruksi ${payload.priority} disiarkan ke ${payload.targetAudience}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `adminBroadcasts/${payload.id}`);
    }
  };

  const handleDeleteBroadcast = async (broadcastId: string) => {
    if (!user || !isActualAdmin) return;
    try {
      await deleteDoc(doc(db, 'adminBroadcasts', broadcastId));
      showToast('Instruksi siaga dihapus.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `adminBroadcasts/${broadcastId}`);
    }
  };

  const handleMarkBroadcastRead = async (broadcastId: string) => {
    if (!user) return;
    try {
      await setDoc(doc(db, 'adminBroadcasts', broadcastId, 'reads', user.uid), {
        uid: user.uid,
        broadcastId,
        officerName: sanitizeText(
          userBadge?.displayName || user.displayName || 'Petugas Dishub Banten',
          FIELD_LIMITS.nameMax
        ),
        readAt: serverTimestamp(),
      });
      showToast('Instruksi ditandai sudah dibaca.');
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.CREATE,
        `adminBroadcasts/${broadcastId}/reads/${user.uid}`
      );
    }
  };

  const handleSendPoskoChat = async (input: PoskoChatSendInput) => {
    if (!user) return;

    if (
      !effectiveIsAdmin &&
      !isUserAssignedToPosko({
        poskoId: input.posko.id,
        userBadge,
        poskos: activePoskos,
        assignments: activeAssignments,
        isAdmin: false,
      })
    ) {
      const blockedMsg = `Kolom chat terkunci di luar titik penugasan. Anda tidak ditugaskan di ${input.posko.code}.`;
      showToast(blockedMsg);
      throw new Error(blockedMsg);
    }

    const chatId = generateSafeId('chat');
    const cleanSenderName = sanitizeText(
      userBadge?.displayName || user.displayName || 'Petugas Dishub Banten',
      FIELD_LIMITS.nameMax
    );
    const senderFirstName = getFirstName(cleanSenderName);
    const assignedForSender = getUserAssignedPoskos({
      userBadge,
      poskos: activePoskos,
      assignments: activeAssignments,
      isAdmin: effectiveIsAdmin,
    });
    const senderPoskoCode = sanitizeText(
      effectiveIsAdmin
        ? 'ADMIN'
        : assignedForSender.find((p) => p.id === input.posko.id)?.code ||
            assignedForSender[0]?.code ||
            input.posko.code,
      FIELD_LIMITS.codeMax
    );
    const cleanRoleLabel = sanitizeText(
      effectiveIsAdmin
        ? 'Admin Posko'
        : userBadge?.dutyCategory && userBadge.dutyCategory !== 'Menunggu Penetapan'
          ? userBadge.dutyCategory
          : 'Petugas Dishub Banten',
      FIELD_LIMITS.senderRoleLabelMax
    );

    let attachmentName = '';
    let attachmentMimeType = '';
    let attachmentSize: number | undefined;
    let attachmentDataUrl = '';
    let driveFileUrl = '';
    let driveFileId = '';

    if (input.attachmentFile) {
      const file = input.attachmentFile;
      if (file.size > FIELD_LIMITS.chatAttachmentSizeMax) {
        const sizeErr = 'Ukuran file lampiran maksimal 25 MB.';
        showToast(sizeErr);
        throw new Error(sizeErr);
      }

      attachmentName = sanitizeText(file.name, FIELD_LIMITS.chatAttachmentNameMax);
      attachmentMimeType = sanitizeText(
        file.type || 'application/octet-stream',
        FIELD_LIMITS.chatAttachmentMimeMax
      );
      attachmentSize = file.size;

      const isImageFile = file.type.startsWith('image/');
      if (isImageFile) {
        attachmentDataUrl = await compressChatImageToDataUrl(file);
      }

      let token = getDriveAccessToken();
      if (!token) {
        try {
          token = await connectGoogleDriveAccount();
        } catch (connErr) {
          if (!isImageFile) {
            const driveReqMsg =
              'Hubungkan Google Drive agar file dokumen dapat dibackup ke folder PoskoLalin.';
            showToast(driveReqMsg);
            throw new Error(driveReqMsg);
          }
          setDriveError(formatGoogleDriveError(connErr));
        }
      }

      if (token) {
        try {
          const uploaded = await uploadChatAttachmentToDrive(token, {
            chatId,
            file,
            poskoCode: input.posko.code,
            poskoName: input.posko.name,
            senderName: cleanSenderName,
            condition: input.condition,
          });
          setDriveFiles((prev) => [uploaded, ...prev.filter((f) => f.id !== uploaded.id)]);
          driveFileUrl = uploaded.webViewLink || '';
          driveFileId = uploaded.id || '';
        } catch (uploadErr) {
          if (isDriveAuthExpiredError(uploadErr)) {
            clearDriveAccessToken();
          }
          const formatted = formatGoogleDriveError(uploadErr);
          setDriveError(formatted);
          if (!isImageFile) {
            throw new Error(formatted);
          }
        }
      }
    }

    const validationErr = validatePoskoChatPayload({
      id: chatId,
      operationId: input.posko.operationId,
      poskoId: input.posko.id,
      poskoCode: input.posko.code,
      poskoName: input.posko.name,
      message: input.message,
      senderName: cleanSenderName,
      attachmentName: attachmentName || undefined,
      attachmentSize,
      attachmentDataUrl: attachmentDataUrl || undefined,
      driveFileUrl: driveFileUrl || undefined,
      replyToId: input.replyTo?.id,
    });
    if (validationErr) {
      showToast(validationErr);
      throw new Error(validationErr);
    }

    try {
      const payload: Record<string, unknown> = {
        id: chatId,
        operationId: input.posko.operationId,
        poskoId: input.posko.id,
        poskoCode: sanitizeText(input.posko.code, FIELD_LIMITS.codeMax),
        poskoName: sanitizeText(input.posko.name, FIELD_LIMITS.nameMax),
        condition: input.condition,
        templateLabel: sanitizeText(
          input.templateLabel || 'Chat Posko',
          FIELD_LIMITS.templateLabelMax
        ),
        message: sanitizeText(input.message, FIELD_LIMITS.chatMessageMax),
        senderUid: user.uid,
        senderName: cleanSenderName,
        senderFirstName,
        senderPoskoCode,
        senderRoleLabel: cleanRoleLabel,
        isActive: true,
        createdAt: serverTimestamp(),
      };

      if (input.replyTo?.id) {
        payload.replyToId = input.replyTo.id;
        payload.replyToSender = sanitizeText(input.replyTo.senderLabel, 60);
        payload.replyToSnippet = sanitizeText(
          input.replyTo.snippet,
          FIELD_LIMITS.chatReplySnippetMax
        );
      }
      if (attachmentName) {
        payload.attachmentName = attachmentName;
        payload.attachmentMimeType = attachmentMimeType;
        payload.attachmentSize = attachmentSize;
      }
      if (attachmentDataUrl) {
        payload.attachmentDataUrl = attachmentDataUrl;
      }
      if (driveFileUrl) {
        payload.driveFileUrl = driveFileUrl;
      }
      if (driveFileId) {
        payload.driveFileId = driveFileId;
      }

      await setDoc(doc(db, 'poskoChats', chatId), payload);

      if (attachmentName && driveFileUrl) {
        showToast(
          `Pesan & file terbackup ke Google Drive (${input.posko.code}).`
        );
      } else if (attachmentName) {
        showToast(
          `Foto terkirim di ${input.posko.code}. Klik "Backup" untuk arsipkan ke Google Drive.`
        );
      } else {
        showToast(`Pesan terkirim di ${input.posko.code} (${input.condition}).`);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `poskoChats/${chatId}`);
    }
  };

  const handleBackupChatToDrive = useCallback(
    async (msg: PoskoChatMessage) => {
      if (!user || !msg.attachmentDataUrl) return;
      setBackingUpChatId(msg.id);
      setDriveError(null);
      try {
        let token = getDriveAccessToken();
        if (!token) {
          token = await connectGoogleDriveAccount();
        }
        const uploaded = await uploadChatDataUrlToDrive(token, {
          chatId: msg.id,
          dataUrl: msg.attachmentDataUrl,
          fileName: msg.attachmentName,
          poskoCode: msg.poskoCode,
          poskoName: msg.poskoName,
          senderName: msg.senderName,
          condition: msg.condition,
        });
        setDriveFiles((prev) => [uploaded, ...prev.filter((f) => f.id !== uploaded.id)]);

        if (uploaded.webViewLink) {
          await updateDoc(doc(db, 'poskoChats', msg.id), {
            driveFileUrl: uploaded.webViewLink,
            driveFileId: uploaded.id || '',
          });
        }
        showToast(`Lampiran chat ${msg.poskoCode} tersimpan di Google Drive.`);
      } catch (err) {
        if (isDriveAuthExpiredError(err)) {
          clearDriveAccessToken();
        }
        const errMsg = formatGoogleDriveError(err);
        setDriveError(errMsg);
        showToast(errMsg);
      } finally {
        setBackingUpChatId(null);
      }
    },
    [user, showToast]
  );

  const handleDeletePoskoChat = async (msg: PoskoChatMessage) => {
    if (!user) return;
    try {
      await deleteDoc(doc(db, 'poskoChats', msg.id));
      showToast(`Laporan chat di ${msg.poskoCode} dihapus.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `poskoChats/${msg.id}`);
    }
  };

  const handleCompleteOnboarding = async (payload: {
    displayName: string;
    pangkat: string;
    nrp: string;
    kesatuan: Kesatuan;
    phone: string;
    photoDataUrl: string;
  }) => {
    if (!user || !userBadge) return;
    const cleanName = sanitizeText(payload.displayName, FIELD_LIMITS.nameMax);
    const cleanPangkat = sanitizeText(payload.pangkat, FIELD_LIMITS.pangkatMax);
    const cleanNrp = sanitizeText(payload.nrp, FIELD_LIMITS.nrpMax);
    const cleanPhone = sanitizeText(payload.phone, FIELD_LIMITS.phoneMax);
    const cleanPhoto = payload.photoDataUrl.slice(0, FIELD_LIMITS.profilePhotoMax);

    await updateDoc(doc(db, 'users', user.uid), {
      displayName: cleanName.length >= 2 ? cleanName : userBadge.displayName,
      pangkat: cleanPangkat,
      nrp: cleanNrp,
      kesatuan: payload.kesatuan,
      photoDataUrl: cleanPhoto,
      profileCompleted: true,
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'users', user.uid, 'private', 'info'), {
      uid: user.uid,
      email: sanitizeText(user.email || 'user@dishub.bantenprov.go.id', FIELD_LIMITS.emailMax),
      phone: cleanPhone,
      updatedAt: serverTimestamp(),
    });

    setUserPhone(cleanPhone);
    setProfName(cleanName);
    setProfPangkat(cleanPangkat);
    setProfNrp(cleanNrp);
    setProfKesatuan(payload.kesatuan);
    setProfPhotoDataUrl(cleanPhoto);
    setUserBadge({
      ...userBadge,
      displayName: cleanName,
      pangkat: cleanPangkat,
      nrp: cleanNrp,
      kesatuan: payload.kesatuan,
      photoDataUrl: cleanPhoto,
      profileCompleted: true,
    });
    showToast('Profil & foto petugas tersimpan. Selamat bertugas!');
  };

  const handleSubmitFirstLoginIdentity = async (payload: {
    displayName: string;
    nrp: string;
    externalInstitution: string;
    preferredDishubRole: 'Pengatur Lalu Lintas' | 'Pendataan Penumpang';
  }) => {
    if (!user || !userBadge) return;
    const cleanName = sanitizeText(payload.displayName, FIELD_LIMITS.nameMax);
    const cleanNrp = sanitizeText(payload.nrp, FIELD_LIMITS.nrpMax);
    const cleanInstitution = sanitizeText(
      payload.externalInstitution || '',
      FIELD_LIMITS.institutionMax
    );
    const matched = matchDishubEmployeeByNameAndNip(cleanName, cleanNrp);

    if (matched) {
      const matchedName = sanitizeText(matched.name, FIELD_LIMITS.nameMax);
      const matchedNip = sanitizeText(matched.nip, FIELD_LIMITS.nrpMax);
      await updateDoc(doc(db, 'users', user.uid), {
        displayName: matchedName,
        nrp: matchedNip,
        dutyCategory: payload.preferredDishubRole,
        employmentType: 'dishub_banten',
        externalInstitution: '',
        identitySubmitted: true,
        updatedAt: serverTimestamp(),
      });
      setProfName(matchedName);
      setProfNrp(matchedNip);
      setProfDutyCategory(payload.preferredDishubRole);
      setUserBadge({
        ...userBadge,
        displayName: matchedName,
        nrp: matchedNip,
        dutyCategory: payload.preferredDishubRole,
        employmentType: 'dishub_banten',
        externalInstitution: '',
        identitySubmitted: true,
      });
      showToast(
        `Identitas & NIP Pegawai Dishub Banten cocok (${matchedName})! Silakan lengkapi foto profil.`
      );
    } else {
      const resolvedName = cleanName.length >= 2 ? cleanName : userBadge.displayName;
      await updateDoc(doc(db, 'users', user.uid), {
        displayName: resolvedName,
        nrp: cleanNrp,
        employmentType: 'eksternal',
        externalInstitution: cleanInstitution,
        identitySubmitted: true,
        updatedAt: serverTimestamp(),
      });
      setProfName(resolvedName);
      setProfNrp(cleanNrp);
      setUserBadge({
        ...userBadge,
        displayName: resolvedName,
        nrp: cleanNrp,
        employmentType: 'eksternal',
        externalInstitution: cleanInstitution,
        identitySubmitted: true,
      });
      showToast(
        'Nama & NIP belum cocok dengan daftar ASN Dishub Banten. Akun menunggu verifikasi Admin Posko.'
      );
    }
  };

  const handleResetSubmittedIdentity = async () => {
    if (!user || !userBadge) return;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        identitySubmitted: false,
        updatedAt: serverTimestamp(),
      });
      setUserBadge({
        ...userBadge,
        identitySubmitted: false,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const handleRefreshVerificationStatus = async () => {
    if (!user) return;
    try {
      const snap = await getDoc(doc(db, 'users', user.uid));
      if (snap.exists()) {
        const data = snap.data() as Partial<UserBadge>;
        if (data.dutyCategory && data.dutyCategory !== 'Menunggu Penetapan') {
          showToast('Akun Anda sudah diverifikasi Admin Posko!');
        } else {
          showToast('Status akun masih menunggu verifikasi Admin Posko.');
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !userBadge) return;
    setProfSaving(true);
    try {
      const cleanName = sanitizeText(profName, FIELD_LIMITS.nameMax);
      const cleanPangkat = sanitizeText(profPangkat, FIELD_LIMITS.pangkatMax);
      const cleanNrp = sanitizeText(profNrp, FIELD_LIMITS.nrpMax);
      const cleanPhone = sanitizeText(userPhone, FIELD_LIMITS.phoneMax);
      const cleanPhoto = (profPhotoDataUrl || userBadge.photoDataUrl || '').slice(
        0,
        FIELD_LIMITS.profilePhotoMax
      );
      const resolvedName = cleanName.length >= 2 ? cleanName : userBadge.displayName;
      const canMarkCompleted =
        isActualAdmin ||
        (userBadge.dutyCategory !== 'Menunggu Penetapan' &&
          Boolean(cleanPhoto) &&
          Boolean(cleanNrp) &&
          Boolean(cleanPangkat));

      if (isActualAdmin) {
        await updateDoc(doc(db, 'users', user.uid), {
          displayName: resolvedName,
          pangkat: cleanPangkat,
          nrp: cleanNrp,
          kesatuan: profKesatuan,
          dutyCategory: profDutyCategory,
          photoDataUrl: cleanPhoto,
          profileCompleted: true,
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(doc(db, 'users', user.uid), {
          displayName: resolvedName,
          pangkat: cleanPangkat,
          nrp: cleanNrp,
          kesatuan: profKesatuan,
          photoDataUrl: cleanPhoto,
          profileCompleted: canMarkCompleted ? true : Boolean(userBadge.profileCompleted),
          updatedAt: serverTimestamp(),
        });
      }

      await setDoc(doc(db, 'users', user.uid, 'private', 'info'), {
        uid: user.uid,
        email: sanitizeText(user.email || 'user@dishub.bantenprov.go.id', FIELD_LIMITS.emailMax),
        phone: cleanPhone,
        updatedAt: serverTimestamp(),
      });

      setUserBadge({
        ...userBadge,
        displayName: resolvedName,
        pangkat: cleanPangkat,
        nrp: cleanNrp,
        kesatuan: profKesatuan,
        dutyCategory: isActualAdmin ? profDutyCategory : userBadge.dutyCategory,
        photoDataUrl: cleanPhoto,
        profileCompleted: isActualAdmin
          ? true
          : canMarkCompleted
            ? true
            : Boolean(userBadge.profileCompleted),
      });
      showToast('Profil pengguna Dishub Banten diperbarui.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
    } finally {
      setProfSaving(false);
    }
  };

  const handleMapPickForPosko = useCallback(
    (coords: {lat: number; lng: number}) => {
      if (!mapPickForPosko) return;
      setPickedCoords(coords);
      setMapPickForPosko(false);
      setPoskoModalState((prev) => ({...prev, open: true, mode: 'posko'}));
    },
    [mapPickForPosko]
  );

  const focusMapPoint = useCallback((lat: number, lng: number, label: string) => {
    setMapFocusTarget({lat, lng, zoom: 16, label});
    setActiveTab('overview');
  }, []);

  const quotaBanner = trafficQuotaStatus ? (
    <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2 text-xs md:text-sm sticky top-0 z-50 shadow-sm flex items-center justify-between gap-3">
      <span className="flex-1 text-center">
        {trafficQuotaStatus === 'invalid_key'
          ? 'API Key TomTom Traffic di .env tidak valid atau belum mengaktifkan Traffic API. Peta dasar Leaflet tetap aktif gratis.'
          : 'Kuota gratis harian TomTom Traffic tercapai. Lapisan kemacetan otomatis dihentikan tanpa biaya; peta dasar dan laporan posko tetap aktif.'}
      </span>
      <button
        type="button"
        onClick={() => setTrafficQuotaStatus(null)}
        aria-label="Tutup pemberitahuan"
        className="p-1 text-amber-800 hover:text-amber-950 cursor-pointer shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  ) : null;

  if (!authReady) {
    return (
      <div className="min-h-screen dishub-warm-canvas flex flex-col">
        {quotaBanner}
        <div className="flex-1 flex flex-col items-center justify-center p-6 gap-4">
          <div className="bg-white/95 dark:bg-[#1E1E24] border border-white dark:border-slate-700 rounded-2xl px-6 py-4 shadow-xs">
            <DishubLogo className="h-12 w-auto" />
          </div>
          <div className="text-sm font-medium text-stone-700 dark:text-slate-300">
            Memuat Dasbor Posko Dishub Provinsi Banten...
          </div>
        </div>
      </div>
    );
  }

  const isNativeApk = Capacitor.isNativePlatform();
  const useMobileApkShell =
    isNativeApk ||
    shellPreference === 'mobile' ||
    (shellPreference === 'auto' && isMobileViewport);

  if (!user) {
    return (
      <MobileLoginScreen
        logo={<DishubLogo className="h-12 w-auto" />}
        operations={operations}
        onSignIn={handleSignIn}
        onSignInRedirect={handleSignInRedirect}
        authError={authError}
        onClearAuthError={() => setAuthError(null)}
        quotaBanner={quotaBanner}
      />
    );
  }

  if (!userBadge) {
    return (
      <div className="min-h-screen dishub-warm-canvas flex flex-col">
        {quotaBanner}
        <div className="flex-1 flex flex-col items-center justify-center p-6 gap-4">
          <div className="bg-white/95 dark:bg-[#1E1E24] border border-white dark:border-slate-700 rounded-2xl px-6 py-4 shadow-xs">
            <DishubLogo className="h-12 w-auto" />
          </div>
          <div className="text-sm font-medium text-stone-700 dark:text-slate-300">
            Memeriksa Status Verifikasi Akun Petugas...
          </div>
        </div>
      </div>
    );
  }

  if (isUserDisabled) {
    return (
      <DisabledAccountGate
        logo={<DishubLogo className="h-11 w-auto" />}
        email={user.email || ''}
        displayName={userBadge.displayName || user.displayName || 'Petugas Dishub Banten'}
        onSignOut={handleSignOut}
        quotaBanner={quotaBanner}
      />
    );
  }

  if (!isActualAdmin && effectiveDutyCategory === 'Menunggu Penetapan') {
    if (!userBadge.identitySubmitted) {
      return (
        <IdentityVerificationGate
          logo={<DishubLogo className="h-11 w-auto" />}
          email={user.email || ''}
          initialName={
            userBadge.displayName && userBadge.displayName !== 'Petugas Dishub Banten'
              ? userBadge.displayName
              : user.displayName || ''
          }
          initialNip={userBadge.nrp || ''}
          initialInstitution={userBadge.externalInstitution || ''}
          onSubmitIdentity={handleSubmitFirstLoginIdentity}
          onSignOut={handleSignOut}
          quotaBanner={quotaBanner}
        />
      );
    }

    return (
      <PendingVerificationGate
        logo={<DishubLogo className="h-11 w-auto" />}
        email={user.email || ''}
        displayName={userBadge.displayName || user.displayName || 'Petugas Dishub Banten'}
        nrp={userBadge.nrp}
        externalInstitution={userBadge.externalInstitution}
        onRefreshStatus={handleRefreshVerificationStatus}
        onEditIdentity={handleResetSubmittedIdentity}
        onSignOut={handleSignOut}
        quotaBanner={quotaBanner}
      />
    );
  }

  const needsProfileAndPhotoSetup =
    !isActualAdmin &&
    effectiveDutyCategory !== 'Menunggu Penetapan' &&
    (!userBadge.profileCompleted ||
      !userBadge.photoDataUrl ||
      !userBadge.nrp?.trim() ||
      !userBadge.pangkat?.trim() ||
      userBadge.pangkat === 'Petugas Baru');

  if (needsProfileAndPhotoSetup) {
    return (
      <ProfileAndPhotoSetupGate
        logo={<DishubLogo className="h-11 w-auto" />}
        userEmail={user.email || ''}
        userBadge={userBadge}
        initialPhone={userPhone}
        onSubmitOnboarding={handleCompleteOnboarding}
        onSignOut={handleSignOut}
        quotaBanner={quotaBanner}
      />
    );
  }

  const pendingUserCount = allUsers.filter((u) => u.dutyCategory === 'Menunggu Penetapan').length;

  const navItems: {id: NavTab; label: string; icon: React.ReactNode; visible: boolean}[] = [
    {
      id: 'overview',
      label: effectiveIsAdmin
        ? 'Dasbor Posko'
        : effectiveDutyCategory === 'Pendataan Penumpang'
          ? 'Peta & Data Penumpang'
          : 'Peta Posko',
      icon: <LayoutDashboard className="w-4 h-4" />,
      visible: !isExternalOfficer,
    },
    {
      id: 'nataru',
      label: isExternalOfficer ? 'Rekap Data' : 'Penumpang & Tol',
      icon: <BarChart3 className="w-4 h-4" />,
      visible: !isUserDisabled,
    },
    {
      id: 'passengers',
      label: isExternalOfficer ? 'Pengisian Data' : 'Data Penumpang',
      icon: <Users className="w-4 h-4" />,
      visible: canViewPassengerData,
    },
    {
      id: 'recap',
      label: effectiveIsAdmin
        ? 'Absensi & Rekap Posko'
        : isExternalOfficer
          ? 'Absensi & Kegiatan'
          : 'Absensi Geotag',
      icon: <ClipboardCheck className="w-4 h-4" />,
      visible: canAttend,
    },
    {
      id: 'posko',
      label: 'Pos & Simpul',
      icon: <Building2 className="w-4 h-4" />,
      visible: effectiveIsAdmin,
    },
    {
      id: 'users',
      label: pendingUserCount > 0 ? `Pengguna (${pendingUserCount} baru)` : 'Manajemen Pengguna',
      icon: <UserCog className="w-4 h-4" />,
      visible: effectiveIsAdmin,
    },
    {
      id: 'profile',
      label: 'Profil Pengguna',
      icon: <UserCheck className="w-4 h-4" />,
      visible: true,
    },
  ];

  const visibleNavItems = navItems.filter((item) => item.visible);
  const activeTabLabel =
    visibleNavItems.find((n) => n.id === activeTab)?.label ||
    (isExternalOfficer ? 'Absensi & Kegiatan' : 'Dasbor Posko');

  const roleSubtitle = effectiveIsAdmin
    ? 'Admin Posko'
    : effectiveDutyCategory === 'Menunggu Penetapan'
      ? 'User Baru · Menunggu Penetapan'
      : effectiveDutyCategory === 'Petugas Luar Dishub'
        ? userBadge?.externalInstitution
          ? `Petugas Luar · ${userBadge.externalInstitution}`
          : 'Petugas Luar Dishub'
        : `Petugas · ${effectiveDutyCategory}`;

  const displayName = userBadge?.displayName || user.displayName || 'Petugas Dishub';
  const shortGreetingName = displayName.split(' ').slice(0, 2).join(' ');
  const userInitials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || '')
    .join('');

  // Dynamic Indonesian greeting & date label
  const now = new Date();
  const hour = now.getHours();
  const greetingText =
    hour < 11
      ? 'Selamat Pagi'
      : hour < 15
        ? 'Selamat Siang'
        : hour < 18
          ? 'Selamat Sore'
          : 'Selamat Malam';
  const idDays = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const idMonths = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
  ];
  const dayNumberStr = String(now.getDate()).padStart(2, '0');
  const dayNameStr = idDays[now.getDay()];
  const monthYearStr = `${idMonths[now.getMonth()]} ${now.getFullYear()}`;

  const pendingApprovalBanner =
    !effectiveIsAdmin && effectiveDutyCategory === 'Menunggu Penetapan' ? (
      <div className="bg-amber-50 dark:bg-amber-950/60 border-b border-amber-200 dark:border-amber-800 px-4 py-2.5 flex items-center gap-2.5 text-xs text-amber-950 dark:text-amber-100">
        <Clock className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
        <span>
          <strong>Menunggu Penetapan Admin:</strong> Akun Anda terdaftar sebagai user baru.
          Sementara menunggu penetapan peran, Anda dapat memantau peta dan melengkapi profil.
        </span>
      </div>
    ) : null;

  const emptyOperationBanner =
    !dataLoading && operations.length === 0 ? (
      <div className="bg-white dark:bg-[#1E1E24] border-b border-[#EADFD7] dark:border-slate-800 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <span className="text-[#2B1D18] dark:text-slate-200">
          {effectiveIsAdmin
            ? 'Belum ada kegiatan dan titik Pos Pam terdaftar. Buat Pos Pam awal (radius 100m) atau tambahkan kegiatan manual.'
            : 'Menunggu Admin Posko Dishub Banten menambahkan kegiatan dan titik lokasi Pos Pam aktif.'}
        </span>
        {effectiveIsAdmin && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={importingPresets}
              onClick={() => void handleQuickInitialize()}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-[#C23B26] hover:bg-[#A9311E] disabled:opacity-50 rounded-lg cursor-pointer"
            >
              {importingPresets ? 'Memasukkan 33 Pos...' : 'Muat 33 Data Pos Banten'}
            </button>
            <button
              type="button"
              onClick={() =>
                setPoskoModalState({
                  open: true,
                  mode: 'operation',
                  editing: null,
                  editingOperation: null,
                })
              }
              className="px-3 py-1.5 text-xs font-medium text-[#2B1D18] dark:text-slate-200 bg-white dark:bg-[#24242C] hover:bg-stone-50 dark:hover:bg-slate-800 border border-[#EADFD7] dark:border-slate-700 rounded-lg cursor-pointer"
            >
              Tambah Kegiatan
            </button>
          </div>
        )}
      </div>
    ) : null;

  const relevantBroadcasts = broadcasts.filter(
    (b) =>
      effectiveIsAdmin ||
      b.targetAudience === 'Semua Petugas' ||
      b.targetAudience === effectiveDutyCategory
  );

  const unreadRelevantBroadcasts = relevantBroadcasts.filter((b) => {
    const receipts = readReceiptsByBroadcast[b.id] || [];
    return !receipts.some((r) => r.uid === user.uid);
  });

  const unreadBroadcastIdSet = new Set(unreadRelevantBroadcasts.map((b) => b.id));

  const adminSyncCardElement = effectiveIsAdmin ? (
    <GoogleDriveStorageCard
      isConnected={Boolean(driveAccessToken)}
      isConnecting={driveConnecting}
      driveFiles={driveFiles}
      isLoadingFiles={driveLoadingFiles}
      isUploadingFile={uploadingDriveFile}
      deletingFileId={deletingDriveFileId}
      errorMessage={driveError}
      onConnectDrive={handleConnectGoogleDrive}
      onDisconnectDrive={handleDisconnectGoogleDriveSession}
      onRefreshDriveFiles={handleRefreshDriveFiles}
      onUploadFile={handleUploadGenericFileToDrive}
      onDeleteDriveFile={handleDeleteDriveFile}
    />
  ) : undefined;

  return (
    <>
      {useMobileApkShell ? (
        <MobileApkShell
          logo={<DishubLogo className="h-9 w-auto object-left" />}
          userEmail={user.email || ''}
          userUid={user.uid}
          displayName={displayName}
          roleSubtitle={roleSubtitle}
          userBadge={userBadge}
          effectiveIsAdmin={effectiveIsAdmin}
          isActualAdmin={isActualAdmin}
          isBootstrappedAdmin={isBootstrappedAdmin}
          adminPreviewMode={adminPreviewMode}
          onChangePreviewMode={setAdminPreviewMode}
          effectiveDutyCategory={effectiveDutyCategory}
          canAttend={canAttend}
          canViewPassengerData={canViewPassengerData}
          operations={operations}
          selectedOperationId={selectedOperationId}
          onSelectOperation={setSelectedOperationId}
          activeOperation={activeOperation}
          poskos={activePoskos}
          assignments={activeAssignments}
          poskoChats={activePoskoChats}
          onSendPoskoChat={handleSendPoskoChat}
          onDeletePoskoChat={handleDeletePoskoChat}
          onBackupChatToDrive={handleBackupChatToDrive}
          backingUpChatId={backingUpChatId}
          driveConnected={Boolean(driveAccessToken)}
          onConnectDrive={handleConnectGoogleDrive}
          attendances={activeAttendances}
          passengerLogs={activePassengerLogs}
          allUsers={allUsers}
          userPrivateInfoByUid={userPrivateInfoByUid}
          dataLoading={dataLoading}
          bantenTraffic={bantenTraffic}
          trafficRefreshTrigger={trafficRefreshTrigger}
          onBantenTrafficUpdate={handleBantenTrafficUpdate}
          onRefreshTraffic={() => setTrafficRefreshTrigger((n) => n + 1)}
          browserNotifPerm={browserNotifPerm}
          onRequestBrowserNotif={handleRequestBrowserNotif}
          onOpenCheckIn={(mode) => {
            setCheckInMode(mode);
            setCheckInOpen(true);
          }}
          onOpenAddPassenger={() => setPassengerModalState({open: true, editing: null})}
          onEditPassengerLog={(log) => setPassengerModalState({open: true, editing: log})}
          onDeletePassengerLog={(log) => setConfirmDelete({kind: 'passengerLog', item: log})}
          onUpdateAttendanceStatus={handleUpdateAttendanceStatus}
          onRefreshGps={handleRefreshOfficerGps}
          onDeleteAttendance={(item) => setConfirmDelete({kind: 'attendance', item})}
          onVerifyAttendance={handleVerifyAttendance}
          onUploadToDrive={effectiveIsAdmin ? handleUploadAttendanceToDrive : undefined}
          uploadingDriveId={uploadingDriveAttId}
          updatingAttendanceId={updatingAttendanceId}
          onOpenNewPosko={() => {
            setPickedCoords(null);
            setPoskoModalState({
              open: true,
              mode: 'posko',
              editing: null,
              editingOperation: null,
            });
          }}
          onEditPosko={(posko) => {
            setPickedCoords(null);
            setPoskoModalState({
              open: true,
              mode: 'posko',
              editing: posko,
              editingOperation: null,
            });
          }}
          onTogglePoskoActive={handleTogglePoskoActive}
          onDeletePosko={(item) => setConfirmDelete({kind: 'posko', item})}
          onOpenNewOperation={() =>
            setPoskoModalState({
              open: true,
              mode: 'operation',
              editing: null,
              editingOperation: null,
            })
          }
          onEditOperation={(op) =>
            setPoskoModalState({
              open: true,
              mode: 'operation',
              editing: null,
              editingOperation: op,
            })
          }
          onDuplicateOperation={handleDuplicateOperation}
          onDeleteOperation={(item) => setConfirmDelete({kind: 'operation', item})}
          onQuickInitialize={handleQuickInitialize}
          onImportBantenPoskos={handleImportBantenPoskoPresets}
          importingPresets={importingPresets}
          onUpdateUserRole={handleUpdateUserRole}
          onToggleUserDisabled={handleToggleUserDisabled}
          onResetUser={handleResetUser}
          onDeleteUser={(item) => setConfirmDelete({kind: 'user', item})}
          profName={profName}
          setProfName={setProfName}
          profPangkat={profPangkat}
          setProfPangkat={setProfPangkat}
          profNrp={profNrp}
          setProfNrp={setProfNrp}
          profKesatuan={profKesatuan}
          setProfKesatuan={setProfKesatuan}
          profDutyCategory={profDutyCategory}
          setProfDutyCategory={setProfDutyCategory}
          profPhotoDataUrl={profPhotoDataUrl}
          setProfPhotoDataUrl={setProfPhotoDataUrl}
          userPhone={userPhone}
          setUserPhone={setUserPhone}
          profSaving={profSaving}
          onSaveProfile={handleSaveProfile}
          onSignOut={handleSignOut}
          toastMessage={toastMessage}
          onDismissToast={() => setToastMessage(null)}
          confirmDelete={confirmDelete}
          onCancelDelete={() => setConfirmDelete(null)}
          onConfirmDelete={handleConfirmedDelete}
          quotaBanner={quotaBanner}
          localGalleryPhotos={localGalleryPhotos}
          localGalleryLoading={localGalleryLoading}
          onDeleteLocalPhoto={handleDeleteLocalGalleryPhoto}
          adminSyncSection={adminSyncCardElement}
          shiftConfig={shiftConfig}
          shiftOptions={shiftOptions}
          onSaveShiftConfig={handleSaveShiftConfig}
          broadcasts={broadcasts}
          readReceiptsByBroadcast={readReceiptsByBroadcast}
          onSendBroadcast={handleSendBroadcast}
          onDeleteBroadcast={handleDeleteBroadcast}
          onMarkBroadcastRead={handleMarkBroadcastRead}
          onOpenLeadershipReport={() => setLeadershipReportOpen(true)}
          onSwitchToDesktopMap={
            !isNativeApk && !isExternalOfficer ? () => setShellPreference('desktop') : undefined
          }
          sfxMuted={sfxMuted}
          onToggleSfxMute={handleToggleSfxMute}
          onTestSfx={handleTestPoskoSfx}
          allPassengerLogs={passengerLogs}
          allPoskos={poskos}
          tomTomIncidents={tomTomIncidents}
          onTomTomIncidentsUpdate={setTomTomIncidents}
          prayerSchedule={prayerSchedule}
          prayerLocationPref={prayerLocationPref}
          onChangePrayerLocationPref={handleChangePrayerLocationPref}
          gpsLoading={prayerGpsLoading}
          onRequestGpsLocation={requestPrayerGpsLocation}
          prayerNotifEnabled={prayerNotifEnabled}
          onTogglePrayerNotif={handleTogglePrayerNotif}
          onTestPrayerAlert={handleTestPrayerAlert}
          activePrayerBanner={activePrayerBanner}
          onDismissPrayerBanner={() => setActivePrayerBanner(null)}
        />
      ) : activeTab === 'overview' && !isExternalOfficer ? (
        <PublicMapDashboard
          isAuthenticated
          operations={operations}
          selectedOperationId={selectedOperationId}
          onSelectOperation={setSelectedOperationId}
          poskos={poskos.length > 0 ? poskos : !dataLoading ? publicPreviewPoskos : poskos}
          passengerLogs={passengerLogs}
          attendances={activeAttendances}
          assignments={activeAssignments}
          poskoChats={activePoskoChats}
          currentUserUid={user.uid}
          userBadge={userBadge}
          driveConnected={Boolean(driveAccessToken)}
          onConnectDrive={handleConnectGoogleDrive}
          onSendPoskoChat={handleSendPoskoChat}
          onDeletePoskoChat={handleDeletePoskoChat}
          onBackupChatToDrive={handleBackupChatToDrive}
          backingUpChatId={backingUpChatId}
          bantenTraffic={bantenTraffic}
          trafficRefreshTrigger={trafficRefreshTrigger}
          onBantenTrafficUpdate={handleBantenTrafficUpdate}
          onRefreshTraffic={() => setTrafficRefreshTrigger((n) => n + 1)}
          onSignIn={handleSignIn}
          onSignInRedirect={handleSignInRedirect}
          onSignOut={handleSignOut}
          authError={authError}
          onClearAuthError={() => setAuthError(null)}
          browserNotifPerm={browserNotifPerm}
          onRequestBrowserNotif={handleRequestBrowserNotif}
          quotaBanner={quotaBanner}
          logo={<DishubLogo className="h-9 w-auto" />}
          userDisplayName={displayName}
          roleSubtitle={roleSubtitle}
          canViewPassengerData={canViewPassengerData}
          canAttend={canAttend}
          canInputPassenger={canInputPassengerData}
          isEffectiveAdmin={effectiveIsAdmin}
          isActualAdmin={isActualAdmin}
          adminPreviewMode={adminPreviewMode}
          onChangePreviewMode={(next) => {
            setAdminPreviewMode(next);
            if (next === 'petugas_luar') {
              setActiveTab('recap');
            }
          }}
          navItems={navItems.map((n) => ({
            id: n.id,
            label: n.label,
            visible: n.visible,
            badgeCount: n.id === 'users' ? pendingUserCount : 0,
          }))}
          onNavigateTab={(tab) => setActiveTab(tab)}
          onOpenCheckIn={() => {
            setCheckInMode('attendance');
            setCheckInOpen(true);
          }}
          onOpenAddPassenger={() => setPassengerModalState({open: true, editing: null})}
          onOpenNewPosko={() => {
            setPickedCoords(null);
            setPoskoModalState({
              open: true,
              mode: 'posko',
              editing: null,
              editingOperation: null,
            });
          }}
          mapPickForPosko={mapPickForPosko}
          onToggleMapPickForPosko={() => {
            if (mapPickForPosko) {
              setMapPickForPosko(false);
            } else {
              setPickedCoords(null);
              setMapPickForPosko(true);
              showToast('Klik di mana saja pada peta untuk menentukan lokasi Pos Pam / Simpul baru.');
            }
          }}
          pickedCoords={pickedCoords}
          onMapPick={handleMapPickForPosko}
          externalFocusTarget={mapFocusTarget}
          toastMessage={toastMessage}
          onDismissToast={() => setToastMessage(null)}
          pendingApprovalBanner={pendingApprovalBanner}
          emptyOperationBanner={emptyOperationBanner}
          dutyCategory={effectiveDutyCategory}
          onSwitchToMobileShell={() => setShellPreference('mobile')}
          sfxMuted={sfxMuted}
          onToggleSfxMute={handleToggleSfxMute}
          broadcasts={relevantBroadcasts}
          unreadBroadcastIds={unreadBroadcastIdSet}
          onSelectBroadcastHighlight={(b) => {
            if (unreadBroadcastIdSet.has(b.id)) {
              void handleMarkBroadcastRead(b.id);
            }
            showToast(`[${b.priority}] ${b.title}: ${b.message}`);
          }}
          tomTomIncidents={tomTomIncidents}
          onTomTomIncidentsUpdate={setTomTomIncidents}
          prayerSchedule={prayerSchedule}
          assignedPosko={assignedPrayerPosko}
          prayerLocationPref={prayerLocationPref}
          onChangePrayerLocationPref={handleChangePrayerLocationPref}
          gpsLoading={prayerGpsLoading}
          gpsAvailable={Boolean(prayerGpsCoords)}
          onRequestGpsLocation={requestPrayerGpsLocation}
          prayerNotifEnabled={prayerNotifEnabled}
          onTogglePrayerNotif={handleTogglePrayerNotif}
          onTestPrayerAlert={handleTestPrayerAlert}
          activePrayerBanner={activePrayerBanner}
          onDismissPrayerBanner={() => setActivePrayerBanner(null)}
        />
      ) : (
        <div className="min-h-screen dishub-warm-canvas text-[#2B1D18] dark:text-slate-100 p-2 sm:p-3 flex flex-col">
          {quotaBanner}

          <div className="flex-1 w-full flex gap-3 sm:gap-4 min-h-0">
        {/* Slim Vertical Icon Rail (Desktop) */}
        <aside className="hidden lg:flex lg:flex-col items-center justify-between w-[72px] shrink-0 rounded-3xl bg-[#2B1D18] dark:bg-[#16161B] text-white py-4 px-2 shadow-sm border border-[#EADFD7]/20 dark:border-slate-800 relative z-20">
          <div className="flex flex-col items-center gap-4 w-full">
            <button
              type="button"
              onClick={() => setActiveTab(isExternalOfficer ? 'recap' : 'overview')}
              title="Dishub Provinsi Banten — Dasbor Posko"
              className="w-11 h-11 rounded-2xl bg-white p-1.5 shadow-xs flex items-center justify-center hover:scale-105 transition-transform cursor-pointer"
            >
              <DishubLogo className="w-full h-full" />
            </button>

            <div className="w-8 h-px bg-white/20" />

            <nav className="flex flex-col items-center gap-2 w-full">
              {visibleNavItems.map((item) => {
                const active = activeTab === item.id;
                const hasPendingBadge = item.id === 'users' && pendingUserCount > 0;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={item.label}
                    aria-label={item.label}
                    onClick={() => setActiveTab(item.id)}
                    className={`relative w-11 h-11 rounded-full flex items-center justify-center transition-all duration-150 cursor-pointer ${
                      active
                        ? 'bg-white text-[#1C1917] shadow-sm'
                        : 'text-white/80 hover:text-white hover:bg-white/15'
                    }`}
                  >
                    {item.icon}
                    {hasPendingBadge && (
                      <span
                        className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-amber-300 border border-[#7E574C]"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex flex-col items-center gap-2.5 w-full">
            {isActualAdmin && (
              <div className="relative">
                <button
                  type="button"
                  title="Pratinjau Tampilan Pengguna"
                  aria-label="Pratinjau Tampilan Pengguna"
                  onClick={() => setPreviewMenuOpen((prev) => !prev)}
                  className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                    adminPreviewMode !== 'auto'
                      ? 'bg-amber-300 text-[#1C1917]'
                      : 'text-white/80 hover:text-white hover:bg-white/15'
                  }`}
                >
                  <Eye className="w-4 h-4" />
                </button>
                {previewMenuOpen && (
                  <div className="absolute left-14 bottom-0 w-56 bg-white text-stone-900 rounded-2xl border border-stone-200 shadow-lg p-3 space-y-2 z-50">
                    <div className="text-[11px] font-semibold text-stone-500">
                      Pratinjau Tampilan Pengguna
                    </div>
                    <select
                      aria-label="Pilih mode pratinjau pengguna"
                      value={adminPreviewMode}
                      onChange={(e) => {
                        const next = e.target.value as AdminPreviewMode;
                        setAdminPreviewMode(next);
                        setPreviewMenuOpen(false);
                        if (next === 'petugas_luar') {
                          setActiveTab('recap');
                        } else if (
                          next === 'petugas_lalin' &&
                          (activeTab === 'posko' || activeTab === 'users' || activeTab === 'passengers')
                        ) {
                          setActiveTab('overview');
                        } else if (
                          next === 'petugas_penumpang' &&
                          (activeTab === 'posko' || activeTab === 'users')
                        ) {
                          setActiveTab('overview');
                        }
                      }}
                      className="w-full px-2.5 py-1.5 text-xs bg-stone-50 border border-stone-300 rounded-lg text-stone-900"
                    >
                      <option value="auto">Admin (Penuh)</option>
                      <option value="petugas_lalin">Petugas: Pengatur Lalin</option>
                      <option value="petugas_penumpang">Petugas: Data Penumpang</option>
                      <option value="petugas_luar">Petugas Luar Dishub (Terbatas)</option>
                    </select>
                  </div>
                )}
              </div>
            )}

            <ThemeToggleButton variant="rail" />

            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              title={`${displayName} (${roleSubtitle})`}
              className="w-10 h-10 rounded-full bg-white/20 hover:bg-white/30 border border-white/40 text-xs font-bold text-white flex items-center justify-center overflow-hidden cursor-pointer"
            >
              {userBadge.photoDataUrl ? (
                <img
                  src={userBadge.photoDataUrl}
                  alt={displayName}
                  className="w-full h-full object-cover"
                />
              ) : (
                userInitials || 'DB'
              )}
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              title="Keluar"
              aria-label="Keluar"
              className="w-10 h-10 rounded-full text-white/80 hover:text-white hover:bg-white/15 flex items-center justify-center transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-stone-950/50 backdrop-blur-xs"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside className="relative w-72 max-w-[85vw] bg-[#7D574C] text-white flex flex-col z-10">
              <div className="p-4 border-b border-white/15 flex items-start justify-between gap-2">
                <div className="flex-1 space-y-1.5">
                  <div className="bg-white rounded-xl px-2.5 py-2 shadow-xs">
                    <DishubLogo className="w-full h-9 object-left" />
                  </div>
                  <div className="text-xs text-amber-200 truncate px-0.5">{roleSubtitle}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 text-white/80 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex-1 p-3 space-y-1">
                {visibleNavItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-xl whitespace-nowrap ${
                      activeTab === item.id
                        ? 'bg-white text-[#1C1917] shadow-xs'
                        : 'text-white/85 hover:bg-white/15'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                ))}
              </nav>
              {isActualAdmin && (
                <div className="px-4 py-3 border-t border-white/15 space-y-1.5">
                  <label
                    htmlFor="mobile-preview-select"
                    className="block text-[11px] font-medium text-white/75"
                  >
                    Pratinjau Tampilan Pengguna
                  </label>
                  <select
                    id="mobile-preview-select"
                    value={adminPreviewMode}
                    onChange={(e) => {
                      const next = e.target.value as AdminPreviewMode;
                      setAdminPreviewMode(next);
                      setMobileMenuOpen(false);
                      if (next === 'petugas_luar') {
                        setActiveTab('recap');
                      } else if (
                        next === 'petugas_lalin' &&
                        (activeTab === 'posko' || activeTab === 'users' || activeTab === 'passengers')
                      ) {
                        setActiveTab('overview');
                      } else if (
                        next === 'petugas_penumpang' &&
                        (activeTab === 'posko' || activeTab === 'users')
                      ) {
                        setActiveTab('overview');
                      }
                    }}
                    className="w-full px-2.5 py-1.5 text-xs bg-white/15 text-white border border-white/25 rounded-lg"
                  >
                    <option value="auto" className="text-stone-900">Admin (Penuh)</option>
                    <option value="petugas_lalin" className="text-stone-900">Petugas: Pengatur Lalin</option>
                    <option value="petugas_penumpang" className="text-stone-900">Petugas: Data Penumpang</option>
                    <option value="petugas_luar" className="text-stone-900">Petugas Luar Dishub (Terbatas)</option>
                  </select>
                </div>
              )}
              <div className="p-4 border-t border-white/15 flex items-center gap-2">
                <ThemeToggleButton variant="compact" />
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-white bg-white/15 rounded-xl cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Keluar
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* Main Frosted Workspace Shell */}
        <div className="flex-1 flex flex-col min-w-0 bg-white/80 dark:bg-[#18181D]/90 backdrop-blur-md border border-[#EADFD7] dark:border-slate-800 rounded-3xl shadow-xs overflow-hidden">
          {/* Top Greeting Header */}
          <header className="px-5 sm:px-7 pt-5 pb-4 flex flex-wrap items-center justify-between gap-4 border-b border-[#EADFD7] dark:border-slate-800">
            <div className="flex items-center gap-3.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Buka menu navigasi"
                className="lg:hidden p-2 -ml-1 text-[#2B1D18] dark:text-slate-100 hover:bg-white dark:hover:bg-slate-800 rounded-xl"
              >
                <Menu className="w-5 h-5" />
              </button>

              <div className="hidden sm:block shrink-0">
                <DishubLogo className="h-9 w-auto" />
              </div>

              <div className="min-w-0">
                <h1 className="text-xl sm:text-[26px] font-extrabold text-[#2B1D18] dark:text-slate-100 tracking-tight truncate flex items-baseline gap-2">
                  <span>{greetingText},</span>
                  <span className="font-bebas text-[24px] sm:text-[30px] font-normal tracking-wide text-[#C23B26] dark:text-[#FF785E]">
                    {shortGreetingName}
                  </span>
                </h1>
                <div className="text-xs text-stone-600 dark:text-slate-400 flex flex-wrap items-center gap-1.5 truncate">
                  <span>
                    {dayNameStr}, {dayNumberStr} {monthYearStr}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-stone-700 dark:text-slate-200">{activeTabLabel}</span>
                  {activeOperation && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{activeOperation.name}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <ThemeToggleButton variant="compact" />
              {!isExternalOfficer && (
                <button
                  type="button"
                  onClick={handleToggleSfxMute}
                  title={
                    sfxMuted
                      ? 'Suara Notifikasi Laporan Pos Dimatikan (Klik untuk aktifkan)'
                      : 'Suara Notifikasi Laporan Pos Aktif (Klik untuk bisukan)'
                  }
                  aria-label={sfxMuted ? 'Aktifkan suara notifikasi pos' : 'Bisukan suara notifikasi pos'}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 shadow-2xs cursor-pointer ${
                    sfxMuted
                      ? 'bg-stone-100 dark:bg-slate-800 text-stone-500 dark:text-slate-400 border-stone-200 dark:border-slate-700'
                      : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                  }`}
                >
                  {sfxMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  <span className="hidden xl:inline">{sfxMuted ? 'SFX Bisukan' : 'SFX Pos Aktif'}</span>
                </button>
              )}
              <BantenRadioTriggerButton variant="desktop" />
              <PWAInstallButton compact />
              {!isExternalOfficer && (
                <button
                  type="button"
                  onClick={() => setActiveTab('overview')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#E55039] hover:bg-[#D1412A] rounded-xl transition-colors whitespace-nowrap shrink-0 shadow-2xs cursor-pointer"
                >
                  <LayoutDashboard className="w-3.5 h-3.5" />
                  Dashboard Maps
                </button>
              )}

              {operations.length > 0 && (
                <select
                  aria-label="Pilih Operasi Aktif"
                  value={selectedOperationId}
                  onChange={(e) => setSelectedOperationId(e.target.value)}
                  className="hidden md:block max-w-[180px] px-3 py-2 text-xs font-medium bg-white/90 dark:bg-[#24242C] border border-stone-200 dark:border-slate-700 rounded-xl text-stone-800 dark:text-slate-100 shadow-2xs"
                >
                  {operations.map((op) => (
                    <option key={op.id} value={op.id}>
                      {op.name}
                    </option>
                  ))}
                </select>
              )}

              {canInputPassengerData && (
                <button
                  type="button"
                  disabled={!activeOperation}
                  onClick={() => setPassengerModalState({open: true, editing: null})}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-stone-800 dark:text-slate-100 bg-white/90 dark:bg-[#24242C] hover:bg-white dark:hover:bg-slate-800 border border-stone-200/90 dark:border-slate-700 disabled:opacity-50 rounded-xl transition-colors whitespace-nowrap shrink-0 shadow-2xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-[#E55039]" />
                  Data Penumpang
                </button>
              )}

              {canAttend && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setCheckInMode('attendance');
                      setCheckInOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-stone-800 dark:text-slate-100 bg-white/90 dark:bg-[#24242C] hover:bg-white dark:hover:bg-slate-800 border border-stone-200/90 dark:border-slate-700 rounded-xl transition-colors whitespace-nowrap shrink-0 shadow-2xs cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5 text-[#E55039]" />
                    Absensi Geotag
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCheckInMode('activity_report');
                      setCheckInOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#C23B26] hover:bg-[#A9311E] rounded-xl transition-colors whitespace-nowrap shrink-0 shadow-2xs cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    Foto Kegiatan
                  </button>
                </>
              )}

              {effectiveIsAdmin && (
                <button
                  type="button"
                  onClick={() => setLeadershipReportOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#2B1D18] dark:bg-slate-800 hover:bg-stone-800 dark:hover:bg-slate-700 border border-transparent dark:border-slate-700 rounded-xl transition-colors whitespace-nowrap shrink-0 shadow-xs cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-amber-300" />
                  Laporan Pimpinan
                </button>
              )}

              {effectiveIsAdmin && activeOperation && (
                <button
                  type="button"
                  onClick={() => {
                    setPickedCoords(null);
                    setPoskoModalState({
                      open: true,
                      mode: 'posko',
                      editing: null,
                      editingOperation: null,
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1C1917] dark:bg-sky-700 hover:bg-stone-800 dark:hover:bg-sky-600 rounded-xl transition-colors whitespace-nowrap shrink-0 shadow-xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Pos &amp; Simpul Baru
                </button>
              )}

              <PrayerScheduleWidget
                variant="header-pill"
                schedule={prayerSchedule}
                poskos={activePoskos}
                assignedPosko={assignedPrayerPosko}
                locationPref={prayerLocationPref}
                onChangeLocationPref={handleChangePrayerLocationPref}
                gpsLoading={prayerGpsLoading}
                gpsAvailable={Boolean(prayerGpsCoords)}
                onRequestGpsLocation={requestPrayerGpsLocation}
                prayerNotifEnabled={prayerNotifEnabled}
                onTogglePrayerNotif={handleTogglePrayerNotif}
                browserNotifPerm={browserNotifPerm}
                onRequestBrowserNotif={handleRequestBrowserNotif}
                onTestPrayerAlert={handleTestPrayerAlert}
                onFocusLocationOnMap={
                  isExternalOfficer
                    ? undefined
                    : (lat, lng, label) => focusMapPoint(lat, lng, label)
                }
              />
            </div>
          </header>
          <BantenRadioMiniStrip />
          {!isExternalOfficer && (
            <RunningHighlightTicker
              compact
              poskos={activePoskos}
              poskoChats={activePoskoChats}
              bantenTraffic={bantenTraffic}
              tomTomIncidents={tomTomIncidents}
              broadcasts={relevantBroadcasts}
              unreadBroadcastIds={unreadBroadcastIdSet}
              prayerSchedule={prayerSchedule}
              activePrayerBanner={activePrayerBanner}
              onDismissPrayerBanner={() => setActivePrayerBanner(null)}
              onFocusMap={(target) => focusMapPoint(target.lat, target.lng, target.label)}
              onSelectBroadcast={(b) => {
                if (unreadBroadcastIdSet.has(b.id)) {
                  void handleMarkBroadcastRead(b.id);
                }
                showToast(`[${b.priority}] ${b.title}: ${b.message}`);
              }}
            />
          )}

          {/* Toast Notification */}
          {toastMessage && (
            <div className="mx-4 sm:mx-6 mt-4 px-4 py-2.5 bg-slate-900 dark:bg-slate-800 text-white border border-transparent dark:border-slate-700 text-xs sm:text-sm rounded-lg flex items-center justify-between gap-3">
              <span>{toastMessage}</span>
              <button
                type="button"
                onClick={() => setToastMessage(null)}
                className="text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Inline Delete Confirmation */}
          {confirmDelete && (
            <div className="mx-4 sm:mx-6 mt-4 p-4 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 rounded-xl flex flex-wrap items-center justify-between gap-3">
              <div className="text-sm text-red-900 dark:text-red-100">
                {confirmDelete.kind === 'attendance'
                  ? `Hapus catatan absensi atas nama ${confirmDelete.item.officerName}?`
                  : confirmDelete.kind === 'passengerLog'
                    ? `Hapus laporan penumpang ${confirmDelete.item.hubName} (${confirmDelete.item.logDate})?`
                    : confirmDelete.kind === 'operation'
                      ? `Hapus kegiatan "${confirmDelete.item.name}" beserta seluruh Posko dan penugasannya?`
                      : confirmDelete.kind === 'user'
                        ? `Hapus akun petugas "${confirmDelete.item.displayName}" dari daftar pengguna?`
                        : `Hapus Pos Pam ${confirmDelete.item.code} — ${confirmDelete.item.name}?`}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(null)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#24242C] border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmedDelete}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-lg cursor-pointer"
                >
                  Ya, Hapus
                </button>
              </div>
            </div>
          )}

          {/* Main Content Viewport */}
          <main className="flex-1 p-4 sm:p-6 lg:p-7 space-y-6 w-full">
            {isUserDisabled && (
              <section className="bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 rounded-2xl p-4 flex items-start gap-3 text-sm text-red-950 dark:text-red-100">
                <Ban className="w-5 h-5 text-red-700 dark:text-red-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">
                    Akun Petugas Dinonaktifkan oleh Koordinator Admin
                  </div>
                  <p className="text-xs text-red-800 dark:text-red-200 mt-0.5 leading-relaxed">
                    Akses pengisian absensi geotag dan data lapangan Anda saat ini ditangguhkan.
                    Hubungi Posko Induk Dishub Provinsi Banten untuk mengaktifkan kembali akun Anda.
                  </p>
                </div>
              </section>
            )}

            {!isUserDisabled && !effectiveIsAdmin && effectiveDutyCategory === 'Menunggu Penetapan' && (
              <section className="bg-amber-50/90 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 rounded-2xl p-4 flex items-start gap-3 text-sm text-amber-950 dark:text-amber-100">
                <Clock className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">
                    Akun Baru Menunggu Penetapan Jenis Pengguna oleh Admin
                  </div>
                  <p className="text-xs text-amber-800 dark:text-amber-200 mt-0.5 leading-relaxed">
                    Akun Anda sudah terdaftar di sistem Dishub Provinsi Banten. Admin Posko akan
                    menetapkan tugas Anda sebagai Petugas Pengatur Lalu Lintas atau Petugas Data
                    Penumpang Harian. Sementara menunggu, Anda dapat melihat peta titik Posko dan
                    melengkapi profil Anda.
                  </p>
                </div>
              </section>
            )}

            {!isExternalOfficer && unreadRelevantBroadcasts.length > 0 && activeTab !== 'recap' && (
              <section className="bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <Bell className="w-5 h-5 text-[#C23B26] dark:text-[#FF785E] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-red-950 dark:text-red-100 truncate">
                      [{unreadRelevantBroadcasts[0].priority}] {unreadRelevantBroadcasts[0].title}
                    </div>
                    <p className="text-xs text-red-900 dark:text-red-200 line-clamp-2">
                      {unreadRelevantBroadcasts[0].message}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleMarkBroadcastRead(unreadRelevantBroadcasts[0].id)}
                    className="px-3 py-1.5 text-xs font-bold text-white bg-[#C23B26] hover:bg-[#A9311E] rounded-lg cursor-pointer"
                  >
                    Tandai Dibaca ({unreadRelevantBroadcasts.length})
                  </button>
                </div>
              </section>
            )}

            {!dataLoading && operations.length === 0 && (
              <section className="bg-white/90 dark:bg-[#1E1E24] border border-white dark:border-slate-800 rounded-3xl p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="text-base font-semibold text-[#1C1917] dark:text-slate-100">
                    Mulai Pengaturan Pos Pam Dishub Provinsi Banten
                  </h2>
                  <p className="text-sm text-stone-600 dark:text-slate-400 max-w-2xl">
                    {effectiveIsAdmin
                      ? 'Belum ada kegiatan dan titik Pos Pam yang terdaftar. Buat Pos Pam awal (radius 100m) beserta petugasnya, atau tambahkan kegiatan manual.'
                      : 'Menunggu Admin Posko Dishub Banten menambahkan kegiatan dan titik lokasi Pos Pam aktif.'}
                  </p>
                </div>
                {effectiveIsAdmin && (
                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      disabled={importingPresets}
                      onClick={() => void handleQuickInitialize()}
                      className="px-4 py-2.5 text-sm font-semibold text-white bg-[#E55039] hover:bg-[#D1412A] disabled:opacity-50 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {importingPresets ? 'Memasukkan 33 Data Pos...' : 'Muat 33 Data Pos Banten'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPoskoModalState({
                          open: true,
                          mode: 'operation',
                          editing: null,
                          editingOperation: null,
                        })
                      }
                      className="px-4 py-2.5 text-sm font-medium text-stone-700 dark:text-slate-200 bg-white dark:bg-[#24242C] hover:bg-stone-50 dark:hover:bg-slate-800 border border-stone-300 dark:border-slate-700 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Tambah Kegiatan Manual
                    </button>
                  </div>
                )}
              </section>
            )}

            {/* TAB NATARU: READ-ONLY DASHBOARD DATA PENUMPANG DAN JALUR LINTAS TOL NATARU 2026 */}
            {activeTab === 'nataru' && (
              <NataruComparisonTab
                poskos={poskos}
                passengerLogs={passengerLogs}
                operations={operations}
                selectedOperationId={selectedOperationId}
                onFocusMapPosko={isExternalOfficer ? undefined : focusMapPoint}
              />
            )}

            {/* TAB 2: DEDICATED PASSENGER DATA VIEW (Admin & Petugas Data Penumpang / Petugas Luar) */}
            {activeTab === 'passengers' && canViewPassengerData && (
              <PassengerPanel
                logs={activePassengerLogs}
                operationName={activeOperation?.name || 'dishub-banten'}
                operation={activeOperation}
                poskos={activePoskos}
                currentUserUid={user.uid}
                isAdmin={effectiveIsAdmin}
                canInput={canInputPassengerData}
                isLoading={dataLoading}
                onAddLog={() => setPassengerModalState({open: true, editing: null})}
                onEditLog={(log) => setPassengerModalState({open: true, editing: log})}
                onDeleteLog={(log) => setConfirmDelete({kind: 'passengerLog', item: log})}
                onOpenLeadershipReport={
                  effectiveIsAdmin ? () => setLeadershipReportOpen(true) : undefined
                }
              />
            )}

            {/* TAB 3: REAL-TIME ATTENDANCE RECAP & GEOTAG 100M */}
            {activeTab === 'recap' && canAttend && (
              <div className="space-y-6">
                {!isExternalOfficer && (
                  <AdminBroadcastSection
                    broadcasts={broadcasts}
                    readReceiptsByBroadcast={readReceiptsByBroadcast}
                    currentUserUid={user.uid}
                    isAdmin={effectiveIsAdmin}
                    effectiveDutyCategory={effectiveDutyCategory}
                    onSendBroadcast={handleSendBroadcast}
                    onDeleteBroadcast={handleDeleteBroadcast}
                    onMarkAsRead={handleMarkBroadcastRead}
                  />
                )}

                <RecapPanel
                  poskos={activePoskos}
                  attendances={activeAttendances}
                  operationName={activeOperation?.name || 'dishub-banten'}
                  shiftOptions={shiftOptions}
                  isAdmin={effectiveIsAdmin}
                  isLoading={dataLoading}
                  onFocusMap={isExternalOfficer ? undefined : focusMapPoint}
                  onUpdateStatus={handleUpdateAttendanceStatus}
                  onRefreshGps={handleRefreshOfficerGps}
                  onDeleteAttendance={(item) => setConfirmDelete({kind: 'attendance', item})}
                  onOpenCheckIn={() => {
                    setCheckInMode('attendance');
                    setCheckInOpen(true);
                  }}
                  onOpenActivityPhoto={() => {
                    setCheckInMode('activity_report');
                    setCheckInOpen(true);
                  }}
                  updatingId={updatingAttendanceId}
                  driveFiles={driveFiles}
                  uploadingDriveId={uploadingDriveAttId}
                  onUploadToDrive={effectiveIsAdmin ? handleUploadAttendanceToDrive : undefined}
                  driveSection={adminSyncCardElement}
                  onVerifyAttendance={effectiveIsAdmin ? handleVerifyAttendance : undefined}
                  onOpenLeadershipReport={
                    effectiveIsAdmin ? () => setLeadershipReportOpen(true) : undefined
                  }
                />
              </div>
            )}

            {/* TAB 4: ADMIN POS PAM & OFFICER MANAGEMENT */}
            {activeTab === 'posko' && effectiveIsAdmin && (
              <div className="space-y-6">
                <section className="bg-white dark:bg-[#1E1E24] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      Pengaturan Pos Pam &amp; Titik Simpul (Terminal, Bandara, Pelabuhan, Toll)
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Admin dapat menambahkan Pos Pam (Pengatur Lalu Lintas) maupun Terminal,
                      Bandara, Pelabuhan, dan Toll untuk Petugas Pengisian Data. Warna nama biru
                      menandakan sudah hadir dan abu-abu jika belum hadir.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        setPoskoModalState({
                          open: true,
                          mode: 'operation',
                          editing: null,
                          editingOperation: null,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#24242C] hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Tambah Kegiatan Hari Besar
                    </button>
                    <button
                      type="button"
                      disabled={importingPresets}
                      onClick={() => void handleImportBantenPoskoPresets()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#C23B26] hover:bg-[#A9311E] disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <MapPin className="w-4 h-4" />
                      {importingPresets
                        ? 'Memasukkan 33 Pos...'
                        : 'Muat 33 Data Pos Banten'}
                    </button>
                    <button
                      type="button"
                      disabled={!activeOperation}
                      onClick={() => {
                        setPickedCoords(null);
                        setPoskoModalState({
                          open: true,
                          mode: 'posko',
                          editing: null,
                          editingOperation: null,
                        });
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 dark:bg-sky-700 hover:bg-slate-800 dark:hover:bg-sky-600 disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Tambah Pos / Simpul Baru
                    </button>
                  </div>
                </section>

                <ShiftScheduleEditor
                  shiftConfig={shiftConfig}
                  onSave={handleSaveShiftConfig}
                />

                {adminSyncCardElement}

                {operations.length > 0 && (
                  <section className="bg-white dark:bg-[#1E1E24] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Daftar Kegiatan Hari Besar ({operations.length})
                      </h3>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        Klik kegiatan untuk memilih · Ubah tanggal/status, Duplikasi, atau Hapus
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {operations.map((op) => {
                        const isSel = op.id === activeOperation?.id;
                        const statusLabel =
                          op.status === 'active'
                            ? 'Aktif'
                            : op.status === 'planned'
                              ? 'Terjadwal'
                              : op.status === 'archived'
                                ? 'Diarsipkan'
                                : 'Selesai';
                        const statusBadge =
                          op.status === 'active'
                            ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300'
                            : op.status === 'archived'
                              ? 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                              : 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300';
                        return (
                          <div
                            key={op.id}
                            className={`p-3.5 rounded-xl border transition-colors flex flex-col justify-between gap-3 ${
                              isSel
                                ? 'bg-slate-50 dark:bg-[#24242C] border-slate-900 dark:border-sky-500 ring-1 ring-slate-900/15 dark:ring-sky-500/30'
                                : 'bg-white dark:bg-[#1E1E24] border-slate-200 dark:border-slate-800'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedOperationId(op.id)}
                                className="text-left min-w-0 flex-1 cursor-pointer"
                              >
                                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                                  {op.name}
                                </div>
                                <div className="text-xs text-slate-500 dark:text-slate-400">
                                  {op.holidayType} · {op.startDate} s/d {op.endDate}
                                </div>
                              </button>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${statusBadge}`}
                              >
                                {statusLabel}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                              {!isSel && (
                                <button
                                  type="button"
                                  onClick={() => setSelectedOperationId(op.id)}
                                  className="px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md cursor-pointer"
                                >
                                  Pilih Aktif
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  setPoskoModalState({
                                    open: true,
                                    mode: 'operation',
                                    editing: null,
                                    editingOperation: op,
                                  })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                Ubah / Status
                              </button>
                              <button
                                type="button"
                                disabled={duplicatingOpId === op.id}
                                onClick={() => void handleDuplicateOperation(op)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/70 border border-sky-200 dark:border-sky-800 rounded-md cursor-pointer disabled:opacity-50"
                              >
                                <Copy className="w-3.5 h-3.5" />
                                {duplicatingOpId === op.id ? 'Menyalin...' : 'Duplikasi'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDelete({kind: 'operation', item: op})}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/60 border border-red-200 dark:border-red-800 rounded-md cursor-pointer ml-auto"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Hapus
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}

                <section className="bg-white dark:bg-[#1E1E24] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  {activePoskos.length === 0 ? (
                    <div className="p-10 text-center space-y-2">
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                        Belum ada Pos Pam terdaftar untuk kegiatan ini
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Tambahkan Pos Pam baru, titik lokasinya di peta, dan daftar petugas yang
                        bertugas.
                      </p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#16161B] text-xs font-semibold text-slate-600 dark:text-slate-400">
                            <th className="py-2.5 px-4">Kode & Nama Pos Pam</th>
                            <th className="py-2.5 px-3">Ruas / Simpul</th>
                            <th className="py-2.5 px-3">Koordinator</th>
                            <th className="py-2.5 px-3">Petugas Ditugaskan</th>
                            <th className="py-2.5 px-3">Koordinat</th>
                            <th className="py-2.5 px-4 text-right">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                          {activePoskos.map((p) => {
                            const assigned = assignmentsByPosko.get(p.id) || [];
                            const isPosPresent = hasPoskoAttendanceToday(p.id, activeAttendances);
                            return (
                              <tr key={p.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                                <td className="py-3 px-4">
                                  <div
                                    className={`font-semibold ${
                                      isPosPresent
                                        ? 'text-blue-700 dark:text-blue-400'
                                        : 'text-slate-600 dark:text-slate-300'
                                    }`}
                                  >
                                    {p.code} — {p.name}
                                  </div>
                                  <div className="text-xs text-slate-500 dark:text-slate-400">
                                    {p.type} · Radius {p.radiusMeters}m ·{' '}
                                    <span
                                      className={
                                        isPosPresent
                                          ? 'font-semibold text-blue-700 dark:text-blue-400'
                                          : 'text-slate-400 dark:text-slate-500'
                                      }
                                    >
                                      {isPosPresent ? 'Sudah Hadir' : 'Belum Hadir'}
                                    </span>
                                  </div>
                                </td>
                                <td className="py-3 px-3 text-slate-700 dark:text-slate-300">{p.corridor}</td>
                                <td className="py-3 px-3 text-slate-700 dark:text-slate-300">{p.commanderName}</td>
                                <td className="py-3 px-3">
                                  {assigned.length === 0 ? (
                                    <span className="text-xs text-slate-400 dark:text-slate-500">Belum diisi</span>
                                  ) : (
                                    <div className="space-y-0.5 text-xs">
                                      {assigned.map((a) => {
                                        const isOfficerPresent = Boolean(
                                          getOfficerAttendanceToday(
                                            p.id,
                                            a.officerName,
                                            activeAttendances
                                          )
                                        );
                                        return (
                                          <div
                                            key={a.id}
                                            className={
                                              isOfficerPresent
                                                ? 'text-blue-700 dark:text-blue-400 font-semibold'
                                                : 'text-slate-500 dark:text-slate-400'
                                            }
                                          >
                                            {a.officerName}{' '}
                                            <span
                                              className={
                                                isOfficerPresent
                                                  ? 'text-blue-600 dark:text-blue-300 font-normal'
                                                  : 'text-slate-400 dark:text-slate-500'
                                              }
                                            >
                                              (
                                              {a.officerRole === 'Pendataan Penumpang'
                                                ? 'Pengisian Data'
                                                : a.officerRole}
                                              {' · '}
                                              {isOfficerPresent ? 'Hadir' : 'Belum Hadir'})
                                            </span>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}
                                </td>
                                <td className="py-3 px-3 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-400">
                                  {p.lat.toFixed(6)}, {p.lng.toFixed(6)}
                                </td>
                                <td className="py-3 px-4 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => focusMapPoint(p.lat, p.lng, p.name)}
                                      className="px-2.5 py-1 text-xs font-medium text-sky-700 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/60 rounded-md cursor-pointer"
                                    >
                                      Peta
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setPickedCoords(null);
                                        setPoskoModalState({
                                          open: true,
                                          mode: 'posko',
                                          editing: p,
                                          editingOperation: null,
                                        });
                                      }}
                                      className="px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md cursor-pointer"
                                    >
                                      Ubah &amp; Petugas
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void handleTogglePoskoActive(p)}
                                      className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                                        p.isActive
                                          ? 'text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/60'
                                          : 'text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/60'
                                      }`}
                                      title={p.isActive ? 'Nonaktifkan Posko' : 'Aktifkan Posko'}
                                    >
                                      <Power className="w-3.5 h-3.5" />
                                      {p.isActive ? 'Nonaktif' : 'Aktifkan'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDelete({kind: 'posko', item: p})}
                                      className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60 rounded-md cursor-pointer"
                                      title="Hapus Pos Pam"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* TAB 5: ADMIN USER MANAGEMENT (PENETAPAN USER BARU) */}
            {activeTab === 'users' && effectiveIsAdmin && (
              isBootstrappedAdmin ? (
                <UserManagementPanel
                  users={allUsers}
                  privateInfoByUid={userPrivateInfoByUid}
                  currentUserUid={user.uid}
                  isLoading={dataLoading}
                  onUpdateUserRole={handleUpdateUserRole}
                  onToggleDisable={handleToggleUserDisabled}
                  onResetUser={handleResetUser}
                  onDeleteUser={async (targetUser) => {
                    setConfirmDelete({kind: 'user', item: targetUser});
                  }}
                />
              ) : (
                <section className="bg-white dark:bg-[#1E1E24] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-1.5">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Manajemen Jenis Pengguna & User Baru
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Daftar seluruh pengguna baru dan penetapan peran akun dikelola oleh Admin Utama
                    ({BOOTSTRAPPED_ADMIN_EMAIL}).
                  </p>
                </section>
              )
            )}

            {/* TAB 6: OFFICER PROFILE & LOCAL GALLERY / ADMIN SYNC */}
            {activeTab === 'profile' && (
              <div className="max-w-5xl w-full space-y-6">
                <LocalActivityGalleryCard
                  photos={localGalleryPhotos}
                  isLoading={localGalleryLoading}
                  onDeletePhoto={handleDeleteLocalGalleryPhoto}
                />

                {adminSyncCardElement}

                <div className="bg-white dark:bg-[#1E1E24] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      Profil Pengguna Dinas Perhubungan Provinsi Banten
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {isActualAdmin
                        ? 'Kelola identitas koordinator dan jenis tugas Posko Dishub Banten.'
                        : 'Perbarui biodata petugas Anda. Jenis tugas ditetapkan oleh Admin Posko Dishub Banten.'}
                    </p>
                  </div>

                  <form onSubmit={handleSaveProfile} className="p-6 space-y-4">
                  <ProfilePhotoCaptureBox
                    photoDataUrl={profPhotoDataUrl}
                    onChangePhoto={setProfPhotoDataUrl}
                    compact
                  />

                  {!(isExternalOfficer || userBadge?.employmentType === 'eksternal') && (
                    <EmployeeDirectorySelect
                      variant="desktop"
                      selectedName={profName}
                      selectedNip={profNrp}
                      onSelectEmployee={(emp) => {
                        setProfName(emp.name);
                        setProfNrp(emp.nip);
                        showToast(
                          emp.nip
                            ? `Data pegawai "${emp.name}" diisi. Klik Simpan Profil untuk menyimpan.`
                            : `Nama pegawai "${emp.name}" diisi (NIP belum terdata). Klik Simpan Profil untuk menyimpan.`
                        );
                      }}
                    />
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor="prof-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Nama Lengkap
                      </label>
                      <input
                        id="prof-name"
                        type="text"
                        required
                        maxLength={FIELD_LIMITS.nameMax}
                        value={profName}
                        onChange={(e) => setProfName(e.target.value)}
                        className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="prof-duty" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Jenis Tugas Petugas
                      </label>
                      {isActualAdmin ? (
                        <select
                          id="prof-duty"
                          value={profDutyCategory}
                          onChange={(e) => setProfDutyCategory(e.target.value as DutyCategory)}
                          className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg"
                        >
                          <option value="Koordinator Admin">Admin / Koordinator Posko</option>
                          <option value="Pengatur Lalu Lintas">Petugas Pengatur Lalu Lintas</option>
                          <option value="Pendataan Penumpang">
                            Petugas Data Penumpang (Stasiun/Terminal/Pelabuhan/Bandara)
                          </option>
                        </select>
                      ) : (
                        <>
                          <input
                            id="prof-duty"
                            type="text"
                            disabled
                            value={userBadge?.dutyCategory || 'Menunggu Penetapan'}
                            className="w-full px-3 py-2.5 text-sm bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium border border-slate-200 dark:border-slate-700 rounded-lg"
                          />
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Ditetapkan oleh Admin Posko Dishub Banten.
                          </p>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor="prof-pangkat" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Jabatan / Golongan
                      </label>
                      <input
                        id="prof-pangkat"
                        type="text"
                        maxLength={FIELD_LIMITS.pangkatMax}
                        value={profPangkat}
                        onChange={(e) => setProfPangkat(e.target.value)}
                        className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="prof-nrp" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        NIP / Nomor Pegawai
                      </label>
                      <input
                        id="prof-nrp"
                        type="text"
                        maxLength={FIELD_LIMITS.nrpMax}
                        value={profNrp}
                        onChange={(e) => setProfNrp(e.target.value)}
                        className="w-full px-3 py-2.5 text-sm font-mono bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="prof-kesatuan" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Bidang Dishub Banten
                      </label>
                      <select
                        id="prof-kesatuan"
                        value={profKesatuan}
                        onChange={(e) => setProfKesatuan(e.target.value as Kesatuan)}
                        className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg"
                      >
                        {KESATUAN_OPTIONS.map((k) => (
                          <option key={k} value={k}>
                            {k}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="space-y-1.5">
                      <label htmlFor="prof-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Email Akun (Privat)
                      </label>
                      <input
                        id="prof-email"
                        type="text"
                        disabled
                        value={user.email || ''}
                        className="w-full px-3 py-2.5 text-sm bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="prof-phone" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Nomor Telepon / HT (Privat)
                      </label>
                      <input
                        id="prof-phone"
                        type="text"
                        maxLength={FIELD_LIMITS.phoneMax}
                        value={userPhone}
                        onChange={(e) => setUserPhone(e.target.value)}
                        placeholder="08xxxxxxxxxx"
                        className="w-full px-3 py-2.5 text-sm font-mono bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg"
                      />
                    </div>
                  </div>

                  <div className="pt-3 flex items-center justify-between gap-3">
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Hak Akses Akun:{' '}
                      {isActualAdmin ? 'Admin Posko Dishub Banten' : 'User Biasa (Petugas)'}
                    </span>
                    <button
                      type="submit"
                      disabled={profSaving}
                      className="px-5 py-2 text-sm font-medium text-white bg-slate-900 dark:bg-sky-700 hover:bg-slate-800 dark:hover:bg-sky-600 disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {profSaving ? 'Menyimpan...' : 'Simpan Profil'}
                    </button>
                  </div>
                  </form>
                </div>
              </div>
            )}
          </main>

          <footer className="border-t border-[#EADFD7] dark:border-slate-800 bg-white/80 dark:bg-[#16161B]/90 px-6 py-3 text-xs text-[#6B574E] dark:text-slate-400 flex flex-wrap items-center justify-between gap-3">
            <span>
              {canViewPassengerData
                ? 'Dinas Perhubungan Provinsi Banten · Dasbor Titik Posko & Data Penumpang Harian'
                : 'Dinas Perhubungan Provinsi Banten · Peta Titik Posko & Absensi Geotag 100m'}
            </span>
            <div className="flex flex-wrap items-center gap-4">
              {canViewPassengerData && activePassengerLogs.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    exportPassengerLogsToCsv(
                      activePassengerLogs,
                      activeOperation?.name || 'dishub-banten'
                    )
                  }
                  className="inline-flex items-center gap-1.5 text-[#2B1D18] dark:text-slate-200 hover:text-[#C23B26] dark:hover:text-[#FF785E] font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Unduh Data Penumpang CSV
                </button>
              )}
              <span className="text-[11px] font-medium text-[#6B574E] dark:text-slate-400">
                © Copyright Diky Wirabuana
              </span>
            </div>
          </footer>
        </div>
      </div>
    </div>
      )}

      {/* Modals */}
      {useMobileApkShell ? (
        <ApkCameraGeotag
          isOpen={checkInOpen}
          onClose={() => setCheckInOpen(false)}
          poskos={activePoskos}
          assignments={activeAssignments}
          activeOperationId={activeOperation?.id || ''}
          activeOperationName={activeOperation?.name || 'Operasi Posko Dishub Banten'}
          shiftConfig={shiftConfig}
          currentUserUid={user.uid}
          isAdmin={effectiveIsAdmin}
          userBadge={userBadge}
          mode={checkInMode}
          onSubmit={handleCreateAttendance}
        />
      ) : (
        <CheckInModal
          isOpen={checkInOpen}
          onClose={() => setCheckInOpen(false)}
          poskos={activePoskos}
          activeOperationId={activeOperation?.id || ''}
          activeOperationName={activeOperation?.name || 'Operasi Posko Dishub Banten'}
          shiftOptions={shiftOptions}
          defaultShift={getCurrentShiftDefault(shiftConfig)}
          currentUserUid={user.uid}
          isAdmin={effectiveIsAdmin}
          userBadge={userBadge}
          mode={checkInMode}
          onSubmit={handleCreateAttendance}
        />
      )}

      <PassengerModal
        isOpen={passengerModalState.open}
        onClose={() => setPassengerModalState({open: false, editing: null})}
        activeOperationId={activeOperation?.id || ''}
        defaultReporterName={userBadge?.displayName || user.displayName || ''}
        registeredLocations={registeredHubLocations}
        shiftOptions={shiftOptions}
        defaultShift={getCurrentShiftDefault(shiftConfig)}
        editingLog={passengerModalState.editing}
        onSave={handleSavePassengerLog}
      />

      <PoskoModal
        isOpen={poskoModalState.open}
        mode={poskoModalState.mode}
        onClose={() =>
          setPoskoModalState((prev) => ({...prev, open: false, editingOperation: null}))
        }
        activeOperationId={activeOperation?.id || ''}
        editingOperation={poskoModalState.editingOperation}
        editingPosko={poskoModalState.editing}
        existingAssignments={
          poskoModalState.editing
            ? assignmentsByPosko.get(poskoModalState.editing.id) || []
            : []
        }
        pickedMapCoords={pickedCoords}
        onRequestMapPick={() => {
          setPoskoModalState((prev) => ({...prev, open: false}));
          setMapPickForPosko(true);
          setActiveTab('overview');
          showToast('Klik di mana saja pada peta untuk menetapkan lokasi Pos Pam.');
        }}
        onSavePosko={handleSavePosko}
        onSaveOperation={handleSaveOperation}
        operations={operations}
        shiftOptions={shiftOptions}
        registeredUsers={allUsers}
      />

      <DailyLeadershipReportModal
        isOpen={leadershipReportOpen}
        onClose={() => setLeadershipReportOpen(false)}
        operation={activeOperation}
        poskos={activePoskos}
        assignments={activeAssignments}
        attendances={activeAttendances}
        passengerLogs={activePassengerLogs}
        bantenTraffic={bantenTraffic}
      />
      <OfflineIndicator />
    </>
  );
}
