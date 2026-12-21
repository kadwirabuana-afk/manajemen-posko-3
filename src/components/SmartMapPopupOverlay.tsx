import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {X} from 'lucide-react';

export type SmartPopupPlacement = 'top' | 'bottom' | 'left' | 'right';

export interface MarkerVisualClearance {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface SafeViewportBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export function getMarkerVisualClearance(
  kind: string,
  isCompact = false
): MarkerVisualClearance {
  switch (kind) {
    case 'posko':
      return isCompact
        ? {top: 12, bottom: 12, left: 12, right: 12}
        : {top: 56, bottom: 10, left: 72, right: 72};
    case 'train':
      return {top: 40, bottom: 12, left: 26, right: 26};
    case 'asdp_vessel':
    case 'banten_vessel':
      return {top: 36, bottom: 12, left: 24, right: 24};
    case 'flight':
      return {top: 32, bottom: 14, left: 22, right: 22};
    case 'banten_port':
      return isCompact
        ? {top: 14, bottom: 14, left: 14, right: 14}
        : {top: 44, bottom: 18, left: 62, right: 62};
    case 'tsunami_quake':
    case 'fire_report':
    case 'freight_report':
      return {top: 26, bottom: 12, left: 20, right: 20};
    case 'fire_hotspot':
    case 'pjl':
      return {top: 22, bottom: 12, left: 16, right: 16};
    case 'patrol_report':
      return isCompact
        ? {top: 10, bottom: 10, left: 10, right: 10}
        : {top: 32, bottom: 8, left: 50, right: 50};
    case 'officer':
      return isCompact
        ? {top: 10, bottom: 10, left: 10, right: 10}
        : {top: 18, bottom: 18, left: 18, right: 18};
    default:
      return {top: 16, bottom: 14, left: 16, right: 16};
  }
}

function clamp(val: number, min: number, max: number): number {
  if (max <= min) return min;
  return Math.max(min, Math.min(max, val));
}

export function computeSafeViewportBox(
  containerEl: HTMLElement,
  fullBleed: boolean
): SafeViewportBox {
  const containerRect = containerEl.getBoundingClientRect();
  const w = Math.max(280, containerRect.width);
  const h = Math.max(220, containerRect.height);

  let left = 12;
  let top = 12;
  let right = w - 12;
  let bottom = h - 12;

  if (fullBleed && typeof document !== 'undefined') {
    const nodes = document.querySelectorAll<HTMLElement>('[data-map-obstruction]');
    nodes.forEach((node) => {
      const r = node.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      // Must intersect map container
      if (
        r.right <= containerRect.left ||
        r.left >= containerRect.right ||
        r.bottom <= containerRect.top ||
        r.top >= containerRect.bottom
      ) {
        return;
      }

      const side = node.getAttribute('data-map-obstruction');
      if (side === 'top') {
        const localBottom = r.bottom - containerRect.top;
        if (localBottom > 0 && localBottom < h * 0.55) {
          top = Math.max(top, localBottom + 10);
        }
      } else if (side === 'bottom') {
        const localTop = r.top - containerRect.top;
        if (localTop > h * 0.45 && localTop < h) {
          bottom = Math.min(bottom, localTop - 10);
        }
      } else if (side === 'right') {
        const localLeft = r.left - containerRect.left;
        const localTop = r.top - containerRect.top;
        const localBottom = r.bottom - containerRect.top;
        if (
          localLeft > w * 0.38 &&
          localLeft < w &&
          localBottom > top &&
          localTop < bottom
        ) {
          right = Math.min(right, localLeft - 10);
        }
      } else if (side === 'left') {
        const localRight = r.right - containerRect.left;
        const localTop = r.top - containerRect.top;
        const localBottom = r.bottom - containerRect.top;
        if (
          r.width > 120 &&
          localRight > 0 &&
          localRight < w * 0.62 &&
          localBottom > top &&
          localTop < bottom
        ) {
          left = Math.max(left, localRight + 10);
        }
      }
    });
  }

  // Ensure safe box always retains usable minimum dimensions
  const minW = Math.min(280, w - 20);
  const minH = Math.min(210, h - 20);
  if (right - left < minW) {
    left = 10;
    right = w - 10;
  }
  if (bottom - top < minH) {
    top = 10;
    bottom = h - 10;
  }

  return {left, top, right, bottom};
}

interface CandidatePlacement {
  dir: SmartPopupPlacement;
  cardLeft: number;
  cardTop: number;
  idealLeft: number;
  idealTop: number;
  arrowOffset: number;
  overflowX: number;
  overflowY: number;
  fitsCleanly: boolean;
}

const ARROW_GAP = 10;
const EDGE_MARGIN = 8;

function evaluatePlacementCandidates(
  markerPt: {x: number; y: number},
  cardSize: {width: number; height: number},
  safe: SafeViewportBox,
  clearance: MarkerVisualClearance
): CandidatePlacement {
  const safeMinX = safe.left + EDGE_MARGIN;
  const safeMaxX = safe.right - EDGE_MARGIN;
  const safeMinY = safe.top + EDGE_MARGIN;
  const safeMaxY = safe.bottom - EDGE_MARGIN;
  const availW = Math.max(200, safeMaxX - safeMinX);
  const availH = Math.max(150, safeMaxY - safeMinY);
  const pw = Math.min(cardSize.width, availW);
  const ph = Math.min(cardSize.height, availH);

  const buildCandidate = (dir: SmartPopupPlacement): CandidatePlacement => {
    if (dir === 'top') {
      const idealTop = markerPt.y - clearance.top - ARROW_GAP - ph;
      const idealLeft = clamp(markerPt.x - pw / 2, safeMinX, safeMaxX - pw);
      const overflowTop = Math.max(0, safeMinY - idealTop);
      const overflowBottom = Math.max(0, idealTop + ph - safeMaxY);
      const rawLeftOverflow =
        Math.max(0, safeMinX - (markerPt.x - pw / 2)) +
        Math.max(0, markerPt.x + pw / 2 - safeMaxX);
      const cardTop = clamp(idealTop, safeMinY, safeMaxY - ph);
      const cardLeft = idealLeft;
      const arrowOffset = clamp(markerPt.x - cardLeft, 20, Math.max(20, pw - 20));
      return {
        dir,
        cardLeft,
        cardTop,
        idealLeft,
        idealTop,
        arrowOffset,
        overflowX: rawLeftOverflow * 0.15,
        overflowY: overflowTop + overflowBottom,
        fitsCleanly: overflowTop === 0 && overflowBottom === 0,
      };
    }

    if (dir === 'bottom') {
      const idealTop = markerPt.y + clearance.bottom + ARROW_GAP;
      const idealLeft = clamp(markerPt.x - pw / 2, safeMinX, safeMaxX - pw);
      const overflowTop = Math.max(0, safeMinY - idealTop);
      const overflowBottom = Math.max(0, idealTop + ph - safeMaxY);
      const rawLeftOverflow =
        Math.max(0, safeMinX - (markerPt.x - pw / 2)) +
        Math.max(0, markerPt.x + pw / 2 - safeMaxX);
      const cardTop = clamp(idealTop, safeMinY, safeMaxY - ph);
      const cardLeft = idealLeft;
      const arrowOffset = clamp(markerPt.x - cardLeft, 20, Math.max(20, pw - 20));
      return {
        dir,
        cardLeft,
        cardTop,
        idealLeft,
        idealTop,
        arrowOffset,
        overflowX: rawLeftOverflow * 0.15,
        overflowY: overflowTop + overflowBottom,
        fitsCleanly: overflowTop === 0 && overflowBottom === 0,
      };
    }

    if (dir === 'right') {
      const idealLeft = markerPt.x + clearance.right + ARROW_GAP;
      const idealTop = clamp(markerPt.y - ph / 2, safeMinY, safeMaxY - ph);
      const overflowLeft = Math.max(0, safeMinX - idealLeft);
      const overflowRight = Math.max(0, idealLeft + pw - safeMaxX);
      const cardLeft = clamp(idealLeft, safeMinX, safeMaxX - pw);
      const cardTop = idealTop;
      const arrowOffset = clamp(markerPt.y - cardTop, 20, Math.max(20, ph - 20));
      return {
        dir,
        cardLeft,
        cardTop,
        idealLeft,
        idealTop,
        arrowOffset,
        overflowX: overflowLeft + overflowRight,
        overflowY: 0,
        fitsCleanly: overflowLeft === 0 && overflowRight === 0,
      };
    }

    // 'left'
    const idealLeft = markerPt.x - clearance.left - ARROW_GAP - pw;
    const idealTop = clamp(markerPt.y - ph / 2, safeMinY, safeMaxY - ph);
    const overflowLeft = Math.max(0, safeMinX - idealLeft);
    const overflowRight = Math.max(0, idealLeft + pw - safeMaxX);
    const cardLeft = clamp(idealLeft, safeMinX, safeMaxX - pw);
    const cardTop = idealTop;
    const arrowOffset = clamp(markerPt.y - cardTop, 20, Math.max(20, ph - 20));
    return {
      dir,
      cardLeft,
      cardTop,
      idealLeft,
      idealTop,
      arrowOffset,
      overflowX: overflowLeft + overflowRight,
      overflowY: 0,
      fitsCleanly: overflowLeft === 0 && overflowRight === 0,
    };
  };

  const cTop = buildCandidate('top');
  const cBottom = buildCandidate('bottom');
  const cRight = buildCandidate('right');
  const cLeft = buildCandidate('left');

  const spaceLeft = markerPt.x - safeMinX;
  const spaceRight = safeMaxX - markerPt.x;
  const spaceTop = markerPt.y - clearance.top - safeMinY;
  const spaceBottom = safeMaxY - (markerPt.y + clearance.bottom);

  const nearLeftEdge = spaceLeft < Math.min(170, pw * 0.48);
  const nearRightEdge = spaceRight < Math.min(170, pw * 0.48);
  const nearTopEdge = spaceTop < ph + ARROW_GAP + 8;

  // 1. If marker hugs left or right edge and opposite side fits cleanly, show beside marker
  if (nearLeftEdge && !nearRightEdge && cRight.fitsCleanly) {
    return cRight;
  }
  if (nearRightEdge && !nearLeftEdge && cLeft.fitsCleanly) {
    return cLeft;
  }

  // 2. If marker hugs top edge (near header/banner), prefer bottom (or spacious side)
  if (nearTopEdge) {
    if (cBottom.fitsCleanly) return cBottom;
    if (cRight.fitsCleanly && spaceRight >= spaceLeft) return cRight;
    if (cLeft.fitsCleanly) return cLeft;
  }

  // 3. Default preference: top when it fits cleanly without crowding
  if (cTop.fitsCleanly && spaceTop >= ph + ARROW_GAP) {
    return cTop;
  }

  // 4. Fallback: pick candidate with minimum overflow; break ties toward spacious direction
  const order: CandidatePlacement[] =
    spaceBottom >= spaceTop
      ? [cBottom, cRight, cLeft, cTop]
      : [cTop, cRight, cLeft, cBottom];

  let best = order[0];
  let bestScore = Infinity;
  for (let i = 0; i < order.length; i += 1) {
    const c = order[i];
    const score = (c.overflowY * 1.4 + c.overflowX) + i * 0.5;
    if (score < bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return best;
}

interface SmartMapPopupOverlayProps {
  isOpen: boolean;
  selectionKey: string;
  markerPixel: {x: number; y: number} | null;
  containerEl: HTMLElement | null;
  fullBleed?: boolean;
  clearance: MarkerVisualClearance;
  onAutoPan?: (dx: number, dy: number) => void;
  onClose: () => void;
  onRegisterElement?: (el: HTMLDivElement | null) => void;
  children: React.ReactNode;
}

export function SmartMapPopupOverlay({
  isOpen,
  selectionKey,
  markerPixel,
  containerEl,
  fullBleed = false,
  clearance,
  onAutoPan,
  onClose,
  onRegisterElement,
  children,
}: SmartMapPopupOverlayProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [cardSize, setCardSize] = useState<{width: number; height: number}>({
    width: 310,
    height: 220,
  });
  const autoPannedKeyRef = useRef<string | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const onAutoPanRef = useRef(onAutoPan);
  onAutoPanRef.current = onAutoPan;

  // Close with Escape key globally whenever a map popup is open
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  // Reset auto-pan latch whenever popup closes
  useEffect(() => {
    if (!isOpen) {
      autoPannedKeyRef.current = null;
    }
  }, [isOpen]);

  // Measure rendered card size dynamically via ResizeObserver
  useLayoutEffect(() => {
    const el = cardRef.current;
    if (!isOpen || !el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setCardSize((prev) =>
          Math.abs(prev.width - rect.width) < 1 && Math.abs(prev.height - rect.height) < 1
            ? prev
            : {width: rect.width, height: rect.height}
        );
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isOpen, selectionKey]);

  const safeBox =
    isOpen && containerEl ? computeSafeViewportBox(containerEl, fullBleed) : null;

  const placement =
    isOpen && markerPixel && safeBox
      ? evaluatePlacementCandidates(markerPixel, cardSize, safeBox, clearance)
      : null;

  // Trigger a single gentle auto-pan if newly selected marker + card extend outside safe viewport
  useEffect(() => {
    if (
      !isOpen ||
      !selectionKey ||
      !markerPixel ||
      !safeBox ||
      !placement ||
      !onAutoPanRef.current
    ) {
      return;
    }
    if (autoPannedKeyRef.current === selectionKey) return;

    const el = cardRef.current;
    if (!el) return;
    const measured = el.getBoundingClientRect();
    if (measured.width <= 0 || measured.height <= 0) return;

    autoPannedKeyRef.current = selectionKey;

    const pw = Math.min(measured.width, Math.max(200, safeBox.right - safeBox.left - 16));
    const ph = Math.min(measured.height, Math.max(150, safeBox.bottom - safeBox.top - 16));

    const safeMinX = safeBox.left + EDGE_MARGIN;
    const safeMaxX = safeBox.right - EDGE_MARGIN;
    const safeMinY = safeBox.top + EDGE_MARGIN;
    const safeMaxY = safeBox.bottom - EDGE_MARGIN;

    // Combined bounding box of both the popup's ideal rect and the marker anchor
    const boxLeft = Math.min(placement.idealLeft, markerPixel.x - 20);
    const boxRight = Math.max(placement.idealLeft + pw, markerPixel.x + 20);
    const boxTop = Math.min(placement.idealTop, markerPixel.y - Math.min(clearance.top, 42));
    const boxBottom = Math.max(placement.idealTop + ph, markerPixel.y + clearance.bottom);

    let panDx = 0;
    let panDy = 0;

    if (boxLeft < safeMinX) {
      panDx = boxLeft - safeMinX;
    } else if (boxRight > safeMaxX) {
      panDx = boxRight - safeMaxX;
    }

    if (boxTop < safeMinY) {
      panDy = boxTop - safeMinY;
    } else if (boxBottom > safeMaxY) {
      panDy = boxBottom - safeMaxY;
    }

    if (Math.abs(panDx) > 6 || Math.abs(panDy) > 6) {
      onAutoPanRef.current(Math.round(panDx), Math.round(panDy));
    }
  }, [isOpen, selectionKey, markerPixel, safeBox, placement, cardSize, clearance]);

  if (!isOpen || !markerPixel || !safeBox || !placement) {
    return null;
  }

  const maxCardHeight = Math.max(160, Math.round(safeBox.bottom - safeBox.top - EDGE_MARGIN * 2));
  const maxCardWidth = Math.max(240, Math.min(360, Math.round(safeBox.right - safeBox.left - EDGE_MARGIN * 2)));

  // Arrow styling positioned dynamically to point toward the marker anchor
  const arrowStyle: React.CSSProperties =
    placement.dir === 'top'
      ? {
          left: `${placement.arrowOffset}px`,
          bottom: '-6px',
          transform: 'translateX(-50%) rotate(45deg)',
          borderRightWidth: '1px',
          borderBottomWidth: '1px',
        }
      : placement.dir === 'bottom'
        ? {
            left: `${placement.arrowOffset}px`,
            top: '-6px',
            transform: 'translateX(-50%) rotate(45deg)',
            borderLeftWidth: '1px',
            borderTopWidth: '1px',
          }
        : placement.dir === 'right'
          ? {
              top: `${placement.arrowOffset}px`,
              left: '-6px',
              transform: 'translateY(-50%) rotate(45deg)',
              borderLeftWidth: '1px',
              borderBottomWidth: '1px',
            }
          : {
              top: `${placement.arrowOffset}px`,
              right: '-6px',
              transform: 'translateY(-50%) rotate(45deg)',
              borderRightWidth: '1px',
              borderTopWidth: '1px',
            };

  return (
    <div
      ref={(node) => {
        cardRef.current = node;
        onRegisterElement?.(node);
      }}
      role="dialog"
      aria-label="Informasi Titik Peta"
      style={{
        left: `${Math.round(placement.cardLeft)}px`,
        top: `${Math.round(placement.cardTop)}px`,
        maxWidth: `${maxCardWidth}px`,
      }}
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onWheelCapture={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      className="absolute z-[620] pointer-events-auto min-w-[248px] rounded-2xl bg-white/97 text-slate-900 border border-slate-200/95 shadow-[0_18px_40px_-12px_rgba(15,23,42,0.38)] backdrop-blur-md"
    >
      {/* Directional Arrow / Tail */}
      <span
        aria-hidden="true"
        style={arrowStyle}
        className="absolute w-3 h-3 bg-white/97 border-slate-200/95 pointer-events-none z-0"
      />

      {/* Close Button */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        title="Tutup kartu info (ESC)"
        aria-label="Tutup kartu info"
        className="absolute top-2 right-2 z-20 w-6 h-6 rounded-full bg-slate-100/90 hover:bg-slate-200 text-slate-500 hover:text-slate-900 flex items-center justify-center transition-colors cursor-pointer shadow-2xs"
      >
        <X className="w-3.5 h-3.5" />
      </button>

      {/* Scrollable Card Body */}
      <div
        style={{maxHeight: `${maxCardHeight}px`}}
        className="relative z-10 overflow-y-auto overscroll-contain rounded-2xl p-2.5 pr-7"
      >
        {children}
      </div>
    </div>
  );
}
