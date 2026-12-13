import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import { MOCK_AUTH_DELAY_MS, MOCK_USER } from '../config/constants';
import { STRINGS } from '../config/strings';
import type { AuthUser } from '../types/auth';

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isSigningIn: boolean;
  authError: string | null;
  signInWithMockGoogle: () => Promise<void>;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const isSigningInRef = useRef(false);

  const signInWithMockGoogle = useCallback(async () => {
    if (isSigningInRef.current) {
      return;
    }

    isSigningInRef.current = true;
    setIsSigningIn(true);
    setAuthError(null);

    try {
      await new Promise<void>(resolve => {
        setTimeout(resolve, MOCK_AUTH_DELAY_MS);
      });

      setUser({
        id: MOCK_USER.id,
        displayName: MOCK_USER.displayName,
        email: MOCK_USER.email,
      });
    } catch {
      setAuthError(STRINGS.login.signInError);
    } finally {
      isSigningInRef.current = false;
      setIsSigningIn(false);
    }
  }, []);

  const signOut = useCallback(() => {
    setUser(null);
    setAuthError(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: user !== null,
      isSigningIn,
      authError,
      signInWithMockGoogle,
      signOut,
    }),
    [user, isSigningIn, authError, signInWithMockGoogle, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }

  return context;
}
