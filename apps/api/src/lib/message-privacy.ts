import type { Message, Prisma, PrismaClient } from '@prisma/client';
import { MESSAGE_LIFETIME_MS, type MessagePrivacyDTO } from '@campus-crush/shared';
import { importMessagePublicKey } from '@campus-crush/shared/message-crypto';
import { z } from 'zod';
import { HttpError } from '../middleware/error';

const base64 = /^[A-Za-z0-9+/]+={0,2}$/;
const deviceId = z.string().uuid();
const publicKey = z.string().length(88).regex(base64);
const sealedBodySchema = z.object({
  senderPublicKey: publicKey.nullable(),
  boxes: z.array(z.object({
    deviceId,
    encapsulatedKey: publicKey,
    ciphertext: z.string().min(24).max(11_000).regex(base64),
  })).min(1).max(16),
});

export const encryptedMessageSchema = sealedBodySchema.omit({ senderPublicKey: true }).extend({
  id: z.string().uuid(),
  senderDeviceId: deviceId,
  viewOnce: z.boolean(),
  evidenceCommitment: z.string().regex(/^[a-f0-9]{64}$/),
}).strict();

export const chatDeviceSchema = z.object({ id: deviceId, publicKey }).strict();

export const visibleMessageFilter = (now = new Date()): Prisma.MessageWhereInput => ({
  OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
});

export async function registerChatDevice(db: PrismaClient, userId: string, sessionId: string | null, input: unknown) {
  const device = chatDeviceSchema.parse(input);
  try {
    await importMessagePublicKey(device.publicKey);
  } catch {
    throw new HttpError(400, 'INVALID_CHAT_KEY', 'Invalid chat device key.');
  }

  const stored = await db.chatDevice.upsert({
    where: { id: device.id },
    create: { ...device, userId, sessionId },
    update: {},
  });
  if (stored.userId !== userId || stored.sessionId !== sessionId || stored.publicKey !== device.publicKey) {
    throw new HttpError(409, 'INVALID_CHAT_DEVICE', 'This device key is already registered.');
  }
}

export async function sessionChatDevices(db: PrismaClient, sessionId: string | null, userId: string, partnerId: string) {
  const devices = await db.chatDevice.findMany({
    where: { sessionId, userId: { in: [userId, partnerId] } },
    select: { id: true, publicKey: true, userId: true },
    orderBy: { id: 'asc' },
  });
  const byOwner = (owner: string) => devices.filter((d) => d.userId === owner)
    .map(({ id, publicKey }) => ({ id, publicKey }));
  return { mine: byOwner(userId), partner: byOwner(partnerId) };
}

export async function encryptedMessageData(
  db: PrismaClient,
  sessionId: string,
  keyScope: string | null,
  senderId: string,
  recipientId: string,
  payload: unknown,
) {
  const input = encryptedMessageSchema.parse(payload);
  const { mine, partner } = await sessionChatDevices(db, keyScope, senderId, recipientId);
  const sender = mine.find((device) => device.id === input.senderDeviceId);
  const expected = [...(input.viewOnce ? [] : mine), ...partner].map((device) => device.id);
  const actual = new Set(input.boxes.map((box) => box.deviceId));
  if (!sender || !partner.length || expected.length !== input.boxes.length || !expected.every((id) => actual.has(id))) {
    throw new HttpError(409, 'CHAT_KEYS_CHANGED', 'Chat devices changed. Try sending again.');
  }
  return {
    id: input.id,
    sessionId,
    senderId,
    encrypted: true,
    body: JSON.stringify({ senderPublicKey: sender.publicKey, boxes: input.boxes }),
    viewOnce: input.viewOnce,
    evidenceCommitment: input.evidenceCommitment,
    expiresAt: new Date(Date.now() + MESSAGE_LIFETIME_MS),
  };
}

type MessageContent = Pick<Message, 'body' | 'encrypted' | 'viewOnce' | 'viewedAt' | 'expiresAt' | 'evidenceCommitment'>;

export function messageContent(message: MessageContent, reveal = false): MessagePrivacyDTO & { body: string } {
  if (!message.encrypted) return { body: message.body };
  const expiresAt = message.expiresAt?.toISOString() ?? null;
  const metadata = { expiresAt, viewOnce: message.viewOnce, viewed: Boolean(message.viewedAt) };
  if (message.viewOnce && !reveal) return { body: '', ...metadata };
  const sealed = sealedBodySchema.parse(JSON.parse(message.body));
  return { body: '', ...metadata, sealed: { ...sealed, evidenceCommitment: message.evidenceCommitment } };
}

export async function claimViewOnce(db: PrismaClient, sessionId: string, messageId: string, viewerId: string, deviceId: string) {
  return db.$transaction(async (tx) => {
    const now = new Date();
    const eligible = {
      sessionId, id: messageId, senderId: { not: viewerId },
      encrypted: true, viewOnce: true, viewedAt: null, expiresAt: { gt: now },
    };
    const message = await tx.message.findFirst({ where: eligible });
    if (!message) throw new HttpError(410, 'MESSAGE_UNAVAILABLE', 'This message was already opened or expired.');
    const sealed = sealedBodySchema.parse(JSON.parse(message.body));
    if (!sealed.boxes.some((box) => box.deviceId === deviceId)) {
      throw new HttpError(403, 'MESSAGE_DEVICE_UNAVAILABLE', 'This device cannot open the message.');
    }
    const claim = await tx.message.updateMany({ where: eligible, data: { viewedAt: now, body: '' } });
    if (claim.count !== 1) throw new HttpError(410, 'MESSAGE_UNAVAILABLE', 'This message was already opened or expired.');
    return message;
  });
}

export async function purgeExpiredMessages(db: PrismaClient) {
  await db.message.deleteMany({ where: { expiresAt: { lte: new Date() } } });
}
