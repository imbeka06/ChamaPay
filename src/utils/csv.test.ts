import { describe, expect, it } from '@jest/globals';

import { toCsv } from './csv';

describe('toCsv', () => {
  it('joins rows with commas and CRLF line endings', () => {
    expect(toCsv([['a', 'b'], ['c', 'd']])).toBe('a,b\r\nc,d');
  });

  it('escapes commas, quotes, and newlines (RFC 4180)', () => {
    const rows = [
      ['name', 'note'],
      ['Doe, John', 'said "hi"\nagain'],
    ];
    expect(toCsv(rows)).toBe('name,note\r\n"Doe, John","said ""hi""\nagain"');
  });

  it('leaves simple fields unquoted', () => {
    expect(toCsv([['plain', 'simple', '123']])).toBe('plain,simple,123');
  });

  it('returns an empty string for no rows', () => {
    expect(toCsv([])).toBe('');
  });
});
