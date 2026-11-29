import { useEffect, useRef } from 'react';
import { MOTION_DAMPING } from '../lib/motionConfig';
import { clamp, damp } from '../lib/motionUtilities';
import { useMotionPreference } from './useMotionPreference';

export interface ScrollTelemetry {
  /** Damped normalized scroll progress across document [0, 1] */
  progress: number;
  /** Raw document scrollY */
  rawY: number;
  /** Damped virtual scrollY */
  dampedY: number;
  /** Smoothed scroll velocity in px/frame */
  velocity: number;
  direction: 'up' | 'down' | 'idle';
}

/**
 * Reflow-free scroll telemetry powered by exponential dampening.
 * Avoids React state updates during scroll by invoking a subscriber callback inside rAF
 * and sleeping automatically once delta reaches epsilon.
 */
export function useScrollProgress(onUpdate?: (telemetry: ScrollTelemetry) => void) {
  const { reducedMotion } = useMotionPreference();
  const callbackRef = useRef(onUpdate);
  callbackRef.current = onUpdate;

  const telemetryRef = useRef<ScrollTelemetry>({
    progress: 0,
    rawY: 0,
    dampedY: 0,
    velocity: 0,
    direction: 'idle',
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;

    let maxScroll = Math.max(
      1,
      document.documentElement.scrollHeight - window.innerHeight,
    );
    let targetY = window.scrollY;
    let currentY = targetY;
    let prevY = currentY;
    let rafId: number | null = null;
    let lastTs = 0;

    const measureMaxScroll = () => {
      maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight,
      );
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => measureMaxScroll())
        : null;
    resizeObserver?.observe(document.documentElement);

    const step = (now: number) => {
      if (document.visibilityState === 'hidden') {
        rafId = null;
        return;
      }
      if (lastTs === 0) lastTs = now;
      const dt = Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;

      if (reducedMotion) {
        currentY = targetY;
      } else {
        currentY = damp(
          currentY,
          targetY,
          MOTION_DAMPING.scrollLambda,
          dt,
          0.08,
        );
      }

      const velocity = currentY - prevY;
      prevY = currentY;

      const direction: ScrollTelemetry['direction'] =
        Math.abs(velocity) < 0.05 ? 'idle' : velocity > 0 ? 'down' : 'up';

      const telemetry: ScrollTelemetry = {
        progress: clamp(currentY / maxScroll, 0, 1),
        rawY: targetY,
        dampedY: currentY,
        velocity,
        direction,
      };
      telemetryRef.current = telemetry;
      callbackRef.current?.(telemetry);

      if (Math.abs(targetY - currentY) > 0.08 && !reducedMotion) {
        rafId = window.requestAnimationFrame(step);
      } else {
        rafId = null;
        lastTs = 0;
      }
    };

    const schedule = () => {
      if (rafId === null) {
        lastTs = 0;
        rafId = window.requestAnimationFrame(step);
      }
    };

    const onScroll = () => {
      targetY = window.scrollY;
      schedule();
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', measureMaxScroll, { passive: true });
    schedule();

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', measureMaxScroll);
      resizeObserver?.disconnect();
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  return telemetryRef;
}
