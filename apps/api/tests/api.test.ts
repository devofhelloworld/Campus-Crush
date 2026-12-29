import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import http from 'http';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { filterAnonymousText } from '@campus-crush/shared';
import { encodeMessageBytes, openMessage, sealMessage } from '@campus-crush/shared/message-crypto';
import { purgeExpiredMessages } from '../src/lib/message-privacy';
import request from 'supertest';
import { WebSocket } from 'ws';
import type { PrismaClient } from '@prisma/client';
import { createApp } from '../src/app';
import { createChatHub } from '../src/ws';
import type { EmailService } from '../src/lib/email';

// Minimal in-memory fake covering the Prisma calls exercised by M1 routes.
function createFakeDb() {
  let seq = 1;
  const id = (p: string) => `${p}_${seq++}`;

  const campuses: any[] = [
    { id: 'campus_nitp', name: 'NIT Patna', city: 'Patna', emailDomain: 'nitp.ac.in', isApproved: true, createdAt: new Date(), updatedAt: new Date() },
    { id: 'campus_other', name: 'Pending U', city: 'Demo', emailDomain: 'pending.ac.in', isApproved: false, createdAt: new Date(), updatedAt: new Date() },
  ];
  const users: any[] = [];
  const profiles: any[] = [];
  const sessions: any[] = [];
  const otps: any[] = [];
  const blocks: any[] = [];
  const friendships: any[] = [];
  const sharingRules: any[] = [];
  const chatSessions: any[] = [];
  const messages: any[] = [];
  const chatDevices: any[] = [];
  const notifications: any[] = [];
  const crushes: any[] = [];
  const matches: any[] = [];
  const reports: any[] = [];
  const warnings: any[] = [];
  const auditLogs: any[] = [];

  const attachUser = (u: any) => ({
    ...u,
    campus: campuses.find((c) => c.id === u.campusId),
    profile: profiles.find((p) => p.userId === u.id) || null,
    _count: { warningsReceived: warnings.filter((w) => w.userId === u.id).length },
  });

  function matchesMessage(message: any, where: any) {
    return (!where.id || (typeof where.id === 'string' ? message.id === where.id : where.id.in.includes(message.id)))
      && (!where.sessionId || message.sessionId === where.sessionId)
      && (!where.senderId || (typeof where.senderId === 'string' ? message.senderId === where.senderId : message.senderId !== where.senderId.not))
      && (where.encrypted === undefined || message.encrypted === where.encrypted)
      && (where.viewOnce === undefined || message.viewOnce === where.viewOnce)
      && (where.viewedAt === undefined || message.viewedAt === where.viewedAt)
      && (where.expiresAt !== null || message.expiresAt === null)
      && (!where.expiresAt?.gt || (message.expiresAt && message.expiresAt > where.expiresAt.gt))
      && (!where.expiresAt?.lte || (message.expiresAt && message.expiresAt <= where.expiresAt.lte))
      && (!where.sentAt?.gte || message.sentAt >= where.sentAt.gte)
      && (!where.OR || where.OR.some((branch: any) => matchesMessage(message, branch)));
  }

  const db: any = {
    $queryRaw: async () => [{ '?column?': 1 }],
    $transaction: async (arg: any) => (Array.isArray(arg) ? Promise.all(arg) : arg(db)),
    campus: {
      findUnique: async ({ where }: any) =>
        campuses.find((c) => (where.id ? c.id === where.id : c.emailDomain === where.emailDomain)) || null,
      findMany: async () => campuses.map((c) => ({ ...c, _count: { users: users.filter((u) => u.campusId === c.id).length } })),
      create: async ({ data }: any) => {
        const c = { id: id('campus'), isApproved: false, createdAt: new Date(), updatedAt: new Date(), ...data };
        campuses.push(c);
        return c;
      },
      update: async ({ where, data }: any) => {
        const c = campuses.find((x) => x.id === where.id);
        Object.assign(c, data, { updatedAt: new Date() });
        return c;
      },
    },
    user: {
      findUnique: async ({ where }: any) => {
        const u = users.find((x) => (where.id ? x.id === where.id : x.email === where.email));
        return u ? attachUser(u) : null;
      },
      findUniqueOrThrow: async ({ where }: any) => attachUser(users.find((x) => x.id === where.id)),
      findMany: async () => users.map(attachUser),
      create: async ({ data }: any) => {
        const now = new Date();
        const { profile, ...rest } = data;
        const u = { id: id('user'), suspendedReason: null, suspendedAt: null, emailNotificationsEnabled: true, createdAt: now, updatedAt: now, ...rest };
        users.push(u);
        if (profile?.create) {
          profiles.push({
            userId: u.id,
            photoUrl: null,
            branch: null,
            year: null,
            interests: [],
            bio: null,
            phone: null,
            socialLinks: {},
            gender: null,
            isSearchable: true,
            visibleFields: [],
            createdAt: now,
            updatedAt: now,
            ...profile.create,
          });
        }
        return attachUser(u);
      },
      update: async ({ where, data }: any) => {
        const u = users.find((x) => x.id === where.id);
        Object.assign(u, data, { updatedAt: new Date() });
        return attachUser(u);
      },
      delete: async ({ where }: any) => {
        const i = users.findIndex((x) => x.id === where.id);
        if (i >= 0) users.splice(i, 1);
        for (const arr of [profiles, sessions, blocks, warnings]) {
          for (let j = arr.length - 1; j >= 0; j--) {
            if (arr[j].userId === where.id || arr[j].blockerId === where.id || arr[j].blockedId === where.id) arr.splice(j, 1);
          }
        }
        return {};
      },
    },
    profile: {
      findUnique: async ({ where }: any) => {
        const p = profiles.find((x) => x.userId === where.userId);
        if (!p) return null;
        const u = users.find((x) => x.id === p.userId);
        return u ? { ...p, user: { campusId: u.campusId, status: u.status, campus: campuses.find((c) => c.id === u.campusId) } } : null;
      },
      findUniqueOrThrow: async ({ where }: any) => {
        const p = profiles.find((x) => x.userId === where.userId)!;
        const u = users.find((x) => x.id === p.userId)!;
        return { ...p, user: { campusId: u.campusId, status: u.status, campus: campuses.find((c) => c.id === u.campusId) } };
      },
      findMany: async ({ where }: any) =>
        profiles
          .filter((p) => {
            if (where.isSearchable && !p.isSearchable) return false;
            if (where.userId?.notIn?.includes(p.userId)) return false;
            const u = users.find((x) => x.id === p.userId);
            if (!u || u.campusId !== where.user.campusId || u.status === 'SUSPENDED') return false;
            if (where.name?.contains && !p.name.toLowerCase().includes(where.name.contains.toLowerCase())) return false;
            return true;
          })
          .map((p) => {
            const u = users.find((x) => x.id === p.userId);
            return { ...p, user: { campus: campuses.find((c) => c.id === u.campusId) } };
          }),
      update: async ({ where, data }: any) => {
        const p = profiles.find((x) => x.userId === where.userId);
        Object.assign(p, data, { updatedAt: new Date() });
        return p;
      },
    },
    emailOtp: {
      create: async ({ data }: any) => {
        const o = { id: id('otp'), attempts: 0, consumedAt: null, createdAt: new Date(), ...data };
        otps.push(o);
        return o;
      },
      findFirst: async ({ where }: any) =>
        [...otps].reverse().find((o) => o.email === where.email && o.purpose === where.purpose && o.consumedAt === null) || null,
      update: async ({ where, data }: any) => {
        const o = otps.find((x) => x.id === where.id);
        Object.assign(o, data);
        return o;
      },
      updateMany: async ({ where, data }: any) => {
        for (const o of otps) {
          if (o.email === where.email && o.purpose === where.purpose && o.consumedAt === null) Object.assign(o, data);
        }
        return { count: 1 };
      },
      deleteMany: async ({ where }: any) => {
        for (let i = otps.length - 1; i >= 0; i--) {
          if (otps[i].email === where.email) otps.splice(i, 1);
        }
        return { count: 1 };
      },
    },
    session: {
      create: async ({ data }: any) => {
        const s = { id: id('sess'), createdAt: new Date(), ...data };
        sessions.push(s);
        return s;
      },
      findUnique: async ({ where }: any) => {
        const s = sessions.find((x) => x.tokenHash === where.tokenHash);
        if (!s) return null;
        const u = users.find((x) => x.id === s.userId);
        return u ? { ...s, user: u } : null;
      },
      delete: async ({ where }: any) => {
        const i = sessions.findIndex((x) => x.id === where.id);
        if (i >= 0) sessions.splice(i, 1);
      },
      deleteMany: async ({ where }: any) => {
        for (let i = sessions.length - 1; i >= 0; i--) {
          if ((where.userId && sessions[i].userId === where.userId) || (where.tokenHash && sessions[i].tokenHash === where.tokenHash)) {
            sessions.splice(i, 1);
          }
        }
      },
    },
    block: {
      findMany: async ({ where }: any) =>
        blocks
          .filter((b) =>
            where.OR ? where.OR.some((c: any) => (c.blockerId && b.blockerId === c.blockerId) || (c.blockedId && b.blockedId === c.blockedId)) : b.blockerId === where.blockerId
          )
          .map((b) => ({ ...b, blocked: attachUser(users.find((u) => u.id === b.blockedId)) })),
      findFirst: async ({ where }: any) =>
        blocks.find((b) => where.OR.some((c: any) => c.blockerId === b.blockerId && c.blockedId === b.blockedId)) || null,
      upsert: async ({ where, create }: any) => {
        const existing = blocks.find(
          (b) => b.blockerId === where.blockerId_blockedId.blockerId && b.blockedId === where.blockerId_blockedId.blockedId
        );
        if (existing) return existing;
        const b = { id: id('blk'), createdAt: new Date(), ...create };
        blocks.push(b);
        return b;
      },
      deleteMany: async ({ where }: any) => {
        for (let i = blocks.length - 1; i >= 0; i--) {
          if (blocks[i].blockerId === where.blockerId && blocks[i].blockedId === where.blockedId) blocks.splice(i, 1);
        }
      },
    },
    friendship: {
      findUnique: async ({ where }: any) => friendships.find((f) => f.id === where.id) || null,
      findFirst: async ({ where }: any) =>
        friendships.find(
          (f) =>
            (!where.status || f.status === where.status) &&
            where.OR.some((c: any) => f.requesterId === c.requesterId && f.receiverId === c.receiverId)
        ) || null,
      findMany: async ({ where }: any) =>
        friendships
          .filter(
            (f) =>
              (!where.status?.in || where.status.in.includes(f.status)) &&
              where.OR.some((c: any) => (c.requesterId && f.requesterId === c.requesterId) || (c.receiverId && f.receiverId === c.receiverId))
          )
          .map((f) => ({
            ...f,
            requester: attachUser(users.find((u) => u.id === f.requesterId)),
            receiver: attachUser(users.find((u) => u.id === f.receiverId)),
          })),
      create: async ({ data }: any) => {
        const f = { id: id('frd'), createdAt: new Date(), updatedAt: new Date(), ...data };
        friendships.push(f);
        return f;
      },
      update: async ({ where, data }: any) => {
        const f = friendships.find((x) => x.id === where.id);
        Object.assign(f, data, { updatedAt: new Date() });
        return f;
      },
      delete: async ({ where }: any) => {
        const i = friendships.findIndex((x) => x.id === where.id);
        if (i >= 0) friendships.splice(i, 1);
      },
      deleteMany: async ({ where }: any) => {
        let count = 0;
        for (let i = friendships.length - 1; i >= 0; i--) {
          const f = friendships[i];
          const matchStatus = !where.status || f.status === where.status;
          const matchPair = where.OR.some((c: any) => f.requesterId === c.requesterId && f.receiverId === c.receiverId);
          if (matchStatus && matchPair) {
            friendships.splice(i, 1);
            count++;
          }
        }
        return { count };
      },
    },
    sharingRule: {
      findUnique: async ({ where }: any) =>
        sharingRules.find(
          (r) => r.ownerId === where.ownerId_friendId.ownerId && r.friendId === where.ownerId_friendId.friendId
        ) || null,
      findMany: async ({ where }: any) =>
        sharingRules.filter(
          (r) =>
            (where.ownerId ? r.ownerId === where.ownerId : true) &&
            (where.friendId ? r.friendId === where.friendId : true)
        ),
      upsert: async ({ where, update, create }: any) => {
        const existing = sharingRules.find(
          (r) => r.ownerId === where.ownerId_friendId.ownerId && r.friendId === where.ownerId_friendId.friendId
        );
        if (existing) {
          Object.assign(existing, update, { updatedAt: new Date() });
          return existing;
        }
        const r = { id: id('shr'), updatedAt: new Date(), ...create };
        sharingRules.push(r);
        return r;
      },
      deleteMany: async ({ where }: any) => {
        for (let i = sharingRules.length - 1; i >= 0; i--) {
          const r = sharingRules[i];
          if (where.OR.some((c: any) => r.ownerId === c.ownerId && r.friendId === c.friendId)) {
            sharingRules.splice(i, 1);
          }
        }
      },
    },
    chatSession: {
      findUnique: async ({ where, include }: any) => {
        const s = chatSessions.find((x) => x.id === where.id);
        if (!s) return null;
        if (!include) return s;
        return {
          ...s,
          userA: include.userA ? attachUser(users.find((u) => u.id === s.userAId)) : undefined,
          userB: include.userB ? attachUser(users.find((u) => u.id === s.userBId)) : undefined,
          messages: include.messages
            ? messages
                .filter((m) => matchesMessage(m, { sessionId: s.id, ...include?.messages?.where }))
                .sort((a, b) => a.sentAt.getTime() - b.sentAt.getTime() || a.id.localeCompare(b.id))
            : undefined,
        };
      },
      findFirst: async ({ where, include }: any) => {
        const s = chatSessions.find((x) => {
          if (x.type !== where.type) return false;
          if (where.endedAt === null && x.endedAt !== null) return false;
          if (where.userAId && x.userAId !== where.userAId) return false;
          if (where.userBId && x.userBId !== where.userBId) return false;
          if (where.OR && !where.OR.some((c: any) => x.userAId === c.userAId || x.userBId === c.userBId)) return false;
          return true;
        });
        if (!s) return null;
        return {
          ...s,
          messages: messages
            .filter((m) => matchesMessage(m, { sessionId: s.id, ...include?.messages?.where }))
            .sort((a, b) => a.sentAt.getTime() - b.sentAt.getTime() || a.id.localeCompare(b.id)),
        };
      },
      findMany: async ({ where, include }: any) =>
        chatSessions
          .filter(
            (s) =>
              s.type === where.type &&
              where.OR.some((c: any) => s.userAId === c.userAId || s.userBId === c.userBId)
          )
          .map((s) => ({
            ...s,
            messages: messages
              .filter((m) => matchesMessage(m, { sessionId: s.id, ...include?.messages?.where }))
              .sort((a, b) => b.sentAt.getTime() - a.sentAt.getTime() || b.id.localeCompare(a.id))
              .slice(0, 1),
          })),
      create: async ({ data }: any) => {
        const s = { id: id('cs'), aRevealed: false, bRevealed: false, underHold: false, startedAt: new Date(), endedAt: null, expiresAt: null, ...data };
        chatSessions.push(s);
        return s;
      },
      update: async ({ where, data }: any) => {
        const s = chatSessions.find((x) => x.id === where.id);
        Object.assign(s, data);
        return s;
      },
      deleteMany: async ({ where }: any) => {
        let count = 0;
        for (let i = chatSessions.length - 1; i >= 0; i--) {
          const s = chatSessions[i];
          const match =
            s.type === where.type &&
            s.underHold === where.underHold &&
            s.endedAt !== null &&
            s.expiresAt !== null &&
            s.expiresAt <= where.expiresAt.lte;
          if (match) {
            chatSessions.splice(i, 1);
            count++;
          }
        }
        return { count };
      },
    },
    chatDevice: {
      upsert: async ({ where, create }: any) => {
        const current = chatDevices.find((device) => device.id === where.id);
        if (current) return current;
        chatDevices.push(create);
        return create;
      },
      findMany: async ({ where }: any) => chatDevices.filter((device) =>
        device.sessionId === where.sessionId && where.userId.in.includes(device.userId)
      ),
    },
    message: {
      create: async ({ data }: any) => {
        const m = { id: id('msg'), sentAt: new Date(), encrypted: false, viewOnce: false, expiresAt: null, viewedAt: null, ...data };
        messages.push(m);
        return m;
      },
      findFirst: async ({ where }: any) =>
        (() => {
          const message = messages.find((m) => matchesMessage(m, where));
          return message ? { ...message } : null;
        })(),
      updateMany: async ({ where, data }: any) => {
        const filtered = messages.filter((message) => matchesMessage(message, where));
        for (const message of filtered) Object.assign(message, data);
        return { count: filtered.length };
      },
      deleteMany: async ({ where }: any) => {
        let count = 0;
        for (let index = messages.length - 1; index >= 0; index--) {
          if (!matchesMessage(messages[index], where)) continue;
          messages.splice(index, 1);
          count++;
        }
        return { count };
      },
      findMany: async ({ where, orderBy, cursor, skip = 0, take }: any) => {
        const direction = orderBy?.[0].sentAt === 'desc' ? -1 : 1;
        const ordered = messages
          .filter((m) => matchesMessage(m, where))
          .sort((a, b) => direction * (a.sentAt.getTime() - b.sentAt.getTime() || a.id.localeCompare(b.id)));
        const start = (cursor ? ordered.findIndex((m) => m.id === cursor.id) : 0) + skip;
        return ordered.slice(start, take === undefined ? undefined : start + take);
      },
    },
    notification: {
      create: async ({ data }: any) => {
        const n = { id: id('ntf'), readAt: null, createdAt: new Date(), ...data };
        notifications.push(n);
        return n;
      },
      findMany: async ({ where }: any) =>
        notifications
          .filter(
            (n) =>
              n.userId === where.userId &&
              (!where.type || n.type === where.type) &&
              (where.readAt === null ? n.readAt === null : true)
          )
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
      updateMany: async ({ where, data }: any) => {
        for (const n of notifications) {
          const matchIds = !where.id?.in || where.id.in.includes(n.id);
          const matchUser = !where.userId || n.userId === where.userId;
          const matchRead = where.readAt === undefined || (where.readAt === null && n.readAt === null);
          if (matchIds && matchUser && matchRead) Object.assign(n, data);
        }
      },
    },
    crush: {
      findUnique: async ({ where }: any) =>
        crushes.find((c) => c.fromId === where.fromId_toId.fromId && c.toId === where.fromId_toId.toId) || null,
      findMany: async ({ where }: any) =>
        crushes
          .filter((c) => c.fromId === where.fromId)
          .map((c) => ({ ...c, to: attachUser(users.find((u) => u.id === c.toId)) })),
      count: async ({ where }: any) => crushes.filter((c) => c.fromId === where.fromId).length,
      create: async ({ data }: any) => {
        const c = { id: id('cr'), createdAt: new Date(), ...data };
        crushes.push(c);
        return c;
      },
      delete: async ({ where }: any) => {
        const i = crushes.findIndex((c) => c.id === where.id);
        if (i >= 0) crushes.splice(i, 1);
      },
      deleteMany: async ({ where }: any) => {
        for (let i = crushes.length - 1; i >= 0; i--) {
          if (where.OR.some((c: any) => crushes[i].fromId === c.fromId && crushes[i].toId === c.toId)) {
            crushes.splice(i, 1);
          }
        }
      },
    },
    match: {
      findUnique: async ({ where }: any) =>
        matches.find((m) => m.userAId === where.userAId_userBId.userAId && m.userBId === where.userAId_userBId.userBId) || null,
      findMany: async ({ where }: any) =>
        matches
          .filter((m) => where.OR.some((c: any) => m.userAId === c.userAId || m.userBId === c.userBId))
          .map((m) => ({
            ...m,
            userA: attachUser(users.find((u) => u.id === m.userAId)),
            userB: attachUser(users.find((u) => u.id === m.userBId)),
          })),
      create: async ({ data }: any) => {
        if (matches.some((m) => m.userAId === data.userAId && m.userBId === data.userBId)) {
          const err: any = new Error('Unique constraint');
          err.code = 'P2002';
          throw err;
        }
        const m = { id: id('mat'), createdAt: new Date(), ...data };
        matches.push(m);
        return m;
      },
      deleteMany: async ({ where }: any) => {
        for (let i = matches.length - 1; i >= 0; i--) {
          if (where.OR.some((c: any) => matches[i].userAId === c.userAId && matches[i].userBId === c.userBId)) {
            matches.splice(i, 1);
          }
        }
      },
    },
    report: {
      create: async ({ data }: any) => {
        const r = { id: id('rep'), status: 'OPEN', resolutionNote: null, resolvedById: null, resolvedAt: null, createdAt: new Date(), updatedAt: new Date(), ...data };
        reports.push(r);
        return r;
      },
      findMany: async () => [...reports].sort((a, b) => Number(b.isUrgent) - Number(a.isUrgent)),
      findUnique: async ({ where }: any) => reports.find((r) => r.id === where.id) || null,
      update: async ({ where, data }: any) => {
        const r = reports.find((x) => x.id === where.id);
        Object.assign(r, data, { updatedAt: new Date() });
        return r;
      },
    },
    warning: {
      create: async ({ data }: any) => {
        const w = { id: id('warn'), createdAt: new Date(), ...data };
        warnings.push(w);
        return w;
      },
    },
    auditLog: {
      create: async ({ data }: any) => {
        const l = { id: id('log'), createdAt: new Date(), ...data };
        auditLogs.push(l);
        return l;
      },
      findMany: async () => [...auditLogs].reverse().map((l) => ({ ...l, admin: users.find((u) => u.id === l.adminId) || null })),
    },
  };

  return { db: db as PrismaClient, state: { users, profiles, otps, sessions, reports, auditLogs, blocks, matches, crushes, notifications, messages } };
}

async function testDevice(agent: ReturnType<typeof request.agent>, path: string) {
  const keys = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']);
  const device = { id: randomUUID(), publicKey: encodeMessageBytes(await crypto.subtle.exportKey('raw', keys.publicKey)) };
  expect((await agent.post(path).send(device)).status).toBe(204);
  return { ...device, keys };
}

async function encryptedPayload(sessionId: string, text: string, sender: Awaited<ReturnType<typeof testDevice>>, recipient: Awaited<ReturnType<typeof testDevice>>, viewOnce = false) {
  const id = randomUUID();
  const salt = randomBytes(32).toString('hex');
  const evidenceCommitment = createHash('sha256').update(JSON.stringify([sessionId, id, text, salt])).digest('hex');
  const devices = viewOnce ? [recipient] : [sender, recipient];
  const boxes = await Promise.all(devices.map((device) => sealMessage(salt + text, device, {
    sessionId, messageId: id, viewOnce,
  }, sender.keys)));
  return { id, senderDeviceId: sender.id, viewOnce, boxes, evidenceCommitment };
}

async function readEncryptedPayload(message: any, recipient: Awaited<ReturnType<typeof testDevice>>) {
  const { boxes, senderPublicKey } = message.sealed;
  const box = boxes.find((entry: { deviceId: string }) => entry.deviceId === recipient.id);
  return openMessage(box, { sessionId: message.sessionId, messageId: message.id, viewOnce: message.viewOnce }, recipient.keys, senderPublicKey);
}

async function readEncrypted(message: any, recipient: Awaited<ReturnType<typeof testDevice>>) {
  return (await readEncryptedPayload(message, recipient)).slice(64);
}

describe('Mutual M1 API', () => {
  afterEach(() => vi.unstubAllEnvs());
  let app: ReturnType<typeof createApp>;
  let fakeDb: PrismaClient;
  let sentOtps: Map<string, string>;
  let state: ReturnType<typeof createFakeDb>['state'];

  beforeEach(() => {
    sentOtps = new Map();
    const fake = createFakeDb();
    fakeDb = fake.db;
    state = fake.state;
    const emailService: EmailService = {
      sendOtp: async (to, code) => { sentOtps.set(to, code); },
      sendSecurityNotice: async () => {},
    };
    app = createApp({ db: fake.db, emailService, enableRateLimits: false });
  });

  async function signup(email: string, name: string) {
    const reqRes = await request(app).post('/api/auth/signup/request-code').send({
      email,
      name,
      dateOfBirth: '2003-05-10',
      acceptTerms: true,
      acceptPrivacy: true,
    });
    expect(reqRes.status).toBe(200);
    const code = sentOtps.get(email)!;
    const agent = request.agent(app);
    const verRes = await agent.post('/api/auth/verify-code').send({ email, purpose: 'SIGNUP', code });
    expect(verRes.status).toBe(201);
    const cookie = ((verRes.headers['set-cookie'] as string[] | undefined) ?? [])
      .map((c) => c.split(';')[0])
      .join('; ');
    return { agent, user: verRes.body.user, cookie };
  }

  it('rejects non-campus, unapproved domain, underage, and missing consent signups', async () => {
    const nonCampus = await request(app).post('/api/auth/signup/request-code').send({
      email: 'alice@gmail.com', name: 'Alice', dateOfBirth: '2003-01-01', acceptTerms: true, acceptPrivacy: true,
    });
    expect(nonCampus.status).toBe(403);

    const pending = await request(app).post('/api/auth/signup/request-code').send({
      email: 'alice@pending.ac.in', name: 'Alice', dateOfBirth: '2003-01-01', acceptTerms: true, acceptPrivacy: true,
    });
    expect(pending.status).toBe(403);

    const underage = await request(app).post('/api/auth/signup/request-code').send({
      email: 'kid@nitp.ac.in', name: 'Kid', dateOfBirth: '2012-01-01', acceptTerms: true, acceptPrivacy: true,
    });
    expect(underage.status).toBe(403);

    const noConsent = await request(app).post('/api/auth/signup/request-code').send({
      email: 'bob@nitp.ac.in', name: 'Bob', dateOfBirth: '2003-01-01', acceptTerms: false, acceptPrivacy: true,
    });
    expect(noConsent.status).toBe(400);
  });

  it('locks OTP after 5 wrong attempts (NFR-4) and stores codes hashed', async () => {
    await request(app).post('/api/auth/signup/request-code').send({
      email: 'otp@nitp.ac.in', name: 'OTP User', dateOfBirth: '2003-01-01', acceptTerms: true, acceptPrivacy: true,
    });
    const realCode = sentOtps.get('otp@nitp.ac.in')!;
    expect(state.otps[0].codeHash).not.toBe(realCode);

    const wrong = realCode === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) {
      await request(app).post('/api/auth/verify-code').send({ email: 'otp@nitp.ac.in', purpose: 'SIGNUP', code: wrong });
    }
    const afterLock = await request(app).post('/api/auth/verify-code').send({ email: 'otp@nitp.ac.in', purpose: 'SIGNUP', code: realCode });
    expect(afterLock.status).toBe(400);
  });

  it('enforces default-hidden profile fields, search opt-out, and bidirectional blocks', async () => {
    const a = await signup('a@nitp.ac.in', 'Aarav');
    const b = await signup('b@nitp.ac.in', 'Bhavna');

    await b.agent.patch('/api/profile/me').send({
      phone: '+919876543210',
      branch: 'ECE',
      visibleFields: ['branch'],
    });

    const found = await a.agent.get('/api/users/search?q=Bhavna');
    expect(found.status).toBe(200);
    expect(found.body.users).toHaveLength(1);
    expect(found.body.users[0].branch).toBe('ECE');
    expect(found.body.users[0].phone).toBeUndefined();

    // Block hides both directions immediately
    await a.agent.post('/api/safety/blocks').send({ userId: b.user.userId });
    expect((await a.agent.get(`/api/users/${b.user.userId}`)).status).toBe(404);
    expect((await b.agent.get(`/api/users/${a.user.userId}`)).status).toBe(404);
    expect((await b.agent.get('/api/users/search?q=Aarav')).body.users).toHaveLength(0);
  });

  it('flags urgent reports, enforces admin RBAC, revokes sessions on suspend, and writes audit logs', async () => {
    const student = await signup('s@nitp.ac.in', 'Student');
    const admin = await signup('admin@nitp.ac.in', 'Moderator');
    state.users.find((u) => u.email === 'admin@nitp.ac.in')!.role = 'ADMIN';

    // Student cannot access admin routes
    expect((await student.agent.get('/api/admin/reports')).status).toBe(403);

    // Urgent report gets SLA deadline
    const rep = await student.agent.post('/api/safety/reports').send({
      targetType: 'PROFILE',
      targetId: admin.user.userId,
      category: 'NON_CONSENSUAL_IMAGERY',
      description: 'Urgent test report',
    });
    expect(rep.status).toBe(201);
    expect(rep.body.report.isUrgent).toBe(true);
    expect(rep.body.report.urgentDeadlineAt).toBeTruthy();

    // Admin suspends student -> student session immediately invalidated & audit log recorded
    const suspend = await admin.agent.post(`/api/admin/users/${student.user.userId}/suspend`).send({ reason: 'Policy violation' });
    expect(suspend.status).toBe(200);
    expect((await student.agent.get('/api/auth/me')).status).toBe(401);

    const logs = await admin.agent.get('/api/admin/audit-logs');
    expect(logs.body.logs.some((l: any) => l.action === 'SUSPEND_USER')).toBe(true);
  });

  it('deletes account and personal data completely (AUTH-7)', async () => {
    const a = await signup('del@nitp.ac.in', 'Delete Me');
    const res = await a.agent.delete('/api/auth/account').send({ confirmation: 'DELETE' });
    expect(res.status).toBe(200);
    expect(state.users.find((u) => u.email === 'del@nitp.ac.in')).toBeUndefined();
    expect((await a.agent.get('/api/auth/me')).status).toBe(401);
  });

  it('rejects cross-origin state-changing requests (CSRF protection)', async () => {
    const res = await request(app)
      .post('/api/auth/login/request-code')
      .set('Origin', 'https://evil.example')
      .send({ email: 'a@nitp.ac.in' });
    expect(res.status).toBe(403);
  });

  it('handles friend lifecycle, restrictive defaults, asymmetric presets, preview, and instant revocation (M2)', async () => {
    const a = await signup('m2a@nitp.ac.in', 'Aarav');
    const b = await signup('m2b@nitp.ac.in', 'Bhavna');
    const c = await signup('m2c@nitp.ac.in', 'Chirag');

    await a.agent.patch('/api/profile/me').send({
      branch: 'CSE',
      bio: 'Loves coding',
      phone: '+919999988888',
      visibleFields: ['branch', 'bio', 'phone'],
    });
    await b.agent.patch('/api/profile/me').send({ branch: 'ECE', phone: '+919111122222' });

    // Cancel & decline flows (FRD-1)
    const sentToC = await a.agent.post('/api/friends/requests').send({ receiverId: c.user.userId });
    expect(sentToC.status).toBe(201);
    expect((await a.agent.delete(`/api/friends/requests/${sentToC.body.request.id}`)).status).toBe(200);

    const sentToC2 = await a.agent.post('/api/friends/requests').send({ receiverId: c.user.userId });
    expect((await c.agent.post(`/api/friends/requests/${sentToC2.body.request.id}/decline`)).status).toBe(200);
    // Re-requesting a declined request is blocked
    expect((await a.agent.post('/api/friends/requests').send({ receiverId: c.user.userId })).status).toBe(403);

    // Send & accept A -> B; both start at ACQUAINTANCE ([]) (SHR-3)
    const reqAB = await a.agent.post('/api/friends/requests').send({ receiverId: b.user.userId });
    expect(reqAB.status).toBe(201);
    expect((await b.agent.post(`/api/friends/requests/${reqAB.body.request.id}/accept`)).status).toBe(200);

    // Even though A made fields publicly visible, friend B initially sees ONLY name & campus (SHR-3)
    const bSeesAInit = await b.agent.get(`/api/users/${a.user.userId}`);
    expect(bSeesAInit.body.user.branch).toBeUndefined();
    expect(bSeesAInit.body.user.phone).toBeUndefined();

    // A applies FRIEND preset then adds nothing; B stays at ACQUAINTANCE (asymmetric SHR-1 & SHR-2)
    const patch = await a.agent.patch(`/api/friends/${b.user.userId}/sharing`).send({ preset: 'FRIEND' });
    expect(patch.body.myRule.preset).toBe('FRIEND');

    const bSeesA = await b.agent.get(`/api/users/${a.user.userId}`);
    expect(bSeesA.body.user.branch).toBe('CSE');
    expect(bSeesA.body.user.bio).toBe('Loves coding');
    expect(bSeesA.body.user.phone).toBeUndefined();

    const aSeesB = await a.agent.get(`/api/users/${b.user.userId}`);
    expect(aSeesB.body.user.branch).toBeUndefined();

    // Preview matches what friend B sees (SHR-4)
    const preview = await a.agent.get(`/api/friends/${b.user.userId}/preview`);
    expect(preview.body.preview).toEqual(bSeesA.body.user);

    // Custom adjust takes effect immediately (SHR-5)
    const custom = await a.agent.patch(`/api/friends/${b.user.userId}/sharing`).send({ visibleFields: ['phone'] });
    expect(custom.body.myRule.preset).toBe('CUSTOM');
    const bSeesACustom = await b.agent.get(`/api/users/${a.user.userId}`);
    expect(bSeesACustom.body.user.phone).toBe('+919999988888');
    expect(bSeesACustom.body.user.branch).toBeUndefined();

    // Removing friend revokes friendship & sharing rules immediately (FRD-1, SHR-5)
    expect((await a.agent.delete(`/api/friends/${b.user.userId}`)).status).toBe(200);
    expect((await a.agent.get('/api/friends')).body.friends).toHaveLength(0);
    expect((await a.agent.get(`/api/friends/${b.user.userId}/preview`)).status).toBe(404);
  });

  it('blocking removes an existing friendship and its sharing rules immediately', async () => {
    const a = await signup('blka@nitp.ac.in', 'Alice');
    const b = await signup('blkb@nitp.ac.in', 'Bob');
    const req = await a.agent.post('/api/friends/requests').send({ receiverId: b.user.userId });
    await b.agent.post(`/api/friends/requests/${req.body.request.id}/accept`);

    await a.agent.post('/api/safety/blocks').send({ userId: b.user.userId });
    expect((await a.agent.get('/api/friends')).body.friends).toHaveLength(0);
    expect((await b.agent.get('/api/friends')).body.friends).toHaveLength(0);
    expect((await a.agent.post('/api/friends/requests').send({ receiverId: b.user.userId })).status).toBe(404);
  });

  it('loads the latest chat messages and paginates older messages across tied timestamps', async () => {
    const a = await signup('pagea@nitp.ac.in', 'Alice');
    const b = await signup('pageb@nitp.ac.in', 'Bob');
    const friendRequest = await a.agent.post('/api/friends/requests').send({ receiverId: b.user.userId });
    await b.agent.post(`/api/friends/requests/${friendRequest.body.request.id}/accept`);
    const { body: { sessionId } } = await a.agent.post(`/api/chat/friends/${b.user.userId}/session`);
    const historyUrl = `/api/chat/sessions/${sessionId}/messages`;
    expect((await a.agent.get(historyUrl)).body).toEqual({ messages: [], nextBefore: null });

    const messageIds: string[] = [];
    for (let i = 0; i < 205; i += 1) {
      const message = await fakeDb.message.create({
        data: {
          sessionId,
          senderId: b.user.userId,
          body: `Message ${i}`,
          sentAt: new Date('2025-01-01T00:00:00Z'),
        },
      });
      messageIds.push(message.id);
    }
    messageIds.sort((a, b) => a.localeCompare(b));

    const readPage = async (expected: string[], before?: string) => {
      const response = await a.agent.get(historyUrl).query(before ? { before } : {});
      expect(response.status).toBe(200);
      expect(response.body.messages.map((m: { id: string }) => m.id)).toEqual(expected);
      return response.body.nextBefore;
    };

    const firstCursor = await readPage(messageIds.slice(105));
    expect(firstCursor).toBe(messageIds[105]);
    const secondCursor = await readPage(messageIds.slice(5, 105), firstCursor);
    expect(secondCursor).toBe(messageIds[5]);
    expect(await readPage(messageIds.slice(0, 5), secondCursor)).toBeNull();
    expect((await a.agent.get(historyUrl).query({ before: 'missing' })).status).toBe(400);
  });

  it('delivers friend messages in real time over WebSocket, ordered, with unread counts and reconnect catch-up (M3)', async () => {
    const a = await signup('ws1@nitp.ac.in', 'Aarav');
    const b = await signup('ws2@nitp.ac.in', 'Bhavna');
    const c = await signup('ws3@nitp.ac.in', 'Outsider');

    // Non-friend cannot start a chat session
    expect((await a.agent.post(`/api/chat/friends/${c.user.userId}/session`)).status).toBe(403);

    const reqAB = await a.agent.post('/api/friends/requests').send({ receiverId: b.user.userId });
    await b.agent.post(`/api/friends/requests/${reqAB.body.request.id}/accept`);

    const s1 = await a.agent.post(`/api/chat/friends/${b.user.userId}/session`);
    const s2 = await b.agent.post(`/api/chat/friends/${a.user.userId}/session`);
    expect(s1.body.sessionId).toBe(s2.body.sessionId);
    const sessionId = s1.body.sessionId;

    // Outsider cannot read messages
    expect((await c.agent.get(`/api/chat/sessions/${sessionId}/messages`)).status).toBe(403);

    // Mount HTTP + WS server for real-time test
    const chatHub = createChatHub(fakeDb);
    const liveApp = createApp({
      db: fakeDb,
      chatHub,
      emailService: { sendOtp: async () => {}, sendSecurityNotice: async () => {} },
      enableRateLimits: false,
    });
    const server = http.createServer(liveApp);
    chatHub.attach(server);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as { port: number }).port;

    const wsB = new WebSocket(`ws://127.0.0.1:${port}/ws`, { headers: { Cookie: b.cookie } });
    const receivedByB: any[] = [];
    await new Promise<void>((resolve) => {
      wsB.on('message', (raw) => {
        const evt = JSON.parse(raw.toString());
        if (evt.type === 'connected') resolve();
        if (evt.type === 'message') receivedByB.push(evt.message);
      });
    });

    const wsA = new WebSocket(`ws://127.0.0.1:${port}/ws`, { headers: { Cookie: a.cookie } });
    await new Promise<void>((resolve) => {
      wsA.on('message', (raw) => {
        if (JSON.parse(raw.toString()).type === 'connected') resolve();
      });
    });

    const gotTwo = new Promise<void>((resolve) => {
      const check = () => {
        if (receivedByB.length === 2) resolve();
        else setTimeout(check, 10);
      };
      check();
    });

    const aliceDevice = await testDevice(a.agent, '/api/chat/devices');
    const bobDevice = await testDevice(b.agent, '/api/chat/devices');
    const payloads = await Promise.all(['First message', 'Second message'].map((text) =>
      encryptedPayload(sessionId, text, aliceDevice, bobDevice)
    ));
    for (const message of payloads) wsA.send(JSON.stringify({ type: 'send_message', sessionId, message }));
    await gotTwo;

    expect(receivedByB.map((m) => m.body)).toEqual(['', '']);
    expect(await Promise.all(receivedByB.map((message) => readEncrypted(message, bobDevice))))
      .toEqual(['First message', 'Second message']);
    expect(JSON.stringify(state.messages)).not.toContain('First message');

    // Unread notification count works (NOT-1)
    const convs = await b.agent.get('/api/chat/friends');
    expect(convs.body.conversations[0].unreadCount).toBe(2);

    // Reconnect catch-up with ?after= cursor returns messages >= timestamp (MSG-1)
    const catchUp = await b.agent.get(`/api/chat/sessions/${sessionId}/messages?after=${encodeURIComponent(receivedByB[0].sentAt)}`);
    expect(catchUp.body.messages.length).toBeGreaterThanOrEqual(2);

    // Marking read clears unread badge
    await b.agent.post(`/api/chat/sessions/${sessionId}/read`);
    const convsAfterRead = await b.agent.get('/api/chat/friends');
    expect(convsAfterRead.body.conversations[0].unreadCount).toBe(0);

    const historyPath = `/api/chat/sessions/${sessionId}/messages`;
    expect((await a.agent.post(historyPath).send({ body: 'Plaintext is rejected' })).status).toBe(400);
    const oneTime = await a.agent.post(historyPath).send(
      await encryptedPayload(sessionId, 'Open only once', aliceDevice, bobDevice, true),
    );
    expect(oneTime.status).toBe(201);
    expect(oneTime.body.message.sealed).toBeUndefined();
    const viewPath = `${historyPath}/${oneTime.body.message.id}/view`;
    const beforeView = await b.agent.get(historyPath);
    expect(beforeView.body.messages.find((m: any) => m.id === oneTime.body.message.id).sealed).toBeUndefined();
    expect((await a.agent.post(viewPath).send({ deviceId: aliceDevice.id })).status).toBe(410);
    const claims = await Promise.all([
      b.agent.post(viewPath).send({ deviceId: bobDevice.id }),
      b.agent.post(viewPath).send({ deviceId: bobDevice.id }),
    ]);
    expect(claims.map(({ status }) => status).sort()).toEqual([200, 410]);
    const opened = claims.find(({ status }) => status === 200)!;
    expect(await readEncrypted(opened.body.message, bobDevice)).toBe('Open only once');
    expect(state.messages.find((message) => message.id === oneTime.body.message.id)?.body).toBe('');

    const first = state.messages.find((message) => message.id === receivedByB[0].id)!;
    first.expiresAt = new Date(Date.now() - 1000);
    expect((await b.agent.get(historyPath)).body.messages.some((m: any) => m.id === first.id)).toBe(false);
    await purgeExpiredMessages(fakeDb);
    expect(state.messages.some((message) => message.id === first.id)).toBe(false);

    // Blocking immediately stops further message history access & sending
    await a.agent.post('/api/safety/blocks').send({ userId: b.user.userId });
    expect((await b.agent.get(`/api/chat/sessions/${sessionId}/messages`)).status).toBe(403);
    expect((await a.agent.post(`/api/chat/sessions/${sessionId}/messages`).send({ body: 'Nope' })).status).toBe(403);

    wsA.close();
    wsB.close();
    chatHub.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('matches anonymous users mutually, hides identities until mutual reveal, filters text, blocks rematch, preserves reported logs, and audits admin access (M4)', async () => {
    vi.stubEnv('REPORT_EVIDENCE_KEY', '6b'.repeat(32));
    const w = await signup('anonw@nitp.ac.in', 'Woman User');
    const m = await signup('anonm@nitp.ac.in', 'Man User');
    const admin = await signup('anonadm@nitp.ac.in', 'Mod');
    state.users.find((u) => u.email === 'anonadm@nitp.ac.in')!.role = 'ADMIN';

    await w.agent.patch('/api/profile/me').send({ gender: 'WOMAN' });
    await m.agent.patch('/api/profile/me').send({ gender: 'MAN' });

    // Incompatible preferences do not match (ANO-2)
    expect((await w.agent.post('/api/anonymous/join').send({ preference: 'WOMAN' })).body.status).toBe('WAITING');
    expect((await m.agent.post('/api/anonymous/join').send({ preference: 'WOMAN' })).body.status).toBe('WAITING');

    // Update woman preference to MAN -> matches mutually
    await w.agent.delete('/api/anonymous/queue');
    const matched = await w.agent.post('/api/anonymous/join').send({ preference: 'MAN' });
    expect(matched.body.status).toBe('MATCHED');
    const sessionId = matched.body.sessionId;

    // Neither side receives identity before mutual reveal (ANO-3)
    const statusW = await w.agent.get('/api/anonymous/status');
    expect(statusW.body.partnerIdentity).toBeNull();
    expect(JSON.stringify(statusW.body)).not.toContain('Man User');

    // Text filter masks phone numbers & abusive words (ANO-5)
    const womanDevice = await testDevice(w.agent, `/api/anonymous/sessions/${sessionId}/devices`);
    const manDevice = await testDevice(m.agent, `/api/anonymous/sessions/${sessionId}/devices`);
    const filtered = filterAnonymousText('Call 9876543210 you idiot');
    const msg = await w.agent.post(`/api/anonymous/sessions/${sessionId}/messages`).send(
      await encryptedPayload(sessionId, filtered.text, womanDevice, manDevice),
    );
    expect(msg.status).toBe(201);
    expect(msg.body.message.body).toBe('');
    expect(msg.body.message.from).toBe('ME');

    const statusM = await m.agent.get('/api/anonymous/status');
    expect(statusM.body.messages[0].from).toBe('PARTNER');
    expect(await readEncrypted(statusM.body.messages[0], manDevice)).toContain('[phone removed]');

    // One-sided reveal stays hidden; both reveal exposes identities (ANO-7)
    const r1 = await w.agent.post(`/api/anonymous/sessions/${sessionId}/reveal`);
    expect(r1.body.partnerIdentity).toBeNull();
    const r2 = await m.agent.post(`/api/anonymous/sessions/${sessionId}/reveal`);
    expect(r2.body.partnerIdentity.name).toBe('Woman User');

    // Moderators cannot open an active, unreported encrypted conversation.
    expect((await admin.agent.get(`/api/admin/anonymous-sessions/${sessionId}`)).status).toBe(404);

    // Reporting puts session underHold so retention purge preserves it (ANO-9)
    const salt = (await readEncryptedPayload(statusM.body.messages[0], manDevice)).slice(0, 64);
    const forged = await m.agent.post(`/api/anonymous/sessions/${sessionId}/report`).send({
      category: 'HARASSMENT',
      evidence: [{ id: msg.body.message.id, body: 'Altered evidence', salt }],
    });
    expect(forged.status).toBe(409);
    const rep = await m.agent.post(`/api/anonymous/sessions/${sessionId}/report`).send({
      category: 'HARASSMENT',
      alsoBlock: true,
      evidence: [{ id: msg.body.message.id, body: filtered.text, salt }],
    });
    expect(rep.status).toBe(201);
    const report = state.reports.at(-1)!;
    expect(report.evidence).toBeTruthy();
    expect(report.evidence).not.toContain(filtered.text);
    state.messages.find((message) => message.id === msg.body.message.id)!.expiresAt = new Date(Date.now() - 1000);
    await purgeExpiredMessages(fakeDb);
    expect(state.messages.some((message) => message.id === msg.body.message.id)).toBe(false);
    const evidence = await admin.agent.get(`/api/admin/reports/${report.id}`);
    expect(evidence.status).toBe(200);
    expect(evidence.body.evidence).toEqual([{ id: msg.body.message.id, body: filtered.text }]);
    expect(state.auditLogs.some((entry) => entry.action === 'VIEW_REPORT')).toBe(true);

    const purge = await admin.agent.post('/api/admin/anonymous/purge');
    expect(purge.body.deletedCount).toBe(0);

    // Blocked users are never rematched (ANO-6)
    await w.agent.post('/api/anonymous/join').send({ preference: 'ANYONE' });
    const retryM = await m.agent.post('/api/anonymous/join').send({ preference: 'ANYONE' });
    expect(retryM.body.status).toBe('WAITING');
  });

  it('enforces secret crush max 5, creates exactly one match concurrently, respects email opt-out, and notifies both (M5)', async () => {
    const noticeEmails: string[] = [];
    const fake = createFakeDb();
    const localOtps = new Map<string, string>();
    const localApp = createApp({
      db: fake.db,
      emailService: {
        sendOtp: async (to, code) => { localOtps.set(to, code); },
        sendSecurityNotice: async (to) => { noticeEmails.push(to); },
      },
      enableRateLimits: true,
    });

    const mkUser = async (email: string, name: string) => {
      await request(localApp).post('/api/auth/signup/request-code').send({
        email, name, dateOfBirth: '2003-01-01', acceptTerms: true, acceptPrivacy: true,
      });
      const agent = request.agent(localApp);
      const v = await agent.post('/api/auth/verify-code').send({
        email, purpose: 'SIGNUP', code: localOtps.get(email)!,
      });
      return { agent, id: v.body.user.userId as string };
    };

    const a = await mkUser('ca@nitp.ac.in', 'Aarav');
    const b = await mkUser('cb@nitp.ac.in', 'Bhavna');

    // B turns off email notifications (NOT-2)
    await b.agent.patch('/api/profile/me').send({ emailNotificationsEnabled: false });

    // Simultaneous mutual choices create EXACTLY ONE match (CRU-3)
    const [resA, resB] = await Promise.all([
      a.agent.post('/api/crushes').send({ toUserId: b.id }),
      b.agent.post('/api/crushes').send({ toUserId: a.id }),
    ]);
    expect([resA.status, resB.status]).toEqual([201, 201]);
    expect(fake.state.matches).toHaveLength(1);

    // Only A receives email (B opted out); both get in-app MUTUAL_CRUSH notifications (NOT-1, NOT-2)
    expect(noticeEmails).toEqual(['ca@nitp.ac.in']);
    const notifA = await a.agent.get('/api/notifications');
    const notifB = await b.agent.get('/api/notifications');
    expect(notifA.body.notifications.some((n: any) => n.type === 'MUTUAL_CRUSH')).toBe(true);
    expect(notifB.body.notifications.some((n: any) => n.type === 'MUTUAL_CRUSH')).toBe(true);

    // Mark all read clears unread count
    await a.agent.post('/api/notifications/read-all');
    expect((await a.agent.get('/api/notifications')).body.unreadCount).toBe(0);

    // One-sided crush stays invisible to the target (CRU-1, CRU-2)
    const c = await mkUser('cc@nitp.ac.in', 'Chirag');
    await a.agent.post('/api/crushes').send({ toUserId: c.id });
    expect((await c.agent.get('/api/crushes')).body.crushes).toHaveLength(0);
    expect((await c.agent.get('/api/crushes')).body.matches).toHaveLength(0);

    // 24h edit limit blocks probing beyond 5 changes (CRU-4)
    const extra = await mkUser('cd@nitp.ac.in', 'Diya');
    const extra2 = await mkUser('ce@nitp.ac.in', 'Esha');
    const extra3 = await mkUser('cf@nitp.ac.in', 'Farhan');
    const extra4 = await mkUser('cg@nitp.ac.in', 'Gaurav');
    await a.agent.post('/api/crushes').send({ toUserId: extra.id });
    await a.agent.post('/api/crushes').send({ toUserId: extra2.id });
    await a.agent.post('/api/crushes').send({ toUserId: extra3.id });
    const sixth = await a.agent.post('/api/crushes').send({ toUserId: extra4.id });
    // Either MAX_CRUSHES (5) or CRUSH_RATE_LIMITED (5/24h) blocks the 6th add
    expect([400, 429]).toContain(sixth.status);
  });

  it('authenticates WebSockets with a single-use ws-ticket and rejects reuse', async () => {
    const u = await signup('wst@nitp.ac.in', 'Ticket User');
    const chatHub = createChatHub(fakeDb);
    const liveApp = createApp({
      db: fakeDb,
      chatHub,
      emailService: { sendOtp: async () => {}, sendSecurityNotice: async () => {} },
      enableRateLimits: false,
    });
    const server = http.createServer(liveApp);
    chatHub.attach(server);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as { port: number }).port;

    const ticketRes = await request(liveApp)
      .post('/api/auth/ws-ticket')
      .set('Cookie', u.cookie);
    expect(ticketRes.status).toBe(200);
    const ticket = ticketRes.body.ticket as string;

    // First connection with ticket succeeds
    const ws1 = new WebSocket(`ws://127.0.0.1:${port}/ws?ticket=${encodeURIComponent(ticket)}`);
    const connected = await new Promise<boolean>((resolve) => {
      ws1.on('message', (raw) => resolve(JSON.parse(raw.toString()).type === 'connected'));
      ws1.on('close', () => resolve(false));
    });
    expect(connected).toBe(true);
    ws1.close();

    // Reusing the same ticket fails with close code 4401
    const ws2 = new WebSocket(`ws://127.0.0.1:${port}/ws?ticket=${encodeURIComponent(ticket)}`);
    const closeCode = await new Promise<number>((resolve) => ws2.on('close', (code) => resolve(code)));
    expect(closeCode).toBe(4401);

    chatHub.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });
});
