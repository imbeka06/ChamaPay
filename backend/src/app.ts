import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import type { NextFunction, Request, Response } from 'express';

import { config, isPaystackConfigured } from './config';
import { requestLogger } from './middleware/request-log';
import authRoutes from './routes/auth.routes';
import contributionsRoutes from './routes/contributions.routes';
import eventsRoutes from './routes/events.routes';
import paymentsRoutes from './routes/payments.routes';

export interface RawBodyRequest extends Request {
  rawBody?: Buffer;
}

export function createApp(): express.Express {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin: config.corsOrigins.includes('*') ? true : config.corsOrigins,
    }),
  );
  app.use(
    express.json({
      // Paystack signatures are computed over the raw body.
      verify: (req, _res, buf) => {
        (req as RawBodyRequest).rawBody = Buffer.from(buf);
      },
    }),
  );
  app.use(requestLogger);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, payments: isPaystackConfigured() ? 'configured' : 'unconfigured' });
  });

  const authLimiter = rateLimit({
    windowMs: 60_000,
    limit: 30,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many attempts. Wait a minute and try again.' },
  });

  app.use('/api/auth', authLimiter, authRoutes);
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
