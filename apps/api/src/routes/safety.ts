import { Router, type RequestHandler } from 'express';
import type { PrismaClient } from '@prisma/client';
import { URGENT_REPORT_SLA_HOURS, UrgentReportCategories } from '@campus-crush/shared';
import { blockUserSchema, createReportSchema } from '../lib/validation';
import { asyncHandler, HttpError } from '../middleware/error';

export function createSafetyRouter(db: PrismaClient, requireAuth: RequestHandler) {
  const router = Router();

  router.get(
    '/safety/blocks',
    requireAuth,
    asyncHandler(async (req, res) => {
      const blocks = await db.block.findMany({
        where: { blockerId: req.authUser!.id },
        include: {
          blocked: {
            select: {
              id: true,
              profile: { select: { name: true } },
              campus: { select: { name: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      res.json({
        blocks: blocks.map((b) => ({
          id: b.id,
          userId: b.blockedId,
          name: b.blocked.profile?.name ?? 'Deleted user',
          campusName: b.blocked.campus.name,
          createdAt: b.createdAt.toISOString(),
        })),
      });
    })
  );

  // SAF-2: Block a user (idempotent).
  router.post(
    '/safety/blocks',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { userId: targetId } = blockUserSchema.parse(req.body);
      const blockerId = req.authUser!.id;

      if (targetId === blockerId) {
        throw new HttpError(400, 'INVALID_TARGET', 'You cannot block yourself.');
      }

      const target = await db.user.findUnique({ where: { id: targetId }, select: { id: true } });
      if (!target) {
        throw new HttpError(404, 'NOT_FOUND', 'User not found.');
      }

      // SAF-2 & SHR-5: Blocking also tears down any friendship/pending request and sharing rules.
      await db.$transaction([
        db.block.upsert({
          where: { blockerId_blockedId: { blockerId, blockedId: targetId } },
          update: {},
          create: { blockerId, blockedId: targetId },
        }),
        db.friendship.deleteMany({
          where: {
            OR: [
              { requesterId: blockerId, receiverId: targetId },
              { requesterId: targetId, receiverId: blockerId },
            ],
          },
        }),
        db.sharingRule.deleteMany({
          where: {
            OR: [
              { ownerId: blockerId, friendId: targetId },
              { ownerId: targetId, friendId: blockerId },
            ],
          },
        }),
        db.crush.deleteMany({
          where: {
            OR: [
              { fromId: blockerId, toId: targetId },
              { fromId: targetId, toId: blockerId },
            ],
          },
        }),
        db.match.deleteMany({
          where: {
            OR: [
              { userAId: blockerId, userBId: targetId },
              { userAId: targetId, userBId: blockerId },
            ],
          },
        }),
      ]);

      res.status(201).json({ message: 'User blocked.' });
    })
  );

  router.delete(
    '/safety/blocks/:userId',
    requireAuth,
    asyncHandler(async (req, res) => {
      await db.block.deleteMany({
        where: { blockerId: req.authUser!.id, blockedId: req.params.userId },
      });
      res.json({ message: 'User unblocked.' });
    })
  );

  // SAF-1 & SAF-6: Report a profile or message; flag urgent categories with SLA deadline.
  router.post(
    '/safety/reports',
    requireAuth,
    asyncHandler(async (req, res) => {
      const input = createReportSchema.parse(req.body);
      const reporterId = req.authUser!.id;

      if (input.targetType === 'PROFILE' && input.targetId === reporterId) {
        throw new HttpError(400, 'INVALID_TARGET', 'You cannot report yourself.');
      }

      const isUrgent = UrgentReportCategories.includes(input.category);
      const urgentDeadlineAt = isUrgent
        ? new Date(Date.now() + URGENT_REPORT_SLA_HOURS * 60 * 60 * 1000)
        : null;

      const report = await db.report.create({
        data: {
          reporterId,
          targetType: input.targetType,
          targetId: input.targetId,
          category: input.category,
          description: input.description || null,
          isUrgent,
          urgentDeadlineAt,
        },
        select: {
          id: true,
          status: true,
          isUrgent: true,
          urgentDeadlineAt: true,
          createdAt: true,
        },
      });

      res.status(201).json({
        report: {
          ...report,
          urgentDeadlineAt: report.urgentDeadlineAt?.toISOString() ?? null,
          createdAt: report.createdAt.toISOString(),
        },
        message: isUrgent
          ? 'Urgent report received and prioritized for immediate review.'
          : 'Report submitted for moderation review.',
      });
    })
  );

  return router;
}
