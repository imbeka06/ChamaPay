import { describe, expect, it } from '@jest/globals';

import {
  averageContribution,
  confirmedTotal,
  displayProgress,
  goalProgress,
  highestContribution,
  summarizeEvent,
  transactionCount,
  uniqueContributorCount,
} from './calculations';
import type { Contribution } from './models';

function ctb(overrides: Partial<Contribution>): Contribution {
  return {
    id: Math.random().toString(36).slice(2),
    eventId: 'evt',
    contributorName: 'Person',
    amountKes: 100,
    method: 'mpesa',
    status: 'success',
    isManual: false,
    createdAt: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

describe('confirmedTotal', () => {
  it('sums only confirmed (success) contributions', () => {
    const all = [
      ctb({ amountKes: 5000, status: 'success' }),
      ctb({ amountKes: 2000, status: 'pending' }),
      ctb({ amountKes: 3000, status: 'failed' }),
      ctb({ amountKes: 1000, status: 'success' }),
      ctb({ amountKes: 7000, status: 'reversed' }),
    ];
    expect(confirmedTotal(all)).toBe(6000);
  });

  it('returns 0 for no confirmed contributions', () => {
    expect(confirmedTotal([])).toBe(0);
    expect(confirmedTotal([ctb({ status: 'pending' })])).toBe(0);
  });
});

describe('counts', () => {
  it('transactionCount counts confirmed transactions only', () => {
    const all = [ctb({}), ctb({ status: 'pending' }), ctb({})];
    expect(transactionCount(all)).toBe(2);
  });

  it('uniqueContributorCount counts unique contributor names', () => {
    const all = [
      ctb({ contributorName: 'A', amountKes: 100 }),
      ctb({ contributorName: 'A', amountKes: 200 }),
      ctb({ contributorName: 'B', amountKes: 300 }),
    ];
    expect(uniqueContributorCount(all)).toBe(2);
  });

  it('uniqueContributorCount prefers stable contributor ids', () => {
    const all = [
      ctb({ contributorName: 'Alex', contributorId: 'usr_1' }),
      ctb({ contributorName: 'Alex', contributorId: 'usr_2' }),
    ];
    expect(uniqueContributorCount(all)).toBe(2);
  });

  it('uniqueContributorCount separates same-name contributors by phone', () => {
    const all = [
      ctb({ contributorName: 'Alex', phone: '254700000001' }),
      ctb({ contributorName: 'Alex', phone: '254700000002' }),
    ];
    expect(uniqueContributorCount(all)).toBe(2);
  });
});

describe('average and highest', () => {
  it('averageContribution is total / confirmed count', () => {
    const all = [ctb({ amountKes: 1000 }), ctb({ amountKes: 3000 })];
    expect(averageContribution(all)).toBe(2000);
  });

  it('averageContribution returns 0 when empty', () => {
    expect(averageContribution([])).toBe(0);
  });

  it('highestContribution returns max confirmed amount, 0 when empty', () => {
    expect(highestContribution([ctb({ amountKes: 100 }), ctb({ amountKes: 900 })])).toBe(900);
    expect(highestContribution([])).toBe(0);
  });
});

describe('progress', () => {
  it('goalProgress returns the collected/target fraction', () => {
    expect(goalProgress([ctb({ amountKes: 250 })], 1000)).toBe(0.25);
  });

  it('goalProgress returns null for missing or zero target', () => {
    expect(goalProgress([ctb({})], undefined)).toBeNull();
    expect(goalProgress([ctb({})], 0)).toBeNull();
  });

  it('displayProgress clamps to 0..100 without altering the amount', () => {
    expect(displayProgress([ctb({ amountKes: 1500 })], 1000)).toBe(100);
    expect(displayProgress([], 1000)).toBe(0);
    expect(displayProgress([ctb({ amountKes: 250 })], 1000)).toBe(25);
  });
});

describe('summarizeEvent', () => {
  it('aggregates confirmed data and progress', () => {
    const all = [ctb({ amountKes: 100 }), ctb({ amountKes: 300 })];
    const s = summarizeEvent(all, 800);
    expect(s.confirmedTotalKes).toBe(400);
    expect(s.confirmedCount).toBe(2);
    expect(s.averageKes).toBe(200);
    expect(s.highestKes).toBe(300);
    expect(s.progressPercent).toBe(50);
    expect(s.hasTarget).toBe(true);
  });

  it('reports no target and null progress', () => {
    const s = summarizeEvent([ctb({})], undefined);
    expect(s.hasTarget).toBe(false);
    expect(s.progressPercent).toBeNull();
  });
});
