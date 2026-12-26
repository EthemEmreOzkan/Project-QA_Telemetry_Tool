export const ROUTES = {
  LOGIN: 'Login',
  MAIN_TABS: 'MainTabs',
  DASHBOARD: 'Dashboard',
  SESSIONS: 'Sessions',
  ANALYTICS: 'Analytics',
  SETTINGS: 'Settings',
  SESSION_DETAIL: 'SessionDetail',
} as const;

export type AuthStackParamList = {
  [ROUTES.LOGIN]: undefined;
};

export type MainTabParamList = {
  [ROUTES.DASHBOARD]: undefined;
  [ROUTES.SESSIONS]: undefined;
  [ROUTES.ANALYTICS]: undefined;
  [ROUTES.SETTINGS]: undefined;
};

export type AppStackParamList = {
  [ROUTES.MAIN_TABS]: undefined;
  [ROUTES.SESSION_DETAIL]: { sessionId: string };
};
