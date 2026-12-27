import { Router, type RequestHandler } from 'express';
import type { PrismaClient } from '@prisma/client';
import { asyncHandler } from '../middleware/error';

export function createNotificationsRouter(db: PrismaClient, requireAuth: RequestHandler) {
  const router = Router();

  // NOT-1: Return user's notifications (friend requests, messages, mutual crushes).
  router.get(
    '/notifications',
    requireAuth,
    asyncHandler(async (req, res) => {
      const userId = req.authUser!.id;
      const items = await db.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 50,
      });

      res.json({
        unreadCount: items.filter((n) => !n.readAt).length,
        notifications: items.map((n) => ({
          id: n.id,
          type: n.type,
          payload: (n.payload ?? {}) as Record<string, unknown>,
          readAt: n.readAt?.toISOString() ?? null,
          createdAt: n.createdAt.toISOString(),
        })),
      });
    })
  );

  router.post(
    '/notifications/read-all',
    requireAuth,
    asyncHandler(async (req, res) => {
      await db.notification.updateMany({
        where: { userId: req.authUser!.id, readAt: null },
        data: { readAt: new Date() },
      });
      res.json({ message: 'All notifications marked as read.' });
    })
  );

  return router;
}
