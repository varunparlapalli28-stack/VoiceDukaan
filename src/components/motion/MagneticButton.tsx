import { useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { useMotionPreference } from '../../hooks/useMotionPreference';
import { MOTION_DAMPING } from '../../lib/motionConfig';
import { clamp, damp } from '../../lib/motionUtilities';

interface MagneticButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  strength?: number;
}

/**
 * Subtle cursor-following magnetic pull strictly for non-critical promotional
 * showcase CTAs (never for form submit or transaction confirmation buttons).
 */
export function MagneticButton({
  children,
  strength = 6,
  className = '',
  onPointerMove,
  onPointerLeave,
  ...rest
}: MagneticButtonProps) {
  const { reducedMotion } = useMotionPreference();
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const posRef = useRef({ cx: 0, cy: 0, tx: 0, ty: 0 });

  const animate = () => {
    const el = btnRef.current;
    if (!el) return;
    const s = posRef.current;
    s.cx = damp(s.cx, s.tx, MOTION_DAMPING.pointerLambda, 1 / 60, 0.08);
    s.cy = damp(s.cy, s.ty, MOTION_DAMPING.pointerLambda, 1 / 60, 0.08);
    el.style.transform = `translate3d(${s.cx.toFixed(2)}px, ${s.cy.toFixed(2)}px, 0)`;

    if (Math.abs(s.tx - s.cx) > 0.08 || Math.abs(s.ty - s.cy) > 0.08) {
      rafRef.current = window.requestAnimationFrame(animate);
    } else {
      rafRef.current = null;
    }
  };

  const handleMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    onPointerMove?.(e);
    if (reducedMotion || e.pointerType === 'touch') return;
    const el = btnRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const rx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2 || 1);
    const ry = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2 || 1);
    posRef.current.tx = clamp(rx, -1, 1) * strength;
    posRef.current.ty = clamp(ry, -1, 1) * strength;
    if (rafRef.current === null) {
      rafRef.current = window.requestAnimationFrame(animate);
    }
  };

  const handleLeave = (e: React.PointerEvent<HTMLButtonElement>) => {
    onPointerLeave?.(e);
    posRef.current.tx = 0;
    posRef.current.ty = 0;
    if (!reducedMotion && rafRef.current === null) {
      rafRef.current = window.requestAnimationFrame(animate);
    }
  };

  return (
    <button
      ref={btnRef}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className={`vd-press ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
