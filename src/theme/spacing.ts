/**
 * Spacing scale (8pt base) and radii, elevation, layout tokens.
 */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
} as const;

export const radii = {
  sm: 6,
  md: 10,
  lg: 14,
  xl: 20,
  pill: 999,
} as const;

export const touch = {
  min: 48, // minimum touch target (dp)
} as const;

export const elevation = {
  card: 2,
  sheet: 8,
  modal: 16,
} as const;
