import 'dotenv/config';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { sealMessage } from '@campus-crush/shared/message-crypto';
import { sealEvidence } from '../src/lib/report-evidence';

const db = new PrismaClient();

async function migrate() {
  const apply = process.argv.includes('--apply');
  let cursor: string | undefined;
  let eligible = 0;
  let waitingForDevices = 0;
  let heldForModeration = 0;

  while (true) {
    const batch = await db.message.findMany({
      where: { encrypted: false, ...(cursor ? { id: { gt: cursor } } : {}) },
      include: { session: { select: { userAId: true, userBId: true, underHold: true } } },
      orderBy: { id: 'asc' },
      take: 100,
    });
    if (!batch.length) break;

    for (const message of batch) {
      cursor = message.id;
      const { session } = message;
      if (session.underHold && !process.env.REPORT_EVIDENCE_KEY) {
        heldForModeration += 1;
        continue;
      }
      const devices = await db.chatDevice.findMany({
        where: { userId: { in: [session.userAId, session.userBId] }, sessionId: null },
        select: { id: true, publicKey: true, userId: true },
      });
      if (new Set(devices.map(({ userId }) => userId)).size !== 2 || devices.length > 16) {
        waitingForDevices += 1;
        continue;
      }

      eligible += 1;
      if (apply) {
        const context = { sessionId: message.sessionId, messageId: message.id, viewOnce: false };
        const salt = randomBytes(32).toString('hex');
        const evidenceCommitment = createHash('sha256')
          .update(JSON.stringify([message.sessionId, message.id, message.body, salt])).digest('hex');
        const boxes = await Promise.all(devices.map((device) => sealMessage(salt + message.body, device, context)));
        const legacyEvidence = session.underHold
          ? sealEvidence([{ id: message.id, body: message.body }], message.sessionId, message.id) : undefined;
        await db.message.updateMany({
          where: { id: message.id, encrypted: false, body: message.body, session: { underHold: session.underHold } },
          data: { body: JSON.stringify({ senderPublicKey: null, boxes }), encrypted: true, legacyEvidence, evidenceCommitment },
        });
      }
    }
  }
  console.log(JSON.stringify({ applied: apply, eligible, waitingForDevices, heldForModeration }));
}

migrate().catch(() => {
  console.error('Message history migration failed.');
  process.exitCode = 1;
}).finally(() => db.$disconnect());
