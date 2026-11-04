/**
 * Authentication service — talks to the backend (Phase 5). No fixtures.
 * Screens never call the API directly; keep that behind this boundary.
 */
import type { Session, User } from '@/domain/models';
import { normalizeKenyanPhone } from '@/domain/validation';
import { api, ApiError } from './api';
import { STORAGE_KEYS, deleteItem, getItem, setItem } from './storage';

export interface Credentials {
  phone: string;
  password: string;
}

export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthError';
  }
}

export async function signIn(credentials: Credentials): Promise<Session> {
  const phone = normalizeKenyanPhone(credentials.phone);
  if (!phone) throw new AuthError('Enter a valid Kenyan phone number.');

  try {
    const { token, user } = await api<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: { phone, password: credentials.password },
    });
    const session: Session = { token, user };
    await setItem(STORAGE_KEYS.session, JSON.stringify(session));
    return session;
  } catch (e) {
    if (e instanceof ApiError) {
      if (e.status === 401) throw new AuthError('Invalid phone or password.');
      throw new AuthError(e.message);
    }
    throw new AuthError('Something went wrong. Try again.');
  }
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
