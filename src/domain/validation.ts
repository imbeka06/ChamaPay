/**
 * Reusable validation functions (GUIDELINES §4.3 / §7). Pure and unit-testable.
 */

/**
 * Normalise a Kenyan phone number to E.164 254… form, or return null if invalid.
 * Accepts 07XX…/01XX…, 7XX…/1XX…, 2547XX…, +2547XX…, with spaces/dashes/parens.
 */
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

  // Final shape: 254 + (7|1) + 8 digits
  return /^254[17]\d{8}$/.test(digits) ? digits : null;
}

export function isValidKenyanPhone(raw: string): boolean {
  return normalizeKenyanPhone(raw) !== null;
}

/** A finite, strictly positive contribution amount. */
export function isValidAmount(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

/** Mask a normalised 254… number for public display (keep last 3 digits). */
export function maskPhone(phone: string | undefined): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 7) return '••••';
  return `${digits.slice(0, 4)}••••${digits.slice(-3)}`;
}
