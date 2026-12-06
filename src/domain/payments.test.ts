import { describe, expect, it } from '@jest/globals';

import {
  canRetryPayment,
  isAwaitingPayment,
  isConfirmedPayment,
  isFinalPaymentStatus,
  paymentGuidance,
} from './payments';
import type { PaymentStatus } from './models';

describe('isFinalPaymentStatus', () => {
  it('treats success, reversed and cancelled as final', () => {
    const finals: PaymentStatus[] = ['success', 'reversed', 'cancelled'];
    for (const status of finals) expect(isFinalPaymentStatus(status)).toBe(true);
  });

  it('treats in-flight states as not final', () => {
    const open: PaymentStatus[] = ['pending', 'initiated', 'processing', 'failed'];
    for (const status of open) expect(isFinalPaymentStatus(status)).toBe(false);
  });
});

describe('isConfirmedPayment', () => {
  it('only confirms success', () => {
    expect(isConfirmedPayment('success')).toBe(true);
    expect(isConfirmedPayment('pending')).toBe(false);
    expect(isConfirmedPayment('reversed')).toBe(false);
  });
});

describe('canRetryPayment', () => {
  it('allows retrying pending, initiated and failed charges', () => {
    expect(canRetryPayment('pending')).toBe(true);
    expect(canRetryPayment('initiated')).toBe(true);
    expect(canRetryPayment('failed')).toBe(true);
  });

  it('refuses retrying settled charges', () => {
    expect(canRetryPayment('success')).toBe(false);
    expect(canRetryPayment('reversed')).toBe(false);
    expect(canRetryPayment('cancelled')).toBe(false);
    expect(canRetryPayment('processing')).toBe(false);
  });
});

describe('isAwaitingPayment', () => {
  it('awaits the provider for in-flight states', () => {
    expect(isAwaitingPayment('initiated')).toBe(true);
    expect(isAwaitingPayment('pending')).toBe(true);
    expect(isAwaitingPayment('processing')).toBe(true);
  });

  it('stops awaiting once settled', () => {
    expect(isAwaitingPayment('success')).toBe(false);
    expect(isAwaitingPayment('failed')).toBe(false);
  });
});

describe('paymentGuidance', () => {
  it('asks the member to check their phone while initiated', () => {
    expect(paymentGuidance('initiated').title).toBe('Check your phone');
  });

  it('explains a reversal', () => {
    expect(paymentGuidance('reversed').message).toMatch(/no longer counts/);
  });

  it('encourages a retry after failure', () => {
    expect(paymentGuidance('failed').message).toMatch(/try again/i);
  });
});
