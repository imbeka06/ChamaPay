import { Router } from 'express';

import { authenticate } from '../middleware/auth';
import { getContribution } from '../services/events.service';

const router = Router();
router.use(authenticate);

// GET /api/contributions/:id
router.get('/:id', (req, res) => {
  const contribution = getContribution(req.params.id);
  if (!contribution) {
    res.status(404).json({ error: 'Contribution not found.' });
    return;
  }
  res.json(contribution);
});

export default router;
