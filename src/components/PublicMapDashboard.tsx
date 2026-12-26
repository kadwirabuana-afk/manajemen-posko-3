import React, {Suspense, lazy, useCallback, useEffect, useMemo, useState} from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  Bus,
  Camera,
  ChevronDown,
  ClipboardCheck,
  ClipboardList,
  Crosshair,
  Eye,
  KeyRound,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Move,
  Network,
  PanelRightOpen,
  Plus,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  UserCog,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  ADMIN_PREVIEW_OPTIONS,
  isBkoDutyCategory,
  isMobileUnrestrictedRole,
  isPassengerLocationType,
  isPosPjlType,
  type AdminBroadcast,
  type AdminPreviewMode,
  type Attendance,
  type CanonicalDutyCategory,
  type DutyCategory,
  type Operation,
  type OrgOfficial,
  type PassengerLog,
  type Posko,
  type PoskoAssignment,
  type PoskoChatMessage,
  type SessionContact,
  type ShiftScheduleConfig,
  type UserBadge,
} from '../types/posko';
import {
  getStoredMapEngine,
  getTomTomApiKey,
  getTomTomLockReason,
  hasGoogleMapsApiKey,
  saveStoredMapEngine,
  type BantenTrafficSnapshot,
  type MapEngineOption,
  type TomTomTrafficIncident,
} from '../lib/bantenTraffic';
import {
  computePrayerScheduleForLocation,
  DEFAULT_BANTEN_PRAYER_LOCATION,
  type ComputedPrayerSchedule,
} from '../lib/prayerSchedule';
import {
  computeLalinStatusRecap,
  computeOperationalRecap,
  getFilteredSeaVesselCount,
  getWeatherPointCount,
} from '../lib/operationalSummary';
import {filterPoskosActiveForSptSchedule} from '../lib/validation';
import {type PoskoChatSendInput} from './PoskoChatPopupPanel';
import {BantenTrafficHeadlessMonitor, PoskoMap, type MapFocusTarget} from './PoskoMap';
import {PrayerScheduleWidget} from './PrayerScheduleWidget';
import {RunningHighlightTicker} from './RunningHighlightTicker';
import {NataruSidebarWidget} from './NataruSidebarWidget';
import {type FormattedAuthError} from '../firebase';
import {AuthErrorBanner} from './AuthErrorBanner';
import {NipLoginForm, NipRegisterForm} from './NipAuthForm';
import {BantenRadioMiniStrip, BantenRadioTriggerButton} from './BantenRadioPlayer';
import {OfflineIndicator, PWAInstallButton} from './PWAInstallButton';
import {ThemeToggleButton} from './ThemeContext';
import {SimastenBkdLink} from './SimastenBkdLink';
import {type FreightSimScenario, type RailwayPointOverrideMap} from '../lib/bantenRailway';
import {useBantenRailway} from '../hooks/useBantenRailway';
import {type FreightReportQuickPrefill} from './FreightReportQuickModal';
import {type SaveAsdpScheduleOverrideInput} from './AsdpMapVisuals';
import {type VesselLayerFilter} from '../lib/bantenAis';
import {
  BANTEN_MAJOR_PORTS,
  BANTEN_PRIMARY_PORTS,
  BANTEN_TPI_PORTS,
  BANTEN_TUKS_JETTY_PORTS,
} from '../lib/bantenPorts';
import {type AsdpScheduleOverrideMap, type AsdpVesselStatus} from '../lib/bantenAsdp';
import {useBantenAsdpController} from '../hooks/useBantenAsdp';
import {buildUnifiedTransportSyncSummary} from '../lib/transportSync';
import {useBantenWeather} from '../hooks/useBantenWeather';
import {BantenWeatherHeaderPill, WeatherHazardAlertBanner} from './BantenWeatherWidget';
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

const PoskoGoogleMap = lazy(() =>
  import('./PoskoGoogleMap').then((m) => ({default: m.PoskoGoogleMap})),
);
const PoskoChatBoxWidget = lazy(() =>
  import('./PoskoChatBoxWidget').then((m) => ({default: m.PoskoChatBoxWidget})),
);
const OrgStructurePanel = lazy(() =>
  import('./OrgStructurePanel').then((m) => ({default: m.OrgStructurePanel})),
);
const InputGuidelinesModal = lazy(() =>
  import('./InputGuidelinesModal').then((m) => ({default: m.InputGuidelinesModal})),
);
const FreightReportQuickModal = lazy(() =>
  import('./FreightReportQuickModal').then((m) => ({default: m.FreightReportQuickModal})),
);
const OfficialRailwayScheduleModal = lazy(() =>
  import('./RailwayMapVisuals').then((m) => ({default: m.OfficialRailwayScheduleModal})),
);
const AsdpScheduleModal = lazy(() =>
  import('./AsdpMapVisuals').then((m) => ({default: m.AsdpScheduleModal})),
);
const BantenWeatherModal = lazy(() =>
  import('./BantenWeatherWidget').then((m) => ({default: m.BantenWeatherModal})),
);
const FlightScheduleModal = lazy(() =>
  import('./FlightMapVisuals').then((m) => ({default: m.FlightScheduleModal})),
);
const TsunamiEarlyWarningModal = lazy(() =>
  import('./EmergencyDisasterModals').then((m) => ({default: m.TsunamiEarlyWarningModal})),
);
const FireHotspotModal = lazy(() =>
  import('./EmergencyDisasterModals').then((m) => ({default: m.FireHotspotModal})),
);
const FireReportQuickModal = lazy(() =>
  import('./EmergencyDisasterModals').then((m) => ({default: m.FireReportQuickModal})),
);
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

export type DashboardNavTab =
  | 'overview'
  | 'manajemen_data'
  | 'manajemen_posko'
  | 'nataru'
  | 'rekap_pos'
  | 'passengers'
  | 'recap'
  | 'struktur'
  | 'posko'
  | 'users'
  | 'profile';

export type PreviewRoleMode = AdminPreviewMode;

export interface DashboardMenuNavItem {
  id: DashboardNavTab;
  label: string;
  visible: boolean;
  badgeCount?: number;
}

interface PublicMapDashboardProps {
  isAuthenticated?: boolean;
  operations: Operation[];
  selectedOperationId?: string;
  onSelectOperation?: (id: string) => void;
  poskos: Posko[];
  passengerLogs: PassengerLog[];
  attendances?: Attendance[];
  assignments?: PoskoAssignment[];
  shiftConfig?: ShiftScheduleConfig | null;
  poskoChats?: PoskoChatMessage[];
  sessionContacts?: SessionContact[];
  currentUserUid?: string | null;
  userBadge?: UserBadge | null;
  activeRoles?: CanonicalDutyCategory[];
  driveConnected?: boolean;
  onConnectDrive?: () => Promise<void>;
  onSendPoskoChat?: (input: PoskoChatSendInput) => Promise<void>;
  onDeletePoskoChat?: (msg: PoskoChatMessage) => Promise<void>;
  onBackupChatToDrive?: (msg: PoskoChatMessage) => Promise<void>;
  backingUpChatId?: string | null;
  bantenTraffic: BantenTrafficSnapshot;
  trafficRefreshTrigger: number;
  onBantenTrafficUpdate: (snapshot: BantenTrafficSnapshot) => void;
  onRefreshTraffic: () => void;
  onSignIn: () => void | Promise<void>;
  onSignInRedirect?: () => void | Promise<void>;
  onQuickVerificationLogin?: (username: string, password: string) => Promise<boolean>;
  onNipLoginSuccess?: (session: import('../types/nipAuth').NipLoginSuccessResponse) => void;
  topProfileBanner?: React.ReactNode;
  onSignOut?: () => void;
  authError: FormattedAuthError | null;
  onClearAuthError?: () => void;
  browserNotifPerm: NotificationPermission | 'unsupported';
  onRequestBrowserNotif: () => void;
  quotaBanner: React.ReactNode;
  logo: React.ReactNode;
  userDisplayName?: string;
  roleSubtitle?: string;
  canViewPassengerData?: boolean;
  canAttend?: boolean;
  canInputPassenger?: boolean;
  isEffectiveAdmin?: boolean;
  isActualAdmin?: boolean;
  adminPreviewMode?: PreviewRoleMode;
  onChangePreviewMode?: (mode: PreviewRoleMode) => void;
  navItems?: DashboardMenuNavItem[];
  onNavigateTab?: (tab: DashboardNavTab) => void;
  onOpenCheckIn?: () => void;
  onOpenAddPassenger?: () => void;
  onOpenNewPosko?: () => void;
  mapPickForPosko?: boolean;
  onToggleMapPickForPosko?: () => void;
  pickedCoords?: {lat: number; lng: number} | null;
  onMapPick?: (coords: {lat: number; lng: number}) => void;
  externalFocusTarget?: MapFocusTarget | null;
  toastMessage?: string | null;
  onDismissToast?: () => void;
  pendingApprovalBanner?: React.ReactNode;
  emptyOperationBanner?: React.ReactNode;
  dutyCategory?: DutyCategory;
  onSwitchToMobileShell?: () => void;
  sfxMuted?: boolean;
  onToggleSfxMute?: () => void;
  broadcasts?: AdminBroadcast[];
  unreadBroadcastIds?: Set<string>;
  onSelectBroadcastHighlight?: (broadcast: AdminBroadcast) => void;
  tomTomIncidents?: TomTomTrafficIncident[];
  onTomTomIncidentsUpdate?: (incidents: TomTomTrafficIncident[]) => void;
  prayerSchedule?: ComputedPrayerSchedule;
  assignedPosko?: Posko | null;
  prayerLocationPref?: string;
  onChangePrayerLocationPref?: (pref: string) => void;
  gpsLoading?: boolean;
  gpsAvailable?: boolean;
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
  userRoles?: CanonicalDutyCategory[];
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
}

function getNavIcon(id: DashboardNavTab) {
  switch (id) {
    case 'overview':
      return <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />;
    case 'manajemen_data':
    case 'nataru':
      return <BarChart3 className="w-3.5 h-3.5 shrink-0" />;
    case 'rekap_pos':
      return <ClipboardList className="w-3.5 h-3.5 shrink-0" />;
    case 'passengers':
      return <Bus className="w-3.5 h-3.5 shrink-0" />;
    case 'recap':
      return <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />;
    case 'struktur':
      return <Network className="w-3.5 h-3.5 shrink-0" />;
    case 'manajemen_posko':
    case 'posko':
      return <Building2 className="w-3.5 h-3.5 shrink-0" />;
    case 'users':
      return <UserCog className="w-3.5 h-3.5 shrink-0" />;
    case 'profile':
      return <UserCheck className="w-3.5 h-3.5 shrink-0" />;
  }
}

export function PublicMapDashboard({
  isAuthenticated = false,
  operations,
  selectedOperationId,
  onSelectOperation,
  poskos,
  passengerLogs,
  attendances = [],
  assignments = [],
  shiftConfig = null,
  poskoChats = [],
  sessionContacts = [],
  currentUserUid = null,
  userBadge = null,
  activeRoles,
  driveConnected = false,
  onConnectDrive,
  onSendPoskoChat,
  onDeletePoskoChat,
  onBackupChatToDrive,
  backingUpChatId = null,
  bantenTraffic,
  trafficRefreshTrigger,
  onBantenTrafficUpdate,
  onRefreshTraffic,
  onSignIn,
  onSignInRedirect,
  onQuickVerificationLogin,
  onNipLoginSuccess,
  topProfileBanner,
  onSignOut,
  authError,
  onClearAuthError,
  browserNotifPerm,
  onRequestBrowserNotif,
  quotaBanner,
  logo,
  userDisplayName,
  roleSubtitle,
  canViewPassengerData = true,
  canAttend = false,
  canInputPassenger = false,
  isEffectiveAdmin = false,
  isActualAdmin = false,
  adminPreviewMode = 'auto',
  onChangePreviewMode,
  navItems = [],
  onNavigateTab,
  onOpenCheckIn,
  onOpenAddPassenger,
  onOpenNewPosko,
  mapPickForPosko = false,
  onToggleMapPickForPosko,
  pickedCoords = null,
  onMapPick,
  externalFocusTarget = null,
  toastMessage,
  onDismissToast,
  pendingApprovalBanner,
  emptyOperationBanner,
  dutyCategory,
  onSwitchToMobileShell,
  sfxMuted = false,
  onToggleSfxMute,
  broadcasts = [],
  unreadBroadcastIds,
  onSelectBroadcastHighlight,
  tomTomIncidents: externalTomTomIncidents,
  onTomTomIncidentsUpdate,
  prayerSchedule: externalPrayerSchedule,
  assignedPosko = null,
  prayerLocationPref = 'auto',
  onChangePrayerLocationPref,
  gpsLoading = false,
  gpsAvailable = false,
  onRequestGpsLocation,
  prayerNotifEnabled = true,
  onTogglePrayerNotif,
  onTestPrayerAlert,
  activePrayerBanner = null,
  onDismissPrayerBanner,
  orgOfficials = [],
  userRoles = [],
  activeRoleFilter = 'ALL',
  onChangeActiveRoleFilter,
  railwayPointOverrides,
  onMovePoskoCoords,
  onMoveRailwayPointCoords,
  onResetRailwayPointCoords,
  asdpScheduleOverrides,
  onSaveAsdpScheduleOverride,
  onResetAsdpScheduleOverride,
}: PublicMapDashboardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [officerLoginModalOpen, setOfficerLoginModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'nip_login' | 'nip_register' | 'google'>('nip_login');
  const [prefillLoginNip, setPrefillLoginNip] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickUsername, setQuickUsername] = useState('');
  const [quickPassword, setQuickPassword] = useState('');
  const [quickLoading, setQuickLoading] = useState(false);
  const [quickError, setQuickError] = useState<string | null>(null);
  const [orgModalOpen, setOrgModalOpen] = useState(false);
  const [chatBoxOpen, setChatBoxOpen] = useState(false);
  const [rightSidebarOpen, setRightSidebarOpen] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('poskolalin_right_sidebar_open');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  useEffect(() => {
    try {
      window.localStorage.setItem('poskolalin_right_sidebar_open', String(rightSidebarOpen));
    } catch {
      // ignore storage errors
    }
  }, [rightSidebarOpen]);
  const [prayerOpenNonce, setPrayerOpenNonce] = useState(0);
  const [internalIncidents, setInternalIncidents] = useState<TomTomTrafficIncident[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedPoskoId, setSelectedPoskoId] = useState<string>('ALL');
  const [showPosGroup, setShowPosGroup] = useState(true);
  const [showHubGroup, setShowHubGroup] = useState(true);
  const [adminDragMode, setAdminDragMode] = useState(false);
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
  const [mapEngine, setMapEngine] = useState<MapEngineOption>(() => getStoredMapEngine());
  const handleSelectMapEngine = (next: MapEngineOption) => {
    setMapEngine(next);
    saveStoredMapEngine(next);
  };
  const handleIncidentsUpdate = useCallback(
    (incs: TomTomTrafficIncident[]) => {
      setInternalIncidents(incs);
      onTomTomIncidentsUpdate?.(incs);
    },
    [onTomTomIncidentsUpdate]
  );
  useEffect(() => {
    if (!isEffectiveAdmin) setAdminDragMode(false);
  }, [isEffectiveAdmin]);
  const [trafficLayerEnabled, setTrafficLayerEnabled] = useState(true);
  const [railwayLayerEnabled, setRailwayLayerEnabled] = useState(true);
  const [freightLayerEnabled, setFreightLayerEnabled] = useState<boolean>(() => {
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
      window.localStorage.setItem('poskolalin_freight_layer_enabled', String(freightLayerEnabled));
    } catch {
      // ignore storage errors
    }
  }, [freightLayerEnabled]);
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
  const [asdpLayerEnabled, setAsdpLayerEnabled] = useState(true);
  const [alkiLayerEnabled, setAlkiLayerEnabled] = useState(true);
  const [tuksLayerEnabled, setTuksLayerEnabled] = useState(true);
  const [tpiLayerEnabled, setTpiLayerEnabled] = useState(false);
  const [vesselFilter, setVesselFilter] = useState<VesselLayerFilter>('ALL');
  const [flightLayerEnabled, setFlightLayerEnabled] = useState(true);
  const [refAirfieldsLayerEnabled, setRefAirfieldsLayerEnabled] = useState(true);
  const [weatherLayerEnabled, setWeatherLayerEnabled] = useState(true);
  const [tsunamiLayerEnabled, setTsunamiLayerEnabled] = useState(true);
  const [fireLayerEnabled, setFireLayerEnabled] = useState(true);
  const safeOperations = useMemo(
    () => (isAuthenticated ? operations : []),
    [isAuthenticated, operations]
  );
  const safePoskos = useMemo(
    () =>
      isAuthenticated
        ? poskos
        : poskos.filter((p) => isPassengerLocationType(p.type)),
    [isAuthenticated, poskos]
  );
  const safePassengerLogs = useMemo(
    () => (isAuthenticated ? passengerLogs : []),
    [isAuthenticated, passengerLogs]
  );
  const safeAttendances = useMemo(
    () => (isAuthenticated ? attendances : []),
    [isAuthenticated, attendances]
  );
  const safeAssignments = useMemo(
    () => (isAuthenticated ? assignments : []),
    [isAuthenticated, assignments]
  );
  const safePoskoChats = useMemo(
    () => (isAuthenticated ? poskoChats : []),
    [isAuthenticated, poskoChats]
  );
  const safeSessionContacts = useMemo(
    () => (isAuthenticated ? sessionContacts : []),
    [isAuthenticated, sessionContacts]
  );
  const safeBroadcasts = useMemo(
    () => (isAuthenticated ? broadcasts : []),
    [isAuthenticated, broadcasts]
  );
  const safeOrgOfficials = useMemo(
    () => (isAuthenticated ? orgOfficials : []),
    [isAuthenticated, orgOfficials]
  );
  const safeIsEffectiveAdmin = Boolean(isAuthenticated && isEffectiveAdmin);
  const safeAdminDragMode = Boolean(safeIsEffectiveAdmin && adminDragMode);
  const safeMapPickForPosko = Boolean(safeIsEffectiveAdmin && mapPickForPosko);
  const safeCanViewPassengerData = Boolean(isAuthenticated && canViewPassengerData);
  const safeCanAttend = Boolean(isAuthenticated && canAttend);
  const safeCanInputPassenger = Boolean(isAuthenticated && canInputPassenger);
  const effectiveFreightSimEnabled = Boolean(isAuthenticated && freightSimEnabled);

  const {syncStatus, refreshOfficialSchedules, ...railwaySnapshot} = useBantenRailway({
    enabled: railwayLayerEnabled,
    intervalMs: 8000,
    pointOverrides: railwayPointOverrides,
    freightLayerEnabled,
    freightSimEnabled: effectiveFreightSimEnabled,
    freightSimScenario,
    poskoChats: safePoskoChats,
    poskos: safePoskos,
  });
  const {asdpSnapshot, asdpSyncLoading, refreshAsdp} = useBantenAsdpController({
    enabled: asdpLayerEnabled,
    intervalMs: 8000,
    scheduleOverrides: asdpScheduleOverrides,
  });
  const {flightSnapshot, flightSyncLoading, refreshFlights} = useBantenFlights({
    enabled: flightLayerEnabled,
    intervalMs: 8000,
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
  const {weatherSnapshot, weatherLoading, refreshWeather} = useBantenWeather(true);
  const {
    tsunamiSnapshot,
    tsunamiLoading,
    tsunamiSimulationActive,
    setTsunamiSimulationActive,
    refreshTsunami,
  } = useBantenTsunami(true);
  const {
    fireSnapshot,
    fireLoading,
    fireSimulationActive,
    setFireSimulationActive,
    refreshFire,
  } = useBantenFire(true);
  useEffect(() => {
    if (!isAuthenticated) {
      setTsunamiSimulationActive(false);
      setFireSimulationActive(false);
      setOrgModalOpen(false);
      setChatBoxOpen(false);
      setInputGuideOpen(false);
      setAdminDragMode(false);
      if (selectedCategory === 'POS_PAM' || selectedCategory === 'POS PJL') {
        setSelectedCategory('ALL');
      }
    } else {
      setOfficerLoginModalOpen(false);
    }
  }, [
    isAuthenticated,
    selectedCategory,
    setTsunamiSimulationActive,
    setFireSimulationActive,
  ]);
  const [dismissedWeatherAlertIds, setDismissedWeatherAlertIds] = useState<Set<string>>(
    () => new Set()
  );
  const [dismissedDisasterKeys, setDismissedDisasterKeys] = useState<Set<string>>(
    () => new Set()
  );
  const seenPjlAlertIdsRef = React.useRef<Set<string>>(new Set());
  const pjlInitRef = React.useRef(false);
  const seenFreightReportIdsRef = React.useRef<Set<string>>(new Set());
  const freightReportsInitRef = React.useRef(false);
  const seenAsdpStatusRef = React.useRef<Map<string, AsdpVesselStatus>>(new Map());
  const asdpInitRef = React.useRef(false);
  const prevCgkLoadRef = React.useRef<'NORMAL' | 'PADAT' | 'TINGGI' | null>(null);
  const seenFlightPhaseRef = React.useRef<Map<string, FlightPhase>>(new Map());
  const flightPhaseInitRef = React.useRef(false);
  const seenWeatherAlertIdsRef = React.useRef<Set<string>>(new Set());
  const weatherAlertsInitRef = React.useRef(false);
  const seenTsunamiKeysRef = React.useRef<Set<string>>(new Set());
  const tsunamiInitRef = React.useRef(false);
  const seenFireReportIdsRef = React.useRef<Set<string>>(new Set());
  const fireReportsInitRef = React.useRef(false);
  const seenHotspotIdsRef = React.useRef<Set<string>>(new Set());
  const hotspotsInitRef = React.useRef(false);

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
      railwayLayerEnabled &&
      (!newAlert.isFreight || freightLayerEnabled)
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
  }, [railwaySnapshot.activeAlerts, sfxMuted, railwayLayerEnabled, freightLayerEnabled]);

  useEffect(() => {
    const reports = railwaySnapshot.freightFieldReports ?? [];
    const nextIds = new Set(reports.map((r) => r.id));
    if (!freightReportsInitRef.current) {
      freightReportsInitRef.current = true;
      seenFreightReportIdsRef.current = nextIds;
      return;
    }
    const newest = reports.find((r) => !seenFreightReportIdsRef.current.has(r.id));
    seenFreightReportIdsRef.current = nextIds;
    if (newest && railwayLayerEnabled && freightLayerEnabled) {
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
  }, [railwaySnapshot.freightFieldReports, sfxMuted, railwayLayerEnabled, freightLayerEnabled]);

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
    if (transitionedVessel && asdpLayerEnabled) {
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
  }, [asdpSnapshot, sfxMuted, asdpLayerEnabled]);

  useEffect(() => {
    const alerts = weatherSnapshot?.alerts;
    if (!alerts) return;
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
  }, [weatherSnapshot, sfxMuted]);

  useEffect(() => {
    const level = flightSnapshot?.cgkSummary.terminalLoadLevel;
    if (!level) return;
    if (prevCgkLoadRef.current === null) {
      prevCgkLoadRef.current = level;
      return;
    }
    const escalatedToHigh = prevCgkLoadRef.current !== 'TINGGI' && level === 'TINGGI';
    prevCgkLoadRef.current = level;
    if (escalatedToHigh && flightLayerEnabled) {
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
  }, [flightSnapshot, sfxMuted, flightLayerEnabled]);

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

    if (triggeredKind && flightLayerEnabled && !sfxMuted) {
      if (triggeredKind === 'takeoff') {
        playFlightTakeoffSfx({aircraftCategory: triggeredCategory});
      } else {
        playFlightLandingSfx({aircraftCategory: triggeredCategory});
      }
    }
  }, [flightSnapshot, sfxMuted, flightLayerEnabled]);

  const [tomTomLocked, setTomTomLocked] = useState<'quota' | 'invalid_key' | null>(() =>
    getTomTomLockReason()
  );
  const tomTomKeyPresent = Boolean(getTomTomApiKey());
  const [focusTarget, setFocusTarget] = useState<MapFocusTarget | null>(externalFocusTarget);
  const [scheduleClockNow, setScheduleClockNow] = useState<Date>(() => new Date());
  const clockText = useMemo(
    () =>
      scheduleClockNow.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    [scheduleClockNow]
  );

  useEffect(() => {
    const onQuotaEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{reason?: 'quota' | 'invalid_key'}>).detail;
      const reason = detail?.reason || getTomTomLockReason() || 'quota';
      setTomTomLocked(reason);
      if (hasGoogleMapsApiKey()) {
        setMapEngine('google');
        saveStoredMapEngine('google');
      }
    };
    window.addEventListener('tomtom-quota-exceeded', onQuotaEvent);
    return () => window.removeEventListener('tomtom-quota-exceeded', onQuotaEvent);
  }, []);

  useEffect(() => {
    if (externalFocusTarget) {
      setFocusTarget(externalFocusTarget);
    }
  }, [externalFocusTarget]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setScheduleClockNow(new Date());
    }, 15000);
    return () => window.clearInterval(id);
  }, []);

  const activeOperation = useMemo(
    () =>
      (selectedOperationId
        ? safeOperations.find((o) => o.id === selectedOperationId)
        : undefined) ||
      safeOperations.find((o) => o.status === 'active') ||
      null,
    [safeOperations, selectedOperationId]
  );

  const operationScopedPoskos = useMemo(() => {
    if (!activeOperation) return [];
    return safePoskos.filter((p) => p.operationId === activeOperation.id);
  }, [safePoskos, activeOperation]);

  const activePoskos = useMemo(
    () =>
      filterPoskosActiveForSptSchedule({
        poskos: operationScopedPoskos,
        operation: activeOperation,
        operations: safeOperations,
        assignments: safeAssignments,
        shiftConfig: isAuthenticated ? shiftConfig : null,
        now: scheduleClockNow,
      }),
    [
      operationScopedPoskos,
      activeOperation,
      safeOperations,
      safeAssignments,
      isAuthenticated,
      shiftConfig,
      scheduleClockNow,
    ]
  );

  const activeLogs = useMemo(() => {
    if (!activeOperation) return [];
    return safePassengerLogs.filter((l) => l.operationId === activeOperation.id);
  }, [safePassengerLogs, activeOperation]);

  useEffect(() => {
    if (
      selectedPoskoId !== 'ALL' &&
      !selectedPoskoId.startsWith('port:') &&
      !activePoskos.some((p) => p.id === selectedPoskoId)
    ) {
      setSelectedPoskoId('ALL');
    }
  }, [activePoskos, selectedPoskoId]);

  const selectedPortFilterId = useMemo(
    () => (selectedPoskoId.startsWith('port:') ? selectedPoskoId.slice(5) : null),
    [selectedPoskoId]
  );

  const pelabuhanPoskoCount = useMemo(
    () => activePoskos.filter((p) => p.type === 'Pelabuhan').length,
    [activePoskos]
  );

  const dropdownPoskos = useMemo(() => {
    return activePoskos.filter((p) => {
      const isHub = isPassengerLocationType(p.type);
      if (selectedCategory === 'POS_PAM' && isHub) return false;
      if (selectedCategory === 'POS PJL' && !isPosPjlType(p.type)) return false;
      if (
        selectedCategory !== 'ALL' &&
        selectedCategory !== 'POS_PAM' &&
        selectedCategory !== 'POS PJL' &&
        p.type !== selectedCategory
      ) {
        return false;
      }
      return true;
    });
  }, [activePoskos, selectedCategory]);

  const filteredPoskos = useMemo(() => {
    return activePoskos.filter((p) => {
      const isHub = isPassengerLocationType(p.type);
      if (isHub && !showHubGroup) return false;
      if (!isHub && !showPosGroup) return false;
      if (selectedCategory === 'POS_PAM' && isHub) return false;
      if (selectedCategory === 'POS PJL' && !isPosPjlType(p.type)) return false;
      if (
        selectedCategory !== 'ALL' &&
        selectedCategory !== 'POS_PAM' &&
        selectedCategory !== 'POS PJL' &&
        p.type !== selectedCategory
      ) {
        return false;
      }
      if (selectedPoskoId !== 'ALL' && p.id !== selectedPoskoId) return false;
      return true;
    });
  }, [activePoskos, showHubGroup, showPosGroup, selectedCategory, selectedPoskoId]);

  const opRecap = useMemo(
    () =>
      computeOperationalRecap({
        poskos: activePoskos,
        attendances: safeAttendances,
        passengerLogs: activeLogs,
      }),
    [activePoskos, safeAttendances, activeLogs]
  );

  const posPamPoints = opRecap.posPamPoints;
  const posPjlPoints = opRecap.posPjlPoints;
  const dataHubPoints = opRecap.dataHubPoints;
  const totalPassengers = opRecap.passengerTotal;
  const totalArrivals = opRecap.passengerArrivals;
  const totalDepartures = opRecap.passengerDepartures;
  const reportedHubCount = opRecap.reportedHubCount;
  const presentPoskoCount = opRecap.presentPoskoCount;

  const resolvedIncidents = externalTomTomIncidents ?? internalIncidents;
  const lalinRecap = useMemo(
    () =>
      computeLalinStatusRecap({
        corridors: bantenTraffic.corridors,
        poskoChats: safePoskoChats,
        tomTomIncidents: resolvedIncidents,
        loading: bantenTraffic.loading,
      }),
    [bantenTraffic.corridors, bantenTraffic.loading, safePoskoChats, resolvedIncidents]
  );
  const filteredVesselCount = useMemo(
    () => getFilteredSeaVesselCount(asdpSnapshot, vesselFilter),
    [asdpSnapshot, vesselFilter]
  );
  const weatherPointCount = useMemo(
    () => getWeatherPointCount(weatherSnapshot),
    [weatherSnapshot]
  );
  const safeOfficerFireReports = useMemo(
    () =>
      isAuthenticated ? extractOfficerFireReports(safePoskoChats, activePoskos) : [],
    [isAuthenticated, safePoskoChats, activePoskos]
  );
  const hasTsunamiAlert =
    tsunamiSnapshot?.warningLevel === 'AWAS' ||
    tsunamiSnapshot?.warningLevel === 'SIAGA' ||
    tsunamiSnapshot?.warningLevel === 'WASPADA';
  const fireIncidentCount =
    safeOfficerFireReports.length + (fireSnapshot?.hotspots.length ?? 0);
  const canReportFire = Boolean(isAuthenticated && onSendPoskoChat);
  const canReportFreight = Boolean(isAuthenticated && onSendPoskoChat);
  const freightTrainCount = useMemo(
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

  // Reactive BMKG InaTEWS Tsunami & Strong Earthquake Emergency Alert Watcher
  useEffect(() => {
    if (!tsunamiSnapshot) return;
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
  }, [tsunamiSnapshot, tsunamiSimulationActive, sfxMuted]);

  // Reactive Geotagged Officer Fire Report & Satellite Hotspot Watcher
  useEffect(() => {
    const nextIds = new Set(safeOfficerFireReports.map((r) => r.id));
    if (!fireReportsInitRef.current) {
      fireReportsInitRef.current = true;
      seenFireReportIdsRef.current = nextIds;
      return;
    }
    const newest = safeOfficerFireReports.find((r) => !seenFireReportIdsRef.current.has(r.id));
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
  }, [safeOfficerFireReports, sfxMuted]);

  useEffect(() => {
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
  }, [fireSnapshot, sfxMuted]);

  const fallbackPrayerSchedule = useMemo(
    () =>
      externalPrayerSchedule ??
      computePrayerScheduleForLocation(DEFAULT_BANTEN_PRAYER_LOCATION, new Date()),
    [externalPrayerSchedule]
  );

  const visibleMenuNav = navItems.filter((n) => n.visible);
  const showSfxToggle =
    isAuthenticated &&
    Boolean(onToggleSfxMute) &&
    !isBkoDutyCategory(dutyCategory) &&
    adminPreviewMode !== 'petugas_bko' &&
    adminPreviewMode !== 'petugas_luar';

  return (
    <div className="relative min-h-screen lg:h-screen lg:overflow-hidden flex flex-col bg-[#EAF2F8] dark:bg-[#0E0D0C] text-slate-900 dark:text-stone-100 overflow-x-hidden">
      {/* FULL-SCREEN BASE LAYER: Pilihan 1 (Leaflet OSM + TomTom) atau Pilihan 2 (Google Maps + Traffic) */}
      <div className="fixed inset-0 z-0">
        {mapEngine === 'google' ? (
          <>
            <BantenTrafficHeadlessMonitor
              refreshNonce={trafficRefreshTrigger}
              preferOsrmOnly
              onSnapshot={onBantenTrafficUpdate}
              onIncidents={handleIncidentsUpdate}
            />
            <Suspense fallback={null}>
              <PoskoGoogleMap
                fullBleed
                poskos={filteredPoskos}
                attendances={safeAttendances}
                assignments={safeAssignments}
                activeOperation={activeOperation}
                shiftConfig={isAuthenticated ? shiftConfig : null}
                poskoChats={safePoskoChats}
                isAuthenticated={isAuthenticated}
                currentUserUid={isAuthenticated ? currentUserUid : null}
                userBadge={isAuthenticated ? userBadge : null}
                isAdmin={safeIsEffectiveAdmin}
                effectiveDutyCategory={isAuthenticated ? dutyCategory : undefined}
                onSendPoskoChat={isAuthenticated ? onSendPoskoChat : undefined}
                onDeletePoskoChat={isAuthenticated ? onDeletePoskoChat : undefined}
                onBackupChatToDrive={isAuthenticated ? onBackupChatToDrive : undefined}
                backingUpChatId={isAuthenticated ? backingUpChatId : null}
                focusTarget={focusTarget}
                pickModeLabel={
                  safeMapPickForPosko
                    ? 'Klik di mana saja pada peta untuk menempatkan titik Pos Pam / Simpul baru'
                    : null
                }
                pickedCoords={safeMapPickForPosko ? pickedCoords : null}
                onMapPick={safeMapPickForPosko ? onMapPick : undefined}
                trafficLayerEnabled={trafficLayerEnabled}
                onTrafficLayerChange={setTrafficLayerEnabled}
                railwaySnapshot={railwaySnapshot}
                railwayLayerEnabled={railwayLayerEnabled}
                freightLayerEnabled={freightLayerEnabled}
                onOpenQuickFreightReport={canReportFreight ? openQuickFreightReport : undefined}
                asdpSnapshot={asdpSnapshot}
                asdpLayerEnabled={asdpLayerEnabled}
                alkiLayerEnabled={alkiLayerEnabled}
                vesselFilter={vesselFilter}
                tuksLayerEnabled={tuksLayerEnabled}
                tpiLayerEnabled={tpiLayerEnabled}
                selectedPortId={selectedPortFilterId}
                onOpenAsdpSchedule={() => setAsdpScheduleModalOpen(true)}
                weatherSnapshot={weatherSnapshot}
                weatherLayerEnabled={weatherLayerEnabled}
                onOpenWeatherModal={() => setWeatherModalOpen(true)}
                flightSnapshot={flightSnapshot}
                flightLayerEnabled={flightLayerEnabled}
                refAirfieldsLayerEnabled={refAirfieldsLayerEnabled}
                onOpenFlightSchedule={() => setFlightScheduleModalOpen(true)}
                tsunamiSnapshot={tsunamiSnapshot}
                tsunamiLayerEnabled={tsunamiLayerEnabled}
                onOpenTsunamiModal={() => setTsunamiModalOpen(true)}
                fireSnapshot={fireSnapshot}
                fireLayerEnabled={fireLayerEnabled}
                onOpenFireModal={() => setFireModalOpen(true)}
                onOpenQuickFireReport={canReportFire ? openQuickFireReport : undefined}
                adminDragMode={safeAdminDragMode}
                onMovePoskoCoords={safeIsEffectiveAdmin ? onMovePoskoCoords : undefined}
                onMoveRailwayPointCoords={safeIsEffectiveAdmin ? onMoveRailwayPointCoords : undefined}
                onResetRailwayPointCoords={safeIsEffectiveAdmin ? onResetRailwayPointCoords : undefined}
                onFallbackToOsm={() => handleSelectMapEngine('osm')}
                zoomControlClassName={
                  isAuthenticated && chatBoxOpen
                    ? 'hidden lg:flex absolute lg:top-[78px] lg:left-[404px] z-20 flex-col gap-1.5'
                    : 'flex absolute top-[172px] sm:top-[128px] lg:top-[124px] left-3 z-20 flex-col gap-1.5'
                }
              />
            </Suspense>
          </>
        ) : (
          <PoskoMap
            fullBleed
            poskos={filteredPoskos}
            attendances={safeAttendances}
            assignments={safeAssignments}
            activeOperation={activeOperation}
            shiftConfig={isAuthenticated ? shiftConfig : null}
            poskoChats={safePoskoChats}
            isAuthenticated={isAuthenticated}
            currentUserUid={isAuthenticated ? currentUserUid : null}
            userBadge={isAuthenticated ? userBadge : null}
            isAdmin={safeIsEffectiveAdmin}
            effectiveDutyCategory={isAuthenticated ? dutyCategory : undefined}
            onSendPoskoChat={isAuthenticated ? onSendPoskoChat : undefined}
            onDeletePoskoChat={isAuthenticated ? onDeletePoskoChat : undefined}
            onBackupChatToDrive={isAuthenticated ? onBackupChatToDrive : undefined}
            backingUpChatId={isAuthenticated ? backingUpChatId : null}
            focusTarget={focusTarget}
            pickModeLabel={
              safeMapPickForPosko
                ? 'Klik di mana saja pada peta untuk menempatkan titik Pos Pam / Simpul baru'
                : null
            }
            pickedCoords={safeMapPickForPosko ? pickedCoords : null}
            onMapPick={safeMapPickForPosko ? onMapPick : undefined}
            trafficRefreshTrigger={trafficRefreshTrigger}
            onBantenTrafficUpdate={onBantenTrafficUpdate}
            onTomTomIncidentsUpdate={handleIncidentsUpdate}
            trafficLayerEnabled={trafficLayerEnabled}
            onTrafficLayerChange={setTrafficLayerEnabled}
            railwaySnapshot={railwaySnapshot}
            railwayLayerEnabled={railwayLayerEnabled}
            freightLayerEnabled={freightLayerEnabled}
            onOpenQuickFreightReport={canReportFreight ? openQuickFreightReport : undefined}
            asdpSnapshot={asdpSnapshot}
            asdpLayerEnabled={asdpLayerEnabled}
            alkiLayerEnabled={alkiLayerEnabled}
            vesselFilter={vesselFilter}
            tuksLayerEnabled={tuksLayerEnabled}
            tpiLayerEnabled={tpiLayerEnabled}
            selectedPortId={selectedPortFilterId}
            onOpenAsdpSchedule={() => setAsdpScheduleModalOpen(true)}
            weatherSnapshot={weatherSnapshot}
            weatherLayerEnabled={weatherLayerEnabled}
            onOpenWeatherModal={() => setWeatherModalOpen(true)}
            flightSnapshot={flightSnapshot}
            flightLayerEnabled={flightLayerEnabled}
            refAirfieldsLayerEnabled={refAirfieldsLayerEnabled}
            onOpenFlightSchedule={() => setFlightScheduleModalOpen(true)}
            tsunamiSnapshot={tsunamiSnapshot}
            tsunamiLayerEnabled={tsunamiLayerEnabled}
            onOpenTsunamiModal={() => setTsunamiModalOpen(true)}
            fireSnapshot={fireSnapshot}
            fireLayerEnabled={fireLayerEnabled}
            onOpenFireModal={() => setFireModalOpen(true)}
            onOpenQuickFireReport={canReportFire ? openQuickFireReport : undefined}
            adminDragMode={safeAdminDragMode}
            onMovePoskoCoords={safeIsEffectiveAdmin ? onMovePoskoCoords : undefined}
            onMoveRailwayPointCoords={safeIsEffectiveAdmin ? onMoveRailwayPointCoords : undefined}
            onResetRailwayPointCoords={safeIsEffectiveAdmin ? onResetRailwayPointCoords : undefined}
            zoomControlClassName={
              isAuthenticated && chatBoxOpen
                ? 'hidden lg:flex absolute lg:top-[78px] lg:left-[404px] z-20 flex-col gap-1.5'
                : 'flex absolute top-[172px] sm:top-[128px] lg:top-[124px] left-3 z-20 flex-col gap-1.5'
            }
          />
        )}
      </div>

      {/* FOREGROUND TRANSLUCENT OVERLAY STAGE (Pointer-events pass through open map areas) */}
      <div className="relative z-10 flex-1 min-h-0 flex flex-col pointer-events-none">
        {quotaBanner && <div className="pointer-events-auto">{quotaBanner}</div>}
        {topProfileBanner && <div className="pointer-events-auto">{topProfileBanner}</div>}

        {/* Running Text Highlight: Notif Kereta, Kapal ASDP, Lalu Lintas, & Jadwal Sholat */}
        <RunningHighlightTicker
          poskos={activePoskos}
          poskoChats={safePoskoChats}
          bantenTraffic={bantenTraffic}
          tomTomIncidents={resolvedIncidents}
          broadcasts={safeBroadcasts}
          unreadBroadcastIds={isAuthenticated ? unreadBroadcastIds : undefined}
          prayerSchedule={fallbackPrayerSchedule}
          activePrayerBanner={activePrayerBanner}
          railwaySnapshot={railwaySnapshot}
          railwayLayerEnabled={railwayLayerEnabled}
          freightLayerEnabled={freightLayerEnabled}
          asdpSnapshot={asdpSnapshot}
          asdpLayerEnabled={asdpLayerEnabled}
          vesselFilter={vesselFilter}
          flightSnapshot={flightSnapshot}
          flightLayerEnabled={flightLayerEnabled}
          tsunamiSnapshot={tsunamiSnapshot}
          tsunamiLayerEnabled={tsunamiLayerEnabled}
          fireSnapshot={fireSnapshot}
          fireLayerEnabled={fireLayerEnabled}
          onOpenTsunamiModal={() => setTsunamiModalOpen(true)}
          onOpenFireModal={() => setFireModalOpen(true)}
          onDismissPrayerBanner={onDismissPrayerBanner}
          onFocusMap={(target) =>
            setFocusTarget({
              ...target,
              focusNonce: target.focusNonce ?? Date.now(),
            })
          }
          onOpenPrayerSchedule={() => setPrayerOpenNonce((n) => n + 1)}
          onSelectBroadcast={onSelectBroadcastHighlight}
        />

        {/* Optional compact Toast / Radio / Banners */}
        {toastMessage && (
          <div className="pointer-events-auto bg-slate-900/85 backdrop-blur-md text-white px-4 py-1.5 text-xs flex items-center justify-between gap-3 z-40 shrink-0">
            <span className="truncate">{toastMessage}</span>
            {onDismissToast && (
              <button
                type="button"
                onClick={onDismissToast}
                aria-label="Tutup notifikasi"
                className="text-slate-300 hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
        <div className="pointer-events-auto">
          <BantenRadioMiniStrip />
          {isAuthenticated && pendingApprovalBanner}
          {isAuthenticated && emptyOperationBanner}
        </div>

        {/* Sleek Single-Row Translucent Top Bar (NO floating box below Menu) */}
        <header data-map-obstruction="top" className="px-2.5 pt-1.5 shrink-0 relative z-30 lg:pointer-events-none">
          <div className="pointer-events-auto bg-white/58 dark:bg-stone-950/58 backdrop-blur-md border border-white/60 dark:border-stone-700/60 rounded-2xl shadow-lg px-2 py-1 flex flex-nowrap items-center justify-between gap-1.5">
          {/* Left: Menu Trigger (disguised as Rambu Hati-hati in public mode) + Brand + Filter Controls */}
          <div className="flex flex-nowrap items-center gap-1 min-w-0">
            <div className="relative shrink-0">
              {!isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setQuickError(null);
                    setQuickOpen(false);
                    setOfficerLoginModalOpen(true);
                  }}
                  aria-label="Akses Petugas"
                  title="Akses Petugas"
                  className="h-8 w-9 rounded-xl inline-flex items-center justify-center hover:brightness-95 active:scale-95 transition-all shrink-0 cursor-pointer focus:outline-none"
                >
                  <svg viewBox="0 0 36 32" className="w-8 h-7 drop-shadow-xs" aria-hidden="true">
                    <path
                      d="M16.1 2.2a2.2 2.2 0 0 1 3.8 0l13.7 24.4A2.2 2.2 0 0 1 31.7 30H4.3a2.2 2.2 0 0 1-1.9-3.4L16.1 2.2Z"
                      fill="#FACC15"
                      stroke="#1C1917"
                      strokeWidth="2.6"
                      strokeLinejoin="round"
                    />
                    <rect x="16.2" y="10" width="3.6" height="10.2" rx="1.8" fill="#1C1917" />
                    <circle cx="18" cy="24.2" r="2.1" fill="#1C1917" />
                  </svg>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  aria-expanded={menuOpen}
                  className="h-8 px-2.5 rounded-full bg-[#EA580C] hover:bg-[#C2410C] text-white font-bold text-[11px] inline-flex items-center gap-1 shadow-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <Menu className="w-3.5 h-3.5" />
                  <span>Menu</span>
                </button>
              )}

              {isAuthenticated && menuOpen && (
                <div className="absolute left-0 top-11 w-[320px] max-w-[calc(100vw-1.5rem)] max-h-[82vh] overflow-y-auto bg-white/88 dark:bg-stone-950/88 backdrop-blur-xl border border-white/70 dark:border-stone-700/70 rounded-2xl shadow-2xl p-3.5 space-y-3 z-50">
                  <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-100 dark:border-stone-800">
                    <div className="min-w-0">
                      <div className="bg-white rounded-xl px-2 py-1 inline-block border border-slate-200">
                        {logo}
                      </div>
                      <div className="text-[11px] font-medium text-slate-500 dark:text-stone-400 mt-1 truncate">
                        {isAuthenticated && activeOperation
                          ? activeOperation.name
                          : 'Informasi Lalu Lintas Provinsi Banten'}
                      </div>
                      {isAuthenticated && userDisplayName && (
                        <div className="text-xs font-bold text-slate-900 dark:text-stone-100 truncate mt-0.5">
                          {userDisplayName} · {roleSubtitle}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setMenuOpen(false)}
                      aria-label="Tutup menu"
                      className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {authError && (
                    <AuthErrorBanner
                      error={authError}
                      onTryRedirect={onSignInRedirect}
                      onClear={onClearAuthError}
                    />
                  )}

                  {!isAuthenticated ? null : (
                    <div className="space-y-2.5">
                      {/* Quick Operational Actions inside Menu */}
                      <div className="grid grid-cols-2 gap-1.5">
                        {canAttend && onOpenCheckIn && (
                          <button
                            type="button"
                            onClick={() => {
                              setMenuOpen(false);
                              onOpenCheckIn();
                            }}
                            className="py-1.5 px-2.5 bg-[#EA580C] hover:bg-[#C2410C] text-white text-[11px] font-bold rounded-xl inline-flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Camera className="w-3.5 h-3.5" />
                            {isMobileUnrestrictedRole(dutyCategory)
                              ? 'Absen Mobile'
                              : 'Absen Geotag'}
                          </button>
                        )}
                        <SimastenBkdLink
                          variant="menu"
                          onAfterClick={() => setMenuOpen(false)}
                        />
                        {canInputPassenger && onOpenAddPassenger && activeOperation && (
                          <button
                            type="button"
                            onClick={() => {
                              setMenuOpen(false);
                              onOpenAddPassenger();
                            }}
                            className="py-1.5 px-2.5 bg-slate-900 dark:bg-stone-800 hover:bg-slate-800 text-white text-[11px] font-semibold rounded-xl inline-flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5 text-[#FB923C]" />
                            Input Data
                          </button>
                        )}
                        {isEffectiveAdmin && activeOperation && onOpenNewPosko && (
                          <button
                            type="button"
                            onClick={() => {
                              setMenuOpen(false);
                              onOpenNewPosko();
                            }}
                            className="py-1.5 px-2.5 bg-slate-100 dark:bg-stone-800 hover:bg-slate-200 dark:hover:bg-stone-700 text-slate-800 dark:text-stone-100 text-[11px] font-semibold rounded-xl inline-flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5 text-[#EA580C]" />
                            Pos &amp; Simpul
                          </button>
                        )}
                        {isEffectiveAdmin && activeOperation && onToggleMapPickForPosko && (
                          <button
                            type="button"
                            onClick={() => {
                              setMenuOpen(false);
                              onToggleMapPickForPosko();
                            }}
                            className={`py-1.5 px-2.5 text-[11px] font-semibold rounded-xl inline-flex items-center justify-center gap-1 cursor-pointer border ${
                              mapPickForPosko
                                ? 'bg-sky-600 text-white border-sky-700'
                                : 'bg-white dark:bg-stone-800 text-slate-700 dark:text-stone-200 border-slate-200 dark:border-stone-700'
                            }`}
                          >
                            <Crosshair className="w-3.5 h-3.5" />
                            {mapPickForPosko ? 'Batal Pin' : 'Pin di Peta'}
                          </button>
                        )}
                      </div>

                      {operations.length > 0 && onSelectOperation && (
                        <div className="space-y-1">
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-stone-400">
                            Kegiatan Aktif
                          </label>
                          <select
                            value={activeOperation?.id || ''}
                            onChange={(e) => onSelectOperation(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs font-semibold bg-slate-50 dark:bg-stone-800 border border-slate-200 dark:border-stone-700 rounded-lg text-slate-900 dark:text-stone-100"
                          >
                            {operations.map((op) => (
                              <option key={op.id} value={op.id}>
                                {op.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {visibleMenuNav.length > 0 && onNavigateTab && (
                        <div className="space-y-1">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-stone-400">
                            Navigasi Menu
                          </div>
                          <div className="grid grid-cols-1 gap-1">
                            {visibleMenuNav.map((item) => (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => {
                                  onNavigateTab(item.id);
                                  setMenuOpen(false);
                                }}
                                className={`w-full px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                  item.id === 'overview'
                                    ? 'bg-[#EA580C] text-white'
                                    : 'bg-slate-50 dark:bg-stone-800 hover:bg-slate-100 dark:hover:bg-stone-700 text-slate-800 dark:text-stone-100 border border-slate-200/70 dark:border-stone-700'
                                }`}
                              >
                                <span className="inline-flex items-center gap-2 truncate">
                                  {getNavIcon(item.id)}
                                  <span className="truncate">{item.label}</span>
                                </span>
                                {item.badgeCount && item.badgeCount > 0 ? (
                                  <span className="text-[10px] font-mono bg-amber-300 text-slate-900 px-1.5 py-0.5 rounded font-bold">
                                    {item.badgeCount}
                                  </span>
                                ) : null}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {!isEffectiveAdmin && userRoles.length > 1 && onChangeActiveRoleFilter && (
                        <div className="pt-2 border-t border-slate-100 dark:border-stone-800 space-y-1">
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-stone-400">
                            Switch Peran Aktif ({userRoles.length} Tugas)
                          </label>
                          <select
                            aria-label="Switch Peran Aktif Menu"
                            value={activeRoleFilter}
                            onChange={(e) =>
                              onChangeActiveRoleFilter(
                                e.target.value as 'ALL' | CanonicalDutyCategory
                              )
                            }
                            className="w-full px-2.5 py-1.5 text-xs font-semibold bg-slate-50 dark:bg-stone-800 border border-slate-200 dark:border-stone-700 rounded-lg text-slate-900 dark:text-stone-100"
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

                      {isActualAdmin && onChangePreviewMode && (
                        <div className="pt-2 border-t border-slate-100 dark:border-stone-800 space-y-1">
                          <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-stone-400">
                            <Eye className="w-3 h-3" />
                            Pratinjau Peran
                          </label>
                          <select
                            value={adminPreviewMode}
                            onChange={(e) =>
                              onChangePreviewMode(e.target.value as PreviewRoleMode)
                            }
                            className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-stone-800 border border-slate-200 dark:border-stone-700 rounded-lg text-slate-900 dark:text-stone-100"
                          >
                            {ADMIN_PREVIEW_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {onSwitchToMobileShell && (
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            onSwitchToMobileShell();
                          }}
                          className="w-full py-2 px-3 bg-slate-100 dark:bg-stone-800 hover:bg-slate-200 dark:hover:bg-stone-700 text-slate-900 dark:text-stone-100 text-xs font-bold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Camera className="w-3.5 h-3.5 text-[#EA580C]" />
                          <span>Tampilan Mobile Petugas</span>
                        </button>
                      )}

                      {onSignOut && (
                        <button
                          type="button"
                          onClick={onSignOut}
                          className="w-full py-2 px-3 bg-slate-900 hover:bg-slate-800 dark:bg-stone-800 dark:hover:bg-stone-700 text-white text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <LogOut className="w-3.5 h-3.5 text-[#FB923C]" />
                          <span>Keluar Akun</span>
                        </button>
                      )}
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-100 dark:border-stone-800 space-y-2 text-xs">
                    <div className="space-y-1">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-stone-400">
                        Sumber Peta &amp; Info Lalin
                      </div>
                      <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-stone-800 border border-slate-200 dark:border-stone-700">
                        <button
                          type="button"
                          onClick={() => handleSelectMapEngine('osm')}
                          className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                            mapEngine === 'osm'
                              ? 'bg-[#EA580C] text-white shadow-xs'
                              : 'text-slate-600 dark:text-stone-300 hover:text-slate-900'
                          }`}
                        >
                          1. OSM · TomTom
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSelectMapEngine('google')}
                          className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                            mapEngine === 'google'
                              ? 'bg-[#1D4ED8] text-white shadow-xs'
                              : 'text-slate-600 dark:text-stone-300 hover:text-slate-900'
                          }`}
                        >
                          2. Google + Lalin
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={bantenTraffic.loading}
                        onClick={onRefreshTraffic}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 bg-slate-50 dark:bg-stone-800 hover:bg-slate-100 dark:hover:bg-stone-700 border border-slate-200 dark:border-stone-700 rounded-lg font-medium text-slate-800 dark:text-stone-100 cursor-pointer"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 text-[#EA580C] ${
                            bantenTraffic.loading ? 'animate-spin' : ''
                          }`}
                        />
                        <span>Cek Macet Banten</span>
                      </button>
                      {browserNotifPerm === 'default' && (
                        <button
                          type="button"
                          onClick={onRequestBrowserNotif}
                          className="inline-flex items-center gap-1 py-1.5 px-2.5 bg-slate-50 dark:bg-stone-800 hover:bg-slate-100 dark:hover:bg-stone-700 border border-slate-200 dark:border-stone-700 rounded-lg font-medium text-slate-800 dark:text-stone-100 cursor-pointer"
                        >
                          <Bell className="w-3.5 h-3.5 text-[#EA580C]" />
                          <span>Notif</span>
                        </button>
                      )}
                    </div>
                    {isAuthenticated && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          setInputGuideOpen(true);
                        }}
                        className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/70 border border-sky-200 dark:border-sky-800 rounded-xl font-bold text-[#1D4ED8] dark:text-sky-300 cursor-pointer"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Pedoman Input Petugas</span>
                      </button>
                    )}
                    <PWAInstallButton className="w-full" showFallbackHint />
                    {!isAuthenticated && (
                      <div className="pt-2 border-t border-slate-100 dark:border-stone-800/80 flex items-center justify-between gap-2">
                        <span className="text-[10px] text-slate-400 dark:text-stone-500">
                          Layanan Publik (Baca Saja)
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            setQuickError(null);
                            setQuickOpen(false);
                            setOfficerLoginModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-400 hover:text-slate-700 dark:text-stone-500 dark:hover:text-stone-200 transition-colors cursor-pointer"
                        >
                          <ShieldCheck className="w-3 h-3" />
                          <span>Akses Petugas</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Brand Title Lockup */}
            <div className="leading-tight pr-1 shrink-0">
              <div className="text-[9px] font-bold uppercase tracking-wider text-[#EA580C] whitespace-nowrap">
                {isAuthenticated ? 'POSKOLALIN BANTEN' : 'INFO LALIN BANTEN'}
              </div>
              <div className="text-xs font-bold text-slate-900 dark:text-stone-100 whitespace-nowrap flex items-center gap-1.5">
                <span>{isAuthenticated ? 'Dashboard Maps' : 'Peta Lalin Publik'}</span>
                <span className="hidden 2xl:inline text-[10px] font-mono tabular-nums font-medium text-slate-400 dark:text-stone-500">
                  {clockText}
                </span>
              </div>
            </div>

            {/* Quick Tab Link: Penumpang & Tol */}
            {isAuthenticated &&
              onNavigateTab &&
              visibleMenuNav.some((item) => item.id === 'nataru' || item.id === 'manajemen_data') && (
                <button
                  type="button"
                  onClick={() => onNavigateTab('nataru')}
                  className="hidden sm:inline-flex h-8 px-2.5 rounded-full bg-white/55 dark:bg-stone-900/55 hover:bg-white/80 dark:hover:bg-stone-800/80 text-slate-900 dark:text-stone-100 border border-white/65 dark:border-stone-700/60 backdrop-blur-sm items-center gap-1 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <BarChart3 className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-400 shrink-0" />
                  <span>Penumpang</span>
                  <span className="hidden 2xl:inline">&amp; Tol</span>
                </button>
              )}

            {/* Quick Link: Struktur Organisasi Dishub Banten (Kedinasan only) */}
            {isAuthenticated && (
              <button
                type="button"
                onClick={() => {
                  if (
                    onNavigateTab &&
                    visibleMenuNav.some((item) => item.id === 'struktur' || item.id === 'manajemen_posko')
                  ) {
                    onNavigateTab('struktur');
                  } else {
                    setOrgModalOpen(true);
                  }
                }}
                className="hidden md:inline-flex h-8 px-2.5 rounded-full bg-white/55 dark:bg-stone-900/55 hover:bg-white/80 dark:hover:bg-stone-800/80 text-slate-900 dark:text-stone-100 border border-white/65 dark:border-stone-700/60 backdrop-blur-sm items-center gap-1 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <Network className="w-3.5 h-3.5 text-[#C23B26] dark:text-[#FF8A75] shrink-0" />
                <span>Struktur</span>
                <span className="hidden 2xl:inline">Dinas</span>
              </button>
            )}

            {/* Dropdown 1: Jenis Titik */}
            <div className="relative flex items-center min-w-0 max-w-[138px] xl:max-w-[168px]">
              <select
                aria-label="Filter jenis titik peta"
                value={selectedCategory}
                onChange={(e) => {
                  const nextCat = e.target.value;
                  setSelectedCategory(nextCat);
                  setSelectedPoskoId('ALL');
                  if (nextCat === 'Pelabuhan') {
                    setAsdpLayerEnabled(true);
                    setShowHubGroup(true);
                  }
                }}
                className="h-8 w-full appearance-none bg-white/55 dark:bg-stone-900/55 hover:bg-white/80 dark:hover:bg-stone-800/80 border border-white/65 dark:border-stone-700/60 backdrop-blur-sm rounded-full pl-2.5 pr-6 text-[11px] font-semibold text-slate-900 dark:text-stone-100 focus:outline-none truncate cursor-pointer"
              >
                <option value="ALL" className="dark:bg-stone-900">
                  Semua titik ({activePoskos.length + BANTEN_PRIMARY_PORTS.length})
                </option>
                {isAuthenticated && (
                  <>
                    <option value="POS_PAM" className="dark:bg-stone-900">
                      Pos Pam / Yan / PJL ({posPamPoints.length})
                    </option>
                    <option value="POS PJL" className="dark:bg-stone-900">
                      POS PJL ({posPjlPoints.length})
                    </option>
                  </>
                )}
                <option value="Terminal" className="dark:bg-stone-900">
                  Terminal
                </option>
                <option value="Bandara" className="dark:bg-stone-900">
                  Bandara
                </option>
                <option value="Pelabuhan" className="dark:bg-stone-900">
                  Pelabuhan ({pelabuhanPoskoCount + BANTEN_PRIMARY_PORTS.length})
                </option>
                <option value="Toll" className="dark:bg-stone-900">
                  Toll
                </option>
                <option value="Stasiun" className="dark:bg-stone-900">
                  Stasiun
                </option>
              </select>
              <ChevronDown className="w-3 h-3 text-slate-600 dark:text-stone-300 pointer-events-none absolute right-2" />
            </div>

            {/* Dropdown 2: Jump to Specific Ruas / Posko / Pelabuhan Utama */}
            <div className="relative hidden md:flex items-center min-w-0 max-w-[146px] lg:max-w-[176px]">
              <select
                aria-label="Pilih ruas, simpul, atau pelabuhan"
                value={selectedPoskoId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setSelectedPoskoId(nextId);
                  if (nextId.startsWith('port:')) {
                    const portId = nextId.slice(5);
                    const port = BANTEN_MAJOR_PORTS.find((pt) => pt.id === portId);
                    if (port) {
                      setAsdpLayerEnabled(true);
                      setShowHubGroup(true);
                      if (port.layerGroup === 'TUKS_JETTY') setTuksLayerEnabled(true);
                      if (port.layerGroup === 'TPI_KECIL') setTpiLayerEnabled(true);
                      setFocusTarget({
                        lat: port.lat,
                        lng: port.lng,
                        zoom: 15,
                        label: `${port.name} (${port.categoryLabel})`,
                        targetKind: 'banten_port',
                        targetId: port.id,
                        focusNonce: Date.now(),
                      });
                    }
                    return;
                  }
                  if (nextId !== 'ALL') {
                    const target = activePoskos.find((p) => p.id === nextId);
                    if (target) {
                      setFocusTarget({
                        lat: target.lat,
                        lng: target.lng,
                        zoom: 14,
                        label: target.name,
                        targetKind: 'posko',
                        targetId: target.id,
                        focusNonce: Date.now(),
                      });
                    }
                  }
                }}
                className="h-8 w-full appearance-none bg-white/55 dark:bg-stone-900/55 hover:bg-white/80 dark:hover:bg-stone-800/80 border border-white/65 dark:border-stone-700/60 backdrop-blur-sm rounded-full pl-2.5 pr-6 text-[11px] font-semibold text-slate-900 dark:text-stone-100 focus:outline-none truncate cursor-pointer"
              >
                <option value="ALL" className="dark:bg-stone-900">
                  {selectedCategory === 'Pelabuhan'
                    ? 'Semua Pelabuhan Utama'
                    : isAuthenticated
                      ? 'Seluruh ruas & posko'
                      : 'Seluruh simpul transportasi'}
                </option>
                {dropdownPoskos.map((p) => (
                  <option key={p.id} value={p.id} className="dark:bg-stone-900">
                    {p.code} · {p.name}
                  </option>
                ))}
                {(selectedCategory === 'ALL' || selectedCategory === 'Pelabuhan') && (
                  <optgroup
                    label={`Pelabuhan Umum, Perikanan & Pulau Banten (${BANTEN_PRIMARY_PORTS.length})`}
                    className="dark:bg-stone-900"
                  >
                    {BANTEN_PRIMARY_PORTS.map((port) => (
                      <option
                        key={`port-${port.id}`}
                        value={`port:${port.id}`}
                        className="dark:bg-stone-900"
                      >
                        {port.category === 'PELABUHAN_PERIKANAN' ? 'PPN/PPP' : 'PEL'} ·{' '}
                        {port.shortLabel} — {port.regionLabel}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
              <ChevronDown className="w-3 h-3 text-slate-600 dark:text-stone-300 pointer-events-none absolute right-2" />
            </div>
          </div>

          {/* Right: Role Switcher (Dual-Role), Cuaca, Jadwal Sholat, Audio SFX, Simasten, Radio Banten, Theme Toggle, Quick Auth */}
          <div className="flex items-center gap-1 shrink-0">
            {isAuthenticated &&
              !isEffectiveAdmin &&
              userRoles.length > 1 &&
              onChangeActiveRoleFilter && (
                <div className="relative hidden sm:flex items-center">
                  <select
                    aria-label="Switch Peran Aktif"
                    value={activeRoleFilter}
                    onChange={(e) =>
                      onChangeActiveRoleFilter(e.target.value as 'ALL' | CanonicalDutyCategory)
                    }
                    className="h-8 appearance-none bg-amber-50/90 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 border border-amber-300 dark:border-amber-700 rounded-full pl-2.5 pr-6 text-[11px] font-bold text-amber-950 dark:text-amber-200 focus:outline-none cursor-pointer max-w-[130px] truncate"
                  >
                    <option value="ALL">Semua Peran ({userRoles.length})</option>
                    {userRoles.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3 h-3 text-amber-700 dark:text-amber-300 pointer-events-none absolute right-1.5" />
                </div>
              )}
            <BantenWeatherHeaderPill
              snapshot={weatherSnapshot}
              loading={weatherLoading}
              onOpenModal={() => setWeatherModalOpen(true)}
            />

            <PrayerScheduleWidget
              variant="header-pill"
              schedule={fallbackPrayerSchedule}
              poskos={activePoskos}
              assignedPosko={assignedPosko}
              locationPref={prayerLocationPref}
              onChangeLocationPref={(pref) => onChangePrayerLocationPref?.(pref)}
              gpsLoading={gpsLoading}
              gpsAvailable={gpsAvailable}
              onRequestGpsLocation={onRequestGpsLocation}
              prayerNotifEnabled={prayerNotifEnabled}
              onTogglePrayerNotif={() => onTogglePrayerNotif?.()}
              browserNotifPerm={browserNotifPerm}
              onRequestBrowserNotif={onRequestBrowserNotif}
              onTestPrayerAlert={onTestPrayerAlert}
              onFocusLocationOnMap={(lat, lng, label) =>
                setFocusTarget({lat, lng, zoom: 14, label, focusNonce: Date.now()})
              }
              externalOpenNonce={prayerOpenNonce}
            />

            {browserNotifPerm === 'default' && (
              <button
                type="button"
                onClick={onRequestBrowserNotif}
                title="Aktifkan notifikasi browser agar peringatan tetap muncul saat membuka tab lain"
                className="h-8 px-2.5 rounded-full bg-[#EA580C]/15 hover:bg-[#EA580C]/25 border border-[#EA580C]/40 text-[#C2410C] dark:text-[#FB923C] text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <Bell className="w-3.5 h-3.5 animate-pulse" />
                <span className="hidden sm:inline">Aktifkan Notif</span>
              </button>
            )}

            {showSfxToggle && (
              <button
                type="button"
                onClick={onToggleSfxMute}
                title={
                  sfxMuted
                    ? 'Suara notifikasi laporan pos dibisukan'
                    : 'Suara notifikasi laporan pos aktif'
                }
                aria-label={sfxMuted ? 'Aktifkan suara notif pos' : 'Bisukan suara notif pos'}
                className={`h-8 px-2 rounded-full border inline-flex items-center gap-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  sfxMuted
                    ? 'bg-slate-100 dark:bg-stone-800 text-slate-500 dark:text-stone-400 border-slate-200 dark:border-stone-700'
                    : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                }`}
              >
                {sfxMuted ? (
                  <VolumeX className="w-3.5 h-3.5" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
                <span className="hidden 2xl:inline">{sfxMuted ? 'Bisukan' : 'SFX Pos'}</span>
              </button>
            )}

            {isAuthenticated && <SimastenBkdLink variant="header" />}
            <BantenRadioTriggerButton variant="desktop" />
            <ThemeToggleButton variant="pill" />
          </div>
        </div>
      </header>

        {/* Peringatan Darurat Tsunami BMKG, Kebakaran/Hotspot, & Cuaca Ekstrem */}
        <div data-map-obstruction="top" className="px-2.5 pt-1.5 shrink-0 z-25 space-y-1.5">
          <EmergencyDisasterBanner
            tsunamiSnapshot={tsunamiSnapshot}
            fireSnapshot={fireSnapshot}
            officerFireReports={safeOfficerFireReports}
            dismissedKeys={dismissedDisasterKeys}
            onDismissKey={(k) =>
              setDismissedDisasterKeys((prev) => new Set(prev).add(k))
            }
            onFocusMap={(target) => setFocusTarget(target)}
            onOpenTsunamiModal={() => setTsunamiModalOpen(true)}
            onOpenFireModal={() => setFireModalOpen(true)}
            canReportFire={canReportFire}
            onOpenQuickFireReport={() => openQuickFireReport(null)}
          />
          {weatherSnapshot && weatherSnapshot.alerts.length > 0 && (
            <WeatherHazardAlertBanner
              alerts={weatherSnapshot.alerts}
              dismissedIds={dismissedWeatherAlertIds}
              onDismissAlert={(id) =>
                setDismissedWeatherAlertIds((prev) => new Set(prev).add(id))
              }
              onFocusAlert={(al) =>
                setFocusTarget({
                  lat: al.lat,
                  lng: al.lng,
                  zoom: 12,
                  label: al.targetName,
                  focusNonce: Date.now(),
                })
              }
              onOpenDetail={() => setWeatherModalOpen(true)}
            />
          )}
        </div>

        {/* Middle Stage: Transparent Interactive Map Viewport (Left) + Floating Data Nataru Panel (Right) */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-2.5 px-2.5 py-2 pointer-events-none">
          {/* Open Interactive Map Window — Transparent so fixed base Leaflet Map captures clicks & pans */}
          <div className="h-[360px] sm:h-[420px] lg:h-auto lg:flex-1 lg:min-h-0 relative pointer-events-none">
            {safeIsEffectiveAdmin && safeAdminDragMode && !safeMapPickForPosko && (
              <div className="pointer-events-auto absolute top-1 left-1/2 -translate-x-1/2 z-[26] max-w-[92%] flex items-center gap-2 px-3 py-1.5 rounded-xl bg-sky-700/95 text-white border border-sky-300 shadow-lg text-[11px] font-semibold backdrop-blur-md">
                <Move className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  Mode Geser Titik Aktif: seret pin Posko, Pos PJL, atau Stasiun lalu lepas untuk menyimpan geotag.
                </span>
                <button
                  type="button"
                  onClick={() => setAdminDragMode(false)}
                  className="px-2 py-0.5 rounded-lg bg-white text-sky-800 text-[10px] font-extrabold hover:bg-sky-50 shrink-0 cursor-pointer"
                >
                  Selesai
                </button>
              </div>
            )}

            {/* Collapsible Translucent WhatsApp-Style Chat Box Directly Below Menu (Authenticated only) */}
            {isAuthenticated && (
              <div className="relative z-[25] pointer-events-none">
                <Suspense fallback={null}>
                  <PoskoChatBoxWidget
                    isOpen={chatBoxOpen}
                    onToggleOpen={() => setChatBoxOpen((v) => !v)}
                    poskos={activePoskos}
                    assignments={safeAssignments}
                    messages={safePoskoChats}
                    sessionContacts={safeSessionContacts}
                    activeOperationId={selectedOperationId || safeOperations[0]?.id || ''}
                    isAuthenticated={isAuthenticated}
                    currentUserUid={currentUserUid}
                    userBadge={userBadge}
                    userDisplayName={userDisplayName}
                    isAdmin={safeIsEffectiveAdmin}
                    effectiveDutyCategory={dutyCategory}
                    activeRoles={activeRoles}
                    driveConnected={driveConnected}
                    onConnectDrive={onConnectDrive}
                    onSendMessage={onSendPoskoChat}
                    onDeleteMessage={onDeletePoskoChat}
                    onBackupChatToDrive={onBackupChatToDrive}
                    backingUpChatId={backingUpChatId}
                    onFocusPosko={(p) =>
                      setFocusTarget({
                        lat: p.lat,
                        lng: p.lng,
                        zoom: 14,
                        label: p.name,
                        targetKind: 'posko',
                        targetId: p.id,
                        focusNonce: Date.now(),
                      })
                    }
                    onFocusCoords={(lat, lng, label) =>
                      setFocusTarget({lat, lng, zoom: 16, label, focusNonce: Date.now()})
                    }
                    onOpenQuickFireReport={canReportFire ? openQuickFireReport : undefined}
                    onOpenQuickFreightReport={
                      canReportFreight ? (prefill) => openQuickFreightReport({posko: prefill}) : undefined
                    }
                  />
                </Suspense>
              </div>
            )}

            {/* Dock Kontrol Peta Terstruktur (7 Kategori Scroll Horizontal) + Bar Legenda Bawah */}
            <div data-map-obstruction="bottom" className="pointer-events-none absolute bottom-1.5 inset-x-0 z-10 flex flex-col gap-1.5">
              <MapControlToolbar
                variant="floating"
                isPublicReadOnly={!isAuthenticated}
                mapEngine={mapEngine}
                onSelectMapEngine={handleSelectMapEngine}
                showPosGroup={showPosGroup}
                onTogglePosGroup={() => setShowPosGroup((v) => !v)}
                posPamCount={isAuthenticated ? posPamPoints.length : 0}
                showHubGroup={showHubGroup}
                onToggleHubGroup={() => setShowHubGroup((v) => !v)}
                dataHubCount={dataHubPoints.length}
                isAdmin={safeIsEffectiveAdmin}
                adminDragMode={safeAdminDragMode}
                onToggleAdminDragMode={() => setAdminDragMode((v) => !v)}
                asdpLayerEnabled={asdpLayerEnabled}
                onToggleAsdpLayer={() => setAsdpLayerEnabled((v) => !v)}
                vesselCount={filteredVesselCount}
                vesselFilter={vesselFilter}
                onChangeVesselFilter={setVesselFilter}
                alkiLayerEnabled={alkiLayerEnabled}
                onToggleAlkiLayer={() => setAlkiLayerEnabled((v) => !v)}
                tuksLayerEnabled={tuksLayerEnabled}
                onToggleTuksLayer={() => {
                  setAsdpLayerEnabled(true);
                  setTuksLayerEnabled((v) => !v);
                }}
                tuksCount={BANTEN_TUKS_JETTY_PORTS.length}
                tpiLayerEnabled={tpiLayerEnabled}
                onToggleTpiLayer={() => {
                  setAsdpLayerEnabled(true);
                  setTpiLayerEnabled((v) => !v);
                }}
                tpiCount={BANTEN_TPI_PORTS.length}
                flightLayerEnabled={flightLayerEnabled}
                onToggleFlightLayer={() => setFlightLayerEnabled((v) => !v)}
                flightCount={flightSnapshot?.activeFlights.length ?? 0}
                flightLoadHigh={flightSnapshot?.cgkSummary.terminalLoadLevel === 'TINGGI'}
                refAirfieldsLayerEnabled={refAirfieldsLayerEnabled}
                onToggleRefAirfieldsLayer={() => {
                  setFlightLayerEnabled(true);
                  setRefAirfieldsLayerEnabled((v) => !v);
                }}
                railwayLayerEnabled={railwayLayerEnabled}
                onToggleRailwayLayer={() => setRailwayLayerEnabled((v) => !v)}
                trainCount={railwaySnapshot.activeTrains.length}
                hasRailwayAlert={railwaySnapshot.activeAlerts.length > 0}
                freightLayerEnabled={freightLayerEnabled}
                onToggleFreightLayer={() => setFreightLayerEnabled((v) => !v)}
                freightSimEnabled={effectiveFreightSimEnabled}
                onToggleFreightSim={() => {
                  if (isAuthenticated) setFreightSimEnabled((v) => !v);
                }}
                freightCount={freightTrainCount}
                canReportFreight={canReportFreight}
                onOpenQuickFreightReport={() => openQuickFreightReport(null)}
                weatherLayerEnabled={weatherLayerEnabled}
                onToggleWeatherLayer={() => setWeatherLayerEnabled((v) => !v)}
                weatherCount={weatherPointCount}
                hasWeatherAlert={(weatherSnapshot?.alerts.length ?? 0) > 0}
                onOpenWeatherModal={() => setWeatherModalOpen(true)}
                tsunamiLayerEnabled={tsunamiLayerEnabled}
                onToggleTsunamiLayer={() => setTsunamiLayerEnabled((v) => !v)}
                hasTsunamiAlert={hasTsunamiAlert}
                tsunamiWarningLevel={tsunamiSnapshot?.warningLevel || 'AMAN'}
                onOpenTsunamiModal={() => setTsunamiModalOpen(true)}
                fireLayerEnabled={fireLayerEnabled}
                onToggleFireLayer={() => setFireLayerEnabled((v) => !v)}
                fireIncidentCount={fireIncidentCount}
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
                variant="floating"
                railwayLayerEnabled={railwayLayerEnabled}
                trainCount={railwaySnapshot.activeTrains.length}
                freightLayerEnabled={freightLayerEnabled}
                freightCount={freightTrainCount}
                asdpLayerEnabled={asdpLayerEnabled}
                vesselCount={filteredVesselCount}
                asdpAisLive={asdpSnapshot?.aisMode === 'LIVE_AIS'}
                alkiLayerEnabled={alkiLayerEnabled}
                flightLayerEnabled={flightLayerEnabled}
                flightCount={flightSnapshot?.activeFlights.length ?? 0}
                mapEngine={mapEngine}
                trafficLayerEnabled={trafficLayerEnabled}
                onToggleTrafficLayer={() => setTrafficLayerEnabled((v) => !v)}
                tomTomKeyPresent={Boolean(tomTomKeyPresent)}
                tomTomLocked={Boolean(tomTomLocked)}
                trafficLoading={bantenTraffic.loading}
                trafficLastCheckedAt={bantenTraffic.lastCheckedAt}
                onRefreshTraffic={onRefreshTraffic}
              />
            </div>
          </div>

          {/* Right Translucent Floating Data Nataru Panel (Collapsible) */}
          {rightSidebarOpen ? (
            <div data-map-obstruction="right" className="pointer-events-auto lg:h-full lg:min-h-0 flex">
              <NataruSidebarWidget
                poskos={activePoskos}
                passengerLogs={activeLogs}
                attendances={safeAttendances}
                poskoChats={safePoskoChats}
                activeOperation={isAuthenticated ? activeOperation : null}
                posPamCount={isAuthenticated ? posPamPoints.length : 0}
                presentPoskoCount={isAuthenticated ? presentPoskoCount : 0}
                dataHubCount={dataHubPoints.length}
                reportedHubCount={isAuthenticated ? reportedHubCount : 0}
                totalPassengers2026={isAuthenticated ? totalPassengers : 0}
                totalArrivals2026={isAuthenticated ? totalArrivals : 0}
                totalDepartures2026={isAuthenticated ? totalDepartures : 0}
                totalTollVehicles2026={isAuthenticated ? opRecap.tollVehiclesTotal : 0}
                assignmentsCount={isAuthenticated ? safeAssignments.length : 0}
                bantenTraffic={bantenTraffic}
                lalinRecap={lalinRecap}
                canViewPassengerData={safeCanViewPassengerData}
                canAttend={safeCanAttend}
                canInputPassenger={safeCanInputPassenger}
                isAuthenticated={isAuthenticated}
                onOpenNataruTab={
                  isAuthenticated && onNavigateTab ? () => onNavigateTab('nataru') : undefined
                }
                onOpenCheckIn={isAuthenticated ? onOpenCheckIn : undefined}
                onOpenAddPassenger={isAuthenticated ? onOpenAddPassenger : undefined}
                onOpenInputGuide={isAuthenticated ? () => setInputGuideOpen(true) : undefined}
                onFocusTrafficPoint={(lat, lng, label) =>
                  setFocusTarget({lat, lng, zoom: 13, label, focusNonce: Date.now()})
                }
                weatherSnapshot={weatherSnapshot}
                weatherLoading={weatherLoading}
                onRefreshWeather={() => void refreshWeather(true)}
                onOpenWeatherModal={() => setWeatherModalOpen(true)}
                flightSnapshot={flightSnapshot}
                onOpenFlightSchedule={() => setFlightScheduleModalOpen(true)}
                refAirfieldsLayerEnabled={refAirfieldsLayerEnabled}
                onToggleRefAirfieldsLayer={() => {
                  setFlightLayerEnabled(true);
                  setRefAirfieldsLayerEnabled((v) => !v);
                }}
                onClose={() => setRightSidebarOpen(false)}
              />
            </div>
          ) : (
            <div className="pointer-events-auto self-end lg:self-start shrink-0">
              <button
                type="button"
                onClick={() => setRightSidebarOpen(true)}
                aria-label={
                  isAuthenticated ? 'Buka panel Pantauan Posko Live' : 'Buka panel Info Lalin'
                }
                title={
                  isAuthenticated ? 'Buka panel Pantauan Posko Live' : 'Buka panel Info Lalin'
                }
                className="inline-flex items-center gap-2 px-3 py-2 rounded-2xl bg-white/75 dark:bg-stone-950/75 hover:bg-white/95 dark:hover:bg-stone-900/95 backdrop-blur-md border border-white/70 dark:border-stone-700/70 shadow-lg text-xs font-bold text-slate-900 dark:text-stone-100 transition-colors cursor-pointer"
              >
                <PanelRightOpen className="w-4 h-4 text-[#EA580C] shrink-0" />
                <span>{isAuthenticated ? 'Pantauan Live' : 'Info Lalin'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Centered Compact Copyright Pill (keeps Google Maps logo & attribution 100% unobstructed in bottom corners) */}
        <footer data-map-obstruction="bottom" className="shrink-0 px-4 py-1 flex justify-center lg:pb-1.5 lg:pt-0 lg:pointer-events-none">
          <div className="pointer-events-auto rounded-full bg-white/55 dark:bg-stone-950/55 backdrop-blur-md border border-white/55 dark:border-stone-700/55 px-3.5 py-0.5 text-[10px] font-medium text-slate-700 dark:text-stone-300 shadow-xs">
            © Copyright Diky Wirabuana
          </div>
        </footer>
      </div>

      {/* Organization Structure Modal (Authenticated only) */}
      {isAuthenticated && orgModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
          <div className="bg-white dark:bg-[#1E1E24] border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Network className="w-5 h-5 text-[#C23B26] shrink-0" />
                <span className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                  Struktur Organisasi Dinas Perhubungan Provinsi Banten
                </span>
              </div>
              <button
                type="button"
                onClick={() => setOrgModalOpen(false)}
                className="p-1.5 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Tutup struktur organisasi"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              <Suspense fallback={null}>
                <OrgStructurePanel officials={safeOrgOfficials} isAdmin={false} />
              </Suspense>
            </div>
          </div>
        </div>
      )}

      {scheduleModalOpen && (
        <Suspense fallback={null}>
          <OfficialRailwayScheduleModal
            open={scheduleModalOpen}
            onClose={() => setScheduleModalOpen(false)}
            snapshot={railwaySnapshot}
            syncStatus={syncStatus}
            isPublicReadOnly={!isAuthenticated}
            onRefreshSync={() => refreshOfficialSchedules(true)}
            freightSimEnabled={effectiveFreightSimEnabled}
            onToggleFreightSim={
              isAuthenticated
                ? (next) => {
                    setFreightSimEnabled(next);
                    if (next) {
                      setRailwayLayerEnabled(true);
                      setFreightLayerEnabled(true);
                    }
                  }
                : undefined
            }
            freightSimScenario={freightSimScenario}
            onChangeFreightScenario={isAuthenticated ? setFreightSimScenario : undefined}
            onOpenQuickFreightReport={
              canReportFreight ? () => openQuickFreightReport(null) : undefined
            }
            onFocusTrain={(tr) => {
              setRailwayLayerEnabled(true);
              if (tr.isFreight) setFreightLayerEnabled(true);
              setFocusTarget({
                lat: tr.lat,
                lng: tr.lng,
                zoom: 14,
                label: `${tr.trainNumber} · ${tr.routeLabel}`,
                targetKind: 'train',
                targetId: tr.tripId,
                focusNonce: Date.now(),
              });
            }}
          />
        </Suspense>
      )}

      {asdpScheduleModalOpen && (
        <Suspense fallback={null}>
          <AsdpScheduleModal
            open={asdpScheduleModalOpen}
            onClose={() => setAsdpScheduleModalOpen(false)}
            snapshot={asdpSnapshot}
            scheduleOverrides={asdpScheduleOverrides}
            isAdmin={safeIsEffectiveAdmin}
            isPublicReadOnly={!isAuthenticated}
            syncLoading={asdpSyncLoading}
            onRefreshSync={() => void refreshAsdp(true)}
            vesselFilter={vesselFilter}
            onVesselFilterChange={setVesselFilter}
            tuksLayerEnabled={tuksLayerEnabled}
            onToggleTuksLayer={() => {
              setAsdpLayerEnabled(true);
              setTuksLayerEnabled((v) => !v);
            }}
            tpiLayerEnabled={tpiLayerEnabled}
            onToggleTpiLayer={() => {
              setAsdpLayerEnabled(true);
              setTpiLayerEnabled((v) => !v);
            }}
            onSaveOverride={safeIsEffectiveAdmin ? onSaveAsdpScheduleOverride : undefined}
            onResetOverride={safeIsEffectiveAdmin ? onResetAsdpScheduleOverride : undefined}
            onFocusVessel={(vessel) => {
              setFocusTarget({
                lat: vessel.lat,
                lng: vessel.lng,
                zoom: 13,
                label: `${vessel.vesselName} · ${vessel.directionLabel}`,
                targetKind: 'asdp_vessel',
                targetId: vessel.tripId,
                focusNonce: Date.now(),
              });
            }}
            onFocusBantenVessel={(vessel) => {
              setFocusTarget({
                lat: vessel.lat,
                lng: vessel.lng,
                zoom: 12,
                label: `${vessel.vesselName} · ${vessel.corridorName}`,
                targetKind: 'banten_vessel',
                targetId: vessel.id,
                focusNonce: Date.now(),
              });
            }}
            onFocusPort={(port) => {
              setAsdpLayerEnabled(true);
              if (selectedPoskoId.startsWith('port:')) setSelectedPoskoId('ALL');
              if (port.layerGroup === 'TUKS_JETTY') setTuksLayerEnabled(true);
              if (port.layerGroup === 'TPI_KECIL') setTpiLayerEnabled(true);
              setFocusTarget({
                lat: port.lat,
                lng: port.lng,
                zoom: port.layerGroup === 'TPI_KECIL' ? 14 : 13,
                label: `${port.name} (${port.categoryLabel})`,
                targetKind: 'banten_port',
                targetId: port.id,
                focusNonce: Date.now(),
              });
            }}
          />
        </Suspense>
      )}

      {weatherModalOpen && (
        <Suspense fallback={null}>
          <BantenWeatherModal
            open={weatherModalOpen}
            onClose={() => setWeatherModalOpen(false)}
            snapshot={weatherSnapshot}
            loading={weatherLoading}
            onRefresh={() => void refreshWeather(true)}
            onFocusLocation={(lat, lng, label) =>
              setFocusTarget({lat, lng, zoom: 12, label, focusNonce: Date.now()})
            }
          />
        </Suspense>
      )}

      {flightScheduleModalOpen && (
        <Suspense fallback={null}>
          <FlightScheduleModal
            open={flightScheduleModalOpen}
            onClose={() => setFlightScheduleModalOpen(false)}
            snapshot={flightSnapshot}
            loading={flightSyncLoading}
            isPublicReadOnly={!isAuthenticated}
            onRefresh={() => void refreshFlights(true)}
            onFocusFlight={(flight) => {
              setFocusTarget({
                lat: flight.lat,
                lng: flight.lng,
                zoom: 12,
                label: `${flight.flightNumber} · ${flight.airline}`,
                targetKind: 'flight',
                targetId: flight.id,
                focusNonce: Date.now(),
              });
            }}
            onFocusAirport={(airportId) => {
              const ap = BANTEN_AIRPORT_TERMINALS.find((a) => a.airportId === airportId);
              setFocusTarget({
                lat: ap?.lat ?? CGK_RUNWAY_CENTER.lat,
                lng: ap?.lng ?? CGK_RUNWAY_CENTER.lng,
                zoom: 13,
                label: ap?.name ?? 'Bandara Soekarno-Hatta (CGK)',
                targetKind: 'airport',
                targetId: airportId,
                focusNonce: Date.now(),
              });
            }}
          />
        </Suspense>
      )}

      {isAuthenticated && inputGuideOpen && (
        <Suspense fallback={null}>
          <InputGuidelinesModal
            isOpen={inputGuideOpen}
            onClose={() => setInputGuideOpen(false)}
            activeOperationName={activeOperation?.name}
          />
        </Suspense>
      )}

      {tsunamiModalOpen && (
        <Suspense fallback={null}>
          <TsunamiEarlyWarningModal
            open={tsunamiModalOpen}
            onClose={() => setTsunamiModalOpen(false)}
            snapshot={tsunamiSnapshot}
            loading={tsunamiLoading}
            isPublicReadOnly={!isAuthenticated}
            simulationActive={isAuthenticated ? tsunamiSimulationActive : false}
            onToggleSimulation={(next) => {
              if (!isAuthenticated) return;
              setTsunamiSimulationActive(next);
              if (next) setTsunamiLayerEnabled(true);
            }}
            onRefresh={() => void refreshTsunami(true)}
            onFocusMap={(target) => {
              setTsunamiLayerEnabled(true);
              setFocusTarget(target);
            }}
          />
        </Suspense>
      )}

      {fireModalOpen && (
        <Suspense fallback={null}>
          <FireHotspotModal
            open={fireModalOpen}
            onClose={() => setFireModalOpen(false)}
            snapshot={fireSnapshot}
            officerReports={safeOfficerFireReports}
            loading={fireLoading}
            isPublicReadOnly={!isAuthenticated}
            simulationActive={isAuthenticated ? fireSimulationActive : false}
            onToggleSimulation={(next) => {
              if (!isAuthenticated) return;
              setFireSimulationActive(next);
              if (next) setFireLayerEnabled(true);
            }}
            onRefresh={() => void refreshFire(true)}
            onFocusMap={(target) => {
              setFireLayerEnabled(true);
              setFocusTarget(target);
            }}
            canReportFire={canReportFire}
            onOpenQuickReport={() => openQuickFireReport(null)}
          />
        </Suspense>
      )}

      {canReportFire && onSendPoskoChat && quickFireModalOpen && (
        <Suspense fallback={null}>
          <FireReportQuickModal
            open={quickFireModalOpen}
            onClose={() => setQuickFireModalOpen(false)}
            poskos={activePoskos}
            assignments={safeAssignments}
            userBadge={userBadge}
            isAdmin={safeIsEffectiveAdmin}
            initialPosko={quickFirePrefillPosko}
            onSendMessage={onSendPoskoChat}
            onSubmitted={(lat, lng, label) => {
              setFireLayerEnabled(true);
              setFocusTarget({
                lat,
                lng,
                zoom: 15,
                label,
                focusNonce: Date.now(),
              });
            }}
          />
        </Suspense>
      )}

      {canReportFreight && onSendPoskoChat && quickFreightModalOpen && (
        <Suspense fallback={null}>
          <FreightReportQuickModal
            open={quickFreightModalOpen}
            onClose={() => setQuickFreightModalOpen(false)}
            poskos={activePoskos}
            assignments={safeAssignments}
            userBadge={userBadge}
            isAdmin={safeIsEffectiveAdmin}
            prefill={quickFreightPrefill}
            onSendMessage={onSendPoskoChat}
            onSubmitted={(lat, lng, label, pjlId) => {
              setRailwayLayerEnabled(true);
              setFreightLayerEnabled(true);
              setFocusTarget({
                lat,
                lng,
                zoom: 15,
                label,
                targetKind: pjlId ? 'pjl' : 'freight_report',
                targetId: pjlId ?? undefined,
                focusNonce: Date.now(),
              });
            }}
          />
        </Suspense>
      )}

      {/* Discreet Officer Login Modal (opened from caution-sign menu -> Akses Petugas) */}
      {!isAuthenticated && officerLoginModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Akses Petugas"
        >
          <div className="bg-white dark:bg-[#1E1E24] border border-slate-200 dark:border-stone-700 rounded-3xl shadow-2xl w-full max-w-md p-5 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="bg-white rounded-xl p-1.5 border border-slate-200 shrink-0">
                  {logo}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 dark:text-stone-100">
                    Akses Petugas
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-stone-400">
                    Masuk NIP, daftar akun baru, atau akun Google
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOfficerLoginModalOpen(false)}
                aria-label="Tutup dialog akses petugas"
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {onNipLoginSuccess && (
              <div
                role="tablist"
                aria-label="Metode Akses Petugas"
                className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-stone-900 border border-slate-200 dark:border-stone-800"
              >
                {(
                  [
                    {id: 'nip_login', label: 'Masuk NIP'},
                    {id: 'nip_register', label: 'Daftar Baru'},
                    {id: 'google', label: 'Google'},
                  ] as const
                ).map((tab) => {
                  const active = authModalTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setAuthModalTab(tab.id)}
                      className={`py-2 px-2 rounded-xl text-[11px] font-bold transition-colors cursor-pointer ${
                        active
                          ? 'bg-white dark:bg-[#1E1E24] text-[#C23B26] dark:text-[#FF8A75] shadow-xs'
                          : 'text-slate-600 dark:text-stone-400 hover:text-slate-900 dark:hover:text-stone-100'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            )}

            {onNipLoginSuccess && authModalTab === 'nip_login' && (
              <NipLoginForm
                initialNip={prefillLoginNip}
                onSuccess={(session) => {
                  setOfficerLoginModalOpen(false);
                  onNipLoginSuccess(session);
                }}
                onSwitchToRegister={() => setAuthModalTab('nip_register')}
              />
            )}

            {onNipLoginSuccess && authModalTab === 'nip_register' && (
              <NipRegisterForm
                onSwitchToLogin={(registeredNip) => {
                  if (registeredNip) setPrefillLoginNip(registeredNip);
                  setAuthModalTab('nip_login');
                }}
                onAutoVerified={(session) => {
                  setOfficerLoginModalOpen(false);
                  onNipLoginSuccess(session);
                }}
              />
            )}

            {(!onNipLoginSuccess || authModalTab === 'google') && (
              <div className="space-y-3">
                {authError && (
                  <AuthErrorBanner
                    error={authError}
                    onTryRedirect={onSignInRedirect}
                    onClear={onClearAuthError}
                  />
                )}

                <button
                  type="button"
                  disabled={signingIn}
                  onClick={async () => {
                    setSigningIn(true);
                    try {
                      await onSignIn();
                    } finally {
                      setSigningIn(false);
                    }
                  }}
                  className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl bg-[#C23B26] hover:bg-[#A9311E] disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-colors"
                >
                  <LogIn className="w-4 h-4 shrink-0" />
                  <span>{signingIn ? 'Menghubungkan Akun...' : 'Masuk dengan Akun Google'}</span>
                </button>

                {onQuickVerificationLogin && (
                  <div className="pt-2 border-t border-slate-100 dark:border-stone-800 space-y-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setQuickOpen((v) => !v);
                        setQuickError(null);
                      }}
                      className="w-full py-2 px-3 rounded-xl bg-slate-50 dark:bg-stone-900 hover:bg-slate-100 dark:hover:bg-stone-800 border border-slate-200 dark:border-stone-700 text-slate-800 dark:text-stone-200 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5 text-[#C23B26] dark:text-[#FF8A75]" />
                      <span>Verifikasi Data Petugas</span>
                    </button>

                    {quickOpen && (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          setQuickError(null);
                          setQuickLoading(true);
                          try {
                            const ok = await onQuickVerificationLogin(quickUsername, quickPassword);
                            if (!ok) {
                              setQuickError('Username atau kata sandi verifikasi tidak sesuai.');
                            } else {
                              setOfficerLoginModalOpen(false);
                            }
                          } finally {
                            setQuickLoading(false);
                          }
                        }}
                        className="rounded-2xl bg-slate-50 dark:bg-stone-900 border border-slate-200 dark:border-stone-700 p-3.5 space-y-2.5"
                      >
                        {quickError && (
                          <div className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 px-3 py-2 text-[11px] font-semibold text-red-800 dark:text-red-200">
                            {quickError}
                          </div>
                        )}
                        <input
                          type="text"
                          required
                          autoComplete="username"
                          value={quickUsername}
                          onChange={(e) => setQuickUsername(e.target.value)}
                          placeholder="Username"
                          className="w-full px-3 py-2 text-xs bg-white dark:bg-stone-800 text-slate-900 dark:text-stone-100 border border-slate-300 dark:border-stone-700 rounded-xl"
                        />
                        <input
                          type="password"
                          required
                          autoComplete="current-password"
                          value={quickPassword}
                          onChange={(e) => setQuickPassword(e.target.value)}
                          placeholder="Kata sandi"
                          className="w-full px-3 py-2 text-xs bg-white dark:bg-stone-800 text-slate-900 dark:text-stone-100 border border-slate-300 dark:border-stone-700 rounded-xl"
                        />
                        <button
                          type="submit"
                          disabled={quickLoading}
                          className="w-full py-2 px-3 rounded-xl bg-[#1C1917] dark:bg-[#C23B26] hover:bg-stone-800 dark:hover:bg-[#A9311E] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>{quickLoading ? 'Memeriksa...' : 'Lanjut Verifikasi'}</span>
                        </button>
                      </form>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}
