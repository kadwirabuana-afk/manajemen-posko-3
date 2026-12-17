import React, {useMemo} from 'react';
import {
  Activity,
  Flame,
  MapPin,
  Phone,
  Satellite,
  ShieldAlert,
  Waves,
  X,
} from 'lucide-react';
import type {BantenTsunamiSnapshot} from '../lib/bantenTsunami';
import type {
  BantenFireHotspotSnapshot,
  ParsedOfficerFireReport,
} from '../lib/bantenFire';
import type {MapFocusTarget} from './PoskoMap';

interface EmergencyDisasterBannerProps {
  tsunamiSnapshot: BantenTsunamiSnapshot | null;
  fireSnapshot: BantenFireHotspotSnapshot | null;
  officerFireReports: ParsedOfficerFireReport[];
  dismissedKeys: Set<string>;
  onDismissKey: (key: string) => void;
  onFocusMap: (target: MapFocusTarget) => void;
  onOpenTsunamiModal: () => void;
  onOpenFireModal: () => void;
  canReportFire?: boolean;
  onOpenQuickFireReport?: () => void;
  compact?: boolean;
}

export const EmergencyDisasterBanner: React.FC<EmergencyDisasterBannerProps> = ({
  tsunamiSnapshot,
  fireSnapshot,
  officerFireReports,
  dismissedKeys,
  onDismissKey,
  onFocusMap,
  onOpenTsunamiModal,
  onOpenFireModal,
  canReportFire = false,
  onOpenQuickFireReport,
  compact = false,
}) => {
  const tsunamiAlert = useMemo(() => {
    if (!tsunamiSnapshot) return null;
    const isWarning =
      tsunamiSnapshot.warningLevel === 'AWAS' ||
      tsunamiSnapshot.warningLevel === 'SIAGA' ||
      tsunamiSnapshot.warningLevel === 'WASPADA';
    const bantenQuake =
      tsunamiSnapshot.bantenRelevantQuakes.find(
        (q) => q.isTsunamiPotential || q.magnitude >= 4.5
      ) ||
      (tsunamiSnapshot.latestAutoGempa &&
      (tsunamiSnapshot.latestAutoGempa.isTsunamiPotential ||
        (tsunamiSnapshot.latestAutoGempa.isBantenRelevant &&
          tsunamiSnapshot.latestAutoGempa.magnitude >= 4.5))
        ? tsunamiSnapshot.latestAutoGempa
        : null);

    if (!isWarning && !bantenQuake) return null;
    const key = `tsunami:${bantenQuake?.eventKey || tsunamiSnapshot.warningLevel}`;
    if (dismissedKeys.has(key)) return null;

    return {
      key,
      isWarning,
      level: tsunamiSnapshot.warningLevel,
      quake: bantenQuake,
      headline: tsunamiSnapshot.warningHeadline,
      detail: bantenQuake
        ? `M ${bantenQuake.magnitude.toFixed(1)} · ${bantenQuake.depthLabel} · ±${bantenQuake.distanceToNearestBantenKm} km dari ${bantenQuake.nearestBantenLandmark} · ${bantenQuake.potensi}`
        : tsunamiSnapshot.warningDetail,
    };
  }, [tsunamiSnapshot, dismissedKeys]);

  const fireAlert = useMemo(() => {
    const activeReport = officerFireReports[0] || null;
    if (activeReport) {
      const key = `fire-report:${activeReport.id}`;
      if (!dismissedKeys.has(key)) {
        return {
          kind: 'report' as const,
          key,
          report: activeReport,
        };
      }
    }
    const leadHotspot = fireSnapshot?.hotspots[0] || null;
    if (leadHotspot) {
      const key = `fire-hotspot:${leadHotspot.id}`;
      if (!dismissedKeys.has(key)) {
        return {
          kind: 'hotspot' as const,
          key,
          hotspot: leadHotspot,
        };
      }
    }
    return null;
  }, [officerFireReports, fireSnapshot, dismissedKeys]);

  if (!tsunamiAlert && !fireAlert) return null;

  return (
    <div className="pointer-events-none flex flex-col gap-1.5">
      {tsunamiAlert && (
        <div
          role="alert"
          className={`pointer-events-auto rounded-2xl border backdrop-blur-md shadow-lg ${
            tsunamiAlert.isWarning
              ? 'bg-gradient-to-r from-red-800/95 via-rose-700/95 to-red-700/95 text-white border-red-300/80'
              : 'bg-cyan-900/92 text-white border-cyan-400/70'
          } ${compact ? 'px-3 py-2 text-[11px]' : 'px-3.5 py-2 text-xs'}`}
        >
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <div
                className={`w-7 h-7 rounded-xl bg-white/15 flex items-center justify-center shrink-0 ${
                  tsunamiAlert.isWarning ? 'banten-alert-blink' : ''
                }`}
              >
                {tsunamiAlert.isWarning ? (
                  <Waves className="w-4 h-4 text-amber-300" />
                ) : (
                  <Activity className="w-4 h-4 text-cyan-200" />
                )}
              </div>
              <div className="min-w-0">
                <div className="font-bold flex flex-wrap items-center gap-x-2 gap-y-0.5 leading-snug">
                  <span
                    className={`px-1.5 py-0.2 rounded text-[9.5px] font-black uppercase tracking-wide ${
                      tsunamiAlert.isWarning
                        ? 'bg-amber-300 text-slate-950'
                        : 'bg-cyan-500/80 text-white'
                    }`}
                  >
                    BMKG InaTEWS · {tsunamiAlert.level}
                  </span>
                  <span className="truncate font-extrabold">{tsunamiAlert.headline}</span>
                </div>
                {!compact && (
                  <div className="text-[11px] text-white/90 truncate mt-0.5">
                    {tsunamiAlert.detail}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {tsunamiAlert.quake && (
                <button
                  type="button"
                  onClick={() => {
                    const q = tsunamiAlert.quake!;
                    onFocusMap({
                      lat: q.lat,
                      lng: q.lng,
                      zoom: 9,
                      label: `Gempa BMKG M ${q.magnitude.toFixed(1)} · ${q.wilayah}`,
                      targetKind: 'tsunami_quake',
                      targetId: q.id,
                      focusNonce: Date.now(),
                    });
                  }}
                  className="px-2.5 py-1 rounded-lg bg-white text-slate-900 hover:bg-slate-100 text-[11px] font-bold whitespace-nowrap inline-flex items-center gap-1 cursor-pointer"
                >
                  <MapPin className="w-3 h-3 text-red-600" />
                  <span>{compact ? 'Peta' : 'Fokus Gempa'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onOpenTsunamiModal}
                className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold whitespace-nowrap cursor-pointer"
              >
                Panel InaTEWS
              </button>
              <button
                type="button"
                onClick={() => onDismissKey(tsunamiAlert.key)}
                aria-label="Tutup peringatan tsunami"
                className="p-1 rounded-lg text-white/80 hover:text-white hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {fireAlert && (
        <div
          role="alert"
          className={`pointer-events-auto rounded-2xl border backdrop-blur-md shadow-lg ${
            fireAlert.kind === 'report'
              ? 'bg-gradient-to-r from-red-800/95 via-orange-700/95 to-red-700/95 text-white border-orange-300/80'
              : 'bg-orange-900/92 text-white border-amber-400/70'
          } ${compact ? 'px-3 py-2 text-[11px]' : 'px-3.5 py-2 text-xs'}`}
        >
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-xl bg-white/15 flex items-center justify-center shrink-0 banten-alert-blink">
                {fireAlert.kind === 'report' ? (
                  <ShieldAlert className="w-4 h-4 text-amber-200" />
                ) : (
                  <Satellite className="w-4 h-4 text-amber-200" />
                )}
              </div>

              {fireAlert.kind === 'report' ? (
                <div className="min-w-0">
                  <div className="font-bold flex flex-wrap items-center gap-x-2 gap-y-0.5 leading-snug">
                    <span className="px-1.5 py-0.2 rounded bg-amber-300 text-slate-950 text-[9.5px] font-black uppercase tracking-wide">
                      KEBAKARAN GEOTAG
                    </span>
                    <span className="truncate font-extrabold">
                      {fireAlert.report.categoryLabel} · {fireAlert.report.corridorName}
                    </span>
                    {officerFireReports.length > 1 && (
                      <span className="text-[10px] font-semibold text-white/85">
                        (+{officerFireReports.length - 1} laporan lain)
                      </span>
                    )}
                  </div>
                  {!compact && (
                    <div className="text-[11px] text-white/90 truncate mt-0.5 inline-flex items-center gap-2 max-w-full">
                      <span className="truncate">{fireAlert.report.message}</span>
                      <span className="inline-flex items-center gap-1 font-mono text-amber-200 shrink-0">
                        <Phone className="w-3 h-3" />
                        {fireAlert.report.nearestDamkar.name} ({fireAlert.report.nearestDamkar.phone})
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="min-w-0">
                  <div className="font-bold flex flex-wrap items-center gap-x-2 gap-y-0.5 leading-snug">
                    <span className="px-1.5 py-0.2 rounded bg-amber-300 text-slate-950 text-[9.5px] font-black uppercase tracking-wide">
                      HOTSPOT SATELIT · {Math.round(fireAlert.hotspot.brightnessK)}K
                    </span>
                    <span className="truncate font-extrabold">
                      {fireAlert.hotspot.corridorName} (±{fireAlert.hotspot.distanceToCorridorKm} km)
                    </span>
                    {(fireSnapshot?.hotspots.length ?? 0) > 1 && (
                      <span className="text-[10px] font-semibold text-white/85">
                        (+{(fireSnapshot?.hotspots.length ?? 1) - 1} titik)
                      </span>
                    )}
                  </div>
                  {!compact && (
                    <div className="text-[11px] text-white/90 truncate mt-0.5">
                      {fireAlert.hotspot.satellite} · Kepercayaan {fireAlert.hotspot.confidence} ·{' '}
                      {fireAlert.hotspot.acquiredAtWib}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (fireAlert.kind === 'report') {
                    onFocusMap({
                      lat: fireAlert.report.lat,
                      lng: fireAlert.report.lng,
                      zoom: 15,
                      label: `${fireAlert.report.categoryLabel} · ${fireAlert.report.corridorName}`,
                      targetKind: 'fire_report',
                      targetId: fireAlert.report.id,
                      focusNonce: Date.now(),
                    });
                  } else {
                    onFocusMap({
                      lat: fireAlert.hotspot.lat,
                      lng: fireAlert.hotspot.lng,
                      zoom: 14,
                      label: `Hotspot ${fireAlert.hotspot.satellite} (${fireAlert.hotspot.brightnessK.toFixed(1)}K)`,
                      targetKind: 'fire_hotspot',
                      targetId: fireAlert.hotspot.id,
                      focusNonce: Date.now(),
                    });
                  }
                }}
                className="px-2.5 py-1 rounded-lg bg-white text-slate-900 hover:bg-slate-100 text-[11px] font-bold whitespace-nowrap inline-flex items-center gap-1 cursor-pointer"
              >
                <Flame className="w-3 h-3 text-red-600" />
                <span>{compact ? 'Peta' : 'Fokus Lokasi'}</span>
              </button>
              <button
                type="button"
                onClick={onOpenFireModal}
                className="hidden sm:inline-flex px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold whitespace-nowrap cursor-pointer"
              >
                Panel Kebakaran
              </button>
              {canReportFire && onOpenQuickFireReport && (
                <button
                  type="button"
                  onClick={onOpenQuickFireReport}
                  className="hidden md:inline-flex px-2.5 py-1 rounded-lg bg-amber-300 hover:bg-amber-200 text-slate-950 text-[11px] font-black whitespace-nowrap cursor-pointer"
                >
                  + Lapor Api
                </button>
              )}
              <button
                type="button"
                onClick={() => onDismissKey(fireAlert.key)}
                aria-label="Tutup peringatan kebakaran"
                className="p-1 rounded-lg text-white/80 hover:text-white hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
