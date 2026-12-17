import React from 'react';
import {
  AlertTriangle,
  BellRing,
  ClipboardCheck,
  MapPin,
  Megaphone,
  TrainFront,
  TrendingUp,
  X,
} from 'lucide-react';

export interface RealtimeAlertItem {
  id: string;
  category: 'passenger' | 'attendance' | 'chat' | 'broadcast';
  tone: 'info' | 'emerald' | 'amber' | 'red' | 'yellow';
  title: string;
  subtitle: string;
  timestampLabel: string;
  focusTarget?: {
    lat: number;
    lng: number;
    zoom?: number;
    label: string;
  };
  onOpen?: () => void;
}

interface RealtimeNotificationStackProps {
  alerts: RealtimeAlertItem[];
  onDismiss: (id: string) => void;
  onDismissAll: () => void;
  onFocusLocation?: (target: {lat: number; lng: number; zoom?: number; label: string}) => void;
}

function getToneClasses(tone: RealtimeAlertItem['tone']) {
  switch (tone) {
    case 'yellow':
      return {
        wrap: 'bg-amber-50/95 dark:bg-amber-950/92 border-amber-400/80 dark:border-amber-600/80',
        iconWrap: 'bg-amber-400 text-amber-950',
        title: 'text-amber-950 dark:text-amber-100',
        subtitle: 'text-amber-900/90 dark:text-amber-200',
      };
    case 'red':
      return {
        wrap: 'bg-red-50/95 dark:bg-red-950/92 border-red-400/80 dark:border-red-600/80',
        iconWrap: 'bg-red-600 text-white',
        title: 'text-red-950 dark:text-red-100',
        subtitle: 'text-red-900/90 dark:text-red-200',
      };
    case 'amber':
      return {
        wrap: 'bg-orange-50/95 dark:bg-stone-900/95 border-orange-300 dark:border-orange-700',
        iconWrap: 'bg-[#EA580C] text-white',
        title: 'text-slate-900 dark:text-stone-100',
        subtitle: 'text-slate-700 dark:text-stone-300',
      };
    case 'emerald':
      return {
        wrap: 'bg-emerald-50/95 dark:bg-emerald-950/92 border-emerald-300 dark:border-emerald-700',
        iconWrap: 'bg-emerald-600 text-white',
        title: 'text-emerald-950 dark:text-emerald-100',
        subtitle: 'text-emerald-900/85 dark:text-emerald-200',
      };
    default:
      return {
        wrap: 'bg-white/95 dark:bg-stone-900/95 border-sky-300 dark:border-sky-700',
        iconWrap: 'bg-[#1D4ED8] text-white',
        title: 'text-slate-900 dark:text-stone-100',
        subtitle: 'text-slate-700 dark:text-stone-300',
      };
  }
}

function getCategoryIcon(item: RealtimeAlertItem) {
  if (item.category === 'chat' && item.tone === 'yellow') {
    return <TrainFront className="w-3.5 h-3.5" />;
  }
  if (item.category === 'chat' && item.tone === 'red') {
    return <AlertTriangle className="w-3.5 h-3.5" />;
  }
  if (item.category === 'passenger') {
    return <TrendingUp className="w-3.5 h-3.5" />;
  }
  if (item.category === 'attendance') {
    return <ClipboardCheck className="w-3.5 h-3.5" />;
  }
  if (item.category === 'broadcast') {
    return <Megaphone className="w-3.5 h-3.5" />;
  }
  return <BellRing className="w-3.5 h-3.5" />;
}

export function RealtimeNotificationStack({
  alerts,
  onDismiss,
  onDismissAll,
  onFocusLocation,
}: RealtimeNotificationStackProps) {
  if (alerts.length === 0) return null;

  const visible = alerts.slice(0, 4);

  return (
    <div
      aria-live="polite"
      className="fixed top-16 right-3 z-[70] w-[320px] max-w-[calc(100vw-1.5rem)] space-y-2 pointer-events-none"
    >
      {visible.length > 1 && (
        <div className="flex justify-end pointer-events-auto">
          <button
            type="button"
            onClick={onDismissAll}
            className="px-2.5 py-1 rounded-lg bg-slate-900/85 hover:bg-slate-900 text-white text-[10px] font-semibold shadow-md backdrop-blur-sm cursor-pointer"
          >
            Tutup semua ({alerts.length})
          </button>
        </div>
      )}

      {visible.map((item) => {
        const cls = getToneClasses(item.tone);
        const clickable = Boolean(item.focusTarget || item.onOpen);
        return (
          <div
            key={item.id}
            className={`pointer-events-auto rounded-2xl border backdrop-blur-md shadow-xl p-2.5 flex items-start gap-2.5 transition-all ${cls.wrap}`}
          >
            <div className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${cls.iconWrap}`}>
              {getCategoryIcon(item)}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className={`text-[11px] font-bold truncate ${cls.title}`}>
                  {item.title}
                </span>
                <span className="text-[9px] font-mono tabular-nums text-slate-500 dark:text-stone-400 shrink-0">
                  {item.timestampLabel}
                </span>
              </div>

              <p className={`text-[11px] leading-snug mt-0.5 line-clamp-2 ${cls.subtitle}`}>
                {item.subtitle}
              </p>

              {clickable && (
                <div className="mt-1.5 flex items-center gap-2">
                  {item.focusTarget && onFocusLocation && (
                    <button
                      type="button"
                      onClick={() => {
                        onFocusLocation(item.focusTarget!);
                        onDismiss(item.id);
                      }}
                      className="inline-flex items-center gap-1 text-[10px] font-bold text-[#1D4ED8] dark:text-sky-300 hover:underline cursor-pointer"
                    >
                      <MapPin className="w-3 h-3" />
                      Fokus Peta
                    </button>
                  )}
                  {item.onOpen && (
                    <button
                      type="button"
                      onClick={() => {
                        item.onOpen?.();
                        onDismiss(item.id);
                      }}
                      className="text-[10px] font-bold text-[#EA580C] dark:text-orange-300 hover:underline cursor-pointer"
                    >
                      Buka Detail
                    </button>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => onDismiss(item.id)}
              aria-label="Tutup notifikasi"
              className="p-1 text-slate-500 hover:text-slate-900 dark:text-stone-400 dark:hover:text-white rounded-lg cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
