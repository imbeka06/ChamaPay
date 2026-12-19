import { Router } from 'express';

import { authenticate, type AuthedRequest } from '../middleware/auth';
import {
  changePassword,
  createUser,
  findUserByPhone,
  getUser,
  signToken,
  toPublicUser,
  updateUserName,
  verifyPassword,
} from '../services/auth.service';
import { isValidPassword, normalizeKenyanPhone } from '../validation';

const router = Router();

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

  const user = findUserByPhone(normalized);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid phone or password.' });
    return;
  }

  res.json({ token: signToken(user), user: toPublicUser(user) });
});

// POST /api/auth/register  { name, phone, password, role? } -> { token, user }
// role is 'member' by default; 'admin' creates an organiser account.
router.post('/register', (req, res) => {
  const { name, phone, password, role } = (req.body ?? {}) as {
    name?: unknown;
    phone?: unknown;
    password?: unknown;
    role?: unknown;
  };

  if (typeof name !== 'string' || !name.trim()) {
    res.status(400).json({ error: 'name is required.' });
    return;
  }
  const normalized = normalizeKenyanPhone(typeof phone === 'string' ? phone : '');
  if (!normalized) {
    res.status(400).json({ error: 'Enter a valid Kenyan phone number.' });
    return;
  }
  if (typeof password !== 'string' || !isValidPassword(password)) {
    res.status(400).json({ error: 'Password must be at least 8 characters.' });
    return;
  }
  if (role !== undefined && role !== 'admin' && role !== 'member') {
    res.status(400).json({ error: 'role must be admin or member.' });
    return;
  }
  if (findUserByPhone(normalized)) {
    res.status(409).json({ error: 'An account with this phone already exists. Sign in instead.' });
    return;
  }

  const user = createUser({
    name,
    phone: normalized,
    password,
    role: role === 'admin' ? 'admin' : 'member',
  });
  res.status(201).json({ token: signToken(user), user: toPublicUser(user) });
});

// PATCH /api/auth/me  { name } -> PublicUser
router.patch('/me', authenticate, (req: AuthedRequest, res) => {
  const { name } = (req.body ?? {}) as { name?: unknown };
  if (typeof name !== 'string' || !name.trim()) {
    res.status(400).json({ error: 'name is required.' });
    return;
  }
  const user = updateUserName(req.userId as string, name);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  res.json(toPublicUser(user));
});

// PATCH /api/auth/password  { currentPassword, newPassword } -> { ok: true }
router.patch('/password', authenticate, (req: AuthedRequest, res) => {
  const { currentPassword, newPassword } = (req.body ?? {}) as {
    currentPassword?: unknown;
    newPassword?: unknown;
  };
  if (typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
    res.status(400).json({ error: 'currentPassword and newPassword are required.' });
    return;
  }
  if (!isValidPassword(newPassword)) {
    res.status(400).json({ error: 'New password must be at least 8 characters.' });
    return;
  }

  const user = getUser(req.userId as string);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  if (!verifyPassword(currentPassword, user.passwordHash)) {
    res.status(401).json({ error: 'Current password is incorrect.' });
    return;
  }

  changePassword(user.id, newPassword);
  res.json({ ok: true });
});

export default router;
