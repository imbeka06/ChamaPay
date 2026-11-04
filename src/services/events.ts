/**
 * Event / contribution data access — backed by the ChamaPay API (Phase 5).
 * No fixtures. Screens never fetch directly; they use these functions.
 */
import { summarizeEvent, type EventSummary } from '@/domain/calculations';
import type { Contribution, Event } from '@/domain/models';
import { api } from './api';

export interface EventOverview {
  event: Event;
  contributions: Contribution[];
  summary: EventSummary;
}

export async function listEventOverviews(): Promise<EventOverview[]> {
  const events = await api<Event[]>('/events');
  return Promise.all(
    events.map(async (event) => {
      const contributions = await api<Contribution[]>(
        `/events/${event.id}/contributions`,
      );
      return {
        event,
        contributions,
        summary: summarizeEvent(contributions, event.targetKes),
      };
    }),
  );
}

export async function getEventOverview(id: string): Promise<EventOverview | null> {
  const event = await api<Event>(`/events/${id}`);
  const contributions = await api<Contribution[]>(`/events/${id}/contributions`);
  return {
    event,
    contributions,
    summary: summarizeEvent(contributions, event.targetKes),
  };
}

export async function getEvent(id: string): Promise<Event | null> {
  return api<Event>(`/events/${id}`);
}

export async function getContribution(id: string): Promise<Contribution | null> {
  return api<Contribution>(`/contributions/${id}`);
}

export interface RecordContributionInput {
  eventId: string;
  contributorName: string;
  /** Normalised E.164 (254…). */
  phone: string;
  /** Whole KES, positive. */
  amountKes: number;
}

/** Records a contribution as PENDING — the server promotes it after M-Pesa verification. */
export async function recordContribution(
  input: RecordContributionInput,
): Promise<Contribution> {
  return api<Contribution>(`/events/${input.eventId}/contributions`, {
    method: 'POST',
    body: {
      contributorName: input.contributorName,
      phone: input.phone,
      amountKes: input.amountKes,
    },
  });
}

export interface CreateEventInput {
  title: string;
  description?: string;
  organizerName?: string;
  targetKes?: number;
  deadline?: string;
}

export async function createEvent(input: CreateEventInput): Promise<Event> {
  return api<Event>('/events', { method: 'POST', body: input });
}

export async function setEventOpen(id: string, isOpen: boolean): Promise<Event | null> {
  return api<Event>(`/events/${id}`, { method: 'PATCH', body: { isOpen } });
}

export interface RecordManualContributionInput {
  eventId: string;
  contributorName: string;
  phone?: string;
  amountKes: number;
  method: 'cash' | 'bank';
  recordedBy: string;
  reference?: string;
}

export async function recordManualContribution(
  input: RecordManualContributionInput,
): Promise<Contribution> {
  return api<Contribution>(`/events/${input.eventId}/contributions/manual`, {
    method: 'POST',
    body: {
      contributorName: input.contributorName,
      phone: input.phone,
      amountKes: input.amountKes,
      method: input.method,
      reference: input.reference,
    },
  });
}
