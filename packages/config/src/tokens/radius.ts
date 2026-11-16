export const radius = {
  none: 0,
  xs: 2,
  sm: 4,
  md: 6,
  lg: 10,
  xl: 14,
  '2xl': 20,
  full: 9999,
} as const;

export type Radius = typeof radius;
