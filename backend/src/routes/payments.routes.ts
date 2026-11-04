import { Router } from 'express';

import { authenticate } from '../middleware/auth';
import { getContribution } from '../services/events.service';
import {
  handleStkCallback,
  initiatePayment,
  MpesaNotConfiguredError,
  verifyPayment,
} from '../services/payments.service';

const router = Router();

// POST /api/payments/mpesa/initiate  { contributionId } -> { status, checkoutRequestId }
router.post('/mpesa/initiate', authenticate, async (req, res) => {
  const { contributionId } = (req.body ?? {}) as { contributionId?: unknown };
  if (typeof contributionId !== 'string') {
    res.status(400).json({ error: 'contributionId is required.' });
    return;
  }
  const contribution = getContribution(contributionId);
  if (!contribution) {
    res.status(404).json({ error: 'Contribution not found.' });
    return;
  }
  try {
    const result = await initiatePayment(contribution);
    res.json({ status: 'initiated', ...result });
  } catch (e) {
    if (e instanceof MpesaNotConfiguredError) {
      res.status(503).json({ error: e.message });
      return;
    }
    res.status(502).json({ error: 'M-Pesa initiation failed.' });
  }
});

// POST /api/payments/mpesa/webhook  (unauthenticated — Daraja server-to-server)
router.post('/mpesa/webhook', (req, res) => {
  const outcome = handleStkCallback(req.body);
  res.status(200).json({ ResultCode: 0, ResultDesc: 'Accepted', outcome });
});

// POST /api/payments/mpesa/query  { checkoutRequestId } -> { status }
router.post('/mpesa/query', authenticate, async (req, res) => {
  const { checkoutRequestId } = (req.body ?? {}) as { checkoutRequestId?: unknown };
  if (typeof checkoutRequestId !== 'string') {
    res.status(400).json({ error: 'checkoutRequestId is required.' });
    return;
  }
  try {
    const result = await verifyPayment(checkoutRequestId);
    res.json(result);
  } catch (e) {
    if (e instanceof MpesaNotConfiguredError) {
      res.status(503).json({ error: e.message });
      return;
    }
    res.status(502).json({ error: 'M-Pesa query failed.' });
  }
});

export default router;
