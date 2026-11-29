import { useEffect, useRef, useState } from 'react';
import { useMotionPreference } from '../../hooks/useMotionPreference';
import { MOTION_DAMPING } from '../../lib/motionConfig';
import { createRafLoop, damp } from '../../lib/motionUtilities';

interface AnimatedCounterProps {
  value: number;
  formatter: (val: number) => string;
  className?: string;
}

/**
 * Smoothly interpolates numeric KPI values using exponential dampening
 * and snaps cleanly to the exact database target once within epsilon.
 * Avoids replaying full zero-to-target animation on unrelated re-renders.
 */
export function AnimatedCounter({
  value,
  formatter,
  className,
}: AnimatedCounterProps) {
  const { reducedMotion } = useMotionPreference();
  const [displayValue, setDisplayValue] = useState<number>(value);
  const currentRef = useRef<number>(0);
  const initializedRef = useRef<boolean>(false);

  useEffect(() => {
    if (reducedMotion) {
      currentRef.current = value;
      initializedRef.current = true;
      setDisplayValue(value);
      return;
    }

    if (!initializedRef.current) {
      currentRef.current = 0;
      initializedRef.current = true;
    }

    const epsilon = Math.max(1, Math.abs(value) * 0.002);
    const loop = createRafLoop((dt) => {
      const next = damp(
        currentRef.current,
        value,
        MOTION_DAMPING.counterLambda,
        dt,
        epsilon,
      );
      currentRef.current = next;
      setDisplayValue(Math.round(next));
      if (next === value) {
        return false; // stop loop cleanly at rest
      }
      return true;
    });

    loop.start();
    return () => loop.stop();
  }, [value, reducedMotion]);

  return <span className={className}>{formatter(displayValue)}</span>;
}
