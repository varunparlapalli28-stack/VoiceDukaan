import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { useMotionPreference } from '../../hooks/useMotionPreference';
import {
  MOTION_DISTANCE,
  MOTION_DURATION,
  MOTION_EASING,
  VIEWPORT_ONCE,
} from '../../lib/motionConfig';

interface ScrollRevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  distance?: number;
  direction?: 'up' | 'down' | 'none';
  scaleFrom?: number;
}

export function ScrollReveal({
  children,
  className,
  delay = 0,
  distance = MOTION_DISTANCE.dashboardY,
  direction = 'up',
  scaleFrom = 0.99,
}: ScrollRevealProps) {
  const { reducedMotion } = useMotionPreference();

  if (reducedMotion) {
    return <div className={className}>{children}</div>;
  }

  const initialY =
    direction === 'up' ? distance : direction === 'down' ? -distance : 0;

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: initialY, scale: scaleFrom }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={VIEWPORT_ONCE}
      transition={{
        duration: MOTION_DURATION.card,
        delay,
        ease: MOTION_EASING.expoOut,
      }}
    >
      {children}
    </motion.div>
  );
}
