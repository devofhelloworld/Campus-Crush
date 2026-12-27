import { Router, type RequestHandler } from 'express';
import type { PrismaClient } from '@prisma/client';
import {
  SHARING_PRESET_FIELDS,
  SharingPresets,
  type ProfileFieldName,
  type SharingPreset,
} from '@campus-crush/shared';
import { filterProfileForViewer } from '../lib/profile-visibility';
import { friendRequestSchema, updateSharingSchema } from '../lib/validation';
import { asyncHandler, HttpError } from '../middleware/error';

function matchPreset(fields: readonly ProfileFieldName[]): SharingPreset | 'CUSTOM' {
  const sorted = [...new Set(fields)].sort().join(',');
  for (const preset of SharingPresets) {
    if ([...SHARING_PRESET_FIELDS[preset]].sort().join(',') === sorted) {
      return preset;
    }
  }
  return 'CUSTOM';
}

function findFriendship(db: PrismaClient, a: string, b: string) {
  return db.friendship.findFirst({
    where: {
      OR: [
        { requesterId: a, receiverId: b },
        { requesterId: b, receiverId: a },
      ],
    },
  });
}

export function createFriendsRouter(db: PrismaClient, requireAuth: RequestHandler) {
  const router = Router();

  // FRD-1 & SHR-1: List accepted friends (with my outgoing sharing rule), incoming & outgoing requests.
  router.get(
    '/friends',
    requireAuth,
    asyncHandler(async (req, res) => {
      const me = req.authUser!.id;

      const [friendships, rules] = await Promise.all([
        db.friendship.findMany({
          where: {
            OR: [{ requesterId: me }, { receiverId: me }],
            status: { in: ['PENDING', 'ACCEPTED'] },
          },
          include: {
            requester: { select: { id: true, profile: { select: { name: true } }, campus: { select: { name: true } } } },
            receiver: { select: { id: true, profile: { select: { name: true } }, campus: { select: { name: true } } } },
          },
          orderBy: { updatedAt: 'desc' },
        }),
        db.sharingRule.findMany({
          where: { ownerId: me },
          select: { friendId: true, visibleFields: true, preset: true },
        }),
      ]);

      const ruleByFriend = new Map(rules.map((r) => [r.friendId, r]));
      const friends = [];
      const incoming = [];
      const outgoing = [];

      for (const f of friendships) {
        const isRequester = f.requesterId === me;
        const other = isRequester ? f.receiver : f.requester;
        const base = {
          userId: other.id,
          name: other.profile?.name ?? 'Student',
          campusName: other.campus.name,
        };

        if (f.status === 'ACCEPTED') {
          const rule = ruleByFriend.get(other.id);
          const visibleFields = (rule?.visibleFields ?? []) as ProfileFieldName[];
          friends.push({
            friendshipId: f.id,
            ...base,
            myRule: {
              visibleFields,
              preset: (rule?.preset as SharingPreset | 'CUSTOM' | null) ?? matchPreset(visibleFields),
            },
          });
        } else if (isRequester) {
          outgoing.push({ id: f.id, ...base, createdAt: f.createdAt.toISOString() });
        } else {
          incoming.push({ id: f.id, ...base, createdAt: f.createdAt.toISOString() });
        }
      }

      res.json({ friends, incoming, outgoing });
    })
  );

  // FRD-1: Send a friend request (same campus, non-blocked, no duplicate).
  router.post(
    '/friends/requests',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { receiverId } = friendRequestSchema.parse(req.body);
      const me = req.authUser!;

      if (receiverId === me.id) {
        throw new HttpError(400, 'INVALID_TARGET', 'You cannot send a friend request to yourself.');
      }

      const [target, block, existing] = await Promise.all([
        db.user.findUnique({ where: { id: receiverId }, select: { id: true, campusId: true, status: true } }),
        db.block.findFirst({
          where: {
            OR: [
              { blockerId: me.id, blockedId: receiverId },
              { blockerId: receiverId, blockedId: me.id },
            ],
          },
          select: { id: true },
        }),
        findFriendship(db, me.id, receiverId),
      ]);

      if (!target || block || target.status === 'SUSPENDED' || target.campusId !== me.campusId) {
        throw new HttpError(404, 'NOT_FOUND', 'User not found.');
      }

      if (existing) {
        if (existing.status === 'ACCEPTED') {
          throw new HttpError(409, 'ALREADY_FRIENDS', 'You are already friends.');
        }
        if (existing.status === 'PENDING') {
          throw new HttpError(409, 'REQUEST_EXISTS', 'A friend request already exists.');
        }
        throw new HttpError(403, 'REQUEST_DECLINED', 'This request was previously declined.');
      }

      const request = await db.friendship.create({
        data: { requesterId: me.id, receiverId, status: 'PENDING' },
        select: { id: true, status: true, createdAt: true },
      });

      await db.notification
        .create({
          data: {
            userId: receiverId,
            type: 'FRIEND_REQUEST',
            payload: { requestId: request.id, fromUserId: me.id },
          },
        })
        .catch(() => {});

      res.status(201).json({ request });
    })
  );

  // FRD-1 & SHR-3: Accept request and initialize both independent sharing rules to ACQUAINTANCE ([]).
  router.post(
    '/friends/requests/:id/accept',
    requireAuth,
    asyncHandler(async (req, res) => {
      const me = req.authUser!.id;
      const existing = await db.friendship.findUnique({ where: { id: req.params.id } });

      if (!existing || existing.receiverId !== me || existing.status !== 'PENDING') {
        throw new HttpError(404, 'NOT_FOUND', 'Friend request not found.');
      }

      const blocked = await db.block.findFirst({
        where: {
          OR: [
            { blockerId: me, blockedId: existing.requesterId },
            { blockerId: existing.requesterId, blockedId: me },
          ],
        },
        select: { id: true },
      });
      if (blocked) {
        throw new HttpError(404, 'NOT_FOUND', 'Friend request not found.');
      }

      await db.$transaction([
        db.friendship.update({ where: { id: existing.id }, data: { status: 'ACCEPTED' } }),
        db.sharingRule.upsert({
          where: { ownerId_friendId: { ownerId: me, friendId: existing.requesterId } },
          update: {},
          create: { ownerId: me, friendId: existing.requesterId, visibleFields: [], preset: 'ACQUAINTANCE' },
        }),
        db.sharingRule.upsert({
          where: { ownerId_friendId: { ownerId: existing.requesterId, friendId: me } },
          update: {},
          create: { ownerId: existing.requesterId, friendId: me, visibleFields: [], preset: 'ACQUAINTANCE' },
        }),
      ]);

      res.json({ message: 'Friend request accepted with Acquaintance (most restrictive) sharing.' });
    })
  );

  // FRD-1: Decline an incoming request.
  router.post(
    '/friends/requests/:id/decline',
    requireAuth,
    asyncHandler(async (req, res) => {
      const existing = await db.friendship.findUnique({ where: { id: req.params.id } });
      if (!existing || existing.receiverId !== req.authUser!.id || existing.status !== 'PENDING') {
        throw new HttpError(404, 'NOT_FOUND', 'Friend request not found.');
      }

      await db.friendship.update({ where: { id: existing.id }, data: { status: 'DECLINED' } });
      res.json({ message: 'Friend request declined.' });
    })
  );

  // FRD-1: Cancel an outgoing pending request.
  router.delete(
    '/friends/requests/:id',
    requireAuth,
    asyncHandler(async (req, res) => {
      const existing = await db.friendship.findUnique({ where: { id: req.params.id } });
      if (!existing || existing.requesterId !== req.authUser!.id || existing.status !== 'PENDING') {
        throw new HttpError(404, 'NOT_FOUND', 'Friend request not found.');
      }

      await db.friendship.delete({ where: { id: existing.id } });
      res.json({ message: 'Friend request cancelled.' });
    })
  );

  // FRD-1 & SHR-5: Remove friendship and immediately revoke both sharing rules.
  router.delete(
    '/friends/:friendUserId',
    requireAuth,
    asyncHandler(async (req, res) => {
      const me = req.authUser!.id;
      const friendId = req.params.friendUserId;

      const deleted = await db.$transaction([
        db.friendship.deleteMany({
          where: {
            OR: [
              { requesterId: me, receiverId: friendId },
              { requesterId: friendId, receiverId: me },
            ],
            status: 'ACCEPTED',
          },
        }),
        db.sharingRule.deleteMany({
          where: {
            OR: [
              { ownerId: me, friendId },
              { ownerId: friendId, friendId: me },
            ],
          },
        }),
      ]);

      if (deleted[0].count === 0) {
        throw new HttpError(404, 'NOT_FOUND', 'Friendship not found.');
      }

      res.json({ message: 'Friend removed and sharing revoked immediately.' });
    })
  );

  // SHR-1, SHR-2, SHR-5: Update what this friend sees of my profile.
  router.patch(
    '/friends/:friendUserId/sharing',
    requireAuth,
    asyncHandler(async (req, res) => {
      const me = req.authUser!.id;
      const friendId = req.params.friendUserId;
      const input = updateSharingSchema.parse(req.body);

      const friendship = await findFriendship(db, me, friendId);
      if (!friendship || friendship.status !== 'ACCEPTED') {
        throw new HttpError(404, 'NOT_FOUND', 'Friendship not found.');
      }

      const visibleFields = [
        ...new Set(
          input.visibleFields !== undefined
            ? input.visibleFields
            : SHARING_PRESET_FIELDS[input.preset!]
        ),
      ];
      const preset = matchPreset(visibleFields);

      await db.sharingRule.upsert({
        where: { ownerId_friendId: { ownerId: me, friendId } },
        update: { visibleFields, preset },
        create: { ownerId: me, friendId, visibleFields, preset },
      });

      res.json({ myRule: { visibleFields, preset } });
    })
  );

  // SHR-4: Preview my own profile exactly as this friend sees it.
  router.get(
    '/friends/:friendUserId/preview',
    requireAuth,
    asyncHandler(async (req, res) => {
      const me = req.authUser!.id;
      const friendId = req.params.friendUserId;

      const friendship = await findFriendship(db, me, friendId);
      if (!friendship || friendship.status !== 'ACCEPTED') {
        throw new HttpError(404, 'NOT_FOUND', 'Friendship not found.');
      }

      const [myProfile, rule] = await Promise.all([
        db.profile.findUniqueOrThrow({
          where: { userId: me },
          include: { user: { select: { campus: { select: { name: true, city: true } } } } },
        }),
        db.sharingRule.findUnique({
          where: { ownerId_friendId: { ownerId: me, friendId } },
          select: { visibleFields: true },
        }),
      ]);

      const allowed = (rule?.visibleFields ?? []) as ProfileFieldName[];
      res.json({
        preview: filterProfileForViewer(
          {
            userId: myProfile.userId,
            name: myProfile.name,
            photoUrl: myProfile.photoUrl,
            branch: myProfile.branch,
            year: myProfile.year,
            interests: myProfile.interests,
            bio: myProfile.bio,
            phone: myProfile.phone,
            socialLinks: myProfile.socialLinks,
            gender: myProfile.gender,
            visibleFields: myProfile.visibleFields,
            campus: myProfile.user.campus,
          },
          allowed
        ),
      });
    })
  );

  return router;
}
