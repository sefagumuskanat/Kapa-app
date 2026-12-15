/** 8px tabanlı boşluk sistemi. */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 40,
  xxxl: 48,
} as const;

/**
 * Köşe yarıçapları — kartvizit köşesi gibi, baloncuk gibi değil.
 * Yuvarlak hâlâ yumuşak ama artık şekil ön planda değil.
 */
export const radius = {
  sm: 6,
  md: 10,
  lg: 14,
  xl: 18,
  xxl: 22,
  pill: 999,
} as const;

/** Erişilebilir minimum dokunma alanı. */
export const TOUCH_TARGET = 44;

export const layout = {
  screenPadding: spacing.md,
  cardPadding: spacing.md,
  tabBarHeight: 64,
} as const;
