import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { useMotionPreference } from '../../hooks/useMotionPreference';
import {
  MOTION_DISTANCE,
  MOTION_DURATION,
  MOTION_EASING,
  MOTION_STAGGER,
  VIEWPORT_ONCE,
} from '../../lib/motionConfig';

interface StaggerGroupProps {
  children: ReactNode;
  className?: string;
  stagger?: number;
  delayChildren?: number;
}

export function StaggerGroup({
  children,
  className,
  stagger = MOTION_STAGGER.cards,
  delayChildren = 0.02,
}: StaggerGroupProps) {
  const { reducedMotion } = useMotionPreference();

  if (reducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      initial="hidden"
      whileInView="visible"
      viewport={VIEWPORT_ONCE}
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: stagger,
            delayChildren,
          },
        },
      }}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const { reducedMotion } = useMotionPreference();

  if (reducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      variants={{
        hidden: { opacity: 0, y: MOTION_DISTANCE.dashboardY, scale: 0.985 },
        visible: {
          opacity: 1,
          y: 0,
          scale: 1,
          transition: {
            duration: MOTION_DURATION.card,
            ease: MOTION_EASING.expoOut,
          },
        },
      }}
    >
      {children}
    </motion.div>
  );
}
