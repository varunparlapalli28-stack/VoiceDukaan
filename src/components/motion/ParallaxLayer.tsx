import { useRef, type ReactNode } from 'react';
import { useMotionPreference } from '../../hooks/useMotionPreference';
import { useScrollProgress } from '../../hooks/useScrollProgress';

interface ParallaxLayerProps {
  children: ReactNode;
  className?: string;
  /** Maximum vertical displacement in pixels across scroll travel */
  offsetPx?: number;
}

/**
 * Lightweight GPU-only parallax wrapper powered by our decoupled rAF dampened
 * scroll telemetry. Never triggers React state updates during scroll.
 */
export function ParallaxLayer({
  children,
  className = '',
  offsetPx = 18,
}: ParallaxLayerProps) {
  const { reducedMotion } = useMotionPreference();
  const layerRef = useRef<HTMLDivElement | null>(null);

  useScrollProgress((telemetry) => {
    const el = layerRef.current;
    if (!el || reducedMotion) return;
    const shift = (telemetry.progress - 0.5) * -offsetPx * 2;
    el.style.transform = `translate3d(0, ${shift.toFixed(2)}px, 0)`;
  });

  return (
    <div ref={layerRef} className={className}>
      {children}
    </div>
  );
}
