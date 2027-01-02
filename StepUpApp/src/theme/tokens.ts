/**
 * STEPUP Mobile Design System Tokens
 * Aligned with frontend/tailwind.config.js (clinical INR storefront palette).
 * Ready for final updates from Prudhvi's Figma handoff.
 */
export const colors = {
  background: '#fbf9f6',
  surface: '#fbf9f6',
  surfaceLowest: '#ffffff',
  surfaceLow: '#f5f3f0',
  surfaceContainer: '#efeeeb',
  surfaceHigh: '#eae8e5',
  surfaceHighest: '#e4e2df',
  onSurface: '#1b1c1a',
  onSurfaceVariant: '#3f4946',
  outline: '#6f7976',
  outlineVariant: '#bec9c5',

  primary: '#004339',
  primaryContainer: '#0a5c50',
  onPrimary: '#ffffff',
  primaryFixed: '#aaf0e0',
  onPrimaryFixed: '#00201b',

  secondary: '#006b5f',
  secondaryContainer: '#6df5e1',
  onSecondary: '#ffffff',
  onSecondaryContainer: '#006f64',

  tertiary: '#5c2f00',
  tertiaryFixed: '#ffdcc3',

  error: '#ba1a1a',
  errorContainer: '#ffdad6',
  onError: '#ffffff',
  onErrorContainer: '#93000a',

  success: '#166534',
  successBg: '#dcfce7',
  warning: '#92400e',
  warningBg: '#fef3c7',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 36,
} as const;

export const radius = {
  sm: 8,
  md: 16,
  lg: 24,
  pill: 9999,
} as const;
