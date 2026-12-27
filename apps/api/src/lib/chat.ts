import type { PrismaClient } from '@prisma/client';
import { MESSAGE_MAX_LENGTH, type ChatMessageDTO } from '@campus-crush/shared';
import { HttpError } from '../middleware/error';

/** Deterministic pair ordering so two friends share at most one FRIEND ChatSession. */
export function canonicalPair(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

export function formatMessage(m: {
  id: string;
  sessionId: string;
  senderId: string;
  body: string;
  sentAt: Date;
}): ChatMessageDTO {
  return {
    id: m.id,
    sessionId: m.sessionId,
    senderId: m.senderId,
    body: m.body,
    sentAt: m.sentAt.toISOString(),
  };
}

/** Ensures both users are currently accepted friends with no block in either direction. */
export async function assertActiveFriendship(
  db: PrismaClient,
  userA: string,
  userB: string
): Promise<void> {
  const [block, friendship] = await Promise.all([
    db.block.findFirst({
      where: {
        OR: [
          { blockerId: userA, blockedId: userB },
          { blockerId: userB, blockedId: userA },
        ],
      },
      select: { id: true },
    }),
    db.friendship.findFirst({
      where: {
        OR: [
          { requesterId: userA, receiverId: userB },
          { requesterId: userB, receiverId: userA },
        ],
        status: 'ACCEPTED',
      },
      select: { id: true },
    }),
  ]);

  if (block || !friendship) {
    throw new HttpError(403, 'NOT_FRIENDS', 'You can only message accepted friends.');
  }
}

export async function getOrCreateFriendSession(
  db: PrismaClient,
  userId: string,
  friendUserId: string
) {
  if (userId === friendUserId) {
    throw new HttpError(400, 'INVALID_TARGET', 'You cannot chat with yourself.');
  }
  await assertActiveFriendship(db, userId, friendUserId);

  const [userAId, userBId] = canonicalPair(userId, friendUserId);
  const existing = await db.chatSession.findFirst({
    where: { type: 'FRIEND', userAId, userBId },
  });
  if (existing) return existing;

  return db.chatSession.create({
    data: { type: 'FRIEND', userAId, userBId },
  });
}

/** Validates session access, persists message, and creates an unread notification for the recipient. */
export async function sendFriendMessage(
  db: PrismaClient,
  sessionId: string,
  senderId: string,
  rawBody: string
): Promise<{ message: ChatMessageDTO; recipientId: string }> {
  const body = rawBody.trim();
  if (!body || body.length > MESSAGE_MAX_LENGTH) {
    throw new HttpError(
      400,
      'INVALID_MESSAGE',
      `Message must be between 1 and ${MESSAGE_MAX_LENGTH} characters.`
    );
  }

  const session = await db.chatSession.findUnique({ where: { id: sessionId } });
  if (!session || session.type !== 'FRIEND') {
    throw new HttpError(404, 'NOT_FOUND', 'Conversation not found.');
  }

  if (session.userAId !== senderId && session.userBId !== senderId) {
    throw new HttpError(403, 'FORBIDDEN', 'You are not a participant in this conversation.');
  }

  const recipientId = session.userAId === senderId ? session.userBId : session.userAId;
  await assertActiveFriendship(db, senderId, recipientId);

  const created = await db.$transaction(async (tx) => {
    const msg = await tx.message.create({
      data: { sessionId, senderId, body },
    });
    await tx.notification.create({
      data: {
        userId: recipientId,
        type: 'FRIEND_MESSAGE',
        payload: { sessionId, messageId: msg.id, senderId },
      },
    });
    return msg;
  });

  return { message: formatMessage(created), recipientId };
}
