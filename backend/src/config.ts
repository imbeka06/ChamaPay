import 'dotenv/config';

function read(name: string, fallback: string): string {
  return process.env[name] ?? fallback;
}

export const config = {
  port: Number(process.env.PORT ?? 4000),
  jwtSecret: read('JWT_SECRET', 'dev-secret-change-me'),

  mpesa: {
    environment: (process.env.MPESA_ENVIRONMENT ?? 'sandbox') as 'sandbox' | 'production',
    consumerKey: read('MPESA_CONSUMER_KEY', ''),
    consumerSecret: read('MPESA_CONSUMER_SECRET', ''),
    passkey: read('MPESA_PASSKEY', ''),
    shortcode: read('MPESA_SHORTCODE', ''),
    callbackBaseUrl: read('MPESA_CALLBACK_BASE_URL', ''),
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

export function isMpesaConfigured(): boolean {
  const { consumerKey, consumerSecret, passkey, shortcode } = config.mpesa;
  return Boolean(consumerKey && consumerSecret && passkey && shortcode);
}
