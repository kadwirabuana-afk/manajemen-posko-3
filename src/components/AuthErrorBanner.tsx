import React, {useState} from 'react';
import {AlertTriangle, Check, Copy, LogIn, X} from 'lucide-react';
import {type FormattedAuthError} from '../firebase';

export function AuthErrorBanner({
  error,
  onTryRedirect,
  onClear,
}: {
  error: FormattedAuthError;
  onTryRedirect?: () => void;
  onClear?: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopyDomain = async () => {
    if (!error.domainToAuthorize) return;
    try {
      await navigator.clipboard.writeText(error.domainToAuthorize);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures in restricted WebViews
    }
  };

  return (
    <div className="p-3 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-900 space-y-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1 min-w-0">
          <div className="font-bold text-red-950 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            <span>Gagal Login ({error.code})</span>
          </div>
          <p className="leading-relaxed text-red-900 break-words">{error.message}</p>
        </div>
        {onClear && (
          <button
            type="button"
            onClick={onClear}
            aria-label="Tutup pesan error"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center text-red-700 hover:text-red-950 shrink-0 cursor-pointer rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {(error.domainToAuthorize || (error.canTryRedirect && onTryRedirect)) && (
        <div className="flex flex-wrap items-center gap-2">
          {error.domainToAuthorize && (
            <button
              type="button"
              onClick={handleCopyDomain}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl bg-white hover:bg-red-100 border border-red-300 text-xs font-semibold text-red-950 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Tersalin' : `Salin: ${error.domainToAuthorize}`}</span>
            </button>
          )}
          {error.canTryRedirect && onTryRedirect && (
            <button
              type="button"
              onClick={onTryRedirect}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl bg-[#E55039] hover:bg-[#D1412A] text-xs font-semibold text-white cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Masuk Mode Redirect</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
