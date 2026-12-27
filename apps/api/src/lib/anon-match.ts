import type { PrismaClient } from '@prisma/client';
import type { AnonPreference, GenderOption } from '@campus-crush/shared';

export interface QueueEntry {
  userId: string;
  campusId: string;
  gender: GenderOption | null;
  preference: AnonPreference;
  joinedAt: number;
}

/** True only if BOTH users' gender preferences accept the other (ANO-2). */
export function preferencesFit(
  aGender: GenderOption | null,
  aPref: AnonPreference,
  bGender: GenderOption | null,
  bPref: AnonPreference
): boolean {
  const aAcceptsB = aPref === 'ANYONE' || aPref === bGender;
  const bAcceptsA = bPref === 'ANYONE' || bPref === aGender;
  return aAcceptsB && bAcceptsA;
}

/** In-memory FIFO matching queue (no Redis required per SRS Section 6.1). */
export class AnonMatchQueue {
  private entries = new Map<string, QueueEntry>();

  get(userId: string): QueueEntry | undefined {
    return this.entries.get(userId);
  }

  enqueue(entry: QueueEntry): void {
    this.entries.set(entry.userId, entry);
  }

  remove(userId: string): void {
    this.entries.delete(userId);
  }

  findMatch(candidate: QueueEntry, blockedIds: Set<string>): QueueEntry | null {
    for (const [id, other] of this.entries) {
      if (id === candidate.userId) continue;
      if (other.campusId !== candidate.campusId) continue;
      if (blockedIds.has(id)) continue;
      if (preferencesFit(candidate.gender, candidate.preference, other.gender, other.preference)) {
        this.entries.delete(id);
        this.entries.delete(candidate.userId);
        return other;
      }
    }
    return null;
  }
}

/** Deletes ended anonymous sessions past retention unless under moderation/legal hold (ANO-9). */
export async function purgeExpiredAnonymousChats(db: PrismaClient): Promise<number> {
  const result = await db.chatSession.deleteMany({
    where: {
      type: 'ANONYMOUS',
      underHold: false,
      endedAt: { not: null },
      expiresAt: { lte: new Date() },
    },
  });
  return result.count;
}
