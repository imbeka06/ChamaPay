import { config, isMpesaConfigured } from '../config';
import {
  attachCheckoutRequestId,
  findContributionByCheckoutRequestId,
  setContributionStatus,
} from './events.service';
import { initiateStkPush, queryStkPush } from './mpesa/daraja';
import type { Contribution } from '../types';

export class MpesaNotConfiguredError extends Error {
  constructor() {
    super('M-Pesa is not configured on the server (missing Daraja credentials).');
    this.name = 'MpesaNotConfiguredError';
  }
}

/**
 * Initiate an STK push for a pending contribution. On success the contribution
 * moves to 'initiated' and is linked to the Daraja CheckoutRequestID.
 */
export async function initiatePayment(
  contribution: Contribution,
): Promise<{ checkoutRequestId?: string; message: string }> {
  if (!isMpesaConfigured()) throw new MpesaNotConfiguredError();

  const result = await initiateStkPush({
    phone: contribution.phone ?? '',
    amountKes: contribution.amountKes,
    accountReference: contribution.eventId.slice(0, 12),
    callbackUrl: `${config.mpesa.callbackBaseUrl}/api/payments/mpesa/webhook`,
    transactionDesc: 'ChamaPay contribution',
  });

  if (result.CheckoutRequestID) {
    attachCheckoutRequestId(contribution.id, result.CheckoutRequestID);
  }

  return {
    checkoutRequestId: result.CheckoutRequestID,
    message: result.CustomerMessage ?? result.ResponseDescription ?? 'STK push sent',
  };
}

interface StkCallbackItem {
  Name?: string;
  Value?: string | number;
}

interface StkCallbackBody {
  Body?: {
    stkCallback?: {
      MerchantRequestID?: string;
      CheckoutRequestID?: string;
      ResultCode?: number;
      ResultDesc?: string;
      CallbackMetadata?: { Item?: StkCallbackItem[] };
    };
  };
}

export interface WebhookOutcome {
  contributionId: string | null;
  status: 'success' | 'failed' | 'ignored';
  receipt?: string;
}

/**
 * Handle the Daraja STK push callback. Idempotent: a contribution already in a
 * terminal state (success/reversed) is not downgraded. Receipt + status come
 * from the provider — never from the client.
 */
export function handleStkCallback(body: StkCallbackBody): WebhookOutcome {
  const cb = body.Body?.stkCallback;
  if (!cb?.CheckoutRequestID) {
    return { contributionId: null, status: 'ignored' };
  }

  const contribution = findContributionByCheckoutRequestId(cb.CheckoutRequestID);
  if (!contribution) {
    return { contributionId: null, status: 'ignored' };
  }

  // Idempotency: don't touch terminal states.
  if (contribution.status === 'success' || contribution.status === 'reversed') {
    return { contributionId: contribution.id, status: 'ignored' };
  }

  const succeeded = cb.ResultCode === 0;
  let receipt: string | undefined;
  if (succeeded && cb.CallbackMetadata?.Item) {
    const receiptItem = cb.CallbackMetadata.Item.find(
      (i) => i.Name === 'MpesaReceiptNumber',
    );
    if (receiptItem?.Value) receipt = String(receiptItem.Value);
  }

  if (succeeded) {
    setContributionStatus(contribution.id, 'success', receipt);
    return { contributionId: contribution.id, status: 'success', receipt };
  }

  setContributionStatus(contribution.id, 'failed');
  return { contributionId: contribution.id, status: 'failed' };
}

/** Re-query Daraja for the authoritative status of an STK push (server-initiated). */
export async function verifyPayment(checkoutRequestId: string): Promise<{
  status: 'success' | 'failed' | 'pending';
  receipt?: string;
}> {
  if (!isMpesaConfigured()) throw new MpesaNotConfiguredError();
  const result = await queryStkPush(checkoutRequestId);

  const contribution = findContributionByCheckoutRequestId(checkoutRequestId);
  if (!contribution) return { status: 'pending' };

  const resultCode = Number(result.ResultCode ?? result.ResponseCode ?? -1);
  if (result.ResultCode !== undefined && resultCode !== 0) {
    setContributionStatus(contribution.id, 'failed');
    return { status: 'failed' };
  }
  if (resultCode === 0) {
    setContributionStatus(contribution.id, 'success', contribution.mpesaReceipt);
    return { status: 'success', receipt: contribution.mpesaReceipt };
  }
  return { status: 'pending' };
}
