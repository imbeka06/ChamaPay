/**
 * Secure persistence abstraction.
 * Native: expo-secure-store (Keychain / Keystore). Web: localStorage fallback.
 * Used for the session token and the biometric-unlock preference — never raw passwords.
 */
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const PREFIX = 'chamapay.';

export const STORAGE_KEYS = {
  session: `${PREFIX}session`,
  biometricEnabled: `${PREFIX}biometricEnabled`,
} as const;

export async function getItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      return typeof localStorage === 'undefined' ? null : localStorage.getItem(key);
    } catch {
      return null;
    }
  }
  return SecureStore.getItemAsync(key);
}

export async function setItem(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* unavailable */
    }
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

export async function deleteItem(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      localStorage.removeItem(key);
    } catch {
      /* unavailable */
    }
    return;
  }
  await SecureStore.deleteItemAsync(key);
}
