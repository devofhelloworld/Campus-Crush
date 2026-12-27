import type { Request, Response, NextFunction } from 'express';
import { env } from '../config/env';
import { HttpError } from './error';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF protection (NFR-5) complementing SameSite=Lax HttpOnly cookies:
 * Rejects state-changing requests whose Origin (when present) is not in the allowlist.
 */
export function csrfOriginCheck(req: Request, _res: Response, next: NextFunction): void {
  if (SAFE_METHODS.has(req.method)) {
    next();
    return;
  }

  const originHeader = req.get('origin');
  if (originHeader) {
    const normalized = originHeader.replace(/\/$/, '');
    if (!env.allowedOrigins.includes(normalized)) {
      next(new HttpError(403, 'CSRF_ORIGIN_REJECTED', 'Cross-origin request denied.'));
      return;
    }
  }

  next();
}
