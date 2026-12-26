export const COLORS = {
  background: '#000000',
  surface: '#19191B',
  surfaceElevated: '#242426',
  surfaceHighlight: '#303033',
  border: '#323235',
  borderAccent: '#49494C',
  accent: '#FFFFFF',
  accentMuted: '#303033',
  primary: '#414145',
  primaryPressed: '#2B2B2E',
  success: '#65D6A6',
  successMuted: '#17362B',
  danger: '#FF9399',
  dangerMuted: '#42242B',
  warning: '#F59E0B',
  warningMuted: '#422806',
  textPrimary: '#FFFFFF',
  textSecondary: '#BFBFC4',
  textMuted: '#98989F',
  white: '#FFFFFF',
  overlayBackdrop: 'rgba(4, 8, 14, 0.80)',
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const FONT_SIZES = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 18,
  xl: 22,
  xxl: 28,
} as const;

export const BORDER_RADII = {
  sm: 10,
  md: 14,
  lg: 20,
  full: 999,
} as const;

export const LAYOUT = {
  minTouchTarget: 44,
  tabBarHeight: 62,
} as const;
