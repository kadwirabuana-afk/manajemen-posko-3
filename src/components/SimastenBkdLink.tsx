import React from 'react';
import {ExternalLink} from 'lucide-react';

export const SIMASTEN_BKD_URL = 'https://simasten.bantenprov.go.id/';
export const SIMASTEN_ICON_SRC = '/assets/simasten-icon.png';

interface SimastenBkdLinkProps {
  variant?: 'header' | 'workspace' | 'card' | 'menu' | 'inline';
  onAfterClick?: () => void;
}

export function SimastenBkdLink({variant = 'header', onAfterClick}: SimastenBkdLinkProps) {
  if (variant === 'card') {
    return (
      <a
        href={SIMASTEN_BKD_URL}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onAfterClick}
        aria-label="Buka Simasten untuk absensi resmi ke BKD Provinsi Banten"
        className="w-full min-h-[48px] px-3.5 py-2.5 rounded-2xl border border-[#EADFD7] dark:border-slate-700 bg-white dark:bg-[#1E1E26] hover:bg-stone-50 dark:hover:bg-slate-800/80 flex items-center justify-between gap-3 transition-colors group"
      >
        <span className="flex items-center gap-3 min-w-0">
          <img
            src={SIMASTEN_ICON_SRC}
            alt="Simasten BKD Provinsi Banten"
            referrerPolicy="no-referrer"
            className="w-8 h-8 object-contain shrink-0"
          />
          <span className="min-w-0">
            <span className="block text-sm font-bold text-[#2B1D18] dark:text-slate-100 leading-tight truncate">
              Simasten
            </span>
            <span className="block text-[11px] font-medium text-[#6B574E] dark:text-slate-400 leading-tight truncate">
              Absensi resmi ke BKD Prov. Banten
            </span>
          </span>
        </span>
        <span className="inline-flex items-center gap-1 text-xs font-bold text-[#4D7C0F] dark:text-[#A3E635] whitespace-nowrap shrink-0 group-hover:translate-x-0.5 transition-transform">
          <span>Buka</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </span>
      </a>
    );
  }

  if (variant === 'menu') {
    return (
      <a
        href={SIMASTEN_BKD_URL}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onAfterClick}
        title="Simasten — Absensi resmi ke BKD Provinsi Banten"
        className="py-1.5 px-2.5 bg-lime-50 dark:bg-lime-950/40 hover:bg-lime-100 dark:hover:bg-lime-900/50 text-slate-900 dark:text-lime-100 border border-lime-300/80 dark:border-lime-800/70 text-[11px] font-bold rounded-xl inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
      >
        <img
          src={SIMASTEN_ICON_SRC}
          alt="Simasten"
          referrerPolicy="no-referrer"
          className="w-4 h-4 object-contain shrink-0"
        />
        <span>Simasten</span>
        <ExternalLink className="w-3 h-3 text-lime-700 dark:text-lime-400 shrink-0" />
      </a>
    );
  }

  if (variant === 'inline') {
    return (
      <a
        href={SIMASTEN_BKD_URL}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onAfterClick}
        className="flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl border border-lime-300/80 dark:border-lime-800/70 bg-lime-50/70 dark:bg-lime-950/30 hover:bg-lime-100/80 dark:hover:bg-lime-950/50 transition-colors"
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <img
            src={SIMASTEN_ICON_SRC}
            alt="Simasten"
            referrerPolicy="no-referrer"
            className="w-6 h-6 object-contain shrink-0"
          />
          <span className="min-w-0">
            <span className="block text-xs font-bold text-slate-900 dark:text-stone-100 truncate">
              Simasten · Absensi Resmi BKD
            </span>
            <span className="block text-[11px] text-slate-600 dark:text-stone-400 truncate">
              Lanjutkan absensi resmi ke BKD di simasten.bantenprov.go.id
            </span>
          </span>
        </span>
        <ExternalLink className="w-4 h-4 text-lime-700 dark:text-lime-400 shrink-0" />
      </a>
    );
  }

  if (variant === 'workspace') {
    return (
      <a
        href={SIMASTEN_BKD_URL}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onAfterClick}
        title="Simasten — Absensi Resmi ke BKD Provinsi Banten"
        aria-label="Simasten — Absensi Resmi ke BKD Provinsi Banten"
        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-stone-800 dark:text-slate-100 bg-white/95 dark:bg-[#24242C] hover:bg-stone-50 dark:hover:bg-slate-800 border border-stone-200 dark:border-slate-700 rounded-xl transition-colors whitespace-nowrap shrink-0 shadow-2xs"
      >
        <img
          src={SIMASTEN_ICON_SRC}
          alt="Simasten"
          referrerPolicy="no-referrer"
          className="w-4 h-4 object-contain shrink-0"
        />
        <span>Simasten</span>
        <ExternalLink className="w-3 h-3 text-[#4D7C0F] dark:text-[#A3E635] shrink-0" />
      </a>
    );
  }

  return (
    <a
      href={SIMASTEN_BKD_URL}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onAfterClick}
      title="Simasten — Absensi Resmi ke BKD Provinsi Banten"
      aria-label="Simasten — Absensi Resmi ke BKD Provinsi Banten"
      className="h-8 px-2 rounded-full border border-white/65 dark:border-stone-700/60 bg-white/55 dark:bg-stone-900/55 hover:bg-white/80 dark:hover:bg-stone-800/80 backdrop-blur-sm text-[#1C1917] dark:text-stone-100 inline-flex items-center gap-1.5 text-[11px] font-bold transition-colors whitespace-nowrap shrink-0"
    >
      <img
        src={SIMASTEN_ICON_SRC}
        alt="Simasten"
        referrerPolicy="no-referrer"
        className="w-4 h-4 object-contain shrink-0"
      />
      <span className="hidden xl:inline">Simasten</span>
      <ExternalLink className="w-3 h-3 text-[#4D7C0F] dark:text-[#A3E635] shrink-0 hidden 2xl:inline" />
    </a>
  );
}
