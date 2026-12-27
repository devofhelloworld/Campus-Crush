'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { PublicProfileDTO } from '@campus-crush/shared';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';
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

  if (loading || !user) return <p className="py-12 text-center text-sm text-[#5d5b63]">Loading…</p>;

  return (
    <div className="space-y-5">
      <div className="card">
        <h1 className="text-xl font-semibold">Students at {user.campus.name}</h1>
        <p className="mt-1 text-xs text-[#5d5b63]">
          Shows only students who opted into search and are not blocked. Hidden fields never leave the server.
        </p>
        <form
          onSubmit={(e) => { e.preventDefault(); void runSearch(query); }}
          className="mt-4 flex flex-col gap-2 sm:flex-row"
        >
          <input className="input" placeholder="Search by name…" value={query} onChange={(e) => setQuery(e.target.value)} />
          <button type="submit" disabled={searching} className="btn-primary whitespace-nowrap">
            {searching ? 'Searching…' : 'Search'}
          </button>
        </form>
      </div>

      {notice && <p className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800">{notice}</p>}
      {error && <p className="rounded-lg bg-red-50 p-3 text-xs text-red-700">{error}</p>}

      {results.length === 0 ? (
        <p className="card text-center text-sm text-[#5d5b63]">No students matched your search.</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {results.map((student) => (
            <div key={student.userId} className="card flex flex-col justify-between gap-3">
              <div>
                <Link href={`/users/${student.userId}`} className="font-semibold hover:underline">
                  {student.name}
                </Link>
                <p className="text-xs text-[#5d5b63]">{student.campusName}</p>
                {(student.branch || student.year) && (
                  <p className="mt-2 text-xs text-[#4a4850]">
                    {[student.branch, student.year ? `Year ${student.year}` : null].filter(Boolean).join(' · ')}
                  </p>
                )}
                {student.bio && <p className="mt-1 text-sm text-[#4a4850]">{student.bio}</p>}
                {student.interests && student.interests.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {student.interests.map((tag) => (
                      <span key={tag} className="rounded-full bg-[#f4f1ed] px-2 py-0.5 text-[11px]">{tag}</span>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {student.friendshipStatus === 'ACCEPTED' ? (
                  <Link href="/friends" className="btn-secondary py-1.5 text-xs">Friends · Sharing</Link>
                ) : (
                  <button onClick={() => handleFriendAction(student)} className="btn-primary py-1.5 text-xs">
                    {student.friendshipStatus === 'PENDING_SENT'
                      ? 'Cancel request'
                      : student.friendshipStatus === 'PENDING_RECEIVED'
                      ? 'Accept request'
                      : 'Add friend'}
                  </button>
                )}
                <button onClick={() => setReportTarget(student)} className="btn-secondary py-1.5 text-xs">
                  Report
                </button>
                <button onClick={() => handleBlock(student)} className="btn-danger py-1.5 text-xs">
                  Block
                </button>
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
