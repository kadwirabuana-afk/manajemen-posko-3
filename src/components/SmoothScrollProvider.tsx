import React, {useEffect} from 'react';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import gsap from 'gsap';
import {ScrollTrigger} from 'gsap/ScrollTrigger';
import {MotionConfig} from 'motion/react';
import {BackToTopButton, CustomCursor} from './InteractiveEffects';

gsap.registerPlugin(ScrollTrigger);

let activeLenis: Lenis | null = null;

/**
 * Scrolls the page smoothly back to top via Lenis when active,
 * falling back to native smooth scrolling.
 */
export function scrollToTopWithLenis(duration = 0.9): void {
  if (typeof window === 'undefined') return;
  if (activeLenis) {
    activeLenis.scrollTo(0, {duration});
  } else {
    window.scrollTo({top: 0, behavior: 'smooth'});
  }
}

function shouldPreventLenis(node: HTMLElement): boolean {
  let current: HTMLElement | null = node;
  while (current && current !== document.body && current !== document.documentElement) {
    if (
      current.hasAttribute('data-lenis-prevent') ||
      current.classList.contains('leaflet-container') ||
      current.classList.contains('gm-style') ||
      current.tagName === 'TEXTAREA' ||
      current.tagName === 'SELECT'
    ) {
      return true;
    }

    const style = window.getComputedStyle(current);
    const overflowY = style.overflowY;
    if (
      (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay') &&
      current.scrollHeight > current.clientHeight + 2
    ) {
      return true;
    }
    current = current.parentElement;
  }
  return false;
}

const handleBackToTop = () => {
  scrollToTopWithLenis(0.9);
};

export const SmoothScrollProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prefersReduced =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const lenis = new Lenis({
      duration: 1.05,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.1,
      prevent: shouldPreventLenis,
    });

    activeLenis = lenis;

    lenis.on('scroll', ScrollTrigger.update);

    const onTick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(onTick);
    gsap.ticker.lagSmoothing(0);

    const refreshTimer = window.setTimeout(() => {
      ScrollTrigger.refresh();
    }, 180);

    return () => {
      window.clearTimeout(refreshTimer);
      gsap.ticker.remove(onTick);
      lenis.off('scroll', ScrollTrigger.update);
      lenis.destroy();
      if (activeLenis === lenis) {
        activeLenis = null;
      }
    };
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      {children}
      <CustomCursor />
      <BackToTopButton onScrollTop={handleBackToTop} />
    </MotionConfig>
  );
};
