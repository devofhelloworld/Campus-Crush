import { Router, type RequestHandler } from 'express';
import type { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { CRUSH_CHANGES_PER_DAY, MAX_CRUSHES } from '@campus-crush/shared';
import { canonicalPair } from '../lib/chat';
import type { EmailService } from '../lib/email';
import { asyncHandler, HttpError } from '../middleware/error';

const addCrushSchema = z.object({
  toUserId: z.string().trim().min(1).max(100),
});

const DAY_MS = 24 * 60 * 60 * 1000;

export function createCrushesRouter(
  db: PrismaClient,
  emailService: EmailService,
  requireAuth: RequestHandler,
  enableRateLimits: boolean = true
) {
  const router = Router();
  const changesByUser = new Map<string, number[]>();

  // CRU-4: Limit crush list edits per 24h so users can't probe who chose them.
  function assertChangeBudget(userId: string, record: boolean = true): number {
    const now = Date.now();
    const recent = (changesByUser.get(userId) ?? []).filter((t) => now - t < DAY_MS);
    if (enableRateLimits && recent.length >= CRUSH_CHANGES_PER_DAY) {
      throw new HttpError(
        429,
        'CRUSH_RATE_LIMITED',
        `You can only make ${CRUSH_CHANGES_PER_DAY} crush list changes every 24 hours.`
      );
    }
    if (record) {
      recent.push(now);
      changesByUser.set(userId, recent);
    }
    return Math.max(0, CRUSH_CHANGES_PER_DAY - recent.length);
  }

  // CRU-1 & CRU-2: Returns ONLY the caller's own crushes and confirmed mutual matches.
  router.get(
    '/crushes',
    requireAuth,
    asyncHandler(async (req, res) => {
      const me = req.authUser!.id;
      const now = Date.now();
      const recentCount = (changesByUser.get(me) ?? []).filter((t) => now - t < DAY_MS).length;

      const [crushes, matches] = await Promise.all([
        db.crush.findMany({
          where: { fromId: me },
          include: {
            to: { select: { id: true, profile: { select: { name: true } }, campus: { select: { name: true } } } },
          },
          orderBy: { createdAt: 'desc' },
        }),
        db.match.findMany({
          where: { OR: [{ userAId: me }, { userBId: me }] },
          include: {
            userA: { select: { id: true, profile: { select: { name: true } }, campus: { select: { name: true } } } },
            userB: { select: { id: true, profile: { select: { name: true } }, campus: { select: { name: true } } } },
          },
          orderBy: { createdAt: 'desc' },
        }),
      ]);

      res.json({
        maxCrushes: MAX_CRUSHES,
        changesRemainingToday: Math.max(0, CRUSH_CHANGES_PER_DAY - recentCount),
        crushes: crushes.map((c) => ({
          userId: c.toId,
          name: c.to.profile?.name ?? 'Student',
          campusName: c.to.campus.name,
          createdAt: c.createdAt.toISOString(),
        })),
        matches: matches.map((m) => {
          const other = m.userAId === me ? m.userB : m.userA;
          return {
            id: m.id,
            userId: other.id,
            name: other.profile?.name ?? 'Student',
            campusName: other.campus.name,
            createdAt: m.createdAt.toISOString(),
          };
        }),
      });
    })
  );

  // CRU-1, CRU-2, CRU-3, CRU-4: Add crush; create exactly ONE match under concurrency.
  router.post(
    '/crushes',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { toUserId } = addCrushSchema.parse(req.body);
      const me = req.authUser!;

      if (toUserId === me.id) {
        throw new HttpError(400, 'INVALID_TARGET', 'You cannot add yourself as a crush.');
      }

      const [target, block, currentCount, alreadyAdded] = await Promise.all([
        db.user.findUnique({
          where: { id: toUserId },
          select: { id: true, email: true, campusId: true, status: true, emailNotificationsEnabled: true },
        }),
        db.block.findFirst({
          where: {
            OR: [
              { blockerId: me.id, blockedId: toUserId },
              { blockerId: toUserId, blockedId: me.id },
            ],
          },
          select: { id: true },
        }),
        db.crush.count({ where: { fromId: me.id } }),
        db.crush.findUnique({ where: { fromId_toId: { fromId: me.id, toId: toUserId } } }),
      ]);

      if (!target || block || target.status === 'SUSPENDED' || target.campusId !== me.campusId) {
        throw new HttpError(404, 'NOT_FOUND', 'Student not found.');
      }
      if (alreadyAdded) {
        throw new HttpError(409, 'ALREADY_ADDED', 'Already in your crush list.');
      }
      if (currentCount >= MAX_CRUSHES) {
        throw new HttpError(400, 'CRUSH_LIMIT', `You can keep up to ${MAX_CRUSHES} crushes at a time.`);
      }

      assertChangeBudget(me.id, true);

      const [userAId, userBId] = canonicalPair(me.id, toUserId);

      // Transaction + canonical unique pair ensures simultaneous A->B and B->A create exactly ONE match (CRU-3).
      let matched = false;
      try {
        matched = await db.$transaction(async (tx) => {
          await tx.crush.create({ data: { fromId: me.id, toId: toUserId } });

          const reciprocal = await tx.crush.findUnique({
            where: { fromId_toId: { fromId: toUserId, toId: me.id } },
            select: { id: true },
          });
          if (!reciprocal) return false;

          const existingMatch = await tx.match.findUnique({
            where: { userAId_userBId: { userAId, userBId } },
            select: { id: true },
          });
          if (existingMatch) return false;

          const createdMatch = await tx.match.create({ data: { userAId, userBId } });
          await tx.notification.create({
            data: { userId: me.id, type: 'MUTUAL_CRUSH', payload: { matchId: createdMatch.id, otherUserId: toUserId } },
          });
          await tx.notification.create({
            data: { userId: toUserId, type: 'MUTUAL_CRUSH', payload: { matchId: createdMatch.id, otherUserId: me.id } },
          });
          return true;
        });
      } catch (err: unknown) {
        // Unique race on match pair means the concurrent request already created the single match.
        if (typeof err === 'object' && err !== null && 'code' in err && (err as { code?: string }).code === 'P2002') {
          matched = false;
        } else {
          throw err;
        }
      }

      // NOT-2: Respect email notification opt-out for non-security mutual crush emails.
      if (matched) {
        const meRow = await db.user.findUnique({
          where: { id: me.id },
          select: { email: true, emailNotificationsEnabled: true },
        });
        const recipients = [
          meRow?.emailNotificationsEnabled ? meRow.email : null,
          target.emailNotificationsEnabled ? target.email : null,
        ].filter((e): e is string => Boolean(e));

        await Promise.all(
          recipients.map((email) =>
            emailService
              .sendSecurityNotice(
                email,
                'You have a mutual crush on Campus Crush!',
                'Open Campus Crush to see your mutual match.'
              )
              .catch(() => {})
          )
        );
      }

      res.status(201).json({
        matched,
        message: matched
          ? "It's a mutual crush! Both of you have been notified."
          : 'Added privately to your crush list.',
      });
    })
  );

  // CRU-1 & CRU-4: Remove a crush (also counts against 24h edit limit to deter probing).
  router.delete(
    '/crushes/:toUserId',
    requireAuth,
    asyncHandler(async (req, res) => {
      const me = req.authUser!.id;
      const existing = await db.crush.findUnique({
        where: { fromId_toId: { fromId: me, toId: req.params.toUserId } },
      });
      if (!existing) {
        throw new HttpError(404, 'NOT_FOUND', 'Crush not found in your list.');
      }

      assertChangeBudget(me, true);
      await db.crush.delete({ where: { id: existing.id } });
      res.json({ message: 'Removed from your crush list.' });
    })
  );

  return router;
}
