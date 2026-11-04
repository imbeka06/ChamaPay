import cors from 'cors';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';

import authRoutes from './routes/auth.routes';
import contributionsRoutes from './routes/contributions.routes';
import eventsRoutes from './routes/events.routes';
import paymentsRoutes from './routes/payments.routes';

export function createApp(): express.Express {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/events', eventsRoutes);
  app.use('/api/contributions', contributionsRoutes);
  app.use('/api/payments', paymentsRoutes);

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found.' });
  });

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error(err);
    res.status(500).json({ error: 'Internal server error.' });
  });

  return app;
}
