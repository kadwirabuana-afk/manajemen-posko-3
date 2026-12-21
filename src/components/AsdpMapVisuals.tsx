import React, {useMemo, useState} from 'react';
import {
  Anchor,
  Clock,
  Compass,
  Edit3,
  ExternalLink,
  Factory,
  Fish,
  Info,
  MapPin,
  Navigation,
  Radio,
  RefreshCw,
  RotateCcw,
  Save,
  Ship,
  Timer,
  Volume2,
  X,
} from 'lucide-react';
import type {AsdpServiceType} from '../types/posko';
import {
  computeDefaultArrivalHhMm,
  getResolvedAsdpTrips,
  isValidHhMm24,
  type ActiveAsdpVessel,
  type AsdpDirection,
  type AsdpPierMaster,
  type AsdpPredictionSnapshot,
  type AsdpScheduleOverrideMap,
  type AsdpScheduleTrip,
} from '../lib/bantenAsdp';
import type {
  BantenMaritimeVessel,
  BantenVesselCategory,
  VesselLayerFilter,
} from '../lib/bantenAis';
import {
  BANTEN_MAJOR_PORTS,
  BANTEN_PRIMARY_PORTS,
  BANTEN_TPI_PORTS,
  BANTEN_TUKS_JETTY_PORTS,
  matchVesselsForBantenPort,
  type BantenPortMaster,
  type PortMatchedVessel,
} from '../lib/bantenPorts';
import {
  getAlkiTssRegulatoryDetail,
  type MaritimeCorridorFeatureKind,
  type TssDirectionArrowPoint,
} from '../lib/bantenMaritimeCorridors';
import type {LandWeatherObservation, MarineWaveObservation} from '../lib/bantenWeather';
import {getNextMerakIntermodalTrain} from '../lib/transportSync';
import {playShipHornSfx} from '../lib/notificationSfx';

const SVG_NS = 'http://www.w3.org/2000/svg';

function createShipSvgIcon(size: number, fillColor: string, strokeColor: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', strokeColor);
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');

  const hull = document.createElementNS(SVG_NS, 'path');
  hull.setAttribute('d', 'M2 20a2.4 2.4 0 0 0 2 1 2.4 2.4 0 0 0 2-1 2.4 2.4 0 0 1 2-1 2.4 2.4 0 0 1 2 1 2.4 2.4 0 0 0 2 1 2.4 2.4 0 0 0 2-1 2.4 2.4 0 0 1 2-1 2.4 2.4 0 0 1 2 1 2.4 2.4 0 0 0 2 1 2.4 2.4 0 0 0 2-1');
  svg.appendChild(hull);

  const deck = document.createElementNS(SVG_NS, 'path');
  deck.setAttribute('d', 'M4 17l-1.5-5.5A1 1 0 0 1 3.45 10h17.1a1 1 0 0 1 .95 1.5L20 17');
  deck.setAttribute('fill', fillColor);
  svg.appendChild(deck);

  const cabin = document.createElementNS(SVG_NS, 'path');
  cabin.setAttribute('d', 'M7 10V6a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v4');
  cabin.setAttribute('fill', 'rgba(255,255,255,0.82)');
  svg.appendChild(cabin);

  const mast = document.createElementNS(SVG_NS, 'path');
  mast.setAttribute('d', 'M12 5V2');
  svg.appendChild(mast);

  return svg;
}

function getVesselColors(vessel: Pick<ActiveAsdpVessel, 'serviceType' | 'status'>) {
  const isEksekutif = vessel.serviceType === 'EKSEKUTIF';
  if (isEksekutif) {
    return {
      bg: 'rgba(67,56,202,0.46)',
      border: 'rgba(250,204,21,0.75)',
      badgeBg: 'rgba(49,46,129,0.5)',
      accent: 'rgba(254,240,138,0.85)',
    };
  }
  return {
    bg: 'rgba(2,132,199,0.46)',
    border: 'rgba(255,255,255,0.72)',
    badgeBg: 'rgba(3,105,161,0.5)',
    accent: 'rgba(224,242,254,0.85)',
  };
}

function createVesselHeadingVector(headingDeg: number, color: string): HTMLElement {
  const wrap = document.createElement('div');
  wrap.setAttribute('aria-hidden', 'true');
  wrap.className = 'pointer-events-none absolute inset-0 flex items-start justify-center';
  wrap.style.transform = `rotate(${Math.round(headingDeg)}deg)`;
  wrap.style.zIndex = '6';

  const stem = document.createElement('div');
  stem.style.position = 'absolute';
  stem.style.top = '-12px';
  stem.style.left = '50%';
  stem.style.transform = 'translateX(-50%)';
  stem.style.display = 'flex';
  stem.style.flexDirection = 'column';
  stem.style.alignItems = 'center';

  const tip = document.createElement('div');
  tip.style.width = '0';
  tip.style.height = '0';
  tip.style.borderLeft = '3px solid transparent';
  tip.style.borderRight = '3px solid transparent';
  tip.style.borderBottom = `5px solid ${color}`;

  const line = document.createElement('div');
  line.style.width = '2px';
  line.style.height = '10px';
  line.style.backgroundColor = color;
  line.style.borderRadius = '9999px';
  line.style.opacity = '0.9';

  stem.appendChild(tip);
  stem.appendChild(line);
  wrap.appendChild(stem);
  return wrap;
}

/** Safe DOM builder (no innerHTML) for Leaflet DivIcon of a live ASDP KMP ferry */
export function buildLeafletAsdpVesselElement(
  vessel: ActiveAsdpVessel,
  isSelected: boolean,
  _compact = false,
  isFocusHighlighted = false
): HTMLElement {
  const colors = getVesselColors(vessel);
  const hasNotif =
    vessel.status === 'SANDAR_MUAT' ||
    vessel.status === 'TIBA' ||
    (vessel.status === 'BERLAYAR' &&
      (vessel.progressPercent <= 12 || vessel.progressPercent >= 85));
  const pulseColor =
    vessel.status === 'SANDAR_MUAT'
      ? '#FACC15'
      : vessel.status === 'TIBA'
        ? '#34D399'
        : '#38BDF8';
  const vectorColor = vessel.serviceType === 'EKSEKUTIF' ? '#FDE047' : '#38BDF8';

  const root = document.createElement('div');
  root.className = 'flex flex-col items-center select-none pointer-events-auto group';
  root.style.transform = 'translate(-50%, -50%)';

  const iconWrap = document.createElement('div');
  iconWrap.className = 'relative flex items-center justify-center';

  if (isFocusHighlighted) {
    const fRing1 = document.createElement('span');
    fRing1.setAttribute('aria-hidden', 'true');
    fRing1.className =
      'focus-target-ring pointer-events-none absolute top-1/2 left-1/2 w-10 h-10 rounded-full border-2';
    fRing1.style.borderColor = '#FACC15';
    fRing1.style.backgroundColor = 'rgba(250,204,21,0.26)';
    iconWrap.appendChild(fRing1);

    const fRing2 = document.createElement('span');
    fRing2.setAttribute('aria-hidden', 'true');
    fRing2.className =
      'focus-target-ring-delay pointer-events-none absolute top-1/2 left-1/2 w-10 h-10 rounded-full border-2';
    fRing2.style.borderColor = '#38BDF8';
    iconWrap.appendChild(fRing2);
  } else if (hasNotif) {
    const ring1 = document.createElement('span');
    ring1.setAttribute('aria-hidden', 'true');
    ring1.className =
      'posko-compact-pulse pointer-events-none absolute top-1/2 left-1/2 w-8 h-8 rounded-full border-2';
    ring1.style.borderColor = pulseColor;
    ring1.style.backgroundColor = `${pulseColor}2e`;
    iconWrap.appendChild(ring1);

    const ring2 = document.createElement('span');
    ring2.setAttribute('aria-hidden', 'true');
    ring2.className =
      'posko-compact-pulse-delay pointer-events-none absolute top-1/2 left-1/2 w-8 h-8 rounded-full border';
    ring2.style.borderColor = pulseColor;
    iconWrap.appendChild(ring2);
  }

  if (vessel.status === 'BERLAYAR') {
    iconWrap.appendChild(createVesselHeadingVector(vessel.bearingDeg, vectorColor));
  }

  const badge = document.createElement('div');
  badge.className = 'relative z-10 transition-transform duration-150 group-hover:scale-115';
  badge.style.width = isSelected || isFocusHighlighted ? '32px' : '28px';
  badge.style.height = isSelected || isFocusHighlighted ? '32px' : '28px';
  badge.style.borderRadius = '9999px';
  badge.style.backgroundColor = colors.bg;
  badge.style.border = `${isSelected || isFocusHighlighted ? 2.5 : 1.5}px solid ${
    isFocusHighlighted ? '#FACC15' : colors.border
  }`;
  badge.style.boxShadow = isFocusHighlighted
    ? '0 0 0 4px rgba(250,204,21,0.5), 0 4px 12px rgba(0,0,0,0.3)'
    : isSelected
      ? '0 0 0 4px rgba(14,165,233,0.32), 0 4px 10px rgba(0,0,0,0.25)'
      : '0 2px 5px rgba(15,23,42,0.22)';
  badge.style.display = 'flex';
  badge.style.alignItems = 'center';
  badge.style.justifyContent = 'center';
  badge.style.position = 'relative';
  badge.appendChild(createShipSvgIcon(15, colors.accent, '#FFFFFF'));

  iconWrap.appendChild(badge);
  root.appendChild(iconWrap);
  return root;
}

export interface AsdpPierVisualOffset {
  dx: number;
  dy: number;
  zIndex: number;
}

/**
 * Directional label offsets & z-index priority so compact pier badges stay anchored accurately
 * to each real dock while avoiding collisions with "Dermaga Pulau Merak Besar" (SW of D1)
 * and adjacent Merak piers on both OSM Leaflet and Google Maps.
 */
export function getAsdpPierVisualOffset(pier: AsdpPierMaster): AsdpPierVisualOffset {
  if (pier.port === 'BAKAUHENI') {
    return pier.serviceType === 'EKSEKUTIF'
      ? {dx: 10, dy: -8, zIndex: 780}
      : {dx: -10, dy: 8, zIndex: 700};
  }
  switch (pier.dermagaNumber) {
    case 6: // D6 EKS (Sosoro / Anjungan Agung)
      return {dx: 10, dy: 4, zIndex: 790};
    case 1: // D1: shift E/SE toward mainland, well clear of "Dermaga Pulau Merak Besar"
      return {dx: 12, dy: 6, zIndex: 760};
    case 2: // D2: shift W/N away from D1 & D3
      return {dx: -12, dy: -10, zIndex: 720};
    case 3: // D3: shift E toward mainland
      return {dx: 10, dy: 2, zIndex: 710};
    case 4: // D4: shift W toward basin
      return {dx: -10, dy: -3, zIndex: 700};
    case 5: // D5: shift E toward mainland
      return {dx: 10, dy: -2, zIndex: 700};
    case 7: // D7: shift E toward mainland
      return {dx: 10, dy: -2, zIndex: 700};
    default:
      return {dx: 10, dy: 0, zIndex: 700};
  }
}

/** Safe DOM builder (no innerHTML) for Leaflet DivIcon of Merak Dermaga 1–7 & Bakauheni Pier */
export function buildLeafletAsdpPierElement(pier: AsdpPierMaster): HTMLElement {
  const isEks = pier.serviceType === 'EKSEKUTIF';
  const offset = getAsdpPierVisualOffset(pier);

  const root = document.createElement('div');
  root.style.position = 'relative';
  root.style.width = '0px';
  root.style.height = '0px';
  root.style.pointerEvents = 'auto';

  // Exact coordinate anchor dot right on the pier position
  const dot = document.createElement('span');
  dot.style.position = 'absolute';
  dot.style.left = '0px';
  dot.style.top = '0px';
  dot.style.width = isEks ? '7px' : '6px';
  dot.style.height = isEks ? '7px' : '6px';
  dot.style.transform = 'translate(-50%, -50%)';
  dot.style.borderRadius = '9999px';
  dot.style.backgroundColor = isEks ? '#FACC15' : '#38BDF8';
  dot.style.border = `1.5px solid ${isEks ? '#312E81' : '#0F172A'}`;
  dot.style.boxShadow = '0 1px 2px rgba(0,0,0,0.45)';
  root.appendChild(dot);

  const label = document.createElement('div');
  const alignRight = offset.dx < 0;
  label.style.position = 'absolute';
  label.style.left = `${offset.dx}px`;
  label.style.top = `${offset.dy}px`;
  label.style.transform = alignRight ? 'translate(-100%, -50%)' : 'translate(0%, -50%)';
  label.style.backgroundColor = isEks ? 'rgba(49,46,129,0.92)' : 'rgba(15,23,42,0.88)';
  label.style.color = isEks ? '#FEF08A' : '#E0F2FE';
  label.style.border = `1px solid ${isEks ? 'rgba(250,204,21,0.88)' : 'rgba(56,189,248,0.82)'}`;
  label.style.borderRadius = '5px';
  label.style.padding = '1px 5px';
  label.style.fontSize = '9px';
  label.style.fontWeight = '800';
  label.style.lineHeight = '1.2';
  label.style.whiteSpace = 'nowrap';
  label.style.boxShadow = '0 1px 3px rgba(0,0,0,0.3)';
  label.textContent = pier.code;
  root.appendChild(label);

  return root;
}

/** React Badge for Google Maps AdvancedMarker */
export const AsdpVesselMarkerBadge: React.FC<{
  vessel: ActiveAsdpVessel;
  selected?: boolean;
  compact?: boolean;
  focusHighlighted?: boolean;
}> = ({vessel, selected = false, focusHighlighted = false}) => {
  const isEks = vessel.serviceType === 'EKSEKUTIF';
  const hasNotif =
    vessel.status === 'SANDAR_MUAT' ||
    vessel.status === 'TIBA' ||
    (vessel.status === 'BERLAYAR' &&
      (vessel.progressPercent <= 12 || vessel.progressPercent >= 85));
  const pulseColor =
    vessel.status === 'SANDAR_MUAT'
      ? '#FACC15'
      : vessel.status === 'TIBA'
        ? '#34D399'
        : '#38BDF8';
  const vectorColor = isEks ? '#FDE047' : '#38BDF8';

  return (
    <div className="flex flex-col items-center select-none pointer-events-auto group translate-y-1/2">
      <div className="relative flex items-center justify-center">
        {focusHighlighted ? (
          <>
            <span
              aria-hidden="true"
              className="focus-target-ring pointer-events-none absolute top-1/2 left-1/2 w-10 h-10 rounded-full border-2 border-yellow-300 bg-amber-400/25"
            />
            <span
              aria-hidden="true"
              className="focus-target-ring-delay pointer-events-none absolute top-1/2 left-1/2 w-10 h-10 rounded-full border-2 border-sky-400"
            />
          </>
        ) : (
          hasNotif && (
            <>
              <span
                aria-hidden="true"
                className="posko-compact-pulse pointer-events-none absolute top-1/2 left-1/2 w-8 h-8 rounded-full border-2"
                style={{
                  borderColor: pulseColor,
                  backgroundColor: `${pulseColor}2e`,
                }}
              />
              <span
                aria-hidden="true"
                className="posko-compact-pulse-delay pointer-events-none absolute top-1/2 left-1/2 w-8 h-8 rounded-full border"
                style={{borderColor: pulseColor}}
              />
            </>
          )
        )}
        {vessel.status === 'BERLAYAR' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-start justify-center z-[6]"
            style={{transform: `rotate(${Math.round(vessel.bearingDeg)}deg)`}}
          >
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 flex flex-col items-center">
              <div
                className="w-0 h-0 border-l-[3px] border-r-[3px] border-b-[5px] border-l-transparent border-r-transparent"
                style={{borderBottomColor: vectorColor}}
              />
              <div
                className="w-[2px] h-2.5 rounded-full opacity-90"
                style={{backgroundColor: vectorColor}}
              />
            </div>
          </div>
        )}
        <div
          className={`relative z-10 rounded-full flex items-center justify-center shadow-sm transition-transform group-hover:scale-115 ${
            focusHighlighted
              ? 'w-8 h-8 ring-4 ring-yellow-300/65 scale-110'
              : selected
                ? 'w-8 h-8 ring-4 ring-sky-400/40 scale-110'
                : 'w-7 h-7'
          } ${
            focusHighlighted
              ? 'bg-sky-700/65 border-2 border-yellow-300 text-white'
              : isEks
                ? 'bg-indigo-700/46 border-2 border-amber-300/75 text-amber-100'
                : 'bg-sky-600/46 border-2 border-white/75 text-white'
          }`}
        >
          <Ship className="w-4 h-4" />
        </div>
      </div>
    </div>
  );
};

export const AsdpPierMarkerBadge: React.FC<{pier: AsdpPierMaster}> = ({pier}) => {
  const isEks = pier.serviceType === 'EKSEKUTIF';
  const offset = getAsdpPierVisualOffset(pier);
  const alignRight = offset.dx < 0;
  return (
    <div className="relative w-0 h-0 select-none pointer-events-auto">
      <span
        aria-hidden="true"
        className={`absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 rounded-full border shadow-2xs ${
          isEks
            ? 'w-[7px] h-[7px] bg-yellow-400 border-indigo-950'
            : 'w-[6px] h-[6px] bg-sky-400 border-slate-900'
        }`}
      />
      <div
        style={{
          left: `${offset.dx}px`,
          top: `${offset.dy}px`,
          transform: alignRight ? 'translate(-100%, -50%)' : 'translate(0%, -50%)',
        }}
        className={`absolute px-1.5 py-0.5 rounded-[5px] text-[9px] leading-tight font-extrabold whitespace-nowrap shadow-xs border ${
          isEks
            ? 'bg-indigo-950/92 text-amber-200 border-amber-300/88'
            : 'bg-slate-900/88 text-sky-100 border-sky-400/82'
        }`}
      >
        {pier.code}
      </div>
    </div>
  );
};

function getBantenVesselPalette(category: BantenVesselCategory) {
  switch (category) {
    case 'TANKER':
      return {
        bg: 'rgba(190,18,60,0.68)',
        border: 'rgba(254,205,211,0.88)',
        labelBg: 'rgba(136,19,55,0.72)',
        fill: '#FB7185',
        badgeTw: 'bg-rose-700/80 border-rose-200/85 text-white',
        labelTw: 'bg-rose-950/72 border-rose-300/75 text-rose-50',
      };
    case 'TUGBOAT':
      return {
        bg: 'rgba(180,83,9,0.72)',
        border: 'rgba(253,230,138,0.88)',
        labelBg: 'rgba(120,53,15,0.74)',
        fill: '#FBBF24',
        badgeTw: 'bg-amber-700/82 border-amber-200/85 text-white',
        labelTw: 'bg-amber-950/72 border-amber-300/75 text-amber-50',
      };
    case 'PENUMPANG':
      return {
        bg: 'rgba(14,116,144,0.70)',
        border: 'rgba(165,243,252,0.88)',
        labelBg: 'rgba(22,78,99,0.72)',
        fill: '#22D3EE',
        badgeTw: 'bg-cyan-700/80 border-cyan-200/85 text-white',
        labelTw: 'bg-cyan-950/72 border-cyan-300/75 text-cyan-50',
      };
    case 'FERI_RORO':
      return {
        bg: 'rgba(3,105,161,0.70)',
        border: 'rgba(186,230,253,0.88)',
        labelBg: 'rgba(12,74,110,0.72)',
        fill: '#38BDF8',
        badgeTw: 'bg-sky-700/80 border-sky-200/85 text-white',
        labelTw: 'bg-sky-950/72 border-sky-300/75 text-sky-50',
      };
    case 'KARGO':
    default:
      return {
        bg: 'rgba(15,118,110,0.70)',
        border: 'rgba(153,246,228,0.88)',
        labelBg: 'rgba(19,78,74,0.74)',
        fill: '#2DD4BF',
        badgeTw: 'bg-teal-700/80 border-teal-200/85 text-white',
        labelTw: 'bg-teal-950/72 border-teal-300/75 text-teal-50',
      };
  }
}

function createDirectionalShipSvg(
  size: number,
  fillColor: string,
  strokeColor: string,
  headingDeg: number
): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.style.transform = `rotate(${Math.round(headingDeg)}deg)`;
  svg.style.transition = 'transform 400ms ease';

  // Top-down vessel hull pointing North (0 deg)
  const hull = document.createElementNS(SVG_NS, 'path');
  hull.setAttribute('d', 'M12 2L17.5 8.5V19.5C17.5 20.6 16.6 21.5 15.5 21.5H8.5C7.4 21.5 6.5 20.6 6.5 19.5V8.5L12 2Z');
  hull.setAttribute('fill', fillColor);
  hull.setAttribute('stroke', strokeColor);
  hull.setAttribute('stroke-width', '1.8');
  hull.setAttribute('stroke-linejoin', 'round');
  svg.appendChild(hull);

  const bridge = document.createElementNS(SVG_NS, 'rect');
  bridge.setAttribute('x', '9');
  bridge.setAttribute('y', '13');
  bridge.setAttribute('width', '6');
  bridge.setAttribute('height', '4');
  bridge.setAttribute('rx', '1');
  bridge.setAttribute('fill', '#FFFFFF');
  bridge.setAttribute('fill-opacity', '0.88');
  svg.appendChild(bridge);

  const bow = document.createElementNS(SVG_NS, 'path');
  bow.setAttribute('d', 'M12 5V11');
  bow.setAttribute('stroke', '#FFFFFF');
  bow.setAttribute('stroke-width', '1.6');
  bow.setAttribute('stroke-linecap', 'round');
  svg.appendChild(bow);

  return svg;
}

function isPassengerBantenVessel(category: BantenVesselCategory): boolean {
  return category === 'PENUMPANG' || category === 'FERI_RORO';
}

/** Safe DOM builder for Leaflet DivIcon of general Banten waters vessels (Passenger ships keep icon; Cargo/Tanker/Tugboat are dots only) */
export function buildLeafletBantenVesselElement(
  vessel: BantenMaritimeVessel,
  isSelected: boolean,
  _compact = false,
  isFocusHighlighted = false
): HTMLElement {
  const palette = getBantenVesselPalette(vessel.category);

  if (!isPassengerBantenVessel(vessel.category)) {
    const dotRoot = document.createElement('div');
    dotRoot.className = 'relative flex items-center justify-center select-none pointer-events-auto cursor-pointer group';
    dotRoot.style.transform = 'translate(-50%, -50%)';

    if (isFocusHighlighted) {
      const fRing1 = document.createElement('span');
      fRing1.setAttribute('aria-hidden', 'true');
      fRing1.className =
        'focus-target-ring pointer-events-none absolute top-1/2 left-1/2 w-8 h-8 rounded-full border-2';
      fRing1.style.borderColor = '#FACC15';
      fRing1.style.backgroundColor = 'rgba(250,204,21,0.26)';
      dotRoot.appendChild(fRing1);
    }

    const dot = document.createElement('div');
    dot.className = 'relative z-10 rounded-full transition-transform duration-150 group-hover:scale-125';
    dot.style.width = isSelected || isFocusHighlighted ? '12px' : '9px';
    dot.style.height = isSelected || isFocusHighlighted ? '12px' : '9px';
    dot.style.backgroundColor = palette.fill;
    dot.style.border = isFocusHighlighted
      ? '2px solid #FACC15'
      : isSelected
        ? '2px solid #FFFFFF'
        : '1.5px solid #FFFFFF';
    dot.style.boxShadow = isFocusHighlighted
      ? '0 0 0 3px rgba(250,204,21,0.5), 0 2px 6px rgba(0,0,0,0.35)'
      : isSelected
        ? '0 0 0 3px rgba(20,184,166,0.4), 0 2px 5px rgba(0,0,0,0.3)'
        : '0 1px 3px rgba(15,23,42,0.45)';
    dotRoot.appendChild(dot);
    return dotRoot;
  }

  const hasNotif = Boolean(vessel.alki1RouteStatus || vessel.syncedAsdpSummary);
  const pulseColor = vessel.alki1RouteStatus ? '#818CF8' : palette.fill;
  const isMoving = vessel.speedKnots >= 0.8;
  const root = document.createElement('div');
  root.className = 'flex flex-col items-center select-none pointer-events-auto group';
  root.style.transform = 'translate(-50%, -50%)';

  const iconWrap = document.createElement('div');
  iconWrap.className = 'relative flex items-center justify-center';

  if (isFocusHighlighted) {
    const fRing1 = document.createElement('span');
    fRing1.setAttribute('aria-hidden', 'true');
    fRing1.className =
      'focus-target-ring pointer-events-none absolute top-1/2 left-1/2 w-10 h-10 rounded-full border-2';
    fRing1.style.borderColor = '#FACC15';
    fRing1.style.backgroundColor = 'rgba(250,204,21,0.26)';
    iconWrap.appendChild(fRing1);

    const fRing2 = document.createElement('span');
    fRing2.setAttribute('aria-hidden', 'true');
    fRing2.className =
      'focus-target-ring-delay pointer-events-none absolute top-1/2 left-1/2 w-10 h-10 rounded-full border-2';
    fRing2.style.borderColor = '#38BDF8';
    iconWrap.appendChild(fRing2);
  } else if (hasNotif) {
    const ring1 = document.createElement('span');
    ring1.setAttribute('aria-hidden', 'true');
    ring1.className =
      'posko-compact-pulse pointer-events-none absolute top-1/2 left-1/2 w-8 h-8 rounded-full border-2';
    ring1.style.borderColor = pulseColor;
    ring1.style.backgroundColor = `${pulseColor}2e`;
    iconWrap.appendChild(ring1);

    const ring2 = document.createElement('span');
    ring2.setAttribute('aria-hidden', 'true');
    ring2.className =
      'posko-compact-pulse-delay pointer-events-none absolute top-1/2 left-1/2 w-8 h-8 rounded-full border';
    ring2.style.borderColor = pulseColor;
    iconWrap.appendChild(ring2);
  }

  if (isMoving) {
    iconWrap.appendChild(createVesselHeadingVector(vessel.headingDeg, palette.fill));
  }

  const badge = document.createElement('div');
  badge.className = 'relative z-10 transition-transform duration-150 group-hover:scale-120';
  badge.style.width = isSelected || isFocusHighlighted ? '30px' : '26px';
  badge.style.height = isSelected || isFocusHighlighted ? '30px' : '26px';
  badge.style.borderRadius = '9999px';
  badge.style.backgroundColor = palette.bg;
  badge.style.border = `${isSelected || isFocusHighlighted ? 2.5 : 1.5}px solid ${
    isFocusHighlighted ? '#FACC15' : palette.border
  }`;
  badge.style.boxShadow = isFocusHighlighted
    ? '0 0 0 4px rgba(250,204,21,0.48), 0 4px 12px rgba(0,0,0,0.3)'
    : isSelected
      ? '0 0 0 4px rgba(20,184,166,0.34), 0 3px 8px rgba(0,0,0,0.26)'
      : '0 2px 5px rgba(15,23,42,0.22)';
  badge.style.display = 'flex';
  badge.style.alignItems = 'center';
  badge.style.justifyContent = 'center';
  badge.appendChild(createDirectionalShipSvg(16, palette.fill, '#FFFFFF', vessel.headingDeg));
  iconWrap.appendChild(badge);
  root.appendChild(iconWrap);

  return root;
}

/** React Badge for Google Maps AdvancedMarker of Non-ASDP Banten Vessel */
export const BantenVesselMarkerBadge: React.FC<{
  vessel: BantenMaritimeVessel;
  selected?: boolean;
  compact?: boolean;
  focusHighlighted?: boolean;
}> = ({vessel, selected = false, focusHighlighted = false}) => {
  const palette = getBantenVesselPalette(vessel.category);

  if (!isPassengerBantenVessel(vessel.category)) {
    return (
      <div className="relative flex items-center justify-center select-none pointer-events-auto cursor-pointer group translate-y-1/2">
        {focusHighlighted && (
          <span
            aria-hidden="true"
            className="focus-target-ring pointer-events-none absolute top-1/2 left-1/2 w-8 h-8 rounded-full border-2 border-yellow-300 bg-amber-400/25"
          />
        )}
        <div
          className={`relative z-10 rounded-full border-white transition-transform duration-150 group-hover:scale-125 ${
            focusHighlighted
              ? 'w-3 h-3 border-2 border-yellow-300 ring-3 ring-yellow-300/50 shadow-md'
              : selected
                ? 'w-3 h-3 border-2 ring-3 ring-teal-400/40 shadow-md'
                : 'w-[9px] h-[9px] border-[1.5px] shadow-xs'
          }`}
          style={{backgroundColor: palette.fill}}
        />
      </div>
    );
  }

  const isMoving = vessel.speedKnots >= 0.8;
  const hasNotif = Boolean(vessel.alki1RouteStatus || vessel.syncedAsdpSummary);
  const pulseColor = vessel.alki1RouteStatus ? '#818CF8' : palette.fill;

  return (
    <div className="flex flex-col items-center select-none pointer-events-auto group translate-y-1/2">
      <div className="relative flex items-center justify-center">
        {focusHighlighted ? (
          <>
            <span
              aria-hidden="true"
              className="focus-target-ring pointer-events-none absolute top-1/2 left-1/2 w-10 h-10 rounded-full border-2 border-yellow-300 bg-amber-400/25"
            />
            <span
              aria-hidden="true"
              className="focus-target-ring-delay pointer-events-none absolute top-1/2 left-1/2 w-10 h-10 rounded-full border-2 border-sky-400"
            />
          </>
        ) : (
          hasNotif && (
            <>
              <span
                aria-hidden="true"
                className="posko-compact-pulse pointer-events-none absolute top-1/2 left-1/2 w-8 h-8 rounded-full border-2"
                style={{
                  borderColor: pulseColor,
                  backgroundColor: `${pulseColor}2e`,
                }}
              />
              <span
                aria-hidden="true"
                className="posko-compact-pulse-delay pointer-events-none absolute top-1/2 left-1/2 w-8 h-8 rounded-full border"
                style={{borderColor: pulseColor}}
              />
            </>
          )
        )}
        {isMoving && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-start justify-center z-[6]"
            style={{transform: `rotate(${Math.round(vessel.headingDeg)}deg)`}}
          >
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 flex flex-col items-center">
              <div
                className="w-0 h-0 border-l-[3px] border-r-[3px] border-b-[5px] border-l-transparent border-r-transparent"
                style={{borderBottomColor: palette.fill}}
              />
              <div
                className="w-[2px] h-2.5 rounded-full opacity-90"
                style={{backgroundColor: palette.fill}}
              />
            </div>
          </div>
        )}
        <div
          className={`relative z-10 rounded-full flex items-center justify-center shadow-sm border transition-transform group-hover:scale-120 ${
            focusHighlighted
              ? 'w-7.5 h-7.5 ring-4 ring-yellow-300/65 scale-110 border-yellow-300'
              : selected
                ? 'w-7.5 h-7.5 ring-4 ring-teal-400/40 scale-110'
                : 'w-6.5 h-6.5'
          } ${palette.badgeTw}`}
        >
          <svg
            width={16}
            height={16}
            viewBox="0 0 24 24"
            fill="none"
            style={{transform: `rotate(${Math.round(vessel.headingDeg)}deg)`}}
            className="transition-transform duration-300"
          >
            <path
              d="M12 2L17.5 8.5V19.5C17.5 20.6 16.6 21.5 15.5 21.5H8.5C7.4 21.5 6.5 20.6 6.5 19.5V8.5L12 2Z"
              fill={palette.fill}
              stroke="#FFFFFF"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <rect x="9" y="13" width="6" height="4" rx="1" fill="#FFFFFF" fillOpacity="0.88" />
            <path d="M12 5V11" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </div>
      </div>
    </div>
  );
};

/** Detail Popup Card for non-ASDP / general Banten waters vessels (Cargo, Tanker, Tugboat, Pax) */
export const BantenVesselPopupCard: React.FC<{
  vessel: BantenMaritimeVessel;
  onOpenScheduleModal?: () => void;
  marineWave?: MarineWaveObservation | null;
}> = ({vessel, onOpenScheduleModal, marineWave}) => {
  return (
    <div className="min-w-[240px] max-w-[290px] text-slate-800 space-y-2">
      <div>
        <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500">
          <span className="text-teal-800 font-extrabold">{vessel.categoryLabel}</span>
          <span aria-hidden="true">·</span>
          <span className={vessel.source === 'live_ais' ? 'text-emerald-700 font-extrabold' : 'text-slate-600'}>
            {vessel.source === 'live_ais' ? 'LIVE AIS' : 'Simulasi Perairan'}
          </span>
        </div>
        <h4 className="text-sm font-extrabold text-slate-900 mt-0.5 flex items-center gap-1.5">
          <Ship className="w-4 h-4 text-teal-700 shrink-0" />
          <span>{vessel.vesselName}</span>
        </h4>
        <div className="text-[10.5px] font-mono tabular-nums text-slate-500">
          MMSI: {vessel.mmsi}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-1 text-center bg-slate-50 border border-slate-200 rounded-xl p-1.5 text-[10px]">
        <div>
          <div className="text-slate-500">Kecepatan</div>
          <div className="font-extrabold text-slate-900 font-mono tabular-nums">
            {vessel.speedKnots.toFixed(1)} kt
          </div>
        </div>
        <div>
          <div className="text-slate-500">Haluan</div>
          <div className="font-extrabold text-teal-800 font-mono tabular-nums">
            {Math.round(vessel.headingDeg)}°
          </div>
        </div>
        <div>
          <div className="text-slate-500">Status</div>
          <div className="font-bold text-slate-800 truncate">{vessel.navStatusLabel}</div>
        </div>
      </div>

      <div className="text-[11px] bg-slate-50 border border-slate-200 rounded-xl p-2 space-y-1">
        {vessel.alki1StatusLabel && (
          <div className="flex items-center justify-between gap-2 pb-1 border-b border-slate-200/80">
            <span className="text-slate-500">Status Rute</span>
            <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-900 border border-indigo-300 font-extrabold text-[10px]">
              {vessel.alki1StatusLabel}
            </span>
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500">Wilayah Laut</span>
          <span className="font-bold text-slate-900 text-right">{vessel.corridorName}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500">Tujuan / Pelabuhan</span>
          <span className="font-semibold text-slate-800 text-right">{vessel.destination}</span>
        </div>
        {vessel.syncedAsdpSummary && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500">Sinkronisasi</span>
            <span className="font-semibold text-teal-800 text-right">{vessel.syncedAsdpSummary}</span>
          </div>
        )}
      </div>

      {marineWave && (
        <div className="rounded-xl border border-sky-200 bg-sky-50/75 px-2 py-1 text-[10px] flex items-center justify-between gap-2 text-slate-800">
          <span className="font-semibold">Gelombang {marineWave.shortName}</span>
          <span className="font-mono font-bold tabular-nums">
            {marineWave.waveHeightMeters.toFixed(2)} m
          </span>
        </div>
      )}

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => playShipHornSfx({force: true})}
          className="py-1.5 px-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
          title="Putar suara klakson kapal laut"
        >
          <Volume2 className="w-3.5 h-3.5" />
          Klakson
        </button>
        {onOpenScheduleModal && (
          <button
            type="button"
            onClick={onOpenScheduleModal}
            className="flex-1 py-1.5 px-2.5 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Clock className="w-3.5 h-3.5" />
            Jadwal &amp; AIS Banten
          </button>
        )}
      </div>
    </div>
  );
};

/** Safe DOM builder for Leaflet directional TSS lane arrow */
export function buildLeafletTssArrowElement(
  arrow: TssDirectionArrowPoint,
  compact = false
): HTMLElement {
  const isNorth = arrow.lane === 'NORTHBOUND';
  const color = isNorth ? '#059669' : '#0284C7';
  const root = document.createElement('div');
  root.className = 'flex items-center justify-center pointer-events-auto cursor-pointer select-none';
  root.style.transform = 'translate(-50%, -50%)';

  if (compact) {
    const dot = document.createElement('div');
    dot.style.width = '7px';
    dot.style.height = '7px';
    dot.style.borderRadius = '9999px';
    dot.style.backgroundColor = color;
    dot.style.border = '1.5px solid #FFFFFF';
    dot.style.boxShadow = '0 1px 2px rgba(15,23,42,0.25)';
    root.appendChild(dot);
    return root;
  }

  const circle = document.createElement('div');
  circle.style.width = '22px';
  circle.style.height = '22px';
  circle.style.borderRadius = '9999px';
  circle.style.backgroundColor = 'rgba(255,255,255,0.88)';
  circle.style.border = `1.5px solid ${color}`;
  circle.style.boxShadow = '0 1px 4px rgba(15,23,42,0.28)';
  circle.style.display = 'flex';
  circle.style.alignItems = 'center';
  circle.style.justifyContent = 'center';

  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('width', '13');
  svg.setAttribute('height', '13');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.style.transform = `rotate(${Math.round(arrow.bearingDeg)}deg)`;

  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', 'M12 3L19 14H14.5V21H9.5V14H5L12 3Z');
  path.setAttribute('fill', color);
  svg.appendChild(path);

  circle.appendChild(svg);
  root.appendChild(circle);
  return root;
}

/** React Badge for Google Maps AdvancedMarker of TSS directional arrow */
export const TssArrowMarkerBadge: React.FC<{
  arrow: TssDirectionArrowPoint;
  compact?: boolean;
}> = ({arrow, compact = false}) => {
  const isNorth = arrow.lane === 'NORTHBOUND';
  const color = isNorth ? '#059669' : '#0284C7';
  if (compact) {
    return (
      <div
        className="w-[7px] h-[7px] rounded-full border-[1.5px] border-white shadow-xs cursor-pointer select-none pointer-events-auto"
        style={{backgroundColor: color}}
        title={arrow.label}
      />
    );
  }
  return (
    <div
      className="w-[22px] h-[22px] rounded-full bg-white/90 flex items-center justify-center shadow-sm cursor-pointer select-none pointer-events-auto"
      style={{border: `1.5px solid ${color}`}}
      title={arrow.label}
    >
      <svg
        width={13}
        height={13}
        viewBox="0 0 24 24"
        fill="none"
        style={{transform: `rotate(${Math.round(arrow.bearingDeg)}deg)`}}
      >
        <path d="M12 3L19 14H14.5V21H9.5V14H5L12 3Z" fill={color} />
      </svg>
    </div>
  );
};

/** Safe DOM builder for Leaflet Precautionary Crossing Area badge */
export function buildLeafletCrossingWarningElement(
  selected: boolean,
  compact = false
): HTMLElement {
  const isCompactMode = compact && !selected;
  const root = document.createElement('div');
  root.className = 'flex items-center justify-center pointer-events-auto cursor-pointer select-none';
  root.style.transform = 'translate(-50%, -50%)';

  if (isCompactMode) {
    const dot = document.createElement('div');
    dot.style.width = '8px';
    dot.style.height = '8px';
    dot.style.borderRadius = '9999px';
    dot.style.backgroundColor = '#D97706';
    dot.style.border = '1.5px solid #FEF3C7';
    dot.style.boxShadow = '0 1px 3px rgba(15,23,42,0.28)';
    root.appendChild(dot);
    return root;
  }

  const pill = document.createElement('div');
  pill.style.backgroundColor = 'rgba(180, 83, 9, 0.88)';
  pill.style.color = '#FEF3C7';
  pill.style.border = selected ? '2px solid #FDE047' : '1.5px solid rgba(253, 224, 71, 0.85)';
  pill.style.boxShadow = selected
    ? '0 0 0 4px rgba(245,158,11,0.35), 0 3px 8px rgba(0,0,0,0.28)'
    : '0 2px 6px rgba(15,23,42,0.26)';
  pill.style.borderRadius = '8px';
  pill.style.padding = '2px 7px';
  pill.style.fontSize = '9.5px';
  pill.style.fontWeight = '800';
  pill.style.whiteSpace = 'nowrap';
  pill.textContent = '⚠ Crossing ALKI 1 × ASDP';

  root.appendChild(pill);
  return root;
}

/** React Badge for Google Maps AdvancedMarker of Sunda Strait Crossing Area */
export const CrossingWarningMarkerBadge: React.FC<{
  selected?: boolean;
  compact?: boolean;
}> = ({selected = false, compact = false}) => {
  const isCompactMode = compact && !selected;
  return isCompactMode ? (
    <div
      className="w-2 h-2 rounded-full bg-amber-600 border-[1.5px] border-amber-100 shadow-xs cursor-pointer select-none pointer-events-auto hover:scale-150 transition-transform"
      title="Zona Kewaspadaan Persilangan ALKI 1 × ASDP Merak–Bakauheni"
    />
  ) : (
    <div
      className={`px-2 py-0.5 rounded-lg bg-amber-700/90 text-amber-100 text-[9.5px] font-extrabold whitespace-nowrap shadow-md border cursor-pointer select-none pointer-events-auto ${
        selected ? 'border-yellow-300 ring-4 ring-amber-400/35' : 'border-yellow-300/80'
      }`}
    >
      ⚠ Crossing ALKI 1 × ASDP
    </div>
  );
};

/** Interactive Popup Card for ALKI 1 Corridor, TSS Selat Sunda, & ASDP Crossing Zone */
export const AlkiTssPopupCard: React.FC<{
  kind: MaritimeCorridorFeatureKind;
  alkiVesselCount?: number;
  onOpenScheduleModal?: () => void;
}> = ({kind, alkiVesselCount = 0, onOpenScheduleModal}) => {
  const detail = getAlkiTssRegulatoryDetail(kind);
  const badgeTone =
    kind === 'crossing_zone'
      ? 'bg-amber-100 text-amber-900 border-amber-300'
      : kind === 'tss_sunda'
        ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
        : 'bg-indigo-100 text-indigo-900 border-indigo-300';

  return (
    <div className="min-w-[255px] max-w-[320px] text-slate-800 space-y-2">
      <div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold border ${badgeTone}`}>
            {kind === 'crossing_zone'
              ? 'ZONA WASPADA NAVIGASI'
              : kind === 'tss_sunda'
                ? 'TSS SELAT SUNDA'
                : 'PP NO. 37 TAHUN 2002'}
          </span>
          {alkiVesselCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-sky-100 text-sky-900 border border-sky-200 font-mono tabular-nums">
              {alkiVesselCount} kapal lintas ALKI 1
            </span>
          )}
        </div>
        <h4 className="text-sm font-extrabold text-slate-900 mt-1 leading-snug">
          {detail.title}
        </h4>
        <p className="text-[11px] font-semibold text-slate-600 leading-snug mt-0.5">
          {detail.subtitle}
        </p>
      </div>

      <div className="text-[11px] bg-slate-50 border border-slate-200 rounded-xl p-2 space-y-1">
        <div>
          <span className="text-slate-500 font-semibold">Dasar Regulasi: </span>
          <span className="font-bold text-slate-900">{detail.regulation}</span>
        </div>
        <div>
          <span className="text-slate-500 font-semibold">Batasan Koridor: </span>
          <span className="font-semibold text-indigo-900">{detail.maxWidthRule}</span>
        </div>
      </div>

      <ul className="space-y-1 text-[10.5px] text-slate-700 list-disc pl-4 leading-snug">
        {detail.navigationRules.map((rule, idx) => (
          <li key={idx}>{rule}</li>
        ))}
      </ul>

      <div className="rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[10.5px] font-semibold text-amber-950 leading-snug">
        {detail.crossingWarning}
      </div>

      {onOpenScheduleModal && (
        <button
          type="button"
          onClick={onOpenScheduleModal}
          className="w-full py-1.5 px-2.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
        >
          <Compass className="w-3.5 h-3.5" />
          <span>Lihat Lalu Lintas Kapal &amp; ASDP</span>
        </button>
      )}
    </div>
  );
};

/** Detail Popup / InfoWindow Card when clicking an ASDP ferry on the map */
export const AsdpVesselPopupCard: React.FC<{
  vessel: ActiveAsdpVessel;
  onOpenScheduleModal?: () => void;
  marineWave?: MarineWaveObservation | null;
  landWeather?: LandWeatherObservation | null;
}> = ({vessel, onOpenScheduleModal, marineWave, landWeather}) => {
  const isEks = vessel.serviceType === 'EKSEKUTIF';
  const statusBadgeClass =
    vessel.status === 'BERLAYAR'
      ? 'bg-sky-100 text-sky-900 border-sky-300'
      : vessel.status === 'SANDAR_MUAT'
        ? 'bg-amber-100 text-amber-900 border-amber-300'
        : 'bg-emerald-100 text-emerald-900 border-emerald-300';

  return (
    <div className="min-w-[235px] max-w-[285px] text-slate-800 space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold ${
                isEks
                  ? 'bg-indigo-700 text-amber-200'
                  : 'bg-sky-700 text-white'
              }`}
            >
              {isEks ? 'EKSEKUTIF D6' : `REGULER D${vessel.dermagaNumber}`}
            </span>
            <span
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold border ${statusBadgeClass}`}
            >
              {vessel.statusLabel}
            </span>
          </div>
          <h4 className="text-sm font-extrabold text-slate-900 mt-1 flex items-center gap-1.5">
            <Ship className="w-4 h-4 text-sky-700 shrink-0" />
            <span>{vessel.vesselName}</span>
          </h4>
        </div>
      </div>

      <div className="text-[11px] bg-slate-50 border border-slate-200 rounded-xl p-2 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500">Lintasan</span>
          <span className="font-bold text-slate-900">{vessel.directionLabel}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500">Dermaga Merak</span>
          <span className="font-semibold text-slate-800">{vessel.dermagaLabel}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500">Kecepatan / Haluan</span>
          <span className="font-mono font-bold tabular-nums text-slate-800">
            {vessel.speedKnots.toFixed(1)} kt · {Math.round(vessel.bearingDeg)}°
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500">Sumber Data</span>
          <span
            className={`font-bold ${
              vessel.aisSynced ? 'text-emerald-700' : 'text-slate-700'
            }`}
          >
            {vessel.aisSynced
              ? `LIVE AIS${vessel.mmsi ? ` · MMSI ${vessel.mmsi}` : ''}`
              : 'Simulasi Jadwal ASDP'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-1 text-center bg-sky-50/70 border border-sky-100 rounded-xl p-1.5 text-[10px]">
        <div>
          <div className="text-slate-500">Sandar</div>
          <div className="font-extrabold text-slate-900">{vessel.dockingTime}</div>
        </div>
        <div>
          <div className="text-slate-500">ETD</div>
          <div className="font-extrabold text-sky-800">{vessel.departureTime}</div>
        </div>
        <div>
          <div className="text-slate-500">ETA</div>
          <div className="font-extrabold text-emerald-800">{vessel.arrivalTime}</div>
        </div>
      </div>

      {vessel.status === 'BERLAYAR' && (
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] font-semibold">
            <span className="text-sky-800">Kecepatan ~{vessel.speedKnots} knot</span>
            <span className="text-slate-700">{vessel.etaText}</span>
          </div>
          <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full ${isEks ? 'bg-indigo-600' : 'bg-sky-600'}`}
              style={{width: `${Math.max(4, Math.min(100, vessel.progressPercent))}%`}}
            />
          </div>
          <div className="text-[10px] text-slate-500 text-right">
            Progres penyeberangan {vessel.progressPercent}%
          </div>
        </div>
      )}

      {(marineWave || landWeather) && (
        <div
          className={`rounded-xl border px-2 py-1.5 text-[10px] space-y-0.5 ${
            marineWave?.isHighWave || landWeather?.isHeavyRain
              ? 'bg-red-50 border-red-200 text-red-900'
              : 'bg-sky-50/75 border-sky-200/80 text-slate-800'
          }`}
        >
          {marineWave && (
            <div className="flex items-center justify-between gap-2 font-bold">
              <span>Gelombang {marineWave.shortName}</span>
              <span className="font-mono tabular-nums">
                {marineWave.waveHeightMeters.toFixed(2)} m
                {marineWave.isHighWave ? ' (>1,5m!)' : ''}
              </span>
            </div>
          )}
          {landWeather && (
            <div className="flex items-center justify-between gap-2 text-slate-600">
              <span>
                {landWeather.shortName}: {landWeather.conditionLabel}
              </span>
              <span className="font-mono tabular-nums font-semibold">
                {Math.round(landWeather.temperatureC)}°C · {Math.round(landWeather.windSpeedKmh)} km/j
              </span>
            </div>
          )}
        </div>
      )}

      {vessel.isOverridden && (
        <div className="text-[10px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1">
          Jadwal disesuaikan manual oleh Admin
        </div>
      )}

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => playShipHornSfx({force: true})}
          className="py-1.5 px-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer shrink-0"
          title="Putar suara klakson kapal laut"
        >
          <Volume2 className="w-3.5 h-3.5" />
          Klakson
        </button>
        {onOpenScheduleModal && (
          <button
            type="button"
            onClick={onOpenScheduleModal}
            className="flex-1 py-1.5 px-2.5 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Clock className="w-3.5 h-3.5" />
            Buka Jadwal ASDP
          </button>
        )}
      </div>
    </div>
  );
};

function createPortAnchorSvg(size: number, strokeColor: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', strokeColor);
  svg.setAttribute('stroke-width', '2.1');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');

  const circle = document.createElementNS(SVG_NS, 'circle');
  circle.setAttribute('cx', '12');
  circle.setAttribute('cy', '5');
  circle.setAttribute('r', '2.5');
  svg.appendChild(circle);

  const shaft = document.createElementNS(SVG_NS, 'line');
  shaft.setAttribute('x1', '12');
  shaft.setAttribute('y1', '21');
  shaft.setAttribute('x2', '12');
  shaft.setAttribute('y2', '8');
  svg.appendChild(shaft);

  const bar = document.createElementNS(SVG_NS, 'line');
  bar.setAttribute('x1', '8');
  bar.setAttribute('y1', '11');
  bar.setAttribute('x2', '16');
  bar.setAttribute('y2', '11');
  svg.appendChild(bar);

  const arms = document.createElementNS(SVG_NS, 'path');
  arms.setAttribute('d', 'M5 14a7 7 0 0 0 14 0');
  svg.appendChild(arms);

  return svg;
}

function createTuksFactorySvg(size: number, strokeColor: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', strokeColor);
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');

  const body = document.createElementNS(SVG_NS, 'path');
  body.setAttribute('d', 'M3 21h18V9l-5 3V9l-5 3V4H4v17Z');
  body.setAttribute('fill', 'rgba(255,255,255,0.18)');
  svg.appendChild(body);

  const win = document.createElementNS(SVG_NS, 'path');
  win.setAttribute('d', 'M8 16h2M14 16h2');
  svg.appendChild(win);

  return svg;
}

function createPortFishSvg(size: number, strokeColor: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', strokeColor);
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');

  const body = document.createElementNS(SVG_NS, 'path');
  body.setAttribute('d', 'M6.5 12c.94-3.46 4.94-6 8.5-6 3.56 0 6.06 2.54 7 6-.94 3.47-3.44 6-7 6-3.56 0-7.56-2.53-8.5-6Z');
  body.setAttribute('fill', 'rgba(255,255,255,0.14)');
  svg.appendChild(body);

  const tail = document.createElementNS(SVG_NS, 'path');
  tail.setAttribute('d', 'M6.5 12 2 9v6l4.5-3Z');
  svg.appendChild(tail);

  const eye = document.createElementNS(SVG_NS, 'circle');
  eye.setAttribute('cx', '17');
  eye.setAttribute('cy', '11');
  eye.setAttribute('r', '1');
  eye.setAttribute('fill', strokeColor);
  svg.appendChild(eye);

  return svg;
}

function getBantenPortPalette(port: BantenPortMaster) {
  if (port.category === 'TUKS_BESAR') {
    return {
      isTuks: true,
      isFishery: false,
      isTpi: false,
      dotHex: '#D97706',
      pulseStroke: 'rgba(245,158,11,0.92)',
      pulseFill: 'rgba(245,158,11,0.22)',
      labelBg: 'rgba(120,53,15,0.9)',
      labelColor: '#FEF3C7',
      labelBorder: 'rgba(252,211,77,0.82)',
      badgeBg: 'rgba(180,83,9,0.92)',
      badgeBorder: 'rgba(253,230,138,0.92)',
      ringShadow: '0 0 0 4px rgba(245,158,11,0.34), 0 4px 10px rgba(0,0,0,0.28)',
      categoryBadgeText: 'TUKS & JETTY INDUSTRI',
    };
  }
  if (port.category === 'PELABUHAN_PERIKANAN') {
    return {
      isTuks: false,
      isFishery: true,
      isTpi: false,
      dotHex: '#0D9488',
      pulseStroke: 'rgba(20,184,166,0.92)',
      pulseFill: 'rgba(20,184,166,0.22)',
      labelBg: 'rgba(17,94,89,0.92)',
      labelColor: '#CCFBF1',
      labelBorder: 'rgba(94,234,212,0.85)',
      badgeBg: 'rgba(15,118,110,0.94)',
      badgeBorder: 'rgba(204,251,241,0.94)',
      ringShadow: '0 0 0 4px rgba(20,184,166,0.34), 0 4px 10px rgba(0,0,0,0.28)',
      categoryBadgeText: 'PELABUHAN PERIKANAN',
    };
  }
  if (port.category === 'TPI_PANGKALAN') {
    return {
      isTuks: false,
      isFishery: true,
      isTpi: true,
      dotHex: '#059669',
      pulseStroke: 'rgba(16,185,129,0.92)',
      pulseFill: 'rgba(16,185,129,0.2)',
      labelBg: 'rgba(6,78,59,0.92)',
      labelColor: '#D1FAE5',
      labelBorder: 'rgba(110,231,183,0.82)',
      badgeBg: 'rgba(4,120,87,0.92)',
      badgeBorder: 'rgba(209,250,229,0.92)',
      ringShadow: '0 0 0 4px rgba(16,185,129,0.32), 0 4px 10px rgba(0,0,0,0.28)',
      categoryBadgeText: 'TPI / PANGKALAN KECIL',
    };
  }
  return {
    isTuks: false,
    isFishery: false,
    isTpi: false,
    dotHex: '#0369A1',
    pulseStroke: 'rgba(16,185,129,0.94)',
    pulseFill: 'rgba(16,185,129,0.24)',
    labelBg: 'rgba(12,74,110,0.92)',
    labelColor: '#E0F2FE',
    labelBorder: 'rgba(125,211,252,0.85)',
    badgeBg: 'rgba(3,105,161,0.92)',
    badgeBorder: 'rgba(224,242,254,0.94)',
    ringShadow: '0 0 0 4px rgba(14,165,233,0.34), 0 4px 10px rgba(0,0,0,0.28)',
    categoryBadgeText: 'PELABUHAN UMUM / PENYEBERANGAN',
  };
}

/** Safe DOM builder for Leaflet DivIcon of Pelabuhan Umum, Perikanan, TUKS & Jetty, and TPI */
export function buildLeafletBantenPortElement(
  port: BantenPortMaster,
  activeVesselsCount: number,
  isSelected: boolean,
  compact = false,
  dockedCount = 0
): HTMLElement {
  const palette = getBantenPortPalette(port);
  const {isTuks, isFishery, isTpi} = palette;
  const isCompactMode = compact && !isSelected;
  const hasDocked = dockedCount > 0;

  const root = document.createElement('div');
  root.className = 'relative w-0 h-0 select-none pointer-events-auto group cursor-pointer';

  if (isCompactMode) {
    if (hasDocked && !isTpi) {
      const ring = document.createElement('span');
      ring.className = 'port-docked-pulse-ring pointer-events-none absolute left-0 top-0 w-4 h-4 rounded-full border-2';
      ring.style.borderColor = palette.pulseStroke;
      ring.style.backgroundColor = palette.pulseFill;
      root.appendChild(ring);
    }

    const dot = document.createElement('div');
    dot.className = `absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 ${
      isTpi ? 'w-[8px] h-[8px]' : 'w-[10px] h-[10px]'
    } rounded-full border-[1.5px] border-white shadow-xs transition-transform duration-150 group-hover:scale-150`;
    dot.style.backgroundColor = hasDocked && !isTuks ? '#059669' : palette.dotHex;
    root.appendChild(dot);
    return root;
  }

  const sizePx = isSelected ? 32 : isTpi ? 22 : 27;

  if (hasDocked && !isTpi) {
    const ring = document.createElement('span');
    ring.className = 'port-docked-pulse-ring pointer-events-none absolute left-0 top-0';
    ring.style.width = `${sizePx + 8}px`;
    ring.style.height = `${sizePx + 8}px`;
    ring.style.borderRadius = isTuks ? '10px' : '9999px';
    ring.style.border = `2px solid ${palette.pulseStroke}`;
    ring.style.backgroundColor = palette.pulseFill;
    root.appendChild(ring);
  }

  const label = document.createElement('div');
  label.style.position = 'absolute';
  label.style.left = '0';
  label.style.bottom = `${isSelected ? 21 : isTpi ? 15 : 18}px`;
  label.style.transform = 'translateX(-50%)';
  label.style.backgroundColor = palette.labelBg;
  label.style.color = palette.labelColor;
  label.style.border = `1px solid ${hasDocked ? 'rgba(52,211,153,0.9)' : palette.labelBorder}`;
  label.style.borderRadius = '7px';
  label.style.padding = isTpi ? '1px 5px' : '1px 6px';
  label.style.fontSize = isTpi ? '8.8px' : '9.5px';
  label.style.fontWeight = '800';
  label.style.lineHeight = '13px';
  label.style.whiteSpace = 'nowrap';
  label.style.boxShadow = '0 2px 6px rgba(15,23,42,0.28)';
  label.style.display = 'inline-flex';
  label.style.alignItems = 'center';
  label.style.gap = '4px';

  if (hasDocked) {
    const liveDot = document.createElement('span');
    liveDot.style.width = '6px';
    liveDot.style.height = '6px';
    liveDot.style.borderRadius = '9999px';
    liveDot.style.backgroundColor = '#34D399';
    liveDot.style.flexShrink = '0';
    label.appendChild(liveDot);
  }

  const labelText = document.createElement('span');
  labelText.textContent =
    dockedCount > 0
      ? `${port.shortLabel} (${dockedCount})`
      : activeVesselsCount > 0
        ? `${port.shortLabel} (${activeVesselsCount})`
        : port.shortLabel;
  label.appendChild(labelText);
  root.appendChild(label);

  const badgeWrap = document.createElement('div');
  badgeWrap.className = 'absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2';

  const badge = document.createElement('div');
  badge.className = 'transition-transform duration-150 group-hover:scale-115';
  badge.style.width = `${sizePx}px`;
  badge.style.height = `${sizePx}px`;
  badge.style.borderRadius = isTuks ? '7px' : '9999px';
  badge.style.backgroundColor = palette.badgeBg;
  badge.style.border = `${isSelected ? 2.5 : 1.8}px solid ${
    hasDocked ? 'rgba(167,243,208,0.95)' : palette.badgeBorder
  }`;
  badge.style.boxShadow = isSelected ? palette.ringShadow : '0 2px 6px rgba(15,23,42,0.28)';
  badge.style.display = 'flex';
  badge.style.alignItems = 'center';
  badge.style.justifyContent = 'center';
  badge.style.position = 'relative';

  const iconSize = isTpi ? 12 : 15;
  badge.appendChild(
    isTuks
      ? createTuksFactorySvg(iconSize, '#FEF3C7')
      : isFishery
        ? createPortFishSvg(iconSize, '#FFFFFF')
        : createPortAnchorSvg(iconSize, '#FFFFFF')
  );

  if (activeVesselsCount > 0 || hasDocked) {
    const dot = document.createElement('span');
    dot.style.position = 'absolute';
    dot.style.top = '-3px';
    dot.style.right = '-3px';
    dot.style.width = '9px';
    dot.style.height = '9px';
    dot.style.borderRadius = '9999px';
    dot.style.backgroundColor = hasDocked ? '#10B981' : '#38BDF8';
    dot.style.border = '1.5px solid #FFFFFF';
    badge.appendChild(dot);
  }

  badgeWrap.appendChild(badge);
  root.appendChild(badgeWrap);
  return root;
}

/** React Badge for Google Maps AdvancedMarker of Pelabuhan Umum, Perikanan, TUKS & Jetty, and TPI */
export const BantenPortMarkerBadge: React.FC<{
  port: BantenPortMaster;
  activeVesselsCount?: number;
  dockedCount?: number;
  selected?: boolean;
  compact?: boolean;
}> = ({port, activeVesselsCount = 0, dockedCount = 0, selected = false, compact = false}) => {
  const palette = getBantenPortPalette(port);
  const {isTuks, isFishery, isTpi} = palette;
  const isCompactMode = compact && !selected;
  const hasDocked = dockedCount > 0;

  if (isCompactMode) {
    return (
      <div
        className="relative flex items-center justify-center w-2.5 h-2.5 translate-y-1/2 select-none pointer-events-auto group cursor-pointer"
        title={`${port.name} (${port.categoryLabel})${hasDocked ? ` · ${dockedCount} kapal sandar` : ''}`}
      >
        {hasDocked && !isTpi && (
          <span
            aria-hidden="true"
            className="port-docked-pulse-ring pointer-events-none absolute top-1/2 left-1/2 w-4 h-4 rounded-full border-2"
            style={{borderColor: palette.pulseStroke, backgroundColor: palette.pulseFill}}
          />
        )}
        <div
          className={`relative rounded-full border-[1.5px] border-white shadow-xs transition-transform group-hover:scale-150 ${
            isTpi ? 'w-2 h-2' : 'w-2.5 h-2.5'
          } ${
            isTuks
              ? 'bg-amber-600'
              : isTpi
                ? 'bg-emerald-600'
                : isFishery
                  ? 'bg-teal-600'
                  : hasDocked
                    ? 'bg-emerald-600'
                    : 'bg-sky-700'
          }`}
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex items-center justify-center translate-y-1/2 select-none pointer-events-auto group cursor-pointer ${
        selected ? 'w-8 h-8' : isTpi ? 'w-[22px] h-[22px]' : 'w-[27px] h-[27px]'
      }`}
      title={`${port.name} (${port.categoryLabel})${hasDocked ? ` · ${dockedCount} kapal sandar` : ''}`}
    >
      {hasDocked && !isTpi && (
        <span
          aria-hidden="true"
          className={`port-docked-pulse-ring pointer-events-none absolute top-1/2 left-1/2 border-2 ${
            isTuks ? 'rounded-[10px]' : 'rounded-full'
          } ${selected ? 'w-10 h-10' : isTpi ? 'w-[30px] h-[30px]' : 'w-[35px] h-[35px]'}`}
          style={{borderColor: palette.pulseStroke, backgroundColor: palette.pulseFill}}
        />
      )}

      <div
        className={`absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 px-1.5 py-0.5 rounded-[7px] font-extrabold leading-[13px] whitespace-nowrap shadow-sm border tabular-nums inline-flex items-center gap-1 ${
          isTpi ? 'text-[8.8px]' : 'text-[9.5px]'
        } ${
          isTuks
            ? 'bg-amber-950/90 text-amber-100'
            : isTpi
              ? 'bg-emerald-950/92 text-emerald-50'
              : isFishery
                ? 'bg-teal-950/92 text-teal-50'
                : 'bg-sky-950/92 text-sky-50'
        } ${
          hasDocked
            ? 'border-emerald-400/90'
            : isTuks
              ? 'border-amber-300/80'
              : isTpi
                ? 'border-emerald-300/80'
                : isFishery
                  ? 'border-teal-300/85'
                  : 'border-sky-300/85'
        }`}
      >
        {hasDocked && (
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" aria-hidden="true" />
        )}
        <span>
          {port.shortLabel}
          {dockedCount > 0
            ? ` (${dockedCount})`
            : activeVesselsCount > 0
              ? ` (${activeVesselsCount})`
              : ''}
        </span>
      </div>

      <div
        className={`relative flex items-center justify-center shadow-sm border-2 transition-transform group-hover:scale-115 ${
          isTuks ? 'rounded-[7px]' : 'rounded-full'
        } ${
          selected
            ? isTuks
              ? 'w-8 h-8 ring-4 ring-amber-400/40 scale-110'
              : isTpi
                ? 'w-8 h-8 ring-4 ring-emerald-400/40 scale-110'
                : isFishery
                  ? 'w-8 h-8 ring-4 ring-teal-400/40 scale-110'
                  : 'w-8 h-8 ring-4 ring-sky-400/40 scale-110'
            : isTpi
              ? 'w-[22px] h-[22px]'
              : 'w-[27px] h-[27px]'
        } ${
          isTuks
            ? 'bg-amber-700/92 text-amber-100'
            : isTpi
              ? 'bg-emerald-700/92 text-white'
              : isFishery
                ? 'bg-teal-700/94 text-white'
                : 'bg-sky-700/92 text-white'
        } ${
          hasDocked
            ? 'border-emerald-200/95'
            : isTuks
              ? 'border-amber-200/92'
              : isTpi
                ? 'border-emerald-100/92'
                : isFishery
                  ? 'border-teal-100/94'
                  : 'border-sky-100/94'
        }`}
      >
        {isTuks ? (
          <Factory className={isTpi ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
        ) : isFishery ? (
          <Fish className={isTpi ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
        ) : (
          <Anchor className="w-3.5 h-3.5" />
        )}
        {(activeVesselsCount > 0 || hasDocked) && (
          <span
            className={`absolute -top-0.5 -right-0.5 rounded-full border border-white w-2.5 h-2.5 ${
              hasDocked ? 'bg-emerald-500' : 'bg-sky-400'
            }`}
            aria-hidden="true"
          />
        )}
      </div>
    </div>
  );
};

/** Interactive Popup Card for Pelabuhan Umum, Perikanan, TUKS & Jetty, and TPI in Banten */
export const BantenPortPopupCard: React.FC<{
  port: BantenPortMaster;
  snapshot: AsdpPredictionSnapshot | null;
  marineWave?: MarineWaveObservation | null;
  onFocusVessel?: (match: PortMatchedVessel) => void;
  onOpenScheduleModal?: () => void;
}> = ({port, snapshot, marineWave, onFocusVessel, onOpenScheduleModal}) => {
  const isTuks = port.category === 'TUKS_BESAR';
  const isFishery = port.category === 'PELABUHAN_PERIKANAN';
  const isTpi = port.category === 'TPI_PANGKALAN';
  const palette = getBantenPortPalette(port);
  const sync = useMemo(() => matchVesselsForBantenPort(port, snapshot), [port, snapshot]);

  return (
    <div className="min-w-[260px] max-w-[330px] text-slate-800 space-y-2">
      <div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <span
            className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold border ${
              isTuks
                ? 'bg-amber-100 text-amber-900 border-amber-300'
                : isTpi
                  ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                  : isFishery
                    ? 'bg-teal-100 text-teal-900 border-teal-300'
                    : 'bg-sky-100 text-sky-900 border-sky-300'
            }`}
          >
            {palette.categoryBadgeText}
          </span>
          <span className="text-[10px] font-semibold text-slate-500">{port.regionLabel}</span>
        </div>
        <h4 className="text-sm font-extrabold text-slate-900 mt-1 flex items-center gap-1.5 leading-snug">
          {isTuks ? (
            <Factory className="w-4 h-4 text-amber-700 shrink-0" />
          ) : isFishery || isTpi ? (
            <Fish className="w-4 h-4 text-teal-700 shrink-0" />
          ) : (
            <Anchor className="w-4 h-4 text-sky-700 shrink-0" />
          )}
          <span>{port.name}</span>
        </h4>
      </div>

      <div className="text-[11px] bg-slate-50 border border-slate-200 rounded-xl p-2 space-y-1">
        <div>
          <span className="text-slate-500 font-semibold">Pengelola: </span>
          <span className="font-bold text-slate-900">{port.operator}</span>
        </div>
        <div>
          <span className="text-slate-500 font-semibold">Komoditas Utama: </span>
          <span className="font-semibold text-slate-800">{port.mainCommodities}</span>
        </div>
        <div>
          <span className="text-slate-500 font-semibold">Kapal Sandar: </span>
          <span className="font-semibold text-slate-800">{port.vesselTypes.join(' · ')}</span>
        </div>
      </div>

      {/* Synced Docked / Approaching Vessels List */}
      <div className="rounded-xl border border-slate-200 bg-white p-2 space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-[10.5px]">
          <span className="font-extrabold text-slate-800">
            Kapal Sandar / Mendekati ({sync.matches.length})
          </span>
          <span
            className={`px-1.5 py-0.2 rounded font-bold text-[9.5px] ${
              snapshot?.aisMode === 'LIVE_AIS'
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            {snapshot?.aisMode === 'LIVE_AIS' ? 'LIVE AIS' : 'Simulasi / Jadwal'}
          </span>
        </div>

        {sync.matches.length === 0 ? (
          <div className="text-[10.5px] text-slate-500 italic py-1">
            Belum ada kapal terdeteksi sandar atau mendekati radius dermaga saat ini.
          </div>
        ) : (
          <div className="space-y-1 max-h-36 overflow-y-auto pr-0.5">
            {sync.matches.slice(0, 6).map((m) => (
              <div
                key={m.id}
                className={`rounded-lg border px-2 py-1 text-[10.5px] flex items-center justify-between gap-2 ${
                  m.berthState === 'SANDAR'
                    ? 'bg-amber-50/75 border-amber-200'
                    : 'bg-sky-50/70 border-sky-200'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-extrabold text-slate-900 truncate">{m.vesselName}</div>
                  <div className="text-[9.5px] text-slate-600 flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`font-bold ${
                        m.berthState === 'SANDAR' ? 'text-amber-800' : 'text-sky-800'
                      }`}
                    >
                      {m.berthStateLabel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {m.speedKnots.toFixed(1)} kt · {m.distanceKm} km
                    </span>
                  </div>
                </div>
                {onFocusVessel && (
                  <button
                    type="button"
                    onClick={() => onFocusVessel(m)}
                    className="px-1.5 py-0.5 rounded-md bg-slate-800 hover:bg-slate-900 text-white text-[9.5px] font-bold cursor-pointer shrink-0"
                  >
                    Lacak
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {marineWave && (
        <div
          className={`rounded-xl border px-2 py-1 text-[10px] flex items-center justify-between gap-2 ${
            marineWave.isHighWave
              ? 'bg-red-50 border-red-200 text-red-900 font-bold'
              : 'bg-sky-50/75 border-sky-200 text-slate-800'
          }`}
        >
          <span>Gelombang {marineWave.shortName}</span>
          <span className="font-mono font-bold tabular-nums">
            {marineWave.waveHeightMeters.toFixed(2)} m
          </span>
        </div>
      )}

      {onOpenScheduleModal && (
        <button
          type="button"
          onClick={onOpenScheduleModal}
          className={`w-full py-1.5 px-2.5 rounded-xl text-white text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
            isTuks ? 'bg-amber-700 hover:bg-amber-800' : 'bg-sky-700 hover:bg-sky-800'
          }`}
        >
          <Ship className="w-3.5 h-3.5" />
          <span>Buka Modul Pelabuhan &amp; AIS Banten</span>
        </button>
      )}
    </div>
  );
};

export interface SaveAsdpScheduleOverrideInput {
  tripId: string;
  vesselName: string;
  dermagaNumber: number;
  serviceType: AsdpServiceType;
  dockingTime: string;
  departureTime: string;
  arrivalTime: string;
}

export const AsdpScheduleModal: React.FC<{
  open: boolean;
  onClose: () => void;
  snapshot: AsdpPredictionSnapshot | null;
  scheduleOverrides?: AsdpScheduleOverrideMap;
  isAdmin?: boolean;
  syncLoading?: boolean;
  onRefreshSync?: () => void;
  vesselFilter?: VesselLayerFilter;
  onVesselFilterChange?: (filter: VesselLayerFilter) => void;
  tuksLayerEnabled?: boolean;
  onToggleTuksLayer?: () => void;
  tpiLayerEnabled?: boolean;
  onToggleTpiLayer?: () => void;
  onFocusVessel?: (vessel: ActiveAsdpVessel) => void;
  onFocusBantenVessel?: (vessel: BantenMaritimeVessel) => void;
  onFocusPort?: (port: BantenPortMaster) => void;
  onSaveOverride?: (input: SaveAsdpScheduleOverrideInput) => Promise<void>;
  onResetOverride?: (tripId: string, vesselName: string) => Promise<void>;
  isPublicReadOnly?: boolean;
}> = ({
  open,
  onClose,
  snapshot,
  scheduleOverrides,
  isAdmin = false,
  syncLoading = false,
  onRefreshSync,
  vesselFilter: controlledVesselFilter,
  onVesselFilterChange,
  tuksLayerEnabled = true,
  onToggleTuksLayer,
  tpiLayerEnabled = false,
  onToggleTpiLayer,
  onFocusVessel,
  onFocusBantenVessel,
  onFocusPort,
  onSaveOverride,
  onResetOverride,
  isPublicReadOnly = false,
}) => {
  const [tab, setTab] = useState<'active' | 'eksekutif' | 'reguler' | 'all'>('active');
  const [dirFilter, setDirFilter] = useState<'ALL' | AsdpDirection>('ALL');
  const [internalVesselFilter, setInternalVesselFilter] = useState<VesselLayerFilter>('ALL');
  const [modalView, setModalView] = useState<'VESSELS' | 'PORTS_TUKS'>('VESSELS');
  const [portSubFilter, setPortSubFilter] = useState<'ALL' | 'PRIMARY' | 'TUKS_JETTY' | 'TPI_KECIL'>('ALL');
  const [showAisSetupInfo, setShowAisSetupInfo] = useState(false);
  const [editingTripId, setEditingTripId] = useState<string | null>(null);
  const [draftVesselName, setDraftVesselName] = useState('');
  const [draftDermaga, setDraftDermaga] = useState(1);
  const [draftService, setDraftService] = useState<AsdpServiceType>('REGULER');
  const [draftDocking, setDraftDocking] = useState('');
  const [draftDeparture, setDraftDeparture] = useState('');
  const [draftArrival, setDraftArrival] = useState('');
  const [arrivalManuallyEdited, setArrivalManuallyEdited] = useState(false);
  const [savingTripId, setSavingTripId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const activeVesselFilter = controlledVesselFilter ?? internalVesselFilter;
  const setVesselFilter = (next: VesselLayerFilter) => {
    setModalView('VESSELS');
    if (onVesselFilterChange) {
      onVesselFilterChange(next);
    } else {
      setInternalVesselFilter(next);
    }
  };

  const resolvedTrips = useMemo(
    () => getResolvedAsdpTrips(scheduleOverrides),
    [scheduleOverrides]
  );

  const activeByTripId = useMemo(() => {
    const map = new Map<string, ActiveAsdpVessel>();
    for (const v of snapshot?.vessels || []) {
      map.set(v.tripId, v);
    }
    return map;
  }, [snapshot]);

  const filteredTrips = useMemo(() => {
    return resolvedTrips.filter((trip) => {
      if (dirFilter !== 'ALL' && trip.direction !== dirFilter) return false;
      if (tab === 'active') return activeByTripId.has(trip.id);
      if (tab === 'eksekutif') return trip.serviceType === 'EKSEKUTIF';
      if (tab === 'reguler') return trip.serviceType === 'REGULER';
      return true;
    });
  }, [resolvedTrips, tab, dirFilter, activeByTripId]);

  const nonAsdpVessels = snapshot?.nonAsdpVessels ?? [];
  const nextMerakTrain = useMemo(
    () =>
      snapshot ? getNextMerakIntermodalTrain(snapshot.wibSecondsOfDay) : null,
    [snapshot?.wibSecondsOfDay]
  );

  if (!open) return null;

  const startEditTrip = (trip: AsdpScheduleTrip) => {
    setEditingTripId(trip.id);
    setDraftVesselName(trip.vesselName);
    setDraftDermaga(trip.dermagaNumber);
    setDraftService(trip.serviceType);
    setDraftDocking(trip.dockingTime);
    setDraftDeparture(trip.departureTime);
    setDraftArrival(trip.arrivalTime);
    setArrivalManuallyEdited(false);
    setFormError(null);
  };

  const handleSaveEdit = async (trip: AsdpScheduleTrip) => {
    if (!onSaveOverride) return;
    const cleanName = draftVesselName.trim();
    if (cleanName.length < 3 || cleanName.length > 80) {
      setFormError('Nama kapal minimal 3 dan maksimal 80 karakter.');
      return;
    }
    if (
      !isValidHhMm24(draftDocking) ||
      !isValidHhMm24(draftDeparture) ||
      !isValidHhMm24(draftArrival)
    ) {
      setFormError('Format jam harus HH:MM (contoh 08:30 atau 14:45).');
      return;
    }
    setFormError(null);
    setSavingTripId(trip.id);
    try {
      await onSaveOverride({
        tripId: trip.id,
        vesselName: cleanName,
        dermagaNumber: draftDermaga,
        serviceType: draftService,
        dockingTime: draftDocking.trim(),
        departureTime: draftDeparture.trim(),
        arrivalTime: draftArrival.trim(),
      });
      setEditingTripId(null);
    } finally {
      setSavingTripId(null);
    }
  };

  const handleResetEdit = async (trip: AsdpScheduleTrip) => {
    if (!onResetOverride) return;
    setSavingTripId(trip.id);
    try {
      await onResetOverride(trip.id, trip.vesselName);
      if (editingTripId === trip.id) {
        setEditingTripId(null);
      }
    } finally {
      setSavingTripId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[1300] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Jadwal ASDP Merak-Bakauheni"
    >
      <div className="bg-white dark:bg-[#1E1E24] border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 bg-gradient-to-r from-sky-900 via-sky-800 to-indigo-900 text-white flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <Ship className="w-5 h-5 text-sky-300 shrink-0" />
              <h3 className="text-base sm:text-lg font-extrabold truncate">
                Pemantauan Kapal Laut Banten &amp; Jadwal ASDP
              </h3>
            </div>
            <p className="text-xs text-sky-100/90 mt-1">
              Selat Sunda (Merak D1–D7 ↔ Bakauheni) · Bojonegara · Cilegon · Anyer · Laut Jawa Banten
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0"
            aria-label="Tutup modal Jadwal ASDP"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Live AIS Status & Counters Strip */}
        <div className="px-4 sm:px-6 py-2.5 bg-sky-50 dark:bg-slate-900/60 border-b border-sky-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold inline-flex items-center gap-1.5 border whitespace-nowrap ${
                snapshot?.aisMode === 'LIVE_AIS'
                  ? 'bg-emerald-700 text-white border-emerald-500'
                  : 'bg-slate-800 text-slate-100 border-slate-600'
              }`}
            >
              <Radio className="w-3.5 h-3.5 shrink-0" />
              <span>
                {snapshot?.aisMode === 'LIVE_AIS'
                  ? 'LIVE AIS'
                  : isPublicReadOnly
                    ? 'JADWAL RESMI'
                    : 'SIMULASI JADWAL'}
              </span>
            </span>
            <div className="flex flex-wrap items-center gap-2 text-[11.5px] font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
              <span>Berlayar: {snapshot?.sailingCount ?? 0}</span>
              <span aria-hidden="true">·</span>
              <span>Sandar/Muat: {snapshot?.dockingCount ?? 0}</span>
              <span aria-hidden="true">·</span>
              <span>Tiba: {snapshot?.arrivedCount ?? 0}</span>
              <span aria-hidden="true">·</span>
              <span className="text-teal-700 dark:text-teal-300 font-bold">
                Kapal Umum Banten: {nonAsdpVessels.length}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-slate-600 dark:text-slate-300 font-semibold">
            {onRefreshSync && (
              <button
                type="button"
                disabled={syncLoading}
                onClick={onRefreshSync}
                title="Sinkronkan ulang data AIS & jadwal ASDP"
                className="px-2.5 py-1 rounded-lg bg-sky-700 hover:bg-sky-800 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncLoading ? 'animate-spin' : ''}`} />
                <span>Sinkronkan</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowAisSetupInfo((v) => !v)}
              className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Info className="w-3.5 h-3.5 text-sky-600" />
              <span>Info API AIS</span>
            </button>
            <button
              type="button"
              onClick={() => playShipHornSfx({force: true})}
              className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              title="Uji suara klakson kapal ASDP"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>Suara Kapal</span>
            </button>
            <span className="flex items-center gap-1 font-mono tabular-nums text-[11px]">
              <Timer className="w-3.5 h-3.5 text-sky-600" />
              <span>{snapshot?.wibTimeText ?? 'Waktu WIB'}</span>
            </span>
          </div>
          {nextMerakTrain && (
            <div className="w-full pt-1.5 mt-0.5 border-t border-sky-200/70 dark:border-slate-800 text-[11px] text-sky-900 dark:text-sky-200 flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong>Sinkron Antarmoda Merak:</strong> {nextMerakTrain.trainNumber} ({nextMerakTrain.actionLabel}) ·{' '}
                <span className="font-mono font-bold">{nextMerakTrain.timeHhMm} WIB</span>
              </span>
              <span className="text-[10.5px] font-semibold text-sky-700 dark:text-sky-300 tabular-nums">
                {nextMerakTrain.minutesAway <= 1 ? 'Segera di Stasiun Merak' : `±${nextMerakTrain.minutesAway} menit lagi`}
              </span>
            </div>
          )}
        </div>

        {/* Collapsible Open Waters AIS Guide */}
        {showAisSetupInfo && (
          <div className="px-4 sm:px-6 py-3 bg-slate-900 text-slate-100 border-b border-slate-700 text-[11.5px] space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-extrabold text-sky-300 flex items-center gap-1.5">
                <Compass className="w-4 h-4 shrink-0" />
                Integrasi Live AIS Perairan Banten via Open Waters AIS (openwaters.io)
              </span>
              <a
                href="https://openwaters.io/ais/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-sky-300 hover:text-sky-200 underline font-bold inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>Buka openwaters.io/ais</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <p className="text-slate-300 leading-relaxed">
              Aplikasi terhubung otomatis ke adapter <strong className="text-white">Open Waters AIS</strong> melalui proxy REST{' '}
              <code className="px-1.5 py-0.5 rounded bg-slate-800 text-sky-300 font-mono">
                /api/banten-ais
              </code>{' '}
              dan WebSocket{' '}
              <code className="px-1.5 py-0.5 rounded bg-slate-800 text-sky-300 font-mono">
                wss://ais.openwaters.io/v1/stream
              </code>{' '}
              untuk bounding box perairan Banten (<span className="font-mono tabular-nums">-6.95, 105.05 → -5.75, 106.45</span>). Untuk kuota lebih tinggi, tambahkan token opsional{' '}
              <code className="px-1.5 py-0.5 rounded bg-slate-800 text-emerald-300 font-mono">
                VITE_OPENWATERS_API_KEY
              </code>{' '}
              pada Secrets / environment variable.
            </p>
            {snapshot?.aisErrorNote && (
              <p className="text-amber-300 font-semibold">{snapshot.aisErrorNote}</p>
            )}
          </div>
        )}

        {/* Vessel Category Quick Filter & Sub-Controls */}
        <div className="px-4 sm:px-6 py-2.5 border-b border-slate-200 dark:border-slate-800 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              {(
                [
                  {id: 'ALL', label: `Semua Kapal Banten (${snapshot?.totalSeaVesselsCount ?? 0})`},
                  {id: 'ASDP_ONLY', label: `Feri ASDP (Merak–Bakauheni) (${snapshot?.vessels.length ?? 0})`},
                  {id: 'NON_ASDP_ONLY', label: `Kapal Umum / Kargo Perairan Banten (${nonAsdpVessels.length})`},
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setVesselFilter(opt.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    modalView === 'VESSELS' && activeVesselFilter === opt.id
                      ? 'bg-white dark:bg-slate-900 text-sky-800 dark:text-sky-300 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setModalView('PORTS_TUKS')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1 ${
                  modalView === 'PORTS_TUKS'
                    ? 'bg-white dark:bg-slate-900 text-amber-800 dark:text-amber-300 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Anchor className="w-3 h-3" />
                <span>Pelabuhan &amp; TUKS Banten ({BANTEN_MAJOR_PORTS.length})</span>
              </button>
            </div>
          </div>

          {modalView === 'VESSELS' && activeVesselFilter !== 'NON_ASDP_ONLY' && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    {id: 'active', label: `Aktif (${snapshot?.vessels.length ?? 0})`},
                    {id: 'eksekutif', label: 'Eksekutif D6 (±75 mnt)'},
                    {id: 'reguler', label: 'Reguler D1–5,7 (±2 jam)'},
                    {id: 'all', label: `Semua (${resolvedTrips.length})`},
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`px-3 py-1 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      tab === item.id
                        ? 'bg-sky-700 text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <select
                value={dirFilter}
                onChange={(e) => setDirFilter(e.target.value as 'ALL' | AsdpDirection)}
                aria-label="Filter arah penyeberangan"
                className="px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                <option value="ALL">Semua Arah Lintasan</option>
                <option value="MERAK_TO_BAKAUHENI">Merak → Bakauheni</option>
                <option value="BAKAUHENI_TO_MERAK">Bakauheni → Merak</option>
              </select>
            </div>
          )}
        </div>

        {/* Admin Hint */}
        {isAdmin && modalView === 'VESSELS' && activeVesselFilter !== 'NON_ASDP_ONLY' && (
          <div className="px-4 sm:px-6 py-2 bg-amber-50/90 dark:bg-amber-950/30 border-b border-amber-200 dark:border-amber-900/50 text-[11px] text-amber-900 dark:text-amber-200 flex items-center gap-2">
            <Edit3 className="w-3.5 h-3.5 shrink-0" />
            <span>
              Mode Admin aktif: klik <strong>Edit Jadwal</strong> pada baris kapal untuk memperbarui jam sandar, jam berangkat (ETD), atau estimasi tiba (ETA) secara manual ke database.
            </span>
          </div>
        )}

        {/* Schedule & Sea Traffic List */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-4">
          {modalView === 'PORTS_TUKS' ? (
            <div className="space-y-4">
              {/* Sub-filter & Sub-layer Map Toggles */}
              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-2xl bg-slate-100/90 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                <div className="flex flex-wrap items-center gap-1">
                  {(
                    [
                      {id: 'ALL', label: `Semua Simpul (${BANTEN_MAJOR_PORTS.length})`},
                      {id: 'PRIMARY', label: `Pelabuhan Utama (${BANTEN_PRIMARY_PORTS.length})`},
                      {id: 'TUKS_JETTY', label: `TUKS & Jetty (${BANTEN_TUKS_JETTY_PORTS.length})`},
                      {id: 'TPI_KECIL', label: `TPI Kecil (${BANTEN_TPI_PORTS.length})`},
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setPortSubFilter(item.id)}
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        portSubFilter === item.id
                          ? 'bg-sky-700 text-white shadow-2xs'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {(onToggleTuksLayer || onToggleTpiLayer) && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    {onToggleTuksLayer && (
                      <button
                        type="button"
                        onClick={onToggleTuksLayer}
                        className={`px-2.5 py-1 rounded-xl font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                          tuksLayerEnabled
                            ? 'bg-amber-600 text-white border-amber-500'
                            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        Peta TUKS &amp; Jetty: {tuksLayerEnabled ? 'ON' : 'OFF'}
                      </button>
                    )}
                    {onToggleTpiLayer && (
                      <button
                        type="button"
                        onClick={onToggleTpiLayer}
                        className={`px-2.5 py-1 rounded-xl font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                          tpiLayerEnabled
                            ? 'bg-emerald-600 text-white border-emerald-500'
                            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        Peta TPI Kecil: {tpiLayerEnabled ? 'ON' : 'OFF'}
                      </button>
                    )}
                  </div>
                )}
              </div>

              {(
                [
                  {
                    key: 'PRIMARY',
                    title: 'Pelabuhan Umum, Perikanan Utama & Dermaga Pulau Banten',
                    subtitle: 'Merak · BBJ & Pelindo Bojonegara · Ciwandan · Cigading · PPN/PPP · Anyer/Carita · P. Tunda & Panjang',
                    list: BANTEN_PRIMARY_PORTS,
                  },
                  {
                    key: 'TUKS_JETTY',
                    title: 'Sub-Layer TUKS & Jetty Industri Prioritas',
                    subtitle: 'Suralaya · PLTU Jawa 7 · Sulfindo · Jetty BKA/Diaz · Chandra Asri · Asahimas · Lotte · Pertamina Gerem · IKPP · Lontar · Cemindo',
                    list: BANTEN_TUKS_JETTY_PORTS,
                  },
                  {
                    key: 'TPI_KECIL',
                    title: 'Sub-Layer Opsional TPI / Pangkalan Kecil (Default Off di Zoom Jauh)',
                    subtitle: 'Tanjung Kait · Dadap · Lontar Serang · Pontang · Bojonegara · Panimbang · Sumur · Bayah · Sawarna',
                    list: BANTEN_TPI_PORTS,
                  },
                ] as const
              )
                .filter((section) => portSubFilter === 'ALL' || portSubFilter === section.key)
                .map((section) => {
                  const isTuksSection = section.key === 'TUKS_JETTY';
                  const isTpiSection = section.key === 'TPI_KECIL';
                  return (
                    <div key={section.key} className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-slate-200 dark:border-slate-800">
                        <h4 className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                          {isTuksSection ? (
                            <Factory className="w-4 h-4 text-amber-600" />
                          ) : isTpiSection ? (
                            <Fish className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <Anchor className="w-4 h-4 text-sky-600" />
                          )}
                          <span>
                            {section.title} ({section.list.length})
                          </span>
                        </h4>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {section.subtitle}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {section.list.map((port) => {
                          const sync = matchVesselsForBantenPort(port, snapshot);
                          const isFisheryCard = port.category === 'PELABUHAN_PERIKANAN';
                          return (
                            <div
                              key={port.id}
                              className={`rounded-2xl border p-3 space-y-2 ${
                                isTuksSection
                                  ? 'bg-amber-50/40 dark:bg-amber-950/15 border-amber-200/80 dark:border-amber-900/50'
                                  : isTpiSection
                                    ? 'bg-emerald-50/40 dark:bg-emerald-950/15 border-emerald-200/80 dark:border-emerald-900/50'
                                    : isFisheryCard
                                      ? 'bg-teal-50/45 dark:bg-teal-950/15 border-teal-200/80 dark:border-teal-900/50'
                                      : 'bg-sky-50/45 dark:bg-sky-950/15 border-sky-200/80 dark:border-sky-900/50'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap text-[10px] font-bold">
                                    <span
                                      className={`px-1.5 py-0.5 rounded font-extrabold ${
                                        isTuksSection
                                          ? 'bg-amber-700 text-amber-50'
                                          : isTpiSection
                                            ? 'bg-emerald-700 text-white'
                                            : isFisheryCard
                                              ? 'bg-teal-700 text-white'
                                              : 'bg-sky-700 text-white'
                                      }`}
                                    >
                                      {port.code}
                                    </span>
                                    <span className="text-slate-500 dark:text-slate-400">
                                      {port.regionLabel}
                                    </span>
                                  </div>
                                  <div className="text-sm font-extrabold text-slate-900 dark:text-white mt-1 leading-snug">
                                    {port.name}
                                  </div>
                                  <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                                    <strong className="text-slate-800 dark:text-slate-200">
                                      Pengelola:
                                    </strong>{' '}
                                    {port.operator}
                                  </div>
                                </div>
                                {onFocusPort && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onFocusPort(port);
                                      onClose();
                                    }}
                                    className={`px-2.5 py-1 rounded-xl text-white text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap ${
                                      isTuksSection
                                        ? 'bg-amber-700 hover:bg-amber-800'
                                        : isTpiSection
                                          ? 'bg-emerald-700 hover:bg-emerald-800'
                                          : isFisheryCard
                                            ? 'bg-teal-700 hover:bg-teal-800'
                                            : 'bg-sky-700 hover:bg-sky-800'
                                    }`}
                                  >
                                    <MapPin className="w-3 h-3" />
                                    <span>Peta</span>
                                  </button>
                                )}
                              </div>

                              <div className="text-[11px] text-slate-700 dark:text-slate-300 space-y-0.5">
                                <div>
                                  <span className="text-slate-500">Komoditas: </span>
                                  <span className="font-semibold">{port.mainCommodities}</span>
                                </div>
                                <div>
                                  <span className="text-slate-500">Jenis Kapal: </span>
                                  <span className="font-semibold">
                                    {port.vesselTypes.join(' · ')}
                                  </span>
                                </div>
                              </div>

                              <div className="pt-1 border-t border-slate-200/80 dark:border-slate-700/70 flex flex-wrap items-center justify-between gap-1.5 text-[10.5px]">
                                <span className="font-bold text-slate-700 dark:text-slate-200">
                                  Sandar: {sync.dockedCount} · Mendekati: {sync.approachingCount}
                                </span>
                                {sync.matches[0] && (
                                  <span className="text-emerald-700 dark:text-emerald-300 font-semibold truncate max-w-[200px]">
                                    {sync.matches[0].vesselName} ({sync.matches[0].berthStateLabel})
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
            </div>
          ) : (
            <>
          {activeVesselFilter !== 'NON_ASDP_ONLY' && (
            <div className="space-y-2.5">
              {filteredTrips.length === 0 ? (
                <div className="text-center py-8 text-sm text-slate-500">
                  Tidak ada kapal ASDP aktif pada filter ini saat ini. Pilih tab{' '}
                  <button
                    type="button"
                    onClick={() => setTab('all')}
                    className="underline font-bold text-sky-700 cursor-pointer"
                  >
                    Semua Jadwal 24 Jam
                  </button>{' '}
                  untuk melihat seluruh jadwal KMP.
                </div>
              ) : (
                filteredTrips.map((trip) => {
              const live = activeByTripId.get(trip.id);
              const isEks = trip.serviceType === 'EKSEKUTIF';
              const isEditing = editingTripId === trip.id;
              const isSaving = savingTripId === trip.id;

              return (
                <div
                  key={trip.id}
                  className={`rounded-2xl border p-3 transition-colors ${
                    live?.status === 'BERLAYAR'
                      ? 'bg-sky-50/60 dark:bg-sky-950/20 border-sky-200 dark:border-sky-800/60'
                      : live?.status === 'SANDAR_MUAT'
                        ? 'bg-amber-50/50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800/60'
                        : 'bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold ${
                          isEks
                            ? 'bg-indigo-700 text-amber-200'
                            : 'bg-sky-700 text-white'
                        }`}
                      >
                        {isEks ? 'EKSEKUTIF D6' : `REGULER D${trip.dermagaNumber}`}
                      </span>
                      <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {trip.vesselName}
                      </span>
                      <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        {trip.direction === 'MERAK_TO_BAKAUHENI'
                          ? 'Merak → Bakauheni'
                          : 'Bakauheni → Merak'}
                      </span>
                      {trip.isOverridden && (
                        <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                          Manual Admin
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {live && (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                            live.status === 'BERLAYAR'
                              ? 'bg-sky-600 text-white border-sky-700'
                              : live.status === 'SANDAR_MUAT'
                                ? 'bg-amber-100 text-amber-900 border-amber-300'
                                : 'bg-emerald-100 text-emerald-900 border-emerald-300'
                          }`}
                        >
                          {live.statusLabel}
                          {live.status === 'BERLAYAR' ? ` · ${live.progressPercent}%` : ''}
                        </span>
                      )}
                      {live && onFocusVessel && (
                        <button
                          type="button"
                          onClick={() => {
                            onFocusVessel(live);
                            onClose();
                          }}
                          className="px-2.5 py-1 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Navigation className="w-3 h-3" />
                          Lacak di Peta
                        </button>
                      )}
                      {isAdmin && onSaveOverride && !isEditing && (
                        <button
                          type="button"
                          onClick={() => startEditTrip(trip)}
                          className="px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                          Edit Jadwal
                        </button>
                      )}
                      {isAdmin && trip.isOverridden && onResetOverride && (
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => void handleResetEdit(trip)}
                          className="px-2 py-1 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          title="Kembalikan ke jadwal master default"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Reset
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Timetable Times */}
                  {!isEditing ? (
                    <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl px-2.5 py-1.5">
                        <span className="text-[10px] text-slate-500 block">
                          Sandar / Masuk Dermaga
                        </span>
                        <span className="font-extrabold text-slate-900 dark:text-slate-100">
                          {trip.dockingTime} WIB
                        </span>
                      </div>
                      <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl px-2.5 py-1.5">
                        <span className="text-[10px] text-slate-500 block">
                          Keberangkatan (ETD)
                        </span>
                        <span className="font-extrabold text-sky-700 dark:text-sky-300">
                          {trip.departureTime} WIB
                        </span>
                      </div>
                      <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl px-2.5 py-1.5">
                        <span className="text-[10px] text-slate-500 block">
                          Estimasi Tiba (ETA)
                        </span>
                        <span className="font-extrabold text-emerald-700 dark:text-emerald-300">
                          {trip.arrivalTime} WIB
                        </span>
                      </div>
                      <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl px-2.5 py-1.5">
                        <span className="text-[10px] text-slate-500 block">
                          Dermaga Merak
                        </span>
                        <span className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                          <Anchor className="w-3 h-3 text-sky-600" />
                          Dermaga {trip.dermagaNumber} ({isEks ? 'Eksekutif' : 'Reguler'})
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                        <label className="space-y-1">
                          <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300">
                            Nama Kapal (KMP)
                          </span>
                          <input
                            type="text"
                            value={draftVesselName}
                            maxLength={80}
                            onChange={(e) => setDraftVesselName(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-semibold"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300">
                            Dermaga Merak (1–7)
                          </span>
                          <select
                            value={draftDermaga}
                            onChange={(e) => {
                              const num = Number(e.target.value);
                              const nextSvc: AsdpServiceType =
                                num === 6 ? 'EKSEKUTIF' : 'REGULER';
                              setDraftDermaga(num);
                              setDraftService(nextSvc);
                              if (!arrivalManuallyEdited && isValidHhMm24(draftDeparture)) {
                                setDraftArrival(
                                  computeDefaultArrivalHhMm(draftDeparture, nextSvc)
                                );
                              }
                            }}
                            className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-semibold"
                          >
                            {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                              <option key={d} value={d}>
                                Dermaga {d} {d === 6 ? '(Eksekutif ±75 mnt)' : '(Reguler ±2 jam)'}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="space-y-1">
                          <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300">
                            Kelas Layanan
                          </span>
                          <select
                            value={draftService}
                            onChange={(e) => {
                              const svc = e.target.value as AsdpServiceType;
                              setDraftService(svc);
                              if (!arrivalManuallyEdited && isValidHhMm24(draftDeparture)) {
                                setDraftArrival(
                                  computeDefaultArrivalHhMm(draftDeparture, svc)
                                );
                              }
                            }}
                            className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-semibold"
                          >
                            <option value="REGULER">Reguler (±2 jam)</option>
                            <option value="EKSEKUTIF">Eksekutif Dermaga 6 (±75 menit)</option>
                          </select>
                        </label>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                        <label className="space-y-1">
                          <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300">
                            Jam Sandar (HH:MM)
                          </span>
                          <input
                            type="time"
                            value={draftDocking}
                            onChange={(e) => setDraftDocking(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-bold"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300">
                            Jam Berangkat / ETD (HH:MM)
                          </span>
                          <input
                            type="time"
                            value={draftDeparture}
                            onChange={(e) => {
                              const nextDep = e.target.value;
                              setDraftDeparture(nextDep);
                              if (!arrivalManuallyEdited && isValidHhMm24(nextDep)) {
                                setDraftArrival(
                                  computeDefaultArrivalHhMm(nextDep, draftService)
                                );
                              }
                            }}
                            className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-bold"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300">
                            Estimasi Tiba / ETA (HH:MM)
                          </span>
                          <input
                            type="time"
                            value={draftArrival}
                            onChange={(e) => {
                              setArrivalManuallyEdited(true);
                              setDraftArrival(e.target.value);
                            }}
                            className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-bold"
                          />
                        </label>
                      </div>

                      {formError && (
                        <div className="text-[11px] font-bold text-rose-600">{formError}</div>
                      )}

                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTripId(null);
                            setFormError(null);
                          }}
                          className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => void handleSaveEdit(trip)}
                          className="px-3.5 py-1.5 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <Save className="w-3.5 h-3.5" />
                          {isSaving ? 'Menyimpan...' : 'Simpan Jadwal'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
              )}
            </div>
          )}

          {activeVesselFilter !== 'ASDP_ONLY' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200 dark:border-slate-800">
                <h4 className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                  Kapal Umum / Kargo / Tanker Perairan Banten ({nonAsdpVessels.length})
                </h4>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Bojonegara · Cilegon · Anyer–Carita · Selat Sunda · Laut Jawa
                </span>
              </div>

              {nonAsdpVessels.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 text-center text-xs text-slate-500 dark:text-slate-400">
                  Menunggu laporan AIS kapal non-ASDP masuk dalam bounding box perairan Provinsi Banten.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {nonAsdpVessels.map((v) => (
                    <div
                      key={v.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3 flex flex-col justify-between gap-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
                            <span className="text-teal-700 dark:text-teal-300 font-extrabold">
                              {v.categoryLabel}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">MMSI {v.mmsi}</span>
                            {v.alki1StatusLabel && (
                              <span className="px-1.5 py-0.2 rounded bg-indigo-100 dark:bg-indigo-950/70 text-indigo-800 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-700 text-[9.5px] font-extrabold">
                                {v.alki1StatusLabel}
                              </span>
                            )}
                          </div>
                          <div className="text-sm font-extrabold text-slate-900 dark:text-white truncate mt-0.5">
                            {v.vesselName}
                          </div>
                        </div>
                        {onFocusBantenVessel && (
                          <button
                            type="button"
                            onClick={() => {
                              onFocusBantenVessel(v);
                              onClose();
                            }}
                            className="px-2.5 py-1 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
                          >
                            <Navigation className="w-3 h-3" />
                            <span>Lacak</span>
                          </button>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                        <span className="truncate">{v.corridorName}</span>
                        <span className="font-mono font-bold tabular-nums shrink-0">
                          {v.speedKnots.toFixed(1)} kt · {Math.round(v.headingDeg)}°
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
