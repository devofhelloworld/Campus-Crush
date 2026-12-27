import { Router } from 'express';
import type { PrismaClient, Prisma } from '@prisma/client';
import {
  CONSENT_VERSION,
  OTP_MAX_ATTEMPTS,
  OTP_TTL_MINUTES,
  type OwnProfileDTO,
  type SocialLinks,
  type ProfileFieldName,
} from '@campus-crush/shared';
import { env } from '../config/env';
import {
  generateOtpCode,
  generateSalt,
  generateSessionToken,
  hashOtpCode,
  hashSessionToken,
  verifyOtpCode,
} from '../lib/crypto';
import { isAtLeastMinimumAge, parseIsoDateOnly } from '../lib/age';
import type { EmailService } from '../lib/email';
import {
  deleteAccountSchema,
  extractEmailDomain,
  loginRequestSchema,
  normalizeEmail,
  signupRequestSchema,
  verifyOtpSchema,
} from '../lib/validation';
import { asyncHandler, HttpError } from '../middleware/error';
import { createOtpRequestLimiter, createOtpVerifyLimiter } from '../middleware/rate-limit';
import type { RequestHandler } from 'express';

interface PendingSignupPayload {
  name: string;
  dateOfBirth: string;
  consentVersion: string;
}

export function formatOwnProfile(user: {
  id: string;
  email: string;
  role: OwnProfileDTO['role'];
  status: OwnProfileDTO['status'];
  emailNotificationsEnabled: boolean;
  createdAt: Date;
  updatedAt: Date;
  campus: { id: string; name: string; city: string; emailDomain: string };
  profile: {
    name: string;
    photoUrl: string | null;
    branch: string | null;
    year: number | null;
    interests: string[];
    bio: string | null;
    phone: string | null;
    socialLinks: unknown;
    gender: OwnProfileDTO['gender'];
    isSearchable: boolean;
    visibleFields: string[];
    updatedAt: Date;
  } | null;
}): OwnProfileDTO {
  const p = user.profile;
  return {
    userId: user.id,
    email: user.email,
    role: user.role,
    status: user.status,
    campus: user.campus,
    name: p?.name ?? '',
    photoUrl: p?.photoUrl ?? null,
    branch: p?.branch ?? null,
    year: p?.year ?? null,
    interests: p?.interests ?? [],
    bio: p?.bio ?? null,
    phone: p?.phone ?? null,
    socialLinks: ((p?.socialLinks as SocialLinks | null) ?? {}),
    gender: p?.gender ?? null,
    isSearchable: p?.isSearchable ?? true,
    visibleFields: (p?.visibleFields ?? []) as ProfileFieldName[],
    emailNotificationsEnabled: user.emailNotificationsEnabled,
    createdAt: user.createdAt.toISOString(),
    updatedAt: (p?.updatedAt ?? user.updatedAt).toISOString(),
  };
}

function setSessionCookie(res: import('express').Response, token: string): void {
  res.cookie(env.sessionCookieName, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProduction,
    maxAge: env.sessionTtlHours * 60 * 60 * 1000,
    path: '/',
  });
}

function clearSessionCookie(res: import('express').Response): void {
  res.clearCookie(env.sessionCookieName, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProduction,
    path: '/',
  });
}

export function createAuthRouter(
  db: PrismaClient,
  emailService: EmailService,
  requireAuth: RequestHandler,
  enableRateLimits: boolean
) {
  const router = Router();
  const otpReqLimiter = createOtpRequestLimiter(enableRateLimits);
  const otpVerifyLimiter = createOtpVerifyLimiter(enableRateLimits);

  // AUTH-1, AUTH-2, AUTH-4, AUTH-5: Validate eligibility & send 10-min OTP before creating user.
  router.post(
    '/auth/signup/request-code',
    otpReqLimiter,
    asyncHandler(async (req, res) => {
      const input = signupRequestSchema.parse(req.body);
      const email = normalizeEmail(input.email);
      const domain = extractEmailDomain(email);

      if (!domain) {
        throw new HttpError(400, 'INVALID_EMAIL', 'Enter a valid college email address.');
      }

      const campus = await db.campus.findUnique({ where: { emailDomain: domain } });
      if (!campus || !campus.isApproved) {
        throw new HttpError(
          403,
          'UNAPPROVED_DOMAIN',
          'Only email addresses from an approved campus domain can register.'
        );
      }

      const dob = parseIsoDateOnly(input.dateOfBirth);
      if (!dob || !isAtLeastMinimumAge(dob)) {
        throw new HttpError(
          403,
          'UNDERAGE',
          'You must be 18 or older to register on Campus Crush.'
        );
      }

      const existing = await db.user.findUnique({ where: { email }, select: { id: true } });
      if (existing) {
        throw new HttpError(409, 'EMAIL_EXISTS', 'An account with this email already exists. Please log in.');
      }

      const code = generateOtpCode();
      const salt = generateSalt();
      const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);
      const pendingPayload: PendingSignupPayload = {
        name: input.name,
        dateOfBirth: input.dateOfBirth,
        consentVersion: CONSENT_VERSION,
      };

      await db.$transaction([
        db.emailOtp.updateMany({
          where: { email, purpose: 'SIGNUP', consumedAt: null },
          data: { consumedAt: new Date() },
        }),
        db.emailOtp.create({
          data: {
            email,
            purpose: 'SIGNUP',
            codeHash: hashOtpCode(code, salt, env.otpSecret),
            salt,
            maxAttempts: OTP_MAX_ATTEMPTS,
            pendingPayload: pendingPayload as unknown as Prisma.InputJsonValue,
            expiresAt,
          },
        }),
      ]);

      await emailService.sendOtp(email, code, 'SIGNUP');

      res.status(200).json({
        message: 'Verification code sent to your college email.',
        campus: { name: campus.name, city: campus.city, emailDomain: campus.emailDomain },
        expiresInMinutes: OTP_TTL_MINUTES,
      });
    })
  );

  // AUTH-6: Passwordless login / access reset via college email OTP (no account enumeration).
  router.post(
    '/auth/login/request-code',
    otpReqLimiter,
    asyncHandler(async (req, res) => {
      const input = loginRequestSchema.parse(req.body);
      const email = normalizeEmail(input.email);

      const user = await db.user.findUnique({
        where: { email },
        select: { id: true, status: true },
      });

      if (user && user.status !== 'SUSPENDED') {
        const code = generateOtpCode();
        const salt = generateSalt();
        const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

        await db.$transaction([
          db.emailOtp.updateMany({
            where: { email, purpose: 'LOGIN', consumedAt: null },
            data: { consumedAt: new Date() },
          }),
          db.emailOtp.create({
            data: {
              email,
              purpose: 'LOGIN',
              codeHash: hashOtpCode(code, salt, env.otpSecret),
              salt,
              maxAttempts: OTP_MAX_ATTEMPTS,
              expiresAt,
            },
          }),
        ]);

        await emailService.sendOtp(email, code, 'LOGIN');
      }

      res.status(200).json({
        message: 'If an eligible account exists for this email, a sign-in code has been sent.',
        expiresInMinutes: OTP_TTL_MINUTES,
      });
    })
  );

  // AUTH-2, AUTH-3, AUTH-5, NFR-4: Verify hashed OTP and create session (and user on SIGNUP).
  router.post(
    '/auth/verify-code',
    otpVerifyLimiter,
    asyncHandler(async (req, res) => {
      const input = verifyOtpSchema.parse(req.body);
      const email = normalizeEmail(input.email);

      const otp = await db.emailOtp.findFirst({
        where: { email, purpose: input.purpose, consumedAt: null },
        orderBy: { createdAt: 'desc' },
      });

      if (!otp || otp.expiresAt.getTime() <= Date.now()) {
        throw new HttpError(400, 'OTP_EXPIRED', 'Code is invalid or expired. Request a new code.');
      }

      if (otp.attempts >= otp.maxAttempts) {
        await db.emailOtp.update({ where: { id: otp.id }, data: { consumedAt: new Date() } });
        throw new HttpError(429, 'OTP_LOCKED', 'Too many wrong attempts. Request a new code.');
      }

      const valid = verifyOtpCode(input.code, otp.salt, otp.codeHash, env.otpSecret);
      if (!valid) {
        const nextAttempts = otp.attempts + 1;
        await db.emailOtp.update({
          where: { id: otp.id },
          data: {
            attempts: nextAttempts,
            ...(nextAttempts >= otp.maxAttempts ? { consumedAt: new Date() } : {}),
          },
        });
        throw new HttpError(400, 'OTP_INVALID', 'Incorrect verification code.');
      }

      const rawToken = generateSessionToken();
      const tokenHash = hashSessionToken(rawToken);
      const sessionExpiresAt = new Date(Date.now() + env.sessionTtlHours * 60 * 60 * 1000);
      const now = new Date();

      const fullUser = await db.$transaction(async (tx) => {
        await tx.emailOtp.update({ where: { id: otp.id }, data: { consumedAt: now } });

        let userId: string;

        if (input.purpose === 'SIGNUP') {
          const domain = extractEmailDomain(email);
          const campus = domain ? await tx.campus.findUnique({ where: { emailDomain: domain } }) : null;
          if (!campus || !campus.isApproved) {
            throw new HttpError(403, 'UNAPPROVED_DOMAIN', 'Campus domain is not approved.');
          }

          const payload = otp.pendingPayload as PendingSignupPayload | null;
          const dob = payload ? parseIsoDateOnly(payload.dateOfBirth) : null;
          if (!payload || !dob || !isAtLeastMinimumAge(dob)) {
            throw new HttpError(403, 'INVALID_SIGNUP', 'Signup verification failed. Please restart.');
          }

          const created = await tx.user.create({
            data: {
              email,
              campusId: campus.id,
              role: 'STUDENT',
              status: 'ACTIVE',
              dateOfBirth: dob,
              termsAcceptedAt: now,
              privacyAcceptedAt: now,
              consentVersion: payload.consentVersion,
              profile: {
                create: {
                  name: payload.name,
                  isSearchable: true,
                  visibleFields: [], // PRO-2: optional fields hidden by default
                },
              },
            },
            select: { id: true },
          });
          userId = created.id;
        } else {
          const existing = await tx.user.findUnique({
            where: { email },
            select: { id: true, status: true },
          });
          if (!existing) {
            throw new HttpError(400, 'OTP_INVALID', 'Invalid or expired code.');
          }
          if (existing.status === 'SUSPENDED') {
            throw new HttpError(403, 'ACCOUNT_SUSPENDED', 'This account has been suspended.');
          }
          userId = existing.id;
        }

        await tx.session.create({
          data: {
            userId,
            tokenHash,
            expiresAt: sessionExpiresAt,
            userAgent: req.get('user-agent')?.slice(0, 300) ?? null,
            ipAddress: req.ip ?? null,
          },
        });

        return tx.user.findUniqueOrThrow({
          where: { id: userId },
          include: {
            campus: { select: { id: true, name: true, city: true, emailDomain: true } },
            profile: true,
          },
        });
      });

      setSessionCookie(res, rawToken);
      res.status(input.purpose === 'SIGNUP' ? 201 : 200).json({ user: formatOwnProfile(fullUser) });
    })
  );

  router.post(
    '/auth/logout',
    asyncHandler(async (req, res) => {
      const rawToken = req.cookies?.[env.sessionCookieName] as string | undefined;
      if (rawToken) {
        await db.session.deleteMany({ where: { tokenHash: hashSessionToken(rawToken) } });
      }
      clearSessionCookie(res);
      res.json({ message: 'Signed out.' });
    })
  );

  router.get(
    '/auth/me',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = await db.user.findUniqueOrThrow({
        where: { id: req.authUser!.id },
        include: {
          campus: { select: { id: true, name: true, city: true, emailDomain: true } },
          profile: true,
        },
      });
      res.json({ user: formatOwnProfile(user) });
    })
  );

  // AUTH-7: Delete account and personal data cleanly.
  router.delete(
    '/auth/account',
    requireAuth,
    asyncHandler(async (req, res) => {
      deleteAccountSchema.parse(req.body);
      const { id, email } = req.authUser!;

      await db.$transaction([
        db.emailOtp.deleteMany({ where: { email } }),
        db.user.delete({ where: { id } }),
      ]);

      clearSessionCookie(res);
      res.json({ message: 'Your account and personal data have been deleted.' });
    })
  );

  return router;
}
