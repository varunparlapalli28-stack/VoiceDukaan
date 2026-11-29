import { motion } from 'framer-motion';
import type { VoiceState } from '../../context/VoiceContext';
import { useMotionPreference } from '../../hooks/useMotionPreference';

const BAR_HEIGHTS = [12, 26, 18, 36, 24, 42, 30, 18, 34, 22, 16, 26];

export function AudioWaveform({ state }: { state: VoiceState }) {
  const { reducedMotion } = useMotionPreference();
  const active = state === 'listening' || state === 'responding';
  const processing = state === 'processing';

  return (
    <div
      className="flex items-center justify-center gap-1.5 h-11"
      aria-label={`Audio waveform ${state}`}
    >
      {BAR_HEIGHTS.map((maxH, idx) => (
        <motion.span
          key={idx}
          className={`w-1.5 rounded-full transition-colors duration-200 ${
            state === 'listening'
              ? 'bg-[#16A34A]'
              : state === 'responding'
                ? 'bg-[#12372A]'
                : processing
                  ? 'bg-amber-500'
                  : 'bg-[#12372A]/25'
          }`}
          animate={
            reducedMotion
              ? { height: active ? Math.round(maxH * 0.6) : 8, opacity: 0.75 }
              : active
                ? {
                    height: [8, maxH, 10, Math.max(12, maxH * 0.72), 8],
                    opacity: 1,
                  }
                : processing
                  ? {
                      height: [10, 18, 10],
                      opacity: [0.45, 1, 0.45],
                    }
                  : {
                      height: 8,
                      opacity: 0.55,
                    }
          }
          transition={
            !reducedMotion && (active || processing)
              ? {
                  duration: active ? 0.85 : 1.05,
                  repeat: Infinity,
                  delay: idx * 0.055,
                  ease: 'easeInOut',
                }
              : { duration: 0.2 }
          }
        />
      ))}
    </div>
  );
}
