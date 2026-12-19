import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';

import { setDbForTests } from '../db/store';
import {
  attachPaymentReference,
  createContribution,
  createEvent,
  getContribution,
} from './events.service';
import {
  buildPaymentReference,
  handleWebhookEvent,
  reconcilePendingPayments,
  verifyPayment,
} from './payments.service';

function reset(): void {
  setDbForTests({ users: [], events: [], contributions: [], memberships: [] });
}

function seedPending(): { contributionId: string; reference: string } {
  const event = createEvent({ title: 'Harambee' });
  const contribution = createContribution({
    eventId: event.id,
    contributorName: 'Brian',
    phone: '254712345678',
    amountKes: 5000,
    method: 'mpesa',
    contributorId: 'usr_member_1',
  });
  const reference = buildPaymentReference(contribution.id, 1_700_000_000_000);
  attachPaymentReference(contribution.id, reference);
  return { contributionId: contribution.id, reference };
}

describe('payment references', () => {
  it('builds an uppercase CP- reference', () => {
    const reference = buildPaymentReference('1234abcd-0000-0000-0000-000000000000', 1);
    assert.match(reference, /^CP-1234ABCD-[0-9A-Z]+$/);
  });

  it('differs between attempts', () => {
    const a = buildPaymentReference('abc', 1);
    const b = buildPaymentReference('abc', 2);
    assert.notEqual(a, b);
  });
});

describe('webhook reconciliation', () => {
  beforeEach(reset);

  it('confirms a successful charge with its receipt', () => {
    const { contributionId, reference } = seedPending();

    const outcome = handleWebhookEvent('charge.success', {
      reference,
      status: 'success',
      amount: 500_000,
      receipt_number: 'RCT-123',
      paid_at: '2026-12-06T10:00:00.000Z',
    });

    const contribution = getContribution(contributionId);
    assert.equal(outcome.status, 'success');
    assert.equal(contribution?.status, 'success');
    assert.equal(contribution?.mpesaReceipt, 'RCT-123');
    assert.equal(contribution?.paidAt, '2026-12-06T10:00:00.000Z');
  });

  it('does not downgrade a confirmed charge', () => {
    const { contributionId, reference } = seedPending();
    handleWebhookEvent('charge.success', { reference, status: 'success', amount: 500_000 });

    const outcome = handleWebhookEvent('charge.failed', {
      reference,
      status: 'failed',
      failure_reason: 'Insufficient funds',
    });

    assert.equal(outcome.status, 'ignored');
    assert.equal(getContribution(contributionId)?.status, 'success');
  });

  it('records the provider reason on failure', () => {
    const { contributionId, reference } = seedPending();
    handleWebhookEvent('charge.failed', {
      reference,
      status: 'failed',
      gateway_response: 'Declined by user',
    });

    const contribution = getContribution(contributionId);
    assert.equal(contribution?.status, 'failed');
    assert.equal(contribution?.failureReason, 'Declined by user');
  });

  it('refuses a success whose amount does not match', () => {
    const { contributionId, reference } = seedPending();
    const outcome = handleWebhookEvent('charge.success', {
      reference,
      status: 'success',
      amount: 500, // KES 5 instead of KES 5000
    });

    assert.equal(outcome.status, 'failed');
    assert.equal(getContribution(contributionId)?.status, 'failed');
  });

  it('ignores references we never issued', () => {
    seedPending();
    const outcome = handleWebhookEvent('charge.success', {
      reference: 'CP-UNKNOWN',
      status: 'success',
    });
    assert.equal(outcome.status, 'ignored');
    assert.equal(outcome.contributionId, null);
  });

  it('ignores events without a reference', () => {
    assert.equal(handleWebhookEvent('charge.success', undefined).status, 'ignored');
  });

  it('reverses a previously confirmed charge on a refund event', () => {
    const { contributionId, reference } = seedPending();
    handleWebhookEvent('charge.success', { reference, status: 'success', amount: 500_000 });

    const outcome = handleWebhookEvent('refund.processed', {
      reference,
      status: 'reversed',
    });

    assert.equal(outcome.status, 'reversed');
    assert.equal(getContribution(contributionId)?.status, 'reversed');
  });

  it('ignores a repeated reversal', () => {
    const { reference } = seedPending();
    handleWebhookEvent('charge.success', { reference, status: 'success', amount: 500_000 });
    handleWebhookEvent('refund.processed', { reference, status: 'reversed' });

    assert.equal(
      handleWebhookEvent('refund.processed', { reference, status: 'reversed' }).status,
      'ignored',
    );
  });

  it('leaves pending events untouched', () => {
    const { contributionId, reference } = seedPending();
    const outcome = handleWebhookEvent('charge.pending', { reference, status: 'pending' });
    assert.equal(outcome.status, 'ignored');
    assert.equal(getContribution(contributionId)?.status, 'initiated');
  });
});

describe('provider verification', () => {
  const originalFetch = globalThis.fetch;

  function stubVerify(payload: unknown, status = 200): void {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify(payload), {
        status,
        headers: { 'content-type': 'application/json' },
      })) as typeof fetch;
  }

  beforeEach(() => {
    reset();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('confirms a contribution from a successful verify call', async () => {
    const { contributionId, reference } = seedPending();
    stubVerify({
      status: true,
      data: {
        reference,
        status: 'success',
        amount: 500000,
        receipt_number: 'RCT-VERIFY-1',
        paid_at: '2026-12-06T09:00:00.000Z',
      },
    });

    const result = await verifyPayment(getContribution(contributionId)!);
    assert.equal(result.status, 'success');
    assert.equal(result.receipt, 'RCT-VERIFY-1');
    assert.equal(getContribution(contributionId)?.status, 'success');
  });

  it('records the provider reason on a failed verify call', async () => {
    const { contributionId, reference } = seedPending();
    stubVerify({
      status: true,
      data: { reference, status: 'failed', gateway_response: 'Insufficient funds' },
    });

    const result = await verifyPayment(getContribution(contributionId)!);
    assert.equal(result.status, 'failed');
    assert.equal(getContribution(contributionId)?.failureReason, 'Insufficient funds');
  });

  it('confirms through an older reference when a retry failed afterwards', async () => {
    const { contributionId, reference } = seedPending();
    const retry = buildPaymentReference(contributionId, 1_700_000_000_999);
    attachPaymentReference(contributionId, retry);

    globalThis.fetch = (async (input: string | URL) => {
      const url = String(input);
      const body = url.includes(retry)
        ? { status: true, data: { reference: retry, status: 'failed', gateway_response: 'Rule limited.' } }
        : {
            status: true,
            data: {
              reference,
              status: 'success',
              amount: 500000,
              receipt_number: 'RCT-OLD-OK',
              paid_at: '2026-12-06T09:00:00.000Z',
            },
          };
      return new Response(JSON.stringify(body), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }) as typeof fetch;

    const result = await verifyPayment(getContribution(contributionId)!);
    assert.equal(result.status, 'success');
    assert.equal(result.receipt, 'RCT-OLD-OK');
    assert.equal(getContribution(contributionId)?.status, 'success');
    assert.equal(getContribution(contributionId)?.paymentReference, reference);
  });

  it('keeps the contribution pending while the provider has no outcome', async () => {
    const { contributionId, reference } = seedPending();
    stubVerify({ status: true, data: { reference, status: 'ongoing' } });

    const result = await verifyPayment(getContribution(contributionId)!);
    assert.equal(result.status, 'pending');
    assert.equal(getContribution(contributionId)?.status, 'initiated');
  });

  it('surfaces provider errors', async () => {
    const { contributionId } = seedPending();
    stubVerify({ status: false, message: 'Transaction not found' }, 404);
    await assert.rejects(() => verifyPayment(getContribution(contributionId)!));
  });

  it('refuses verification before a charge was initiated', async () => {
    const event = createEvent({ title: 'Uncharged' });
    const contribution = createContribution({
      eventId: event.id,
      contributorName: 'Brian',
      phone: '254712345678',
      amountKes: 100,
      method: 'mpesa',
    });
    await assert.rejects(() => verifyPayment(contribution), /No payment has been initiated/);
  });

  it('leaves pending events untouched (duplicate guard)', () => {
    const { contributionId, reference } = seedPending();
    const outcome = handleWebhookEvent('charge.pending', { reference, status: 'pending' });
    assert.equal(outcome.status, 'ignored');
    assert.equal(getContribution(contributionId)?.status, 'initiated');
  });

  it('background sweep confirms a paid contribution without a webhook', async () => {
    const { contributionId, reference } = seedPending();
    stubVerify({
      status: true,
      data: {
        reference,
        status: 'success',
        amount: 500000,
        receipt_number: 'RCT-SWEEP-1',
        paid_at: '2026-12-19T17:41:38.000Z',
      },
    });

    const summary = await reconcilePendingPayments();
    assert.equal(summary.checked, 1);
    assert.equal(summary.confirmed, 1);
    assert.equal(getContribution(contributionId)?.status, 'success');
    assert.equal(getContribution(contributionId)?.mpesaReceipt, 'RCT-SWEEP-1');
  });
});
