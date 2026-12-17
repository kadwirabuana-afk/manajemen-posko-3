import React from 'react';
import {
  Activity,
  Flame,
  Navigation,
  Phone,
  Satellite,
  ShieldAlert,
  Waves,
} from 'lucide-react';
import type {
  BantenTsunamiEvacuationPoint,
  BmkgEarthquakeItem,
} from '../lib/bantenTsunami';
import type {
  BantenDamkarStation,
  ParsedOfficerFireReport,
  SatelliteHotspotPoint,
} from '../lib/bantenFire';
import {formatRelativeTimeId} from '../lib/validation';

const SVG_NS = 'http://www.w3.org/2000/svg';

function createWaveIconSvg(size = 15): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', '#FFFFFF');
  svg.setAttribute('stroke-width', '2.1');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  const paths = [
    'M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1',
    'M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1',
    'M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1',
  ];
  paths.forEach((d) => {
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', d);
    svg.appendChild(p);
  });
  return svg;
}

function createFlameIconSvg(size = 15, fill = '#FEF08A'): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', fill);
  svg.setAttribute('stroke', '#FFFFFF');
  svg.setAttribute('stroke-width', '1.7');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  const p = document.createElementNS(SVG_NS, 'path');
  p.setAttribute(
    'd',
    'M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z'
  );
  svg.appendChild(p);
  return svg;
}

function createEvacShieldSvg(size = 13): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', '#FFFFFF');
  svg.setAttribute('stroke-width', '2.1');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  const p1 = document.createElementNS(SVG_NS, 'path');
  p1.setAttribute('d', 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z');
  svg.appendChild(p1);
  const p2 = document.createElementNS(SVG_NS, 'path');
  p2.setAttribute('d', 'm9 12 3-3 3 3M12 9v7');
  svg.appendChild(p2);
  return svg;
}

/** Leaflet DivIcon for BMKG Earthquake / Tsunami Epicenter */
export function buildLeafletQuakeElement(
  quake: BmkgEarthquakeItem,
  isSelected: boolean,
  isFocusHighlighted = false
): HTMLElement {
  const isTsunami = quake.isTsunamiPotential;
  const root = document.createElement('div');
  root.className = 'relative w-0 h-0 pointer-events-auto cursor-pointer group select-none';

  const wrap = document.createElement('div');
  wrap.className = 'absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center';

  const label = document.createElement('div');
  label.style.backgroundColor = isTsunami ? 'rgba(185,28,28,0.92)' : 'rgba(14,116,144,0.88)';
  label.style.color = '#FFFFFF';
  label.style.border = `1.5px solid ${isFocusHighlighted ? '#FACC15' : '#A5F3FC'}`;
  label.style.borderRadius = '9999px';
  label.style.padding = '1px 6px';
  label.style.fontSize = '8.5px';
  label.style.fontWeight = '900';
  label.style.whiteSpace = 'nowrap';
  label.style.marginBottom = '3px';
  label.style.boxShadow = '0 2px 6px rgba(0,0,0,0.3)';
  label.textContent = isTsunami
    ? `TSUNAMI ${quake.tsunamiSeverity} · M${quake.magnitude.toFixed(1)}`
    : `GEMPA M${quake.magnitude.toFixed(1)}`;
  wrap.appendChild(label);

  const iconWrap = document.createElement('div');
  iconWrap.className = 'relative flex items-center justify-center';

  const ring1 = document.createElement('span');
  ring1.className =
    'focus-target-ring pointer-events-none absolute top-1/2 left-1/2 w-10 h-10 rounded-full border-2';
  ring1.style.borderColor = isTsunami ? '#EF4444' : '#06B6D4';
  ring1.style.backgroundColor = isTsunami ? 'rgba(239,68,68,0.22)' : 'rgba(6,182,212,0.18)';
  iconWrap.appendChild(ring1);

  const badge = document.createElement('div');
  badge.style.width = isSelected || isFocusHighlighted ? '30px' : '26px';
  badge.style.height = isSelected || isFocusHighlighted ? '30px' : '26px';
  badge.style.borderRadius = '9999px';
  badge.style.backgroundColor = isTsunami ? '#DC2626' : '#0891B2';
  badge.style.border = `2px solid ${isFocusHighlighted ? '#FACC15' : '#FFFFFF'}`;
  badge.style.display = 'flex';
  badge.style.alignItems = 'center';
  badge.style.justifyContent = 'center';
  badge.style.boxShadow = '0 2px 8px rgba(0,0,0,0.32)';
  badge.appendChild(createWaveIconSvg(14));
  iconWrap.appendChild(badge);

  wrap.appendChild(iconWrap);
  root.appendChild(wrap);
  return root;
}

/** Leaflet DivIcon for Tsunami Evacuation Shelter (TES) */
export function buildLeafletEvacuationPointElement(
  tes: BantenTsunamiEvacuationPoint,
  isSelected: boolean,
  compact = false,
  isFocusHighlighted = false
): HTMLElement {
  const root = document.createElement('div');
  root.className = 'relative w-0 h-0 pointer-events-auto cursor-pointer group select-none';

  if (compact && !isSelected && !isFocusHighlighted) {
    const dot = document.createElement('div');
    dot.className =
      'absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 w-[7px] h-[7px] rounded-full border-[1.5px] border-white bg-emerald-600 shadow-xs';
    root.appendChild(dot);
    return root;
  }

  const wrap = document.createElement('div');
  wrap.className = 'absolute left-0 top-0 -translate-x-1/2 -translate-y-full flex flex-col items-center';

  const pill = document.createElement('div');
  pill.style.backgroundColor = isFocusHighlighted ? '#B45309' : 'rgba(5,150,105,0.88)';
  pill.style.color = '#FFFFFF';
  pill.style.border = `1.5px solid ${isFocusHighlighted ? '#FDE047' : '#A7F3D0'}`;
  pill.style.borderRadius = '8px';
  pill.style.padding = '1px 5px';
  pill.style.fontSize = '8.5px';
  pill.style.fontWeight = '800';
  pill.style.whiteSpace = 'nowrap';
  pill.style.display = 'inline-flex';
  pill.style.alignItems = 'center';
  pill.style.gap = '3px';
  pill.style.boxShadow = '0 2px 5px rgba(0,0,0,0.22)';
  pill.appendChild(createEvacShieldSvg(11));

  const txt = document.createElement('span');
  txt.textContent = `${tes.code} +${tes.elevationMeters}m`;
  pill.appendChild(txt);
  wrap.appendChild(pill);

  root.appendChild(wrap);
  return root;
}

/** Leaflet DivIcon for Geotagged Officer Fire Report */
export function buildLeafletFireReportElement(
  report: ParsedOfficerFireReport,
  isSelected: boolean,
  isFocusHighlighted = false
): HTMLElement {
  const root = document.createElement('div');
  root.className = 'relative w-0 h-0 pointer-events-auto cursor-pointer group select-none';

  const wrap = document.createElement('div');
  wrap.className = 'absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center';

  const pill = document.createElement('div');
  pill.style.backgroundColor = 'rgba(185,28,28,0.94)';
  pill.style.color = '#FFFFFF';
  pill.style.border = `1.5px solid ${isFocusHighlighted ? '#FACC15' : '#FDBA74'}`;
  pill.style.borderRadius = '9999px';
  pill.style.padding = '1px 6px';
  pill.style.fontSize = '8.5px';
  pill.style.fontWeight = '900';
  pill.style.whiteSpace = 'nowrap';
  pill.style.marginBottom = '3px';
  pill.style.boxShadow = '0 2px 6px rgba(185,28,28,0.4)';
  pill.textContent = `KEBAKARAN · ${report.poskoCode}`;
  wrap.appendChild(pill);

  const iconWrap = document.createElement('div');
  iconWrap.className = 'relative flex items-center justify-center';

  const ring = document.createElement('span');
  ring.className =
    'dishub-pjl-danger-blink pointer-events-none absolute top-1/2 left-1/2 w-10 h-10 rounded-full border-2';
  ring.style.borderColor = '#FB923C';
  ring.style.backgroundColor = 'rgba(239,68,68,0.26)';
  iconWrap.appendChild(ring);

  const badge = document.createElement('div');
  badge.style.width = isSelected || isFocusHighlighted ? '30px' : '26px';
  badge.style.height = isSelected || isFocusHighlighted ? '30px' : '26px';
  badge.style.borderRadius = '9999px';
  badge.style.backgroundColor = '#DC2626';
  badge.style.border = `2px solid ${isFocusHighlighted ? '#FACC15' : '#FFFFFF'}`;
  badge.style.display = 'flex';
  badge.style.alignItems = 'center';
  badge.style.justifyContent = 'center';
  badge.style.boxShadow = '0 2px 8px rgba(0,0,0,0.34)';
  badge.appendChild(createFlameIconSvg(15, '#FDE047'));
  iconWrap.appendChild(badge);

  wrap.appendChild(iconWrap);
  root.appendChild(wrap);
  return root;
}

/** Leaflet DivIcon for Satellite Hotspot */
export function buildLeafletHotspotElement(
  hs: SatelliteHotspotPoint,
  isSelected: boolean,
  isFocusHighlighted = false
): HTMLElement {
  const root = document.createElement('div');
  root.className = 'relative w-0 h-0 pointer-events-auto cursor-pointer group select-none';

  const wrap = document.createElement('div');
  wrap.className = 'absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center';

  const pill = document.createElement('div');
  pill.style.backgroundColor = 'rgba(194,65,12,0.92)';
  pill.style.color = '#FFFFFF';
  pill.style.border = `1px solid ${isFocusHighlighted ? '#FACC15' : '#FED7AA'}`;
  pill.style.borderRadius = '9999px';
  pill.style.padding = '1px 5px';
  pill.style.fontSize = '8px';
  pill.style.fontWeight = '900';
  pill.style.whiteSpace = 'nowrap';
  pill.style.marginBottom = '2px';
  pill.textContent = `HOTSPOT ${Math.round(hs.brightnessK)}K`;
  wrap.appendChild(pill);

  const badge = document.createElement('div');
  badge.style.width = isSelected || isFocusHighlighted ? '26px' : '22px';
  badge.style.height = isSelected || isFocusHighlighted ? '26px' : '22px';
  badge.style.borderRadius = '9999px';
  badge.style.backgroundColor = '#EA580C';
  badge.style.border = `2px solid ${isFocusHighlighted ? '#FACC15' : '#FEF08A'}`;
  badge.style.display = 'flex';
  badge.style.alignItems = 'center';
  badge.style.justifyContent = 'center';
  badge.style.boxShadow = '0 2px 6px rgba(0,0,0,0.3)';
  badge.appendChild(createFlameIconSvg(13, '#FFFFFF'));
  wrap.appendChild(badge);

  root.appendChild(wrap);
  return root;
}

/** Leaflet DivIcon for Nearest Damkar Station */
export function buildLeafletDamkarElement(
  station: BantenDamkarStation,
  isSelected: boolean,
  compact = false,
  isFocusHighlighted = false
): HTMLElement {
  const root = document.createElement('div');
  root.className = 'relative w-0 h-0 pointer-events-auto cursor-pointer group select-none';

  if (compact && !isSelected && !isFocusHighlighted) {
    const dot = document.createElement('div');
    dot.className =
      'absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 w-[7px] h-[7px] rounded-full border-[1.5px] border-white bg-orange-600 shadow-xs';
    root.appendChild(dot);
    return root;
  }

  const wrap = document.createElement('div');
  wrap.className = 'absolute left-0 top-0 -translate-x-1/2 -translate-y-full flex flex-col items-center';

  const pill = document.createElement('div');
  pill.style.backgroundColor = isFocusHighlighted ? '#B45309' : 'rgba(154,52,18,0.88)';
  pill.style.color = '#FFFFFF';
  pill.style.border = `1px solid ${isFocusHighlighted ? '#FACC15' : '#FDBA74'}`;
  pill.style.borderRadius = '7px';
  pill.style.padding = '1px 5px';
  pill.style.fontSize = '8px';
  pill.style.fontWeight = '800';
  pill.style.whiteSpace = 'nowrap';
  pill.textContent = `DAMKAR · ${station.regency.replace('Kota ', '').replace('Kab. ', '')}`;
  wrap.appendChild(pill);

  root.appendChild(wrap);
  return root;
}

/** React Google Maps Markers */
export const QuakeMarkerBadge: React.FC<{
  quake: BmkgEarthquakeItem;
  selected?: boolean;
  focusHighlighted?: boolean;
}> = ({quake, selected = false, focusHighlighted = false}) => {
  const isTsunami = quake.isTsunamiPotential;
  return (
    <div className="flex flex-col items-center select-none pointer-events-auto cursor-pointer -translate-y-1">
      <div
        className={`mb-0.5 px-1.5 py-0.5 rounded-full text-[8.5px] font-black text-white whitespace-nowrap border shadow-sm ${
          focusHighlighted
            ? 'border-yellow-300 ring-2 ring-yellow-300/60'
            : 'border-cyan-200/80'
        } ${isTsunami ? 'bg-red-700/95' : 'bg-cyan-700/90'}`}
      >
        {isTsunami
          ? `TSUNAMI ${quake.tsunamiSeverity} · M${quake.magnitude.toFixed(1)}`
          : `GEMPA M${quake.magnitude.toFixed(1)}`}
      </div>
      <div className="relative flex items-center justify-center">
        <span
          aria-hidden="true"
          className={`focus-target-ring pointer-events-none absolute top-1/2 left-1/2 w-10 h-10 rounded-full border-2 ${
            isTsunami ? 'border-red-500 bg-red-500/20' : 'border-cyan-400 bg-cyan-400/20'
          }`}
        />
        <div
          className={`relative z-10 rounded-full flex items-center justify-center border-2 text-white shadow-md ${
            selected || focusHighlighted ? 'w-7.5 h-7.5 border-yellow-300' : 'w-6.5 h-6.5 border-white'
          } ${isTsunami ? 'bg-red-600' : 'bg-cyan-600'}`}
        >
          <Waves className="w-3.5 h-3.5" />
        </div>
      </div>
    </div>
  );
};

export const EvacuationPointMarkerBadge: React.FC<{
  tes: BantenTsunamiEvacuationPoint;
  compact?: boolean;
  selected?: boolean;
  focusHighlighted?: boolean;
}> = ({tes, compact = false, selected = false, focusHighlighted = false}) => {
  if (compact && !selected && !focusHighlighted) {
    return (
      <div
        className="w-2 h-2 rounded-full bg-emerald-600 border-[1.5px] border-white shadow-xs cursor-pointer"
        title={`${tes.code} · ${tes.name}`}
      />
    );
  }
  return (
    <div
      className={`px-1.5 py-0.5 rounded-lg text-[8.5px] font-extrabold text-white whitespace-nowrap shadow-xs border inline-flex items-center gap-1 cursor-pointer ${
        focusHighlighted
          ? 'bg-amber-700 border-yellow-300 ring-2 ring-yellow-300/70'
          : 'bg-emerald-700/90 border-emerald-200'
      }`}
    >
      <Navigation className="w-2.5 h-2.5 shrink-0" />
      <span>
        {tes.code} +{tes.elevationMeters}m
      </span>
    </div>
  );
};

export const FireReportMarkerBadge: React.FC<{
  report: ParsedOfficerFireReport;
  selected?: boolean;
  focusHighlighted?: boolean;
}> = ({report, selected = false, focusHighlighted = false}) => (
  <div className="flex flex-col items-center select-none pointer-events-auto cursor-pointer -translate-y-1">
    <div
      className={`mb-0.5 px-1.5 py-0.5 rounded-full text-[8.5px] font-black text-white whitespace-nowrap bg-red-700/95 border shadow-sm ${
        focusHighlighted ? 'border-yellow-300 ring-2 ring-yellow-300/60' : 'border-orange-200'
      }`}
    >
      KEBAKARAN · {report.poskoCode}
    </div>
    <div className="relative flex items-center justify-center">
      <span
        aria-hidden="true"
        className="dishub-pjl-danger-blink pointer-events-none absolute top-1/2 left-1/2 w-10 h-10 rounded-full border-2 border-orange-400 bg-red-500/25"
      />
      <div
        className={`relative z-10 rounded-full flex items-center justify-center border-2 bg-red-600 text-amber-200 shadow-md ${
          selected || focusHighlighted ? 'w-7.5 h-7.5 border-yellow-300' : 'w-6.5 h-6.5 border-white'
        }`}
      >
        <Flame className="w-3.5 h-3.5" />
      </div>
    </div>
  </div>
);

export const HotspotMarkerBadge: React.FC<{
  hotspot: SatelliteHotspotPoint;
  selected?: boolean;
  focusHighlighted?: boolean;
}> = ({hotspot, selected = false, focusHighlighted = false}) => (
  <div className="flex flex-col items-center select-none pointer-events-auto cursor-pointer -translate-y-1">
    <div
      className={`mb-0.5 px-1.5 py-0.5 rounded-full text-[8px] font-black text-white whitespace-nowrap bg-orange-700/92 border shadow-xs ${
        focusHighlighted ? 'border-yellow-300 ring-2 ring-yellow-300/60' : 'border-amber-200'
      }`}
    >
      HOTSPOT {Math.round(hotspot.brightnessK)}K
    </div>
    <div
      className={`rounded-full flex items-center justify-center border-2 bg-orange-600 text-white shadow-sm ${
        selected || focusHighlighted ? 'w-6.5 h-6.5 border-yellow-300' : 'w-5.5 h-5.5 border-amber-200'
      }`}
    >
      <Flame className="w-3 h-3" />
    </div>
  </div>
);

export const DamkarMarkerBadge: React.FC<{
  station: BantenDamkarStation;
  compact?: boolean;
  selected?: boolean;
  focusHighlighted?: boolean;
}> = ({station, compact = false, selected = false, focusHighlighted = false}) => {
  if (compact && !selected && !focusHighlighted) {
    return (
      <div
        className="w-2 h-2 rounded-full bg-orange-600 border-[1.5px] border-white shadow-xs cursor-pointer"
        title={station.name}
      />
    );
  }
  return (
    <div
      className={`px-1.5 py-0.5 rounded-md text-[8px] font-extrabold text-white whitespace-nowrap shadow-xs border cursor-pointer ${
        focusHighlighted
          ? 'bg-amber-700 border-yellow-300 ring-2 ring-yellow-300/60'
          : 'bg-orange-900/90 border-orange-300'
      }`}
    >
      DAMKAR · {station.regency.replace('Kota ', '').replace('Kab. ', '')}
    </div>
  );
};

/** Shared React Popup Cards for Leaflet Portal & Google InfoWindow */
export const TsunamiQuakePopupCard: React.FC<{
  quake: BmkgEarthquakeItem;
  onOpenModal?: () => void;
}> = ({quake, onOpenModal}) => (
  <div className="min-w-[235px] max-w-[295px] text-slate-800 space-y-2">
    <div className="flex items-center justify-between gap-2">
      <span
        className={`px-1.5 py-0.5 rounded text-[10px] font-black text-white ${
          quake.isTsunamiPotential ? 'bg-red-600' : 'bg-cyan-700'
        }`}
      >
        {quake.isTsunamiPotential ? `TSUNAMI · ${quake.tsunamiSeverity}` : 'BMKG InaTEWS'}
      </span>
      <span className="text-[10px] font-mono text-slate-500">
        {quake.tanggal} · {quake.jam}
      </span>
    </div>
    <div>
      <div className="flex items-center gap-1.5 text-sm font-black text-slate-900">
        <Activity className="w-4 h-4 text-rose-600 shrink-0" />
        <span>
          M {quake.magnitude.toFixed(1)} · Kedalaman {quake.depthLabel}
        </span>
      </div>
      <div className="text-xs font-bold text-slate-800 mt-0.5">{quake.wilayah}</div>
      <div className="text-[11px] font-semibold text-rose-700 mt-0.5">{quake.potensi}</div>
      <div className="text-[10.5px] text-slate-600 mt-0.5">
        ±{quake.distanceToNearestBantenKm} km dari {quake.nearestBantenLandmark}
      </div>
      {quake.dirasakan && (
        <div className="text-[10.5px] text-amber-800 mt-0.5">Dirasakan: {quake.dirasakan}</div>
      )}
    </div>
    {onOpenModal && (
      <button
        type="button"
        onClick={onOpenModal}
        className="w-full py-1.5 px-2.5 rounded-lg bg-cyan-700 hover:bg-cyan-800 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
      >
        <Waves className="w-3.5 h-3.5" />
        <span>Buka Panel InaTEWS &amp; Evakuasi</span>
      </button>
    )}
  </div>
);

export const EvacuationPointPopupCard: React.FC<{
  tes: BantenTsunamiEvacuationPoint;
  onOpenModal?: () => void;
}> = ({tes, onOpenModal}) => (
  <div className="min-w-[230px] max-w-[285px] text-slate-800 space-y-2">
    <div className="flex items-center justify-between gap-2">
      <span className="px-1.5 py-0.5 rounded bg-emerald-700 text-white text-[10px] font-black">
        {tes.code} · ZONA AMAN
      </span>
      <span className="text-[10px] font-mono font-bold text-emerald-700">
        +{tes.elevationMeters} m mdpl
      </span>
    </div>
    <div>
      <h4 className="text-xs font-extrabold text-slate-900">{tes.name}</h4>
      <div className="text-[11px] text-slate-600 mt-0.5">{tes.region}</div>
      <div className="text-[10.5px] text-slate-700 mt-1 space-y-0.5 bg-emerald-50 border border-emerald-200 rounded-lg p-1.5">
        <div>Akses Jalur: {tes.corridorAccess}</div>
        <div>Kapasitas: {tes.capacityLabel}</div>
      </div>
    </div>
    {onOpenModal && (
      <button
        type="button"
        onClick={onOpenModal}
        className="w-full py-1.5 px-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
      >
        <Waves className="w-3.5 h-3.5" />
        <span>Lihat Semua TES &amp; Zona Tsunami</span>
      </button>
    )}
  </div>
);

export const FireReportPopupCard: React.FC<{
  report: ParsedOfficerFireReport;
  onOpenModal?: () => void;
}> = ({report, onOpenModal}) => (
  <div className="min-w-[235px] max-w-[295px] text-slate-800 space-y-2">
    <div className="flex items-center justify-between gap-2">
      <span className="px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px] font-black inline-flex items-center gap-1">
        <ShieldAlert className="w-3 h-3" />
        KEBAKARAN DARURAT
      </span>
      <span className="text-[10px] font-mono text-slate-500">
        {formatRelativeTimeId({toMillis: () => report.createdAtMs} as never)}
      </span>
    </div>
    <div>
      <div className="text-xs font-extrabold text-slate-900">{report.categoryLabel}</div>
      <div className="text-[10.5px] font-semibold text-slate-600">
        {report.senderLabel} · {report.corridorName}
      </div>
    </div>
    {report.attachmentDataUrl && (
      <img
        src={report.attachmentDataUrl}
        alt="Foto laporan kebakaran"
        className="w-full max-h-28 object-cover rounded-lg border border-slate-200"
      />
    )}
    <p className="text-[11px] text-slate-800 leading-snug">{report.message}</p>
    <div className="text-[10.5px] bg-orange-50 border border-orange-200 rounded-lg p-1.5 text-orange-950">
      Damkar Terdekat: <strong>{report.nearestDamkar.name}</strong> ({report.distanceToDamkarKm} km ·{' '}
      <span className="font-mono font-bold">{report.nearestDamkar.phone}</span>)
    </div>
    {onOpenModal && (
      <button
        type="button"
        onClick={onOpenModal}
        className="w-full py-1.5 px-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
      >
        <Flame className="w-3.5 h-3.5" />
        <span>Buka Panel Kebakaran &amp; Hotspot</span>
      </button>
    )}
  </div>
);

export const HotspotPopupCard: React.FC<{
  hotspot: SatelliteHotspotPoint;
  onOpenModal?: () => void;
}> = ({hotspot, onOpenModal}) => (
  <div className="min-w-[225px] max-w-[280px] text-slate-800 space-y-2">
    <div className="flex items-center justify-between gap-2">
      <span className="px-1.5 py-0.5 rounded bg-orange-600 text-white text-[10px] font-black inline-flex items-center gap-1">
        <Satellite className="w-3 h-3" />
        HOTSPOT SATELIT
      </span>
      <span className="text-[10px] font-mono font-bold text-red-700">
        {hotspot.brightnessK.toFixed(1)} K
      </span>
    </div>
    <div>
      <div className="text-xs font-extrabold text-slate-900">{hotspot.corridorName}</div>
      <div className="text-[11px] text-slate-600 mt-0.5">
        {hotspot.satellite} · Kepercayaan: {hotspot.confidence}
      </div>
      <div className="text-[10.5px] font-mono text-slate-500 mt-0.5">
        ±{hotspot.distanceToCorridorKm} km dari jalur · {hotspot.acquiredAtWib}
      </div>
    </div>
    {onOpenModal && (
      <button
        type="button"
        onClick={onOpenModal}
        className="w-full py-1.5 px-2.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
      >
        <Flame className="w-3.5 h-3.5" />
        <span>Lihat Semua Hotspot &amp; Cuaca Api</span>
      </button>
    )}
  </div>
);

export const DamkarPopupCard: React.FC<{
  station: BantenDamkarStation;
  onOpenModal?: () => void;
}> = ({station, onOpenModal}) => (
  <div className="min-w-[220px] max-w-[275px] text-slate-800 space-y-2">
    <div className="flex items-center justify-between gap-2">
      <span className="px-1.5 py-0.5 rounded bg-orange-800 text-white text-[10px] font-black">
        POS DAMKAR / BPBD
      </span>
      <span className="text-[10px] font-mono font-bold text-red-700 inline-flex items-center gap-1">
        <Phone className="w-3 h-3" />
        {station.phone}
      </span>
    </div>
    <div>
      <div className="text-xs font-extrabold text-slate-900">{station.name}</div>
      <div className="text-[11px] text-slate-600 mt-0.5">
        {station.regency} · Koridor: {station.corridor}
      </div>
    </div>
    {onOpenModal && (
      <button
        type="button"
        onClick={onOpenModal}
        className="w-full py-1.5 px-2.5 rounded-lg bg-orange-700 hover:bg-orange-800 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
      >
        <Flame className="w-3.5 h-3.5" />
        <span>Buka Panel Kebakaran &amp; Hotspot</span>
      </button>
    )}
  </div>
);
