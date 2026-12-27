'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import type { PublicProfileDTO } from '@campus-crush/shared';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';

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
    return <p className="py-12 text-center text-sm text-[#5d5b63]">Loading…</p>;
  }

  if (error || !profile) {
    return (
      <div className="card mx-auto max-w-md space-y-3 text-center">
        <p className="text-sm text-[#5d5b63]">{error || 'User not found.'}</p>
        <Link href="/friends" className="btn-secondary py-1.5 text-xs">Back to friends</Link>
      </div>
    );
  }

  const socials = profile.socialLinks ? Object.entries(profile.socialLinks).filter(([, url]) => Boolean(url)) : [];
  const hasSharedFields =
    profile.photoUrl ||
    profile.branch ||
    profile.year ||
    (profile.interests && profile.interests.length > 0) ||
    profile.bio ||
    profile.phone ||
    profile.gender ||
    socials.length > 0;

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <Link href="/friends" className="text-xs text-[#5d5b63] hover:text-[#1a1a1f]">
        ← Back to friends
      </Link>

      <div className="card space-y-4">
        <div className="flex items-center gap-4">
          {profile.photoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={profile.photoUrl}
              alt={profile.name}
              className="h-16 w-16 rounded-full border border-[#e6e1db] object-cover"
            />
          )}
          <div>
            <h1 className="text-xl font-semibold">{profile.name}</h1>
            <p className="text-xs text-[#5d5b63]">{profile.campusName} · {profile.campusCity}</p>
          </div>
        </div>

        {!hasSharedFields ? (
          <p className="rounded-lg bg-[#faf9f7] p-3 text-xs text-[#5d5b63]">
            This student hasn&apos;t shared any additional profile details with you yet.
          </p>
        ) : (
          <div className="space-y-2 border-t border-[#f0ece7] pt-3 text-sm">
            {(profile.branch || profile.year) && (
              <p>
                <span className="text-[#5d5b63]">Academics: </span>
                {[profile.branch, profile.year ? `Year ${profile.year}` : null].filter(Boolean).join(' · ')}
              </p>
            )}
            {profile.gender && (
              <p>
                <span className="text-[#5d5b63]">Gender: </span>
                {profile.gender.replaceAll('_', ' ')}
              </p>
            )}
            {profile.bio && <p className="whitespace-pre-wrap">{profile.bio}</p>}
            {profile.interests && profile.interests.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {profile.interests.map((tag) => (
                  <span key={tag} className="rounded-full bg-[#f4f1ed] px-2.5 py-0.5 text-xs">
                    {tag}
                  </span>
                ))}
              </div>
            )}
            {profile.phone && (
              <p>
                <span className="text-[#5d5b63]">Phone: </span>
                {profile.phone}
              </p>
            )}
            {socials.length > 0 && (
              <div className="flex flex-wrap gap-3 pt-1 text-xs">
                {socials.map(([key, url]) => (
                  <a
                    key={key}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="capitalize text-[#c83e59] underline"
                  >
                    {key}
                  </a>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
