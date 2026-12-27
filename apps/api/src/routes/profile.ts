import { Router, type RequestHandler } from 'express';
import type { PrismaClient, Prisma } from '@prisma/client';
import { updateProfileSchema } from '../lib/validation';
import { asyncHandler } from '../middleware/error';
import { formatOwnProfile } from './auth';

export function createProfileRouter(db: PrismaClient, requireAuth: RequestHandler) {
  const router = Router();

  router.get(
    '/profile/me',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = await db.user.findUniqueOrThrow({
        where: { id: req.authUser!.id },
        include: {
          campus: { select: { id: true, name: true, city: true, emailDomain: true } },
          profile: true,
        },
      });
      res.json({ profile: formatOwnProfile(user) });
    })
  );

  // PRO-1, PRO-2, PRO-3: Campus, email, role, and status cannot be edited by the user.
  router.patch(
    '/profile/me',
    requireAuth,
    asyncHandler(async (req, res) => {
      const input = updateProfileSchema.parse(req.body);
      const userId = req.authUser!.id;

      const cleanSocialLinks =
        input.socialLinks !== undefined
          ? Object.fromEntries(
              Object.entries(input.socialLinks).filter(([, value]) => Boolean(value))
            )
          : undefined;

      const profileData: Prisma.ProfileUpdateInput = {};
      if (input.name !== undefined) profileData.name = input.name;
      if (input.photoUrl !== undefined) profileData.photoUrl = input.photoUrl || null;
      if (input.branch !== undefined) profileData.branch = input.branch || null;
      if (input.year !== undefined) profileData.year = input.year;
      if (input.interests !== undefined) profileData.interests = [...new Set(input.interests)];
      if (input.bio !== undefined) profileData.bio = input.bio || null;
      if (input.phone !== undefined) profileData.phone = input.phone || null;
      if (cleanSocialLinks !== undefined) {
        profileData.socialLinks = cleanSocialLinks as Prisma.InputJsonValue;
      }
      if (input.gender !== undefined) profileData.gender = input.gender;
      if (input.isSearchable !== undefined) profileData.isSearchable = input.isSearchable;
      if (input.visibleFields !== undefined) {
        profileData.visibleFields = [...new Set(input.visibleFields)];
      }

      const updated = await db.$transaction(async (tx) => {
        if (Object.keys(profileData).length > 0) {
          await tx.profile.update({ where: { userId }, data: profileData });
        }
        if (input.emailNotificationsEnabled !== undefined) {
          await tx.user.update({
            where: { id: userId },
            data: { emailNotificationsEnabled: input.emailNotificationsEnabled },
          });
        }
        return tx.user.findUniqueOrThrow({
          where: { id: userId },
          include: {
            campus: { select: { id: true, name: true, city: true, emailDomain: true } },
            profile: true,
          },
        });
      });

      res.json({ profile: formatOwnProfile(updated) });
    })
  );

  return router;
}
