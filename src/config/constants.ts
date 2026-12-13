export const STORAGE_KEYS = {
  SESSIONS: '@qa_telemetry/sessions_v1',
  PROJECTS: '@qa_telemetry/projects_v1',
  APP_SETTINGS: '@qa_telemetry/app_settings_v1',
} as const;

export const DEFAULT_MANUAL_TELEMETRY = {
  AVG_FPS: 58.4,
  DROPPED_FRAMES: 0,
  AVG_TEMP_C: 37.6,
  MAX_TEMP_C: 39.2,
  AVG_RAM_MB: 2420,
} as const;

export const VALIDATION_LIMITS = {
  MIN_DURATION_SEC: 1,
  MAX_DURATION_SEC: 86400,
} as const;
