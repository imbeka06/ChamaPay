/**
 * Client configuration. `EXPO_PUBLIC_API_URL` is inlined by Expo at build time;
 * point it at your backend (e.g. your machine's LAN IP when testing on a device,
 * since `localhost` on a phone refers to the phone itself).
 */
export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000/api';
