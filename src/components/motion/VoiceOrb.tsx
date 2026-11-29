import { useEffect, useRef, useState } from 'react';
import { Check, AlertTriangle, Mic, MicOff } from 'lucide-react';
import { useMotionPreference } from '../../hooks/useMotionPreference';
import { useViewportVisibility } from '../../hooks/useViewportVisibility';
import { MOTION_DAMPING } from '../../lib/motionConfig';
import { createRafLoop, damp } from '../../lib/motionUtilities';

export type OrbVisualState =
  | 'idle'
  | 'listening'
  | 'processing'
  | 'responding'
  | 'success'
  | 'error';

interface VoiceOrbProps {
  state: OrbVisualState;
  size?: number;
  disabled?: boolean;
  onClick?: () => void;
  ariaLabel?: string;
}

interface StateParams {
  amp: number;
  speed: number;
  ringPulse: number;
  orbitSpeed: number;
  hueR: number;
  hueG: number;
  hueB: number;
}

const STATE_TARGETS: Record<OrbVisualState, StateParams> = {
  idle: { amp: 2.8, speed: 1.1, ringPulse: 0.15, orbitSpeed: 0.35, hueR: 18, hueG: 55, hueB: 42 },
  listening: { amp: 9.5, speed: 3.2, ringPulse: 1.0, orbitSpeed: 1.4, hueR: 22, hueG: 163, hueB: 74 },
  processing: { amp: 5.5, speed: 2.6, ringPulse: 0.55, orbitSpeed: 3.1, hueR: 217, hueG: 119, hueB: 6 },
  responding: { amp: 8.2, speed: 2.8, ringPulse: 0.78, orbitSpeed: 1.6, hueR: 16, hueG: 145, hueB: 78 },
  success: { amp: 4.0, speed: 1.5, ringPulse: 0.9, orbitSpeed: 0.8, hueR: 22, hueG: 163, hueB: 74 },
  error: { amp: 6.5, speed: 3.6, ringPulse: 0.65, orbitSpeed: 0.6, hueR: 225, hueG: 29, hueB: 72 },
};

/**
 * Flagship fluid dimensional energy orb for VoiceDukaan.
 * Renders via lightweight Canvas 2D with DPR cap <= 2, offscreen IntersectionObserver pausing,
 * visibility-aware rAF suspension, exponential state dampening, and a clean CSS fallback.
 */
export function VoiceOrb({
  state,
  size = 196,
  disabled = false,
  onClick,
  ariaLabel,
}: VoiceOrbProps) {
  const { reducedMotion } = useMotionPreference();
  const { ref: containerRef, isVisible } = useViewportVisibility<HTMLDivElement>({
    once: false,
    threshold: 0.05,
  });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [canvasFailed, setCanvasFailed] = useState(false);

  const stateRef = useRef<OrbVisualState>(state);
  stateRef.current = state;

  const paramsRef = useRef<StateParams>({ ...STATE_TARGETS[state] });

  useEffect(() => {
    if (reducedMotion || !isVisible || canvasFailed) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setCanvasFailed(true);
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = size / 2;
    const cy = size / 2;
    const baseRadius = size * 0.28;
    const particleCount = 14;

    const loop = createRafLoop((dt, elapsed) => {
      const target = STATE_TARGETS[stateRef.current];
      const p = paramsRef.current;

      p.amp = damp(p.amp, target.amp, MOTION_DAMPING.orbLambda, dt, 0.01);
      p.speed = damp(p.speed, target.speed, MOTION_DAMPING.orbLambda, dt, 0.01);
      p.ringPulse = damp(p.ringPulse, target.ringPulse, MOTION_DAMPING.orbLambda, dt, 0.005);
      p.orbitSpeed = damp(p.orbitSpeed, target.orbitSpeed, MOTION_DAMPING.orbLambda, dt, 0.01);
      p.hueR = damp(p.hueR, target.hueR, MOTION_DAMPING.orbLambda, dt, 0.2);
      p.hueG = damp(p.hueG, target.hueG, MOTION_DAMPING.orbLambda, dt, 0.2);
      p.hueB = damp(p.hueB, target.hueB, MOTION_DAMPING.orbLambda, dt, 0.2);

      const rCol = Math.round(p.hueR);
      const gCol = Math.round(p.hueG);
      const bCol = Math.round(p.hueB);

      ctx.clearRect(0, 0, size, size);

      // 1. Soft atmospheric radial aura
      const auraGrad = ctx.createRadialGradient(cx, cy, baseRadius * 0.4, cx, cy, size * 0.49);
      auraGrad.addColorStop(0, `rgba(${rCol}, ${gCol}, ${bCol}, ${0.24 * (0.6 + p.ringPulse * 0.4)})`);
      auraGrad.addColorStop(0.65, `rgba(${rCol}, ${gCol}, ${bCol}, 0.07)`);
      auraGrad.addColorStop(1, 'rgba(247, 248, 242, 0)');
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.49, 0, Math.PI * 2);
      ctx.fill();

      // 2. Expanding concentric ripple rings during listening / responding / success
      if (p.ringPulse > 0.18) {
        for (let ring = 0; ring < 2; ring += 1) {
          const phase = ((elapsed * 0.65 + ring * 0.5) % 1);
          const ringR = baseRadius * (1.08 + phase * 0.65);
          const alpha = (1 - phase) * 0.34 * p.ringPulse;
          ctx.strokeStyle = `rgba(${rCol}, ${gCol}, ${bCol}, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // 3. Multi-layered organic fluid energy ribbons
      const layers = 2;
      for (let layer = 0; layer < layers; layer += 1) {
        const points = 56;
        ctx.beginPath();
        for (let i = 0; i <= points; i += 1) {
          const angle = (i / points) * Math.PI * 2;
          const wave1 = Math.sin(angle * 3 + elapsed * p.speed + layer * 1.4) * p.amp * 0.55;
          const wave2 = Math.cos(angle * 5 - elapsed * (p.speed * 0.75) + layer) * p.amp * 0.35;
          const radius = baseRadius + 4 + layer * 5 + wave1 + wave2;
          const x = cx + Math.cos(angle) * radius;
          const y = cy + Math.sin(angle) * radius;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.strokeStyle = `rgba(${rCol}, ${gCol}, ${bCol}, ${layer === 0 ? 0.55 : 0.28})`;
        ctx.lineWidth = layer === 0 ? 2 : 1.25;
        ctx.stroke();
      }

      // 4. Orbital energy particles (focused & accelerated during processing)
      for (let i = 0; i < particleCount; i += 1) {
        const baseAngle = (i / particleCount) * Math.PI * 2;
        const theta = baseAngle + elapsed * p.orbitSpeed * (i % 2 === 0 ? 1 : -0.65);
        const orbitR = baseRadius * 1.32 + Math.sin(elapsed * 2 + i) * 5;
        const px = cx + Math.cos(theta) * orbitR;
        const py = cy + Math.sin(theta) * orbitR;
        const dotSize = i % 3 === 0 ? 2.2 : 1.4;
        ctx.fillStyle = `rgba(${rCol}, ${gCol}, ${bCol}, ${stateRef.current === 'processing' ? 0.85 : 0.45})`;
        ctx.beginPath();
        ctx.arc(px, py, dotSize, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    loop.start();
    return () => loop.stop();
  }, [size, reducedMotion, isVisible, canvasFailed]);

  const isListening = state === 'listening';
  const isError = state === 'error';
  const isSuccess = state === 'success';
  const isProcessing = state === 'processing';

  const coreColorClass = isListening
    ? 'bg-[#16A34A] text-white ring-4 ring-[#16A34A]/25'
    : isError
      ? 'bg-rose-600 text-white ring-4 ring-rose-500/20'
      : isProcessing
        ? 'bg-amber-600 text-white ring-4 ring-amber-500/20'
        : 'bg-[#12372A] text-white hover:bg-[#0d291f]';

  return (
    <div
      ref={containerRef}
      className="relative inline-flex items-center justify-center select-none"
      style={{ width: size, height: size }}
    >
      {/* Canvas 2D fluid aura OR static/CSS fallback */}
      {!reducedMotion && !canvasFailed ? (
        <canvas
          ref={canvasRef}
          width={size}
          height={size}
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
        />
      ) : (
        <div
          aria-hidden="true"
          className={`absolute rounded-full pointer-events-none vd-orb-fallback ${
            isListening
              ? 'bg-[#16A34A]/15'
              : isError
                ? 'bg-rose-500/15'
                : 'bg-[#12372A]/10'
          }`}
          style={{ width: size * 0.78, height: size * 0.78 }}
        />
      )}

      {/* Interactive Accessible Microphone Core */}
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={ariaLabel}
        className={`relative z-10 flex h-24 w-24 items-center justify-center rounded-full shadow-lg vd-press cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${coreColorClass}`}
      >
        {isSuccess ? (
          <Check className="h-10 w-10" />
        ) : isError ? (
          <AlertTriangle className="h-9 w-9" />
        ) : isListening ? (
          <MicOff className="h-10 w-10" />
        ) : (
          <Mic className="h-10 w-10" />
        )}
      </button>
    </div>
  );
}
