import { z } from 'zod';
import {
  GenderOptions,
  ProfileFieldNames,
  ReportCategories,
  ReportStatuses,
  ReportTargetTypes,
  SharingPresets,
} from '@campus-crush/shared';

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function extractEmailDomain(email: string): string | null {
  const parts = normalizeEmail(email).split('@');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  return parts[1];
}

/** Accepts only https:// URLs (or http://localhost in non-prod) to prevent javascript: XSS links. */
const safeUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    (val) => {
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'URL must start with https://' }
  );

export const signupRequestSchema = z.object({
  email: z.string().trim().email('Enter a valid college email address').max(254),
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format for date of birth'),
  acceptTerms: z.literal(true, {
    errorMap: () => ({ message: 'You must accept the Terms of Service.' }),
  }),
  acceptPrivacy: z.literal(true, {
    errorMap: () => ({ message: 'You must accept the Privacy Notice and give consent.' }),
  }),
});

export const loginRequestSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').max(254),
});

export const verifyOtpSchema = z.object({
  email: z.string().trim().email().max(254),
  purpose: z.enum(['SIGNUP', 'LOGIN']),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6-digit verification code'),
});

export const socialLinksSchema = z
  .object({
    instagram: safeUrlSchema.optional().or(z.literal('')),
    linkedin: safeUrlSchema.optional().or(z.literal('')),
    github: safeUrlSchema.optional().or(z.literal('')),
    twitter: safeUrlSchema.optional().or(z.literal('')),
    website: safeUrlSchema.optional().or(z.literal('')),
  })
  .strict();

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    photoUrl: safeUrlSchema.nullable().optional().or(z.literal('')),
    branch: z.string().trim().max(80).nullable().optional(),
    year: z.number().int().min(1).max(6).nullable().optional(),
    interests: z
      .array(z.string().trim().min(1).max(40))
      .max(12)
      .optional(),
    bio: z.string().trim().max(400).nullable().optional(),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[0-9\s\-()]{7,20}$/, 'Enter a valid phone number')
      .nullable()
      .optional()
      .or(z.literal('')),
    socialLinks: socialLinksSchema.optional(),
    gender: z.enum(GenderOptions).nullable().optional(),
    isSearchable: z.boolean().optional(),
    visibleFields: z.array(z.enum(ProfileFieldNames)).optional(),
    emailNotificationsEnabled: z.boolean().optional(),
  })
  .strict();

export const blockUserSchema = z.object({
  userId: z.string().trim().min(1).max(100),
});

export const createReportSchema = z.object({
  targetType: z.enum(ReportTargetTypes),
  targetId: z.string().trim().min(1).max(100),
  category: z.enum(ReportCategories),
  description: z.string().trim().max(1500).optional(),
});

export const adminUpdateReportSchema = z.object({
  status: z.enum(ReportStatuses),
  resolutionNote: z.string().trim().max(1000).optional(),
});

export const adminWarnUserSchema = z.object({
  reason: z.string().trim().min(3).max(500),
  reportId: z.string().trim().min(1).max(100).optional(),
});

export const adminSuspendUserSchema = z.object({
  reason: z.string().trim().min(3).max(500),
});

export const adminCreateCampusSchema = z.object({
  name: z.string().trim().min(2).max(120),
  city: z.string().trim().min(2).max(80),
  emailDomain: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9.-]+\.[a-z]{2,}$/, 'Enter a valid domain such as nitp.ac.in'),
  isApproved: z.boolean().optional(),
});

export const adminUpdateCampusSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  city: z.string().trim().min(2).max(80).optional(),
  isApproved: z.boolean().optional(),
});

export const deleteAccountSchema = z.object({
  confirmation: z.literal('DELETE', {
    errorMap: () => ({ message: 'Type DELETE to confirm account deletion.' }),
  }),
});

export const friendRequestSchema = z.object({
  receiverId: z.string().trim().min(1).max(100),
});

export const updateSharingSchema = z
  .object({
    preset: z.enum(SharingPresets).optional(),
    visibleFields: z.array(z.enum(ProfileFieldNames)).optional(),
  })
  .refine((d) => d.preset !== undefined || d.visibleFields !== undefined, {
    message: 'Provide a preset or visibleFields to update.',
  });
