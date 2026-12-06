import { describe, expect, it } from '@jest/globals';

import { ApiError } from '@/services/api';
import { errorMessage } from './errors';

describe('errorMessage', () => {
  it('uses the API error message', () => {
    expect(errorMessage(new ApiError('This event is closed.', 409), 'fallback')).toBe(
      'This event is closed.',
    );
  });

  it('uses a plain error message', () => {
    expect(errorMessage(new Error('boom'), 'fallback')).toBe('boom');
  });

  it('falls back for unknown values', () => {
    expect(errorMessage('nope', 'fallback')).toBe('fallback');
    expect(errorMessage(undefined, 'fallback')).toBe('fallback');
  });

  it('falls back for blank messages', () => {
    expect(errorMessage(new Error('   '), 'fallback')).toBe('fallback');
  });
});
