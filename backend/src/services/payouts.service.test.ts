import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';

import { setDbForTests } from '../db/store';
import {
  createContribution,
  createEvent,
  getContribution,
  getEvent,
  setContributionStatus,
  type CreateEventInput,
} from './events.service';
import {
  handleTransferWebhook,
  payoutReferenceFor,
  reconcilePayouts,
  sendContributionPayout,
  localMpesaNumber,
} from './payouts.service';

function reset(): void {
  setDbForTests({ users: [], events: [], contributions: [], memberships: [] });
}

function seedPaid(payout: Partial<CreateEventInput> = {}) {
  const event = createEvent({
    title: 'Harambee',
    organizerName: 'Wanjiku',
    createdBy: 'usr_1',
    payoutMethod: 'mpesa',
    payoutMpesaPhone: '254712345678',
    ...payout,
  });
  const contribution = createContribution({
    eventId: event.id,
    contributorName: 'Brian',
    phone: '254723456789',
    amountKes: 1000,
    method: 'mpesa',
    contributorId: 'usr_member_1',
  });
  setContributionStatus(contribution.id, 'success', { mpesaReceipt: 'RCT-1' });
  return { event, contribution: getContribution(contribution.id)! };
}

interface Captured {
  url: string;
  body: Record<string, unknown> | null;
}

function stubPaystack(handlers: {
  recipient?: () => unknown;
  transfer?: () => unknown;
  verify?: () => unknown;
  banks?: () => unknown;
}): Captured[] {
  const captured: Captured[] = [];
  globalThis.fetch = (async (input: string | URL, init?: RequestInit) => {
    const url = String(input);
    const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null;
    captured.push({ url, body });

    let payload: unknown;
    if (url.includes('/transferrecipient')) {
      payload = (handlers.recipient ?? defaultRecipient)();
    } else if (url.includes('/transfer/verify/')) {
      payload = (handlers.verify ?? (() => transferResponse('success')))();
    } else if (url.endsWith('/transfer')) {
      payload = (handlers.transfer ?? (() => transferResponse('pending')))();
    } else if (url.includes('/bank')) {
      payload = handlers.banks?.() ?? {
        status: true,
        data: [{ name: 'Equity Bank Kenya Ltd', code: '68' }],
      };
    } else {
      throw new Error(`Unexpected Paystack call: ${url}`);
    }
    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;
  return captured;
}

function defaultRecipient() {
  return {
    status: true,
    data: { recipient_code: 'RCP_TEST_1' },
  };
}

function transferResponse(status: string) {
  return {
    status: true,
    data: {
      reference: 'ignored',
      transfer_code: 'TRF_TEST_1',
      status,
      gateway_response: status === 'failed' ? 'Account closed' : null,
    },
  };
}

describe('automatic payouts', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(reset);
  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('builds a stable lowercase transfer reference', () => {
    const ref = payoutReferenceFor('1234abcd-0000-0000-0000-000000000000');
    assert.equal(ref, 'cp-pay-1234abcd-0000-0000-0000-000000000000');
    assert.ok(ref.length >= 16 && ref.length <= 50);
  });

  it('formats a local M-Pesa number for Paystack recipients', () => {
    assert.equal(localMpesaNumber('254712345678'), '0712345678');
  });

  it('marks a paid contribution as waiting when the group has no payout details', async () => {
    const { contribution } = seedPaid({ payoutMethod: null, payoutMpesaPhone: null });
    const outcome = await sendContributionPayout(contribution);
    assert.equal(outcome, 'skipped');
    assert.equal(getContribution(contribution.id)?.payoutStatus, 'awaiting_details');
  });

  it('sends an M-Pesa payout to the organiser after payment', async () => {
    const { event, contribution } = seedPaid();
    const calls = stubPaystack({});

    const outcome = await sendContributionPayout(contribution);
    assert.equal(outcome, 'processing');
    assert.equal(calls[0].url.endsWith('/transferrecipient'), true);
    assert.deepEqual(calls[0].body, {
      type: 'mobile_money',
      name: 'Wanjiku',
      account_number: '0712345678',
      bank_code: 'MPESA',
      currency: 'KES',
    });
    assert.equal(calls[1].url.endsWith('/transfer'), true);
    assert.equal(calls[1].body?.amount, 100_000);
    assert.equal(calls[1].body?.recipient, 'RCP_TEST_1');
    assert.equal(calls[1].body?.reference, payoutReferenceFor(contribution.id));

    const saved = getContribution(contribution.id);
    assert.equal(saved?.payoutStatus, 'processing');
    assert.equal(saved?.payoutTransferCode, 'TRF_TEST_1');
    assert.equal(getEvent(event.id)?.payoutRecipientCode, 'RCP_TEST_1');
  });

  it('marks the payout successful when Paystack confirms at once', async () => {
    const { contribution } = seedPaid();
    stubPaystack({ transfer: () => transferResponse('success') });

    const outcome = await sendContributionPayout(contribution);
    assert.equal(outcome, 'success');
    const saved = getContribution(contribution.id);
    assert.equal(saved?.payoutStatus, 'success');
    assert.ok(saved?.payoutAt);
  });

  it('sends paybill, till and bank payouts to the right recipient types', async () => {
    const paybill = seedPaid({
      payoutMethod: 'paybill',
      payoutPaybillNumber: '522522',
      payoutPaybillAccount: '1234567',
    });
    let calls = stubPaystack({});
    await sendContributionPayout(paybill.contribution);
    assert.deepEqual(calls[0].body, {
      type: 'mobile_money_business',
      name: 'Wanjiku',
      account_number: '522522',
      bank_code: 'MPPAYBILL',
      currency: 'KES',
      metadata: { account_number: '1234567' },
    });

    reset();
    const till = seedPaid({ payoutMethod: 'till', payoutTillNumber: '5123456' });
    calls = stubPaystack({});
    await sendContributionPayout(till.contribution);
    assert.deepEqual(calls[0].body, {
      type: 'mobile_money_business',
      name: 'Wanjiku',
      account_number: '5123456',
      bank_code: 'MPTILL',
      currency: 'KES',
    });

    reset();
    const bank = seedPaid({
      payoutMethod: 'bank',
      payoutBankName: 'Equity',
      payoutBankAccountName: 'Chama Group',
      payoutBankAccountNumber: '0123456789',
    });
    calls = stubPaystack({});
    await sendContributionPayout(bank.contribution);
    assert.ok(calls.some((call) => call.url.includes('/bank?currency=KES')));
    const recipientCall = calls.find((call) => call.url.endsWith('/transferrecipient'));
    assert.deepEqual(recipientCall?.body, {
      type: 'kepss',
      name: 'Chama Group',
      account_number: '0123456789',
      bank_code: '68',
      currency: 'KES',
    });
  });

  it('records the reason when Paystack rejects the payout', async () => {
    const { contribution } = seedPaid({
      payoutMethod: 'bank',
      payoutBankName: 'Not A Real Bank',
      payoutBankAccountName: 'Chama Group',
      payoutBankAccountNumber: '0123456789',
    });
    stubPaystack({});

    const outcome = await sendContributionPayout(contribution);
    assert.equal(outcome, 'failed');
    const saved = getContribution(contribution.id);
    assert.equal(saved?.payoutStatus, 'failed');
    assert.match(saved?.payoutFailureReason ?? '', /not found/i);
  });

  it('reuses the cached recipient and transfer reference when retrying', async () => {
    const { contribution } = seedPaid();
    stubPaystack({ transfer: () => transferResponse('failed') });
    await sendContributionPayout(contribution);
    assert.equal(getContribution(contribution.id)?.payoutStatus, 'failed');

    const retry = stubPaystack({ transfer: () => transferResponse('success') });
    const outcome = await sendContributionPayout(getContribution(contribution.id)!);
    assert.equal(outcome, 'success');
    assert.equal(retry.some((call) => call.url.endsWith('/transferrecipient')), false);
    assert.equal(retry[0].body?.reference, payoutReferenceFor(contribution.id));
  });

  it('checks a processing transfer instead of sending it again', async () => {
    const { contribution } = seedPaid();
    stubPaystack({});
    await sendContributionPayout(contribution);
    assert.equal(getContribution(contribution.id)?.payoutStatus, 'processing');

    const verifyCalls = stubPaystack({ verify: () => transferResponse('success') });
    const summary = await reconcilePayouts();
    assert.equal(summary.paid, 1);
    assert.equal(verifyCalls.length, 1);
    assert.ok(verifyCalls[0].url.includes('/transfer/verify/'));
    assert.equal(getContribution(contribution.id)?.payoutStatus, 'success');
  });

  it('confirms a payout from the transfer webhook', async () => {
    const { contribution } = seedPaid();
    stubPaystack({});
    await sendContributionPayout(contribution);
    const reference = payoutReferenceFor(contribution.id);

    const outcome = handleTransferWebhook('transfer.success', {
      reference,
      transfer_code: 'TRF_TEST_1',
      status: 'success',
    });
    assert.equal(outcome.status, 'success');
    assert.equal(getContribution(contribution.id)?.payoutStatus, 'success');
  });

  it('marks a payout failed from the transfer webhook', async () => {
    const { contribution } = seedPaid();
    stubPaystack({});
    await sendContributionPayout(contribution);

    handleTransferWebhook('transfer.failed', {
      reference: payoutReferenceFor(contribution.id),
      status: 'failed',
    });
    const saved = getContribution(contribution.id);
    assert.equal(saved?.payoutStatus, 'failed');
    assert.ok(saved?.payoutFailureReason);
  });
});
