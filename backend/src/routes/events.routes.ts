import { Router } from 'express';

import { authenticate, requireRole, type AuthedRequest } from '../middleware/auth';
import {
  createContribution,
  createEvent,
  createManualContribution,
  getEvent,
  listContributions,
  listEvents,
  setEventOpen,
} from '../services/events.service';
import { normalizeKenyanPhone } from '../validation';

const router = Router();
router.use(authenticate);

// GET /api/events
router.get('/', (_req, res) => {
  res.json(listEvents());
});

// GET /api/events/:id
router.get('/:id', (req, res) => {
  const event = getEvent(req.params.id);
  if (!event) {
    res.status(404).json({ error: 'Event not found.' });
    return;
  }
  res.json(event);
});

// POST /api/events  (admin)
router.post('/', requireRole('admin'), (req: AuthedRequest, res) => {
  const { title, description, organizerName, targetKes, deadline } = (req.body ?? {}) as {
    title?: unknown;
    description?: unknown;
    organizerName?: unknown;
    targetKes?: unknown;
    deadline?: unknown;
  };

  if (typeof title !== 'string' || !title.trim()) {
    res.status(400).json({ error: 'Title is required.' });
    return;
  }
  if (targetKes !== undefined && (typeof targetKes !== 'number' || !Number.isInteger(targetKes) || targetKes < 0)) {
    res.status(400).json({ error: 'targetKes must be a non-negative integer.' });
    return;
  }

  const event = createEvent({
    title,
    description: typeof description === 'string' ? description : undefined,
    organizerName: typeof organizerName === 'string' ? organizerName : undefined,
    targetKes: typeof targetKes === 'number' ? targetKes : undefined,
    deadline: typeof deadline === 'string' ? deadline : undefined,
  });
  res.status(201).json(event);
});

// PATCH /api/events/:id  (admin) — open/close
router.patch('/:id', requireRole('admin'), (req, res) => {
  const { isOpen } = (req.body ?? {}) as { isOpen?: unknown };
  if (typeof isOpen !== 'boolean') {
    res.status(400).json({ error: 'isOpen (boolean) is required.' });
    return;
  }
  const event = setEventOpen(req.params.id, isOpen);
  if (!event) {
    res.status(404).json({ error: 'Event not found.' });
    return;
  }
  res.json(event);
});

// GET /api/events/:id/contributions
router.get('/:id/contributions', (req, res) => {
  const event = getEvent(req.params.id);
  if (!event) {
    res.status(404).json({ error: 'Event not found.' });
    return;
  }
  res.json(listContributions(event.id));
});

// POST /api/events/:id/contributions  (member) — creates a PENDING contribution
router.post('/:id/contributions', (req: AuthedRequest, res) => {
  const event = getEvent(req.params.id);
  if (!event) {
    res.status(404).json({ error: 'Event not found.' });
    return;
  }
  if (!event.isOpen) {
    res.status(409).json({ error: 'This event is closed for contributions.' });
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
