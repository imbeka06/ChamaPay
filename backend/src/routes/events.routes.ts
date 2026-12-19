import { Router } from 'express';

import { authenticate, requireRole, type AuthedRequest } from '../middleware/auth';
import {
  canAdminAccessEvent,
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

/** Members must have joined; an admin manages only the events they created. */
function canAccessEvent(event: Event, req: AuthedRequest): boolean {
  if (req.userRole === 'admin') return canAdminAccessEvent(event, req.userId);
  return Boolean(req.userId) && isEventMember(event.id, req.userId as string);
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

// GET /api/events — admins see the groups they organise; members see joined events.
router.get('/', (req: AuthedRequest, res) => {
  res.json(listEventsForUser(req.userId as string, req.userRole ?? 'member'));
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

// POST /api/events  (admin)
router.post('/', requireRole('admin'), (req: AuthedRequest, res) => {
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

  const event = createEvent({
    title: body.title,
    description: typeof description === 'string' ? description : undefined,
    organizerName: typeof organizerName === 'string' ? organizerName : undefined,
    targetKes: typeof targetKes === 'number' ? targetKes : undefined,
    deadline: typeof deadline === 'string' ? (parseDeadline(deadline) ?? undefined) : undefined,
    createdBy: req.userId,
  });
  res.status(201).json(event);
});

// PATCH /api/events/:id  (admin) — partial update, including open/close
router.patch('/:id', requireRole('admin'), (req: AuthedRequest, res) => {
  const existing = getEvent(req.params.id);
  if (!existing) {
    res.status(404).json({ error: 'Event not found.' });
    return;
  }
  if (!canAdminAccessEvent(existing, req.userId)) {
    res.status(403).json({ error: 'This event belongs to another organiser.' });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const fieldError = validateEventFields(body);
  if (fieldError) {
    res.status(400).json({ error: fieldError });
    return;
  }

  const patch: UpdateEventInput = {};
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

// DELETE /api/events/:id  (admin) — also removes its contributions and memberships
router.delete('/:id', requireRole('admin'), (req: AuthedRequest, res) => {
  const existing = getEvent(req.params.id);
  if (!existing) {
    res.status(404).json({ error: 'Event not found.' });
    return;
  }
  if (!canAdminAccessEvent(existing, req.userId)) {
    res.status(403).json({ error: 'This event belongs to another organiser.' });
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
  res.json(
    listContributions(event.id).map((contribution) =>
      publicContribution(contribution, req.userRole ?? 'member'),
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

// POST /api/events/:id/contributions/manual  (admin)
router.post('/:id/contributions/manual', requireRole('admin'), (req: AuthedRequest, res) => {
  const event = getEvent(req.params.id);
  if (!event) {
    res.status(404).json({ error: 'Event not found.' });
    return;
  }
  if (!canAdminAccessEvent(event, req.userId)) {
    res.status(403).json({ error: 'This event belongs to another organiser.' });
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
