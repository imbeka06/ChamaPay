import type { NextFunction, Request, Response } from 'express';

import { verifyToken } from '../services/auth.service';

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
  if (!payload) {
    res.status(401).json({ error: 'Invalid or expired token.' });
    return;
  }
  req.userId = payload.sub;
  next();
}
