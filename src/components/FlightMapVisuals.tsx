import React, {useMemo, useState} from 'react';
import {
  AlertTriangle,
  Clock,
  Navigation,
  Plane,
  PlaneLanding,
  PlaneTakeoff,
  Radio,
  RefreshCw,
  Volume2,
  X,
} from 'lucide-react';
import {
  formatFlightPhaseLabel,
  type AircraftCategory,
  type AirportId,
  type AirportTerminalMarkerData,
  type BantenFlightSnapshot,
  type FlightDirection,
  type FlightScheduleItem,
  type LiveFlightMarker,
  type ReferenceAirfieldData,
} from '../lib/bantenFlights';
import type {LandWeatherObservation} from '../lib/bantenWeather';
import {getNextAirportRailConnection} from '../lib/transportSync';
import {
  playAirportChimeSfx,
  playFlightLandingSfx,
  playFlightTakeoffSfx,
  playHelicopterRotorSfx,
} from '../lib/notificationSfx';

const SVG_NS = 'http://www.w3.org/2000/svg';

function createAircraftSvgIcon(
  size: number,
  fillColor: string,
  strokeColor: string,
  headingDeg: number,
  category: AircraftCategory
): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', category === 'HELICOPTER' ? 'none' : fillColor);
  svg.setAttribute('stroke', strokeColor);
  svg.setAttribute('stroke-width', category === 'HELICOPTER' ? '1.7' : '1.5');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.style.transform = `rotate(${Math.round(headingDeg)}deg)`;
  svg.style.transition = 'transform 0.4s ease';

  if (category === 'HELICOPTER') {
    // Top-down helicopter silhouette pointing UP (0 deg = North)
    const fuselage = document.createElementNS(SVG_NS, 'path');
    fuselage.setAttribute(
      'd',
      'M12 5.2c1.45 0 2.35 1.15 2.35 3.05 0 1.45-.55 2.55-1.3 3.1V18.5l2.15 1.35v1.05L12 19.7l-3.2 1.2v-1.05l2.15-1.35v-7.15c-.75-.55-1.3-1.65-1.3-3.1 0-1.9.9-3.05 2.35-3.05z'
    );
    fuselage.setAttribute('fill', fillColor);
    svg.appendChild(fuselage);

    const rotor = document.createElementNS(SVG_NS, 'path');
    rotor.setAttribute('d', 'M4.5 3.6 L19.5 13.8 M19.5 3.6 L4.5 13.8');
    rotor.setAttribute('stroke', '#FFFFFF');
    rotor.setAttribute('stroke-width', '1.7');
    svg.appendChild(rotor);
    return svg;
  }

  if (category === 'LIGHT_VFR') {
    // Compact single-engine / charter light aircraft silhouette
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute(
      'd',
      'M12 2.4c.58 0 1 .58 1 1.4v4.4l6.9 2.3c.32.12.5.4.5.75v.85c0 .22-.2.38-.42.32L13 10.9v4.6l2.4 1.35c.18.1.28.3.28.5v.68c0 .2-.18.34-.38.28L12 17.55l-3.3.76c-.2.06-.38-.08-.38-.28v-.68c0-.2.1-.4.28-.5L11 15.5v-4.6l-6.98 1.52c-.22.06-.42-.1-.42-.32v-.85c0-.35.18-.63.5-.75L11 8.2V3.8c0-.82.42-1.4 1-1.4z'
    );
    svg.appendChild(path);
    return svg;
  }

  // Commercial swept-wing jet silhouette pointing UP (0 deg = North)
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute(
    'd',
    'M12 2c.7 0 1.25.65 1.25 1.55v5.1l6.55 4.25c.3.2.45.5.45.85v1.1c0 .25-.22.42-.46.35l-6.54-1.9v4.2l2.1 1.55c.2.15.32.38.32.63v.82c0 .22-.2.38-.42.32L12 19.9l-3.25.92c-.22.06-.42-.1-.42-.32v-.82c0-.25.12-.48.32-.63l2.1-1.55v-4.2l-6.54 1.9c-.24.07-.46-.1-.46-.35v-1.1c0-.35.15-.65.45-.85l6.55-4.25v-5.1C10.75 2.65 11.3 2 12 2z'
  );
  svg.appendChild(path);

  return svg;
}

function getFlightColors(
  flight: Pick<LiveFlightMarker, 'direction' | 'airportTarget' | 'aircraftCategory' | 'source'>
) {
  if (flight.aircraftCategory === 'HELICOPTER') {
    return {
      bg: 'rgba(5,150,105,0.46)',
      border: 'rgba(167,243,208,0.88)',
      badgeBg: 'rgba(6,78,59,0.56)',
      accent: 'rgba(209,250,229,0.96)',
      dot: '#6EE7B7',
    };
  }
  if (flight.airportTarget === 'PCB') {
    return {
      bg: 'rgba(2,132,199,0.44)',
      border: 'rgba(186,230,253,0.86)',
      badgeBg: 'rgba(7,89,133,0.54)',
      accent: 'rgba(224,242,254,0.95)',
      dot: '#7DD3FC',
    };
  }
  if (flight.airportTarget === 'BTO') {
    return {
      bg: 'rgba(217,119,6,0.44)',
      border: 'rgba(253,224,71,0.82)',
      badgeBg: 'rgba(146,64,14,0.52)',
      accent: 'rgba(254,243,199,0.94)',
      dot: '#FCD34D',
    };
  }
  if (flight.direction === 'ARRIVAL') {
    return {
      bg: 'rgba(13,148,136,0.44)',
      border: 'rgba(153,246,228,0.82)',
      badgeBg: 'rgba(17,94,89,0.52)',
      accent: 'rgba(204,251,241,0.95)',
      dot: '#5EEAD4',
    };
  }
  return {
    bg: 'rgba(67,56,202,0.44)',
    border: 'rgba(199,210,254,0.82)',
    badgeBg: 'rgba(49,46,129,0.52)',
    accent: 'rgba(224,231,255,0.95)',
    dot: '#A5B4FC',
  };
}

function createFlightHeadingVector(headingDeg: number, color: string): HTMLElement {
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

/** Safe DOM builder for Leaflet DivIcon of a transparent rotated aircraft or helicopter */
export function buildLeafletFlightElement(
  flight: LiveFlightMarker,
  isSelected: boolean,
  _compact = false,
  isFocusHighlighted = false
): HTMLElement {
  const colors = getFlightColors(flight);
  const hasNotif = Boolean(
    flight.isAlertHighlight ||
      flight.phase === 'FINAL_APPROACH' ||
      flight.phase === 'TAKEOFF_CLIMB' ||
      flight.phase === 'LANDED' ||
      flight.phase === 'DEPARTED' ||
      flight.phase === 'DELAYED'
  );
  const pulseColor =
    flight.phase === 'DELAYED'
      ? '#EF4444'
      : flight.aircraftCategory === 'HELICOPTER'
        ? '#10B981'
        : flight.phase === 'FINAL_APPROACH' || flight.phase === 'LANDED'
          ? '#14B8A6'
          : '#F59E0B';
  const isMoving = flight.speedKnots >= 10 || flight.altitudeFt > 0;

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
    iconWrap.appendChild(createFlightHeadingVector(flight.headingDeg, colors.dot));
  }

  const badge = document.createElement('div');
  badge.className = 'relative z-10 transition-transform duration-150 group-hover:scale-120';
  badge.style.width = isSelected || isFocusHighlighted ? '30px' : '26px';
  badge.style.height = isSelected || isFocusHighlighted ? '30px' : '26px';
  badge.style.borderRadius = '9999px';
  badge.style.backgroundColor = colors.bg;
  badge.style.border = `${isSelected || isFocusHighlighted ? 2.5 : 1.5}px solid ${
    isFocusHighlighted ? '#FACC15' : colors.border
  }`;
  badge.style.boxShadow = isFocusHighlighted
    ? '0 0 0 4px rgba(250,204,21,0.45), 0 4px 12px rgba(0,0,0,0.3)'
    : isSelected
      ? '0 0 0 4px rgba(20,184,166,0.34), 0 4px 10px rgba(0,0,0,0.24)'
      : '0 2px 5px rgba(15,23,42,0.22)';
  badge.style.display = 'flex';
  badge.style.alignItems = 'center';
  badge.style.justifyContent = 'center';
  badge.appendChild(
    createAircraftSvgIcon(16, colors.accent, '#FFFFFF', flight.headingDeg, flight.aircraftCategory)
  );

  iconWrap.appendChild(badge);
  root.appendChild(iconWrap);
  return root;
}

/** Safe DOM builder for Leaflet DivIcon of CGK, Pondok Cabe (PCB), and Budiarto Curug (BTO) Airports */
export function buildLeafletAirportElement(
  airport: AirportTerminalMarkerData,
  loadLevel: 'NORMAL' | 'PADAT' | 'TINGGI',
  compact = false,
  isSelected = false,
  isFocusHighlighted = false
): HTMLElement {
  const isBto = airport.airportId === 'BTO';
  const isPcb = airport.airportId === 'PCB';
  const isCompactMode = compact && !isSelected && !isFocusHighlighted;
  const wrap = document.createElement('div');
  wrap.style.transform = 'translate(-50%, -50%)';

  if (isCompactMode) {
    wrap.style.width = '8px';
    wrap.style.height = '8px';
    wrap.style.borderRadius = '9999px';
    wrap.style.border = '1.5px solid #FFFFFF';
    wrap.style.boxShadow = '0 1px 3px rgba(15,23,42,0.25)';
    wrap.style.backgroundColor = isBto
      ? '#D97706'
      : isPcb
        ? '#0284C7'
        : loadLevel === 'TINGGI'
          ? '#DC2626'
          : '#0F172A';
    return wrap;
  }

  wrap.style.backgroundColor = isBto
    ? 'rgba(120,53,15,0.52)'
    : isPcb
      ? 'rgba(7,89,133,0.54)'
      : loadLevel === 'TINGGI'
        ? 'rgba(153,27,27,0.56)'
        : 'rgba(15,23,42,0.48)';
  wrap.style.color = '#FFFFFF';
  wrap.style.border = `1px solid ${
    isBto
      ? 'rgba(251,191,36,0.72)'
      : isPcb
        ? 'rgba(125,211,252,0.78)'
        : loadLevel === 'TINGGI'
          ? 'rgba(252,165,165,0.85)'
          : 'rgba(153,246,228,0.68)'
  }`;
  wrap.style.boxShadow = isFocusHighlighted
    ? '0 0 0 4px rgba(250,204,21,0.55), 0 3px 10px rgba(0,0,0,0.32)'
    : isSelected
      ? '0 0 0 3px rgba(14,165,233,0.36), 0 2px 6px rgba(0,0,0,0.28)'
      : '0 1px 3px rgba(0,0,0,0.22)';
  wrap.style.borderRadius = '6px';
  wrap.style.padding = '1px 5px';
  wrap.style.fontSize = '8.5px';
  wrap.style.fontWeight = '800';
  wrap.style.whiteSpace = 'nowrap';
  wrap.style.display = 'inline-flex';
  wrap.style.alignItems = 'center';
  wrap.style.gap = '4px';

  const dot = document.createElement('span');
  dot.style.width = '5px';
  dot.style.height = '5px';
  dot.style.borderRadius = '9999px';
  dot.style.backgroundColor =
    loadLevel === 'TINGGI' ? '#F87171' : loadLevel === 'PADAT' ? '#FBBF24' : '#34D399';
  wrap.appendChild(dot);

  const label = document.createElement('span');
  label.textContent = airport.code;
  wrap.appendChild(label);

  return wrap;
}

/** React SVG silhouette inside Google Maps AdvancedMarker */
const ReactAircraftIcon: React.FC<{
  category: AircraftCategory;
  headingDeg: number;
  size?: number;
  strokeColor?: string;
}> = ({category, headingDeg, size = 17, strokeColor = '#ffffff'}) => {
  const style = {transform: `rotate(${Math.round(headingDeg)}deg)`};
  if (category === 'HELICOPTER') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke={strokeColor}
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={style}
        aria-hidden="true"
      >
        <path
          d="M12 5.2c1.45 0 2.35 1.15 2.35 3.05 0 1.45-.55 2.55-1.3 3.1V18.5l2.15 1.35v1.05L12 19.7l-3.2 1.2v-1.05l2.15-1.35v-7.15c-.75-.55-1.3-1.65-1.3-3.1 0-1.9.9-3.05 2.35-3.05z"
          fill="currentColor"
        />
        <path d="M4.5 3.6 L19.5 13.8 M19.5 3.6 L4.5 13.8" />
      </svg>
    );
  }
  if (category === 'LIGHT_VFR') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="currentColor"
        stroke={strokeColor}
        strokeWidth="1.35"
        style={style}
        aria-hidden="true"
      >
        <path d="M12 2.4c.58 0 1 .58 1 1.4v4.4l6.9 2.3c.32.12.5.4.5.75v.85c0 .22-.2.38-.42.32L13 10.9v4.6l2.4 1.35c.18.1.28.3.28.5v.68c0 .2-.18.34-.38.28L12 17.55l-3.3.76c-.2.06-.38-.08-.38-.28v-.68c0-.2.1-.4.28-.5L11 15.5v-4.6l-6.98 1.52c-.22.06-.42-.1-.42-.32v-.85c0-.35.18-.63.5-.75L11 8.2V3.8c0-.82.42-1.4 1-1.4z" />
      </svg>
    );
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      stroke={strokeColor}
      strokeWidth="1.4"
      style={style}
      aria-hidden="true"
    >
      <path d="M12 2c.7 0 1.25.65 1.25 1.55v5.1l6.55 4.25c.3.2.45.5.45.85v1.1c0 .25-.22.42-.46.35l-6.54-1.9v4.2l2.1 1.55c.2.15.32.38.32.63v.82c0 .22-.2.38-.42.32L12 19.9l-3.25.92c-.22.06-.42-.1-.42-.32v-.82c0-.25.12-.48.32-.63l2.1-1.55v-4.2l-6.54 1.9c-.24.07-.46-.1-.46-.35v-1.1c0-.35.15-.65.45-.85l6.55-4.25v-5.1C10.75 2.65 11.3 2 12 2z" />
    </svg>
  );
};

/** React Badge for Google Maps AdvancedMarker */
export const FlightMarkerBadge: React.FC<{
  flight: LiveFlightMarker;
  selected?: boolean;
  compact?: boolean;
  focusHighlighted?: boolean;
}> = ({flight, selected = false, focusHighlighted = false}) => {
  const isHeli = flight.aircraftCategory === 'HELICOPTER';
  const isPcb = flight.airportTarget === 'PCB';
  const isBto = flight.airportTarget === 'BTO';
  const isArr = flight.direction === 'ARRIVAL';
  const colors = getFlightColors(flight);
  const isMoving = flight.speedKnots >= 10 || flight.altitudeFt > 0;
  const hasNotif = Boolean(
    flight.isAlertHighlight ||
      flight.phase === 'FINAL_APPROACH' ||
      flight.phase === 'TAKEOFF_CLIMB' ||
      flight.phase === 'LANDED' ||
      flight.phase === 'DEPARTED' ||
      flight.phase === 'DELAYED'
  );
  const pulseColor =
    flight.phase === 'DELAYED'
      ? '#EF4444'
      : isHeli
        ? '#10B981'
        : flight.phase === 'FINAL_APPROACH' || flight.phase === 'LANDED'
          ? '#14B8A6'
          : '#F59E0B';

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
            style={{transform: `rotate(${Math.round(flight.headingDeg)}deg)`}}
          >
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 flex flex-col items-center">
              <div
                className="w-0 h-0 border-l-[3px] border-r-[3px] border-b-[5px] border-l-transparent border-r-transparent"
                style={{borderBottomColor: colors.dot}}
              />
              <div
                className="w-[2px] h-2.5 rounded-full opacity-90"
                style={{backgroundColor: colors.dot}}
              />
            </div>
          </div>
        )}
        <div
          className={`relative z-10 rounded-full flex items-center justify-center shadow-sm transition-transform group-hover:scale-120 ${
            focusHighlighted
              ? 'w-7.5 h-7.5 ring-4 ring-yellow-300/65 scale-110'
              : selected
                ? 'w-7.5 h-7.5 ring-4 ring-teal-400/40 scale-110'
                : 'w-6.5 h-6.5'
          } ${
            isHeli
              ? 'bg-emerald-600/48 border border-emerald-200/85 text-emerald-50'
              : isPcb
                ? 'bg-sky-600/46 border border-sky-200/85 text-sky-50'
                : isBto
                  ? 'bg-amber-600/45 border border-amber-200/80 text-amber-50'
                  : isArr
                    ? 'bg-teal-600/45 border border-teal-200/80 text-teal-50'
                    : 'bg-indigo-600/45 border border-indigo-200/80 text-indigo-50'
          }`}
        >
          <ReactAircraftIcon
            category={flight.aircraftCategory}
            headingDeg={flight.headingDeg}
            size={16}
          />
        </div>
      </div>
    </div>
  );
};

export const AirportMarkerBadge: React.FC<{
  airport: AirportTerminalMarkerData;
  loadLevel: 'NORMAL' | 'PADAT' | 'TINGGI';
  compact?: boolean;
  selected?: boolean;
  focusHighlighted?: boolean;
}> = ({airport, loadLevel, compact = false, selected = false, focusHighlighted = false}) => {
  const isBto = airport.airportId === 'BTO';
  const isPcb = airport.airportId === 'PCB';
  const isCompactMode = compact && !selected && !focusHighlighted;

  if (isCompactMode) {
    return (
      <div
        className={`w-2 h-2 rounded-full border-[1.5px] border-white shadow-xs cursor-pointer select-none transition-transform hover:scale-150 ${
          isBto
            ? 'bg-amber-600'
            : isPcb
              ? 'bg-sky-600'
              : loadLevel === 'TINGGI'
                ? 'bg-red-600'
                : 'bg-slate-900'
        }`}
        title={airport.name}
      />
    );
  }

  return (
    <div
      className={`px-1.5 py-0.5 rounded-md text-[8.5px] font-extrabold whitespace-nowrap shadow-2xs border inline-flex items-center gap-1 ${
        focusHighlighted
          ? 'ring-4 ring-yellow-300/75 scale-115'
          : selected
            ? 'ring-2 ring-sky-400/75 scale-105'
            : ''
      } ${
        isBto
          ? 'bg-amber-950/48 text-amber-100 border-amber-300/70'
          : isPcb
            ? 'bg-sky-950/50 text-sky-100 border-sky-300/75'
            : loadLevel === 'TINGGI'
              ? 'bg-red-900/52 text-white border-red-300/80'
              : 'bg-slate-900/45 text-teal-100 border-teal-300/65'
      }`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          loadLevel === 'TINGGI'
            ? 'bg-red-400 animate-pulse'
            : loadLevel === 'PADAT'
              ? 'bg-amber-400'
              : 'bg-emerald-400'
        }`}
      />
      <span>{airport.code}</span>
    </div>
  );
};

export const FlightPopupCard: React.FC<{
  flight: LiveFlightMarker;
  onOpenScheduleModal?: () => void;
  landWeather?: LandWeatherObservation | null;
}> = ({flight, onOpenScheduleModal, landWeather}) => {
  const isArr = flight.direction === 'ARRIVAL';
  const isBto = flight.airportTarget === 'BTO';
  const isPcb = flight.airportTarget === 'PCB';
  const isHeli = flight.aircraftCategory === 'HELICOPTER';

  const headerTag = isHeli
    ? 'HELIKOPTER PCB'
    : isPcb
      ? isArr
        ? 'KEDATANGAN PCB'
        : 'KEBERANGKATAN PCB'
      : isBto
        ? 'BUDIARTO CURUG'
        : isArr
          ? 'KEDATANGAN CGK'
          : 'KEBERANGKATAN CGK';

  return (
    <div className="min-w-[235px] max-w-[285px] text-slate-800 space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold text-white ${
                isHeli
                  ? 'bg-emerald-700'
                  : isPcb
                    ? 'bg-sky-700'
                    : isBto
                      ? 'bg-amber-700'
                      : isArr
                        ? 'bg-teal-700'
                        : 'bg-indigo-700'
              }`}
            >
              {headerTag}
            </span>
            <span
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold border ${
                flight.source === 'opensky_live'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                  : 'bg-slate-100 text-slate-700 border-slate-300'
              }`}
            >
              {flight.source === 'opensky_live' ? 'OpenSky Live' : 'Simulasi Jadwal'}
            </span>
          </div>
          <h4 className="text-sm font-extrabold text-slate-900 mt-1 flex items-center gap-1.5">
            <Plane className="w-4 h-4 text-teal-700 shrink-0" />
            <span>
              {flight.flightNumber} · {flight.airline}
            </span>
          </h4>
          <div className="text-[11px] text-slate-500 font-mono">
            Callsign: {flight.callsign}
            {isHeli ? ' · Helikopter' : flight.aircraftCategory === 'LIGHT_VFR' ? ' · VFR/Charter' : ''}
          </div>
        </div>
      </div>

      <div className="text-[11px] bg-slate-50 border border-slate-200 rounded-xl p-2 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500">Rute</span>
          <span className="font-bold text-slate-900 text-right">{flight.routeLabel}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500">Area / Runway</span>
          <span className="font-semibold text-slate-800">
            {isPcb
              ? `PCB · RWY ${flight.runway}`
              : isBto
                ? `BTO · RWY ${flight.runway}`
                : `${flight.terminal} · RWY ${flight.runway}`}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500">Fase Penerbangan</span>
          <span className="font-bold text-teal-800">{flight.phaseLabel}</span>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-1 text-center bg-teal-50/70 border border-teal-100 rounded-xl p-1.5 text-[10px]">
        <div>
          <div className="text-slate-500">Ketinggian</div>
          <div className="font-extrabold text-slate-900 font-mono tabular-nums">
            {flight.altitudeFt.toLocaleString('id-ID')} ft
          </div>
        </div>
        <div>
          <div className="text-slate-500">Kecepatan</div>
          <div className="font-extrabold text-teal-800 font-mono tabular-nums">
            {flight.speedKnots} kts
          </div>
        </div>
        <div>
          <div className="text-slate-500">Arah</div>
          <div className="font-extrabold text-indigo-800 font-mono tabular-nums">
            {flight.headingDeg}°
          </div>
        </div>
      </div>

      {landWeather && (
        <div
          className={`rounded-xl border px-2 py-1.5 text-[10px] flex items-center justify-between gap-2 ${
            landWeather.isHeavyRain
              ? 'bg-red-50 border-red-200 text-red-900'
              : 'bg-cyan-50/80 border-cyan-200 text-slate-800'
          }`}
        >
          <span>
            Cuaca {landWeather.shortName}: {landWeather.conditionLabel}
          </span>
          <span className="font-mono font-semibold tabular-nums">
            {Math.round(landWeather.temperatureC)}°C · {Math.round(landWeather.windSpeedKmh)} km/j
          </span>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-slate-50/90 p-1.5 space-y-1">
        <div className="text-[9.5px] font-bold text-slate-500 flex items-center gap-1 px-0.5">
          <Volume2 className="w-3 h-3 text-teal-700 shrink-0" />
          <span>Uji Suara Penerbangan</span>
        </div>
        <div className="grid grid-cols-3 gap-1">
          <button
            type="button"
            onClick={() => playFlightTakeoffSfx({force: true})}
            title="Uji Suara Takeoff"
            className="py-1 px-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <PlaneTakeoff className="w-3 h-3 shrink-0" />
            <span>Takeoff</span>
          </button>
          <button
            type="button"
            onClick={() => playFlightLandingSfx({force: true})}
            title="Uji Suara Landing"
            className="py-1 px-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-800 text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <PlaneLanding className="w-3 h-3 shrink-0" />
            <span>Landing</span>
          </button>
          <button
            type="button"
            onClick={() => playHelicopterRotorSfx({force: true})}
            title="Suara Heli"
            className="py-1 px-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Volume2 className="w-3 h-3 shrink-0" />
            <span>Heli</span>
          </button>
        </div>
      </div>

      {onOpenScheduleModal && (
        <button
          type="button"
          onClick={onOpenScheduleModal}
          className="w-full py-1.5 px-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Clock className="w-3.5 h-3.5" />
          Buka Jadwal Bandara
        </button>
      )}
    </div>
  );
};

export const AirportPopupCard: React.FC<{
  airportId: AirportId;
  snapshot: BantenFlightSnapshot;
  onOpenScheduleModal?: () => void;
  landWeather?: LandWeatherObservation | null;
}> = ({airportId, snapshot, onOpenScheduleModal, landWeather}) => {
  const summary =
    airportId === 'PCB'
      ? snapshot.pondokCabeSummary
      : airportId === 'BTO'
        ? snapshot.budiartoSummary
        : snapshot.cgkSummary;

  const loadBadge =
    summary.terminalLoadLevel === 'TINGGI'
      ? 'bg-red-100 text-red-900 border-red-300'
      : summary.terminalLoadLevel === 'PADAT'
        ? 'bg-amber-100 text-amber-900 border-amber-300'
        : 'bg-emerald-100 text-emerald-900 border-emerald-300';

  const headerBanner =
    airportId === 'PCB'
      ? 'BANDARA PONDOK CABE'
      : airportId === 'BTO'
        ? 'BANDARA BUDIARTO CURUG'
        : 'BANDARA SOEKARNO-HATTA';

  return (
    <div className="min-w-[245px] max-w-[300px] text-slate-800 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span
          className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold text-white ${
            airportId === 'PCB'
              ? 'bg-sky-800'
              : airportId === 'BTO'
                ? 'bg-amber-800'
                : 'bg-slate-900'
          }`}
        >
          {headerBanner}
        </span>
        <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold border ${loadBadge}`}>
          {summary.terminalLoadLevel}
        </span>
      </div>

      <div>
        <h4 className="text-xs font-extrabold text-slate-900 leading-snug">{summary.airportName}</h4>
        <div className="text-[10.5px] text-slate-600 mt-0.5 leading-snug">
          <span>Kode: {summary.icaoCode ?? airportId}</span>
          {summary.locationLabel ? <span> · {summary.locationLabel}</span> : null}
        </div>
        {(summary.airportType || summary.operationalStatus || summary.runwayInfo) && (
          <div className="mt-1 text-[10px] text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 space-y-0.5">
            {summary.airportType && (
              <div>
                <span className="text-slate-500">Tipe:</span>{' '}
                <span className="font-semibold text-slate-900">{summary.airportType}</span>
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              {summary.runwayInfo && (
                <span>
                  <span className="text-slate-500">Landasan:</span>{' '}
                  <span className="font-semibold">{summary.runwayInfo}</span>
                </span>
              )}
              {summary.operationalStatus && (
                <span className="font-bold text-emerald-700 shrink-0">
                  {summary.operationalStatus}
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-3 gap-1 text-center bg-slate-50 border border-slate-200 rounded-xl p-1.5 text-[10px]">
        <div>
          <div className="text-slate-500">Aktif Udara</div>
          <div className="font-extrabold text-slate-900 tabular-nums">
            {summary.activeFlightsCount}
          </div>
        </div>
        <div>
          <div className="text-slate-500">Datang/Jam</div>
          <div className="font-extrabold text-teal-700 tabular-nums">
            {summary.arrivalsNextHour}
          </div>
        </div>
        <div>
          <div className="text-slate-500">Berangkat/Jam</div>
          <div className="font-extrabold text-indigo-700 tabular-nums">
            {summary.departuresNextHour}
          </div>
        </div>
      </div>

      {airportId === 'CGK' && (
        <div className="grid grid-cols-3 gap-1 text-[10px]">
          {snapshot.cgkTerminalBreakdown.map((t) => (
            <div
              key={t.terminal}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-center"
            >
              <div className="font-extrabold text-slate-900">{t.terminal}</div>
              <div className="text-[9.5px] text-slate-600 tabular-nums">
                ↓{t.arrivalsCount} · ↑{t.departuresCount}
              </div>
              <div
                className={`text-[9px] font-bold ${
                  t.loadLevel === 'TINGGI'
                    ? 'text-red-600'
                    : t.loadLevel === 'PADAT'
                      ? 'text-amber-600'
                      : 'text-emerald-700'
                }`}
              >
                {t.loadLevel}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="text-[10px] rounded-xl bg-amber-50/90 border border-amber-200 px-2 py-1.5 text-amber-950">
        <div className="font-bold">Sinkronisasi Akses Darat:</div>
        <div className="mt-0.5 leading-snug">{summary.linkedRoadCorridor}</div>
      </div>

      {landWeather && (
        <div className="text-[10px] rounded-xl bg-cyan-50/80 border border-cyan-200 px-2 py-1 flex items-center justify-between gap-2 text-slate-800">
          <span>
            Cuaca {landWeather.shortName}: {landWeather.conditionLabel}
          </span>
          <span className="font-mono font-semibold tabular-nums">
            {Math.round(landWeather.temperatureC)}°C
          </span>
        </div>
      )}

      {onOpenScheduleModal && (
        <button
          type="button"
          onClick={onOpenScheduleModal}
          className="w-full py-1.5 px-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Clock className="w-3.5 h-3.5" />
          Buka Jadwal Penerbangan
        </button>
      )}
    </div>
  );
};

function createRefAirfieldGlyphSvg(
  isHeliport: boolean,
  size: number,
  strokeColor: string
): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', strokeColor);
  svg.setAttribute('stroke-width', '1.7');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');

  if (isHeliport) {
    const circle = document.createElementNS(SVG_NS, 'circle');
    circle.setAttribute('cx', '8');
    circle.setAttribute('cy', '8');
    circle.setAttribute('r', '6');
    svg.appendChild(circle);
    const h = document.createElementNS(SVG_NS, 'path');
    h.setAttribute('d', 'M5.8 5v6M10.2 5v6M5.8 8h4.4');
    svg.appendChild(h);
  } else {
    const rwy = document.createElementNS(SVG_NS, 'path');
    rwy.setAttribute('d', 'M3 12.5L13 3.5');
    rwy.setAttribute('stroke-dasharray', '2 2');
    svg.appendChild(rwy);
    const bar1 = document.createElementNS(SVG_NS, 'path');
    bar1.setAttribute('d', 'M5 4h2M9 12h2');
    svg.appendChild(bar1);
  }
  return svg;
}

/** Safe DOM builder for Leaflet DivIcon of static non-commercial reference airfields & heliports */
export function buildLeafletReferenceAirfieldElement(
  airfield: ReferenceAirfieldData,
  compact = false,
  isSelected = false,
  isFocusHighlighted = false
): HTMLElement {
  const isHeliport = airfield.category === 'HELIPORT';
  const isCompactMode = compact && !isSelected && !isFocusHighlighted;
  const wrap = document.createElement('div');
  wrap.style.transform = 'translate(-50%, -50%)';

  if (isCompactMode) {
    wrap.style.width = '10px';
    wrap.style.height = '10px';
    wrap.style.borderRadius = isHeliport ? '9999px' : '3px';
    wrap.style.border = '1.5px dashed #E2E8F0';
    wrap.style.backgroundColor = '#64748B';
    wrap.style.boxShadow = '0 1px 3px rgba(15,23,42,0.28)';
    return wrap;
  }

  wrap.style.backgroundColor = isSelected ? 'rgba(51,65,85,0.92)' : 'rgba(71,85,105,0.82)';
  wrap.style.color = '#F1F5F9';
  wrap.style.border = isFocusHighlighted
    ? '1.5px dashed #FDE047'
    : '1.5px dashed rgba(226,232,240,0.9)';
  wrap.style.boxShadow = isFocusHighlighted
    ? '0 0 0 4px rgba(250,204,21,0.45), 0 3px 8px rgba(15,23,42,0.32)'
    : isSelected
      ? '0 0 0 3px rgba(148,163,184,0.48), 0 2px 6px rgba(15,23,42,0.3)'
      : '0 1px 3px rgba(15,23,42,0.24)';
  wrap.style.borderRadius = '6px';
  wrap.style.padding = '1px 5px';
  wrap.style.fontSize = '8.5px';
  wrap.style.fontWeight = '700';
  wrap.style.whiteSpace = 'nowrap';
  wrap.style.display = 'inline-flex';
  wrap.style.alignItems = 'center';
  wrap.style.gap = '3.5px';

  wrap.appendChild(createRefAirfieldGlyphSvg(isHeliport, 10, '#E2E8F0'));

  const label = document.createElement('span');
  label.textContent = `REF · ${airfield.code}`;
  wrap.appendChild(label);

  return wrap;
}

/** React marker badge for Google Maps AdvancedMarker (non-commercial reference airfields) */
export const ReferenceAirfieldMarkerBadge: React.FC<{
  airfield: ReferenceAirfieldData;
  compact?: boolean;
  selected?: boolean;
  focusHighlighted?: boolean;
}> = ({airfield, compact = false, selected = false, focusHighlighted = false}) => {
  const isHeliport = airfield.category === 'HELIPORT';
  const isCompactMode = compact && !selected && !focusHighlighted;

  if (isCompactMode) {
    return (
      <div
        className={`w-2.5 h-2.5 border-[1.5px] border-dashed border-slate-200 bg-slate-500 shadow-xs cursor-pointer select-none ${
          isHeliport ? 'rounded-full' : 'rounded-[3px]'
        }`}
        title={`${airfield.name} (${airfield.code}) — Ref / Non-Reguler`}
      />
    );
  }

  return (
    <div
      className={`px-1.5 py-0.5 rounded-md text-[8.5px] font-bold whitespace-nowrap border-[1.5px] border-dashed inline-flex items-center gap-1 cursor-pointer select-none ${
        focusHighlighted
          ? 'border-yellow-300 ring-4 ring-yellow-300/55 bg-slate-700/95 text-white scale-110'
          : selected
            ? 'border-slate-200 ring-2 ring-slate-400/60 bg-slate-700/95 text-white scale-105'
            : 'border-slate-200/90 bg-slate-600/85 text-slate-100'
      }`}
      title={`${airfield.name} (${airfield.code}) — Ref / Non-Reguler`}
    >
      {isHeliport ? (
        <svg
          width={10}
          height={10}
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <circle cx="8" cy="8" r="6" />
          <path d="M5.8 5v6M10.2 5v6M5.8 8h4.4" />
        </svg>
      ) : (
        <svg
          width={10}
          height={10}
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M3 12.5L13 3.5" strokeDasharray="2 2" />
          <path d="M5 4h2M9 12h2" />
        </svg>
      )}
      <span>REF · {airfield.code}</span>
    </div>
  );
};

export const ReferenceAirfieldPopupCard: React.FC<{
  airfield: ReferenceAirfieldData;
}> = ({airfield}) => {
  return (
    <div className="min-w-[245px] max-w-[300px] text-slate-800 space-y-2">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="px-1.5 py-0.5 rounded-md text-[10px] font-extrabold bg-slate-700 text-slate-100 border border-dashed border-slate-300">
          REF / NON-REGULER
        </span>
        <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-700 border border-dashed border-slate-400">
          {airfield.categoryBadge}
        </span>
      </div>

      <div>
        <h4 className="text-xs font-extrabold text-slate-900 leading-snug">{airfield.name}</h4>
        <div className="text-[10.5px] text-slate-600 mt-0.5 leading-snug">
          <span className="font-mono font-bold text-slate-800">{airfield.code}</span>
          <span> · {airfield.locationLabel}</span>
        </div>
      </div>

      <div className="text-[10px] bg-slate-50 border border-dashed border-slate-300 rounded-lg px-2 py-1.5 space-y-1">
        <div>
          <span className="text-slate-500">Status:</span>{' '}
          <span className="font-bold text-slate-900">{airfield.statusLabel}</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5 pt-0.5">
          <div>
            <div className="text-[9px] text-slate-500">Koordinat</div>
            <div className="font-mono font-semibold text-slate-800 tabular-nums">
              {airfield.lat.toFixed(5)}, {airfield.lng.toFixed(5)}
            </div>
          </div>
          <div>
            <div className="text-[9px] text-slate-500">Elevasi</div>
            <div className="font-mono font-semibold text-slate-800 tabular-nums">
              ~{airfield.elevationMeters} m / {airfield.elevationFtLabel}
            </div>
          </div>
        </div>
        {airfield.coordAccuracyNote && (
          <div className="text-[9.5px] italic text-slate-500">{airfield.coordAccuracyNote}</div>
        )}
      </div>

      <div className="text-[10px] text-slate-700 leading-snug space-y-0.5">
        <div>
          <span className="font-bold text-slate-900">Pengelola:</span> {airfield.operator}
        </div>
        <div className="text-slate-600">{airfield.notes}</div>
      </div>

      <div className="text-[9.5px] rounded-lg bg-amber-50 border border-dashed border-amber-400/80 px-2 py-1.5 text-amber-950 leading-snug">
        <span className="font-bold">Catatan Referensi Statis:</span> Titik ini bersifat data
        referensi statis (bukan NOTAM, status operasional resmi, maupun jadwal real-time) dan tidak
        dihitung pada counter penerbangan aktif (CGK, PCB, BTO).
      </div>
    </div>
  );
};

export const FlightScheduleModal: React.FC<{
  open: boolean;
  onClose: () => void;
  snapshot: BantenFlightSnapshot | null;
  loading?: boolean;
  onRefresh?: () => void;
  onFocusFlight?: (flight: LiveFlightMarker) => void;
  onFocusAirport?: (airportId: AirportId) => void;
  isPublicReadOnly?: boolean;
}> = ({
  open,
  onClose,
  snapshot,
  loading = false,
  onRefresh,
  onFocusFlight,
  onFocusAirport,
  isPublicReadOnly = false,
}) => {
  const [airportFilter, setAirportFilter] = useState<'ALL' | AirportId>('ALL');
  const [statusFilter, setStatusFilter] = useState<'active' | 'all'>('all');
  const [dirFilter, setDirFilter] = useState<'ALL' | FlightDirection>('ALL');

  const activeById = useMemo(() => {
    const map = new Map<string, LiveFlightMarker>();
    for (const f of snapshot?.activeFlights || []) {
      map.set(f.id, f);
    }
    return map;
  }, [snapshot]);

  const filteredItems = useMemo(() => {
    if (!snapshot) return [];
    const base: Array<{schedule: FlightScheduleItem; live?: LiveFlightMarker}> = [];

    if (statusFilter === 'active') {
      for (const live of snapshot.activeFlights) {
        if (airportFilter !== 'ALL' && live.airportTarget !== airportFilter) continue;
        if (dirFilter !== 'ALL' && live.direction !== dirFilter) continue;
        base.push({schedule: live, live});
      }
      return base;
    }

    for (const item of snapshot.scheduleItems) {
      if (airportFilter !== 'ALL' && item.airportTarget !== airportFilter) continue;
      if (dirFilter !== 'ALL' && item.direction !== dirFilter) continue;
      base.push({schedule: item, live: activeById.get(item.id)});
    }
    return base;
  }, [snapshot, airportFilter, statusFilter, dirFilter, activeById]);

  if (!open) return null;

  const cgk = snapshot?.cgkSummary;
  const pcb = snapshot?.pondokCabeSummary;
  const bto = snapshot?.budiartoSummary;
  const linkedAlert = snapshot?.linkedTollCorridorAlert;
  const nextAirportTrain = useMemo(
    () =>
      snapshot ? getNextAirportRailConnection(snapshot.wibSecondsOfDay) : null,
    [snapshot?.wibSecondsOfDay]
  );

  return (
    <div className="fixed inset-0 z-[1200] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-3xl max-h-[88vh] bg-white dark:bg-stone-900 border border-slate-200 dark:border-stone-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-200 dark:border-stone-800 flex items-center justify-between gap-3 bg-gradient-to-r from-teal-900 via-slate-900 to-sky-950 text-white">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Plane className="w-4 h-4 text-teal-300 shrink-0" />
              <h3 className="text-sm sm:text-base font-extrabold truncate">
                Pantauan Penerbangan &amp; Bandara Wilayah Banten (CGK · PCB · BTO)
              </h3>
            </div>
            <p className="text-[11px] text-slate-300 mt-0.5 truncate">
              {isPublicReadOnly
                ? 'Pantauan jadwal & pergerakan penerbangan wilayah Banten'
                : snapshot?.syncNote || 'Sinkronisasi OpenSky Network + Simulasi Jadwal Real-Time'}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {!isPublicReadOnly && (
              <button
                type="button"
                onClick={() => playAirportChimeSfx({force: true})}
                title="Putar chime pengumuman bandara"
                className="px-2 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Volume2 className="w-3.5 h-3.5 text-teal-200" />
                <span className="hidden sm:inline">Chime</span>
              </button>
            )}
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={loading}
                title="Segarkan radar OpenSky Network"
                className="px-2 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Radar</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup jadwal penerbangan"
              className="p-1.5 rounded-lg hover:bg-white/15 text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Audio Test Bar (internal only) */}
        {!isPublicReadOnly && (
          <div className="px-4 py-2 bg-slate-100/90 dark:bg-stone-900/90 border-b border-slate-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-stone-300">
              <Volume2 className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
              <span>Uji Audio Udara &amp; Izin Autoplay:</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => playFlightTakeoffSfx({force: true})}
                className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[10.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <PlaneTakeoff className="w-3.5 h-3.5 shrink-0" />
                <span>Uji Suara Takeoff</span>
              </button>
              <button
                type="button"
                onClick={() => playFlightLandingSfx({force: true})}
                className="px-2.5 py-1 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-[10.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <PlaneLanding className="w-3.5 h-3.5 shrink-0" />
                <span>Uji Suara Landing</span>
              </button>
              <button
                type="button"
                onClick={() => playHelicopterRotorSfx({force: true})}
                className="px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[10.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Volume2 className="w-3.5 h-3.5 shrink-0" />
                <span>Suara Heli</span>
              </button>
            </div>
          </div>
        )}

        {/* Summary & Quick Focus Strip */}
        {snapshot && cgk && pcb && bto && linkedAlert && (
          <div className="px-4 py-2.5 bg-slate-50 dark:bg-stone-950 border-b border-slate-200 dark:border-stone-800 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="text-slate-600 dark:text-stone-300 font-semibold inline-flex items-center gap-1">
                  <Radio className="w-3 h-3 text-teal-600" />
                  {snapshot.sourceMode === 'opensky_live'
                    ? `OpenSky Live (${snapshot.openSkyCount})`
                    : isPublicReadOnly
                      ? 'Jadwal Terpadu Aktif'
                      : 'Simulasi Jadwal Aktif'}
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums font-bold">{snapshot.wibTimeText}</span>
                </span>
                <button
                  type="button"
                  onClick={() => onFocusAirport?.('CGK')}
                  className="px-2.5 py-0.5 rounded-lg bg-teal-700 text-white font-bold hover:bg-teal-800 cursor-pointer whitespace-nowrap"
                >
                  Fokus CGK ({cgk.activeFlightsCount})
                </button>
                <button
                  type="button"
                  onClick={() => onFocusAirport?.('PCB')}
                  className="px-2.5 py-0.5 rounded-lg bg-sky-700 text-white font-bold hover:bg-sky-800 cursor-pointer whitespace-nowrap"
                >
                  Pondok Cabe ({pcb.activeFlightsCount})
                </button>
                <button
                  type="button"
                  onClick={() => onFocusAirport?.('BTO')}
                  className="px-2.5 py-0.5 rounded-lg bg-amber-600 text-white font-bold hover:bg-amber-700 cursor-pointer whitespace-nowrap"
                >
                  Budiarto Curug ({bto.activeFlightsCount})
                </button>
              </div>

              {airportFilter === 'CGK' || airportFilter === 'ALL' ? (
                <div className="flex items-center gap-2 text-[10px] font-mono tabular-nums text-slate-700 dark:text-stone-300">
                  {snapshot.cgkTerminalBreakdown.map((t, idx) => (
                    <React.Fragment key={t.terminal}>
                      {idx > 0 && <span aria-hidden="true">·</span>}
                      <span>
                        <strong className="text-slate-900 dark:text-white">{t.terminal}</strong> ↓
                        {t.arrivalsCount}/↑{t.departuresCount}
                      </span>
                    </React.Fragment>
                  ))}
                </div>
              ) : null}
            </div>

            {airportFilter === 'PCB' ? (
              <div className="rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50/80 dark:bg-sky-950/35 px-3 py-1.5 text-[11px] text-sky-950 dark:text-sky-100 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-bold">Pondok Cabe (PCB / WIHP) · Pamulang, Tangsel: </span>
                  <span>
                    {pcb.operationalStatus} · {pcb.airportType} · {pcb.runwayInfo}
                  </span>
                </div>
                <span className="font-mono font-bold tabular-nums text-sky-800 dark:text-sky-200">
                  Aktif: {pcb.activeFlightsCount} · Datang/Jam: {pcb.arrivalsNextHour} · Berangkat/Jam:{' '}
                  {pcb.departuresNextHour}
                </span>
              </div>
            ) : airportFilter === 'BTO' ? (
              <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/35 px-3 py-1.5 text-[11px] text-amber-950 dark:text-amber-100">
                <span className="font-bold">Bandara Budiarto Curug (BTO): </span>
                <span>
                  {bto.operationalStatus} · {bto.runwayInfo} · {bto.linkedRoadCorridor}
                </span>
              </div>
            ) : (
              <div
                className={`rounded-xl border px-3 py-1.5 text-[11px] flex items-start gap-2 ${
                  linkedAlert.level === 'TINGGI'
                    ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-900 dark:text-red-200'
                    : linkedAlert.level === 'PADAT'
                      ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                      : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="font-bold">
                    Simpul Akses {linkedAlert.tollName} &amp; {linkedAlert.corridorName}:{' '}
                    {linkedAlert.level}.{' '}
                  </span>
                  <span>{linkedAlert.reason}</span>
                </div>
              </div>
            )}

            {nextAirportTrain && (
              <div className="rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/30 px-3 py-1.5 text-[11px] text-teal-950 dark:text-teal-100 flex flex-wrap items-center justify-between gap-2">
                <span>
                  <strong>Sinkron Antarmoda Bandara:</strong> {nextAirportTrain.trainNumber} ({nextAirportTrain.actionLabel}) ·{' '}
                  <span className="font-mono font-bold">{nextAirportTrain.timeHhMm} WIB</span>
                </span>
                <span className="text-[10.5px] font-semibold text-teal-700 dark:text-teal-300 tabular-nums">
                  {nextAirportTrain.minutesAway <= 1 ? 'Segera di Stasiun Bandara' : `±${nextAirportTrain.minutesAway} menit lagi`}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Airport & Direction Filter Controls */}
        <div className="px-4 py-2 border-b border-slate-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-stone-900">
          <div
            role="tablist"
            aria-label="Filter bandara Banten"
            className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-stone-800 rounded-lg"
          >
            {(
              [
                {id: 'ALL', label: `Semua Bandara (${snapshot?.scheduleItems.length ?? 0})`},
                {id: 'CGK', label: 'CGK (Soekarno-Hatta)'},
                {id: 'PCB', label: 'PCB (Pondok Cabe)'},
                {id: 'BTO', label: 'BTO (Budiarto Curug)'},
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={airportFilter === t.id}
                onClick={() => setAirportFilter(t.id)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  airportFilter === t.id
                    ? 'bg-white dark:bg-stone-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-stone-800 rounded-lg">
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`px-2 py-1 rounded-md text-[10.5px] font-bold cursor-pointer whitespace-nowrap ${
                  statusFilter === 'all'
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-600 dark:text-stone-300'
                }`}
              >
                Jadwal Harian
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('active')}
                className={`px-2 py-1 rounded-md text-[10.5px] font-bold cursor-pointer whitespace-nowrap ${
                  statusFilter === 'active'
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-600 dark:text-stone-300'
                }`}
              >
                Aktif Udara ({snapshot?.activeFlights.length ?? 0})
              </button>
            </div>

            <select
              aria-label="Filter arah penerbangan"
              value={dirFilter}
              onChange={(e) => setDirFilter(e.target.value as 'ALL' | FlightDirection)}
              className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-stone-800 border border-slate-200 dark:border-stone-700 text-slate-800 dark:text-stone-100"
            >
              <option value="ALL">Semua Arah</option>
              <option value="ARRIVAL">Kedatangan (Arrival)</option>
              <option value="DEPARTURE">Keberangkatan (Departure)</option>
            </select>
          </div>
        </div>

        {/* Flights List */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2">
          {filteredItems.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-500 dark:text-stone-400">
              Tidak ada jadwal penerbangan pada filter ini saat ini.
            </div>
          ) : (
            filteredItems.map(({schedule, live}) => {
              const isArr = schedule.direction === 'ARRIVAL';
              const isHeli = schedule.aircraftCategory === 'HELICOPTER';
              const isPcb = schedule.airportTarget === 'PCB';
              const isBto = schedule.airportTarget === 'BTO';
              const phaseLabel = formatFlightPhaseLabel(schedule.phase, schedule.airportTarget);

              return (
                <div
                  key={schedule.id}
                  className="rounded-xl border border-slate-200 dark:border-stone-700/80 bg-white dark:bg-stone-800/60 p-2.5 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex items-start gap-2.5">
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                        isHeli
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : isPcb
                            ? 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300'
                            : isBto
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                              : isArr
                                ? 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300'
                                : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300'
                      }`}
                    >
                      {isHeli ? (
                        <ReactAircraftIcon
                          category="HELICOPTER"
                          headingDeg={0}
                          size={16}
                          strokeColor="currentColor"
                        />
                      ) : isArr ? (
                        <PlaneLanding className="w-4 h-4" />
                      ) : (
                        <PlaneTakeoff className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap text-xs">
                        <span className="font-extrabold text-slate-900 dark:text-white">
                          {schedule.flightNumber}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-600 dark:text-stone-300">
                          {schedule.airline}
                        </span>
                        <span className="text-[10.5px] font-mono text-slate-500 dark:text-stone-400">
                          · {schedule.callsign} · {schedule.airportTarget} RWY {schedule.runway}
                          {isHeli ? ' · Helikopter' : ''}
                          {live?.source === 'opensky_live' ? ' · Radar Live' : ''}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-stone-300 mt-0.5">
                        {schedule.routeLabel}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 ml-auto">
                    <div className="text-right text-[10.5px]">
                      <div className="font-mono tabular-nums font-bold text-slate-900 dark:text-stone-100">
                        {schedule.estimatedTimeWIB} WIB
                      </div>
                      <div className="text-teal-700 dark:text-teal-300 font-semibold">
                        {phaseLabel}
                        {live ? ` · ${live.altitudeFt.toLocaleString('id-ID')} ft` : ''}
                      </div>
                    </div>
                    {live && onFocusFlight && (
                      <button
                        type="button"
                        onClick={() => {
                          onFocusFlight(live);
                          onClose();
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <Navigation className="w-3 h-3" />
                        <span>Lacak</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
