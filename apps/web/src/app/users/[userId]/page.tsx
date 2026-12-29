'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import type { PublicProfileDTO } from '@campus-crush/shared';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';
import { Avatar } from '@/components/Avatar';
import { ArrowLeftIcon, ExternalIcon, LockIcon, ShieldIcon } from '@/components/Icons';

export default function UserProfilePage() {
  const { userId } = useParams<{ userId: string }>();
  const { user, loading } = useAuth();
  const router = useRouter();

  const [profile, setProfile] = useState<PublicProfileDTO | null>(null);
  const [error, setError] = useState('');
  const [fetching, setFetching] = useState(true);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
      return;
    }
    if (!user || !userId) return;

    api<{ user: PublicProfileDTO }>(`/api/users/${encodeURIComponent(userId)}`)
      .then((res) => setProfile(res.user))
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Profile not available.'))
      .finally(() => setFetching(false));
  }, [loading, user, userId, router]);

  if (loading || fetching) {
    return <div className="mx-auto h-72 max-w-lg animate-pulse rounded-3xl border border-[#e2ddd4] bg-white/70" />;
  }

  if (error || !profile) {
    return (
      <div className="card mx-auto max-w-md space-y-4 py-12 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#e2ddd4] bg-[#faf9f6] text-[#969187]">
          <LockIcon className="h-5 w-5" />
        </span>
        <p className="text-sm text-[#6e6a61]">{error || 'User not found.'}</p>
        <Link href="/friends" className="btn-secondary py-2 text-xs">
          <ArrowLeftIcon className="h-3.5 w-3.5" />
          <span>Back to friends</span>
        </Link>
      </div>
    );
  }

  const socials = profile.socialLinks
    ? Object.entries(profile.socialLinks).filter(([, url]) => Boolean(url))
    : [];
  const hasSharedFields =
    profile.branch ||
    profile.year ||
    (profile.interests && profile.interests.length > 0) ||
    profile.bio ||
    profile.phone ||
    profile.gender ||
    socials.length > 0;

  return (
    <div className="animate-rise mx-auto max-w-lg space-y-4">
      <Link
        href="/friends"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6e6a61] transition hover:text-[#171614]"
      >
        <ArrowLeftIcon className="h-3.5 w-3.5" />
        <span>Back to friends</span>
      </Link>

      <div className="overflow-hidden rounded-3xl border border-[#e2ddd4] bg-white shadow-[0_12px_36px_-22px_rgba(23,22,20,0.2)]">
        {/* Ambient editorial card header */}
        <div className="relative overflow-hidden border-b border-[#ece8e0] bg-gradient-to-br from-[#e8f2ec]/80 via-[#f6f9f7] to-white px-6 pt-7 pb-6 sm:px-8">
          <svg
            viewBox="0 0 220 120"
            fill="none"
            aria-hidden="true"
            className="pointer-events-none absolute -right-4 -bottom-6 w-48 opacity-45"
          >
            <circle cx="110" cy="65" r="46" stroke="#14533c" strokeOpacity="0.14" strokeWidth="1.5" />
            <circle cx="152" cy="65" r="46" stroke="#14533c" strokeOpacity="0.09" strokeWidth="1.5" />
          </svg>

          <div className="relative flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            <Avatar name={profile.name} src={profile.photoUrl} size="xl" />
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#c3ddd0] bg-white/90 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#14533c]">
                <ShieldIcon className="h-3 w-3" />
                <span>Verified student</span>
              </div>
              <h1 className="pt-1 text-2xl font-bold tracking-tight text-[#171614] sm:text-3xl">
                {profile.name}
              </h1>
              <p className="text-xs text-[#4a4741]">
                {profile.campusName} · {profile.campusCity}
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-5 p-6 sm:p-8">
          {!hasSharedFields ? (
            <div className="flex items-start gap-3 rounded-2xl border border-[#ece8e0] bg-[#faf9f6] p-4 text-xs leading-relaxed text-[#6e6a61]">
              <LockIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#969187]" />
              <span>
                This student hasn&apos;t shared additional profile details with you yet. Hidden
                fields stay locked on the server until shared.
              </span>
            </div>
          ) : (
            <div className="space-y-5 text-sm">
              {(profile.branch || profile.year || profile.gender) && (
                <div className="flex flex-wrap gap-2">
                  {(profile.branch || profile.year) && (
                    <span className="rounded-full border border-[#c3ddd0] bg-[#e8f2ec] px-3 py-1 font-mono text-[11px] font-medium text-[#14533c]">
                      {[profile.branch, profile.year ? `Year ${profile.year}` : null]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  )}
                  {profile.gender && (
                    <span className="rounded-full border border-[#e2ddd4] bg-[#f5f3ee] px-3 py-1 text-xs font-medium text-[#4a4741]">
                      {profile.gender.replaceAll('_', ' ')}
                    </span>
                  )}
                </div>
              )}

              {profile.bio && (
                <div className="space-y-1.5">
                  <p className="eyebrow text-[10px]">Bio</p>
                  <p className="whitespace-pre-wrap leading-relaxed text-[#4a4741]">{profile.bio}</p>
                </div>
              )}

              {profile.interests && profile.interests.length > 0 && (
                <div className="space-y-2">
                  <p className="eyebrow text-[10px]">Interests</p>
                  <div className="flex flex-wrap gap-1.5">
                    {profile.interests.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full border border-[#e2ddd4] bg-[#faf9f6] px-3 py-1 text-xs font-medium text-[#4a4741]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {profile.phone && (
                <div className="flex items-center justify-between rounded-2xl border border-[#ece8e0] bg-[#faf9f6] px-4 py-3 text-xs">
                  <span className="font-mono uppercase tracking-wider text-[#6e6a61]">Phone</span>
                  <span className="font-mono font-semibold text-[#171614]">{profile.phone}</span>
                </div>
              )}

              {socials.length > 0 && (
                <div className="space-y-2">
                  <p className="eyebrow text-[10px]">Social links</p>
                  <div className="flex flex-wrap gap-2">
                    {socials.map(([key, url]) => (
                      <a
                        key={key}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-secondary py-1.5 px-3 text-xs capitalize"
                      >
                        <span>{key}</span>
                        <ExternalIcon className="h-3 w-3 opacity-70" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
