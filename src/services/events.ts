/**
 * Event / contribution data access — backed by the ChamaPay API.
 * No fixtures. Screens never fetch directly; they use these functions.
 */
import { summarizeEvent, type EventSummary } from '@/domain/calculations';
import type { Contribution, Event } from '@/domain/models';
import { api, apiOrNull } from './api';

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
  const event = await apiOrNull<Event>(`/events/${id}`);
  if (!event) return null;

  const contributions =
    (await apiOrNull<Contribution[]>(`/events/${id}/contributions`)) ?? [];
  return {
    event,
    contributions,
    summary: summarizeEvent(contributions, event.targetKes),
  };
}

export async function getEvent(id: string): Promise<Event | null> {
  return apiOrNull<Event>(`/events/${id}`);
}

export async function getContribution(id: string): Promise<Contribution | null> {
  return apiOrNull<Contribution>(`/contributions/${id}`);
}

export interface JoinEventResult {
  event: Event;
  alreadyJoined: boolean;
}

/** Redeem an invite code to gain access to an event's ledger. */
export async function joinEventByInviteCode(
  inviteCode: string,
): Promise<JoinEventResult> {
  return api<JoinEventResult>('/events/join', {
    method: 'POST',
    body: { inviteCode },
  });
}

export interface RecordContributionInput {
  eventId: string;
  contributorName: string;
  /** Normalised E.164 (254…). */
  phone: string;
  /** Whole KES, positive. */
  amountKes: number;
}

/** Records a contribution as PENDING — the server promotes it after verification. */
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

export type PayoutMethod = 'mpesa' | 'paybill' | 'till' | 'bank';

export interface PayoutInput {
  payoutMethod?: PayoutMethod | null;
  payoutMpesaPhone?: string | null;
  payoutPaybillNumber?: string | null;
  payoutPaybillAccount?: string | null;
  payoutTillNumber?: string | null;
  payoutBankName?: string | null;
  payoutBankAccountName?: string | null;
  payoutBankAccountNumber?: string | null;
}

export interface CreateEventInput extends PayoutInput {
  title: string;
  description?: string;
  organizerName?: string;
  targetKes?: number;
  deadline?: string;
}

export async function createEvent(input: CreateEventInput): Promise<Event> {
  return api<Event>('/events', { method: 'POST', body: input });
}

export interface UpdateEventInput extends PayoutInput {
  title?: string;
  description?: string;
  organizerName?: string;
  targetKes?: number;
  deadline?: string;
  isOpen?: boolean;
}

export async function updateEvent(
  id: string,
  input: UpdateEventInput,
): Promise<Event | null> {
  return apiOrNull<Event>(`/events/${id}`, { method: 'PATCH', body: input });
}

export async function deleteEvent(id: string): Promise<void> {
  await api<{ ok: true }>(`/events/${id}`, { method: 'DELETE' });
}

export async function setEventOpen(id: string, isOpen: boolean): Promise<Event | null> {
  return updateEvent(id, { isOpen });
}

export interface RecordManualContributionInput {
  eventId: string;
  contributorName: string;
  phone?: string;
  amountKes: number;
  method: 'cash' | 'bank';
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

/** Admin reversal: keeps the row, removes it from collected totals. */
export async function voidContribution(
  id: string,
  reason?: string,
): Promise<Contribution | null> {
  return apiOrNull<Contribution>(`/contributions/${id}/void`, {
    method: 'POST',
    body: { reason },
  });
}
