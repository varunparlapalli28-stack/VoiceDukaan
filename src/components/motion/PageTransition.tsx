import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useMotionPreference } from '../../hooks/useMotionPreference';
import {
  MOTION_DISTANCE,
  MOTION_DURATION,
  MOTION_EASING,
} from '../../lib/motionConfig';

interface PageTransitionProps {
  routeKey: string;
  children: ReactNode;
}

/**
 * Fast, unobtrusive route transition tailored for business SaaS workflows.
 * Keeps VoiceProvider & navigation shell mounted so active voice sessions continue seamlessly.
 */
export function PageTransition({ routeKey, children }: PageTransitionProps) {
  const { reducedMotion } = useMotionPreference();

  if (reducedMotion) {
    return <div>{children}</div>;
  }

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={routeKey}
        initial={{ opacity: 0, y: MOTION_DISTANCE.pageY }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{
          duration: MOTION_DURATION.page,
          ease: MOTION_EASING.tactile,
        }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
