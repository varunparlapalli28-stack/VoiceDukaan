import { MOTION_DAMPING } from './motionConfig';

/**
 * Frame-rate-independent exponential dampening:
 *   alpha = 1 - Math.exp(-lambda * deltaTime)
 *   next = current + (target - current) * alpha
 * Snaps to target once delta falls below epsilon so idle loops can rest.
 */
export function damp(
  current: number,
  target: number,
  lambda = MOTION_DAMPING.scrollLambda,
  deltaSeconds = 1 / 60,
  epsilon = MOTION_DAMPING.epsilon,
): number {
  const diff = target - current;
  if (Math.abs(diff) <= epsilon) {
    return target;
  }
  const dt = Math.min(Math.max(deltaSeconds, 0), 0.05); // clamp dt <= 50ms for tab-resume stability
  const alpha = 1 - Math.exp(-lambda * dt);
  return current + diff * alpha;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Detects Indic scripts (Telugu, Devanagari) where character/word splitting
 * can disrupt ligature shaping or natural reading flow.
 */
export function containsIndicScript(text: string): boolean {
  return /[\u0C00-\u0C7F\u0900-\u097F]/.test(text);
}

/**
 * Visibility-aware requestAnimationFrame loop with clamped deltaTime.
 * Automatically pauses when the browser tab is hidden to preserve battery.
 */
export function createRafLoop(
  tick: (dtSeconds: number, elapsedSeconds: number) => boolean | void,
): { start: () => void; stop: () => void } {
  let rafId: number | null = null;
  let running = false;
  let lastTs = 0;
  let startTs = 0;

  const frame = (now: number) => {
    if (!running) return;
    if (document.visibilityState === 'hidden') {
      lastTs = now;
      rafId = window.requestAnimationFrame(frame);
      return;
    }
    if (lastTs === 0) {
      lastTs = now;
      startTs = now;
    }
    const dt = Math.min((now - lastTs) / 1000, 0.05);
    const elapsed = (now - startTs) / 1000;
    lastTs = now;

    const shouldContinue = tick(dt, elapsed);
    if (shouldContinue === false) {
      running = false;
      rafId = null;
      return;
    }
    rafId = window.requestAnimationFrame(frame);
  };

  const onVisibility = () => {
    if (document.visibilityState === 'visible' && running) {
      lastTs = performance.now();
    }
  };

  return {
    start() {
      if (running || typeof window === 'undefined') return;
      running = true;
      lastTs = 0;
      document.addEventListener('visibilitychange', onVisibility);
      rafId = window.requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      if (rafId !== null && typeof window !== 'undefined') {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibility);
      }
    },
  };
}
