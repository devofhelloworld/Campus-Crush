import { Router, type RequestHandler } from 'express';
import type { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import type { ChatHistoryDTO, FriendConversationDTO } from '@campus-crush/shared';
import {
  assertActiveFriendship,
  canonicalPair,
  formatMessage,
  getOrCreateFriendSession,
  sendFriendMessage,
} from '../lib/chat';
import { asyncHandler, HttpError } from '../middleware/error';
import type { ChatHub } from '../ws';
import { claimViewOnce, registerChatDevice, sessionChatDevices, visibleMessageFilter } from '../lib/message-privacy';

const MESSAGE_PAGE_SIZE = 100;

export function createChatRouter(
  db: PrismaClient,
  requireAuth: RequestHandler,
  chatHub?: ChatHub
) {
  const router = Router();

  async function requireConversation(sessionId: string, me: string) {
    const session = await db.chatSession.findUnique({ where: { id: sessionId } });
    if (!session || session.type !== 'FRIEND') {
      throw new HttpError(404, 'NOT_FOUND', 'Conversation not found.');
    }
    if (session.userAId !== me && session.userBId !== me) {
      throw new HttpError(403, 'FORBIDDEN', 'You are not a participant in this conversation.');
    }
    const otherId = session.userAId === me ? session.userBId : session.userAId;
    await assertActiveFriendship(db, me, otherId);
    return otherId;
  }

  router.post('/chat/devices', requireAuth, asyncHandler(async (req, res) => {
    await registerChatDevice(db, req.authUser!.id, null, req.body);
    res.sendStatus(204);
  }));

  router.get('/chat/sessions/:sessionId/devices', requireAuth, asyncHandler(async (req, res) => {
    const me = req.authUser!.id;
    const other = await requireConversation(req.params.sessionId, me);
    res.json(await sessionChatDevices(db, null, me, other));
  }));

  router.post('/chat/sessions/:sessionId/messages/:messageId/view', requireAuth, asyncHandler(async (req, res) => {
    const me = req.authUser!.id;
    const { sessionId, messageId } = req.params;
    await requireConversation(sessionId, me);
    const deviceId = z.string().uuid().parse(req.body?.deviceId);
    const message = await claimViewOnce(db, sessionId, messageId, me, deviceId);
    res.set('Cache-Control', 'no-store').json({ message: formatMessage(message, true) });
    chatHub?.sendToUsers([me, message.senderId], { type: 'message_viewed', sessionId, messageId });
  }));

  // List accepted friends with existing session ID, last message preview, and unread count.
  router.get(
    '/chat/friends',
    requireAuth,
    asyncHandler(async (req, res) => {
      const me = req.authUser!.id;

      const [friendships, sessions, unreadNotifications] = await Promise.all([
        db.friendship.findMany({
          where: {
            OR: [{ requesterId: me }, { receiverId: me }],
            status: 'ACCEPTED',
          },
          include: {
            requester: { select: { id: true, profile: { select: { name: true } }, campus: { select: { name: true } } } },
            receiver: { select: { id: true, profile: { select: { name: true } }, campus: { select: { name: true } } } },
          },
        }),
        db.chatSession.findMany({
          where: {
            type: 'FRIEND',
            OR: [{ userAId: me }, { userBId: me }],
          },
          include: {
            messages: { where: visibleMessageFilter(), orderBy: [{ sentAt: 'desc' }, { id: 'desc' }], take: 1 },
          },
        }),
        db.notification.findMany({
          where: { userId: me, type: 'FRIEND_MESSAGE', readAt: null },
          select: { payload: true },
        }),
      ]);

      const sessionByPair = new Map<string, (typeof sessions)[number]>();
      for (const s of sessions) sessionByPair.set(`${s.userAId}:${s.userBId}`, s);

      const unreadBySession = new Map<string, number>();
      for (const n of unreadNotifications) {
        const sid = (n.payload as { sessionId?: string } | null)?.sessionId;
        if (sid) unreadBySession.set(sid, (unreadBySession.get(sid) ?? 0) + 1);
      }

      const conversations: FriendConversationDTO[] = friendships.map((f) => {
        const other = f.requesterId === me ? f.receiver : f.requester;
        const [a, b] = canonicalPair(me, other.id);
        const session = sessionByPair.get(`${a}:${b}`);
        const last = session?.messages[0] ?? null;

        return {
          friendUserId: other.id,
          name: other.profile?.name ?? 'Student',
          campusName: other.campus.name,
          sessionId: session?.id ?? null,
          lastMessage: last ? formatMessage(last) : null,
          unreadCount: session ? (unreadBySession.get(session.id) ?? 0) : 0,
        };
      });

      conversations.sort((a, b) => {
        const ta = a.lastMessage ? new Date(a.lastMessage.sentAt).getTime() : 0;
        const tb = b.lastMessage ? new Date(b.lastMessage.sentAt).getTime() : 0;
        return tb - ta || a.name.localeCompare(b.name);
      });

      res.json({ conversations });
    })
  );

  // Get or create canonical FRIEND session.
  router.post(
    '/chat/friends/:friendUserId/session',
    requireAuth,
    asyncHandler(async (req, res) => {
      const session = await getOrCreateFriendSession(db, req.authUser!.id, req.params.friendUserId);
      res.json({ sessionId: session.id });
    })
  );

  // Fetch the latest page or a page before a message ID. Reconnects still use ?after=<iso>.
  router.get(
    '/chat/sessions/:sessionId/messages',
    requireAuth,
    asyncHandler(async (req, res) => {
      const me = req.authUser!.id;
      const sessionId = req.params.sessionId;
      await requireConversation(sessionId, me);

      const afterParam = typeof req.query.after === 'string' ? req.query.after : null;
      const afterDate = afterParam && !Number.isNaN(Date.parse(afterParam)) ? new Date(afterParam) : null;
      const beforeId = req.query.before;
      if (beforeId !== undefined && (typeof beforeId !== 'string' || !beforeId || afterParam !== null)) {
        throw new HttpError(400, 'INVALID_CURSOR', 'Invalid message history cursor.');
      }

      if (beforeId) {
        const cursor = await db.message.findFirst({
          where: { id: beforeId, sessionId },
          select: { id: true },
        });
        if (!cursor) {
          throw new HttpError(400, 'INVALID_CURSOR', 'Invalid message history cursor.');
        }
      }

      const direction = afterDate ? 'asc' : 'desc';
      const messages = await db.message.findMany({
        where: {
          sessionId,
          ...visibleMessageFilter(),
          ...(afterDate ? { sentAt: { gte: afterDate } } : {}),
        },
        orderBy: [{ sentAt: direction }, { id: direction }],
        ...(beforeId ? { cursor: { id: beforeId }, skip: 1 } : {}),
        take: afterDate ? MESSAGE_PAGE_SIZE : MESSAGE_PAGE_SIZE + 1,
      });

      const page = messages.slice(0, MESSAGE_PAGE_SIZE);
      const nextBefore = messages.length > MESSAGE_PAGE_SIZE ? page[page.length - 1].id : null;
      if (!afterDate) page.reverse();
      res.set('Cache-Control', 'no-store').json({ messages: page.map((message) => formatMessage(message)), nextBefore } satisfies ChatHistoryDTO);
    })
  );

  // REST send message (persists + pushes live to WS clients + creates notification).
  router.post(
    '/chat/sessions/:sessionId/messages',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { message, recipientId } = await sendFriendMessage(
        db,
        req.params.sessionId,
        req.authUser!.id,
        req.body
      );

      chatHub?.sendToUsers([req.authUser!.id, recipientId], { type: 'message', message });
      res.status(201).json({ message });
    })
  );

  // Mark unread FRIEND_MESSAGE notifications for this session as read.
  router.post(
    '/chat/sessions/:sessionId/read',
    requireAuth,
    asyncHandler(async (req, res) => {
      const me = req.authUser!.id;
      const unread = await db.notification.findMany({
        where: { userId: me, type: 'FRIEND_MESSAGE', readAt: null },
        select: { id: true, payload: true },
      });
      const ids = unread
        .filter((n) => (n.payload as { sessionId?: string } | null)?.sessionId === req.params.sessionId)
        .map((n) => n.id);

      if (ids.length > 0) {
        await db.notification.updateMany({
          where: { id: { in: ids } },
          data: { readAt: new Date() },
        });
      }

      res.json({ cleared: ids.length });
    })
  );

  return router;
}
