import { lazy, Suspense, useState } from 'react';
import { AlertTriangle, Check, Mic, MicOff } from 'lucide-react';
import { useMotionPreference } from '../../hooks/useMotionPreference';

const LazyVoiceSphereWebGL = lazy(() => import('../webgl/VoiceSphereWebGL'));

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

/**
 * Flagship interactive Voice Assistant orb.
 * Lazy-loads the Three.js WebGL procedural fluid sphere with custom GLSL Fresnel
 * & ring shaders, and falls back gracefully to CSS/accessible controls on
 * reduced-motion or WebGL-unsupported environments.
 */
export function VoiceOrb({
  state,
  size = 228,
  disabled = false,
  onClick,
  ariaLabel,
}: VoiceOrbProps) {
  const { reducedMotion } = useMotionPreference();
  const [webglFailed, setWebglFailed] = useState(false);

  const isListening = state === 'listening';
  const isError = state === 'error';
  const isSuccess = state === 'success';
  const isProcessing = state === 'processing';

  const coreBadgeClasses = isListening
    ? 'bg-[#16A34A]/90 text-white ring-4 ring-[#4ADE80]/40'
    : isError
      ? 'bg-rose-600/90 text-white ring-4 ring-rose-400/40'
      : isProcessing
        ? 'bg-amber-600/90 text-white ring-4 ring-amber-300/40'
        : 'bg-[#12372A]/85 text-white hover:bg-[#12372A] ring-2 ring-white/25';

  return (
    <div
      className="relative inline-flex items-center justify-center select-none"
      style={{ width: size, height: size }}
    >
      {!reducedMotion && !webglFailed ? (
        <Suspense
          fallback={
            <div
              className="rounded-full bg-[#16A34A]/15 vd-orb-fallback"
              style={{ width: size * 0.72, height: size * 0.72 }}
            />
          }
        >
          <LazyVoiceSphereWebGL
            state={state}
            size={size}
            interactivePointer={true}
            onWebGLError={() => setWebglFailed(true)}
            className="absolute inset-0 pointer-events-none"
          />
        </Suspense>
      ) : (
        <div
          aria-hidden="true"
          className={`absolute rounded-full pointer-events-none vd-orb-fallback ${
            isListening
              ? 'bg-[#16A34A]/20'
              : isError
                ? 'bg-rose-500/15'
                : 'bg-[#12372A]/12'
          }`}
          style={{ width: size * 0.72, height: size * 0.72 }}
        />
      )}

      {/* Accessible Interactive Mic Core */}
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={ariaLabel}
        className={`relative z-10 flex h-20 w-20 items-center justify-center rounded-full backdrop-blur-sm shadow-xl vd-press cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${coreBadgeClasses}`}
      >
        {isSuccess ? (
          <Check className="h-9 w-9" />
        ) : isError ? (
          <AlertTriangle className="h-8 w-8" />
        ) : isListening ? (
          <MicOff className="h-9 w-9" />
        ) : (
          <Mic className="h-9 w-9" />
        )}
      </button>
    </div>
  );
}
