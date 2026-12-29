import { Router, type RequestHandler } from 'express';
import type { PrismaClient, ReportStatus } from '@prisma/client';
import { recordAuditLog } from '../lib/audit';
import { purgeExpiredAnonymousChats } from '../lib/anon-match';
import { openEvidence } from '../lib/report-evidence';
import type { EmailService } from '../lib/email';
import {
  adminCreateCampusSchema,
  adminSuspendUserSchema,
  adminUpdateCampusSchema,
  adminUpdateReportSchema,
  adminWarnUserSchema,
} from '../lib/validation';
import { asyncHandler, HttpError } from '../middleware/error';

export function createAdminRouter(
  db: PrismaClient,
  emailService: EmailService,
  requireAdmin: RequestHandler
) {
  const router = Router();
  router.use('/admin', requireAdmin);

  // Reports queue (urgent first, then newest)
  router.get(
    '/admin/reports',
    asyncHandler(async (req, res) => {
      const status = typeof req.query.status === 'string' ? (req.query.status as ReportStatus) : undefined;
      const urgentOnly = req.query.urgent === 'true';

      const reports = await db.report.findMany({
        where: {
          ...(status ? { status } : {}),
          ...(urgentOnly ? { isUrgent: true } : {}),
        },
        include: {
          reporter: { select: { id: true, email: true, profile: { select: { name: true } } } },
        },
        orderBy: [{ isUrgent: 'desc' }, { createdAt: 'desc' }],
        take: 100,
      });

      res.json({ reports: reports.map(({ evidence, ...report }) => ({ ...report, hasEvidence: Boolean(evidence) })) });
    })
  );

  // SAF-4: Record audit log when an admin inspects report details.
  router.get(
    '/admin/reports/:id',
    asyncHandler(async (req, res) => {
      const report = await db.report.findUnique({
        where: { id: req.params.id },
        include: {
          reporter: { select: { id: true, email: true, profile: { select: { name: true } } } },
          resolvedBy: { select: { id: true, email: true } },
        },
      });
      if (!report) {
        throw new HttpError(404, 'NOT_FOUND', 'Report not found.');
      }

      await recordAuditLog(db, {
        adminId: req.authUser!.id,
        action: 'VIEW_REPORT',
        targetType: 'REPORT',
        targetId: report.id,
      });

      const { evidence, ...details } = report;
      res.set('Cache-Control', 'no-store').json({ report: details, evidence: evidence ? openEvidence(evidence, report.id) : [] });
    })
  );

  router.patch(
    '/admin/reports/:id',
    asyncHandler(async (req, res) => {
      const input = adminUpdateReportSchema.parse(req.body);
      const existing = await db.report.findUnique({ where: { id: req.params.id }, select: { id: true } });
      if (!existing) {
        throw new HttpError(404, 'NOT_FOUND', 'Report not found.');
      }

      const isClosing = input.status === 'RESOLVED' || input.status === 'DISMISSED';

      const report = await db.$transaction(async (tx) => {
        const updated = await tx.report.update({
          where: { id: existing.id },
          data: {
            status: input.status,
            resolutionNote: input.resolutionNote ?? undefined,
            resolvedById: isClosing ? req.authUser!.id : undefined,
            resolvedAt: isClosing ? new Date() : undefined,
          },
        });
        await recordAuditLog(tx, {
          adminId: req.authUser!.id,
          action: 'UPDATE_REPORT',
          targetType: 'REPORT',
          targetId: updated.id,
          metadata: { status: input.status },
        });
        return updated;
      });

      const { evidence, ...details } = report;
      res.json({ report: details, hasEvidence: Boolean(evidence) });
    })
  );

  // User moderation
  router.get(
    '/admin/users',
    asyncHandler(async (req, res) => {
      const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';
      const users = await db.user.findMany({
        where: q
          ? {
              OR: [
                { email: { contains: q, mode: 'insensitive' } },
                { profile: { name: { contains: q, mode: 'insensitive' } } },
              ],
            }
          : undefined,
        select: {
          id: true,
          email: true,
          role: true,
          status: true,
          suspendedReason: true,
          suspendedAt: true,
          createdAt: true,
          campus: { select: { name: true, emailDomain: true } },
          profile: { select: { name: true } },
          _count: { select: { warningsReceived: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });

      res.json({ users });
    })
  );

  router.post(
    '/admin/users/:id/warn',
    asyncHandler(async (req, res) => {
      const input = adminWarnUserSchema.parse(req.body);
      const target = await db.user.findUnique({
        where: { id: req.params.id },
        select: { id: true, email: true, status: true },
      });
      if (!target) {
        throw new HttpError(404, 'NOT_FOUND', 'User not found.');
      }

      const warning = await db.$transaction(async (tx) => {
        const created = await tx.warning.create({
          data: {
            userId: target.id,
            adminId: req.authUser!.id,
            reportId: input.reportId ?? null,
            reason: input.reason,
          },
        });
        if (target.status === 'ACTIVE') {
          await tx.user.update({ where: { id: target.id }, data: { status: 'WARNED' } });
        }
        await recordAuditLog(tx, {
          adminId: req.authUser!.id,
          action: 'WARN_USER',
          targetType: 'USER',
          targetId: target.id,
          metadata: { reason: input.reason, reportId: input.reportId ?? null },
        });
        return created;
      });

      await emailService
        .sendSecurityNotice(
          target.email,
          'Mutual moderation warning',
          `You have received a warning from moderation: ${input.reason}`
        )
        .catch(() => {});

      res.status(201).json({ warning });
    })
  );

  router.post(
    '/admin/users/:id/suspend',
    asyncHandler(async (req, res) => {
      const input = adminSuspendUserSchema.parse(req.body);
      if (req.params.id === req.authUser!.id) {
        throw new HttpError(400, 'INVALID_TARGET', 'You cannot suspend your own account.');
      }

      const target = await db.user.findUnique({
        where: { id: req.params.id },
        select: { id: true, email: true },
      });
      if (!target) {
        throw new HttpError(404, 'NOT_FOUND', 'User not found.');
      }

      await db.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: target.id },
          data: { status: 'SUSPENDED', suspendedReason: input.reason, suspendedAt: new Date() },
        });
        await tx.session.deleteMany({ where: { userId: target.id } });
        await recordAuditLog(tx, {
          adminId: req.authUser!.id,
          action: 'SUSPEND_USER',
          targetType: 'USER',
          targetId: target.id,
          metadata: { reason: input.reason },
        });
      });

      res.json({ message: 'User suspended and active sessions revoked.' });
    })
  );

  router.post(
    '/admin/users/:id/reactivate',
    asyncHandler(async (req, res) => {
      const target = await db.user.findUnique({ where: { id: req.params.id }, select: { id: true } });
      if (!target) {
        throw new HttpError(404, 'NOT_FOUND', 'User not found.');
      }

      await db.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: target.id },
          data: { status: 'ACTIVE', suspendedReason: null, suspendedAt: null },
        });
        await recordAuditLog(tx, {
          adminId: req.authUser!.id,
          action: 'REACTIVATE_USER',
          targetType: 'USER',
          targetId: target.id,
        });
      });

      res.json({ message: 'User reactivated.' });
    })
  );

  // Campus domain approval
  router.get(
    '/admin/campuses',
    asyncHandler(async (_req, res) => {
      const campuses = await db.campus.findMany({
        orderBy: [{ isApproved: 'desc' }, { name: 'asc' }],
        include: { _count: { select: { users: true } } },
      });
      res.json({ campuses });
    })
  );

  router.post(
    '/admin/campuses',
    asyncHandler(async (req, res) => {
      const input = adminCreateCampusSchema.parse(req.body);
      const exists = await db.campus.findUnique({ where: { emailDomain: input.emailDomain } });
      if (exists) {
        throw new HttpError(409, 'DOMAIN_EXISTS', 'A campus with this domain already exists.');
      }

      const campus = await db.$transaction(async (tx) => {
        const created = await tx.campus.create({
          data: {
            name: input.name,
            city: input.city,
            emailDomain: input.emailDomain,
            isApproved: input.isApproved ?? false,
          },
        });
        await recordAuditLog(tx, {
          adminId: req.authUser!.id,
          action: 'CREATE_CAMPUS',
          targetType: 'CAMPUS',
          targetId: created.id,
          metadata: { emailDomain: created.emailDomain, isApproved: created.isApproved },
        });
        return created;
      });

      res.status(201).json({ campus });
    })
  );

  router.patch(
    '/admin/campuses/:id',
    asyncHandler(async (req, res) => {
      const input = adminUpdateCampusSchema.parse(req.body);
      const existing = await db.campus.findUnique({ where: { id: req.params.id }, select: { id: true } });
      if (!existing) {
        throw new HttpError(404, 'NOT_FOUND', 'Campus not found.');
      }

      const campus = await db.$transaction(async (tx) => {
        const updated = await tx.campus.update({ where: { id: existing.id }, data: input });
        await recordAuditLog(tx, {
          adminId: req.authUser!.id,
          action: 'UPDATE_CAMPUS',
          targetType: 'CAMPUS',
          targetId: updated.id,
          metadata: input,
        });
        return updated;
      });

      res.json({ campus });
    })
  );

  // Immutable audit trail viewer
  router.get(
    '/admin/audit-logs',
    asyncHandler(async (_req, res) => {
      const logs = await db.auditLog.findMany({
        include: { admin: { select: { email: true, profile: { select: { name: true } } } } },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });
      res.json({ logs });
    })
  );

  // SAF-4 & ANO-4: Admin access to anonymous chat logs is always recorded in AuditLog.
  router.get(
    '/admin/anonymous-sessions/:id',
    asyncHandler(async (req, res) => {
      const session = await db.chatSession.findUnique({
        where: { id: req.params.id },
        include: {
          userA: { select: { id: true, email: true, profile: { select: { name: true } } } },
          userB: { select: { id: true, email: true, profile: { select: { name: true } } } },
          messages: {
            where: { OR: [{ encrypted: false }, { legacyEvidence: { not: null } }] },
            orderBy: [{ sentAt: 'asc' }, { id: 'asc' }],
          },
        },
      });
      if (!session || session.type !== 'ANONYMOUS' || !session.underHold) {
        throw new HttpError(404, 'NOT_FOUND', 'Anonymous session not found.');
      }

      await recordAuditLog(db, {
        adminId: req.authUser!.id,
        action: 'VIEW_ANON_CHAT_LOG',
        targetType: 'CHAT_SESSION',
        targetId: session.id,
      });

      const messages = session.messages.map(({ id, senderId, sentAt, legacyEvidence, body }) => ({
        id, senderId, sentAt, body: legacyEvidence ? openEvidence(legacyEvidence, id)[0]?.body ?? '' : body,
      }));
      res.set('Cache-Control', 'no-store').json({ session: { ...session, messages } });
    })
  );

  // ANO-9: Purge expired anonymous chat logs not under moderation/legal hold.
  router.post(
    '/admin/anonymous/purge',
    asyncHandler(async (req, res) => {
      const deleted = await purgeExpiredAnonymousChats(db);
      await recordAuditLog(db, {
        adminId: req.authUser!.id,
        action: 'PURGE_ANON_CHATS',
        targetType: 'CHAT_SESSION',
        metadata: { deletedCount: deleted },
      });
      res.json({ deletedCount: deleted });
    })
  );

  return router;
}
