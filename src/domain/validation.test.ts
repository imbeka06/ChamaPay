import { describe, expect, it } from '@jest/globals';

import {
  isValidAmount,
  isValidKenyanPhone,
  maskPhone,
  normalizeKenyanPhone,
} from './validation';

describe('normalizeKenyanPhone', () => {
  it.each([
    ['0712345678', '254712345678'],
    ['0112345678', '254112345678'],
    ['712345678', '254712345678'],
    ['112345678', '254112345678'],
    ['254712345678', '254712345678'],
    ['+254712345678', '254712345678'],
    ['0712 345 678', '254712345678'],
    ['0712-345-678', '254712345678'],
    ['(0712) 345678', '254712345678'],
  ])('normalizes %s → %s', (input, expected) => {
    expect(normalizeKenyanPhone(input)).toBe(expected);
  });

  it.each([
    ['12345'],
    ['999999999'],
    ['071234567'],
    ['07123456789'],
    ['0812345678'],
    ['abc'],
    [''],
  ])('rejects invalid %j', (input) => {
    expect(normalizeKenyanPhone(input)).toBeNull();
    expect(isValidKenyanPhone(input)).toBe(false);
  });
});

describe('isValidAmount', () => {
  it('accepts finite positive numbers', () => {
    expect(isValidAmount(1)).toBe(true);
    expect(isValidAmount(0.5)).toBe(true);
    expect(isValidAmount(100000)).toBe(true);
  });

  it('rejects zero, negative, NaN, and Infinity', () => {
    expect(isValidAmount(0)).toBe(false);
    expect(isValidAmount(-10)).toBe(false);
    expect(isValidAmount(NaN)).toBe(false);
    expect(isValidAmount(Infinity)).toBe(false);
  });
});

describe('maskPhone', () => {
  it('masks a normalised number, keeping the last 3 digits', () => {
    expect(maskPhone('254712345678')).toBe('2547••••678');
  });

  it('handles undefined and empty strings', () => {
    expect(maskPhone(undefined)).toBe('');
    expect(maskPhone('')).toBe('');
  });
});
