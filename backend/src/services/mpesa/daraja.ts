import { config } from '../../config';

/**
 * M-Pesa Daraja API client (Safaricom). Sandbox + production.
 * Secret keys never leave the server — this module is server-only.
 */
const BASE_URL =
  config.mpesa.environment === 'production'
    ? 'https://api.safaricom.co.ke'
    : 'https://sandbox.safaricom.co.ke';

function timestamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}` +
    `${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
  );
}

function password(): string {
  return Buffer.from(
    `${config.mpesa.shortcode}${config.mpesa.passkey}${timestamp()}`,
  ).toString('base64');
}

interface OAuthResponse {
  access_token: string;
}

async function getOAuthToken(): Promise<string> {
  const auth = Buffer.from(
    `${config.mpesa.consumerKey}:${config.mpesa.consumerSecret}`,
  ).toString('base64');
  const res = await fetch(`${BASE_URL}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${auth}` },
  });
  if (!res.ok) {
    throw new Error(`Daraja OAuth failed (${res.status}): ${await res.text()}`);
  }
  const data = (await res.json()) as OAuthResponse;
  return data.access_token;
}

export interface StkPushParams {
  /** Normalised 2547… phone. */
  phone: string;
  /** Whole KES. */
  amountKes: number;
  accountReference: string;
  callbackUrl: string;
  transactionDesc: string;
}

export interface StkPushResult {
  MerchantRequestID?: string;
  CheckoutRequestID?: string;
  ResponseCode?: string;
  ResponseDescription?: string;
  CustomerMessage?: string;
}

export async function initiateStkPush(params: StkPushParams): Promise<StkPushResult> {
  const token = await getOAuthToken();
  const shortcode = config.mpesa.shortcode;
  const body = {
    BusinessShortCode: shortcode,
    Password: password(),
    Timestamp: timestamp(),
    TransactionType: 'CustomerPayBillOnline',
    Amount: String(params.amountKes),
    PartyA: params.phone,
    PartyB: shortcode,
    PhoneNumber: params.phone,
    CallBackURL: params.callbackUrl,
    AccountReference: params.accountReference,
    TransactionDesc: params.transactionDesc,
  };
  const res = await fetch(`${BASE_URL}/mpesa/stkpush/v1/processrequest`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`Daraja STK push failed (${res.status}): ${await res.text()}`);
  }
  return (await res.json()) as StkPushResult;
}

export interface StkQueryResult {
  ResultCode?: string;
  ResultDesc?: string;
  CheckoutRequestID?: string;
  MerchantRequestID?: string;
  ResponseCode?: string;
  ResponseDescription?: string;
}

export async function queryStkPush(checkoutRequestId: string): Promise<StkQueryResult> {
  const token = await getOAuthToken();
  const body = {
    BusinessShortCode: config.mpesa.shortcode,
    Password: password(),
    Timestamp: timestamp(),
    CheckoutRequestID: checkoutRequestId,
  };
  const res = await fetch(`${BASE_URL}/mpesa/stkpushquery/v1/query`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`Daraja STK query failed (${res.status}): ${await res.text()}`);
  }
  return (await res.json()) as StkQueryResult;
}
