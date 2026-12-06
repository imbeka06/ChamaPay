import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  isValidPassword,
  maskPhone,
  normalizeInviteCode,
  normalizeKenyanPhone,
} from './validation';

describe('normalizeKenyanPhone', () => {
  it('accepts local, international and bare forms', () => {
    assert.equal(normalizeKenyanPhone('0712345678'), '254712345678');
    assert.equal(normalizeKenyanPhone('+254 712 345 678'), '254712345678');
    assert.equal(normalizeKenyanPhone('712345678'), '254712345678');
    assert.equal(normalizeKenyanPhone('0112345678'), '254112345678');
  });

  it('strips separators', () => {
    assert.equal(normalizeKenyanPhone('(0712) 345-678'), '254712345678');
  });

  it('rejects wrong lengths and prefixes', () => {
    assert.equal(normalizeKenyanPhone('071234567'), null);
    assert.equal(normalizeKenyanPhone('0312345678'), null);
    assert.equal(normalizeKenyanPhone(''), null);
  });
});

describe('isValidPassword', () => {
  it('requires at least 8 characters', () => {
    assert.equal(isValidPassword('1234567'), false);
    assert.equal(isValidPassword('12345678'), true);
  });

  it('rejects absurdly long passwords', () => {
    assert.equal(isValidPassword('a'.repeat(129)), false);
  });
});

describe('maskPhone', () => {
  it('keeps the country code and last three digits', () => {
    assert.equal(maskPhone('254712345678'), '2547••••678');
  });

  it('is idempotent', () => {
    assert.equal(maskPhone('2547••••678'), '2547••••678');
  });

  it('hides short or missing numbers entirely', () => {
    assert.equal(maskPhone(undefined), '');
    assert.equal(maskPhone('12345'), '••••');
  });
});

describe('normalizeInviteCode', () => {
  it('trims and uppercases', () => {
    assert.equal(normalizeInviteCode('  cp-harambee '), 'CP-HARAMBEE');
  });

  it('returns an empty string for blank input', () => {
    assert.equal(normalizeInviteCode('   '), '');
  });
});
