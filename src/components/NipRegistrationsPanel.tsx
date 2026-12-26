import React, {useMemo, useState} from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  IdCard,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserCheck,
  XCircle,
} from 'lucide-react';
import type {NipAccountProfile} from '../types/nipAuth';

interface NipRegistrationsPanelProps {
  accounts: NipAccountProfile[];
  isLoading?: boolean;
  onApprove: (id: string) => Promise<void>;
  onReject: (id: string, reason?: string) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
  onRefresh?: () => Promise<void>;
}

function formatShortDateTime(iso?: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function NipRegistrationsPanel({
  accounts,
  isLoading = false,
  onApprove,
  onReject,
  onDelete,
  onRefresh,
}: NipRegistrationsPanelProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [showHistory, setShowHistory] = useState(false);

  const pendingAccounts = useMemo(
    () => accounts.filter((a) => a.status === 'pending'),
    [accounts]
  );
  const approvedAccounts = useMemo(
    () => accounts.filter((a) => a.status === 'approved'),
    [accounts]
  );
  const rejectedAccounts = useMemo(
    () => accounts.filter((a) => a.status === 'rejected'),
    [accounts]
  );
  const historyAccounts = useMemo(
    () => [...rejectedAccounts, ...approvedAccounts],
    [rejectedAccounts, approvedAccounts]
  );

  const handleApprove = async (id: string) => {
    setBusyId(id);
    try {
      await onApprove(id);
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmReject = async (id: string) => {
    setBusyId(id);
    try {
      await onReject(id, rejectReason.trim() || undefined);
      setRejectingId(null);
      setRejectReason('');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async (id: string) => {
    if (!onDelete) return;
    setBusyId(id);
    try {
      await onDelete(id);
      setDeletingId(null);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="bg-white dark:bg-[#1E1E24] border border-slate-200 dark:border-[#32323D] rounded-xl overflow-hidden">
      <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#32323D] flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 dark:bg-[#23232B]">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-slate-900 dark:text-stone-100 inline-flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-[#C23B26] dark:text-[#FF8A75] shrink-0" />
            <span>Pendaftar Baru Akun NIP</span>
            {pendingAccounts.length > 0 && (
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700">
                {pendingAccounts.length} Menunggu Verifikasi
              </span>
            )}
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-stone-400 mt-0.5">
            Cek kecocokan Nama dan NIP pendaftar baru sebelum menyetujui akses login NIP &amp; Password.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {historyAccounts.length > 0 ? (
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              className="text-[11px] font-semibold text-slate-700 dark:text-stone-200 hover:text-[#C23B26] dark:hover:text-[#FF8A75] font-mono tabular-nums cursor-pointer underline-offset-2 hover:underline"
            >
              {approvedAccounts.length} Aktif • {rejectedAccounts.length} Ditolak
            </button>
          ) : (
            <div className="text-[11px] text-slate-600 dark:text-stone-300 font-mono tabular-nums hidden sm:inline">
              {approvedAccounts.length} Aktif • {rejectedAccounts.length} Ditolak
            </div>
          )}
          {onRefresh && (
            <button
              type="button"
              onClick={() => void onRefresh()}
              disabled={isLoading}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#3A3A47] bg-white dark:bg-[#1B1B22] hover:bg-slate-50 dark:hover:bg-[#2A2A35] text-xs font-semibold text-slate-700 dark:text-stone-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Segarkan</span>
            </button>
          )}
        </div>
      </div>

      {/* Pending list */}
      {isLoading && accounts.length === 0 ? (
        <div className="p-5 text-xs text-slate-500 dark:text-stone-400 flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Memuat daftar pendaftar NIP...</span>
        </div>
      ) : pendingAccounts.length === 0 ? (
        <div className="px-5 py-4 text-xs text-slate-500 dark:text-stone-400 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>Tidak ada pendaftar akun NIP yang menunggu verifikasi saat ini.</span>
          </span>
          {historyAccounts.length > 0 && (
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              className="text-[11px] font-semibold text-[#C23B26] dark:text-[#FF8A75] hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <span>
                {showHistory
                  ? 'Sembunyikan'
                  : `Kelola / Hapus Akun NIP (${historyAccounts.length})`}
              </span>
              {showHistory ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>
      ) : (
        <div className="divide-y divide-amber-200/70 dark:divide-amber-900/40 bg-amber-50/35 dark:bg-amber-950/15">
          {pendingAccounts.map((acc) => {
            const isBusy = busyId === acc.id;
            const isRejectOpen = rejectingId === acc.id;
            return (
              <div key={acc.id} className="p-4 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    {acc.photoDataUrl ? (
                      <img
                        src={acc.photoDataUrl}
                        alt={acc.displayName}
                        className="w-11 h-11 rounded-xl object-cover border border-slate-200 dark:border-stone-700 shrink-0"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-xl bg-amber-100 dark:bg-amber-900/50 border border-amber-300 dark:border-amber-700 flex items-center justify-center text-sm font-bold text-amber-800 dark:text-amber-200 shrink-0">
                        {acc.displayName.slice(0, 1).toUpperCase()}
                      </div>
                    )}

                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900 dark:text-stone-100">
                          {acc.displayName}
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          <span>Menunggu Verifikasi</span>
                        </span>
                        {acc.matchedFromDirectory && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200 inline-flex items-center gap-1">
                            <ShieldCheck className="w-3 h-3" />
                            <span>Cocok Direktori</span>
                          </span>
                        )}
                      </div>

                      <div className="text-xs font-mono text-slate-700 dark:text-stone-200 inline-flex items-center gap-1.5">
                        <IdCard className="w-3.5 h-3.5 text-slate-400" />
                        <span>NIP: {acc.nip}</span>
                      </div>

                      <div className="text-[11px] text-slate-600 dark:text-stone-300">
                        {[acc.jabatan || acc.pangkat, acc.unit || acc.kesatuan, acc.externalInstitution]
                          .filter(Boolean)
                          .join(' • ')}
                      </div>

                      <div className="text-[10px] text-slate-500 dark:text-stone-400 flex flex-wrap gap-x-3 gap-y-0.5">
                        <span>Daftar: {formatShortDateTime(acc.createdAt)}</span>
                        {acc.phone && <span>HP: {acc.phone}</span>}
                        {acc.email && <span>Email: {acc.email}</span>}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleApprove(acc.id)}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-55 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      {isBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )}
                      <span>Setujui</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setRejectingId(isRejectOpen ? null : acc.id);
                        setDeletingId(null);
                        setRejectReason('');
                      }}
                      className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-55 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Tolak</span>
                    </button>
                    {onDelete && (
                      deletingId === acc.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleConfirmDelete(acc.id)}
                            className="px-2.5 py-2 rounded-xl bg-red-800 hover:bg-red-900 disabled:opacity-55 text-white text-xs font-bold cursor-pointer"
                          >
                            Ya, Hapus
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setDeletingId(null)}
                            className="px-2.5 py-2 rounded-xl bg-slate-200 dark:bg-stone-800 text-slate-700 dark:text-stone-200 text-xs font-semibold cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setDeletingId(acc.id);
                            setRejectingId(null);
                          }}
                          title="Hapus akun NIP ini"
                          className="px-2.5 py-2 rounded-xl border border-red-200 dark:border-red-800 bg-white dark:bg-[#1B1B22] hover:bg-red-50 dark:hover:bg-red-950/40 text-red-700 dark:text-red-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-55"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Hapus</span>
                        </button>
                      )
                    )}
                  </div>
                </div>

                {isRejectOpen && (
                  <div className="pl-14 flex flex-wrap items-center gap-2 pt-1">
                    <input
                      type="text"
                      maxLength={200}
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="Alasan penolakan (opsional), mis. NIP belum sesuai SK..."
                      className="flex-1 min-w-[200px] px-3 py-1.5 text-xs bg-white dark:bg-[#1B1B22] border border-red-300 dark:border-red-800 rounded-lg text-slate-900 dark:text-stone-100"
                    />
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleConfirmReject(acc.id)}
                      className="px-3 py-1.5 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-bold cursor-pointer disabled:opacity-55"
                    >
                      Konfirmasi Tolak
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRejectingId(null);
                        setRejectReason('');
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-200 dark:bg-stone-800 text-slate-700 dark:text-stone-300 text-xs font-semibold cursor-pointer"
                    >
                      Batal
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* History toggle when there are pending items too */}
      {pendingAccounts.length > 0 && historyAccounts.length > 0 && (
        <div className="px-5 py-2.5 border-t border-slate-200 dark:border-[#32323D] bg-slate-50/70 dark:bg-[#191920]">
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="text-[11px] font-semibold text-slate-600 dark:text-stone-300 hover:text-[#C23B26] inline-flex items-center gap-1 cursor-pointer"
          >
            <span>
              {showHistory ? 'Sembunyikan' : 'Tampilkan'} Riwayat Akun NIP ({approvedAccounts.length} disetujui,{' '}
              {rejectedAccounts.length} ditolak)
            </span>
            {showHistory ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      )}

      {showHistory && historyAccounts.length > 0 && (
        <div className="border-t border-slate-200 dark:border-[#32323D] divide-y divide-slate-100 dark:divide-[#2C2C36]">
          {historyAccounts.map((acc) => {
            const isBusy = busyId === acc.id;
            const isApproved = acc.status === 'approved';
            return (
              <div
                key={acc.id}
                className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900 dark:text-stone-100">
                      {acc.displayName}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        isApproved
                          ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200'
                          : 'bg-red-100 dark:bg-red-900/50 text-red-800 dark:text-red-200'
                      }`}
                    >
                      {isApproved ? 'Disetujui' : 'Ditolak'}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 dark:text-stone-400">
                    NIP: {acc.nip}
                    {acc.rejectionReason ? ` • Alasan: ${acc.rejectionReason}` : ''}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {isApproved ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={async () => {
                        setBusyId(acc.id);
                        try {
                          await onReject(acc.id, 'Akses dinonaktifkan oleh Admin Posko');
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-[11px] font-semibold cursor-pointer disabled:opacity-55"
                    >
                      Nonaktifkan
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleApprove(acc.id)}
                      className="px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-[11px] font-semibold cursor-pointer disabled:opacity-55"
                    >
                      Setujui
                    </button>
                  )}
                  {onDelete && (
                    deletingId === acc.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleConfirmDelete(acc.id)}
                          className="px-2 py-1 rounded-lg bg-red-700 hover:bg-red-800 disabled:opacity-55 text-white text-[11px] font-bold cursor-pointer"
                        >
                          Ya, Hapus
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setDeletingId(null)}
                          className="px-2 py-1 rounded-lg border border-slate-300 dark:border-stone-700 bg-white dark:bg-[#23232B] text-slate-700 dark:text-stone-200 text-[11px] font-semibold cursor-pointer"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setDeletingId(acc.id)}
                        title="Hapus akun NIP ini"
                        className="px-2.5 py-1 rounded-lg border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-55"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Hapus</span>
                      </button>
                    )
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
