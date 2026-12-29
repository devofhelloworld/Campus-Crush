'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { PublicProfileDTO } from '@campus-crush/shared';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';
import { Avatar } from '@/components/Avatar';
import {
  BanIcon,
  CheckIcon,
  FlagIcon,
  SearchIcon,
  SlidersIcon,
  UsersIcon,
} from '@/components/Icons';
import { ReportModal } from '@/components/ReportModal';

export default function SearchPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PublicProfileDTO[]>([]);
  const [searching, setSearching] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [reportTarget, setReportTarget] = useState<PublicProfileDTO | null>(null);

  const runSearch = useCallback(async (q: string) => {
    setSearching(true);
    setError('');
    try {
      const data = await api<{ users: PublicProfileDTO[] }>(`/api/users/search?q=${encodeURIComponent(q)}`);
      setResults(data.users);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Search failed.');
    } finally {
      setSearching(false);
    }
  }, []);

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
    if (user) void runSearch('');
  }, [loading, user, router, runSearch]);

  async function handleFriendAction(target: PublicProfileDTO) {
    setError('');
    try {
      if (target.friendshipStatus === 'NONE' || !target.friendshipStatus) {
        await api('/api/friends/requests', {
          method: 'POST',
          body: JSON.stringify({ receiverId: target.userId }),
        });
        setNotice(`Friend request sent to ${target.name}.`);
      } else if (target.friendshipStatus === 'PENDING_SENT' && target.friendshipId) {
        await api(`/api/friends/requests/${target.friendshipId}`, { method: 'DELETE' });
        setNotice(`Cancelled request to ${target.name}.`);
      } else if (target.friendshipStatus === 'PENDING_RECEIVED' && target.friendshipId) {
        await api(`/api/friends/requests/${target.friendshipId}/accept`, { method: 'POST' });
        setNotice(`Accepted ${target.name} with Acquaintance sharing.`);
      }
      await runSearch(query);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Friend action failed.');
    }
  }

  async function handleBlock(target: PublicProfileDTO) {
    try {
      await api('/api/safety/blocks', {
        method: 'POST',
        body: JSON.stringify({ userId: target.userId }),
      });
      setResults((prev) => prev.filter((u) => u.userId !== target.userId));
      setNotice(`Blocked ${target.name}.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not block user.');
    }
  }

  if (loading || !user) {
    return <div className="h-80 animate-pulse rounded-3xl border border-[#e2ddd4] bg-white/70" />;
  }

  return (
    <div className="animate-rise space-y-6">
      <section className="relative overflow-hidden rounded-3xl border border-[#e2ddd4] bg-white p-4 shadow-[0_2px_10px_rgba(23,22,20,0.03)] sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-14 h-52 w-52 rounded-full bg-[#14533c]/[0.06] blur-3xl"
        />
        <div className="relative space-y-3 sm:space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="eyebrow hidden sm:block">Verified directory</p>
              <h1 className="text-xl font-bold tracking-tight text-[#171614] sm:mt-1 sm:text-3xl">
                People at {user.campus.name}
              </h1>
              <p className="mt-1 hidden text-xs text-[#6e6a61] sm:block">
                Shows only students who opted into search and aren&apos;t blocked. Hidden fields never leave the server.
              </p>
            </div>
            <span className="rounded-full border border-[#c3ddd0] bg-[#e8f2ec] px-3 py-1 font-mono text-[10px] font-semibold text-[#14533c]">
              {searching ? 'Searching…' : `${results.length} found`}
            </span>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runSearch(query);
            }}
            className="flex gap-2"
          >
            <div className="relative flex-1">
              <input
                className="input rounded-full bg-[#faf9f6] pr-10 sm:rounded-xl"
                placeholder="Search by name…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <SearchIcon className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[#969187]" />
            </div>
            <button type="submit" disabled={searching} className="btn-primary whitespace-nowrap px-4 sm:px-6">
              {searching ? '…' : 'Search'}
            </button>
          </form>
        </div>
      </section>

      {notice && <p className="alert-success">{notice}</p>}
      {error && <p className="alert-error">{error}</p>}

      {results.length === 0 ? (
        <div className="card py-14 text-center space-y-2">
          <UsersIcon className="mx-auto h-6 w-6 text-[#969187]" />
          <p className="text-sm font-medium text-[#171614]">No students found</p>
          <p className="text-xs text-[#6e6a61]">Try a different name or clear your search filter.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((student) => (
            <div key={student.userId} className="card flex flex-col justify-between gap-4 p-5">
              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  <Avatar name={student.name} src={student.photoUrl} size="md" />
                  <div className="min-w-0">
                    <Link
                      href={`/users/${student.userId}`}
                      className="block truncate font-display text-base font-bold text-[#171614] hover:text-[#14533c] hover:underline"
                    >
                      {student.name}
                    </Link>
                    <p className="truncate text-xs text-[#6e6a61]">{student.campusName}</p>
                    {(student.branch || student.year) && (
                      <p className="mt-1 inline-flex rounded-full border border-[#e2ddd4] bg-[#f5f3ee] px-2 py-0.5 font-mono text-[10px] font-medium text-[#4a4741]">
                        {[student.branch, student.year ? `Yr ${student.year}` : null]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    )}
                  </div>
                </div>

                {student.bio && (
                  <p className="line-clamp-3 text-sm leading-relaxed text-[#4a4741]">
                    {student.bio}
                  </p>
                )}

                {student.interests && student.interests.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {student.interests.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full border border-[#e2ddd4] bg-[#faf9f6] px-2.5 py-0.5 text-[11px] font-medium text-[#4a4741]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-[#ece8e0] pt-3">
                {student.friendshipStatus === 'ACCEPTED' ? (
                  <Link href="/friends" className="btn-secondary flex-1 py-2 text-xs">
                    <SlidersIcon className="h-3.5 w-3.5" />
                    <span>Friends</span>
                  </Link>
                ) : (
                  <button
                    onClick={() => handleFriendAction(student)}
                    className={`flex-1 py-2 text-xs ${
                      student.friendshipStatus === 'PENDING_SENT'
                        ? 'btn-secondary'
                        : 'btn-pine'
                    }`}
                  >
                    {student.friendshipStatus === 'PENDING_RECEIVED' && (
                      <CheckIcon className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {student.friendshipStatus === 'PENDING_SENT'
                        ? 'Cancel request'
                        : student.friendshipStatus === 'PENDING_RECEIVED'
                        ? 'Accept request'
                        : 'Add friend'}
                    </span>
                  </button>
                )}

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setReportTarget(student)}
                    title={`Report ${student.name}`}
                    aria-label={`Report ${student.name}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#e2ddd4] bg-white text-[#6e6a61] transition hover:border-amber-300 hover:bg-amber-50 hover:text-amber-700"
                  >
                    <FlagIcon className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => handleBlock(student)}
                    title={`Block ${student.name}`}
                    aria-label={`Block ${student.name}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-600 transition hover:bg-red-100"
                  >
                    <BanIcon className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {reportTarget && (
        <ReportModal
          targetId={reportTarget.userId}
          targetName={reportTarget.name}
          onClose={() => setReportTarget(null)}
          onSubmitted={(msg) => {
            setNotice(msg);
            void runSearch(query);
          }}
        />
      )}
    </div>
  );
}
