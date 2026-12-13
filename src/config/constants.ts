export const STORAGE_KEYS = {
  SESSIONS: '@qa_telemetry/sessions_v1',
} as const;

export const MOCK_AUTH_DELAY_MS = 400;

export const MOCK_TELEMETRY_INTERVAL_MS = 1000;

export const MOCK_USER = {
  id: 'mock-qa-user-01',
  displayName: 'QA Tester',
  email: 'qa.tester@example.com',
} as const;

export const DEFAULT_MANUAL_TELEMETRY = {
  AVG_FPS: 58.4,
  AVG_TEMP_C: 37.6,
  MAX_TEMP_C: 39.2,
  AVG_RAM_MB: 2420,
} as const;

export const MOCK_TELEMETRY_BASELINE = {
  FPS: 59.0,
  TEMP_C: 37.4,
  RAM_MB: 2380,
  TOTAL_RAM_MB: 6144,
} as const;

export const THERMAL_THRESHOLDS = {
  WARM_C: 39.0,
  HOT_C: 42.0,
} as const;

export const VALIDATION_LIMITS = {
  MIN_DURATION_SEC: 1,
  MAX_DURATION_SEC: 86400,
} as const;
