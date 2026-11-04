/**
 * Event / contribution data access — Phase 3 is backed by an in-memory store
 * seeded from dev fixtures. Phase 5 replaces these functions with real API calls
 * behind the same signatures (screens must not fetch directly).
 */
import { summarizeEvent, type EventSummary } from '@/domain/calculations';
import { DEV_CONTRIBUTIONS, DEV_EVENTS } from '@/domain/fixtures';
import type { Contribution, ContributionMethod, Event } from '@/domain/models';

// In-memory store (resets on reload — demo only).
const events: Event[] = [...DEV_EVENTS];
const contributions: Contribution[] = [...DEV_CONTRIBUTIONS];

const simulateNetwork = () =>
  new Promise<void>((resolve) => setTimeout(resolve, 350));

export interface EventOverview {
  event: Event;
  contributions: Contribution[];
  summary: EventSummary;
}

function overviewFor(event: Event): EventOverview {
  const cs = contributions.filter((c) => c.eventId === event.id);
  return { event, contributions: cs, summary: summarizeEvent(cs, event.targetKes) };
}

function sortedEvents(): Event[] {
  // Open events first, then newest-first within each group.
  return [...events].sort((a, b) => {
    if (a.isOpen !== b.isOpen) return a.isOpen ? -1 : 1;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export async function listEventOverviews(): Promise<EventOverview[]> {
  await simulateNetwork();
  return sortedEvents().map(overviewFor);
}

export async function getEventOverview(id: string): Promise<EventOverview | null> {
  await simulateNetwork();
  const event = events.find((e) => e.id === id);
  return event ? overviewFor(event) : null;
}

export async function getEvent(id: string): Promise<Event | null> {
  await simulateNetwork();
  return events.find((e) => e.id === id) ?? null;
}

export async function getContribution(id: string): Promise<Contribution | null> {
  await simulateNetwork();
  return contributions.find((c) => c.id === id) ?? null;
}

export interface RecordContributionInput {
  eventId: string;
  contributorName: string;
  /** Normalised E.164 (254…). */
  phone: string;
  /** Whole KES, positive. */
  amountKes: number;
  method: ContributionMethod;
}

/**
 * Records a contribution as PENDING (unverified). Phase 3 has no real payment
 * provider, so a recorded contribution is never marked 'success' — the Phase 5
 * M-Pesa lifecycle will promote it after server-side verification.
 */
export async function recordContribution(
  input: RecordContributionInput,
): Promise<Contribution> {
  await simulateNetwork();
  const contribution: Contribution = {
    id: `ctb_${Date.now()}`,
    eventId: input.eventId,
    contributorName: input.contributorName,
    phone: input.phone,
    amountKes: input.amountKes,
    method: input.method,
    status: 'pending',
    isManual: false,
    createdAt: new Date().toISOString(),
  };
  contributions.unshift(contribution);
  return contribution;
}

export interface CreateEventInput {
  title: string;
  description?: string;
  organizerName?: string;
  /** Whole KES; 0 / undefined = no target. */
  targetKes?: number;
  /** ISO-8601 deadline, optional. */
  deadline?: string;
}

function generateInviteCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `CP-${code}`;
}

export async function createEvent(input: CreateEventInput): Promise<Event> {
  await simulateNetwork();
  const event: Event = {
    id: `evt_${Date.now()}`,
    title: input.title.trim(),
    description: input.description?.trim() || undefined,
    organizerName: input.organizerName?.trim() || undefined,
    targetKes: input.targetKes && input.targetKes > 0 ? input.targetKes : undefined,
    deadline: input.deadline || undefined,
    isOpen: true,
    inviteCode: generateInviteCode(),
    createdAt: new Date().toISOString(),
  };
  events.unshift(event);
  return event;
}

export async function setEventOpen(id: string, isOpen: boolean): Promise<Event | null> {
  await simulateNetwork();
  const event = events.find((e) => e.id === id);
  if (!event) return null;
  event.isOpen = isOpen;
  return event;
}

export interface RecordManualContributionInput {
  eventId: string;
  contributorName: string;
  phone?: string;
  amountKes: number;
  /** Manual records are cash or bank only — never M-Pesa (which requires provider verification). */
  method: 'cash' | 'bank';
  recordedBy: string;
  reference?: string;
}

/**
 * Records a manually collected cash/direct-transfer contribution. Marked
 * `isManual` and `status: 'success'` (the money was physically received), and
 * carries the acting admin's id for audit. Distinct from provider-verified M-Pesa.
 */
export async function recordManualContribution(
  input: RecordManualContributionInput,
): Promise<Contribution> {
  await simulateNetwork();
  const contribution: Contribution = {
    id: `ctb_${Date.now()}`,
    eventId: input.eventId,
    contributorName: input.contributorName.trim(),
    phone: input.phone,
    amountKes: input.amountKes,
    method: input.method,
    status: 'success',
    isManual: true,
    recordedBy: input.recordedBy,
    reference: input.reference?.trim() || undefined,
    createdAt: new Date().toISOString(),
  };
  contributions.unshift(contribution);
  return contribution;
}
