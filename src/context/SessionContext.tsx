import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import { STRINGS } from '../config/strings';
import {
  createSession,
  deleteSession,
  loadSessions,
  updateSession,
} from '../services/storageService';
import type {
  CreateSessionInput,
  QASession,
  UpdateSessionInput,
} from '../types/session';

interface SessionContextValue {
  sessions: QASession[];
  isLoading: boolean;
  error: string | null;
  refreshSessions: () => Promise<void>;
  addSession: (input: CreateSessionInput) => Promise<void>;
  editSession: (sessionId: string, updates: UpdateSessionInput) => Promise<void>;
  removeSession: (sessionId: string) => Promise<void>;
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
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshSessions = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const stored = await loadSessions();
      setSessions(stored);
    } catch {
      setError(STRINGS.sessions.loadError);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function loadInitialSessions() {
      try {
        const stored = await loadSessions();

        if (isMounted) {
          setSessions(stored);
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

    loadInitialSessions();

    return () => {
      isMounted = false;
    };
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

  const getSessionById = useCallback(
    (sessionId: string) => sessions.find(item => item.id === sessionId),
    [sessions],
  );

  const value = useMemo<SessionContextValue>(
    () => ({
      sessions,
      isLoading,
      error,
      refreshSessions,
      addSession,
      editSession,
      removeSession,
      getSessionById,
    }),
    [
      sessions,
      isLoading,
      error,
      refreshSessions,
      addSession,
      editSession,
      removeSession,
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
