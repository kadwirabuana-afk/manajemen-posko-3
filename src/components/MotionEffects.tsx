import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import gsap from 'gsap';
import {ScrollTrigger} from 'gsap/ScrollTrigger';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
  type HTMLMotionProps,
} from 'motion/react';
import {ChevronDown} from 'lucide-react';

gsap.registerPlugin(ScrollTrigger);

function useFinePointerEnabled(): boolean {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setEnabled(fine.matches && !reduced.matches);
    sync();
    fine.addEventListener?.('change', sync);
    reduced.addEventListener?.('change', sync);
    return () => {
      fine.removeEventListener?.('change', sync);
      reduced.removeEventListener?.('change', sync);
    };
  }, []);

  return enabled;
}

type HeadingTag = 'h1' | 'h2' | 'h3' | 'h4' | 'div' | 'span';

export interface ScrollWordRevealTitleProps {
  text: string;
  as?: HeadingTag;
  className?: string;
  stagger?: number;
  delay?: number;
  yOffset?: number;
}

/**
 * GSAP + ScrollTrigger word-by-word heading reveal (Effect: Scroll Reveal).
 */
export const ScrollWordRevealTitle: React.FC<ScrollWordRevealTitleProps> = ({
  text,
  as = 'h2',
  className = '',
  stagger = 0.045,
  delay = 0,
  yOffset = 18,
}) => {
  const containerRef = useRef<HTMLElement | null>(null);
  const words = text.split(/\s+/).filter(Boolean);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el || typeof window === 'undefined') return;

    const prefersReduced =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      const wordEls = el.querySelectorAll<HTMLElement>('.gsap-word-item');
      if (wordEls.length === 0) return;

      gsap.fromTo(
        wordEls,
        {y: yOffset, opacity: 0},
        {
          y: 0,
          opacity: 1,
          duration: 0.52,
          stagger,
          delay,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: el,
            start: 'top 94%',
            once: true,
          },
        }
      );
    }, el);

    const rafId = window.requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      ctx.revert();
    };
  }, [text, stagger, delay, yOffset]);

  const Tag = as;

  return (
    <Tag
      ref={containerRef as React.RefObject<never>}
      className={className}
      aria-label={text}
    >
      {words.map((word, idx) => (
        <React.Fragment key={`${word}-${idx}`}>
          <span
            aria-hidden="true"
            className="inline-block overflow-hidden align-bottom pb-[0.06em] -mb-[0.06em]"
          >
            <span className="gsap-word-item inline-block will-change-transform">
              {word}
            </span>
          </span>
          {idx < words.length - 1 ? ' ' : null}
        </React.Fragment>
      ))}
    </Tag>
  );
};

export interface MagneticButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  children: React.ReactNode;
  strength?: number;
}

/**
 * Spring-tracked magnetic button with tactile hover & tap feedback (Effects: Magnetic Button & Hover Feedback).
 */
export const MagneticButton: React.FC<MagneticButtonProps> = ({
  children,
  className = '',
  strength = 0.24,
  onPointerMove,
  onPointerLeave,
  disabled,
  ...rest
}) => {
  const canMagnet = useFinePointerEnabled() && !disabled;
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, {stiffness: 320, damping: 20, mass: 0.45});
  const y = useSpring(rawY, {stiffness: 320, damping: 20, mass: 0.45});

  const handleMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (canMagnet && e.pointerType === 'mouse') {
      const rect = e.currentTarget.getBoundingClientRect();
      const relX = (e.clientX - (rect.left + rect.width / 2)) * strength;
      const relY = (e.clientY - (rect.top + rect.height / 2)) * strength;
      rawX.set(Math.max(-8, Math.min(8, relX)));
      rawY.set(Math.max(-6, Math.min(6, relY)));
    }
    onPointerMove?.(e);
  };

  const handleLeave = (e: React.PointerEvent<HTMLButtonElement>) => {
    rawX.set(0);
    rawY.set(0);
    onPointerLeave?.(e);
  };

  return (
    <motion.button
      style={{x, y}}
      whileHover={disabled ? undefined : {scale: 1.03}}
      whileTap={disabled ? undefined : {scale: 0.96}}
      transition={{type: 'spring', stiffness: 420, damping: 24}}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      disabled={disabled}
      className={`fx-hover-feedback ${className}`}
      {...rest}
    >
      {children}
    </motion.button>
  );
};

export interface AnimatedCardProps extends Omit<HTMLMotionProps<'div'>, 'children'> {
  children: React.ReactNode;
  index?: number;
  hoverable?: boolean;
  spotlight?: boolean;
  tilt?: boolean;
  delay?: number;
}

/**
 * Motion-powered card combining Scroll Reveal, Spotlight Card, 3D Tilt Card, and Hover Feedback.
 */
export const AnimatedCard: React.FC<AnimatedCardProps> = ({
  children,
  className = '',
  index = 0,
  hoverable = true,
  spotlight = true,
  tilt = true,
  delay,
  onPointerMove,
  onPointerLeave,
  ...rest
}) => {
  const canPointerFx = useFinePointerEnabled() && hoverable;
  const cardRef = useRef<HTMLDivElement | null>(null);
  const rawRx = useMotionValue(0);
  const rawRy = useMotionValue(0);
  const rotateX = useSpring(rawRx, {stiffness: 240, damping: 22});
  const rotateY = useSpring(rawRy, {stiffness: 240, damping: 22});
  const computedDelay = delay ?? Math.min(index * 0.055, 0.32);

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (canPointerFx && el && e.pointerType === 'mouse') {
      const rect = el.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      if (spotlight) {
        el.style.setProperty('--spot-x', `${px}px`);
        el.style.setProperty('--spot-y', `${py}px`);
      }
      if (tilt) {
        const nx = px / rect.width - 0.5;
        const ny = py / rect.height - 0.5;
        rawRy.set(nx * 7);
        rawRx.set(-ny * 7);
      }
    }
    onPointerMove?.(e);
  };

  const handleLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    rawRx.set(0);
    rawRy.set(0);
    onPointerLeave?.(e);
  };

  return (
    <motion.div
      ref={cardRef}
      initial={{opacity: 0, y: 14, scale: 0.985}}
      whileInView={{opacity: 1, y: 0, scale: 1}}
      viewport={{once: true, amount: 'some'}}
      transition={{
        duration: 0.42,
        delay: computedDelay,
        ease: [0.22, 1, 0.36, 1],
      }}
      whileHover={
        hoverable
          ? {
              y: -3,
              transition: {duration: 0.18, ease: 'easeOut'},
            }
          : undefined
      }
      style={
        canPointerFx && tilt
          ? {rotateX, rotateY, transformPerspective: 820, transformStyle: 'preserve-3d'}
          : undefined
      }
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className={`${hoverable && spotlight ? 'fx-spotlight-card' : ''} ${hoverable ? 'fx-hover-feedback' : ''} ${className}`}
      {...rest}
    >
      {children}
    </motion.div>
  );
};

export interface AnimatedCardButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  children: React.ReactNode;
  index?: number;
  spotlight?: boolean;
  tilt?: boolean;
  delay?: number;
}

/**
 * Motion-powered interactive card button combining Scroll Reveal, Spotlight, 3D Tilt, and Hover/Tap Feedback.
 */
export const AnimatedCardButton: React.FC<AnimatedCardButtonProps> = ({
  children,
  className = '',
  index = 0,
  spotlight = true,
  tilt = true,
  delay,
  onPointerMove,
  onPointerLeave,
  ...rest
}) => {
  const canPointerFx = useFinePointerEnabled();
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const rawRx = useMotionValue(0);
  const rawRy = useMotionValue(0);
  const rotateX = useSpring(rawRx, {stiffness: 240, damping: 22});
  const rotateY = useSpring(rawRy, {stiffness: 240, damping: 22});
  const computedDelay = delay ?? Math.min(index * 0.055, 0.32);

  const handleMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const el = btnRef.current;
    if (canPointerFx && el && e.pointerType === 'mouse') {
      const rect = el.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      if (spotlight) {
        el.style.setProperty('--spot-x', `${px}px`);
        el.style.setProperty('--spot-y', `${py}px`);
      }
      if (tilt) {
        const nx = px / rect.width - 0.5;
        const ny = py / rect.height - 0.5;
        rawRy.set(nx * 8);
        rawRx.set(-ny * 8);
      }
    }
    onPointerMove?.(e);
  };

  const handleLeave = (e: React.PointerEvent<HTMLButtonElement>) => {
    rawRx.set(0);
    rawRy.set(0);
    onPointerLeave?.(e);
  };

  return (
    <motion.button
      ref={btnRef}
      initial={{opacity: 0, y: 14, scale: 0.985}}
      whileInView={{opacity: 1, y: 0, scale: 1}}
      viewport={{once: true, amount: 'some'}}
      transition={{
        duration: 0.4,
        delay: computedDelay,
        ease: [0.22, 1, 0.36, 1],
      }}
      whileHover={{
        y: -3,
        transition: {duration: 0.18, ease: 'easeOut'},
      }}
      whileTap={{
        scale: 0.98,
        transition: {duration: 0.1},
      }}
      style={
        canPointerFx && tilt
          ? {rotateX, rotateY, transformPerspective: 820}
          : undefined
      }
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className={`${spotlight ? 'fx-spotlight-card' : ''} fx-hover-feedback ${className}`}
      {...rest}
    >
      {children}
    </motion.button>
  );
};

export interface DropdownMenuItem {
  id: string;
  label: string;
  description?: string;
  icon?: React.ReactNode;
  accent?: boolean;
  onSelect: () => void;
}

export interface AnimatedDropdownMenuProps {
  label: string;
  items: DropdownMenuItem[];
  triggerIcon?: React.ReactNode;
}

/**
 * Accessible animated dropdown menu (Effect: Dropdown Menu + Hover Feedback).
 */
export const AnimatedDropdownMenu: React.FC<AnimatedDropdownMenuProps> = ({
  label,
  items,
  triggerIcon,
}) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (items.length === 0) return null;

  return (
    <div ref={wrapRef} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="fx-hover-feedback inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-stone-800 dark:text-slate-100 bg-white/95 dark:bg-[#24242C] hover:bg-stone-50 dark:hover:bg-slate-800 border border-stone-200 dark:border-slate-700 rounded-xl shadow-2xs whitespace-nowrap cursor-pointer"
      >
        {triggerIcon}
        <span>{label}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-stone-500 dark:text-slate-400 transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{opacity: 0, y: -8, scale: 0.96}}
            animate={{opacity: 1, y: 0, scale: 1}}
            exit={{opacity: 0, y: -6, scale: 0.96}}
            transition={{duration: 0.18, ease: [0.22, 1, 0.36, 1]}}
            className="absolute right-0 mt-2 w-60 origin-top-right rounded-2xl bg-white dark:bg-[#1E1E24] border border-[#EADFD7] dark:border-slate-700 shadow-xl p-1.5 z-50"
          >
            {items.map((item, idx) => (
              <motion.button
                key={item.id}
                role="menuitem"
                type="button"
                initial={{opacity: 0, x: 6}}
                animate={{opacity: 1, x: 0}}
                transition={{duration: 0.16, delay: idx * 0.025}}
                whileHover={{x: 3}}
                whileTap={{scale: 0.985}}
                onClick={() => {
                  setOpen(false);
                  item.onSelect();
                }}
                className={`w-full flex items-start gap-2.5 px-3 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                  item.accent
                    ? 'text-[#C23B26] dark:text-[#FF8A75] hover:bg-[#FDF0EC] dark:hover:bg-[#C23B26]/15'
                    : 'text-stone-800 dark:text-slate-100 hover:bg-stone-100/90 dark:hover:bg-slate-800/80'
                }`}
              >
                {item.icon && <span className="mt-0.5 shrink-0">{item.icon}</span>}
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold leading-tight truncate">
                    {item.label}
                  </span>
                  {item.description && (
                    <span className="block text-[11px] text-stone-500 dark:text-slate-400 truncate mt-0.5">
                      {item.description}
                    </span>
                  )}
                </span>
              </motion.button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
