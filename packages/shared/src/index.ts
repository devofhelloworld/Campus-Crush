export const UserRoles = ['STUDENT', 'ADMIN'] as const;
export type UserRole = (typeof UserRoles)[number];

export const UserStatuses = ['ACTIVE', 'WARNED', 'SUSPENDED'] as const;
export type UserStatus = (typeof UserStatuses)[number];

export const GenderOptions = ['WOMAN', 'MAN', 'NON_BINARY', 'PREFER_NOT_TO_SAY'] as const;
export type GenderOption = (typeof GenderOptions)[number];

export const ProfileFieldNames = [
  'photoUrl',
  'branch',
  'year',
  'interests',
  'bio',
  'phone',
  'socialLinks',
  'gender',
] as const;
export type ProfileFieldName = (typeof ProfileFieldNames)[number];

export const ReportTargetTypes = ['PROFILE', 'MESSAGE'] as const;
export type ReportTargetType = (typeof ReportTargetTypes)[number];

export const ReportCategories = [
  'HARASSMENT',
  'IMPERSONATION',
  'SPAM',
  'NON_CONSENSUAL_IMAGERY',
  'UNDERAGE',
  'OTHER',
] as const;
export type ReportCategory = (typeof ReportCategories)[number];

export const UrgentReportCategories: readonly ReportCategory[] = [
  'NON_CONSENSUAL_IMAGERY',
  'UNDERAGE',
];

export const ReportStatuses = ['OPEN', 'UNDER_REVIEW', 'RESOLVED', 'DISMISSED'] as const;
export type ReportStatus = (typeof ReportStatuses)[number];

export const OtpPurposes = ['SIGNUP', 'LOGIN'] as const;
export type OtpPurpose = (typeof OtpPurposes)[number];

export const SharingPresets = ['ACQUAINTANCE', 'FRIEND', 'CLOSE_FRIEND'] as const;
export type SharingPreset = (typeof SharingPresets)[number];

export const SHARING_PRESET_FIELDS: Record<SharingPreset, readonly ProfileFieldName[]> = {
  ACQUAINTANCE: [],
  FRIEND: ['photoUrl', 'branch', 'year', 'interests', 'bio'],
  CLOSE_FRIEND: ['photoUrl', 'branch', 'year', 'interests', 'bio', 'phone', 'socialLinks', 'gender'],
};

export type FriendshipRelation = 'NONE' | 'PENDING_SENT' | 'PENDING_RECEIVED' | 'ACCEPTED';

export interface FriendEntryDTO {
  friendshipId: string;
  userId: string;
  name: string;
  campusName: string;
  myRule: {
    visibleFields: ProfileFieldName[];
    preset: SharingPreset | 'CUSTOM';
  };
}

export interface FriendRequestDTO {
  id: string;
  userId: string;
  name: string;
  campusName: string;
  createdAt: string;
}

export const CONSENT_VERSION = 'v1.0-draft';
export const OTP_TTL_MINUTES = 10;
export const OTP_MAX_ATTEMPTS = 5;
export const MINIMUM_AGE_YEARS = 18;
export const URGENT_REPORT_SLA_HOURS = 24;

export interface SocialLinks {
  instagram?: string;
  linkedin?: string;
  github?: string;
  twitter?: string;
  website?: string;
}

export interface CampusDTO {
  id: string;
  name: string;
  city: string;
  emailDomain: string;
  isApproved: boolean;
  createdAt: string;
}

export interface OwnProfileDTO {
  userId: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  campus: {
    id: string;
    name: string;
    city: string;
    emailDomain: string;
  };
  name: string;
  photoUrl: string | null;
  branch: string | null;
  year: number | null;
  interests: string[];
  bio: string | null;
  phone: string | null;
  socialLinks: SocialLinks;
  gender: GenderOption | null;
  isSearchable: boolean;
  visibleFields: ProfileFieldName[];
  emailNotificationsEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PublicProfileDTO {
  userId: string;
  name: string;
  campusName: string;
  campusCity: string;
  friendshipStatus?: FriendshipRelation;
  friendshipId?: string | null;
  photoUrl?: string | null;
  branch?: string | null;
  year?: number | null;
  interests?: string[];
  bio?: string | null;
  phone?: string | null;
  socialLinks?: SocialLinks;
  gender?: GenderOption | null;
}

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export const MESSAGE_MAX_LENGTH = 2000;

export interface ChatMessageDTO {
  id: string;
  sessionId: string;
  senderId: string;
  body: string;
  sentAt: string;
}

export interface ChatHistoryDTO {
  messages: ChatMessageDTO[];
  nextBefore: string | null;
}

export interface FriendConversationDTO {
  friendUserId: string;
  name: string;
  campusName: string;
  sessionId: string | null;
  lastMessage: ChatMessageDTO | null;
  unreadCount: number;
}

export type WsClientEvent =
  | { type: 'send_message'; sessionId: string; body: string; clientId?: string }
  | { type: 'ping' };

export type WsServerEvent =
  | { type: 'connected'; userId: string }
  | { type: 'message'; message: ChatMessageDTO; clientId?: string }
  | { type: 'anon_matched'; sessionId: string }
  | { type: 'anon_message'; message: AnonMessageDTO }
  | { type: 'anon_partner_left'; sessionId: string }
  | {
      type: 'anon_reveal_update';
      sessionId: string;
      myRevealed: boolean;
      partnerRevealed: boolean;
      partnerIdentity?: RevealedIdentityDTO;
    }
  | { type: 'error'; code: string; message: string }
  | { type: 'pong' };

export const AnonPreferences = ['WOMAN', 'MAN', 'ANYONE'] as const;
export type AnonPreference = (typeof AnonPreferences)[number];

export const ANON_CHAT_RETENTION_DAYS = 7;

export interface AnonMessageDTO {
  id: string;
  sessionId: string;
  from: 'ME' | 'PARTNER';
  body: string;
  sentAt: string;
}

export interface RevealedIdentityDTO {
  userId: string;
  name: string;
  campusName: string;
}

export interface AnonStatusDTO {
  status: 'IDLE' | 'WAITING' | 'MATCHED';
  preference?: AnonPreference;
  sessionId?: string;
  myRevealed?: boolean;
  partnerRevealed?: boolean;
  partnerIdentity?: RevealedIdentityDTO | null;
  messages?: AnonMessageDTO[];
}

export const MAX_CRUSHES = 5;
export const CRUSH_CHANGES_PER_DAY = 5;

export interface CrushEntryDTO {
  userId: string;
  name: string;
  campusName: string;
  createdAt: string;
}

export interface CrushMatchDTO {
  id: string;
  userId: string;
  name: string;
  campusName: string;
  createdAt: string;
}

export interface NotificationDTO {
  id: string;
  type: string;
  payload: Record<string, unknown>;
  readAt: string | null;
  createdAt: string;
}
