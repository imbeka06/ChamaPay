/**
 * Authentication service — Phase 2 uses local dev fixtures; Phase 5 swaps these
 * for the real backend (password verification + role claims + token issuance).
 * Screens must never talk to raw HTTP here; keep that behind this boundary.
 */
import { DEV_USERS } from '@/domain/fixtures';
import { normalizeKenyanPhone } from '@/domain/validation';
import type { Session, User } from '@/domain/models';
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

function toPublicUser(user: User & { password: string }): User {
  const { password: _password, ...rest } = user;
  return rest;
}

/** Simulate a round-trip so the UI can show a loading state (removed in Phase 5). */
const simulateNetwork = () => new Promise<void>((resolve) => setTimeout(resolve, 450));

export async function signIn(credentials: Credentials): Promise<Session> {
  await simulateNetwork();

  const phone = normalizeKenyanPhone(credentials.phone);
  if (!phone) throw new AuthError('Enter a valid Kenyan phone number.');

  const match = DEV_USERS.find(
    (u) => u.phone === phone && u.password === credentials.password,
  );
  if (!match) throw new AuthError('Invalid phone number or password.');

  const session: Session = { token: `dev-token-${match.id}`, user: toPublicUser(match) };
  await setItem(STORAGE_KEYS.session, JSON.stringify(session));
  return session;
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
