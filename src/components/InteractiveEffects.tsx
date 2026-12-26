import React, {useEffect, useRef, useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {ArrowUp} from 'lucide-react';

/**
 * Dual-layer smooth custom cursor (desktop fine-pointer only).
 * Automatically hides over maps (.leaflet-container, .gm-style), inputs, and iframes
 * so native pan/zoom/text interactions are never hindered.
 */
export const CustomCursor: React.FC = () => {
  const dotRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setEnabled(finePointer.matches && !reduced.matches);
    sync();
    finePointer.addEventListener?.('change', sync);
    reduced.addEventListener?.('change', sync);
    return () => {
      finePointer.removeEventListener?.('change', sync);
      reduced.removeEventListener?.('change', sync);
    };
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const dot = dotRef.current;
    const ring = ringRef.current;
    if (!dot || !ring) return;

    let mouseX = -100;
    let mouseY = -100;
    let ringX = -100;
    let ringY = -100;
    let visible = false;
    let hovering = false;
    let pressed = false;
    let rafId = 0;

    const isSuppressedTarget = (el: EventTarget | null): boolean => {
      if (!(el instanceof Element)) return false;
      return Boolean(
        el.closest('.leaflet-container, .gm-style, input, textarea, select, iframe, [data-native-cursor]')
      );
    };

    const isInteractiveTarget = (el: EventTarget | null): boolean => {
      if (!(el instanceof Element)) return false;
      return Boolean(
        el.closest('a, button, [role="button"], [role="menuitem"], summary, label, .fx-interactive')
      );
    };

    const applyVisuals = () => {
      const opacity = visible ? '1' : '0';
      dot.style.opacity = opacity;
      ring.style.opacity = visible ? (hovering ? '0.92' : '0.68') : '0';
      const dotScale = pressed ? 0.65 : hovering ? 0.7 : 1;
      const ringScale = pressed ? 0.8 : hovering ? 1.55 : 1;
      dot.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0) translate(-50%, -50%) scale(${dotScale})`;
      ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%) scale(${ringScale})`;
      ring.dataset.hover = hovering ? '1' : '0';
    };

    const tick = () => {
      ringX += (mouseX - ringX) * 0.2;
      ringY += (mouseY - ringY) * 0.2;
      applyVisuals();
      rafId = window.requestAnimationFrame(tick);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      mouseX = e.clientX;
      mouseY = e.clientY;
      if (isSuppressedTarget(e.target)) {
        visible = false;
        hovering = false;
      } else {
        visible = true;
        hovering = isInteractiveTarget(e.target);
      }
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      pressed = true;
    };

    const onUp = () => {
      pressed = false;
    };

    const onLeave = () => {
      visible = false;
    };

    window.addEventListener('pointermove', onMove, {passive: true});
    window.addEventListener('pointerdown', onDown, {passive: true});
    window.addEventListener('pointerup', onUp, {passive: true});
    document.addEventListener('mouseleave', onLeave);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div aria-hidden="true" className="print:hidden pointer-events-none fixed inset-0 z-[9999]">
      <div
        ref={ringRef}
        className="fx-cursor-ring fixed top-0 left-0 w-8 h-8 rounded-full border-[1.5px] border-[#C23B26]/80 dark:border-[#FF785E]/85 transition-[opacity,background-color,border-color] duration-150 will-change-transform"
        style={{opacity: 0}}
      />
      <div
        ref={dotRef}
        className="fixed top-0 left-0 w-2 h-2 rounded-full bg-[#C23B26] dark:bg-[#FF785E] transition-opacity duration-150 will-change-transform"
        style={{opacity: 0}}
      />
    </div>
  );
};

/**
 * Animated Back-to-Top button with live circular scroll progress ring.
 * Uses Lenis smooth scroll when available, falling back to native smooth scroll.
 */
export const BackToTopButton: React.FC<{onScrollTop?: () => void}> = ({onScrollTop}) => {
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const update = () => {
      const scrollY = window.scrollY || document.documentElement.scrollTop || 0;
      const docHeight =
        Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) -
        window.innerHeight;
      const pct = docHeight > 0 ? Math.min(1, Math.max(0, scrollY / docHeight)) : 0;
      setVisible(scrollY > 280);
      setProgress(pct);
    };

    update();
    window.addEventListener('scroll', update, {passive: true});
    window.addEventListener('resize', update, {passive: true});
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  const handleClick = () => {
    if (onScrollTop) {
      onScrollTop();
    } else {
      window.scrollTo({top: 0, behavior: 'smooth'});
    }
  };

  const radius = 19;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  return (
    <AnimatePresence>
      {visible && (
        <motion.button
          key="back-to-top"
          type="button"
          onClick={handleClick}
          aria-label="Kembali ke atas"
          title="Kembali ke atas"
          initial={{opacity: 0, scale: 0.72, y: 16}}
          animate={{opacity: 1, scale: 1, y: 0}}
          exit={{opacity: 0, scale: 0.72, y: 16}}
          transition={{duration: 0.24, ease: [0.22, 1, 0.36, 1]}}
          whileHover={{scale: 1.08, y: -2}}
          whileTap={{scale: 0.92}}
          className="print:hidden fixed bottom-6 right-5 z-[60] w-11 h-11 rounded-full bg-white/95 dark:bg-[#1E1E24]/95 border border-[#EADFD7] dark:border-slate-700 text-[#C23B26] dark:text-[#FF785E] shadow-lg flex items-center justify-center cursor-pointer"
        >
          <svg
            aria-hidden="true"
            className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
            viewBox="0 0 44 44"
          >
            <circle
              cx="22"
              cy="22"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              opacity="0.16"
            />
            <circle
              cx="22"
              cy="22"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <ArrowUp className="w-4 h-4 relative z-10" />
        </motion.button>
      )}
    </AnimatePresence>
  );
};
