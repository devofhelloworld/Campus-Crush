import { Router, type RequestHandler } from 'express';
import type { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import {
  ANON_CHAT_RETENTION_DAYS,
  AnonPreferences,
  MESSAGE_MAX_LENGTH,
  ReportCategories,
  URGENT_REPORT_SLA_HOURS,
  UrgentReportCategories,
  type AnonMessageDTO,
  type GenderOption,
  type RevealedIdentityDTO,
} from '@campus-crush/shared';
import { filterAnonymousText } from '../lib/anon-filter';
import { AnonMatchQueue } from '../lib/anon-match';
import { asyncHandler, HttpError } from '../middleware/error';
import type { ChatHub } from '../ws';

const joinSchema = z.object({
  preference: z.enum(AnonPreferences),
});

const messageSchema = z.object({
  body: z.string().trim().min(1).max(MESSAGE_MAX_LENGTH),
});

const reportAnonSchema = z.object({
  category: z.enum(ReportCategories),
  description: z.string().trim().max(1500).optional(),
  messageId: z.string().trim().min(1).max(100).optional(),
  alsoBlock: z.boolean().optional(),
});

function toAnonMessage(
  m: { id: string; sessionId: string; senderId: string; body: string; sentAt: Date },
  viewerId: string
): AnonMessageDTO {
  return {
    id: m.id,
    sessionId: m.sessionId,
    from: m.senderId === viewerId ? 'ME' : 'PARTNER',
    body: m.body,
    sentAt: m.sentAt.toISOString(),
  };
}

function makeWindowLimiter(max: number, windowMs: number, enabled: boolean) {
  const hits = new Map<string, number[]>();
  return (userId: string) => {
    if (!enabled) return false;
    const now = Date.now();
    const recent = (hits.get(userId) ?? []).filter((t) => now - t < windowMs);
    if (recent.length >= max) {
      hits.set(userId, recent);
      return true;
    }
    recent.push(now);
    hits.set(userId, recent);
    return false;
  };
}

function retentionExpiry(): Date {
  return new Date(Date.now() + ANON_CHAT_RETENTION_DAYS * 24 * 60 * 60 * 1000);
}

async function getBlockedSet(db: PrismaClient, userId: string): Promise<Set<string>> {
  const blocks = await db.block.findMany({
    where: { OR: [{ blockerId: userId }, { blockedId: userId }] },
    select: { blockerId: true, blockedId: true },
  });
  const set = new Set<string>();
  for (const b of blocks) {
    if (b.blockerId !== userId) set.add(b.blockerId);
    if (b.blockedId !== userId) set.add(b.blockedId);
  }
  return set;
}

async function getActiveSession(db: PrismaClient, userId: string) {
  return db.chatSession.findFirst({
    where: {
      type: 'ANONYMOUS',
      endedAt: null,
      OR: [{ userAId: userId }, { userBId: userId }],
    },
    include: {
      messages: { orderBy: [{ sentAt: 'asc' }, { id: 'asc' }], take: 100 },
    },
  });
}

async function loadIdentity(db: PrismaClient, userId: string): Promise<RevealedIdentityDTO> {
  const u = await db.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      id: true,
      profile: { select: { name: true } },
      campus: { select: { name: true } },
    },
  });
  return { userId: u.id, name: u.profile?.name ?? 'Student', campusName: u.campus.name };
}

export function createAnonymousRouter(
  db: PrismaClient,
  requireAuth: RequestHandler,
  chatHub?: ChatHub,
  enableRateLimits: boolean = true
) {
  const router = Router();
  const queue = new AnonMatchQueue();
  const matchLimited = makeWindowLimiter(10, 60_000, enableRateLimits);
  const msgLimited = makeWindowLimiter(20, 10_000, enableRateLimits);

  // ANO-1..3, ANO-7: Return current state without leaking partner identity unless mutually revealed.
  router.get(
    '/anonymous/status',
    requireAuth,
    asyncHandler(async (req, res) => {
      const me = req.authUser!.id;
      const active = await getActiveSession(db, me);

      if (active) {
        queue.remove(me);
        const isA = active.userAId === me;
        const partnerId = isA ? active.userBId : active.userAId;
        const bothRevealed = active.aRevealed && active.bRevealed;

        res.json({
          status: 'MATCHED',
          sessionId: active.id,
          myRevealed: isA ? active.aRevealed : active.bRevealed,
          partnerRevealed: isA ? active.bRevealed : active.aRevealed,
          partnerIdentity: bothRevealed ? await loadIdentity(db, partnerId) : null,
          messages: active.messages.map((m) => toAnonMessage(m, me)),
        });
        return;
      }

      const waiting = queue.get(me);
      if (waiting) {
        res.json({ status: 'WAITING', preference: waiting.preference });
        return;
      }

      res.json({ status: 'IDLE' });
    })
  );

  // ANO-1, ANO-2, ANO-6, ANO-8: Opt-in queue join & mutual-preference matching (skips blocked users).
  router.post(
    '/anonymous/join',
    requireAuth,
    asyncHandler(async (req, res) => {
      const me = req.authUser!;
      if (matchLimited(me.id)) {
        throw new HttpError(429, 'RATE_LIMITED', 'Too many match requests. Please wait a minute.');
      }
      const { preference } = joinSchema.parse(req.body);

      const existing = await getActiveSession(db, me.id);
      if (existing) {
        res.json({ status: 'MATCHED', sessionId: existing.id });
        return;
      }

      const [profile, blockedIds] = await Promise.all([
        db.profile.findUnique({ where: { userId: me.id }, select: { gender: true } }),
        getBlockedSet(db, me.id),
      ]);

      const entry = {
        userId: me.id,
        campusId: me.campusId,
        gender: (profile?.gender ?? null) as GenderOption | null,
        preference,
        joinedAt: Date.now(),
      };

      const match = queue.findMatch(entry, blockedIds);
      if (match) {
        const session = await db.chatSession.create({
          data: {
            type: 'ANONYMOUS',
            userAId: match.userId,
            userBId: me.id,
          },
        });
        chatHub?.sendToUsers([match.userId, me.id], { type: 'anon_matched', sessionId: session.id });
        res.status(201).json({ status: 'MATCHED', sessionId: session.id });
        return;
      }

      queue.enqueue(entry);
      res.status(202).json({ status: 'WAITING', preference });
    })
  );

  router.delete(
    '/anonymous/queue',
    requireAuth,
    asyncHandler(async (req, res) => {
      queue.remove(req.authUser!.id);
      res.json({ status: 'IDLE' });
    })
  );

  // Helper to verify participant & active anonymous session.
  async function requireActiveParticipant(sessionId: string, userId: string) {
    const session = await db.chatSession.findUnique({ where: { id: sessionId } });
    if (!session || session.type !== 'ANONYMOUS' || session.endedAt) {
      throw new HttpError(404, 'SESSION_ENDED', 'This anonymous chat has ended.');
    }
    if (session.userAId !== userId && session.userBId !== userId) {
      throw new HttpError(403, 'FORBIDDEN', 'Not a participant in this chat.');
    }
    const isA = session.userAId === userId;
    const partnerId = isA ? session.userBId : session.userAId;
    return { session, isA, partnerId };
  }

  // ANO-3, ANO-5, ANO-8: Filter text for phone numbers & abusive words, persist, push without identity.
  router.post(
    '/anonymous/sessions/:id/messages',
    requireAuth,
    asyncHandler(async (req, res) => {
      const me = req.authUser!.id;
      if (msgLimited(me)) {
        throw new HttpError(429, 'RATE_LIMITED', 'Sending too fast. Please slow down.');
      }

      const { body } = messageSchema.parse(req.body);
      const { session, partnerId } = await requireActiveParticipant(req.params.id, me);

      const { text, filtered } = filterAnonymousText(body);
      const created = await db.message.create({
        data: { sessionId: session.id, senderId: me, body: text },
      });

      chatHub?.sendToUsers([me], { type: 'anon_message', message: toAnonMessage(created, me) });
      chatHub?.sendToUsers([partnerId], {
        type: 'anon_message',
        message: toAnonMessage(created, partnerId),
      });

      res.status(201).json({ message: toAnonMessage(created, me), filtered });
    })
  );

  // ANO-6 & ANO-9: Leave session and schedule log deletion after retention period.
  router.post(
    '/anonymous/sessions/:id/leave',
    requireAuth,
    asyncHandler(async (req, res) => {
      const me = req.authUser!.id;
      const { session, partnerId } = await requireActiveParticipant(req.params.id, me);

      await db.chatSession.update({
        where: { id: session.id },
        data: { endedAt: new Date(), expiresAt: session.underHold ? null : retentionExpiry() },
      });
      chatHub?.sendToUsers([partnerId], { type: 'anon_partner_left', sessionId: session.id });
      res.json({ status: 'IDLE' });
    })
  );

  // ANO-7: Reveal identities only when BOTH users opt in.
  router.post(
    '/anonymous/sessions/:id/reveal',
    requireAuth,
    asyncHandler(async (req, res) => {
      const me = req.authUser!.id;
      const { session, isA, partnerId } = await requireActiveParticipant(req.params.id, me);

      const updated = await db.chatSession.update({
        where: { id: session.id },
        data: isA ? { aRevealed: true } : { bRevealed: true },
      });

      const both = updated.aRevealed && updated.bRevealed;
      let myIdentity: RevealedIdentityDTO | undefined;
      let partnerIdentity: RevealedIdentityDTO | undefined;

      if (both) {
        [myIdentity, partnerIdentity] = await Promise.all([
          loadIdentity(db, me),
          loadIdentity(db, partnerId),
        ]);
      }

      chatHub?.sendToUsers([me], {
        type: 'anon_reveal_update',
        sessionId: session.id,
        myRevealed: true,
        partnerRevealed: isA ? updated.bRevealed : updated.aRevealed,
        ...(both && partnerIdentity ? { partnerIdentity } : {}),
      });
      chatHub?.sendToUsers([partnerId], {
        type: 'anon_reveal_update',
        sessionId: session.id,
        myRevealed: isA ? updated.bRevealed : updated.aRevealed,
        partnerRevealed: true,
        ...(both && myIdentity ? { partnerIdentity: myIdentity } : {}),
      });

      res.json({
        myRevealed: true,
        partnerRevealed: isA ? updated.bRevealed : updated.aRevealed,
        partnerIdentity: both ? partnerIdentity : null,
      });
    })
  );

  // ANO-6: One-tap block without exposing partner's userId; ends session & prevents rematch.
  router.post(
    '/anonymous/sessions/:id/block',
    requireAuth,
    asyncHandler(async (req, res) => {
      const me = req.authUser!.id;
      const { session, partnerId } = await requireActiveParticipant(req.params.id, me);

      await db.$transaction([
        db.block.upsert({
          where: { blockerId_blockedId: { blockerId: me, blockedId: partnerId } },
          update: {},
          create: { blockerId: me, blockedId: partnerId },
        }),
        db.friendship.deleteMany({
          where: {
            OR: [
              { requesterId: me, receiverId: partnerId },
              { requesterId: partnerId, receiverId: me },
            ],
          },
        }),
        db.sharingRule.deleteMany({
          where: {
            OR: [
              { ownerId: me, friendId: partnerId },
              { ownerId: partnerId, friendId: me },
            ],
          },
        }),
        db.chatSession.update({
          where: { id: session.id },
          data: { endedAt: new Date(), expiresAt: session.underHold ? null : retentionExpiry() },
        }),
      ]);

      chatHub?.sendToUsers([partnerId], { type: 'anon_partner_left', sessionId: session.id });
      res.json({ status: 'IDLE', message: 'User blocked. You will never be rematched.' });
    })
  );

  // ANO-4, ANO-6, ANO-9: Report partner/message, place chat log under legal/moderation hold, end session.
  router.post(
    '/anonymous/sessions/:id/report',
    requireAuth,
    asyncHandler(async (req, res) => {
      const me = req.authUser!.id;
      const input = reportAnonSchema.parse(req.body);
      const { session, partnerId } = await requireActiveParticipant(req.params.id, me);

      const isUrgent = UrgentReportCategories.includes(input.category);
      const urgentDeadlineAt = isUrgent
        ? new Date(Date.now() + URGENT_REPORT_SLA_HOURS * 60 * 60 * 1000)
        : null;

      await db.$transaction(async (tx) => {
        await tx.report.create({
          data: {
            reporterId: me,
            targetType: input.messageId ? 'MESSAGE' : 'PROFILE',
            targetId: input.messageId ?? partnerId,
            category: input.category,
            description: `[anon_session:${session.id}] ${input.description || ''}`.trim(),
            isUrgent,
            urgentDeadlineAt,
          },
        });
        await tx.chatSession.update({
          where: { id: session.id },
          data: { underHold: true, endedAt: new Date(), expiresAt: null },
        });
        if (input.alsoBlock) {
          await tx.block.upsert({
            where: { blockerId_blockedId: { blockerId: me, blockedId: partnerId } },
            update: {},
            create: { blockerId: me, blockedId: partnerId },
          });
        }
      });

      chatHub?.sendToUsers([partnerId], { type: 'anon_partner_left', sessionId: session.id });
      res.status(201).json({
        status: 'IDLE',
        message: isUrgent
          ? 'Urgent report submitted and chat log preserved for review.'
          : 'Report submitted and chat log preserved for moderation.',
      });
    })
  );

  return router;
}
