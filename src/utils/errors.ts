/**
 * Screens should always show *why* a write failed instead of silently
 * resetting the button state. ApiError messages are already user-facing.
 */
export function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim()) return error.message;
  return fallback;
}
