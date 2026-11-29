export const MOTION_EASING = {
  /** Studio expo-out curve for masked typography and flagship entrances */
  expoOut: [0.16, 1, 0.3, 1] as const,
  /** Crisp responsive curve for dashboard cards and controls */
  tactile: [0.22, 1, 0.36, 1] as const,
  /** Smooth symmetric curve for gentle ambient breathing */
  inOut: [0.45, 0, 0.55, 1] as const,
};

export const MOTION_DURATION = {
  micro: 0.16,
  page: 0.22,
  card: 0.44,
  textReveal: 0.68,
  counter: 0.65,
};

export const MOTION_STAGGER = {
  tight: 0.045,
  cards: 0.065,
  words: 0.04,
};

export const MOTION_DISTANCE = {
  pageY: 10,
  dashboardY: 14,
  showcaseY: 32,
};

export const MOTION_DAMPING = {
  scrollLambda: 12,
  pointerLambda: 14,
  counterLambda: 9,
  orbLambda: 7,
  epsilon: 0.001,
};

export const VIEWPORT_ONCE = {
  once: true,
  amount: 0.12,
} as const;
