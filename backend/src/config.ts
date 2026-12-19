import 'dotenv/config';

function read(name: string, fallback: string): string {
  return process.env[name] ?? fallback;
}

function readList(name: string, fallback: string): string[] {
  return read(name, fallback)
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
}

/**
 * `PORT=0` (common in dev tooling shells) would bind a random port, which the
 * mobile app can never reach, so ignore anything that is not a real port.
 */
function readPort(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  const port = Number(raw);
  return raw && Number.isInteger(port) && port > 0 && port < 65_536 ? port : fallback;
}

/** Production must never fall back to the public dev secret. */
function readJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  if (secret) return secret;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be set in production.');
  }
  return 'dev-secret-change-me';
}

export const config = {
  port: readPort('PORT', 4000),
  jwtSecret: readJwtSecret(),

  /** Comma-separated allowlist. '*' keeps the permissive dev default. */
  corsOrigins: readList('CORS_ORIGINS', '*'),

  paystack: {
    secretKey: read('PAYSTACK_SECRET_KEY', ''),
    /** Override for tests / sandbox proxies. */
    baseUrl: read('PAYSTACK_BASE_URL', 'https://api.paystack.co'),
    /** Paystack requires an email; members only have phones. */
    emailDomain: read('PAYSTACK_EMAIL_DOMAIN', 'chamapay.app'),
  },

  seed: {
    adminName: read('SEED_ADMIN_NAME', 'Wanjiku Kamau'),
    adminPhone: read('SEED_ADMIN_PHONE', '254712345678'),
    adminPassword: read('SEED_ADMIN_PASSWORD', 'admin123'),
    memberName: read('SEED_MEMBER_NAME', 'Brian Otieno'),
    memberPhone: read('SEED_MEMBER_PHONE', '254723456789'),
    memberPassword: read('SEED_MEMBER_PASSWORD', 'member123'),
  },
};

/** Payments are live only when a Paystack secret key is present. */
export function isPaystackConfigured(): boolean {
  return Boolean(config.paystack.secretKey);
}
