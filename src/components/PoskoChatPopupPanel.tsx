import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  CheckCheck,
  CloudUpload,
  ExternalLink,
  FileText,
  Lock,
  MessageSquare,
  Paperclip,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  TRAFFIC_CHAT_TEMPLATES,
  type Posko,
  type PoskoAssignment,
  type PoskoChatMessage,
  type TrafficSituationCondition,
  type UserBadge,
} from '../types/posko';
import {
  FIELD_LIMITS,
  formatChatSenderLabel,
  isSafeHttpsUrl,
  isUserAssignedToPosko,
} from '../lib/validation';
import {formatDriveFileSize} from '../lib/googleDrive';

export interface PoskoChatSendInput {
  posko: Posko;
  condition: TrafficSituationCondition;
  templateLabel: string;
  message: string;
  replyTo?: {
    id: string;
    senderLabel: string;
    snippet: string;
  } | null;
  attachmentFile?: File | null;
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
  onSendMessage?: (input: PoskoChatSendInput) => Promise<void>;
  onDeleteMessage?: (msg: PoskoChatMessage) => Promise<void>;
  onBackupChatToDrive?: (msg: PoskoChatMessage) => Promise<void>;
  backingUpChatId?: string | null;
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
    case 'Kejadian Darurat':
      return '#e11d48';
  }
}

function formatChatTime(msg: PoskoChatMessage): string {
  const date = msg.createdAt?.toDate ? msg.createdAt.toDate() : null;
  if (!date) return 'Baru saja';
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
  onSendMessage,
  onDeleteMessage,
  onBackupChatToDrive,
  backingUpChatId = null,
}: PoskoChatPopupPanelProps) {
  const [selectedCondition, setSelectedCondition] =
    useState<TrafficSituationCondition>('Lancar');
  const [selectedTemplateLabel, setSelectedTemplateLabel] = useState<string>('');
  const [draftMessage, setDraftMessage] = useState<string>('');
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const feedEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isPreviewPosko = posko.id.startsWith('preview_');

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
    return [...messages].sort(
      (a, b) => (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0)
    );
  }, [messages]);

  const activeTemplateGroup = useMemo(
    () =>
      TRAFFIC_CHAT_TEMPLATES.find((g) => g.condition === selectedCondition) ||
      TRAFFIC_CHAT_TEMPLATES[0],
    [selectedCondition]
  );

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({behavior: 'smooth', block: 'end'});
  }, [sortedMessages.length, posko.id]);

  useEffect(() => {
    setSendError(null);
    setConfirmDeleteId(null);
    setAttachmentFile(null);
  }, [posko.id]);

  const handleApplyTemplate = (label: string, text: string) => {
    setSelectedTemplateLabel(label);
    setDraftMessage(text);
    setSendError(null);
  };

  const handlePickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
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
      await onSendMessage({
        posko,
        condition: selectedCondition,
        templateLabel: selectedTemplateLabel || (attachmentFile ? 'Lampiran File' : 'Laporan Manual'),
        message: trimmed,
        attachmentFile,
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

                <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500">
                  <span className="truncate">{msg.templateLabel}</span>
                  <span className="inline-flex items-center gap-1 text-[9.5px] text-slate-400 font-mono shrink-0">
                    <span>{formatChatTime(msg)}</span>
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
            <span className="text-[10px] text-slate-400">
              {draftMessage.length}/{FIELD_LIMITS.chatMessageMax}
            </span>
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

          <div className="flex items-end gap-1.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.zip"
              onChange={handlePickFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Lampirkan foto / file ke chat (otomatis backup Google Drive)"
              aria-label="Lampirkan file"
              className={`h-[44px] w-9 rounded-lg border inline-flex items-center justify-center shrink-0 cursor-pointer ${
                attachmentFile
                  ? 'bg-sky-600 text-white border-sky-700'
                  : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <Paperclip className="w-3.5 h-3.5" />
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
              placeholder={`Tulis atau lampirkan file (${selectedCondition})...`}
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

