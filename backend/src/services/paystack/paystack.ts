import crypto from 'node:crypto';

import { config, isPaystackConfigured } from '../../config';

/**
 * Paystack client for Kenyan M-Pesa STK-push charges.
 * Server-only: the secret key never reaches the mobile app.
 *
 * Docs: https://paystack.com/docs/v2/ke/payments/channels/mpesa
 * Amounts are sent in the currency subunit (KES cents), so KES 100 -> 10000.
 */

export class PaystackNotConfiguredError extends Error {
  constructor() {
    super('Paystack is not configured on the server (missing PAYSTACK_SECRET_KEY).');
    this.name = 'PaystackNotConfiguredError';
  }
}

export class PaystackError extends Error {
  status: number;

  constructor(message: string, status = 502) {
    super(message);
    this.name = 'PaystackError';
    this.status = status;
  }
}

interface PaystackEnvelope<T> {
  status: boolean;
  message?: string;
  data?: T;
}

interface ChargeData {
  reference?: string;
  status?: string;
  display_text?: string;
}

interface TransactionData {
  reference?: string;
  status?: string;
  amount?: number;
  currency?: string;
  receipt_number?: string | null;
  gateway_response?: string;
  message?: string | null;
  paid_at?: string | null;
  failure_reason?: string | null;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!isPaystackConfigured()) throw new PaystackNotConfiguredError();

  let res: Response;
  try {
    res = await fetch(`${config.paystack.baseUrl}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${config.paystack.secretKey}`,
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
      },
    });
  } catch {
    throw new PaystackError('Could not reach Paystack.', 502);
  }

  let payload: PaystackEnvelope<T> | null = null;
  try {
    payload = (await res.json()) as PaystackEnvelope<T>;
  } catch {
    payload = null;
  }

  if (!res.ok || !payload || payload.status !== true || !payload.data) {
    const reason = payload?.message ?? `Paystack request failed (${res.status}).`;
    throw new PaystackError(reason, res.status === 401 || res.status === 403 ? 502 : 502);
  }

  return payload.data;
}

/** Paystack expects E.164 with a leading `+` for STK push. */
export function toPaystackPhone(normalizedPhone: string): string {
  const digits = normalizedPhone.replace(/\D/g, '');
  return digits.startsWith('254') ? `+${digits}` : `+${digits}`;
}

/** Members only have phone numbers, so derive a stable placeholder email. */
export function emailForPhone(normalizedPhone: string): string {
  return `${normalizedPhone.replace(/\D/g, '')}@${config.paystack.emailDomain}`;
}

export interface MpesaChargeInput {
  /** Normalised 254… phone. */
  phone: string;
  /** Whole KES. */
  amountKes: number;
  /** Our own unique reference, reconciled by the webhook and verify endpoint. */
  reference: string;
  email?: string;
  metadata?: Record<string, unknown>;
}

export interface MpesaChargeResult {
  reference: string;
  /** Paystack reports `pay_offline` for a successful STK push. */
  status: string;
  displayText?: string;
}

/** Trigger the M-Pesa STK push (charge API). */
export async function initializeMpesaCharge(
  input: MpesaChargeInput,
): Promise<MpesaChargeResult> {
  const data = await request<ChargeData>('/charge', {
    method: 'POST',
    body: JSON.stringify({
      email: input.email ?? emailForPhone(input.phone),
      amount: Math.round(input.amountKes * 100),
      currency: 'KES',
      reference: input.reference,
      mobile_money: {
        phone: toPaystackPhone(input.phone),
        provider: 'mpesa',
      },
      ...(input.metadata ? { metadata: input.metadata } : {}),
    }),
  });

  return {
    reference: data.reference ?? input.reference,
    status: data.status ?? 'pay_offline',
    displayText: data.display_text,
  };
}

export type VerifiedStatus = 'success' | 'failed' | 'reversed' | 'pending';

export interface VerificationResult {
  status: VerifiedStatus;
  reference: string;
  /** M-Pesa receipt / Paystack receipt number, only once confirmed. */
  receipt?: string;
  failureReason?: string;
  amountKes?: number;
  paidAt?: string;
}

/** Map Paystack transaction statuses onto our payment lifecycle. */
export function mapTransactionStatus(status: string | undefined): VerifiedStatus {
  switch (status) {
    case 'success':
      return 'success';
    case 'failed':
    case 'abandoned':
      return 'failed';
    case 'reversed':
      return 'reversed';
    default:
      // pending | ongoing | processing | queued | pay_offline
      return 'pending';
  }
}

/** Authoritative status lookup — used when the webhook is late or missed. */
export async function verifyTransaction(reference: string): Promise<VerificationResult> {
  const data = await request<TransactionData>(
    `/transaction/verify/${encodeURIComponent(reference)}`,
  );
  const status = mapTransactionStatus(data.status);

  return {
    status,
    reference: data.reference ?? reference,
    receipt: status === 'success' ? (data.receipt_number ?? data.reference ?? undefined) : undefined,
    failureReason:
      status === 'failed'
        ? (data.failure_reason ?? data.gateway_response ?? data.message ?? 'Payment was not completed.')
        : undefined,
    amountKes: typeof data.amount === 'number' ? Math.round(data.amount / 100) : undefined,
    paidAt: data.paid_at ?? undefined,
  };
}

// --- Transfers (payouts to organisers) ---
// Docs: https://paystack.com/docs/v2/ke/disbursements/transfers/recipients
export interface TransferRecipientInput {
  type: 'mobile_money' | 'mobile_money_business' | 'kepss';
  name: string;
  account_number: string;
  bank_code: string;
  currency: 'KES';
  metadata?: Record<string, unknown>;
}

interface RecipientData {
  recipient_code?: string;
}

export async function createTransferRecipient(
  input: TransferRecipientInput,
): Promise<{ recipientCode: string }> {
  const data = await request<RecipientData>('/transferrecipient', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  if (!data.recipient_code) {
    throw new PaystackError('Paystack did not return a transfer recipient code.');
  }
  return { recipientCode: data.recipient_code };
}

export interface TransferInput {
  /** Whole KES. */
  amountKes: number;
  /** lowercase letters, digits, `-` and `_`; 16–50 characters. */
  reference: string;
  recipientCode: string;
  reason: string;
}

export interface TransferResult {
  reference: string;
  transferCode?: string;
  status: string;
  failureReason?: string;
}

interface TransferData {
  reference?: string;
  transfer_code?: string;
  status?: string;
  failures?: unknown;
  gateway_response?: string | null;
}

export async function initiateTransfer(input: TransferInput): Promise<TransferResult> {
  const data = await request<TransferData>('/transfer', {
    method: 'POST',
    body: JSON.stringify({
      source: 'balance',
      amount: Math.round(input.amountKes * 100),
      currency: 'KES',
      reference: input.reference,
      recipient: input.recipientCode,
      reason: input.reason,
    }),
  });
  return {
    reference: data.reference ?? input.reference,
    transferCode: data.transfer_code,
    status: data.status ?? 'pending',
    failureReason: data.gateway_response ?? undefined,
  };
}

export async function verifyTransfer(reference: string): Promise<TransferResult> {
  const data = await request<TransferData>(
    `/transfer/verify/${encodeURIComponent(reference)}`,
  );
  return {
    reference: data.reference ?? reference,
    transferCode: data.transfer_code,
    status: data.status ?? 'pending',
    failureReason:
      data.gateway_response ?? (typeof data.failures === 'string' ? data.failures : undefined),
  };
}

interface BankData {
  name?: string;
  code?: string;
}

let kenyaBanksCache: { name: string; code: string }[] | null = null;

/** Paystack's Kenya bank list, cached for the life of the process. */
export async function listKenyaBanks(): Promise<{ name: string; code: string }[]> {
  if (kenyaBanksCache) return kenyaBanksCache;
  const data = await request<BankData[]>('/bank?currency=KES');
  kenyaBanksCache = (data ?? [])
    .filter((bank): bank is { name: string; code: string } =>
      Boolean(bank?.name && bank?.code),
    )
    .map((bank) => ({ name: bank.name, code: bank.code }));
  return kenyaBanksCache;
}

function normalizeBankName(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\b(ltd|limited|plc|bank|kenya|group|the)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Map an organiser's typed bank name to Paystack's Kenya bank code. */
export async function resolveKenyaBankCode(bankName: string): Promise<string> {
  const banks = await listKenyaBanks();
  const wanted = normalizeBankName(bankName);
  if (!wanted) throw new PaystackError('Enter the bank name for payouts.');

  const exact = banks.find((bank) => normalizeBankName(bank.name) === wanted);
  if (exact) return exact.code;

  const partial = banks.find((bank) => {
    const name = normalizeBankName(bank.name);
    return name.startsWith(wanted) || wanted.startsWith(name) || name.includes(wanted);
  });
  if (partial) return partial.code;

  throw new PaystackError(`Bank "${bankName}" was not found in Paystack's Kenya bank list.`);
}

/**
 * Verify the Paystack webhook signature.
 * `x-paystack-signature` is an HMAC SHA512 of the raw request body keyed with
 * the secret key. The newer `Paystack-Signature` header (t=…,v1=key:hash) is
 * accepted as well.
 */
export function verifyWebhookSignature(
  rawBody: Buffer | string | undefined,
  headers: Record<string, string | string[] | undefined>,
): boolean {
  if (!isPaystackConfigured()) return false;
  if (!rawBody) return false;

  const secret = config.paystack.secretKey;
  const body = typeof rawBody === 'string' ? Buffer.from(rawBody, 'utf8') : rawBody;
  const expected = crypto.createHmac('sha512', secret).update(body).digest('hex');

  const legacy = headerValue(headers, 'x-paystack-signature');
  if (legacy && timingSafeEqualHex(expected, legacy)) return true;

  const modern = headerValue(headers, 'paystack-signature');
  if (!modern) return false;

  const parts = modern.split(',').map((part) => part.trim());
  for (const part of parts) {
    if (!part.startsWith('v1=')) continue;
    const value = part.slice(3);
    const signature = value.includes(':') ? value.slice(value.indexOf(':') + 1) : value;
    if (timingSafeEqualHex(expected, signature)) return true;
  }
  return false;
}

function headerValue(
  headers: Record<string, string | string[] | undefined>,
  name: string,
): string | undefined {
  const match = Object.entries(headers).find(([key]) => key.toLowerCase() === name);
  if (!match) return undefined;
  const value = match[1];
  return Array.isArray(value) ? value[0] : value;
}

function timingSafeEqualHex(expected: string, candidate: string): boolean {
  if (candidate.length !== expected.length) return false;
  try {
    return crypto.timingSafeEqual(
      Buffer.from(expected, 'hex'),
      Buffer.from(candidate, 'hex'),
    );
  } catch {
    return false;
  }
}
