import { describe, expect, it } from '@jest/globals';

import {
  eventClosedReason,
  isDeadlinePassed,
  isEventAcceptingContributions,
  isEventExpired,
} from './deadlines';

const now = new Date('2026-12-06T12:00:00.000Z');

describe('isDeadlinePassed', () => {
  it('is false without a deadline', () => {
    expect(isDeadlinePassed(undefined, now)).toBe(false);
  });

  it('is true after the deadline', () => {
    expect(isDeadlinePassed('2026-12-05T12:00:00.000Z', now)).toBe(true);
  });

  it('is true exactly at the deadline', () => {
    expect(isDeadlinePassed('2026-12-06T12:00:00.000Z', now)).toBe(true);
  });

  it('is false before the deadline', () => {
    expect(isDeadlinePassed('2026-12-07T12:00:00.000Z', now)).toBe(false);
  });

  it('ignores unparseable deadlines', () => {
    expect(isDeadlinePassed('not-a-date', now)).toBe(false);
  });
});

describe('isEventExpired', () => {
  it('reads the deadline off the event', () => {
    expect(isEventExpired({ deadline: '2026-01-01T00:00:00.000Z' }, now)).toBe(true);
  });
});

describe('isEventAcceptingContributions', () => {
  it('accepts when open and before the deadline', () => {
    expect(
      isEventAcceptingContributions(
        { isOpen: true, deadline: '2026-12-31T00:00:00.000Z' },
        now,
      ),
    ).toBe(true);
  });

  it('accepts an open event without a deadline', () => {
    expect(isEventAcceptingContributions({ isOpen: true }, now)).toBe(true);
  });

  it('refuses a closed event even before the deadline', () => {
    expect(
      isEventAcceptingContributions(
        { isOpen: false, deadline: '2026-12-31T00:00:00.000Z' },
        now,
      ),
    ).toBe(false);
  });

  it('refuses an open event past its deadline', () => {
    expect(
      isEventAcceptingContributions(
        { isOpen: true, deadline: '2026-01-01T00:00:00.000Z' },
        now,
      ),
    ).toBe(false);
  });
});

describe('eventClosedReason', () => {
  it('reports a manual close', () => {
    expect(eventClosedReason({ isOpen: false }, now)).toBe('closed');
  });

  it('reports an expired deadline', () => {
    expect(
      eventClosedReason({ isOpen: true, deadline: '2026-01-01T00:00:00.000Z' }, now),
    ).toBe('expired');
  });

  it('reports null while accepting', () => {
    expect(
      eventClosedReason({ isOpen: true, deadline: '2026-12-31T00:00:00.000Z' }, now),
    ).toBeNull();
  });
});
