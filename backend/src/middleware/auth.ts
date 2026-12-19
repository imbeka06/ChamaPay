import type { NextFunction, Request, Response } from 'express';

import { getUser, verifyToken } from '../services/auth.service';

export interface AuthedRequest extends Request {
  userId?: string;
}

export function authenticate(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing or invalid authorization header.' });
    return;
  }
  const payload = verifyToken(header.slice(7));
  // A valid token for a user that no longer exists must not open any door.
  if (!payload || !getUser(payload.sub)) {
    res.status(401).json({ error: 'Invalid or expired token.' });
    return;
  }
  req.userId = payload.sub;
  next();
}
