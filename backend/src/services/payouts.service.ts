import { isPaystackConfigured } from '../config';
import {
  findContributionByPayoutReference,
  getEvent,
  listContributionsForPayout,
  setContributionPayout,
  setEventPayoutRecipient,
} from './events.service';
import {
  createTransferRecipient,
  initiateTransfer,
  verifyTransfer,
  resolveKenyaBankCode,
  type TransferRecipientInput,
} from './paystack/paystack';
import type { Contribution, Event } from '../types';

/**
 * Automatic payouts: when an M-Pesa contribution is confirmed, the same
 * amount is sent from the Paystack balance to the organiser's saved
 * destination (M-Pesa number, paybill, till or bank account).
 *
 * Docs: https://paystack.com/docs/v2/ke/disbursements/transfers/single-transfers
 * Transfers must be enabled and OTP approval turned off in the Paystack
 * dashboard for payouts to send without a person approving each one.
 */

/** Guards against two simultaneous payout attempts for one contribution. */
const inFlight = new Set<string>();

/** Stable transfer reference; retries reuse it so Paystack never pays twice. */
export function payoutReferenceFor(contributionId: string): string {
  return `cp-pay-${contributionId}`.toLowerCase();
}

/** True when the event has enough payout details to send money. */
export function payoutDetailsReady(event: Event): boolean {
  switch (event.payoutMethod) {
    case 'mpesa':
      return Boolean(event.payoutMpesaPhone);
    case 'paybill':
      return Boolean(event.payoutPaybillNumber);
    case 'till':
      return Boolean(event.payoutTillNumber);
    case 'bank':
      return Boolean(
        event.payoutBankName &&
          event.payoutBankAccountName &&
          event.payoutBankAccountNumber,
      );
    default:
      return false;
  }
}

function recipientKey(event: Event): string {
  return [
    event.payoutMethod,
    event.payoutMpesaPhone,
    event.payoutPaybillNumber,
    event.payoutPaybillAccount,
    event.payoutTillNumber,
    event.payoutBankName,
    event.payoutBankAccountName,
    event.payoutBankAccountNumber,
  ]
    .map((part) => part ?? '')
    .join('|');
}

/** Paystack's recipient docs show local M-Pesa numbers as 07XXXXXXXX. */
export function localMpesaNumber(normalized: string): string {
  const digits = normalized.replace(/\D/g, '');
  if (digits.startsWith('254')) return `0${digits.slice(3)}`;
  return digits;
}

async function recipientInputFor(event: Event): Promise<TransferRecipientInput> {
  const name =
    event.organizerName?.trim() || event.title.trim() || 'ChamaPay organiser';

  switch (event.payoutMethod) {
    case 'mpesa':
      return {
        type: 'mobile_money',
        name,
        account_number: localMpesaNumber(event.payoutMpesaPhone as string),
        bank_code: 'MPESA',
        currency: 'KES',
      };
    case 'paybill':
      return {
        type: 'mobile_money_business',
        name,
        account_number: event.payoutPaybillNumber as string,
        bank_code: 'MPPAYBILL',
        currency: 'KES',
        ...(event.payoutPaybillAccount
          ? { metadata: { account_number: event.payoutPaybillAccount } }
          : {}),
      };
    case 'till':
      return {
        type: 'mobile_money_business',
        name,
        account_number: event.payoutTillNumber as string,
        bank_code: 'MPTILL',
        currency: 'KES',
      };
    case 'bank': {
      const bankCode = await resolveKenyaBankCode(event.payoutBankName as string);
      return {
        type: 'kepss',
        name: event.payoutBankAccountName as string,
        account_number: event.payoutBankAccountNumber as string,
        bank_code: bankCode,
        currency: 'KES',
      };
    }
    default:
      throw new Error('The organiser has not saved payout details.');
  }
}

async function ensureRecipient(event: Event): Promise<string> {
  const key = recipientKey(event);
  if (event.payoutRecipientCode && event.payoutRecipientKey === key) {
    return event.payoutRecipientCode;
  }
  const input = await recipientInputFor(event);
  const { recipientCode } = await createTransferRecipient(input);
  setEventPayoutRecipient(event.id, recipientCode, key);
  return recipientCode;
}

function failureText(error: unknown): string {
  return error instanceof Error ? error.message : 'Payout request failed.';
}

const FAILED_TRANSFER_STATUSES = new Set([
  'failed',
  'reversed',
  'abandoned',
  'blocked',
  'rejected',
  'cancelled',
]);

function applyTransferStatus(
  contributionId: string,
  status: string,
  options: { transferCode?: string; failureReason?: string } = {},
): 'success' | 'processing' | 'failed' {
  if (status === 'success') {
    setContributionPayout(contributionId, {
      payoutStatus: 'success',
      payoutTransferCode: options.transferCode,
      payoutFailureReason: '',
      payoutAt: new Date().toISOString(),
    });
    return 'success';
  }
  if (status === 'otp') {
    setContributionPayout(contributionId, {
      payoutStatus: 'failed',
      payoutTransferCode: options.transferCode,
      payoutFailureReason:
        'Paystack is holding this payout for OTP approval. Turn off transfer approval (OTP) in the Paystack dashboard, then check pending payments again.',
    });
    return 'failed';
  }
  if (FAILED_TRANSFER_STATUSES.has(status)) {
    setContributionPayout(contributionId, {
      payoutStatus: 'failed',
      payoutTransferCode: options.transferCode,
      payoutFailureReason:
        options.failureReason ?? `The transfer was ${status}. Check the payout details and try again.`,
    });
    return 'failed';
  }
  setContributionPayout(contributionId, {
    payoutStatus: 'processing',
    payoutTransferCode: options.transferCode,
    payoutFailureReason: '',
  });
  return 'processing';
}

export type PayoutOutcome = 'skipped' | 'success' | 'processing' | 'failed';

/**
 * Send the payout for one confirmed contribution. Safe to call repeatedly:
 * paid rows are skipped and a processing row is only checked, never sent twice.
 */
export async function sendContributionPayout(
  contribution: Contribution,
  options: { verifyOnly?: boolean } = {},
): Promise<PayoutOutcome> {
  if (!isPaystackConfigured()) return 'skipped';
  if (contribution.status !== 'success' || contribution.isManual) return 'skipped';
  if (contribution.method !== 'mpesa') return 'skipped';
  if (contribution.payoutStatus === 'success') return 'success';
  if (inFlight.has(contribution.id)) return 'processing';

  const event = getEvent(contribution.eventId);
  if (!event || !payoutDetailsReady(event)) {
    setContributionPayout(contribution.id, { payoutStatus: 'awaiting_details' });
    return 'skipped';
  }

  const reference = contribution.payoutReference ?? payoutReferenceFor(contribution.id);

  // A payout already sent to Paystack is only checked, never sent again.
  if (contribution.payoutStatus === 'processing' || options.verifyOnly) {
    if (!contribution.payoutReference) return 'skipped';
    inFlight.add(contribution.id);
    try {
      const result = await verifyTransfer(reference);
      return applyTransferStatus(contribution.id, result.status, {
        transferCode: result.transferCode ?? contribution.payoutTransferCode,
        failureReason: result.failureReason,
      });
    } catch (error) {
      inFlight.delete(contribution.id);
      setContributionPayout(contribution.id, {
        payoutStatus: 'failed',
        payoutFailureReason: failureText(error),
      });
      return 'failed';
    } finally {
      inFlight.delete(contribution.id);
    }
  }

  inFlight.add(contribution.id);
  try {
    const recipientCode = await ensureRecipient(event);
    setContributionPayout(contribution.id, {
      payoutStatus: 'processing',
      payoutReference: reference,
      payoutFailureReason: '',
    });
    const transfer = await initiateTransfer({
      amountKes: contribution.amountKes,
      reference,
      recipientCode,
      reason: `ChamaPay payout: ${event.title}`.slice(0, 100),
    });
    return applyTransferStatus(contribution.id, transfer.status, {
      transferCode: transfer.transferCode,
      failureReason: transfer.failureReason,
    });
  } catch (error) {
    setContributionPayout(contribution.id, {
      payoutStatus: 'failed',
      payoutReference: reference,
      payoutFailureReason: failureText(error),
    });
    return 'failed';
  } finally {
    inFlight.delete(contribution.id);
  }
}

/** Fire-and-forget payout after a payment is confirmed. */
export function triggerPayout(contribution: Contribution | null): void {
  if (!contribution) return;
  void sendContributionPayout(contribution).catch(() => {
    /* provider unreachable: the background sweep tries again */
  });
}

export interface PayoutSummary {
  paid: number;
  processing: number;
  failed: number;
  skipped: number;
  errors: string[];
}

/**
 * Sweep confirmed contributions: send payouts that are still waiting and
 * check transfers that Paystack is still processing. Organiser-triggered
 * checks can also retry failed payouts with the same transfer reference.
 */
export async function reconcilePayouts(options: {
  eventId?: string;
  retryFailed?: boolean;
} = {}): Promise<PayoutSummary> {
  const summary: PayoutSummary = {
    paid: 0,
    processing: 0,
    failed: 0,
    skipped: 0,
    errors: [],
  };
  if (!isPaystackConfigured()) return summary;

  for (const contribution of listContributionsForPayout(options.eventId)) {
    const status = contribution.payoutStatus;
    if (status === 'success') continue;
    if (status === 'failed' && !options.retryFailed) continue;
    if (status === 'processing' && !contribution.payoutReference) continue;

    try {
      const outcome = await sendContributionPayout(contribution, {
        verifyOnly: status === 'processing',
      });
      if (outcome === 'success') summary.paid += 1;
      else if (outcome === 'processing') summary.processing += 1;
      else if (outcome === 'failed') summary.failed += 1;
      else summary.skipped += 1;
    } catch (error) {
      summary.errors.push(failureText(error));
    }
  }
  return summary;
}

export interface TransferWebhookOutcome {
  contributionId: string | null;
  status: 'success' | 'failed' | 'ignored';
}

/** Reconcile a Paystack `transfer.*` webhook against our payouts. */
export function handleTransferWebhook(
  event: string,
  data: { reference?: string; transfer_code?: string; status?: string } | undefined,
): TransferWebhookOutcome {
  const reference = data?.reference;
  if (!reference) return { contributionId: null, status: 'ignored' };
  const contribution = findContributionByPayoutReference(reference);
  if (!contribution) return { contributionId: null, status: 'ignored' };
  if (contribution.payoutStatus === 'success') {
    return { contributionId: contribution.id, status: 'ignored' };
  }

  if (event === 'transfer.success' || data?.status === 'success') {
    applyTransferStatus(contribution.id, 'success', { transferCode: data?.transfer_code });
    return { contributionId: contribution.id, status: 'success' };
  }
  if (event === 'transfer.failed' || event === 'transfer.reversed') {
    applyTransferStatus(contribution.id, data?.status ?? 'failed', {
      transferCode: data?.transfer_code,
      failureReason: event === 'transfer.reversed' ? 'The transfer was reversed by Paystack.' : undefined,
    });
    return { contributionId: contribution.id, status: 'failed' };
  }
  return { contributionId: contribution.id, status: 'ignored' };
}
