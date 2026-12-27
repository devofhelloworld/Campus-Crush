import crypto from 'crypto';

/** Generates a cryptographically secure 6-digit numeric OTP. */
export function generateOtpCode(): string {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
}

export function generateSalt(): string {
  return crypto.randomBytes(16).toString('hex');
}

/** Hashes an OTP code using HMAC-SHA256 with server secret + per-code random salt. */
export function hashOtpCode(code: string, salt: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(`${salt}:${code}`).digest('hex');
}

/** Constant-time verification of an OTP code against its stored hash. */
export function verifyOtpCode(
  code: string,
  salt: string,
  expectedHash: string,
  secret: string
): boolean {
  const actual = Buffer.from(hashOtpCode(code, salt, secret), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

/** Generates a 32-byte random opaque session token (base64url). */
export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

/** SHA-256 hash of a session token stored in the database. */
export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}
