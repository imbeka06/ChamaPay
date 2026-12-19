import { Router } from 'express';

import { authenticate, type AuthedRequest } from '../middleware/auth';
import {
  canManageEvent,
  canViewEvent,
  getContribution,
  getEvent,
  publicContribution,
  voidContribution,
} from '../services/events.service';

const router = Router();
router.use(authenticate);

// GET /api/contributions/:id
router.get('/:id', (req: AuthedRequest, res) => {
  const contribution = getContribution(req.params.id);
  if (!contribution) {
    res.status(404).json({ error: 'Contribution not found.' });
    return;
  }

  const event = getEvent(contribution.eventId);
  if (event && !canViewEvent(event, req.userId)) {
    res.status(403).json({ error: 'You have not joined this event.' });
    return;
  }
  const fullPhone = event ? canManageEvent(event, req.userId) : false;
  res.json(publicContribution(contribution, fullPhone));
});

// POST /api/contributions/:id/void  (organiser)  { reason? }
// Reverses a contribution without deleting the audit trail.
router.post('/:id/void', (req: AuthedRequest, res) => {
  const existing = getContribution(req.params.id);
  if (!existing) {
    res.status(404).json({ error: 'Contribution not found.' });
    return;
  }
  const event = getEvent(existing.eventId);
  if (!event || !canManageEvent(event, req.userId)) {
    res.status(403).json({ error: 'You can only void contributions in events you organise.' });
    return;
  }
  const { reason } = (req.body ?? {}) as { reason?: unknown };
  const contribution = voidContribution(
    req.params.id,
    req.userId as string,
    typeof reason === 'string' ? reason : undefined,
  );
  if (!contribution) {
    res.status(404).json({ error: 'Contribution not found.' });
    return;
  }
  res.json(contribution);
});

export default router;
