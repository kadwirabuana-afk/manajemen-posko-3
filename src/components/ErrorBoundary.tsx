import React from 'react';
import {AlertTriangle, RotateCcw} from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  {children: React.ReactNode},
  ErrorBoundaryState
> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = {hasError: false, errorMessage: ''};
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Terjadi kesalahan aplikasi yang tidak terduga.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Uncaught ErrorBoundary error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let friendlyMessage = this.state.errorMessage;
      const lowerMsg = friendlyMessage.toLowerCase();
      if (
        lowerMsg.includes('failed to fetch dynamically imported module') ||
        lowerMsg.includes('loading chunk') ||
        lowerMsg.includes('importing a module script failed')
      ) {
        friendlyMessage =
          'Komponen tampilan gagal dimuat karena pembaruan aplikasi atau gangguan jaringan. Tekan "Muat Ulang Aplikasi" untuk menyegarkan.';
      } else {
        try {
          const parsed = JSON.parse(this.state.errorMessage);
          if (parsed?.error) {
            friendlyMessage = `Akses data (${parsed.operationType} · ${parsed.path || '-'}): ${parsed.error}`;
          }
        } catch {
          // Keep raw message if not JSON
        }
      }

      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-lg bg-red-50 text-red-700 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1 min-w-0">
                <h2 className="text-lg font-semibold text-slate-900">
                  Terjadi Gangguan Sistem
                </h2>
                <p className="text-sm text-slate-600 break-words">{friendlyMessage}</p>
              </div>
            </div>
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
                Muat Ulang Aplikasi
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
