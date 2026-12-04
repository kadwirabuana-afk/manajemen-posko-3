import React, {useEffect, useMemo, useState} from 'react';
import {
  BarChart3,
  Bell,
  Building2,
  Bus,
  Camera,
  ChevronDown,
  ClipboardCheck,
  Crosshair,
  Eye,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  UserCheck,
  UserCog,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  isPassengerLocationType,
  type AdminBroadcast,
  type Attendance,
  type DutyCategory,
  type Operation,
  type PassengerLog,
  type Posko,
  type PoskoAssignment,
  type PoskoChatMessage,
  type UserBadge,
} from '../types/posko';
import {
  getTomTomApiKey,
  getTomTomLockReason,
  type BantenTrafficSnapshot,
  type TomTomTrafficIncident,
} from '../lib/bantenTraffic';
import {
  computePrayerScheduleForLocation,
  DEFAULT_BANTEN_PRAYER_LOCATION,
  type ComputedPrayerSchedule,
} from '../lib/prayerSchedule';
import {hasPoskoAttendanceToday} from '../lib/validation';
import {type PoskoChatSendInput} from './PoskoChatPopupPanel';
import {PoskoChatBoxWidget} from './PoskoChatBoxWidget';
import {PoskoMap, type MapFocusTarget} from './PoskoMap';
import {PrayerScheduleWidget} from './PrayerScheduleWidget';
import {RunningHighlightTicker} from './RunningHighlightTicker';
import {NataruSidebarWidget} from './NataruSidebarWidget';
import {DashboardBottomAnalytics} from './DashboardBottomAnalytics';
import {type FormattedAuthError} from '../firebase';
import {AuthErrorBanner} from './AuthErrorBanner';
import {BantenRadioMiniStrip, BantenRadioTriggerButton} from './BantenRadioPlayer';
import {OfflineIndicator, PWAInstallButton} from './PWAInstallButton';
import {ThemeToggleButton} from './ThemeContext';

export type DashboardNavTab =
  | 'overview'
  | 'nataru'
  | 'passengers'
  | 'recap'
  | 'posko'
  | 'users'
  | 'profile';

export type PreviewRoleMode =
  | 'auto'
  | 'admin'
  | 'petugas_lalin'
  | 'petugas_penumpang'
  | 'petugas_luar';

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
  poskoChats?: PoskoChatMessage[];
  currentUserUid?: string | null;
  userBadge?: UserBadge | null;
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
  onSignIn: () => void;
  onSignInRedirect?: () => void;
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
  onTestPrayerAlert?: () => void;
  activePrayerBanner?: {
    prayerName: string;
    time: string;
    locationLabel: string;
  } | null;
  onDismissPrayerBanner?: () => void;
}

function getNavIcon(id: DashboardNavTab) {
  switch (id) {
    case 'overview':
      return <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />;
    case 'nataru':
      return <BarChart3 className="w-3.5 h-3.5 shrink-0" />;
    case 'passengers':
      return <Bus className="w-3.5 h-3.5 shrink-0" />;
    case 'recap':
      return <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />;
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
  poskoChats = [],
  currentUserUid = null,
  userBadge = null,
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
}: PublicMapDashboardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [chatBoxOpen, setChatBoxOpen] = useState(false);
  const [prayerOpenNonce, setPrayerOpenNonce] = useState(0);
  const [internalIncidents, setInternalIncidents] = useState<TomTomTrafficIncident[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedPoskoId, setSelectedPoskoId] = useState<string>('ALL');
  const [showPosGroup, setShowPosGroup] = useState(true);
  const [showHubGroup, setShowHubGroup] = useState(true);
  const [trafficLayerEnabled, setTrafficLayerEnabled] = useState(true);
  const [tomTomLocked, setTomTomLocked] = useState<'quota' | 'invalid_key' | null>(() =>
    getTomTomLockReason()
  );
  const tomTomKeyPresent = Boolean(getTomTomApiKey());
  const [focusTarget, setFocusTarget] = useState<MapFocusTarget | null>(externalFocusTarget);
  const [clockText, setClockText] = useState(() =>
    new Date().toLocaleTimeString('id-ID', {hour: '2-digit', minute: '2-digit'})
  );

  useEffect(() => {
    const onQuotaEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{reason?: 'quota' | 'invalid_key'}>).detail;
      setTomTomLocked(detail?.reason || getTomTomLockReason() || 'quota');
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
      setClockText(
        new Date().toLocaleTimeString('id-ID', {hour: '2-digit', minute: '2-digit'})
      );
    }, 15000);
    return () => window.clearInterval(id);
  }, []);

  const activeOperation = useMemo(
    () =>
      (selectedOperationId
        ? operations.find((o) => o.id === selectedOperationId)
        : undefined) ||
      operations.find((o) => o.status === 'active') ||
      operations[0] ||
      null,
    [operations, selectedOperationId]
  );

  const activePoskos = useMemo(() => {
    if (!activeOperation) return poskos;
    const matched = poskos.filter((p) => p.operationId === activeOperation.id);
    if (matched.length > 0) return matched;
    if (poskos.length > 0 && poskos.every((p) => p.id.startsWith('preview_pos_'))) {
      return poskos;
    }
    return isAuthenticated ? matched : poskos;
  }, [poskos, activeOperation, isAuthenticated]);

  const activeLogs = useMemo(() => {
    if (!activeOperation) return passengerLogs;
    const matched = passengerLogs.filter((l) => l.operationId === activeOperation.id);
    return matched.length > 0 || isAuthenticated ? matched : passengerLogs;
  }, [passengerLogs, activeOperation, isAuthenticated]);

  const filteredPoskos = useMemo(() => {
    return activePoskos.filter((p) => {
      const isHub = isPassengerLocationType(p.type);
      if (isHub && !showHubGroup) return false;
      if (!isHub && !showPosGroup) return false;
      if (selectedCategory === 'POS_PAM' && isHub) return false;
      if (
        selectedCategory !== 'ALL' &&
        selectedCategory !== 'POS_PAM' &&
        p.type !== selectedCategory
      ) {
        return false;
      }
      if (selectedPoskoId !== 'ALL' && p.id !== selectedPoskoId) return false;
      return true;
    });
  }, [activePoskos, showHubGroup, showPosGroup, selectedCategory, selectedPoskoId]);

  const posPamPoints = useMemo(
    () => activePoskos.filter((p) => !isPassengerLocationType(p.type)),
    [activePoskos]
  );
  const dataHubPoints = useMemo(
    () => activePoskos.filter((p) => isPassengerLocationType(p.type)),
    [activePoskos]
  );

  const totalPassengers = useMemo(
    () => activeLogs.reduce((sum, l) => sum + (l.totalPassengers || 0), 0),
    [activeLogs]
  );
  const totalArrivals = useMemo(
    () => activeLogs.reduce((sum, l) => sum + (l.arrivals || 0), 0),
    [activeLogs]
  );
  const totalDepartures = useMemo(
    () => activeLogs.reduce((sum, l) => sum + (l.departures || 0), 0),
    [activeLogs]
  );

  const reportedHubCount = useMemo(() => {
    const ids = new Set(activeLogs.map((l) => l.poskoId));
    return dataHubPoints.filter((h) => ids.has(h.id)).length;
  }, [activeLogs, dataHubPoints]);

  const presentPoskoCount = useMemo(
    () => posPamPoints.filter((p) => hasPoskoAttendanceToday(p.id, attendances)).length,
    [posPamPoints, attendances]
  );

  const resolvedIncidents = externalTomTomIncidents ?? internalIncidents;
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
    dutyCategory !== 'Petugas Luar Dishub' &&
    adminPreviewMode !== 'petugas_luar';

  return (
    <div className="relative min-h-screen lg:h-screen lg:overflow-hidden flex flex-col bg-[#EAF2F8] dark:bg-[#0E0D0C] text-slate-900 dark:text-stone-100 overflow-x-hidden">
      {/* FULL-SCREEN BASE LAYER: Leaflet Map + TomTom Live Traffic */}
      <div className="fixed inset-0 z-0">
        <PoskoMap
          fullBleed
          poskos={filteredPoskos}
          attendances={attendances}
          assignments={assignments}
          poskoChats={poskoChats}
          isAuthenticated={isAuthenticated}
          currentUserUid={currentUserUid}
          userBadge={userBadge}
          isAdmin={isEffectiveAdmin}
          onSendPoskoChat={onSendPoskoChat}
          onDeletePoskoChat={onDeletePoskoChat}
          onBackupChatToDrive={onBackupChatToDrive}
          backingUpChatId={backingUpChatId}
          focusTarget={focusTarget}
          pickModeLabel={
            mapPickForPosko
              ? 'Klik di mana saja pada peta untuk menempatkan titik Pos Pam / Simpul baru'
              : null
          }
          pickedCoords={pickedCoords}
          onMapPick={mapPickForPosko ? onMapPick : undefined}
          trafficRefreshTrigger={trafficRefreshTrigger}
          onBantenTrafficUpdate={onBantenTrafficUpdate}
          onTomTomIncidentsUpdate={(incs) => {
            setInternalIncidents(incs);
            onTomTomIncidentsUpdate?.(incs);
          }}
          trafficLayerEnabled={trafficLayerEnabled}
          onTrafficLayerChange={setTrafficLayerEnabled}
          zoomControlClassName={
            chatBoxOpen
              ? 'hidden lg:flex absolute lg:top-[78px] lg:left-[404px] z-20 flex-col gap-1.5'
              : 'flex absolute top-[172px] sm:top-[128px] lg:top-[124px] left-3 z-20 flex-col gap-1.5'
          }
        />
      </div>

      {/* FOREGROUND TRANSLUCENT OVERLAY STAGE (Pointer-events pass through open map areas) */}
      <div className="relative z-10 flex-1 min-h-0 flex flex-col pointer-events-none">
        {quotaBanner && <div className="pointer-events-auto">{quotaBanner}</div>}

        {/* Running Text Highlight: Notif, Red/Yellow Map Traffic Icons, & Jadwal Sholat */}
        <RunningHighlightTicker
          poskos={activePoskos}
          poskoChats={poskoChats}
          bantenTraffic={bantenTraffic}
          tomTomIncidents={resolvedIncidents}
          broadcasts={broadcasts}
          unreadBroadcastIds={unreadBroadcastIds}
          prayerSchedule={fallbackPrayerSchedule}
          activePrayerBanner={activePrayerBanner}
          onDismissPrayerBanner={onDismissPrayerBanner}
          onFocusMap={(target) => setFocusTarget(target)}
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
          {pendingApprovalBanner}
          {emptyOperationBanner}
        </div>

        {/* Sleek Single-Row Translucent Top Bar (NO floating box below Menu) */}
        <header className="px-2.5 pt-2 shrink-0 relative z-30 lg:pointer-events-none">
          <div className="pointer-events-auto bg-white/58 dark:bg-stone-950/58 backdrop-blur-md border border-white/60 dark:border-stone-700/60 rounded-2xl shadow-lg px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2">
          {/* Left: Menu Trigger + Brand + Filter Controls */}
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            {/* Circular/Pill Menu Trigger */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-expanded={menuOpen}
                className="h-9 px-3 rounded-full bg-[#EA580C] hover:bg-[#C2410C] text-white font-bold text-xs inline-flex items-center gap-1.5 shadow-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <Menu className="w-3.5 h-3.5" />
                <span>Menu</span>
              </button>

              {menuOpen && (
                <div className="absolute left-0 top-11 w-[320px] max-w-[calc(100vw-1.5rem)] max-h-[82vh] overflow-y-auto bg-white/88 dark:bg-stone-950/88 backdrop-blur-xl border border-white/70 dark:border-stone-700/70 rounded-2xl shadow-2xl p-3.5 space-y-3 z-50">
                  <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-100 dark:border-stone-800">
                    <div className="min-w-0">
                      <div className="bg-white rounded-xl px-2 py-1 inline-block border border-slate-200">
                        {logo}
                      </div>
                      <div className="text-[11px] font-medium text-slate-500 dark:text-stone-400 mt-1 truncate">
                        {activeOperation
                          ? activeOperation.name
                          : 'PoskoLalin Dishub Provinsi Banten'}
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

                  {!isAuthenticated ? (
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={onSignIn}
                        className="w-full py-2.5 px-4 bg-[#EA580C] hover:bg-[#C2410C] text-white font-semibold text-xs rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <LogIn className="w-4 h-4" />
                        <span>Masuk dengan Akun Google</span>
                      </button>
                      <p className="text-[11px] text-slate-500 dark:text-stone-400 leading-relaxed">
                        Login petugas &amp; admin untuk absensi geotag 100m, pengelolaan titik Pos
                        Pam/Simpul, dan input data harian.
                      </p>
                    </div>
                  ) : (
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
                            Absen 100m
                          </button>
                        )}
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
                            <option value="auto">Admin (Penuh)</option>
                            <option value="petugas_lalin">Petugas: Pengatur Lalin</option>
                            <option value="petugas_penumpang">Petugas: Data Penumpang</option>
                            <option value="petugas_luar">Petugas Luar Dishub (Terbatas)</option>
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
                    <PWAInstallButton className="w-full" showFallbackHint />
                  </div>
                </div>
              )}
            </div>

            {/* Brand Title Lockup */}
            <div className="leading-tight pr-2 shrink-0">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#EA580C] whitespace-nowrap">
                POSKOLALIN BANTEN
              </div>
              <div className="text-sm font-bold text-slate-900 dark:text-stone-100 whitespace-nowrap flex items-center gap-2">
                <span>Dashboard Maps</span>
                <span className="hidden xl:inline text-[11px] font-mono tabular-nums font-medium text-slate-400 dark:text-stone-500">
                  {clockText}
                </span>
              </div>
            </div>

            {/* Quick Tab Link: Penumpang & Tol */}
            {isAuthenticated &&
              onNavigateTab &&
              visibleMenuNav.some((item) => item.id === 'nataru') && (
                <button
                  type="button"
                  onClick={() => onNavigateTab('nataru')}
                  className="h-9 px-3.5 rounded-full bg-white/55 dark:bg-stone-900/55 hover:bg-white/80 dark:hover:bg-stone-800/80 text-slate-900 dark:text-stone-100 border border-white/65 dark:border-stone-700/60 backdrop-blur-sm inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <BarChart3 className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-400" />
                  <span>Penumpang &amp; Tol</span>
                </button>
              )}

            {/* Dropdown 1: Jenis Titik */}
            <div className="relative flex items-center">
              <select
                aria-label="Filter jenis titik peta"
                value={selectedCategory}
                onChange={(e) => {
                  setSelectedCategory(e.target.value);
                  setSelectedPoskoId('ALL');
                }}
                className="h-9 appearance-none bg-white/55 dark:bg-stone-900/55 hover:bg-white/80 dark:hover:bg-stone-800/80 border border-white/65 dark:border-stone-700/60 backdrop-blur-sm rounded-full pl-3.5 pr-8 text-xs font-semibold text-slate-900 dark:text-stone-100 focus:outline-none cursor-pointer whitespace-nowrap"
              >
                <option value="ALL" className="dark:bg-stone-900">
                  Semua jenis titik ({activePoskos.length})
                </option>
                <option value="POS_PAM" className="dark:bg-stone-900">
                  Pos Pam / Yan ({posPamPoints.length})
                </option>
                <option value="Terminal" className="dark:bg-stone-900">
                  Terminal
                </option>
                <option value="Bandara" className="dark:bg-stone-900">
                  Bandara
                </option>
                <option value="Pelabuhan" className="dark:bg-stone-900">
                  Pelabuhan
                </option>
                <option value="Toll" className="dark:bg-stone-900">
                  Toll
                </option>
                <option value="Stasiun" className="dark:bg-stone-900">
                  Stasiun
                </option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-600 dark:text-stone-300 pointer-events-none absolute right-2.5" />
            </div>

            {/* Dropdown 2: Jump to Specific Ruas / Posko */}
            <div className="relative hidden md:flex items-center max-w-[210px]">
              <select
                aria-label="Pilih ruas atau titik posko"
                value={selectedPoskoId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setSelectedPoskoId(nextId);
                  if (nextId !== 'ALL') {
                    const target = activePoskos.find((p) => p.id === nextId);
                    if (target) {
                      setFocusTarget({
                        lat: target.lat,
                        lng: target.lng,
                        zoom: 14,
                        label: target.name,
                      });
                    }
                  }
                }}
                className="h-9 w-full appearance-none bg-white/55 dark:bg-stone-900/55 hover:bg-white/80 dark:hover:bg-stone-800/80 border border-white/65 dark:border-stone-700/60 backdrop-blur-sm rounded-full pl-3.5 pr-8 text-xs font-semibold text-slate-900 dark:text-stone-100 focus:outline-none truncate cursor-pointer"
              >
                <option value="ALL" className="dark:bg-stone-900">
                  Seluruh ruas &amp; posko
                </option>
                {activePoskos.map((p) => (
                  <option key={p.id} value={p.id} className="dark:bg-stone-900">
                    {p.code} · {p.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-600 dark:text-stone-300 pointer-events-none absolute right-2.5" />
            </div>
          </div>

          {/* Right: Jadwal Sholat, Audio SFX, Radio Banten, Theme Toggle, Quick Auth */}
          <div className="flex items-center gap-1.5 shrink-0">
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
                setFocusTarget({lat, lng, zoom: 14, label})
              }
              externalOpenNonce={prayerOpenNonce}
            />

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
                className={`h-9 px-2.5 rounded-full border inline-flex items-center gap-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
                <span className="hidden xl:inline">{sfxMuted ? 'Bisukan' : 'SFX Pos'}</span>
              </button>
            )}

            <BantenRadioTriggerButton variant="desktop" />
            <ThemeToggleButton variant="pill" />

            {!isAuthenticated && (
              <button
                type="button"
                onClick={onSignIn}
                className="h-9 px-3.5 rounded-full bg-[#1C1917] hover:bg-stone-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-[#FB923C]" />
                <span>Masuk</span>
              </button>
            )}
          </div>
        </div>
      </header>

        {/* Middle Stage: Transparent Interactive Map Viewport (Left) + Floating Data Nataru Panel (Right) */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-2.5 px-2.5 pt-2 pointer-events-none">
          {/* Open Interactive Map Window — Transparent so fixed base Leaflet Map captures clicks & pans */}
          <div className="h-[360px] sm:h-[420px] lg:h-auto lg:flex-1 lg:min-h-0 relative pointer-events-none">
            {/* Collapsible Translucent WhatsApp-Style Chat Box Directly Below Menu */}
            <div className="relative z-[25] pointer-events-none">
              <PoskoChatBoxWidget
                isOpen={chatBoxOpen}
                onToggleOpen={() => setChatBoxOpen((v) => !v)}
                poskos={activePoskos}
                assignments={assignments}
                messages={poskoChats}
                isAuthenticated={isAuthenticated}
                currentUserUid={currentUserUid}
                userBadge={userBadge}
                userDisplayName={userDisplayName}
                isAdmin={isEffectiveAdmin}
                driveConnected={driveConnected}
                onConnectDrive={onConnectDrive}
                onSendMessage={onSendPoskoChat}
                onDeleteMessage={onDeletePoskoChat}
                onBackupChatToDrive={onBackupChatToDrive}
                backingUpChatId={backingUpChatId}
                onFocusPosko={(p) =>
                  setFocusTarget({lat: p.lat, lng: p.lng, zoom: 14, label: p.name})
                }
              />
            </div>

            {/* Compact Bottom-Left Map Legend */}
            <div className="pointer-events-auto flex flex-wrap items-center gap-2 sm:gap-2.5 absolute bottom-2 left-0 z-10 bg-white/58 dark:bg-stone-950/58 backdrop-blur-md border border-white/60 dark:border-stone-700/60 rounded-xl px-2 sm:px-2.5 py-1 text-[9px] sm:text-[10px] font-semibold text-slate-800 dark:text-stone-100 shadow-md">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#059669]" />
                Lancar
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#0284c7]" />
                Ramai
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#d97706]" />
                Padat
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#dc2626]" />
                Macet
              </span>
              <span className="hidden sm:inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#4f46e5]" />
                Rekayasa
              </span>
              <span className="hidden sm:inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#e11d48]" />
                Darurat
              </span>
            </div>

            {/* Compact Bottom-Right Layer & Google Traffic Toggles */}
            <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1 sm:gap-1.5 absolute bottom-2 right-0 z-10">
              <button
                type="button"
                onClick={() => setShowPosGroup((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[10px] font-bold backdrop-blur-md border shadow-md transition-colors cursor-pointer whitespace-nowrap ${
                  showPosGroup
                    ? 'bg-white/62 dark:bg-stone-950/62 text-slate-900 dark:text-stone-100 border-white/60 dark:border-stone-700/60 hover:bg-white/80 dark:hover:bg-stone-900/80'
                    : 'bg-slate-200/55 dark:bg-stone-900/45 text-slate-500 dark:text-stone-400 border-white/40 dark:border-stone-700/40 line-through'
                }`}
              >
                <img
                  src="/assets/aistudio/Perhubungan_Shield_Emblem_f9b09dd0.png"
                  alt="Pos Pam"
                  className="w-3.5 h-3.5 object-contain shrink-0"
                />
                <span>Pos Pam ({posPamPoints.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setShowHubGroup((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[10px] font-bold backdrop-blur-md border shadow-md transition-colors cursor-pointer whitespace-nowrap ${
                  showHubGroup
                    ? 'bg-white/62 dark:bg-stone-950/62 text-slate-900 dark:text-stone-100 border-white/60 dark:border-stone-700/60 hover:bg-white/80 dark:hover:bg-stone-900/80'
                    : 'bg-slate-200/55 dark:bg-stone-900/45 text-slate-500 dark:text-stone-400 border-white/40 dark:border-stone-700/40 line-through'
                }`}
              >
                <img
                  src="/assets/aistudio/Kementerian_Perhubungan__Kemenhub__Logo_-_Colored_-_zonalogo.com_d4b03d08.png"
                  alt="Simpul"
                  className="w-3.5 h-3.5 object-contain shrink-0"
                />
                <span>Simpul ({dataHubPoints.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setTrafficLayerEnabled((v) => !v)}
                title={
                  tomTomLocked === 'quota'
                    ? 'Kuota harian gratis TomTom tercapai — jalur OSRM & peta dasar tetap aktif'
                    : tomTomKeyPresent
                      ? 'Aktifkan/nonaktifkan jalur koridor & warna lalu lintas TomTom'
                      : 'Aktifkan/nonaktifkan tampilan jalur koridor Banten (OSRM gratis)'
                }
                className={`px-2.5 py-1 rounded-xl text-[10px] font-bold backdrop-blur-md border shadow-md transition-colors cursor-pointer whitespace-nowrap ${
                  trafficLayerEnabled
                    ? 'bg-emerald-600/85 hover:bg-emerald-600 text-white border-emerald-400/60'
                    : 'bg-white/62 dark:bg-stone-950/62 text-slate-700 dark:text-stone-200 border-white/60 dark:border-stone-700/60'
                }`}
              >
                {tomTomLocked === 'quota'
                  ? 'Jalur Aktif (Kuota Lalin Habis)'
                  : trafficLayerEnabled
                    ? 'Jalur & Lalin'
                    : 'Lalin Nonaktif'}
              </button>

              <button
                type="button"
                disabled={bantenTraffic.loading}
                onClick={onRefreshTraffic}
                title="Perbarui informasi lalu lintas koridor Banten"
                className="px-2 py-1 rounded-xl text-[10px] font-bold bg-white/62 dark:bg-stone-950/62 hover:bg-white/85 dark:hover:bg-stone-900/85 text-slate-800 dark:text-stone-100 backdrop-blur-md border border-white/60 dark:border-stone-700/60 shadow-md inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <RefreshCw
                  className={`w-3 h-3 text-[#EA580C] ${
                    bantenTraffic.loading ? 'animate-spin' : ''
                  }`}
                />
                <span className="hidden xl:inline">
                  {bantenTraffic.lastCheckedAt ? bantenTraffic.lastCheckedAt : 'Segarkan'}
                </span>
              </button>
            </div>
          </div>

          {/* Right Translucent Floating Data Nataru Panel */}
          <div className="pointer-events-auto lg:h-full lg:min-h-0 flex">
            <NataruSidebarWidget
              poskos={activePoskos}
              passengerLogs={activeLogs}
              activeOperation={activeOperation}
              posPamCount={posPamPoints.length}
              presentPoskoCount={presentPoskoCount}
              dataHubCount={dataHubPoints.length}
              reportedHubCount={reportedHubCount}
              totalPassengers2026={totalPassengers}
              totalArrivals2026={totalArrivals}
              totalDepartures2026={totalDepartures}
              assignmentsCount={assignments.length}
              bantenTraffic={bantenTraffic}
              canViewPassengerData={!isAuthenticated || canViewPassengerData}
              canAttend={canAttend}
              canInputPassenger={canInputPassenger}
              isAuthenticated={isAuthenticated}
              onOpenNataruTab={onNavigateTab ? () => onNavigateTab('nataru') : undefined}
              onOpenCheckIn={onOpenCheckIn}
              onOpenAddPassenger={onOpenAddPassenger}
              onFocusTrafficPoint={(lat, lng, label) =>
                setFocusTarget({lat, lng, zoom: 13, label})
              }
            />
          </div>
        </div>

        {/* Bottom Translucent Informative Analytics & Hub Cards (Leaves corners clear for Google Maps attribution) */}
        <div className="shrink-0 px-2.5 pt-2 pb-1 lg:h-[214px] xl:h-[230px] lg:pointer-events-none">
          <DashboardBottomAnalytics
            poskos={activePoskos}
            passengerLogs={activeLogs}
            attendances={attendances}
            bantenTraffic={bantenTraffic}
            isAuthenticated={isAuthenticated}
            canViewPassengerData={canViewPassengerData}
            canInputPassenger={canInputPassenger}
            hasActiveOperation={Boolean(activeOperation)}
            onFocusPosko={(lat, lng, label, zoom) =>
              setFocusTarget({lat, lng, zoom: zoom ?? 14, label})
            }
            onNavigateTab={
              onNavigateTab ? (tab) => onNavigateTab(tab) : undefined
            }
            onOpenAddPassenger={onOpenAddPassenger}
          />
        </div>

        {/* Centered Compact Copyright Pill (keeps Google Maps logo & attribution 100% unobstructed in bottom corners) */}
        <footer className="shrink-0 px-4 py-1 flex justify-center lg:pb-1.5 lg:pt-0 lg:pointer-events-none">
          <div className="pointer-events-auto rounded-full bg-white/55 dark:bg-stone-950/55 backdrop-blur-md border border-white/55 dark:border-stone-700/55 px-3.5 py-0.5 text-[10px] font-medium text-slate-700 dark:text-stone-300 shadow-xs">
            © Copyright Diky Wirabuana
          </div>
        </footer>
      </div>
      <OfflineIndicator />
    </div>
  );
}
