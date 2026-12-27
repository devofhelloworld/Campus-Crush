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

const PRESET_LABELS: Record<SharingPreset, string> = {
  ACQUAINTANCE: 'Acquaintance',
  FRIEND: 'Friend',
  CLOSE_FRIEND: 'Close friend',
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

  async function updateSharing(friendUserId: string, body: { preset?: SharingPreset; visibleFields?: ProfileFieldName[] }) {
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

  if (loading || !user) return <p className="py-12 text-center text-sm text-[#5d5b63]">Loading…</p>;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">Friends &amp; per-friend sharing</h1>
          <p className="text-xs text-[#5d5b63]">
            New friends start as Acquaintance (name &amp; campus only). Changes apply immediately.
          </p>
        </div>
        <Link href="/search" className="btn-secondary py-1.5 text-xs">Find students</Link>
      </div>

      {notice && <p className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800">{notice}</p>}
      {error && <p className="rounded-lg bg-red-50 p-3 text-xs text-red-700">{error}</p>}

      {incoming.length > 0 && (
        <section className="card space-y-3">
          <h2 className="text-sm font-semibold">Incoming requests ({incoming.length})</h2>
          {incoming.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-[#f0ece7] pt-3 first:border-0 first:pt-0">
              <div>
                <p className="text-sm font-medium">{r.name}</p>
                <p className="text-xs text-[#5d5b63]">{r.campusName}</p>
              </div>
              <div className="flex gap-2">
                <button onClick={() => act(() => api(`/api/friends/requests/${r.id}/accept`, { method: 'POST' }), `Accepted ${r.name} (Acquaintance sharing).`)} className="btn-primary py-1.5 text-xs">
                  Accept
                </button>
                <button onClick={() => act(() => api(`/api/friends/requests/${r.id}/decline`, { method: 'POST' }), `Declined ${r.name}.`)} className="btn-secondary py-1.5 text-xs">
                  Decline
                </button>
              </div>
            </div>
          ))}
        </section>
      )}

      {outgoing.length > 0 && (
        <section className="card space-y-3">
          <h2 className="text-sm font-semibold">Sent requests ({outgoing.length})</h2>
          {outgoing.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-[#f0ece7] pt-3 first:border-0 first:pt-0">
              <div>
                <p className="text-sm font-medium">{r.name}</p>
                <p className="text-xs text-[#5d5b63]">{r.campusName} · Pending</p>
              </div>
              <button onClick={() => act(() => api(`/api/friends/requests/${r.id}`, { method: 'DELETE' }), 'Request cancelled.')} className="btn-secondary py-1.5 text-xs">
                Cancel
              </button>
            </div>
          ))}
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">Your friends ({friends.length})</h2>
        {friends.length === 0 ? (
          <p className="card text-center text-sm text-[#5d5b63]">
            No friends yet. Head to <Link href="/search" className="text-[#c83e59] underline">People</Link> to send a request.
          </p>
        ) : (
          friends.map((f) => {
            const isOpen = expandedId === f.userId;
            return (
              <div key={f.friendshipId} className="card space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold">{f.name}</p>
                    <p className="text-xs text-[#5d5b63]">
                      {f.campusName} · Sharing preset: <span className="font-medium text-[#1a1a1f]">{f.myRule.preset.replace('_', ' ')}</span>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link href={`/users/${f.userId}`} className="btn-secondary py-1.5 text-xs">View profile</Link>
                    <Link href="/chat" className="btn-primary py-1.5 text-xs">Chat</Link>
                    <button onClick={() => setExpandedId(isOpen ? null : f.userId)} className="btn-secondary py-1.5 text-xs">
                      {isOpen ? 'Close' : 'Manage sharing'}
                    </button>
                    <button onClick={() => openPreview(f)} className="btn-secondary py-1.5 text-xs">
                      Preview
                    </button>
                    <button onClick={() => act(() => api(`/api/friends/${f.userId}`, { method: 'DELETE' }), `Removed ${f.name}.`)} className="btn-danger py-1.5 text-xs">
                      Remove
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="space-y-3 border-t border-[#f0ece7] pt-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-medium text-[#5d5b63]">Presets:</span>
                      {SharingPresets.map((preset) => (
                        <button
                          key={preset}
                          onClick={() => updateSharing(f.userId, { preset })}
                          className={`rounded-md border px-2.5 py-1 text-xs transition ${
                            f.myRule.preset === preset
                              ? 'border-[#c83e59] bg-[#fdf2f4] font-medium text-[#c83e59]'
                              : 'border-[#e6e1db] bg-white hover:bg-[#f4f1ed]'
                          }`}
                        >
                          {PRESET_LABELS[preset]}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {ProfileFieldNames.map((field) => {
                        const checked = f.myRule.visibleFields.includes(field);
                        return (
                          <label key={field} className="flex items-center gap-2 text-xs">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                const next = checked
                                  ? f.myRule.visibleFields.filter((x) => x !== field)
                                  : [...f.myRule.visibleFields, field];
                                void updateSharing(f.userId, { visibleFields: next });
                              }}
                            />
                            <span>{FIELD_LABELS[field]}</span>
                          </label>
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
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#e6e1db] bg-white p-5 shadow-lg space-y-3">
            <h2 className="text-base font-semibold">How {preview.name} sees your profile</h2>
            <div className="rounded-xl border border-[#e6e1db] bg-[#faf9f7] p-4 space-y-1.5 text-sm">
              <p className="font-semibold">{preview.profile.name}</p>
              <p className="text-xs text-[#5d5b63]">{preview.profile.campusName} · {preview.profile.campusCity}</p>
              {'branch' in preview.profile && <p className="text-xs"><strong>Branch:</strong> {preview.profile.branch || 'Not set'}</p>}
              {'year' in preview.profile && <p className="text-xs"><strong>Year:</strong> {preview.profile.year ?? 'Not set'}</p>}
              {'bio' in preview.profile && <p className="text-xs"><strong>Bio:</strong> {preview.profile.bio || 'Not set'}</p>}
              {'phone' in preview.profile && <p className="text-xs"><strong>Phone:</strong> {preview.profile.phone || 'Not set'}</p>}
              {'gender' in preview.profile && <p className="text-xs"><strong>Gender:</strong> {preview.profile.gender?.replaceAll('_', ' ') || 'Not set'}</p>}
              {'interests' in preview.profile && (
                <p className="text-xs"><strong>Interests:</strong> {preview.profile.interests?.length ? preview.profile.interests.join(', ') : 'Not set'}</p>
              )}
              {'photoUrl' in preview.profile && <p className="text-xs"><strong>Photo:</strong> {preview.profile.photoUrl || 'Not set'}</p>}
              {'socialLinks' in preview.profile && (
                <p className="text-xs">
                  <strong>Socials:</strong>{' '}
                  {preview.profile.socialLinks && Object.keys(preview.profile.socialLinks).length > 0
                    ? Object.keys(preview.profile.socialLinks).join(', ')
                    : 'Not set'}
                </p>
              )}
            </div>
            <div className="flex justify-end">
              <button onClick={() => setPreview(null)} className="btn-secondary py-1.5 text-xs">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
