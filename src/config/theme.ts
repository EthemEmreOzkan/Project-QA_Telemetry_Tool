export const COLORS = {
  background: '#0F1419',
  surface: '#182028',
  surfaceElevated: '#212C37',
  border: '#2D3B48',
  primary: '#3B82F6',
  primaryPressed: '#2563EB',
  success: '#22C55E',
  successMuted: '#14532D',
  danger: '#EF4444',
  dangerMuted: '#7F1D1D',
  warning: '#F59E0B',
  warningMuted: '#78350F',
  textPrimary: '#F3F4F6',
  textSecondary: '#9CA3AF',
  textMuted: '#6B7280',
  white: '#FFFFFF',
  overlayBackdrop: 'rgba(0, 0, 0, 0.72)',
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
  sm: 8,
  md: 12,
  lg: 16,
  full: 999,
} as const;

export const LAYOUT = {
  minTouchTarget: 44,
  tabBarHeight: 62,
} as const;
