'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { CrushEntryDTO, CrushMatchDTO, PublicProfileDTO } from '@campus-crush/shared';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';
import { Avatar } from '@/components/Avatar';
import {
  ArrowRightIcon,
  LockIcon,
  PlusIcon,
  RoseIcon,
  SearchIcon,
  XIcon,
} from '@/components/Icons';

export default function CrushesPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [crushes, setCrushes] = useState<CrushEntryDTO[]>([]);
  const [matches, setMatches] = useState<CrushMatchDTO[]>([]);
  const [maxCrushes, setMaxCrushes] = useState(5);
  const [changesLeft, setChangesLeft] = useState(5);
  const [query, setQuery] = useState('');
  const [searched, setSearched] = useState(false);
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
      setSearched(true);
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

  if (loading || !user) {
    return <div className="mx-auto h-96 max-w-2xl animate-pulse rounded-3xl border border-[#efc8d2] bg-[#fdf1f4]" />;
  }

  const slots = Array.from({ length: maxCrushes }, (_, i) => crushes[i] ?? null);

  return (
    <div className="theme-crush animate-rise mx-auto max-w-2xl space-y-6">
      {/* Dedicated Rose Sanctuary Header — the one place in Mutual with roses */}
      <section className="relative overflow-hidden rounded-3xl border border-[#efc8d2] bg-gradient-to-br from-[#fdf1f4] via-[#fff7f9] to-[#f9e3e9] p-5 sm:p-8">
        <div className="pointer-events-none absolute -top-8 -right-8 hidden opacity-[0.11] text-[#b82f52] sm:block">
          <RoseIcon className="h-44 w-44" />
        </div>
        <div className="relative space-y-2.5 sm:space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#efc8d2] bg-white/80 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#b82f52]">
            <RoseIcon className="h-3.5 w-3.5" />
            <span>Private until mutual</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#5e1629] sm:text-4xl">
            Secret crush
          </h1>
          <p className="hidden max-w-lg text-sm leading-relaxed text-[#7c3d4e] sm:block">
            Pick up to {maxCrushes} students privately. Nobody is ever told unless you both quietly
            pick each other.
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-0.5 sm:pt-1">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#efc8d2] bg-white/85 px-3 py-1 font-mono text-[11px] font-medium text-[#7d1f37]">
              <LockIcon className="h-3.5 w-3.5 text-[#b82f52]" />
              <span>{crushes.length}/{maxCrushes}</span>
            </span>
            <span className="rounded-full border border-[#efc8d2] bg-white/85 px-3 py-1 font-mono text-[11px] font-medium text-[#7d1f37]">
              {changesLeft} edit{changesLeft === 1 ? '' : 's'} left
            </span>
          </div>
        </div>
      </section>

      {notice && (
        <p className="flex items-center gap-2 rounded-2xl border border-[#efc8d2] bg-[#fdf1f4] px-4 py-3 text-xs font-medium text-[#7d1f37]">
          <RoseIcon className="h-4 w-4 shrink-0 text-[#b82f52]" />
          <span>{notice}</span>
        </p>
      )}
      {error && <p className="alert-error">{error}</p>}

      {/* Mutual Matches Showcase */}
      {matches.length > 0 && (
        <section className="space-y-3 rounded-3xl border border-[#e5a8b8] bg-[#fdf1f4] p-5 sm:p-6">
          <div className="flex items-center gap-2 text-[#962341]">
            <RoseIcon className="h-5 w-5" />
            <h2 className="font-display text-lg font-bold tracking-tight">
              Mutual matches ({matches.length})
            </h2>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {matches.map((m) => (
              <Link
                key={m.id}
                href={`/users/${m.userId}`}
                className="group flex items-center justify-between gap-3 rounded-2xl border border-[#efc8d2] bg-white p-3.5 transition hover:border-[#b82f52]/60 hover:shadow-[0_8px_20px_-12px_rgba(184,47,82,0.3)]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={m.name} size="sm" variant="crush" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#5e1629]">{m.name}</p>
                    <p className="truncate text-xs text-[#8f4c5d]">{m.campusName}</p>
                  </div>
                </div>
                <ArrowRightIcon className="h-4 w-4 shrink-0 text-[#b82f52] transition-transform group-hover:translate-x-0.5" />
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 5-Slot Private Rose Grid */}
      <section className="rounded-3xl border border-[#efc8d2] bg-white p-4 sm:p-6">
        <div className="mb-3 flex items-center justify-between sm:mb-4">
          <div>
            <h2 className="font-display text-base font-bold text-[#5e1629] sm:text-lg">
              Your private list
            </h2>
            <p className="hidden text-xs text-[#8f4c5d] sm:block">
              Visible strictly to you — never leaves your vault.
            </p>
          </div>
          <div className="flex items-center gap-1" aria-hidden="true">
            {slots.map((entry, idx) => (
              <span
                key={idx}
                className={`h-2.5 w-2.5 rounded-full transition ${
                  entry ? 'bg-[#b82f52]' : 'bg-[#f4d8df]'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="space-y-2.5">
          {slots.map((entry, idx) =>
            entry ? (
              <div
                key={entry.userId}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#efc8d2] bg-[#fdf7f9] p-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="font-mono text-[11px] font-semibold text-[#b82f52]">
                    0{idx + 1}
                  </span>
                  <Avatar name={entry.name} size="sm" variant="crush" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#5e1629]">{entry.name}</p>
                    <p className="truncate text-xs text-[#8f4c5d]">{entry.campusName}</p>
                  </div>
                </div>
                <button
                  onClick={() => removeCrush(entry.userId)}
                  aria-label={`Remove ${entry.name}`}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#efc8d2] bg-white px-2.5 py-1.5 text-xs font-medium text-[#7d1f37] transition hover:bg-[#fdf1f4]"
                >
                  <XIcon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Remove</span>
                </button>
              </div>
            ) : (
              <div
                key={`empty-${idx}`}
                className="flex items-center gap-3 rounded-2xl border border-dashed border-[#efc8d2] bg-[#fffafb] px-3.5 py-3 text-[#b88694]"
              >
                <span className="font-mono text-[11px] font-medium">0{idx + 1}</span>
                <RoseIcon className="h-4 w-4 opacity-50" />
                <span className="text-xs">Open private slot</span>
              </div>
            )
          )}
        </div>
      </section>

      {/* Add a Crush Search */}
      {crushes.length < maxCrushes && (
        <section className="rounded-3xl border border-[#efc8d2] bg-white p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="font-display text-base font-bold text-[#5e1629] sm:text-lg">Add a crush</h2>
            <p className="hidden text-xs text-[#8f4c5d] sm:block">
              Search verified students at {user.campus.name}. They won&apos;t know unless it&apos;s mutual.
            </p>
          </div>
          <form onSubmit={searchStudents} className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <input
                className="input border-[#efc8d2] pr-10"
                placeholder="Search students by name…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <SearchIcon className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[#b88694]" />
            </div>
            <button type="submit" className="btn-crush whitespace-nowrap px-5">
              Search
            </button>
          </form>

          {searched && candidates.length === 0 && (
            <p className="rounded-2xl bg-[#fdf7f9] p-4 text-center text-xs text-[#8f4c5d]">
              No matching students found to add.
            </p>
          )}

          {candidates.length > 0 && (
            <div className="space-y-2">
              {candidates.map((u) => (
                <div
                  key={u.userId}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-[#efc8d2] bg-[#fdf7f9]/60 p-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={u.name} src={u.photoUrl} size="sm" variant="crush" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#5e1629]">{u.name}</p>
                      <p className="truncate text-xs text-[#8f4c5d]">{u.campusName}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => addCrush(u.userId)}
                    className="btn-crush py-1.5 px-3 text-xs whitespace-nowrap"
                  >
                    <PlusIcon className="h-3.5 w-3.5" />
                    <span>Add</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Quiet Vault Guarantees */}
      <section className="grid gap-2.5 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#efc8d2]/80 bg-[#fffafb] p-3.5 text-xs">
          <p className="font-display font-bold text-[#5e1629]">Zero one-sided alerts</p>
          <p className="mt-1 leading-relaxed text-[#8f4c5d]">
            Nobody gets notified or teased unless both students pick each other.
          </p>
        </div>
        <div className="rounded-2xl border border-[#efc8d2]/80 bg-[#fffafb] p-3.5 text-xs">
          <p className="font-display font-bold text-[#5e1629]">Anti-guessing cap</p>
          <p className="mt-1 leading-relaxed text-[#8f4c5d]">
            Daily edits are capped to prevent fishing through campus rosters.
          </p>
        </div>
        <div className="rounded-2xl border border-[#efc8d2]/80 bg-[#fffafb] p-3.5 text-xs">
          <p className="font-display font-bold text-[#5e1629]">Private to you</p>
          <p className="mt-1 leading-relaxed text-[#8f4c5d]">
            Your list never appears on your profile, friends page, or search.
          </p>
        </div>
      </section>
    </div>
  );
}
