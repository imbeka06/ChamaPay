/**
 * Pure payment-state helpers. Kept out of components so the rules are testable
 * and identical wherever a contribution is rendered.
 */
import type { PaymentStatus } from './models';

/** Nothing more will happen without a new charge attempt. */
export function isFinalPaymentStatus(status: PaymentStatus): boolean {
  return status === 'success' || status === 'reversed' || status === 'cancelled';
}

/** Money has been confirmed by the provider. */
export function isConfirmedPayment(status: PaymentStatus): boolean {
  return status === 'success';
}

/** The member can (re)send an STK push from this state. */
export function canRetryPayment(status: PaymentStatus): boolean {
  return status === 'pending' || status === 'failed' || status === 'initiated';
}

/** While polling, these states may still resolve on their own. */
export function isAwaitingPayment(status: PaymentStatus): boolean {
  return status === 'initiated' || status === 'pending' || status === 'processing';
}

export interface PaymentGuidance {
  title: string;
  message: string;
}

export function paymentGuidance(status: PaymentStatus): PaymentGuidance {
  switch (status) {
    case 'processing':
      return {
        title: 'Confirming your payment',
        message: 'M-Pesa is processing your contribution. This can take a moment.',
      };
    case 'initiated':
      return {
        title: 'Check your phone',
        message: 'Enter your M-Pesa PIN on the prompt to approve this contribution.',
      };
    case 'pending':
      return {
        title: 'Waiting for M-Pesa',
        message: 'We have not received confirmation yet. Keep this screen open.',
      };
    case 'success':
      return {
        title: 'Payment confirmed',
        message: 'Thank you — your contribution has been recorded.',
      };
    case 'failed':
      return {
        title: 'Payment not completed',
        message: 'The charge did not go through. You can try again.',
      };
    case 'reversed':
      return {
        title: 'Payment reversed',
        message: 'This contribution was reversed and no longer counts toward the total.',
      };
    case 'cancelled':
      return {
        title: 'Payment cancelled',
        message: 'The request was cancelled before it was approved.',
      };
    default:
      return { title: 'Payment status', message: 'Checking your contribution.' };
  }
}
