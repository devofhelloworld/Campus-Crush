import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { PrismaClient } from '@prisma/client';
import { createApp } from '../src/app';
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
  const reports: any[] = [];
  const warnings: any[] = [];
  const auditLogs: any[] = [];

  const attachUser = (u: any) => ({
    ...u,
    campus: campuses.find((c) => c.id === u.campusId),
    profile: profiles.find((p) => p.userId === u.id) || null,
    _count: { warningsReceived: warnings.filter((w) => w.userId === u.id).length },
  });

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

  return { db: db as PrismaClient, state: { users, profiles, otps, sessions, reports, auditLogs, blocks } };
}

describe('Campus Crush M1 API', () => {
  let app: ReturnType<typeof createApp>;
  let sentOtps: Map<string, string>;
  let state: ReturnType<typeof createFakeDb>['state'];

  beforeEach(() => {
    sentOtps = new Map();
    const fake = createFakeDb();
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
    return { agent, user: verRes.body.user };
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
});
