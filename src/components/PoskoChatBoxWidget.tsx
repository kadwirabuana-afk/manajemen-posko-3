import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  Camera,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudUpload,
  ExternalLink,
  FileText,
  Flame,
  Globe,
  Image as ImageIcon,
  LocateFixed,
  Lock,
  MapPin,
  MessageCircle,
  Paperclip,
  Radio,
  RefreshCw,
  Reply,
  Search,
  Send,
  Smile,
  Sparkles,
  TrainFront,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  TRAFFIC_CHAT_TEMPLATES,
  getUserDutyRoles,
  hasLiveCameraRequirement,
  isPosPjlType,
  requiresLiveCameraRole,
  type CanonicalDutyCategory,
  type ChatCategory,
  type DutyCategory,
  type Posko,
  type PoskoAssignment,
  type PoskoChatMessage,
  type SessionContact,
  type TrafficSituationCondition,
  type UserBadge,
} from '../types/posko';
import {
  FIELD_LIMITS,
  canAccessChatMessage,
  clampLat,
  clampLng,
  formatChatSenderLabel,
  formatRelativeTimeId,
  getFirstName,
  getUserAssignedPoskos,
  isPatrolOfficerAssignment,
  isSafeHttpsUrl,
  isUserAssignedToPosko,
  resolveChatMessageCategory,
  resolveChatPermissions,
} from '../lib/validation';
import {formatDriveFileSize} from '../lib/googleDrive';
import {
  getTrafficConditionBadgeClass,
  type PoskoChatSendInput,
} from './PoskoChatPopupPanel';

interface PoskoChatBoxWidgetProps {
  isOpen: boolean;
  onToggleOpen: () => void;
  poskos: Posko[];
  assignments: PoskoAssignment[];
  messages: PoskoChatMessage[];
  sessionContacts?: SessionContact[];
  activeOperationId?: string;
  isAuthenticated?: boolean;
  currentUserUid?: string | null;
  userBadge?: UserBadge | null;
  userDisplayName?: string;
  isAdmin?: boolean;
  effectiveDutyCategory?: DutyCategory;
  activeRoles?: CanonicalDutyCategory[];
  driveConnected?: boolean;
  onConnectDrive?: () => Promise<void>;
  onSendMessage?: (input: PoskoChatSendInput) => Promise<void>;
  onDeleteMessage?: (msg: PoskoChatMessage) => Promise<void>;
  onBackupChatToDrive?: (msg: PoskoChatMessage) => Promise<void>;
  backingUpChatId?: string | null;
  onFocusPosko?: (posko: Posko) => void;
  onFocusCoords?: (lat: number, lng: number, label: string) => void;
  onOpenQuickFireReport?: (prefillPosko?: Posko | null) => void;
  onOpenQuickFreightReport?: (prefillPosko?: Posko | null) => void;
  fullScreen?: boolean;
}

const QUICK_EMOJIS = ['👍', '✅', '🚦', '⚠️', '🚨', '📍', '📸', '🙏'];

function getDayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`;
}

function formatDayDividerLabel(date: Date): string {
  const now = new Date();
  const todayKey = getDayKey(now);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const yesterdayKey = getDayKey(yesterday);
  const key = getDayKey(date);
  if (key === todayKey) return 'Hari Ini';
  if (key === yesterdayKey) return 'Kemarin';
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatBubbleTime(msg: PoskoChatMessage, nowMs: number): string {
  return formatRelativeTimeId(msg.createdAt, nowMs);
}

function formatBubbleExactTitle(msg: PoskoChatMessage): string | undefined {
  const date = msg.createdAt?.toDate ? msg.createdAt.toDate() : null;
  if (!date) return undefined;
  return date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function PoskoChatBoxWidget({
  isOpen,
  onToggleOpen,
  poskos,
  assignments,
  messages,
  sessionContacts = [],
  activeOperationId = '',
  isAuthenticated = false,
  currentUserUid = null,
  userBadge = null,
  userDisplayName,
  isAdmin = false,
  effectiveDutyCategory,
  activeRoles,
  driveConnected = false,
  onConnectDrive,
  onSendMessage,
  onDeleteMessage,
  onBackupChatToDrive,
  backingUpChatId = null,
  onFocusPosko,
  onFocusCoords,
  onOpenQuickFireReport,
  onOpenQuickFreightReport,
  fullScreen = false,
}: PoskoChatBoxWidgetProps) {
  const realPoskos = useMemo(
    () => poskos.filter((p) => !p.id.startsWith('preview_')),
    [poskos]
  );

  const assignedPoskos = useMemo(
    () =>
      getUserAssignedPoskos({
        userBadge,
        poskos: realPoskos,
        assignments,
        isAdmin,
      }),
    [userBadge, realPoskos, assignments, isAdmin]
  );

  const resolvedRoles = useMemo(() => {
    if (activeRoles && activeRoles.length > 0) return activeRoles;
    if (userBadge) return getUserDutyRoles(userBadge);
    return effectiveDutyCategory ? [effectiveDutyCategory] : [];
  }, [activeRoles, userBadge, effectiveDutyCategory]);

  const chatPerms = useMemo(
    () =>
      resolveChatPermissions({
        isAdmin,
        roles: resolvedRoles,
        isDisabled: userBadge?.isDisabled,
      }),
    [isAdmin, resolvedRoles, userBadge?.isDisabled]
  );
  const {canDataChat, canLalinChat} = chatPerms;

  const allowedCategories = useMemo<ChatCategory[]>(() => {
    const list: ChatCategory[] = [];
    if (chatPerms.canGlobalChat || !isAuthenticated) list.push('global');
    if (chatPerms.canDataChat) list.push('grup_data');
    if (chatPerms.canLalinChat) list.push('grup_lalin');
    if (chatPerms.canPrivateChat) list.push('pribadi');
    return list.length > 0 ? list : ['global'];
  }, [chatPerms, isAuthenticated]);

  const [selectedCategory, setSelectedCategory] = useState<ChatCategory>(() => {
    if (chatPerms.canDataChat && !chatPerms.canLalinChat) return 'grup_data';
    if (chatPerms.canLalinChat && !chatPerms.canDataChat) return 'grup_lalin';
    return 'global';
  });
  const [selectedContactUid, setSelectedContactUid] = useState<string | null>(null);
  const [contactSearchQuery, setContactSearchQuery] = useState<string>('');

  useEffect(() => {
    if (!allowedCategories.includes(selectedCategory)) {
      setSelectedCategory(allowedCategories[0] || 'global');
    }
  }, [allowedCategories, selectedCategory]);

  // Selected room filter inside Grup Lalin: 'ALL' or specific poskoId
  const [selectedRoomId, setSelectedRoomId] = useState<string>('ALL');
  // Target Posko when composer sends from 'ALL' view (Admin picks any; Officer locked to assigned)
  const [targetPoskoId, setTargetPoskoId] = useState<string>('');
  const [selectedCondition, setSelectedCondition] =
    useState<TrafficSituationCondition>('Lancar');
  const [selectedTemplateLabel, setSelectedTemplateLabel] = useState<string>('');
  const [draftMessage, setDraftMessage] = useState<string>('');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const [replyTarget, setReplyTarget] = useState<{
    id: string;
    senderLabel: string;
    snippet: string;
    poskoId: string;
  } | null>(null);
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [attachmentPreviewUrl, setAttachmentPreviewUrl] = useState<string>('');
  const [pinGps, setPinGps] = useState(false);
  const [gpsCoords, setGpsCoords] = useState<{lat: number; lng: number} | null>(null);
  const [locatingGps, setLocatingGps] = useState(false);
  const [showTemplatesTray, setShowTemplatesTray] = useState(false);
  const [showEmojiTray, setShowEmojiTray] = useState(false);
  const [showSearchBar, setShowSearchBar] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<'environment' | 'user'>('environment');
  const [cameraBusy, setCameraBusy] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<{
    src: string;
    caption: string;
    driveUrl?: string;
  } | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadByCategory, setUnreadByCategory] = useState<Record<ChatCategory, number>>({
    global: 0,
    grup_data: 0,
    grup_lalin: 0,
    pribadi: 0,
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const feedEndRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const seenMsgIdsRef = useRef<Set<string>>(new Set());
  const initializedUnreadRef = useRef(false);

  // Sync default room for Posko user on initial load / assignment updates
  useEffect(() => {
    if (isAdmin) {
      if (!targetPoskoId && realPoskos.length > 0) {
        setTargetPoskoId(realPoskos[0].id);
      }
      return;
    }
    if (assignedPoskos.length > 0) {
      setSelectedRoomId((prev) =>
        prev === 'ALL' || !realPoskos.some((p) => p.id === prev)
          ? assignedPoskos[0].id
          : prev
      );
      setTargetPoskoId(assignedPoskos[0].id);
    } else {
      setTargetPoskoId('');
    }
  }, [isAdmin, assignedPoskos, realPoskos, targetPoskoId]);

  const accessibleMessages = useMemo(
    () =>
      messages.filter((msg) =>
        canAccessChatMessage({
          msg,
          currentUserUid,
          isAdmin,
          canDataChat,
          canLalinChat,
          canUseChat: chatPerms.canUseChat,
        })
      ),
    [messages, currentUserUid, isAdmin, canDataChat, canLalinChat, chatPerms.canUseChat]
  );

  // Active session contacts (excluding current user)
  const activeOtherContacts = useMemo(() => {
    const map = new Map<string, SessionContact>();
    for (const c of sessionContacts) {
      if (!c.isActive || !c.uid || c.uid === currentUserUid) continue;
      if (activeOperationId && c.operationId && c.operationId !== activeOperationId) continue;
      map.set(c.uid, c);
    }
    // Also synthesize from recent DM participants if someone sent a message before presence refreshed
    for (const msg of accessibleMessages) {
      if (resolveChatMessageCategory(msg) !== 'pribadi') continue;
      const otherUid =
        msg.senderUid === currentUserUid ? msg.recipientUid || '' : msg.senderUid;
      const otherName =
        msg.senderUid === currentUserUid ? msg.recipientName || 'Petugas' : msg.senderName;
      if (otherUid && otherUid !== currentUserUid && !map.has(otherUid)) {
        map.set(otherUid, {
          uid: otherUid,
          operationId: msg.operationId || activeOperationId,
          displayName: otherName,
          firstName: getFirstName(otherName),
          roleLabel: msg.senderUid === currentUserUid ? 'Petugas Aktif' : msg.senderRoleLabel,
          poskoId: msg.poskoId,
          poskoCode: msg.senderUid === currentUserUid ? '' : msg.senderPoskoCode || msg.poskoCode,
          poskoName: msg.poskoName,
          canDataChat: false,
          canLalinChat: false,
          isAdmin: false,
          isActive: true,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      a.displayName.localeCompare(b.displayName, 'id-ID')
    );
  }, [sessionContacts, currentUserUid, activeOperationId, accessibleMessages]);

  const selectedContact = useMemo(
    () => activeOtherContacts.find((c) => c.uid === selectedContactUid) || null,
    [activeOtherContacts, selectedContactUid]
  );

  // Per-contact latest DM summary
  const dmSummaryByUid = useMemo(() => {
    const map = new Map<string, {lastMsg: PoskoChatMessage; lastTimeMs: number}>();
    for (const msg of accessibleMessages) {
      if (resolveChatMessageCategory(msg) !== 'pribadi') continue;
      const partnerUid =
        msg.senderUid === currentUserUid ? msg.recipientUid || '' : msg.senderUid;
      if (!partnerUid) continue;
      const timeMs = msg.createdAt?.toMillis?.() || 0;
      const prev = map.get(partnerUid);
      if (!prev || timeMs >= prev.lastTimeMs) {
        map.set(partnerUid, {lastMsg: msg, lastTimeMs: timeMs});
      }
    }
    return map;
  }, [accessibleMessages, currentUserUid]);

  const filteredContacts = useMemo(() => {
    const q = contactSearchQuery.trim().toLowerCase();
    const list = q
      ? activeOtherContacts.filter((c) => {
          const hay = `${c.displayName} ${c.roleLabel} ${c.poskoCode || ''} ${
            c.poskoName || ''
          }`.toLowerCase();
          return hay.includes(q);
        })
      : activeOtherContacts;
    return [...list].sort((a, b) => {
      const timeA = dmSummaryByUid.get(a.uid)?.lastTimeMs || 0;
      const timeB = dmSummaryByUid.get(b.uid)?.lastTimeMs || 0;
      if (timeA !== timeB) return timeB - timeA;
      return a.displayName.localeCompare(b.displayName, 'id-ID');
    });
  }, [activeOtherContacts, contactSearchQuery, dmSummaryByUid]);

  // Unread counter while box is collapsed or viewing another category
  useEffect(() => {
    if (!initializedUnreadRef.current) {
      seenMsgIdsRef.current = new Set(accessibleMessages.map((m) => m.id));
      initializedUnreadRef.current = true;
      return;
    }

    let newlyArrived = 0;
    const catDelta: Record<ChatCategory, number> = {
      global: 0,
      grup_data: 0,
      grup_lalin: 0,
      pribadi: 0,
    };

    for (const msg of accessibleMessages) {
      if (!seenMsgIdsRef.current.has(msg.id)) {
        seenMsgIdsRef.current.add(msg.id);
        if (msg.senderUid !== currentUserUid) {
          const cat = resolveChatMessageCategory(msg);
          if (!isOpen) {
            newlyArrived += 1;
            catDelta[cat] += 1;
          } else if (cat !== selectedCategory) {
            catDelta[cat] += 1;
          }
        }
      }
    }

    if (newlyArrived > 0 && !isOpen) {
      setUnreadCount((c) => c + newlyArrived);
    }
    if (
      catDelta.global > 0 ||
      catDelta.grup_data > 0 ||
      catDelta.grup_lalin > 0 ||
      catDelta.pribadi > 0
    ) {
      setUnreadByCategory((prev) => ({
        global: prev.global + catDelta.global,
        grup_data: prev.grup_data + catDelta.grup_data,
        grup_lalin: prev.grup_lalin + catDelta.grup_lalin,
        pribadi: prev.pribadi + catDelta.pribadi,
      }));
    }
  }, [accessibleMessages, isOpen, currentUserUid, selectedCategory]);

  useEffect(() => {
    if (isOpen) {
      setUnreadCount(0);
      setUnreadByCategory((prev) => ({...prev, [selectedCategory]: 0}));
    }
  }, [isOpen, selectedCategory]);

  // Create and revoke object preview URL for attached image
  useEffect(() => {
    if (!attachmentFile || !attachmentFile.type.startsWith('image/')) {
      setAttachmentPreviewUrl('');
      return;
    }
    const url = URL.createObjectURL(attachmentFile);
    setAttachmentPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [attachmentFile]);

  const sortedMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...accessibleMessages]
      .filter((msg) => {
        const msgCat = resolveChatMessageCategory(msg);
        if (msgCat !== selectedCategory) return false;
        if (selectedCategory === 'pribadi') {
          if (!selectedContactUid || !currentUserUid) return false;
          const isMatch =
            (msg.senderUid === currentUserUid && msg.recipientUid === selectedContactUid) ||
            (msg.senderUid === selectedContactUid && msg.recipientUid === currentUserUid);
          if (!isMatch) return false;
        } else if (
          selectedCategory === 'grup_lalin' &&
          selectedRoomId !== 'ALL' &&
          msg.poskoId !== selectedRoomId
        ) {
          return false;
        }
        if (q) {
          const sender = formatChatSenderLabel(msg).toLowerCase();
          const haystack = `${msg.message} ${sender} ${msg.poskoCode} ${msg.poskoName} ${
            msg.attachmentName || ''
          }`.toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0));
  }, [
    accessibleMessages,
    selectedCategory,
    selectedContactUid,
    currentUserUid,
    selectedRoomId,
    searchQuery,
  ]);

  useEffect(() => {
    if (isOpen) {
      feedEndRef.current?.scrollIntoView({behavior: 'smooth', block: 'end'});
    }
  }, [isOpen, sortedMessages.length, selectedRoomId, selectedCategory, selectedContactUid]);

  const activeTemplateGroup = useMemo(
    () =>
      TRAFFIC_CHAT_TEMPLATES.find((g) => g.condition === selectedCondition) ||
      TRAFFIC_CHAT_TEMPLATES[0],
    [selectedCondition]
  );

  // Fallback synthetic posko only used for Chat Pribadi when operation has 0 poskos yet
  const fallbackDmPosko = useMemo<Posko | null>(() => {
    if (realPoskos.length > 0) return realPoskos[0];
    if (!activeOperationId) return null;
    return {
      id: 'dm_session',
      operationId: activeOperationId,
      code: 'SESI',
      name: 'Sesi Operasi Aktif',
      type: 'Pos Pam',
      corridor: 'Dishub Banten',
      lat: -6.12,
      lng: 106.15,
      radiusMeters: 100,
      targetPersonnel: 1,
      commanderName: 'Admin Posko',
      isActive: true,
      ownerUid: currentUserUid || 'system',
    };
  }, [realPoskos, activeOperationId, currentUserUid]);

  // Determine which Posko a message will be sent to
  const activeSendPosko = useMemo(() => {
    if (selectedCategory === 'grup_lalin') {
      if (selectedRoomId !== 'ALL') {
        return realPoskos.find((p) => p.id === selectedRoomId) || null;
      }
      if (isAdmin) {
        return realPoskos.find((p) => p.id === targetPoskoId) || realPoskos[0] || null;
      }
      return assignedPoskos.find((p) => p.id === targetPoskoId) || assignedPoskos[0] || null;
    }
    if (selectedCategory === 'global' || selectedCategory === 'grup_data') {
      return assignedPoskos[0] || realPoskos[0] || null;
    }
    return assignedPoskos[0] || fallbackDmPosko;
  }, [
    selectedCategory,
    selectedRoomId,
    realPoskos,
    isAdmin,
    targetPoskoId,
    assignedPoskos,
    fallbackDmPosko,
  ]);

  const canSendInActivePosko = useMemo(() => {
    if (!isAuthenticated || !onSendMessage) return false;
    if (selectedCategory === 'pribadi') {
      return Boolean(selectedContact && activeSendPosko && chatPerms.canPrivateChat);
    }
    if (!activeSendPosko) return false;
    if (selectedCategory === 'global') {
      return isAdmin || chatPerms.canGlobalChat;
    }
    if (selectedCategory === 'grup_data') {
      return isAdmin || canDataChat;
    }
    // grup_lalin
    if (isAdmin) return true;
    if (!canLalinChat) return false;
    return isUserAssignedToPosko({
      poskoId: activeSendPosko.id,
      userBadge,
      poskos: realPoskos,
      assignments,
      isAdmin: false,
    });
  }, [
    isAuthenticated,
    onSendMessage,
    selectedCategory,
    selectedContact,
    activeSendPosko,
    chatPerms,
    isAdmin,
    canDataChat,
    canLalinChat,
    userBadge,
    realPoskos,
    assignments,
  ]);

  const isPatrolOfficer = useMemo(
    () =>
      effectiveDutyCategory === 'Petugas Patroli' ||
      assignments.some((a) => isPatrolOfficerAssignment(userBadge, a)),
    [effectiveDutyCategory, assignments, userBadge]
  );

  const mustUseLiveCamera = useMemo(
    () =>
      !isAdmin &&
      (effectiveDutyCategory
        ? requiresLiveCameraRole(effectiveDutyCategory)
        : hasLiveCameraRequirement(userBadge)),
    [isAdmin, effectiveDutyCategory, userBadge]
  );

  const forceLiveGps = isPatrolOfficer || mustUseLiveCamera;

  const isPjlSendTarget = useMemo(
    () =>
      Boolean(
        (activeSendPosko && isPosPjlType(activeSendPosko.type)) ||
          effectiveDutyCategory === 'Petugas PJL'
      ),
    [activeSendPosko, effectiveDutyCategory]
  );

  useEffect(() => {
    setSelectedCondition(isPjlSendTarget ? 'Kereta Lewat' : 'Lancar');
  }, [activeSendPosko?.id, isPjlSendTarget]);

  const stopLiveCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraOpen(false);
  };

  useEffect(() => {
    if (!isOpen) {
      stopLiveCamera();
    }
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [isOpen]);

  const activeCorridorLabel = useMemo(() => {
    if (!activeSendPosko) return '';
    const matched = assignments.find(
      (a) => a.poskoId === activeSendPosko.id && isPatrolOfficerAssignment(userBadge, a)
    );
    return matched?.patrolCorridorName || activeSendPosko.corridor;
  }, [activeSendPosko, assignments, userBadge]);

  const captureReportGps = async (): Promise<{lat: number; lng: number} | null> => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setSendError('Perangkat tidak mendukung GPS lokasi langsung.');
      return null;
    }
    setLocatingGps(true);
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 8000,
          maximumAge: 15000,
        });
      });
      const coords = {
        lat: clampLat(pos.coords.latitude),
        lng: clampLng(pos.coords.longitude),
      };
      setGpsCoords(coords);
      return coords;
    } catch {
      setSendError('Gagal membaca GPS perangkat untuk laporan lapangan.');
      return null;
    } finally {
      setLocatingGps(false);
    }
  };

  useEffect(() => {
    if (forceLiveGps) {
      setPinGps(true);
      if (isOpen && !gpsCoords) {
        void captureReportGps();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [forceLiveGps, isOpen]);

  const startLiveCamera = async (facing: 'environment' | 'user' = cameraFacing) => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setSendError('Browser tidak mendukung akses kamera langsung.');
      return;
    }
    setCameraBusy(true);
    setSendError(null);
    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {facingMode: {ideal: facing}},
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      window.requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => undefined);
        }
      });
    } catch {
      setSendError('Izin kamera ditolak. Foto wajib diambil dari kamera langsung.');
      stopLiveCamera();
    } finally {
      setCameraBusy(false);
    }
  };

  const captureLivePhoto = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setSendError('Kamera belum siap. Tunggu sesaat lalu coba lagi.');
      return;
    }
    const maxW = 1080;
    const scale = video.videoWidth > maxW ? maxW / video.videoWidth : 1;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.8)
    );
    if (!blob) {
      setSendError('Gagal memproses foto kamera langsung.');
      return;
    }
    const file = new File([blob], `kamera_langsung_${Date.now()}.jpg`, {
      type: 'image/jpeg',
    });
    setAttachmentFile(file);
    setPinGps(true);
    if (!gpsCoords) {
      void captureReportGps();
    }
    stopLiveCamera();
    setSendError(null);
  };

  // Self display badge formatted as "<Nama Depan> · <Nomor Posko>"
  const currentUserShortBadge = useMemo(() => {
    const first = getFirstName(userBadge?.displayName || userDisplayName);
    if (isAdmin) return `${first} · ADMIN`;
    if (assignedPoskos.length > 0) return `${first} · ${assignedPoskos[0].code}`;
    return `${first} · NON-POS`;
  }, [userBadge?.displayName, userDisplayName, isAdmin, assignedPoskos]);

  const handlePickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || mustUseLiveCamera) return;
    if (file.size > FIELD_LIMITS.chatAttachmentSizeMax) {
      setSendError('Ukuran file lampiran maksimal 25 MB.');
      return;
    }
    setAttachmentFile(file);
    setSendError(null);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!onSendMessage || sending || !activeSendPosko || !canSendInActivePosko) return;

    const trimmed = draftMessage.trim();
    if (trimmed.length < FIELD_LIMITS.chatMessageMin && !attachmentFile) {
      setSendError('Ketik pesan atau lampirkan foto/file terlebih dahulu.');
      return;
    }

    setSending(true);
    setSendError(null);
    try {
      let reportCoords = gpsCoords;
      if (pinGps && !reportCoords) {
        reportCoords = await captureReportGps();
      }
      await onSendMessage({
        posko: activeSendPosko,
        chatCategory: selectedCategory,
        ...(selectedCategory === 'pribadi' && selectedContact
          ? {
              recipientUid: selectedContact.uid,
              recipientName: selectedContact.displayName,
            }
          : {}),
        condition: selectedCondition,
        templateLabel:
          selectedTemplateLabel ||
          (attachmentFile
            ? 'Lampiran File'
            : selectedCategory === 'pribadi'
              ? 'Chat Pribadi'
              : selectedCategory === 'grup_data'
                ? 'Grup Data'
                : selectedCategory === 'global'
                  ? 'Global Grup'
                  : 'Chat Posko'),
        message: trimmed,
        replyTo: replyTarget
          ? {
              id: replyTarget.id,
              senderLabel: replyTarget.senderLabel,
              snippet: replyTarget.snippet,
            }
          : null,
        attachmentFile,
        ...(pinGps && reportCoords
          ? {
              reportLat: reportCoords.lat,
              reportLng: reportCoords.lng,
              ...(activeCorridorLabel ? {corridorName: activeCorridorLabel} : {}),
            }
          : {}),
      });
      setDraftMessage('');
      setSelectedTemplateLabel('');
      setReplyTarget(null);
      setAttachmentFile(null);
      setShowTemplatesTray(false);
      setShowEmojiTray(false);
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Gagal mengirim pesan chat.');
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (msg: PoskoChatMessage) => {
    if (!onDeleteMessage || deletingId) return;
    setDeletingId(msg.id);
    try {
      await onDeleteMessage(msg);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  const latestMessage = accessibleMessages[accessibleMessages.length - 1];

  if (fullScreen && !isOpen) {
    return null;
  }

  return (
    <>
      <div
        className={
          fullScreen
            ? 'fixed inset-0 z-50 flex flex-col bg-[#ECE5DD] dark:bg-[#0E0D0C]'
            : 'pointer-events-auto flex flex-col items-start max-w-full'
        }
      >
        {!isOpen ? (
          /* COLLAPSED COMPACT TRANSLUCENT TRIGGER BAR UNDER MENU */
          <button
            type="button"
            onClick={onToggleOpen}
            aria-expanded={false}
            aria-label="Buka kotak chat posko"
            className="h-9 pl-2.5 pr-3 rounded-2xl bg-white/68 dark:bg-stone-950/68 hover:bg-white/86 dark:hover:bg-stone-900/86 backdrop-blur-md border border-white/65 dark:border-stone-700/65 shadow-lg inline-flex items-center gap-2 text-xs text-slate-900 dark:text-stone-100 transition-all cursor-pointer max-w-[calc(100vw-1.5rem)]"
          >
            <span className="relative w-6 h-6 rounded-full bg-[#128C7E] text-white inline-flex items-center justify-center shrink-0 shadow-xs">
              <MessageCircle className="w-3.5 h-3.5" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#EA580C] text-white text-[9px] font-bold inline-flex items-center justify-center border border-white dark:border-stone-900">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </span>

            <span className="font-bold whitespace-nowrap">Chat Posko</span>

            {isAuthenticated && (
              <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-500/15 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-500/25 text-[10px] font-bold whitespace-nowrap">
                {currentUserShortBadge}
              </span>
            )}

            {latestMessage && (
              <span className="hidden md:inline text-[11px] text-slate-600 dark:text-stone-400 truncate max-w-[155px]">
                {formatChatSenderLabel(latestMessage)}:{' '}
                {latestMessage.message || latestMessage.attachmentName}
              </span>
            )}

            <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#128C7E] dark:text-emerald-400 whitespace-nowrap shrink-0 ml-0.5">
              <span>Buka</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </span>
          </button>
        ) : (
          /* EXPANDED TRANSLUCENT WHATSAPP-STYLE CHAT BOX OR FULL-PAGE MOBILE CHAT */
          <section
            aria-label="Kotak Chat Posko dan Admin"
            data-map-obstruction={fullScreen ? undefined : 'left'}
            className={
              fullScreen
                ? 'flex-1 min-h-0 w-full flex flex-col bg-white/95 dark:bg-stone-950 overflow-hidden'
                : 'w-[345px] sm:w-[385px] max-w-[calc(100vw-1.25rem)] h-[min(430px,calc(100vh-320px))] min-h-[300px] flex flex-col rounded-2xl bg-white/74 dark:bg-stone-950/76 backdrop-blur-xl border border-white/70 dark:border-stone-700/70 shadow-2xl overflow-hidden'
            }
          >
            {/* Header Bar (WhatsApp-inspired bar) */}
            <div
              className={`px-3 ${
                fullScreen ? 'pt-safe pb-2.5' : 'py-2'
              } bg-[#075E54]/92 dark:bg-[#0B3B36]/95 backdrop-blur-md text-white flex items-center justify-between gap-2 shrink-0`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {fullScreen && (
                  <button
                    type="button"
                    onClick={onToggleOpen}
                    aria-label="Kembali dari halaman chat"
                    className="w-8 h-8 rounded-full hover:bg-white/15 inline-flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                )}
                <div className="w-8 h-8 rounded-full bg-[#25D366] text-slate-950 inline-flex items-center justify-center shrink-0">
                  <MessageCircle className="w-4 h-4" />
                </div>
                <div className="min-w-0 leading-tight">
                  <div className="text-xs sm:text-sm font-bold truncate flex items-center gap-1.5">
                    <span>Chat Posko &amp; Admin</span>
                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-full bg-white/20 text-white shrink-0">
                      {sortedMessages.length}
                    </span>
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-emerald-100 truncate">
                    {isAuthenticated ? currentUserShortBadge : 'Mode Pratinjau'}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {isAuthenticated && onOpenQuickFreightReport && (
                  <button
                    type="button"
                    onClick={() => onOpenQuickFreightReport(activeSendPosko)}
                    title="Catat Lintasan KA Barang atau Langsiran Khusus"
                    className="h-8 px-2 rounded-full bg-amber-600 hover:bg-amber-500 text-white border border-yellow-300/60 text-[10px] font-extrabold inline-flex items-center gap-1 cursor-pointer shadow-xs"
                  >
                    <TrainFront className="w-3.5 h-3.5 text-yellow-200" />
                    <span className={fullScreen ? 'inline' : 'hidden sm:inline'}>KA Barang</span>
                  </button>
                )}

                {isAuthenticated && onOpenQuickFireReport && (
                  <button
                    type="button"
                    onClick={() => onOpenQuickFireReport(activeSendPosko)}
                    title="Kirim Laporan Cepat Kebakaran dengan Geotag Lokasi"
                    className="h-8 px-2 rounded-full bg-red-600 hover:bg-red-500 text-white border border-red-300/60 text-[10px] font-extrabold inline-flex items-center gap-1 cursor-pointer shadow-xs"
                  >
                    <Flame className="w-3.5 h-3.5 text-amber-200" />
                    <span className={fullScreen ? 'inline' : 'hidden sm:inline'}>Kebakaran</span>
                  </button>
                )}

                {isAuthenticated && onConnectDrive && (
                  <button
                    type="button"
                    onClick={() => void onConnectDrive()}
                    title={
                      driveConnected
                        ? 'Google Drive terhubung — lampiran file chat dicadangkan otomatis ke folder absensi'
                        : 'Hubungkan Google Drive agar file chat otomatis terbackup ke folder dokumentasi & absensi'
                    }
                    className={`h-8 px-2.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                      driveConnected
                        ? 'bg-emerald-400/25 text-emerald-100 border border-emerald-300/40'
                        : 'bg-amber-400/90 hover:bg-amber-400 text-slate-950'
                    }`}
                  >
                    <Cloud className="w-3.5 h-3.5" />
                    <span className={fullScreen ? 'inline' : 'hidden sm:inline'}>
                      {driveConnected ? 'Drive Aktif' : 'Backup Drive'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setShowSearchBar((v) => !v);
                    if (showSearchBar) setSearchQuery('');
                  }}
                  aria-label="Cari pesan chat"
                  className="w-8 h-8 rounded-full hover:bg-white/15 inline-flex items-center justify-center cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={onToggleOpen}
                  aria-label="Tutup halaman chat"
                  className="h-8 px-2.5 rounded-full bg-white/15 hover:bg-white/25 text-[11px] font-bold inline-flex items-center gap-0.5 cursor-pointer"
                >
                  <span>Tutup</span>
                  {fullScreen ? (
                    <X className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronUp className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            {/* 4-Category Role-Scoped Switcher Bar */}
            <div className="px-2 py-1.5 bg-[#064E46]/95 dark:bg-[#092E2A]/95 border-b border-white/10 grid grid-cols-2 sm:flex sm:flex-wrap gap-1 shrink-0">
              {allowedCategories.map((cat) => {
                const isActiveCat = selectedCategory === cat;
                const badgeCount = unreadByCategory[cat] || 0;
                const label =
                  cat === 'global'
                    ? 'Global Grup'
                    : cat === 'grup_data'
                      ? 'Grup Data'
                      : cat === 'grup_lalin'
                        ? 'Gatur Lalin'
                        : 'Chat Pribadi';
                const IconComp =
                  cat === 'global'
                    ? Globe
                    : cat === 'grup_data'
                      ? BarChart3
                      : cat === 'grup_lalin'
                        ? Radio
                        : UserCheck;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(cat);
                      setReplyTarget(null);
                      setSendError(null);
                    }}
                    className={`h-7 px-2 rounded-lg text-[10.5px] font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                      isActiveCat
                        ? 'bg-[#25D366] text-slate-950 shadow-xs'
                        : 'bg-white/12 text-white/90 hover:bg-white/20'
                    }`}
                  >
                    <IconComp className="w-3 h-3 shrink-0" />
                    <span className="truncate">{label}</span>
                    {badgeCount > 0 && !isActiveCat && (
                      <span className="min-w-[15px] h-[15px] px-1 rounded-full bg-[#EA580C] text-white text-[9px] font-extrabold inline-flex items-center justify-center">
                        {badgeCount > 99 ? '99+' : badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Category Context Bar + Optional Posko Room Filter / Contact Header + Search Bar */}
            <div className="px-2.5 py-1.5 bg-white/55 dark:bg-stone-900/55 border-b border-slate-200/60 dark:border-stone-800/70 space-y-1.5 shrink-0">
              {selectedCategory === 'grup_lalin' && (
                <div className="flex items-center gap-1.5">
                  <select
                    aria-label="Pilih ruang chat posko"
                    value={selectedRoomId}
                    onChange={(e) => {
                      const next = e.target.value;
                      setSelectedRoomId(next);
                      if (next !== 'ALL') {
                        const found = realPoskos.find((p) => p.id === next);
                        if (found && onFocusPosko) {
                          onFocusPosko(found);
                        }
                      }
                    }}
                    className="flex-1 min-w-0 h-7 px-2 rounded-lg text-[11px] font-semibold bg-white/80 dark:bg-stone-800/85 border border-slate-200/80 dark:border-stone-700 text-slate-900 dark:text-stone-100 focus:outline-none cursor-pointer"
                  >
                    <option value="ALL">
                      Semua Pos Gatur Lalin (
                      {accessibleMessages.filter((m) => resolveChatMessageCategory(m) === 'grup_lalin').length}
                      )
                    </option>
                    {assignedPoskos.length > 0 && !isAdmin && (
                      <optgroup label="Titik Penugasan Anda">
                        {assignedPoskos.map((p) => (
                          <option key={p.id} value={p.id}>
                            ★ {p.code} · {p.name}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    <optgroup label={isAdmin ? 'Pilih Posko' : 'Posko Lainnya (Baca Saja)'}>
                      {realPoskos
                        .filter((p) => isAdmin || !assignedPoskos.some((ap) => ap.id === p.id))
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.code} · {p.name}
                          </option>
                        ))}
                    </optgroup>
                  </select>

                  {selectedRoomId === 'ALL' &&
                    ((isAdmin && realPoskos.length > 0) ||
                      (!isAdmin && assignedPoskos.length > 1)) && (
                      <select
                        aria-label="Tujuan Posko saat mengirim dari Semua Posko"
                        value={targetPoskoId}
                        onChange={(e) => setTargetPoskoId(e.target.value)}
                        className="max-w-[120px] h-7 px-2 rounded-lg text-[10px] font-bold bg-emerald-50/90 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 focus:outline-none cursor-pointer"
                      >
                        {(isAdmin ? realPoskos : assignedPoskos).map((p) => (
                          <option key={p.id} value={p.id}>
                            Kirim: {p.code}
                          </option>
                        ))}
                      </select>
                    )}
                </div>
              )}

              {selectedCategory === 'grup_data' && (
                <div className="flex items-center justify-between gap-2 text-[10.5px] font-semibold text-sky-900 dark:text-sky-200">
                  <span className="truncate">
                    Grup Data · Petugas Simpul, Pengolah Data &amp; BKO
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-sky-100 dark:bg-sky-950/70 text-sky-800 dark:text-sky-300 shrink-0 font-mono">
                    {activeOtherContacts.filter((c) => c.canDataChat).length + (canDataChat ? 1 : 0)} aktif
                  </span>
                </div>
              )}

              {selectedCategory === 'global' && (
                <div className="flex items-center justify-between gap-2 text-[10.5px] font-semibold text-emerald-900 dark:text-emerald-200">
                  <span className="truncate">
                    Global Grup · Seluruh Petugas Aktif Sesi Operasi
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 shrink-0 font-mono inline-flex items-center gap-1">
                    <Users className="w-3 h-3" />
                    <span>{activeOtherContacts.length + (isAuthenticated ? 1 : 0)} aktif</span>
                  </span>
                </div>
              )}

              {selectedCategory === 'pribadi' && (
                selectedContact ? (
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedContactUid(null);
                        setReplyTarget(null);
                      }}
                      className="h-7 px-2 rounded-lg bg-white/90 dark:bg-stone-800 border border-slate-200 dark:border-stone-700 text-[10.5px] font-bold text-slate-800 dark:text-stone-100 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <ArrowLeft className="w-3 h-3" />
                      <span>Kontak</span>
                    </button>
                    <div className="min-w-0 flex-1 text-right">
                      <div className="text-[11px] font-bold text-slate-900 dark:text-stone-100 truncate">
                        {selectedContact.displayName}
                      </div>
                      <div className="text-[9.5px] text-slate-600 dark:text-stone-400 truncate">
                        {selectedContact.roleLabel}
                        {selectedContact.poskoCode ? ` · ${selectedContact.poskoCode}` : ''}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="relative">
                    <input
                      type="text"
                      value={contactSearchQuery}
                      onChange={(e) => setContactSearchQuery(e.target.value)}
                      placeholder={`Cari ${activeOtherContacts.length} kontak aktif sesi operasi...`}
                      className="w-full h-7 pl-2.5 pr-7 text-[11px] rounded-lg bg-white/90 dark:bg-stone-800 border border-slate-200 dark:border-stone-700 text-slate-900 dark:text-stone-100 focus:outline-none"
                    />
                    {contactSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setContactSearchQuery('')}
                        aria-label="Bersihkan pencarian kontak"
                        className="absolute right-1.5 top-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )
              )}

              {showSearchBar && (selectedCategory !== 'pribadi' || Boolean(selectedContact)) && (
                <div className="relative">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama depan, nomor posko, pesan, atau file..."
                    className="w-full h-7 pl-2.5 pr-7 text-[11px] rounded-lg bg-white/90 dark:bg-stone-800 border border-slate-200 dark:border-stone-700 text-slate-900 dark:text-stone-100 focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Bersihkan pencarian"
                      className="absolute right-1.5 top-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* WhatsApp-style Message Feed OR Active Session Contact Picker */}
            <div className="flex-1 min-h-0 overflow-y-auto px-2.5 py-2 space-y-2 bg-[#ECE5DD]/45 dark:bg-stone-900/45">
              {selectedCategory === 'pribadi' && !selectedContact ? (
                filteredContacts.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center px-4 py-6 text-slate-600 dark:text-stone-400 space-y-1.5">
                    <Users className="w-6 h-6 text-[#128C7E]/70" />
                    <div className="text-xs font-semibold">Belum ada kontak aktif di sesi ini</div>
                    <p className="text-[11px] leading-snug">
                      Kontak otomatis muncul dari petugas yang aktif pada sesi kegiatan operasi yang sedang berlangsung.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:text-stone-400 px-1">
                      Kontak Aktif Sesi Operasi ({filteredContacts.length})
                    </div>
                    {filteredContacts.map((contact) => {
                      const summary = dmSummaryByUid.get(contact.uid);
                      const lastMsg = summary?.lastMsg;
                      return (
                        <button
                          key={contact.uid}
                          type="button"
                          onClick={() => {
                            setSelectedContactUid(contact.uid);
                            setReplyTarget(null);
                            setSendError(null);
                          }}
                          className="w-full text-left p-2 rounded-xl bg-white/90 dark:bg-stone-900/90 hover:bg-emerald-50/90 dark:hover:bg-emerald-950/40 border border-slate-200/80 dark:border-stone-800 flex items-center gap-2.5 transition-colors cursor-pointer"
                        >
                          <div className="relative w-9 h-9 rounded-full bg-[#128C7E] text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                            {getFirstName(contact.displayName).slice(0, 2).toUpperCase()}
                            <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-white dark:border-stone-900" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-slate-900 dark:text-stone-100 truncate">
                                {contact.displayName}
                              </span>
                              {lastMsg && (
                                <span className="text-[9.5px] font-mono text-slate-500 dark:text-stone-400 shrink-0">
                                  {formatBubbleTime(lastMsg, nowMs)}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 text-[10px] text-slate-600 dark:text-stone-400 truncate">
                              <span className="px-1.5 py-0.2 rounded bg-slate-100 dark:bg-stone-800 font-semibold text-slate-700 dark:text-stone-300 shrink-0">
                                {contact.roleLabel}
                              </span>
                              {contact.poskoCode && (
                                <span className="font-mono text-[#128C7E] dark:text-emerald-400 shrink-0">
                                  {contact.poskoCode}
                                </span>
                              )}
                            </div>
                            {lastMsg && (
                              <div className="text-[10.5px] text-slate-600 dark:text-stone-300 truncate mt-0.5">
                                {lastMsg.senderUid === currentUserUid ? 'Anda: ' : ''}
                                {lastMsg.message || lastMsg.attachmentName}
                              </div>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )
              ) : sortedMessages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center px-4 py-6 text-slate-600 dark:text-stone-400 space-y-1.5">
                  <MessageCircle className="w-6 h-6 text-[#128C7E]/70" />
                  <div className="text-xs font-semibold">Belum ada percakapan</div>
                  <p className="text-[11px] leading-snug">
                    {selectedCategory === 'pribadi' && selectedContact
                      ? `Mulai chat pribadi dengan ${selectedContact.displayName}.`
                      : selectedCategory === 'grup_data'
                        ? 'Kirim koordinasi pendataan penumpang & simpul di Grup Data.'
                        : selectedCategory === 'global'
                          ? 'Kirim pesan koordinasi lintas peran ke seluruh petugas aktif.'
                          : selectedRoomId === 'ALL'
                            ? 'Kirim pesan, foto situasi, atau file laporan gatur lalin di sini.'
                            : 'Belum ada pesan atau laporan di ruang posko ini.'}
                  </p>
                </div>
              ) : (
                sortedMessages.map((msg, idx) => {
                  const isOwn = Boolean(currentUserUid && msg.senderUid === currentUserUid);
                  const canDelete = Boolean(onDeleteMessage && (isAdmin || isOwn));
                  const senderLabel = formatChatSenderLabel(msg);
                  const isAdminSender =
                    msg.senderPoskoCode === 'ADMIN' || msg.senderRoleLabel === 'Admin Posko';
                  const hasDriveLink = isSafeHttpsUrl(msg.driveFileUrl);
                  const isImageAttachment = Boolean(
                    msg.attachmentDataUrl || msg.attachmentMimeType?.startsWith('image/')
                  );
                  const msgDate = msg.createdAt?.toDate ? msg.createdAt.toDate() : null;
                  const prevDate =
                    idx > 0 && sortedMessages[idx - 1].createdAt?.toDate
                      ? sortedMessages[idx - 1].createdAt!.toDate()
                      : null;
                  const showDayDivider =
                    msgDate && (!prevDate || getDayKey(msgDate) !== getDayKey(prevDate));

                  return (
                    <React.Fragment key={msg.id}>
                      {showDayDivider && msgDate && (
                        <div className="flex justify-center py-0.5">
                          <span className="px-2.5 py-0.5 rounded-full bg-white/75 dark:bg-stone-800/80 border border-slate-200/70 dark:border-stone-700 text-[10px] font-semibold text-slate-600 dark:text-stone-300 shadow-2xs">
                            {formatDayDividerLabel(msgDate)}
                          </span>
                        </div>
                      )}

                      <div className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}>
                        <div
                          className={`group relative max-w-[88%] rounded-2xl px-2.5 py-1.5 border shadow-xs space-y-1 ${
                            isOwn
                              ? 'bg-[#DCF8C6]/88 dark:bg-[#064E3B]/78 border-emerald-300/70 dark:border-emerald-700/70 rounded-tr-xs'
                              : 'bg-white/88 dark:bg-stone-900/88 border-white/80 dark:border-stone-700/80 rounded-tl-xs'
                          }`}
                        >
                          {/* Sender Top Row: <Nama Depan> · <Nomor Posko> + Condition + Actions */}
                          <div className="flex items-center justify-between gap-2">
                            {!isOwn &&
                            selectedCategory !== 'pribadi' &&
                            msg.senderUid &&
                            currentUserUid &&
                            chatPerms.canPrivateChat ? (
                              <button
                                type="button"
                                title={`Buka Chat Pribadi dengan ${msg.senderName}`}
                                onClick={() => {
                                  setSelectedCategory('pribadi');
                                  setSelectedContactUid(msg.senderUid);
                                  setReplyTarget(null);
                                  setSendError(null);
                                }}
                                className={`text-[10px] font-extrabold truncate text-left hover:underline cursor-pointer ${
                                  isAdminSender
                                    ? 'text-[#C23B26] dark:text-[#FB923C]'
                                    : 'text-[#075E54] dark:text-emerald-300'
                                }`}
                              >
                                {senderLabel}
                              </button>
                            ) : (
                              <span
                                className={`text-[10px] font-extrabold truncate ${
                                  isAdminSender
                                    ? 'text-[#C23B26] dark:text-[#FB923C]'
                                    : 'text-[#075E54] dark:text-emerald-300'
                                }`}
                              >
                                {senderLabel}
                              </span>
                            )}

                            <div className="flex items-center gap-1 shrink-0">
                              {msg.condition !== 'Lancar' && (
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${getTrafficConditionBadgeClass(
                                    msg.condition
                                  )}`}
                                >
                                  {msg.condition}
                                </span>
                              )}

                              {canSendInActivePosko && (
                                <button
                                  type="button"
                                  title="Balas pesan ini"
                                  aria-label="Balas pesan"
                                  onClick={() => {
                                    setReplyTarget({
                                      id: msg.id,
                                      senderLabel,
                                      snippet:
                                        msg.message ||
                                        (msg.attachmentName ? `📎 ${msg.attachmentName}` : 'Pesan'),
                                      poskoId: msg.poskoId,
                                    });
                                    if (isAdmin && selectedRoomId === 'ALL') {
                                      setTargetPoskoId(msg.poskoId);
                                    }
                                  }}
                                  className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                                >
                                  <Reply className="w-3 h-3" />
                                </button>
                              )}

                              {canDelete &&
                                (confirmDeleteId === msg.id ? (
                                  <button
                                    type="button"
                                    disabled={deletingId === msg.id}
                                    onClick={() => void handleDelete(msg)}
                                    className="text-[9px] font-bold text-red-700 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded cursor-pointer"
                                  >
                                    {deletingId === msg.id ? '...' : 'Hapus'}
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    aria-label="Hapus pesan"
                                    onClick={() => setConfirmDeleteId(msg.id)}
                                    className="p-0.5 text-slate-400 hover:text-red-600 cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                ))}
                            </div>
                          </div>

                          {/* Quoted Reply Box (WhatsApp style) */}
                          {msg.replyToSender && (
                            <div className="pl-2 border-l-2 border-[#128C7E] bg-black/5 dark:bg-white/5 rounded-r-md py-0.5 pr-1.5 text-[10px]">
                              <div className="font-bold text-[#075E54] dark:text-emerald-300 truncate">
                                {msg.replyToSender}
                              </div>
                              <div className="text-slate-600 dark:text-stone-300 truncate">
                                {msg.replyToSnippet}
                              </div>
                            </div>
                          )}

                          {/* Image Attachment */}
                          {isImageAttachment && msg.attachmentDataUrl && (
                            <div className="space-y-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setLightboxImage({
                                    src: msg.attachmentDataUrl!,
                                    caption: `${senderLabel} · ${msg.message || msg.attachmentName || ''}`,
                                    driveUrl: hasDriveLink ? msg.driveFileUrl : undefined,
                                  })
                                }
                                className="block w-full overflow-hidden rounded-xl border border-black/10 dark:border-white/10 cursor-pointer"
                              >
                                <img
                                  src={msg.attachmentDataUrl}
                                  alt={msg.attachmentName || 'Foto lampiran chat posko'}
                                  className="w-full max-h-40 object-cover"
                                />
                              </button>
                            </div>
                          )}

                          {/* Document / File Attachment Card & Google Drive Backup Link */}
                          {msg.attachmentName && (
                            <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-xl bg-black/5 dark:bg-white/10 border border-black/10 dark:border-white/10 text-[10px]">
                              <div className="flex items-center gap-1.5 min-w-0">
                                {isImageAttachment ? (
                                  <ImageIcon className="w-3.5 h-3.5 text-[#128C7E] shrink-0" />
                                ) : (
                                  <FileText className="w-3.5 h-3.5 text-[#EA580C] shrink-0" />
                                )}
                                <div className="min-w-0">
                                  <div className="font-semibold text-slate-800 dark:text-stone-100 truncate">
                                    {msg.attachmentName}
                                  </div>
                                  {msg.attachmentSize ? (
                                    <div className="text-[9px] text-slate-500 dark:text-stone-400">
                                      {formatDriveFileSize(String(msg.attachmentSize))}
                                    </div>
                                  ) : null}
                                </div>
                              </div>

                              {hasDriveLink ? (
                                <a
                                  href={msg.driveFileUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-1.5 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-0.5 shrink-0"
                                >
                                  <span>Drive</span>
                                  <ExternalLink className="w-2.5 h-2.5" />
                                </a>
                              ) : (isAdmin || isOwn) && msg.attachmentDataUrl && onBackupChatToDrive ? (
                                <button
                                  type="button"
                                  disabled={backingUpChatId === msg.id}
                                  onClick={() => void onBackupChatToDrive(msg)}
                                  className="px-1.5 py-0.5 rounded bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-bold inline-flex items-center gap-0.5 shrink-0 cursor-pointer"
                                >
                                  <CloudUpload className="w-2.5 h-2.5" />
                                  <span>{backingUpChatId === msg.id ? '...' : 'Backup'}</span>
                                </button>
                              ) : null}
                            </div>
                          )}

                          {/* Message Body */}
                          {msg.message && (
                            <p className="text-[11.5px] text-slate-900 dark:text-stone-100 leading-snug whitespace-pre-wrap break-words">
                              {msg.message}
                            </p>
                          )}

                          {typeof msg.reportLat === 'number' && typeof msg.reportLng === 'number' && (
                            <button
                              type="button"
                              onClick={() => {
                                if (onFocusCoords) {
                                  onFocusCoords(
                                    msg.reportLat!,
                                    msg.reportLng!,
                                    msg.corridorName || `${msg.poskoCode} · Laporan Jalur`
                                  );
                                }
                              }}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-100/90 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-700 text-[9.5px] font-semibold text-amber-900 dark:text-amber-200 cursor-pointer"
                            >
                              <MapPin className="w-2.5 h-2.5 shrink-0" />
                              <span className="truncate">
                                {msg.corridorName ? `${msg.corridorName} · ` : 'Titik Patroli · '}
                                {msg.reportLat.toFixed(5)}, {msg.reportLng.toFixed(5)}
                              </span>
                            </button>
                          )}

                          {/* Footer: Posko / Category tag + Timestamp + CheckCheck */}
                          <div className="flex items-center justify-between gap-2 text-[9.5px] text-slate-500 dark:text-stone-400">
                            <span className="truncate">
                              {selectedCategory === 'pribadi'
                                ? msg.senderRoleLabel || 'Chat Pribadi'
                                : selectedCategory === 'grup_data'
                                  ? `Grup Data · ${msg.senderRoleLabel}`
                                  : selectedCategory === 'global'
                                    ? `Global · ${msg.senderRoleLabel}`
                                    : selectedRoomId === 'ALL'
                                      ? `Pos: ${msg.poskoCode}`
                                      : msg.templateLabel}
                            </span>
                            <span
                              className="inline-flex items-center gap-1 font-mono shrink-0"
                              title={formatBubbleExactTitle(msg)}
                            >
                              <span>{formatBubbleTime(msg, nowMs)}</span>
                              {isOwn && (
                                <CheckCheck
                                  className={`w-3 h-3 ${
                                    hasDriveLink || !msg.attachmentName
                                      ? 'text-sky-600 dark:text-sky-400'
                                      : 'text-slate-400'
                                  }`}
                                />
                              )}
                            </span>
                          </div>
                        </div>
                      </div>
                    </React.Fragment>
                  );
                })
              )}
              <div ref={feedEndRef} />
            </div>

            {/* Footer Composer / Assignment Gate */}
            {!isAuthenticated || !onSendMessage ? (
              <div
                className={`px-3 py-2.5 ${
                  fullScreen ? 'pb-safe' : ''
                } bg-white/75 dark:bg-stone-900/80 border-t border-slate-200/70 dark:border-stone-800 text-[11px] text-slate-600 dark:text-stone-300 flex items-center gap-2 shrink-0`}
              >
                <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span>Masuk dengan akun Google untuk menggunakan chat posko.</span>
              </div>
            ) : selectedCategory === 'pribadi' && !selectedContact ? (
              <div
                className={`px-3 py-2.5 ${
                  fullScreen ? 'pb-safe' : ''
                } bg-white/80 dark:bg-stone-900/85 border-t border-slate-200/70 dark:border-stone-800 text-[11px] text-slate-600 dark:text-stone-300 flex items-center gap-2 shrink-0`}
              >
                <UserCheck className="w-3.5 h-3.5 text-[#128C7E] shrink-0" />
                <span>Pilih kontak aktif di atas untuk memulai Chat Pribadi.</span>
              </div>
            ) : selectedCategory !== 'pribadi' && realPoskos.length === 0 ? (
              <div
                className={`px-3 py-2.5 ${
                  fullScreen ? 'pb-safe' : ''
                } bg-amber-50/85 dark:bg-amber-950/60 border-t border-amber-200/70 dark:border-amber-800 text-[11px] text-amber-900 dark:text-amber-200 shrink-0`}
              >
                Belum ada titik Posko aktif pada kegiatan ini.
              </div>
            ) : !canSendInActivePosko ? (
              /* ENFORCED LOCK FOR POSKO USERS OUTSIDE ASSIGNED POSKO OR DISALLOWED ROLE */
              <div
                className={`px-3 py-2.5 ${
                  fullScreen ? 'pb-safe' : ''
                } bg-amber-50/90 dark:bg-amber-950/70 border-t border-amber-200/80 dark:border-amber-800/80 text-[11px] text-amber-950 dark:text-amber-100 space-y-1.5 shrink-0`}
              >
                <div className="flex items-start gap-2">
                  <Lock className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
                  <span className="leading-snug">
                    {selectedCategory === 'grup_lalin'
                      ? assignedPoskos.length > 0
                        ? `Kolom chat Gatur Lalin terkunci di luar titik penugasan. Anda hanya dapat mengirim pesan di ${assignedPoskos
                            .map((p) => p.code)
                            .join(', ')}.`
                        : 'Kolom chat terkunci — Anda belum memiliki penugasan di titik posko mana pun oleh Admin.'
                      : 'Akses kirim pesan pada kategori ini tidak tersedia untuk peran aktif Anda.'}
                  </span>
                </div>
                {selectedCategory === 'grup_lalin' && assignedPoskos.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedRoomId(assignedPoskos[0].id)}
                    className="px-2.5 py-1 rounded-lg bg-[#128C7E] hover:bg-[#0E7468] text-white text-[10px] font-bold cursor-pointer"
                  >
                    Buka Chat Posko Saya ({assignedPoskos[0].code})
                  </button>
                )}
              </div>
            ) : (
              /* ACTIVE WHATSAPP-STYLE COMPOSER */
              <form
                onSubmit={(e) => void handleSubmit(e)}
                className={`p-2 ${
                  fullScreen ? 'pb-safe' : ''
                } bg-white/85 dark:bg-stone-900/90 border-t border-slate-200/70 dark:border-stone-800 space-y-1.5 shrink-0`}
              >
                {/* Reply Preview */}
                {replyTarget && (
                  <div className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-emerald-50/90 dark:bg-emerald-950/60 border-l-4 border-[#128C7E] text-[10px]">
                    <div className="min-w-0">
                      <div className="font-bold text-[#075E54] dark:text-emerald-300 truncate">
                        Membalas {replyTarget.senderLabel}
                      </div>
                      <div className="text-slate-600 dark:text-stone-300 truncate">
                        {replyTarget.snippet}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReplyTarget(null)}
                      aria-label="Batal balas"
                      className="p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* Pending File/Image Attachment Preview */}
                {attachmentFile && (
                  <div className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-sky-50/90 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 text-[10px]">
                    <div className="flex items-center gap-2 min-w-0">
                      {attachmentPreviewUrl ? (
                        <img
                          src={attachmentPreviewUrl}
                          alt="Pratinjau lampiran"
                          className="w-8 h-8 rounded object-cover border border-sky-300 shrink-0"
                        />
                      ) : (
                        <FileText className="w-4 h-4 text-[#EA580C] shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-800 dark:text-stone-100 truncate">
                          {attachmentFile.name}
                        </div>
                        <div className="text-[9px] text-slate-500 dark:text-stone-400">
                          {formatDriveFileSize(String(attachmentFile.size))} · Backup folder absensi Drive
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAttachmentFile(null)}
                      aria-label="Hapus lampiran"
                      className="p-0.5 text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* Collapsible Templates & Condition Tray */}
                {showTemplatesTray && (
                  <div className="p-1.5 rounded-xl bg-slate-50/90 dark:bg-stone-800/90 border border-slate-200/80 dark:border-stone-700 space-y-1.5">
                    <div className="flex flex-wrap gap-1">
                      {TRAFFIC_CHAT_TEMPLATES.map((g) => (
                        <button
                          key={g.condition}
                          type="button"
                          onClick={() => setSelectedCondition(g.condition)}
                          className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold border cursor-pointer ${
                            selectedCondition === g.condition
                              ? getTrafficConditionBadgeClass(g.condition)
                              : 'bg-white dark:bg-stone-900 text-slate-600 dark:text-stone-300 border-slate-200 dark:border-stone-700'
                          }`}
                        >
                          {g.shortLabel}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {activeTemplateGroup.templates.map((tpl) => (
                        <button
                          key={tpl.label}
                          type="button"
                          onClick={() => {
                            setSelectedTemplateLabel(tpl.label);
                            setDraftMessage(tpl.text);
                            setSendError(null);
                          }}
                          className="px-1.5 py-0.5 rounded bg-white dark:bg-stone-900 hover:bg-emerald-50 dark:hover:bg-emerald-950 border border-slate-200 dark:border-stone-700 text-[9.5px] font-medium text-slate-700 dark:text-stone-200 cursor-pointer"
                        >
                          + {tpl.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Collapsible Emoji Tray */}
                {showEmojiTray && (
                  <div className="flex items-center gap-1 px-1.5 py-1 rounded-xl bg-slate-50/90 dark:bg-stone-800/90 border border-slate-200/80 dark:border-stone-700">
                    {QUICK_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setDraftMessage((prev) => `${prev}${em}`)}
                        className="w-7 h-7 rounded-lg hover:bg-white dark:hover:bg-stone-700 text-sm inline-flex items-center justify-center cursor-pointer"
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                )}

                {sendError && (
                  <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-red-50 dark:bg-red-950/70 border border-red-200 dark:border-red-900 text-[10px] text-red-800 dark:text-red-200">
                    <AlertCircle className="w-3 h-3 shrink-0" />
                    <span className="truncate">{sendError}</span>
                  </div>
                )}

                {pinGps && (
                  <div className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-amber-50/90 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-[10px] text-amber-900 dark:text-amber-200">
                    <span className="inline-flex items-center gap-1 truncate font-medium">
                      <MapPin className="w-3 h-3 text-amber-700 dark:text-amber-300 shrink-0" />
                      <span className="truncate">
                        {locatingGps
                          ? 'Mengambil GPS lokasi...'
                          : gpsCoords
                            ? `${activeCorridorLabel ? `${activeCorridorLabel} · ` : ''}${gpsCoords.lat.toFixed(5)}, ${gpsCoords.lng.toFixed(5)}`
                            : 'GPS lokasi laporan aktif'}
                      </span>
                    </span>
                    <button
                      type="button"
                      disabled={locatingGps}
                      onClick={() => void captureReportGps()}
                      className="inline-flex items-center gap-0.5 font-bold text-sky-700 dark:text-sky-300 shrink-0 cursor-pointer"
                    >
                      <LocateFixed className="w-3 h-3" />
                      <span>Segarkan</span>
                    </button>
                  </div>
                )}

                {mustUseLiveCamera && (
                  <div className="p-1.5 rounded-xl bg-sky-50/95 dark:bg-sky-950/65 border border-sky-200 dark:border-sky-800 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-semibold text-sky-900 dark:text-sky-200">
                      <span>Kamera Langsung Wajib (Galeri Diblokir)</span>
                      {cameraOpen && (
                        <button
                          type="button"
                          onClick={() => {
                            const nextFacing =
                              cameraFacing === 'environment' ? 'user' : 'environment';
                            setCameraFacing(nextFacing);
                            void startLiveCamera(nextFacing);
                          }}
                          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white dark:bg-stone-900 border border-sky-200 dark:border-sky-700 text-sky-800 dark:text-sky-200 cursor-pointer"
                        >
                          <RefreshCw className="w-2.5 h-2.5" />
                          <span>Putar</span>
                        </button>
                      )}
                    </div>
                    {cameraOpen && (
                      <div className="space-y-1.5">
                        <video
                          ref={videoRef}
                          playsInline
                          muted
                          autoPlay
                          className="w-full max-h-40 object-cover rounded-lg border border-sky-300 bg-slate-950"
                        />
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void captureLivePhoto()}
                            className="flex-1 py-1.5 rounded-lg bg-[#128C7E] hover:bg-[#0E7468] text-white text-[10px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Camera className="w-3.5 h-3.5" />
                            <span>Ambil Foto Kamera Langsung</span>
                          </button>
                          <button
                            type="button"
                            onClick={stopLiveCamera}
                            className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-stone-800 border border-slate-300 dark:border-stone-700 text-slate-700 dark:text-stone-200 text-[10px] font-semibold cursor-pointer"
                          >
                            Tutup
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Input Row */}
                <div className="flex items-end gap-1.5">
                  {!mustUseLiveCamera && (
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.zip"
                      onChange={handlePickFile}
                      className="hidden"
                    />
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setShowEmojiTray((v) => !v);
                      setShowTemplatesTray(false);
                    }}
                    title="Emoji cepat"
                    aria-label="Pilih emoji"
                    className={`w-8 h-8 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                      showEmojiTray
                        ? 'bg-[#128C7E] text-white'
                        : 'bg-slate-100 dark:bg-stone-800 text-slate-600 dark:text-stone-300 hover:bg-slate-200'
                    }`}
                  >
                    <Smile className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowTemplatesTray((v) => !v);
                      setShowEmojiTray(false);
                    }}
                    title="Pilih status & template laporan lalin"
                    aria-label="Template situasi lalu lintas"
                    className={`w-8 h-8 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                      showTemplatesTray
                        ? 'bg-[#EA580C] text-white'
                        : 'bg-slate-100 dark:bg-stone-800 text-slate-600 dark:text-stone-300 hover:bg-slate-200'
                    }`}
                  >
                    <Sparkles className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    disabled={cameraBusy}
                    onClick={() => {
                      if (mustUseLiveCamera) {
                        if (cameraOpen) {
                          stopLiveCamera();
                        } else {
                          void startLiveCamera(cameraFacing);
                        }
                      } else {
                        fileInputRef.current?.click();
                      }
                    }}
                    title={
                      mustUseLiveCamera
                        ? 'Ambil foto kamera langsung (galeri dinonaktifkan)'
                        : 'Lampirkan foto / file (otomatis backup Google Drive)'
                    }
                    aria-label={mustUseLiveCamera ? 'Buka kamera langsung' : 'Lampirkan foto atau file'}
                    className={`w-8 h-8 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                      attachmentFile || cameraOpen
                        ? 'bg-sky-600 text-white'
                        : 'bg-slate-100 dark:bg-stone-800 text-slate-600 dark:text-stone-300 hover:bg-slate-200'
                    }`}
                  >
                    {mustUseLiveCamera ? (
                      <Camera className="w-4 h-4" />
                    ) : (
                      <Paperclip className="w-4 h-4" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (forceLiveGps) {
                        setPinGps(true);
                        void captureReportGps();
                        return;
                      }
                      const next = !pinGps;
                      setPinGps(next);
                      if (next && !gpsCoords) {
                        void captureReportGps();
                      }
                    }}
                    title={
                      forceLiveGps
                        ? 'GPS aktif otomatis untuk laporan bergerak'
                        : 'Sematkan koordinat GPS perangkat ke laporan lapangan'
                    }
                    aria-label="Sematkan GPS lokasi laporan"
                    className={`w-8 h-8 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                      pinGps
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-100 dark:bg-stone-800 text-slate-600 dark:text-stone-300 hover:bg-slate-200'
                    }`}
                  >
                    <MapPin className="w-4 h-4" />
                  </button>

                  <textarea
                    rows={1}
                    maxLength={FIELD_LIMITS.chatMessageMax}
                    value={draftMessage}
                    onChange={(e) => {
                      setDraftMessage(e.target.value);
                      if (sendError) setSendError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void handleSubmit();
                      }
                    }}
                    placeholder={
                      selectedCategory === 'pribadi' && selectedContact
                        ? `Tulis pesan pribadi ke ${selectedContact.displayName}...`
                        : selectedCategory === 'grup_data'
                          ? 'Kirim pesan ke Grup Data...'
                          : selectedCategory === 'global'
                            ? 'Kirim pesan ke Global Grup...'
                            : mustUseLiveCamera
                              ? `Laporan bergerak ke ${activeSendPosko?.code || 'Posko'}...`
                              : `Ketik pesan ke ${activeSendPosko?.code || 'Posko'}...`
                    }
                    className="flex-1 min-w-0 min-h-[34px] max-h-20 px-3 py-1.5 text-xs bg-white/95 dark:bg-stone-800 border border-slate-300/80 dark:border-stone-700 rounded-2xl resize-none text-slate-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#128C7E]/30 focus:border-[#128C7E]"
                  />

                  <button
                    type="submit"
                    disabled={
                      sending ||
                      (draftMessage.trim().length < FIELD_LIMITS.chatMessageMin && !attachmentFile)
                    }
                    aria-label="Kirim pesan"
                    className="w-9 h-9 rounded-full bg-[#128C7E] hover:bg-[#0E7468] disabled:opacity-45 text-white inline-flex items-center justify-center shrink-0 shadow-sm cursor-pointer transition-colors"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              </form>
            )}
          </section>
        )}
      </div>

      {/* Inline Photo Lightbox */}
      {lightboxImage && (
        <div
          className="pointer-events-auto fixed inset-0 z-[60] bg-slate-950/88 backdrop-blur-sm flex flex-col p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div className="flex items-center justify-between gap-3 text-white pb-3">
            <span className="text-xs font-semibold truncate">{lightboxImage.caption}</span>
            <div className="flex items-center gap-2 shrink-0">
              {lightboxImage.driveUrl && (
                <a
                  href={lightboxImage.driveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1"
                >
                  <span>Buka di Drive</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                aria-label="Tutup pratinjau foto"
                className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div
            className="flex-1 min-h-0 flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={lightboxImage.src}
              alt={lightboxImage.caption}
              className="max-h-full max-w-full rounded-2xl object-contain border border-white/20 shadow-2xl"
            />
          </div>
        </div>
      )}
    </>
  );
}
