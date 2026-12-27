import { Router } from 'express';
import type { PrismaClient } from '@prisma/client';

export function createHealthRouter(db: PrismaClient) {
  const router = Router();

  router.get('/health', async (_req, res) => {
    try {
      await db.$queryRaw`SELECT 1`;
      res.json({ status: 'ok', database: 'connected' });
    } catch {
      res.status(503).json({ status: 'degraded', database: 'disconnected' });
    }
  });

  return router;
}
