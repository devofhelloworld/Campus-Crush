'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { CrushEntryDTO, CrushMatchDTO, PublicProfileDTO } from '@campus-crush/shared';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';

export default function CrushesPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [crushes, setCrushes] = useState<CrushEntryDTO[]>([]);
  const [matches, setMatches] = useState<CrushMatchDTO[]>([]);
  const [maxCrushes, setMaxCrushes] = useState(5);
  const [changesLeft, setChangesLeft] = useState(5);
  const [query, setQuery] = useState('');
  const [candidates, setCandidates] = useState<PublicProfileDTO[]>([]);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await api<{
        maxCrushes: number;
        changesRemainingToday: number;
        crushes: CrushEntryDTO[];
        matches: CrushMatchDTO[];
      }>('/api/crushes');
      setMaxCrushes(data.maxCrushes);
      setChangesLeft(data.changesRemainingToday);
      setCrushes(data.crushes);
      setMatches(data.matches);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load crushes.');
    }
  }, []);

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
    if (user) void load();
  }, [loading, user, router, load]);

  async function searchStudents(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      const res = await api<{ users: PublicProfileDTO[] }>(`/api/users/search?q=${encodeURIComponent(query)}`);
      const existing = new Set(crushes.map((c) => c.userId));
      setCandidates(res.users.filter((u) => !existing.has(u.userId)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Search failed.');
    }
  }

  async function addCrush(toUserId: string) {
    setError('');
    setNotice('');
    try {
      const res = await api<{ matched: boolean; message: string }>('/api/crushes', {
        method: 'POST',
        body: JSON.stringify({ toUserId }),
      });
      setNotice(res.message);
      setCandidates((prev) => prev.filter((c) => c.userId !== toUserId));
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not add crush.');
    }
  }

  async function removeCrush(toUserId: string) {
    setError('');
    setNotice('');
    try {
      const res = await api<{ message: string }>(`/api/crushes/${toUserId}`, { method: 'DELETE' });
      setNotice(res.message);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not remove crush.');
    }
  }

  if (loading || !user) return <p className="py-12 text-center text-sm text-[#5d5b63]">Loading…</p>;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Secret crush</h1>
        <p className="mt-1 text-xs text-[#5d5b63]">
          Pick up to {maxCrushes} students privately. Someone is notified only if you both choose
          each other. Changes remaining today: <strong>{changesLeft}</strong>.
        </p>
      </div>

      {notice && <p className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800">{notice}</p>}
      {error && <p className="rounded-lg bg-red-50 p-3 text-xs text-red-700">{error}</p>}

      {matches.length > 0 && (
        <section className="card border-[#f2d0d7] bg-[#fdf2f4]/60 space-y-3">
          <h2 className="text-sm font-semibold text-[#a93048]">Mutual matches ({matches.length})</h2>
          {matches.map((m) => (
            <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-3 border border-[#f2d0d7]">
              <div>
                <p className="text-sm font-semibold">{m.name}</p>
                <p className="text-xs text-[#5d5b63]">{m.campusName}</p>
              </div>
              <Link href={`/users/${m.userId}`} className="btn-secondary py-1.5 text-xs">
                View profile
              </Link>
            </div>
          ))}
        </section>
      )}

      <section className="card space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Your private list ({crushes.length}/{maxCrushes})</h2>
        </div>
        {crushes.length === 0 ? (
          <p className="text-xs text-[#5d5b63]">Your list is empty. Only you can ever see it.</p>
        ) : (
          crushes.map((c) => (
            <div key={c.userId} className="flex items-center justify-between border-t border-[#f0ece7] pt-3 first:border-0 first:pt-0">
              <div>
                <p className="text-sm font-medium">{c.name}</p>
                <p className="text-xs text-[#5d5b63]">{c.campusName}</p>
              </div>
              <button onClick={() => removeCrush(c.userId)} className="btn-secondary py-1 text-xs">
                Remove
              </button>
            </div>
          ))
        )}
      </section>

      {crushes.length < maxCrushes && (
        <section className="card space-y-3">
          <h2 className="text-sm font-semibold">Add a crush</h2>
          <form onSubmit={searchStudents} className="flex flex-col gap-2 sm:flex-row">
            <input className="input" placeholder="Search campus students by name…" value={query} onChange={(e) => setQuery(e.target.value)} />
            <button type="submit" className="btn-primary whitespace-nowrap">Search</button>
          </form>
          {candidates.length > 0 && (
            <div className="space-y-2 pt-1">
              {candidates.map((u) => (
                <div key={u.userId} className="flex items-center justify-between rounded-lg border border-[#e6e1db] p-2.5">
                  <div>
                    <p className="text-sm font-medium">{u.name}</p>
                    <p className="text-xs text-[#5d5b63]">{u.campusName}</p>
                  </div>
                  <button onClick={() => addCrush(u.userId)} className="btn-primary py-1 text-xs">
                    Add
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
