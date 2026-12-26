import React, {useEffect, useRef, useState} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  IdCard,
  Loader2,
  LogIn,
  Search,
  ShieldCheck,
  UserPlus,
  XCircle,
} from 'lucide-react';
import {normalizeOfficialIdDigits} from '../lib/employeeDirectory';
import {
  checkNipNameMatch,
  loginWithNipPassword,
  registerNipAccount,
  searchNipDirectory,
} from '../lib/nipAuthClient';
import type {
  NipAccountProfile,
  NipDirectorySuggestion,
  NipLoginSuccessResponse,
  NipMatchResult,
} from '../types/nipAuth';

interface NipLoginFormProps {
  initialNip?: string;
  onSuccess: (session: NipLoginSuccessResponse) => void;
  onSwitchToRegister: () => void;
}

export function NipLoginForm({
  initialNip = '',
  onSuccess,
  onSwitchToRegister,
}: NipLoginFormProps) {
  const [nip, setNip] = useState(initialNip);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [statusNotice, setStatusNotice] = useState<{
    kind: 'pending' | 'rejected' | 'error';
    title: string;
    message: string;
    detail?: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusNotice(null);
    const cleanNip = normalizeOfficialIdDigits(nip);
    if (!cleanNip || !password) {
      setStatusNotice({
        kind: 'error',
        title: 'Data Belum Lengkap',
        message: 'Masukkan NIP / NI PPPK dan password Anda.',
      });
      return;
    }

    setLoading(true);
    try {
      const result = await loginWithNipPassword(cleanNip, password);
      if (result.ok) {
        onSuccess(result.data);
        return;
      }

      if (result.error.code === 'ACCOUNT_PENDING' || result.error.status === 'pending') {
        setStatusNotice({
          kind: 'pending',
          title: 'Menunggu Verifikasi Admin Posko',
          message:
            result.error.error ||
            'Akun Anda masih menunggu persetujuan Admin Posko sebelum dapat masuk.',
          detail: result.error.displayName
            ? `${result.error.displayName} • NIP ${result.error.nip || cleanNip}`
            : undefined,
        });
      } else if (result.error.code === 'ACCOUNT_REJECTED' || result.error.status === 'rejected') {
        setStatusNotice({
          kind: 'rejected',
          title: 'Pendaftaran Akun Ditolak',
          message:
            result.error.error ||
            'Pendaftaran akun Anda ditolak oleh Admin Posko. Silakan hubungi Admin atau daftar ulang.',
          detail: result.error.displayName
            ? `${result.error.displayName} • NIP ${result.error.nip || cleanNip}`
            : undefined,
        });
      } else {
        setStatusNotice({
          kind: 'error',
          title: 'Login Gagal',
          message: result.error.error || 'NIP atau password tidak sesuai.',
        });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
      {statusNotice && (
        <div
          role="alert"
          className={`rounded-2xl border p-3 text-xs space-y-1 ${
            statusNotice.kind === 'pending'
              ? 'bg-amber-50 dark:bg-amber-950/45 border-amber-300 dark:border-amber-700/70 text-amber-950 dark:text-amber-100'
              : 'bg-red-50 dark:bg-red-950/45 border-red-200 dark:border-red-800/70 text-red-900 dark:text-red-100'
          }`}
        >
          <div className="font-bold flex items-center gap-1.5">
            {statusNotice.kind === 'pending' ? (
              <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            ) : statusNotice.kind === 'rejected' ? (
              <XCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
            )}
            <span>{statusNotice.title}</span>
          </div>
          {statusNotice.detail && (
            <div className="font-mono text-[11px] opacity-85">{statusNotice.detail}</div>
          )}
          <p className="text-[11px] leading-relaxed opacity-95">{statusNotice.message}</p>
        </div>
      )}

      <div>
        <label className="block text-[11px] font-semibold text-slate-700 dark:text-stone-300 mb-1">
          NIP / NI PPPK
        </label>
        <div className="relative">
          <IdCard className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            inputMode="numeric"
            required
            autoComplete="username"
            value={nip}
            onChange={(e) => setNip(normalizeOfficialIdDigits(e.target.value).slice(0, 22))}
            placeholder="Masukkan 18 digit NIP / NI PPPK"
            className="w-full pl-9 pr-3 py-2.5 text-xs font-mono bg-slate-50 dark:bg-stone-900 text-slate-900 dark:text-stone-100 border border-slate-300 dark:border-stone-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C23B26]/30 focus:border-[#C23B26]"
          />
        </div>
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-slate-700 dark:text-stone-300 mb-1">
          Password
        </label>
        <div className="relative">
          <input
            type={showPassword ? 'text' : 'password'}
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Masukkan password akun Anda"
            className="w-full pl-3 pr-10 py-2.5 text-xs bg-slate-50 dark:bg-stone-900 text-slate-900 dark:text-stone-100 border border-slate-300 dark:border-stone-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C23B26]/30 focus:border-[#C23B26]"
          />
          <button
            type="button"
            aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
            onClick={() => setShowPassword((v) => !v)}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-stone-200 absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
          >
            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl bg-[#C23B26] hover:bg-[#A9311E] disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-colors"
      >
        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
        <span>{loading ? 'Memeriksa Akun...' : 'Masuk dengan NIP'}</span>
      </button>

      <div className="text-center text-[11px] text-slate-500 dark:text-stone-400 pt-1">
        Belum punya akun NIP?{' '}
        <button
          type="button"
          onClick={onSwitchToRegister}
          className="font-bold text-[#C23B26] dark:text-[#FF8A75] hover:underline cursor-pointer"
        >
          Daftar sekarang
        </button>
      </div>
    </form>
  );
}

interface NipRegisterFormProps {
  onSwitchToLogin: (registeredNip?: string) => void;
  onAutoVerified?: (session: NipLoginSuccessResponse) => void;
}

export function NipRegisterForm({onSwitchToLogin, onAutoVerified}: NipRegisterFormProps) {
  const [name, setName] = useState('');
  const [nip, setNip] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [suggestions, setSuggestions] = useState<NipDirectorySuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [selectedNameFromList, setSelectedNameFromList] = useState<string | null>(null);

  const [matchChecking, setMatchChecking] = useState(false);
  const [matchResult, setMatchResult] = useState<NipMatchResult | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [registeredAccount, setRegisteredAccount] = useState<NipAccountProfile | null>(null);
  const [registeredSession, setRegisteredSession] = useState<NipLoginSuccessResponse | null>(null);
  const [registeredMessage, setRegisteredMessage] = useState('');

  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close autocomplete dropdown when clicking outside
  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, []);

  // Live autocomplete search from Dishub Banten directory
  useEffect(() => {
    const trimmed = name.trim();
    if (trimmed.length < 2 || selectedNameFromList === name) {
      setSuggestions([]);
      setLoadingSuggestions(false);
      return;
    }

    let cancelled = false;
    setLoadingSuggestions(true);
    const timer = window.setTimeout(async () => {
      try {
        const list = await searchNipDirectory(trimmed, 10);
        if (!cancelled) {
          setSuggestions(list);
          setShowSuggestions(true);
        }
      } finally {
        if (!cancelled) setLoadingSuggestions(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [name, selectedNameFromList]);

  // Automatic NIP & Name matching verification when both are provided
  useEffect(() => {
    const cleanName = name.trim();
    const cleanNip = normalizeOfficialIdDigits(nip);
    if (cleanName.length < 2 || cleanNip.length < 18) {
      setMatchResult(null);
      setMatchChecking(false);
      return;
    }

    let cancelled = false;
    setMatchChecking(true);
    const timer = window.setTimeout(async () => {
      try {
        const result = await checkNipNameMatch(cleanName, cleanNip);
        if (!cancelled) {
          setMatchResult(result);
        }
      } finally {
        if (!cancelled) setMatchChecking(false);
      }
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [name, nip]);

  const handleSelectSuggestion = (item: NipDirectorySuggestion) => {
    setName(item.name);
    setSelectedNameFromList(item.name);
    setShowSuggestions(false);
    setSuggestions([]);
    setSubmitError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const cleanName = name.trim();
    const cleanNip = normalizeOfficialIdDigits(nip);

    if (cleanName.length < 2) {
      setSubmitError('Ketik dan pilih nama lengkap Anda dari daftar saran pegawai.');
      return;
    }
    if (cleanNip.length < 18) {
      setSubmitError(`NIP / NI PPPK harus lengkap 18 digit (saat ini ${cleanNip.length} digit).`);
      return;
    }
    if (password.length < 6) {
      setSubmitError('Password minimal 6 karakter.');
      return;
    }
    if (password !== confirmPassword) {
      setSubmitError('Konfirmasi password tidak sama dengan password yang dibuat.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await registerNipAccount({
        name: cleanName,
        nip: cleanNip,
        password,
        confirmPassword,
      });
      if (!res.ok) {
        setSubmitError(res.error);
        return;
      }
      setRegisteredAccount(res.account);
      setRegisteredMessage(res.message);
      if (res.account.status === 'approved' && res.token && res.expiresAt) {
        setRegisteredSession({
          token: res.token,
          expiresAt: res.expiresAt,
          account: res.account,
        });
      } else {
        setRegisteredSession(null);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (registeredAccount) {
    const isApproved = registeredAccount.status === 'approved';
    const roleLabel = registeredAccount.secondaryDutyCategory
      ? `${registeredAccount.dutyCategory} & ${registeredAccount.secondaryDutyCategory}`
      : registeredAccount.dutyCategory;
    const poskoList = registeredAccount.assignedPoskoNames || [];

    return (
      <div className="space-y-3.5">
        <div
          className={`rounded-2xl border p-4 space-y-2.5 ${
            isApproved
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700/70 text-emerald-950 dark:text-emerald-100'
              : 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700/70 text-amber-950 dark:text-amber-100'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {isApproved ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <Clock className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1 min-w-0">
              <div className="text-sm font-bold">
                {isApproved
                  ? 'Akun Terverifikasi Otomatis & Aktif'
                  : 'Menunggu Verifikasi Admin Posko'}
              </div>
              <p className="text-[11px] leading-relaxed opacity-95">{registeredMessage}</p>
            </div>
          </div>

          <div
            className={`rounded-xl bg-white/90 dark:bg-stone-900/75 border p-3 space-y-1.5 text-xs ${
              isApproved
                ? 'border-emerald-200 dark:border-emerald-800/50'
                : 'border-amber-200 dark:border-amber-800/50'
            }`}
          >
            <div className="font-bold text-slate-900 dark:text-stone-100">
              {registeredAccount.displayName}
            </div>
            <div className="font-mono text-[11px] text-slate-600 dark:text-stone-300">
              NIP: {registeredAccount.nip}
            </div>
            {registeredAccount.jabatan && (
              <div className="text-[11px] text-slate-600 dark:text-stone-300">
                Jabatan: {registeredAccount.jabatan}
              </div>
            )}
            {registeredAccount.unit && (
              <div className="text-[11px] text-slate-600 dark:text-stone-300">
                Bidang/Unit: {registeredAccount.unit}
              </div>
            )}

            {isApproved && (
              <div className="pt-1.5 mt-1 border-t border-emerald-100 dark:border-emerald-900/60 space-y-1 text-[11px]">
                <div className="text-emerald-900 dark:text-emerald-200">
                  <span className="font-semibold">Peran:</span> {roleLabel}
                </div>
                <div className="text-emerald-900 dark:text-emerald-200">
                  <span className="font-semibold">Posisi / Posko:</span>{' '}
                  {poskoList.length > 0
                    ? poskoList.join(', ')
                    : 'Belum ada penjadwalan posko aktif (mengikuti plotting Admin Posko)'}
                </div>
                {registeredAccount.assignedShift && (
                  <div className="text-emerald-900 dark:text-emerald-200">
                    <span className="font-semibold">Shift:</span> {registeredAccount.assignedShift}
                  </div>
                )}
              </div>
            )}

            <div className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 pt-0.5 inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isApproved
                  ? 'Tidak perlu menunggu verifikasi Admin — akun siap digunakan.'
                  : 'Data diri ditautkan otomatis — tidak perlu isi ulang formulir biodata.'}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            if (isApproved && registeredSession && onAutoVerified) {
              onAutoVerified(registeredSession);
              return;
            }
            onSwitchToLogin(registeredAccount.nip);
          }}
          className={`w-full min-h-[44px] px-4 py-2.5 rounded-2xl text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer ${
            isApproved
              ? 'bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-700'
              : 'bg-[#1C1917] dark:bg-[#C23B26] hover:bg-stone-800 dark:hover:bg-[#A9311E]'
          }`}
        >
          <LogIn className="w-4 h-4" />
          <span>
            {isApproved && registeredSession && onAutoVerified
              ? 'Langsung Masuk ke Aplikasi'
              : 'Kembali ke Halaman Login NIP'}
          </span>
        </button>
      </div>
    );
  }

  const cleanNipDigits = normalizeOfficialIdDigits(nip);

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
      <div className="rounded-xl bg-slate-50 dark:bg-stone-900 border border-slate-200 dark:border-stone-700/80 px-3 py-2 text-[11px] text-slate-600 dark:text-stone-300 leading-relaxed flex items-start gap-2">
        <ShieldCheck className="w-4 h-4 text-[#C23B26] dark:text-[#FF8A75] shrink-0 mt-0.5" />
        <span>
          Cukup isi <strong>Nama</strong> (pilih dari saran), <strong>NIP</strong>, dan buat{' '}
          <strong>Password</strong>. Jika NIP cocok dengan direktori pegawai, akun{' '}
          <strong>langsung terverifikasi otomatis</strong> beserta peran dan posisi poskonya.
        </span>
      </div>

      {submitError && (
        <div
          role="alert"
          className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 px-3 py-2 text-[11px] font-semibold text-red-800 dark:text-red-200 flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{submitError}</span>
        </div>
      )}

      {/* Autocomplete Nama Pegawai */}
      <div ref={dropdownRef} className="relative">
        <label className="block text-[11px] font-semibold text-slate-700 dark:text-stone-300 mb-1">
          Nama Lengkap Pegawai *
        </label>
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            required
            autoComplete="off"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setSelectedNameFromList(null);
              setSubmitError(null);
              if (e.target.value.trim().length >= 2) {
                setShowSuggestions(true);
              }
            }}
            onFocus={() => {
              if (suggestions.length > 0 && selectedNameFromList !== name) {
                setShowSuggestions(true);
              }
            }}
            placeholder="Ketik beberapa huruf nama Anda..."
            className="w-full pl-9 pr-8 py-2.5 text-xs bg-slate-50 dark:bg-stone-900 text-slate-900 dark:text-stone-100 border border-slate-300 dark:border-stone-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C23B26]/30 focus:border-[#C23B26]"
          />
          {loadingSuggestions && (
            <Loader2 className="w-3.5 h-3.5 text-slate-400 animate-spin absolute right-3 top-1/2 -translate-y-1/2" />
          )}
        </div>

        {showSuggestions && suggestions.length > 0 && (
          <div className="absolute z-30 left-0 right-0 mt-1 max-h-48 overflow-y-auto rounded-xl bg-white dark:bg-[#23232B] border border-slate-200 dark:border-stone-700 shadow-xl divide-y divide-slate-100 dark:divide-stone-800">
            {suggestions.map((item, idx) => (
              <button
                key={`${item.name}-${idx}`}
                type="button"
                onClick={() => handleSelectSuggestion(item)}
                className="w-full text-left px-3 py-2 hover:bg-slate-50 dark:hover:bg-stone-800 transition-colors cursor-pointer"
              >
                <div className="text-xs font-semibold text-slate-900 dark:text-stone-100 truncate">
                  {item.name}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-stone-400 flex items-center justify-between gap-2 mt-0.5">
                  <span className="truncate">
                    {item.jabatan || item.unit || item.agency || 'Dishub Provinsi Banten'}
                  </span>
                  {!item.hasNip && (
                    <span className="text-amber-600 dark:text-amber-400 font-semibold shrink-0">
                      NIP belum tercatat
                    </span>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Input NIP */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="text-[11px] font-semibold text-slate-700 dark:text-stone-300">
            NIP / NI PPPK (18 Digit) *
          </label>
          <span
            className={`text-[10px] font-mono font-semibold ${
              cleanNipDigits.length === 18
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-slate-500 dark:text-stone-400'
            }`}
          >
            {cleanNipDigits.length}/18 digit
          </span>
        </div>
        <div className="relative">
          <IdCard className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            inputMode="numeric"
            required
            autoComplete="off"
            value={nip}
            onChange={(e) => {
              setNip(normalizeOfficialIdDigits(e.target.value).slice(0, 22));
              setSubmitError(null);
            }}
            placeholder="Contoh: 198810042025211027"
            className="w-full pl-9 pr-3 py-2.5 text-xs font-mono bg-slate-50 dark:bg-stone-900 text-slate-900 dark:text-stone-100 border border-slate-300 dark:border-stone-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C23B26]/30 focus:border-[#C23B26]"
          />
        </div>
      </div>

      {/* Live Match Verification Indicator */}
      {matchChecking && (
        <div className="rounded-xl bg-slate-50 dark:bg-stone-900 border border-slate-200 dark:border-stone-700 px-3 py-2 text-[11px] text-slate-600 dark:text-stone-300 flex items-center gap-2">
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
          <span>Mencocokkan Nama dan NIP dengan direktori Dishub Banten...</span>
        </div>
      )}
      {!matchChecking && matchResult?.matched && matchResult.profile && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-3 py-2 text-[11px] text-emerald-900 dark:text-emerald-100 space-y-0.5">
          <div className="font-bold flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>Data Cocok dengan Direktori</span>
          </div>
          <div className="font-semibold">{matchResult.profile.displayName}</div>
          {(matchResult.profile.jabatan || matchResult.profile.unit) && (
            <div className="opacity-90">
              {[matchResult.profile.jabatan, matchResult.profile.unit].filter(Boolean).join(' • ')}
            </div>
          )}
        </div>
      )}
      {!matchChecking && matchResult && !matchResult.matched && (
        <div className="rounded-xl bg-red-50 dark:bg-red-950/45 border border-red-200 dark:border-red-800 px-3 py-2 text-[11px] font-medium text-red-800 dark:text-red-200 flex items-start gap-2">
          <XCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{matchResult.error || 'NIP tidak cocok dengan nama yang dipilih.'}</span>
        </div>
      )}

      {/* Password & Confirm Password */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label className="block text-[11px] font-semibold text-slate-700 dark:text-stone-300 mb-1">
            Buat Password *
          </label>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              required
              minLength={6}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min. 6 karakter"
              className="w-full pl-3 pr-9 py-2 text-xs bg-slate-50 dark:bg-stone-900 text-slate-900 dark:text-stone-100 border border-slate-300 dark:border-stone-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C23B26]/30 focus:border-[#C23B26]"
            />
            <button
              type="button"
              aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
              onClick={() => setShowPassword((v) => !v)}
              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-stone-200 absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-700 dark:text-stone-300 mb-1">
            Konfirmasi Password *
          </label>
          <div className="relative">
            <input
              type={showConfirm ? 'text' : 'password'}
              required
              minLength={6}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ulangi password"
              className="w-full pl-3 pr-9 py-2 text-xs bg-slate-50 dark:bg-stone-900 text-slate-900 dark:text-stone-100 border border-slate-300 dark:border-stone-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C23B26]/30 focus:border-[#C23B26]"
            />
            <button
              type="button"
              aria-label={showConfirm ? 'Sembunyikan konfirmasi' : 'Tampilkan konfirmasi'}
              onClick={() => setShowConfirm((v) => !v)}
              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-stone-200 absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
            >
              {showConfirm ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>

      <button
        type="submit"
        disabled={submitting || matchChecking || (matchResult !== null && !matchResult.matched)}
        className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl bg-[#C23B26] hover:bg-[#A9311E] disabled:opacity-55 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-colors"
      >
        {submitting ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <UserPlus className="w-4 h-4" />
        )}
        <span>{submitting ? 'Mendaftarkan Akun...' : 'Daftar Akun Petugas'}</span>
      </button>

      <div className="text-center text-[11px] text-slate-500 dark:text-stone-400 pt-0.5">
        Sudah punya akun?{' '}
        <button
          type="button"
          onClick={() => onSwitchToLogin()}
          className="font-bold text-[#C23B26] dark:text-[#FF8A75] hover:underline cursor-pointer"
        >
          Masuk dengan NIP
        </button>
      </div>
    </form>
  );
}
