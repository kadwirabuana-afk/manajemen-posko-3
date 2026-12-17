import React, {useState} from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCheck,
  Info,
  Megaphone,
  Send,
  ShieldAlert,
  Trash2,
  Users,
} from 'lucide-react';
import {
  ACTIVITY_TASK_ROLES,
  normalizeDutyCategory,
  type AdminBroadcast,
  type BroadcastAudience,
  type BroadcastPriority,
  type BroadcastReadReceipt,
  type CanonicalDutyCategory,
  type DutyCategory,
  type OfficerTaskRole,
} from '../types/posko';
import {FIELD_LIMITS, generateSafeId, sanitizeText, validateAdminBroadcastPayload} from '../lib/validation';

interface AdminBroadcastSectionProps {
  broadcasts: AdminBroadcast[];
  readReceiptsByBroadcast: Record<string, BroadcastReadReceipt[]>;
  currentUserUid: string;
  isAdmin: boolean;
  effectiveDutyCategory: DutyCategory;
  userRoles?: CanonicalDutyCategory[];
  assignedRoles?: OfficerTaskRole[];
  compact?: boolean;
  onSendBroadcast: (payload: {
    id: string;
    title: string;
    message: string;
    priority: BroadcastPriority;
    targetAudience: BroadcastAudience;
  }) => Promise<void>;
  onDeleteBroadcast: (broadcastId: string) => Promise<void>;
  onMarkAsRead: (broadcastId: string) => Promise<void>;
}

const PRIORITY_STYLE: Record<
  BroadcastPriority,
  {card: string; badge: string; icon: React.ReactNode}
> = {
  Siaga: {
    card: 'bg-red-50/90 border-red-300 dark:bg-red-950/35 dark:border-red-800/70',
    badge: 'bg-[#C23B26] text-white',
    icon: <AlertTriangle className="w-4 h-4 text-[#C23B26] dark:text-red-400 shrink-0" />,
  },
  Penting: {
    card: 'bg-amber-50/90 border-amber-300 dark:bg-amber-950/35 dark:border-amber-800/70',
    badge: 'bg-amber-600 text-white',
    icon: <BellRing className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />,
  },
  Info: {
    card: 'bg-sky-50/90 border-sky-200 dark:bg-sky-950/35 dark:border-sky-800/70',
    badge: 'bg-sky-700 text-white',
    icon: <Info className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0" />,
  },
};

export function doesAudienceMatchDutyCategory(
  targetAudience: BroadcastAudience,
  dutyCategory: DutyCategory
): boolean {
  if (targetAudience === dutyCategory) return true;
  const normalized = normalizeDutyCategory(dutyCategory);
  return targetAudience === normalized;
}

export function doesAudienceMatchRoles(
  targetAudience: BroadcastAudience,
  roles: DutyCategory[]
): boolean {
  if (targetAudience === 'Semua Petugas') return true;
  return roles.some((r) => doesAudienceMatchDutyCategory(targetAudience, r));
}

export function AdminBroadcastSection({
  broadcasts,
  readReceiptsByBroadcast,
  currentUserUid,
  isAdmin,
  effectiveDutyCategory,
  userRoles = [],
  assignedRoles = [],
  compact = false,
  onSendBroadcast,
  onDeleteBroadcast,
  onMarkAsRead,
}: AdminBroadcastSectionProps) {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [priority, setPriority] = useState<BroadcastPriority>('Siaga');
  const [targetAudience, setTargetAudience] = useState<BroadcastAudience>('Semua Petugas');
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [expandedReceiptsId, setExpandedReceiptsId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const combinedRoles: DutyCategory[] = [effectiveDutyCategory, ...userRoles];

  const visibleBroadcasts = broadcasts.filter((b) => {
    if (isAdmin) return true;
    if (b.targetAudience === 'Semua Petugas') return true;
    if (assignedRoles.includes(b.targetAudience as OfficerTaskRole)) return true;
    return doesAudienceMatchRoles(b.targetAudience, combinedRoles);
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const id = generateSafeId('brd');
    const cleanTitle = sanitizeText(title, FIELD_LIMITS.titleMax);
    const cleanMessage = sanitizeText(message, FIELD_LIMITS.messageMax);

    const validationError = validateAdminBroadcastPayload({
      id,
      title: cleanTitle,
      message: cleanMessage,
    });
    if (validationError) {
      setError(validationError);
      return;
    }

    setIsSending(true);
    try {
      await onSendBroadcast({
        id,
        title: cleanTitle,
        message: cleanMessage,
        priority,
        targetAudience,
      });
      setTitle('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim instruksi siaga.');
    } finally {
      setIsSending(false);
    }
  };

  const handleMarkRead = async (broadcastId: string) => {
    setMarkingId(broadcastId);
    try {
      await onMarkAsRead(broadcastId);
    } finally {
      setMarkingId(null);
    }
  };

  return (
    <section className="space-y-3">
      {isAdmin && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className={`bg-white dark:bg-[#1E1E24] border border-[#EADFD7] dark:border-[#32323D] rounded-2xl shadow-2xs space-y-3 ${
            compact ? 'p-3.5' : 'p-4 sm:p-5'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-[#C23B26] text-white flex items-center justify-center shrink-0">
                <Megaphone className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-[#2B1D18] dark:text-stone-100 truncate">
                  Kirim Instruksi / Pengumuman Siaga
                </h3>
                <p className="text-[11px] text-[#6B574E] dark:text-stone-400 truncate">
                  Siaran langsung ke layar HP & dashboard seluruh petugas Dishub Banten.
                </p>
              </div>
            </div>
          </div>

          {error && (
            <div className="p-2.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-xl text-xs text-red-800 dark:text-red-300 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.titleMax}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Judul Instruksi (mis: Siaga Rekayasa Arus Merak)"
              className="sm:col-span-1 px-3 py-2 text-xs bg-[#FAF4EB]/60 dark:bg-[#25252D] border border-[#EADFD7] dark:border-[#3A3A47] rounded-xl text-[#2B1D18] dark:text-stone-100 placeholder:text-stone-400"
            />
            <select
              aria-label="Prioritas Instruksi"
              value={priority}
              onChange={(e) => setPriority(e.target.value as BroadcastPriority)}
              className="px-3 py-2 text-xs font-semibold bg-white dark:bg-[#25252D] border border-[#EADFD7] dark:border-[#3A3A47] rounded-xl text-[#2B1D18] dark:text-stone-100"
            >
              <option value="Siaga">Prioritas: Siaga (Darurat)</option>
              <option value="Penting">Prioritas: Penting</option>
              <option value="Info">Prioritas: Informasi</option>
            </select>
            <select
              aria-label="Target Petugas"
              value={targetAudience}
              onChange={(e) => setTargetAudience(e.target.value as BroadcastAudience)}
              className="px-3 py-2 text-xs font-semibold bg-white dark:bg-[#25252D] border border-[#EADFD7] dark:border-[#3A3A47] rounded-xl text-[#2B1D18] dark:text-stone-100"
            >
              <option value="Semua Petugas">Target: Semua Petugas</option>
              {ACTIVITY_TASK_ROLES.map((roleOpt) => (
                <option key={roleOpt} value={roleOpt}>
                  Target: {roleOpt}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <textarea
              rows={2}
              required
              maxLength={FIELD_LIMITS.messageMax}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Tuliskan arahan rekayasa lalu lintas, pengalihan arus, atau instruksi apel posko..."
              className="flex-1 px-3 py-2 text-xs bg-[#FAF4EB]/60 dark:bg-[#25252D] border border-[#EADFD7] dark:border-[#3A3A47] rounded-xl text-[#2B1D18] dark:text-stone-100 placeholder:text-stone-400"
            />
            <button
              type="submit"
              disabled={isSending}
              className="min-h-[42px] px-4 py-2 text-xs font-bold text-white bg-[#C23B26] hover:bg-[#A9311E] disabled:opacity-50 rounded-xl inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {isSending ? 'Mengirim...' : 'Siarkan Instruksi'}
            </button>
          </div>
        </form>
      )}

      {/* Broadcast List */}
      <div className="space-y-2.5">
        {visibleBroadcasts.length === 0 ? (
          <div className="bg-white dark:bg-[#1E1E24] border border-[#EADFD7] dark:border-[#32323D] rounded-2xl p-4 text-xs text-[#6B574E] dark:text-stone-400 text-center">
            Belum ada instruksi siaga dari Posko Induk Dishub Banten.
          </div>
        ) : (
          visibleBroadcasts.map((item) => {
            const style = PRIORITY_STYLE[item.priority] || PRIORITY_STYLE.Info;
            const receipts = readReceiptsByBroadcast[item.id] || [];
            const isReadByMe = receipts.some((r) => r.uid === currentUserUid);
            const createdLabel = item.createdAt?.toDate
              ? item.createdAt.toDate().toLocaleString('id-ID', {
                  day: '2-digit',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : 'Baru saja';

            return (
              <div
                key={item.id}
                className={`border rounded-2xl p-3.5 space-y-2 transition-colors ${style.card}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0">
                    <div className="mt-0.5">{style.icon}</div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${style.badge}`}
                        >
                          {item.priority}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/80 dark:bg-[#25252D] border border-black/10 dark:border-white/10 text-[#2B1D18] dark:text-stone-200">
                          {item.targetAudience}
                        </span>
                        <span className="text-[10px] text-[#6B574E] dark:text-stone-400 font-mono">
                          {createdLabel}
                        </span>
                      </div>
                      <h4 className="text-sm font-extrabold text-[#2B1D18] dark:text-stone-100 mt-1">
                        {item.title}
                      </h4>
                    </div>
                  </div>

                  {isAdmin && (
                    <div className="flex items-center gap-1 shrink-0">
                      {confirmDeleteId === item.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteId(null);
                              void onDeleteBroadcast(item.id);
                            }}
                            className="px-2 py-1 text-[10px] font-bold text-white bg-red-700 rounded-lg cursor-pointer"
                          >
                            Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 text-[10px] font-semibold text-stone-700 dark:text-stone-200 bg-white dark:bg-[#25252D] border border-stone-300 dark:border-[#3A3A47] rounded-lg cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          aria-label={`Hapus instruksi ${item.title}`}
                          className="p-1.5 text-stone-500 dark:text-stone-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-white/70 dark:hover:bg-white/10 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <p className="text-xs text-[#2B1D18] dark:text-stone-200 leading-relaxed whitespace-pre-line">
                  {item.message}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-black/5 dark:border-white/10 text-[11px]">
                  <span className="text-[#6B574E] dark:text-stone-400">
                    Pengirim: <strong className="text-[#2B1D18] dark:text-stone-100">{item.senderName}</strong>
                  </span>

                  <div className="flex items-center gap-2">
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedReceiptsId((prev) => (prev === item.id ? null : item.id))
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/80 dark:bg-[#25252D] hover:bg-white dark:hover:bg-[#2E2E38] border border-black/10 dark:border-white/10 text-[11px] font-semibold text-[#2B1D18] dark:text-stone-200 cursor-pointer"
                      >
                        <Users className="w-3 h-3" />
                        Dibaca {receipts.length} petugas
                      </button>
                    )}

                    {!isReadByMe ? (
                      <button
                        type="button"
                        disabled={markingId === item.id}
                        onClick={() => void handleMarkRead(item.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#2B1D18] dark:bg-stone-700 hover:bg-stone-800 dark:hover:bg-stone-600 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        {markingId === item.id ? 'Menyimpan...' : 'Tandai Sudah Dibaca'}
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-[11px] font-semibold">
                        <CheckCheck className="w-3 h-3" />
                        Sudah Dibaca
                      </span>
                    )}
                  </div>
                </div>

                {isAdmin && expandedReceiptsId === item.id && (
                  <div className="pt-2 border-t border-black/10 dark:border-white/10 text-[11px] text-[#2B1D18] dark:text-stone-200">
                    {receipts.length === 0 ? (
                      <span className="text-[#6B574E] dark:text-stone-400">Belum ada petugas yang menandai dibaca.</span>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {receipts.map((r) => (
                          <span
                            key={r.uid}
                            className="px-2 py-0.5 rounded-full bg-white dark:bg-[#25252D] border border-black/10 dark:border-white/10 font-medium"
                          >
                            {r.officerName}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
