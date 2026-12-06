import { describe, expect, it } from '@jest/globals';

import { formatDeadlineInput, parseDeadlineInput } from './date';

describe('parseDeadlineInput', () => {
  it('parses a valid date to ISO', () => {
    expect(parseDeadlineInput('2026-12-31')).toBe('2026-12-31T00:00:00.000Z');
  });

  it('trims surrounding whitespace', () => {
    expect(parseDeadlineInput('  2027-01-01  ')).toBe('2027-01-01T00:00:00.000Z');
  });

  it('rejects impossible days', () => {
    expect(parseDeadlineInput('2026-02-30')).toBeNull();
  });

  it('rejects the wrong shape', () => {
    expect(parseDeadlineInput('31/12/2026')).toBeNull();
    expect(parseDeadlineInput('')).toBeNull();
    expect(parseDeadlineInput('2026-12')).toBeNull();
  });
});

describe('formatDeadlineInput', () => {
  it('formats an ISO timestamp for the field', () => {
    expect(formatDeadlineInput('2026-12-31T23:59:59.000Z')).toBe('2026-12-31');
  });

  it('returns an empty string without a deadline', () => {
    expect(formatDeadlineInput(undefined)).toBe('');
  });

  it('returns an empty string for unparseable input', () => {
    expect(formatDeadlineInput('nope')).toBe('');
  });
});
