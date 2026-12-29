import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import type { PrismaClient } from '@prisma/client';
import { env } from './config/env';
import { createEmailService, type EmailService } from './lib/email';
import { createAuthMiddleware } from './middleware/auth';
import { csrfOriginCheck } from './middleware/csrf';
import { createApiLimiter } from './middleware/rate-limit';
import { errorHandler } from './middleware/error';
import { createHealthRouter } from './routes/health';
import { createAuthRouter } from './routes/auth';
import { createProfileRouter } from './routes/profile';
import { createUsersRouter } from './routes/users';
import { createFriendsRouter } from './routes/friends';
import { createChatRouter } from './routes/chat';
import { createAnonymousRouter } from './routes/anonymous';
import { createCrushesRouter } from './routes/crushes';
import { createNotificationsRouter } from './routes/notifications';
import { createSafetyRouter } from './routes/safety';
import type { ChatHub } from './ws';
import { createAdminRouter } from './routes/admin';

export interface CreateAppOptions {
  db: PrismaClient;
  emailService?: EmailService;
  chatHub?: ChatHub;
  enableRateLimits?: boolean;
}

export function createApp({
  db,
  emailService = createEmailService(),
  chatHub,
  enableRateLimits = true,
}: CreateAppOptions) {
  const app = express();
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(
    cors({
      origin: env.allowedOrigins,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '192kb' }));
  app.use(cookieParser());
  app.use(csrfOriginCheck);
  app.use('/api', createApiLimiter(enableRateLimits));

  const { requireAuth, requireAdmin } = createAuthMiddleware(db);

  app.use('/api', createHealthRouter(db));
  app.post('/api/auth/ws-ticket', requireAuth, (req, res) => {
    if (!chatHub) {
      res.status(503).json({ error: { code: 'WS_UNAVAILABLE', message: 'Real-time chat is unavailable.' } });
      return;
    }
    res.json({ ticket: chatHub.issueTicket(req.authUser!.id) });
  });
  app.use('/api', createAuthRouter(db, emailService, requireAuth, enableRateLimits));
  app.use('/api', createProfileRouter(db, requireAuth));
  app.use('/api', createUsersRouter(db, requireAuth));
  app.use('/api', createFriendsRouter(db, requireAuth));
  app.use('/api', createChatRouter(db, requireAuth, chatHub));
  app.use('/api', createAnonymousRouter(db, requireAuth, chatHub, enableRateLimits));
  app.use('/api', createCrushesRouter(db, emailService, requireAuth, enableRateLimits));
  app.use('/api', createNotificationsRouter(db, requireAuth));
  app.use('/api', createSafetyRouter(db, requireAuth));
  app.use('/api', createAdminRouter(db, emailService, requireAdmin));

  app.use((_req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Endpoint not found.' } });
  });

  app.use(errorHandler);
  return app;
}
