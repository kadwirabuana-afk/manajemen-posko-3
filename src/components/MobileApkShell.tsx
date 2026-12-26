import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Activity,
  AlertTriangle,
  Ban,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  Bus,
  Camera,
  CheckCircle2,
  ClipboardList,
  Clock,
  Cloud,
  CloudUpload,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  LocateFixed,
  Lock,
  LogOut,
  Map as MapIcon,
  MapPin,
  MessageCircle,
  MonitorPlay,
  MoonStar,
  Network,
  Plane,
  Plus,
  Power,
  RefreshCw,
  Route,
  ShieldAlert,
  ShieldCheck,
  Ship,
  Sparkles,
  Train,
  Trash2,
  TrendingDown,
  TrendingUp,
  UserCog,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import {PoskoMobileInlineCard} from './PoskoInlineEditors';
import {normalizeOfficialIdDigits} from '../lib/employeeDirectory';
import type {PoskoInlineUpdatePayload} from '../lib/validation';
import {
  ACTIVITY_TASK_ROLES,
  ADMIN_PREVIEW_OPTIONS,
  DUTY_STATUS_OPTIONS,
  KESATUAN_OPTIONS,
  PASSENGER_HUB_TYPES,
  formatDutyCategoryLabel,
  isBkoDutyCategory,
  isPassengerLocationType,
  type AdminBroadcast,
  type AdminPreviewMode,
  type Attendance,
  type AttendanceVerificationStatus,
  type BroadcastAudience,
  type BroadcastPriority,
  type BroadcastReadReceipt,
  type CanonicalDutyCategory,
  type CustomDishubEmployee,
  type DutyCategory,
  type DutyStatus,
  type Kesatuan,
  type OfficerTaskRole,
  type Operation,
  type OrgOfficial,
  type PassengerHubType,
  type PassengerLog,
  type Posko,
  type PoskoAssignment,
  type PoskoChatMessage,
  type SessionContact,
  type ShiftScheduleConfig,
  type UserBadge,
  type UserRole,
} from '../types/posko';
import {
  DEFAULT_ATTENDANCE_RADIUS_METERS,
  FIELD_LIMITS,
  buildDateRangeList,
  calculateDistanceMeters,
  canAccessChatMessage,
  clampLat,
  clampLng,
  exportPassengerLogsToCsv,
  filterPoskosActiveForSptSchedule,
  formatDistance,
  formatEffectiveDatesSummary,
  getActiveShiftStatusSummary,
  getAssignmentRoles,
  getOperationEffectiveDates,
  getPoskoAttendancesForActiveShift,
  getPoskoScheduledAssignmentsForNow,
  getTodayDateString,
  getYesterdayDateString,
  isActivePresenceStatus,
  isPatrolOfficerAssignment,
  isSafeHttpsUrl,
  resolveChatPermissions,
  resolveOfficerAssignedPoskoAndShift,
  validatePatrolLocation,
} from '../lib/validation';
import {normalizeNipString} from '../lib/employeeDirectory';
import {formatTrafficMinutes, type BantenTrafficSnapshot, type TomTomTrafficIncident} from '../lib/bantenTraffic';
import {
  computePrayerScheduleForLocation,
  DEFAULT_BANTEN_PRAYER_LOCATION,
  type ComputedPrayerSchedule,
} from '../lib/prayerSchedule';
import {type LocalActivityPhoto} from '../lib/localActivityGallery';
import {AdminBroadcastSection, doesAudienceMatchDutyCategory} from './AdminBroadcastSection';
import {BantenRadioMiniStrip, BantenRadioTriggerButton} from './BantenRadioPlayer';
import {type CheckInModalMode} from './CheckInModal';
import {EmployeeDirectorySelect} from './EmployeeDirectorySelect';
import {LocalActivityGalleryCard} from './LocalActivityGalleryCard';
import {type PoskoChatSendInput} from './PoskoChatPopupPanel';
import {PoskoChatBoxWidget} from './PoskoChatBoxWidget';
import {PoskoGoogleMap} from './PoskoGoogleMap';
import {BantenTrafficHeadlessMonitor, PoskoMap, type MapFocusTarget} from './PoskoMap';
import {
  getStoredMapEngine,
  getTomTomApiKey,
  getTomTomLockReason,
  hasGoogleMapsApiKey,
  saveStoredMapEngine,
  type MapEngineOption,
} from '../lib/bantenTraffic';
import {PrayerScheduleWidget} from './PrayerScheduleWidget';
import {RunningHighlightTicker} from './RunningHighlightTicker';
import {ShiftScheduleEditor} from './ShiftScheduleEditor';
import {ThemeToggleButton} from './ThemeContext';
import {PassengerExcelReportModal} from './PassengerExcelReportModal';
import {NataruComparisonTab} from './NataruComparisonTab';
import {RekapHarianPosPage} from './RekapHarianPosPage';
import {UserManagementPanel, type UserPrivateContactInfo} from './UserManagementPanel';
import type {NipAccountProfile} from '../types/nipAuth';
import {ProfilePhotoCaptureBox} from './UserOnboardingGates';
import {OrgStructurePanel, type SaveOrgOfficialInput} from './OrgStructurePanel';
import {SimastenBkdLink} from './SimastenBkdLink';
import {OfficialRailwayScheduleModal} from './RailwayMapVisuals';
import {type FreightSimScenario, type RailwayPointOverrideMap} from '../lib/bantenRailway';
import {useBantenRailway} from '../hooks/useBantenRailway';
import {
  FreightReportQuickModal,
  type FreightReportQuickPrefill,
} from './FreightReportQuickModal';
import {AsdpScheduleModal, type SaveAsdpScheduleOverrideInput} from './AsdpMapVisuals';
import {type VesselLayerFilter} from '../lib/bantenAis';
import {BANTEN_TPI_PORTS, BANTEN_TUKS_JETTY_PORTS} from '../lib/bantenPorts';
import {type AsdpScheduleOverrideMap, type AsdpVesselStatus} from '../lib/bantenAsdp';
import {useBantenAsdpController} from '../hooks/useBantenAsdp';
import {buildUnifiedTransportSyncSummary} from '../lib/transportSync';
import {useBantenWeather} from '../hooks/useBantenWeather';
import {
  BantenWeatherModal,
  BantenWeatherSummaryCard,
  WeatherHazardAlertBanner,
} from './BantenWeatherWidget';
import {FlightScheduleModal} from './FlightMapVisuals';
import {MapBottomLegendBar, MapControlToolbar} from './MapControlToolbar';
import {
  BANTEN_AIRPORT_TERMINALS,
  CGK_RUNWAY_CENTER,
  type AircraftCategory,
  type FlightPhase,
} from '../lib/bantenFlights';
import {useBantenFlights} from '../hooks/useBantenFlights';
import {useBantenTsunami} from '../hooks/useBantenTsunami';
import {useBantenFire} from '../hooks/useBantenFire';
import {extractOfficerFireReports} from '../lib/bantenFire';
import {EmergencyDisasterBanner} from './EmergencyDisasterBanner';
import {
  FireHotspotModal,
  FireReportQuickModal,
  TsunamiEarlyWarningModal,
} from './EmergencyDisasterModals';
import {
  playAirportChimeSfx,
  playFireAlarmSfx,
  playFlightLandingSfx,
  playFlightTakeoffSfx,
  playPjlWarningSfx,
  playShipHornSfx,
  playTsunamiSirenSfx,
} from '../lib/notificationSfx';
import {showSwNotification} from '../lib/swBackground';
import type {WajibPrayerId} from '../lib/prayerSchedule';
import type {SmartImportInputMode} from './PassengerSmartImportSection';
import type {EmployeeMaster, UpdateEmployeeSyncInput} from '../services/employeeSync';
import {InputGuidelinesModal} from './InputGuidelinesModal';
import {
  computeLalinStatusRecap,
  extractTollVehicleTotal,
  getFilteredSeaVesselCount,
  getWeatherPointCount,
} from '../lib/operationalSummary';

type ApkTab = 'absensi' | 'pengisian' | 'nataru' | 'notifikasi' | 'profil';

interface MobileApkShellProps {
  logo: React.ReactNode;
  userEmail: string;
  userUid: string;
  displayName: string;
  roleSubtitle: string;
  userBadge: UserBadge | null;
  effectiveIsAdmin: boolean;
  isActualAdmin: boolean;
  isBootstrappedAdmin: boolean;
  adminPreviewMode: AdminPreviewMode;
  onChangePreviewMode: (mode: AdminPreviewMode) => void;
  effectiveDutyCategory: DutyCategory;
  canAttend: boolean;
  canViewPassengerData: boolean;
  operations: Operation[];
  selectedOperationId: string;
  onSelectOperation: (id: string) => void;
  activeOperation: Operation | null;
  poskos: Posko[];
  assignedPassengerPoskos?: Posko[];
  assignments: PoskoAssignment[];
  poskoChats?: PoskoChatMessage[];
  sessionContacts?: SessionContact[];
  onSendPoskoChat?: (input: PoskoChatSendInput) => Promise<void>;
  onDeletePoskoChat?: (msg: PoskoChatMessage) => Promise<void>;
  onBackupChatToDrive?: (msg: PoskoChatMessage) => Promise<void>;
  backingUpChatId?: string | null;
  driveConnected?: boolean;
  onConnectDrive?: () => Promise<void>;
  attendances: Attendance[];
  passengerLogs: PassengerLog[];
  allUsers: UserBadge[];
  customEmployees?: CustomDishubEmployee[];
  onAddCustomEmployee?: (payload: {name: string; nip: string}) => Promise<void>;
  onDeleteCustomEmployee?: (emp: CustomDishubEmployee) => Promise<void>;
  userPrivateInfoByUid?: Record<string, UserPrivateContactInfo>;
  dataLoading: boolean;
  bantenTraffic: BantenTrafficSnapshot;
  trafficRefreshTrigger: number;
  onBantenTrafficUpdate: (snapshot: BantenTrafficSnapshot) => void;
  onRefreshTraffic: () => void;
  browserNotifPerm: NotificationPermission | 'unsupported';
  onRequestBrowserNotif: () => void;
  onOpenCheckIn: (mode: CheckInModalMode) => void;
  onOpenAddPassenger: () => void;
  onOpenSmartImport?: (mode?: SmartImportInputMode) => void;
  onEditPassengerLog: (log: PassengerLog) => void;
  onDeletePassengerLog: (log: PassengerLog) => void;
  onUpdateAttendanceStatus: (att: Attendance, nextStatus: DutyStatus) => Promise<void>;
  onRefreshGps: (att: Attendance) => Promise<void>;
  onDeleteAttendance: (att: Attendance) => void;
  onVerifyAttendance?: (
    att: Attendance,
    status: AttendanceVerificationStatus,
    note: string
  ) => Promise<void>;
  onUploadToDrive?: (att: Attendance) => Promise<void>;
  uploadingDriveId?: string | null;
  updatingAttendanceId: string | null;
  onOpenNewPosko: () => void;
  onEditPosko?: (posko: Posko) => void;
  onInlineUpdatePosko?: (posko: Posko, updates: PoskoInlineUpdatePayload) => Promise<void>;
  onTogglePoskoActive?: (posko: Posko) => Promise<void>;
  onDeletePosko?: (posko: Posko) => void;
  onOpenNewOperation: () => void;
  onEditOperation?: (op: Operation) => void;
  onDuplicateOperation?: (op: Operation) => Promise<void>;
  onDeleteOperation?: (op: Operation) => void;
  onActivateOperationToday?: (op: Operation) => Promise<void>;
  onActivateAllPoskos?: (op: Operation) => Promise<void>;
  onQuickInitialize: () => void;
  onImportBantenPoskos?: () => Promise<void>;
  importingPresets?: boolean;
  onUpdateUserRole: (
    targetUser: UserBadge,
    updates: {
      role: UserRole;
      dutyCategory: DutyCategory;
      secondaryDutyCategory?: DutyCategory | '';
      kesatuan: Kesatuan;
      pangkat: string;
      nrp: string;
      externalInstitution?: string;
      assignedPoskoIds?: string[];
      bkoStartDate?: string;
      bkoEndDate?: string;
    }
  ) => Promise<void>;
  onToggleUserDisabled?: (targetUser: UserBadge, disable: boolean) => Promise<void>;
  onResetUser?: (targetUser: UserBadge) => Promise<void>;
  onDeleteUser?: (targetUser: UserBadge) => void;
  nipAccounts?: NipAccountProfile[];
  nipAccountsLoading?: boolean;
  onApproveNipAccount?: (id: string) => Promise<void>;
  onRejectNipAccount?: (id: string, reason?: string) => Promise<void>;
  onDeleteNipAccount?: (id: string) => Promise<void>;
  onRefreshNipAccounts?: () => Promise<void>;
  onOpenVideoWall?: () => void;
  profName: string;
  setProfName: (v: string) => void;
  profPangkat: string;
  setProfPangkat: (v: string) => void;
  profNrp: string;
  setProfNrp: (v: string) => void;
  profKesatuan: Kesatuan;
  setProfKesatuan: (v: Kesatuan) => void;
  profDutyCategory: DutyCategory;
  setProfDutyCategory: (v: DutyCategory) => void;
  profPhotoDataUrl: string;
  setProfPhotoDataUrl: (v: string) => void;
  userPhone: string;
  setUserPhone: (v: string) => void;
  profSaving: boolean;
  onSaveProfile: (e: React.FormEvent) => Promise<void>;
  onSignOut: () => Promise<void>;
  toastMessage: string | null;
  onDismissToast: () => void;
  confirmDelete:
    | {kind: 'attendance'; item: Attendance}
    | {kind: 'posko'; item: Posko}
    | {kind: 'passengerLog'; item: PassengerLog}
    | {kind: 'operation'; item: Operation}
    | {kind: 'user'; item: UserBadge}
    | null;
  onCancelDelete: () => void;
  onConfirmDelete: () => Promise<void>;
  quotaBanner?: React.ReactNode;
  localGalleryPhotos: LocalActivityPhoto[];
  localGalleryLoading: boolean;
  onDeleteLocalPhoto: (id: string) => Promise<void>;
  adminSyncSection?: React.ReactNode;
  shiftConfig: ShiftScheduleConfig | null;
  shiftOptions: [string, string];
  onSaveShiftConfig: (payload: {
    shift1Name: string;
    shift1Start: string;
    shift1End: string;
    shift2Name: string;
    shift2Start: string;
    shift2End: string;
  }) => Promise<void>;
  broadcasts?: AdminBroadcast[];
  readReceiptsByBroadcast?: Record<string, BroadcastReadReceipt[]>;
  onSendBroadcast?: (payload: {
    id: string;
    title: string;
    message: string;
    priority: BroadcastPriority;
    targetAudience: BroadcastAudience;
  }) => Promise<void>;
  onDeleteBroadcast?: (broadcastId: string) => Promise<void>;
  onMarkBroadcastRead?: (broadcastId: string) => Promise<void>;
  onOpenLeadershipReport?: () => void;
  onOpenKoordinasiReport?: () => void;
  onSwitchToDesktopMap?: () => void;
  sfxMuted?: boolean;
  onToggleSfxMute?: () => void;
  onTestSfx?: () => void;
  allPassengerLogs?: PassengerLog[];
  allPoskos?: Posko[];
  tomTomIncidents?: TomTomTrafficIncident[];
  onTomTomIncidentsUpdate?: (incidents: TomTomTrafficIncident[]) => void;
  prayerSchedule?: ComputedPrayerSchedule;
  prayerLocationPref?: string;
  onChangePrayerLocationPref?: (pref: string) => void;
  gpsLoading?: boolean;
  onRequestGpsLocation?: () => void;
  prayerNotifEnabled?: boolean;
  onTogglePrayerNotif?: () => void;
  onTestPrayerAlert?: (prayerId?: WajibPrayerId) => void;
  activePrayerBanner?: {
    prayerName: string;
    time: string;
    locationLabel: string;
  } | null;
  onDismissPrayerBanner?: () => void;
  orgOfficials?: OrgOfficial[];
  employeeMasters?: EmployeeMaster[];
  onUpdateMasterEmployee?: (input: UpdateEmployeeSyncInput) => Promise<void>;
  onSaveOrgOfficial?: (payload: SaveOrgOfficialInput) => Promise<void>;
  onDeleteOrgOfficial?: (officialId: string) => Promise<void>;
  onSeedOrgOfficials?: () => Promise<void>;
  onOpenSuratTugas?: () => void;
  isDataProcessor?: boolean;
  coordinatorPoskoIds?: string[];
  userRoles?: CanonicalDutyCategory[];
  activeRoles?: CanonicalDutyCategory[];
  activeRoleFilter?: 'ALL' | CanonicalDutyCategory;
  onChangeActiveRoleFilter?: (next: 'ALL' | CanonicalDutyCategory) => void;
  railwayPointOverrides?: RailwayPointOverrideMap;
  onMovePoskoCoords?: (posko: Posko, lat: number, lng: number) => Promise<void>;
  onMoveRailwayPointCoords?: (input: {
    pointId: string;
    pointKind: 'pjl' | 'station';
    targetKey: string;
    label: string;
    lat: number;
    lng: number;
  }) => Promise<void>;
  onResetRailwayPointCoords?: (pointId: string, label: string) => Promise<void>;
  asdpScheduleOverrides?: AsdpScheduleOverrideMap;
  onSaveAsdpScheduleOverride?: (input: SaveAsdpScheduleOverrideInput) => Promise<void>;
  onResetAsdpScheduleOverride?: (tripId: string, vesselName: string) => Promise<void>;
  onRefreshPassengerLogs?: () => Promise<void>;
}

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'DB';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getHubCardStyle(hubType: PassengerHubType): {
  icon: React.ReactNode;
  boxClass: string;
  accentClass: string;
} {
  switch (hubType) {
    case 'Stasiun':
      return {
        icon: <Train className="w-5 h-5" />,
        boxClass: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-800',
        accentClass: 'text-indigo-700 dark:text-indigo-400',
      };
    case 'Terminal':
      return {
        icon: <Bus className="w-5 h-5" />,
        boxClass: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-100 dark:border-amber-800',
        accentClass: 'text-amber-800 dark:text-amber-400',
      };
    case 'Pelabuhan':
      return {
        icon: <Ship className="w-5 h-5" />,
        boxClass: 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border border-cyan-100 dark:border-cyan-800',
        accentClass: 'text-cyan-800 dark:text-cyan-400',
      };
    case 'Bandara':
      return {
        icon: <Plane className="w-5 h-5" />,
        boxClass: 'bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 border border-violet-100 dark:border-violet-800',
        accentClass: 'text-violet-700 dark:text-violet-400',
      };
    case 'Toll':
      return {
        icon: <Route className="w-5 h-5" />,
        boxClass: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-100 dark:border-emerald-800',
        accentClass: 'text-emerald-700 dark:text-emerald-400',
      };
  }
}

export function MobileApkShell({
  logo,
  userEmail,
  userUid,
  displayName,
  roleSubtitle,
  userBadge,
  effectiveIsAdmin,
  isActualAdmin,
  isBootstrappedAdmin,
  adminPreviewMode,
  onChangePreviewMode,
  effectiveDutyCategory,
  canAttend,
  canViewPassengerData,
  operations,
  selectedOperationId,
  onSelectOperation,
  activeOperation,
  poskos,
  assignedPassengerPoskos = [],
  assignments,
  poskoChats = [],
  sessionContacts = [],
  onSendPoskoChat,
  onDeletePoskoChat,
  onBackupChatToDrive,
  backingUpChatId = null,
  attendances,
  passengerLogs,
  allUsers,
  customEmployees = [],
  employeeMasters = [],
  onUpdateMasterEmployee,
  onAddCustomEmployee,
  onDeleteCustomEmployee,
  userPrivateInfoByUid = {},
  dataLoading,
  bantenTraffic,
  trafficRefreshTrigger,
  onBantenTrafficUpdate,
  onRefreshTraffic,
  browserNotifPerm,
  onRequestBrowserNotif,
  onOpenCheckIn,
  onOpenAddPassenger,
  onOpenSmartImport,
  onEditPassengerLog,
  onDeletePassengerLog,
  onUpdateAttendanceStatus,
  onRefreshGps,
  onDeleteAttendance,
  onVerifyAttendance,
  onUploadToDrive,
  uploadingDriveId = null,
  updatingAttendanceId,
  onOpenNewPosko,
  onEditPosko,
  onInlineUpdatePosko,
  onTogglePoskoActive,
  onDeletePosko,
  onOpenNewOperation,
  onEditOperation,
  onDuplicateOperation,
  onDeleteOperation,
  onActivateOperationToday,
  onActivateAllPoskos,
  onQuickInitialize,
  onImportBantenPoskos,
  importingPresets = false,
  onUpdateUserRole,
  onToggleUserDisabled,
  onResetUser,
  onDeleteUser,
  nipAccounts,
  nipAccountsLoading = false,
  onApproveNipAccount,
  onRejectNipAccount,
  onDeleteNipAccount,
  onRefreshNipAccounts,
  onOpenVideoWall,
  profName,
  setProfName,
  profPangkat,
  setProfPangkat,
  profNrp,
  setProfNrp,
  profKesatuan,
  setProfKesatuan,
  profDutyCategory,
  setProfDutyCategory,
  profPhotoDataUrl,
  setProfPhotoDataUrl,
  userPhone,
  setUserPhone,
  profSaving,
  onSaveProfile,
  onSignOut,
  toastMessage,
  onDismissToast,
  confirmDelete,
  onCancelDelete,
  onConfirmDelete,
  quotaBanner,
  localGalleryPhotos,
  localGalleryLoading,
  onDeleteLocalPhoto,
  adminSyncSection,
  shiftConfig,
  onSaveShiftConfig,
  broadcasts = [],
  readReceiptsByBroadcast = {},
  onSendBroadcast,
  onDeleteBroadcast,
  onMarkBroadcastRead,
  onOpenLeadershipReport,
  onOpenKoordinasiReport,
  onSwitchToDesktopMap,
  sfxMuted = false,
  onToggleSfxMute,
  allPassengerLogs,
  allPoskos,
  tomTomIncidents = [],
  onTomTomIncidentsUpdate,
  prayerSchedule: externalPrayerSchedule,
  prayerLocationPref = 'auto',
  onChangePrayerLocationPref,
  gpsLoading = false,
  onRequestGpsLocation,
  prayerNotifEnabled = true,
  onTogglePrayerNotif,
  onTestPrayerAlert,
  activePrayerBanner = null,
  onDismissPrayerBanner,
  driveConnected = false,
  onConnectDrive,
  orgOfficials = [],
  onSaveOrgOfficial,
  onDeleteOrgOfficial,
  onSeedOrgOfficials,
  onOpenSuratTugas,
  isDataProcessor = false,
  coordinatorPoskoIds = [],
  userRoles = [],
  activeRoles = [],
  activeRoleFilter = 'ALL',
  onChangeActiveRoleFilter,
  railwayPointOverrides,
  onMovePoskoCoords,
  onMoveRailwayPointCoords,
  onResetRailwayPointCoords,
  asdpScheduleOverrides,
  onSaveAsdpScheduleOverride,
  onResetAsdpScheduleOverride,
  onRefreshPassengerLogs,
}: MobileApkShellProps) {
  const isExternalOfficer = !effectiveIsAdmin && isBkoDutyCategory(effectiveDutyCategory);
  const [activeTab, setActiveTab] = useState<ApkTab>('absensi');
  const [previewPhotoAtt, setPreviewPhotoAtt] = useState<(Attendance & {resolvedPhotoUrl?: string}) | null>(null);
  const [mapSheetOpen, setMapSheetOpen] = useState(false);
  const [mapEngine, setMapEngine] = useState<MapEngineOption>(() => getStoredMapEngine());
  const [mobileTrafficEnabled, setMobileTrafficEnabled] = useState(true);
  const [showPosGroup, setShowPosGroup] = useState(true);
  const [showHubGroup, setShowHubGroup] = useState(true);
  const [mobileRailwayEnabled, setMobileRailwayEnabled] = useState(true);
  const [mobileFreightEnabled, setMobileFreightEnabled] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('poskolalin_freight_layer_enabled');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [freightSimEnabled, setFreightSimEnabled] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('poskolalin_freight_sim_enabled');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [freightSimScenario, setFreightSimScenario] = useState<FreightSimScenario>(() => {
    try {
      const saved = window.localStorage.getItem('poskolalin_freight_sim_scenario');
      if (saved === 'UJI_COBA' || saved === 'LANGSIRAN_KHUSUS' || saved === 'ALL_SIM') {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return 'ALL_SIM';
  });
  useEffect(() => {
    try {
      window.localStorage.setItem('poskolalin_freight_layer_enabled', String(mobileFreightEnabled));
    } catch {
      // ignore storage errors
    }
  }, [mobileFreightEnabled]);
  useEffect(() => {
    try {
      window.localStorage.setItem('poskolalin_freight_sim_enabled', String(freightSimEnabled));
    } catch {
      // ignore storage errors
    }
  }, [freightSimEnabled]);
  useEffect(() => {
    try {
      window.localStorage.setItem('poskolalin_freight_sim_scenario', freightSimScenario);
    } catch {
      // ignore storage errors
    }
  }, [freightSimScenario]);
  const [mobileAsdpEnabled, setMobileAsdpEnabled] = useState(true);
  const [mobileAlkiEnabled, setMobileAlkiEnabled] = useState(true);
  const [mobileTuksEnabled, setMobileTuksEnabled] = useState(true);
  const [mobileTpiEnabled, setMobileTpiEnabled] = useState(false);
  const [vesselFilter, setVesselFilter] = useState<VesselLayerFilter>('ALL');
  const [mobileFlightEnabled, setMobileFlightEnabled] = useState(true);
  const [mobileRefAirfieldsEnabled, setMobileRefAirfieldsEnabled] = useState(true);
  const [mobileWeatherEnabled, setMobileWeatherEnabled] = useState(true);
  const [mobileTsunamiEnabled, setMobileTsunamiEnabled] = useState(true);
  const [mobileFireEnabled, setMobileFireEnabled] = useState(true);
  const [adminDragMode, setAdminDragMode] = useState(false);
  const [clockNow, setClockNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setClockNow(new Date());
    }, 30000);
    return () => window.clearInterval(timer);
  }, []);

  const scheduleActivePoskos = useMemo(
    () =>
      filterPoskosActiveForSptSchedule({
        poskos,
        operation: activeOperation,
        operations,
        assignments,
        shiftConfig,
        now: clockNow,
      }),
    [poskos, activeOperation, operations, assignments, shiftConfig, clockNow]
  );

  const mobilePosPamCount = useMemo(
    () => scheduleActivePoskos.filter((p) => !isPassengerLocationType(p.type)).length,
    [scheduleActivePoskos]
  );
  const mobileDataHubCount = useMemo(
    () => scheduleActivePoskos.filter((p) => isPassengerLocationType(p.type)).length,
    [scheduleActivePoskos]
  );
  const filteredMobilePoskos = useMemo(
    () =>
      scheduleActivePoskos.filter((p) => {
        const isHub = isPassengerLocationType(p.type);
        if (isHub && !showHubGroup) return false;
        if (!isHub && !showPosGroup) return false;
        return true;
      }),
    [scheduleActivePoskos, showHubGroup, showPosGroup]
  );
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [asdpScheduleModalOpen, setAsdpScheduleModalOpen] = useState(false);
  const [flightScheduleModalOpen, setFlightScheduleModalOpen] = useState(false);
  const [weatherModalOpen, setWeatherModalOpen] = useState(false);
  const [tsunamiModalOpen, setTsunamiModalOpen] = useState(false);
  const [fireModalOpen, setFireModalOpen] = useState(false);
  const [quickFireModalOpen, setQuickFireModalOpen] = useState(false);
  const [quickFirePrefillPosko, setQuickFirePrefillPosko] = useState<Posko | null>(null);
  const [quickFreightModalOpen, setQuickFreightModalOpen] = useState(false);
  const [quickFreightPrefill, setQuickFreightPrefill] =
    useState<FreightReportQuickPrefill | null>(null);
  const [inputGuideOpen, setInputGuideOpen] = useState(false);
  useEffect(() => {
    if (!effectiveIsAdmin) setAdminDragMode(false);
  }, [effectiveIsAdmin]);
  const {syncStatus, refreshOfficialSchedules, ...railwaySnapshot} = useBantenRailway({
    enabled: !isExternalOfficer && mobileRailwayEnabled,
    intervalMs: 4000,
    pointOverrides: railwayPointOverrides,
    freightLayerEnabled: mobileFreightEnabled,
    freightSimEnabled,
    freightSimScenario,
    poskoChats,
    poskos,
  });
  const {asdpSnapshot, asdpSyncLoading, refreshAsdp} = useBantenAsdpController({
    enabled: !isExternalOfficer && mobileAsdpEnabled,
    intervalMs: 4000,
    scheduleOverrides: asdpScheduleOverrides,
  });
  const {flightSnapshot, flightSyncLoading, refreshFlights} = useBantenFlights({
    enabled: !isExternalOfficer && mobileFlightEnabled,
    intervalMs: 4000,
  });
  const refreshAllTransportSchedules = useCallback(async () => {
    await Promise.allSettled([
      refreshOfficialSchedules(true),
      refreshAsdp(true),
      refreshFlights(true),
    ]);
  }, [refreshOfficialSchedules, refreshAsdp, refreshFlights]);
  const transportSyncSummary = useMemo(
    () =>
      buildUnifiedTransportSyncSummary({
        syncStatus,
        asdpSnapshot,
        asdpSyncLoading,
        flightSnapshot,
        flightSyncLoading,
      }),
    [syncStatus, asdpSnapshot, asdpSyncLoading, flightSnapshot, flightSyncLoading]
  );
  const {weatherSnapshot, weatherLoading, refreshWeather} = useBantenWeather(!isExternalOfficer);
  const {
    tsunamiSnapshot,
    tsunamiLoading,
    tsunamiSimulationActive,
    setTsunamiSimulationActive,
    refreshTsunami,
  } = useBantenTsunami(!isExternalOfficer);
  const {
    fireSnapshot,
    fireLoading,
    fireSimulationActive,
    setFireSimulationActive,
    refreshFire,
  } = useBantenFire(!isExternalOfficer);
  const [dismissedWeatherAlertIds, setDismissedWeatherAlertIds] = useState<Set<string>>(
    () => new Set()
  );
  const [dismissedDisasterKeys, setDismissedDisasterKeys] = useState<Set<string>>(
    () => new Set()
  );
  const seenPjlAlertIdsRef = useRef<Set<string>>(new Set());
  const pjlInitRef = useRef(false);
  const seenFreightReportIdsRef = useRef<Set<string>>(new Set());
  const freightReportsInitRef = useRef(false);
  const seenAsdpStatusRef = useRef<Map<string, AsdpVesselStatus>>(new Map());
  const asdpInitRef = useRef(false);
  const prevCgkLoadRef = useRef<'NORMAL' | 'PADAT' | 'TINGGI' | null>(null);
  const seenFlightPhaseRef = useRef<Map<string, FlightPhase>>(new Map());
  const flightPhaseInitRef = useRef(false);
  const seenWeatherAlertIdsRef = useRef<Set<string>>(new Set());
  const weatherAlertsInitRef = useRef(false);
  const seenTsunamiKeysRef = useRef<Set<string>>(new Set());
  const tsunamiInitRef = useRef(false);
  const seenFireReportIdsRef = useRef<Set<string>>(new Set());
  const fireReportsInitRef = useRef(false);
  const seenHotspotIdsRef = useRef<Set<string>>(new Set());
  const hotspotsInitRef = useRef(false);

  const mobileOfficerFireReports = useMemo(
    () => extractOfficerFireReports(poskoChats, poskos),
    [poskoChats, poskos]
  );
  const mobileHasTsunamiAlert =
    tsunamiSnapshot?.warningLevel === 'AWAS' ||
    tsunamiSnapshot?.warningLevel === 'SIAGA' ||
    tsunamiSnapshot?.warningLevel === 'WASPADA';
  const mobileFireIncidentCount =
    mobileOfficerFireReports.length + (fireSnapshot?.hotspots.length ?? 0);
  const canReportFire = Boolean(!isExternalOfficer && onSendPoskoChat);
  const canReportFreight = Boolean(!isExternalOfficer && onSendPoskoChat);
  const mobileFreightTrainCount = useMemo(
    () => railwaySnapshot.activeTrains.filter((t) => t.isFreight).length,
    [railwaySnapshot.activeTrains]
  );

  const openQuickFireReport = useCallback((prefill?: Posko | null) => {
    setQuickFirePrefillPosko(prefill ?? null);
    setQuickFireModalOpen(true);
  }, []);

  const openQuickFreightReport = useCallback((prefill?: FreightReportQuickPrefill | null) => {
    setQuickFreightPrefill(prefill ?? null);
    setQuickFreightModalOpen(true);
  }, []);

  useEffect(() => {
    if (!tsunamiSnapshot || isExternalOfficer) return;
    const isWarn =
      tsunamiSnapshot.warningLevel === 'AWAS' ||
      tsunamiSnapshot.warningLevel === 'SIAGA' ||
      tsunamiSnapshot.warningLevel === 'WASPADA';
    const urgentQuakes = tsunamiSnapshot.bantenRelevantQuakes.filter(
      (q) => q.isTsunamiPotential || q.magnitude >= 5.0
    );
    if (
      tsunamiSnapshot.latestAutoGempa &&
      (tsunamiSnapshot.latestAutoGempa.isTsunamiPotential ||
        (tsunamiSnapshot.latestAutoGempa.isBantenRelevant &&
          tsunamiSnapshot.latestAutoGempa.magnitude >= 5.0)) &&
      !urgentQuakes.some((q) => q.id === tsunamiSnapshot.latestAutoGempa?.id)
    ) {
      urgentQuakes.unshift(tsunamiSnapshot.latestAutoGempa);
    }

    const keys = urgentQuakes.map((q) => `${tsunamiSnapshot.warningLevel}:${q.eventKey}`);
    const nextSet = new Set(keys);

    if (!tsunamiInitRef.current) {
      tsunamiInitRef.current = true;
      seenTsunamiKeysRef.current = nextSet;
      if (isWarn) {
        if (!sfxMuted) playTsunamiSirenSfx();
        void showSwNotification({
          title: `PERINGATAN DINI TSUNAMI BMKG (${tsunamiSnapshot.warningLevel})`,
          body: `${tsunamiSnapshot.warningHeadline} — ${tsunamiSnapshot.warningDetail}`,
          tag: `tsunami-init-${tsunamiSnapshot.warningLevel}`,
          renotify: true,
          requireInteraction: true,
          vibrate: [350, 120, 350, 120, 500],
          silent: sfxMuted,
          data: {kind: 'tsunami', url: '/'},
        });
      }
      return;
    }

    const newlyDetected = urgentQuakes.find(
      (q) => !seenTsunamiKeysRef.current.has(`${tsunamiSnapshot.warningLevel}:${q.eventKey}`)
    );
    seenTsunamiKeysRef.current = nextSet;

    if (newlyDetected || (isWarn && tsunamiSimulationActive)) {
      if (!sfxMuted) {
        playTsunamiSirenSfx();
      }
      const isHidden =
        typeof document !== 'undefined' && document.visibilityState === 'hidden';
      if (isHidden || isWarn) {
        void showSwNotification({
          title: isWarn
            ? `DARURAT TSUNAMI BMKG (${tsunamiSnapshot.warningLevel})`
            : `GEMPA SELAT SUNDA / BANTEN M ${newlyDetected?.magnitude.toFixed(1) || ''}`,
          body: newlyDetected
            ? `${newlyDetected.wilayah} · ${newlyDetected.potensi}`
            : tsunamiSnapshot.warningDetail,
          tag: `tsunami-${newlyDetected?.eventKey || tsunamiSnapshot.warningLevel}`,
          renotify: true,
          requireInteraction: true,
          vibrate: [350, 120, 350, 120, 500],
          silent: sfxMuted,
          data: {kind: 'tsunami', url: '/'},
        });
      }
    }
  }, [tsunamiSnapshot, tsunamiSimulationActive, sfxMuted, isExternalOfficer]);

  useEffect(() => {
    if (isExternalOfficer) return;
    const nextIds = new Set(mobileOfficerFireReports.map((r) => r.id));
    if (!fireReportsInitRef.current) {
      fireReportsInitRef.current = true;
      seenFireReportIdsRef.current = nextIds;
      return;
    }
    const newest = mobileOfficerFireReports.find((r) => !seenFireReportIdsRef.current.has(r.id));
    seenFireReportIdsRef.current = nextIds;
    if (newest) {
      if (!sfxMuted) {
        playFireAlarmSfx();
      }
      void showSwNotification({
        title: `DARURAT KEBAKARAN · ${newest.corridorName}`,
        body: `${newest.categoryLabel} (${newest.senderLabel}). Damkar terdekat: ${newest.nearestDamkar.name} (${newest.nearestDamkar.phone})`,
        tag: `fire-report-${newest.id}`,
        renotify: true,
        requireInteraction: true,
        vibrate: [260, 100, 260, 100, 260],
        silent: sfxMuted,
        data: {kind: 'fire', url: '/'},
      });
    }
  }, [mobileOfficerFireReports, sfxMuted, isExternalOfficer]);

  useEffect(() => {
    if (isExternalOfficer) return;
    const hotspots = fireSnapshot?.hotspots ?? [];
    const nextIds = new Set(hotspots.map((h) => h.id));
    if (!hotspotsInitRef.current) {
      hotspotsInitRef.current = true;
      seenHotspotIdsRef.current = nextIds;
      return;
    }
    const newest = hotspots.find((h) => !seenHotspotIdsRef.current.has(h.id));
    seenHotspotIdsRef.current = nextIds;
    if (newest) {
      if (!sfxMuted) {
        playFireAlarmSfx();
      }
      if (
        (typeof document !== 'undefined' && document.visibilityState === 'hidden') ||
        newest.source === 'simulation'
      ) {
        void showSwNotification({
          title: `HOTSPOT TITIK PANAS BANTEN (${Math.round(newest.brightnessK)}K)`,
          body: `${newest.satellite} mendeteksi titik panas ±${newest.distanceToCorridorKm} km dari ${newest.corridorName}.`,
          tag: `hotspot-${newest.id}`,
          renotify: true,
          requireInteraction: true,
          vibrate: [260, 100, 260, 100, 260],
          silent: sfxMuted,
          data: {kind: 'fire', url: '/'},
        });
      }
    }
  }, [fireSnapshot, sfxMuted, isExternalOfficer]);

  useEffect(() => {
    const activeIds = new Set(railwaySnapshot.activeAlerts.map((a) => a.id));
    if (!pjlInitRef.current) {
      pjlInitRef.current = true;
      seenPjlAlertIdsRef.current = activeIds;
      return;
    }
    const newAlert = railwaySnapshot.activeAlerts.find(
      (a) => !seenPjlAlertIdsRef.current.has(a.id)
    );
    seenPjlAlertIdsRef.current = activeIds;
    if (
      newAlert &&
      mobileRailwayEnabled &&
      (!newAlert.isFreight || mobileFreightEnabled) &&
      !isExternalOfficer
    ) {
      if (!sfxMuted) {
        playPjlWarningSfx(newAlert.serviceType);
      }
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        void showSwNotification({
          title: `${newAlert.isFreight ? 'PJL KA Barang / Langsiran' : 'Peringatan PJL Kereta Api'} · ${newAlert.trainName}`,
          body: `${newAlert.pjlName} (${newAlert.trainNumber}) melintas jarak ±${Math.round(newAlert.distanceMeters)} m.${
            newAlert.roadQueueEstimate ? ` ${newAlert.roadQueueEstimate.summaryText}` : ''
          }`,
          tag: `pjl-${newAlert.id}`,
          renotify: true,
          requireInteraction: true,
          silent: sfxMuted,
          data: {kind: 'railway', url: '/'},
        });
      }
    }
  }, [
    railwaySnapshot.activeAlerts,
    sfxMuted,
    mobileRailwayEnabled,
    mobileFreightEnabled,
    isExternalOfficer,
  ]);

  useEffect(() => {
    if (isExternalOfficer) return;
    const reports = railwaySnapshot.freightFieldReports ?? [];
    const nextIds = new Set(reports.map((r) => r.id));
    if (!freightReportsInitRef.current) {
      freightReportsInitRef.current = true;
      seenFreightReportIdsRef.current = nextIds;
      return;
    }
    const newest = reports.find((r) => !seenFreightReportIdsRef.current.has(r.id));
    seenFreightReportIdsRef.current = nextIds;
    if (newest && mobileRailwayEnabled && mobileFreightEnabled) {
      if (!sfxMuted) {
        playPjlWarningSfx(
          newest.cargoCategory === 'Langsir / Khusus' ? 'LANGSIR_KHUSUS' : 'KA_BARANG'
        );
      }
      void showSwNotification({
        title: `LAPORAN POS PJL · ${newest.trainCode} (${newest.cargoCategory})`,
        body: `${newest.pjlName} (${newest.directionText}) · ${newest.queueImpact.summaryText} · Pelapor: ${newest.senderLabel}`,
        tag: `freight-report-${newest.id}`,
        renotify: true,
        requireInteraction: true,
        silent: sfxMuted,
        data: {kind: 'railway', url: '/'},
      });
    }
  }, [
    railwaySnapshot.freightFieldReports,
    sfxMuted,
    mobileRailwayEnabled,
    mobileFreightEnabled,
    isExternalOfficer,
  ]);

  useEffect(() => {
    const vessels = asdpSnapshot?.vessels;
    if (!vessels || vessels.length === 0) return;

    const nextMap = new Map<string, AsdpVesselStatus>();
    for (const v of vessels) {
      nextMap.set(v.tripId, v.status);
    }

    if (!asdpInitRef.current) {
      asdpInitRef.current = true;
      seenAsdpStatusRef.current = nextMap;
      return;
    }

    let transitionedVessel = null as (typeof vessels)[number] | null;
    for (const v of vessels) {
      const prevStatus = seenAsdpStatusRef.current.get(v.tripId);
      if (
        prevStatus &&
        prevStatus !== v.status &&
        (v.status === 'BERLAYAR' || v.status === 'TIBA')
      ) {
        transitionedVessel = v;
        break;
      }
    }

    seenAsdpStatusRef.current = nextMap;
    if (transitionedVessel && mobileAsdpEnabled && !isExternalOfficer) {
      if (!sfxMuted) {
        playShipHornSfx();
      }
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        void showSwNotification({
          title: `Kapal ASDP ${transitionedVessel.vesselName} ${transitionedVessel.status === 'BERLAYAR' ? 'Berangkat' : 'Tiba'}`,
          body: `Dermaga ${transitionedVessel.dermagaNumber} · ${transitionedVessel.directionLabel}`,
          tag: `asdp-${transitionedVessel.tripId}-${transitionedVessel.status}`,
          silent: sfxMuted,
          data: {kind: 'asdp', url: '/'},
        });
      }
    }
  }, [asdpSnapshot, sfxMuted, mobileAsdpEnabled, isExternalOfficer]);

  useEffect(() => {
    const alerts = weatherSnapshot?.alerts;
    if (!alerts || isExternalOfficer) return;
    const severe = alerts.filter(
      (a) =>
        a.severity === 'ekstrem' ||
        a.severity === 'tinggi' ||
        a.kind === 'HIGH_WAVE' ||
        a.kind === 'HEAVY_RAIN'
    );
    const nextIds = new Set(severe.map((a) => a.id));
    if (!weatherAlertsInitRef.current) {
      weatherAlertsInitRef.current = true;
      seenWeatherAlertIdsRef.current = nextIds;
      return;
    }
    const newlyTriggered = severe.filter((a) => !seenWeatherAlertIdsRef.current.has(a.id));
    seenWeatherAlertIdsRef.current = nextIds;
    if (
      newlyTriggered.length > 0 &&
      typeof document !== 'undefined' &&
      document.visibilityState === 'hidden'
    ) {
      const top = newlyTriggered[0];
      void showSwNotification({
        title: `Peringatan Cuaca / Gelombang Banten — ${top.targetName}`,
        body: `${top.headline}: ${top.detail}`,
        tag: `weather-${top.id}`,
        renotify: true,
        requireInteraction: true,
        silent: sfxMuted,
        data: {kind: 'weather', url: '/'},
      });
    }
  }, [weatherSnapshot, sfxMuted, isExternalOfficer]);

  useEffect(() => {
    const level = flightSnapshot?.cgkSummary.terminalLoadLevel;
    if (!level) return;
    if (prevCgkLoadRef.current === null) {
      prevCgkLoadRef.current = level;
      return;
    }
    const escalatedToHigh = prevCgkLoadRef.current !== 'TINGGI' && level === 'TINGGI';
    prevCgkLoadRef.current = level;
    if (escalatedToHigh && mobileFlightEnabled && !isExternalOfficer) {
      if (!sfxMuted) {
        playAirportChimeSfx();
      }
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        void showSwNotification({
          title: 'Bandara Soekarno-Hatta (CGK) · Beban Terminal TINGGI',
          body: flightSnapshot?.linkedTollCorridorAlert.reason || 'Kepadatan keberangkatan/kedatangan CGK meningkat.',
          tag: 'flight-cgk-tinggi',
          silent: sfxMuted,
          data: {kind: 'flight', url: '/'},
        });
      }
    }
  }, [flightSnapshot, sfxMuted, mobileFlightEnabled, isExternalOfficer]);

  useEffect(() => {
    if (!flightSnapshot) return;
    const merged = new Map<string, {phase: FlightPhase; aircraftCategory: AircraftCategory}>();
    for (const item of flightSnapshot.scheduleItems) {
      merged.set(item.id, {phase: item.phase, aircraftCategory: item.aircraftCategory});
    }
    for (const live of flightSnapshot.activeFlights) {
      merged.set(live.id, {phase: live.phase, aircraftCategory: live.aircraftCategory});
    }

    const nextPhases = new Map<string, FlightPhase>();
    for (const [id, info] of merged.entries()) {
      nextPhases.set(id, info.phase);
    }

    if (!flightPhaseInitRef.current) {
      flightPhaseInitRef.current = true;
      seenFlightPhaseRef.current = nextPhases;
      return;
    }

    let triggeredKind: 'takeoff' | 'landing' | null = null;
    let triggeredCategory: AircraftCategory = 'JET';

    for (const [id, info] of merged.entries()) {
      const prevPhase = seenFlightPhaseRef.current.get(id);
      if (!prevPhase || prevPhase === info.phase) continue;

      if (
        (info.phase === 'TAKEOFF_CLIMB' || info.phase === 'DEPARTED') &&
        prevPhase !== 'TAKEOFF_CLIMB' &&
        prevPhase !== 'DEPARTED'
      ) {
        triggeredKind = 'takeoff';
        triggeredCategory = info.aircraftCategory;
        break;
      }

      if (info.phase === 'LANDED') {
        triggeredKind = 'landing';
        triggeredCategory = info.aircraftCategory;
        break;
      }
    }

    seenFlightPhaseRef.current = nextPhases;

    if (triggeredKind && mobileFlightEnabled && !isExternalOfficer && !sfxMuted) {
      if (triggeredKind === 'takeoff') {
        playFlightTakeoffSfx({aircraftCategory: triggeredCategory});
      } else {
        playFlightLandingSfx({aircraftCategory: triggeredCategory});
      }
    }
  }, [flightSnapshot, sfxMuted, mobileFlightEnabled, isExternalOfficer]);

  const handleSelectMapEngine = (next: MapEngineOption) => {
    setMapEngine(next);
    saveStoredMapEngine(next);
  };
  useEffect(() => {
    const onQuotaEvent = () => {
      if (hasGoogleMapsApiKey()) {
        setMapEngine('google');
        saveStoredMapEngine('google');
      }
    };
    window.addEventListener('tomtom-quota-exceeded', onQuotaEvent);
    return () => window.removeEventListener('tomtom-quota-exceeded', onQuotaEvent);
  }, []);
  const [chatSheetOpen, setChatSheetOpen] = useState(false);
  const [chatUnreadCount, setChatUnreadCount] = useState(0);
  const seenChatIdsRef = useRef<Set<string>>(new Set());
  const chatUnreadInitRef = useRef(false);
  const [mapFocus, setMapFocus] = useState<MapFocusTarget | null>(null);
  const [userMgmtOpen, setUserMgmtOpen] = useState(false);
  const [orgSheetOpen, setOrgSheetOpen] = useState(false);
  const [verifyingAttId, setVerifyingAttId] = useState<string | null>(null);
  const [verifyDraftStatus, setVerifyDraftStatus] =
    useState<AttendanceVerificationStatus>('Disetujui');
  const [verifyDraftNote, setVerifyDraftNote] = useState('');
  const [duplicatingOpId, setDuplicatingOpId] = useState<string | null>(null);
  const [isExcelModalOpen, setIsExcelModalOpen] = useState(false);

  const assignedPoskoIdSet = useMemo(
    () => new Set(assignedPassengerPoskos.map((p) => p.id)),
    [assignedPassengerPoskos]
  );
  const isOfficerMissingAssignment = !effectiveIsAdmin && assignedPassengerPoskos.length === 0;

  const effectiveRoleListForChat = useMemo<Array<DutyCategory | CanonicalDutyCategory>>(
    () => (activeRoles && activeRoles.length > 0 ? activeRoles : [effectiveDutyCategory]),
    [activeRoles, effectiveDutyCategory]
  );

  const chatPerms = useMemo(
    () =>
      resolveChatPermissions({
        isAdmin: effectiveIsAdmin,
        roles: effectiveRoleListForChat,
        isDisabled: Boolean(userBadge?.isDisabled && !isBootstrappedAdmin),
      }),
    [effectiveIsAdmin, effectiveRoleListForChat, userBadge?.isDisabled, isBootstrappedAdmin]
  );

  const accessiblePoskoChats = useMemo(
    () =>
      poskoChats.filter((msg) =>
        canAccessChatMessage({
          msg,
          currentUserUid: userUid,
          isAdmin: effectiveIsAdmin,
          canDataChat: chatPerms.canDataChat,
          canLalinChat: chatPerms.canLalinChat,
          canUseChat: chatPerms.canUseChat,
        })
      ),
    [poskoChats, userUid, effectiveIsAdmin, chatPerms]
  );

  useEffect(() => {
    if (!chatUnreadInitRef.current) {
      seenChatIdsRef.current = new Set(accessiblePoskoChats.map((m) => m.id));
      chatUnreadInitRef.current = true;
      return;
    }
    let newlyArrived = 0;
    for (const msg of accessiblePoskoChats) {
      if (!seenChatIdsRef.current.has(msg.id)) {
        seenChatIdsRef.current.add(msg.id);
        if (!chatSheetOpen && msg.senderUid !== userUid) {
          newlyArrived += 1;
        }
      }
    }
    if (newlyArrived > 0 && !chatSheetOpen) {
      setChatUnreadCount((c) => c + newlyArrived);
    }
  }, [accessiblePoskoChats, chatSheetOpen, userUid]);

  useEffect(() => {
    if (chatSheetOpen) {
      setChatUnreadCount(0);
    }
  }, [chatSheetOpen]);

  useEffect(() => {
    if (isExternalOfficer && activeTab === 'notifikasi') {
      setActiveTab('absensi');
    }
    if (isExternalOfficer && mapSheetOpen) {
      setMapSheetOpen(false);
    }
  }, [isExternalOfficer, activeTab, mapSheetOpen]);

  // Live GPS coordinates for "Posko terdekat" distance card on Absensi tab
  const [gpsCoords, setGpsCoords] = useState<{lat: number; lng: number} | null>(null);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsCoords({
          lat: clampLat(pos.coords.latitude),
          lng: clampLng(pos.coords.longitude),
        });
        setGpsAccuracy(Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null);
      },
      () => {
        // Keep null if GPS unavailable
      },
      {enableHighAccuracy: true, timeout: 10000, maximumAge: 15000}
    );

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        setGpsCoords({
          lat: clampLat(pos.coords.latitude),
          lng: clampLng(pos.coords.longitude),
        });
        setGpsAccuracy(Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null);
      },
      () => {
        // Ignore transient watch error
      },
      {enableHighAccuracy: true, maximumAge: 10000, timeout: 15000}
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, []);

  const assignedInfo = useMemo(
    () =>
      resolveOfficerAssignedPoskoAndShift({
        userBadge,
        poskos,
        assignments,
        shiftConfig,
        gpsLat: gpsCoords?.lat ?? null,
        gpsLng: gpsCoords?.lng ?? null,
      }),
    [userBadge, poskos, assignments, shiftConfig, gpsCoords]
  );

  const isPatrolOfficer =
    effectiveDutyCategory === 'Petugas Patroli' ||
    (!effectiveIsAdmin && isPatrolOfficerAssignment(userBadge, assignedInfo.assignment));

  // Nearest Posko purely by GPS coordinates (for "Posko terdekat" card)
  const nearestPoskoInfo = useMemo(() => {
    if (poskos.length === 0) return {posko: null, distanceMeters: null as number | null};
    if (!gpsCoords) {
      return {posko: assignedInfo.posko || poskos[0], distanceMeters: null as number | null};
    }
    let nearest = poskos[0];
    let minDist = calculateDistanceMeters(gpsCoords.lat, gpsCoords.lng, nearest.lat, nearest.lng);
    for (let i = 1; i < poskos.length; i++) {
      const d = calculateDistanceMeters(gpsCoords.lat, gpsCoords.lng, poskos[i].lat, poskos[i].lng);
      if (d < minDist) {
        minDist = d;
        nearest = poskos[i];
      }
    }
    return {posko: nearest, distanceMeters: minDist};
  }, [poskos, gpsCoords, assignedInfo.posko]);

  const targetDistanceMeters = useMemo(() => {
    const target = assignedInfo.posko || nearestPoskoInfo.posko;
    if (!target || !gpsCoords) return null;
    return calculateDistanceMeters(gpsCoords.lat, gpsCoords.lng, target.lat, target.lng);
  }, [assignedInfo.posko, nearestPoskoInfo.posko, gpsCoords]);

  const patrolValidation = useMemo(() => {
    if (!isPatrolOfficer || !gpsCoords) return null;
    const anchorPosko = assignedInfo.posko || nearestPoskoInfo.posko;
    return validatePatrolLocation({
      lat: gpsCoords.lat,
      lng: gpsCoords.lng,
      accuracyMeters: gpsAccuracy ?? 15,
      anchorPosko,
      patrolCorridorId: assignedInfo.assignment?.patrolCorridorId,
      patrolCorridorName:
        assignedInfo.assignment?.patrolCorridorName || anchorPosko?.corridor,
    });
  }, [
    isPatrolOfficer,
    gpsCoords,
    gpsAccuracy,
    assignedInfo.posko,
    assignedInfo.assignment,
    nearestPoskoInfo.posko,
  ]);

  const shiftSummary = useMemo(
    () => getActiveShiftStatusSummary(shiftConfig, clockNow),
    [shiftConfig, clockNow]
  );

  const localPhotoById = useMemo(() => {
    const map = new Map<string, LocalActivityPhoto>();
    for (const p of localGalleryPhotos) {
      map.set(p.id, p);
    }
    return map;
  }, [localGalleryPhotos]);

  const todayDate = getTodayDateString();
  const yesterdayDate = getYesterdayDateString();

  const todayAttendances = useMemo(
    () => attendances.filter((a) => a.checkInDate === todayDate),
    [attendances, todayDate]
  );

  // Officer presence metrics for Shift Header & Per-Posko "Posko lainnya" rows
  const shiftAttendanceMetrics = useMemo(() => {
    let totalFromAssignments = 0;
    const presentKeys = new Set<string>();
    for (const p of scheduleActivePoskos) {
      const scheduledAsgs = getPoskoScheduledAssignmentsForNow({
        poskoId: p.id,
        assignments,
        operation: activeOperation,
        shiftConfig,
        now: clockNow,
      });
      totalFromAssignments += scheduledAsgs.length;
      const activeShiftAtts = getPoskoAttendancesForActiveShift({
        poskoId: p.id,
        attendances,
        operation: activeOperation,
        shiftConfig,
        now: clockNow,
      });
      for (const att of activeShiftAtts) {
        const cleanNrp = normalizeOfficialIdDigits(att.nrp || '');
        const key =
          (att.userId && att.userId.trim()) ||
          cleanNrp ||
          att.officerName.trim().toLowerCase();
        if (key) presentKeys.add(key);
      }
    }

    const totalFromPoskos = scheduleActivePoskos.reduce(
      (sum, p) => sum + (p.targetPersonnel || 0),
      0
    );
    const totalPersonnel =
      totalFromAssignments > 0
        ? totalFromAssignments
        : Math.max(totalFromPoskos, scheduleActivePoskos.length);

    const presentCount = presentKeys.size;
    const progressPct =
      totalPersonnel > 0 ? Math.min(100, Math.round((presentCount / totalPersonnel) * 100)) : 0;
    return {presentCount, totalPersonnel, progressPct};
  }, [scheduleActivePoskos, assignments, activeOperation, shiftConfig, clockNow, attendances]);

  const poskoStatsMap = useMemo(() => {
    const map = new Map<string, {present: number; target: number}>();
    for (const p of scheduleActivePoskos) {
      const assignedCount = getPoskoScheduledAssignmentsForNow({
        poskoId: p.id,
        assignments,
        operation: activeOperation,
        shiftConfig,
        now: clockNow,
      }).length;
      const target = assignedCount > 0 ? assignedCount : Math.max(1, p.targetPersonnel || 1);
      const presentSet = new Set<string>();
      const activeShiftAtts = getPoskoAttendancesForActiveShift({
        poskoId: p.id,
        attendances,
        operation: activeOperation,
        shiftConfig,
        now: clockNow,
      });
      for (const att of activeShiftAtts) {
        const cleanNrp = normalizeOfficialIdDigits(att.nrp || '');
        const key =
          (att.userId && att.userId.trim()) ||
          cleanNrp ||
          att.officerName.trim().toLowerCase();
        if (key) presentSet.add(key);
      }
      map.set(p.id, {present: presentSet.size, target});
    }
    return map;
  }, [scheduleActivePoskos, assignments, activeOperation, shiftConfig, clockNow, attendances]);

  const myTodayAttendances = useMemo(
    () =>
      todayAttendances.filter(
        (a) => a.userId === userUid || a.recordedByUid === userUid
      ),
    [todayAttendances, userUid]
  );
  const coordinatorPoskoSet = useMemo(
    () => new Set(coordinatorPoskoIds),
    [coordinatorPoskoIds]
  );

  const visibleAttendances = useMemo(() => {
    if (effectiveIsAdmin || isDataProcessor) return attendances;
    if (coordinatorPoskoSet.size > 0) {
      return attendances.filter(
        (a) =>
          a.userId === userUid ||
          a.recordedByUid === userUid ||
          coordinatorPoskoSet.has(a.poskoId)
      );
    }
    if (myTodayAttendances.length > 0) return myTodayAttendances;
    return attendances.filter((a) => a.userId === userUid || a.recordedByUid === userUid);
  }, [effectiveIsAdmin, isDataProcessor, coordinatorPoskoSet, myTodayAttendances, attendances, userUid]);

  const todayPassengerLogs = useMemo(
    () => passengerLogs.filter((l) => l.logDate === todayDate),
    [passengerLogs, todayDate]
  );
  const yesterdayPassengerLogs = useMemo(
    () => passengerLogs.filter((l) => l.logDate === yesterdayDate),
    [passengerLogs, yesterdayDate]
  );
  const totalPassengersToday = useMemo(
    () =>
      todayPassengerLogs
        .filter((l) => l.hubType !== 'Toll')
        .reduce((s, l) => s + Math.max(0, l.totalPassengers ?? (l.arrivals || 0) + (l.departures || 0)), 0),
    [todayPassengerLogs]
  );
  const totalPassengersYesterday = useMemo(
    () =>
      yesterdayPassengerLogs
        .filter((l) => l.hubType !== 'Toll')
        .reduce((s, l) => s + Math.max(0, l.totalPassengers ?? (l.arrivals || 0) + (l.departures || 0)), 0),
    [yesterdayPassengerLogs]
  );
  const totalTollVehiclesToday = useMemo(
    () =>
      todayPassengerLogs
        .filter((l) => l.hubType === 'Toll')
        .reduce((s, l) => s + extractTollVehicleTotal(l), 0),
    [todayPassengerLogs]
  );
  const totalVehiclesToday = useMemo(
    () =>
      todayPassengerLogs.reduce(
        (s, l) =>
          s + (l.hubType === 'Toll' ? extractTollVehicleTotal(l) : Math.max(0, l.vehicleCount || 0)),
        0
      ),
    [todayPassengerLogs]
  );

  const passengerDelta = useMemo(() => {
    if (totalPassengersYesterday <= 0) {
      return {hasYesterday: false, diff: 0, pctLabel: 'Belum ada data kemarin'};
    }
    const diff = totalPassengersToday - totalPassengersYesterday;
    const pct = Math.round((Math.abs(diff) / totalPassengersYesterday) * 100);
    if (diff > 0) {
      return {
        hasYesterday: true,
        diff,
        pctLabel: `+${pct}% (+${diff.toLocaleString('id-ID')}) vs kemarin`,
      };
    }
    if (diff < 0) {
      return {
        hasYesterday: true,
        diff,
        pctLabel: `-${pct}% (${diff.toLocaleString('id-ID')}) vs kemarin`,
      };
    }
    return {
      hasYesterday: true,
      diff: 0,
      pctLabel: `Sama seperti kemarin (${totalPassengersYesterday.toLocaleString('id-ID')})`,
    };
  }, [totalPassengersToday, totalPassengersYesterday]);

  const hubSummaryToday = useMemo(() => {
    const map = new Map<PassengerHubType, {passengers: number; vehicles: number; logs: number}>();
    for (const t of PASSENGER_HUB_TYPES) {
      map.set(t, {passengers: 0, vehicles: 0, logs: 0});
    }
    for (const log of todayPassengerLogs) {
      const curr = map.get(log.hubType) || {passengers: 0, vehicles: 0, logs: 0};
      if (log.hubType === 'Toll') {
        curr.vehicles += extractTollVehicleTotal(log);
      } else {
        curr.passengers += Math.max(0, log.totalPassengers ?? (log.arrivals || 0) + (log.departures || 0));
        curr.vehicles += Math.max(0, log.vehicleCount || 0);
      }
      curr.logs += 1;
      map.set(log.hubType, curr);
    }
    return PASSENGER_HUB_TYPES.map((hubType) => ({
      hubType,
      ...(map.get(hubType) || {passengers: 0, vehicles: 0, logs: 0}),
    }));
  }, [todayPassengerLogs]);

  const lalinRecap = useMemo(
    () =>
      computeLalinStatusRecap({
        corridors: bantenTraffic.corridors,
        poskoChats,
        tomTomIncidents,
        loading: bantenTraffic.loading,
      }),
    [bantenTraffic.corridors, bantenTraffic.loading, poskoChats, tomTomIncidents]
  );
  const macetCount = lalinRecap.macet;
  const padatCount = lalinRecap.padat;
  const pendingUserCount = useMemo(
    () =>
      allUsers.filter((u) => u.dutyCategory === 'Menunggu Penetapan').length +
      (nipAccounts ? nipAccounts.filter((a) => a.status === 'pending').length : 0),
    [allUsers, nipAccounts]
  );

  const userAssignedRoles = useMemo<OfficerTaskRole[]>(() => {
    if (!userBadge) return [];
    const normName = userBadge.displayName.trim().toLowerCase();
    const normNrp = normalizeNipString(userBadge.nrp || '').toLowerCase();
    const roleSet = new Set<OfficerTaskRole>();
    for (const a of assignments) {
      if (!a.isActive) continue;
      const nipMatch = Boolean(normNrp) && normalizeNipString(a.nip || '').toLowerCase() === normNrp;
      const nameMatch = Boolean(normName) && a.officerName.trim().toLowerCase() === normName;
      if (nipMatch || nameMatch) {
        for (const r of getAssignmentRoles(a)) roleSet.add(r);
      }
    }
    return Array.from(roleSet);
  }, [userBadge, assignments]);

  const unreadBroadcasts = useMemo(() => {
    return broadcasts.filter((b) => {
      const audienceMatch =
        effectiveIsAdmin ||
        b.targetAudience === 'Semua Petugas' ||
        userAssignedRoles.includes(b.targetAudience as OfficerTaskRole) ||
        doesAudienceMatchDutyCategory(b.targetAudience, effectiveDutyCategory);
      if (!audienceMatch) return false;
      const receipts = readReceiptsByBroadcast[b.id] || [];
      return !receipts.some((r) => r.uid === userUid);
    });
  }, [
    broadcasts,
    readReceiptsByBroadcast,
    effectiveIsAdmin,
    effectiveDutyCategory,
    userAssignedRoles,
    userUid,
  ]);

  const notifBadgeCount =
    macetCount +
    lalinRecap.darurat +
    (weatherSnapshot?.alerts.length ?? 0) +
    railwaySnapshot.activeAlerts.length +
    unreadBroadcasts.length +
    (effectiveIsAdmin ? pendingUserCount : 0);
  const userInitials = useMemo(() => getInitials(displayName), [displayName]);

  const tabTitle: Record<ApkTab, string> = {
    absensi: 'PoskoLalin Dishub',
    pengisian: isExternalOfficer
      ? 'Pengisian Data'
      : canViewPassengerData
        ? 'Pengisian Simpul'
        : 'Laporan Kegiatan',
    nataru: isExternalOfficer
      ? 'Rekap Data'
      : activeOperation?.name
        ? `Rekap ${activeOperation.name}`
        : 'Rekap Simpul & Lalu Lintas',
    notifikasi: 'Notifikasi & Siaga',
    profil: 'Profil Petugas',
  };

  // Keep headless traffic monitor alive whenever full map sheet is closed (skip for external officers).
  const needHeadlessTrafficMonitor =
    (!mapSheetOpen || mapEngine === 'google') && !isExternalOfficer;

  const cardDisplayPosko = nearestPoskoInfo.posko || assignedInfo.posko;
  const cardDistanceMeters = nearestPoskoInfo.distanceMeters ?? targetDistanceMeters;

  const otherPoskos = useMemo(() => {
    if (!cardDisplayPosko) return scheduleActivePoskos;
    const others = scheduleActivePoskos.filter((p) => p.id !== cardDisplayPosko.id);
    return others.length > 0 ? others : scheduleActivePoskos;
  }, [scheduleActivePoskos, cardDisplayPosko]);

  const cardRadius =
    cardDisplayPosko?.radiusMeters ??
    assignedInfo.posko?.radiusMeters ??
    DEFAULT_ATTENDANCE_RADIUS_METERS;
  const isCardWithinRadius = cardDistanceMeters !== null && cardDistanceMeters <= cardRadius;

  const unreadBroadcastIdSet = useMemo(
    () => new Set(unreadBroadcasts.map((b) => b.id)),
    [unreadBroadcasts]
  );

  const resolvedPrayerSchedule = useMemo(
    () =>
      externalPrayerSchedule ??
      computePrayerScheduleForLocation(
        assignedInfo.posko
          ? {
              key: `posko-${assignedInfo.posko.id}`,
              label: `${assignedInfo.posko.code} · ${assignedInfo.posko.name}`,
              lat: assignedInfo.posko.lat,
              lng: assignedInfo.posko.lng,
              source: 'assigned',
              poskoId: assignedInfo.posko.id,
            }
          : DEFAULT_BANTEN_PRAYER_LOCATION,
        clockNow
      ),
    [externalPrayerSchedule, assignedInfo.posko, clockNow]
  );

  return (
    <div className="min-h-[100dvh] dishub-warm-canvas text-[#2B1D18] dark:text-slate-100 flex flex-col">
      {quotaBanner}
      <BantenRadioMiniStrip />
      {!isExternalOfficer && !mapSheetOpen && (
        <div className="px-3 pt-2 space-y-1.5">
          <EmergencyDisasterBanner
            compact
            tsunamiSnapshot={tsunamiSnapshot}
            fireSnapshot={fireSnapshot}
            officerFireReports={mobileOfficerFireReports}
            dismissedKeys={dismissedDisasterKeys}
            onDismissKey={(k) =>
              setDismissedDisasterKeys((prev) => new Set(prev).add(k))
            }
            onFocusMap={(target) => {
              setMapFocus(target);
              setMapSheetOpen(true);
            }}
            onOpenTsunamiModal={() => setTsunamiModalOpen(true)}
            onOpenFireModal={() => setFireModalOpen(true)}
            canReportFire={canReportFire}
            onOpenQuickFireReport={() => openQuickFireReport(null)}
          />
          {weatherSnapshot && weatherSnapshot.alerts.length > 0 && (
            <WeatherHazardAlertBanner
              compact
              alerts={weatherSnapshot.alerts}
              dismissedIds={dismissedWeatherAlertIds}
              onDismissAlert={(id) =>
                setDismissedWeatherAlertIds((prev) => new Set(prev).add(id))
              }
              onFocusAlert={(al) => {
                setMapFocus({
                  lat: al.lat,
                  lng: al.lng,
                  zoom: 12,
                  label: al.targetName,
                });
                setMapSheetOpen(true);
              }}
              onOpenDetail={() => setWeatherModalOpen(true)}
            />
          )}
        </div>
      )}
      {!isExternalOfficer && (
        <RunningHighlightTicker
          compact
          poskos={scheduleActivePoskos}
          poskoChats={poskoChats}
          bantenTraffic={bantenTraffic}
          tomTomIncidents={tomTomIncidents}
          broadcasts={broadcasts}
          unreadBroadcastIds={unreadBroadcastIdSet}
          prayerSchedule={resolvedPrayerSchedule}
          activePrayerBanner={activePrayerBanner}
          railwaySnapshot={railwaySnapshot}
          railwayLayerEnabled={mobileRailwayEnabled}
          freightLayerEnabled={mobileFreightEnabled}
          asdpSnapshot={asdpSnapshot}
          asdpLayerEnabled={mobileAsdpEnabled}
          vesselFilter={vesselFilter}
          flightSnapshot={flightSnapshot}
          flightLayerEnabled={mobileFlightEnabled}
          tsunamiSnapshot={tsunamiSnapshot}
          tsunamiLayerEnabled={mobileTsunamiEnabled}
          fireSnapshot={fireSnapshot}
          fireLayerEnabled={mobileFireEnabled}
          onOpenTsunamiModal={() => setTsunamiModalOpen(true)}
          onOpenFireModal={() => setFireModalOpen(true)}
          onDismissPrayerBanner={onDismissPrayerBanner}
          onFocusMap={(target) => {
            setMapFocus({
              ...target,
              focusNonce: target.focusNonce ?? Date.now(),
            });
            setMapSheetOpen(true);
          }}
          onOpenPrayerSchedule={() => setActiveTab('notifikasi')}
          onSelectBroadcast={() => setActiveTab('notifikasi')}
        />
      )}

      {needHeadlessTrafficMonitor && (
        <BantenTrafficHeadlessMonitor
          refreshNonce={trafficRefreshTrigger}
          preferOsrmOnly={mapEngine === 'google'}
          onSnapshot={onBantenTrafficUpdate}
          onIncidents={onTomTomIncidentsUpdate}
        />
      )}

      {/* Compact Sticky Sub-Header only on inner tabs (Beranda keeps airy open layout like mockup) */}
      {activeTab !== 'absensi' && (
        <header className="sticky top-0 z-30 bg-[#FFFDF9]/95 dark:bg-[#16161B]/95 border-b border-[#EADFD7] dark:border-slate-800 px-5 pb-2.5 pt-safe backdrop-blur-md">
          <div className={`${activeTab === 'nataru' ? 'max-w-none' : 'max-w-lg'} mx-auto flex items-center justify-between gap-2.5`}>
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-8 max-w-[130px] flex items-center shrink-0 [&_img]:max-h-8 [&_img]:w-auto">{logo}</div>
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-[#2B1D18] dark:text-slate-100 leading-tight truncate">
                  {tabTitle[activeTab]}
                </div>
                <div className="text-[11px] text-[#6B574E] dark:text-slate-400 font-medium truncate">
                  {displayName} · {roleSubtitle}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <ThemeToggleButton variant="icon" />
              {!isExternalOfficer && onToggleSfxMute && (
                <button
                  type="button"
                  onClick={onToggleSfxMute}
                  title={sfxMuted ? 'Aktifkan suara laporan Pos' : 'Bisukan suara laporan Pos'}
                  aria-label={sfxMuted ? 'Aktifkan suara laporan Pos' : 'Bisukan suara laporan Pos'}
                  className={`min-h-[40px] min-w-[40px] rounded-full border flex items-center justify-center shrink-0 cursor-pointer ${
                    sfxMuted
                      ? 'border-[#EADFD7] dark:border-slate-700 bg-white dark:bg-[#24242C] text-stone-400 dark:text-slate-500'
                      : 'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {sfxMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
              )}
              <BantenRadioTriggerButton variant="desktop" />
              {onSwitchToDesktopMap && !isExternalOfficer && (
                <button
                  type="button"
                  onClick={onSwitchToDesktopMap}
                  className="min-h-[40px] px-2.5 rounded-full border border-[#EADFD7] dark:border-slate-700 bg-white dark:bg-[#24242C] text-[11px] font-bold text-[#6B574E] dark:text-slate-200 hover:text-[#2B1D18] dark:hover:text-white cursor-pointer"
                >
                  Peta Web
                </button>
              )}
              {chatPerms.canUseChat && (
                <button
                  type="button"
                  onClick={() => setChatSheetOpen(true)}
                  aria-label="Buka Halaman Chat Posko"
                  className="relative min-h-[40px] min-w-[40px] rounded-full border border-emerald-400/70 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 text-[#128C7E] dark:text-emerald-300 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" />
                  {chatUnreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#EA580C] text-white text-[9px] font-bold flex items-center justify-center">
                      {chatUnreadCount > 99 ? '99+' : chatUnreadCount}
                    </span>
                  )}
                </button>
              )}
              {!isExternalOfficer && (
                <>
                  <button
                    type="button"
                    onClick={() => setActiveTab('notifikasi')}
                    aria-label="Buka Notifikasi & Siaga"
                    title="Notifikasi & Siaga"
                    className={`relative min-h-[40px] min-w-[40px] rounded-full border flex items-center justify-center shrink-0 cursor-pointer ${
                      activeTab === 'notifikasi'
                        ? 'border-[#C23B26] bg-[#FDF0EC] dark:bg-red-950/60 text-[#C23B26] dark:text-[#FF785E]'
                        : 'border-[#EADFD7] dark:border-slate-700 bg-white dark:bg-[#24242C] text-[#6B574E] dark:text-slate-200'
                    }`}
                  >
                    <Bell className="w-4 h-4" />
                    {notifBadgeCount > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#C23B26] text-white text-[9px] font-bold flex items-center justify-center">
                        {notifBadgeCount > 99 ? '99+' : notifBadgeCount}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMapSheetOpen(true)}
                    aria-label="Buka Peta Posko Banten"
                    className="min-h-[44px] min-w-[44px] rounded-full border-[1.5px] border-[#2B1D18] dark:border-slate-600 bg-white dark:bg-[#24242C] text-[#2B1D18] dark:text-slate-100 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <MapIcon className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </div>
        </header>
      )}

      {/* Main Scrollable Content */}
      <main className={`flex-1 w-full ${activeTab === 'nataru' ? 'max-w-none px-3 sm:px-5' : 'max-w-lg px-6'} mx-auto pt-5 pb-safe-nav space-y-5`}>
        {toastMessage && (
          <div className="px-4 py-3 bg-[#2B1D18] dark:bg-slate-800 text-white border border-transparent dark:border-slate-700 text-xs rounded-[20px] flex items-center justify-between gap-3 shadow-sm">
            <span className="leading-snug">{toastMessage}</span>
            <button
              type="button"
              onClick={onDismissToast}
              aria-label="Tutup notifikasi"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center text-stone-300 hover:text-white shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {confirmDelete && (
          <div className="p-4 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 rounded-[20px] space-y-2.5">
            <div className="text-xs font-semibold text-red-950 dark:text-red-100 leading-snug">
              {confirmDelete.kind === 'attendance'
                ? `Hapus catatan atas nama ${confirmDelete.item.officerName}?`
                : confirmDelete.kind === 'passengerLog'
                  ? `Hapus laporan penumpang ${confirmDelete.item.hubName}?`
                  : confirmDelete.kind === 'operation'
                    ? `Hapus kegiatan "${confirmDelete.item.name}" beserta seluruh Posko dan penugasannya?`
                    : confirmDelete.kind === 'user'
                      ? `Hapus akun petugas "${confirmDelete.item.displayName}" dari daftar pengguna?`
                      : `Hapus Pos Pam ${confirmDelete.item.code} — ${confirmDelete.item.name}?`}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onCancelDelete}
                className="flex-1 min-h-[44px] px-3 text-xs font-semibold text-stone-700 dark:text-slate-200 bg-white dark:bg-[#24242C] border border-stone-300 dark:border-slate-700 rounded-xl"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void onConfirmDelete()}
                className="flex-1 min-h-[44px] px-3 text-xs font-semibold text-white bg-[#C23B26] hover:bg-[#A9311E] rounded-xl"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        )}

        {userBadge?.isDisabled && !isBootstrappedAdmin && (
          <div className="bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 rounded-[20px] p-4 flex items-start gap-3 text-xs text-red-950 dark:text-red-100">
            <div className="w-10 h-10 rounded-2xl bg-red-100 dark:bg-red-900/60 text-red-700 dark:text-red-300 flex items-center justify-center shrink-0">
              <Ban className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <div className="font-bold">Akun Petugas Dinonaktifkan oleh Admin</div>
              <p className="text-red-800 dark:text-red-200 leading-relaxed">
                Akses pengisian absensi dan data lapangan Anda saat ini ditangguhkan oleh Koordinator
                Admin Posko Dishub Provinsi Banten. Hubungi Posko Induk untuk aktivasi kembali.
              </p>
            </div>
          </div>
        )}

        {!userBadge?.isDisabled && !effectiveIsAdmin && effectiveDutyCategory === 'Menunggu Penetapan' && (
          <div className="bg-white/85 dark:bg-[#1E1E24] border border-[#EADFD7] dark:border-slate-800 rounded-[20px] p-4 flex items-start gap-3 text-xs text-[#2B1D18] dark:text-slate-100">
            <div className="w-10 h-10 rounded-2xl bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <div className="font-bold">Menunggu Penetapan Peran oleh Admin</div>
              <p className="text-[#6B574E] dark:text-slate-400 leading-relaxed">
                Lengkapi biodata Anda di tab Profil sementara Admin menetapkan tugas Anda sesuai
                Tugas Dalam Kegiatan (Petugas Gatur Lalin, PJL, Patroli, Pengolah Data, atau BKO).
              </p>
            </div>
          </div>
        )}

        {!dataLoading && operations.length === 0 && (
          <div className="dishub-apk-card p-5 space-y-3">
            <div className="text-sm font-bold text-[#2B1D18] dark:text-slate-100">Belum Ada Operasi Posko Aktif</div>
            <p className="text-xs text-[#6B574E] dark:text-slate-400 leading-relaxed">
              {effectiveIsAdmin
                ? 'Buat Pos Pam awal (radius 100m) atau tambahkan kegiatan operasi terlebih dahulu.'
                : 'Menunggu Admin Posko Dishub Banten mengaktifkan operasi dan lokasi Pos Pam.'}
            </p>
            {effectiveIsAdmin && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onQuickInitialize}
                  className="min-h-[44px] px-3 py-2 text-xs font-bold text-white bg-[#C23B26] rounded-full cursor-pointer"
                >
                  Buat Pos Awal
                </button>
                <button
                  type="button"
                  onClick={onOpenNewOperation}
                  className="min-h-[44px] px-3 py-2 text-xs font-semibold text-[#2B1D18] dark:text-slate-200 bg-white dark:bg-[#24242C] border border-[#EADFD7] dark:border-slate-700 rounded-full cursor-pointer"
                >
                  + Kegiatan
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 1: ABSENSI (BERANDA — MATCHING POSKOLALIN MOCKUP) */}
        {activeTab === 'absensi' && (
          <div className="space-y-6">

            {/* 1. Top Logo + Operation Switch + Open Shift Counter Hero */}
            <section className="pt-safe space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="h-10 max-w-[155px] flex items-center">{logo}</div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setInputGuideOpen(true)}
                    title="Pedoman Input Petugas"
                    aria-label="Pedoman Input Petugas"
                    className="min-h-[38px] min-w-[38px] rounded-full border border-sky-300 dark:border-sky-700 bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <BookOpen className="w-4 h-4" />
                  </button>
                  <ThemeToggleButton variant="icon" />
                  {!isExternalOfficer && onToggleSfxMute && (
                    <button
                      type="button"
                      onClick={onToggleSfxMute}
                      title={sfxMuted ? 'Aktifkan suara laporan Pos' : 'Bisukan suara laporan Pos'}
                      aria-label={sfxMuted ? 'Aktifkan suara laporan Pos' : 'Bisukan suara laporan Pos'}
                      className={`min-h-[38px] min-w-[38px] rounded-full border flex items-center justify-center shrink-0 cursor-pointer ${
                        sfxMuted
                          ? 'border-[#EADFD7] dark:border-slate-700 bg-white/85 dark:bg-[#24242C] text-stone-400 dark:text-slate-500'
                          : 'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {sfxMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    </button>
                  )}
                  {chatPerms.canUseChat && (
                    <button
                      type="button"
                      onClick={() => setChatSheetOpen(true)}
                      aria-label="Buka Halaman Chat Posko"
                      title="Buka Chat Posko (Halaman Penuh)"
                      className="relative min-h-[38px] min-w-[38px] rounded-full border border-emerald-400/70 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 text-[#128C7E] dark:text-emerald-300 flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <MessageCircle className="w-4 h-4" />
                      {chatUnreadCount > 0 && (
                        <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#EA580C] text-white text-[9px] font-bold flex items-center justify-center">
                          {chatUnreadCount > 99 ? '99+' : chatUnreadCount}
                        </span>
                      )}
                    </button>
                  )}
                  {!isExternalOfficer && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('notifikasi')}
                      aria-label="Buka Notifikasi & Siaga"
                      title="Notifikasi & Siaga"
                      className="relative min-h-[38px] min-w-[38px] rounded-full border border-[#EADFD7] dark:border-slate-700 bg-white/85 dark:bg-[#24242C] text-[#C23B26] dark:text-[#FF785E] flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <Bell className="w-4 h-4" />
                      {notifBadgeCount > 0 && (
                        <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#C23B26] text-white text-[9px] font-bold flex items-center justify-center">
                          {notifBadgeCount > 99 ? '99+' : notifBadgeCount}
                        </span>
                      )}
                    </button>
                  )}
                  <BantenRadioTriggerButton variant="desktop" />
                  {effectiveIsAdmin && onOpenVideoWall && (
                    <button
                      type="button"
                      onClick={onOpenVideoWall}
                      title="Buka Mode Video Wall"
                      aria-label="Buka Mode Video Wall"
                      className="min-h-[38px] min-w-[38px] px-2.5 rounded-full border border-[#EADFD7] dark:border-slate-700 bg-white/85 dark:bg-[#24242C] text-[#2B1D18] dark:text-slate-100 hover:bg-stone-50 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-1 text-[11px] font-bold shrink-0 cursor-pointer"
                    >
                      <MonitorPlay className="w-3.5 h-3.5 text-[#C23B26] dark:text-[#FF785E]" />
                      <span className="hidden sm:inline">Video Wall</span>
                    </button>
                  )}
                  {onSwitchToDesktopMap && !isExternalOfficer && (
                    <button
                      type="button"
                      onClick={onSwitchToDesktopMap}
                      className="min-h-[38px] px-3 rounded-full border border-[#EADFD7] dark:border-slate-700 bg-white/85 dark:bg-[#24242C] text-[11px] font-bold text-[#6B574E] dark:text-slate-200 hover:text-[#2B1D18] dark:hover:text-white cursor-pointer"
                    >
                      Peta Web
                    </button>
                  )}
                </div>
              </div>

              {operations.length > 1 && (
                <select
                  aria-label="Pilih Operasi Aktif"
                  value={selectedOperationId}
                  onChange={(e) => onSelectOperation(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs font-bold text-[#2B1D18] dark:text-slate-100 bg-white/75 dark:bg-[#24242C] border border-[#EADFD7] dark:border-slate-700 rounded-xl truncate"
                >
                  {operations.map((op) => (
                    <option key={op.id} value={op.id}>
                      {op.name}
                    </option>
                  ))}
                </select>
              )}

              {!effectiveIsAdmin && userRoles.length > 1 && onChangeActiveRoleFilter && (
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold text-[#6B574E] dark:text-slate-300 shrink-0">
                    Peran Aktif:
                  </span>
                  <select
                    aria-label="Switch Peran Aktif"
                    value={activeRoleFilter}
                    onChange={(e) =>
                      onChangeActiveRoleFilter(e.target.value as 'ALL' | CanonicalDutyCategory)
                    }
                    className="flex-1 px-2.5 py-1.5 text-xs font-bold text-amber-950 dark:text-amber-200 bg-amber-50/90 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 rounded-xl truncate"
                  >
                    <option value="ALL">Semua Peran ({userRoles.length} Gabungan)</option>
                    {userRoles.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="pt-1">
                <div className="text-[13px] font-bold text-[#6B574E] dark:text-slate-400">
                  {shiftSummary.shortName} · {shiftSummary.remainingLabel}
                </div>

                <div className="flex items-end gap-3 mt-2">
                  <div className="text-[60px] leading-[0.95] font-extrabold tabular-nums text-[#C23B26] dark:text-[#FF785E]">
                    {shiftAttendanceMetrics.presentCount}
                  </div>
                  <div className="min-w-0 pb-1">
                    <div className="font-bebas text-[21px] leading-none tracking-wide text-[#C23B26] dark:text-[#FF785E] truncate">
                      {displayName}
                    </div>
                    <div className="text-[16px] sm:text-[18px] font-medium text-[#6B574E] dark:text-slate-400 leading-snug mt-0.5">
                      dari {shiftAttendanceMetrics.totalPersonnel} petugas hadir
                    </div>
                  </div>
                </div>

                <div
                  className="mt-4 h-1 rounded-full bg-[#E8DFD8] dark:bg-slate-800 overflow-hidden"
                  role="progressbar"
                  aria-valuenow={shiftAttendanceMetrics.progressPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="h-full rounded-full bg-[#2B1D18] dark:bg-[#FF785E] transition-all duration-300"
                    style={{width: `${shiftAttendanceMetrics.progressPct}%`}}
                  />
                </div>
              </div>
            </section>

            {/* Diagnostic Banner when active operation has poskos hidden by schedule/inactive status */}
            {effectiveIsAdmin &&
              activeOperation?.status === 'active' &&
              poskos.length > 0 &&
              scheduleActivePoskos.length === 0 &&
              (() => {
                const today = getTodayDateString();
                const effDates = getOperationEffectiveDates(activeOperation);
                const missingToday = effDates.length === 0 || !effDates.includes(today);
                const inactiveOnly = poskos.every((p) => p.isActive === false);
                return (
                  <div className="rounded-[20px] border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/60 p-3.5 space-y-2.5 text-xs text-amber-950 dark:text-amber-100">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
                      <div className="min-w-0 space-y-0.5">
                        <div className="font-bold">
                          {poskos.length} Titik Posko Belum Tampil di Peta
                        </div>
                        <p className="text-[11px] text-amber-800 dark:text-amber-200/90 leading-snug">
                          {missingToday
                            ? `Kegiatan "${activeOperation.name}" aktif, tetapi hari ini (${today}) berada di luar tanggal efektif (${formatEffectiveDatesSummary(effDates, activeOperation.startDate, activeOperation.endDate)}).`
                            : inactiveOnly
                              ? `Seluruh ${poskos.length} posko pada kegiatan ini masih berstatus nonaktif.`
                              : `Tanggal penugasan petugas (SPT) pada posko kegiatan ini belum mencakup hari ini (${today}).`}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {missingToday && onActivateOperationToday && (
                        <button
                          type="button"
                          onClick={() => void onActivateOperationToday(activeOperation)}
                          className="min-h-[38px] px-3 py-1.5 text-[11px] font-bold text-white bg-amber-700 hover:bg-amber-800 rounded-xl cursor-pointer"
                        >
                          Sertakan Hari Ini ({today})
                        </button>
                      )}
                      {!missingToday && inactiveOnly && onActivateAllPoskos && (
                        <button
                          type="button"
                          onClick={() => void onActivateAllPoskos(activeOperation)}
                          className="min-h-[38px] px-3 py-1.5 text-[11px] font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl cursor-pointer"
                        >
                          Aktifkan Semua Posko ({poskos.length})
                        </button>
                      )}
                    </div>
                  </div>
                );
              })()}

            {/* Unread Siaga Broadcast Alert Strip */}
            {!isExternalOfficer && unreadBroadcasts.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('notifikasi')}
                className="w-full text-left rounded-[20px] border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/60 p-3.5 flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#C23B26] text-white flex items-center justify-center shrink-0">
                    <Bell className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-red-950 dark:text-red-100 truncate">
                      {unreadBroadcasts[0].priority}: {unreadBroadcasts[0].title}
                    </div>
                    <div className="text-[11px] text-red-800 dark:text-red-200 truncate">
                      {unreadBroadcasts.length} instruksi siaga belum dibaca · Ketuk untuk lihat
                    </div>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#C23B26] text-white text-[10px] font-bold shrink-0">
                  Buka
                </span>
              </button>
            )}

            {/* Compact Location-Based Jadwal Sholat Quick Strip */}
            <button
              type="button"
              onClick={() => setActiveTab(isExternalOfficer ? 'absensi' : 'notifikasi')}
              className="w-full text-left rounded-[18px] border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/85 dark:bg-emerald-950/45 px-3.5 py-2.5 flex items-center justify-between gap-2.5 cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <MoonStar className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-emerald-950 dark:text-emerald-100 truncate">
                    {resolvedPrayerSchedule.arrivedPrayer
                      ? `Waktu Sholat ${resolvedPrayerSchedule.arrivedPrayer.name} (${resolvedPrayerSchedule.arrivedPrayer.time} ${resolvedPrayerSchedule.timeZoneLabel})`
                      : `Sholat ${resolvedPrayerSchedule.nextPrayer.name} · ${resolvedPrayerSchedule.nextPrayer.time} ${resolvedPrayerSchedule.timeZoneLabel}`}
                  </div>
                  <div className="text-[11px] text-emerald-800 dark:text-emerald-300 truncate">
                    {resolvedPrayerSchedule.location.label} · {resolvedPrayerSchedule.nextPrayer.countdownLabel}
                  </div>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold shrink-0">
                Jadwal
              </span>
            </button>

            {!isExternalOfficer && (
              <BantenWeatherSummaryCard
                snapshot={weatherSnapshot}
                loading={weatherLoading}
                onRefresh={() => void refreshWeather(true)}
                onOpenDetail={() => setWeatherModalOpen(true)}
                onFocusLocation={(lat, lng, label) => {
                  setMapFocus({lat, lng, zoom: 12, label});
                  setMapSheetOpen(true);
                }}
                variant="sidebar"
              />
            )}

            {/* 2. "Posko terdekat / Patroli Koridor" Minimal Bordered Card + #C23B26 Full-Width Absen Pill Button */}
            <section className="rounded-[20px] border border-[#EADFD7] dark:border-slate-800 bg-white/70 dark:bg-[#1E1E24] p-5 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[13px] font-bold text-[#6B574E] dark:text-slate-400">
                    {isPatrolOfficer ? 'Koridor patroli aktif' : 'Posko terdekat'}
                  </div>
                  <div
                    className={`text-[14px] font-bold mt-0.5 ${
                      cardDistanceMeters === null
                        ? 'text-[#6B574E] dark:text-slate-400'
                        : isPatrolOfficer
                          ? patrolValidation?.valid
                            ? 'text-[#17692F] dark:text-emerald-400'
                            : 'text-[#C23B26] dark:text-[#FF785E]'
                          : isCardWithinRadius
                            ? 'text-[#17692F] dark:text-emerald-400'
                            : 'text-[#C23B26] dark:text-[#FF785E]'
                    }`}
                  >
                    {cardDistanceMeters === null
                      ? 'Mencari GPS…'
                      : isPatrolOfficer && patrolValidation
                        ? patrolValidation.valid
                          ? patrolValidation.withinPoskoRadius
                            ? `${formatDistance(patrolValidation.distanceToPoskoMeters)} · radius posko induk`
                            : 'Patroli Koridor Aktif · lokasi valid'
                          : patrolValidation.reason
                        : isCardWithinRadius
                          ? `${formatDistance(cardDistanceMeters)} · dalam radius`
                          : `${formatDistance(cardDistanceMeters)} · di luar radius`}
                  </div>
                </div>
                {isPatrolOfficer ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 text-[10px] font-bold shrink-0">
                    <Route className="w-3 h-3" />
                    Patroli
                  </span>
                ) : (
                  cardDisplayPosko && (
                    <span className="text-[11px] font-bold text-[#6B574E] dark:text-slate-400">
                      {cardDisplayPosko.type}
                    </span>
                  )
                )}
              </div>

              <div className="text-[20px] font-extrabold text-[#2B1D18] dark:text-slate-100 leading-tight">
                {isPatrolOfficer
                  ? patrolValidation?.matchedCorridorName ||
                    assignedInfo.assignment?.patrolCorridorName ||
                    assignedInfo.posko?.corridor ||
                    cardDisplayPosko?.name ||
                    'Menunggu Koridor Patroli'
                  : cardDisplayPosko
                    ? cardDisplayPosko.name
                    : 'Menunggu Pos Aktif'}
              </div>

              {isPatrolOfficer && (assignedInfo.posko || cardDisplayPosko) ? (
                <div className="text-xs text-[#6B574E] dark:text-slate-400">
                  Posko Induk: {(assignedInfo.posko || cardDisplayPosko)!.code} —{' '}
                  {(assignedInfo.posko || cardDisplayPosko)!.name}
                </div>
              ) : (
                assignedInfo.posko &&
                cardDisplayPosko &&
                assignedInfo.posko.id !== cardDisplayPosko.id && (
                  <div className="text-xs text-[#6B574E] dark:text-slate-400">
                    Penempatan: {assignedInfo.posko.code} — {assignedInfo.posko.name}
                  </div>
                )
              )}

              {canAttend ? (
                <>
                  <button
                    type="button"
                    disabled={poskos.length === 0}
                    onClick={() => onOpenCheckIn('attendance')}
                    className="w-full h-[50px] mt-1 rounded-[24px] bg-[#C23B26] hover:bg-[#A9311E] active:scale-[0.98] disabled:opacity-50 text-white text-base font-extrabold shadow-xs cursor-pointer transition-all"
                  >
                    {isPatrolOfficer ? 'Absen Patroli' : 'Absen'}
                  </button>

                  <button
                    type="button"
                    disabled={poskos.length === 0}
                    onClick={() => onOpenCheckIn('activity_report')}
                    className="w-full h-[44px] rounded-[20px] border border-[#C23B26]/35 dark:border-[#FF785E]/40 bg-[#FDF0EC] dark:bg-red-950/40 hover:bg-[#FADFD7] dark:hover:bg-red-950/70 disabled:opacity-50 text-[#C23B26] dark:text-[#FF785E] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Kirim Foto Kegiatan</span>
                  </button>

                  <div className="pt-0.5 flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#6B574E] dark:text-slate-400 font-medium truncate">
                      {isPatrolOfficer
                        ? `${assignedInfo.shift} · Validasi koridor (±2,5 km ruas / Banten)`
                        : `${assignedInfo.shift} · Radius ${cardRadius} m`}
                    </span>
                  </div>
                </>
              ) : (
                <div className="text-xs text-[#6B574E] dark:text-slate-400 pt-1">
                  Mode pantau posko &amp; pengisian data simpul.
                </div>
              )}

              <div className="pt-1">
                <SimastenBkdLink variant="card" />
              </div>
            </section>

            {/* 3. "Posko lainnya" Clean Hairline List */}
            {!isExternalOfficer && otherPoskos.length > 0 && (
              <section>
                <div className="text-[13px] font-bold text-[#6B574E] dark:text-slate-400 mb-1">Posko lainnya</div>
                <div>
                  {otherPoskos.slice(0, 6).map((p) => {
                    const stats = poskoStatsMap.get(p.id) || {
                      present: 0,
                      target: Math.max(1, p.targetPersonnel || 1),
                    };
                    const dotColor =
                      stats.present >= stats.target
                        ? '#17692F'
                        : stats.present > 0
                          ? '#E59A12'
                          : '#C23B26';
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setMapFocus({
                            lat: p.lat,
                            lng: p.lng,
                            zoom: 15,
                            label: p.name,
                          });
                          setMapSheetOpen(true);
                        }}
                        className="w-full flex items-center py-3.5 border-b border-[#EADFD7] dark:border-slate-800 text-left hover:bg-white/35 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                      >
                        <span
                          aria-hidden="true"
                          className="w-2 h-2 rounded-full mr-3 shrink-0"
                          style={{backgroundColor: dotColor}}
                        />
                        <span className="flex-1 text-[16px] font-bold text-[#2B1D18] dark:text-slate-100 truncate pr-3">
                          {p.name}
                        </span>
                        <span className="text-[15px] font-medium text-[#6B574E] dark:text-slate-400 font-mono tabular-nums shrink-0">
                          {stats.present}/{stats.target}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* 4. Circular Outline Map Button (Mockup Signature Element) */}
            {!isExternalOfficer && (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMapSheetOpen(true)}
                  aria-label="Buka peta"
                  className="w-11 h-11 rounded-full border-[1.5px] border-[#2B1D18] dark:border-slate-600 bg-white dark:bg-[#24242C] hover:bg-[#FAF4EB] dark:hover:bg-slate-800 flex items-center justify-center shrink-0 cursor-pointer shadow-2xs transition-colors"
                >
                  <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    className="text-[#2B1D18] dark:text-slate-100"
                  >
                    <path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z" />
                    <path d="M9 4v14M15 6v14" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => setMapSheetOpen(true)}
                  className="text-xs font-bold text-[#6B574E] dark:text-slate-400 hover:text-[#2B1D18] dark:hover:text-slate-200 cursor-pointer"
                >
                  Lihat peta posko ({scheduleActivePoskos.length} titik aktif)
                </button>
              </div>
            )}

            {/* 5. "Informasi lalu lintas" Clean Hairline List */}
            {!isExternalOfficer && (
              <section>
              <div className="flex items-center justify-between mb-0.5">
                <span className="text-[13px] font-bold text-[#6B574E] dark:text-slate-400">
                  Informasi lalu lintas
                </span>
                <button
                  type="button"
                  onClick={onRefreshTraffic}
                  className="text-[11px] font-bold text-[#C23B26] dark:text-[#FF785E] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3 h-3 ${bantenTraffic.loading ? 'animate-spin' : ''}`}
                  />
                  <span>Perbarui</span>
                </button>
              </div>
              {bantenTraffic.corridors.length === 0 ? (
                <div className="py-3 border-b border-[#EADFD7] dark:border-slate-800 text-xs text-[#6B574E] dark:text-slate-400">
                  {bantenTraffic.loading
                    ? 'Memuat kondisi arus lalu lintas Banten...'
                    : 'Memantau jalur utama Provinsi Banten'}
                </div>
              ) : (
                <div>
                  {bantenTraffic.corridors.slice(0, 4).map((c) => {
                    const isMacet = c.level === 'Macet';
                    const isPadat = c.level === 'Padat';
                    const dotColor = isMacet ? '#C23B26' : isPadat ? '#E59A12' : '#17692F';
                    const textColorClass = isMacet
                      ? 'text-[#C23B26] dark:text-[#FF785E]'
                      : isPadat
                        ? 'text-[#8A5A00] dark:text-amber-400'
                        : 'text-[#17692F] dark:text-emerald-400';
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setMapFocus({
                            lat: c.focus.lat,
                            lng: c.focus.lng,
                            zoom: 12,
                            label: c.name,
                          });
                          setMapSheetOpen(true);
                        }}
                        className="w-full flex items-center py-2.5 border-b border-[#EADFD7] dark:border-slate-800 text-left hover:bg-white/35 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                      >
                        <span
                          aria-hidden="true"
                          className="w-2 h-2 rounded-full mr-3 shrink-0"
                          style={{backgroundColor: dotColor}}
                        />
                        <span className="flex-1 text-[15px] font-bold text-[#2B1D18] dark:text-slate-100 truncate pr-3">
                          {c.name}
                        </span>
                        <span className={`text-[14px] font-bold shrink-0 ${textColorClass}`}>
                          {c.level}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
              </section>
            )}

            {/* 4. Galeri Kegiatan Lokal (Tersimpan di perangkat masing-masing tanpa beban ke server) */}
            <LocalActivityGalleryCard
              compact
              photos={localGalleryPhotos}
              isLoading={localGalleryLoading}
              onDeletePhoto={onDeleteLocalPhoto}
            />

            {/* 5. Recent Attendance & Activity Feed */}
            <section className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-xs font-bold text-[#7C5C50] dark:text-slate-400">
                  {effectiveIsAdmin
                    ? `Log Absensi & Bukti Kegiatan (${visibleAttendances.length})`
                    : `Catatan & Bukti Kegiatan Anda (${visibleAttendances.length})`}
                </h3>
              </div>

              {visibleAttendances.length === 0 ? (
                <div className="dishub-apk-card p-5 text-center space-y-1.5">
                  <Camera className="w-7 h-7 text-stone-400 dark:text-slate-500 mx-auto" />
                  <div className="text-xs font-semibold text-stone-700 dark:text-slate-200">
                    Belum ada foto geotag absensi atau laporan kegiatan
                  </div>
                  <p className="text-[11px] text-stone-500 dark:text-slate-400">
                    Ketuk tombol Absen di atas untuk langsung membuka kamera geotag penuh.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {visibleAttendances.slice(0, 15).map((att) => {
                    const isUpdating = updatingAttendanceId === att.id;
                    const updatedLabel = att.updatedAt?.toDate
                      ? att.updatedAt.toDate().toLocaleTimeString('id-ID', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : att.checkInDate;
                    const localMatch = localPhotoById.get(att.id);
                    const displayPhotoUrl = att.photoDataUrl || localMatch?.photoDataUrl || '';
                    return (
                      <div key={att.id} className="dishub-apk-card p-4 space-y-3">
                        <div className="flex items-start gap-3">
                          {displayPhotoUrl ? (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewPhotoAtt({...att, resolvedPhotoUrl: displayPhotoUrl})
                              }
                              className="w-16 h-16 rounded-2xl overflow-hidden border border-[#E5D4C8] dark:border-slate-700 shrink-0 bg-stone-900 cursor-pointer"
                            >
                              <img
                                src={displayPhotoUrl}
                                alt={`Bukti ${att.officerName}`}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            </button>
                          ) : isSafeHttpsUrl(att.driveFileUrl) ? (
                            <a
                              href={att.driveFileUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="w-16 h-16 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex flex-col items-center justify-center shrink-0 text-emerald-800 dark:text-emerald-300"
                              title="Foto tersimpan di Google Drive Pusat"
                            >
                              <Cloud className="w-5 h-5" />
                              <span className="text-[10px] font-bold mt-0.5">Drive</span>
                            </a>
                          ) : (
                            <div className="w-16 h-16 rounded-2xl bg-[#FBF7F4] dark:bg-[#24242C] border border-[#E5D4C8] dark:border-slate-700 flex items-center justify-center shrink-0">
                              <Camera className="w-6 h-6 text-stone-400 dark:text-slate-500" />
                            </div>
                          )}

                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-bold text-[#1C1917] dark:text-slate-100 truncate">
                                {att.officerName}
                              </span>
                              <span className="text-xs font-mono tabular-nums text-stone-500 dark:text-slate-400 shrink-0">
                                {updatedLabel}
                              </span>
                            </div>
                            <div className="text-xs font-semibold text-[#C23B26] dark:text-[#FF785E] truncate">
                              {att.dutyStatus}
                              {att.attendanceTaskRole ? ` (${att.attendanceTaskRole})` : ''} ·{' '}
                              {att.validationMode === 'mobile_banten'
                                ? 'Mobile / Bergerak'
                                : att.poskoName}
                            </div>
                            <div className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                              <span>
                                {att.lat.toFixed(5)}, {att.lng.toFixed(5)}
                              </span>
                              <span>·</span>
                              {att.validationMode === 'patrol_corridor' ? (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-sans font-bold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                  Patroli Koridor
                                </span>
                              ) : att.validationMode === 'mobile_banten' ? (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-sans font-bold bg-sky-100 dark:bg-sky-950/70 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                                  Absensi Mobile / Bergerak
                                </span>
                              ) : (
                                <span
                                  className={
                                    att.geofenceValid
                                      ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                                      : 'text-sky-700 dark:text-sky-400'
                                  }
                                >
                                  {att.geofenceValid
                                    ? `Radius ${formatDistance(att.distanceFromPoskoMeters)}`
                                    : `Jarak ${formatDistance(att.distanceFromPoskoMeters)}`}
                                </span>
                              )}
                              {typeof att.distanceMovedMeters === 'number' &&
                                att.distanceMovedMeters > 0 && (
                                  <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-sans font-semibold bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                                    Gerak GPS {formatDistance(att.distanceMovedMeters)}
                                  </span>
                                )}
                            </div>
                            {att.validationMode === 'patrol_corridor' && att.patrolCorridorName && (
                              <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1 truncate max-w-full">
                                <Route className="w-3 h-3 shrink-0" />
                                <span className="truncate">{att.patrolCorridorName}</span>
                              </div>
                            )}
                            {att.notes && (
                              <p className="text-xs text-stone-700 dark:text-slate-300 bg-[#FBF7F4] dark:bg-[#24242C] rounded-xl px-2.5 py-1.5 leading-snug">
                                {att.notes}
                              </p>
                            )}

                            {(() => {
                              const needsReview =
                                (!att.geofenceValid && att.validationMode !== 'patrol_corridor') ||
                                att.dutyStatus === 'Izin';
                              const verifyStatus: AttendanceVerificationStatus =
                                att.verificationStatus === 'Ditolak' ? 'Ditolak' : 'Disetujui';
                              const hasDrive = isSafeHttpsUrl(att.driveFileUrl);
                              const canUploadDrive =
                                effectiveIsAdmin &&
                                Boolean(onUploadToDrive) &&
                                Boolean(displayPhotoUrl) &&
                                !hasDrive;

                              return (
                                <div className="space-y-1.5 pt-0.5">
                                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
                                    {(needsReview || att.verificationStatus) && (
                                      <span
                                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full ${
                                          verifyStatus === 'Ditolak'
                                            ? 'bg-red-100 text-red-800'
                                            : 'bg-emerald-100 text-emerald-800'
                                        }`}
                                      >
                                        {verifyStatus === 'Ditolak' ? (
                                          <XCircle className="w-3 h-3" />
                                        ) : (
                                          <CheckCircle2 className="w-3 h-3" />
                                        )}
                                        {needsReview
                                          ? `Verifikasi: ${verifyStatus}`
                                          : verifyStatus}
                                      </span>
                                    )}

                                    {effectiveIsAdmin && (displayPhotoUrl || hasDrive) && (
                                      <span
                                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full ${
                                          hasDrive
                                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                                        }`}
                                      >
                                        <Cloud className="w-2.5 h-2.5" />
                                        {hasDrive ? 'Drive OK' : 'Belum di Drive'}
                                      </span>
                                    )}
                                  </div>

                                  {att.verificationNote && (
                                    <div className="text-[11px] text-stone-600 dark:text-slate-300 bg-stone-50 dark:bg-[#24242C] border border-stone-200 dark:border-slate-700 rounded-lg px-2 py-1">
                                      Catatan Admin: {att.verificationNote}
                                    </div>
                                  )}

                                  {canUploadDrive && onUploadToDrive && (
                                    <button
                                      type="button"
                                      disabled={uploadingDriveId === att.id}
                                      onClick={() => void onUploadToDrive(att)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100 dark:bg-amber-950/70 hover:bg-amber-200 dark:hover:bg-amber-900/70 text-amber-950 dark:text-amber-200 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                                    >
                                      <CloudUpload className="w-3 h-3" />
                                      {uploadingDriveId === att.id
                                        ? 'Mengunggah...'
                                        : 'Simpan ke Google Drive'}
                                    </button>
                                  )}
                                </div>
                              );
                            })()}
                          </div>
                        </div>

                        {(effectiveIsAdmin || coordinatorPoskoSet.has(att.poskoId)) &&
                          verifyingAttId === att.id &&
                          onVerifyAttendance && (
                            <div className="p-3 bg-[#FAF4EB] dark:bg-[#24242C] border border-[#EADFD7] dark:border-slate-700 rounded-2xl space-y-2">
                              <div className="text-[11px] font-bold text-[#2B1D18] dark:text-slate-100">
                                Verifikasi Absensi Anggota (Default: Disetujui)
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  onClick={() => setVerifyDraftStatus('Disetujui')}
                                  className={`min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                                    verifyDraftStatus === 'Disetujui'
                                      ? 'bg-emerald-700 text-white border-emerald-700'
                                      : 'bg-white dark:bg-[#1E1E24] text-stone-700 dark:text-slate-200 border-stone-300 dark:border-slate-700'
                                  }`}
                                >
                                  Disetujui
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setVerifyDraftStatus('Ditolak')}
                                  className={`min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                                    verifyDraftStatus === 'Ditolak'
                                      ? 'bg-red-700 text-white border-red-700'
                                      : 'bg-white dark:bg-[#1E1E24] text-stone-700 dark:text-slate-200 border-stone-300 dark:border-slate-700'
                                  }`}
                                >
                                  Ditolak
                                </button>
                              </div>
                              <input
                                type="text"
                                maxLength={FIELD_LIMITS.notesMax}
                                value={verifyDraftNote}
                                onChange={(e) => setVerifyDraftNote(e.target.value)}
                                placeholder="Catatan verifikasi (mis: Sedang patroli jalur / dinas luar)"
                                className="w-full px-3 py-2 text-xs bg-white dark:bg-[#18181D] text-slate-900 dark:text-slate-100 border border-[#EADFD7] dark:border-slate-700 rounded-xl"
                              />
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setVerifyingAttId(null)}
                                  className="flex-1 min-h-[38px] px-3 py-1.5 text-xs font-semibold bg-white dark:bg-[#1E1E24] text-stone-700 dark:text-slate-200 border border-stone-300 dark:border-slate-700 rounded-xl"
                                >
                                  Batal
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    void onVerifyAttendance(att, verifyDraftStatus, verifyDraftNote);
                                    setVerifyingAttId(null);
                                  }}
                                  className="flex-1 min-h-[38px] px-3 py-1.5 text-xs font-bold text-white bg-[#2B1D18] dark:bg-sky-700 rounded-xl"
                                >
                                  Simpan Verifikasi
                                </button>
                              </div>
                            </div>
                          )}

                        {(() => {
                          const canEditThisAtt =
                            effectiveIsAdmin ||
                            att.recordedByUid === userUid ||
                            att.userId === userUid;
                          const canVerifyThisAtt =
                            (effectiveIsAdmin || coordinatorPoskoSet.has(att.poskoId)) &&
                            Boolean(onVerifyAttendance);
                          return (
                            <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-[#EFE5DE] dark:border-slate-800">
                              {canEditThisAtt && att.dutyStatus !== 'Selesai Tugas' && (
                                <select
                                  aria-label={`Ubah status tugas ${att.officerName}`}
                                  disabled={isUpdating}
                                  value={att.dutyStatus}
                                  onChange={(e) =>
                                    void onUpdateAttendanceStatus(att, e.target.value as DutyStatus)
                                  }
                                  className="flex-1 min-h-[44px] px-2.5 py-1.5 text-xs font-semibold bg-[#FBF7F4] dark:bg-[#24242C] border border-[#E5D4C8] dark:border-slate-700 rounded-xl text-[#1C1917] dark:text-slate-100"
                                >
                                  {DUTY_STATUS_OPTIONS.map((st) => (
                                    <option key={st} value={st}>
                                      Status: {st}
                                    </option>
                                  ))}
                                </select>
                              )}

                              {canVerifyThisAtt && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (verifyingAttId === att.id) {
                                      setVerifyingAttId(null);
                                    } else {
                                      setVerifyDraftStatus(
                                        att.verificationStatus === 'Ditolak'
                                          ? 'Ditolak'
                                          : 'Disetujui'
                                      );
                                      setVerifyDraftNote(att.verificationNote || '');
                                      setVerifyingAttId(att.id);
                                    }
                                  }}
                                  className="min-h-[44px] px-3 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                                >
                                  <ShieldCheck className="w-3.5 h-3.5" />
                                  <span>Verifikasi</span>
                                </button>
                              )}

                              {isSafeHttpsUrl(att.driveFileUrl) && effectiveIsAdmin && (
                                <a
                                  href={att.driveFileUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="min-h-[44px] px-3 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-xl inline-flex items-center gap-1.5"
                                >
                                  <Cloud className="w-3.5 h-3.5" />
                                  <span>Drive Admin</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}

                              {canEditThisAtt && (
                                <button
                                  type="button"
                                  disabled={isUpdating}
                                  onClick={() => void onRefreshGps(att)}
                                  title="Perbarui Lokasi GPS"
                                  aria-label="Perbarui Lokasi GPS"
                                  className="min-h-[44px] px-3 py-2 text-xs font-semibold text-sky-800 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/70 border border-sky-200 dark:border-sky-800 rounded-xl inline-flex items-center gap-1.5"
                                >
                                  <LocateFixed className="w-4 h-4" />
                                  <span>GPS</span>
                                </button>
                              )}

                              {effectiveIsAdmin && (
                                <button
                                  type="button"
                                  onClick={() => onDeleteAttendance(att)}
                                  aria-label="Hapus catatan"
                                  className="min-h-[44px] min-w-[44px] flex items-center justify-center text-stone-500 dark:text-slate-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60 border border-stone-200 dark:border-slate-700 rounded-xl"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 2: PENGISIAN DATA PENUMPANG / LAPORAN KEGIATAN */}
        {activeTab === 'pengisian' && (
          <div className="space-y-4">
            {canViewPassengerData ? (
              <>
                {!effectiveIsAdmin && (
                  assignedPassengerPoskos.length > 0 ? (
                    <div className="dishub-apk-card p-3.5 bg-sky-50/90 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800/70 flex items-start gap-2.5 text-xs text-sky-900 dark:text-sky-200">
                      <MapPin className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold">Lokasi Penugasan Anda: </span>
                        <span>
                          {assignedPassengerPoskos
                            .map((p) => `${p.name} (${p.type})`)
                            .join(', ')}
                          .
                        </span>{' '}
                        <span className="text-sky-700 dark:text-sky-300">
                          Pengisian data terkunci hanya di lokasi penugasan tersebut.
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="dishub-apk-card p-3.5 bg-amber-50/95 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800/70 flex items-start gap-2.5 text-xs text-amber-950 dark:text-amber-200">
                      <ShieldAlert className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold">Lokasi Penugasan Belum Ditetapkan Admin. </span>
                        <span>
                          Hubungi Admin Posko agar nama/NIP Anda dimasukkan ke titik simpul sebelum
                          mengisi data penumpang.
                        </span>
                      </div>
                    </div>
                  )
                )}

                {/* Large Total Passenger Hero Card + Comparison vs Yesterday */}
                <section className="dishub-apk-card p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-[#7C5C50] dark:text-slate-400">
                        Total Penumpang Hari Ini
                      </div>
                      <div className="text-4xl font-bold font-mono tabular-nums text-[#1C1917] dark:text-slate-100 tracking-tight">
                        {totalPassengersToday.toLocaleString('id-ID')}
                      </div>
                      {totalTollVehiclesToday > 0 && (
                        <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                          +{totalTollVehiclesToday.toLocaleString('id-ID')} kendaraan Tol (terpisah)
                        </div>
                      )}
                    </div>
                    <div className="text-right">
                      <div className="text-xs font-medium text-stone-500 dark:text-slate-400">Armada / Kendaraan</div>
                      <div className="text-xl font-bold font-mono tabular-nums text-[#1C1917] dark:text-slate-100">
                        {totalVehiclesToday.toLocaleString('id-ID')}
                      </div>
                      <div className="text-[11px] text-stone-500 dark:text-slate-400">
                        {todayPassengerLogs.length} laporan
                      </div>
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-[#EFE5DE] dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      {passengerDelta.hasYesterday && passengerDelta.diff > 0 ? (
                        <TrendingUp className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                      ) : passengerDelta.hasYesterday && passengerDelta.diff < 0 ? (
                        <TrendingDown className="w-4 h-4 text-[#C23B26] dark:text-[#FF785E] shrink-0" />
                      ) : (
                        <Clock className="w-4 h-4 text-[#7C5C50] dark:text-slate-400 shrink-0" />
                      )}
                      <span
                        className={
                          passengerDelta.hasYesterday && passengerDelta.diff > 0
                            ? 'font-semibold text-emerald-800 dark:text-emerald-300 truncate'
                            : passengerDelta.hasYesterday && passengerDelta.diff < 0
                              ? 'font-semibold text-[#C23B26] dark:text-[#FF785E] truncate'
                              : 'text-stone-600 dark:text-slate-400 truncate'
                        }
                      >
                        {passengerDelta.pctLabel}
                      </span>
                    </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setActiveTab('nataru')}
                          className="px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <BarChart3 className="w-3.5 h-3.5" />
                          <span>Rekap Pos</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setInputGuideOpen(true)}
                          className="px-2.5 py-1 rounded-full bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 text-sky-800 dark:text-sky-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>Pedoman</span>
                        </button>
                      </div>
                    </div>
                  </section>

                {/* Hub Cards Grid (Stasiun, Terminal, Pelabuhan, Bandara, Toll) */}
                <section className="grid grid-cols-2 gap-3">
                  {hubSummaryToday.map((hub) => {
                    const style = getHubCardStyle(hub.hubType);
                    const isToll = hub.hubType === 'Toll';
                    return (
                      <div key={hub.hubType} className="dishub-apk-card p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div
                            className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${style.boxClass}`}
                          >
                            {style.icon}
                          </div>
                          <span className="text-[11px] font-medium text-stone-500 dark:text-slate-400 font-mono tabular-nums">
                            {hub.logs} lap
                          </span>
                        </div>
                        <div>
                          <div className={`text-xs font-bold ${style.accentClass}`}>
                            {hub.hubType}
                          </div>
                          <div className="text-xl font-bold font-mono tabular-nums text-[#1C1917] dark:text-slate-100">
                            {(isToll ? hub.vehicles : hub.passengers).toLocaleString('id-ID')}
                          </div>
                          <div className="text-[11px] text-stone-500 dark:text-slate-400">
                            {isToll
                              ? 'kendaraan tol (Masuk+Keluar)'
                              : `${hub.vehicles.toLocaleString('id-ID')} armada`}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </section>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={!activeOperation || isOfficerMissingAssignment}
                    onClick={onOpenAddPassenger}
                    className="w-full min-h-[52px] px-4 py-3 rounded-2xl bg-[#C23B26] hover:bg-[#A9311E] disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                  >
                    {isOfficerMissingAssignment ? (
                      <Lock className="w-4 h-4" />
                    ) : (
                      <Plus className="w-5 h-5" />
                    )}
                    <span>
                      {isOfficerMissingAssignment
                        ? 'Menunggu Lokasi Penugasan Admin'
                        : 'Input Data Penumpang'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsExcelModalOpen(true)}
                    className="w-full min-h-[52px] px-4 py-3 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                  >
                    <FileSpreadsheet className="w-5 h-5" />
                    <span>Rekap &amp; Cetak Excel</span>
                  </button>
                </div>

                {onOpenSmartImport && (
                  <div className="dishub-apk-card p-3 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#1C1917] dark:text-slate-100">
                      <Sparkles className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0" />
                      <span>Isi Cepat Otomatis (Tanpa Ketik Manual)</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        disabled={!activeOperation || isOfficerMissingAssignment}
                        onClick={() => onOpenSmartImport('file')}
                        className="min-h-[44px] px-2 py-2 rounded-xl bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800/70 text-sky-800 dark:text-sky-200 text-xs font-semibold flex items-center justify-center gap-1 disabled:opacity-50 cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5 shrink-0" />
                        <span>File</span>
                      </button>
                      <button
                        type="button"
                        disabled={!activeOperation || isOfficerMissingAssignment}
                        onClick={() => onOpenSmartImport('screenshot')}
                        className="min-h-[44px] px-2 py-2 rounded-xl bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800/70 text-sky-800 dark:text-sky-200 text-xs font-semibold flex items-center justify-center gap-1 disabled:opacity-50 cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5 shrink-0" />
                        <span>Screenshot</span>
                      </button>
                      <button
                        type="button"
                        disabled={!activeOperation || isOfficerMissingAssignment}
                        onClick={() => onOpenSmartImport('text')}
                        className="min-h-[44px] px-2 py-2 rounded-xl bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800/70 text-sky-800 dark:text-sky-200 text-xs font-semibold flex items-center justify-center gap-1 disabled:opacity-50 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5 shrink-0" />
                        <span>Paste Teks</span>
                      </button>
                    </div>
                  </div>
                )}

                {effectiveIsAdmin && (
                  <div className="space-y-3">
                    {onOpenKoordinasiReport && (
                      <button
                        type="button"
                        onClick={onOpenKoordinasiReport}
                        className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl bg-[#1D4E89] hover:bg-[#163D6C] text-white text-xs font-bold inline-flex items-center justify-center gap-2 shadow-xs cursor-pointer"
                      >
                        <FileText className="w-4 h-4 text-sky-200" />
                        <span>Laporan Posko Koordinasi (Multi-Hari HTML/PDF)</span>
                      </button>
                    )}
                    {onOpenLeadershipReport && (
                      <button
                        type="button"
                        onClick={onOpenLeadershipReport}
                        className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl bg-[#2B1D18] dark:bg-slate-800 hover:bg-stone-800 dark:hover:bg-slate-700 border border-transparent dark:border-slate-700 text-white text-xs font-bold inline-flex items-center justify-center gap-2 shadow-xs cursor-pointer"
                      >
                        <FileText className="w-4 h-4 text-amber-300" />
                        <span>Laporan Harian Pimpinan (PDF / WhatsApp)</span>
                      </button>
                    )}

                    {/* Kelola Kegiatan Operasional */}
                    <div className="dishub-apk-card p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs font-bold text-[#1C1917] dark:text-slate-100">
                          Kelola Kegiatan Operasional ({operations.length})
                        </div>
                        <button
                          type="button"
                          onClick={onOpenNewOperation}
                          className="min-h-[36px] px-2.5 py-1 text-[11px] font-bold text-white bg-[#C23B26] rounded-xl inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Kegiatan Baru</span>
                        </button>
                      </div>

                      {operations.length === 0 ? (
                        <div className="text-xs text-stone-500 dark:text-slate-400">Belum ada kegiatan terdaftar.</div>
                      ) : (
                        <div className="space-y-2">
                          {operations.map((op) => {
                            const statusLabel =
                              op.status === 'active'
                                ? 'Aktif'
                                : op.status === 'planned'
                                  ? 'Terjadwal'
                                  : op.status === 'archived'
                                    ? 'Diarsipkan'
                                    : 'Selesai';
                            const statusClass =
                              op.status === 'active'
                                ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300'
                                : op.status === 'archived'
                                  ? 'bg-stone-200 dark:bg-slate-800 text-stone-700 dark:text-slate-300'
                                  : 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300';

                            return (
                              <div
                                key={op.id}
                                className={`p-3 rounded-2xl border space-y-2 ${
                                  op.id === activeOperation?.id
                                    ? 'bg-[#FAF4EB] dark:bg-[#24242C] border-[#C23B26]/40 dark:border-sky-500'
                                    : 'bg-[#FBF7F4] dark:bg-[#1B1B21] border-[#E5D4C8] dark:border-slate-800'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => onSelectOperation(op.id)}
                                    className="text-left min-w-0 flex-1 cursor-pointer"
                                  >
                                    <div className="text-xs font-bold text-[#1C1917] dark:text-slate-100 truncate">
                                      {op.name}
                                    </div>
                                    <div className="text-[11px] text-stone-600 dark:text-slate-400">
                                      {op.holidayType} ·{' '}
                                      {op.effectiveDates &&
                                      op.effectiveDates.length > 0 &&
                                      getOperationEffectiveDates(op).length <
                                        buildDateRangeList(op.startDate, op.endDate, 62).length
                                        ? formatEffectiveDatesSummary(
                                            getOperationEffectiveDates(op),
                                            op.startDate,
                                            op.endDate
                                          )
                                        : `${op.startDate} s/d ${op.endDate}`}
                                    </div>
                                  </button>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${statusClass}`}
                                  >
                                    {statusLabel}
                                  </span>
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {onEditOperation && (
                                    <button
                                      type="button"
                                      onClick={() => onEditOperation(op)}
                                      className="flex-1 min-h-[38px] px-2.5 py-1 text-[11px] font-semibold text-[#1C1917] dark:text-slate-200 bg-white dark:bg-[#24242C] border border-[#E5D4C8] dark:border-slate-700 rounded-xl inline-flex items-center justify-center gap-1 cursor-pointer"
                                    >
                                      <Edit3 className="w-3 h-3" />
                                      <span>Ubah / Status</span>
                                    </button>
                                  )}
                                  {onDuplicateOperation && (
                                    <button
                                      type="button"
                                      disabled={duplicatingOpId === op.id}
                                      onClick={async () => {
                                        setDuplicatingOpId(op.id);
                                        try {
                                          await onDuplicateOperation(op);
                                        } finally {
                                          setDuplicatingOpId(null);
                                        }
                                      }}
                                      className="flex-1 min-h-[38px] px-2.5 py-1 text-[11px] font-semibold text-sky-800 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 rounded-xl inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                                    >
                                      <Copy className="w-3 h-3" />
                                      <span>{duplicatingOpId === op.id ? 'Menyalin...' : 'Duplikasi'}</span>
                                    </button>
                                  )}
                                  {onDeleteOperation && (
                                    <button
                                      type="button"
                                      onClick={() => onDeleteOperation(op)}
                                      aria-label={`Hapus kegiatan ${op.name}`}
                                      className="min-h-[38px] min-w-[38px] flex items-center justify-center text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 rounded-xl cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Kelola Penuh Posko & Daftar Petugas langsung dari APK */}
                    <div className="dishub-apk-card p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs font-bold text-[#1C1917] dark:text-slate-100">
                          Kelola Posko &amp; Daftar Petugas ({poskos.length})
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={!activeOperation}
                          onClick={onOpenNewPosko}
                          className="min-h-[44px] px-3 py-2 text-xs font-semibold text-[#1C1917] dark:text-slate-200 bg-[#FBF7F4] dark:bg-[#24242C] border border-[#E5D4C8] dark:border-slate-700 rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Building2 className="w-4 h-4 text-[#C23B26] dark:text-[#FF785E]" />
                          <span>+ Pos / Simpul</span>
                        </button>
                        {effectiveIsAdmin && (
                          <button
                            type="button"
                            onClick={() => setUserMgmtOpen(true)}
                            className="min-h-[44px] px-3 py-2 text-xs font-semibold text-[#1C1917] dark:text-slate-200 bg-[#FBF7F4] dark:bg-[#24242C] border border-[#E5D4C8] dark:border-slate-700 rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <UserCog className="w-4 h-4 text-[#C23B26] dark:text-[#FF785E]" />
                            <span>
                              Pegawai / Akun {pendingUserCount > 0 ? `(${pendingUserCount})` : ''}
                            </span>
                          </button>
                        )}
                      </div>
                      {effectiveIsAdmin && onOpenVideoWall && (
                        <button
                          type="button"
                          onClick={onOpenVideoWall}
                          className="w-full min-h-[44px] px-3 py-2 text-xs font-semibold text-white bg-[#2B1D18] dark:bg-sky-700 hover:bg-stone-800 dark:hover:bg-sky-600 rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <MonitorPlay className="w-4 h-4 text-amber-300 dark:text-white" />
                          <span>Mode Video Wall Posko</span>
                        </button>
                      )}
                      {onImportBantenPoskos && (
                        <button
                          type="button"
                          disabled={importingPresets}
                          onClick={() => void onImportBantenPoskos()}
                          className="w-full min-h-[44px] px-3 py-2 text-xs font-semibold text-white bg-[#C23B26] hover:bg-[#A9311E] disabled:opacity-50 rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <MapPin className="w-4 h-4" />
                          <span>
                            {importingPresets
                              ? 'Memasukkan 33 Data Pos Banten...'
                              : 'Muat 33 Data Pos & Simpul Banten'}
                          </span>
                        </button>
                      )}

                      {poskos.length > 0 && (
                        <div className="space-y-2 pt-1">
                          {poskos.map((p) => {
                            const assignedCount = assignments.filter(
                              (a) => a.poskoId === p.id && a.isActive
                            ).length;
                            return (
                              <PoskoMobileInlineCard
                                key={p.id}
                                posko={p}
                                assignedCount={assignedCount}
                                isAdmin={effectiveIsAdmin}
                                onInlineSave={onInlineUpdatePosko}
                                onEditPosko={onEditPosko}
                                onTogglePoskoActive={onTogglePoskoActive}
                                onDeletePosko={onDeletePosko}
                              />
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <ShiftScheduleEditor
                      compact
                      shiftConfig={shiftConfig}
                      onSave={onSaveShiftConfig}
                    />
                  </div>
                )}

                <section className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                    <h3 className="text-xs font-bold text-[#7C5C50] dark:text-slate-400">
                      Laporan Penumpang ({passengerLogs.length})
                    </h3>
                    <div className="flex items-center gap-3">
                      {onOpenKoordinasiReport && (
                        <button
                          type="button"
                          onClick={onOpenKoordinasiReport}
                          className="min-h-[36px] inline-flex items-center gap-1 text-xs font-bold text-[#1D4E89] dark:text-sky-300 cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Format Posko</span>
                        </button>
                      )}
                      {passengerLogs.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            exportPassengerLogsToCsv(
                              passengerLogs,
                              activeOperation?.name || 'dishub-banten'
                            )
                          }
                          className="min-h-[36px] inline-flex items-center gap-1 text-xs font-bold text-[#C23B26] dark:text-[#FF785E] cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Unduh CSV</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {passengerLogs.length === 0 ? (
                    <div className="dishub-apk-card p-5 text-center space-y-1.5">
                      <ClipboardList className="w-7 h-7 text-stone-400 dark:text-slate-500 mx-auto" />
                      <div className="text-xs font-semibold text-stone-700 dark:text-slate-200">
                        Belum ada data penumpang tercatat
                      </div>
                      <p className="text-[11px] text-stone-500 dark:text-slate-400">
                        Tekan tombol Input Data Penumpang di atas untuk mengisi laporan
                        simpul Terminal, Pelabuhan, Stasiun, Bandara, atau Toll.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {passengerLogs.slice(0, 20).map((log) => {
                        const canEditLog =
                          effectiveIsAdmin ||
                          (log.recordedByUid === userUid && assignedPoskoIdSet.has(log.poskoId));
                        const canDeleteLog =
                          effectiveIsAdmin ||
                          (log.recordedByUid === userUid &&
                            (assignedPoskoIdSet.has(log.poskoId) || isExternalOfficer));
                        const style = getHubCardStyle(log.hubType);
                        const labelArr =
                          log.hubType === 'Toll'
                            ? 'Keluar'
                            : log.hubType === 'Pelabuhan'
                              ? 'Pejalan Kaki'
                              : 'Turun';
                        const labelDep =
                          log.hubType === 'Toll'
                            ? 'Masuk'
                            : log.hubType === 'Pelabuhan'
                              ? 'Dlm Kend.'
                              : 'Naik';
                        const thirdMetricLabel =
                          log.hubType === 'Toll'
                            ? 'Total'
                            : log.hubType === 'Pelabuhan'
                              ? 'R2 / R>=4'
                              : log.hubType === 'Stasiun'
                                ? 'KA Dtg/Brkt'
                                : log.hubType === 'Bandara'
                                  ? 'Pswt Dtg/Brkt'
                                  : 'Bus Dtg/Brkt';
                        const thirdMetricValue =
                          log.hubType === 'Toll'
                            ? log.vehicleCount.toLocaleString('id-ID')
                            : log.hubType === 'Pelabuhan'
                              ? `${(log.asdpRoda2 ?? 0).toLocaleString('id-ID')} / ${(log.asdpRoda4 ?? log.vehicleCount).toLocaleString('id-ID')}`
                              : log.vehiclesIn !== undefined || log.vehiclesOut !== undefined
                                ? `${(log.vehiclesIn ?? 0).toLocaleString('id-ID')} / ${(log.vehiclesOut ?? 0).toLocaleString('id-ID')}`
                                : log.vehicleCount.toLocaleString('id-ID');

                        return (
                          <div key={log.id} className="dishub-apk-card p-4 space-y-2.5">
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-start gap-3 min-w-0">
                                <div
                                  className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${style.boxClass}`}
                                >
                                  {style.icon}
                                </div>
                                <div className="min-w-0">
                                  <div className={`text-[11px] font-bold ${style.accentClass}`}>
                                    {log.hubType} · {log.logDate}
                                  </div>
                                  <div className="text-sm font-bold text-[#1C1917] dark:text-slate-100 truncate">
                                    {log.hubName}
                                  </div>
                                  <div className="text-[11px] text-stone-500 dark:text-slate-400 truncate">
                                    {log.shift} · {log.reporterName}
                                  </div>
                                </div>
                              </div>
                              <div className="text-right shrink-0">
                                <div className="text-lg font-bold font-mono tabular-nums text-[#1C1917] dark:text-slate-100">
                                  {log.totalPassengers.toLocaleString('id-ID')}
                                </div>
                                <div className="text-[10px] text-stone-500 dark:text-slate-400">
                                  {log.hubType === 'Toll' ? 'kend.' : 'jiwa'}
                                </div>
                              </div>
                            </div>

                            <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-[#EFE5DE] dark:border-slate-800 text-[11px] font-mono tabular-nums">
                              <div>
                                <span className="text-stone-500 dark:text-slate-400 block text-[10px]">
                                  {labelArr}
                                </span>
                                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                  {log.arrivals.toLocaleString('id-ID')}
                                </span>
                              </div>
                              <div>
                                <span className="text-stone-500 dark:text-slate-400 block text-[10px]">
                                  {labelDep}
                                </span>
                                <span className="font-semibold text-sky-700 dark:text-sky-400">
                                  {log.departures.toLocaleString('id-ID')}
                                </span>
                              </div>
                              <div>
                                <span className="text-stone-500 dark:text-slate-400 block text-[10px]">
                                  {thirdMetricLabel}
                                </span>
                                <span className="font-semibold text-[#1C1917] dark:text-slate-100">
                                  {thirdMetricValue}
                                </span>
                              </div>
                            </div>

                            {(canEditLog || canDeleteLog) && (
                              <div className="flex items-center gap-2 pt-2 border-t border-[#EFE5DE] dark:border-slate-800">
                                {canEditLog && (
                                  <button
                                    type="button"
                                    onClick={() => onEditPassengerLog(log)}
                                    className="flex-1 min-h-[44px] px-3 text-xs font-semibold text-[#1C1917] dark:text-slate-200 bg-[#FBF7F4] dark:bg-[#24242C] border border-[#E5D4C8] dark:border-slate-700 rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                    <span>Ubah</span>
                                  </button>
                                )}
                                {canDeleteLog && (
                                  <button
                                    type="button"
                                    onClick={() => onDeletePassengerLog(log)}
                                    aria-label="Hapus laporan penumpang"
                                    className="min-h-[44px] min-w-[44px] flex items-center justify-center text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 rounded-xl cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </>
            ) : (
              /* Pengatur Lalu Lintas / User Baru: Laporan Kegiatan Lapangan */
              <div className="space-y-4">
                <div className="dishub-apk-card p-5 space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-[#FDF0EC] dark:bg-red-950/60 text-[#C23B26] dark:text-[#FF785E] flex items-center justify-center shrink-0">
                      <Camera className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <h2 className="text-sm font-bold text-[#1C1917] dark:text-slate-100">
                        Pengisian Laporan Kegiatan Lapangan
                      </h2>
                      <p className="text-xs text-stone-600 dark:text-slate-400 leading-relaxed">
                        Rekam bukti dokumentasi pengaturan lalu lintas, patroli jalur, atau kondisi
                        posko dengan kamera geotag GPS.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <button
                      type="button"
                      disabled={!canAttend || poskos.length === 0}
                      onClick={() => onOpenCheckIn('activity_report')}
                      className="flex-1 min-h-[52px] px-4 py-3 rounded-2xl bg-[#231C19] dark:bg-sky-700 hover:bg-stone-800 dark:hover:bg-sky-600 disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2.5 shadow-sm cursor-pointer"
                    >
                      <Camera className="w-5 h-5 text-amber-300" />
                      <span>Ambil Foto Geotag Bukti Kegiatan</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setInputGuideOpen(true)}
                      className="min-h-[48px] px-4 py-2.5 rounded-2xl bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 text-sky-800 dark:text-sky-200 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <BookOpen className="w-4 h-4" />
                      <span>Pedoman Input</span>
                    </button>
                  </div>
                </div>

                {myTodayAttendances.length > 0 && (
                  <div className="dishub-apk-card p-4 space-y-3">
                    <h3 className="text-xs font-bold text-[#7C5C50] dark:text-slate-400">
                      Pembaruan Cepat Status Tugas Hari Ini
                    </h3>
                    {myTodayAttendances.map((att) => (
                      <div
                        key={att.id}
                        className="p-3 rounded-2xl bg-[#FBF7F4] dark:bg-[#24242C] border border-[#E5D4C8] dark:border-slate-700 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#1C1917] dark:text-slate-100 truncate">
                            {att.poskoName}
                          </span>
                          <span className="text-xs font-semibold text-[#C23B26] dark:text-[#FF785E] shrink-0">
                            {att.dutyStatus}
                          </span>
                        </div>
                        <select
                          aria-label={`Ubah status ${att.poskoName}`}
                          value={att.dutyStatus}
                          onChange={(e) =>
                            void onUpdateAttendanceStatus(att, e.target.value as DutyStatus)
                          }
                          className="w-full min-h-[44px] px-3 py-2 text-xs font-semibold bg-white dark:bg-[#18181D] text-slate-900 dark:text-slate-100 border border-[#E5D4C8] dark:border-slate-700 rounded-xl"
                        >
                          {DUTY_STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB NATARU: READ-ONLY DASHBOARD PENUMPANG & REKAP HARIAN PER POS */}
        {activeTab === 'nataru' && (
          <MobileNataruWithRekapSwitcher
            poskos={allPoskos ?? poskos}
            passengerLogs={allPassengerLogs ?? passengerLogs}
            operations={operations}
            selectedOperationId={selectedOperationId}
            onRefreshPassengerLogs={onRefreshPassengerLogs}
            onFocusMapPosko={
              isExternalOfficer
                ? undefined
                : (lat, lng, label) => {
                    setMapFocus({lat, lng, zoom: 15, label});
                    setMapSheetOpen(true);
                  }
            }
          />
        )}

        {/* TAB 3: NOTIFIKASI KEMACETAN & INSTRUKSI SIAGA */}
        {activeTab === 'notifikasi' && !isExternalOfficer && (
          <div className="space-y-4">
            <PrayerScheduleWidget
              variant="card"
              schedule={resolvedPrayerSchedule}
              poskos={poskos}
              assignedPosko={assignedInfo.posko}
              locationPref={prayerLocationPref}
              onChangeLocationPref={(pref) => onChangePrayerLocationPref?.(pref)}
              gpsLoading={gpsLoading}
              gpsAvailable={Boolean(gpsCoords)}
              onRequestGpsLocation={onRequestGpsLocation}
              prayerNotifEnabled={prayerNotifEnabled}
              onTogglePrayerNotif={() => onTogglePrayerNotif?.()}
              browserNotifPerm={browserNotifPerm}
              onRequestBrowserNotif={onRequestBrowserNotif}
              onTestPrayerAlert={onTestPrayerAlert}
              onFocusLocationOnMap={(lat, lng, label) => {
                setMapFocus({lat, lng, zoom: 14, label});
                setMapSheetOpen(true);
              }}
            />

            <BantenWeatherSummaryCard
              snapshot={weatherSnapshot}
              loading={weatherLoading}
              onRefresh={() => void refreshWeather(true)}
              onFocusLocation={(lat, lng, label) => {
                setMapFocus({lat, lng, zoom: 12, label});
                setMapSheetOpen(true);
              }}
              variant="mobile-card"
            />

            {onSendBroadcast && onDeleteBroadcast && onMarkBroadcastRead && (
              <AdminBroadcastSection
                compact
                broadcasts={broadcasts}
                readReceiptsByBroadcast={readReceiptsByBroadcast}
                currentUserUid={userUid}
                isAdmin={effectiveIsAdmin}
                effectiveDutyCategory={effectiveDutyCategory}
                userRoles={userRoles}
                assignedRoles={userAssignedRoles}
                onSendBroadcast={onSendBroadcast}
                onDeleteBroadcast={onDeleteBroadcast}
                onMarkAsRead={onMarkBroadcastRead}
              />
            )}

            {effectiveIsAdmin && onOpenKoordinasiReport && (
              <button
                type="button"
                onClick={onOpenKoordinasiReport}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl bg-[#1D4E89] hover:bg-[#163D6C] text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <FileText className="w-4 h-4 text-sky-200" />
                <span>Laporan Posko Koordinasi (Multi-Hari HTML/PDF)</span>
              </button>
            )}

            {effectiveIsAdmin && onOpenLeadershipReport && (
              <button
                type="button"
                onClick={onOpenLeadershipReport}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl bg-[#2B1D18] text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <FileText className="w-4 h-4 text-amber-300" />
                <span>Generate Laporan Harian Pimpinan (PDF / WhatsApp)</span>
              </button>
            )}

            <div className="dishub-apk-card p-4 space-y-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-[#FDF0EC] dark:bg-red-950/60 text-[#C23B26] dark:text-[#FF785E] flex items-center justify-center shrink-0">
                    <Activity className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-[#1C1917] dark:text-slate-100 truncate">
                      Pemantauan Lalu Lintas Banten
                    </h2>
                    <p className="text-[11px] text-stone-500 dark:text-slate-400 truncate">
                      {bantenTraffic.lastCheckedAt
                        ? `Pembaruan pukul ${bantenTraffic.lastCheckedAt} WIB`
                        : 'Memantau koridor strategis Banten'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={bantenTraffic.loading}
                  onClick={onRefreshTraffic}
                  aria-label="Periksa lalu lintas Banten sekarang"
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#FBF7F4] dark:bg-[#24242C] hover:bg-[#EFE5DE] dark:hover:bg-slate-800 border border-[#E5D4C8] dark:border-slate-700 text-xs font-bold text-[#1C1917] dark:text-slate-100 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <RefreshCw
                    className={`w-4 h-4 text-[#C23B26] dark:text-[#FF785E] ${
                      bantenTraffic.loading ? 'animate-spin' : ''
                    }`}
                  />
                  <span>{bantenTraffic.loading ? 'Cek...' : 'Cek Lalin'}</span>
                </button>
              </div>

              {browserNotifPerm !== 'unsupported' && browserNotifPerm !== 'granted' && (
                <button
                  type="button"
                  onClick={onRequestBrowserNotif}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#C23B26] hover:bg-[#A9311E] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Bell className="w-4 h-4" />
                  <span>Aktifkan Notifikasi Peringatan Macet</span>
                </button>
              )}

              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/70 p-2.5 text-center">
                  <div className="text-lg font-bold font-mono tabular-nums text-red-700 dark:text-red-400">
                    {lalinRecap.isSyncing ? '…' : macetCount}
                  </div>
                  <div className="text-[11px] font-semibold text-red-900 dark:text-red-200">Macet</div>
                </div>
                <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 p-2.5 text-center">
                  <div className="text-lg font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
                    {lalinRecap.isSyncing ? '…' : padatCount}
                  </div>
                  <div className="text-[11px] font-semibold text-amber-900 dark:text-amber-200">Padat</div>
                </div>
                <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 p-2.5 text-center">
                  <div className="text-lg font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    {lalinRecap.isSyncing ? '…' : lalinRecap.lancar}
                  </div>
                  <div className="text-[11px] font-semibold text-emerald-900 dark:text-emerald-200">Lancar</div>
                </div>
              </div>
              {(lalinRecap.ramai > 0 || lalinRecap.rekayasa > 0 || lalinRecap.darurat > 0) && (
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800/70 px-2 py-1.5 text-center">
                    <span className="text-xs font-bold font-mono text-sky-700 dark:text-sky-300">{lalinRecap.ramai}</span>{' '}
                    <span className="text-[10px] font-semibold text-sky-900 dark:text-sky-200">Ramai</span>
                  </div>
                  <div className="rounded-xl bg-violet-50 dark:bg-violet-950/50 border border-violet-200 dark:border-violet-800/70 px-2 py-1.5 text-center">
                    <span className="text-xs font-bold font-mono text-violet-700 dark:text-violet-300">{lalinRecap.rekayasa}</span>{' '}
                    <span className="text-[10px] font-semibold text-violet-900 dark:text-violet-200">Rekayasa</span>
                  </div>
                  <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 px-2 py-1.5 text-center">
                    <span className="text-xs font-bold font-mono text-rose-700 dark:text-rose-300">{lalinRecap.darurat}</span>{' '}
                    <span className="text-[10px] font-semibold text-rose-900 dark:text-rose-200">Darurat</span>
                  </div>
                </div>
              )}
            </div>

            {bantenTraffic.error && (
              <div className="p-3.5 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 rounded-[24px] text-xs text-amber-900 dark:text-amber-200">
                {bantenTraffic.error}
              </div>
            )}

            {effectiveIsAdmin && pendingUserCount > 0 && (
              <div className="dishub-apk-card p-4 bg-amber-50/90 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-amber-950 dark:text-amber-100">
                    {pendingUserCount} Akun Baru Menunggu Penetapan
                  </div>
                  <div className="text-[11px] text-amber-800 dark:text-amber-200">
                    Tetapkan tugas petugas agar dapat mengisi absensi &amp; data.
                  </div>
                </div>
                {effectiveIsAdmin && (
                  <button
                    type="button"
                    onClick={() => setUserMgmtOpen(true)}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-amber-700 text-white text-xs font-bold shrink-0 cursor-pointer"
                  >
                    Tetapkan
                  </button>
                )}
              </div>
            )}

            <section className="space-y-3">
              <h3 className="text-xs font-bold text-[#7C5C50] dark:text-slate-400 px-1">
                Koridor Strategis Provinsi Banten
              </h3>

              {bantenTraffic.corridors.length === 0 ? (
                <div className="dishub-apk-card p-5 text-center space-y-2">
                  <Activity className="w-7 h-7 text-stone-400 dark:text-slate-500 mx-auto" />
                  <div className="text-xs font-semibold text-stone-700 dark:text-slate-200">
                    {bantenTraffic.loading
                      ? 'Mengambil kondisi arus lalu lintas Banten...'
                      : 'Data rute lalu lintas belum dimuat'}
                  </div>
                  <button
                    type="button"
                    onClick={onRefreshTraffic}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#231C19] dark:bg-sky-700 text-white text-xs font-semibold"
                  >
                    Muat Ulang Pantauan Lalin
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {bantenTraffic.corridors.map((c) => {
                    const isMacet = c.level === 'Macet';
                    const isPadat = c.level === 'Padat';
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setMapFocus({
                            lat: c.focus.lat,
                            lng: c.focus.lng,
                            zoom: 12,
                            label: c.name,
                          });
                          setMapSheetOpen(true);
                        }}
                        className="w-full text-left dishub-apk-card hover:border-[#C23B26] dark:hover:border-[#FF785E] p-4 space-y-2.5 cursor-pointer"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <div
                              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                                isMacet
                                  ? 'bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-400 border border-red-100 dark:border-red-800'
                                  : isPadat
                                    ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-100 dark:border-amber-800'
                                    : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-800'
                              }`}
                            >
                              {isMacet ? (
                                <AlertTriangle className="w-5 h-5" />
                              ) : isPadat ? (
                                <Activity className="w-5 h-5" />
                              ) : (
                                <CheckCircle2 className="w-5 h-5" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-[#1C1917] dark:text-slate-100 leading-snug">
                                {c.name}
                              </div>
                              <div className="text-xs text-stone-500 dark:text-slate-400">
                                {c.regencyArea} ·{' '}
                                <span
                                  className={
                                    isMacet
                                      ? 'text-red-700 dark:text-red-400 font-bold'
                                      : isPadat
                                        ? 'text-amber-700 dark:text-amber-400 font-bold'
                                        : 'text-emerald-700 dark:text-emerald-400 font-semibold'
                                  }
                                >
                                  {c.level}
                                </span>
                              </div>
                            </div>
                          </div>
                          <span
                            className={`text-xs font-mono font-bold tabular-nums shrink-0 ${
                              isMacet
                                ? 'text-red-700 dark:text-red-400'
                                : isPadat
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            +{c.delayMinutes} mnt
                          </span>
                        </div>

                        <div className="flex items-center justify-between text-xs font-mono tabular-nums pt-2 border-t border-[#EFE5DE] dark:border-slate-800 text-stone-600 dark:text-slate-400">
                          <span>
                            Tempuh: <strong>{formatTrafficMinutes(c.durationSeconds)}</strong>
                          </span>
                          <span>Normal: {formatTrafficMinutes(c.staticDurationSeconds)}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 4: PROFIL PETUGAS & PETA POSKO */}
        {activeTab === 'profil' && (
          <div className="space-y-4">
            <div className="dishub-apk-card p-4 space-y-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {profPhotoDataUrl || userBadge?.photoDataUrl ? (
                    <img
                      src={profPhotoDataUrl || userBadge?.photoDataUrl}
                      alt={displayName}
                      className="w-12 h-12 rounded-2xl object-cover border-2 border-[#C23B26]/40 shrink-0 shadow-xs"
                    />
                  ) : (
                    <div
                      aria-hidden="true"
                      className="w-12 h-12 rounded-2xl dishub-coral-header text-white font-bold text-base flex items-center justify-center shrink-0 shadow-xs"
                    >
                      {userInitials}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#1C1917] dark:text-slate-100 truncate">{displayName}</div>
                    <div className="text-xs font-semibold text-[#C23B26] dark:text-[#FF785E] inline-flex items-center gap-1 mt-0.5">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{formatDutyCategoryLabel(effectiveDutyCategory)}</span>
                    </div>
                    <div className="text-[11px] text-stone-500 dark:text-slate-400 truncate">
                      {roleSubtitle} · {userEmail}
                    </div>
                  </div>
                </div>

                {!isExternalOfficer && (
                  <button
                    type="button"
                    onClick={() => setMapSheetOpen(true)}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#231C19] dark:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <MapPin className="w-4 h-4 text-[#FF7861]" />
                    <span>Peta</span>
                  </button>
                )}
              </div>

              {!effectiveIsAdmin && userRoles.length > 1 && onChangeActiveRoleFilter && (
                <div className="pt-3 border-t border-[#EFE5DE] dark:border-slate-800 space-y-1.5">
                  <label
                    htmlFor="apk-role-switcher"
                    className="block text-[11px] font-semibold text-stone-600 dark:text-slate-400"
                  >
                    Switch Peran Aktif ({userRoles.length} Tugas)
                  </label>
                  <select
                    id="apk-role-switcher"
                    value={activeRoleFilter}
                    onChange={(e) =>
                      onChangeActiveRoleFilter(e.target.value as 'ALL' | CanonicalDutyCategory)
                    }
                    className="w-full min-h-[44px] px-3 py-2 text-xs font-semibold bg-amber-50/90 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 rounded-xl text-amber-950 dark:text-amber-200"
                  >
                    <option value="ALL">Semua Peran (Gabungan)</option>
                    {userRoles.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {isActualAdmin && (
                <div className="pt-3 border-t border-[#EFE5DE] dark:border-slate-800 space-y-1.5">
                  <label
                    htmlFor="apk-preview-mode"
                    className="block text-[11px] font-semibold text-stone-600 dark:text-slate-400"
                  >
                    Pratinjau Peran Petugas
                  </label>
                  <select
                    id="apk-preview-mode"
                    value={adminPreviewMode}
                    onChange={(e) => onChangePreviewMode(e.target.value as AdminPreviewMode)}
                    className="w-full min-h-[44px] px-3 py-2 text-xs font-semibold bg-[#FBF7F4] dark:bg-[#24242C] border border-[#E5D4C8] dark:border-slate-700 rounded-xl text-[#1C1917] dark:text-slate-100"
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setOrgSheetOpen(true)}
                className="min-h-[48px] px-4 py-3 rounded-2xl bg-white dark:bg-[#1E1E24] hover:bg-[#FDF0EC] dark:hover:bg-stone-800 border border-[#E5D4C8] dark:border-slate-700 text-[#1C1917] dark:text-slate-100 text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer shadow-2xs"
              >
                <Network className="w-4 h-4 text-[#C23B26] dark:text-[#FF785E]" />
                <span>Struktur Organisasi Dishub Banten</span>
              </button>
              {effectiveIsAdmin && onOpenSuratTugas && (
                <button
                  type="button"
                  onClick={onOpenSuratTugas}
                  className="min-h-[48px] px-4 py-3 rounded-2xl bg-[#1C1917] dark:bg-sky-700 hover:bg-stone-800 dark:hover:bg-sky-600 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer shadow-2xs"
                >
                  <FileText className="w-4 h-4 text-amber-300" />
                  <span>Buat &amp; Cetak Surat Tugas</span>
                </button>
              )}
            </div>

            <LocalActivityGalleryCard
              photos={localGalleryPhotos}
              isLoading={localGalleryLoading}
              onDeletePhoto={onDeleteLocalPhoto}
            />

            {effectiveIsAdmin && adminSyncSection}

            <form
              onSubmit={(e) => void onSaveProfile(e)}
              className="dishub-apk-card p-4 space-y-3.5"
            >
              <h2 className="text-sm font-bold text-[#1C1917] dark:text-slate-100">Biodata Petugas Dishub Banten</h2>

              <ProfilePhotoCaptureBox
                photoDataUrl={profPhotoDataUrl}
                onChangePhoto={setProfPhotoDataUrl}
                compact
              />

              {!(isExternalOfficer || userBadge?.employmentType === 'eksternal') && (
                <EmployeeDirectorySelect
                  variant="mobile"
                  hideNip={!effectiveIsAdmin}
                  orgOfficials={orgOfficials}
                  selectedName={profName}
                  selectedNip={profNrp}
                  extraEmployees={customEmployees}
                  onSelectEmployee={(emp) => {
                    setProfName(emp.name);
                    if (emp.nip) setProfNrp(emp.nip);
                    if (emp.jabatan && !profPangkat.trim()) setProfPangkat(emp.jabatan);
                  }}
                />
              )}

              <div className="space-y-1">
                <label htmlFor="apk-prof-name" className="block text-xs font-semibold text-stone-700 dark:text-slate-300">
                  Nama Lengkap
                </label>
                <input
                  id="apk-prof-name"
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.nameMax}
                  value={profName}
                  onChange={(e) => setProfName(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-stone-300 dark:border-slate-700 rounded-xl"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="apk-prof-duty" className="block text-xs font-semibold text-stone-700 dark:text-slate-300">
                  Jenis Tugas
                </label>
                {isActualAdmin ? (
                  <select
                    id="apk-prof-duty"
                    value={profDutyCategory}
                    onChange={(e) => setProfDutyCategory(e.target.value as DutyCategory)}
                    className="w-full min-h-[44px] px-3 py-2 text-sm bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-stone-300 dark:border-slate-700 rounded-xl"
                  >
                    <option value="Admin Posko">Admin Posko</option>
                    {ACTIVITY_TASK_ROLES.map((roleOpt) => (
                      <option key={roleOpt} value={roleOpt}>
                        {formatDutyCategoryLabel(roleOpt)}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id="apk-prof-duty"
                    type="text"
                    disabled
                    value={formatDutyCategoryLabel(userBadge?.dutyCategory)}
                    className="w-full min-h-[44px] px-3 py-2 text-sm bg-stone-100 dark:bg-slate-800 text-stone-600 dark:text-slate-300 border border-stone-200 dark:border-slate-700 rounded-xl"
                  />
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="apk-prof-pangkat"
                    className="block text-xs font-semibold text-stone-700 dark:text-slate-300"
                  >
                    Jabatan
                  </label>
                  <input
                    id="apk-prof-pangkat"
                    type="text"
                    maxLength={FIELD_LIMITS.pangkatMax}
                    value={profPangkat}
                    onChange={(e) => setProfPangkat(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 text-sm bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-stone-300 dark:border-slate-700 rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="apk-prof-nrp"
                    className="block text-xs font-semibold text-stone-700 dark:text-slate-300"
                  >
                    NIP / No. Pegawai
                  </label>
                  <input
                    id="apk-prof-nrp"
                    type="text"
                    maxLength={FIELD_LIMITS.nrpMax}
                    value={profNrp}
                    onChange={(e) => setProfNrp(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 text-sm font-mono bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-stone-300 dark:border-slate-700 rounded-xl"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="apk-prof-kesatuan"
                  className="block text-xs font-semibold text-stone-700 dark:text-slate-300"
                >
                  Bidang Dishub Banten
                </label>
                <select
                  id="apk-prof-kesatuan"
                  value={profKesatuan}
                  onChange={(e) => setProfKesatuan(e.target.value as Kesatuan)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-stone-300 dark:border-slate-700 rounded-xl"
                >
                  {KESATUAN_OPTIONS.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="apk-prof-phone"
                  className="block text-xs font-semibold text-stone-700 dark:text-slate-300"
                >
                  Nomor Telepon / HT
                </label>
                <input
                  id="apk-prof-phone"
                  type="text"
                  maxLength={FIELD_LIMITS.phoneMax}
                  value={userPhone}
                  onChange={(e) => setUserPhone(e.target.value)}
                  placeholder="08xxxxxxxxxx"
                  className="w-full min-h-[44px] px-3 py-2 text-sm font-mono bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-stone-300 dark:border-slate-700 rounded-xl"
                />
              </div>

              <button
                type="submit"
                disabled={profSaving}
                className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl bg-[#C23B26] hover:bg-[#A9311E] disabled:opacity-50 text-white text-sm font-bold cursor-pointer"
              >
                {profSaving ? 'Menyimpan...' : 'Simpan Profil Petugas'}
              </button>
            </form>

            <button
              type="button"
              onClick={() => void onSignOut()}
              className="w-full min-h-[48px] px-4 py-3 rounded-[24px] bg-white dark:bg-[#1E1E24] hover:bg-red-50 dark:hover:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Keluar dari Akun</span>
            </button>
          </div>
        )}
        <footer className="pt-3 pb-1 text-center text-[11px] font-medium text-[#6B574E]/90 dark:text-slate-400 tracking-wide">
          © Copyright Diky Wirabuana
        </footer>
      </main>

      {/* Crisp White / Night Bottom Navigation Bar */}
      <nav
        aria-label="Navigasi Utama APK"
        className="fixed bottom-0 left-0 right-0 z-40 bg-white dark:bg-[#16161B] border-t border-[#EADFD7] dark:border-slate-800 pb-safe"
      >
        {canViewPassengerData ? (
          /* 5-Slot Bottom Dock with Raised Center "+ Isi Data" Button for Passenger & Toll Officers */
          <div className="max-w-lg mx-auto grid grid-cols-5 h-[68px] items-center">
            <button
              type="button"
              onClick={() => setActiveTab('absensi')}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                activeTab === 'absensi'
                  ? 'text-[#C23B26] dark:text-[#FF785E]'
                  : 'text-[#6B574E] dark:text-slate-400 hover:text-[#2B1D18] dark:hover:text-slate-200'
              }`}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z" />
              </svg>
              <span className="text-[10px] font-bold tracking-tight whitespace-nowrap">Absensi</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('pengisian')}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                activeTab === 'pengisian' || activeTab === 'nataru'
                  ? 'text-[#C23B26] dark:text-[#FF785E]'
                  : 'text-[#6B574E] dark:text-slate-400 hover:text-[#2B1D18] dark:hover:text-slate-200'
              }`}
            >
              <BarChart3 className="w-5 h-5 shrink-0" />
              <span className="text-[10px] font-bold tracking-tight whitespace-nowrap">
                Data Pos
              </span>
            </button>

            {/* Center Prominent Action Button: Quick Open Passenger / Toll Input Modal */}
            <button
              type="button"
              onClick={() => {
                if (!activeOperation || isOfficerMissingAssignment) {
                  setActiveTab('pengisian');
                  return;
                }
                onOpenAddPassenger();
              }}
              aria-label="Isi Data Penumpang atau Kendaraan Toll"
              className="relative -mt-5 flex flex-col items-center justify-center cursor-pointer group"
            >
              <span
                className={`w-13 h-13 rounded-full flex items-center justify-center text-white shadow-lg ring-4 ring-white dark:ring-[#16161B] transition-transform group-active:scale-95 ${
                  !activeOperation || isOfficerMissingAssignment
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-[#C23B26] hover:bg-[#A9311E]'
                }`}
              >
                {!activeOperation || isOfficerMissingAssignment ? (
                  <Lock className="w-5 h-5" />
                ) : (
                  <Plus className="w-6 h-6 stroke-[2.5]" />
                )}
              </span>
              <span className="text-[10px] font-extrabold text-[#C23B26] dark:text-[#FF785E] tracking-tight whitespace-nowrap mt-0.5">
                Isi Data
              </span>
            </button>

            <button
              type="button"
              onClick={() => setChatSheetOpen(true)}
              className={`relative min-h-[48px] flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                chatSheetOpen
                  ? 'text-[#128C7E] dark:text-emerald-400'
                  : 'text-[#128C7E] dark:text-emerald-400 hover:opacity-90'
              }`}
            >
              <div className="relative">
                <MessageCircle className="w-5 h-5" />
                {chatUnreadCount > 0 && (
                  <span className="absolute -top-1 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#EA580C] text-white text-[9px] font-bold flex items-center justify-center">
                    {chatUnreadCount > 99 ? '99+' : chatUnreadCount}
                  </span>
                )}
              </div>
              <span className="text-[10px] font-bold tracking-tight whitespace-nowrap">Chat</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('profil')}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                activeTab === 'profil'
                  ? 'text-[#C23B26] dark:text-[#FF785E]'
                  : 'text-[#6B574E] dark:text-slate-400 hover:text-[#2B1D18] dark:hover:text-slate-200'
              }`}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke={activeTab === 'profil' ? '#FF785E' : '#17692F'}
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6" />
              </svg>
              <span className="text-[10px] font-bold tracking-tight whitespace-nowrap">Profil</span>
            </button>
          </div>
        ) : (
          <div className={`max-w-lg mx-auto grid ${isExternalOfficer ? 'grid-cols-4' : 'grid-cols-6'} h-[68px] items-center`}>
            <button
              type="button"
              onClick={() => setActiveTab('absensi')}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                activeTab === 'absensi'
                  ? 'text-[#C23B26] dark:text-[#FF785E]'
                  : 'text-[#6B574E] dark:text-slate-400 hover:text-[#2B1D18] dark:hover:text-slate-200'
              }`}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z" />
              </svg>
              <span className="text-[10px] font-bold tracking-tight whitespace-nowrap">Absensi</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('pengisian')}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                activeTab === 'pengisian'
                  ? 'text-[#C23B26] dark:text-[#FF785E]'
                  : 'text-[#6B574E] dark:text-slate-400 hover:text-[#2B1D18] dark:hover:text-slate-200'
              }`}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke={activeTab === 'pengisian' ? '#FF785E' : '#C23B26'}
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
                className={activeTab === 'pengisian' ? 'opacity-100' : 'opacity-80'}
              >
                <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
              </svg>
              <span className="text-[10px] font-bold tracking-tight whitespace-nowrap">
                Laporan
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('nataru')}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-1 px-0.5 cursor-pointer transition-colors ${
                activeTab === 'nataru'
                  ? 'text-[#C23B26] dark:text-[#FF785E]'
                  : 'text-[#6B574E] dark:text-slate-400 hover:text-[#2B1D18] dark:hover:text-slate-200'
              }`}
            >
              <BarChart3 className="w-5 h-5 shrink-0" />
              <span className="text-[10px] font-bold tracking-tight whitespace-nowrap">
                Rekap
              </span>
            </button>

            <button
              type="button"
              onClick={() => setChatSheetOpen(true)}
              className={`relative min-h-[48px] flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                chatSheetOpen
                  ? 'text-[#128C7E] dark:text-emerald-400'
                  : 'text-[#128C7E] dark:text-emerald-400 hover:opacity-90'
              }`}
            >
              <div className="relative">
                <MessageCircle className="w-5 h-5" />
                {chatUnreadCount > 0 && (
                  <span className="absolute -top-1 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#EA580C] text-white text-[9px] font-bold flex items-center justify-center">
                    {chatUnreadCount > 99 ? '99+' : chatUnreadCount}
                  </span>
                )}
              </div>
              <span className="text-[10px] font-bold tracking-tight whitespace-nowrap">
                Chat
              </span>
            </button>

            {!isExternalOfficer && (
              <button
                type="button"
                onClick={() => setActiveTab('notifikasi')}
                className={`relative min-h-[48px] flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                  activeTab === 'notifikasi'
                    ? 'text-[#C23B26] dark:text-[#FF785E]'
                    : 'text-[#6B574E] dark:text-slate-400 hover:text-[#2B1D18] dark:hover:text-slate-200'
                }`}
              >
                <div className="relative">
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke={activeTab === 'notifikasi' ? '#FF785E' : '#C23B26'}
                    strokeWidth="2"
                    strokeLinecap="round"
                    aria-hidden="true"
                    className={activeTab === 'notifikasi' ? 'opacity-100' : 'opacity-80'}
                  >
                    <path d="M18 16v-5a6 6 0 0 0-12 0v5l-2 2h16zM10 21h4" />
                  </svg>
                  {notifBadgeCount > 0 && (
                    <span className="absolute -top-1 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#C23B26] text-white text-[9px] font-bold flex items-center justify-center">
                      {notifBadgeCount}
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-bold tracking-tight whitespace-nowrap">
                  Notif
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveTab('profil')}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                activeTab === 'profil'
                  ? 'text-[#C23B26] dark:text-[#FF785E]'
                  : 'text-[#6B574E] dark:text-slate-400 hover:text-[#2B1D18] dark:hover:text-slate-200'
              }`}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke={activeTab === 'profil' ? '#FF785E' : '#17692F'}
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6" />
              </svg>
              <span className="text-[10px] font-bold tracking-tight whitespace-nowrap">Profil</span>
            </button>
          </div>
        )}
      </nav>

      {/* Geotag Photo Fullscreen Preview Modal */}
      {previewPhotoAtt && (
        <div className="fixed inset-0 z-50 bg-slate-950/92 flex flex-col justify-between p-4 pt-safe pb-safe">
          <div className="flex items-center justify-between text-white">
            <div className="min-w-0 pr-3">
              <div className="text-sm font-bold truncate">{previewPhotoAtt.officerName}</div>
              <div className="text-xs text-stone-300 truncate">
                {previewPhotoAtt.dutyStatus} · {previewPhotoAtt.poskoName}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPreviewPhotoAtt(null)}
              aria-label="Tutup pratinjau foto"
              className="min-h-[44px] min-w-[44px] rounded-xl bg-white/15 flex items-center justify-center text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex-1 flex items-center justify-center py-4 min-h-0">
            <img
              src={previewPhotoAtt.resolvedPhotoUrl || previewPhotoAtt.photoDataUrl}
              alt={`Foto geotag ${previewPhotoAtt.officerName}`}
              referrerPolicy="no-referrer"
              className="max-h-full max-w-full object-contain rounded-2xl border border-white/20"
            />
          </div>
          {previewPhotoAtt.notes && (
            <div className="bg-white/10 text-white text-xs rounded-2xl p-3">
              {previewPhotoAtt.notes}
            </div>
          )}
        </div>
      )}

      {/* Fullscreen Mobile Posko Map Sheet */}
      {mapSheetOpen && !isExternalOfficer && (
        <div className="fixed inset-0 z-50 bg-white dark:bg-[#141418] flex flex-col">
          <div className="px-4 pb-2.5 pt-safe border-b border-stone-200 dark:border-slate-800 space-y-2 bg-white dark:bg-[#16161B] shrink-0">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#1C1917] dark:text-slate-100 truncate">
                  Peta Titik Posko &amp; Lalin Banten
                </div>
                <div className="text-[11px] text-stone-500 dark:text-slate-400 truncate">
                  {poskos.length} Posko aktif ·{' '}
                  {mapEngine === 'google'
                    ? 'Google Maps & Info Lalin Real-Time'
                    : 'OSM & TomTom Live'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMapSheetOpen(false)}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#231C19] dark:bg-slate-800 text-white text-xs font-bold shrink-0 cursor-pointer"
              >
                Tutup Peta
              </button>
            </div>

            {effectiveIsAdmin && adminDragMode && (
              <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-sky-50 dark:bg-sky-950/50 border border-sky-300 dark:border-sky-800 text-sky-900 dark:text-sky-200 text-[11px] font-semibold">
                <span className="truncate">
                  Seret pin Posko, Pos PJL, atau Stasiun di peta untuk menggeser geotag.
                </span>
                <button
                  type="button"
                  onClick={() => setAdminDragMode(false)}
                  className="px-2 py-0.5 rounded-lg bg-sky-600 text-white text-[10px] font-bold shrink-0 cursor-pointer"
                >
                  Selesai
                </button>
              </div>
            )}

            <EmergencyDisasterBanner
              compact
              tsunamiSnapshot={tsunamiSnapshot}
              fireSnapshot={fireSnapshot}
              officerFireReports={mobileOfficerFireReports}
              dismissedKeys={dismissedDisasterKeys}
              onDismissKey={(k) =>
                setDismissedDisasterKeys((prev) => new Set(prev).add(k))
              }
              onFocusMap={(target) => setMapFocus(target)}
              onOpenTsunamiModal={() => setTsunamiModalOpen(true)}
              onOpenFireModal={() => setFireModalOpen(true)}
              canReportFire={canReportFire}
              onOpenQuickFireReport={() => openQuickFireReport(null)}
            />

            {weatherSnapshot && weatherSnapshot.alerts.length > 0 && (
              <WeatherHazardAlertBanner
                compact
                alerts={weatherSnapshot.alerts}
                dismissedIds={dismissedWeatherAlertIds}
                onDismissAlert={(id) =>
                  setDismissedWeatherAlertIds((prev) => new Set(prev).add(id))
                }
                onFocusAlert={(al) =>
                  setMapFocus({
                    lat: al.lat,
                    lng: al.lng,
                    zoom: 12,
                    label: al.targetName,
                  })
                }
                onOpenDetail={() => setWeatherModalOpen(true)}
              />
            )}
          </div>
          <div className="flex-1 min-h-0">
            {mapEngine === 'google' ? (
              <PoskoGoogleMap
                fullBleed
                poskos={filteredMobilePoskos}
                attendances={attendances}
                assignments={assignments}
                activeOperation={activeOperation}
                shiftConfig={shiftConfig}
                poskoChats={poskoChats}
                isAuthenticated
                currentUserUid={userUid}
                userBadge={userBadge}
                isAdmin={effectiveIsAdmin}
                effectiveDutyCategory={effectiveDutyCategory}
                onSendPoskoChat={onSendPoskoChat}
                onDeletePoskoChat={onDeletePoskoChat}
                onBackupChatToDrive={onBackupChatToDrive}
                backingUpChatId={backingUpChatId}
                focusTarget={mapFocus}
                trafficLayerEnabled={mobileTrafficEnabled}
                onTrafficLayerChange={setMobileTrafficEnabled}
                railwaySnapshot={railwaySnapshot}
                railwayLayerEnabled={mobileRailwayEnabled}
                freightLayerEnabled={mobileFreightEnabled}
                onOpenQuickFreightReport={canReportFreight ? openQuickFreightReport : undefined}
                asdpSnapshot={asdpSnapshot}
                asdpLayerEnabled={mobileAsdpEnabled}
                alkiLayerEnabled={mobileAlkiEnabled}
                vesselFilter={vesselFilter}
                tuksLayerEnabled={mobileTuksEnabled}
                tpiLayerEnabled={mobileTpiEnabled}
                onOpenAsdpSchedule={() => setAsdpScheduleModalOpen(true)}
                weatherSnapshot={weatherSnapshot}
                weatherLayerEnabled={mobileWeatherEnabled}
                onOpenWeatherModal={() => setWeatherModalOpen(true)}
                flightSnapshot={flightSnapshot}
                flightLayerEnabled={mobileFlightEnabled}
                refAirfieldsLayerEnabled={mobileRefAirfieldsEnabled}
                onOpenFlightSchedule={() => setFlightScheduleModalOpen(true)}
                tsunamiSnapshot={tsunamiSnapshot}
                tsunamiLayerEnabled={mobileTsunamiEnabled}
                onOpenTsunamiModal={() => setTsunamiModalOpen(true)}
                fireSnapshot={fireSnapshot}
                fireLayerEnabled={mobileFireEnabled}
                onOpenFireModal={() => setFireModalOpen(true)}
                onOpenQuickFireReport={canReportFire ? openQuickFireReport : undefined}
                adminDragMode={Boolean(effectiveIsAdmin && adminDragMode)}
                onMovePoskoCoords={effectiveIsAdmin ? onMovePoskoCoords : undefined}
                onMoveRailwayPointCoords={effectiveIsAdmin ? onMoveRailwayPointCoords : undefined}
                onResetRailwayPointCoords={effectiveIsAdmin ? onResetRailwayPointCoords : undefined}
                onFallbackToOsm={() => handleSelectMapEngine('osm')}
              />
            ) : (
              <PoskoMap
                fullBleed
                poskos={filteredMobilePoskos}
                attendances={attendances}
                assignments={assignments}
                activeOperation={activeOperation}
                shiftConfig={shiftConfig}
                poskoChats={poskoChats}
                isAuthenticated
                currentUserUid={userUid}
                userBadge={userBadge}
                isAdmin={effectiveIsAdmin}
                effectiveDutyCategory={effectiveDutyCategory}
                onSendPoskoChat={onSendPoskoChat}
                onDeletePoskoChat={onDeletePoskoChat}
                onBackupChatToDrive={onBackupChatToDrive}
                backingUpChatId={backingUpChatId}
                focusTarget={mapFocus}
                trafficRefreshTrigger={trafficRefreshTrigger}
                onBantenTrafficUpdate={onBantenTrafficUpdate}
                onTomTomIncidentsUpdate={onTomTomIncidentsUpdate}
                trafficLayerEnabled={mobileTrafficEnabled}
                onTrafficLayerChange={setMobileTrafficEnabled}
                railwaySnapshot={railwaySnapshot}
                railwayLayerEnabled={mobileRailwayEnabled}
                freightLayerEnabled={mobileFreightEnabled}
                onOpenQuickFreightReport={canReportFreight ? openQuickFreightReport : undefined}
                asdpSnapshot={asdpSnapshot}
                asdpLayerEnabled={mobileAsdpEnabled}
                alkiLayerEnabled={mobileAlkiEnabled}
                vesselFilter={vesselFilter}
                tuksLayerEnabled={mobileTuksEnabled}
                tpiLayerEnabled={mobileTpiEnabled}
                onOpenAsdpSchedule={() => setAsdpScheduleModalOpen(true)}
                weatherSnapshot={weatherSnapshot}
                weatherLayerEnabled={mobileWeatherEnabled}
                onOpenWeatherModal={() => setWeatherModalOpen(true)}
                flightSnapshot={flightSnapshot}
                flightLayerEnabled={mobileFlightEnabled}
                refAirfieldsLayerEnabled={mobileRefAirfieldsEnabled}
                onOpenFlightSchedule={() => setFlightScheduleModalOpen(true)}
                tsunamiSnapshot={tsunamiSnapshot}
                tsunamiLayerEnabled={mobileTsunamiEnabled}
                onOpenTsunamiModal={() => setTsunamiModalOpen(true)}
                fireSnapshot={fireSnapshot}
                fireLayerEnabled={mobileFireEnabled}
                onOpenFireModal={() => setFireModalOpen(true)}
                onOpenQuickFireReport={canReportFire ? openQuickFireReport : undefined}
                adminDragMode={Boolean(effectiveIsAdmin && adminDragMode)}
                onMovePoskoCoords={effectiveIsAdmin ? onMovePoskoCoords : undefined}
                onMoveRailwayPointCoords={effectiveIsAdmin ? onMoveRailwayPointCoords : undefined}
                onResetRailwayPointCoords={effectiveIsAdmin ? onResetRailwayPointCoords : undefined}
              />
            )}
          </div>

          {/* Bilah Kontrol Peta Bawah (7 Kategori Scroll Horizontal + Legenda Status) */}
          <div className="shrink-0 bg-white dark:bg-[#16161B] border-t border-stone-200 dark:border-slate-800 px-2.5 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] space-y-1.5">
            <MapControlToolbar
              variant="sheet"
              mapEngine={mapEngine}
              onSelectMapEngine={handleSelectMapEngine}
              showPosGroup={showPosGroup}
              onTogglePosGroup={() => setShowPosGroup((v) => !v)}
              posPamCount={mobilePosPamCount}
              showHubGroup={showHubGroup}
              onToggleHubGroup={() => setShowHubGroup((v) => !v)}
              dataHubCount={mobileDataHubCount}
              isAdmin={effectiveIsAdmin}
              adminDragMode={adminDragMode}
              onToggleAdminDragMode={() => setAdminDragMode((v) => !v)}
              asdpLayerEnabled={mobileAsdpEnabled}
              onToggleAsdpLayer={() => setMobileAsdpEnabled((v) => !v)}
              vesselCount={getFilteredSeaVesselCount(asdpSnapshot, vesselFilter)}
              vesselFilter={vesselFilter}
              onChangeVesselFilter={setVesselFilter}
              alkiLayerEnabled={mobileAlkiEnabled}
              onToggleAlkiLayer={() => setMobileAlkiEnabled((v) => !v)}
              tuksLayerEnabled={mobileTuksEnabled}
              onToggleTuksLayer={() => {
                setMobileAsdpEnabled(true);
                setMobileTuksEnabled((v) => !v);
              }}
              tuksCount={BANTEN_TUKS_JETTY_PORTS.length}
              tpiLayerEnabled={mobileTpiEnabled}
              onToggleTpiLayer={() => {
                setMobileAsdpEnabled(true);
                setMobileTpiEnabled((v) => !v);
              }}
              tpiCount={BANTEN_TPI_PORTS.length}
              flightLayerEnabled={mobileFlightEnabled}
              onToggleFlightLayer={() => setMobileFlightEnabled((v) => !v)}
              flightCount={flightSnapshot?.activeFlights.length ?? 0}
              flightLoadHigh={flightSnapshot?.cgkSummary.terminalLoadLevel === 'TINGGI'}
              refAirfieldsLayerEnabled={mobileRefAirfieldsEnabled}
              onToggleRefAirfieldsLayer={() => {
                setMobileFlightEnabled(true);
                setMobileRefAirfieldsEnabled((v) => !v);
              }}
              railwayLayerEnabled={mobileRailwayEnabled}
              onToggleRailwayLayer={() => setMobileRailwayEnabled((v) => !v)}
              trainCount={railwaySnapshot.activeTrains.length}
              hasRailwayAlert={railwaySnapshot.activeAlerts.length > 0}
              freightLayerEnabled={mobileFreightEnabled}
              onToggleFreightLayer={() => setMobileFreightEnabled((v) => !v)}
              freightSimEnabled={freightSimEnabled}
              onToggleFreightSim={() => setFreightSimEnabled((v) => !v)}
              freightCount={mobileFreightTrainCount}
              canReportFreight={canReportFreight}
              onOpenQuickFreightReport={() => openQuickFreightReport(null)}
              weatherLayerEnabled={mobileWeatherEnabled}
              onToggleWeatherLayer={() => setMobileWeatherEnabled((v) => !v)}
              weatherCount={getWeatherPointCount(weatherSnapshot)}
              hasWeatherAlert={(weatherSnapshot?.alerts.length ?? 0) > 0}
              onOpenWeatherModal={() => setWeatherModalOpen(true)}
              tsunamiLayerEnabled={mobileTsunamiEnabled}
              onToggleTsunamiLayer={() => setMobileTsunamiEnabled((v) => !v)}
              hasTsunamiAlert={mobileHasTsunamiAlert}
              tsunamiWarningLevel={tsunamiSnapshot?.warningLevel || 'AMAN'}
              onOpenTsunamiModal={() => setTsunamiModalOpen(true)}
              fireLayerEnabled={mobileFireEnabled}
              onToggleFireLayer={() => setMobileFireEnabled((v) => !v)}
              fireIncidentCount={mobileFireIncidentCount}
              onOpenFireModal={() => setFireModalOpen(true)}
              canReportFire={canReportFire}
              onOpenQuickFireReport={() => openQuickFireReport(null)}
              railwaySyncLive={syncStatus.sourceMode === 'live_api'}
              onOpenRailwaySchedule={() => setScheduleModalOpen(true)}
              asdpAisLive={asdpSnapshot?.aisMode === 'LIVE_AIS'}
              onOpenAsdpSchedule={() => setAsdpScheduleModalOpen(true)}
              onOpenFlightSchedule={() => setFlightScheduleModalOpen(true)}
              transportSyncing={transportSyncSummary.isSyncingAny}
              transportSyncTooltip={transportSyncSummary.tooltipText}
              onSyncAllTransport={() => void refreshAllTransportSchedules()}
            />

            <MapBottomLegendBar
              variant="sheet"
              railwayLayerEnabled={mobileRailwayEnabled}
              trainCount={railwaySnapshot.activeTrains.length}
              freightLayerEnabled={mobileFreightEnabled}
              freightCount={mobileFreightTrainCount}
              asdpLayerEnabled={mobileAsdpEnabled}
              vesselCount={getFilteredSeaVesselCount(asdpSnapshot, vesselFilter)}
              asdpAisLive={asdpSnapshot?.aisMode === 'LIVE_AIS'}
              alkiLayerEnabled={mobileAlkiEnabled}
              flightLayerEnabled={mobileFlightEnabled}
              flightCount={flightSnapshot?.activeFlights.length ?? 0}
              mapEngine={mapEngine}
              trafficLayerEnabled={mobileTrafficEnabled}
              onToggleTrafficLayer={() => setMobileTrafficEnabled((v) => !v)}
              tomTomKeyPresent={Boolean(getTomTomApiKey())}
              tomTomLocked={Boolean(getTomTomLockReason())}
              trafficLoading={bantenTraffic.loading}
              trafficLastCheckedAt={bantenTraffic.lastCheckedAt}
              onRefreshTraffic={onRefreshTraffic}
            />
          </div>
        </div>
      )}

      {/* Fullscreen Mobile WhatsApp-Style Posko Chat Page */}
      <PoskoChatBoxWidget
        fullScreen
        isOpen={chatSheetOpen}
        onToggleOpen={() => setChatSheetOpen((v) => !v)}
        poskos={poskos}
        assignments={assignments}
        messages={poskoChats}
        sessionContacts={sessionContacts}
        activeOperationId={activeOperation?.id}
        isAuthenticated
        currentUserUid={userUid}
        userBadge={userBadge}
        userDisplayName={displayName}
        isAdmin={effectiveIsAdmin}
        effectiveDutyCategory={effectiveDutyCategory}
        activeRoles={activeRoles}
        driveConnected={driveConnected}
        onConnectDrive={onConnectDrive}
        onSendMessage={onSendPoskoChat}
        onDeleteMessage={onDeletePoskoChat}
        onBackupChatToDrive={onBackupChatToDrive}
        backingUpChatId={backingUpChatId}
        onFocusPosko={
          isExternalOfficer
            ? undefined
            : (p) => {
                setChatSheetOpen(false);
                setMapFocus({
                  lat: p.lat,
                  lng: p.lng,
                  zoom: 14,
                  label: p.name,
                  targetKind: 'posko',
                  targetId: p.id,
                  focusNonce: Date.now(),
                });
                setMapSheetOpen(true);
              }
        }
        onFocusCoords={
          isExternalOfficer
            ? undefined
            : (lat, lng, label) => {
                setChatSheetOpen(false);
                setMapFocus({lat, lng, zoom: 16, label, focusNonce: Date.now()});
                setMapSheetOpen(true);
              }
        }
        onOpenQuickFireReport={
          canReportFire
            ? (prefill) => {
                setChatSheetOpen(false);
                openQuickFireReport(prefill);
              }
            : undefined
        }
        onOpenQuickFreightReport={
          canReportFreight
            ? (prefill) => {
                setChatSheetOpen(false);
                openQuickFreightReport({posko: prefill});
              }
            : undefined
        }
      />

      {/* Admin User & Employee Directory Management Sheet */}
      {userMgmtOpen && effectiveIsAdmin && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 dark:bg-black/75 flex flex-col justify-end">
          <div className="bg-white dark:bg-[#1E1E24] rounded-t-3xl h-[88dvh] flex flex-col overflow-hidden">
            <div className="px-4 py-3.5 border-b border-stone-200 dark:border-slate-800 flex items-center justify-between shrink-0">
              <div className="text-sm font-bold text-[#1C1917] dark:text-slate-100">
                Pegawai Dishub &amp; Penetapan Tugas
              </div>
              <button
                type="button"
                onClick={() => setUserMgmtOpen(false)}
                aria-label="Tutup manajemen pengguna"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-stone-600 dark:text-slate-400 hover:bg-stone-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 pb-safe">
              <UserManagementPanel
                users={allUsers}
                privateInfoByUid={userPrivateInfoByUid}
                poskos={poskos}
                assignments={assignments}
                activeOperationName={activeOperation?.name}
                currentUserUid={userUid}
                isLoading={dataLoading}
                canManageUsers={effectiveIsAdmin}
                canManageAdmins={isBootstrappedAdmin}
                customEmployees={customEmployees}
                employeeMasters={employeeMasters}
                onAddCustomEmployee={onAddCustomEmployee}
                onDeleteCustomEmployee={onDeleteCustomEmployee}
                onUpdateMasterEmployee={onUpdateMasterEmployee}
                onUpdateUserRole={onUpdateUserRole}
                onToggleDisable={isBootstrappedAdmin ? onToggleUserDisabled : undefined}
                onResetUser={isBootstrappedAdmin ? onResetUser : undefined}
                onDeleteUser={
                  effectiveIsAdmin && onDeleteUser
                    ? async (u) => {
                        setUserMgmtOpen(false);
                        onDeleteUser(u);
                      }
                    : undefined
                }
                nipAccounts={nipAccounts}
                nipAccountsLoading={nipAccountsLoading}
                onApproveNipAccount={onApproveNipAccount}
                onRejectNipAccount={onRejectNipAccount}
                onDeleteNipAccount={onDeleteNipAccount}
                onRefreshNipAccounts={onRefreshNipAccounts}
              />
            </div>
          </div>
        </div>
      )}

      {canViewPassengerData && (
        <PassengerExcelReportModal
          isOpen={isExcelModalOpen}
          onClose={() => setIsExcelModalOpen(false)}
          logs={passengerLogs}
          operation={activeOperation}
          poskos={poskos}
        />
      )}

      {/* Fullscreen Mobile Struktur Organisasi Sheet */}
      {orgSheetOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 dark:bg-black/75 flex flex-col justify-end">
          <div className="bg-white dark:bg-[#1E1E24] rounded-t-3xl h-[90dvh] flex flex-col overflow-hidden">
            <div className="px-4 py-3.5 border-b border-stone-200 dark:border-slate-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Network className="w-4 h-4 text-[#C23B26] shrink-0" />
                <span className="text-sm font-bold text-[#1C1917] dark:text-slate-100 truncate">
                  Struktur Organisasi Dishub Banten
                </span>
              </div>
              <button
                type="button"
                onClick={() => setOrgSheetOpen(false)}
                aria-label="Tutup struktur organisasi"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-stone-600 dark:text-slate-400 hover:bg-stone-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 pb-safe">
              <OrgStructurePanel
                officials={orgOfficials}
                employeeMasters={employeeMasters}
                isAdmin={effectiveIsAdmin}
                onSaveOfficial={onSaveOrgOfficial}
                onDeleteOfficial={onDeleteOrgOfficial}
                onSeedDefaults={onSeedOrgOfficials}
                onOpenSuratTugas={
                  effectiveIsAdmin && onOpenSuratTugas
                    ? () => {
                        setOrgSheetOpen(false);
                        onOpenSuratTugas();
                      }
                    : undefined
                }
                compact
              />
            </div>
          </div>
        </div>
      )}
      {!isExternalOfficer && (
        <>
          <OfficialRailwayScheduleModal
            open={scheduleModalOpen}
            onClose={() => setScheduleModalOpen(false)}
            snapshot={railwaySnapshot}
            syncStatus={syncStatus}
            onRefreshSync={() => refreshOfficialSchedules(true)}
            freightSimEnabled={freightSimEnabled}
            onToggleFreightSim={(next) => {
              setFreightSimEnabled(next);
              if (next) {
                setMobileRailwayEnabled(true);
                setMobileFreightEnabled(true);
              }
            }}
            freightSimScenario={freightSimScenario}
            onChangeFreightScenario={setFreightSimScenario}
            onOpenQuickFreightReport={
              canReportFreight ? () => openQuickFreightReport(null) : undefined
            }
            onFocusTrain={(tr) => {
              setMobileRailwayEnabled(true);
              if (tr.isFreight) setMobileFreightEnabled(true);
              setMapFocus({
                lat: tr.lat,
                lng: tr.lng,
                zoom: 14,
                label: `${tr.trainNumber} · ${tr.routeLabel}`,
                targetKind: 'train',
                targetId: tr.tripId,
                focusNonce: Date.now(),
              });
              setMapSheetOpen(true);
            }}
          />
          <AsdpScheduleModal
            open={asdpScheduleModalOpen}
            onClose={() => setAsdpScheduleModalOpen(false)}
            snapshot={asdpSnapshot}
            scheduleOverrides={asdpScheduleOverrides}
            isAdmin={effectiveIsAdmin}
            syncLoading={asdpSyncLoading}
            onRefreshSync={() => void refreshAsdp(true)}
            vesselFilter={vesselFilter}
            onVesselFilterChange={setVesselFilter}
            tuksLayerEnabled={mobileTuksEnabled}
            onToggleTuksLayer={() => {
              setMobileAsdpEnabled(true);
              setMobileTuksEnabled((v) => !v);
            }}
            tpiLayerEnabled={mobileTpiEnabled}
            onToggleTpiLayer={() => {
              setMobileAsdpEnabled(true);
              setMobileTpiEnabled((v) => !v);
            }}
            onSaveOverride={onSaveAsdpScheduleOverride}
            onResetOverride={onResetAsdpScheduleOverride}
            onFocusVessel={(vessel) => {
              setMapFocus({
                lat: vessel.lat,
                lng: vessel.lng,
                zoom: 13,
                label: `${vessel.vesselName} · ${vessel.directionLabel}`,
              });
              setMapSheetOpen(true);
            }}
            onFocusBantenVessel={(vessel) => {
              setMapFocus({
                lat: vessel.lat,
                lng: vessel.lng,
                zoom: 12,
                label: `${vessel.vesselName} · ${vessel.corridorName}`,
              });
              setMapSheetOpen(true);
            }}
            onFocusPort={(port) => {
              setMobileAsdpEnabled(true);
              if (port.layerGroup === 'TUKS_JETTY') setMobileTuksEnabled(true);
              if (port.layerGroup === 'TPI_KECIL') setMobileTpiEnabled(true);
              setMapFocus({
                lat: port.lat,
                lng: port.lng,
                zoom: port.layerGroup === 'TPI_KECIL' ? 14 : 13,
                label: `${port.name} (${port.categoryLabel})`,
                targetKind: 'banten_port',
                targetId: port.id,
                focusNonce: Date.now(),
              });
              setMapSheetOpen(true);
            }}
          />
          <BantenWeatherModal
            open={weatherModalOpen}
            onClose={() => setWeatherModalOpen(false)}
            snapshot={weatherSnapshot}
            loading={weatherLoading}
            onRefresh={() => void refreshWeather(true)}
            onFocusLocation={(lat, lng, label) => {
              setMapFocus({lat, lng, zoom: 12, label});
              setMapSheetOpen(true);
            }}
          />
          <FlightScheduleModal
            open={flightScheduleModalOpen}
            onClose={() => setFlightScheduleModalOpen(false)}
            snapshot={flightSnapshot}
            loading={flightSyncLoading}
            onRefresh={() => void refreshFlights(true)}
            onFocusFlight={(flight) => {
              setMapFocus({
                lat: flight.lat,
                lng: flight.lng,
                zoom: 12,
                label: `${flight.flightNumber} · ${flight.airline}`,
              });
              setMapSheetOpen(true);
            }}
            onFocusAirport={(airportId) => {
              const ap = BANTEN_AIRPORT_TERMINALS.find((a) => a.airportId === airportId);
              setMapFocus({
                lat: ap?.lat ?? CGK_RUNWAY_CENTER.lat,
                lng: ap?.lng ?? CGK_RUNWAY_CENTER.lng,
                zoom: 13,
                label: ap?.name ?? 'Bandara Soekarno-Hatta (CGK)',
              });
              setMapSheetOpen(true);
            }}
          />
          <TsunamiEarlyWarningModal
            open={tsunamiModalOpen}
            onClose={() => setTsunamiModalOpen(false)}
            snapshot={tsunamiSnapshot}
            loading={tsunamiLoading}
            simulationActive={tsunamiSimulationActive}
            onToggleSimulation={(next) => {
              setTsunamiSimulationActive(next);
              if (next) setMobileTsunamiEnabled(true);
            }}
            onRefresh={() => void refreshTsunami(true)}
            onFocusMap={(target) => {
              setMobileTsunamiEnabled(true);
              setMapFocus(target);
              setMapSheetOpen(true);
            }}
          />
          <FireHotspotModal
            open={fireModalOpen}
            onClose={() => setFireModalOpen(false)}
            snapshot={fireSnapshot}
            officerReports={mobileOfficerFireReports}
            loading={fireLoading}
            simulationActive={fireSimulationActive}
            onToggleSimulation={(next) => {
              setFireSimulationActive(next);
              if (next) setMobileFireEnabled(true);
            }}
            onRefresh={() => void refreshFire(true)}
            onFocusMap={(target) => {
              setMobileFireEnabled(true);
              setMapFocus(target);
              setMapSheetOpen(true);
            }}
            canReportFire={canReportFire}
            onOpenQuickReport={() => openQuickFireReport(null)}
          />
          {canReportFire && onSendPoskoChat && (
            <FireReportQuickModal
              open={quickFireModalOpen}
              onClose={() => setQuickFireModalOpen(false)}
              poskos={poskos}
              assignments={assignments}
              userBadge={userBadge}
              isAdmin={effectiveIsAdmin}
              initialPosko={quickFirePrefillPosko}
              onSendMessage={onSendPoskoChat}
              onSubmitted={(lat, lng, label) => {
                setMobileFireEnabled(true);
                setMapFocus({
                  lat,
                  lng,
                  zoom: 15,
                  label,
                  focusNonce: Date.now(),
                });
                setMapSheetOpen(true);
              }}
            />
          )}
          {canReportFreight && onSendPoskoChat && (
            <FreightReportQuickModal
              open={quickFreightModalOpen}
              onClose={() => setQuickFreightModalOpen(false)}
              poskos={poskos}
              assignments={assignments}
              userBadge={userBadge}
              isAdmin={effectiveIsAdmin}
              prefill={quickFreightPrefill}
              onSendMessage={onSendPoskoChat}
              onSubmitted={(lat, lng, label, pjlId) => {
                setMobileRailwayEnabled(true);
                setMobileFreightEnabled(true);
                setMapFocus({
                  lat,
                  lng,
                  zoom: 15,
                  label,
                  targetKind: pjlId ? 'pjl' : 'freight_report',
                  targetId: pjlId ?? undefined,
                  focusNonce: Date.now(),
                });
                setMapSheetOpen(true);
              }}
            />
          )}
        </>
      )}

      <InputGuidelinesModal
        isOpen={inputGuideOpen}
        onClose={() => setInputGuideOpen(false)}
        activeOperationName={activeOperation?.name}
      />
    </div>
  );
}

function MobileNataruWithRekapSwitcher({
  poskos,
  passengerLogs,
  operations,
  selectedOperationId,
  onRefreshPassengerLogs,
  onFocusMapPosko,
}: {
  poskos: Posko[];
  passengerLogs: PassengerLog[];
  operations: Operation[];
  selectedOperationId: string;
  onRefreshPassengerLogs?: () => Promise<void>;
  onFocusMapPosko?: (lat: number, lng: number, label: string) => void;
}) {
  const [subView, setSubView] = useState<'rekap_pos' | 'comparison'>('rekap_pos');

  return (
    <div className="space-y-3">
      <div className="inline-flex w-full rounded-2xl bg-stone-100 dark:bg-[#1E1E24] p-1 border border-[#EADFD7] dark:border-slate-800">
        <button
          type="button"
          onClick={() => setSubView('rekap_pos')}
          className={`flex-1 py-2 px-3 text-xs font-bold rounded-xl transition-colors cursor-pointer ${
            subView === 'rekap_pos'
              ? 'bg-white dark:bg-[#2A2A34] text-[#C23B26] dark:text-[#FF785E] shadow-2xs'
              : 'text-stone-600 dark:text-slate-400'
          }`}
        >
          Rekap Harian per Pos
        </button>
        <button
          type="button"
          onClick={() => setSubView('comparison')}
          className={`flex-1 py-2 px-3 text-xs font-bold rounded-xl transition-colors cursor-pointer ${
            subView === 'comparison'
              ? 'bg-white dark:bg-[#2A2A34] text-[#C23B26] dark:text-[#FF785E] shadow-2xs'
              : 'text-stone-600 dark:text-slate-400'
          }`}
        >
          Perbandingan Simpul
        </button>
      </div>

      {subView === 'rekap_pos' ? (
        <RekapHarianPosPage
          passengerLogs={passengerLogs}
          operation={operations.find((o) => o.id === selectedOperationId) || null}
          onRefreshLogs={onRefreshPassengerLogs}
        />
      ) : (
        <NataruComparisonTab
          compact
          poskos={poskos}
          passengerLogs={passengerLogs}
          operations={operations}
          selectedOperationId={selectedOperationId}
          onFocusMapPosko={onFocusMapPosko}
        />
      )}
    </div>
  );
}

