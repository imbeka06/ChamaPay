import { isPaystackConfigured } from '../config';
import {
  attachPaymentReference,
  findContributionByPaymentReference,
  getContribution,
  listAllPaymentsToReconcile,
  listPaymentsToReconcile,
  setContributionStatus,
} from './events.service';
import {
  initializeMpesaCharge,
  PaystackNotConfiguredError,
  verifyTransaction,
} from './paystack/paystack';
import { reconcilePayouts, triggerPayout } from './payouts.service';
import type { Contribution } from '../types';

export class PaymentsNotConfiguredError extends Error {
  constructor() {
    super('Payments are not configured on the server (missing PAYSTACK_SECRET_KEY).');
    this.name = 'PaymentsNotConfiguredError';
  }
}

export class PaymentError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = 'PaymentError';
    this.status = status;
  }
}

/** Paystack requires a unique reference per charge attempt. */
export function buildPaymentReference(contributionId: string, now = Date.now()): string {
  const shortId = contributionId.replace(/-/g, '').slice(0, 8).toUpperCase();
  return `CP-${shortId}-${now.toString(36).toUpperCase()}`;
}

/** Every Paystack reference tried for a contribution, oldest first. */
export function paymentReferencesOf(contribution: Contribution): string[] {
  const references = [
    ...(contribution.paymentReferences ?? []),
    ...(contribution.paymentReference ? [contribution.paymentReference] : []),
  ];
  return [...new Set(references)];
}

const FINAL_STATUSES = new Set(['success', 'reversed', 'cancelled']);

/** Guards against two simultaneous STK pushes for the same contribution. */
const initiating = new Set<string>();

export interface InitiateResult {
  reference: string;
  status: 'initiated';
  displayText: string;
}

/**
 * Send the M-Pesa STK push for a pending contribution. The contribution moves
 * to 'initiated' and is linked to the Paystack reference used for reconciliation.
 *
 * A previous attempt is always checked first. If it already succeeded we mark
 * the contribution paid instead of charging again; if it is still on the
 * member's phone we return that prompt instead of sending a duplicate (Paystack
 * blocks duplicates with "Rule limited.").
 */
export async function initiatePayment(contribution: Contribution): Promise<InitiateResult> {
  if (!isPaystackConfigured()) throw new PaymentsNotConfiguredError();
  if (contribution.method !== 'mpesa') {
    throw new PaymentError('Only M-Pesa contributions can be charged.', 400);
  }
  if (FINAL_STATUSES.has(contribution.status)) {
    throw new PaymentError('This contribution has already been finalised.', 409);
  }
  if (!contribution.phone) {
    throw new PaymentError('This contribution has no phone number to charge.', 400);
  }
  if (initiating.has(contribution.id)) {
    throw new PaymentError('A payment for this contribution is already being started.', 409);
  }

  initiating.add(contribution.id);
  try {
    for (const reference of paymentReferencesOf(contribution).reverse()) {
      const existing = await verifyTransaction(reference);
      if (existing.status === 'success') {
        setContributionStatus(contribution.id, 'success', {
          mpesaReceipt: existing.receipt,
          paidAt: existing.paidAt ?? new Date().toISOString(),
          failureReason: '',
          paymentReference: reference,
        });
        triggerPayout(getContribution(contribution.id));
        throw new PaymentError('This contribution is already paid.', 409);
      }
      if (existing.status === 'pending') {
        return {
          reference,
          status: 'initiated',
          displayText:
            'An M-Pesa prompt is already on its way. Enter your PIN on your phone to approve it.',
        };
      }
    }

    const reference = buildPaymentReference(contribution.id);
    const charge = await initializeMpesaCharge({
      phone: contribution.phone,
      amountKes: contribution.amountKes,
      reference,
      metadata: {
        contributionId: contribution.id,
        eventId: contribution.eventId,
      },
    });

    attachPaymentReference(contribution.id, charge.reference);
    return {
      reference: charge.reference,
      status: 'initiated',
      displayText:
        charge.displayText ??
        'An M-Pesa prompt was sent. Enter your PIN on your phone to approve it.',
    };
  } finally {
    initiating.delete(contribution.id);
  }
}

export interface PaymentOutcome {
  contributionId: string | null;
  status: 'success' | 'failed' | 'reversed' | 'ignored';
  receipt?: string;
  reason?: string;
}

interface PaystackWebhookData {
  reference?: string;
  status?: string;
  amount?: number;
  receipt_number?: string | null;
  gateway_response?: string;
  failure_reason?: string | null;
  paid_at?: string | null;
}

/**
 * Reconcile one Paystack webhook event against our ledger.
 * Idempotent: confirmed/reversed rows are never downgraded, and an amount
 * mismatch is refused rather than treated as a successful charge.
 */
export function handleWebhookEvent(
  event: string,
  data: PaystackWebhookData | undefined,
): PaymentOutcome {
  const reference = data?.reference;
  if (!reference) return { contributionId: null, status: 'ignored' };

  const contribution = findContributionByPaymentReference(reference);
  if (!contribution) return { contributionId: null, status: 'ignored' };

  // Reversals are handled first so a confirmed charge can still be refunded.
  if (event === 'refund.processed' || data?.status === 'reversed') {
    if (contribution.status === 'reversed') {
      return { contributionId: contribution.id, status: 'ignored' };
    }
    setContributionStatus(contribution.id, 'reversed', {
      failureReason: 'Payment was reversed by the provider.',
    });
    return { contributionId: contribution.id, status: 'reversed' };
  }

  if (contribution.status === 'success' || contribution.status === 'reversed') {
    return { contributionId: contribution.id, status: 'ignored' };
  }

  const succeeded = event === 'charge.success' || data?.status === 'success';
  const failed = event === 'charge.failed' || data?.status === 'failed';

  if (succeeded) {
    if (
      typeof data?.amount === 'number' &&
      Math.round(data.amount) !== contribution.amountKes * 100
    ) {
      setContributionStatus(contribution.id, 'failed', {
        failureReason: 'Amount paid did not match the contribution amount.',
      });
      return {
        contributionId: contribution.id,
        status: 'failed',
        reason: 'amount mismatch',
      };
    }

    const receipt = data?.receipt_number ?? reference;
    setContributionStatus(contribution.id, 'success', {
      mpesaReceipt: receipt ?? undefined,
      paidAt: data?.paid_at ?? new Date().toISOString(),
      failureReason: '',
      paymentReference: reference,
    });
    triggerPayout(getContribution(contribution.id));
    return { contributionId: contribution.id, status: 'success', receipt: receipt ?? undefined };
  }

  if (failed) {
    const reason =
      data?.failure_reason ?? data?.gateway_response ?? 'Payment was not completed.';
    setContributionStatus(contribution.id, 'failed', { failureReason: reason });
    return { contributionId: contribution.id, status: 'failed', reason };
  }

  return { contributionId: contribution.id, status: 'ignored' };
}

export interface VerifyResult {
  status: 'success' | 'failed' | 'reversed' | 'pending';
  receipt?: string;
  failureReason?: string;
  contribution: Contribution;
}

/**
 * Authoritative re-query when the webhook is late or missing. Checks every
 * reference tried for the contribution, newest first: a successful charge
 * always wins, so a failed retry can never hide money that was collected.
 */
export async function verifyPayment(contribution: Contribution): Promise<VerifyResult> {
  if (!isPaystackConfigured()) throw new PaymentsNotConfiguredError();
  const references = paymentReferencesOf(contribution);
  if (references.length === 0) {
    throw new PaymentError('No payment has been initiated for this contribution yet.', 409);
  }

  if (contribution.status === 'success' || contribution.status === 'reversed') {
    return {
      status: contribution.status,
      receipt: contribution.mpesaReceipt,
      failureReason: contribution.failureReason,
      contribution,
    };
  }

  let pending = false;
  let lastFailure: string | undefined;

  for (const reference of [...references].reverse()) {
    const verification = await verifyTransaction(reference);

    if (verification.status === 'success') {
      if (
        typeof verification.amountKes === 'number' &&
        verification.amountKes !== contribution.amountKes
      ) {
        lastFailure = 'Amount paid did not match the contribution amount.';
        continue;
      }
      setContributionStatus(contribution.id, 'success', {
        mpesaReceipt: verification.receipt,
        paidAt: verification.paidAt ?? new Date().toISOString(),
        failureReason: '',
        paymentReference: reference,
      });
      const updated = getContribution(contribution.id) ?? contribution;
      triggerPayout(updated);
      return {
        status: 'success',
        receipt: updated.mpesaReceipt,
        failureReason: updated.failureReason,
        contribution: updated,
      };
    }

    if (verification.status === 'reversed') {
      setContributionStatus(contribution.id, 'reversed', {
        failureReason: 'Payment was reversed by the provider.',
        paymentReference: reference,
      });
      const updated = getContribution(contribution.id) ?? contribution;
      return {
        status: 'reversed',
        receipt: updated.mpesaReceipt,
        failureReason: updated.failureReason,
        contribution: updated,
      };
    }

    if (verification.status === 'pending') pending = true;
    if (verification.status === 'failed') lastFailure = verification.failureReason;
  }

  if (pending) {
    return {
      status: 'pending',
      receipt: contribution.mpesaReceipt,
      failureReason: contribution.failureReason,
      contribution,
    };
  }

  setContributionStatus(contribution.id, 'failed', {
    failureReason: lastFailure,
    paymentReference: references[references.length - 1],
  });
  const updated = getContribution(contribution.id) ?? contribution;
  return {
    status: 'failed',
    receipt: updated.mpesaReceipt,
    failureReason: updated.failureReason,
    contribution: updated,
  };
}

export interface ReconcileSummary {
  checked: number;
  confirmed: number;
  failed: number;
  stillPending: number;
  errors: string[];
  /** Automatic payouts to organisers after confirmation. */
  payoutsPaid?: number;
  payoutsProcessing?: number;
  payoutsFailed?: number;
}

async function sweep(contributions: Contribution[]): Promise<ReconcileSummary> {
  const summary: ReconcileSummary = {
    checked: 0,
    confirmed: 0,
    failed: 0,
    stillPending: 0,
    errors: [],
  };

  for (const contribution of contributions) {
    summary.checked += 1;
    try {
      const result = await verifyPayment(contribution);
      if (result.status === 'success') summary.confirmed += 1;
      else if (result.status === 'failed' || result.status === 'reversed') summary.failed += 1;
      else summary.stillPending += 1;
    } catch (error) {
      summary.errors.push(
        error instanceof Error ? error.message : 'Unknown verification error.',
      );
    }
  }

  return summary;
}

/** Organiser sweep: re-query Paystack for every unsettled M-Pesa contribution on an event, then retry or check its payouts. */
export async function reconcileEvent(eventId: string): Promise<ReconcileSummary> {
  if (!isPaystackConfigured()) throw new PaymentsNotConfiguredError();
  const summary = await sweep(listPaymentsToReconcile(eventId));
  const payouts = await reconcilePayouts({ eventId, retryFailed: true });
  summary.payoutsPaid = payouts.paid;
  summary.payoutsProcessing = payouts.processing;
  summary.payoutsFailed = payouts.failed;
  summary.errors.push(...payouts.errors);
  return summary;
}

/**
 * Server-side sweep for every unsettled M-Pesa contribution on all events.
 * Runs on a timer so a paid contribution becomes 'success' even when the
 * webhook is not registered and the member closed the payment screen.
 */
export async function reconcilePendingPayments(): Promise<ReconcileSummary> {
  if (!isPaystackConfigured()) throw new PaymentsNotConfiguredError();
  return sweep(listAllPaymentsToReconcile());
}

export { PaystackNotConfiguredError };
