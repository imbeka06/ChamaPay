import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  hashPassword,
  signToken,
  toPublicUser,
  verifyPassword,
  verifyToken,
} from './auth.service';
import type { User } from '../types';

const user: User = {
  id: 'usr_test',
  name: 'Test Member',
  phone: '254700000001',
  role: 'member',
  passwordHash: 'unused',
};

describe('password hashing', () => {
  it('stores a salted salt:hash pair', () => {
    const stored = hashPassword('secret123');
    assert.match(stored, /^[0-9a-f]{32}:[0-9a-f]{128}$/);
  });

  it('verifies the correct password', () => {
    const stored = hashPassword('secret123');
    assert.equal(verifyPassword('secret123', stored), true);
  });

  it('rejects the wrong password', () => {
    const stored = hashPassword('secret123');
    assert.equal(verifyPassword('secret124', stored), false);
  });

  it('rejects malformed stored hashes', () => {
    assert.equal(verifyPassword('secret123', 'not-a-hash'), false);
  });
});

describe('public user shape', () => {
  it('never exposes the password hash', () => {
    const publicUser = toPublicUser({ ...user, passwordHash: 'salt:hash' });
    assert.equal('passwordHash' in publicUser, false);
    assert.equal(publicUser.id, 'usr_test');
  });
});

describe('tokens', () => {
  it('round-trips the subject and role', () => {
    const token = signToken({ ...user, role: 'admin' });
    assert.deepEqual(verifyToken(token), { sub: 'usr_test', role: 'admin' });
  });

  it('rejects a tampered token', () => {
    const token = signToken(user);
    assert.equal(verifyToken(`${token}tampered`), null);
  });

  it('rejects garbage', () => {
    assert.equal(verifyToken('nope'), null);
  });
});
