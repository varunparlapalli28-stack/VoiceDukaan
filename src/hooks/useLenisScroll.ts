import { useEffect, useRef } from 'react';
import Lenis from 'lenis';
import { useMotionPreference } from './useMotionPreference';
import { ensureGsapRegistered, ScrollTrigger } from '../lib/gsapSetup';

/**
 * Enables Lenis inertial smooth scrolling synchronized with GSAP ScrollTrigger
 * strictly when `enabled` is true (e.g. Showcase storytelling view), preserving
 * 100% native scrolling on operational tables, forms, and modals.
 */
export function useLenisScroll(enabled: boolean) {
  const { reducedMotion } = useMotionPreference();
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    if (!enabled || reducedMotion || typeof window === 'undefined') {
      return;
    }

    ensureGsapRegistered();

    const lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.4,
    });

    lenisRef.current = lenis;
    lenis.on('scroll', ScrollTrigger.update);

    const tickerFn = (time: number) => {
      lenis.raf(time * 1000);
    };

    const gsapInstance = ensureGsapRegistered();
    gsapInstance.ticker.add(tickerFn);
    gsapInstance.ticker.lagSmoothing(0);

    return () => {
      gsapInstance.ticker.remove(tickerFn);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [enabled, reducedMotion]);

  return lenisRef;
}
