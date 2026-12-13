export const COLORS = {
  background: '#080C12',
  surface: '#101722',
  surfaceElevated: '#172231',
  surfaceHighlight: '#1E2D40',
  border: '#223247',
  borderAccent: '#1D4E6E',
  accent: '#22D3EE',
  accentMuted: '#0A3142',
  primary: '#0EA5E9',
  primaryPressed: '#0284C7',
  success: '#10B981',
  successMuted: '#073B2B',
  danger: '#F43F5E',
  dangerMuted: '#4C0D1D',
  warning: '#F59E0B',
  warningMuted: '#422806',
  textPrimary: '#F8FAFC',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',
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
