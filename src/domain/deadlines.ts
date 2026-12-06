/**
 * Deadline rules, shared by the member and admin screens so both agree on
 * whether an event still accepts contributions.
 */
import type { Event } from './models';

export function isDeadlinePassed(deadline: string | undefined, now: Date = new Date()): boolean {
  if (!deadline) return false;
  const date = new Date(deadline);
  if (Number.isNaN(date.getTime())) return false;
  return date.getTime() <= now.getTime();
}

export function isEventExpired(event: Pick<Event, 'deadline'>, now: Date = new Date()): boolean {
  return isDeadlinePassed(event.deadline, now);
}

/** Open and not past its deadline. */
export function isEventAcceptingContributions(
  event: Pick<Event, 'isOpen' | 'deadline'>,
  now: Date = new Date(),
): boolean {
  return event.isOpen && !isEventExpired(event, now);
}

export function eventClosedReason(
  event: Pick<Event, 'isOpen' | 'deadline'>,
  now: Date = new Date(),
): 'closed' | 'expired' | null {
  if (!event.isOpen) return 'closed';
  if (isEventExpired(event, now)) return 'expired';
  return null;
}
