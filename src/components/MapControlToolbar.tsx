import React from 'react';
import {
  Clock,
  CloudSun,
  Compass,
  Factory,
  Fish,
  Flame,
  Move,
  Package,
  Plane,
  Play,
  RefreshCw,
  Ship,
  TrainFront,
  Waves,
} from 'lucide-react';
import {type MapEngineOption} from '../lib/bantenTraffic';
import {type VesselLayerFilter} from '../lib/bantenAis';

export interface MapControlToolbarProps {
  variant?: 'floating' | 'sheet';
  isPublicReadOnly?: boolean;
  mapEngine: MapEngineOption;
  onSelectMapEngine: (engine: MapEngineOption) => void;
  showPosGroup: boolean;
  onTogglePosGroup: () => void;
  posPamCount: number;
  showHubGroup: boolean;
  onToggleHubGroup: () => void;
  dataHubCount: number;
  isAdmin: boolean;
  adminDragMode: boolean;
  onToggleAdminDragMode: () => void;
  asdpLayerEnabled: boolean;
  onToggleAsdpLayer: () => void;
  vesselCount: number;
  vesselFilter: VesselLayerFilter;
  onChangeVesselFilter: (filter: VesselLayerFilter) => void;
  alkiLayerEnabled: boolean;
  onToggleAlkiLayer: () => void;
  tuksLayerEnabled?: boolean;
  onToggleTuksLayer?: () => void;
  tuksCount?: number;
  tpiLayerEnabled?: boolean;
  onToggleTpiLayer?: () => void;
  tpiCount?: number;
  flightLayerEnabled: boolean;
  onToggleFlightLayer: () => void;
  flightCount: number;
  flightLoadHigh: boolean;
  refAirfieldsLayerEnabled?: boolean;
  onToggleRefAirfieldsLayer?: () => void;
  refAirfieldsCount?: number;
  railwayLayerEnabled: boolean;
  onToggleRailwayLayer: () => void;
  trainCount: number;
  hasRailwayAlert: boolean;
  freightLayerEnabled?: boolean;
  onToggleFreightLayer?: () => void;
  freightSimEnabled?: boolean;
  onToggleFreightSim?: () => void;
  freightCount?: number;
  canReportFreight?: boolean;
  onOpenQuickFreightReport?: () => void;
  weatherLayerEnabled: boolean;
  onToggleWeatherLayer: () => void;
  weatherCount: number;
  hasWeatherAlert: boolean;
  onOpenWeatherModal: () => void;
  tsunamiLayerEnabled?: boolean;
  onToggleTsunamiLayer?: () => void;
  hasTsunamiAlert?: boolean;
  tsunamiWarningLevel?: string;
  onOpenTsunamiModal?: () => void;
  fireLayerEnabled?: boolean;
  onToggleFireLayer?: () => void;
  fireIncidentCount?: number;
  onOpenFireModal?: () => void;
  canReportFire?: boolean;
  onOpenQuickFireReport?: () => void;
  railwaySyncLive: boolean;
  onOpenRailwaySchedule: () => void;
  asdpAisLive: boolean;
  onOpenAsdpSchedule: () => void;
  onOpenFlightSchedule: () => void;
  transportSyncing?: boolean;
  transportSyncTooltip?: string;
  onSyncAllTransport?: () => void;
}

export const MapControlToolbar: React.FC<MapControlToolbarProps> = ({
  variant = 'floating',
  isPublicReadOnly = false,
  mapEngine,
  onSelectMapEngine,
  showPosGroup,
  onTogglePosGroup,
  posPamCount,
  showHubGroup,
  onToggleHubGroup,
  dataHubCount,
  isAdmin,
  adminDragMode,
  onToggleAdminDragMode,
  asdpLayerEnabled,
  onToggleAsdpLayer,
  vesselCount,
  vesselFilter,
  onChangeVesselFilter,
  alkiLayerEnabled,
  onToggleAlkiLayer,
  tuksLayerEnabled = true,
  onToggleTuksLayer,
  tuksCount = 13,
  tpiLayerEnabled = false,
  onToggleTpiLayer,
  tpiCount = 9,
  flightLayerEnabled,
  onToggleFlightLayer,
  flightCount,
  flightLoadHigh,
  refAirfieldsLayerEnabled = true,
  onToggleRefAirfieldsLayer,
  refAirfieldsCount = 4,
  railwayLayerEnabled,
  onToggleRailwayLayer,
  trainCount,
  hasRailwayAlert,
  freightLayerEnabled = true,
  onToggleFreightLayer,
  freightSimEnabled = true,
  onToggleFreightSim,
  freightCount = 0,
  canReportFreight = false,
  onOpenQuickFreightReport,
  weatherLayerEnabled,
  onToggleWeatherLayer,
  weatherCount,
  hasWeatherAlert,
  onOpenWeatherModal,
  tsunamiLayerEnabled = true,
  onToggleTsunamiLayer,
  hasTsunamiAlert = false,
  tsunamiWarningLevel = 'AMAN',
  onOpenTsunamiModal,
  fireLayerEnabled = true,
  onToggleFireLayer,
  fireIncidentCount = 0,
  onOpenFireModal,
  canReportFire = false,
  onOpenQuickFireReport,
  railwaySyncLive,
  onOpenRailwaySchedule,
  asdpAisLive,
  onOpenAsdpSchedule,
  onOpenFlightSchedule,
  transportSyncing = false,
  transportSyncTooltip,
  onSyncAllTransport,
}) => {
  const isSheet = variant === 'sheet';

  const groupBoxClass = isSheet
    ? 'shrink-0 flex flex-col gap-1 px-2 py-1.5 rounded-xl bg-stone-50/95 dark:bg-slate-900/90 border border-stone-200/90 dark:border-slate-700/80 shadow-xs'
    : 'shrink-0 flex flex-col gap-0.5 px-1.5 py-1 rounded-xl bg-white/70 dark:bg-stone-950/74 backdrop-blur-md border border-white/75 dark:border-stone-700/70 shadow-md';

  const groupTitleClass = isSheet
    ? 'text-[8.5px] font-extrabold uppercase tracking-wider text-stone-500 dark:text-slate-400 px-0.5 leading-none whitespace-nowrap'
    : 'text-[8px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-stone-400 px-0.5 leading-none whitespace-nowrap';

  const inactiveBtnClass = isSheet
    ? 'bg-white dark:bg-slate-800 text-stone-600 dark:text-slate-300 border-stone-200 dark:border-slate-700 hover:bg-stone-100 dark:hover:bg-slate-700'
    : 'bg-white/70 dark:bg-stone-900/75 text-slate-600 dark:text-stone-300 border-white/70 dark:border-stone-700/60 hover:bg-white/95 dark:hover:bg-stone-800';

  const neutralActionBtnClass = isSheet
    ? 'bg-white dark:bg-slate-800 hover:bg-stone-100 dark:hover:bg-slate-700 text-stone-800 dark:text-slate-100 border-stone-200 dark:border-slate-700'
    : 'bg-white/85 dark:bg-stone-900/85 hover:bg-white dark:hover:bg-stone-800 text-slate-800 dark:text-stone-100 border-white/75 dark:border-stone-700/70';

  const btnBase = isSheet
    ? 'h-7 px-2 rounded-lg text-[10.5px] font-bold border inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap'
    : 'h-6 px-2 rounded-lg text-[10px] font-bold border inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap';

  return (
    <div
      role="region"
      aria-label="Kontrol lapisan dan jadwal peta PoskoLalin Banten"
      className="pointer-events-auto flex items-stretch gap-1.5 overflow-x-auto max-w-full pb-0.5 scroll-smooth [scrollbar-width:thin] [scrollbar-color:rgba(148,163,184,0.45)_transparent]"
    >
      {/* 1. Peta */}
      <div className={groupBoxClass}>
        <span className={groupTitleClass}>1. Peta</span>
        <div
          role="group"
          aria-label="Pilihan basemap"
          className={`inline-flex items-center p-0.5 rounded-lg border ${
            isSheet
              ? 'bg-stone-200/70 dark:bg-slate-800 border-stone-200 dark:border-slate-700'
              : 'bg-slate-100/80 dark:bg-stone-900/80 border-slate-200/80 dark:border-stone-700/70'
          }`}
        >
          <button
            type="button"
            onClick={() => onSelectMapEngine('osm')}
            title="Pilihan 1: Peta OpenStreetMap & TomTom Traffic"
            className={`${isSheet ? 'h-6 px-2 text-[10.5px]' : 'h-5 px-2 text-[10px]'} rounded-md font-bold transition-colors cursor-pointer whitespace-nowrap ${
              mapEngine === 'osm'
                ? 'bg-[#EA580C] text-white shadow-2xs'
                : 'text-slate-700 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            1. OSM
          </button>
          <button
            type="button"
            onClick={() => onSelectMapEngine('google')}
            title="Pilihan 2: Google Maps + Info Lalin Real-Time"
            className={`${isSheet ? 'h-6 px-2 text-[10.5px]' : 'h-5 px-2 text-[10px]'} rounded-md font-bold transition-colors cursor-pointer whitespace-nowrap ${
              mapEngine === 'google'
                ? 'bg-[#1D4ED8] text-white shadow-2xs'
                : 'text-slate-700 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            2. Google + Lalin
          </button>
        </div>
      </div>

      {/* 2. Pos Pam & Simpul / Simpul Umum */}
      <div className={groupBoxClass}>
        <span className={groupTitleClass}>
          {isPublicReadOnly ? '2. Simpul Umum' : '2. Pos Pam & Simpul'}
        </span>
        <div className="flex items-center gap-1">
          {!isPublicReadOnly && (
            <button
              type="button"
              onClick={onTogglePosGroup}
              className={`${btnBase} ${
                showPosGroup
                  ? isSheet
                    ? 'bg-orange-50 dark:bg-orange-950/50 text-slate-900 dark:text-stone-100 border-orange-300 dark:border-orange-700'
                    : 'bg-white/90 dark:bg-stone-900/90 text-slate-900 dark:text-stone-100 border-orange-300/80 dark:border-orange-700/70'
                  : `${inactiveBtnClass} line-through opacity-75`
              }`}
            >
              <img
                src="/assets/aistudio/Perhubungan_Shield_Emblem_f9b09dd0.png"
                alt="Pos Pam"
                className="w-3.5 h-3.5 object-contain shrink-0"
              />
              <span>Pos Pam ({posPamCount})</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleHubGroup}
            className={`${btnBase} ${
              showHubGroup
                ? isSheet
                  ? 'bg-amber-50 dark:bg-amber-950/40 text-slate-900 dark:text-stone-100 border-amber-300 dark:border-amber-700'
                  : 'bg-white/90 dark:bg-stone-900/90 text-slate-900 dark:text-stone-100 border-amber-300/80 dark:border-amber-700/70'
                : `${inactiveBtnClass} line-through opacity-75`
            }`}
          >
            <img
              src="/assets/aistudio/Kementerian_Perhubungan__Kemenhub__Logo_-_Colored_-_zonalogo.com_d4b03d08.png"
              alt="Simpul"
              className="w-3.5 h-3.5 object-contain shrink-0"
            />
            <span>Simpul ({dataHubCount})</span>
          </button>

          {!isPublicReadOnly && isAdmin && (
            <button
              type="button"
              onClick={onToggleAdminDragMode}
              title="Aktifkan/nonaktifkan mode geser manual koordinat titik Posko, Pos PJL, dan Stasiun"
              className={`${btnBase} ${
                adminDragMode
                  ? 'bg-sky-600 text-white border-sky-400 ring-1 ring-sky-300/70'
                  : neutralActionBtnClass
              }`}
            >
              <Move className="w-3 h-3 shrink-0" />
              <span>{adminDragMode ? 'Geser Aktif' : 'Geser Titik'}</span>
            </button>
          )}
        </div>
      </div>

      {/* 3. Kapal Laut */}
      <div className={groupBoxClass}>
        <span className={groupTitleClass}>3. Kapal Laut</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleAsdpLayer}
            title="Aktifkan/nonaktifkan pemantauan kapal ASDP Merak–Bakauheni & AIS Perairan Banten"
            className={`${btnBase} ${
              asdpLayerEnabled
                ? 'bg-sky-600 hover:bg-sky-700 text-white border-sky-400/80'
                : `${inactiveBtnClass} line-through opacity-75`
            }`}
          >
            <Ship className="w-3 h-3 shrink-0" />
            <span className="font-mono tabular-nums">Kapal Laut ({vesselCount})</span>
          </button>

          {asdpLayerEnabled && (
            <div
              role="group"
              aria-label="Filter jenis kapal Banten"
              className={`inline-flex items-center p-0.5 rounded-lg border ${
                isSheet
                  ? 'bg-stone-200/70 dark:bg-slate-800 border-stone-200 dark:border-slate-700'
                  : 'bg-white/80 dark:bg-stone-900/80 border-white/75 dark:border-stone-700/70'
              }`}
            >
              {(
                [
                  {id: 'ALL', label: 'Semua'},
                  {id: 'ASDP_ONLY', label: 'ASDP'},
                  {id: 'NON_ASDP_ONLY', label: 'Umum'},
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeVesselFilter(opt.id)}
                  className={`${isSheet ? 'h-6 px-1.5 text-[10px]' : 'h-5 px-1.5 text-[9.5px]'} rounded-md font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    vesselFilter === opt.id
                      ? 'bg-sky-600 text-white shadow-2xs'
                      : 'text-slate-700 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={onToggleAlkiLayer}
            title="Aktifkan/nonaktifkan jalur pelayaran internasional ALKI 1 (50 NM) & Skema Pemisah Lalu Lintas (TSS) Selat Sunda"
            className={`${btnBase} ${
              alkiLayerEnabled
                ? 'bg-indigo-700 hover:bg-indigo-800 text-white border-indigo-400/80'
                : `${inactiveBtnClass} line-through opacity-75`
            }`}
          >
            <Compass className="w-3 h-3 shrink-0" />
            <span>ALKI 1 &amp; TSS</span>
          </button>

          {onToggleTuksLayer && (
            <button
              type="button"
              onClick={onToggleTuksLayer}
              title="Tampilkan/sembunyikan sub-layer TUKS & Jetty Industri prioritas (Bojonegara, Cilegon, Lontar, Bayah)"
              className={`${btnBase} ${
                tuksLayerEnabled
                  ? 'bg-amber-700 hover:bg-amber-800 text-white border-amber-400/80'
                  : `${inactiveBtnClass} line-through opacity-75`
              }`}
            >
              <Factory className="w-3 h-3 shrink-0" />
              <span className="font-mono tabular-nums">TUKS &amp; Jetty ({tuksCount})</span>
            </button>
          )}

          {onToggleTpiLayer && (
            <button
              type="button"
              onClick={onToggleTpiLayer}
              title="Sub-layer opsional TPI / Pangkalan Kecil (default nonaktif di zoom jauh)"
              className={`${btnBase} ${
                tpiLayerEnabled
                  ? 'bg-emerald-700 hover:bg-emerald-800 text-white border-emerald-400/80'
                  : `${inactiveBtnClass} opacity-85`
              }`}
            >
              <Fish className="w-3 h-3 shrink-0" />
              <span className="font-mono tabular-nums">TPI Kecil ({tpiCount})</span>
            </button>
          )}
        </div>
      </div>

      {/* 4. Pesawat */}
      <div className={groupBoxClass}>
        <span className={groupTitleClass}>4. Pesawat</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleFlightLayer}
            title="Aktifkan/nonaktifkan pelacakan pesawat & helikopter (CGK Soekarno-Hatta, PCB Pondok Cabe, & BTO Budiarto Curug)"
            className={`${btnBase} ${
              flightLayerEnabled
                ? flightLoadHigh
                  ? 'bg-amber-600 hover:bg-amber-700 text-white border-amber-300'
                  : 'bg-teal-700 hover:bg-teal-800 text-white border-teal-400/80'
                : `${inactiveBtnClass} line-through opacity-75`
            }`}
          >
            <Plane className="w-3 h-3 shrink-0" />
            <span>Pesawat &amp; Heli ({flightCount})</span>
          </button>

          {onToggleRefAirfieldsLayer && (
            <button
              type="button"
              onClick={onToggleRefAirfieldsLayer}
              title="Tampilkan/sembunyikan titik referensi landasan udara non-komersial & heliport Banten (WIHI, Lanud Gorda, WIAP, ID-0183) — tidak dihitung sebagai trafik aktif"
              className={`${btnBase} border-dashed ${
                flightLayerEnabled && refAirfieldsLayerEnabled
                  ? 'bg-slate-600 hover:bg-slate-700 text-slate-50 border-slate-300'
                  : `${inactiveBtnClass} line-through opacity-75`
              }`}
            >
              <span className="font-mono tabular-nums">
                Landasan &amp; Heli Ref ({refAirfieldsCount})
              </span>
            </button>
          )}
        </div>
      </div>

      {/* 5. Kereta */}
      <div className={groupBoxClass}>
        <span className={groupTitleClass}>5. Kereta</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleRailwayLayer}
            title="Aktifkan/nonaktifkan pelacakan real-time kereta Banten, Koridor Tangerang–Soetta & Pos PJL"
            className={`${btnBase} ${
              railwayLayerEnabled
                ? hasRailwayAlert
                  ? 'bg-red-600 hover:bg-red-700 text-white border-yellow-300'
                  : 'bg-sky-700 hover:bg-sky-800 text-white border-sky-400/80'
                : `${inactiveBtnClass} line-through opacity-75`
            }`}
          >
            <TrainFront className="w-3 h-3 shrink-0" />
            <span>Kereta &amp; PJL ({trainCount})</span>
          </button>

          {onToggleFreightLayer && (
            <button
              type="button"
              onClick={onToggleFreightLayer}
              title="Aktifkan/nonaktifkan jalur industri Cigading, simulasi KA Barang & langsiran khusus"
              className={`${btnBase} ${
                railwayLayerEnabled && freightLayerEnabled
                  ? 'bg-amber-700 hover:bg-amber-800 text-white border-amber-300/80'
                  : `${inactiveBtnClass} line-through opacity-75`
              }`}
            >
              <Package className="w-3 h-3 shrink-0" />
              <span>KA Barang ({freightCount})</span>
            </button>
          )}

          {!isPublicReadOnly && railwayLayerEnabled && freightLayerEnabled && onToggleFreightSim && (
            <button
              type="button"
              onClick={onToggleFreightSim}
              title="Hidupkan/matikan simulasi uji coba & langsiran KA Barang pada rel"
              className={`${btnBase} ${
                freightSimEnabled
                  ? 'bg-violet-700 hover:bg-violet-800 text-white border-violet-300/80'
                  : neutralActionBtnClass
              }`}
            >
              <Play className="w-2.5 h-2.5 shrink-0" />
              <span>{freightSimEnabled ? 'Sim Aktif' : 'Sim Mati'}</span>
            </button>
          )}

          {!isPublicReadOnly && canReportFreight && onOpenQuickFreightReport && (
            <button
              type="button"
              onClick={onOpenQuickFreightReport}
              title="Catat laporan lapangan lintasan KA Barang atau Langsiran di Pos PJL"
              className={`${btnBase} bg-amber-600 hover:bg-amber-700 text-white border-yellow-300 shadow-xs`}
            >
              <Package className="w-3 h-3 text-yellow-200 shrink-0" />
              <span>Lapor KA Barang</span>
            </button>
          )}
        </div>
      </div>

      {/* 6. Cuaca & Bencana */}
      <div className={groupBoxClass}>
        <span className={groupTitleClass}>6. Cuaca &amp; Bencana</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleWeatherLayer}
            title="Aktifkan/nonaktifkan lapisan titik cuaca 8 wilayah Banten & 5 titik gelombang laut"
            className={`${btnBase} ${
              weatherLayerEnabled
                ? hasWeatherAlert
                  ? 'bg-red-600 hover:bg-red-700 text-white border-amber-300'
                  : 'bg-cyan-700 hover:bg-cyan-800 text-white border-cyan-400/80'
                : `${inactiveBtnClass} line-through opacity-75`
            }`}
          >
            <CloudSun className="w-3 h-3 shrink-0" />
            <span>Cuaca &amp; Gelombang ({weatherCount})</span>
          </button>

          <button
            type="button"
            onClick={onOpenWeatherModal}
            title="Buka Ringkasan Cuaca Provinsi Banten & Tinggi Gelombang Laut"
            className={`${btnBase} ${neutralActionBtnClass}`}
          >
            <CloudSun className="w-3 h-3 text-cyan-600 shrink-0" />
            <span>Info Cuaca</span>
          </button>

          {onToggleTsunamiLayer && (
            <button
              type="button"
              onClick={onToggleTsunamiLayer}
              title="Aktifkan/nonaktifkan lapisan Peringatan Dini Tsunami BMKG InaTEWS, Zona Rawan & Titik Evakuasi (TES)"
              className={`${btnBase} ${
                tsunamiLayerEnabled
                  ? hasTsunamiAlert
                    ? 'bg-red-600 hover:bg-red-700 text-white border-yellow-300'
                    : 'bg-teal-700 hover:bg-teal-800 text-white border-teal-400/80'
                  : `${inactiveBtnClass} line-through opacity-75`
              }`}
            >
              <Waves className="w-3 h-3 shrink-0" />
              <span>Tsunami BMKG</span>
              {hasTsunamiAlert && (
                <span className="px-1 rounded bg-amber-300 text-slate-950 text-[8.5px] font-black">
                  {tsunamiWarningLevel}
                </span>
              )}
            </button>
          )}

          {onOpenTsunamiModal && (
            <button
              type="button"
              onClick={onOpenTsunamiModal}
              title="Buka Panel Gempa & Peringatan Dini Tsunami BMKG InaTEWS Selat Sunda & Banten"
              className={`${btnBase} ${neutralActionBtnClass}`}
            >
              <Waves className="w-3 h-3 text-cyan-700 shrink-0" />
              <span>Info InaTEWS</span>
            </button>
          )}

          {onToggleFireLayer && (
            <button
              type="button"
              onClick={onToggleFireLayer}
              title="Aktifkan/nonaktifkan pemantauan titik panas (hotspot), laporan kebakaran posko, & Pos Damkar"
              className={`${btnBase} ${
                fireLayerEnabled
                  ? fireIncidentCount > 0
                    ? 'bg-red-600 hover:bg-red-700 text-white border-amber-300'
                    : 'bg-orange-700 hover:bg-orange-800 text-white border-orange-400/80'
                  : `${inactiveBtnClass} line-through opacity-75`
              }`}
            >
              <Flame className="w-3 h-3 shrink-0" />
              <span className="font-mono tabular-nums">Kebakaran ({fireIncidentCount})</span>
            </button>
          )}

          {onOpenFireModal && (
            <button
              type="button"
              onClick={onOpenFireModal}
              title="Buka Panel Kebakaran, Hotspot Satelit & Damkar Banten"
              className={`${btnBase} ${neutralActionBtnClass}`}
            >
              <Flame className="w-3 h-3 text-orange-600 shrink-0" />
              <span>Hotspot</span>
            </button>
          )}

          {!isPublicReadOnly && canReportFire && onOpenQuickFireReport && (
            <button
              type="button"
              onClick={onOpenQuickFireReport}
              title="Kirim Laporan Cepat Kebakaran dengan Geotag GPS & Foto Lapangan"
              className={`${btnBase} bg-red-600 hover:bg-red-700 text-white border-amber-300 shadow-xs`}
            >
              <Flame className="w-3 h-3 text-amber-200 shrink-0" />
              <span>Lapor Api</span>
            </button>
          )}
        </div>
      </div>

      {/* 7. Jadwal Perjalanan */}
      <div className={groupBoxClass}>
        <span className={groupTitleClass}>7. Jadwal Perjalanan</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onOpenRailwaySchedule}
            title="Pantau jadwal resmi KAI Commuter & KA Lokal Merak"
            className={`${btnBase} ${neutralActionBtnClass}`}
          >
            <Clock className="w-3 h-3 text-[#EA580C] shrink-0" />
            <span>Jadwal KAI</span>
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                railwaySyncLive ? 'bg-emerald-500' : 'bg-sky-500'
              }`}
            />
          </button>

          <button
            type="button"
            onClick={onOpenAsdpSchedule}
            title="Pantau jadwal ASDP Merak–Bakauheni & lalu lintas AIS Perairan Banten"
            className={`${btnBase} ${neutralActionBtnClass}`}
          >
            <Ship className="w-3 h-3 text-sky-600 shrink-0" />
            <span>Jadwal &amp; AIS</span>
            <span
              className={`px-1 py-0.2 rounded text-[8px] font-extrabold uppercase ${
                asdpAisLive
                  ? 'bg-emerald-600 text-white'
                  : 'bg-sky-100 dark:bg-sky-900/60 text-sky-800 dark:text-sky-200'
              }`}
            >
              {asdpAisLive ? 'LIVE' : isPublicReadOnly ? 'JADWAL' : 'SIM'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenFlightSchedule}
            title="Buka Jadwal Penerbangan Bandara Banten (CGK, Pondok Cabe PCB, & Budiarto Curug)"
            className={`${btnBase} ${neutralActionBtnClass}`}
          >
            <Plane className="w-3 h-3 text-teal-600 shrink-0" />
            <span>Jadwal Bandara</span>
          </button>

          {onSyncAllTransport && (
            <button
              type="button"
              disabled={transportSyncing}
              onClick={onSyncAllTransport}
              title={
                transportSyncTooltip ||
                'Sinkronkan jadwal Kereta (KAI), Laut (ASDP/AIS), & Udara (CGK/PCB/BTO) secara bersamaan'
              }
              className={`${btnBase} bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/70 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800 disabled:opacity-60`}
            >
              <RefreshCw
                className={`w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0 ${
                  transportSyncing ? 'animate-spin' : ''
                }`}
              />
              <span>Sinkron 3 Moda</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export interface MapBottomLegendBarProps {
  variant?: 'floating' | 'sheet';
  railwayLayerEnabled: boolean;
  trainCount: number;
  freightLayerEnabled?: boolean;
  freightCount?: number;
  asdpLayerEnabled: boolean;
  vesselCount: number;
  asdpAisLive: boolean;
  alkiLayerEnabled: boolean;
  flightLayerEnabled: boolean;
  flightCount: number;
  mapEngine: MapEngineOption;
  trafficLayerEnabled: boolean;
  onToggleTrafficLayer: () => void;
  tomTomKeyPresent?: boolean;
  tomTomLocked?: boolean;
  trafficLoading: boolean;
  trafficLastCheckedAt?: string | null;
  onRefreshTraffic: () => void;
}

export const MapBottomLegendBar: React.FC<MapBottomLegendBarProps> = ({
  variant = 'floating',
  railwayLayerEnabled,
  trainCount,
  freightLayerEnabled = true,
  freightCount = 0,
  asdpLayerEnabled,
  vesselCount,
  asdpAisLive,
  alkiLayerEnabled,
  flightLayerEnabled,
  flightCount,
  mapEngine,
  trafficLayerEnabled,
  onToggleTrafficLayer,
  tomTomKeyPresent = false,
  tomTomLocked = false,
  trafficLoading,
  trafficLastCheckedAt,
  onRefreshTraffic,
}) => {
  const isSheet = variant === 'sheet';

  return (
    <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-1.5 w-full">
      {/* Status & Active Layer Legend */}
      <div
        className={`flex flex-wrap items-center gap-1.5 sm:gap-2.5 rounded-xl px-2 sm:px-2.5 py-1 text-[9px] sm:text-[10px] font-semibold ${
          isSheet
            ? 'bg-stone-50 dark:bg-slate-900 border border-stone-200 dark:border-slate-700 text-stone-800 dark:text-slate-100'
            : 'bg-white/62 dark:bg-stone-950/66 backdrop-blur-md border border-white/65 dark:border-stone-700/60 text-slate-800 dark:text-stone-100 shadow-md'
        }`}
      >
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-[#059669]" />
          Lancar
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-[#0284c7]" />
          Ramai
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-[#d97706]" />
          Padat
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-[#dc2626]" />
          Macet
        </span>
        <span className="hidden sm:inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-[#4f46e5]" />
          Rekayasa
        </span>
        <span className="hidden sm:inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-[#e11d48]" />
          Darurat
        </span>
        <span className="inline-flex items-center gap-1 pl-1 border-l border-slate-300/70 dark:border-stone-700/70">
          <svg viewBox="0 0 16 16" className="w-2.5 h-2.5 shrink-0" aria-hidden="true">
            <polygon
              points="8,1.5 14.5,14 1.5,14"
              fill="#FACC15"
              stroke="#854D0E"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </svg>
          POS PJL
        </span>
        {railwayLayerEnabled && (
          <span className="inline-flex items-center gap-1 text-red-700 dark:text-red-300">
            <TrainFront className="w-3 h-3 shrink-0" />
            KA ({trainCount})
          </span>
        )}
        {railwayLayerEnabled && freightLayerEnabled && (
          <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300">
            <Package className="w-3 h-3 shrink-0" />
            KA Barang ({freightCount})
          </span>
        )}
        {asdpLayerEnabled && (
          <span className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-300 font-mono tabular-nums">
            <Ship className="w-3 h-3 shrink-0" />
            Kapal ({vesselCount})
            {asdpAisLive && (
              <span className="text-[8.5px] sm:text-[9px] font-extrabold text-emerald-700 dark:text-emerald-300">
                · LIVE AIS
              </span>
            )}
          </span>
        )}
        {alkiLayerEnabled && (
          <span className="hidden sm:inline-flex items-center gap-1 text-indigo-700 dark:text-indigo-300">
            <Compass className="w-3 h-3 shrink-0" />
            ALKI 1 &amp; TSS
          </span>
        )}
        {flightLayerEnabled && (
          <span className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-300">
            <Plane className="w-3 h-3 shrink-0" />
            Udara ({flightCount})
          </span>
        )}
      </div>

      {/* Right Status/Traffic & Refresh Actions */}
      <div className="flex items-center gap-1 sm:gap-1.5 ml-auto">
        <button
          type="button"
          onClick={onToggleTrafficLayer}
          title={
            mapEngine === 'google'
              ? 'Aktifkan/nonaktifkan lapisan informasi lalu lintas real-time Google Maps'
              : tomTomKeyPresent && !tomTomLocked
                ? 'Aktifkan/nonaktifkan jalur koridor & warna lalu lintas'
                : 'Aktifkan/nonaktifkan tampilan jalur koridor Banten'
          }
          className={`px-2.5 py-1 rounded-xl text-[10px] font-bold border transition-colors cursor-pointer whitespace-nowrap ${
            isSheet ? '' : 'backdrop-blur-md shadow-md'
          } ${
            trafficLayerEnabled
              ? 'bg-emerald-600/90 hover:bg-emerald-600 text-white border-emerald-400/60'
              : isSheet
                ? 'bg-stone-100 dark:bg-slate-800 text-stone-700 dark:text-slate-200 border-stone-200 dark:border-slate-700'
                : 'bg-white/68 dark:bg-stone-950/68 text-slate-700 dark:text-stone-200 border-white/65 dark:border-stone-700/60'
          }`}
        >
          {mapEngine === 'google'
            ? trafficLayerEnabled
              ? 'Google Traffic Aktif'
              : 'Google Traffic Mati'
            : trafficLayerEnabled
              ? 'Jalur & Lalin'
              : 'Lalin Nonaktif'}
        </button>

        <button
          type="button"
          disabled={trafficLoading}
          onClick={onRefreshTraffic}
          title="Perbarui informasi lalu lintas koridor Banten"
          className={`px-2 py-1 rounded-xl text-[10px] font-bold border inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
            isSheet
              ? 'bg-stone-100 dark:bg-slate-800 hover:bg-stone-200 dark:hover:bg-slate-700 text-stone-800 dark:text-slate-100 border-stone-200 dark:border-slate-700'
              : 'bg-white/70 dark:bg-stone-950/70 hover:bg-white/90 dark:hover:bg-stone-900/90 text-slate-800 dark:text-stone-100 backdrop-blur-md border-white/65 dark:border-stone-700/60 shadow-md'
          }`}
        >
          <RefreshCw
            className={`w-3 h-3 text-[#EA580C] ${trafficLoading ? 'animate-spin' : ''}`}
          />
          <span className="hidden sm:inline">
            {trafficLastCheckedAt ? trafficLastCheckedAt : 'Segarkan'}
          </span>
        </button>
      </div>
    </div>
  );
};
