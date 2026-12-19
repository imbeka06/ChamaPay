import { Router } from 'express';
import type { Response } from 'express';

import { isPaystackConfigured } from '../config';
import { authenticate, type AuthedRequest } from '../middleware/auth';
import { canManageEvent, getContribution, getEvent } from '../services/events.service';
import {
  handleWebhookEvent,
  initiatePayment,
  PaymentError,
  PaymentsNotConfiguredError,
  reconcileEvent,
  verifyPayment,
} from '../services/payments.service';
import { handleTransferWebhook } from '../services/payouts.service';
import { PaystackError, verifyWebhookSignature } from '../services/paystack/paystack';

const router = Router();

function isOwnContribution(req: AuthedRequest, contribution: { contributorId?: string; eventId: string }): boolean {
  if (contribution.contributorId && contribution.contributorId === req.userId) return true;
  const event = getEvent(contribution.eventId);
  return Boolean(event) && canManageEvent(event as NonNullable<typeof event>, req.userId);
}

function sendPaymentError(res: Response, e: unknown): void {
  if (e instanceof PaymentsNotConfiguredError) {
    res.status(503).json({ error: e.message });
    return;
  }
  if (e instanceof PaymentError) {
    res.status(e.status).json({ error: e.message });
    return;
  }
  if (e instanceof PaystackError) {
    res.status(502).json({ error: e.message });
    return;
  }
  res.status(502).json({ error: 'The payment provider request failed.' });
}

// GET /api/payments/config -> { provider, configured, currency }
router.get('/config', authenticate, (_req, res) => {
  res.json({ provider: 'paystack', configured: isPaystackConfigured(), currency: 'KES' });
});

// POST /api/payments/mpesa/initiate  { contributionId } -> { status, reference, displayText }
router.post('/mpesa/initiate', authenticate, async (req: AuthedRequest, res) => {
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
  if (!isOwnContribution(req, contribution)) {
    res.status(403).json({ error: 'This contribution belongs to another member.' });
    return;
  }

  try {
    const result = await initiatePayment(contribution);
    res.json(result);
  } catch (e) {
    sendPaymentError(res, e);
  }
});

// POST /api/payments/mpesa/webhook  (Paystack server-to-server, signature verified)
router.post('/mpesa/webhook', (req, res) => {
  if (!isPaystackConfigured()) {
    res.status(503).json({ error: 'Payments are not configured on the server.' });
    return;
  }

  const rawBody = (req as typeof req & { rawBody?: Buffer }).rawBody;
  if (!verifyWebhookSignature(rawBody, req.headers)) {
    res.status(401).json({ error: 'Invalid Paystack signature.' });
    return;
  }

  const { event, data } = (req.body ?? {}) as {
    event?: unknown;
    data?: Record<string, unknown>;
  };
  if (typeof event !== 'string') {
    res.status(400).json({ error: 'event is required.' });
    return;
  }

  const outcome = event.startsWith('transfer.')
    ? handleTransferWebhook(event, data)
    : handleWebhookEvent(event, data);
  // Always 200 once the signature is valid so Paystack stops retrying.
  res.json({ status: true, outcome });
});

// POST /api/payments/mpesa/verify  { contributionId } -> authoritative status
router.post('/mpesa/verify', authenticate, async (req: AuthedRequest, res) => {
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
  if (!isOwnContribution(req, contribution)) {
    res.status(403).json({ error: 'This contribution belongs to another member.' });
    return;
  }

  try {
    const result = await verifyPayment(contribution);
    res.json(result);
  } catch (e) {
    sendPaymentError(res, e);
  }
});

// POST /api/payments/mpesa/reconcile  (organiser)  { eventId } -> summary
router.post(
  '/mpesa/reconcile',
  authenticate,
  async (req: AuthedRequest, res) => {
    const { eventId } = (req.body ?? {}) as { eventId?: unknown };
    if (typeof eventId !== 'string') {
      res.status(400).json({ error: 'eventId is required.' });
      return;
    }
    const event = getEvent(eventId);
    if (!event) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }
    if (!canManageEvent(event, req.userId)) {
      res.status(403).json({ error: 'You can only check payments for events you organise.' });
      return;
    }

    try {
      const summary = await reconcileEvent(eventId);
      res.json(summary);
    } catch (e) {
      sendPaymentError(res, e);
    }
  },
);

export default router;
