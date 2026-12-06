/** Normalise a Kenyan phone number to E.164 254…, or null if invalid. */
export function normalizeKenyanPhone(raw: string): string | null {
  let digits = (raw ?? '').replace(/\D/g, '');
  if (digits.startsWith('254')) {
    // already country-coded
  } else if (digits.startsWith('0')) {
    digits = `254${digits.slice(1)}`;
  } else if (digits.length === 9 && /^[17]/.test(digits)) {
    digits = `254${digits}`;
  } else {
    return null;
  }
  return /^254[17]\d{8}$/.test(digits) ? digits : null;
}

/** Minimum viable password policy for self-registration and password changes. */
export function isValidPassword(password: string): boolean {
  return typeof password === 'string' && password.length >= 8 && password.length <= 128;
}

/** Invite codes are case-insensitive and always compared trimmed. */
export function normalizeInviteCode(raw: string): string {
  return (raw ?? '').trim().toUpperCase();
}

/**
 * Mask a normalised phone for member-facing views (keep the last 3 digits).
 * Idempotent, so a value that was already masked stays readable.
 */
export function maskPhone(phone: string | undefined): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 7) return '••••';
  return `${digits.slice(0, 4)}••••${digits.slice(-3)}`;
}
