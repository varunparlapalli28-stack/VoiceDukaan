import { motion } from 'framer-motion';
import { useMotionPreference } from '../../hooks/useMotionPreference';
import {
  MOTION_DURATION,
  MOTION_EASING,
  MOTION_STAGGER,
  VIEWPORT_ONCE,
} from '../../lib/motionConfig';
import { containsIndicScript } from '../../lib/motionUtilities';

interface TextRevealProps {
  text: string;
  as?: 'h1' | 'h2' | 'h3' | 'p' | 'span';
  className?: string;
  mode?: 'line' | 'word';
  delay?: number;
  rotate?: number;
}

/**
 * Masked kinetic typography reveal inspired by studio scroll entrances.
 * Automatically keeps Telugu and Hindi text as intact masked phrases so
 * Indic ligatures and vowel signs never split or clip across spans.
 */
export function TextReveal({
  text,
  as = 'h2',
  className = '',
  mode = 'word',
  delay = 0,
  rotate = 1.2,
}: TextRevealProps) {
  const { reducedMotion } = useMotionPreference();
  const Tag = as;

  if (reducedMotion) {
    return <Tag className={className}>{text}</Tag>;
  }

  const isIndic = containsIndicScript(text);
  const usePhraseReveal = mode === 'line' || isIndic;

  if (usePhraseReveal) {
    return (
      <Tag className={`overflow-hidden ${className}`}>
        <motion.span
          className="inline-block will-change-transform"
          initial={{ y: '105%', opacity: 0, rotate }}
          whileInView={{ y: '0%', opacity: 1, rotate: 0 }}
          viewport={VIEWPORT_ONCE}
          transition={{
            duration: MOTION_DURATION.textReveal,
            delay,
            ease: MOTION_EASING.expoOut,
          }}
        >
          {text}
        </motion.span>
      </Tag>
    );
  }

  const words = text.split(/\s+/).filter(Boolean);

  return (
    <Tag className={className} aria-label={text}>
      {words.map((word, idx) => (
        <span
          key={`${word}-${idx}`}
          aria-hidden="true"
          className="inline-block overflow-hidden align-bottom mr-[0.26em] last:mr-0"
        >
          <motion.span
            className="inline-block"
            initial={{ y: '110%', opacity: 0, rotate }}
            whileInView={{ y: '0%', opacity: 1, rotate: 0 }}
            viewport={VIEWPORT_ONCE}
            transition={{
              duration: MOTION_DURATION.textReveal,
              delay: delay + idx * MOTION_STAGGER.words,
              ease: MOTION_EASING.expoOut,
            }}
          >
            {word}
          </motion.span>
        </span>
      ))}
    </Tag>
  );
}
