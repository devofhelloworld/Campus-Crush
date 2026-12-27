import { Router, type RequestHandler } from 'express';
import type { PrismaClient } from '@prisma/client';
import type { FriendshipRelation, ProfileFieldName } from '@campus-crush/shared';
import { filterProfileForViewer } from '../lib/profile-visibility';
import { asyncHandler, HttpError } from '../middleware/error';

async function getBlockedUserIds(db: PrismaClient, userId: string): Promise<string[]> {
  const blocks = await db.block.findMany({
    where: { OR: [{ blockerId: userId }, { blockedId: userId }] },
    select: { blockerId: true, blockedId: true },
  });
  const ids = new Set<string>();
  for (const b of blocks) {
    if (b.blockerId !== userId) ids.add(b.blockerId);
    if (b.blockedId !== userId) ids.add(b.blockedId);
  }
  return [...ids];
}

export function createUsersRouter(db: PrismaClient, requireAuth: RequestHandler) {
  const router = Router();

  // PRO-3, SAF-2, SHR-5: Search same-campus searchable users with live sharing & friendship status.
  router.get(
    '/users/search',
    requireAuth,
    asyncHandler(async (req, res) => {
      const me = req.authUser!;
      const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';
      const blockedIds = await getBlockedUserIds(db, me.id);

      const [profiles, friendships, incomingRules] = await Promise.all([
        db.profile.findMany({
          where: {
            isSearchable: true,
            userId: { notIn: [me.id, ...blockedIds] },
            user: { campusId: me.campusId, status: { not: 'SUSPENDED' } },
            ...(q ? { name: { contains: q, mode: 'insensitive' } } : {}),
          },
          include: {
            user: { select: { campus: { select: { name: true, city: true } } } },
          },
          orderBy: { name: 'asc' },
          take: 30,
        }),
        db.friendship.findMany({
          where: { OR: [{ requesterId: me.id }, { receiverId: me.id }] },
          select: { id: true, requesterId: true, receiverId: true, status: true },
        }),
        db.sharingRule.findMany({
          where: { friendId: me.id },
          select: { ownerId: true, visibleFields: true },
        }),
      ]);

      const relationByUser = new Map<string, { status: FriendshipRelation; id: string }>();
      for (const f of friendships) {
        const otherId = f.requesterId === me.id ? f.receiverId : f.requesterId;
        if (f.status === 'ACCEPTED') {
          relationByUser.set(otherId, { status: 'ACCEPTED', id: f.id });
        } else if (f.status === 'PENDING') {
          relationByUser.set(otherId, {
            status: f.requesterId === me.id ? 'PENDING_SENT' : 'PENDING_RECEIVED',
            id: f.id,
          });
        }
      }
      const ruleByOwner = new Map(
        incomingRules.map((r) => [r.ownerId, r.visibleFields as ProfileFieldName[]])
      );

      const results = profiles.map((p) => {
        const rel = relationByUser.get(p.userId);
        // If accepted friends, apply THAT friend's per-friend sharing rule (SHR-1, SHR-5).
        const override = rel?.status === 'ACCEPTED' ? (ruleByOwner.get(p.userId) ?? []) : undefined;
        return {
          ...filterProfileForViewer(
            {
              userId: p.userId,
              name: p.name,
              photoUrl: p.photoUrl,
              branch: p.branch,
              year: p.year,
              interests: p.interests,
              bio: p.bio,
              phone: p.phone,
              socialLinks: p.socialLinks,
              gender: p.gender,
              visibleFields: p.visibleFields,
              campus: p.user.campus,
            },
            override
          ),
          friendshipStatus: rel?.status ?? 'NONE',
          friendshipId: rel?.id ?? null,
        };
      });

      res.json({ users: results });
    })
  );

  // SAF-2, SHR-1, SHR-5, NFR-3: Bidirectional block returns 404; friends see only friend's rule.
  router.get(
    '/users/:userId',
    requireAuth,
    asyncHandler(async (req, res) => {
      const me = req.authUser!;
      const targetId = req.params.userId;

      if (targetId !== me.id) {
        const block = await db.block.findFirst({
          where: {
            OR: [
              { blockerId: me.id, blockedId: targetId },
              { blockerId: targetId, blockedId: me.id },
            ],
          },
          select: { id: true },
        });
        if (block) {
          throw new HttpError(404, 'NOT_FOUND', 'User not found.');
        }
      }

      const [profile, friendship] = await Promise.all([
        db.profile.findUnique({
          where: { userId: targetId },
          include: {
            user: {
              select: {
                campusId: true,
                status: true,
                campus: { select: { name: true, city: true } },
              },
            },
          },
        }),
        targetId !== me.id
          ? db.friendship.findFirst({
              where: {
                OR: [
                  { requesterId: me.id, receiverId: targetId },
                  { requesterId: targetId, receiverId: me.id },
                ],
                status: 'ACCEPTED',
              },
              select: { id: true },
            })
          : null,
      ]);

      if (!profile || profile.user.status === 'SUSPENDED' || profile.user.campusId !== me.campusId) {
        throw new HttpError(404, 'NOT_FOUND', 'User not found.');
      }

      let override: ProfileFieldName[] | undefined;
      if (friendship) {
        const rule = await db.sharingRule.findUnique({
          where: { ownerId_friendId: { ownerId: targetId, friendId: me.id } },
          select: { visibleFields: true },
        });
        override = (rule?.visibleFields ?? []) as ProfileFieldName[];
      }

      res.json({
        user: filterProfileForViewer(
          {
            userId: profile.userId,
            name: profile.name,
            photoUrl: profile.photoUrl,
            branch: profile.branch,
            year: profile.year,
            interests: profile.interests,
            bio: profile.bio,
            phone: profile.phone,
            socialLinks: profile.socialLinks,
            gender: profile.gender,
            visibleFields: profile.visibleFields,
            campus: profile.user.campus,
          },
          override
        ),
      });
    })
  );

  return router;
}
