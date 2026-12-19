/**
 * Authentication service — talks to the backend. No fixtures.
 * Screens never call the API directly; keep that behind this boundary.
 */
import type { Role, Session, User } from '@/domain/models';
import { normalizeKenyanPhone } from '@/domain/validation';
import { api, ApiError } from './api';
import { STORAGE_KEYS, deleteItem, getItem, setItem } from './storage';

export interface Credentials {
  phone: string;
  password: string;
}

export interface RegistrationInput {
  name: string;
  phone: string;
  password: string;
  /** 'member' joins groups with a code; 'admin' organises groups. */
  role?: Role;
}

export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthError';
  }
}

export const MIN_PASSWORD_LENGTH = 8;

async function persistSession(session: Session): Promise<Session> {
  await setItem(STORAGE_KEYS.session, JSON.stringify(session));
  return session;
}

export async function signIn(credentials: Credentials): Promise<Session> {
  const phone = normalizeKenyanPhone(credentials.phone);
  if (!phone) throw new AuthError('Enter a valid Kenyan phone number.');

  try {
    const { token, user } = await api<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: { phone, password: credentials.password },
    });
    return persistSession({ token, user });
  } catch (e) {
    if (e instanceof ApiError) {
      if (e.status === 401) throw new AuthError('Invalid phone or password.');
      throw new AuthError(e.message);
    }
    throw new AuthError('Something went wrong. Try again.');
  }
}

export async function register(input: RegistrationInput): Promise<Session> {
  const phone = normalizeKenyanPhone(input.phone);
  if (!phone) throw new AuthError('Enter a valid Kenyan phone number.');
  if (!input.name.trim()) throw new AuthError('Enter your name.');
  if (input.password.length < MIN_PASSWORD_LENGTH) {
    throw new AuthError(`Use at least ${MIN_PASSWORD_LENGTH} characters for your password.`);
  }

  try {
    const { token, user } = await api<{ token: string; user: User }>('/auth/register', {
      method: 'POST',
      body: {
        name: input.name.trim(),
        phone,
        password: input.password,
        role: input.role ?? 'member',
      },
    });
    return persistSession({ token, user });
  } catch (e) {
    if (e instanceof ApiError) throw new AuthError(e.message);
    throw new AuthError('Something went wrong. Try again.');
  }
}

/** Persist a server-confirmed profile change into the stored session. */
export async function refreshStoredUser(user: User): Promise<Session | null> {
  const session = await restoreSession();
  if (!session) return null;
  return persistSession({ token: session.token, user });
}

export async function updateProfile(name: string): Promise<User> {
  const user = await api<User>('/auth/me', { method: 'PATCH', body: { name } });
  await refreshStoredUser(user);
  return user;
}

export async function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  if (newPassword.length < MIN_PASSWORD_LENGTH) {
    throw new AuthError(`Use at least ${MIN_PASSWORD_LENGTH} characters for your password.`);
  }
  await api<{ ok: true }>('/auth/password', {
    method: 'PATCH',
    body: { currentPassword, newPassword },
  });
}

export async function restoreSession(): Promise<Session | null> {
  const raw = await getItem(STORAGE_KEYS.session);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Session;
    return parsed && parsed.token && parsed.user ? parsed : null;
  } catch {
    return null;
  }
}

export async function signOut(): Promise<void> {
  await deleteItem(STORAGE_KEYS.session);
}

// Biometric-unlock preference (device-local convenience flag).
export async function isBiometricEnabled(): Promise<boolean> {
  return (await getItem(STORAGE_KEYS.biometricEnabled)) === 'true';
}

export async function setBiometricEnabled(enabled: boolean): Promise<void> {
  if (enabled) await setItem(STORAGE_KEYS.biometricEnabled, 'true');
  else await deleteItem(STORAGE_KEYS.biometricEnabled);
}
