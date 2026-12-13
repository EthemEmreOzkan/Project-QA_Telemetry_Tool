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
import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import {
  GOOGLE_AUTH_CONFIG,
  isGoogleAuthConfigured,
} from '../config/googleAuth';
import { STRINGS } from '../config/strings';
import type { AuthUser } from '../types/auth';

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isCheckingSession: boolean;
  isSigningIn: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  getAccessToken: () => Promise<string>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

function resolveSignInErrorMessage(error: unknown): string {
  if (!isErrorWithCode(error)) {
    return STRINGS.login.signInError;
  }

  switch (error.code) {
    case statusCodes.SIGN_IN_CANCELLED:
      return STRINGS.login.signInCancelled;
    case statusCodes.IN_PROGRESS:
      return STRINGS.login.signInInProgress;
    case statusCodes.PLAY_SERVICES_NOT_AVAILABLE:
      return STRINGS.login.playServicesUnavailable;
    default:
      return STRINGS.login.signInError;
  }
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const isSigningInRef = useRef(false);

  useEffect(() => {
    let isMounted = true;

    async function restoreSession() {
      if (!isGoogleAuthConfigured()) {
        if (isMounted) {
          setIsCheckingSession(false);
        }
        return;
      }

      GoogleSignin.configure({
        webClientId: GOOGLE_AUTH_CONFIG.WEB_CLIENT_ID,
        scopes: [...GOOGLE_AUTH_CONFIG.SCOPES],
      });

      try {
        const response = await GoogleSignin.signInSilently();

        if (isMounted && response.type === 'success') {
          const { id, name, email, photo } = response.data.user;
          setUser({
            id,
            displayName: name ?? email,
            email,
            photoUrl: photo ?? null,
          });
        }
      } catch {
        if (isMounted) {
          setUser(null);
        }
      } finally {
        if (isMounted) {
          setIsCheckingSession(false);
        }
      }
    }

    restoreSession();

    return () => {
      isMounted = false;
    };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    if (isSigningInRef.current) {
      return;
    }

    if (!isGoogleAuthConfigured()) {
      setAuthError(STRINGS.login.notConfiguredError);
      return;
    }

    isSigningInRef.current = true;
    setIsSigningIn(true);
    setAuthError(null);

    try {
      await GoogleSignin.hasPlayServices({
        showPlayServicesUpdateDialog: true,
      });

      const response = await GoogleSignin.signIn();

      if (isSuccessResponse(response)) {
        const { id, name, email, photo } = response.data.user;
        setUser({
          id,
          displayName: name ?? email,
          email,
          photoUrl: photo ?? null,
        });
      } else {
        setAuthError(STRINGS.login.signInCancelled);
      }
    } catch (error) {
      setAuthError(resolveSignInErrorMessage(error));
    } finally {
      isSigningInRef.current = false;
      setIsSigningIn(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    setAuthError(null);

    try {
      if (isGoogleAuthConfigured()) {
        await GoogleSignin.signOut();
      }
      setUser(null);
    } catch {
      setAuthError(STRINGS.login.signOutError);
    }
  }, []);

  const getAccessToken = useCallback(async (): Promise<string> => {
    try {
      const tokens = await GoogleSignin.getTokens();

      if (!tokens.accessToken) {
        throw new Error(STRINGS.login.tokenError);
      }

      return tokens.accessToken;
    } catch {
      throw new Error(STRINGS.login.tokenError);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: user !== null,
      isCheckingSession,
      isSigningIn,
      authError,
      signInWithGoogle,
      signOut,
      getAccessToken,
    }),
    [
      user,
      isCheckingSession,
      isSigningIn,
      authError,
      signInWithGoogle,
      signOut,
      getAccessToken,
    ],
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
