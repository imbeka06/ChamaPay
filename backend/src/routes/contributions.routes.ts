import { Router } from 'express';

import { authenticate, requireRole, type AuthedRequest } from '../middleware/auth';
import {
  getContribution,
  getEvent,
  isEventMember,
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

  if (req.userRole !== 'admin') {
    const event = getEvent(contribution.eventId);
    if (event && !isEventMember(event.id, req.userId as string)) {
      res.status(403).json({ error: 'You have not joined this event.' });
      return;
    }
  }

  res.json(publicContribution(contribution, req.userRole ?? 'member'));
});

// POST /api/contributions/:id/void  (admin)  { reason? }
// Reverses a contribution without deleting the audit trail.
router.post('/:id/void', requireRole('admin'), (req: AuthedRequest, res) => {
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
