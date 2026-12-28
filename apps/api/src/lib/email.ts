import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env';
import type { OtpPurpose } from '@campus-crush/shared';
import { OTP_TTL_MINUTES } from '@campus-crush/shared';

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
}

export interface EmailService {
  sendOtp(to: string, code: string, purpose: OtpPurpose): Promise<void>;
  sendSecurityNotice(to: string, subject: string, body: string): Promise<void>;
}

export class ConsoleEmailService implements EmailService {
  async sendOtp(to: string, code: string, purpose: OtpPurpose): Promise<void> {
    const label = purpose === 'SIGNUP' ? 'Verify your campus email' : 'Sign in to Campus Crush';
    console.log(
      `[EMAIL:CONSOLE] To: ${to} | Subject: ${label} | Code: ${code} (expires in ${OTP_TTL_MINUTES} min)`
    );
  }

  async sendSecurityNotice(to: string, subject: string, body: string): Promise<void> {
    console.log(`[EMAIL:CONSOLE] To: ${to} | Subject: ${subject} | Body: ${body}`);
  }
}

export class SmtpEmailService implements EmailService {
  private transporter: Transporter;

  constructor() {
    this.transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
    });
  }

  async sendOtp(to: string, code: string, purpose: OtpPurpose): Promise<void> {
    const subject =
      purpose === 'SIGNUP'
        ? 'Your Campus Crush verification code'
        : 'Your Campus Crush sign-in code';
    const text = [
      `Your one-time code is: ${code}`,
      '',
      `This code expires in ${OTP_TTL_MINUTES} minutes.`,
      'If you did not request this code, you can safely ignore this email.',
    ].join('\n');

    await this.transporter.sendMail({
      from: env.emailFrom,
      to,
      subject,
      text,
    });
  }

  async sendSecurityNotice(to: string, subject: string, body: string): Promise<void> {
    await this.transporter.sendMail({
      from: env.emailFrom,
      to,
      subject,
      text: body,
    });
  }
}

export function createEmailService(): EmailService {
  if (env.emailProvider === 'smtp' && env.smtp.host) {
    return new SmtpEmailService();
  }
  return new ConsoleEmailService();
}
