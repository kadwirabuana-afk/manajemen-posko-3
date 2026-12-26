import React, {Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Capacitor} from '@capacitor/core';
import {
  AnimatedCard,
  AnimatedDropdownMenu,
  MagneticButton,
  ScrollWordRevealTitle,
} from './components/MotionEffects';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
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
  ClipboardList,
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
  MonitorPlay,
  Network,
  Plus,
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
  isFirestoreOfflineError,
  signInWithGoogleNative,
  signOutGoogleNative,
  subscribeDriveAccessToken,
  type FormattedAuthError,
} from './firebase';
import {
  ACTIVITY_TASK_ROLES,
  ADMIN_PREVIEW_OPTIONS,
  DEFAULT_KESATUAN,
  computeBkoEndOfDayDate,
  formatDutyCategoryLabel,
  getBkoScheduleStatus,
  getUserDutyRoles,
  hasAnyDutyRole,
  isBkoAccessExpired,
  isBkoDutyCategory,
  isDataChatDutyCategory,
  isDataProcessorDutyCategory,
  isLalinChatDutyCategory,
  isMobileUnrestrictedRole,
  isOperationalDutyCategory,
  isPassengerLocationType,
  isPosPjlType,
  normalizeDutyCategory,
  normalizeKesatuan,
  previewModeToDutyCategory,
  type AdminBroadcast,
  type AdminPreviewMode,
  type AsdpScheduleOverride,
  type Attendance,
  type AttendanceVerificationStatus,
  type BroadcastAudience,
  type BroadcastPriority,
  type BroadcastReadReceipt,
  type CanonicalDutyCategory,
  type ChatCategory,
  type CustomDishubEmployee,
  type DutyCategory,
  type DutyStatus,
  type EmploymentType,
  type Kesatuan,
  type OfficerTaskRole,
  type Operation,
  type OrgOfficial,
  type PassengerLog,
  type Posko,
  type PoskoAssignment,
  type PoskoChatMessage,
  type RailwayPointOverride,
  type SessionContact,
  type ShiftScheduleConfig,
  type UserBadge,
  type UserRole,
  KESATUAN_OPTIONS,
} from './types/posko';
import {
  DEFAULT_ATTENDANCE_RADIUS_METERS,
  FIELD_LIMITS,
  buildDateRangeList,
  calculateDistanceMeters,
  canAccessChatMessage,
  clampLat,
  clampLng,
  compressChatImageToDataUrl,
  exportPassengerLogsToCsv,
  formatEffectiveDatesSummary,
  generateSafeId,
  getAssignmentRoles,
  getCurrentShiftDefault,
  getFirstName,
  getOperationEffectiveDates,
  filterPoskosActiveForSptSchedule,
  getShiftOptionsFromConfig,
  getTodayDateString,
  normalizeEffectiveDatesList,
  getUserAssignedPassengerPoskos,
  getUserAssignedPoskos,
  isDataCollectionRole,
  isMatchingNormalizedOfficialId,
  isUserAssignedToPosko,
  matchOfficerActiveOperationTask,
  resolveChatMessageCategory,
  resolveChatPermissions,
  resolveOfficerAssignedPoskoAndShift,
  sanitizeText,
  validateAdminBroadcastPayload,
  validateMobileBantenLocation,
  validateOperationPayload,
  validateOrgOfficialPayload,
  validatePatrolLocation,
  validatePoskoChatPayload,
  type PoskoInlineUpdatePayload,
} from './lib/validation';
import {
  DEFAULT_DISHUB_OFFICIALS,
  DEFAULT_DISHUB_OFFICIAL_NIPS,
  mergeOrgOfficials,
} from './lib/dishubStructure';
import {verifyQuickVerificationCredentials} from './lib/quickAuth';
import {
  approveNipAccount,
  deleteNipAccount,
  fetchAdminNipAccounts,
  fetchNipSessionMe,
  logoutNipSession,
  rejectNipAccount,
  syncNipDirectoryToServer,
} from './lib/nipAuthClient';
import type {
  NipAccountProfile,
  NipDirectorySyncEntry,
  NipSessionState,
} from './types/nipAuth';
import {type BantenTrafficSnapshot, type TomTomTrafficIncident} from './lib/bantenTraffic';
import {type RailwayPointOverrideMap} from './lib/bantenRailway';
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
  type WajibPrayerId,
} from './lib/prayerSchedule';
import {
  BANTEN_POSKO_PENDING_COORDS,
  BANTEN_POSKO_PRESETS,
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
import {
  AdminBroadcastSection,
  doesAudienceMatchDutyCategory,
} from './components/AdminBroadcastSection';
import {ApkCameraGeotag} from './components/ApkCameraGeotag';
import {
  CheckInModal,
  type CheckInModalMode,
  type CheckInSubmission,
} from './components/CheckInModal';
import {GoogleDriveStorageCard} from './components/GoogleDriveStorageCard';
import {EmployeeDirectorySelect} from './components/EmployeeDirectorySelect';
import {LocalActivityGalleryCard} from './components/LocalActivityGalleryCard';
import {type PoskoChatSendInput} from './components/PoskoChatPopupPanel';
import {PoskoChatBoxWidget} from './components/PoskoChatBoxWidget';
import {PrayerScheduleWidget} from './components/PrayerScheduleWidget';
import {RunningHighlightTicker} from './components/RunningHighlightTicker';
import {
  PoskoModal,
  type OperationFormPayload,
  type PoskoAssignmentDraft,
  type PoskoFormPayload,
} from './components/PoskoModal';
import {PoskoInlineTableRow} from './components/PoskoInlineEditors';
import {PassengerModal, type PassengerLogFormPayload} from './components/PassengerModal';
import {type SmartImportInputMode} from './components/PassengerSmartImportSection';
import {PassengerPanel} from './components/PassengerPanel';
import {ShiftScheduleEditor} from './components/ShiftScheduleEditor';
import {type UserPrivateContactInfo} from './components/UserManagementPanel';
import {OrgStructurePanel, type SaveOrgOfficialInput} from './components/OrgStructurePanel';
import {
  buildCentralizedEmployeeMasters,
  updateEmployeeAndSyncEverywhere,
  type CreateFullActivityPayload,
  type UpdateEmployeeSyncInput,
} from './services/employeeSync';
import {PublicMapDashboard} from './components/PublicMapDashboard';
import {OfflineIndicator, PWAInstallButton} from './components/PWAInstallButton';

const MobileApkShell = lazy(() =>
  import('./components/MobileApkShell')
    .catch(() =>
      new Promise<typeof import('./components/MobileApkShell')>((resolve, reject) => {
        window.setTimeout(() => {
          import('./components/MobileApkShell').then(resolve, reject);
        }, 450);
      })
    )
    .then((m) => ({default: m.MobileApkShell})),
);
const RekapHarianPosPage = lazy(() =>
  import('./components/RekapHarianPosPage').then((m) => ({default: m.RekapHarianPosPage})),
);
const NataruComparisonTab = lazy(() =>
  import('./components/NataruComparisonTab').then((m) => ({default: m.NataruComparisonTab})),
);
const CreateActivityPage = lazy(() =>
  import('./components/CreateActivityPage').then((m) => ({default: m.CreateActivityPage})),
);
const SuratTugasModal = lazy(() =>
  import('./components/SuratTugasModal').then((m) => ({default: m.SuratTugasModal})),
);
const DailyLeadershipReportModal = lazy(() =>
  import('./components/DailyLeadershipReportModal').then((m) => ({
    default: m.DailyLeadershipReportModal,
  })),
);
const PoskoKoordinasiReportModal = lazy(() =>
  import('./components/PoskoKoordinasiReportModal').then((m) => ({
    default: m.PoskoKoordinasiReportModal,
  })),
);
const UserManagementPanel = lazy(() =>
  import('./components/UserManagementPanel').then((m) => ({default: m.UserManagementPanel})),
);
const RecapPanel = lazy(() =>
  import('./components/RecapPanel').then((m) => ({default: m.RecapPanel})),
);
import {BantenRadioProvider} from './components/BantenRadioContext';
import {
  BantenRadioDrawerModal,
  BantenRadioMiniStrip,
  BantenRadioTriggerButton,
} from './components/BantenRadioPlayer';
import {SimastenBkdLink} from './components/SimastenBkdLink';
import {ThemeToggleButton} from './components/ThemeContext';
import {
  DisabledAccountGate,
  ExpiredBkoGate,
  IdentityVerificationGate,
  PendingVerificationGate,
  ProfileAndPhotoSetupGate,
  ProfilePhotoCaptureBox,
} from './components/UserOnboardingGates';
import {
  RealtimeNotificationStack,
  type RealtimeAlertItem,
} from './components/RealtimeNotificationStack';
import {
  DISHUB_BANTEN_EMPLOYEES,
  isFullOfficialIdLength,
  matchDishubEmployeeByNip,
  normalizeOfficialIdDigits,
  normalizePersonNameBase,
} from './lib/employeeDirectory';
import {
  isPosReportSfxMuted,
  playPosReportNotificationSfx,
  playPrayerTimeNotificationSfx,
  playUrgentBroadcastSfx,
  registerGlobalAudioUnlock,
  setPosReportSfxMuted,
  stopPrayerAdzanSfx,
  unlockNotificationAudio,
} from './lib/notificationSfx';
import {isValidHhMm24, type AsdpScheduleOverrideMap} from './lib/bantenAsdp';
import type {SaveAsdpScheduleOverrideInput} from './components/AsdpMapVisuals';
import {subscribeBackgroundInterval} from './lib/backgroundTicker';
import {
  requestBackgroundSyncNow,
  showSwNotification,
  syncPrayerScheduleToSw,
} from './lib/swBackground';

type NavTab =
  | 'overview'
  | 'nataru'
  | 'rekap_pos'
  | 'passengers'
  | 'recap'
  | 'struktur'
  | 'posko'
  | 'users'
  | 'profile';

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
  // Google Maps Platform Quota Notice State
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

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
  const [directMessages, setDirectMessages] = useState<PoskoChatMessage[]>([]);
  const [sessionContacts, setSessionContacts] = useState<SessionContact[]>([]);
  const [desktopChatOpen, setDesktopChatOpen] = useState(false);
  const [passengerLogs, setPassengerLogs] = useState<PassengerLog[]>([]);
  const [attendances, setAttendances] = useState<Attendance[]>([]);
  const [allUsers, setAllUsers] = useState<UserBadge[]>([]);
  const [customEmployees, setCustomEmployees] = useState<CustomDishubEmployee[]>([]);
  const [firestoreOrgOfficials, setFirestoreOrgOfficials] = useState<OrgOfficial[]>([]);
  const [orgOfficialPrivateNips, setOrgOfficialPrivateNips] = useState<Record<string, string>>({});
  const [orgSaving, setOrgSaving] = useState(false);
  const [userPrivateInfoByUid, setUserPrivateInfoByUid] = useState<
    Record<string, UserPrivateContactInfo>
  >({});
  const [broadcasts, setBroadcasts] = useState<AdminBroadcast[]>([]);
  const [readReceiptsByBroadcast, setReadReceiptsByBroadcast] = useState<
    Record<string, BroadcastReadReceipt[]>
  >({});
  const [shiftConfig, setShiftConfig] = useState<ShiftScheduleConfig | null>(null);
  const [railwayPointOverridesList, setRailwayPointOverridesList] = useState<
    RailwayPointOverride[]
  >([]);
  const railwayPointOverrides = useMemo<RailwayPointOverrideMap>(() => {
    const map: RailwayPointOverrideMap = {};
    for (const item of railwayPointOverridesList) {
      if (
        item &&
        item.isActive !== false &&
        Number.isFinite(item.lat) &&
        Number.isFinite(item.lng) &&
        Math.abs(item.lat) <= 90 &&
        Math.abs(item.lng) <= 180
      ) {
        map[item.id] = {lat: item.lat, lng: item.lng};
      }
    }
    return map;
  }, [railwayPointOverridesList]);
  const [asdpScheduleOverridesList, setAsdpScheduleOverridesList] = useState<
    AsdpScheduleOverride[]
  >([]);
  const asdpScheduleOverrides = useMemo<AsdpScheduleOverrideMap>(() => {
    const map: AsdpScheduleOverrideMap = {};
    for (const item of asdpScheduleOverridesList) {
      if (item && item.isActive !== false && item.id) {
        map[item.id] = item;
      }
    }
    return map;
  }, [asdpScheduleOverridesList]);
  const [dataLoading, setDataLoading] = useState(true);

  // Active Navigation & Selection
  const [videoWallHashActive, setVideoWallHashActive] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.location.hash === '#video-wall' || window.location.hash === '#video-wall-resmi'
      : false
  );
  const [videoWallMode, setVideoWallMode] = useState<'summary' | 'official'>(() =>
    typeof window !== 'undefined' && window.location.hash === '#video-wall-resmi'
      ? 'official'
      : 'summary'
  );
  const [activeTab, setActiveTab] = useState<NavTab>(() =>
    typeof window !== 'undefined' &&
    (window.location.hash === '#video-wall' || window.location.hash === '#video-wall-resmi')
      ? 'rekap_pos'
      : 'overview'
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncHash = () => {
      const h = window.location.hash;
      const isHash = h === '#video-wall' || h === '#video-wall-resmi';
      setVideoWallHashActive(isHash);
      if (isHash) {
        setVideoWallMode(h === '#video-wall-resmi' ? 'official' : 'summary');
        setActiveTab('rekap_pos');
      }
    };
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, []);
  const handleOpenVideoWall = useCallback(() => {
    setVideoWallMode('summary');
    setVideoWallHashActive(true);
    setActiveTab('rekap_pos');
    if (typeof window !== 'undefined' && window.location.hash !== '#video-wall') {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}#video-wall`
      );
    }
  }, []);
  const handleExitVideoWall = useCallback(() => {
    setVideoWallHashActive(false);
    if (
      typeof window !== 'undefined' &&
      (window.location.hash === '#video-wall' || window.location.hash === '#video-wall-resmi')
    ) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    }
  }, []);
  const prevSelfDutyRef = useRef<DutyCategory | null>(null);
  const matchContextRef = useRef<{
    poskos: Posko[];
    assignments: PoskoAssignment[];
    customEmployees: CustomDishubEmployee[];
    orgOfficials: OrgOfficial[];
  }>({poskos: [], assignments: [], customEmployees: [], orgOfficials: []});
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
    initialSmartMode?: SmartImportInputMode | null;
  }>({open: false, editing: null, initialSmartMode: null});
  const [poskoModalState, setPoskoModalState] = useState<{
    open: boolean;
    mode: 'posko' | 'operation';
    editing: Posko | null;
    editingOperation: Operation | null;
  }>({open: false, mode: 'posko', editing: null, editingOperation: null});
  const [leadershipReportOpen, setLeadershipReportOpen] = useState(false);
  const [koordinasiReportOpen, setKoordinasiReportOpen] = useState(false);
  const [suratTugasOpen, setSuratTugasOpen] = useState(false);
  const [createActivityPageOpen, setCreateActivityPageOpen] = useState(false);
  const [quickVerificationActive, setQuickVerificationActive] = useState(false);
  const [pendingQuickIdentity, setPendingQuickIdentity] = useState<{
    displayName: string;
    nrp: string;
  } | null>(null);
  // Strictly in-memory NIP + password session token (never stored in localStorage/sessionStorage).
  const [nipSession, setNipSession] = useState<NipSessionState | null>(null);
  const [nipAccounts, setNipAccounts] = useState<NipAccountProfile[]>([]);
  const [nipAccountsLoading, setNipAccountsLoading] = useState(false);
  const fetchedPrivateInfoUidsRef = useRef<Set<string>>(new Set());
  const lastNipSyncSigRef = useRef<string>('');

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
  const sfxMutedRef = useRef(sfxMuted);
  sfxMutedRef.current = sfxMuted;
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
  const dmChatsInitializedRef = useRef(false);
  const seenDmChatIdsRef = useRef<Set<string>>(new Set());
  const sessionContactSyncSignatureRef = useRef<string>('');
  const passengerAlertsInitRef = useRef(false);
  const seenPassengerAlertIdsRef = useRef<Set<string>>(new Set());
  const attendanceAlertsInitRef = useRef(false);
  const seenAttendanceStatusRef = useRef<Map<string, DutyStatus>>(new Map());
  const broadcastAlertsInitRef = useRef(false);
  const seenBroadcastAlertIdsRef = useRef<Set<string>>(new Set());
  const poskosRef = useRef<Posko[]>([]);
  const activeRolesRef = useRef<CanonicalDutyCategory[]>([]);
  const effectiveIsAdminRef = useRef(false);
  const isExternalOfficerRef = useRef(false);
  const isPendingOrDisabledRef = useRef(true);
  const [activeRoleFilter, setActiveRoleFilter] = useState<'ALL' | CanonicalDutyCategory>('ALL');
  const [realtimeAlerts, setRealtimeAlerts] = useState<RealtimeAlertItem[]>([]);

  const pushRealtimeAlert = useCallback((alert: RealtimeAlertItem) => {
    setRealtimeAlerts((prev) => [alert, ...prev.filter((a) => a.id !== alert.id)].slice(0, 6));
  }, []);

  useEffect(() => registerGlobalAudioUnlock(), []);

  // Profile Form State
  const [profName, setProfName] = useState('');
  const [profPangkat, setProfPangkat] = useState('');
  const [profNrp, setProfNrp] = useState('');
  const [profKesatuan, setProfKesatuan] = useState<Kesatuan>(DEFAULT_KESATUAN);
  const [profDutyCategory, setProfDutyCategory] = useState<DutyCategory>('Petugas Gatur Lalin');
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
  const isActualAdmin =
    isBootstrappedAdmin ||
    userBadge?.role === 'komandan' ||
    userBadge?.dutyCategory === 'Admin Posko' ||
    userBadge?.dutyCategory === 'Koordinator Admin';

  // Effective UI role (supports Admin previewing each separated role & dual-role officers)
  const effectiveIsAdmin =
    isActualAdmin && (adminPreviewMode === 'auto' || adminPreviewMode === 'admin');

  const rawAssignedUserRoles = useMemo(
    () => getUserDutyRoles(userBadge),
    [userBadge]
  );

  const assignedUserRoles = useMemo(() => {
    if (!isActualAdmin && isBkoAccessExpired(userBadge)) {
      const nonBkoRoles = rawAssignedUserRoles.filter((r) => !isBkoDutyCategory(r));
      if (nonBkoRoles.length > 0) {
        return nonBkoRoles;
      }
    }
    return rawAssignedUserRoles;
  }, [isActualAdmin, userBadge, rawAssignedUserRoles]);

  useEffect(() => {
    setActiveRoleFilter((prev) =>
      prev !== 'ALL' && !assignedUserRoles.includes(prev) ? 'ALL' : prev
    );
  }, [userBadge?.uid, assignedUserRoles]);

  const activeRoles: CanonicalDutyCategory[] = useMemo(() => {
    if (isActualAdmin && adminPreviewMode !== 'auto' && adminPreviewMode !== 'admin') {
      const previewDuty = previewModeToDutyCategory(adminPreviewMode);
      if (previewDuty) return [previewDuty];
    }
    if (effectiveIsAdmin) return ['Admin Posko'];
    if (activeRoleFilter !== 'ALL' && assignedUserRoles.includes(activeRoleFilter)) {
      return [activeRoleFilter];
    }
    if (assignedUserRoles.length > 0) return assignedUserRoles;
    return [normalizeDutyCategory(userBadge?.dutyCategory, isActualAdmin ? 'komandan' : 'petugas')];
  }, [isActualAdmin, adminPreviewMode, effectiveIsAdmin, activeRoleFilter, assignedUserRoles, userBadge]);

  const effectiveDutyCategory: DutyCategory = activeRoles[0] || 'Menunggu Penetapan';

  const isUserDisabled = Boolean(userBadge?.isDisabled) && !isBootstrappedAdmin;
  const isDataProcessor = !effectiveIsAdmin && activeRoles.includes('Pengolah Data');
  const isExternalOfficer =
    !effectiveIsAdmin && activeRoles.length > 0 && activeRoles.every(isBkoDutyCategory);

  const rawRolesForChat = useMemo(() => {
    if (assignedUserRoles.length > 0) return assignedUserRoles;
    return userBadge
      ? [normalizeDutyCategory(userBadge.dutyCategory, isActualAdmin ? 'komandan' : 'petugas')]
      : [];
  }, [assignedUserRoles, userBadge, isActualAdmin]);

  const rawCanDataChat =
    isActualAdmin || rawRolesForChat.some((r) => isDataChatDutyCategory(r));
  const rawCanLalinChat =
    isActualAdmin || rawRolesForChat.some((r) => isLalinChatDutyCategory(r));
  const rawCanOperationalChat =
    isActualAdmin ||
    (!isUserDisabled && rawRolesForChat.some((r) => isOperationalDutyCategory(r)));

  const hasDataProcessorAccess = isActualAdmin || hasAnyDutyRole(userBadge, 'Pengolah Data');
  const hasCoordinatorAccess =
    !hasDataProcessorAccess && hasAnyDutyRole(userBadge, 'Koordinator Pos');
  const assignedCoordinatorIdsKey = (userBadge?.assignedPoskoIds || []).join(',');

  useEffect(() => {
    poskosRef.current = poskos;
  }, [poskos]);

  useEffect(() => {
    activeRolesRef.current = activeRoles;
    effectiveIsAdminRef.current = effectiveIsAdmin;
    isExternalOfficerRef.current = isExternalOfficer;
    isPendingOrDisabledRef.current =
      isUserDisabled || (!effectiveIsAdmin && effectiveDutyCategory === 'Menunggu Penetapan');
  }, [activeRoles, isExternalOfficer, isUserDisabled, effectiveIsAdmin, effectiveDutyCategory]);

  const activeOperation = useMemo(
    () =>
      (selectedOperationId
        ? operations.find((o) => o.id === selectedOperationId)
        : undefined) ||
      operations.find((o) => o.status === 'active') ||
      null,
    [operations, selectedOperationId]
  );

  const activePoskos = useMemo(() => {
    if (!activeOperation) return [];
    return poskos.filter((p) => p.operationId === activeOperation.id);
  }, [poskos, activeOperation]);

  const registeredHubLocations = useMemo(
    () => activePoskos.filter((p) => isPassengerLocationType(p.type)),
    [activePoskos]
  );

  const activeAssignments = useMemo(() => {
    if (!activeOperation) return [];
    return poskoAssignments.filter((a) => a.operationId === activeOperation.id);
  }, [poskoAssignments, activeOperation]);

  const scheduledActivePoskos = useMemo(
    () =>
      filterPoskosActiveForSptSchedule({
        poskos: activePoskos,
        operation: activeOperation,
        operations,
        assignments: activeAssignments,
        shiftConfig,
      }),
    [activePoskos, activeOperation, operations, activeAssignments, shiftConfig]
  );

  const hasFullHubInputRole =
    activeRoles.includes('Pengolah Data') || activeRoles.includes('Petugas BKO');

  const {
    assignedSimpulDataPoskos,
    passengerInputPoskos: assignedPassengerPoskos,
  } = useMemo(
    () =>
      getUserAssignedPassengerPoskos({
        userBadge,
        poskos: activePoskos,
        assignments: activeAssignments,
        isAdmin: effectiveIsAdmin,
        hasFullHubRole: hasFullHubInputRole,
      }),
    [userBadge, activePoskos, activeAssignments, effectiveIsAdmin, hasFullHubInputRole]
  );

  const hasAssignedSimpulDataEntry =
    !isUserDisabled &&
    activeRoles.some(isOperationalDutyCategory) &&
    assignedSimpulDataPoskos.length > 0;

  const canAttend =
    !isUserDisabled &&
    (effectiveIsAdmin || activeRoles.some(isOperationalDutyCategory));
  const canViewPassengerData =
    !isUserDisabled &&
    (effectiveIsAdmin ||
      hasFullHubInputRole ||
      hasAssignedSimpulDataEntry);
  const canInputPassengerData =
    !isUserDisabled &&
    (hasFullHubInputRole || hasAssignedSimpulDataEntry);

  useEffect(() => {
    if (isExternalOfficer) {
      const allowedTabs = canAttend
        ? ['recap', 'passengers', 'nataru', 'struktur', 'profile']
        : ['passengers', 'nataru', 'struktur', 'profile'];
      if (!allowedTabs.includes(activeTab)) {
        setActiveTab(canAttend ? 'recap' : 'profile');
      }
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
    unlockNotificationAudio();
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const perm = await Notification.requestPermission();
      setBrowserNotifPerm(perm);
      if (perm === 'granted') {
        void requestBackgroundSyncNow();
        showToast('Notifikasi & pemantauan latar belakang wilayah Banten diaktifkan.');
      } else if (perm === 'denied') {
        showToast(
          'Izin notifikasi diblokir browser. Buka pengaturan situs pada ikon gembok bilah alamat untuk mengaktifkannya.'
        );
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

        void showSwNotification({
          title: 'Terpantau Macet di Wilayah Banten — Dishub Banten',
          body: summaryText,
          tag: 'banten-traffic-macet',
          renotify: true,
          requireInteraction: true,
          silent: sfxMutedRef.current,
          data: {kind: 'traffic', url: '/'},
        });
      }
    },
    [showToast]
  );

  useEffect(() => {
    const onGmpQuota = () => {
      setGmpQuotaExceeded(true);
    };
    window.addEventListener('gmp-quota-exceeded', onGmpQuota);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', onGmpQuota);
    };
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
        setCustomEmployees([]);
        setFirestoreOrgOfficials([]);
        setOrgOfficialPrivateNips({});
        setOperations([]);
        setPoskos([]);
        setPoskoAssignments([]);
        setPoskoChats([]);
        setDirectMessages([]);
        setSessionContacts([]);
        setPassengerLogs([]);
        setAttendances([]);
        setBroadcasts([]);
        setReadReceiptsByBroadcast({});
        setShiftConfig(null);
        setDataLoading(false);
        return;
      }

      try {
        const badgeRef = doc(db, 'users', currentUser.uid);
        const badgeSnap = await getDoc(badgeRef);

        if (badgeSnap.exists()) {
          const data = badgeSnap.data() as Partial<UserBadge>;
          const validKesatuan = normalizeKesatuan(data.kesatuan);
          const role = data.role === 'komandan' ? 'komandan' : 'petugas';
          const dutyCategory: DutyCategory = normalizeDutyCategory(data.dutyCategory, role);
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
            secondaryDutyCategory: data.secondaryDutyCategory
              ? normalizeDutyCategory(data.secondaryDutyCategory, role)
              : '',
            assignedPoskoIds: Array.isArray(data.assignedPoskoIds)
              ? data.assignedPoskoIds.filter((id): id is string => typeof id === 'string')
              : [],
            bkoStartDate: typeof data.bkoStartDate === 'string' ? data.bkoStartDate : '',
            bkoEndDate: typeof data.bkoEndDate === 'string' ? data.bkoEndDate : '',
            bkoExpiresAt: data.bkoExpiresAt ?? null,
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
            role === 'komandan' ? 'Admin Posko' : 'Menunggu Penetapan';

          const newBadge = {
            uid: currentUser.uid,
            displayName: defaultName.length >= 2 ? defaultName : 'Petugas Dishub Banten',
            nrp: '',
            pangkat: role === 'komandan' ? 'Admin Posko Dishub' : 'Petugas Baru',
            kesatuan: DEFAULT_KESATUAN,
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
        if (isFirestoreOfflineError(err)) {
          console.warn(
            `Firestore sedang offline saat memuat profil users/${currentUser.uid}; menunggu sinkronisasi otomatis.`
          );
          if (
            currentUser.emailVerified &&
            currentUser.email?.trim().toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
          ) {
            setUserBadge((prev) =>
              prev ?? {
                uid: currentUser.uid,
                displayName: currentUser.displayName || 'Admin Posko Dishub',
                nrp: '',
                pangkat: 'Admin Posko Dishub',
                kesatuan: DEFAULT_KESATUAN,
                dutyCategory: 'Admin Posko',
                role: 'komandan',
                employmentType: 'dishub_banten',
                externalInstitution: '',
                identitySubmitted: true,
                photoDataUrl: '',
                profileCompleted: true,
              }
            );
          }
          setToastMessage('Koneksi Firestore sedang offline atau lambat. Menunggu sinkronisasi otomatis...');
          return;
        }
        handleFirestoreError(err, OperationType.GET, `users/${currentUser.uid}`);
      }
    });

    return () => unsub();
  }, []);

  // Public & Shared Operational Subscriptions (active operations & active poskos)
  useEffect(() => {
    if (!authReady) return;
    setDataLoading(true);

    // Internal operational collections are strictly subscribed ONLY for authenticated officers
    const unsubOps =
      user && user.emailVerified
        ? onSnapshot(
            isBootstrappedAdmin
              ? collection(db, 'operations')
              : query(collection(db, 'operations'), where('status', '==', 'active')),
            (snap) => {
              const list = snap.docs.map((d) => d.data() as Operation);
              list.sort((a, b) => (b.startDate || '').localeCompare(a.startDate || ''));
              setOperations(list);
              setSelectedOperationId((prev) => {
                if (prev && list.some((o) => o.id === prev)) return prev;
                const activeOp = list.find((o) => o.status === 'active');
                return activeOp?.id || '';
              });
            },
            (err) => {
              if (isFirestoreOfflineError(err)) {
                console.warn('Firestore offline saat memuat operations; menunggu sinkronisasi.');
                setDataLoading(false);
                return;
              }
              handleFirestoreError(err, OperationType.LIST, 'operations');
            }
          )
        : (() => {
            setOperations([]);
            setDataLoading(false);
            return () => {};
          })();

    const unsubPoskos =
      user && user.emailVerified
        ? onSnapshot(
            isBootstrappedAdmin
              ? collection(db, 'poskos')
              : query(collection(db, 'poskos'), where('isActive', '==', true)),
            (snap) => {
              const list = snap.docs.map((d) => d.data() as Posko);
              list.sort((a, b) => a.code.localeCompare(b.code));
              setPoskos(list);
            },
            (err) => {
              if (isFirestoreOfflineError(err)) {
                console.warn('Firestore offline saat memuat poskos; menggunakan cache lokal.');
                return;
              }
              handleFirestoreError(err, OperationType.LIST, 'poskos');
            }
          )
        : (() => {
            setPoskos([]);
            return () => {};
          })();

    const unsubShiftConfig =
      user && user.emailVerified
        ? onSnapshot(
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
          )
        : (() => {
            setShiftConfig(null);
            return () => {};
          })();

    const overridesQuery = isBootstrappedAdmin
      ? collection(db, 'railwayPointOverrides')
      : query(collection(db, 'railwayPointOverrides'), where('isActive', '==', true));

    const unsubRailOverrides = onSnapshot(
      overridesQuery,
      (snap) => {
        setRailwayPointOverridesList(
          snap.docs.map((d) => d.data() as RailwayPointOverride)
        );
      },
      (err) => {
        console.warn('RailwayPointOverrides subscription warning:', err);
      }
    );

    const asdpOverridesQuery = isBootstrappedAdmin
      ? collection(db, 'asdpScheduleOverrides')
      : query(collection(db, 'asdpScheduleOverrides'), where('isActive', '==', true));

    const unsubAsdpOverrides = onSnapshot(
      asdpOverridesQuery,
      (snap) => {
        setAsdpScheduleOverridesList(
          snap.docs.map((d) => d.data() as AsdpScheduleOverride)
        );
      },
      (err) => {
        console.warn('AsdpScheduleOverrides subscription warning:', err);
      }
    );

    return () => {
      unsubOps();
      unsubPoskos();
      unsubShiftConfig();
      unsubRailOverrides();
      unsubAsdpOverrides();
    };
  }, [authReady, user, isBootstrappedAdmin]);

  // Role-Scoped Chat Categories (global, grup_data, grup_lalin), Direct Messages (pribadi), & Active Session Contacts
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setPoskoChats([]);
      setDirectMessages([]);
      setSessionContacts([]);
      return;
    }

    const notifyIncomingChatMessages = (incomingNew: PoskoChatMessage[]) => {
      if (incomingNew.length === 0 || isPendingOrDisabledRef.current) return;
      const perms = resolveChatPermissions({
        isAdmin: effectiveIsAdminRef.current,
        roles: activeRolesRef.current,
        isDisabled: false,
      });
      const visibleIncoming = incomingNew.filter((m) =>
        canAccessChatMessage({
          msg: m,
          currentUserUid: user.uid,
          isAdmin: effectiveIsAdminRef.current,
          canDataChat: perms.canDataChat,
          canLalinChat: perms.canLalinChat,
          canUseChat: perms.canUseChat,
        })
      );
      if (visibleIncoming.length === 0) return;

      const latest = visibleIncoming[visibleIncoming.length - 1];
      const msgCategory = resolveChatMessageCategory(latest);
      if (msgCategory === 'grup_lalin' && isExternalOfficerRef.current) return;

      const targetPosko = poskosRef.current.find((p) => p.id === latest.poskoId);
      const isTrainAlert =
        msgCategory === 'grup_lalin' &&
        (latest.condition === 'Kereta Lewat' || isPosPjlType(targetPosko?.type));
      const isEmergencyOrTraffic =
        msgCategory === 'grup_lalin' &&
        (latest.condition === 'Macet' || latest.condition === 'Kejadian Darurat');
      const tone: RealtimeAlertItem['tone'] = isTrainAlert
        ? 'yellow'
        : isEmergencyOrTraffic
          ? 'red'
          : msgCategory === 'pribadi' || msgCategory === 'grup_data'
            ? 'info'
            : 'emerald';

      playPosReportNotificationSfx(msgCategory === 'grup_lalin' ? latest.condition : 'Lancar');

      const toastTitle =
        msgCategory === 'pribadi'
          ? `Pesan pribadi dari ${latest.senderName}`
          : msgCategory === 'grup_data'
            ? `Grup Data · ${latest.senderName}: ${latest.message || latest.templateLabel}`
            : msgCategory === 'global'
              ? `Global Grup · ${latest.senderName}: ${latest.message || latest.templateLabel}`
              : `Laporan Pos ${latest.poskoCode} (${latest.condition}): ${latest.senderName}`;

      const alertTitle =
        msgCategory === 'pribadi'
          ? `Chat Pribadi · ${latest.senderName}`
          : msgCategory === 'grup_data'
            ? `Grup Data · ${latest.senderName}`
            : msgCategory === 'global'
              ? `Global Grup · ${latest.senderName}`
              : isTrainAlert
                ? `POS PJL · ${latest.condition} (${latest.poskoCode})`
                : `${latest.condition} · ${latest.poskoCode}`;

      showToast(toastTitle);
      pushRealtimeAlert({
        id: `chat-${latest.id}`,
        category: 'chat',
        tone,
        title: alertTitle,
        subtitle:
          msgCategory === 'grup_lalin'
            ? `${latest.senderName}: ${latest.message || latest.templateLabel}`
            : latest.message || latest.attachmentName || latest.templateLabel,
        timestampLabel: new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        focusTarget:
          typeof latest.reportLat === 'number' && typeof latest.reportLng === 'number'
            ? {
                lat: latest.reportLat,
                lng: latest.reportLng,
                zoom: 16,
                label: latest.poskoName,
              }
            : msgCategory === 'grup_lalin' && targetPosko
              ? {
                  lat: targetPosko.lat,
                  lng: targetPosko.lng,
                  zoom: 16,
                  label: targetPosko.name,
                }
              : undefined,
      });

      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        void showSwNotification({
          title: alertTitle,
          body: `${latest.senderName}: ${latest.message || latest.templateLabel}`,
          tag: `chat-${latest.id}`,
          requireInteraction: isTrainAlert || isEmergencyOrTraffic,
          silent: sfxMutedRef.current,
          data: {kind: 'chat', poskoId: latest.poskoId, url: '/'},
        });
      }
    };

    const unsubscribers: Array<() => void> = [];

    // 1. Group/Global Posko Chats (strictly role-scoped single-field queries)
    posChatsInitializedRef.current = false;
    seenPoskoChatIdsRef.current = new Set();

    if (rawCanOperationalChat) {
      const bucketMap = new Map<string, PoskoChatMessage[]>();
      const emitMergedGroupChats = () => {
        const merged = new Map<string, PoskoChatMessage>();
        for (const items of bucketMap.values()) {
          for (const item of items) {
            if (isBootstrappedAdmin || item.isActive !== false) {
              merged.set(item.id, item);
            }
          }
        }
        const list = Array.from(merged.values());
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
        notifyIncomingChatMessages(incomingNew);
      };

      const onGroupChatErr = (err: unknown) => {
        if (isFirestoreOfflineError(err)) {
          console.warn('Firestore offline saat memuat poskoChats; menggunakan cache lokal.');
          return;
        }
        handleFirestoreError(err, OperationType.LIST, 'poskoChats');
      };

      if (isBootstrappedAdmin) {
        unsubscribers.push(
          onSnapshot(
            collection(db, 'poskoChats'),
            (snap) => {
              bucketMap.set(
                'all',
                snap.docs.map((d) => d.data() as PoskoChatMessage)
              );
              emitMergedGroupChats();
            },
            onGroupChatErr
          )
        );
      } else {
        unsubscribers.push(
          onSnapshot(
            query(collection(db, 'poskoChats'), where('chatCategory', '==', 'global')),
            (snap) => {
              bucketMap.set(
                'global',
                snap.docs.map((d) => d.data() as PoskoChatMessage)
              );
              emitMergedGroupChats();
            },
            onGroupChatErr
          )
        );

        if (rawCanDataChat) {
          unsubscribers.push(
            onSnapshot(
              query(collection(db, 'poskoChats'), where('chatCategory', '==', 'grup_data')),
              (snap) => {
                bucketMap.set(
                  'grup_data',
                  snap.docs.map((d) => d.data() as PoskoChatMessage)
                );
                emitMergedGroupChats();
              },
              onGroupChatErr
            )
          );
        }

        if (rawCanLalinChat) {
          unsubscribers.push(
            onSnapshot(
              query(collection(db, 'poskoChats'), where('chatCategory', '==', 'grup_lalin')),
              (snap) => {
                bucketMap.set(
                  'grup_lalin',
                  snap.docs.map((d) => d.data() as PoskoChatMessage)
                );
                emitMergedGroupChats();
              },
              onGroupChatErr
            )
          );
        }
      }
    } else {
      setPoskoChats([]);
    }

    // 2. Private 1-on-1 Direct Messages (senderUid == uid OR recipientUid == uid)
    dmChatsInitializedRef.current = false;
    seenDmChatIdsRef.current = new Set();

    if (rawCanOperationalChat) {
      let sentDms: PoskoChatMessage[] = [];
      let receivedDms: PoskoChatMessage[] = [];
      const emitMergedDms = () => {
        const merged = new Map<string, PoskoChatMessage>();
        for (const item of sentDms) {
          if (item.isActive !== false) merged.set(item.id, item);
        }
        for (const item of receivedDms) {
          if (item.isActive !== false) merged.set(item.id, item);
        }
        const list = Array.from(merged.values());
        list.sort((a, b) => (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0));
        setDirectMessages(list);

        if (!dmChatsInitializedRef.current) {
          seenDmChatIdsRef.current = new Set(list.map((m) => m.id));
          dmChatsInitializedRef.current = true;
          return;
        }

        const incomingNew = list.filter(
          (m) => !seenDmChatIdsRef.current.has(m.id) && m.senderUid !== user.uid
        );
        seenDmChatIdsRef.current = new Set(list.map((m) => m.id));
        notifyIncomingChatMessages(incomingNew);
      };

      const onDmErr = (err: unknown) => {
        if (isFirestoreOfflineError(err)) {
          console.warn('Firestore offline saat memuat directMessages; menggunakan cache lokal.');
          return;
        }
        handleFirestoreError(err, OperationType.LIST, 'directMessages');
      };

      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'directMessages'), where('senderUid', '==', user.uid)),
          (snap) => {
            sentDms = snap.docs.map((d) => d.data() as PoskoChatMessage);
            emitMergedDms();
          },
          onDmErr
        )
      );

      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'directMessages'), where('recipientUid', '==', user.uid)),
          (snap) => {
            receivedDms = snap.docs.map((d) => d.data() as PoskoChatMessage);
            emitMergedDms();
          },
          onDmErr
        )
      );
    } else {
      setDirectMessages([]);
    }

    // 3. Active Session Contacts (PII-free presence directory for ongoing activity)
    unsubscribers.push(
      onSnapshot(
        query(collection(db, 'sessionContacts'), where('isActive', '==', true)),
        (snap) => {
          const list = snap.docs.map((d) => d.data() as SessionContact);
          list.sort((a, b) => a.displayName.localeCompare(b.displayName));
          setSessionContacts(list);
        },
        (err) => {
          if (isFirestoreOfflineError(err)) {
            console.warn('Firestore offline saat memuat sessionContacts; menggunakan cache lokal.');
            return;
          }
          console.warn('SessionContacts subscription warning:', err);
        }
      )
    );

    return () => {
      for (const unsub of unsubscribers) {
        unsub();
      }
    };
  }, [
    authReady,
    user,
    isBootstrappedAdmin,
    rawCanOperationalChat,
    rawCanDataChat,
    rawCanLalinChat,
    showToast,
    pushRealtimeAlert,
  ]);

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
      (err) => {
        if (isFirestoreOfflineError(err)) {
          console.warn('Firestore offline saat memuat poskoAssignments; menggunakan cache lokal.');
          return;
        }
        handleFirestoreError(err, OperationType.LIST, 'poskoAssignments');
      }
    );

    const unsubSelfBadge = onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data() as Partial<UserBadge>;
        const validKesatuan = normalizeKesatuan(data.kesatuan);
        const role = data.role === 'komandan' ? 'komandan' : 'petugas';
        const dutyCategory: DutyCategory = normalizeDutyCategory(data.dutyCategory, role);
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
          secondaryDutyCategory: data.secondaryDutyCategory
            ? normalizeDutyCategory(data.secondaryDutyCategory, role)
            : '',
          assignedPoskoIds: Array.isArray(data.assignedPoskoIds)
            ? data.assignedPoskoIds.filter((id): id is string => typeof id === 'string')
            : [],
          bkoStartDate: typeof data.bkoStartDate === 'string' ? data.bkoStartDate : '',
          bkoEndDate: typeof data.bkoEndDate === 'string' ? data.bkoEndDate : '',
          bkoExpiresAt: data.bkoExpiresAt ?? null,
          role,
          employmentType,
          externalInstitution:
            typeof data.externalInstitution === 'string' ? data.externalInstitution : '',
          identitySubmitted: Boolean(data.identitySubmitted),
          isDisabled: Boolean(data.isDisabled),
          photoDataUrl: typeof data.photoDataUrl === 'string' ? data.photoDataUrl : '',
          profileCompleted: Boolean(data.profileCompleted),
        };
        const previousDuty = prevSelfDutyRef.current;
        prevSelfDutyRef.current = dutyCategory;
        setUserBadge(resolved);
        setProfName(resolved.displayName);
        setProfPangkat(resolved.pangkat);
        setProfNrp(resolved.nrp);
        setProfKesatuan(resolved.kesatuan);
        setProfDutyCategory(resolved.dutyCategory);
        setProfPhotoDataUrl(resolved.photoDataUrl || '');
        if (
          previousDuty === 'Menunggu Penetapan' &&
          dutyCategory !== 'Menunggu Penetapan'
        ) {
          const ctx = matchContextRef.current;
          const match = matchOfficerActiveOperationTask({
            nrp: resolved.nrp,
            displayName: resolved.displayName,
            poskos: ctx.poskos,
            assignments: ctx.assignments,
            customEmployees: ctx.customEmployees,
            orgOfficials: ctx.orgOfficials,
          });
          const poskoInfo = match.matchedPosko
            ? ` di ${match.matchedPosko.code} (${match.matchedPosko.name})`
            : '';
          showToast(
            `Akun diverifikasi! Tugas Anda: ${formatDutyCategoryLabel(dutyCategory)}${poskoInfo}.`
          );
        }
      },
      (err) => {
        if (isFirestoreOfflineError(err)) {
          console.warn(`Firestore offline saat memuat users/${user.uid}; menggunakan cache lokal.`);
          return;
        }
        handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
      }
    );

    const unsubAllUsers = hasDataProcessorAccess
      ? onSnapshot(
          collection(db, 'users'),
          (snap) => {
            const list = snap.docs.map((d) => {
              const data = d.data() as Partial<UserBadge>;
              const role = data.role === 'komandan' ? 'komandan' : 'petugas';
              const employmentType: EmploymentType | undefined =
                data.employmentType === 'dishub_banten' || data.employmentType === 'eksternal'
                  ? data.employmentType
                  : undefined;
              return {
                uid: data.uid || d.id,
                displayName: data.displayName || 'Petugas Dishub Banten',
                nrp: data.nrp || '',
                pangkat: data.pangkat || '',
                kesatuan: normalizeKesatuan(data.kesatuan),
                dutyCategory: normalizeDutyCategory(data.dutyCategory, role),
                secondaryDutyCategory: data.secondaryDutyCategory
                  ? normalizeDutyCategory(data.secondaryDutyCategory, role)
                  : '',
                assignedPoskoIds: Array.isArray(data.assignedPoskoIds)
                  ? data.assignedPoskoIds.filter((id): id is string => typeof id === 'string')
                  : [],
                bkoStartDate: typeof data.bkoStartDate === 'string' ? data.bkoStartDate : '',
                bkoEndDate: typeof data.bkoEndDate === 'string' ? data.bkoEndDate : '',
                bkoExpiresAt: data.bkoExpiresAt ?? null,
                role,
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
          (err) => {
            if (isFirestoreOfflineError(err)) {
              console.warn('Firestore offline saat memuat users; menggunakan cache lokal.');
              return;
            }
            handleFirestoreError(err, OperationType.LIST, 'users');
          }
        )
      : () => {};

    attendanceAlertsInitRef.current = false;
    seenAttendanceStatusRef.current = new Map();

    const handleAttendanceSnapshotList = (list: Attendance[], pendingIds?: Set<string>) => {
      list.sort((a, b) => (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0));
      setAttendances(list);
      setDataLoading(false);

      if (!attendanceAlertsInitRef.current) {
        const initMap = new Map<string, DutyStatus>();
        for (const item of list) {
          if (!pendingIds?.has(item.id)) initMap.set(item.id, item.dutyStatus);
        }
        seenAttendanceStatusRef.current = initMap;
        attendanceAlertsInitRef.current = true;
        return;
      }

      if (!isPendingOrDisabledRef.current) {
        const prevMap = seenAttendanceStatusRef.current;
        for (const item of list) {
          if (pendingIds?.has(item.id)) continue;
          const prevStatus = prevMap.get(item.id);
          const isOwn = item.recordedByUid === user.uid || item.userId === user.uid;
          if (!prevStatus) {
            if (!isOwn || hasDataProcessorAccess || hasCoordinatorAccess) {
              pushRealtimeAlert({
                id: `att-in-${item.id}`,
                category: 'attendance',
                tone: 'emerald',
                title: `Absen Masuk · ${item.officerName}`,
                subtitle: `${item.poskoName}${item.attendanceTaskRole ? ` (${item.attendanceTaskRole})` : ''}`,
                timestampLabel: new Date().toLocaleTimeString('id-ID', {
                  hour: '2-digit',
                  minute: '2-digit',
                }),
                focusTarget: {
                  lat: item.lat,
                  lng: item.lng,
                  zoom: 16,
                  label: item.officerName,
                },
              });
              if (!isExternalOfficerRef.current) {
                playPosReportNotificationSfx('Lancar');
              }
              if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
                void showSwNotification({
                  title: `Absen Masuk · ${item.officerName}`,
                  body: `${item.poskoName}${item.attendanceTaskRole ? ` (${item.attendanceTaskRole})` : ''}`,
                  tag: `att-in-${item.id}`,
                  silent: sfxMutedRef.current,
                  data: {kind: 'attendance', url: '/'},
                });
              }
            }
          } else if (prevStatus !== 'Selesai Tugas' && item.dutyStatus === 'Selesai Tugas') {
            pushRealtimeAlert({
              id: `att-out-${item.id}`,
              category: 'attendance',
              tone: 'amber',
              title: `Selesai Tugas · ${item.officerName}`,
              subtitle: `${item.poskoName}${
                typeof item.distanceMovedMeters === 'number' && item.distanceMovedMeters > 0
                  ? ` · Gerak ${Math.round(item.distanceMovedMeters)} m`
                  : ''
              }`,
              timestampLabel: new Date().toLocaleTimeString('id-ID', {
                hour: '2-digit',
                minute: '2-digit',
              }),
              focusTarget: {
                lat: item.lat,
                lng: item.lng,
                zoom: 16,
                label: item.officerName,
              },
            });
            if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
              void showSwNotification({
                title: `Selesai Tugas · ${item.officerName}`,
                body: item.poskoName,
                tag: `att-out-${item.id}`,
                silent: sfxMutedRef.current,
                data: {kind: 'attendance', url: '/'},
              });
            }
          }
        }
      }

      const nextMap = new Map<string, DutyStatus>();
      for (const item of list) {
        if (!pendingIds?.has(item.id)) nextMap.set(item.id, item.dutyStatus);
      }
      seenAttendanceStatusRef.current = nextMap;
    };

    const coordPoskoBatch = assignedCoordinatorIdsKey
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 10);

    let unsubAtt: () => void;
    const onAttError = (err: unknown) => {
      if (isFirestoreOfflineError(err)) {
        console.warn('Firestore offline saat memuat attendances; menggunakan cache lokal.');
        setDataLoading(false);
        return;
      }
      handleFirestoreError(err, OperationType.LIST, 'attendances');
    };
    const extractSnapshotWithPending = (snap: {
      docs: Array<{id: string; metadata: {hasPendingWrites: boolean}; data: () => unknown}>;
    }) => {
      const pendingIds = new Set<string>();
      const items = snap.docs.map((d) => {
        if (d.metadata.hasPendingWrites) pendingIds.add(d.id);
        return d.data() as Attendance;
      });
      return {items, pendingIds};
    };
    if (hasDataProcessorAccess) {
      unsubAtt = onSnapshot(
        collection(db, 'attendances'),
        (snap) => {
          const {items, pendingIds} = extractSnapshotWithPending(snap);
          handleAttendanceSnapshotList(items, pendingIds);
        },
        onAttError
      );
    } else if (hasCoordinatorAccess && coordPoskoBatch.length > 0) {
      let ownAttList: Attendance[] = [];
      let coordAttList: Attendance[] = [];
      let ownPendingIds = new Set<string>();
      let coordPendingIds = new Set<string>();
      const emitMergedAtt = () => {
        const merged = new Map<string, Attendance>();
        for (const a of ownAttList) merged.set(a.id, a);
        for (const a of coordAttList) merged.set(a.id, a);
        const mergedPending = new Set<string>([...ownPendingIds, ...coordPendingIds]);
        handleAttendanceSnapshotList(Array.from(merged.values()), mergedPending);
      };
      const unsubOwnAtt = onSnapshot(
        query(collection(db, 'attendances'), where('recordedByUid', '==', user.uid)),
        (snap) => {
          const {items, pendingIds} = extractSnapshotWithPending(snap);
          ownAttList = items;
          ownPendingIds = pendingIds;
          emitMergedAtt();
        },
        onAttError
      );
      const unsubCoordAtt = onSnapshot(
        query(collection(db, 'attendances'), where('poskoId', 'in', coordPoskoBatch)),
        (snap) => {
          const {items, pendingIds} = extractSnapshotWithPending(snap);
          coordAttList = items;
          coordPendingIds = pendingIds;
          emitMergedAtt();
        },
        onAttError
      );
      unsubAtt = () => {
        unsubOwnAtt();
        unsubCoordAtt();
      };
    } else {
      unsubAtt = onSnapshot(
        query(collection(db, 'attendances'), where('recordedByUid', '==', user.uid)),
        (snap) => {
          const {items, pendingIds} = extractSnapshotWithPending(snap);
          handleAttendanceSnapshotList(items, pendingIds);
        },
        onAttError
      );
    }

    broadcastAlertsInitRef.current = false;
    seenBroadcastAlertIdsRef.current = new Set();

    const unsubBroadcasts = user.emailVerified
      ? onSnapshot(
          collection(db, 'adminBroadcasts'),
          (snap) => {
            const list = snap.docs.map((d) => d.data() as AdminBroadcast);
            list.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
            setBroadcasts(list);

            if (!broadcastAlertsInitRef.current) {
              seenBroadcastAlertIdsRef.current = new Set(list.map((b) => b.id));
              broadcastAlertsInitRef.current = true;
              return;
            }

            const newBroadcasts = list.filter(
              (b) => !seenBroadcastAlertIdsRef.current.has(b.id) && b.senderUid !== user.uid
            );
            seenBroadcastAlertIdsRef.current = new Set(list.map((b) => b.id));

            if (
              newBroadcasts.length > 0 &&
              !isExternalOfficerRef.current &&
              !isPendingOrDisabledRef.current
            ) {
              const latest = newBroadcasts[0];
              const matchesUser =
                hasDataProcessorAccess ||
                latest.targetAudience === 'Semua Petugas' ||
                activeRolesRef.current.some((r) =>
                  doesAudienceMatchDutyCategory(latest.targetAudience, r)
                );
              if (matchesUser) {
                pushRealtimeAlert({
                  id: `bcast-${latest.id}`,
                  category: 'broadcast',
                  tone:
                    latest.priority === 'Siaga'
                      ? 'red'
                      : latest.priority === 'Penting'
                        ? 'amber'
                        : 'info',
                  title: `[${latest.priority}] ${latest.title}`,
                  subtitle: `${latest.senderName}: ${latest.message}`,
                  timestampLabel: new Date().toLocaleTimeString('id-ID', {
                    hour: '2-digit',
                    minute: '2-digit',
                  }),
                });
                if (latest.priority === 'Siaga') {
                  playUrgentBroadcastSfx();
                }
                if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
                  void showSwNotification({
                    title: `[${latest.priority}] ${latest.title}`,
                    body: `${latest.senderName}: ${latest.message}`,
                    tag: `bcast-${latest.id}`,
                    renotify: latest.priority === 'Siaga',
                    requireInteraction: latest.priority === 'Siaga',
                    silent: sfxMutedRef.current,
                    data: {kind: 'broadcast', url: '/'},
                  });
                }
              }
            }
          },
          (err) => {
            console.warn('AdminBroadcasts subscription warning:', err);
          }
        )
      : () => {};

    const customEmployeesQuery = isBootstrappedAdmin
      ? collection(db, 'dishubEmployees')
      : query(collection(db, 'dishubEmployees'), where('isActive', '==', true));

    const unsubCustomEmployees = user.emailVerified
      ? onSnapshot(
          customEmployeesQuery,
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as CustomDishubEmployee)
              .filter((e) => e.isActive !== false);
            list.sort((a, b) => a.name.localeCompare(b.name));
            setCustomEmployees(list);
          },
          (err) => {
            console.warn('DishubEmployees subscription warning:', err);
          }
        )
      : () => {};

    return () => {
      unsubAssignments();
      unsubSelfBadge();
      unsubAllUsers();
      unsubAtt();
      unsubBroadcasts();
      unsubCustomEmployees();
    };
  }, [
    authReady,
    user,
    isBootstrappedAdmin,
    hasDataProcessorAccess,
    hasCoordinatorAccess,
    assignedCoordinatorIdsKey,
    pushRealtimeAlert,
  ]);

  // Subscribe to structural organization officials (/orgOfficials, verified officers ONLY)
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setFirestoreOrgOfficials([]);
      return;
    }
    const orgQuery = isActualAdmin
      ? collection(db, 'orgOfficials')
      : query(collection(db, 'orgOfficials'), where('isActive', '==', true));

    const unsubOrg = onSnapshot(
      orgQuery,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as OrgOfficial);
        setFirestoreOrgOfficials(list);
      },
      (err) => {
        console.warn('OrgOfficials subscription warning:', err);
      }
    );

    return () => unsubOrg();
  }, [authReady, user, isActualAdmin]);

  // Fetch isolated private NIPs for Admin & Surat Tugas ONLY
  useEffect(() => {
    if (!authReady || !user || !isActualAdmin) {
      setOrgOfficialPrivateNips({});
      return;
    }
    let active = true;
    const ids = Array.from(
      new Set([
        ...DEFAULT_DISHUB_OFFICIALS.map((o) => o.id),
        ...firestoreOrgOfficials.map((o) => o.id),
      ])
    );

    void Promise.allSettled(
      ids.map(async (id) => {
        const snap = await getDoc(doc(db, 'orgOfficials', id, 'private', 'nip'));
        if (!snap.exists()) return null;
        const d = snap.data() as {nip?: string};
        return {id, nip: String(d.nip || '').trim()};
      })
    ).then((results) => {
      if (!active) return;
      const next: Record<string, string> = {};
      for (const res of results) {
        if (res.status === 'fulfilled' && res.value) {
          next[res.value.id] = res.value.nip;
        }
      }
      setOrgOfficialPrivateNips(next);
    });

    return () => {
      active = false;
    };
  }, [authReady, user, isActualAdmin, firestoreOrgOfficials]);

  const publicOrgOfficials = useMemo(
    () => mergeOrgOfficials(firestoreOrgOfficials, {}, false),
    [firestoreOrgOfficials]
  );

  useEffect(() => {
    matchContextRef.current = {
      poskos: activePoskos,
      assignments: activeAssignments,
      customEmployees,
      orgOfficials: publicOrgOfficials,
    };
  }, [activePoskos, activeAssignments, customEmployees, publicOrgOfficials]);

  const adminOrgOfficials = useMemo(
    () => mergeOrgOfficials(firestoreOrgOfficials, orgOfficialPrivateNips, isActualAdmin),
    [firestoreOrgOfficials, orgOfficialPrivateNips, isActualAdmin]
  );

  const visibleOrgOfficials = effectiveIsAdmin ? adminOrgOfficials : publicOrgOfficials;

  const centralizedEmployeeMasters = useMemo(
    () => buildCentralizedEmployeeMasters(customEmployees, visibleOrgOfficials),
    [customEmployees, visibleOrgOfficials]
  );

  // Fetch private email & phone for Admin User Management (cached per UID to save Firestore reads)
  useEffect(() => {
    if (!authReady || !user || !isBootstrappedAdmin || allUsers.length === 0) {
      if (!isBootstrappedAdmin) {
        fetchedPrivateInfoUidsRef.current.clear();
        setUserPrivateInfoByUid({});
      }
      return;
    }
    const unfetched = allUsers.filter((u) => !fetchedPrivateInfoUidsRef.current.has(u.uid));
    if (unfetched.length === 0) return;

    let active = true;
    void Promise.allSettled(
      unfetched.map(async (u) => {
        const snap = await getDoc(doc(db, 'users', u.uid, 'private', 'info'));
        fetchedPrivateInfoUidsRef.current.add(u.uid);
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
      const additions: Record<string, UserPrivateContactInfo> = {};
      for (const res of results) {
        if (res.status === 'fulfilled' && res.value) {
          additions[res.value.uid] = {
            email: res.value.email,
            phone: res.value.phone,
          };
        }
      }
      if (Object.keys(additions).length > 0) {
        setUserPrivateInfoByUid((prev) => ({...prev, ...additions}));
      }
    });
    return () => {
      active = false;
    };
  }, [authReady, user, isBootstrappedAdmin, allUsers]);

  // Admin Posko & Root Admin: load pending/registered NIP accounts and sync directory enrichment
  const handleRefreshNipAccounts = useCallback(async () => {
    if (!user || !effectiveIsAdmin) return;
    setNipAccountsLoading(true);
    try {
      const idToken = await user.getIdToken();
      const list = await fetchAdminNipAccounts(idToken);
      setNipAccounts(list);
    } catch (err) {
      console.warn('NIP accounts fetch warning:', err);
    } finally {
      setNipAccountsLoading(false);
    }
  }, [user, effectiveIsAdmin]);

  useEffect(() => {
    if (!authReady || !user || !effectiveIsAdmin) {
      setNipAccounts([]);
      return;
    }
    void handleRefreshNipAccounts();
  }, [authReady, user, effectiveIsAdmin, handleRefreshNipAccounts]);

  // Auto-refresh pending NIP registrations whenever Admin opens the Users tab
  useEffect(() => {
    if (authReady && user && effectiveIsAdmin && activeTab === 'users') {
      void handleRefreshNipAccounts();
    }
  }, [authReady, user, effectiveIsAdmin, activeTab, handleRefreshNipAccounts]);

  // Sync merged employee directory & existing officer profiles to server so NIP registration auto-links biodata
  useEffect(() => {
    if (!authReady || !user || !effectiveIsAdmin) return;
    if (centralizedEmployeeMasters.length === 0 && allUsers.length === 0) return;

    const timer = window.setTimeout(async () => {
      try {
        const idToken = await user.getIdToken();
        const entries: NipDirectorySyncEntry[] = [];
        const byNip = new Map<string, NipDirectorySyncEntry>();
        const poskoNameById = new Map(activePoskos.map((p) => [p.id, p.code ? `${p.code} (${p.name})` : p.name]));
        const blockAutoRoles = new Set(['Menunggu Penetapan', 'Admin Posko', 'Koordinator Admin']);

        const enrichWithActiveTask = (entry: NipDirectorySyncEntry): void => {
          const match = matchOfficerActiveOperationTask({
            nrp: entry.nip,
            displayName: entry.name,
            poskos: activePoskos,
            assignments: activeAssignments,
            customEmployees,
            orgOfficials: publicOrgOfficials,
          });
          if (!entry.dutyCategory || blockAutoRoles.has(entry.dutyCategory)) {
            const candidate = match.suggestedDutyCategory;
            if (candidate && !blockAutoRoles.has(candidate)) {
              entry.dutyCategory = candidate;
            } else {
              entry.dutyCategory = 'Petugas Gatur Lalin';
            }
          }
          if (
            !entry.secondaryDutyCategory &&
            match.suggestedSecondaryDutyCategory &&
            !blockAutoRoles.has(match.suggestedSecondaryDutyCategory) &&
            match.suggestedSecondaryDutyCategory !== entry.dutyCategory
          ) {
            entry.secondaryDutyCategory = match.suggestedSecondaryDutyCategory;
          }
          if (match.suggestedAssignedPoskoIds.length > 0) {
            entry.assignedPoskoIds = match.suggestedAssignedPoskoIds.slice(0, 20);
            entry.assignedPoskoNames = match.suggestedAssignedPoskoIds
              .map((pid) => poskoNameById.get(pid) || '')
              .filter(Boolean)
              .slice(0, 20);
          }
          if (match.suggestedShift) {
            entry.assignedShift = sanitizeText(match.suggestedShift, 60);
          }
          if (!entry.pangkat && match.suggestedPangkat) {
            entry.pangkat = sanitizeText(match.suggestedPangkat, 50);
          }
        };

        for (const emp of centralizedEmployeeMasters) {
          const cleanNip = normalizeOfficialIdDigits(emp.nipOrNiPppk || '');
          const entry: NipDirectorySyncEntry = {
            name: emp.fullName,
            nip: cleanNip,
            jabatan: emp.positionTitle || undefined,
            pangkat: emp.rankOrGroup || undefined,
            unit: emp.unit || undefined,
            unitCode: emp.unitCode || undefined,
            agency: emp.agency || 'Dinas Perhubungan Provinsi Banten',
            kesatuan: 'Dishub Banten',
            employmentType: 'dishub_banten',
          };
          enrichWithActiveTask(entry);
          entries.push(entry);
          if (cleanNip.length === 18) byNip.set(cleanNip, entry);
        }

        // Include bundled Dishub Banten employee directory when not yet in centralized masters
        for (const emp of DISHUB_BANTEN_EMPLOYEES) {
          const cleanNip = normalizeOfficialIdDigits(emp.nip || '');
          if (cleanNip.length === 18 && byNip.has(cleanNip)) continue;
          const entry: NipDirectorySyncEntry = {
            name: emp.name,
            nip: cleanNip,
            jabatan: emp.jabatan || undefined,
            pangkat: emp.rankOrGroup || undefined,
            unit: emp.unit || undefined,
            agency: 'Dinas Perhubungan Provinsi Banten',
            kesatuan: 'Dishub Banten',
            employmentType: 'dishub_banten',
          };
          enrichWithActiveTask(entry);
          entries.push(entry);
          if (cleanNip.length === 18) byNip.set(cleanNip, entry);
        }

        for (const u of allUsers) {
          const cleanNip = normalizeOfficialIdDigits(u.nrp || '');
          const priv = userPrivateInfoByUid[u.uid];
          const existing = cleanNip.length === 18 ? byNip.get(cleanNip) : undefined;
          if (existing) {
            if (u.photoDataUrl) existing.photoDataUrl = u.photoDataUrl;
            if (priv?.phone) existing.phone = priv.phone;
            if (priv?.email) existing.email = priv.email;
            if (u.pangkat && !existing.pangkat) existing.pangkat = u.pangkat;
            if (u.kesatuan) existing.kesatuan = u.kesatuan;
            if (u.employmentType) existing.employmentType = u.employmentType;
            if (u.externalInstitution) existing.externalInstitution = u.externalInstitution;
            if (u.dutyCategory && !blockAutoRoles.has(u.dutyCategory)) {
              existing.dutyCategory = u.dutyCategory;
            }
            if (
              u.secondaryDutyCategory &&
              !blockAutoRoles.has(u.secondaryDutyCategory) &&
              u.secondaryDutyCategory !== existing.dutyCategory
            ) {
              existing.secondaryDutyCategory = u.secondaryDutyCategory;
            }
            if (u.assignedPoskoIds && u.assignedPoskoIds.length > 0 && !existing.assignedPoskoIds?.length) {
              existing.assignedPoskoIds = u.assignedPoskoIds.slice(0, 20);
              existing.assignedPoskoNames = u.assignedPoskoIds
                .map((pid) => poskoNameById.get(pid) || '')
                .filter(Boolean)
                .slice(0, 20);
            }
          } else {
            const newEntry: NipDirectorySyncEntry = {
              name: u.displayName,
              nip: cleanNip,
              pangkat: u.pangkat || undefined,
              kesatuan: u.kesatuan || 'Dishub Banten',
              employmentType: u.employmentType || 'dishub_banten',
              externalInstitution: u.externalInstitution || undefined,
              phone: priv?.phone || undefined,
              email: priv?.email || undefined,
              photoDataUrl: u.photoDataUrl || undefined,
              dutyCategory:
                u.dutyCategory && !blockAutoRoles.has(u.dutyCategory)
                  ? u.dutyCategory
                  : undefined,
              secondaryDutyCategory:
                u.secondaryDutyCategory && !blockAutoRoles.has(u.secondaryDutyCategory)
                  ? u.secondaryDutyCategory
                  : undefined,
              assignedPoskoIds:
                u.assignedPoskoIds && u.assignedPoskoIds.length > 0
                  ? u.assignedPoskoIds.slice(0, 20)
                  : undefined,
              assignedPoskoNames:
                u.assignedPoskoIds && u.assignedPoskoIds.length > 0
                  ? u.assignedPoskoIds
                      .map((pid) => poskoNameById.get(pid) || '')
                      .filter(Boolean)
                      .slice(0, 20)
                  : undefined,
            };
            enrichWithActiveTask(newEntry);
            entries.push(newEntry);
            if (cleanNip.length === 18) byNip.set(cleanNip, newEntry);
          }
        }

        const sig = entries
          .map(
            (e) =>
              `${e.nip}|${e.name}|${e.jabatan || ''}|${e.pangkat || ''}|${e.unit || ''}|${e.kesatuan || ''}|${e.phone || ''}|${e.email || ''}|${e.photoDataUrl?.length || 0}|${e.dutyCategory || ''}|${e.secondaryDutyCategory || ''}|${(e.assignedPoskoIds || []).join(',')}|${e.assignedShift || ''}|${e.externalInstitution || ''}`
          )
          .join('||');
        if (sig !== lastNipSyncSigRef.current) {
          await syncNipDirectoryToServer(idToken, entries);
          lastNipSyncSigRef.current = sig;
        }

        // Diff-sync non-PII operational entries to Firestore /nipDirectory/{nip} for Google first-login auto-verification
        if (isActualAdmin || isBootstrappedAdmin) {
          const FS_SIG_STORAGE_KEY = 'dishub_nip_dir_fs_sigs_v1';
          let cachedSigs: Record<string, string> = {};
          try {
            const raw = window.localStorage.getItem(FS_SIG_STORAGE_KEY);
            if (raw) cachedSigs = JSON.parse(raw) as Record<string, string>;
          } catch {
            cachedSigs = {};
          }
          const toWrite: Array<{ nip: string; sig: string; data: Record<string, unknown> }> = [];
          for (const entry of byNip.values()) {
            const safeDuty =
              entry.dutyCategory && !blockAutoRoles.has(entry.dutyCategory)
                ? normalizeDutyCategory(entry.dutyCategory, 'petugas')
                : 'Petugas Gatur Lalin';
            const finalDuty = blockAutoRoles.has(safeDuty) ? 'Petugas Gatur Lalin' : safeDuty;
            const rawSec =
              entry.secondaryDutyCategory && !blockAutoRoles.has(entry.secondaryDutyCategory)
                ? normalizeDutyCategory(entry.secondaryDutyCategory, 'petugas')
                : '';
            const finalSec =
              rawSec && !blockAutoRoles.has(rawSec) && rawSec !== finalDuty ? rawSec : '';
            const poskoIds = (entry.assignedPoskoIds || [])
              .filter((pid) => /^[A-Za-z0-9_-]+$/.test(pid))
              .slice(0, 20);
            const poskoNames = (entry.assignedPoskoNames || [])
              .map((n) => sanitizeText(n, 100))
              .filter(Boolean)
              .slice(0, 20);
            const cleanDisplayName = sanitizeText(entry.name, 100);
            if (cleanDisplayName.length < 2) continue;
            const cleanPangkat = sanitizeText(entry.pangkat || entry.jabatan || '', 50);
            const cleanKesatuan = normalizeKesatuan(entry.kesatuan || 'Dishub Banten');
            const cleanEmployment = entry.employmentType === 'eksternal' ? 'eksternal' : 'dishub_banten';
            const cleanExternal = sanitizeText(entry.externalInstitution || '', 100);
            const cleanShift = sanitizeText(entry.assignedShift || '', 60);
            const entrySig = `${cleanDisplayName}|${cleanPangkat}|${cleanKesatuan}|${cleanEmployment}|${cleanExternal}|${finalDuty}|${finalSec}|${poskoIds.join(',')}|${poskoNames.join(',')}|${cleanShift}`;
            if (cachedSigs[entry.nip] === entrySig) continue;
            toWrite.push({
              nip: entry.nip,
              sig: entrySig,
              data: {
                nip: entry.nip,
                displayName: cleanDisplayName,
                pangkat: cleanPangkat,
                kesatuan: cleanKesatuan,
                employmentType: cleanEmployment,
                externalInstitution: cleanExternal,
                dutyCategory: finalDuty,
                secondaryDutyCategory: finalSec,
                assignedPoskoIds: poskoIds,
                assignedPoskoNames: poskoNames,
                assignedShift: cleanShift,
                updatedAt: serverTimestamp(),
              },
            });
          }

          if (toWrite.length > 0) {
            const nextSigs = { ...cachedSigs };
            for (let i = 0; i < toWrite.length; i += 400) {
              const chunk = toWrite.slice(i, i + 400);
              const batch = writeBatch(db);
              for (const item of chunk) {
                batch.set(doc(db, 'nipDirectory', item.nip), item.data);
                nextSigs[item.nip] = item.sig;
              }
              await batch.commit();
            }
            try {
              window.localStorage.setItem(FS_SIG_STORAGE_KEY, JSON.stringify(nextSigs));
            } catch {
              // ignore storage quota errors
            }
          }
        }
      } catch (err) {
        console.warn('NIP directory sync warning:', err);
      }
    }, 1200);

    return () => window.clearTimeout(timer);
  }, [
    authReady,
    user,
    effectiveIsAdmin,
    isActualAdmin,
    isBootstrappedAdmin,
    centralizedEmployeeMasters,
    allUsers,
    userPrivateInfoByUid,
    activePoskos,
    activeAssignments,
    customEmployees,
    publicOrgOfficials,
  ]);

  // Verify active in-memory NIP session periodically so rejections revoke access immediately
  useEffect(() => {
    if (!nipSession || user) return;
    let active = true;
    const check = async () => {
      const res = await fetchNipSessionMe(nipSession.token);
      if (!active) return;
      if (!res.ok) {
        setNipSession(null);
        showToast(res.error || 'Sesi NIP Anda telah berakhir. Silakan login kembali.');
      } else if (res.account) {
        setNipSession((prev) => (prev ? { ...prev, account: res.account! } : prev));
      }
    };
    void check();
    const timer = window.setInterval(() => void check(), 60 * 1000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [nipSession?.token, user, showToast]);

  const handleApproveNipAccount = useCallback(
    async (id: string) => {
      if (!user) return;
      try {
        const idToken = await user.getIdToken();
        const updated = await approveNipAccount(idToken, id);
        setNipAccounts((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
        showToast(`Akun NIP ${updated.displayName} berhasil disetujui.`);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Gagal menyetujui akun NIP.'
        );
      }
    },
    [user, showToast]
  );

  const handleRejectNipAccount = useCallback(
    async (id: string, reason?: string) => {
      if (!user) return;
      try {
        const idToken = await user.getIdToken();
        const updated = await rejectNipAccount(idToken, id, reason);
        setNipAccounts((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
        showToast(`Akun NIP ${updated.displayName} telah ditolak.`);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Gagal menolak akun NIP.'
        );
      }
    },
    [user, showToast]
  );

  const handleDeleteNipAccount = useCallback(
    async (id: string) => {
      if (!user) return;
      const target = nipAccounts.find((a) => a.id === id);
      try {
        const idToken = await user.getIdToken();
        await deleteNipAccount(idToken, id);
        setNipAccounts((prev) => prev.filter((a) => a.id !== id));
        showToast(`Akun NIP ${target?.displayName || ''} berhasil dihapus permanen.`);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Gagal menghapus akun NIP.'
        );
      }
    },
    [user, nipAccounts, showToast]
  );

  const handleNipSignOut = useCallback(async () => {
    if (nipSession?.token) {
      await logoutNipSession(nipSession.token);
    }
    setNipSession(null);
    showToast('Anda telah keluar dari sesi NIP.');
  }, [nipSession, showToast]);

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

  // Passenger Logs subscription: strictly for verified officers only (blocked in public mode)
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setPassengerLogs([]);
      return;
    }
    const isDisabledAccount = Boolean(userBadge?.isDisabled) && !isBootstrappedAdmin;
    if (isDisabledAccount) {
      setPassengerLogs([]);
      return;
    }

    const passengerQuery = hasDataProcessorAccess
      ? collection(db, 'passengerLogs')
      : query(collection(db, 'passengerLogs'), where('isPublished', '==', true));

    passengerAlertsInitRef.current = false;
    seenPassengerAlertIdsRef.current = new Set();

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

        if (!passengerAlertsInitRef.current) {
          seenPassengerAlertIdsRef.current = new Set(list.map((l) => l.id));
          passengerAlertsInitRef.current = true;
          return;
        }

        const newLogs = list.filter(
          (l) => !seenPassengerAlertIdsRef.current.has(l.id) && l.recordedByUid !== user?.uid
        );
        seenPassengerAlertIdsRef.current = new Set(list.map((l) => l.id));

        if (
          newLogs.length > 0 &&
          user &&
          !isExternalOfficerRef.current &&
          !isPendingOrDisabledRef.current
        ) {
          const latest = newLogs[0];
          const targetPosko = poskosRef.current.find((p) => p.id === latest.poskoId);
          pushRealtimeAlert({
            id: `pax-${latest.id}`,
            category: 'passenger',
            tone: 'info',
            title: `Update Simpul · ${latest.hubName}`,
            subtitle: `${latest.totalPassengers.toLocaleString('id-ID')} pnp · ${latest.vehicleCount.toLocaleString('id-ID')} kend (${latest.reporterName})`,
            timestampLabel: new Date().toLocaleTimeString('id-ID', {
              hour: '2-digit',
              minute: '2-digit',
            }),
            focusTarget: targetPosko
              ? {
                  lat: targetPosko.lat,
                  lng: targetPosko.lng,
                  zoom: 16,
                  label: targetPosko.name,
                }
              : undefined,
          });
          if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
            void showSwNotification({
              title: `Update Simpul · ${latest.hubName}`,
              body: `${latest.totalPassengers.toLocaleString('id-ID')} pnp · ${latest.vehicleCount.toLocaleString('id-ID')} kend (${latest.reporterName})`,
              tag: `pax-${latest.id}`,
              silent: sfxMutedRef.current,
              data: {kind: 'passenger', url: '/'},
            });
          }
        }
      },
      (err) => {
        if (isFirestoreOfflineError(err)) {
          console.warn('Firestore offline saat memuat passengerLogs; menggunakan cache lokal.');
          return;
        }
        if (user) {
          handleFirestoreError(err, OperationType.LIST, 'passengerLogs');
        } else {
          console.warn('Public passengerLogs subscription error:', err);
        }
      }
    );

    return () => unsubPassengerLogs();
  }, [authReady, user, hasDataProcessorAccess, userBadge?.isDisabled, pushRealtimeAlert]);

  const refreshPassengerLogsNow = useCallback(async () => {
    if (!user || !user.emailVerified) return;
    const isDisabledAccount = Boolean(userBadge?.isDisabled) && !isBootstrappedAdmin;
    if (isDisabledAccount) return;
    const passengerQuery = hasDataProcessorAccess
      ? collection(db, 'passengerLogs')
      : query(collection(db, 'passengerLogs'), where('isPublished', '==', true));
    try {
      const snap = await getDocs(passengerQuery);
      const list = snap.docs.map((d) => d.data() as PassengerLog);
      list.sort((a, b) => {
        const dateCmp = (b.logDate || '').localeCompare(a.logDate || '');
        if (dateCmp !== 0) return dateCmp;
        return (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0);
      });
      setPassengerLogs(list);
    } catch (err) {
      if (!isFirestoreOfflineError(err)) {
        console.warn('Gagal menyegarkan passengerLogs secara berkala:', err);
      }
    }
  }, [user, hasDataProcessorAccess, userBadge?.isDisabled, isBootstrappedAdmin]);

  const shiftOptions = useMemo(
    () => getShiftOptionsFromConfig(shiftConfig),
    [shiftConfig]
  );

  const userAssignedRoles = useMemo<OfficerTaskRole[]>(() => {
    if (!userBadge) return [];
    const normName = userBadge.displayName.trim().toLowerCase();
    const normNrp = normalizeOfficialIdDigits(userBadge.nrp || '');
    const roleSet = new Set<OfficerTaskRole>();
    for (const a of activeAssignments) {
      if (!a.isActive) continue;
      const asgNip = normalizeOfficialIdDigits(a.nip || '');
      const nipMatch = isMatchingNormalizedOfficialId({
        idA: asgNip,
        nameA: a.officerName,
        idB: normNrp,
        nameB: userBadge.displayName,
        allowShortExactId: Boolean(a.isBko),
      });
      const hasConflict =
        isFullOfficialIdLength(normNrp) && isFullOfficialIdLength(asgNip) && normNrp !== asgNip;
      const nameMatch =
        !hasConflict && Boolean(normName) && a.officerName.trim().toLowerCase() === normName;
      if (nipMatch || nameMatch) {
        for (const r of getAssignmentRoles(a)) roleSet.add(r);
      }
    }
    return Array.from(roleSet);
  }, [userBadge, activeAssignments]);

  const coordinatorPoskoIds = useMemo<string[]>(() => {
    if (effectiveIsAdmin || !activeRoles.includes('Koordinator Pos')) return [];
    const set = new Set<string>(userBadge?.assignedPoskoIds || []);
    if (userBadge) {
      const normName = userBadge.displayName.trim().toLowerCase();
      const normNrp = normalizeOfficialIdDigits(userBadge.nrp || '');
      for (const a of activeAssignments) {
        if (!a.isActive) continue;
        if (!getAssignmentRoles(a).includes('Koordinator Pos')) continue;
        const asgNip = normalizeOfficialIdDigits(a.nip || '');
        const nipMatch = isMatchingNormalizedOfficialId({
          idA: asgNip,
          nameA: a.officerName,
          idB: normNrp,
          nameB: userBadge.displayName,
          allowShortExactId: Boolean(a.isBko),
        });
        const hasConflict =
          isFullOfficialIdLength(normNrp) && isFullOfficialIdLength(asgNip) && normNrp !== asgNip;
        const nameMatch =
          !hasConflict && Boolean(normName) && a.officerName.trim().toLowerCase() === normName;
        if (nipMatch || nameMatch) {
          set.add(a.poskoId);
        }
      }
    }
    return Array.from(set);
  }, [effectiveIsAdmin, activeRoles, userBadge, activeAssignments]);

  const allMergedChats = useMemo(() => {
    const map = new Map<string, PoskoChatMessage>();
    for (const m of poskoChats) {
      map.set(m.id, m);
    }
    for (const m of directMessages) {
      map.set(m.id, m);
    }
    const merged = Array.from(map.values());
    merged.sort((a, b) => (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0));
    return merged;
  }, [poskoChats, directMessages]);

  const activePoskoChats = useMemo(() => {
    if (!activeOperation) return allMergedChats;
    return allMergedChats.filter((c) => c.operationId === activeOperation.id);
  }, [allMergedChats, activeOperation]);

  // Publish active user presence to /sessionContacts/{userId} for the active session
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified || !userBadge) return;
    const isBkoOnlyExpired =
      !isActualAdmin &&
      !isBootstrappedAdmin &&
      isBkoAccessExpired(userBadge) &&
      rawAssignedUserRoles.every(isBkoDutyCategory);
    const shouldBeActive = Boolean(
      rawCanOperationalChat &&
        !isUserDisabled &&
        !isBkoOnlyExpired &&
        activeOperation?.id &&
        (isActualAdmin || userBadge.profileCompleted)
    );
    const rawAssigned = getUserAssignedPoskos({
      userBadge,
      poskos: activePoskos,
      assignments: activeAssignments,
      isAdmin: isActualAdmin,
    });
    const primaryPosko = rawAssigned[0] || null;
    const cleanName = sanitizeText(
      userBadge.displayName || user.displayName || 'Petugas Dishub Banten',
      FIELD_LIMITS.nameMax
    );
    const cleanRoleLabel = sanitizeText(
      isActualAdmin
        ? 'Admin Posko'
        : rawRolesForChat
            .filter((r) => r !== 'Menunggu Penetapan')
            .map((r) => formatDutyCategoryLabel(r))
            .join(' + ') || 'Petugas Dishub Banten',
      FIELD_LIMITS.senderRoleLabelMax
    );
    const contactPayload = {
      uid: user.uid,
      operationId: activeOperation?.id || '',
      displayName: cleanName.length >= 2 ? cleanName : 'Petugas Dishub Banten',
      firstName: getFirstName(cleanName),
      roleLabel: cleanRoleLabel,
      poskoId: primaryPosko?.id || '',
      poskoCode: sanitizeText(
        isActualAdmin ? 'ADMIN' : primaryPosko?.code || '',
        FIELD_LIMITS.codeMax
      ),
      poskoName: sanitizeText(
        isActualAdmin ? 'Posko Induk' : primaryPosko?.name || '',
        FIELD_LIMITS.nameMax
      ),
      canDataChat: rawCanDataChat,
      canLalinChat: rawCanLalinChat,
      isAdmin: isActualAdmin,
      isActive: shouldBeActive,
    };

    const nextSig = JSON.stringify(contactPayload);
    if (!shouldBeActive && !sessionContactSyncSignatureRef.current) {
      return;
    }
    if (nextSig === sessionContactSyncSignatureRef.current) {
      return;
    }
    sessionContactSyncSignatureRef.current = nextSig;

    void setDoc(
      doc(db, 'sessionContacts', user.uid),
      {
        ...contactPayload,
        updatedAt: serverTimestamp(),
      },
      {merge: true}
    ).catch((err) => {
      if (!isFirestoreOfflineError(err)) {
        console.warn('SessionContact sync warning:', err);
      }
    });
  }, [
    authReady,
    user,
    userBadge,
    isActualAdmin,
    isBootstrappedAdmin,
    rawAssignedUserRoles,
    rawCanOperationalChat,
    isUserDisabled,
    activeOperation?.id,
    activePoskos,
    activeAssignments,
    rawRolesForChat,
    rawCanDataChat,
    rawCanLalinChat,
  ]);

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
    return subscribeBackgroundInterval(() => {
      setPrayerClockNow(new Date());
    }, 15000);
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

  const handleTestPrayerAlert = useCallback(
    (prayerId?: WajibPrayerId) => {
      const targetId = prayerId ?? prayerSchedule.nextPrayer.id;
      const targetEntry = prayerSchedule.wajibEntries.find((w) => w.id === targetId);
      const label = prayerSchedule.location.label;
      const prayerName = targetEntry?.name ?? prayerSchedule.nextPrayer.name;
      const prayerTime = targetEntry?.time ?? prayerSchedule.nextPrayer.time;

      playPrayerTimeNotificationSfx(targetId, {force: true});
      setActivePrayerBanner({
        prayerName,
        time: prayerTime,
        locationLabel: label,
      });
      showToast(
        `Simulasi Adzan ${prayerName} (${prayerTime} ${prayerSchedule.timeZoneLabel}) · ${label}`
      );
    },
    [prayerSchedule, showToast]
  );

  useEffect(() => {
    void syncPrayerScheduleToSw(prayerSchedule, prayerNotifEnabled);
  }, [
    prayerSchedule.dateStr,
    prayerSchedule.location.label,
    prayerSchedule.timeZoneLabel,
    prayerNotifEnabled,
    prayerSchedule,
  ]);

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
    playPrayerTimeNotificationSfx(arrived.id);
    showToast(
      `Waktu Sholat ${arrived.name} (${arrived.time} ${prayerSchedule.timeZoneLabel}) telah tiba untuk ${prayerSchedule.location.label}.`
    );

    void showSwNotification({
      title: `Waktu Sholat ${arrived.name} · ${arrived.time} ${prayerSchedule.timeZoneLabel}`,
      body: `Telah masuk waktu Sholat ${arrived.name} untuk wilayah ${prayerSchedule.location.label}.`,
      tag: arrived.dedupKey,
      requireInteraction: true,
      silent: sfxMuted,
      data: {kind: 'prayer', prayerId: arrived.id, url: '/'},
    });
  }, [prayerSchedule, prayerNotifEnabled, user, showToast, sfxMuted]);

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
    if (user?.uid && sessionContactSyncSignatureRef.current) {
      await updateDoc(doc(db, 'sessionContacts', user.uid), {
        isActive: false,
        updatedAt: serverTimestamp(),
      }).catch(() => undefined);
    }
    sessionContactSyncSignatureRef.current = '';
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
      const normalizedExplicit = payload.effectiveDates
        ? normalizeEffectiveDatesList(payload.effectiveDates, payload.startDate, payload.endDate)
        : [];
      const resolvedEffectiveDates =
        normalizedExplicit.length > 0
          ? normalizedExplicit
          : buildDateRangeList(payload.startDate, payload.endDate, 62);
      const today = getTodayDateString();
      const includesToday = resolvedEffectiveDates.includes(today);

      if (isEdit) {
        await updateDoc(doc(db, 'operations', payload.id), {
          name: payload.name,
          holidayType: payload.holidayType,
          startDate: payload.startDate,
          endDate: payload.endDate,
          ...(resolvedEffectiveDates.length > 0 ? {effectiveDates: resolvedEffectiveDates} : {}),
          status: payload.status,
          updatedAt: serverTimestamp(),
        });
        if (payload.status === 'active') {
          setSelectedOperationId(payload.id);
        }
        if (payload.status === 'active' && includesToday) {
          const opAssignments = poskoAssignments.filter(
            (a) => a.operationId === payload.id && a.isActive !== false
          );
          const hasAnyTodayAssignment = opAssignments.some((a) => {
            const dates = normalizeEffectiveDatesList(a.assignedDates);
            return dates.length === 0 || dates.includes(today);
          });
          if (opAssignments.length > 0 && !hasAnyTodayAssignment) {
            const batch = writeBatch(db);
            for (const a of opAssignments.slice(0, 400)) {
              const prevDates = normalizeEffectiveDatesList(a.assignedDates);
              const nextDates = Array.from(new Set([...prevDates, today]))
                .sort()
                .slice(-62);
              batch.update(doc(db, 'poskoAssignments', a.id), {
                assignedDates: nextDates,
                updatedAt: serverTimestamp(),
              });
            }
            await batch.commit();
          }
        }
        if (payload.status === 'active' && !includesToday) {
          showToast(
            `Kegiatan "${payload.name}" aktif, tetapi hari ini (${today}) di luar tanggal efektif. Klik "Sertakan Hari Ini" di peta agar titik posko langsung tampil.`
          );
        } else {
          showToast(`Kegiatan "${payload.name}" berhasil diperbarui.`);
        }
      } else {
        await setDoc(doc(db, 'operations', payload.id), {
          id: payload.id,
          name: payload.name,
          holidayType: payload.holidayType,
          startDate: payload.startDate,
          endDate: payload.endDate,
          ...(resolvedEffectiveDates.length > 0 ? {effectiveDates: resolvedEffectiveDates} : {}),
          status: payload.status,
          ownerUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setSelectedOperationId(payload.id);
        if (payload.status === 'active' && !includesToday) {
          showToast(
            `Kegiatan "${payload.name}" dibuat, tetapi hari ini (${today}) belum masuk tanggal efektif sehingga titik posko disembunyikan sementara.`
          );
        } else {
          showToast(`Kegiatan "${payload.name}" berhasil ditambahkan.`);
        }
      }
    } catch (err) {
      handleFirestoreError(
        err,
        isEdit ? OperationType.UPDATE : OperationType.CREATE,
        `operations/${payload.id}`
      );
    }
  };

  const handleActivateOperationToday = async (op: Operation) => {
    if (!user || !isActualAdmin) return;
    const today = getTodayDateString();
    const nextStart = op.startDate && op.startDate < today ? op.startDate : today;
    const nextEnd = op.endDate && op.endDate > today ? op.endDate : today;
    const existingEffective = getOperationEffectiveDates(op);
    const nextEffective = Array.from(new Set([...existingEffective, today]))
      .sort()
      .slice(-62);
    try {
      await updateDoc(doc(db, 'operations', op.id), {
        startDate: nextStart,
        endDate: nextEnd,
        effectiveDates: nextEffective,
        status: 'active',
        updatedAt: serverTimestamp(),
      });
      const opAssignments = poskoAssignments.filter(
        (a) => a.operationId === op.id && a.isActive !== false
      );
      const hasAnyTodayAssignment = opAssignments.some((a) => {
        const dates = normalizeEffectiveDatesList(a.assignedDates);
        return dates.length === 0 || dates.includes(today);
      });
      if (opAssignments.length > 0 && !hasAnyTodayAssignment) {
        const batch = writeBatch(db);
        for (const a of opAssignments.slice(0, 400)) {
          const prevDates = normalizeEffectiveDatesList(a.assignedDates);
          const nextDates = Array.from(new Set([...prevDates, today]))
            .sort()
            .slice(-62);
          batch.update(doc(db, 'poskoAssignments', a.id), {
            assignedDates: nextDates,
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      }
      setSelectedOperationId(op.id);
      showToast(
        `Tanggal hari ini (${today}) ditambahkan ke "${op.name}". Titik posko kini tampil di peta.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `operations/${op.id}`);
    }
  };

  const handleActivateAllPoskosInOperation = async (op: Operation) => {
    if (!user || !isActualAdmin) return;
    const inactiveTargets = poskos.filter(
      (p) => p.operationId === op.id && p.isActive === false
    );
    if (inactiveTargets.length === 0) return;
    try {
      const batch = writeBatch(db);
      for (const p of inactiveTargets.slice(0, 400)) {
        batch.update(doc(db, 'poskos', p.id), {
          isActive: true,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      showToast(`${inactiveTargets.length} titik posko pada "${op.name}" diaktifkan kembali.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'poskos');
    }
  };

  const handleSaveFullActivity = async (payload: CreateFullActivityPayload) => {
    if (!user || !isActualAdmin) return;
    const validationErr = validateOperationPayload(payload);
    if (validationErr) {
      showToast(validationErr);
      throw new Error(validationErr);
    }

    const totalAssignments = payload.posList.reduce(
      (sum, p) => sum + p.assignments.length,
      0
    );
    const totalWrites = 1 + payload.posList.length + totalAssignments;

    try {
      const cleanEffectiveDates = normalizeEffectiveDatesList(
        payload.effectiveDates,
        payload.startDate,
        payload.endDate
      );
      const writeOpDoc = (batch: ReturnType<typeof writeBatch>) => {
        batch.set(doc(db, 'operations', payload.id), {
          id: payload.id,
          name: payload.name,
          holidayType: payload.holidayType,
          ...(payload.skNumber ? {skNumber: payload.skNumber} : {}),
          ...(payload.shift1Time ? {shift1Time: payload.shift1Time} : {}),
          ...(payload.shift2Time ? {shift2Time: payload.shift2Time} : {}),
          startDate: payload.startDate,
          endDate: payload.endDate,
          ...(cleanEffectiveDates.length > 0 ? {effectiveDates: cleanEffectiveDates} : {}),
          status: payload.status,
          ownerUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      };

      const posOps: Array<(batch: ReturnType<typeof writeBatch>) => void> = payload.posList.map(
        (pos) => (batch) => {
          batch.set(doc(db, 'poskos', pos.id), {
            id: pos.id,
            operationId: payload.id,
            code: pos.code,
            name: pos.name,
            type: pos.type,
            corridor: pos.corridor,
            lat: pos.lat,
            lng: pos.lng,
            radiusMeters: pos.radiusMeters,
            targetPersonnel: Math.max(pos.targetPersonnel, pos.assignments.length || 1),
            commanderName: pos.commanderName || 'Koordinator Posko',
            isActive: pos.isActive,
            ownerUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      );

      const asgOps: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
      for (const pos of payload.posList) {
        for (const asg of pos.assignments) {
          const roles =
            asg.officerRoles.length > 0 ? asg.officerRoles : [asg.officerRole];
          const cleanDates = Array.isArray(asg.assignedDates)
            ? asg.assignedDates.filter((d) => typeof d === 'string' && d.trim()).slice(0, 62)
            : [];
          asgOps.push((batch) => {
            batch.set(doc(db, 'poskoAssignments', asg.id), {
              id: asg.id,
              operationId: payload.id,
              poskoId: pos.id,
              poskoName: pos.name,
              ...(asg.employeeId ? {employeeId: asg.employeeId} : {}),
              officerName: asg.officerName,
              nip: normalizeOfficialIdDigits(asg.nip || ''),
              officerRole: roles[0],
              officerRoles: roles,
              ...(asg.officialId ? {officialId: asg.officialId} : {}),
              ...(asg.jabatan ? {jabatan: asg.jabatan} : {}),
              ...(asg.unit ? {unit: asg.unit} : {}),
              ...(asg.agency ? {agency: asg.agency} : {}),
              isBko: Boolean(asg.isBko),
              ...(asg.isBko && asg.externalInstitution
                ? {externalInstitution: asg.externalInstitution}
                : {}),
              hubCategory: asg.hubCategory,
              ...(asg.patrolCorridorId ? {patrolCorridorId: asg.patrolCorridorId} : {}),
              ...(asg.patrolCorridorName ? {patrolCorridorName: asg.patrolCorridorName} : {}),
              shift: asg.shift,
              ...(cleanDates.length > 0 ? {assignedDates: cleanDates} : {}),
              ...(asg.notes ? {notes: asg.notes} : {}),
              isActive: true,
              ownerUid: user.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          });
        }
      }

      if (totalWrites <= 400) {
        const batch = writeBatch(db);
        writeOpDoc(batch);
        posOps.forEach((fn) => fn(batch));
        asgOps.forEach((fn) => fn(batch));
        await batch.commit();
      } else {
        // Commit sequentially so Firestore exists(parent) checks always pass across chunks
        const opBatch = writeBatch(db);
        writeOpDoc(opBatch);
        await opBatch.commit();

        const MAX_PER_BATCH = 400;
        for (let i = 0; i < posOps.length; i += MAX_PER_BATCH) {
          const b = writeBatch(db);
          posOps.slice(i, i + MAX_PER_BATCH).forEach((fn) => fn(b));
          await b.commit();
        }
        for (let i = 0; i < asgOps.length; i += MAX_PER_BATCH) {
          const b = writeBatch(db);
          asgOps.slice(i, i + MAX_PER_BATCH).forEach((fn) => fn(b));
          await b.commit();
        }
      }

      setSelectedOperationId(payload.id);
      setCreateActivityPageOpen(false);
      if (payload.posList[0]) {
        setMapFocusTarget({
          lat: payload.posList[0].lat,
          lng: payload.posList[0].lng,
          zoom: 12,
          label: payload.posList[0].name,
        });
      }
      showToast(
        `Kegiatan "${payload.name}" disimpan dengan ${payload.posList.length} Pos dan ${totalAssignments} petugas.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `operations/${payload.id}`);
      throw err;
    }
  };

  const handleDuplicateOperation = async (op: Operation) => {
    if (!user || !isActualAdmin) return;
    setDuplicatingOpId(op.id);
    const newOpId = generateSafeId('ops');
    const newOpName = sanitizeText(`${op.name} (Salinan)`, FIELD_LIMITS.opNameMax);
    try {
      const cleanEffectiveDates = normalizeEffectiveDatesList(
        op.effectiveDates,
        op.startDate,
        op.endDate
      );
      await setDoc(doc(db, 'operations', newOpId), {
        id: newOpId,
        name: newOpName,
        holidayType: op.holidayType,
        ...(op.skNumber ? {skNumber: op.skNumber} : {}),
        ...(op.shift1Time ? {shift1Time: op.shift1Time} : {}),
        ...(op.shift2Time ? {shift2Time: op.shift2Time} : {}),
        startDate: op.startDate,
        endDate: op.endDate,
        ...(cleanEffectiveDates.length > 0 ? {effectiveDates: cleanEffectiveDates} : {}),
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
        const cleanCorridorId = (a.patrolCorridorId || '').trim();
        const cleanCorridorName = (a.patrolCorridorName || '').trim();
        const roles = getAssignmentRoles(a);
        await setDoc(doc(db, 'poskoAssignments', newAsgId), {
          id: newAsgId,
          operationId: newOpId,
          poskoId: mapped.newId,
          poskoName: mapped.name,
          officerName: a.officerName,
          nip: normalizeOfficialIdDigits(a.nip || ''),
          officerRole: a.officerRole,
          officerRoles: roles,
          ...(a.officialId ? {officialId: a.officialId} : {}),
          ...(a.jabatan ? {jabatan: a.jabatan} : {}),
          ...(a.unit ? {unit: a.unit} : {}),
          ...(a.isBko ? {isBko: true} : {}),
          ...(a.externalInstitution ? {externalInstitution: a.externalInstitution} : {}),
          hubCategory: a.hubCategory,
          ...(cleanCorridorId ? {patrolCorridorId: cleanCorridorId} : {}),
          ...(cleanCorridorName ? {patrolCorridorName: cleanCorridorName} : {}),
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

  const syncPoskoNameAcrossRelatedDocs = async (
    poskoId: string,
    nextName: string,
    skipAssignmentIds?: Set<string>
  ): Promise<{syncedCount: number; warning: string | null}> => {
    const MAX_OPS_PER_BATCH = 400;
    const MAX_TOTAL_BATCHES = 5;
    const targets: Array<{ref: ReturnType<typeof doc>}> = [];

    for (const asg of poskoAssignments) {
      if (asg.poskoId === poskoId && asg.poskoName !== nextName && !skipAssignmentIds?.has(asg.id)) {
        targets.push({ref: doc(db, 'poskoAssignments', asg.id)});
      }
    }
    for (const att of attendances) {
      if (att.poskoId === poskoId && att.poskoName !== nextName) {
        targets.push({ref: doc(db, 'attendances', att.id)});
      }
    }
    for (const log of passengerLogs) {
      if (log.poskoId === poskoId && log.poskoName !== nextName) {
        targets.push({ref: doc(db, 'passengerLogs', log.id)});
      }
    }

    if (targets.length === 0) {
      return {syncedCount: 0, warning: null};
    }

    const maxDocsToSync = MAX_OPS_PER_BATCH * MAX_TOTAL_BATCHES;
    const truncated = targets.length > maxDocsToSync;
    const boundedTargets = truncated ? targets.slice(0, maxDocsToSync) : targets;
    let syncedCount = 0;

    try {
      for (let i = 0; i < boundedTargets.length; i += MAX_OPS_PER_BATCH) {
        const chunk = boundedTargets.slice(i, i + MAX_OPS_PER_BATCH);
        const batch = writeBatch(db);
        for (const item of chunk) {
          batch.update(item.ref, {
            poskoName: nextName,
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
        syncedCount += chunk.length;
      }

      if (truncated) {
        return {
          syncedCount,
          warning: `Jumlah dokumen terkait terlalu banyak (${targets.length}); ${syncedCount} salinan nama disinkronkan.`,
        };
      }
      return {syncedCount, warning: null};
    } catch (err) {
      console.warn('Sinkronisasi poskoName pada dokumen terkait terkendala:', err);
      return {
        syncedCount,
        warning: 'Sebagian salinan nama pada dokumen terkait gagal disinkronkan.',
      };
    }
  };

  const handleInlineUpdatePosko = async (
    posko: Posko,
    updates: PoskoInlineUpdatePayload
  ): Promise<void> => {
    if (!user || !isActualAdmin || !effectiveIsAdmin) {
      throw new Error('Hanya Admin yang dapat mengubah data Pos Pam.');
    }

    const nameChanged = updates.name !== posko.name;
    try {
      await updateDoc(doc(db, 'poskos', posko.id), {
        name: updates.name,
        corridor: updates.corridor,
        commanderName: updates.commanderName,
        lat: updates.lat,
        lng: updates.lng,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `poskos/${posko.id}`);
    }

    if (nameChanged) {
      const syncResult = await syncPoskoNameAcrossRelatedDocs(posko.id, updates.name);
      if (syncResult.warning) {
        showToast(`Pos ${updates.name} diperbarui. Peringatan: ${syncResult.warning}`);
        return;
      }
    }

    showToast(`Pos ${updates.name} diperbarui`);
  };

  const handleMovePoskoCoords = useCallback(
    async (posko: Posko, lat: number, lng: number): Promise<void> => {
      if (!user || !isActualAdmin || !effectiveIsAdmin) {
        showToast('Hanya Admin yang dapat menggeser titik geotag di peta.');
        return;
      }
      const clampedLat = clampLat(lat);
      const clampedLng = clampLng(lng);
      try {
        await updateDoc(doc(db, 'poskos', posko.id), {
          lat: clampedLat,
          lng: clampedLng,
          updatedAt: serverTimestamp(),
        });
        showToast(
          `Geotag ${posko.code} (${posko.name}) digeser ke ${clampedLat.toFixed(5)}, ${clampedLng.toFixed(5)}`
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `poskos/${posko.id}`);
      }
    },
    [user, isActualAdmin, effectiveIsAdmin, showToast]
  );

  const handleMoveRailwayPointCoords = useCallback(
    async (input: {
      pointId: string;
      pointKind: 'pjl' | 'station';
      targetKey: string;
      label: string;
      lat: number;
      lng: number;
    }): Promise<void> => {
      if (!user || !isActualAdmin || !effectiveIsAdmin) {
        showToast('Hanya Admin yang dapat menggeser titik geotag rel/PJL.');
        return;
      }
      const clampedLat = clampLat(input.lat);
      const clampedLng = clampLng(input.lng);
      const safeLabel = sanitizeText(input.label, 100);
      const ref = doc(db, 'railwayPointOverrides', input.pointId);
      try {
        const existingSnap = await getDoc(ref);
        if (existingSnap.exists()) {
          await updateDoc(ref, {
            ...(safeLabel.length >= 2 ? {label: safeLabel} : {}),
            lat: clampedLat,
            lng: clampedLng,
            isActive: true,
            updatedByUid: user.uid,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            id: input.pointId,
            pointKind: input.pointKind,
            targetKey: sanitizeText(input.targetKey, 48),
            ...(safeLabel.length >= 2 ? {label: safeLabel} : {}),
            lat: clampedLat,
            lng: clampedLng,
            isActive: true,
            updatedByUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        showToast(
          `Geotag ${input.label} disesuaikan ke ${clampedLat.toFixed(5)}, ${clampedLng.toFixed(5)}`
        );
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.WRITE,
          `railwayPointOverrides/${input.pointId}`
        );
      }
    },
    [user, isActualAdmin, effectiveIsAdmin, showToast]
  );

  const handleResetRailwayPointCoords = useCallback(
    async (pointId: string, label: string): Promise<void> => {
      if (!user || !isActualAdmin || !effectiveIsAdmin) {
        showToast('Hanya Admin yang dapat mereset geotag ke titik awal.');
        return;
      }
      try {
        await deleteDoc(doc(db, 'railwayPointOverrides', pointId));
        showToast(`Geotag ${label} dikembalikan ke koordinat awal.`);
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.DELETE,
          `railwayPointOverrides/${pointId}`
        );
      }
    },
    [user, isActualAdmin, effectiveIsAdmin, showToast]
  );

  const handleSaveAsdpScheduleOverride = useCallback(
    async (input: SaveAsdpScheduleOverrideInput): Promise<void> => {
      if (!user || !isActualAdmin || !effectiveIsAdmin) {
        showToast('Hanya Admin yang dapat memperbarui jadwal ASDP secara manual.');
        return;
      }
      const cleanName = sanitizeText(input.vesselName, 80);
      const dermagaNumber = Math.max(1, Math.min(7, Math.round(input.dermagaNumber)));
      if (
        cleanName.length < 3 ||
        !isValidHhMm24(input.dockingTime) ||
        !isValidHhMm24(input.departureTime) ||
        !isValidHhMm24(input.arrivalTime)
      ) {
        showToast('Format jadwal ASDP tidak valid.');
        return;
      }
      const ref = doc(db, 'asdpScheduleOverrides', input.tripId);
      try {
        const existingSnap = await getDoc(ref);
        if (existingSnap.exists()) {
          await updateDoc(ref, {
            vesselName: cleanName,
            dermagaNumber,
            serviceType: input.serviceType,
            dockingTime: input.dockingTime.trim(),
            departureTime: input.departureTime.trim(),
            arrivalTime: input.arrivalTime.trim(),
            isActive: true,
            updatedByUid: user.uid,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            id: input.tripId,
            vesselName: cleanName,
            dermagaNumber,
            serviceType: input.serviceType,
            dockingTime: input.dockingTime.trim(),
            departureTime: input.departureTime.trim(),
            arrivalTime: input.arrivalTime.trim(),
            isActive: true,
            updatedByUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        showToast(
          `Jadwal ${cleanName} (D${dermagaNumber}) diperbarui: ETD ${input.departureTime} · ETA ${input.arrivalTime}`
        );
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.WRITE,
          `asdpScheduleOverrides/${input.tripId}`
        );
      }
    },
    [user, isActualAdmin, effectiveIsAdmin, showToast]
  );

  const handleResetAsdpScheduleOverride = useCallback(
    async (tripId: string, vesselName: string): Promise<void> => {
      if (!user || !isActualAdmin || !effectiveIsAdmin) {
        showToast('Hanya Admin yang dapat mereset jadwal ASDP.');
        return;
      }
      try {
        await deleteDoc(doc(db, 'asdpScheduleOverrides', tripId));
        showToast(`Jadwal ${vesselName} dikembalikan ke jadwal master default.`);
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.DELETE,
          `asdpScheduleOverrides/${tripId}`
        );
      }
    },
    [user, isActualAdmin, effectiveIsAdmin, showToast]
  );

  const handleSavePosko = async (
    payload: PoskoFormPayload,
    isEdit: boolean,
    draftAssignments: PoskoAssignmentDraft[]
  ) => {
    if (!user) return;
    const prevName = isEdit ? poskos.find((p) => p.id === payload.id)?.name : undefined;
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
      const updatedAssignmentIds = new Set<string>();

      for (const oldItem of existingForPosko) {
        if (!keepIds.has(oldItem.id)) {
          await deleteDoc(doc(db, 'poskoAssignments', oldItem.id));
        }
      }

      for (const draft of draftAssignments) {
        const existingItem = existingForPosko.find((a) => a.id === draft.id);
        const draftRoles =
          draft.officerRoles && draft.officerRoles.length > 0
            ? draft.officerRoles
            : [draft.officerRole];
        const isPatrolRole = draftRoles.includes('Petugas Patroli');
        const isBkoRole = Boolean(draft.isBko || draftRoles.includes('Petugas BKO'));
        const cleanCorridorId = isPatrolRole ? (draft.patrolCorridorId || '').trim() : '';
        const cleanCorridorName = isPatrolRole
          ? sanitizeText(draft.patrolCorridorName || '', FIELD_LIMITS.corridorMax)
          : '';
        const cleanOfficialId = sanitizeText(draft.officialId || '', 80);
        const cleanJabatan = sanitizeText(draft.jabatan || '', 120);
        const cleanUnit = sanitizeText(draft.unit || '', 120);
        const cleanExtInstitution = isBkoRole
          ? sanitizeText(draft.externalInstitution || '', FIELD_LIMITS.institutionMax)
          : '';

        if (existingItem) {
          updatedAssignmentIds.add(draft.id);
          await updateDoc(doc(db, 'poskoAssignments', draft.id), {
            poskoName: payload.name,
            ...(draft.employeeId ? {employeeId: draft.employeeId} : {}),
            officerName: draft.officerName,
            nip: normalizeOfficialIdDigits(draft.nip || ''),
            officerRole: draftRoles[0],
            officerRoles: draftRoles,
            officialId: cleanOfficialId,
            jabatan: cleanJabatan,
            unit: cleanUnit,
            isBko: isBkoRole,
            externalInstitution: cleanExtInstitution,
            hubCategory: draft.hubCategory,
            ...(cleanCorridorId
              ? {patrolCorridorId: cleanCorridorId}
              : existingItem.patrolCorridorId
                ? {patrolCorridorId: ''}
                : {}),
            ...(cleanCorridorName
              ? {patrolCorridorName: cleanCorridorName}
              : existingItem.patrolCorridorName
                ? {patrolCorridorName: ''}
                : {}),
            shift: draft.shift,
            ...(Array.isArray(draft.assignedDates) ? {assignedDates: draft.assignedDates} : {}),
            ...(typeof draft.notes === 'string' ? {notes: draft.notes} : {}),
            isActive: true,
            updatedAt: serverTimestamp(),
          });
        } else {
          updatedAssignmentIds.add(draft.id);
          await setDoc(doc(db, 'poskoAssignments', draft.id), {
            id: draft.id,
            operationId: payload.operationId,
            poskoId: payload.id,
            poskoName: payload.name,
            ...(draft.employeeId ? {employeeId: draft.employeeId} : {}),
            officerName: draft.officerName,
            nip: normalizeOfficialIdDigits(draft.nip || ''),
            officerRole: draftRoles[0],
            officerRoles: draftRoles,
            ...(cleanOfficialId ? {officialId: cleanOfficialId} : {}),
            ...(cleanJabatan ? {jabatan: cleanJabatan} : {}),
            ...(cleanUnit ? {unit: cleanUnit} : {}),
            isBko: isBkoRole,
            ...(cleanExtInstitution ? {externalInstitution: cleanExtInstitution} : {}),
            hubCategory: draft.hubCategory,
            ...(cleanCorridorId ? {patrolCorridorId: cleanCorridorId} : {}),
            ...(cleanCorridorName ? {patrolCorridorName: cleanCorridorName} : {}),
            shift: draft.shift,
            ...(Array.isArray(draft.assignedDates) ? {assignedDates: draft.assignedDates} : {}),
            ...(draft.notes ? {notes: draft.notes} : {}),
            isActive: true,
            ownerUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }

      if (isEdit && prevName && prevName !== payload.name) {
        await syncPoskoNameAcrossRelatedDocs(payload.id, payload.name, updatedAssignmentIds);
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
    if (!effectiveIsAdmin) {
      const {passengerInputPoskos: allowedPoskos} = getUserAssignedPassengerPoskos({
        userBadge,
        poskos: activePoskos,
        assignments: activeAssignments,
        isAdmin: false,
        hasFullHubRole: hasFullHubInputRole,
      });
      if (!allowedPoskos.some((p) => p.id === payload.poskoId)) {
        const blockedMsg =
          allowedPoskos.length === 0
            ? 'Lokasi penugasan Anda belum ditetapkan oleh Admin Posko.'
            : `Anda hanya dapat mengisi data di lokasi penugasan Anda (${allowedPoskos.map((p) => p.name).join(', ')}).`;
        showToast(blockedMsg);
        throw new Error(blockedMsg);
      }
    }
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
          ...(effectiveIsAdmin ? {reporterName: payload.reporterName} : {}),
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

  const handleSavePassengerLogsBatch = async (payloads: PassengerLogFormPayload[]) => {
    if (!user || payloads.length === 0) return;
    if (!effectiveIsAdmin) {
      const {passengerInputPoskos: allowedPoskos} = getUserAssignedPassengerPoskos({
        userBadge,
        poskos: activePoskos,
        assignments: activeAssignments,
        isAdmin: false,
        hasFullHubRole: hasFullHubInputRole,
      });
      const invalidRow = payloads.find((p) => !allowedPoskos.some((a) => a.id === p.poskoId));
      if (invalidRow) {
        const blockedMsg =
          allowedPoskos.length === 0
            ? 'Lokasi penugasan Anda belum ditetapkan oleh Admin Posko.'
            : `Lokasi "${invalidRow.hubName}" berada di luar titik penugasan Anda (${allowedPoskos.map((p) => p.name).join(', ')}).`;
        showToast(blockedMsg);
        throw new Error(blockedMsg);
      }
    }

    try {
      const chunkSize = 400;
      for (let i = 0; i < payloads.length; i += chunkSize) {
        const chunk = payloads.slice(i, i + chunkSize);
        const batch = writeBatch(db);
        for (const payload of chunk) {
          batch.set(doc(db, 'passengerLogs', payload.id), {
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
        await batch.commit();
      }
      showToast(`${payloads.length} laporan penumpang berhasil disimpan sekaligus.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'passengerLogs/batch');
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

      const isPermDenied = (e: unknown): boolean => {
        const code = String((e as {code?: string} | null)?.code || '').toLowerCase();
        const msg = (e instanceof Error ? e.message : String(e || '')).toLowerCase();
        return (
          code === 'permission-denied' ||
          msg.includes('permission-denied') ||
          msg.includes('missing or insufficient permissions')
        );
      };

      if (!user.emailVerified) {
        throw new Error(
          'Email akun Google Anda belum terverifikasi. Keluar lalu masuk kembali dengan akun Google yang aktif.'
        );
      }
      if (userBadge?.isDisabled) {
        throw new Error(
          'Akun Anda sedang dinonaktifkan oleh Admin Posko. Hubungi Admin untuk mengaktifkan kembali.'
        );
      }
      if (!isActualAdmin && isBkoAccessExpired(userBadge)) {
        throw new Error(
          'Masa tugas BKO Anda sudah berakhir. Hubungi Admin Posko untuk memperpanjang jadwal.'
        );
      }

      const cleanOperationId = sanitizeText(payload.operationId || activeOperation?.id || '', FIELD_LIMITS.uidMax);
      const cleanPoskoId = sanitizeText(payload.poskoId || '', FIELD_LIMITS.uidMax);
      if (!cleanOperationId) {
        throw new Error('Kegiatan/Operasi aktif belum ditemukan. Muat ulang aplikasi atau hubungi Admin.');
      }
      if (!cleanPoskoId) {
        throw new Error('Titik Posko tugas belum dipilih. Pastikan jadwal/posko aktif tersedia.');
      }

      const {
        patrolCorridorName: rawCorridorName,
        validationMode: rawValidationMode,
        attendanceTaskRole: rawAttendanceTaskRole,
        startLat: rawStartLat,
        startLng: rawStartLng,
        distanceMovedMeters: rawDistanceMoved,
        driveFileUrl: _ignoredDriveUrl,
        ...basePayload
      } = payload;
      const cleanPatrolCorridorName = rawCorridorName
        ? sanitizeText(rawCorridorName, FIELD_LIMITS.corridorMax)
        : '';
      const rawPoskoName = sanitizeText(basePayload.poskoName || '', FIELD_LIMITS.nameMax);
      const cleanPoskoName = rawPoskoName.length >= 2 ? rawPoskoName : 'Posko Dishub Banten';
      const rawOfficerName = sanitizeText(
        basePayload.officerName || userBadge?.displayName || 'Petugas Dishub Banten',
        FIELD_LIMITS.nameMax
      );
      const cleanOfficerName = rawOfficerName.length >= 2 ? rawOfficerName : 'Petugas Dishub Banten';
      const cleanNrp = normalizeOfficialIdDigits(basePayload.nrp || '').slice(0, FIELD_LIMITS.nrpMax);
      const cleanPangkat = sanitizeText(basePayload.pangkat || '', FIELD_LIMITS.pangkatMax);
      const cleanShift = sanitizeText(basePayload.shift || 'Shift 1 (09:00-21:00)', 80) || 'Shift 1 (09:00-21:00)';
      const cleanNotes = sanitizeText(basePayload.notes || '', FIELD_LIMITS.notesMax);
      const cleanCapturedAtIso = sanitizeText(
        basePayload.capturedAtIso || new Date().toISOString(),
        FIELD_LIMITS.capturedAtMax
      );
      const cleanCheckInDate = sanitizeText(
        basePayload.checkInDate || getTodayDateString(),
        FIELD_LIMITS.dateMax
      );
      const safeAccuracy = Number.isFinite(basePayload.accuracyMeters)
        ? Math.max(0, Math.min(FIELD_LIMITS.accuracyMax, Math.round(basePayload.accuracyMeters)))
        : 0;
      const safeDistancePosko = Number.isFinite(basePayload.distanceFromPoskoMeters)
        ? Math.max(0, Math.min(FIELD_LIMITS.distanceMax, Math.round(basePayload.distanceFromPoskoMeters)))
        : 0;
      const safeDistanceMoved =
        typeof rawDistanceMoved === 'number' && Number.isFinite(rawDistanceMoved)
          ? Math.max(0, Math.min(FIELD_LIMITS.distanceMax, Math.round(rawDistanceMoved)))
          : 0;
      const safeDriveUrl =
        driveFileUrl && driveFileUrl.startsWith('https://')
          ? driveFileUrl.slice(0, FIELD_LIMITS.urlMax)
          : '';
      const safeTaskRole = rawAttendanceTaskRole
        ? normalizeDutyCategory(rawAttendanceTaskRole, userBadge?.role)
        : undefined;
      const safeVerificationStatus =
        isActualAdmin && payload.verificationStatus === 'Ditolak' ? 'Ditolak' : 'Disetujui';
      const safeVerificationNote = isActualAdmin
        ? sanitizeText(payload.verificationNote || '', FIELD_LIMITS.notesMax)
        : '';

      const attendanceDocRef = doc(db, 'attendances', payload.id);
      const attendanceWritePayload = {
        ...basePayload,
        operationId: cleanOperationId,
        poskoId: cleanPoskoId,
        poskoName: cleanPoskoName,
        userId: isActualAdmin ? basePayload.userId || user.uid : user.uid,
        officerName: cleanOfficerName,
        nrp: cleanNrp,
        pangkat: cleanPangkat,
        kesatuan: normalizeKesatuan(basePayload.kesatuan),
        shift: cleanShift,
        accuracyMeters: safeAccuracy,
        distanceFromPoskoMeters: safeDistancePosko,
        capturedAtIso: cleanCapturedAtIso,
        notes: cleanNotes,
        checkInDate: cleanCheckInDate,
        ...(cleanPatrolCorridorName ? {patrolCorridorName: cleanPatrolCorridorName} : {}),
        ...(rawValidationMode ? {validationMode: rawValidationMode} : {}),
        ...(safeTaskRole ? {attendanceTaskRole: safeTaskRole} : {}),
        startLat: typeof rawStartLat === 'number' && Number.isFinite(rawStartLat) ? clampLat(rawStartLat) : clampLat(payload.lat),
        startLng: typeof rawStartLng === 'number' && Number.isFinite(rawStartLng) ? clampLng(rawStartLng) : clampLng(payload.lng),
        distanceMovedMeters: safeDistanceMoved,
        driveFileUrl: safeDriveUrl,
        verificationStatus: safeVerificationStatus,
        verificationNote: safeVerificationNote,
        recordedByUid: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      try {
        await setDoc(attendanceDocRef, attendanceWritePayload);
      } catch (firstErr) {
        if (!isPermDenied(firstErr)) throw firstErr;
        // Refresh token claims once in case the session token was stale
        await user.getIdToken(true).catch(() => undefined);
        try {
          await setDoc(attendanceDocRef, {
            ...attendanceWritePayload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (retryErr) {
          if (isPermDenied(retryErr)) {
            const [userSnap, opSnap, poskoSnap] = await Promise.all([
              getDocFromServer(doc(db, 'users', user.uid)).catch(() => null),
              getDocFromServer(doc(db, 'operations', cleanOperationId)).catch(() => null),
              getDocFromServer(doc(db, 'poskos', cleanPoskoId)).catch(() => null),
            ]);
            const uData = userSnap?.exists() ? (userSnap.data() as Record<string, unknown>) : null;
            if (uData?.isDisabled === true) {
              throw new Error(
                'Akun Anda sedang dinonaktifkan oleh Admin Posko. Hubungi Admin untuk mengaktifkan kembali.'
              );
            }
            if (opSnap && !opSnap.exists()) {
              throw new Error(
                'Kegiatan/Operasi yang dipilih sudah tidak tersedia di server. Muat ulang aplikasi lalu coba absen kembali.'
              );
            }
            if (poskoSnap && !poskoSnap.exists()) {
              throw new Error(
                'Titik Posko yang dipilih sudah tidak tersedia di server. Muat ulang aplikasi lalu coba absen kembali.'
              );
            }
            throw new Error(
              `Izin penyimpanan absensi ditolak oleh database untuk akun ${user.email || user.uid}. Pastikan akun aktif, masa tugas BKO masih berlaku, dan data Posko/Shift valid. Hubungi Admin Posko jika masih muncul.`
            );
          }
          throw retryErr;
        }
      }

      setMapFocusTarget({
        lat: payload.lat,
        lng: payload.lng,
        zoom: 17,
        label: cleanOfficerName,
      });

      const statusNotes = [
        'tersimpan di Galeri Lokal',
        uploadedToDrive ? 'tersimpan di Google Drive Anda' : '',
      ]
        .filter(Boolean)
        .join(' & ');

      showToast(
        checkInMode === 'activity_report'
          ? `Bukti kegiatan ${cleanOfficerName} ${statusNotes}.`
          : `Absensi ${cleanOfficerName} ${statusNotes}.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `attendances/${payload.id}`);
    }
  };

  const handleUpdateAttendanceStatus = async (att: Attendance, nextStatus: DutyStatus) => {
    setUpdatingAttendanceId(att.id);
    try {
      const updatePayload: Record<string, unknown> = {
        dutyStatus: nextStatus,
        updatedAt: serverTimestamp(),
      };

      if (
        nextStatus === 'Selesai Tugas' &&
        typeof navigator !== 'undefined' &&
        navigator.geolocation
      ) {
        try {
          const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, {
              enableHighAccuracy: true,
              timeout: 3500,
              maximumAge: 10000,
            });
          });
          const endLat = clampLat(pos.coords.latitude);
          const endLng = clampLng(pos.coords.longitude);
          const endAcc = Math.min(FIELD_LIMITS.accuracyMax, Math.round(pos.coords.accuracy || 15));
          const posko = poskos.find((p) => p.id === att.poskoId);
          const distFromPosko = posko
            ? calculateDistanceMeters(endLat, endLng, posko.lat, posko.lng)
            : att.distanceFromPoskoMeters;
          const anchorLat = typeof att.startLat === 'number' ? att.startLat : att.lat;
          const anchorLng = typeof att.startLng === 'number' ? att.startLng : att.lng;
          const movedMeters = calculateDistanceMeters(anchorLat, anchorLng, endLat, endLng);
          const isMobileFree =
            att.validationMode === 'mobile_banten' ||
            isMobileUnrestrictedRole(att.attendanceTaskRole);

          let geofenceValid = posko ? distFromPosko <= posko.radiusMeters : att.geofenceValid;
          let nextValidationMode = att.validationMode;
          if (att.validationMode === 'patrol_corridor' || att.attendanceTaskRole === 'Petugas Patroli') {
            const patrolRes = validatePatrolLocation({
              lat: endLat,
              lng: endLng,
              accuracyMeters: endAcc,
              anchorPosko: posko || null,
              patrolCorridorName: att.patrolCorridorName || posko?.corridor,
            });
            geofenceValid = patrolRes.valid;
            nextValidationMode = patrolRes.validationMode;
          } else if (isMobileFree) {
            const mobileRes = validateMobileBantenLocation({
              lat: endLat,
              lng: endLng,
              accuracyMeters: endAcc,
              anchorPosko: posko || null,
              taskRoleLabel: att.attendanceTaskRole || 'Petugas Mobile',
            });
            geofenceValid = mobileRes.valid;
            nextValidationMode = mobileRes.validationMode;
          }

          updatePayload.lat = endLat;
          updatePayload.lng = endLng;
          updatePayload.accuracyMeters = endAcc;
          updatePayload.coordSource = 'gps';
          updatePayload.distanceFromPoskoMeters = distFromPosko;
          updatePayload.distanceMovedMeters = movedMeters;
          updatePayload.geofenceValid = geofenceValid;
          if (nextValidationMode) {
            updatePayload.validationMode = nextValidationMode;
          }
        } catch {
          // Keep status transition non-blocking when GPS times out
        }
      }

      try {
        await updateDoc(doc(db, 'attendances', att.id), updatePayload);
      } catch (firstErr) {
        const msg = (firstErr instanceof Error ? firstErr.message : String(firstErr || '')).toLowerCase();
        const code = String((firstErr as {code?: string} | null)?.code || '').toLowerCase();
        const isPerm =
          code === 'permission-denied' ||
          msg.includes('permission-denied') ||
          msg.includes('missing or insufficient permissions');
        if (!isPerm || !user) throw firstErr;
        await user.getIdToken(true).catch(() => undefined);
        await updateDoc(doc(db, 'attendances', att.id), {
          ...updatePayload,
          updatedAt: serverTimestamp(),
        });
      }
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
      const anchorLat = typeof att.startLat === 'number' ? att.startLat : att.lat;
      const anchorLng = typeof att.startLng === 'number' ? att.startLng : att.lng;
      const distanceMovedMeters = calculateDistanceMeters(anchorLat, anchorLng, newLat, newLng);

      const attNormNip = normalizeOfficialIdDigits(att.nrp || '');
      const matchedAsg = poskoAssignments.find(
        (a) =>
          a.isActive &&
          a.poskoId === att.poskoId &&
          (isMatchingNormalizedOfficialId({
            idA: attNormNip,
            nameA: att.officerName,
            idB: a.nip,
            nameB: a.officerName,
            allowShortExactId: Boolean(a.isBko),
          }) ||
            a.officerName.trim().toLowerCase() === att.officerName.trim().toLowerCase())
      );
      const isPatrolRecord =
        att.validationMode === 'patrol_corridor' ||
        Boolean(att.patrolCorridorName) ||
        att.attendanceTaskRole === 'Petugas Patroli' ||
        matchedAsg?.officerRole === 'Petugas Patroli';
      const isMobileFreeRecord =
        att.validationMode === 'mobile_banten' ||
        isMobileUnrestrictedRole(att.attendanceTaskRole);

      let geofenceValid = posko ? dist <= posko.radiusMeters : att.geofenceValid;
      let nextValidationMode = att.validationMode;
      if (isPatrolRecord) {
        const patrolRes = validatePatrolLocation({
          lat: newLat,
          lng: newLng,
          accuracyMeters: newAcc,
          anchorPosko: posko || null,
          patrolCorridorId: matchedAsg?.patrolCorridorId,
          patrolCorridorName:
            att.patrolCorridorName || matchedAsg?.patrolCorridorName || posko?.corridor,
        });
        geofenceValid = patrolRes.valid;
        nextValidationMode = patrolRes.validationMode;
      } else if (isMobileFreeRecord) {
        const mobileRes = validateMobileBantenLocation({
          lat: newLat,
          lng: newLng,
          accuracyMeters: newAcc,
          anchorPosko: posko || null,
          taskRoleLabel: att.attendanceTaskRole || 'Petugas Mobile',
        });
        geofenceValid = mobileRes.valid;
        nextValidationMode = mobileRes.validationMode;
      }

      await updateDoc(doc(db, 'attendances', att.id), {
        lat: newLat,
        lng: newLng,
        accuracyMeters: newAcc,
        coordSource: 'gps',
        distanceFromPoskoMeters: dist,
        distanceMovedMeters,
        geofenceValid,
        ...(nextValidationMode ? {validationMode: nextValidationMode} : {}),
        updatedAt: serverTimestamp(),
      });
      setMapFocusTarget({lat: newLat, lng: newLng, zoom: 17, label: att.officerName});
      showToast(
        `Koordinat GPS ${att.officerName} diperbarui (gerak ${Math.round(distanceMovedMeters)} m).`
      );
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
          const fallbackOp =
            operations.find((o) => o.id !== op.id && o.status === 'active') || null;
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
    if (!user) return;
    const canVerifyHere = isActualAdmin || coordinatorPoskoIds.includes(att.poskoId);
    if (!canVerifyHere) return;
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
      secondaryDutyCategory?: DutyCategory | '';
      assignedPoskoIds?: string[];
      bkoStartDate?: string;
      bkoEndDate?: string;
      kesatuan: Kesatuan;
      pangkat: string;
      nrp: string;
      externalInstitution?: string;
    }
  ) => {
    if (!user || !isActualAdmin) return;
    // Non-bootstrapped Admin Posko cannot modify Admin/komandan accounts or grant Admin roles.
    const isTargetAdmin =
      targetUser.role === 'komandan' ||
      targetUser.dutyCategory === 'Admin Posko' ||
      targetUser.dutyCategory === 'Koordinator Admin';
    const isGrantingAdmin =
      updates.role === 'komandan' ||
      updates.dutyCategory === 'Admin Posko' ||
      updates.dutyCategory === 'Koordinator Admin' ||
      updates.secondaryDutyCategory === 'Admin Posko' ||
      updates.secondaryDutyCategory === 'Koordinator Admin';
    if (!isBootstrappedAdmin && (isTargetAdmin || isGrantingAdmin)) {
      showToast('Hanya Admin Utama yang dapat mengubah atau menetapkan akun Admin Posko.');
      return;
    }

    try {
      const wasPending = targetUser.dutyCategory === 'Menunggu Penetapan';
      const effectiveNrp = normalizeOfficialIdDigits(updates.nrp || targetUser.nrp || '');
      const opMatch = matchOfficerActiveOperationTask({
        nrp: effectiveNrp,
        displayName: targetUser.displayName,
        poskos: activePoskos,
        assignments: activeAssignments,
        customEmployees,
        orgOfficials: adminOrgOfficials,
      });

      const resolvedDutyCategory: DutyCategory =
        wasPending && updates.dutyCategory === 'Menunggu Penetapan'
          ? opMatch.suggestedDutyCategory
          : updates.dutyCategory;
      const requestedSecondary =
        wasPending && updates.dutyCategory === 'Menunggu Penetapan' && !updates.secondaryDutyCategory
          ? opMatch.suggestedSecondaryDutyCategory
          : updates.secondaryDutyCategory;
      const cleanSecondary: DutyCategory | '' =
        requestedSecondary &&
        requestedSecondary !== 'Menunggu Penetapan' &&
        requestedSecondary !== resolvedDutyCategory &&
        updates.role !== 'komandan'
          ? requestedSecondary
          : '';
      const safeRole: UserRole =
        isBootstrappedAdmin && updates.role === 'komandan' ? 'komandan' : 'petugas';
      const hasBkoRole =
        isBkoDutyCategory(resolvedDutyCategory) ||
        (Boolean(cleanSecondary) && isBkoDutyCategory(cleanSecondary));

      const cleanBkoStart = hasBkoRole ? (updates.bkoStartDate || '').trim() : '';
      const cleanBkoEnd = hasBkoRole ? (updates.bkoEndDate || '').trim() : '';
      const bkoExpiryDate = hasBkoRole ? computeBkoEndOfDayDate(cleanBkoEnd) : null;
      const rawAssignedIds = Array.isArray(updates.assignedPoskoIds)
        ? updates.assignedPoskoIds
        : [];
      const includeKoordinator =
        resolvedDutyCategory === 'Koordinator Pos' || cleanSecondary === 'Koordinator Pos';
      const mergedAssignedIds =
        includeKoordinator && rawAssignedIds.length === 0 && wasPending
          ? opMatch.suggestedAssignedPoskoIds
          : rawAssignedIds;
      const cleanAssignedPoskoIds = includeKoordinator
        ? Array.from(
            new Set(mergedAssignedIds.map((id) => id.trim()).filter(Boolean))
          ).slice(0, 20)
        : [];
      const resolvedPangkat = sanitizeText(
        updates.pangkat.trim() ||
          targetUser.pangkat?.trim() ||
          (wasPending ? opMatch.suggestedPangkat : '') ||
          (resolvedDutyCategory !== 'Menunggu Penetapan' ? 'Petugas Operasional' : ''),
        FIELD_LIMITS.pangkatMax
      );
      const shouldMarkProfileCompleted =
        resolvedDutyCategory !== 'Menunggu Penetapan' &&
        Boolean(targetUser.photoDataUrl) &&
        Boolean(effectiveNrp);

      const nextPayload: Record<string, unknown> = {
        role: safeRole,
        dutyCategory: resolvedDutyCategory,
        secondaryDutyCategory: cleanSecondary,
        assignedPoskoIds: cleanAssignedPoskoIds,
        bkoStartDate: cleanBkoStart,
        bkoEndDate: cleanBkoEnd,
        bkoExpiresAt: bkoExpiryDate ? Timestamp.fromDate(bkoExpiryDate) : null,
        kesatuan: updates.kesatuan,
        pangkat: resolvedPangkat,
        nrp: effectiveNrp,
        updatedAt: serverTimestamp(),
      };
      if (shouldMarkProfileCompleted) {
        nextPayload.profileCompleted = true;
      }
      if (hasBkoRole) {
        nextPayload.employmentType = 'eksternal';
        if (typeof updates.externalInstitution === 'string') {
          nextPayload.externalInstitution =
            updates.externalInstitution.trim() || opMatch.suggestedExternalInstitution || '';
        }
      } else {
        nextPayload.employmentType = 'dishub_banten';
        if (typeof updates.externalInstitution === 'string') {
          nextPayload.externalInstitution = '';
        }
      }

      await updateDoc(doc(db, 'users', targetUser.uid), nextPayload);

      if (isBootstrappedAdmin && targetUser.uid !== user.uid) {
        if (safeRole === 'komandan') {
          await setDoc(doc(db, 'admins', targetUser.uid), {
            uid: targetUser.uid,
            grantedAt: serverTimestamp(),
          });
        } else {
          await deleteDoc(doc(db, 'admins', targetUser.uid));
        }
      }

      const roleText =
        safeRole === 'komandan'
          ? 'Admin Posko'
          : cleanSecondary
            ? `${formatDutyCategoryLabel(resolvedDutyCategory)} + ${formatDutyCategoryLabel(cleanSecondary)}`
            : formatDutyCategoryLabel(resolvedDutyCategory);
      const poskoSuffix =
        wasPending && opMatch.matchedPosko
          ? ` (cocok posisi: ${opMatch.matchedPosko.code} · ${opMatch.matchedPosko.name})`
          : '';
      showToast(
        `${wasPending ? 'Diverifikasi! Tugas' : 'Jenis pengguna'} ${targetUser.displayName} ditetapkan sebagai ${roleText}${poskoSuffix}.`
      );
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
        secondaryDutyCategory: '',
        assignedPoskoIds: [],
        bkoStartDate: '',
        bkoEndDate: '',
        bkoExpiresAt: null,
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

  const handleAddCustomEmployee = async (payload: {name: string; nip: string}) => {
    if (!user || !isActualAdmin) return;
    const cleanName = sanitizeText(payload.name, FIELD_LIMITS.nameMax);
    const cleanNip = normalizeOfficialIdDigits(sanitizeText(payload.nip, FIELD_LIMITS.nrpMax));
    if (cleanName.length < 2) {
      throw new Error('Nama pegawai minimal 2 karakter.');
    }
    const empId = generateSafeId('emp');
    try {
      await setDoc(doc(db, 'dishubEmployees', empId), {
        id: empId,
        name: cleanName,
        nip: cleanNip,
        isActive: true,
        addedByUid: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast(`Pegawai baru "${cleanName}" ditambahkan ke direktori Dishub Banten.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `dishubEmployees/${empId}`);
    }
  };

  const handleDeleteCustomEmployee = async (emp: CustomDishubEmployee) => {
    if (!user || !isActualAdmin) return;
    try {
      await deleteDoc(doc(db, 'dishubEmployees', emp.id));
      showToast(`Pegawai "${emp.name}" dihapus dari direktori.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `dishubEmployees/${emp.id}`);
    }
  };

  const handleUpdateMasterEmployeeAndSync = async (input: UpdateEmployeeSyncInput) => {
    if (!user || !isActualAdmin) return;
    try {
      const result = await updateEmployeeAndSyncEverywhere(
        {
          db,
          currentUserUid: user.uid,
          isAdmin: isActualAdmin,
          customEmployees,
          orgOfficials: adminOrgOfficials,
          poskoAssignments,
          poskos,
          allUsers,
        },
        input
      );
      if (input.officialId && input.nipOrNiPppk) {
        setOrgOfficialPrivateNips((prev) => ({
          ...prev,
          [input.officialId!]: normalizeOfficialIdDigits(input.nipOrNiPppk),
        }));
      }
      const syncParts: string[] = [];
      if (result.syncedOrgOfficials > 0) syncParts.push(`${result.syncedOrgOfficials} Struktur Dinas`);
      if (result.syncedAssignments > 0) syncParts.push(`${result.syncedAssignments} Petugas Pos`);
      if (result.syncedPoskos > 0) syncParts.push(`${result.syncedPoskos} Koordinator Pos`);
      if (result.syncedUsers > 0) syncParts.push(`${result.syncedUsers} Akun User`);
      showToast(
        syncParts.length > 0
          ? `Pegawai "${input.fullName}" diperbarui & disinkronkan ke ${syncParts.join(', ')}.`
          : `Data master pegawai "${input.fullName}" diperbarui.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `dishubEmployees/${input.employeeId || 'master'}`);
      throw err;
    }
  };

  const handleSaveOrgOfficial = async (payload: SaveOrgOfficialInput) => {
    if (!user || !isActualAdmin) return;
    const validationErr = validateOrgOfficialPayload(payload);
    if (validationErr) {
      showToast(validationErr);
      throw new Error(validationErr);
    }

    const cleanName = sanitizeText(payload.name, FIELD_LIMITS.nameMax);
    const cleanJabatan = sanitizeText(payload.jabatan, 120);
    const cleanUnit = sanitizeText(payload.unit, 120);
    const cleanAtasan = sanitizeText(payload.atasanLangsung, 120);
    const cleanNip = normalizeOfficialIdDigits(sanitizeText(payload.nip, FIELD_LIMITS.nrpMax));
    const cleanEmployeeId = sanitizeText(payload.employeeId || '', FIELD_LIMITS.idMax);
    const previousOfficial = adminOrgOfficials.find((o) => o.id === payload.id);

    setOrgSaving(true);
    try {
      const publicDocRef = doc(db, 'orgOfficials', payload.id);
      const privateNipRef = doc(db, 'orgOfficials', payload.id, 'private', 'nip');
      const existingSnap = await getDoc(publicDocRef);

      const batch = writeBatch(db);
      if (existingSnap.exists()) {
        batch.update(publicDocRef, {
          name: cleanName,
          jabatan: cleanJabatan,
          unit: cleanUnit,
          unitCode: payload.unitCode,
          atasanLangsung: cleanAtasan,
          ...(cleanEmployeeId ? {employeeId: cleanEmployeeId} : {}),
          sortOrder: payload.sortOrder,
          isActive: payload.isActive,
          updatedByUid: user.uid,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(publicDocRef, {
          id: payload.id,
          name: cleanName,
          jabatan: cleanJabatan,
          unit: cleanUnit,
          unitCode: payload.unitCode,
          atasanLangsung: cleanAtasan,
          ...(cleanEmployeeId ? {employeeId: cleanEmployeeId} : {}),
          sortOrder: payload.sortOrder,
          isActive: payload.isActive,
          updatedByUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      batch.set(privateNipRef, {
        officialId: payload.id,
        nip: cleanNip,
        updatedByUid: user.uid,
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      setOrgOfficialPrivateNips((prev) => ({...prev, [payload.id]: cleanNip}));

      if (cleanName.length >= 2) {
        const matchedMaster = centralizedEmployeeMasters.find(
          (m) =>
            (cleanEmployeeId && m.id === cleanEmployeeId) ||
            (m.officialId && m.officialId === payload.id)
        );
        await updateEmployeeAndSyncEverywhere(
          {
            db,
            currentUserUid: user.uid,
            isAdmin: isActualAdmin,
            customEmployees,
            orgOfficials: adminOrgOfficials,
            poskoAssignments,
            poskos,
            allUsers,
          },
          {
            employeeId: cleanEmployeeId || matchedMaster?.id,
            sourceBaseId: matchedMaster?.sourceBaseId,
            officialId: payload.id,
            previousName: previousOfficial?.name || cleanName,
            previousNip: previousOfficial?.nip || cleanNip,
            fullName: cleanName,
            nipOrNiPppk: cleanNip,
            positionTitle: cleanJabatan,
            unit: cleanUnit,
            unitCode: payload.unitCode,
          }
        ).catch((syncErr) => {
          console.warn('Sinkronisasi pegawai pasca ubah Struktur Dinas:', syncErr);
        });
      }

      showToast(
        `Data struktural "${cleanJabatan}"${cleanName ? ` (${cleanName})` : ''} disimpan & disinkronkan.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orgOfficials/${payload.id}`);
    } finally {
      setOrgSaving(false);
    }
  };

  const handleDeleteOrgOfficial = async (officialId: string) => {
    if (!user || !isActualAdmin) return;
    setOrgSaving(true);
    try {
      try {
        await deleteDoc(doc(db, 'orgOfficials', officialId, 'private', 'nip'));
      } catch {
        // Ignore if private/nip document did not exist
      }
      await deleteDoc(doc(db, 'orgOfficials', officialId));
      setOrgOfficialPrivateNips((prev) => {
        const next = {...prev};
        delete next[officialId];
        return next;
      });
      showToast('Jabatan struktural berhasil dihapus.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `orgOfficials/${officialId}`);
    } finally {
      setOrgSaving(false);
    }
  };

  const handleSeedOrgOfficials = async () => {
    if (!user || !isActualAdmin) return;
    setOrgSaving(true);
    try {
      const batch = writeBatch(db);
      for (const official of DEFAULT_DISHUB_OFFICIALS) {
        const publicDocRef = doc(db, 'orgOfficials', official.id);
        batch.set(publicDocRef, {
          id: official.id,
          name: official.name,
          jabatan: official.jabatan,
          unit: official.unit,
          unitCode: official.unitCode,
          atasanLangsung: official.atasanLangsung,
          sortOrder: official.sortOrder,
          isActive: true,
          updatedByUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        const defaultNip = DEFAULT_DISHUB_OFFICIAL_NIPS[official.id] || '';
        if (defaultNip) {
          batch.set(doc(db, 'orgOfficials', official.id, 'private', 'nip'), {
            officialId: official.id,
            nip: defaultNip,
            updatedByUid: user.uid,
            updatedAt: serverTimestamp(),
          });
        }
      }
      await batch.commit();
      setOrgOfficialPrivateNips((prev) => ({...prev, ...DEFAULT_DISHUB_OFFICIAL_NIPS}));
      showToast(
        `${DEFAULT_DISHUB_OFFICIALS.length} data master Struktur Organisasi Dishub Banten disinkronkan ke Firestore.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'orgOfficials');
    } finally {
      setOrgSaving(false);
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

    const targetCategory: ChatCategory = input.chatCategory || 'grup_lalin';

    if (targetCategory === 'grup_data') {
      if (!effectiveIsAdmin && !activeRoles.some(isDataChatDutyCategory)) {
        const deniedMsg = 'Anda tidak memiliki akses untuk mengirim pesan di Grup Data.';
        showToast(deniedMsg);
        throw new Error(deniedMsg);
      }
    } else if (targetCategory === 'grup_lalin') {
      if (!effectiveIsAdmin && !activeRoles.some(isLalinChatDutyCategory)) {
        const deniedMsg = 'Anda tidak memiliki akses untuk mengirim pesan di Chat Gatur Lalin.';
        showToast(deniedMsg);
        throw new Error(deniedMsg);
      }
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
        const blockedMsg = `Kolom chat Gatur Lalin terkunci di luar titik penugasan. Anda tidak ditugaskan di ${input.posko.code}.`;
        showToast(blockedMsg);
        throw new Error(blockedMsg);
      }
    } else if (!effectiveIsAdmin && !activeRoles.some(isOperationalDutyCategory)) {
      const deniedMsg = 'Akun belum memiliki peran operasional aktif untuk mengirim chat.';
      showToast(deniedMsg);
      throw new Error(deniedMsg);
    }

    const chatId = generateSafeId(targetCategory === 'pribadi' ? 'dm' : 'chat');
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
            input.posko.code ||
            'NON-POS',
      FIELD_LIMITS.codeMax
    );
    const cleanRoleLabel = sanitizeText(
      effectiveIsAdmin
        ? 'Admin Posko'
        : activeRoles.filter((r) => r !== 'Menunggu Penetapan').length > 0
          ? activeRoles.filter((r) => r !== 'Menunggu Penetapan').join(' + ')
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

    const cleanReportLat =
      typeof input.reportLat === 'number' && Number.isFinite(input.reportLat)
        ? clampLat(input.reportLat)
        : undefined;
    const cleanReportLng =
      typeof input.reportLng === 'number' && Number.isFinite(input.reportLng)
        ? clampLng(input.reportLng)
        : undefined;
    const cleanCorridorName = input.corridorName
      ? sanitizeText(input.corridorName, FIELD_LIMITS.corridorMax)
      : '';
    const cleanRecipientUid =
      targetCategory === 'pribadi' ? sanitizeText(input.recipientUid || '', FIELD_LIMITS.uidMax) : undefined;
    const cleanRecipientName =
      targetCategory === 'pribadi' ? sanitizeText(input.recipientName || '', FIELD_LIMITS.nameMax) : undefined;

    const validationErr = validatePoskoChatPayload({
      id: chatId,
      operationId: input.posko.operationId,
      chatCategory: targetCategory,
      poskoId: input.posko.id,
      poskoCode: input.posko.code,
      poskoName: input.posko.name,
      message: input.message,
      senderName: cleanSenderName,
      recipientUid: cleanRecipientUid,
      recipientName: cleanRecipientName,
      attachmentName: attachmentName || undefined,
      attachmentSize,
      attachmentDataUrl: attachmentDataUrl || undefined,
      driveFileUrl: driveFileUrl || undefined,
      replyToId: input.replyTo?.id,
      reportLat: cleanReportLat,
      reportLng: cleanReportLng,
      corridorName: cleanCorridorName || undefined,
    });
    if (validationErr) {
      showToast(validationErr);
      throw new Error(validationErr);
    }

    const targetCollection = targetCategory === 'pribadi' ? 'directMessages' : 'poskoChats';

    try {
      const payload: Record<string, unknown> = {
        id: chatId,
        operationId: input.posko.operationId,
        chatCategory: targetCategory,
        poskoId: input.posko.id,
        poskoCode: sanitizeText(input.posko.code || 'SESI', FIELD_LIMITS.codeMax),
        poskoName: sanitizeText(input.posko.name || 'Sesi Operasi', FIELD_LIMITS.nameMax),
        condition: input.condition,
        templateLabel: sanitizeText(
          input.templateLabel ||
            (targetCategory === 'pribadi'
              ? 'Chat Pribadi'
              : targetCategory === 'grup_data'
                ? 'Grup Data'
                : targetCategory === 'global'
                  ? 'Global Grup'
                  : 'Chat Posko'),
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

      if (targetCategory === 'pribadi' && cleanRecipientUid && cleanRecipientName) {
        payload.recipientUid = cleanRecipientUid;
        payload.recipientName = cleanRecipientName;
      }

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
      if (cleanReportLat !== undefined && cleanReportLng !== undefined) {
        payload.reportLat = cleanReportLat;
        payload.reportLng = cleanReportLng;
      }
      if (cleanCorridorName) {
        payload.corridorName = cleanCorridorName;
      }

      await setDoc(doc(db, targetCollection, chatId), payload);

      const channelNotice =
        targetCategory === 'pribadi'
          ? cleanRecipientName || 'kontak'
          : targetCategory === 'grup_data'
            ? 'Grup Data'
            : targetCategory === 'global'
              ? 'Global Grup'
              : input.posko.code;

      if (attachmentName && driveFileUrl) {
        showToast(`Pesan & file terbackup ke Google Drive (${channelNotice}).`);
      } else if (attachmentName) {
        showToast(
          `Foto terkirim ke ${channelNotice}. Klik "Backup" untuk arsipkan ke Google Drive.`
        );
      } else if (targetCategory === 'pribadi') {
        showToast(`Pesan pribadi terkirim ke ${channelNotice}.`);
      } else if (targetCategory === 'grup_lalin') {
        showToast(`Pesan terkirim di ${input.posko.code} (${input.condition}).`);
      } else {
        showToast(`Pesan terkirim di ${channelNotice}.`);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `${targetCollection}/${chatId}`);
    }
  };

  const handleBackupChatToDrive = useCallback(
    async (msg: PoskoChatMessage) => {
      if (!user || !msg.attachmentDataUrl) return;
      setBackingUpChatId(msg.id);
      setDriveError(null);
      const chatCollection =
        resolveChatMessageCategory(msg) === 'pribadi' ? 'directMessages' : 'poskoChats';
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
          await updateDoc(doc(db, chatCollection, msg.id), {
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
    const chatCollection =
      resolveChatMessageCategory(msg) === 'pribadi' ? 'directMessages' : 'poskoChats';
    try {
      await deleteDoc(doc(db, chatCollection, msg.id));
      showToast(
        resolveChatMessageCategory(msg) === 'pribadi'
          ? 'Pesan pribadi dihapus.'
          : `Laporan chat di ${msg.poskoCode} dihapus.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `${chatCollection}/${msg.id}`);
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
    const cleanNrp = normalizeOfficialIdDigits(sanitizeText(payload.nrp, FIELD_LIMITS.nrpMax));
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
    photoDataUrl?: string;
  }) => {
    if (!user || !userBadge) return;
    const cleanNrp = normalizeOfficialIdDigits(sanitizeText(payload.nrp, FIELD_LIMITS.nrpMax));
    const cleanName = sanitizeText(payload.displayName, FIELD_LIMITS.nameMax);
    const cleanPhoto = (payload.photoDataUrl || userBadge.photoDataUrl || '').slice(
      0,
      FIELD_LIMITS.profilePhotoMax
    );
    const matched = matchDishubEmployeeByNip(cleanNrp, customEmployees, publicOrgOfficials);
    const resolvedName = matched
      ? sanitizeText(matched.name, FIELD_LIMITS.nameMax)
      : cleanName.length >= 2
        ? cleanName
        : userBadge.displayName;
    const resolvedEmployment: EmploymentType = matched ? 'dishub_banten' : 'eksternal';

    // Try automatic verification when 18-digit NIP matches Admin-synced /nipDirectory/{nip}
    if (cleanNrp.length === 18) {
      try {
        const dirSnap = await getDoc(doc(db, 'nipDirectory', cleanNrp));
        if (dirSnap.exists()) {
          const dir = dirSnap.data() as {
            nip?: string;
            displayName?: string;
            pangkat?: string;
            kesatuan?: string;
            employmentType?: EmploymentType;
            externalInstitution?: string;
            dutyCategory?: string;
            secondaryDutyCategory?: string;
            assignedPoskoIds?: string[];
            assignedPoskoNames?: string[];
            assignedShift?: string;
          };
          const blockedRoles = new Set(['Menunggu Penetapan', 'Admin Posko', 'Koordinator Admin']);
          const dirDuty = (dir.dutyCategory || '').trim();
          const dirName = (dir.displayName || '').trim();
          const nameInputBase = normalizePersonNameBase(cleanName);
          const dirNameBase = normalizePersonNameBase(dirName);
          const nameMatches =
            !nameInputBase || !dirNameBase || nameInputBase === dirNameBase;
          if (
            nameMatches &&
            dir.nip === cleanNrp &&
            dirName.length >= 2 &&
            dirDuty &&
            !blockedRoles.has(dirDuty)
          ) {
            const safeSecondary =
              dir.secondaryDutyCategory && !blockedRoles.has(dir.secondaryDutyCategory)
                ? dir.secondaryDutyCategory
                : '';
            const safePoskoIds = Array.isArray(dir.assignedPoskoIds)
              ? dir.assignedPoskoIds.slice(0, 20)
              : [];
            const safePoskoNames = Array.isArray(dir.assignedPoskoNames)
              ? dir.assignedPoskoNames.filter(Boolean).slice(0, 20)
              : [];
            const safePangkat = sanitizeText(dir.pangkat || '', 50);
            const safeKesatuan = normalizeKesatuan(dir.kesatuan || 'Dishub Banten');
            const safeEmployment: EmploymentType =
              dir.employmentType === 'eksternal' ? 'eksternal' : 'dishub_banten';
            const safeExternal = sanitizeText(dir.externalInstitution || '', 100);
            const profileCompleted = Boolean(cleanPhoto && cleanNrp && safePangkat);

            await updateDoc(doc(db, 'users', user.uid), {
              displayName: dirName,
              nrp: cleanNrp,
              pangkat: safePangkat,
              kesatuan: safeKesatuan,
              dutyCategory: dirDuty,
              secondaryDutyCategory: safeSecondary,
              assignedPoskoIds: safePoskoIds,
              employmentType: safeEmployment,
              externalInstitution: safeExternal,
              photoDataUrl: cleanPhoto,
              identitySubmitted: true,
              profileCompleted,
              updatedAt: serverTimestamp(),
            });

            setProfName(dirName);
            setProfNrp(cleanNrp);
            setProfPangkat(safePangkat);
            setProfKesatuan(safeKesatuan);
            setProfPhotoDataUrl(cleanPhoto);
            setUserBadge({
              ...userBadge,
              displayName: dirName,
              nrp: cleanNrp,
              pangkat: safePangkat,
              kesatuan: safeKesatuan,
              dutyCategory: normalizeDutyCategory(dirDuty, 'petugas'),
              secondaryDutyCategory: safeSecondary
                ? normalizeDutyCategory(safeSecondary, 'petugas')
                : '',
              assignedPoskoIds: safePoskoIds,
              employmentType: safeEmployment,
              externalInstitution: safeExternal,
              photoDataUrl: cleanPhoto,
              identitySubmitted: true,
              profileCompleted,
            });
            const roleLabel = safeSecondary
              ? `${formatDutyCategoryLabel(dirDuty)} & ${formatDutyCategoryLabel(safeSecondary)}`
              : formatDutyCategoryLabel(dirDuty);
            const poskoText =
              safePoskoNames.length > 0 ? ` di ${safePoskoNames.join(', ')}` : '';
            const shiftText = dir.assignedShift ? ` (${dir.assignedShift})` : '';
            showToast(
              `NIP cocok! Akun langsung terverifikasi otomatis. Peran: ${roleLabel}${poskoText}${shiftText}.`
            );
            return;
          }
        }
      } catch (autoVerifyErr) {
        console.warn('Auto-verify lookup fallback to manual queue:', autoVerifyErr);
      }
    }

    // Fallback: stay in Menunggu Penetapan so Admin Posko verifies manually
    await updateDoc(doc(db, 'users', user.uid), {
      displayName: resolvedName,
      nrp: cleanNrp,
      photoDataUrl: cleanPhoto,
      employmentType: resolvedEmployment,
      externalInstitution: '',
      identitySubmitted: true,
      updatedAt: serverTimestamp(),
    });
    setProfName(resolvedName);
    setProfNrp(cleanNrp);
    setProfPhotoDataUrl(cleanPhoto);
    setUserBadge({
      ...userBadge,
      displayName: resolvedName,
      nrp: cleanNrp,
      photoDataUrl: cleanPhoto,
      employmentType: resolvedEmployment,
      externalInstitution: '',
      identitySubmitted: true,
    });
    showToast(
      'NIP & foto diri terkirim! Akun tampil di daftar Petugas Baru menunggu verifikasi Admin Posko.'
    );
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
          const match = matchOfficerActiveOperationTask({
            nrp: data.nrp || userBadge?.nrp || '',
            displayName: data.displayName || userBadge?.displayName || '',
            poskos: activePoskos,
            assignments: activeAssignments,
            customEmployees,
            orgOfficials: publicOrgOfficials,
          });
          const poskoText = match.matchedPosko
            ? ` di ${match.matchedPosko.code} (${match.matchedPosko.name})`
            : '';
          showToast(
            `Akun diverifikasi! Tugas: ${formatDutyCategoryLabel(data.dutyCategory)}${poskoText}.`
          );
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
      const cleanNrp = normalizeOfficialIdDigits(sanitizeText(profNrp, FIELD_LIMITS.nrpMax));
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

  const focusMapPoint = useCallback(
    (
      lat: number,
      lng: number,
      label: string,
      opts?: {zoom?: number; targetKind?: MapFocusTarget['targetKind']; targetId?: string; focusNonce?: number}
    ) => {
      setMapFocusTarget({
        lat,
        lng,
        zoom: opts?.zoom ?? 16,
        label,
        targetKind: opts?.targetKind,
        targetId: opts?.targetId,
        focusNonce: opts?.focusNonce ?? Date.now(),
      });
      setActiveTab('overview');
    },
    []
  );

  const quotaBanner = gmpQuotaExceeded ? (
    <div className="sticky top-0 z-50">
      <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center shadow-sm">
        <span>
          Google Maps Platform quota reached. If you are the app owner, visit{' '}
          <a
            href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
            target="_blank"
            rel="noopener noreferrer"
            className="underline font-semibold text-amber-950 hover:text-amber-800"
          >
            maps developer site
          </a>{' '}
          for instructions to update your account.
        </span>
      </div>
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
    if (nipSession) {
      const acc = nipSession.account;
      const nipRoleLabel = acc.secondaryDutyCategory
        ? `${formatDutyCategoryLabel(acc.dutyCategory)} & ${formatDutyCategoryLabel(acc.secondaryDutyCategory)}`
        : formatDutyCategoryLabel(acc.dutyCategory);
      const nipPoskoLabel =
        acc.assignedPoskoNames && acc.assignedPoskoNames.length > 0
          ? acc.assignedPoskoNames.join(', ')
          : '';
      const nipUserBadge: UserBadge = {
        uid: acc.id,
        displayName: acc.displayName,
        nrp: acc.nip,
        pangkat: acc.pangkat || acc.jabatan || '',
        kesatuan: normalizeKesatuan(acc.kesatuan),
        dutyCategory: normalizeDutyCategory(acc.dutyCategory, acc.role),
        secondaryDutyCategory: acc.secondaryDutyCategory
          ? normalizeDutyCategory(acc.secondaryDutyCategory, acc.role)
          : undefined,
        assignedPoskoIds: acc.assignedPoskoIds,
        role: acc.role,
        employmentType: acc.employmentType,
        externalInstitution: acc.externalInstitution,
        photoDataUrl: acc.photoDataUrl,
        profileCompleted: true,
        identitySubmitted: true,
      };

      const nipBanner = (
        <div className="mx-3 mt-2 mb-1 rounded-2xl bg-white/95 dark:bg-[#1E1E24]/95 border border-emerald-200 dark:border-emerald-800/70 shadow-sm px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            {acc.photoDataUrl ? (
              <img
                src={acc.photoDataUrl}
                alt={acc.displayName}
                className="w-9 h-9 rounded-xl object-cover border border-emerald-200 dark:border-emerald-700 shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-900/50 border border-emerald-300 dark:border-emerald-700 flex items-center justify-center text-xs font-bold text-emerald-800 dark:text-emerald-200 shrink-0">
                {acc.displayName.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-bold text-slate-900 dark:text-stone-100 truncate">
                  {acc.displayName}
                </span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200">
                  {acc.autoVerified ? 'Terverifikasi Otomatis' : 'Akun NIP Aktif'}
                </span>
              </div>
              <div className="text-[10px] text-slate-600 dark:text-stone-300 truncate">
                {[
                  `NIP ${acc.nip}`,
                  `Peran: ${nipRoleLabel}`,
                  nipPoskoLabel ? `Posko: ${nipPoskoLabel}` : '',
                  acc.assignedShift || '',
                  acc.jabatan || acc.pangkat,
                  acc.unit || acc.kesatuan,
                ]
                  .filter(Boolean)
                  .join(' • ')}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleNipSignOut()}
            className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-stone-800 hover:bg-red-50 dark:hover:bg-red-950/50 text-slate-700 dark:text-stone-200 hover:text-red-700 dark:hover:text-red-300 border border-slate-200 dark:border-stone-700 text-[11px] font-bold cursor-pointer shrink-0"
          >
            Keluar
          </button>
        </div>
      );

      return (
        <PublicMapDashboard
          isAuthenticated
          userBadge={nipUserBadge}
          operations={[]}
          poskos={[]}
          passengerLogs={[]}
          attendances={[]}
          assignments={[]}
          shiftConfig={null}
          poskoChats={[]}
          sessionContacts={[]}
          broadcasts={[]}
          orgOfficials={[]}
          canViewPassengerData={false}
          canAttend={false}
          canInputPassenger={false}
          isEffectiveAdmin={false}
          isActualAdmin={false}
          bantenTraffic={bantenTraffic}
          trafficRefreshTrigger={trafficRefreshTrigger}
          onBantenTrafficUpdate={handleBantenTrafficUpdate}
          onRefreshTraffic={() => setTrafficRefreshTrigger((n) => n + 1)}
          onSignIn={handleSignIn}
          onSignInRedirect={handleSignInRedirect}
          onSignOut={() => void handleNipSignOut()}
          topProfileBanner={nipBanner}
          authError={authError}
          onClearAuthError={() => setAuthError(null)}
          browserNotifPerm={browserNotifPerm}
          onRequestBrowserNotif={handleRequestBrowserNotif}
          quotaBanner={quotaBanner}
          logo={<DishubLogo className="h-9 w-auto" />}
          tomTomIncidents={tomTomIncidents}
          onTomTomIncidentsUpdate={setTomTomIncidents}
          prayerSchedule={prayerSchedule}
          prayerLocationPref={prayerLocationPref}
          onChangePrayerLocationPref={handleChangePrayerLocationPref}
          gpsLoading={prayerGpsLoading}
          gpsAvailable={Boolean(prayerGpsCoords)}
          onRequestGpsLocation={requestPrayerGpsLocation}
          prayerNotifEnabled={prayerNotifEnabled}
          onTogglePrayerNotif={handleTogglePrayerNotif}
          onTestPrayerAlert={handleTestPrayerAlert}
          activePrayerBanner={activePrayerBanner}
          onDismissPrayerBanner={() => {
            stopPrayerAdzanSfx();
            setActivePrayerBanner(null);
          }}
          railwayPointOverrides={railwayPointOverrides}
          asdpScheduleOverrides={asdpScheduleOverrides}
        />
      );
    }

    if (quickVerificationActive) {
      return (
        <IdentityVerificationGate
          logo={<DishubLogo className="h-11 w-auto" />}
          email=""
          initialName={pendingQuickIdentity?.displayName || ''}
          initialNip={pendingQuickIdentity?.nrp || ''}
          orgOfficials={publicOrgOfficials}
          customEmployees={customEmployees}
          quickVerificationMode
          onSubmitIdentity={async (payload) => {
            setPendingQuickIdentity(payload);
          }}
          onQuickVerifyProceed={async (payload) => {
            setPendingQuickIdentity(payload);
            setQuickVerificationActive(false);
            await handleSignIn();
          }}
          onExitQuickMode={() => setQuickVerificationActive(false)}
          quotaBanner={quotaBanner}
        />
      );
    }

    return (
      <PublicMapDashboard
        isAuthenticated={false}
        operations={[]}
        poskos={[]}
        passengerLogs={[]}
        attendances={[]}
        assignments={[]}
        shiftConfig={null}
        poskoChats={[]}
        sessionContacts={[]}
        broadcasts={[]}
        orgOfficials={[]}
        canViewPassengerData={false}
        canAttend={false}
        canInputPassenger={false}
        isEffectiveAdmin={false}
        isActualAdmin={false}
        bantenTraffic={bantenTraffic}
        trafficRefreshTrigger={trafficRefreshTrigger}
        onBantenTrafficUpdate={handleBantenTrafficUpdate}
        onRefreshTraffic={() => setTrafficRefreshTrigger((n) => n + 1)}
        onSignIn={handleSignIn}
        onSignInRedirect={handleSignInRedirect}
        onNipLoginSuccess={(session) => {
          setNipSession(session);
          const acc = session.account;
          const roleLabel = acc.secondaryDutyCategory
            ? `${formatDutyCategoryLabel(acc.dutyCategory)} & ${formatDutyCategoryLabel(acc.secondaryDutyCategory)}`
            : formatDutyCategoryLabel(acc.dutyCategory);
          const poskoText =
            acc.assignedPoskoNames && acc.assignedPoskoNames.length > 0
              ? ` di ${acc.assignedPoskoNames.join(', ')}`
              : '';
          showToast(`Selamat datang, ${acc.displayName}! Peran: ${roleLabel}${poskoText}.`);
        }}
        onQuickVerificationLogin={async (username, password) => {
          const ok = await verifyQuickVerificationCredentials(username, password);
          if (ok) {
            setQuickVerificationActive(true);
          }
          return ok;
        }}
        authError={authError}
        onClearAuthError={() => setAuthError(null)}
        browserNotifPerm={browserNotifPerm}
        onRequestBrowserNotif={handleRequestBrowserNotif}
        quotaBanner={quotaBanner}
        logo={<DishubLogo className="h-9 w-auto" />}
        tomTomIncidents={tomTomIncidents}
        onTomTomIncidentsUpdate={setTomTomIncidents}
        prayerSchedule={prayerSchedule}
        prayerLocationPref={prayerLocationPref}
        onChangePrayerLocationPref={handleChangePrayerLocationPref}
        gpsLoading={prayerGpsLoading}
        gpsAvailable={Boolean(prayerGpsCoords)}
        onRequestGpsLocation={requestPrayerGpsLocation}
        prayerNotifEnabled={prayerNotifEnabled}
        onTogglePrayerNotif={handleTogglePrayerNotif}
        onTestPrayerAlert={handleTestPrayerAlert}
        activePrayerBanner={activePrayerBanner}
        onDismissPrayerBanner={() => {
          stopPrayerAdzanSfx();
          setActivePrayerBanner(null);
        }}
        railwayPointOverrides={railwayPointOverrides}
        asdpScheduleOverrides={asdpScheduleOverrides}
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

  if (
    !isActualAdmin &&
    !isBootstrappedAdmin &&
    isBkoAccessExpired(userBadge) &&
    rawAssignedUserRoles.every(isBkoDutyCategory)
  ) {
    return (
      <ExpiredBkoGate
        logo={<DishubLogo className="h-11 w-auto" />}
        email={user.email || ''}
        displayName={userBadge.displayName || user.displayName || 'Petugas BKO'}
        externalInstitution={userBadge.externalInstitution}
        bkoStartDate={userBadge.bkoStartDate}
        bkoEndDate={userBadge.bkoEndDate}
        status={getBkoScheduleStatus(userBadge) === 'not_started' ? 'not_started' : 'expired'}
        onRefreshStatus={handleRefreshVerificationStatus}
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
            pendingQuickIdentity?.displayName ||
            (userBadge.displayName && userBadge.displayName !== 'Petugas Dishub Banten'
              ? userBadge.displayName
              : user.displayName || '')
          }
          initialNip={pendingQuickIdentity?.nrp || userBadge.nrp || ''}
          initialPhotoDataUrl={userBadge.photoDataUrl || ''}
          orgOfficials={publicOrgOfficials}
          customEmployees={customEmployees}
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
        photoDataUrl={userBadge.photoDataUrl || ''}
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
    (!userBadge.photoDataUrl || !userBadge.nrp?.trim());

  if (needsProfileAndPhotoSetup) {
    return (
      <ProfileAndPhotoSetupGate
        logo={<DishubLogo className="h-11 w-auto" />}
        userEmail={user.email || ''}
        userBadge={userBadge}
        initialPhone={userPhone}
        extraEmployees={customEmployees}
        orgOfficials={publicOrgOfficials}
        onSubmitOnboarding={handleCompleteOnboarding}
        onSignOut={handleSignOut}
        quotaBanner={quotaBanner}
      />
    );
  }

  const pendingUserCount =
    allUsers.filter((u) => u.dutyCategory === 'Menunggu Penetapan').length +
    nipAccounts.filter((a) => a.status === 'pending').length;

  const navItems: {id: NavTab; label: string; icon: React.ReactNode; visible: boolean}[] = [
    {
      id: 'overview',
      label: effectiveIsAdmin
        ? 'Dasbor Posko'
        : isDataProcessorDutyCategory(effectiveDutyCategory)
          ? 'Peta & Data Penumpang'
          : 'Peta Posko',
      icon: <LayoutDashboard className="w-4 h-4" />,
      visible: !isExternalOfficer,
    },
    {
      id: 'nataru',
      label: isExternalOfficer
        ? 'Rekap Data'
        : activeOperation?.name
          ? `Rekap ${activeOperation.name}`
          : 'Rekap Operasi & Simpul',
      icon: <BarChart3 className="w-4 h-4" />,
      visible: !isUserDisabled,
    },
    {
      id: 'rekap_pos',
      label: 'Rekap Harian per Pos',
      icon: <ClipboardList className="w-4 h-4" />,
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
      id: 'struktur',
      label: 'Struktur Organisasi',
      icon: <Network className="w-4 h-4" />,
      visible: !isUserDisabled,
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
  const dataGroupIds: NavTab[] = ['rekap_pos', 'nataru', 'passengers'];
  const poskoGroupIds: NavTab[] = ['recap', 'posko', 'struktur', 'users', 'profile'];

  const dataGroupItems = dataGroupIds
    .map((id) => visibleNavItems.find((item) => item.id === id))
    .filter((item): item is (typeof navItems)[number] => Boolean(item));
  const poskoGroupItems = poskoGroupIds
    .map((id) => visibleNavItems.find((item) => item.id === id))
    .filter((item): item is (typeof navItems)[number] => Boolean(item));

  const activeNavGroup: 'overview' | 'manajemen_data' | 'manajemen_posko' =
    dataGroupIds.includes(activeTab)
      ? 'manajemen_data'
      : poskoGroupIds.includes(activeTab)
        ? 'manajemen_posko'
        : 'overview';

  const simplifiedNavItems: {
    id: 'overview' | 'manajemen_data' | 'manajemen_posko';
    label: string;
    icon: React.ReactNode;
    visible: boolean;
    badgeCount?: number;
  }[] = [
    {
      id: 'overview',
      label: navItems[0].label,
      icon: <LayoutDashboard className="w-4 h-4" />,
      visible: navItems[0].visible,
    },
    {
      id: 'manajemen_data',
      label: '1. Manajemen Data',
      icon: <BarChart3 className="w-4 h-4" />,
      visible: dataGroupItems.length > 0,
    },
    {
      id: 'manajemen_posko',
      label: '2. Manajemen Posko',
      icon: <Building2 className="w-4 h-4" />,
      visible: poskoGroupItems.length > 0,
      badgeCount: pendingUserCount,
    },
  ];

  const visibleSimplifiedNav = simplifiedNavItems.filter((item) => item.visible);

  const handleSelectNav = (
    target: 'overview' | 'manajemen_data' | 'manajemen_posko' | NavTab
  ) => {
    if (target === 'manajemen_data') {
      if (dataGroupIds.includes(activeTab)) return;
      const defaultDataTab =
        isExternalOfficer && canViewPassengerData
          ? 'passengers'
          : dataGroupItems[0]?.id || 'rekap_pos';
      setActiveTab(defaultDataTab);
      return;
    }
    if (target === 'manajemen_posko') {
      if (poskoGroupIds.includes(activeTab)) return;
      setActiveTab(poskoGroupItems[0]?.id || 'profile');
      return;
    }
    setActiveTab(target);
  };

  const currentGroupSubTabs =
    activeNavGroup === 'manajemen_data'
      ? dataGroupItems
      : activeNavGroup === 'manajemen_posko'
        ? poskoGroupItems
        : [];

  const activeTabLabel =
    visibleNavItems.find((n) => n.id === activeTab)?.label ||
    (isExternalOfficer ? 'Absensi & Kegiatan' : 'Dasbor Posko');

  const roleSubtitle = effectiveIsAdmin
    ? 'Admin Posko'
    : effectiveDutyCategory === 'Menunggu Penetapan'
      ? 'User Baru · Menunggu Penetapan'
      : activeRoles.length > 1
        ? activeRoles.map((r) => formatDutyCategoryLabel(r)).join(' + ')
        : isBkoDutyCategory(effectiveDutyCategory)
          ? userBadge?.externalInstitution
            ? `Petugas BKO · ${userBadge.externalInstitution}`
            : 'Petugas BKO (di luar Dishub)'
          : formatDutyCategoryLabel(effectiveDutyCategory);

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

  const emptyOperationBanner = (() => {
    if (dataLoading) return null;
    if (operations.length === 0) {
      return (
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
                onClick={() => setCreateActivityPageOpen(true)}
                className="px-3 py-1.5 text-xs font-medium text-[#2B1D18] dark:text-slate-200 bg-white dark:bg-[#24242C] hover:bg-stone-50 dark:hover:bg-slate-800 border border-[#EADFD7] dark:border-slate-700 rounded-lg cursor-pointer"
              >
                Kegiatan Baru
              </button>
            </div>
          )}
        </div>
      );
    }
    if (activeOperation?.status === 'active' && activePoskos.length === 0) {
      return (
        <div className="bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-800/70 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950 dark:text-amber-100">
          <span>
            Kegiatan <strong>{activeOperation.name}</strong> sudah aktif, tetapi belum memiliki titik
            posko terdaftar.
          </span>
          {effectiveIsAdmin && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={importingPresets}
                onClick={() => void handleImportBantenPoskoPresets()}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-[#C23B26] hover:bg-[#A9311E] disabled:opacity-50 rounded-lg cursor-pointer"
              >
                {importingPresets ? 'Memasukkan 33 Pos...' : 'Muat 33 Pos Banten'}
              </button>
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
                className="px-3 py-1.5 text-xs font-semibold text-amber-950 dark:text-amber-100 bg-white dark:bg-[#24242C] border border-amber-300 dark:border-amber-700 rounded-lg cursor-pointer"
              >
                + Tambah Posko
              </button>
            </div>
          )}
        </div>
      );
    }
    if (
      activeOperation?.status === 'active' &&
      activePoskos.length > 0 &&
      scheduledActivePoskos.length === 0
    ) {
      const today = getTodayDateString();
      const effDates = getOperationEffectiveDates(activeOperation);
      const missingToday = effDates.length === 0 || !effDates.includes(today);
      const allInactive = activePoskos.every((p) => p.isActive === false);
      return (
        <div className="bg-amber-50 dark:bg-amber-950/60 border-b border-amber-300 dark:border-amber-700 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950 dark:text-amber-100">
          <div className="min-w-0 flex-1">
            <strong>{activePoskos.length} titik posko belum tampil di peta:</strong>{' '}
            {missingToday
              ? `kegiatan "${activeOperation.name}" aktif, tetapi hari ini (${today}) berada di luar tanggal efektif (${formatEffectiveDatesSummary(effDates, activeOperation.startDate, activeOperation.endDate)}).`
              : allInactive
                ? 'seluruh titik posko pada kegiatan ini masih berstatus nonaktif.'
                : `jadwal tanggal penugasan petugas (SPT) pada posko belum mencakup hari ini (${today}).`}
          </div>
          {effectiveIsAdmin && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {missingToday && (
                <button
                  type="button"
                  onClick={() => void handleActivateOperationToday(activeOperation)}
                  className="px-3 py-1.5 text-xs font-bold text-white bg-amber-700 hover:bg-amber-800 rounded-lg cursor-pointer"
                >
                  Sertakan Hari Ini ({today})
                </button>
              )}
              {!missingToday && allInactive && (
                <button
                  type="button"
                  onClick={() => void handleActivateAllPoskosInOperation(activeOperation)}
                  className="px-3 py-1.5 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                >
                  Aktifkan Semua Posko
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  setPoskoModalState({
                    open: true,
                    mode: 'operation',
                    editing: null,
                    editingOperation: activeOperation,
                  })
                }
                className="px-3 py-1.5 text-xs font-semibold text-amber-950 dark:text-amber-100 bg-white dark:bg-[#24242C] border border-amber-300 dark:border-amber-700 rounded-lg cursor-pointer"
              >
                Atur Jadwal
              </button>
            </div>
          )}
        </div>
      );
    }
    return null;
  })();

  const relevantBroadcasts = broadcasts.filter(
    (b) =>
      effectiveIsAdmin ||
      b.targetAudience === 'Semua Petugas' ||
      userAssignedRoles.includes(b.targetAudience as OfficerTaskRole) ||
      activeRoles.some((r) => doesAudienceMatchDutyCategory(b.targetAudience, r))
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
      {videoWallHashActive ? (
        <Suspense
          fallback={
            <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-stone-950 text-xs font-medium text-slate-500">
              Memuat halaman…
            </div>
          }
        >
          <RekapHarianPosPage
            passengerLogs={passengerLogs}
            assignments={activeAssignments}
            operation={activeOperation}
            shiftConfig={shiftConfig}
            onRefreshLogs={refreshPassengerLogsNow}
            initialVideoWall
            initialVideoWallMode={videoWallMode}
            onExitVideoWall={handleExitVideoWall}
          />
        </Suspense>
      ) : createActivityPageOpen && effectiveIsAdmin ? (
        <Suspense
          fallback={
            <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-stone-950 text-xs font-medium text-slate-500">
              Memuat formulir kegiatan…
            </div>
          }
        >
          <CreateActivityPage
            employees={centralizedEmployeeMasters}
            existingOperations={operations}
            existingPoskos={poskos}
            hideNip={!effectiveIsAdmin}
            onCancel={() => setCreateActivityPageOpen(false)}
            onSaveActivity={handleSaveFullActivity}
          />
        </Suspense>
      ) : useMobileApkShell ? (
        <Suspense
          fallback={
            <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-stone-950 text-xs font-medium text-slate-500">
              Memuat tampilan mobile…
            </div>
          }
        >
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
          isDataProcessor={isDataProcessor}
          coordinatorPoskoIds={coordinatorPoskoIds}
          userRoles={isActualAdmin ? [] : assignedUserRoles}
          activeRoleFilter={activeRoleFilter}
          onChangeActiveRoleFilter={setActiveRoleFilter}
          canAttend={canAttend}
          canViewPassengerData={canViewPassengerData}
          operations={operations}
          selectedOperationId={selectedOperationId}
          onSelectOperation={setSelectedOperationId}
          activeOperation={activeOperation}
          poskos={activePoskos}
          assignments={activeAssignments}
          poskoChats={activePoskoChats}
          sessionContacts={sessionContacts}
          activeRoles={activeRoles}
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
          onOpenAddPassenger={() =>
            setPassengerModalState({open: true, editing: null, initialSmartMode: null})
          }
          onOpenSmartImport={(mode = 'file') =>
            setPassengerModalState({open: true, editing: null, initialSmartMode: mode})
          }
          onEditPassengerLog={(log) =>
            setPassengerModalState({open: true, editing: log, initialSmartMode: null})
          }
          onDeletePassengerLog={(log) => setConfirmDelete({kind: 'passengerLog', item: log})}
          onUpdateAttendanceStatus={handleUpdateAttendanceStatus}
          onRefreshGps={handleRefreshOfficerGps}
          onDeleteAttendance={(item) => setConfirmDelete({kind: 'attendance', item})}
          onVerifyAttendance={
            effectiveIsAdmin || coordinatorPoskoIds.length > 0
              ? handleVerifyAttendance
              : undefined
          }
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
          onInlineUpdatePosko={effectiveIsAdmin ? handleInlineUpdatePosko : undefined}
          onTogglePoskoActive={handleTogglePoskoActive}
          onDeletePosko={(item) => setConfirmDelete({kind: 'posko', item})}
          onOpenNewOperation={() => setCreateActivityPageOpen(true)}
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
          onActivateOperationToday={effectiveIsAdmin ? handleActivateOperationToday : undefined}
          onActivateAllPoskos={
            effectiveIsAdmin ? handleActivateAllPoskosInOperation : undefined
          }
          onQuickInitialize={handleQuickInitialize}
          onImportBantenPoskos={handleImportBantenPoskoPresets}
          importingPresets={importingPresets}
          assignedPassengerPoskos={assignedPassengerPoskos}
          customEmployees={customEmployees}
          employeeMasters={centralizedEmployeeMasters}
          onUpdateMasterEmployee={handleUpdateMasterEmployeeAndSync}
          onAddCustomEmployee={handleAddCustomEmployee}
          onDeleteCustomEmployee={handleDeleteCustomEmployee}
          onUpdateUserRole={handleUpdateUserRole}
          onToggleUserDisabled={isBootstrappedAdmin ? handleToggleUserDisabled : undefined}
          onResetUser={isBootstrappedAdmin ? handleResetUser : undefined}
          onDeleteUser={
            effectiveIsAdmin
              ? (item) => setConfirmDelete({kind: 'user', item})
              : undefined
          }
          nipAccounts={nipAccounts}
          nipAccountsLoading={nipAccountsLoading}
          onApproveNipAccount={handleApproveNipAccount}
          onRejectNipAccount={handleRejectNipAccount}
          onDeleteNipAccount={handleDeleteNipAccount}
          onRefreshNipAccounts={handleRefreshNipAccounts}
          onOpenVideoWall={effectiveIsAdmin ? handleOpenVideoWall : undefined}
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
          onOpenKoordinasiReport={() => setKoordinasiReportOpen(true)}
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
          onDismissPrayerBanner={() => {
            stopPrayerAdzanSfx();
            setActivePrayerBanner(null);
          }}
          orgOfficials={visibleOrgOfficials}
          onSaveOrgOfficial={handleSaveOrgOfficial}
          onDeleteOrgOfficial={handleDeleteOrgOfficial}
          onSeedOrgOfficials={handleSeedOrgOfficials}
          onOpenSuratTugas={() => setSuratTugasOpen(true)}
          railwayPointOverrides={railwayPointOverrides}
          onMovePoskoCoords={effectiveIsAdmin ? handleMovePoskoCoords : undefined}
          onMoveRailwayPointCoords={effectiveIsAdmin ? handleMoveRailwayPointCoords : undefined}
          onResetRailwayPointCoords={effectiveIsAdmin ? handleResetRailwayPointCoords : undefined}
          asdpScheduleOverrides={asdpScheduleOverrides}
          onSaveAsdpScheduleOverride={effectiveIsAdmin ? handleSaveAsdpScheduleOverride : undefined}
          onResetAsdpScheduleOverride={effectiveIsAdmin ? handleResetAsdpScheduleOverride : undefined}
          onRefreshPassengerLogs={refreshPassengerLogsNow}
        />
        </Suspense>
      ) : activeTab === 'overview' && !isExternalOfficer ? (
        <PublicMapDashboard
          isAuthenticated
          operations={operations}
          selectedOperationId={selectedOperationId}
          onSelectOperation={setSelectedOperationId}
          poskos={poskos}
          passengerLogs={passengerLogs}
          attendances={activeAttendances}
          assignments={activeAssignments}
          shiftConfig={shiftConfig}
          poskoChats={activePoskoChats}
          sessionContacts={sessionContacts}
          currentUserUid={user.uid}
          userBadge={userBadge}
          activeRoles={activeRoles}
          orgOfficials={visibleOrgOfficials}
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
            if (next === 'petugas_bko' || next === 'petugas_luar') {
              setActiveTab('recap');
            }
          }}
          navItems={simplifiedNavItems.map((n) => ({
            id: n.id,
            label: n.label,
            visible: n.visible,
            badgeCount: n.badgeCount ?? 0,
          }))}
          onNavigateTab={(tab) => handleSelectNav(tab)}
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
          onDismissPrayerBanner={() => {
            stopPrayerAdzanSfx();
            setActivePrayerBanner(null);
          }}
          userRoles={isActualAdmin ? [] : assignedUserRoles}
          activeRoleFilter={activeRoleFilter}
          onChangeActiveRoleFilter={setActiveRoleFilter}
          railwayPointOverrides={railwayPointOverrides}
          onMovePoskoCoords={effectiveIsAdmin ? handleMovePoskoCoords : undefined}
          onMoveRailwayPointCoords={effectiveIsAdmin ? handleMoveRailwayPointCoords : undefined}
          onResetRailwayPointCoords={effectiveIsAdmin ? handleResetRailwayPointCoords : undefined}
          asdpScheduleOverrides={asdpScheduleOverrides}
          onSaveAsdpScheduleOverride={effectiveIsAdmin ? handleSaveAsdpScheduleOverride : undefined}
          onResetAsdpScheduleOverride={effectiveIsAdmin ? handleResetAsdpScheduleOverride : undefined}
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
              {visibleSimplifiedNav.map((item) => {
                const active = activeNavGroup === item.id;
                const hasPendingBadge =
                  item.id === 'manajemen_posko' && (item.badgeCount ?? 0) > 0;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={item.label}
                    aria-label={item.label}
                    onClick={() => handleSelectNav(item.id)}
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
                        if (next === 'petugas_bko' || next === 'petugas_luar') {
                          setActiveTab('recap');
                        } else if (
                          next === 'pengolah_data' ||
                          next === 'petugas_penumpang'
                        ) {
                          if (activeTab === 'posko' || activeTab === 'users') {
                            setActiveTab('overview');
                          }
                        } else if (
                          next !== 'auto' &&
                          next !== 'admin' &&
                          (activeTab === 'posko' || activeTab === 'users' || activeTab === 'passengers')
                        ) {
                          setActiveTab('overview');
                        }
                      }}
                      className="w-full px-2.5 py-1.5 text-xs bg-stone-50 border border-stone-300 rounded-lg text-stone-900"
                    >
                      {ADMIN_PREVIEW_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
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
              <nav className="flex-1 p-3 space-y-1.5">
                {visibleSimplifiedNav.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      handleSelectNav(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm font-medium rounded-xl whitespace-nowrap ${
                      activeNavGroup === item.id
                        ? 'bg-white text-[#1C1917] shadow-xs'
                        : 'text-white/85 hover:bg-white/15'
                    }`}
                  >
                    <span className="inline-flex items-center gap-3 truncate">
                      {item.icon}
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badgeCount && item.badgeCount > 0 ? (
                      <span className="text-[11px] font-mono bg-amber-300 text-slate-900 px-1.5 py-0.5 rounded font-bold">
                        {item.badgeCount}
                      </span>
                    ) : null}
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
                      if (next === 'petugas_bko' || next === 'petugas_luar') {
                        setActiveTab('recap');
                      } else if (
                        next === 'pengolah_data' ||
                        next === 'petugas_penumpang'
                      ) {
                        if (activeTab === 'posko' || activeTab === 'users') {
                          setActiveTab('overview');
                        }
                      } else if (
                        next !== 'auto' &&
                        next !== 'admin' &&
                        (activeTab === 'posko' || activeTab === 'users' || activeTab === 'passengers')
                      ) {
                        setActiveTab('overview');
                      }
                    }}
                    className="w-full px-2.5 py-1.5 text-xs bg-white/15 text-white border border-white/25 rounded-lg"
                  >
                    {ADMIN_PREVIEW_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value} className="text-stone-900">
                        {opt.label}
                      </option>
                    ))}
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
        <div className="flex-1 flex flex-col min-w-0 bg-white/80 dark:bg-[#18181D]/90 backdrop-blur-md border border-[#EADFD7] dark:border-slate-800 rounded-3xl shadow-xs overflow-x-clip">
          {/* Top Greeting Sticky Header */}
          <header className="sticky top-0 z-30 rounded-t-3xl bg-white/92 dark:bg-[#18181D]/92 backdrop-blur-lg shadow-[0_1px_0_0_rgba(234,223,215,0.85),0_8px_24px_-18px_rgba(43,29,24,0.22)] dark:shadow-[0_1px_0_0_rgba(30,41,59,0.9),0_10px_28px_-16px_rgba(0,0,0,0.65)] px-5 sm:px-7 pt-4 pb-3.5 flex flex-wrap items-center justify-between gap-4 border-b border-[#EADFD7] dark:border-slate-800 transition-shadow">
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
              {!effectiveIsAdmin && assignedUserRoles.length > 1 && (
                <select
                  aria-label="Switch Peran Aktif"
                  value={activeRoleFilter}
                  onChange={(e) =>
                    setActiveRoleFilter(e.target.value as 'ALL' | CanonicalDutyCategory)
                  }
                  className="px-3 py-2 text-xs font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700 rounded-xl shadow-2xs"
                >
                  <option value="ALL">
                    Gabungan ({assignedUserRoles.join(' + ')})
                  </option>
                  {assignedUserRoles.map((r) => (
                    <option key={r} value={r}>
                      Fokus: {formatDutyCategoryLabel(r)}
                    </option>
                  ))}
                </select>
              )}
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
              <SimastenBkdLink variant="workspace" />
              <BantenRadioTriggerButton variant="desktop" />
              <PWAInstallButton compact />
              {!isExternalOfficer && (
                <MagneticButton
                  type="button"
                  onClick={() => setActiveTab('overview')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#E55039] hover:bg-[#D1412A] rounded-xl transition-colors whitespace-nowrap shrink-0 shadow-2xs hover:shadow-md cursor-pointer"
                >
                  <LayoutDashboard className="w-3.5 h-3.5" />
                  Dashboard Maps
                </MagneticButton>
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
                  <MagneticButton
                    type="button"
                    onClick={() => {
                      setCheckInMode('activity_report');
                      setCheckInOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#C23B26] hover:bg-[#A9311E] rounded-xl transition-colors whitespace-nowrap shrink-0 shadow-2xs hover:shadow-md cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    Foto Kegiatan
                  </MagneticButton>
                </>
              )}

              {effectiveIsAdmin && (
                <>
                  <button
                    type="button"
                    onClick={handleOpenVideoWall}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#C23B26] hover:bg-[#A9311E] rounded-xl transition-colors whitespace-nowrap shrink-0 shadow-xs cursor-pointer"
                  >
                    <MonitorPlay className="w-3.5 h-3.5" />
                    Video Wall
                  </button>
                  <button
                    type="button"
                    onClick={() => setSuratTugasOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-stone-900 dark:text-slate-100 bg-white/95 dark:bg-[#24242C] hover:bg-stone-50 dark:hover:bg-slate-800 border border-stone-200 dark:border-slate-700 rounded-xl transition-colors whitespace-nowrap shrink-0 shadow-2xs cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#C23B26]" />
                    Surat Tugas
                  </button>
                  <button
                    type="button"
                    onClick={() => setLeadershipReportOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#2B1D18] dark:bg-slate-800 hover:bg-stone-800 dark:hover:bg-slate-700 border border-transparent dark:border-slate-700 rounded-xl transition-colors whitespace-nowrap shrink-0 shadow-xs cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-amber-300" />
                    Laporan Pimpinan
                  </button>
                </>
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
              <AnimatedDropdownMenu
                label="Aksi Cepat"
                triggerIcon={<Menu className="w-3.5 h-3.5 text-[#C23B26]" />}
                items={[
                  ...(!isExternalOfficer
                    ? [
                        {
                          id: 'qa-maps',
                          label: 'Dashboard Maps',
                          description: 'Kembali ke peta pantauan live',
                          icon: <LayoutDashboard className="w-3.5 h-3.5 text-[#E55039]" />,
                          onSelect: () => setActiveTab('overview'),
                        },
                      ]
                    : []),
                  ...(canViewPassengerData
                    ? [
                        {
                          id: 'qa-rekap-pos',
                          label: 'Rekap Harian per Pos',
                          description: 'Pantau perbandingan harian pos',
                          icon: <BarChart3 className="w-3.5 h-3.5 text-sky-600" />,
                          onSelect: () => setActiveTab('rekap_pos'),
                        },
                        {
                          id: 'qa-passengers',
                          label: 'Data Penumpang',
                          description: 'Kelola laporan per simpul',
                          icon: <ClipboardList className="w-3.5 h-3.5 text-emerald-600" />,
                          onSelect: () => setActiveTab('passengers'),
                        },
                      ]
                    : []),
                  ...(canAttend
                    ? [
                        {
                          id: 'qa-checkin',
                          label: 'Absensi Geotag',
                          description: 'Rekam kehadiran petugas',
                          icon: <Camera className="w-3.5 h-3.5 text-[#C23B26]" />,
                          accent: true,
                          onSelect: () => {
                            setCheckInMode('attendance');
                            setCheckInOpen(true);
                          },
                        },
                      ]
                    : []),
                  {
                    id: 'qa-struktur',
                    label: 'Struktur Organisasi',
                    description: 'Direktori pejabat Dishub Banten',
                    icon: <Building2 className="w-3.5 h-3.5 text-stone-500" />,
                    onSelect: () => setActiveTab('struktur'),
                  },
                  ...(effectiveIsAdmin
                    ? [
                        {
                          id: 'qa-video-wall',
                          label: 'Mode Video Wall',
                          description: 'Tampilan layar besar posko live',
                          icon: <MonitorPlay className="w-3.5 h-3.5 text-[#C23B26]" />,
                          accent: true,
                          onSelect: handleOpenVideoWall,
                        },
                        {
                          id: 'qa-surat',
                          label: 'Cetak Surat Tugas',
                          description: 'Buka dokumen SK & surat tugas',
                          icon: <FileText className="w-3.5 h-3.5 text-[#C23B26]" />,
                          onSelect: () => setSuratTugasOpen(true),
                        },
                      ]
                    : []),
                ]}
              />
            </div>
          </header>
          <BantenRadioMiniStrip />
          {!isExternalOfficer && (
            <RunningHighlightTicker
              compact
              poskos={scheduledActivePoskos}
              poskoChats={activePoskoChats}
              bantenTraffic={bantenTraffic}
              tomTomIncidents={tomTomIncidents}
              broadcasts={relevantBroadcasts}
              unreadBroadcastIds={unreadBroadcastIdSet}
              prayerSchedule={prayerSchedule}
              activePrayerBanner={activePrayerBanner}
              onDismissPrayerBanner={() => {
                stopPrayerAdzanSfx();
                setActivePrayerBanner(null);
              }}
              onFocusMap={(target) =>
                focusMapPoint(target.lat, target.lng, target.label, {
                  zoom: target.zoom,
                  targetKind: target.targetKind,
                  targetId: target.targetId,
                  focusNonce: target.focusNonce ?? Date.now(),
                })
              }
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
            {currentGroupSubTabs.length > 0 && (
              <div className="no-print bg-white/90 dark:bg-[#1E1E24] border border-[#EADFD7] dark:border-slate-800 rounded-2xl p-2.5 flex flex-wrap items-center justify-between gap-2.5 shadow-2xs">
                <div className="flex flex-wrap items-center gap-1.5">
                  {dataGroupItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() => handleSelectNav('manajemen_data')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                        activeNavGroup === 'manajemen_data'
                          ? 'bg-[#C23B26] text-white shadow-2xs'
                          : 'bg-stone-100 dark:bg-[#24242C] text-stone-700 dark:text-slate-300 hover:bg-stone-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      <BarChart3 className="w-3.5 h-3.5" />
                      <span>1. Manajemen Data</span>
                    </button>
                  )}
                  {poskoGroupItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() => handleSelectNav('manajemen_posko')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                        activeNavGroup === 'manajemen_posko'
                          ? 'bg-[#2B1D18] dark:bg-sky-700 text-white shadow-2xs'
                          : 'bg-stone-100 dark:bg-[#24242C] text-stone-700 dark:text-slate-300 hover:bg-stone-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Building2 className="w-3.5 h-3.5" />
                      <span>2. Manajemen Posko</span>
                      {pendingUserCount > 0 && (
                        <span className="px-1.5 py-0.2 rounded bg-amber-300 text-slate-900 font-mono text-[10px]">
                          {pendingUserCount}
                        </span>
                      )}
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {currentGroupSubTabs.map((sub) => {
                    const isSubActive = activeTab === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => setActiveTab(sub.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                          isSubActive
                            ? 'bg-amber-50 dark:bg-slate-800 border-[#C23B26]/50 dark:border-amber-500/60 text-[#C23B26] dark:text-amber-300'
                            : 'bg-white dark:bg-[#24242C] border-[#EADFD7] dark:border-slate-700 text-stone-700 dark:text-slate-300 hover:bg-stone-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {sub.icon}
                        <span>{sub.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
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
                    menetapkan tugas Anda sesuai Tugas Dalam Kegiatan (Petugas Gatur Lalin, PJL,
                    Patroli, Pengolah Data, Pengawasan, Driver, atau BKO). Sementara menunggu, Anda
                    dapat melihat peta titik Posko dan melengkapi profil Anda.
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
                  <ScrollWordRevealTitle
                    as="h2"
                    text="Mulai Pengaturan Pos Pam Dishub Provinsi Banten"
                    className="text-base font-semibold text-[#1C1917] dark:text-slate-100"
                  />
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
                      onClick={() => setCreateActivityPageOpen(true)}
                      className="px-4 py-2.5 text-sm font-medium text-stone-700 dark:text-slate-200 bg-white dark:bg-[#24242C] hover:bg-stone-50 dark:hover:bg-slate-800 border border-stone-300 dark:border-slate-700 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Kegiatan Baru
                    </button>
                  </div>
                )}
              </section>
            )}

            {/* TAB NATARU: READ-ONLY DASHBOARD DATA PENUMPANG DAN JALUR LINTAS TOL NATARU 2026 */}
            {activeTab === 'nataru' && (
              <Suspense
                fallback={
                  <div className="py-12 text-center text-xs font-medium text-slate-500">
                    Memuat data perbandingan…
                  </div>
                }
              >
                <NataruComparisonTab
                  poskos={poskos}
                  passengerLogs={passengerLogs}
                  operations={operations}
                  selectedOperationId={selectedOperationId}
                  onFocusMapPosko={isExternalOfficer ? undefined : focusMapPoint}
                />
              </Suspense>
            )}

            {/* TAB REKAP HARIAN PER POS */}
            {activeTab === 'rekap_pos' && (
              <Suspense
                fallback={
                  <div className="py-12 text-center text-xs font-medium text-slate-500">
                    Memuat rekap harian pos…
                  </div>
                }
              >
                <RekapHarianPosPage
                  passengerLogs={passengerLogs}
                  assignments={activeAssignments}
                  operation={activeOperation}
                  shiftConfig={shiftConfig}
                  onRefreshLogs={refreshPassengerLogsNow}
                  initialVideoWall={videoWallHashActive}
                  initialVideoWallMode={videoWallMode}
                  onExitVideoWall={handleExitVideoWall}
                />
              </Suspense>
            )}

            {/* TAB 2: DEDICATED PASSENGER DATA VIEW (Admin & Petugas Data Penumpang / Petugas Luar) */}
            {activeTab === 'passengers' && canViewPassengerData && (
              <PassengerPanel
                logs={activePassengerLogs}
                operationName={activeOperation?.name || 'dishub-banten'}
                operation={activeOperation}
                poskos={activePoskos}
                assignedPoskos={assignedPassengerPoskos}
                currentUserUid={user.uid}
                isAdmin={effectiveIsAdmin}
                canInput={canInputPassengerData}
                isLoading={dataLoading}
                onAddLog={() =>
                  setPassengerModalState({open: true, editing: null, initialSmartMode: null})
                }
                onOpenSmartImport={(mode = 'file') =>
                  setPassengerModalState({open: true, editing: null, initialSmartMode: mode})
                }
                onEditLog={(log) =>
                  setPassengerModalState({open: true, editing: log, initialSmartMode: null})
                }
                onDeleteLog={(log) => setConfirmDelete({kind: 'passengerLog', item: log})}
                onOpenLeadershipReport={
                  effectiveIsAdmin ? () => setLeadershipReportOpen(true) : undefined
                }
                onOpenKoordinasiReport={() => setKoordinasiReportOpen(true)}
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
                    userRoles={activeRoles}
                    assignedRoles={userAssignedRoles}
                    onSendBroadcast={handleSendBroadcast}
                    onDeleteBroadcast={handleDeleteBroadcast}
                    onMarkAsRead={handleMarkBroadcastRead}
                  />
                )}

                <Suspense
                  fallback={
                    <div className="py-12 text-center text-xs font-medium text-slate-500">
                      Memuat rekap kehadiran…
                    </div>
                  }
                >
                  <RecapPanel
                    poskos={activePoskos}
                    attendances={activeAttendances}
                    operationName={activeOperation?.name || 'dishub-banten'}
                    shiftOptions={shiftOptions}
                    isAdmin={effectiveIsAdmin}
                    isDataProcessor={isDataProcessor}
                    coordinatorPoskoIds={coordinatorPoskoIds}
                    currentUserUid={user.uid}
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
                    onVerifyAttendance={
                      effectiveIsAdmin || coordinatorPoskoIds.length > 0
                        ? handleVerifyAttendance
                        : undefined
                    }
                    onOpenLeadershipReport={
                      effectiveIsAdmin ? () => setLeadershipReportOpen(true) : undefined
                    }
                    onOpenKoordinasiReport={
                      effectiveIsAdmin || isDataProcessor
                        ? () => setKoordinasiReportOpen(true)
                        : undefined
                    }
                  />
                </Suspense>
              </div>
            )}

            {/* TAB STRUKTUR ORGANISASI DINAS PERHUBUNGAN PROVINSI BANTEN */}
            {activeTab === 'struktur' && (
              <OrgStructurePanel
                officials={visibleOrgOfficials}
                employeeMasters={centralizedEmployeeMasters}
                isAdmin={effectiveIsAdmin}
                isSaving={orgSaving}
                onSaveOfficial={handleSaveOrgOfficial}
                onDeleteOfficial={handleDeleteOrgOfficial}
                onSeedDefaults={handleSeedOrgOfficials}
                onOpenSuratTugas={effectiveIsAdmin ? () => setSuratTugasOpen(true) : undefined}
              />
            )}

            {/* TAB 4: ADMIN POS PAM & OFFICER MANAGEMENT */}
            {activeTab === 'posko' && effectiveIsAdmin && (
              <div className="space-y-6">
                <section className="bg-white dark:bg-[#1E1E24] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <ScrollWordRevealTitle
                      as="h2"
                      text="Pengaturan Pos Pam & Titik Simpul (Terminal, Bandara, Pelabuhan, Toll)"
                      className="text-base font-semibold text-slate-900 dark:text-slate-100"
                    />
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Admin dapat menambahkan Pos Pam, Pos Yan, Pos Terpadu, POS PJL maupun
                      Terminal, Bandara, Pelabuhan, Stasiun, dan Toll untuk Pengolah Data. Warna
                      nama biru menandakan sudah hadir dan abu-abu jika belum hadir.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setCreateActivityPageOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-sky-700 hover:bg-slate-800 dark:hover:bg-sky-600 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Kegiatan Baru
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
                      onClick={() => setSuratTugasOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-[#24242C] hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <FileText className="w-4 h-4 text-[#C23B26]" />
                      Cetak Surat Tugas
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
                        Daftar Kegiatan Operasional ({operations.length})
                      </h3>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        Klik kegiatan untuk memilih · Ubah tanggal/status, Duplikasi, atau Hapus
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {operations.map((op, opIdx) => {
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
                          <AnimatedCard
                            key={op.id}
                            index={opIdx}
                            className={`p-3.5 rounded-xl border transition-shadow hover:shadow-md flex flex-col justify-between gap-3 ${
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
                                  {op.holidayType} ·{' '}
                                  {op.effectiveDates && op.effectiveDates.length > 0
                                    ? formatEffectiveDatesSummary(
                                        getOperationEffectiveDates(op),
                                        op.startDate,
                                        op.endDate
                                      )
                                    : `${op.startDate} s/d ${op.endDate}`}
                                  {op.skNumber ? ` · SK: ${op.skNumber}` : ''}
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
                          </AnimatedCard>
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
                          {activePoskos.map((p) => (
                            <PoskoInlineTableRow
                              key={p.id}
                              posko={p}
                              assigned={assignmentsByPosko.get(p.id) || []}
                              allOperationAssignments={activeAssignments}
                              operationEffectiveDates={getOperationEffectiveDates(activeOperation)}
                              referenceDate={getTodayDateString()}
                              attendances={activeAttendances}
                              isAdmin={effectiveIsAdmin}
                              onInlineSave={handleInlineUpdatePosko}
                              onFocusMap={focusMapPoint}
                              onOpenModalEdit={(target) => {
                                setPickedCoords(null);
                                setPoskoModalState({
                                  open: true,
                                  mode: 'posko',
                                  editing: target,
                                  editingOperation: null,
                                });
                              }}
                              onToggleActive={handleTogglePoskoActive}
                              onDelete={(target) => setConfirmDelete({kind: 'posko', item: target})}
                            />
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* TAB 5: ADMIN USER & EMPLOYEE DIRECTORY MANAGEMENT */}
            {activeTab === 'users' && effectiveIsAdmin && (
              <Suspense
                fallback={
                  <div className="py-12 text-center text-xs font-medium text-slate-500">
                    Memuat manajemen pengguna…
                  </div>
                }
              >
                <UserManagementPanel
                  canManageUsers={effectiveIsAdmin}
                  canManageAdmins={isBootstrappedAdmin}
                  users={allUsers}
                  poskos={activePoskos}
                  assignments={activeAssignments}
                  activeOperationName={activeOperation?.name}
                  privateInfoByUid={userPrivateInfoByUid}
                  currentUserUid={user.uid}
                  isLoading={dataLoading}
                  customEmployees={customEmployees}
                  employeeMasters={centralizedEmployeeMasters}
                  orgOfficials={adminOrgOfficials}
                  onAddCustomEmployee={handleAddCustomEmployee}
                  onDeleteCustomEmployee={handleDeleteCustomEmployee}
                  onUpdateMasterEmployee={handleUpdateMasterEmployeeAndSync}
                  onUpdateUserRole={handleUpdateUserRole}
                  onToggleDisable={isBootstrappedAdmin ? handleToggleUserDisabled : undefined}
                  onResetUser={isBootstrappedAdmin ? handleResetUser : undefined}
                  onDeleteUser={
                    effectiveIsAdmin
                      ? async (targetUser) => {
                          setConfirmDelete({kind: 'user', item: targetUser});
                        }
                      : undefined
                  }
                  nipAccounts={nipAccounts}
                  nipAccountsLoading={nipAccountsLoading}
                  onApproveNipAccount={handleApproveNipAccount}
                  onRejectNipAccount={handleRejectNipAccount}
                  onDeleteNipAccount={handleDeleteNipAccount}
                  onRefreshNipAccounts={handleRefreshNipAccounts}
                />
              </Suspense>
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
                    <ScrollWordRevealTitle
                      as="h2"
                      text="Profil Pengguna Dinas Perhubungan Provinsi Banten"
                      className="text-base font-semibold text-slate-900 dark:text-slate-100"
                    />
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
                      hideNip={!effectiveIsAdmin}
                      orgOfficials={visibleOrgOfficials}
                      selectedName={profName}
                      selectedNip={profNrp}
                      extraEmployees={customEmployees}
                      onSelectEmployee={(emp) => {
                        setProfName(emp.name);
                        if (emp.nip) setProfNrp(emp.nip);
                        if (emp.jabatan && !profPangkat.trim()) setProfPangkat(emp.jabatan);
                        showToast(
                          emp.nip
                            ? `Data pegawai "${emp.name}" diisi. Klik Simpan Profil untuk menyimpan.`
                            : `Nama pegawai "${emp.name}" diisi. Klik Simpan Profil untuk menyimpan.`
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
                          value={normalizeDutyCategory(profDutyCategory, userBadge?.role)}
                          onChange={(e) => setProfDutyCategory(e.target.value as DutyCategory)}
                          className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg"
                        >
                          <option value="Admin Posko">Admin Posko</option>
                          {ACTIVITY_TASK_ROLES.map((roleOpt) => (
                            <option key={roleOpt} value={roleOpt}>
                              {formatDutyCategoryLabel(roleOpt)}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <>
                          <input
                            id="prof-duty"
                            type="text"
                            disabled
                            value={formatDutyCategoryLabel(userBadge?.dutyCategory)}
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

      {/* Floating Role-Scoped Chat Launcher for Desktop Non-Map Views & BKO Officers */}
      <div className="fixed bottom-4 right-4 z-40 pointer-events-none no-print flex flex-col items-end">
        <PoskoChatBoxWidget
          isOpen={desktopChatOpen}
          onToggleOpen={() => setDesktopChatOpen((v) => !v)}
          poskos={activePoskos}
          assignments={activeAssignments}
          messages={activePoskoChats}
          sessionContacts={sessionContacts}
          activeOperationId={activeOperation?.id || ''}
          isAuthenticated
          currentUserUid={user.uid}
          userBadge={userBadge}
          userDisplayName={displayName}
          isAdmin={effectiveIsAdmin}
          effectiveDutyCategory={effectiveDutyCategory}
          activeRoles={activeRoles}
          driveConnected={Boolean(driveAccessToken)}
          onConnectDrive={handleConnectGoogleDrive}
          onSendMessage={handleSendPoskoChat}
          onDeleteMessage={handleDeletePoskoChat}
          onBackupChatToDrive={handleBackupChatToDrive}
          backingUpChatId={backingUpChatId}
          onFocusPosko={
            isExternalOfficer
              ? undefined
              : (p) => {
                  setDesktopChatOpen(false);
                  focusMapPoint(p.lat, p.lng, p.name, {
                    zoom: 14,
                    targetKind: 'posko',
                    targetId: p.id,
                  });
                }
          }
          onFocusCoords={
            isExternalOfficer
              ? undefined
              : (lat, lng, label) => {
                  setDesktopChatOpen(false);
                  focusMapPoint(lat, lng, label, {zoom: 16});
                }
          }
        />
      </div>
    </div>
      )}

      {/* Modals */}
      {useMobileApkShell ? (
        <ApkCameraGeotag
          isOpen={checkInOpen}
          onClose={() => setCheckInOpen(false)}
          poskos={scheduledActivePoskos}
          assignments={activeAssignments}
          activeOperationId={activeOperation?.id || ''}
          activeOperationName={activeOperation?.name || 'Operasi Posko Dishub Banten'}
          shiftConfig={shiftConfig}
          currentUserUid={user.uid}
          isAdmin={effectiveIsAdmin}
          userBadge={userBadge}
          effectiveDutyCategory={effectiveDutyCategory}
          mode={checkInMode}
          onSubmit={handleCreateAttendance}
        />
      ) : (
        <CheckInModal
          isOpen={checkInOpen}
          onClose={() => setCheckInOpen(false)}
          poskos={scheduledActivePoskos}
          assignments={activeAssignments}
          activeOperationId={activeOperation?.id || ''}
          activeOperationName={activeOperation?.name || 'Operasi Posko Dishub Banten'}
          shiftOptions={shiftOptions}
          defaultShift={getCurrentShiftDefault(shiftConfig)}
          currentUserUid={user.uid}
          isAdmin={effectiveIsAdmin}
          userBadge={userBadge}
          effectiveDutyCategory={effectiveDutyCategory}
          mode={checkInMode}
          onSubmit={handleCreateAttendance}
        />
      )}

      <PassengerModal
        isOpen={passengerModalState.open}
        onClose={() =>
          setPassengerModalState({open: false, editing: null, initialSmartMode: null})
        }
        activeOperationId={activeOperation?.id || ''}
        defaultReporterName={userBadge?.displayName || user.displayName || ''}
        registeredLocations={registeredHubLocations}
        isAdmin={effectiveIsAdmin}
        assignedPoskos={assignedPassengerPoskos}
        assignments={activeAssignments}
        shiftOptions={shiftOptions}
        defaultShift={getCurrentShiftDefault(shiftConfig)}
        editingLog={passengerModalState.editing}
        initialSmartMode={passengerModalState.initialSmartMode || null}
        existingLogs={activePassengerLogs}
        currentUserUid={user.uid}
        onSwitchToEdit={(log) =>
          setPassengerModalState({open: true, editing: log, initialSmartMode: null})
        }
        onSave={handleSavePassengerLog}
        onSaveBatch={handleSavePassengerLogsBatch}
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
        allOperationAssignments={activeAssignments}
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
        extraEmployees={customEmployees}
        orgOfficials={visibleOrgOfficials}
      />

      {leadershipReportOpen && (
        <Suspense fallback={null}>
          <DailyLeadershipReportModal
            isOpen={leadershipReportOpen}
            onClose={() => setLeadershipReportOpen(false)}
            operation={activeOperation}
            poskos={activePoskos}
            assignments={activeAssignments}
            attendances={activeAttendances}
            passengerLogs={activePassengerLogs}
            bantenTraffic={bantenTraffic}
            onOpenKoordinasiReport={() => {
              setLeadershipReportOpen(false);
              setKoordinasiReportOpen(true);
            }}
          />
        </Suspense>
      )}

      {koordinasiReportOpen && (
        <Suspense fallback={null}>
          <PoskoKoordinasiReportModal
            isOpen={koordinasiReportOpen}
            onClose={() => setKoordinasiReportOpen(false)}
            logs={activePassengerLogs}
            poskos={activePoskos}
            operation={activeOperation}
            shiftConfig={shiftConfig}
          />
        </Suspense>
      )}

      {effectiveIsAdmin && suratTugasOpen && (
        <Suspense fallback={null}>
          <SuratTugasModal
            isOpen={suratTugasOpen}
            onClose={() => setSuratTugasOpen(false)}
            operation={activeOperation}
            poskos={activePoskos}
            assignments={activeAssignments}
            officials={adminOrgOfficials}
            customEmployees={customEmployees}
            employeeMasters={centralizedEmployeeMasters}
            shiftConfig={shiftConfig}
          />
        </Suspense>
      )}
      <RealtimeNotificationStack
        alerts={realtimeAlerts}
        onDismiss={(id) => setRealtimeAlerts((prev) => prev.filter((a) => a.id !== id))}
        onDismissAll={() => setRealtimeAlerts([])}
        onFocusLocation={(target) => focusMapPoint(target.lat, target.lng, target.label)}
      />
      <OfflineIndicator />
    </>
  );
}
