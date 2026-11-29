import { useEffect, useRef, useState } from 'react';
import { useMotionPreference } from '../../hooks/useMotionPreference';

interface AnimatedCounterProps {
  value: number;
  formatter: (val: number) => string;
  className?: string;
}

/**
 * Deterministic 450ms eased counter that transitions smoothly from the previous
 * displayed figure to the exact database target without resetting on re-renders.
 */
export function AnimatedCounter({
  value,
  formatter,
  className,
}: AnimatedCounterProps) {
  const { reducedMotion } = useMotionPreference();
  const [displayValue, setDisplayValue] = useState<number>(value);
  const currentRef = useRef<number>(0);
  const mountedRef = useRef<boolean>(false);

  useEffect(() => {
    if (reducedMotion) {
      currentRef.current = value;
      mountedRef.current = true;
      setDisplayValue(value);
      return;
    }

    const from = mountedRef.current ? currentRef.current : Math.round(value * 0.65);
    mountedRef.current = true;
    const to = value;
    if (from === to) {
      setDisplayValue(to);
      return;
    }

    const durationMs = 420;
    const startTs = performance.now();
    let rafId: number | null = null;

    const tick = (now: number) => {
      const t = Math.min((now - startTs) / durationMs, 1);
      // Expo-out ease
      const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
      const next = Math.round(from + (to - from) * eased);
      currentRef.current = next;
      setDisplayValue(next);
      if (t < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        currentRef.current = to;
        setDisplayValue(to);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [value, reducedMotion]);

  return <span className={className}>{formatter(displayValue)}</span>;
}
