'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ProfileFieldNames,
  SharingPresets,
  type FriendEntryDTO,
  type FriendRequestDTO,
  type ProfileFieldName,
  type PublicProfileDTO,
  type SharingPreset,
} from '@campus-crush/shared';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';
import { Avatar } from '@/components/Avatar';
import {
  ChatIcon,
  CheckIcon,
  EyeIcon,
  EyeOffIcon,
  SearchIcon,
  SlidersIcon,
  TrashIcon,
  XIcon,
} from '@/components/Icons';

const FIELD_LABELS: Record<ProfileFieldName, string> = {
  photoUrl: 'Photo',
  branch: 'Branch',
  year: 'Year',
  interests: 'Interests',
  bio: 'Bio',
  phone: 'Phone',
  socialLinks: 'Socials',
  gender: 'Gender',
};

const PRESET_META: Record<SharingPreset | 'CUSTOM', { label: string; tone: string }> = {
  ACQUAINTANCE: {
    label: 'Acquaintance',
    tone: 'border-[#e2ddd4] bg-[#f5f3ee] text-[#4a4741]',
  },
  FRIEND: {
    label: 'Friend',
    tone: 'border-[#c3d3df] bg-[#e6ecf0] text-[#1f4259]',
  },
  CLOSE_FRIEND: {
    label: 'Close friend',
    tone: 'border-[#c3ddd0] bg-[#e8f2ec] text-[#14533c]',
  },
  CUSTOM: {
    label: 'Custom',
    tone: 'border-[#e2d2ba] bg-[#f2ebe0] text-[#6d4512]',
  },
};

export default function FriendsPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [friends, setFriends] = useState<FriendEntryDTO[]>([]);
  const [incoming, setIncoming] = useState<FriendRequestDTO[]>([]);
  const [outgoing, setOutgoing] = useState<FriendRequestDTO[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ name: string; profile: PublicProfileDTO } | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await api<{
        friends: FriendEntryDTO[];
        incoming: FriendRequestDTO[];
        outgoing: FriendRequestDTO[];
      }>('/api/friends');
      setFriends(data.friends);
      setIncoming(data.incoming);
      setOutgoing(data.outgoing);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load friends.');
    }
  }, []);

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
    if (user) void load();
  }, [loading, user, router, load]);

  async function act(fn: () => Promise<unknown>, okMsg: string) {
    setError('');
    setNotice('');
    try {
      await fn();
      setNotice(okMsg);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Action failed.');
    }
  }

  async function updateSharing(
    friendUserId: string,
    body: { preset?: SharingPreset; visibleFields?: ProfileFieldName[] }
  ) {
    setError('');
    try {
      const res = await api<{ myRule: FriendEntryDTO['myRule'] }>(`/api/friends/${friendUserId}/sharing`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
      setFriends((prev) =>
        prev.map((f) => (f.userId === friendUserId ? { ...f, myRule: res.myRule } : f))
      );
      setNotice('Sharing updated immediately.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update sharing.');
    }
  }

  async function openPreview(friend: FriendEntryDTO) {
    try {
      const res = await api<{ preview: PublicProfileDTO }>(`/api/friends/${friend.userId}/preview`);
      setPreview({ name: friend.name, profile: res.preview });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load preview.');
    }
  }

  if (loading || !user) {
    return <div className="mx-auto h-96 max-w-3xl animate-pulse rounded-3xl border border-[#e2ddd4] bg-white/70" />;
  }

  return (
    <div className="animate-rise mx-auto max-w-3xl space-y-6">
      <section className="relative overflow-hidden rounded-3xl border border-[#c3ddd0] bg-gradient-to-br from-[#e8f2ec]/80 via-white to-[#f4f9f6] p-5 sm:p-6">
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="eyebrow hidden text-[#14533c] sm:block">Per-friend layers</p>
            <h1 className="text-xl font-bold tracking-tight text-[#171614] sm:mt-1 sm:text-3xl">
              Friends &amp; sharing
            </h1>
            <p className="mt-1 hidden text-xs text-[#385447] sm:block">
              New friends start as Acquaintance (name &amp; campus only). Changes apply instantly.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2 font-mono text-[10px]">
              <span className="rounded-full border border-[#c3ddd0] bg-white px-2.5 py-0.5 font-semibold text-[#14533c]">
                {friends.length} friend{friends.length === 1 ? '' : 's'}
              </span>
              {incoming.length > 0 && (
                <span className="rounded-full bg-[#14533c] px-2.5 py-0.5 font-semibold text-white">
                  {incoming.length} incoming
                </span>
              )}
              {outgoing.length > 0 && (
                <span className="rounded-full border border-[#e2ddd4] bg-white px-2.5 py-0.5 text-[#4a4741]">
                  {outgoing.length} sent
                </span>
              )}
            </div>
          </div>
          <Link href="/search" className="btn-secondary py-2 text-xs">
            <SearchIcon className="h-3.5 w-3.5" />
            <span>Find people</span>
          </Link>
        </div>
      </section>

      {notice && <p className="alert-success">{notice}</p>}
      {error && <p className="alert-error">{error}</p>}

      {incoming.length > 0 && (
        <section className="card space-y-3 border-[#c3ddd0] bg-[#e8f2ec]/40">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[#114230]">
            <span>Incoming requests</span>
            <span className="rounded-full bg-[#14533c] px-2 py-0.5 font-mono text-[10px] text-white">
              {incoming.length}
            </span>
          </h2>
          <div className="space-y-2">
            {incoming.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#c3ddd0] bg-white p-3"
              >
                <div className="flex items-center gap-3">
                  <Avatar name={r.name} size="sm" />
                  <div>
                    <p className="text-sm font-semibold text-[#171614]">{r.name}</p>
                    <p className="text-xs text-[#6e6a61]">{r.campusName}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() =>
                      act(
                        () => api(`/api/friends/requests/${r.id}/accept`, { method: 'POST' }),
                        `Accepted ${r.name} with Acquaintance sharing.`
                      )
                    }
                    className="btn-pine py-1.5 px-3 text-xs"
                  >
                    <CheckIcon className="h-3.5 w-3.5" />
                    <span>Accept</span>
                  </button>
                  <button
                    onClick={() =>
                      act(
                        () => api(`/api/friends/requests/${r.id}/decline`, { method: 'POST' }),
                        `Declined ${r.name}.`
                      )
                    }
                    className="btn-secondary py-1.5 px-3 text-xs"
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {outgoing.length > 0 && (
        <section className="card space-y-3">
          <h2 className="text-sm font-bold text-[#171614]">Sent requests ({outgoing.length})</h2>
          <div className="space-y-2">
            {outgoing.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#ece8e0] bg-[#faf9f6] p-3"
              >
                <div className="flex items-center gap-3">
                  <Avatar name={r.name} size="sm" />
                  <div>
                    <p className="text-sm font-semibold text-[#171614]">{r.name}</p>
                    <p className="text-xs text-[#6e6a61]">{r.campusName} · Pending</p>
                  </div>
                </div>
                <button
                  onClick={() =>
                    act(
                      () => api(`/api/friends/requests/${r.id}`, { method: 'DELETE' }),
                      'Request cancelled.'
                    )
                  }
                  className="btn-secondary py-1.5 px-3 text-xs"
                >
                  Cancel
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-[#171614]">
            Your friends ({friends.length})
          </h2>
        </div>

        {friends.length === 0 ? (
          <div className="card py-12 text-center space-y-3">
            <p className="text-sm text-[#6e6a61]">No friends yet.</p>
            <Link href="/search" className="btn-primary py-2 text-xs">
              <SearchIcon className="h-3.5 w-3.5" />
              <span>Browse verified students</span>
            </Link>
          </div>
        ) : (
          friends.map((f) => {
            const isOpen = expandedId === f.userId;
            const presetMeta = PRESET_META[f.myRule.preset] ?? PRESET_META.ACQUAINTANCE;
            return (
              <div key={f.friendshipId} className="card space-y-4 p-4 sm:p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3.5">
                    <Avatar name={f.name} size="md" />
                    <div>
                      <Link
                        href={`/users/${f.userId}`}
                        className="font-display text-base font-bold text-[#171614] hover:text-[#14533c] hover:underline"
                      >
                        {f.name}
                      </Link>
                      <p className="text-xs text-[#6e6a61]">{f.campusName}</p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider ${presetMeta.tone}`}
                        >
                          {presetMeta.label}
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-[#6e6a61]">
                          <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                            {Array.from({ length: 8 }).map((_, i) => (
                              <span
                                key={i}
                                className={`h-1.5 w-1.5 rounded-full ${
                                  i < f.myRule.visibleFields.length ? 'bg-[#14533c]' : 'bg-[#e2ddd4]'
                                }`}
                              />
                            ))}
                          </span>
                          <span>{f.myRule.visibleFields.length}/8 fields</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Link href="/chat" className="btn-pine py-1.5 px-3 text-xs">
                      <ChatIcon className="h-3.5 w-3.5" />
                      <span>Chat</span>
                    </Link>
                    <button
                      onClick={() => setExpandedId(isOpen ? null : f.userId)}
                      className={`btn-secondary py-1.5 px-3 text-xs ${
                        isOpen ? 'border-[#171614] bg-[#f5f3ee]' : ''
                      }`}
                    >
                      <SlidersIcon className="h-3.5 w-3.5" />
                      <span>{isOpen ? 'Done' : 'Layers'}</span>
                    </button>
                    <button
                      onClick={() => openPreview(f)}
                      className="btn-secondary py-1.5 px-3 text-xs"
                    >
                      <EyeIcon className="h-3.5 w-3.5" />
                      <span>Preview</span>
                    </button>
                    <button
                      aria-label={`Remove ${f.name}`}
                      onClick={() =>
                        act(
                          () => api(`/api/friends/${f.userId}`, { method: 'DELETE' }),
                          `Removed ${f.name}.`
                        )
                      }
                      className="btn-danger py-1.5 px-2.5 text-xs"
                    >
                      <TrashIcon className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="space-y-4 rounded-2xl border border-[#ece8e0] bg-[#faf9f6] p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="eyebrow mr-1">Preset:</span>
                      {SharingPresets.map((preset) => {
                        const active = f.myRule.preset === preset;
                        return (
                          <button
                            key={preset}
                            onClick={() => updateSharing(f.userId, { preset })}
                            className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                              active
                                ? 'border-[#171614] bg-[#171614] text-white'
                                : 'border-[#e2ddd4] bg-white text-[#4a4741] hover:bg-[#f5f3ee]'
                            }`}
                          >
                            {PRESET_META[preset].label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {ProfileFieldNames.map((field) => {
                        const checked = f.myRule.visibleFields.includes(field);
                        return (
                          <button
                            key={field}
                            type="button"
                            onClick={() => {
                              const next = checked
                                ? f.myRule.visibleFields.filter((x) => x !== field)
                                : [...f.myRule.visibleFields, field];
                              void updateSharing(f.userId, { visibleFields: next });
                            }}
                            className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                              checked
                                ? 'border-[#c3ddd0] bg-[#e8f2ec] text-[#14533c]'
                                : 'border-[#e2ddd4] bg-white text-[#6e6a61] hover:text-[#171614]'
                            }`}
                          >
                            <span>{FIELD_LABELS[field]}</span>
                            {checked ? (
                              <EyeIcon className="h-3.5 w-3.5 shrink-0" />
                            ) : (
                              <EyeOffIcon className="h-3.5 w-3.5 shrink-0 opacity-60" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </section>

      {preview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#171614]/50 p-4 backdrop-blur-xs">
          <div className="animate-rise max-h-[90dvh] w-full max-w-md space-y-4 overflow-y-auto rounded-3xl border border-[#e2ddd4] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="eyebrow">Preview mode</p>
                <h2 className="mt-0.5 text-lg font-bold text-[#171614]">
                  How {preview.name} sees you
                </h2>
              </div>
              <button
                onClick={() => setPreview(null)}
                className="rounded-xl p-1 text-[#6e6a61] hover:bg-[#f5f3ee]"
              >
                <XIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 rounded-2xl border border-[#e2ddd4] bg-[#faf9f6] p-4">
              <div className="flex items-center gap-3">
                <Avatar
                  name={preview.profile.name}
                  src={'photoUrl' in preview.profile ? preview.profile.photoUrl : null}
                  size="md"
                />
                <div>
                  <p className="font-display text-base font-bold text-[#171614]">
                    {preview.profile.name}
                  </p>
                  <p className="text-xs text-[#6e6a61]">
                    {preview.profile.campusName} · {preview.profile.campusCity}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5 border-t border-[#ece8e0] pt-3 text-xs text-[#4a4741]">
                {'branch' in preview.profile && (
                  <p>
                    <span className="font-medium text-[#171614]">Branch:</span>{' '}
                    {preview.profile.branch || 'Not set'}
                  </p>
                )}
                {'year' in preview.profile && (
                  <p>
                    <span className="font-medium text-[#171614]">Year:</span>{' '}
                    {preview.profile.year ?? 'Not set'}
                  </p>
                )}
                {'bio' in preview.profile && (
                  <p>
                    <span className="font-medium text-[#171614]">Bio:</span>{' '}
                    {preview.profile.bio || 'Not set'}
                  </p>
                )}
                {'phone' in preview.profile && (
                  <p>
                    <span className="font-medium text-[#171614]">Phone:</span>{' '}
                    {preview.profile.phone || 'Not set'}
                  </p>
                )}
                {'gender' in preview.profile && (
                  <p>
                    <span className="font-medium text-[#171614]">Gender:</span>{' '}
                    {preview.profile.gender?.replaceAll('_', ' ') || 'Not set'}
                  </p>
                )}
                {'interests' in preview.profile && (
                  <p>
                    <span className="font-medium text-[#171614]">Interests:</span>{' '}
                    {preview.profile.interests?.length
                      ? preview.profile.interests.join(', ')
                      : 'Not set'}
                  </p>
                )}
                {'socialLinks' in preview.profile && (
                  <p>
                    <span className="font-medium text-[#171614]">Socials:</span>{' '}
                    {preview.profile.socialLinks &&
                    Object.keys(preview.profile.socialLinks).length > 0
                      ? Object.keys(preview.profile.socialLinks).join(', ')
                      : 'Not set'}
                  </p>
                )}
              </div>
            </div>

            <div className="flex justify-end">
              <button onClick={() => setPreview(null)} className="btn-primary py-2 text-xs">
                Close preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
