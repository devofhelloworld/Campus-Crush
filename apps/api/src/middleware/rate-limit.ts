import rateLimit from 'express-rate-limit';

export function createOtpRequestLimiter(enabled: boolean = true) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => !enabled,
    message: {
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many code requests. Please wait 15 minutes and try again.',
      },
    },
  });
}

export function createOtpVerifyLimiter(enabled: boolean = true) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => !enabled,
    message: {
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many verification attempts. Please wait and try again.',
      },
    },
  });
}

export function createApiLimiter(enabled: boolean = true) {
  return rateLimit({
    windowMs: 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => !enabled,
    message: {
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many requests. Please slow down.',
      },
    },
  });
}
