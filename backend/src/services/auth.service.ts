import crypto from 'node:crypto';

import jwt from 'jsonwebtoken';

import { config } from '../config';
import { getDb, persist } from '../db/store';
import type { Role, PublicUser, User } from '../types';

/** Hash a password with a random salt using scrypt (no external dependency). */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

/** Constant-time verify of a password against a stored `salt:hash`. */
export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const candidate = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
}

export interface TokenPayload {
  sub: string;
  role: string;
}

export function signToken(user: User): string {
  return jwt.sign({ sub: user.id, role: user.role }, config.jwtSecret, { expiresIn: '7d' });
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    if (typeof payload === 'string' || !payload || typeof payload !== 'object') return null;
    const { sub, role } = payload as { sub?: unknown; role?: unknown };
    if (typeof sub !== 'string' || typeof role !== 'string') return null;
    return { sub, role };
  } catch {
    return null;
  }
}

export function toPublicUser(user: User): PublicUser {
  const { passwordHash: _passwordHash, ...rest } = user;
  return rest;
}

// --- Users ---

export function getUser(id: string): User | null {
  return getDb().users.find((u) => u.id === id) ?? null;
}

export function findUserByPhone(phone: string): User | null {
  return getDb().users.find((u) => u.phone === phone) ?? null;
}

export interface CreateUserInput {
  name: string;
  phone: string;
  password: string;
  role?: Role;
}

export function createUser(input: CreateUserInput): User {
  const db = getDb();
  const user: User = {
    id: `usr_${crypto.randomUUID()}`,
    name: input.name.trim(),
    phone: input.phone,
    role: input.role ?? 'member',
    passwordHash: hashPassword(input.password),
  };
  db.users.push(user);
  persist();
  return user;
}

export function updateUserName(id: string, name: string): User | null {
  const user = getUser(id);
  if (!user) return null;
  user.name = name.trim();
  persist();
  return user;
}

export function changePassword(id: string, newPassword: string): User | null {
  const user = getUser(id);
  if (!user) return null;
  user.passwordHash = hashPassword(newPassword);
  persist();
  return user;
}
