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
