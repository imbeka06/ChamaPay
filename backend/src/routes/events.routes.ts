import { Router } from 'express';

import { authenticate, type AuthedRequest } from '../middleware/auth';
import {
  canManageEvent,
  canViewEvent,
  createContribution,
  createEvent,
  createManualContribution,
  deleteEvent,
  findEventByInviteCode,
  getEvent,
  isAcceptingContributions,
  isEventMember,
  joinEvent,
  hasDeadlinePassed,
  listContributions,
  listEventsForUser,
  publicContribution,
  updateEvent,
  type UpdateEventInput,
} from '../services/events.service';
import { normalizeKenyanPhone } from '../validation';
import type { Event } from '../types';

const router = Router();
router.use(authenticate);

/** A user can access an event they organise or one they joined. */
function canAccessEvent(event: Event, req: AuthedRequest): boolean {
  return canViewEvent(event, req.userId);
}

function parseDeadline(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

function validateEventFields(body: Record<string, unknown>): string | null {
  if (body.title !== undefined) {
    if (typeof body.title !== 'string' || !body.title.trim()) return 'Title is required.';
  }
  if (body.targetKes !== undefined && body.targetKes !== null) {
    const target = body.targetKes;
    if (typeof target !== 'number' || !Number.isInteger(target) || target < 0) {
      return 'targetKes must be a non-negative integer.';
    }
  }
  if (body.deadline !== undefined && body.deadline !== null && body.deadline !== '') {
    const deadline = parseDeadline(body.deadline);
    if (!deadline) return 'deadline must be a valid ISO date.';
    if (new Date(deadline).getTime() <= Date.now()) {
      return 'deadline must be in the future.';
    }
  }
  return null;
}

function digitsOnly(value: unknown): string {
  return typeof value === 'string' ? value.replace(/\D/g, '') : '';
}

/** Parse the organiser's payout destination; paid money is collected there. */
function parsePayout(
  body: Record<string, unknown>,
): { error: string } | { patch: UpdateEventInput } {
  if (body.payoutMethod === undefined) return { patch: {} };
  if (body.payoutMethod === null || body.payoutMethod === '') {
    return {
      patch: {
        payoutMethod: null,
        payoutMpesaPhone: null,
        payoutPaybillNumber: null,
        payoutPaybillAccount: null,
        payoutTillNumber: null,
        payoutBankName: null,
        payoutBankAccountName: null,
        payoutBankAccountNumber: null,
      },
    };
  }
  if (
    body.payoutMethod !== 'mpesa' &&
    body.payoutMethod !== 'paybill' &&
    body.payoutMethod !== 'till' &&
    body.payoutMethod !== 'bank'
  ) {
    return { error: 'payoutMethod must be mpesa, paybill, till or bank.' };
  }
  if (body.payoutMethod === 'mpesa') {
    const phone = normalizeKenyanPhone(
      typeof body.payoutMpesaPhone === 'string' ? body.payoutMpesaPhone : '',
    );
    if (!phone) return { error: 'Enter a valid M-Pesa number for payouts.' };
    return { patch: { payoutMethod: 'mpesa', payoutMpesaPhone: phone } };
  }
  if (body.payoutMethod === 'paybill') {
    const paybill = digitsOnly(body.payoutPaybillNumber);
    if (paybill.length < 4 || paybill.length > 12) {
      return { error: 'Enter a valid M-Pesa Paybill number.' };
    }
    const account =
      typeof body.payoutPaybillAccount === 'string'
        ? body.payoutPaybillAccount.trim()
        : '';
    if (account.length > 40) return { error: 'Paybill account number is too long.' };
    return {
      patch: {
        payoutMethod: 'paybill',
        payoutPaybillNumber: paybill,
        ...(account ? { payoutPaybillAccount: account } : {}),
      },
    };
  }
  if (body.payoutMethod === 'till') {
    const till = digitsOnly(body.payoutTillNumber);
    if (till.length < 4 || till.length > 12) {
      return { error: 'Enter a valid M-Pesa Till number.' };
    }
    return { patch: { payoutMethod: 'till', payoutTillNumber: till } };
  }
  const bankName =
    typeof body.payoutBankName === 'string' ? body.payoutBankName.trim() : '';
  const accountName =
    typeof body.payoutBankAccountName === 'string' ? body.payoutBankAccountName.trim() : '';
  const accountNumber =
    typeof body.payoutBankAccountNumber === 'string'
      ? body.payoutBankAccountNumber.trim()
      : '';
  if (!bankName || !accountName || !accountNumber) {
    return { error: 'Enter the bank name, account name and account number for payouts.' };
  }
  return {
    patch: {
      payoutMethod: 'bank',
      payoutBankName: bankName,
      payoutBankAccountName: accountName,
      payoutBankAccountNumber: accountNumber,
    },
  };
}

// GET /api/events — the groups the user organises plus the groups they joined.
router.get('/', (req: AuthedRequest, res) => {
  res.json(listEventsForUser(req.userId as string));
});

// POST /api/events/join  { inviteCode } -> { event, alreadyJoined }
router.post('/join', (req: AuthedRequest, res) => {
  const { inviteCode } = (req.body ?? {}) as { inviteCode?: unknown };
  if (typeof inviteCode !== 'string' || !inviteCode.trim()) {
    res.status(400).json({ error: 'inviteCode is required.' });
    return;
  }
  const event = findEventByInviteCode(inviteCode);
  if (!event) {
    res.status(404).json({ error: 'That invite code does not match any event.' });
    return;
  }
  const result = joinEvent(event, req.userId as string);
  res.json(result);
});

// GET /api/events/:id
router.get('/:id', (req: AuthedRequest, res) => {
  const event = getEvent(req.params.id);
  if (!event) {
    res.status(404).json({ error: 'Event not found.' });
    return;
  }
  if (!canAccessEvent(event, req)) {
    res.status(403).json({ error: 'You have not joined this event.' });
    return;
  }
  res.json(event);
});

// POST /api/events  (any account can organise a group)
router.post('/', (req: AuthedRequest, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const { description, organizerName, targetKes, deadline } = body;

  if (typeof body.title !== 'string' || !body.title.trim()) {
    res.status(400).json({ error: 'Title is required.' });
    return;
  }
  const fieldError = validateEventFields(body);
  if (fieldError) {
    res.status(400).json({ error: fieldError });
    return;
  }
  const payout = parsePayout(body);
  if ('error' in payout) {
    res.status(400).json({ error: payout.error });
    return;
  }

  const event = createEvent({
    title: body.title,
    description: typeof description === 'string' ? description : undefined,
    organizerName: typeof organizerName === 'string' ? organizerName : undefined,
    targetKes: typeof targetKes === 'number' ? targetKes : undefined,
    deadline: typeof deadline === 'string' ? (parseDeadline(deadline) ?? undefined) : undefined,
    createdBy: req.userId,
    payoutMethod: payout.patch.payoutMethod,
    payoutMpesaPhone: payout.patch.payoutMpesaPhone,
    payoutPaybillNumber: payout.patch.payoutPaybillNumber,
    payoutPaybillAccount: payout.patch.payoutPaybillAccount,
    payoutTillNumber: payout.patch.payoutTillNumber,
    payoutBankName: payout.patch.payoutBankName,
    payoutBankAccountName: payout.patch.payoutBankAccountName,
    payoutBankAccountNumber: payout.patch.payoutBankAccountNumber,
  });
  res.status(201).json(event);
});

// PATCH /api/events/:id  (organiser) — partial update, including open/close
router.patch('/:id', (req: AuthedRequest, res) => {
  const existing = getEvent(req.params.id);
  if (!existing) {
    res.status(404).json({ error: 'Event not found.' });
    return;
  }
  if (!canManageEvent(existing, req.userId)) {
    res.status(403).json({ error: 'You can only manage events you organise.' });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const fieldError = validateEventFields(body);
  if (fieldError) {
    res.status(400).json({ error: fieldError });
    return;
  }
  const payout = parsePayout(body);
  if ('error' in payout) {
    res.status(400).json({ error: payout.error });
    return;
  }

  const patch: UpdateEventInput = { ...payout.patch };
  if (body.title !== undefined) patch.title = String(body.title);
  if (body.description !== undefined) {
    patch.description = typeof body.description === 'string' ? body.description : null;
  }
  if (body.organizerName !== undefined) {
    patch.organizerName = typeof body.organizerName === 'string' ? body.organizerName : null;
  }
  if (body.targetKes !== undefined) {
    patch.targetKes = typeof body.targetKes === 'number' ? body.targetKes : null;
  }
  if (body.deadline !== undefined) {
    patch.deadline = body.deadline === null || body.deadline === '' ? null : parseDeadline(body.deadline);
  }
  if (body.isOpen !== undefined) {
    if (typeof body.isOpen !== 'boolean') {
      res.status(400).json({ error: 'isOpen must be a boolean.' });
      return;
    }
    patch.isOpen = body.isOpen;
  }

  const event = updateEvent(req.params.id, patch);
  if (!event) {
    res.status(404).json({ error: 'Event not found.' });
    return;
  }
  res.json(event);
});

// DELETE /api/events/:id  (organiser) — also removes its contributions and memberships
router.delete('/:id', (req: AuthedRequest, res) => {
  const existing = getEvent(req.params.id);
  if (!existing) {
    res.status(404).json({ error: 'Event not found.' });
    return;
  }
  if (!canManageEvent(existing, req.userId)) {
    res.status(403).json({ error: 'You can only manage events you organise.' });
    return;
  }
  deleteEvent(req.params.id);
  res.json({ ok: true });
});

// GET /api/events/:id/contributions
router.get('/:id/contributions', (req: AuthedRequest, res) => {
  const event = getEvent(req.params.id);
  if (!event) {
    res.status(404).json({ error: 'Event not found.' });
    return;
  }
  if (!canAccessEvent(event, req)) {
    res.status(403).json({ error: 'You have not joined this event.' });
    return;
  }
  const fullPhone = canManageEvent(event, req.userId);
  res.json(
    listContributions(event.id).map((contribution) =>
      publicContribution(contribution, fullPhone),
    ),
  );
});

// POST /api/events/:id/contributions  (member) — creates a PENDING contribution
router.post('/:id/contributions', (req: AuthedRequest, res) => {
  const event = getEvent(req.params.id);
  if (!event) {
    res.status(404).json({ error: 'Event not found.' });
    return;
  }
  if (!canAccessEvent(event, req)) {
    res.status(403).json({ error: 'Join this event before contributing.' });
    return;
  }
  if (!event.isOpen) {
    res.status(409).json({ error: 'This event is closed for contributions.' });
    return;
  }
  if (hasDeadlinePassed(event)) {
    res.status(409).json({ error: 'This event has passed its deadline.' });
    return;
  }
  if (!isAcceptingContributions(event)) {
    res.status(409).json({ error: 'This event is not accepting contributions.' });
    return;
  }

  const { contributorName, phone, amountKes } = (req.body ?? {}) as {
    contributorName?: unknown;
    phone?: unknown;
    amountKes?: unknown;
  };
  if (typeof contributorName !== 'string' || !contributorName.trim()) {
    res.status(400).json({ error: 'contributorName is required.' });
    return;
  }
  const normalizedPhone = normalizeKenyanPhone(typeof phone === 'string' ? phone : '');
  if (!normalizedPhone) {
    res.status(400).json({ error: 'Enter a valid Kenyan phone number.' });
    return;
  }
  if (typeof amountKes !== 'number' || !Number.isInteger(amountKes) || amountKes <= 0) {
    res.status(400).json({ error: 'amountKes must be a positive whole number.' });
    return;
  }

  const contribution = createContribution({
    eventId: event.id,
    contributorName,
    phone: normalizedPhone,
    amountKes,
    method: 'mpesa',
    contributorId: req.userId,
  });
  res.status(201).json(contribution);
});

// POST /api/events/:id/contributions/manual  (organiser)
router.post('/:id/contributions/manual', (req: AuthedRequest, res) => {
  const event = getEvent(req.params.id);
  if (!event) {
    res.status(404).json({ error: 'Event not found.' });
    return;
  }
  if (!canManageEvent(event, req.userId)) {
    res.status(403).json({ error: 'You can only manage events you organise.' });
    return;
  }

  const { contributorName, phone, amountKes, method, reference } = (req.body ?? {}) as {
    contributorName?: unknown;
    phone?: unknown;
    amountKes?: unknown;
    method?: unknown;
    reference?: unknown;
  };
  if (typeof contributorName !== 'string' || !contributorName.trim()) {
    res.status(400).json({ error: 'contributorName is required.' });
    return;
  }
  if (typeof amountKes !== 'number' || !Number.isInteger(amountKes) || amountKes <= 0) {
    res.status(400).json({ error: 'amountKes must be a positive whole number.' });
    return;
  }
  if (method !== 'cash' && method !== 'bank') {
    res.status(400).json({ error: 'Manual contributions must be cash or bank.' });
    return;
  }

  let normalizedPhone: string | undefined;
  if (typeof phone === 'string' && phone.trim() !== '') {
    normalizedPhone = normalizeKenyanPhone(phone) ?? undefined;
    if (!normalizedPhone) {
      res.status(400).json({ error: 'Enter a valid Kenyan phone number.' });
      return;
    }
  }

  const contribution = createManualContribution({
    eventId: event.id,
    contributorName,
    phone: normalizedPhone,
    amountKes,
    method,
    recordedBy: req.userId ?? 'admin',
    reference: typeof reference === 'string' ? reference : undefined,
  });
  res.status(201).json(contribution);
});

export default router;
