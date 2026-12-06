import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

import { setDbForTests } from '../db/store';
import {
  attachPaymentReference,
  createContribution,
  createEvent,
  getContribution,
} from './events.service';
import { buildPaymentReference, handleWebhookEvent } from './payments.service';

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
