/**
 * Client configuration.
 *
 * In development the packager host is reused for the API: when you scan the QR
 * code, `localhost` on the phone is the phone itself, so the app talks to the
 * machine running `expo start` on port 4000 instead. Set `EXPO_PUBLIC_API_URL`
 * to override (staging/production builds, tunnel mode, or a backend elsewhere).
 */
import Constants from 'expo-constants';

const DEFAULT_API_PORT = 4000;
const LOCALHOST = `http://localhost:${DEFAULT_API_PORT}/api`;

/** `"192.168.1.5:8081"` -> `"http://192.168.1.5:4000/api"`. */
function apiUrlFromPackager(): string | null {
  const hostUri = Constants.expoConfig?.hostUri;
  if (!hostUri) return null;

  // Drop the Metro port (and any path) to keep only the host.
  const host = hostUri.replace(/^.*?\/\//, '').split('/')[0].replace(/:\d+$/, '');
  if (!host) return null;

  return `http://${host}:${DEFAULT_API_PORT}/api`;
}

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ?? apiUrlFromPackager() ?? LOCALHOST;
