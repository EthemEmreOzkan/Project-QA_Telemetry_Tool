import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import { AppState } from 'react-native';
import { STRINGS } from '../config/strings';
import {
  consumePendingOverlaySessions,
  subscribeToOverlaySessionsAvailable,
} from '../native/overlayBridge';
import { extractSpreadsheetId } from '../services/googleSheetsService';
import {
  createProject,
  createSession,
  createSessionsBatch,
  deleteProject,
  deleteSession,
  loadAppSettings,
  loadProjects,
  loadSessions,
  markSessionsSynced,
  saveAppSettings,
  updateSession,
} from '../services/storageService';
import type { CreateProjectInput, QAProject } from '../types/project';
import type {
  CreateSessionInput,
  QASession,
  UpdateSessionInput,
} from '../types/session';
import type { AppSettings } from '../types/settings';

const EMPTY_SETTINGS: AppSettings = {
  gameName: '',
  googleSheetId: '',
};

interface SessionContextValue {
  sessions: QASession[];
  projects: QAProject[];
  appSettings: AppSettings;
  isLoading: boolean;
  error: string | null;
  refreshSessions: () => Promise<void>;
  addProject: (input: CreateProjectInput) => Promise<QAProject>;
  removeProject: (projectId: string) => Promise<void>;
  addSession: (input: CreateSessionInput) => Promise<void>;
  editSession: (sessionId: string, updates: UpdateSessionInput) => Promise<void>;
  removeSession: (sessionId: string) => Promise<void>;
  markSessionsAsSynced: (sessionIds: string[]) => Promise<void>;
  updateAppSettings: (settings: AppSettings) => Promise<AppSettings>;
  getSessionById: (sessionId: string) => QASession | undefined;
}

const SessionContext = createContext<SessionContextValue | undefined>(
  undefined,
);

interface SessionProviderProps {
  children: ReactNode;
}

export function SessionProvider({ children }: SessionProviderProps) {
  const [sessions, setSessions] = useState<QASession[]>([]);
  const [projects, setProjects] = useState<QAProject[]>([]);
  const [appSettings, setAppSettings] = useState<AppSettings>(EMPTY_SETTINGS);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const isImportingOverlayRef = useRef(false);

  const importPendingOverlaySessions = useCallback(async () => {
    if (isImportingOverlayRef.current) {
      return;
    }

    isImportingOverlayRef.current = true;
    try {
      const pendingInputs = await consumePendingOverlaySessions();
      if (pendingInputs.length > 0) {
        const updated = await createSessionsBatch(pendingInputs);
        setSessions(updated);
      }
    } catch {
      setError(STRINGS.sessions.loadError);
    } finally {
      isImportingOverlayRef.current = false;
    }
  }, []);

  const refreshSessions = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      await importPendingOverlaySessions();
      const [storedSessions, storedProjects, storedSettings] =
        await Promise.all([loadSessions(), loadProjects(), loadAppSettings()]);
      setSessions(storedSessions);
      setProjects(storedProjects);
      setAppSettings(storedSettings);
    } catch {
      setError(STRINGS.sessions.loadError);
    } finally {
      setIsLoading(false);
    }
  }, [importPendingOverlaySessions]);

  useEffect(() => {
    let isMounted = true;

    async function loadInitialData() {
      try {
        const pendingInputs = await consumePendingOverlaySessions();
        if (pendingInputs.length > 0) {
          await createSessionsBatch(pendingInputs);
        }

        const [storedSessions, storedProjects, storedSettings] =
          await Promise.all([
            loadSessions(),
            loadProjects(),
            loadAppSettings(),
          ]);

        if (isMounted) {
          setSessions(storedSessions);
          setProjects(storedProjects);
          setAppSettings(storedSettings);
          setError(null);
        }
      } catch {
        if (isMounted) {
          setError(STRINGS.sessions.loadError);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadInitialData();

    const unsubscribeOverlaySessions = subscribeToOverlaySessionsAvailable(
      () => {
        importPendingOverlaySessions();
      },
    );

    const appStateSubscription = AppState.addEventListener(
      'change',
      nextState => {
        if (nextState === 'active') {
          importPendingOverlaySessions();
        }
      },
    );

    return () => {
      isMounted = false;
      unsubscribeOverlaySessions();
      appStateSubscription.remove();
    };
  }, [importPendingOverlaySessions]);

  const addProject = useCallback(async (input: CreateProjectInput) => {
    const normalizedSheetId = input.googleSheetId
      ? extractSpreadsheetId(input.googleSheetId)
      : '';
    const { project, projects: updatedProjects } = await createProject({
      name: input.name,
      googleSheetId: normalizedSheetId,
    });
    setProjects(updatedProjects);
    return project;
  }, []);

  const removeProject = useCallback(async (projectId: string) => {
    const updatedProjects = await deleteProject(projectId);
    setProjects(updatedProjects);
  }, []);

  const addSession = useCallback(async (input: CreateSessionInput) => {
    const updated = await createSession(input);
    setSessions(updated);
  }, []);

  const editSession = useCallback(
    async (sessionId: string, updates: UpdateSessionInput) => {
      const updated = await updateSession(sessionId, updates);
      setSessions(updated);
    },
    [],
  );

  const removeSession = useCallback(async (sessionId: string) => {
    const updated = await deleteSession(sessionId);
    setSessions(updated);
  }, []);

  const markSessionsAsSynced = useCallback(async (sessionIds: string[]) => {
    const updated = await markSessionsSynced(sessionIds);
    setSessions(updated);
  }, []);

  const updateAppSettings = useCallback(async (settings: AppSettings) => {
    const saved = await saveAppSettings({
      gameName: settings.gameName,
      googleSheetId: extractSpreadsheetId(settings.googleSheetId),
    });
    setAppSettings(saved);
    return saved;
  }, []);

  const getSessionById = useCallback(
    (sessionId: string) => sessions.find(item => item.id === sessionId),
    [sessions],
  );

  const value = useMemo<SessionContextValue>(
    () => ({
      sessions,
      projects,
      appSettings,
      isLoading,
      error,
      refreshSessions,
      addProject,
      removeProject,
      addSession,
      editSession,
      removeSession,
      markSessionsAsSynced,
      updateAppSettings,
      getSessionById,
    }),
    [
      sessions,
      projects,
      appSettings,
      isLoading,
      error,
      refreshSessions,
      addProject,
      removeProject,
      addSession,
      editSession,
      removeSession,
      markSessionsAsSynced,
      updateAppSettings,
      getSessionById,
    ],
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSessions(): SessionContextValue {
  const context = useContext(SessionContext);

  if (!context) {
    throw new Error('useSessions must be used inside SessionProvider');
  }

  return context;
}
