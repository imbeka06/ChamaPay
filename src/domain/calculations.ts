/**
 * Pure domain calculations for financial totals and progress (GUIDELINES §7).
 * Integer whole KES only — no floating-point money arithmetic.
 * All functions are pure and unit-testable.
 */
import type { Contribution } from './models';

/**
 * Contributions that count toward collected funds: provider-confirmed only.
 * Pending / initiated / processing / failed / cancelled / reversed are all excluded.
 * A reversed (refunded) contribution has status 'reversed', so excluding it reduces
 * the confirmed total — reversals therefore DO reduce collected funds.
 */
export function eligibleContributions(all: Contribution[]): Contribution[] {
  return all.filter((c) => c.status === 'success');
}

/** Sum of confirmed contribution amounts (whole KES). */
export function confirmedTotal(all: Contribution[]): number {
  return eligibleContributions(all).reduce((sum, c) => sum + c.amountKes, 0);
}

/** Number of confirmed transactions. */
export function transactionCount(all: Contribution[]): number {
  return eligibleContributions(all).length;
}

/**
 * Number of unique confirmed contributors. Prefers the backend's stable
 * contributor id; falls back to name + phone for manual and legacy rows so two
 * different people with the same name still count separately.
 */
export function uniqueContributorCount(all: Contribution[]): number {
  return new Set(
    eligibleContributions(all).map(
      (c) => c.contributorId ?? `${c.contributorName}|${c.phone ?? ''}`,
    ),
  ).size;
}

/** Average confirmed contribution (whole KES, rounded); 0 when there are none. */
export function averageContribution(all: Contribution[]): number {
  const eligible = eligibleContributions(all);
  if (eligible.length === 0) return 0;
  return Math.round(confirmedTotal(all) / eligible.length);
}

/** Highest confirmed contribution; 0 when there are none. */
export function highestContribution(all: Contribution[]): number {
  return eligibleContributions(all).reduce((max, c) => Math.max(max, c.amountKes), 0);
}

/** Confirmed total / target as a fraction 0..1, or null when there is no usable target. */
export function goalProgress(all: Contribution[], targetKes?: number): number | null {
  if (!targetKes || targetKes <= 0) return null;
  return confirmedTotal(all) / targetKes;
}

/** Visual progress percentage, clamped to 0..100 without altering the underlying amount. */
export function displayProgress(all: Contribution[], targetKes?: number): number {
  const progress = goalProgress(all, targetKes);
  if (progress === null) return 0;
  return Math.max(0, Math.min(100, Math.round(progress * 100)));
}

export interface EventSummary {
  confirmedTotalKes: number;
  confirmedCount: number;
  contributorCount: number;
  averageKes: number;
  highestKes: number;
  /** 0..100 when there is a target, else null. */
  progressPercent: number | null;
  hasTarget: boolean;
}

export function summarizeEvent(all: Contribution[], targetKes?: number): EventSummary {
  const hasTarget = !!targetKes && targetKes > 0;
  return {
    confirmedTotalKes: confirmedTotal(all),
    confirmedCount: transactionCount(all),
    contributorCount: uniqueContributorCount(all),
    averageKes: averageContribution(all),
    highestKes: highestContribution(all),
    progressPercent: hasTarget ? displayProgress(all, targetKes) : null,
    hasTarget,
  };
}
