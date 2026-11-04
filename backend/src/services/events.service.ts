import crypto from 'node:crypto';

import { getDb, persist } from '../db/store';
import type { Contribution, ContributionMethod, Event, PaymentStatus } from '../types';

// --- Events ---

export function listEvents(): Event[] {
  const { events } = getDb();
  return [...events].sort((a, b) => {
    if (a.isOpen !== b.isOpen) return a.isOpen ? -1 : 1;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export function getEvent(id: string): Event | null {
  return getDb().events.find((e) => e.id === id) ?? null;
}

export interface CreateEventInput {
  title: string;
  description?: string;
  organizerName?: string;
  targetKes?: number;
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

export function createEvent(input: CreateEventInput): Event {
  const db = getDb();
  const event: Event = {
    id: crypto.randomUUID(),
    title: input.title.trim(),
    description: input.description?.trim() || undefined,
    organizerName: input.organizerName?.trim() || undefined,
    targetKes: input.targetKes && input.targetKes > 0 ? input.targetKes : undefined,
    deadline: input.deadline || undefined,
    isOpen: true,
    inviteCode: generateInviteCode(),
    createdAt: new Date().toISOString(),
  };
  db.events.unshift(event);
  persist();
  return event;
}

export function setEventOpen(id: string, isOpen: boolean): Event | null {
  const db = getDb();
  const event = db.events.find((e) => e.id === id);
  if (!event) return null;
  event.isOpen = isOpen;
  persist();
  return event;
}

// --- Contributions ---

export function listContributions(eventId: string): Contribution[] {
  return getDb()
    .contributions.filter((c) => c.eventId === eventId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getContribution(id: string): Contribution | null {
  return getDb().contributions.find((c) => c.id === id) ?? null;
}

export function findContributionByCheckoutRequestId(
  checkoutRequestId: string,
): Contribution | null {
  return (
    getDb().contributions.find((c) => c.checkoutRequestId === checkoutRequestId) ?? null
  );
}

export interface CreateContributionInput {
  eventId: string;
  contributorName: string;
  phone: string;
  amountKes: number;
  method: ContributionMethod;
}

/** Member contribution — starts PENDING; only promoted after M-Pesa verification. */
export function createContribution(input: CreateContributionInput): Contribution {
  const db = getDb();
  const contribution: Contribution = {
    id: crypto.randomUUID(),
    eventId: input.eventId,
    contributorName: input.contributorName.trim(),
    phone: input.phone,
    amountKes: input.amountKes,
    method: input.method,
    status: 'pending',
    isManual: false,
    createdAt: new Date().toISOString(),
  };
  db.contributions.unshift(contribution);
  persist();
  return contribution;
}

export interface CreateManualContributionInput {
  eventId: string;
  contributorName: string;
  phone?: string;
  amountKes: number;
  method: 'cash' | 'bank';
  recordedBy: string;
  reference?: string;
}

/** Admin manual entry — cash/bank only, never claims provider verification. */
export function createManualContribution(
  input: CreateManualContributionInput,
): Contribution {
  const db = getDb();
  const contribution: Contribution = {
    id: crypto.randomUUID(),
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
  db.contributions.unshift(contribution);
  persist();
  return contribution;
}

export function setContributionStatus(
  id: string,
  status: PaymentStatus,
  mpesaReceipt?: string,
): Contribution | null {
  const db = getDb();
  const contribution = db.contributions.find((c) => c.id === id);
  if (!contribution) return null;
  contribution.status = status;
  if (mpesaReceipt) contribution.mpesaReceipt = mpesaReceipt;
  persist();
  return contribution;
}

export function attachCheckoutRequestId(
  id: string,
  checkoutRequestId: string,
): Contribution | null {
  const db = getDb();
  const contribution = db.contributions.find((c) => c.id === id);
  if (!contribution) return null;
  contribution.checkoutRequestId = checkoutRequestId;
  contribution.status = 'initiated';
  persist();
  return contribution;
}
