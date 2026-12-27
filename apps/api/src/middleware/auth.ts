import type { Request, Response, NextFunction } from 'express';
import type { PrismaClient } from '@prisma/client';
import type { UserRole, UserStatus } from '@campus-crush/shared';
import { env } from '../config/env';
import { hashSessionToken } from '../lib/crypto';
import { HttpError } from './error';

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  campusId: string;
  sessionId: string;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthenticatedUser;
    }
  }
}

export function createAuthMiddleware(db: PrismaClient) {
  const requireAuth = async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const rawToken = req.cookies?.[env.sessionCookieName] as string | undefined;
      if (!rawToken) {
        throw new HttpError(401, 'UNAUTHORIZED', 'Please sign in to continue.');
      }

      const tokenHash = hashSessionToken(rawToken);
      const session = await db.session.findUnique({
        where: { tokenHash },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              role: true,
              status: true,
              campusId: true,
            },
          },
        },
      });

      if (!session || session.expiresAt.getTime() <= Date.now()) {
        if (session) {
          await db.session.delete({ where: { id: session.id } }).catch(() => {});
        }
        throw new HttpError(401, 'SESSION_EXPIRED', 'Your session has expired. Please sign in again.');
      }

      if (session.user.status === 'SUSPENDED') {
        await db.session.deleteMany({ where: { userId: session.user.id } }).catch(() => {});
        throw new HttpError(403, 'ACCOUNT_SUSPENDED', 'This account has been suspended.');
      }

      req.authUser = {
        id: session.user.id,
        email: session.user.email,
        role: session.user.role,
        status: session.user.status,
        campusId: session.user.campusId,
        sessionId: session.id,
      };

      next();
    } catch (err) {
      next(err);
    }
  };

  const requireAdmin = async (req: Request, res: Response, next: NextFunction) => {
    await requireAuth(req, res, (err?: unknown) => {
      if (err) {
        next(err);
        return;
      }
      if (req.authUser?.role !== 'ADMIN') {
        next(new HttpError(403, 'FORBIDDEN', 'Admin access required.'));
        return;
      }
      next();
    });
  };

  return { requireAuth, requireAdmin };
}
