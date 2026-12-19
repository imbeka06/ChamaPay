import crypto from 'node:crypto';

import { getDb, persist } from '../db/store';
import { maskPhone, normalizeInviteCode } from '../validation';
import type {
  Contribution,
  ContributionMethod,
  Event,
  Membership,
  PaymentStatus,
  PayoutMethod,
  PayoutStatus,
} from '../types';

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

/** True once the event's deadline has passed (no deadline means never). */
export function hasDeadlinePassed(event: Event, now: Date = new Date()): boolean {
  if (!event.deadline) return false;
  const deadline = new Date(event.deadline);
  if (Number.isNaN(deadline.getTime())) return false;
  return deadline.getTime() <= now.getTime();
}

/** Contributions are accepted only while the event is open and before its deadline. */
export function isAcceptingContributions(event: Event, now: Date = new Date()): boolean {
  return event.isOpen && !hasDeadlinePassed(event, now);
}

// --- Memberships ---

export function listMemberships(userId: string): Membership[] {
  return getDb().memberships.filter((m) => m.userId === userId);
}

export function isEventMember(eventId: string, userId: string): boolean {
  return getDb().memberships.some((m) => m.eventId === eventId && m.userId === userId);
}

/** A user organises the events they created (manage, invite, void, close). */
export function canManageEvent(event: Event, userId: string | undefined): boolean {
  return Boolean(userId) && event.createdBy === userId;
}

/** A user can view an event they organise or one they joined. */
export function canViewEvent(event: Event, userId: string | undefined): boolean {
  if (!userId) return false;
  return canManageEvent(event, userId) || isEventMember(event.id, userId);
}

/** Every account sees the groups it organises and the groups it joined. */
export function listEventsForUser(userId: string): Event[] {
  const joined = new Set(listMemberships(userId).map((m) => m.eventId));
  return listEvents().filter((event) => canManageEvent(event, userId) || joined.has(event.id));
}

export function findEventByInviteCode(code: string): Event | null {
  const normalized = normalizeInviteCode(code);
  if (!normalized) return null;
  return getDb().events.find((e) => (e.inviteCode ?? '').toUpperCase() === normalized) ?? null;
}

export interface JoinResult {
  event: Event;
  alreadyJoined: boolean;
}

export function joinEvent(event: Event, userId: string): JoinResult {
  if (isEventMember(event.id, userId)) {
    return { event, alreadyJoined: true };
  }
  const db = getDb();
  const membership: Membership = {
    id: crypto.randomUUID(),
    eventId: event.id,
    userId,
    joinedAt: new Date().toISOString(),
  };
  db.memberships.push(membership);
  persist();
  return { event, alreadyJoined: false };
}

export interface CreateEventInput {
  title: string;
  description?: string;
  organizerName?: string;
  targetKes?: number;
  deadline?: string;
  createdBy?: string;
  payoutMethod?: PayoutMethod | null;
  payoutMpesaPhone?: string | null;
  payoutPaybillNumber?: string | null;
  payoutPaybillAccount?: string | null;
  payoutTillNumber?: string | null;
  payoutBankName?: string | null;
  payoutBankAccountName?: string | null;
  payoutBankAccountNumber?: string | null;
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
    createdBy: input.createdBy,
    ...payoutFields(input),
    createdAt: new Date().toISOString(),
  };
  db.events.unshift(event);
  persist();
  return event;
}

export interface UpdateEventInput {
  title?: string;
  description?: string | null;
  organizerName?: string | null;
  targetKes?: number | null;
  deadline?: string | null;
  isOpen?: boolean;
  payoutMethod?: PayoutMethod | null;
  payoutMpesaPhone?: string | null;
  payoutPaybillNumber?: string | null;
  payoutPaybillAccount?: string | null;
  payoutTillNumber?: string | null;
  payoutBankName?: string | null;
  payoutBankAccountName?: string | null;
  payoutBankAccountNumber?: string | null;
}

/** Normalise the organiser's payout fields; unrelated fields are dropped. */
export function payoutFields(input: CreateEventInput): Partial<Event> {
  if (input.payoutMethod === 'mpesa' && input.payoutMpesaPhone) {
    return { payoutMethod: 'mpesa', payoutMpesaPhone: input.payoutMpesaPhone };
  }
  if (input.payoutMethod === 'paybill' && input.payoutPaybillNumber) {
    return {
      payoutMethod: 'paybill',
      payoutPaybillNumber: input.payoutPaybillNumber,
      ...(input.payoutPaybillAccount
        ? { payoutPaybillAccount: input.payoutPaybillAccount }
        : {}),
    };
  }
  if (input.payoutMethod === 'till' && input.payoutTillNumber) {
    return { payoutMethod: 'till', payoutTillNumber: input.payoutTillNumber };
  }
  if (
    input.payoutMethod === 'bank' &&
    input.payoutBankName &&
    input.payoutBankAccountName &&
    input.payoutBankAccountNumber
  ) {
    return {
      payoutMethod: 'bank',
      payoutBankName: input.payoutBankName,
      payoutBankAccountName: input.payoutBankAccountName,
      payoutBankAccountNumber: input.payoutBankAccountNumber,
    };
  }
  return {};
}

/** Partial update. `null` clears an optional field; omitted fields are untouched. */
export function updateEvent(id: string, input: UpdateEventInput): Event | null {
  const event = getDb().events.find((e) => e.id === id);
  if (!event) return null;

  if (input.title !== undefined) event.title = input.title.trim();
  if (input.description !== undefined) {
    event.description = input.description?.trim() || undefined;
  }
  if (input.organizerName !== undefined) {
    event.organizerName = input.organizerName?.trim() || undefined;
  }
  if (input.targetKes !== undefined) {
    event.targetKes = input.targetKes && input.targetKes > 0 ? input.targetKes : undefined;
  }
  if (input.deadline !== undefined) {
    event.deadline = input.deadline || undefined;
  }
  if (input.isOpen !== undefined) event.isOpen = input.isOpen;
  if (input.payoutMethod !== undefined) {
    event.payoutMethod = input.payoutMethod ?? undefined;
    event.payoutMpesaPhone = input.payoutMethod === 'mpesa'
      ? (input.payoutMpesaPhone ?? undefined)
      : undefined;
    event.payoutPaybillNumber = input.payoutMethod === 'paybill'
      ? (input.payoutPaybillNumber ?? undefined)
      : undefined;
    event.payoutPaybillAccount = input.payoutMethod === 'paybill'
      ? (input.payoutPaybillAccount ?? undefined)
      : undefined;
    event.payoutTillNumber = input.payoutMethod === 'till'
      ? (input.payoutTillNumber ?? undefined)
      : undefined;
    event.payoutBankName = input.payoutMethod === 'bank'
      ? (input.payoutBankName ?? undefined)
      : undefined;
    event.payoutBankAccountName = input.payoutMethod === 'bank'
      ? (input.payoutBankAccountName ?? undefined)
      : undefined;
    event.payoutBankAccountNumber = input.payoutMethod === 'bank'
      ? (input.payoutBankAccountNumber ?? undefined)
      : undefined;
    // New destination: the next payout creates a fresh Paystack recipient.
    event.payoutRecipientCode = undefined;
    event.payoutRecipientKey = undefined;
  }

  persist();
  return event;
}

/** Cache the Paystack recipient for the event's current payout details. */
export function setEventPayoutRecipient(
  id: string,
  recipientCode: string,
  recipientKey: string,
): Event | null {
  const event = getDb().events.find((e) => e.id === id);
  if (!event) return null;
  event.payoutRecipientCode = recipientCode;
  event.payoutRecipientKey = recipientKey;
  persist();
  return event;
}

export function setEventOpen(id: string, isOpen: boolean): Event | null {
  return updateEvent(id, { isOpen });
}

/** Delete an event and everything that belongs to it. */
export function deleteEvent(id: string): boolean {
  const db = getDb();
  const index = db.events.findIndex((e) => e.id === id);
  if (index === -1) return false;

  db.events.splice(index, 1);
  db.contributions = db.contributions.filter((c) => c.eventId !== id);
  db.memberships = db.memberships.filter((m) => m.eventId !== id);
  persist();
  return true;
}

// --- Contributions ---

/**
 * The event organiser sees raw contributor phones for follow-up; other
 * viewers see masked numbers. Idempotent so already-masked values stay readable.
 */
export function publicContribution(
  contribution: Contribution,
  viewFullPhone: boolean,
): Contribution {
  if (viewFullPhone) return contribution;
  if (!contribution.phone) return contribution;
  return { ...contribution, phone: maskPhone(contribution.phone) };
}

export function listContributions(eventId: string): Contribution[] {
  return getDb()
    .contributions.filter((c) => c.eventId === eventId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getContribution(id: string): Contribution | null {
  return getDb().contributions.find((c) => c.id === id) ?? null;
}

export function findContributionByPaymentReference(
  paymentReference: string,
): Contribution | null {
  return (
    getDb().contributions.find(
      (c) =>
        c.paymentReference === paymentReference ||
        (c.paymentReferences ?? []).includes(paymentReference),
    ) ?? null
  );
}

export interface CreateContributionInput {
  eventId: string;
  contributorName: string;
  phone: string;
  amountKes: number;
  method: ContributionMethod;
  contributorId?: string;
}

/** Member contribution — starts PENDING; only promoted after provider verification. */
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
    contributorId: input.contributorId,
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
    paidAt: new Date().toISOString(),
  };
  db.contributions.unshift(contribution);
  persist();
  return contribution;
}

export interface StatusUpdate {
  mpesaReceipt?: string;
  failureReason?: string;
  paidAt?: string;
  paymentReference?: string;
}

export interface PayoutUpdate {
  payoutStatus: PayoutStatus;
  payoutReference?: string;
  payoutTransferCode?: string;
  payoutFailureReason?: string;
  payoutAt?: string;
}

/** Record the automatic payout outcome on a confirmed contribution. */
export function setContributionPayout(
  id: string,
  update: PayoutUpdate,
): Contribution | null {
  const contribution = getDb().contributions.find((c) => c.id === id);
  if (!contribution) return null;
  contribution.payoutStatus = update.payoutStatus;
  if (update.payoutReference !== undefined) {
    contribution.payoutReference = update.payoutReference || undefined;
  }
  if (update.payoutTransferCode !== undefined) {
    contribution.payoutTransferCode = update.payoutTransferCode || undefined;
  }
  if (update.payoutFailureReason !== undefined) {
    contribution.payoutFailureReason = update.payoutFailureReason || undefined;
  }
  if (update.payoutAt !== undefined) {
    contribution.payoutAt = update.payoutAt || undefined;
  }
  persist();
  return contribution;
}

/** Confirmed M-Pesa contributions that still need to be paid out (or checked). */
export function listContributionsForPayout(eventId?: string): Contribution[] {
  return getDb().contributions.filter(
    (c) =>
      c.status === 'success' &&
      !c.isManual &&
      c.method === 'mpesa' &&
      (eventId === undefined || c.eventId === eventId),
  );
}

export function findContributionByPayoutReference(
  payoutReference: string,
): Contribution | null {
  return getDb().contributions.find((c) => c.payoutReference === payoutReference) ?? null;
}

export function setContributionStatus(
  id: string,
  status: PaymentStatus,
  update: StatusUpdate = {},
): Contribution | null {
  const contribution = getDb().contributions.find((c) => c.id === id);
  if (!contribution) return null;

  contribution.status = status;
  if (update.mpesaReceipt) contribution.mpesaReceipt = update.mpesaReceipt;
  if (update.failureReason !== undefined) {
    contribution.failureReason = update.failureReason || undefined;
  }
  if (update.paidAt !== undefined) contribution.paidAt = update.paidAt || undefined;
  if (update.paymentReference) contribution.paymentReference = update.paymentReference;
  persist();
  return contribution;
}

/** Link the Paystack reference, keep the earlier attempts, and move to 'initiated'. */
export function attachPaymentReference(
  id: string,
  paymentReference: string,
): Contribution | null {
  const contribution = getDb().contributions.find((c) => c.id === id);
  if (!contribution) return null;

  const history = contribution.paymentReferences ?? [];
  if (!history.includes(paymentReference)) history.push(paymentReference);
  contribution.paymentReferences = history;
  contribution.paymentReference = paymentReference;
  contribution.status = 'initiated';
  contribution.failureReason = undefined;
  persist();
  return contribution;
}

/** Contributions whose provider outcome is not final yet. */
export function listPaymentsToReconcile(eventId: string): Contribution[] {
  return listContributions(eventId).filter(isAwaitingProvider);
}

/** Every unsettled M-Pesa contribution in the store, for the background sweep. */
export function listAllPaymentsToReconcile(): Contribution[] {
  return getDb().contributions.filter(isAwaitingProvider);
}

function isAwaitingProvider(c: Contribution): boolean {
  return (
    c.method === 'mpesa' &&
    Boolean(c.paymentReference) &&
    (c.status === 'pending' || c.status === 'initiated' || c.status === 'processing')
  );
}

/**
 * Admin reversal/void. Confirmed money is never silently deleted: the row is
 * kept and moved to 'reversed', which removes it from collected totals while
 * preserving the audit trail.
 */
export function voidContribution(
  id: string,
  adminId: string,
  reason?: string,
): Contribution | null {
  const contribution = getDb().contributions.find((c) => c.id === id);
  if (!contribution) return null;
  if (contribution.status === 'reversed') return contribution;

  contribution.status = 'reversed';
  contribution.voidedBy = adminId;
  contribution.voidReason = reason?.trim() || undefined;
  persist();
  return contribution;
}
