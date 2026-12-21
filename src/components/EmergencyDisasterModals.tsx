import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  Activity,
  AlertTriangle,
  Camera,
  Flame,
  LocateFixed,
  MapPin,
  Navigation,
  Phone,
  RefreshCw,
  Satellite,
  Send,
  ShieldAlert,
  Thermometer,
  Volume2,
  Waves,
  Wind,
  X,
} from 'lucide-react';
import {
  BANTEN_TSUNAMI_EVACUATION_POINTS,
  BANTEN_TSUNAMI_HAZARD_ZONES,
  haversineKm,
  type BantenTsunamiSnapshot,
  type BmkgEarthquakeItem,
} from '../lib/bantenTsunami';
import {
  BANTEN_DAMKAR_STATIONS,
  findNearestDamkarStation,
  findNearestFireCorridor,
  type BantenFireHotspotSnapshot,
  type FireRiskLevel,
  type ParsedOfficerFireReport,
} from '../lib/bantenFire';
import {playFireAlarmSfx, playTsunamiSirenSfx} from '../lib/notificationSfx';
import {clampLat, clampLng, formatRelativeTimeId, getUserAssignedPoskos} from '../lib/validation';
import type {Posko, PoskoAssignment, UserBadge} from '../types/posko';
import type {PoskoChatSendInput} from './PoskoChatPopupPanel';
import type {MapFocusTarget} from './PoskoMap';

function getTsunamiBadgeStyle(level: BantenTsunamiSnapshot['warningLevel']) {
  switch (level) {
    case 'AWAS':
      return 'bg-red-700 text-white border-red-400';
    case 'SIAGA':
      return 'bg-orange-600 text-white border-orange-300';
    case 'WASPADA':
      return 'bg-amber-500 text-slate-950 border-amber-200';
    case 'GEMPA_TERKINI':
      return 'bg-sky-600 text-white border-sky-300';
    default:
      return 'bg-emerald-600 text-white border-emerald-300';
  }
}

function getFireRiskBadgeStyle(level: FireRiskLevel) {
  switch (level) {
    case 'EKSTREM':
      return 'bg-red-700 text-white border-red-400';
    case 'TINGGI':
      return 'bg-orange-600 text-white border-orange-300';
    case 'SEDANG':
      return 'bg-amber-400 text-slate-950 border-amber-200';
    default:
      return 'bg-emerald-600 text-white border-emerald-300';
  }
}

interface TsunamiEarlyWarningModalProps {
  open: boolean;
  onClose: () => void;
  snapshot: BantenTsunamiSnapshot | null;
  loading: boolean;
  simulationActive: boolean;
  onToggleSimulation: (next: boolean) => void;
  isPublicReadOnly?: boolean;
  onRefresh: () => void;
  onFocusMap: (target: MapFocusTarget) => void;
}

export function TsunamiEarlyWarningModal({
  open,
  onClose,
  snapshot,
  loading,
  simulationActive,
  onToggleSimulation,
  isPublicReadOnly = false,
  onRefresh,
  onFocusMap,
}: TsunamiEarlyWarningModalProps) {
  if (!open) return null;

  const warningLevel = snapshot?.warningLevel || 'AMAN';
  const latest = snapshot?.latestAutoGempa || null;
  const bantenQuakes = snapshot?.bantenRelevantQuakes || [];
  const otherQuakes = snapshot?.recentNationalQuakes || [];

  const handleFocusQuake = (q: BmkgEarthquakeItem) => {
    onFocusMap({
      lat: q.lat,
      lng: q.lng,
      zoom: 9,
      label: `Gempa BMKG M ${q.magnitude.toFixed(1)} · ${q.wilayah}`,
      targetKind: 'tsunami_quake',
      targetId: q.id,
      focusNonce: Date.now(),
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Peringatan Dini Tsunami BMKG InaTEWS Selat Sunda & Banten"
      className="fixed inset-0 z-[1200] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    >
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-stone-950 border border-slate-200 dark:border-stone-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div
          className={`px-4 py-3 flex flex-wrap items-center justify-between gap-2 border-b ${
            warningLevel === 'AWAS' || warningLevel === 'SIAGA' || warningLevel === 'WASPADA'
              ? 'bg-gradient-to-r from-red-700 via-rose-700 to-orange-700 text-white border-red-400/50'
              : 'bg-slate-900 dark:bg-stone-900 text-white border-slate-700'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/25 inline-flex items-center justify-center shrink-0">
              <Waves className="w-5 h-5 text-cyan-200" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm sm:text-base font-extrabold tracking-tight truncate">
                  Peringatan Dini Tsunami · BMKG InaTEWS
                </h2>
                <span
                  className={`px-2 py-0.5 rounded-md border text-[10px] font-black uppercase tracking-wider ${getTsunamiBadgeStyle(
                    warningLevel
                  )}`}
                >
                  STATUS: {warningLevel}
                </span>
              </div>
              <p className="text-[11px] text-white/80 truncate">
                {snapshot?.sourceLabel || 'Selat Sunda & Pesisir Banten'} · Update{' '}
                {snapshot?.fetchedAtWib || 'Memuat...'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!isPublicReadOnly && (
              <button
                type="button"
                onClick={() => {
                  const next = !simulationActive;
                  onToggleSimulation(next);
                  if (next) {
                    playTsunamiSirenSfx({force: true});
                  }
                }}
                className={`h-8 px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
                  simulationActive
                    ? 'bg-amber-400 text-slate-950 border-amber-200'
                    : 'bg-white/12 hover:bg-white/20 text-white border-white/25'
                }`}
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>{simulationActive ? 'Hentikan Simulasi' : 'Uji Sirene & Simulasi'}</span>
              </button>
            )}
            <button
              type="button"
              disabled={loading}
              onClick={onRefresh}
              className="h-8 px-2.5 rounded-lg bg-white/12 hover:bg-white/20 text-white border border-white/25 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Sinkron BMKG</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup panel peringatan dini tsunami"
              className="w-8 h-8 rounded-lg bg-white/12 hover:bg-white/25 text-white inline-flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Top Warning Summary */}
          <div
            className={`rounded-xl border p-3.5 space-y-1.5 ${
              warningLevel === 'AWAS' || warningLevel === 'SIAGA' || warningLevel === 'WASPADA'
                ? 'bg-red-50 dark:bg-red-950/45 border-red-300 dark:border-red-800 text-red-950 dark:text-red-100'
                : 'bg-slate-50 dark:bg-stone-900/70 border-slate-200 dark:border-stone-800 text-slate-900 dark:text-stone-100'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-0.5">
                <div className="text-xs sm:text-sm font-extrabold">
                  {snapshot?.warningHeadline || 'Menghubungkan ke server BMKG InaTEWS...'}
                </div>
                <p className="text-[11px] sm:text-xs opacity-90 leading-relaxed">
                  {snapshot?.warningDetail ||
                    'Memantau data autogempa, gempaterkini, dan gempadirasakan untuk Selat Sunda & Banten.'}
                </p>
              </div>
              {latest && (
                <button
                  type="button"
                  onClick={() => handleFocusQuake(latest)}
                  className="px-2.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>Fokus Episentrum</span>
                </button>
              )}
            </div>
            {snapshot?.lastError && (
              <div className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                Catatan feed: {snapshot.lastError}
              </div>
            )}
          </div>

          {/* Latest AutoGempa & Shakemap */}
          {latest && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="md:col-span-2 rounded-xl border border-slate-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-stone-400 inline-flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-rose-600" />
                    Gempa BMKG Terbaru (AutoGempa)
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-stone-400">
                    {latest.tanggal} · {latest.jam}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="px-3 py-2 rounded-xl bg-rose-600 text-white text-center min-w-[78px]">
                    <div className="text-[9px] font-bold uppercase opacity-85">Magnitudo</div>
                    <div className="text-xl font-black font-mono tabular-nums">
                      M {latest.magnitude.toFixed(1)}
                    </div>
                  </div>
                  <div className="flex-1 min-w-[200px] space-y-1">
                    <div className="text-sm font-extrabold text-slate-900 dark:text-stone-100">
                      {latest.wilayah}
                    </div>
                    <div className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                      {latest.potensi}
                    </div>
                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-stone-300 font-mono tabular-nums">
                      <span>Kedalaman: {latest.depthLabel}</span>
                      <span>
                        Koord: {latest.lat.toFixed(2)}, {latest.lng.toFixed(2)}
                      </span>
                      <span>
                        ±{latest.distanceToNearestBantenKm} km dari {latest.nearestBantenLandmark}
                      </span>
                    </div>
                    {latest.dirasakan && (
                      <div className="text-[11px] text-amber-800 dark:text-amber-300 font-medium">
                        Dirasakan: {latest.dirasakan}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-stone-800 bg-slate-50 dark:bg-stone-900 p-2.5 flex flex-col justify-between">
                <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:text-stone-400 mb-1.5">
                  Peta Guncangan (Shakemap BMKG)
                </div>
                {latest.shakemapUrl ? (
                  <img
                    src={latest.shakemapUrl}
                    alt={`Shakemap ${latest.wilayah}`}
                    className="w-full h-36 object-contain rounded-lg bg-white border border-slate-200 dark:border-stone-700"
                  />
                ) : (
                  <div className="h-36 rounded-lg border border-dashed border-slate-300 dark:border-stone-700 flex items-center justify-center text-[11px] text-slate-500 dark:text-stone-400 text-center px-3">
                    {latest.sourceFeed === 'simulation'
                      ? 'Mode Simulasi Uji Selat Sunda aktif (tanpa shakemap BMKG).'
                      : 'Shakemap BMKG belum tersedia untuk kejadian ini.'}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Zona Rawan Tsunami & TES Dataran Tinggi */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div className="rounded-xl border border-slate-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-800 dark:text-stone-100">
                  Zona Pesisir Rawan Tsunami Banten ({BANTEN_TSUNAMI_HAZARD_ZONES.length})
                </h3>
                <span className="text-[10px] text-slate-500">Klik untuk fokus peta</span>
              </div>
              <div className="space-y-1.5">
                {BANTEN_TSUNAMI_HAZARD_ZONES.map((zone) => (
                  <button
                    key={zone.id}
                    type="button"
                    onClick={() => {
                      onFocusMap({
                        lat: zone.focusLat,
                        lng: zone.focusLng,
                        zoom: 11,
                        label: zone.name,
                        focusNonce: Date.now(),
                      });
                      onClose();
                    }}
                    className="w-full text-left p-2.5 rounded-lg border border-slate-200 dark:border-stone-800 hover:border-red-400 hover:bg-red-50/40 dark:hover:bg-red-950/25 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-stone-100">
                        {zone.name}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9.5px] font-extrabold ${
                          zone.riskTier === 'Sangat Tinggi'
                            ? 'bg-red-600 text-white'
                            : 'bg-orange-500 text-white'
                        }`}
                      >
                        {zone.riskTier}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-stone-400 mt-0.5 flex flex-wrap gap-x-3">
                      <span>{zone.areaLabel}</span>
                      <span>Estimasi Run-up: {zone.maxRunupMeters}</span>
                      <span>ETA: {zone.estimatedArrivalMin}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
                  Titik Evakuasi Sementara (TES) &amp; Jalur Aman ({BANTEN_TSUNAMI_EVACUATION_POINTS.length})
                </h3>
                <span className="text-[10px] text-slate-500">Klik lokasi TES</span>
              </div>
              <div className="max-h-60 overflow-y-auto pr-1 space-y-1.5">
                {BANTEN_TSUNAMI_EVACUATION_POINTS.map((tes) => (
                  <button
                    key={tes.id}
                    type="button"
                    onClick={() => {
                      onFocusMap({
                        lat: tes.lat,
                        lng: tes.lng,
                        zoom: 13,
                        label: `${tes.code} · ${tes.name}`,
                        targetKind: 'evacuation_point',
                        targetId: tes.id,
                        focusNonce: Date.now(),
                      });
                      onClose();
                    }}
                    className="w-full text-left p-2 rounded-lg border border-emerald-200/80 dark:border-emerald-900/70 bg-emerald-50/45 dark:bg-emerald-950/20 hover:bg-emerald-100/70 dark:hover:bg-emerald-950/45 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-stone-100">
                        <span className="font-mono text-emerald-700 dark:text-emerald-300 mr-1.5">
                          [{tes.code}]
                        </span>
                        {tes.name}
                      </span>
                      <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-600 text-white shrink-0">
                        +{tes.elevationMeters}m mdpl
                      </span>
                    </div>
                    <div className="text-[10.5px] text-slate-600 dark:text-stone-400 mt-0.5">
                      {tes.region} · {tes.corridorAccess} · Kapasitas {tes.capacityLabel}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Riwayat Gempa Sekitar Banten & Nasional */}
          <div className="rounded-xl border border-slate-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-3.5 space-y-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-800 dark:text-stone-100">
              {bantenQuakes.length > 0
                ? `Gempa Relevan Sekitar Selat Sunda & Banten (${bantenQuakes.length})`
                : `Pantauan Gempa Terkini BMKG (${otherQuakes.length})`}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto pr-1">
              {(bantenQuakes.length > 0 ? bantenQuakes : otherQuakes).slice(0, 8).map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => handleFocusQuake(q)}
                  className="text-left p-2.5 rounded-lg border border-slate-200 dark:border-stone-800 hover:border-cyan-500 hover:bg-cyan-50/40 dark:hover:bg-cyan-950/20 cursor-pointer transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-rose-700 dark:text-rose-300 font-mono tabular-nums">
                      M {q.magnitude.toFixed(1)} · {q.depthLabel}
                    </span>
                    <span className="text-[10px] font-mono text-slate-500">
                      {q.tanggal} {q.jam}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-slate-900 dark:text-stone-100 mt-0.5 line-clamp-1">
                    {q.wilayah}
                  </div>
                  <div className="text-[10.5px] text-slate-600 dark:text-stone-400 mt-0.5">
                    {q.potensi} · ±{q.distanceToNearestBantenKm} km dari {q.nearestBantenLandmark}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface FireHotspotModalProps {
  open: boolean;
  onClose: () => void;
  snapshot: BantenFireHotspotSnapshot | null;
  officerReports: ParsedOfficerFireReport[];
  loading: boolean;
  simulationActive: boolean;
  onToggleSimulation: (next: boolean) => void;
  isPublicReadOnly?: boolean;
  onRefresh: () => void;
  onFocusMap: (target: MapFocusTarget) => void;
  canReportFire: boolean;
  onOpenQuickReport: () => void;
}

export function FireHotspotModal({
  open,
  onClose,
  snapshot,
  officerReports,
  loading,
  simulationActive,
  onToggleSimulation,
  isPublicReadOnly = false,
  onRefresh,
  onFocusMap,
  canReportFire,
  onOpenQuickReport,
}: FireHotspotModalProps) {
  if (!open) return null;

  const hotspots = snapshot?.hotspots || [];
  const zones = snapshot?.fireWeatherZones || [];
  const highestRisk = snapshot?.highestRiskLevel || 'RENDAH';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pemantauan Kebakaran & Titik Panas Banten"
      className="fixed inset-0 z-[1200] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    >
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-stone-950 border border-slate-200 dark:border-stone-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-orange-700 via-red-700 to-rose-800 text-white border-b border-orange-400/40">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/25 inline-flex items-center justify-center shrink-0">
              <Flame className="w-5 h-5 text-amber-200" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm sm:text-base font-extrabold tracking-tight truncate">
                  Peringatan Kebakaran &amp; Hotspot Jalur Banten
                </h2>
                <span
                  className={`px-2 py-0.5 rounded-md border text-[10px] font-black uppercase ${getFireRiskBadgeStyle(
                    highestRisk
                  )}`}
                >
                  RISIKO CUACA: {highestRisk}
                </span>
              </div>
              <p className="text-[11px] text-white/85 truncate">
                {snapshot?.sourceLabel || 'Laporan Geotag Posko + Satelit NASA FIRMS + Cuaca Koridor'} ·{' '}
                {snapshot?.fetchedAtWib || ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {!isPublicReadOnly && canReportFire && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenQuickReport();
                }}
                className="h-8 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Flame className="w-3.5 h-3.5" />
                <span>Lapor Kebakaran (Geotag)</span>
              </button>
            )}
            {!isPublicReadOnly && (
              <button
                type="button"
                onClick={() => {
                  const next = !simulationActive;
                  onToggleSimulation(next);
                  if (next) {
                    playFireAlarmSfx({force: true});
                  }
                }}
                className={`h-8 px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 border cursor-pointer ${
                  simulationActive
                    ? 'bg-amber-300 text-slate-950 border-white'
                    : 'bg-white/15 hover:bg-white/25 text-white border-white/25'
                }`}
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>{simulationActive ? 'Hentikan Uji' : 'Uji Alarm Hotspot'}</span>
              </button>
            )}
            <button
              type="button"
              disabled={loading}
              onClick={onRefresh}
              className="h-8 px-2.5 rounded-lg bg-white/15 hover:bg-white/25 text-white border border-white/25 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Perbarui</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup panel kebakaran dan hotspot"
              className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 text-white inline-flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Active Geotagged Officer Fire Reports */}
          <div className="rounded-xl border border-red-200 dark:border-red-900/70 bg-red-50/55 dark:bg-red-950/25 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wide text-red-900 dark:text-red-200 inline-flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-red-600" />
                Laporan Kebakaran Aktif Petugas / Posko (24 Jam · {officerReports.length})
              </h3>
              {canReportFire && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenQuickReport();
                  }}
                  className="text-[11px] font-bold text-red-700 dark:text-red-300 hover:underline cursor-pointer"
                >
                  + Buat Laporan Cepat Geotag
                </button>
              )}
            </div>

            {officerReports.length === 0 ? (
              <div className="text-xs text-slate-600 dark:text-stone-400 py-2">
                Tidak ada laporan insiden kebakaran aktif dari posko lapangan dalam 24 jam terakhir.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {officerReports.map((rep) => (
                  <div
                    key={rep.id}
                    className="rounded-xl border border-red-200 dark:border-red-800 bg-white dark:bg-stone-900 p-3 space-y-2 shadow-2xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-red-700 dark:text-red-300 truncate">
                          {rep.categoryLabel}
                        </div>
                        <div className="text-[11px] font-semibold text-slate-800 dark:text-stone-200 truncate">
                          {rep.senderLabel} · {rep.corridorName}
                        </div>
                      </div>
                      <span className="text-[10px] font-mono text-slate-500 shrink-0">
                        {formatRelativeTimeId({toMillis: () => rep.createdAtMs} as never)}
                      </span>
                    </div>

                    {rep.attachmentDataUrl && (
                      <img
                        src={rep.attachmentDataUrl}
                        alt="Dokumentasi laporan kebakaran"
                        className="w-full h-28 object-cover rounded-lg border border-slate-200 dark:border-stone-700"
                      />
                    )}

                    <p className="text-xs text-slate-700 dark:text-stone-300 leading-snug">
                      {rep.message}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-stone-800 text-[10.5px]">
                      <span className="text-slate-600 dark:text-stone-400">
                        Damkar terdekat: <strong>{rep.nearestDamkar.name}</strong> (
                        {rep.distanceToDamkarKm} km · {rep.nearestDamkar.phone})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onFocusMap({
                            lat: rep.lat,
                            lng: rep.lng,
                            zoom: 15,
                            label: `${rep.categoryLabel} · ${rep.corridorName}`,
                            targetKind: 'fire_report',
                            targetId: rep.id,
                            focusNonce: Date.now(),
                          });
                          onClose();
                        }}
                        className="px-2 py-1 rounded-md bg-red-600 hover:bg-red-700 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <MapPin className="w-3 h-3" />
                        <span>Fokus Lokasi</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Satellite Hotspots (NASA FIRMS) */}
          <div className="rounded-xl border border-slate-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-800 dark:text-stone-100 inline-flex items-center gap-1.5">
                <Satellite className="w-4 h-4 text-orange-600" />
                Titik Panas Satelit VIIRS Banten ({hotspots.length})
              </h3>
              <span className="text-[10.5px] text-slate-500 dark:text-stone-400">
                {snapshot?.firmsConfigured
                  ? 'Feed NASA FIRMS VIIRS-SNPP aktif'
                  : 'NASA_FIRMS_MAP_KEY opsional belum diisi di environment server'}
              </span>
            </div>

            {hotspots.length === 0 ? (
              <div className="text-xs text-slate-600 dark:text-stone-400 py-1">
                Tidak ada anomali titik panas satelit (hotspot) terdeteksi di jalur transportasi
                Banten saat ini.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {hotspots.map((hs) => (
                  <button
                    key={hs.id}
                    type="button"
                    onClick={() => {
                      onFocusMap({
                        lat: hs.lat,
                        lng: hs.lng,
                        zoom: 14,
                        label: `Hotspot ${hs.satellite} (${hs.brightnessK.toFixed(1)}K)`,
                        targetKind: 'fire_hotspot',
                        targetId: hs.id,
                        focusNonce: Date.now(),
                      });
                      onClose();
                    }}
                    className="text-left p-2.5 rounded-lg border border-orange-200 dark:border-orange-900/70 bg-orange-50/50 dark:bg-orange-950/20 hover:bg-orange-100/70 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-orange-800 dark:text-orange-300">
                        {hs.satellite} · Kepercayaan {hs.confidence}
                      </span>
                      <span className="text-[10.5px] font-mono font-bold text-red-700 dark:text-red-300">
                        {hs.brightnessK.toFixed(1)} K
                      </span>
                    </div>
                    <div className="text-[11px] font-semibold text-slate-800 dark:text-stone-200 mt-0.5">
                      {hs.corridorName} (±{hs.distanceToCorridorKm} km)
                    </div>
                    <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                      {hs.lat.toFixed(4)}, {hs.lng.toFixed(4)} · {hs.acquiredAtWib}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 6-Corridor Fire Weather Index + Damkar Quick Directory */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div className="rounded-xl border border-slate-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-3.5 space-y-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-800 dark:text-stone-100 inline-flex items-center gap-1.5">
                <Thermometer className="w-4 h-4 text-amber-600" />
                Indeks Risiko Kebakaran Koridor (Open-Meteo Live)
              </h3>
              <div className="space-y-1.5">
                {zones.length === 0 ? (
                  <div className="text-xs text-slate-500 py-2">Memuat metrik cuaca api koridor...</div>
                ) : (
                  zones.map((z) => (
                    <button
                      key={z.id}
                      type="button"
                      onClick={() => {
                        onFocusMap({
                          lat: z.lat,
                          lng: z.lng,
                          zoom: 12,
                          label: z.name,
                          focusNonce: Date.now(),
                        });
                        onClose();
                      }}
                      className="w-full text-left p-2 rounded-lg border border-slate-200 dark:border-stone-800 hover:bg-slate-50 dark:hover:bg-stone-800/70 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-stone-100">
                          {z.name}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[9.5px] font-extrabold ${getFireRiskBadgeStyle(
                            z.riskLevel
                          )}`}
                        >
                          {z.riskLevel} ({z.riskScore})
                        </span>
                      </div>
                      <div className="text-[10.5px] text-slate-600 dark:text-stone-400 font-mono tabular-nums mt-0.5 flex flex-wrap gap-x-2.5">
                        <span>Suhu {z.temperatureC.toFixed(1)}°C</span>
                        <span>RH {z.relativeHumidityPct}%</span>
                        <span className="inline-flex items-center gap-0.5">
                          <Wind className="w-3 h-3" /> {z.windSpeedKmh.toFixed(0)} km/j
                        </span>
                        <span>Hujan {z.precipitationMm.toFixed(1)} mm</span>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-3.5 space-y-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-800 dark:text-stone-100 inline-flex items-center gap-1.5">
                <Phone className="w-4 h-4 text-rose-600" />
                Pos Damkar &amp; BPBD Provinsi Banten ({BANTEN_DAMKAR_STATIONS.length})
              </h3>
              <div className="max-h-60 overflow-y-auto pr-1 space-y-1.5">
                {BANTEN_DAMKAR_STATIONS.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      onFocusMap({
                        lat: st.lat,
                        lng: st.lng,
                        zoom: 14,
                        label: st.name,
                        targetKind: 'damkar',
                        targetId: st.id,
                        focusNonce: Date.now(),
                      });
                      onClose();
                    }}
                    className="w-full text-left p-2 rounded-lg border border-slate-200 dark:border-stone-800 hover:border-orange-400 hover:bg-orange-50/40 dark:hover:bg-orange-950/20 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-stone-100">
                        {st.name}
                      </span>
                      <span className="text-[10px] font-mono font-bold text-rose-700 dark:text-rose-300 shrink-0">
                        {st.phone}
                      </span>
                    </div>
                    <div className="text-[10.5px] text-slate-600 dark:text-stone-400 mt-0.5">
                      {st.regency} · Cakupan: {st.corridor}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface FireReportQuickModalProps {
  open: boolean;
  onClose: () => void;
  poskos: Posko[];
  assignments: PoskoAssignment[];
  userBadge?: UserBadge | null;
  isAdmin: boolean;
  initialPosko?: Posko | null;
  onSendMessage: (input: PoskoChatSendInput) => Promise<void>;
  onSubmitted?: (lat: number, lng: number, label: string) => void;
}

const FIRE_CATEGORY_OPTIONS = [
  {
    id: 'kendaraan',
    templateLabel: 'Kebakaran · Kendaraan Jalur',
    label: 'Kendaraan Terbakar',
    defaultText:
      'Terjadi kebakaran kendaraan di badan jalan/tol. Arus dialihkan sementara & butuh unit Damkar.',
  },
  {
    id: 'lahan',
    templateLabel: 'Kebakaran · Lahan / Bahu Tol',
    label: 'Kebakaran Lahan / Asap',
    defaultText:
      'Kebakaran semak/lahan di bahu jalan dengan asap tebal yang mengganggu jarak pandang pengendara.',
  },
  {
    id: 'fasilitas',
    templateLabel: 'Kebakaran · Fasilitas Posko / Simpul',
    label: 'Fasilitas / Bangunan',
    defaultText:
      'Kebakaran bangunan/kios/fasilitas di area simpul transportasi atau sekitar pos pengamanan.',
  },
] as const;

export function FireReportQuickModal({
  open,
  onClose,
  poskos,
  assignments,
  userBadge = null,
  isAdmin,
  initialPosko = null,
  onSendMessage,
  onSubmitted,
}: FireReportQuickModalProps) {
  const realPoskos = useMemo(() => poskos.filter((p) => !p.id.startsWith('preview_')), [poskos]);
  const eligiblePoskos = useMemo(() => {
    if (isAdmin) return realPoskos;
    return getUserAssignedPoskos({userBadge, poskos: realPoskos, assignments, isAdmin: false});
  }, [isAdmin, realPoskos, userBadge, assignments]);

  const [selectedCategoryId, setSelectedCategoryId] = useState<'kendaraan' | 'lahan' | 'fasilitas'>(
    'kendaraan'
  );
  const [selectedPoskoId, setSelectedPoskoId] = useState<string>('');
  const [corridorName, setCorridorName] = useState<string>('');
  const [description, setDescription] = useState<string>(FIRE_CATEGORY_OPTIONS[0].defaultText);
  const [gpsCoords, setGpsCoords] = useState<{lat: number; lng: number} | null>(null);
  const [locatingGps, setLocatingGps] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const selectedPosko = useMemo(
    () =>
      eligiblePoskos.find((p) => p.id === selectedPoskoId) ||
      initialPosko ||
      eligiblePoskos[0] ||
      null,
    [eligiblePoskos, selectedPoskoId, initialPosko]
  );

  const effectiveCoords = useMemo(() => {
    if (gpsCoords) return gpsCoords;
    if (selectedPosko) return {lat: selectedPosko.lat, lng: selectedPosko.lng};
    return {lat: -6.12, lng: 106.15};
  }, [gpsCoords, selectedPosko]);

  const nearestDamkar = useMemo(
    () => findNearestDamkarStation(effectiveCoords.lat, effectiveCoords.lng),
    [effectiveCoords.lat, effectiveCoords.lng]
  );

  const captureGps = async () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setErrorMsg('Perangkat tidak mendukung GPS otomatis; koordinat posko digunakan.');
      return;
    }
    setLocatingGps(true);
    setErrorMsg(null);
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 8000,
          maximumAge: 10000,
        });
      });
      const lat = clampLat(pos.coords.latitude);
      const lng = clampLng(pos.coords.longitude);
      setGpsCoords({lat, lng});

      const nearestCorr = findNearestFireCorridor(lat, lng);
      setCorridorName((prev) => prev || nearestCorr.corridorName);

      if (eligiblePoskos.length > 0 && !initialPosko) {
        let closest = eligiblePoskos[0];
        let minDist = Infinity;
        for (const p of eligiblePoskos) {
          const d = haversineKm(lat, lng, p.lat, p.lng);
          if (d < minDist) {
            minDist = d;
            closest = p;
          }
        }
        setSelectedPoskoId(closest.id);
      }
    } catch {
      setErrorMsg('GPS perangkat tidak merespons. Menggunakan koordinat posko terpilih.');
    } finally {
      setLocatingGps(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    if (initialPosko && eligiblePoskos.some((p) => p.id === initialPosko.id)) {
      setSelectedPoskoId(initialPosko.id);
      setCorridorName(initialPosko.corridor || initialPosko.name);
    } else if (eligiblePoskos.length > 0) {
      setSelectedPoskoId(eligiblePoskos[0].id);
      setCorridorName(eligiblePoskos[0].corridor || eligiblePoskos[0].name);
    }
    void captureGps();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialPosko?.id]);

  useEffect(() => {
    if (!photoFile) {
      setPhotoPreview('');
      return;
    }
    const url = URL.createObjectURL(photoFile);
    setPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photoFile]);

  if (!open) return null;

  const activeCategory =
    FIRE_CATEGORY_OPTIONS.find((c) => c.id === selectedCategoryId) || FIRE_CATEGORY_OPTIONS[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPosko) {
      setErrorMsg('Akun Anda belum memiliki penugasan Posko aktif untuk mengirim laporan.');
      return;
    }
    const cleanedDesc = description.trim();
    if (cleanedDesc.length < 4) {
      setErrorMsg('Isi keterangan singkat lokasi / kondisi kebakaran.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const formattedMessage = cleanedDesc.toUpperCase().startsWith('[KEBAKARAN]')
        ? cleanedDesc
        : `[KEBAKARAN] ${cleanedDesc}`;

      await onSendMessage({
        posko: selectedPosko,
        condition: 'Kejadian Darurat',
        templateLabel: activeCategory.templateLabel,
        message: formattedMessage.slice(0, 390),
        attachmentFile: photoFile,
        reportLat: effectiveCoords.lat,
        reportLng: effectiveCoords.lng,
        corridorName: (corridorName || selectedPosko.corridor || selectedPosko.name).slice(0, 115),
      });

      playFireAlarmSfx({force: true});
      onSubmitted?.(
        effectiveCoords.lat,
        effectiveCoords.lng,
        `${activeCategory.templateLabel} · ${corridorName || selectedPosko.name}`
      );
      setPhotoFile(null);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal mengirim laporan cepat kebakaran.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Laporan Cepat Kebakaran dengan Geotag Posko"
      className="fixed inset-0 z-[1250] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="w-full max-w-lg rounded-2xl bg-white dark:bg-stone-950 border border-red-300 dark:border-red-900 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
      >
        <div className="px-4 py-3 bg-gradient-to-r from-red-700 to-orange-600 text-white flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Flame className="w-5 h-5 text-amber-200 animate-pulse" />
            <div>
              <h2 className="text-sm font-extrabold">Laporan Cepat Kebakaran (Geotag)</h2>
              <p className="text-[10.5px] text-white/85">
                Terkirim otomatis ke Chat Posko, Peta Web, Ticker &amp; Notifikasi Darurat
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form laporan kebakaran"
            className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-3 text-xs">
          {/* Category Pills */}
          <div className="space-y-1">
            <label className="block text-[11px] font-bold text-slate-700 dark:text-stone-300">
              Jenis Kejadian Kebakaran
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {FIRE_CATEGORY_OPTIONS.map((opt) => {
                const active = opt.id === selectedCategoryId;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setSelectedCategoryId(opt.id);
                      setDescription(opt.defaultText);
                    }}
                    className={`px-2 py-2 rounded-lg border text-[11px] font-bold text-center cursor-pointer transition-colors ${
                      active
                        ? 'bg-red-600 text-white border-red-700 shadow-xs'
                        : 'bg-slate-50 dark:bg-stone-900 text-slate-700 dark:text-stone-300 border-slate-200 dark:border-stone-700 hover:bg-red-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Geotag & Posko */}
          <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/75 dark:bg-amber-950/30 p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-bold text-amber-900 dark:text-amber-200">
                <MapPin className="w-3.5 h-3.5 text-red-600" />
                {locatingGps
                  ? 'Mengunci GPS Lapangan...'
                  : gpsCoords
                    ? `GPS Terkunci: ${gpsCoords.lat.toFixed(5)}, ${gpsCoords.lng.toFixed(5)}`
                    : `Titik Posko: ${effectiveCoords.lat.toFixed(5)}, ${effectiveCoords.lng.toFixed(5)}`}
              </span>
              <button
                type="button"
                disabled={locatingGps}
                onClick={() => void captureGps()}
                className="px-2 py-1 rounded bg-white dark:bg-stone-900 border border-amber-300 dark:border-amber-800 text-[10.5px] font-bold text-sky-700 dark:text-sky-300 inline-flex items-center gap-1 cursor-pointer"
              >
                <LocateFixed className="w-3 h-3" />
                <span>Kunci GPS</span>
              </button>
            </div>
            <div className="text-[10.5px] text-slate-700 dark:text-stone-300 flex items-center justify-between gap-2">
              <span>
                Damkar terdekat: <strong>{nearestDamkar.station.name}</strong> ({nearestDamkar.distanceKm} km)
              </span>
              <span className="font-mono font-bold text-red-700 dark:text-red-300">
                {nearestDamkar.station.phone}
              </span>
            </div>
          </div>

          {/* Posko Channel Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-slate-700 dark:text-stone-300">
                Posko Pelapor
              </label>
              <select
                value={selectedPosko?.id || ''}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setSelectedPoskoId(nextId);
                  const found = eligiblePoskos.find((p) => p.id === nextId);
                  if (found) setCorridorName(found.corridor || found.name);
                }}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-semibold text-slate-900 dark:text-stone-100"
              >
                {eligiblePoskos.length === 0 ? (
                  <option value="">Belum ada posko penugasan</option>
                ) : (
                  eligiblePoskos.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} · {p.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-slate-700 dark:text-stone-300">
                Koridor / Lokasi Terdekat
              </label>
              <input
                type="text"
                value={corridorName}
                onChange={(e) => setCorridorName(e.target.value)}
                maxLength={110}
                placeholder="Contoh: Tol Merak KM 94 / JLS Cilegon"
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs text-slate-900 dark:text-stone-100"
              />
            </div>
          </div>

          {/* Description */}
          <div className="space-y-1">
            <label className="block text-[11px] font-bold text-slate-700 dark:text-stone-300">
              Keterangan Situasi &amp; Kebutuhan Penanganan
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={360}
              className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs text-slate-900 dark:text-stone-100 resize-none"
              placeholder="Jelaskan objek terbakar, dampak ke lalu lintas, dan kebutuhan Damkar..."
            />
          </div>

          {/* Optional Photo Capture */}
          <div className="space-y-1.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => {
                const f = e.target.files?.[0] || null;
                e.target.value = '';
                if (f) setPhotoFile(f);
              }}
              className="hidden"
            />
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-stone-700 bg-slate-50 dark:bg-stone-900 hover:bg-slate-100 text-xs font-bold text-slate-700 dark:text-stone-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5 text-orange-600" />
                <span>{photoFile ? 'Ganti Foto Kejadian' : 'Ambil / Lampirkan Foto'}</span>
              </button>
              {photoFile && (
                <button
                  type="button"
                  onClick={() => setPhotoFile(null)}
                  className="text-[11px] font-semibold text-red-600 hover:underline cursor-pointer"
                >
                  Hapus Foto
                </button>
              )}
            </div>
            {photoPreview && (
              <img
                src={photoPreview}
                alt="Pratinjau foto kebakaran"
                className="w-full max-h-36 object-cover rounded-lg border border-slate-200 dark:border-stone-700"
              />
            )}
          </div>

          {errorMsg && (
            <div className="p-2 rounded-lg bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-200 text-[11px] font-semibold flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        <div className="px-4 py-3 bg-slate-50 dark:bg-stone-900 border-t border-slate-200 dark:border-stone-800 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-3 rounded-lg border border-slate-300 dark:border-stone-700 text-xs font-bold text-slate-700 dark:text-stone-300 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting || !selectedPosko}
            className="h-9 px-4 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{submitting ? 'Mengirim Darurat...' : 'Kirim Peringatan Kebakaran'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
