export const GOOGLE_AUTH_PLACEHOLDER_WEB_CLIENT_ID =
  'YOUR_WEB_CLIENT_ID.apps.googleusercontent.com';

export const GOOGLE_AUTH_CONFIG = {
  // Web Application OAuth Client ID from Google Cloud Console.
  WEB_CLIENT_ID:
    '780493099190-mc4fhj6ev3ht4ba63lpqf1s4g4f5mebm.apps.googleusercontent.com',
  SCOPES: ['https://www.googleapis.com/auth/spreadsheets'] as const,
} as const;

export const GOOGLE_SHEETS_CONFIG = {
  BASE_URL: 'https://sheets.googleapis.com/v4/spreadsheets',
  CLEAR_RANGES: ['A:H', 'J:O', 'Q:Y'] as const,
  VALUE_INPUT_OPTION: 'USER_ENTERED',
} as const;

export function isGoogleAuthConfigured(): boolean {
  const clientId = GOOGLE_AUTH_CONFIG.WEB_CLIENT_ID.trim();
  return (
    clientId.length > 0 && clientId !== GOOGLE_AUTH_PLACEHOLDER_WEB_CLIENT_ID
  );
}
