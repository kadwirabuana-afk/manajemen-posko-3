import React, {useMemo, useState} from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Compass,
  ExternalLink,
  Move,
  Navigation,
  Package,
  Play,
  RefreshCw,
  RotateCcw,
  TrainFront,
  Truck,
  X,
} from 'lucide-react';
import {
  OFFICIAL_RAILWAY_SOURCES,
  formatDistanceKmOrMeters,
  formatEtaText,
  formatSecToHhMm,
  type ActiveTrainPrediction,
  type FreightFieldReportRecord,
  type FreightSimScenario,
  type PjlApproachingAlert,
  type PjlRuntimeState,
  type RailwayPredictionSnapshot,
  type RailwayScheduleSyncStatus,
  type RailwayStation,
  type TrainScheduleTrip,
} from '../lib/bantenRailway';

interface TrainPaletteStyle {
  cabBg: string;
  badgeBg: string;
  stripeColor: string;
  vectorColor: string;
  lightDot: string;
  kindChip: string | null;
  chipBg: string;
}

function getTrainPaletteStyle(
  train: ActiveTrainPrediction,
  focusHighlighted: boolean
): TrainPaletteStyle {
  if (train.serviceType === 'KA_BARANG') {
    return {
      cabBg: 'rgba(180,83,9,0.88)',
      badgeBg: focusHighlighted ? 'rgba(146,64,14,0.96)' : 'rgba(120,53,15,0.86)',
      stripeColor: '#FDE047',
      vectorColor: '#F59E0B',
      lightDot: '#FACC15',
      kindChip: train.isSimulation ? 'SIM · BARANG' : 'KA BARANG',
      chipBg: '#B45309',
    };
  }
  if (train.serviceType === 'LANGSIR_KHUSUS') {
    return {
      cabBg: 'rgba(109,40,217,0.88)',
      badgeBg: focusHighlighted ? 'rgba(180,83,9,0.95)' : 'rgba(91,33,182,0.86)',
      stripeColor: '#FDBA74',
      vectorColor: '#C084FC',
      lightDot: '#F59E0B',
      kindChip: 'KHUSUS · LANGSIR',
      chipBg: '#6D28D9',
    };
  }
  if (train.serviceType === 'KA_BANDARA') {
    return {
      cabBg: 'rgba(15,118,110,0.72)',
      badgeBg: focusHighlighted ? 'rgba(180,83,9,0.92)' : 'rgba(17,94,89,0.76)',
      stripeColor: '#5EEAD4',
      vectorColor: '#2DD4BF',
      lightDot: '#14B8A6',
      kindChip: 'BANDARA',
      chipBg: '#0F766E',
    };
  }
  if (train.serviceType === 'KRL_COMMUTER') {
    return {
      cabBg: 'rgba(220,38,38,0.9)',
      badgeBg: focusHighlighted ? 'rgba(180,83,9,0.95)' : 'rgba(153,27,27,0.92)',
      stripeColor: 'rgba(250,204,21,0.95)',
      vectorColor: '#FACC15',
      lightDot: '#DC2626',
      kindChip: null,
      chipBg: '#B91C1C',
    };
  }
  return {
    cabBg: 'rgba(2,132,199,0.9)',
    badgeBg: focusHighlighted ? 'rgba(180,83,9,0.95)' : 'rgba(7,89,133,0.92)',
    stripeColor: 'rgba(255,255,255,0.95)',
    vectorColor: '#38BDF8',
    lightDot: '#EA580C',
    kindChip: null,
    chipBg: '#0369A1',
  };
}

function createTrainHeadingVector(bearingDeg: number, color: string): HTMLElement {
  const wrap = document.createElement('div');
  wrap.setAttribute('aria-hidden', 'true');
  wrap.className = 'pointer-events-none absolute inset-0 flex items-start justify-center';
  wrap.style.transform = `rotate(${Math.round(bearingDeg)}deg)`;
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

/** React JSX Train Marker (used inside Google Maps AdvancedMarker) */
export function TrainMarkerBadge({
  train,
  isSelected,
  hasAlert = false,
  focusHighlighted = false,
}: {
  train: ActiveTrainPrediction;
  isSelected?: boolean;
  compact?: boolean;
  hasAlert?: boolean;
  focusHighlighted?: boolean;
}) {
  const palette = getTrainPaletteStyle(train, focusHighlighted);
  const borderCol = focusHighlighted
    ? '#FACC15'
    : isSelected
      ? 'rgba(17,24,39,0.85)'
      : train.isFreight
        ? '#FDE047'
        : 'rgba(255,255,255,0.72)';

  return (
    <div
      className={`relative flex flex-col items-center cursor-pointer select-none transition-transform duration-150 translate-y-1/2 ${
        isSelected || focusHighlighted ? 'scale-115 z-30' : 'hover:scale-115'
      }`}
    >
      {/* Stylized Locomotive / Freight / Commuter Front Cab Icon with Heading Vector & Pulse */}
      <div className="relative flex items-center justify-center">
        {focusHighlighted ? (
          <>
            <span
              aria-hidden="true"
              className="focus-target-ring pointer-events-none absolute top-1/2 left-1/2 w-10 h-10 rounded-xl border-2 border-yellow-300 bg-amber-400/25"
            />
            <span
              aria-hidden="true"
              className="focus-target-ring-delay pointer-events-none absolute top-1/2 left-1/2 w-10 h-10 rounded-xl border-2 border-sky-400"
            />
          </>
        ) : (
          (hasAlert || train.status === 'AT_STATION') && (
            <>
              <span
                aria-hidden="true"
                className={`${
                  hasAlert ? 'dishub-pjl-halo-ring' : 'posko-compact-pulse'
                } pointer-events-none absolute top-1/2 left-1/2 w-9 h-9 rounded-xl border-2`}
                style={{
                  borderColor: hasAlert ? '#EF4444' : train.isFreight ? '#F59E0B' : '#34D399',
                  backgroundColor: hasAlert
                    ? 'rgba(239,68,68,0.24)'
                    : train.isFreight
                      ? 'rgba(245,158,11,0.2)'
                      : 'rgba(52,211,153,0.18)',
                }}
              />
              <span
                aria-hidden="true"
                className={`${
                  hasAlert ? 'dishub-pjl-halo-ring-delay' : 'posko-compact-pulse-delay'
                } pointer-events-none absolute top-1/2 left-1/2 w-9 h-9 rounded-xl border`}
                style={{
                  borderColor: hasAlert ? '#FACC15' : train.isFreight ? '#FDE047' : '#34D399',
                }}
              />
            </>
          )
        )}
        {train.status === 'IN_TRANSIT' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-start justify-center z-[6]"
            style={{transform: `rotate(${Math.round(train.bearingDeg)}deg)`}}
          >
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 flex flex-col items-center">
              <div
                className="w-0 h-0 border-l-[3px] border-r-[3px] border-b-[5px] border-l-transparent border-r-transparent"
                style={{borderBottomColor: palette.vectorColor}}
              />
              <div
                className="w-[2px] h-2.5 rounded-full opacity-90"
                style={{backgroundColor: palette.vectorColor}}
              />
            </div>
          </div>
        )}
        <div
          className={`relative z-10 ${
            train.isFreight ? 'w-7.5 h-7.5 rounded-lg' : 'w-7 h-7 rounded-xl'
          } border-2 shadow-sm flex items-center justify-center`}
          style={{
            backgroundColor: palette.cabBg,
            borderColor: focusHighlighted ? '#FACC15' : hasAlert ? '#FACC15' : borderCol,
            boxShadow: focusHighlighted
              ? '0 0 0 4px rgba(250,204,21,0.52), 0 4px 12px rgba(0,0,0,0.3)'
              : isSelected
                ? '0 0 0 3px rgba(250, 204, 21, 0.55), 0 4px 10px rgba(0,0,0,0.28)'
                : hasAlert
                  ? '0 0 8px rgba(239,68,68,0.45)'
                  : '0 2px 5px rgba(15,23,42,0.22)',
          }}
        >
          {train.isFreight ? (
            <svg viewBox="0 0 28 28" className="w-5 h-5 pointer-events-none" aria-hidden="true">
              {/* Heavy Freight Diesel Locomotive + Container Stripe Silhouette */}
              <rect x="4" y="6" width="20" height="14" rx="2.5" fill="rgba(255,255,255,0.9)" />
              <rect x="6" y="8" width="16" height="4.5" rx="1" fill="#1E293B" />
              <path d="M4 14.5 H24 V17.8 H4 Z" fill={palette.stripeColor} />
              <path d="M5 16.2 H23" stroke="#1E293B" strokeWidth="1" strokeDasharray="3 2" />
              <circle cx="8.5" cy="21" r="2" fill="#0F172A" />
              <circle cx="14" cy="21" r="2" fill="#0F172A" />
              <circle cx="19.5" cy="21" r="2" fill="#0F172A" />
              <circle cx="9.5" cy="18.2" r="1.2" fill={palette.lightDot} />
              <circle cx="18.5" cy="18.2" r="1.2" fill={palette.lightDot} />
            </svg>
          ) : (
            <svg viewBox="0 0 28 28" className="w-4.5 h-4.5 pointer-events-none" aria-hidden="true">
              <rect x="6" y="4" width="16" height="17" rx="4" fill="rgba(255,255,255,0.82)" />
              <rect x="8" y="6.5" width="12" height="6" rx="1.5" fill="rgba(15,23,42,0.85)" />
              <path d="M6 15.5 H22 V18.5 H6 Z" fill={palette.stripeColor} />
              <circle cx="10" cy="18.5" r="1.4" fill={palette.lightDot} />
              <circle cx="18" cy="18.5" r="1.4" fill={palette.lightDot} />
              <path
                d="M9 22 L7 25 M19 22 L21 25"
                stroke="rgba(248,250,252,0.85)"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          )}
        </div>
        {train.waitingForCrossing && (
          <span
            aria-label="Menunggu Persilangan"
            title={`${train.crossingStatusText || 'Menunggu Persilangan'}${
              train.crossingOpponentNumber
                ? ` · ${train.trainNumber} vs ${train.crossingOpponentNumber}${
                    train.crossingOpponentDirectionLabel
                      ? ` (${train.crossingOpponentDirectionLabel})`
                      : ''
                  }`
                : ''
            }`}
            className="absolute -top-1.5 -right-1.5 z-20 flex h-4 w-4 items-center justify-center rounded-full border border-white bg-amber-500 text-[9px] font-black leading-none text-white shadow-xs"
          >
            ⇄
          </span>
        )}
      </div>
    </div>
  );
}

/** React JSX Priority Pos PJL Marker (used inside Google Maps AdvancedMarker) */
export function PosPjlMarkerBadge({
  pjl,
  compact = false,
  isSelected,
  isDraggable,
  focusHighlighted = false,
}: {
  pjl: PjlRuntimeState;
  compact?: boolean;
  isSelected?: boolean;
  isDraggable?: boolean;
  focusHighlighted?: boolean;
}) {
  const blinking = pjl.isBlinking;
  const isFreightAlert = Boolean(pjl.hasFreightAlert || pjl.nearestAlert?.isFreight);
  const isDotMode = compact && !blinking && !isSelected && !isDraggable && !focusHighlighted;

  if (isDotMode) {
    return (
      <div
        className="w-[7px] h-[7px] rounded-full bg-amber-400 border-[1.5px] border-white shadow-xs cursor-pointer select-none transition-transform hover:scale-150"
        title={pjl.name}
      />
    );
  }

  return (
    <div
      className={`relative flex flex-col items-center select-none group ${
        isDraggable ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
      }`}
    >
      {focusHighlighted && (
        <>
          <span
            aria-hidden="true"
            className="focus-target-ring pointer-events-none absolute top-1/2 left-1/2 w-8 h-8 rounded-full border-2 border-yellow-300 bg-amber-400/25"
          />
          <span
            aria-hidden="true"
            className="focus-target-ring-delay pointer-events-none absolute top-1/2 left-1/2 w-8 h-8 rounded-full border-2 border-sky-400"
          />
        </>
      )}
      {blinking && !focusHighlighted && (
        <>
          <span
            aria-hidden="true"
            className={`dishub-pjl-halo-ring pointer-events-none absolute top-1/2 left-1/2 w-6 h-6 rounded-full border-2 ${
              isFreightAlert
                ? 'border-amber-500/85 bg-amber-400/30'
                : 'border-red-500/75 bg-amber-400/25'
            }`}
          />
          <span
            aria-hidden="true"
            className="dishub-pjl-halo-ring-delay pointer-events-none absolute top-1/2 left-1/2 w-6 h-6 rounded-full border-2 border-yellow-400/75"
          />
        </>
      )}

      {blinking && pjl.nearestAlert && (
        <div
          className={`relative z-20 mb-0.5 px-1 py-[1px] rounded-md text-white border border-yellow-300/80 shadow-sm text-[8px] font-extrabold whitespace-nowrap banten-alert-blink ${
            isFreightAlert ? 'bg-amber-700/85' : 'bg-red-600/65'
          }`}
        >
          {isFreightAlert ? '🚧' : '⚠️'} {pjl.nearestAlert.trainNumber} ·{' '}
          {formatDistanceKmOrMeters(pjl.nearestAlert.distanceMeters)}
        </div>
      )}

      <div
        className={`relative z-10 flex items-center justify-center rounded-full border shadow-2xs transition-transform ${
          focusHighlighted
            ? 'w-4.5 h-4.5 border-2 border-yellow-300 bg-amber-500 ring-4 ring-yellow-300/65 scale-125'
            : blinking
              ? 'w-4 h-4 border-2 dishub-pjl-danger-blink'
              : isDraggable
                ? 'w-3.5 h-3.5 bg-yellow-400/80 border-sky-600/90 ring-2 ring-sky-400/65'
                : isSelected
                  ? 'w-3.5 h-3.5 bg-yellow-400/90 border-red-600/90 scale-125'
                  : 'w-3 h-3 bg-yellow-400/85 border-amber-700/85 group-hover:scale-125'
        }`}
      >
        {isDraggable && (
          <span className="absolute -top-1.5 -right-1.5 w-3 h-3 rounded-full bg-sky-600/85 text-white border border-white/80 flex items-center justify-center shadow-2xs">
            <Move className="w-2 h-2" />
          </span>
        )}
      </div>

      <div
        className={`relative z-10 mt-0.5 px-1 py-0.2 rounded text-[8.5px] font-bold whitespace-nowrap shadow-2xs border ${
          blinking
            ? isFreightAlert
              ? 'bg-amber-800/80 text-yellow-100 border-yellow-300/80'
              : 'bg-red-700/55 text-yellow-100 border-yellow-300/75'
            : isDraggable
              ? 'bg-sky-700/60 text-white border-sky-300/75'
              : 'bg-amber-50/75 text-amber-950 border-amber-500/65'
        }`}
      >
        {pjl.name.replace(/^PJL\s+/i, 'PJL ')}
      </div>
    </div>
  );
}

/** React JSX Station Dot Marker (used inside Google Maps AdvancedMarker) */
export function RailwayStationMarkerBadge({
  station,
  compact = false,
  isSelected = false,
  isDraggable,
}: {
  station: RailwayStation;
  compact?: boolean;
  isSelected?: boolean;
  isDraggable?: boolean;
}) {
  const isJunction = station.segment === 'JUNCTION';
  const isLokal = station.segment === 'LOKAL_MERAK';
  const isBandara = station.segment === 'KA_BANDARA';
  const isFreight = station.segment === 'KA_BARANG' || station.segment === 'LANGSIR_KHUSUS';
  const isDotMode = compact && !isSelected && !isDraggable;

  const dotColorClass = isJunction
    ? 'bg-purple-700'
    : isBandara
      ? 'bg-teal-700'
      : isFreight
        ? 'bg-amber-700'
        : isLokal
          ? 'bg-sky-600'
          : 'bg-red-600';

  if (isDotMode) {
    return (
      <div
        className={`w-[7px] h-[7px] rounded-full border-[1.5px] border-white shadow-xs cursor-pointer select-none transition-transform hover:scale-150 ${dotColorClass}`}
        title={`Stasiun ${station.name} (${station.code})`}
      />
    );
  }

  return (
    <div
      className={`relative flex flex-col items-center select-none ${
        isDraggable ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
      }`}
    >
      <div
        className={`rounded-full border-2 border-white/75 shadow-2xs ${
          isDraggable ? 'ring-2 ring-sky-500/75 scale-125' : ''
        } ${
          isJunction
            ? 'w-3.5 h-3.5 bg-purple-700/80'
            : isBandara
              ? 'w-3 h-3 bg-teal-700/85'
              : isFreight
                ? 'w-3 h-3 bg-amber-700/85'
                : isLokal
                  ? 'w-2.5 h-2.5 bg-sky-600/80'
                  : 'w-2.5 h-2.5 bg-red-600/80'
        }`}
      />
      <span
        className={`mt-0.5 px-1 rounded text-[8.5px] font-bold border whitespace-nowrap shadow-2xs ${
          isDraggable
            ? 'bg-sky-700/60 text-white border-sky-300/75'
            : 'bg-white/70 text-slate-900 border-slate-400/65'
        }`}
      >
        {station.code}
      </span>
    </div>
  );
}

/** React JSX Field Freight Report Marker (used inside Google Maps AdvancedMarker) */
export function FreightReportMarkerBadge({
  report,
  isSelected = false,
  focusHighlighted = false,
}: {
  report: FreightFieldReportRecord;
  isSelected?: boolean;
  focusHighlighted?: boolean;
}) {
  const isShunting = report.cargoCategory === 'Langsir / Khusus';
  return (
    <div
      className={`relative flex flex-col items-center cursor-pointer select-none transition-transform ${
        isSelected || focusHighlighted ? 'scale-115 z-30' : 'hover:scale-110'
      }`}
    >
      {(report.isActiveAlert || focusHighlighted) && (
        <span
          aria-hidden="true"
          className="dishub-pjl-halo-ring pointer-events-none absolute top-1/2 left-1/2 w-8 h-8 rounded-full border-2 border-amber-400 bg-amber-500/20"
        />
      )}
      <div
        className={`px-1.5 py-[1px] rounded-md border text-[8px] font-extrabold text-white whitespace-nowrap shadow-sm ${
          isShunting
            ? 'bg-violet-700/90 border-amber-300'
            : 'bg-amber-700/90 border-yellow-300'
        }`}
      >
        🚧 {report.trainCode}
      </div>
    </div>
  );
}

/** Safe DOM Element Builders for Leaflet (`L.divIcon`) — zero HTML string interpolation */
export function buildLeafletTrainMarkerElement(
  train: ActiveTrainPrediction,
  isSelected: boolean,
  _compact = false,
  hasAlert = false,
  isFocusHighlighted = false
): HTMLElement {
  const palette = getTrainPaletteStyle(train, isFocusHighlighted);
  const borderCol = isFocusHighlighted
    ? '#FACC15'
    : isSelected
      ? 'rgba(17,24,39,0.85)'
      : train.isFreight
        ? '#FDE047'
        : 'rgba(255,255,255,0.72)';

  const root = document.createElement('div');
  root.className = 'relative w-0 h-0 pointer-events-auto cursor-pointer select-none';

  const wrap = document.createElement('div');
  wrap.className = `absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center transition-transform duration-150 ${
    isSelected || isFocusHighlighted ? 'scale-115' : 'hover:scale-115'
  }`;

  const cabWrap = document.createElement('div');
  cabWrap.className = 'relative flex items-center justify-center';

  if (isFocusHighlighted) {
    const fRing1 = document.createElement('span');
    fRing1.setAttribute('aria-hidden', 'true');
    fRing1.className =
      'focus-target-ring pointer-events-none absolute top-1/2 left-1/2 w-10 h-10 rounded-xl border-2';
    fRing1.style.borderColor = '#FACC15';
    fRing1.style.backgroundColor = 'rgba(250,204,21,0.26)';
    cabWrap.appendChild(fRing1);

    const fRing2 = document.createElement('span');
    fRing2.setAttribute('aria-hidden', 'true');
    fRing2.className =
      'focus-target-ring-delay pointer-events-none absolute top-1/2 left-1/2 w-10 h-10 rounded-xl border-2';
    fRing2.style.borderColor = '#38BDF8';
    cabWrap.appendChild(fRing2);
  } else if (hasAlert || train.status === 'AT_STATION') {
    const ring1 = document.createElement('span');
    ring1.setAttribute('aria-hidden', 'true');
    ring1.className = `${
      hasAlert ? 'dishub-pjl-halo-ring' : 'posko-compact-pulse'
    } pointer-events-none absolute top-1/2 left-1/2 w-9 h-9 rounded-xl border-2`;
    ring1.style.borderColor = hasAlert ? '#EF4444' : train.isFreight ? '#F59E0B' : '#34D399';
    ring1.style.backgroundColor = hasAlert
      ? 'rgba(239,68,68,0.24)'
      : train.isFreight
        ? 'rgba(245,158,11,0.2)'
        : 'rgba(52,211,153,0.18)';
    cabWrap.appendChild(ring1);

    const ring2 = document.createElement('span');
    ring2.setAttribute('aria-hidden', 'true');
    ring2.className = `${
      hasAlert ? 'dishub-pjl-halo-ring-delay' : 'posko-compact-pulse-delay'
    } pointer-events-none absolute top-1/2 left-1/2 w-9 h-9 rounded-xl border`;
    ring2.style.borderColor = hasAlert ? '#FACC15' : train.isFreight ? '#FDE047' : '#34D399';
    cabWrap.appendChild(ring2);
  }

  if (train.status === 'IN_TRANSIT') {
    cabWrap.appendChild(createTrainHeadingVector(train.bearingDeg, palette.vectorColor));
  }

  const cab = document.createElement('div');
  cab.className = `relative z-10 ${
    train.isFreight ? 'w-7.5 h-7.5 rounded-lg' : 'w-7 h-7 rounded-xl'
  } border-2 shadow-sm flex items-center justify-center`;
  cab.style.backgroundColor = palette.cabBg;
  cab.style.borderColor = isFocusHighlighted ? '#FACC15' : hasAlert ? '#FACC15' : borderCol;
  cab.style.boxShadow = isFocusHighlighted
    ? '0 0 0 4px rgba(250,204,21,0.52), 0 4px 12px rgba(0,0,0,0.3)'
    : isSelected
      ? '0 0 0 3px rgba(250, 204, 21, 0.55), 0 4px 10px rgba(0,0,0,0.28)'
      : hasAlert
        ? '0 0 8px rgba(239,68,68,0.45)'
        : '0 2px 5px rgba(15,23,42,0.22)';

  const svgNs = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNs, 'svg');
  svg.setAttribute('viewBox', '0 0 28 28');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', train.isFreight ? 'w-5 h-5 pointer-events-none' : 'w-4.5 h-4.5 pointer-events-none');

  if (train.isFreight) {
    const body = document.createElementNS(svgNs, 'rect');
    body.setAttribute('x', '4');
    body.setAttribute('y', '6');
    body.setAttribute('width', '20');
    body.setAttribute('height', '14');
    body.setAttribute('rx', '2.5');
    body.setAttribute('fill', 'rgba(255,255,255,0.9)');
    svg.appendChild(body);

    const win = document.createElementNS(svgNs, 'rect');
    win.setAttribute('x', '6');
    win.setAttribute('y', '8');
    win.setAttribute('width', '16');
    win.setAttribute('height', '4.5');
    win.setAttribute('rx', '1');
    win.setAttribute('fill', '#1E293B');
    svg.appendChild(win);

    const stripe = document.createElementNS(svgNs, 'path');
    stripe.setAttribute('d', 'M4 14.5 H24 V17.8 H4 Z');
    stripe.setAttribute('fill', palette.stripeColor);
    svg.appendChild(stripe);

    const wheelCoords = ['8.5', '14', '19.5'];
    for (const cx of wheelCoords) {
      const w = document.createElementNS(svgNs, 'circle');
      w.setAttribute('cx', cx);
      w.setAttribute('cy', '21');
      w.setAttribute('r', '2');
      w.setAttribute('fill', '#0F172A');
      svg.appendChild(w);
    }
  } else {
    const body = document.createElementNS(svgNs, 'rect');
    body.setAttribute('x', '6');
    body.setAttribute('y', '4');
    body.setAttribute('width', '16');
    body.setAttribute('height', '17');
    body.setAttribute('rx', '4');
    body.setAttribute('fill', 'rgba(255,255,255,0.82)');
    svg.appendChild(body);

    const win = document.createElementNS(svgNs, 'rect');
    win.setAttribute('x', '8');
    win.setAttribute('y', '6.5');
    win.setAttribute('width', '12');
    win.setAttribute('height', '6');
    win.setAttribute('rx', '1.5');
    win.setAttribute('fill', 'rgba(15,23,42,0.85)');
    svg.appendChild(win);

    const stripe = document.createElementNS(svgNs, 'path');
    stripe.setAttribute('d', 'M6 15.5 H22 V18.5 H6 Z');
    stripe.setAttribute('fill', palette.stripeColor);
    svg.appendChild(stripe);

    const lightL = document.createElementNS(svgNs, 'circle');
    lightL.setAttribute('cx', '10');
    lightL.setAttribute('cy', '18.5');
    lightL.setAttribute('r', '1.4');
    lightL.setAttribute('fill', palette.lightDot);
    svg.appendChild(lightL);

    const lightR = document.createElementNS(svgNs, 'circle');
    lightR.setAttribute('cx', '18');
    lightR.setAttribute('cy', '18.5');
    lightR.setAttribute('r', '1.4');
    lightR.setAttribute('fill', palette.lightDot);
    svg.appendChild(lightR);
  }

  cab.appendChild(svg);
  cabWrap.appendChild(cab);
  if (train.waitingForCrossing) {
    const crossBadge = document.createElement('span');
    crossBadge.setAttribute('aria-label', 'Menunggu Persilangan');
    const oppInfo = train.crossingOpponentNumber
      ? ` · ${train.trainNumber} vs ${train.crossingOpponentNumber}${
          train.crossingOpponentDirectionLabel ? ` (${train.crossingOpponentDirectionLabel})` : ''
        }`
      : '';
    crossBadge.setAttribute('title', `${train.crossingStatusText || 'Menunggu Persilangan'}${oppInfo}`);
    crossBadge.className =
      'absolute -top-1.5 -right-1.5 z-20 flex h-4 w-4 items-center justify-center rounded-full border border-white bg-amber-500 text-[9px] font-black leading-none text-white shadow-xs';
    crossBadge.textContent = '⇄';
    cabWrap.appendChild(crossBadge);
  }
  wrap.appendChild(cabWrap);
  root.appendChild(wrap);
  return root;
}

export function buildLeafletPosPjlElement(
  pjl: PjlRuntimeState,
  compact: boolean,
  isSelected: boolean,
  isDraggable = false,
  isFocusHighlighted = false
): HTMLElement {
  const blinking = pjl.isBlinking;
  const isFreightAlert = Boolean(pjl.hasFreightAlert || pjl.nearestAlert?.isFreight);
  const isDotMode = compact && !blinking && !isSelected && !isDraggable && !isFocusHighlighted;
  const root = document.createElement('div');
  root.className = `relative w-0 h-0 pointer-events-auto select-none group ${
    isDraggable ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
  }`;

  if (isDotMode) {
    const dot = document.createElement('div');
    dot.className =
      'absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 w-[7px] h-[7px] rounded-full bg-amber-400 border-[1.5px] border-white shadow-xs transition-transform hover:scale-150';
    root.appendChild(dot);
    return root;
  }

  const wrap = document.createElement('div');
  wrap.className =
    'absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center';

  if (isFocusHighlighted) {
    const ring1 = document.createElement('span');
    ring1.setAttribute('aria-hidden', 'true');
    ring1.className =
      'focus-target-ring pointer-events-none absolute top-1/2 left-1/2 w-8 h-8 rounded-full border-2 border-yellow-300 bg-amber-400/25';
    wrap.appendChild(ring1);

    const ring2 = document.createElement('span');
    ring2.setAttribute('aria-hidden', 'true');
    ring2.className =
      'focus-target-ring-delay pointer-events-none absolute top-1/2 left-1/2 w-8 h-8 rounded-full border-2 border-sky-400';
    wrap.appendChild(ring2);
  } else if (blinking) {
    const ring1 = document.createElement('span');
    ring1.setAttribute('aria-hidden', 'true');
    ring1.className = `dishub-pjl-halo-ring pointer-events-none absolute top-1/2 left-1/2 w-6 h-6 rounded-full border-2 ${
      isFreightAlert ? 'border-amber-500/85 bg-amber-400/30' : 'border-red-500/75 bg-amber-400/25'
    }`;
    wrap.appendChild(ring1);

    const ring2 = document.createElement('span');
    ring2.setAttribute('aria-hidden', 'true');
    ring2.className =
      'dishub-pjl-halo-ring-delay pointer-events-none absolute top-1/2 left-1/2 w-6 h-6 rounded-full border-2 border-yellow-400/75';
    wrap.appendChild(ring2);
  }

  if (blinking && pjl.nearestAlert) {
    const warn = document.createElement('div');
    warn.className = `relative z-20 mb-0.5 px-1 py-[1px] rounded-md text-white border border-yellow-300/80 shadow-sm text-[8px] font-extrabold whitespace-nowrap banten-alert-blink ${
      isFreightAlert ? 'bg-amber-700/85' : 'bg-red-600/65'
    }`;
    warn.textContent = `${isFreightAlert ? '🚧' : '⚠️'} ${pjl.nearestAlert.trainNumber} · ${formatDistanceKmOrMeters(
      pjl.nearestAlert.distanceMeters
    )}`;
    wrap.appendChild(warn);
  }

  const dot = document.createElement('div');
  dot.className = `relative z-10 flex items-center justify-center rounded-full border shadow-2xs transition-transform ${
    isFocusHighlighted
      ? 'w-4.5 h-4.5 border-2 border-yellow-300 bg-amber-500 ring-4 ring-yellow-300/65 scale-125'
      : blinking
        ? 'w-4 h-4 border-2 dishub-pjl-danger-blink'
        : isDraggable
          ? 'w-3.5 h-3.5 bg-yellow-400/80 border-sky-600/90 ring-2 ring-sky-400/65'
          : isSelected
            ? 'w-3.5 h-3.5 bg-yellow-400/90 border-red-600/90 scale-125'
            : 'w-3 h-3 bg-yellow-400/85 border-amber-700/85 group-hover:scale-125'
  }`;
  wrap.appendChild(dot);

  const lbl = document.createElement('div');
  lbl.className = `relative z-10 mt-0.5 px-1 rounded text-[8px] font-bold whitespace-nowrap shadow-2xs border ${
    isFocusHighlighted
      ? 'bg-amber-700/85 text-yellow-100 border-yellow-300'
      : blinking
        ? isFreightAlert
          ? 'bg-amber-800/80 text-yellow-100 border-yellow-300/80'
          : 'bg-red-700/55 text-yellow-100 border-yellow-300/75'
        : isDraggable
          ? 'bg-sky-700/60 text-white border-sky-300/75'
          : 'bg-amber-50/75 text-amber-950 border-amber-500/65'
  }`;
  lbl.textContent = isDraggable ? `✥ ${pjl.name}` : pjl.name;
  wrap.appendChild(lbl);

  root.appendChild(wrap);
  return root;
}

export function buildLeafletStationElement(
  station: RailwayStation,
  isDraggable = false,
  compact = false,
  isSelected = false
): HTMLElement {
  const isJunction = station.segment === 'JUNCTION';
  const isLokal = station.segment === 'LOKAL_MERAK';
  const isBandara = station.segment === 'KA_BANDARA';
  const isFreight = station.segment === 'KA_BARANG' || station.segment === 'LANGSIR_KHUSUS';
  const isDotMode = compact && !isSelected && !isDraggable;
  const root = document.createElement('div');
  root.className = `relative w-0 h-0 pointer-events-auto select-none ${
    isDraggable ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
  }`;

  const colorDot = isJunction
    ? 'bg-purple-700'
    : isBandara
      ? 'bg-teal-700'
      : isFreight
        ? 'bg-amber-700'
        : isLokal
          ? 'bg-sky-600'
          : 'bg-red-600';

  if (isDotMode) {
    const dot = document.createElement('div');
    dot.className = `absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 w-[7px] h-[7px] rounded-full border-[1.5px] border-white shadow-xs transition-transform hover:scale-150 ${colorDot}`;
    root.appendChild(dot);
    return root;
  }

  const wrap = document.createElement('div');
  wrap.className =
    'absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center';

  const dot = document.createElement('div');
  dot.className = `rounded-full border-2 border-white/75 shadow-2xs ${
    isDraggable ? 'ring-2 ring-sky-500/75 scale-125' : ''
  } ${
    isJunction
      ? 'w-3.5 h-3.5 bg-purple-700/80'
      : isBandara
        ? 'w-3 h-3 bg-teal-700/85'
        : isFreight
          ? 'w-3 h-3 bg-amber-700/85'
          : isLokal
            ? 'w-2.5 h-2.5 bg-sky-600/80'
            : 'w-2.5 h-2.5 bg-red-600/80'
  }`;
  wrap.appendChild(dot);

  const label = document.createElement('span');
  label.className = `mt-0.5 px-1 rounded text-[8.5px] font-bold border whitespace-nowrap shadow-2xs ${
    isDraggable
      ? 'bg-sky-700/60 text-white border-sky-300/75'
      : 'bg-white/70 text-slate-900 border-slate-400/65'
  }`;
  label.textContent = isDraggable ? `✥ ${station.code}` : station.code;
  wrap.appendChild(label);

  root.appendChild(wrap);
  return root;
}

export function buildLeafletFreightReportElement(
  report: FreightFieldReportRecord,
  isSelected = false,
  isFocusHighlighted = false
): HTMLElement {
  const isShunting = report.cargoCategory === 'Langsir / Khusus';
  const root = document.createElement('div');
  root.className = 'relative w-0 h-0 pointer-events-auto cursor-pointer select-none';

  const wrap = document.createElement('div');
  wrap.className = `absolute left-0 top-0 -translate-x-1/2 -translate-y-full flex flex-col items-center transition-transform ${
    isSelected || isFocusHighlighted ? 'scale-115' : 'hover:scale-110'
  }`;

  if (report.isActiveAlert || isFocusHighlighted) {
    const ring = document.createElement('span');
    ring.setAttribute('aria-hidden', 'true');
    ring.className =
      'dishub-pjl-halo-ring pointer-events-none absolute top-1/2 left-1/2 w-8 h-8 rounded-full border-2 border-amber-400 bg-amber-500/20';
    wrap.appendChild(ring);
  }

  const pill = document.createElement('div');
  pill.className = `relative z-10 px-1.5 py-[1px] rounded-md border text-[8px] font-extrabold text-white whitespace-nowrap shadow-sm ${
    isShunting ? 'bg-violet-700/90 border-amber-300' : 'bg-amber-700/90 border-yellow-300'
  }`;
  pill.textContent = `🚧 ${report.trainCode}`;
  wrap.appendChild(pill);

  root.appendChild(wrap);
  return root;
}

/** Shared Popup / InfoWindow Content for Train Marker Click */
export function TrainPopupCard({train}: {train: ActiveTrainPrediction}) {
  const headerBadgeClass =
    train.serviceType === 'KA_BARANG'
      ? 'bg-amber-700'
      : train.serviceType === 'LANGSIR_KHUSUS'
        ? 'bg-violet-700'
        : train.serviceType === 'KA_BANDARA'
          ? 'bg-teal-700'
          : train.serviceType === 'KRL_COMMUTER'
            ? 'bg-red-700'
            : 'bg-sky-700';

  const iconColor =
    train.serviceType === 'KA_BARANG'
      ? 'text-amber-600'
      : train.serviceType === 'LANGSIR_KHUSUS'
        ? 'text-violet-600'
        : train.serviceType === 'KA_BANDARA'
          ? 'text-teal-600'
          : train.serviceType === 'KRL_COMMUTER'
            ? 'text-red-600'
            : 'text-sky-600';

  return (
    <div className="p-1 w-[260px] sm:w-[285px] space-y-2 text-slate-900">
      <div className="flex items-center justify-between gap-1.5 pr-4 flex-wrap">
        <div className="flex items-center gap-1">
          <span className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold text-white ${headerBadgeClass}`}>
            {train.trainNumber}
          </span>
          {train.simulationTag && (
            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[9.5px] font-extrabold">
              {train.simulationTag}
            </span>
          )}
        </div>
        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
            train.status === 'IN_TRANSIT'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : train.status === 'AT_STATION'
                ? 'bg-amber-50 text-amber-800 border-amber-200'
                : 'bg-slate-100 text-slate-700 border-slate-200'
          }`}
        >
          {train.waitingForCrossing
            ? 'Menunggu Persilangan'
            : train.status === 'IN_TRANSIT'
              ? 'Berjalan'
              : train.status === 'AT_STATION'
                ? 'Berhenti / Langsir'
                : 'Dijadwalkan'}
        </span>
      </div>

      <div>
        <div className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
          {train.isFreight ? (
            <Package className={`w-4 h-4 shrink-0 ${iconColor}`} />
          ) : (
            <TrainFront className={`w-4 h-4 shrink-0 ${iconColor}`} />
          )}
          <span>{train.trainName}</span>
        </div>
        <div className="text-xs font-semibold text-slate-600 mt-0.5 flex items-center flex-wrap gap-1">
          <span>{train.originName}</span>
          <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" />
          <span>{train.destinationName}</span>
          <span className="ml-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
            {train.directionLabel}
          </span>
        </div>
        {(train.serviceType === 'LOKAL_MERAK' || train.serviceType === 'KRL_COMMUTER') && (
          <div className="text-[10px] text-slate-500 mt-0.5">
            {train.serviceType === 'LOKAL_MERAK'
              ? 'Jalur tunggal (single track) · Transit KRL di St. Rangkasbitung'
              : 'Jalur ganda (double track) · Transit KA Lokal Merak di St. Rangkasbitung'}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-1.5 bg-slate-50 border border-slate-200 rounded-xl p-2 text-[11px]">
        <div>
          <div className="text-slate-500 text-[10px]">
            {train.isFreight ? 'Titik / PJL Berikutnya' : 'Stasiun Berikutnya'}
          </div>
          <div className="font-bold text-slate-900 truncate">{train.nextStationName}</div>
        </div>
        <div>
          <div className="text-slate-500 text-[10px]">ETA Titik Berikut</div>
          <div className="font-bold text-sky-700 font-mono tabular-nums flex items-center gap-1">
            <Clock className="w-3 h-3 shrink-0" />
            {formatEtaText(train.nextStationEtaSec)}
          </div>
        </div>
        <div>
          <div className="text-slate-500 text-[10px]">Kecepatan Est.</div>
          <div className="font-bold text-slate-900 font-mono tabular-nums flex items-center gap-1">
            <Compass className="w-3 h-3 text-emerald-600 shrink-0" />
            {train.status === 'IN_TRANSIT' ? `~${train.estimatedSpeedKmh} km/jam` : '0 km/jam'}
          </div>
        </div>
        <div>
          <div className="text-slate-500 text-[10px]">
            {train.cargoCategory ? 'Muatan / Kategori' : 'Jadwal Relasi'}
          </div>
          <div className="font-semibold text-slate-800 truncate">
            {train.cargoCategory || `${train.departureTimeText}–${train.arrivalTimeText}`}
          </div>
        </div>
      </div>

      {train.isFreight && train.roadQueueEstimate && (
        <div className="rounded-lg bg-amber-50 border border-amber-200 p-2 text-[11px] text-amber-950 flex items-start gap-1.5">
          <Truck className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">Dampak Perlintasan ({train.roadQueueEstimate.severity}):</div>
            <div className="text-[10.5px]">{train.roadQueueEstimate.summaryText}</div>
          </div>
        </div>
      )}

      {train.waitingForCrossing && train.crossingStatusText && (
        <div className="rounded-lg bg-amber-50 border border-amber-300 px-2 py-1.5 text-[11px] text-amber-950 flex items-start gap-1.5">
          <span
            aria-hidden="true"
            className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-amber-500 text-[9.5px] font-black leading-none text-white mt-0.5"
          >
            ⇄
          </span>
          <div className="min-w-0">
            <div className="font-bold">{train.crossingStatusText}</div>
            {train.crossingOpponentNumber && (
              <div className="text-[10.5px] text-amber-900">
                {train.trainNumber} vs {train.crossingOpponentNumber}
                {train.crossingOpponentDirectionLabel
                  ? ` (${train.crossingOpponentDirectionLabel})`
                  : ''}
              </div>
            )}
            {(train.holdStationId || train.blockingTrainId || train.merakDirection) && (
              <div className="mt-1 rounded bg-amber-100/80 border border-amber-200 px-1.5 py-0.5 font-mono text-[9.5px] text-amber-900 break-all">
                holdStationId: {train.holdStationId || '-'} · blockingTrainId:{' '}
                {train.blockingTrainId || '-'}
                {train.crossingBlockId ? ` · petak: ${train.crossingBlockId}` : ''}
                {train.merakDirection ? ` · ${train.merakDirection}` : ''}
              </div>
            )}
          </div>
        </div>
      )}

      {train.currentStationName && !train.waitingForCrossing && (
        <div className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1">
          Posisi saat ini: Berhenti di {train.currentStationName}
        </div>
      )}
    </div>
  );
}

/** Shared Popup / InfoWindow Content for Priority Pos PJL Click */
export function PosPjlPopupCard({
  pjl,
  isAdmin,
  onResetOverride,
  onOpenQuickFreightReport,
}: {
  pjl: PjlRuntimeState;
  isAdmin?: boolean;
  onResetOverride?: () => void;
  onOpenQuickFreightReport?: (pjl: PjlRuntimeState) => void;
}) {
  const isFreightAlert = Boolean(pjl.hasFreightAlert || pjl.nearestAlert?.isFreight);
  return (
    <div className="p-1 w-[260px] sm:w-[290px] space-y-2 text-slate-900">
      <div className="flex items-center justify-between gap-2 pr-4">
        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${
            pjl.isBlinking
              ? isFreightAlert
                ? 'bg-amber-600 text-white border-amber-700 banten-alert-blink'
                : 'bg-red-600 text-white border-red-700 banten-alert-blink'
              : 'bg-amber-100 text-amber-900 border-amber-300'
          }`}
        >
          {pjl.isBlinking
            ? isFreightAlert
              ? '🚧 KA BARANG / LANGSIRAN'
              : '⚠️ KERETA MENDEKAT'
            : 'PERLINTASAN SEBIDANG'}
        </span>
      </div>

      <div>
        <div className="text-sm font-bold text-slate-900 flex items-center gap-1.5 flex-wrap">
          <span>{pjl.name}</span>
          {pjl.isOverridden && (
            <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 text-[9px] font-bold">
              Geotag Disesuaikan
            </span>
          )}
        </div>
        <div className="text-xs text-slate-600">
          {pjl.region} ·{' '}
          {pjl.corridorGroup === 'TANGERANG_BANDARA'
            ? 'Koridor Tangerang – SHIA'
            : pjl.corridorGroup === 'CABANG_INDUSTRI'
              ? 'Cabang Industri Cigading'
              : 'Jalur Kereta Banten'}
        </div>
      </div>

      {pjl.approachingAlerts.length > 0 ? (
        <div className="space-y-1.5 pt-1 border-t border-slate-200 max-h-48 overflow-y-auto pr-0.5">
          <div className="text-[11px] font-bold text-red-700">
            Kereta Mendekati Perlintasan ({pjl.approachingAlerts.length}):
          </div>
          {pjl.approachingAlerts.map((al) => (
            <div
              key={al.id}
              className={`rounded-lg border p-2 text-[11px] space-y-1 ${
                al.isFreight || al.isFieldReport
                  ? 'bg-amber-50 border-amber-300'
                  : 'bg-red-50 border-red-200'
              }`}
            >
              <div className="font-bold text-slate-900 flex items-center justify-between gap-1">
                <span className="truncate">
                  {al.trainNumber} ({al.cargoCategory || al.trainName})
                </span>
                <span className="text-[9.5px] bg-white px-1.5 py-0.5 rounded border border-slate-200 shrink-0">
                  {al.directionLabel}
                </span>
              </div>
              <div className="text-red-800 font-mono tabular-nums text-[10.5px]">
                {al.isFieldReport
                  ? `Laporan Lapangan (${al.reporterLabel || 'Petugas'})`
                  : `Jarak: ${formatDistanceKmOrMeters(al.distanceMeters)} · ETA: ${formatEtaText(al.etaSeconds)}`}
              </div>
              {al.roadQueueEstimate && (
                <div className="text-[10px] font-semibold text-amber-900 bg-white/80 rounded px-1.5 py-0.5 border border-amber-200">
                  {al.roadQueueEstimate.summaryText}
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-2 text-[11px] text-emerald-900 font-medium">
          Tidak ada kereta dalam radius peringatan 1.500 m / ETA 2 menit di depan pos.
        </div>
      )}

      {onOpenQuickFreightReport && (
        <button
          type="button"
          onClick={() => onOpenQuickFreightReport(pjl)}
          className="w-full py-1.5 px-2.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
        >
          <Package className="w-3.5 h-3.5 shrink-0" />
          <span>Catat KA Barang / Langsiran</span>
        </button>
      )}

      <div className="flex items-center justify-between gap-2 text-[10px] font-mono tabular-nums text-slate-500 pt-1 border-t border-slate-200">
        <span>
          {pjl.lat.toFixed(5)}, {pjl.lng.toFixed(5)}
        </span>
        {isAdmin && pjl.isOverridden && onResetOverride && (
          <button
            type="button"
            onClick={onResetOverride}
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-sans font-semibold cursor-pointer"
          >
            <RotateCcw className="w-2.5 h-2.5" />
            Reset
          </button>
        )}
      </div>
    </div>
  );
}

/** Shared Popup / InfoWindow Content for Officer Freight Field Report Marker Click */
export function FreightReportPopupCard({
  report,
  onOpenQuickFreightReport,
}: {
  report: FreightFieldReportRecord;
  onOpenQuickFreightReport?: () => void;
}) {
  const isShunting = report.cargoCategory === 'Langsir / Khusus';
  return (
    <div className="p-1 w-[260px] sm:w-[285px] space-y-2 text-slate-900">
      <div className="flex items-center justify-between gap-2 pr-4">
        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold text-white ${
            isShunting ? 'bg-violet-700' : 'bg-amber-700'
          }`}
        >
          {isShunting ? 'LANGSIR / KHUSUS' : 'LAPORAN KA BARANG'}
        </span>
        <span className="text-[10px] font-semibold text-slate-500">{report.relativeTimeText}</span>
      </div>

      <div>
        <div className="text-sm font-extrabold text-slate-900">
          {report.trainCode} · {report.cargoCategory}
        </div>
        <div className="text-xs font-semibold text-slate-600">
          {report.pjlName} · Arah {report.directionText}
        </div>
      </div>

      <div className="rounded-lg bg-amber-50 border border-amber-200 p-2 text-[11px] space-y-1">
        <div className="font-bold text-amber-950 flex items-center gap-1">
          <Truck className="w-3.5 h-3.5 text-amber-700 shrink-0" />
          <span>Dampak Jalan ({report.queueImpact.severity})</span>
        </div>
        <div className="text-amber-900 font-medium">{report.queueImpact.summaryText}</div>
      </div>

      <div className="text-[11px] text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-2">
        {report.notes}
      </div>

      <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500 pt-1 border-t border-slate-200">
        <span className="truncate">
          Pelapor: <strong>{report.senderLabel}</strong> ({report.poskoCode})
        </span>
        {onOpenQuickFreightReport && (
          <button
            type="button"
            onClick={onOpenQuickFreightReport}
            className="px-2 py-0.5 rounded bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer shrink-0"
          >
            Update
          </button>
        )}
      </div>
    </div>
  );
}

/** Shared Popup / InfoWindow Content for Station Marker Click */
export function StationPopupCard({
  station,
  isAdmin,
  onResetOverride,
}: {
  station: RailwayStation;
  isAdmin?: boolean;
  onResetOverride?: () => void;
}) {
  return (
    <div className="p-1 w-[240px] space-y-2 text-slate-900">
      <div className="flex items-center justify-between gap-2 pr-4">
        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-bold text-white ${
            station.segment === 'JUNCTION'
              ? 'bg-purple-700'
              : station.segment === 'KA_BANDARA'
                ? 'bg-teal-700'
                : station.segment === 'KA_BARANG'
                  ? 'bg-amber-700'
                  : station.segment === 'LOKAL_MERAK'
                    ? 'bg-sky-700'
                    : 'bg-red-700'
          }`}
        >
          Stasiun {station.code}
        </span>
        {station.isOverridden && (
          <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 text-[9px] font-bold">
            Geotag Admin
          </span>
        )}
      </div>
      <div>
        <div className="text-sm font-bold text-slate-900">Stasiun {station.name}</div>
        <div className="text-xs text-slate-600">
          {station.corridorGroup === 'TANGERANG_BANDARA'
            ? station.segment === 'KA_BANDARA'
              ? 'Stasiun KA Bandara Soekarno-Hatta (SHIA)'
              : 'Koridor Tangerang – Batu Ceper – Bandara'
            : station.corridorGroup === 'CABANG_INDUSTRI'
              ? 'Terminal / Stabling KA Barang Industri Cigading'
              : station.segment === 'JUNCTION'
                ? 'Simpul Transit KRL & KA Lokal Merak'
                : station.segment === 'LOKAL_MERAK'
                  ? 'Segmen KA Lokal Merak'
                  : 'Segmen KRL Commuter Line Green Line'}
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 text-[10px] font-mono tabular-nums text-slate-500 pt-1 border-t border-slate-200">
        <span>
          {station.lat.toFixed(5)}, {station.lng.toFixed(5)} · KM{' '}
          {(station.routeMeters / 1000).toFixed(1)}
        </span>
        {isAdmin && station.isOverridden && onResetOverride && (
          <button
            type="button"
            onClick={onResetOverride}
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-sans font-semibold cursor-pointer"
          >
            <RotateCcw className="w-2.5 h-2.5" />
            Reset
          </button>
        )}
      </div>
    </div>
  );
}

/** Floating Responsive Pos PJL Warning Alert Banner / Toast */
export function PjlApproachingBanner({
  alerts,
  onFocusAlert,
  dismissedIds,
  onDismissAlert,
  compact = false,
}: {
  alerts: PjlApproachingAlert[];
  onFocusAlert?: (alert: PjlApproachingAlert) => void;
  dismissedIds?: Set<string>;
  onDismissAlert?: (alertId: string) => void;
  compact?: boolean;
}) {
  const visible = dismissedIds
    ? alerts.filter((a) => !dismissedIds.has(a.id))
    : alerts;
  if (visible.length === 0) return null;

  const primary = visible[0];
  const isFreight = Boolean(primary.isFreight || primary.isFieldReport);

  return (
    <div
      role="alert"
      aria-live="assertive"
      className={`pointer-events-auto rounded-2xl border-2 border-yellow-300 ${
        isFreight
          ? 'bg-gradient-to-r from-amber-700 via-orange-600 to-slate-800'
          : 'bg-gradient-to-r from-red-700 via-red-600 to-orange-600'
      } text-white shadow-xl backdrop-blur-md ${
        compact ? 'px-3 py-2 text-[11px]' : 'px-3.5 py-2 text-xs'
      }`}
    >
      <div className="flex items-start sm:items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onFocusAlert?.(primary)}
          className="flex-1 min-w-0 text-left flex items-start sm:items-center gap-2 cursor-pointer group"
        >
          <span className="w-6 h-6 rounded-lg bg-yellow-300 text-red-900 flex items-center justify-center shrink-0 banten-alert-blink">
            <AlertTriangle className="w-4 h-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="font-extrabold leading-snug text-yellow-100 group-hover:underline">
              {primary.bannerText}
            </div>
            {primary.roadQueueEstimate && (
              <div className="text-[10px] font-semibold text-amber-100/95 truncate">
                {primary.roadQueueEstimate.summaryText}
              </div>
            )}
            {visible.length > 1 && (
              <div className="text-[10px] font-semibold text-yellow-200/95 mt-0.5 truncate">
                +{visible.length - 1} peringatan Pos PJL lain aktif:{' '}
                {visible
                  .slice(1, 3)
                  .map((a) => `${a.trainNumber} → ${a.pjlName}`)
                  .join(' · ')}
              </div>
            )}
          </div>
          <span className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-[10px] font-bold shrink-0">
            <Navigation className="w-3 h-3" />
            Fokus PJL
          </span>
        </button>

        {onDismissAlert && (
          <button
            type="button"
            onClick={() => onDismissAlert(primary.id)}
            aria-label="Tutup peringatan Pos PJL sementara"
            className="p-1 rounded-lg bg-white/10 hover:bg-white/25 text-white shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}

/** Official KAI, Tangerang Corridor & Freight Simulation Schedule Drawer/Modal */
export function OfficialRailwayScheduleModal({
  open,
  onClose,
  snapshot,
  syncStatus,
  onRefreshSync,
  onFocusTrain,
  freightSimEnabled = true,
  onToggleFreightSim,
  freightSimScenario = 'ALL_SIM',
  onChangeFreightScenario,
  onOpenQuickFreightReport,
  isPublicReadOnly = false,
}: {
  open: boolean;
  onClose: () => void;
  snapshot: RailwayPredictionSnapshot;
  syncStatus: RailwayScheduleSyncStatus;
  onRefreshSync: () => Promise<void>;
  onFocusTrain?: (train: ActiveTrainPrediction) => void;
  freightSimEnabled?: boolean;
  onToggleFreightSim?: (next: boolean) => void;
  freightSimScenario?: FreightSimScenario;
  onChangeFreightScenario?: (scenario: FreightSimScenario) => void;
  onOpenQuickFreightReport?: () => void;
  isPublicReadOnly?: boolean;
}) {
  const [tab, setTab] = useState<'lokal' | 'krl' | 'barang' | 'tangerang'>('lokal');

  const activeByTripId = useMemo(() => {
    const m = new Map<string, ActiveTrainPrediction>();
    for (const tr of snapshot.activeTrains) m.set(tr.tripId, tr);
    return m;
  }, [snapshot.activeTrains]);

  const lokalTrips = useMemo<TrainScheduleTrip[]>(
    () => snapshot.allTrips.filter((t) => t.serviceType === 'LOKAL_MERAK'),
    [snapshot.allTrips]
  );

  const krlTrips = useMemo<TrainScheduleTrip[]>(
    () => snapshot.allTrips.filter((t) => t.serviceType === 'KRL_COMMUTER'),
    [snapshot.allTrips]
  );

  const freightActiveTrains = useMemo<ActiveTrainPrediction[]>(
    () => snapshot.activeTrains.filter((t) => t.isFreight),
    [snapshot.activeTrains]
  );

  const tangerangActiveTrains = useMemo<ActiveTrainPrediction[]>(
    () => snapshot.activeTrains.filter((t) => t.corridorGroup === 'TANGERANG_BANDARA'),
    [snapshot.activeTrains]
  );

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white dark:bg-[#1B1B20] border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <TrainFront className="w-5 h-5 text-[#EA580C] shrink-0" />
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                Pemantauan Kereta Api Banten, Tangerang &amp; Simulasi KA Barang
              </h3>
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                {syncStatus.scheduleVersion}
              </span>
              <span>·</span>
              <span>Sinkronisasi: {syncStatus.lastCheckedAt}</span>
              <span>·</span>
              <span className="font-mono">{snapshot.wibTimeText}</span>
              <span>·</span>
              <span className="text-sky-700 dark:text-sky-300 font-semibold">
                Sinkron WIB dgn Laut &amp; Udara
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {onOpenQuickFreightReport && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenQuickFreightReport();
                }}
                className="px-2.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Package className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Lapor KA Barang</span>
              </button>
            )}
            <button
              type="button"
              disabled={syncStatus.isSyncing}
              onClick={() => void onRefreshSync()}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-[#EA580C] ${syncStatus.isSyncing ? 'animate-spin' : ''}`}
              />
              <span className="hidden sm:inline">Sinkronkan</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup jadwal resmi kereta"
              className="p-1.5 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="px-5 py-2.5 bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setTab('lokal')}
              className={`px-2.5 py-1.5 rounded-xl font-bold transition-colors cursor-pointer ${
                tab === 'lokal'
                  ? 'bg-sky-700 text-white'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700'
              }`}
            >
              KA Lokal Merak ({lokalTrips.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('krl')}
              className={`px-2.5 py-1.5 rounded-xl font-bold transition-colors cursor-pointer ${
                tab === 'krl'
                  ? 'bg-red-700 text-white'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700'
              }`}
            >
              KRL Green ({krlTrips.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('tangerang')}
              className={`px-2.5 py-1.5 rounded-xl font-bold transition-colors cursor-pointer ${
                tab === 'tangerang'
                  ? 'bg-teal-700 text-white'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700'
              }`}
            >
              Koridor Tangerang ({tangerangActiveTrains.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('barang')}
              className={`px-2.5 py-1.5 rounded-xl font-bold transition-colors cursor-pointer ${
                tab === 'barang'
                  ? 'bg-amber-700 text-white'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700'
              }`}
            >
              KA Barang &amp; Sim ({freightActiveTrains.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(syncStatus.officialLinks || OFFICIAL_RAILWAY_SOURCES).slice(0, 2).map((src) => (
              <a
                key={src.url}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-slate-800 hover:bg-amber-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-[10.5px] font-semibold text-sky-700 dark:text-sky-400"
              >
                <span>{src.label.split('·')[0].trim()}</span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-2.5">
          {!isPublicReadOnly && tab === 'barang' && (
            <div className="rounded-2xl border border-amber-200 dark:border-amber-900 bg-amber-50/75 dark:bg-amber-950/25 p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-extrabold text-amber-950 dark:text-amber-200 flex items-center gap-1.5">
                    <Play className="w-3.5 h-3.5 text-amber-600" />
                    Kontrol Simulasi KA Barang &amp; Pergerakan Khusus
                  </div>
                  <div className="text-[11px] text-amber-800 dark:text-amber-300">
                    Aktifkan simulasi lintasan Krenceng–Cigading, Rangkasbitung–Merak, dan Poris–Batu Ceper–Bandara Soetta.
                  </div>
                </div>
                {onToggleFreightSim && (
                  <button
                    type="button"
                    onClick={() => onToggleFreightSim(!freightSimEnabled)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold cursor-pointer transition-colors ${
                      freightSimEnabled
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {freightSimEnabled ? 'Simulasi Aktif' : 'Simulasi Nonaktif'}
                  </button>
                )}
              </div>

              {onChangeFreightScenario && freightSimEnabled && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {(
                    [
                      {id: 'ALL_SIM', label: 'Semua Simulasi'},
                      {id: 'UJI_COBA', label: 'Uji Coba & Peti Kemas'},
                      {id: 'LANGSIRAN_KHUSUS', label: 'Khusus / Langsiran'},
                    ] as const
                  ).map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => onChangeFreightScenario(sc.id)}
                      className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold border cursor-pointer ${
                        freightSimScenario === sc.id
                          ? 'bg-amber-700 text-white border-amber-800'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-amber-200 dark:border-amber-800'
                      }`}
                    >
                      {sc.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
            {tab === 'tangerang'
              ? 'Visualisasi relasi aktif Koridor Tangerang & KA Bandara Soekarno-Hatta (Bandara Soetta → Batu Ceper → Duri → Tanah Abang).'
              : tab === 'barang'
                ? 'Pergerakan simulasi KA Barang, Langsiran Industri Cigading, serta laporan lapangan Pos PJL terbaru.'
                : syncStatus.statusNote}
          </p>

          {(tab === 'barang' || tab === 'tangerang') &&
            (tab === 'barang' ? freightActiveTrains : tangerangActiveTrains).map((tr) => (
              <div
                key={tr.tripId}
                className="rounded-2xl border border-amber-200 dark:border-slate-700 bg-white dark:bg-slate-900/60 p-3 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold text-white ${
                        tr.serviceType === 'KA_BARANG'
                          ? 'bg-amber-700'
                          : tr.serviceType === 'LANGSIR_KHUSUS'
                            ? 'bg-violet-700'
                            : tr.serviceType === 'KA_BANDARA'
                              ? 'bg-teal-700'
                              : 'bg-red-700'
                      }`}
                    >
                      {tr.trainNumber}
                    </span>
                    {tr.simulationTag && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">
                        {tr.simulationTag}
                      </span>
                    )}
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {tr.trainName}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300">
                    {tr.routeLabel} · Arah: <strong>{tr.directionLabel}</strong> · Menuju{' '}
                    <strong>{tr.nextStationName}</strong> ({formatEtaText(tr.nextStationEtaSec)})
                  </div>
                  {tr.roadQueueEstimate && (
                    <div className="text-[10.5px] font-semibold text-amber-800 dark:text-amber-300">
                      {tr.roadQueueEstimate.summaryText}
                    </div>
                  )}
                </div>

                {onFocusTrain && (
                  <button
                    type="button"
                    onClick={() => {
                      onFocusTrain(tr);
                      onClose();
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Navigation className="w-3 h-3" />
                    Lacak di Peta
                  </button>
                )}
              </div>
            ))}

          {(tab === 'lokal' || tab === 'krl') &&
            (tab === 'lokal' ? lokalTrips : krlTrips).map((trip) => {
              const first = trip.stops[0];
              const last = trip.stops[trip.stops.length - 1];
              const live = activeByTripId.get(trip.id);
              const serangStop = trip.stops.find((s) => s.stationCode === 'SG');
              const cilegonStop = trip.stops.find((s) => s.stationCode === 'CLG');
              const serpongStop = trip.stops.find((s) => s.stationCode === 'SRP');

              return (
                <div
                  key={trip.id}
                  className={`rounded-2xl border p-3 flex flex-wrap items-center justify-between gap-3 ${
                    live
                      ? 'bg-sky-50/70 dark:bg-sky-950/30 border-sky-300 dark:border-sky-800'
                      : 'bg-white dark:bg-slate-900/40 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold text-white ${
                          trip.serviceType === 'LOKAL_MERAK' ? 'bg-sky-700' : 'bg-red-700'
                        }`}
                      >
                        {trip.trainNumber}
                      </span>
                      <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {trip.routeLabel}
                      </span>
                      {live && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                          Aktif · Menuju {live.nextStationName}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-300 font-mono tabular-nums flex flex-wrap gap-x-3 gap-y-0.5">
                      <span>
                        Berangkat: <strong>{formatSecToHhMm(first.departureSec)}</strong>
                      </span>
                      {serangStop && (
                        <span>
                          Serang: <strong>{formatSecToHhMm(serangStop.departureSec)}</strong>
                        </span>
                      )}
                      {cilegonStop && (
                        <span>
                          Cilegon: <strong>{formatSecToHhMm(cilegonStop.departureSec)}</strong>
                        </span>
                      )}
                      {serpongStop && (
                        <span>
                          Serpong: <strong>{formatSecToHhMm(serpongStop.departureSec)}</strong>
                        </span>
                      )}
                      <span>
                        Tiba: <strong>{formatSecToHhMm(last.arrivalSec)}</strong>
                      </span>
                    </div>
                  </div>

                  {live && onFocusTrain && (
                    <button
                      type="button"
                      onClick={() => {
                        onFocusTrain(live);
                        onClose();
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <Navigation className="w-3 h-3" />
                      Lacak di Peta
                    </button>
                  )}
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}
