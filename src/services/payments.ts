/**
 * M-Pesa payments via Paystack. The client only ever asks the server to start
 * or verify a charge — it never marks a payment successful itself.
 */
import type { PaymentStatus } from '@/domain/models';
import { api } from './api';

export interface PaymentConfig {
  provider: 'paystack';
  configured: boolean;
  currency: 'KES';
}

export interface InitiatePaymentResult {
  reference: string;
  status: 'initiated';
  displayText: string;
}

export interface VerifyPaymentResult {
  status: 'success' | 'failed' | 'reversed' | 'pending';
  receipt?: string;
  failureReason?: string;
  contribution: {
    id: string;
    status: PaymentStatus;
    mpesaReceipt?: string;
    failureReason?: string;
  };
}

export interface ReconcileSummary {
  checked: number;
  confirmed: number;
  failed: number;
  stillPending: number;
  errors: string[];
  payoutsPaid?: number;
  payoutsProcessing?: number;
  payoutsFailed?: number;
}

export async function getPaymentConfig(): Promise<PaymentConfig> {
  return api<PaymentConfig>('/payments/config');
}

/** Sends the M-Pesa STK push for a pending contribution. */
export async function initiateMpesaPayment(
  contributionId: string,
): Promise<InitiatePaymentResult> {
  return api<InitiatePaymentResult>('/payments/mpesa/initiate', {
    method: 'POST',
    body: { contributionId },
  });
}

/** Authoritative status from Paystack (webhook may be late or missed). */
export async function verifyMpesaPayment(
  contributionId: string,
): Promise<VerifyPaymentResult> {
  return api<VerifyPaymentResult>('/payments/mpesa/verify', {
    method: 'POST',
    body: { contributionId },
  });
}

/** Admin sweep that re-queries every unsettled M-Pesa contribution on an event. */
export async function reconcileEventPayments(
  eventId: string,
): Promise<ReconcileSummary> {
  return api<ReconcileSummary>('/payments/mpesa/reconcile', {
    method: 'POST',
    body: { eventId },
  });
}
