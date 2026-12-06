import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { describe, it } from 'node:test';

import {
  emailForPhone,
  mapTransactionStatus,
  toPaystackPhone,
  verifyWebhookSignature,
} from './paystack';

const secret = process.env.PAYSTACK_SECRET_KEY ?? '';

function sign(body: string): string {
  return crypto.createHmac('sha512', secret).update(body).digest('hex');
}

describe('phone + email helpers', () => {
  it('formats a Kenyan number in E.164', () => {
    assert.equal(toPaystackPhone('254712345678'), '+254712345678');
  });

  it('derives a stable placeholder email', () => {
    assert.equal(emailForPhone('254712345678'), '254712345678@chamapay.app');
  });
});

describe('transaction status mapping', () => {
  it('maps success', () => assert.equal(mapTransactionStatus('success'), 'success'));
  it('maps failed', () => assert.equal(mapTransactionStatus('failed'), 'failed'));
  it('maps abandoned to failed', () =>
    assert.equal(mapTransactionStatus('abandoned'), 'failed'));
  it('maps reversed', () => assert.equal(mapTransactionStatus('reversed'), 'reversed'));
  it('maps pay_offline to pending', () =>
    assert.equal(mapTransactionStatus('pay_offline'), 'pending'));
  it('maps unknown to pending', () => assert.equal(mapTransactionStatus(undefined), 'pending'));
});

describe('webhook signatures', () => {
  const body = JSON.stringify({ event: 'charge.success', data: { reference: 'CP-1' } });

  it('accepts a matching x-paystack-signature', () => {
    assert.equal(verifyWebhookSignature(body, { 'x-paystack-signature': sign(body) }), true);
  });

  it('rejects a wrong signature', () => {
    assert.equal(verifyWebhookSignature(body, { 'x-paystack-signature': 'deadbeef' }), false);
  });

  it('rejects a missing signature', () => {
    assert.equal(verifyWebhookSignature(body, {}), false);
  });

  it('rejects a modified body', () => {
    const signature = sign(body);
    assert.equal(
      verifyWebhookSignature(`${body} `, { 'x-paystack-signature': signature }),
      false,
    );
  });

  it('accepts the signed Paystack-Signature header', () => {
    const header = `t=1760270400,v1=whk_abc:${sign(body)}`;
    assert.equal(verifyWebhookSignature(body, { 'paystack-signature': header }), true);
  });

  it('rejects a bad value in the signed header', () => {
    assert.equal(
      verifyWebhookSignature(body, { 'paystack-signature': 't=1,v1=whk_abc:deadbeef' }),
      false,
    );
  });
});
