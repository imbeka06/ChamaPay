import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';

import type { Role, Session, User } from '@/domain/models';
import { setUnauthorizedHandler } from '@/services/api';
import { authenticateAsync } from '@/services/biometric';
import {
  isBiometricEnabled,
  register as serviceRegister,
  restoreSession,
  setBiometricEnabled,
  signIn as serviceSignIn,
  signOut as serviceSignOut,
  updateProfile as serviceUpdateProfile,
  type Credentials,
  type RegistrationInput,
} from '@/services/auth';

export interface AuthContextValue {
  /** Active authenticated session (null while locked or logged out). */
  session: Session | null;
  /** True while the initial secure-store restore is in flight. */
  isLoading: boolean;
  /** True when a session exists but is awaiting biometric unlock. */
  isLocked: boolean;
  role: Role | null;
  signIn: (credentials: Credentials, enableBiometric?: boolean) => Promise<Session>;
  register: (input: RegistrationInput, enableBiometric?: boolean) => Promise<Session>;
  signOut: () => Promise<void>;
  /** Persist a server-confirmed profile change and update the live session. */
  updateUser: (name: string) => Promise<User>;
  /** Prompt device biometrics and, on success, unlock the pending session. */
  unlockWithBiometric: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLocked, setIsLocked] = useState(false);
  const pendingSession = useRef<Session | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const [biometricOn, stored] = await Promise.all([
        isBiometricEnabled(),
        restoreSession(),
      ]);
      if (!active) return;

      if (stored && biometricOn) {
        pendingSession.current = stored;
        setSession(null);
        setIsLocked(true);
      } else {
        setSession(stored);
        setIsLocked(false);
      }
      setIsLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  const signOut = useCallback(async () => {
    await serviceSignOut();
    pendingSession.current = null;
    setSession(null);
    setIsLocked(false);
  }, []);

  // A rejected token (401) means the stored session is no longer usable.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      pendingSession.current = null;
      setSession(null);
      setIsLocked(false);
      void serviceSignOut();
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const signIn = useCallback(
    async (credentials: Credentials, enableBiometric = false): Promise<Session> => {
      const next = await serviceSignIn(credentials);
      if (enableBiometric) await setBiometricEnabled(true);
      pendingSession.current = null;
      setIsLocked(false);
      setSession(next);
      return next;
    },
    [],
  );

  const register = useCallback(
    async (input: RegistrationInput, enableBiometric = false): Promise<Session> => {
      const next = await serviceRegister(input);
      if (enableBiometric) await setBiometricEnabled(true);
      pendingSession.current = null;
      setIsLocked(false);
      setSession(next);
      return next;
    },
    [],
  );

  const updateUser = useCallback(async (name: string): Promise<User> => {
    const user = await serviceUpdateProfile(name);
    setSession((current) => (current ? { ...current, user } : current));
    return user;
  }, []);

  const unlockWithBiometric = useCallback(async (): Promise<boolean> => {
    const ok = await authenticateAsync('Unlock ChamaPay');
    if (!ok) return false;
    if (pendingSession.current) {
      setSession(pendingSession.current);
      pendingSession.current = null;
      setIsLocked(false);
      return true;
    }
    return false;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      isLoading,
      isLocked,
      role: session?.user.role ?? null,
      signIn,
      register,
      signOut,
      updateUser,
      unlockWithBiometric,
    }),
    [session, isLoading, isLocked, signIn, register, signOut, updateUser, unlockWithBiometric],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useSession(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useSession must be used within an AuthProvider');
  return ctx;
}
