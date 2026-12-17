import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  Camera,
  CheckCheck,
  CloudUpload,
  ExternalLink,
  FileText,
  Flame,
  LocateFixed,
  Lock,
  MapPin,
  MessageSquare,
  Paperclip,
  RefreshCw,
  Send,
  Sparkles,
  TrainFront,
  Trash2,
  X,
} from 'lucide-react';
import {
  TRAFFIC_CHAT_TEMPLATES,
  getUserDutyRoles,
  hasLiveCameraRequirement,
  isPosPjlType,
  requiresLiveCameraRole,
  type ChatCategory,
  type DutyCategory,
  type Posko,
  type PoskoAssignment,
  type PoskoChatMessage,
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
  isPatrolOfficerAssignment,
  isSafeHttpsUrl,
  isUserAssignedToPosko,
  resolveChatPermissions,
  resolveOfficerAssignedPoskoAndShift,
} from '../lib/validation';
import {formatDriveFileSize} from '../lib/googleDrive';

export interface PoskoChatSendInput {
  posko: Posko;
  chatCategory?: ChatCategory;
  recipientUid?: string;
  recipientName?: string;
  condition: TrafficSituationCondition;
  templateLabel: string;
  message: string;
  replyTo?: {
    id: string;
    senderLabel: string;
    snippet: string;
  } | null;
  attachmentFile?: File | null;
  reportLat?: number;
  reportLng?: number;
  corridorName?: string;
}

interface PoskoChatPopupPanelProps {
  posko: Posko;
  poskos?: Posko[];
  assignments?: PoskoAssignment[];
  userBadge?: UserBadge | null;
  messages: PoskoChatMessage[];
  isAuthenticated?: boolean;
  currentUserUid?: string | null;
  isAdmin?: boolean;
  effectiveDutyCategory?: DutyCategory;
  onSendMessage?: (input: PoskoChatSendInput) => Promise<void>;
  onDeleteMessage?: (msg: PoskoChatMessage) => Promise<void>;
  onBackupChatToDrive?: (msg: PoskoChatMessage) => Promise<void>;
  backingUpChatId?: string | null;
  onOpenQuickFireReport?: (prefillPosko?: Posko | null) => void;
  onOpenQuickFreightReport?: (prefillPosko?: Posko | null) => void;
}

export function getTrafficConditionBadgeClass(condition: TrafficSituationCondition): string {
  switch (condition) {
    case 'Lancar':
      return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    case 'Ramai Lancar':
      return 'bg-sky-100 text-sky-800 border-sky-200';
    case 'Padat':
      return 'bg-amber-100 text-amber-900 border-amber-300';
    case 'Macet':
      return 'bg-red-100 text-red-900 border-red-300';
    case 'Rekayasa Lalin':
      return 'bg-indigo-100 text-indigo-800 border-indigo-200';
    case 'Kereta Lewat':
      return 'bg-yellow-100 text-yellow-900 border-yellow-400';
    case 'Kejadian Darurat':
      return 'bg-rose-100 text-rose-900 border-rose-300';
  }
}

export function getTrafficConditionDotColor(condition: TrafficSituationCondition): string {
  switch (condition) {
    case 'Lancar':
      return '#059669';
    case 'Ramai Lancar':
      return '#0284c7';
    case 'Padat':
      return '#d97706';
    case 'Macet':
      return '#dc2626';
    case 'Rekayasa Lalin':
      return '#4f46e5';
    case 'Kereta Lewat':
      return '#eab308';
    case 'Kejadian Darurat':
      return '#e11d48';
  }
}

function formatChatTime(msg: PoskoChatMessage, nowMs: number): string {
  return formatRelativeTimeId(msg.createdAt, nowMs);
}

function formatChatExactTitle(msg: PoskoChatMessage): string | undefined {
  const date = msg.createdAt?.toDate ? msg.createdAt.toDate() : null;
  if (!date) return undefined;
  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function PoskoChatPopupPanel({
  posko,
  poskos = [],
  assignments = [],
  userBadge = null,
  messages,
  isAuthenticated = false,
  currentUserUid,
  isAdmin = false,
  effectiveDutyCategory,
  onSendMessage,
  onDeleteMessage,
  onBackupChatToDrive,
  backingUpChatId = null,
  onOpenQuickFireReport,
  onOpenQuickFreightReport,
}: PoskoChatPopupPanelProps) {
  const matchedPatrolAsg = useMemo(
    () =>
      resolveOfficerAssignedPoskoAndShift({
        userBadge,
        poskos: [posko],
        assignments,
        shiftConfig: null,
      }).assignment,
    [userBadge, posko, assignments]
  );
  const isPatrolOfficer =
    effectiveDutyCategory === 'Petugas Patroli' ||
    isPatrolOfficerAssignment(userBadge, matchedPatrolAsg);
  const mustUseLiveCamera =
    !isAdmin &&
    (effectiveDutyCategory
      ? requiresLiveCameraRole(effectiveDutyCategory)
      : hasLiveCameraRequirement(userBadge));
  const forceLiveGps = isPatrolOfficer || mustUseLiveCamera;
  const isPjlDefaultContext =
    isPosPjlType(posko.type) || effectiveDutyCategory === 'Petugas PJL';
  const activeCorridorLabel = matchedPatrolAsg?.patrolCorridorName || posko.corridor;

  const [selectedCondition, setSelectedCondition] =
    useState<TrafficSituationCondition>(isPjlDefaultContext ? 'Kereta Lewat' : 'Lancar');
  const [selectedTemplateLabel, setSelectedTemplateLabel] = useState<string>('');
  const [draftMessage, setDraftMessage] = useState<string>('');
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [pinGps, setPinGps] = useState<boolean>(forceLiveGps);
  const [gpsCoords, setGpsCoords] = useState<{lat: number; lng: number} | null>(null);
  const [locatingGps, setLocatingGps] = useState<boolean>(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<'environment' | 'user'>('environment');
  const [cameraBusy, setCameraBusy] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const feedEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const isPreviewPosko = posko.id.startsWith('preview_');

  const chatPerms = useMemo(() => {
    const roles = userBadge
      ? getUserDutyRoles(userBadge)
      : effectiveDutyCategory
        ? [effectiveDutyCategory]
        : [];
    return resolveChatPermissions({
      isAdmin,
      roles,
      isDisabled: userBadge?.isDisabled,
    });
  }, [userBadge, effectiveDutyCategory, isAdmin]);

  const popupSendCategory: ChatCategory = useMemo(() => {
    if (chatPerms.canLalinChat) return 'grup_lalin';
    if (chatPerms.canDataChat) return 'grup_data';
    return 'global';
  }, [chatPerms]);

  const isAllowedInPosko = useMemo(() => {
    if (!isAuthenticated || !onSendMessage || isPreviewPosko) return false;
    if (isAdmin) return true;
    return isUserAssignedToPosko({
      poskoId: posko.id,
      userBadge,
      poskos: poskos.length > 0 ? poskos : [posko],
      assignments,
      isAdmin: false,
    });
  }, [isAuthenticated, onSendMessage, isPreviewPosko, isAdmin, posko, userBadge, poskos, assignments]);

  const sortedMessages = useMemo(() => {
    return [...messages]
      .filter((msg) =>
        canAccessChatMessage({
          msg,
          currentUserUid,
          isAdmin,
          canDataChat: chatPerms.canDataChat,
          canLalinChat: chatPerms.canLalinChat,
          canUseChat: chatPerms.canUseChat,
        })
      )
      .sort(
        (a, b) => (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0)
      );
  }, [messages, currentUserUid, isAdmin, chatPerms]);

  const activeTemplateGroup = useMemo(
    () =>
      TRAFFIC_CHAT_TEMPLATES.find((g) => g.condition === selectedCondition) ||
      TRAFFIC_CHAT_TEMPLATES[0],
    [selectedCondition]
  );

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({behavior: 'smooth', block: 'end'});
  }, [sortedMessages.length, posko.id]);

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
    setSendError(null);
    setConfirmDeleteId(null);
    setAttachmentFile(null);
    setSelectedCondition(isPjlDefaultContext ? 'Kereta Lewat' : 'Lancar');
    stopLiveCamera();
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [posko.id, isPjlDefaultContext]);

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
      setSendError('Gagal membaca GPS perangkat. Pastikan izin lokasi aktif.');
      return null;
    } finally {
      setLocatingGps(false);
    }
  };

  useEffect(() => {
    if (forceLiveGps) {
      setPinGps(true);
      if (!gpsCoords) {
        void captureReportGps();
      }
    }
    // Only auto-enable when patrol/mobile live camera role activates
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [forceLiveGps]);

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
      setSendError('Izin kamera ditolak. Foto kegiatan wajib diambil dari kamera langsung.');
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
      setSendError('Gagal memproses foto dari kamera langsung.');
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

  const handleApplyTemplate = (label: string, text: string) => {
    setSelectedTemplateLabel(label);
    setDraftMessage(text);
    setSendError(null);
  };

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
    if (!onSendMessage || sending || isPreviewPosko || !isAllowedInPosko) return;
    const trimmed = draftMessage.trim();
    if (trimmed.length < FIELD_LIMITS.chatMessageMin && !attachmentFile) {
      setSendError('Pilih template, ketik pesan, atau lampirkan file.');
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
        posko,
        chatCategory: popupSendCategory,
        condition: selectedCondition,
        templateLabel: selectedTemplateLabel || (attachmentFile ? 'Lampiran File' : 'Laporan Manual'),
        message: trimmed,
        attachmentFile,
        ...(pinGps && reportCoords
          ? {
              reportLat: reportCoords.lat,
              reportLng: reportCoords.lng,
              corridorName: activeCorridorLabel,
            }
          : {}),
      });
      setDraftMessage('');
      setSelectedTemplateLabel('');
      setAttachmentFile(null);
    } catch (err) {
      setSendError(
        err instanceof Error ? err.message : 'Gagal mengirim laporan situasi lalu lintas.'
      );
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

  return (
    <div className="space-y-2">
      {/* Live Message Feed */}
      <div className="bg-slate-50 border border-slate-200 rounded-lg p-2 max-h-44 overflow-y-auto space-y-1.5">
        {sortedMessages.length === 0 ? (
          <div className="py-4 px-2 text-center text-[11px] text-slate-500 space-y-1">
            <MessageSquare className="w-4 h-4 mx-auto text-slate-400" />
            <div>Belum ada laporan situasi lalu lintas di {posko.code}.</div>
          </div>
        ) : (
          sortedMessages.map((msg) => {
            const isOwn = Boolean(currentUserUid && msg.senderUid === currentUserUid);
            const canDelete = Boolean(onDeleteMessage && (isAdmin || isOwn));
            const senderLabel = formatChatSenderLabel(msg);
            const hasDrive = isSafeHttpsUrl(msg.driveFileUrl);
            return (
              <div
                key={msg.id}
                className={`rounded-lg border p-2 text-xs space-y-1 ${
                  isOwn
                    ? 'bg-emerald-50/75 border-emerald-200'
                    : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-[10px] font-bold text-[#075E54] truncate">
                    {senderLabel}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <span
                      className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[9px] font-bold ${getTrafficConditionBadgeClass(
                        msg.condition
                      )}`}
                    >
                      {msg.condition}
                    </span>
                    {canDelete &&
                      (confirmDeleteId === msg.id ? (
                        <button
                          type="button"
                          disabled={deletingId === msg.id}
                          onClick={() => void handleDelete(msg)}
                          className="text-[10px] font-bold text-red-700 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded cursor-pointer"
                        >
                          {deletingId === msg.id ? '...' : 'Hapus'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          aria-label="Hapus pesan chat pos"
                          onClick={() => setConfirmDeleteId(msg.id)}
                          className="p-0.5 text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      ))}
                  </div>
                </div>

                {msg.attachmentDataUrl && (
                  <img
                    src={msg.attachmentDataUrl}
                    alt={msg.attachmentName || 'Foto lampiran'}
                    className="w-full max-h-28 object-cover rounded border border-slate-200"
                  />
                )}

                {msg.attachmentName && (
                  <div className="flex items-center justify-between gap-1.5 px-1.5 py-1 rounded bg-slate-100 border border-slate-200 text-[10px]">
                    <span className="inline-flex items-center gap-1 truncate text-slate-700 font-medium">
                      <FileText className="w-3 h-3 text-[#EA580C] shrink-0" />
                      <span className="truncate">{msg.attachmentName}</span>
                    </span>
                    {hasDrive ? (
                      <a
                        href={msg.driveFileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-emerald-700 font-bold inline-flex items-center gap-0.5 shrink-0 hover:underline"
                      >
                        <span>Drive</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    ) : (isAdmin || isOwn) && msg.attachmentDataUrl && onBackupChatToDrive ? (
                      <button
                        type="button"
                        disabled={backingUpChatId === msg.id}
                        onClick={() => void onBackupChatToDrive(msg)}
                        className="text-amber-700 font-bold inline-flex items-center gap-0.5 shrink-0 cursor-pointer"
                      >
                        <CloudUpload className="w-2.5 h-2.5" />
                        <span>{backingUpChatId === msg.id ? '...' : 'Backup'}</span>
                      </button>
                    ) : null}
                  </div>
                )}

                {msg.message && (
                  <p className="text-[11px] text-slate-800 leading-snug break-words">
                    {msg.message}
                  </p>
                )}

                {typeof msg.reportLat === 'number' && typeof msg.reportLng === 'number' && (
                  <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-[9.5px] font-medium text-amber-900">
                    <MapPin className="w-2.5 h-2.5 text-amber-700 shrink-0" />
                    <span className="truncate">
                      {msg.corridorName ? `${msg.corridorName} · ` : ''}
                      {msg.reportLat.toFixed(5)}, {msg.reportLng.toFixed(5)}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500">
                  <span className="truncate">{msg.templateLabel}</span>
                  <span
                    className="inline-flex items-center gap-1 text-[9.5px] text-slate-400 font-mono shrink-0"
                    title={formatChatExactTitle(msg)}
                  >
                    <span>{formatChatTime(msg, nowMs)}</span>
                    {isOwn && <CheckCheck className="w-3 h-3 text-sky-500" />}
                  </span>
                </div>
              </div>
            );
          })
        )}
        <div ref={feedEndRef} />
      </div>

      {/* Template Reporter Composer */}
      {isPreviewPosko ? (
        <div className="px-2.5 py-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
          Titik posko masih mode pratinjau. Admin perlu memuat Data Pos Banten terlebih dahulu
          untuk mengaktifkan pengiriman chat pos.
        </div>
      ) : !isAuthenticated || !onSendMessage ? (
        <div className="px-2.5 py-2 rounded-lg bg-slate-100 border border-slate-200 text-[11px] text-slate-600">
          Masuk dengan akun petugas untuk mengirim laporan situasi lalu lintas di pos ini.
        </div>
      ) : !isAllowedInPosko ? (
        <div className="px-2.5 py-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900 flex items-start gap-1.5">
          <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
          <span>
            Kolom chat terkunci. Anda hanya dapat mengirim chat pada titik posko penugasan Anda.
          </span>
        </div>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-1.5 pt-1 border-t border-slate-200">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] font-bold uppercase tracking-wide text-slate-600 inline-flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-[#C23B26]" />
              Template Situasi Lalu Lintas
            </span>
            <div className="flex items-center gap-1 flex-wrap justify-end">
              {onOpenQuickFreightReport && (
                <button
                  type="button"
                  onClick={() => onOpenQuickFreightReport(posko)}
                  className="px-2 py-0.5 rounded bg-amber-600 hover:bg-amber-700 text-white text-[9.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                >
                  <TrainFront className="w-2.5 h-2.5 text-yellow-200" />
                  <span>KA Barang</span>
                </button>
              )}
              {onOpenQuickFireReport && (
                <button
                  type="button"
                  onClick={() => onOpenQuickFireReport(posko)}
                  className="px-2 py-0.5 rounded bg-red-600 hover:bg-red-700 text-white text-[9.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Flame className="w-2.5 h-2.5 text-amber-200" />
                  <span>Lapor Kebakaran</span>
                </button>
              )}
              <span className="text-[10px] text-slate-400">
                {draftMessage.length}/{FIELD_LIMITS.chatMessageMax}
              </span>
            </div>
          </div>

          {/* Condition Filter Pills */}
          <div className="flex flex-wrap gap-1">
            {TRAFFIC_CHAT_TEMPLATES.map((group) => {
              const active = group.condition === selectedCondition;
              return (
                <button
                  key={group.condition}
                  type="button"
                  onClick={() => {
                    setSelectedCondition(group.condition);
                    setSendError(null);
                  }}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border transition-colors cursor-pointer ${
                    active
                      ? `${getTrafficConditionBadgeClass(group.condition)} ring-1 ring-slate-400`
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {group.shortLabel}
                </button>
              );
            })}
          </div>

          {/* Template Quick-Fill Chips for Active Condition */}
          <div className="flex flex-wrap gap-1">
            {activeTemplateGroup.templates.map((tpl) => {
              const isChosen =
                selectedTemplateLabel === tpl.label && draftMessage === tpl.text;
              return (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() => handleApplyTemplate(tpl.label, tpl.text)}
                  className={`px-2 py-1 rounded-md text-[10px] font-medium border text-left transition-colors cursor-pointer ${
                    isChosen
                      ? 'bg-[#C23B26]/10 border-[#C23B26] text-[#9A2B1A] font-semibold'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  + {tpl.label}
                </button>
              );
            })}
          </div>

          {attachmentFile && (
            <div className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-sky-50 border border-sky-200 text-[10px]">
              <span className="truncate font-medium text-sky-900">
                📎 {attachmentFile.name} ({formatDriveFileSize(String(attachmentFile.size))})
              </span>
              <button
                type="button"
                onClick={() => setAttachmentFile(null)}
                aria-label="Hapus lampiran"
                className="text-slate-400 hover:text-red-600 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}

          {sendError && (
            <div className="text-[10px] font-medium text-red-700 bg-red-50 border border-red-200 rounded px-2 py-1">
              {sendError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-1.5">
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
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold border cursor-pointer ${
                pinGps
                  ? 'bg-amber-50 text-amber-900 border-amber-300'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <MapPin className="w-3 h-3 text-amber-600" />
              <span>
                {pinGps
                  ? locatingGps
                    ? 'Mengunci GPS...'
                    : gpsCoords
                      ? `GPS: ${gpsCoords.lat.toFixed(4)}, ${gpsCoords.lng.toFixed(4)}`
                      : forceLiveGps
                        ? 'GPS Wajib Aktif'
                        : 'GPS Patroli Aktif'
                  : 'Sematkan GPS Lokasi'}
              </span>
            </button>
            {pinGps && (
              <button
                type="button"
                disabled={locatingGps}
                onClick={() => void captureReportGps()}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold text-sky-700 hover:bg-sky-50 cursor-pointer"
              >
                <LocateFixed className="w-3 h-3" />
                <span>Segarkan</span>
              </button>
            )}
          </div>

          {mustUseLiveCamera && (
            <div className="rounded-lg border border-sky-200 bg-sky-50/80 p-1.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[10px] font-semibold text-sky-900">
                <span>Kamera Langsung Wajib (Unggah Galeri Diblokir)</span>
                {cameraOpen && (
                  <button
                    type="button"
                    onClick={() => {
                      const nextFacing =
                        cameraFacing === 'environment' ? 'user' : 'environment';
                      setCameraFacing(nextFacing);
                      void startLiveCamera(nextFacing);
                    }}
                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white border border-sky-200 text-sky-800 cursor-pointer"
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
                    className="w-full max-h-36 object-cover rounded border border-sky-300 bg-slate-950"
                  />
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void captureLivePhoto()}
                      className="flex-1 py-1 rounded bg-[#128C7E] hover:bg-[#0E7468] text-white text-[10px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Camera className="w-3 h-3" />
                      <span>Jepret Foto Langsung</span>
                    </button>
                    <button
                      type="button"
                      onClick={stopLiveCamera}
                      className="px-2 py-1 rounded bg-white border border-slate-300 text-slate-700 text-[10px] font-semibold cursor-pointer"
                    >
                      Tutup
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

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
                  ? 'Buka kamera langsung (galeri dinonaktifkan untuk peran lapangan)'
                  : 'Lampirkan foto / file ke chat (otomatis backup Google Drive)'
              }
              aria-label={mustUseLiveCamera ? 'Buka kamera langsung' : 'Lampirkan file'}
              className={`h-[44px] w-9 rounded-lg border inline-flex items-center justify-center shrink-0 cursor-pointer ${
                attachmentFile || cameraOpen
                  ? 'bg-sky-600 text-white border-sky-700'
                  : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
              }`}
            >
              {mustUseLiveCamera ? (
                <Camera className="w-3.5 h-3.5" />
              ) : (
                <Paperclip className="w-3.5 h-3.5" />
              )}
            </button>
            <textarea
              rows={2}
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
                mustUseLiveCamera
                  ? `Tulis laporan & foto kamera langsung (${selectedCondition})...`
                  : `Tulis atau lampirkan file (${selectedCondition})...`
              }
              className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-[#C23B26]/25 focus:border-[#C23B26]"
            />
            <button
              type="submit"
              disabled={
                sending ||
                (draftMessage.trim().length < FIELD_LIMITS.chatMessageMin && !attachmentFile)
              }
              aria-label="Kirim laporan situasi lalu lintas"
              className="h-[44px] px-3 rounded-lg bg-[#128C7E] hover:bg-[#0E7468] disabled:opacity-45 text-white text-xs font-bold inline-flex flex-col items-center justify-center gap-0.5 shrink-0 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span className="text-[10px]">{sending ? '...' : 'Kirim'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

