'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { URGENT_REPORT_SLA_HOURS } from '@campus-crush/shared';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';
import { Avatar } from '@/components/Avatar';
import { ArrowRightIcon, BanIcon, FlagIcon, ShieldIcon } from '@/components/Icons';

interface BlockEntry {
  id: string;
  userId: string;
  name: string;
  campusName: string;
  createdAt: string;
}

export default function SafetyPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [blocks, setBlocks] = useState<BlockEntry[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
      return;
    }
    if (user) {
      api<{ blocks: BlockEntry[] }>('/api/safety/blocks')
        .then((d) => setBlocks(d.blocks))
        .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load blocks.'));
    }
  }, [loading, user, router]);

  async function unblock(userId: string) {
    await api(`/api/safety/blocks/${userId}`, { method: 'DELETE' });
    setBlocks((prev) => prev.filter((b) => b.userId !== userId));
  }

  if (loading || !user) {
    return <div className="mx-auto h-64 max-w-2xl animate-pulse rounded-3xl border border-[#e2ddd4] bg-white/70" />;
  }

  return (
    <div className="animate-rise mx-auto max-w-2xl space-y-5">
      {/* Editorial Safety Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-[#c3ddd0] bg-gradient-to-br from-[#e8f2ec]/80 via-white to-[#f4f9f6] p-5 sm:p-6">
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="eyebrow hidden text-[#14533c] sm:block">Control &amp; protection</p>
            <h1 className="text-xl font-bold tracking-tight text-[#171614] sm:mt-1 sm:text-3xl">
              Safety &amp; blocks
            </h1>
            <p className="mt-1 hidden max-w-lg text-xs leading-relaxed text-[#385447] sm:block">
              Blocking stops all interaction immediately and hides both accounts from each other
              across Mutual, including anonymous chat matching.
            </p>
          </div>
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#14533c] text-white">
            <ShieldIcon className="h-5 w-5" />
          </span>
        </div>

        <div className="relative mt-4 grid gap-2 sm:grid-cols-3">
          <div className="flex items-center gap-2 rounded-2xl border border-[#c3ddd0] bg-white/85 px-3 py-2 text-[11px]">
            <BanIcon className="h-3.5 w-3.5 shrink-0 text-[#14533c]" />
            <span className="font-medium text-[#114230]">Instant mutual hide</span>
          </div>
          <div className="flex items-center gap-2 rounded-2xl border border-[#c3ddd0] bg-white/85 px-3 py-2 text-[11px]">
            <ShieldIcon className="h-3.5 w-3.5 shrink-0 text-[#14533c]" />
            <span className="font-medium text-[#114230]">Zero anon rematching</span>
          </div>
          <div className="flex items-center gap-2 rounded-2xl border border-[#c3ddd0] bg-white/85 px-3 py-2 text-[11px]">
            <FlagIcon className="h-3.5 w-3.5 shrink-0 text-[#14533c]" />
            <span className="font-medium text-[#114230]">{URGENT_REPORT_SLA_HOURS}h urgent SLA</span>
          </div>
        </div>
      </section>

      <section className="card space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-[#171614]">
            Blocked accounts ({blocks.length})
          </h2>
        </div>
        {error && <p className="alert-error">{error}</p>}
        {blocks.length === 0 ? (
          <div className="rounded-2xl border border-[#ece8e0] bg-[#faf9f6] py-10 text-center">
            <ShieldIcon className="mx-auto h-6 w-6 text-[#14533c]" />
            <p className="mt-2 font-display text-sm font-bold text-[#171614]">No blocked accounts</p>
            <p className="mt-0.5 text-xs text-[#6e6a61]">
              Anyone you block from People, Chat, or Anonymous chat will show up here.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {blocks.map((b) => (
              <div
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#ece8e0] bg-[#faf9f6] p-3"
              >
                <div className="flex items-center gap-3">
                  <Avatar name={b.name} size="sm" />
                  <div>
                    <p className="text-sm font-semibold text-[#171614]">{b.name}</p>
                    <p className="text-xs text-[#6e6a61]">{b.campusName}</p>
                  </div>
                </div>
                <button onClick={() => unblock(b.userId)} className="btn-secondary py-1.5 px-3 text-xs">
                  Unblock
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <Link
        href="/grievance"
        className="card-interactive flex items-center justify-between gap-4 border-[#c3ddd0] bg-[#e8f2ec]/50"
      >
        <div>
          <h2 className="font-display text-base font-bold text-[#114230]">Need urgent help?</h2>
          <p className="mt-1 text-xs leading-relaxed text-[#385447]">
            For non-consensual intimate imagery, underage accounts, or formal complaints, reach our
            grievance contact ({URGENT_REPORT_SLA_HOURS}-hour priority SLA).
          </p>
        </div>
        <ArrowRightIcon className="h-4 w-4 shrink-0 text-[#14533c]" />
      </Link>
    </div>
  );
}
