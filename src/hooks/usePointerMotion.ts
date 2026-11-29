import { useEffect, useRef } from 'react';
import { MOTION_DAMPING } from '../lib/motionConfig';
import { damp } from '../lib/motionUtilities';
import { useMotionPreference } from './useMotionPreference';

/**
 * Updates CSS custom properties (--mx, --my, --pointer-active) on the attached element
 * using exponential dampening inside a sleeping rAF loop (zero React re-renders).
 */
export function usePointerMotion<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T | null>(null);
  const { reducedMotion } = useMotionPreference();

  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion) return;
    // Skip on coarse pointer (touch) devices
    if (typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches) {
      return;
    }

    let rect = el.getBoundingClientRect();
    let targetX = rect.width * 0.5;
    let targetY = rect.height * 0.5;
    let currentX = targetX;
    let currentY = targetY;
    let rafId: number | null = null;
    let lastTs = 0;

    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            rect = el.getBoundingClientRect();
          })
        : null;
    ro?.observe(el);

    const tick = (now: number) => {
      if (lastTs === 0) lastTs = now;
      const dt = Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;

      currentX = damp(currentX, targetX, MOTION_DAMPING.pointerLambda, dt, 0.25);
      currentY = damp(currentY, targetY, MOTION_DAMPING.pointerLambda, dt, 0.25);

      el.style.setProperty('--mx', `${currentX.toFixed(1)}px`);
      el.style.setProperty('--my', `${currentY.toFixed(1)}px`);

      if (Math.abs(targetX - currentX) > 0.25 || Math.abs(targetY - currentY) > 0.25) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = null;
        lastTs = 0;
      }
    };

    const schedule = () => {
      if (rafId === null) {
        lastTs = 0;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onEnter = (e: PointerEvent) => {
      rect = el.getBoundingClientRect();
      targetX = e.clientX - rect.left;
      targetY = e.clientY - rect.top;
      currentX = targetX;
      currentY = targetY;
      el.style.setProperty('--mx', `${currentX.toFixed(1)}px`);
      el.style.setProperty('--my', `${currentY.toFixed(1)}px`);
      el.style.setProperty('--pointer-active', '1');
    };

    const onMove = (e: PointerEvent) => {
      targetX = e.clientX - rect.left;
      targetY = e.clientY - rect.top;
      schedule();
    };

    const onLeave = () => {
      el.style.setProperty('--pointer-active', '0');
    };

    el.addEventListener('pointerenter', onEnter);
    el.addEventListener('pointermove', onMove, { passive: true });
    el.addEventListener('pointerleave', onLeave);

    return () => {
      el.removeEventListener('pointerenter', onEnter);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      ro?.disconnect();
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  return ref;
}
