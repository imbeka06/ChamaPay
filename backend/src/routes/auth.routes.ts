import { Router } from 'express';

import { getDb } from '../db/store';
import { signToken, verifyPassword } from '../services/auth.service';
import { normalizeKenyanPhone } from '../validation';
import type { PublicUser, User } from '../types';

const router = Router();

function toPublic(user: User): PublicUser {
  const { passwordHash: _passwordHash, ...rest } = user;
  return rest;
}

// POST /api/auth/login  { phone, password } -> { token, user }
router.post('/login', (req, res) => {
  const { phone, password } = (req.body ?? {}) as { phone?: unknown; password?: unknown };
  if (typeof phone !== 'string' || typeof password !== 'string') {
    res.status(400).json({ error: 'phone and password are required.' });
    return;
  }

  const normalized = normalizeKenyanPhone(phone);
  if (!normalized) {
    res.status(400).json({ error: 'Enter a valid Kenyan phone number.' });
    return;
  }

  const user = getDb().users.find((u) => u.phone === normalized);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid phone or password.' });
    return;
  }

  res.json({ token: signToken(user), user: toPublic(user) });
});

export default router;
