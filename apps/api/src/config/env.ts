import 'dotenv/config';

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

const otpSecret = process.env.OTP_SECRET || (isProduction ? '' : 'dev-only-insecure-otp-secret-change-in-prod');
if (isProduction && (!otpSecret || otpSecret.length < 32 || otpSecret.includes('change-me'))) {
  throw new Error('OTP_SECRET must be set to a strong random secret (32+ chars) in production.');
}

export const env = {
  nodeEnv,
  isProduction,
  port: Number(process.env.PORT || 4000),
  webOrigin: process.env.WEB_ORIGIN || 'http://localhost:3000',
  allowedOrigins: (process.env.WEB_ORIGIN || 'http://localhost:3000')
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean),
  otpSecret,
  sessionCookieName: process.env.SESSION_COOKIE_NAME || 'cc_session',
  sessionTtlHours: Number(process.env.SESSION_TTL_HOURS || 168),
  emailProvider: (process.env.EMAIL_PROVIDER || 'console') as 'console' | 'smtp',
  emailFrom: process.env.EMAIL_FROM || 'Campus Crush <no-reply@campuscrush.local>',
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
  },
};
