import type {
  GenderOption,
  ProfileFieldName,
  PublicProfileDTO,
  SocialLinks,
} from '@campus-crush/shared';
import { ProfileFieldNames } from '@campus-crush/shared';

export interface ProfileRecordWithCampus {
  userId: string;
  name: string;
  photoUrl: string | null;
  branch: string | null;
  year: number | null;
  interests: string[];
  bio: string | null;
  phone: string | null;
  socialLinks: unknown;
  gender: GenderOption | null;
  visibleFields: string[];
  campus: {
    name: string;
    city: string;
  };
}

/**
 * Enforces server-side profile visibility rules (PRO-2, NFR-3).
 * Only `name` and campus metadata are always returned to non-blocked campus viewers.
 * Every optional field is omitted unless explicitly allowed by `allowedFields`
 * (defaults to profile.visibleFields in M1; M2 will pass per-friend SharingRule fields).
 */
export function filterProfileForViewer(
  record: ProfileRecordWithCampus,
  overrideAllowedFields?: readonly ProfileFieldName[]
): PublicProfileDTO {
  const allowedSet = new Set<string>(
    (overrideAllowedFields ?? record.visibleFields).filter((f) =>
      (ProfileFieldNames as readonly string[]).includes(f)
    )
  );

  const dto: PublicProfileDTO = {
    userId: record.userId,
    name: record.name,
    campusName: record.campus.name,
    campusCity: record.campus.city,
  };

  if (allowedSet.has('photoUrl')) dto.photoUrl = record.photoUrl;
  if (allowedSet.has('branch')) dto.branch = record.branch;
  if (allowedSet.has('year')) dto.year = record.year;
  if (allowedSet.has('interests')) dto.interests = record.interests;
  if (allowedSet.has('bio')) dto.bio = record.bio;
  if (allowedSet.has('phone')) dto.phone = record.phone;
  if (allowedSet.has('socialLinks')) {
    dto.socialLinks = (record.socialLinks || {}) as SocialLinks;
  }
  if (allowedSet.has('gender')) dto.gender = record.gender;

  return dto;
}
