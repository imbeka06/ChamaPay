import { describe, expect, it } from '@jest/globals';

import { formatDate, formatDateTime, formatKes } from './format';

describe('formatKes', () => {
  it('formats whole shillings with a currency prefix', () => {
    expect(formatKes(0)).toBe('KES 0');
    expect(formatKes(5000)).toBe('KES 5,000');
    expect(formatKes(1250000)).toBe('KES 1,250,000');
  });

  it('rounds fractional input', () => {
    expect(formatKes(1234.4)).toBe('KES 1,234');
    expect(formatKes(1234.6)).toBe('KES 1,235');
  });
});

describe('formatDate', () => {
  it('formats an ISO date', () => {
    expect(formatDate('2026-12-31T12:00:00.000Z')).toMatch(/2026/);
  });

  it('returns unparseable input unchanged', () => {
    expect(formatDate('not-a-date')).toBe('not-a-date');
  });
});

describe('formatDateTime', () => {
  it('includes the date and returns unparseable input unchanged', () => {
    expect(formatDateTime('2026-12-31T12:00:00.000Z')).toMatch(/2026/);
    expect(formatDateTime('nope')).toBe('nope');
  });
});
