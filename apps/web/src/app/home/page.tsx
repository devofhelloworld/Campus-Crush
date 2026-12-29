'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MAX_CRUSHES } from '@campus-crush/shared';
import { api } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';
import { Avatar } from '@/components/Avatar';
import {
  ArrowRightIcon,
  BellIcon,
  ChatIcon,
  EyeIcon,
  EyeOffIcon,
  MaskIcon,
  RoseIcon,
  SearchIcon,
  ShieldIcon,
  SlidersIcon,
  UsersIcon,
} from '@/components/Icons';

interface QuickStats {
  unreadAlerts: number;
  incomingRequests: number;
  friendsCount: number;
  crushCount: number;
  matchCount: number;
}

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [stats, setStats] = useState<QuickStats | null>(null);

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [loading, user, router]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    Promise.allSettled([
      api<{ unreadCount: number }>('/api/notifications'),
      api<{ friends: unknown[]; incoming: unknown[] }>('/api/friends'),
      api<{ crushes: unknown[]; matches: unknown[] }>('/api/crushes'),
    ]).then(([notifRes, friendsRes, crushRes]) => {
      if (!active) return;
      setStats({
        unreadAlerts: notifRes.status === 'fulfilled' ? notifRes.value.unreadCount : 0,
        friendsCount: friendsRes.status === 'fulfilled' ? friendsRes.value.friends.length : 0,
        incomingRequests: friendsRes.status === 'fulfilled' ? friendsRes.value.incoming.length : 0,
        crushCount: crushRes.status === 'fulfilled' ? crushRes.value.crushes.length : 0,
        matchCount: crushRes.status === 'fulfilled' ? crushRes.value.matches.length : 0,
      });
    });
    return () => {
      active = false;
    };
  }, [user]);

  if (loading || !user) {
    return (
      <div className="space-y-4 py-8">
        <div className="h-32 animate-pulse rounded-3xl border border-[#e2ddd4] bg-white/70" />
        <div className="grid gap-4 md:grid-cols-3">
          <div className="h-48 animate-pulse rounded-3xl border border-[#e2ddd4] bg-white/70" />
          <div className="h-48 animate-pulse rounded-3xl border border-[#e2ddd4] bg-white/70" />
          <div className="h-48 animate-pulse rounded-3xl border border-[#e2ddd4] bg-white/70" />
        </div>
      </div>
    );
  }

  const sharedCount = user.visibleFields.length;

  return (
    <div className="animate-rise space-y-6">
      {/* Editorial Personal Campus Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-[#e2ddd4] bg-white p-5 shadow-[0_2px_10px_rgba(23,22,20,0.03)] sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-12 h-56 w-56 rounded-full bg-[#14533c]/[0.07] blur-3xl"
        />
        <svg
          viewBox="0 0 260 140"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute top-0 right-4 hidden h-full opacity-45 sm:block"
        >
          <circle cx="150" cy="70" r="54" stroke="#14533c" strokeOpacity="0.14" strokeWidth="1.5" />
          <circle cx="195" cy="70" r="54" stroke="#14533c" strokeOpacity="0.1" strokeWidth="1.5" />
        </svg>

        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3.5 sm:gap-5">
            <Avatar
              name={user.name}
              src={user.photoUrl}
              size="md"
              className="sm:h-16 sm:w-16 sm:text-lg"
            />
            <div className="min-w-0 space-y-1.5">
              <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#14533c] sm:text-[11px]">
                <ShieldIcon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{user.campus.name}</span>
              </div>
              <h1 className="truncate text-2xl font-bold tracking-tight text-[#171614] sm:text-3xl">
                Hey, {user.name.split(' ')[0]}
              </h1>
              <div className="hidden flex-wrap items-center gap-2 pt-0.5 sm:flex">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e2ddd4] bg-[#faf9f6] px-2.5 py-0.5 text-xs font-medium text-[#4a4741]">
                  {user.isSearchable ? (
                    <>
                      <EyeIcon className="h-3.5 w-3.5 text-[#14533c]" />
                      Discoverable in search
                    </>
                  ) : (
                    <>
                      <EyeOffIcon className="h-3.5 w-3.5 text-[#6e6a61]" />
                      Hidden from search
                    </>
                  )}
                </span>
                <span className="inline-flex items-center gap-2 rounded-full border border-[#c3ddd0] bg-[#e8f2ec] px-3 py-0.5 font-mono text-[10px] font-semibold text-[#14533c]">
                  <span>{sharedCount}/8 fields shared</span>
                  <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                    {Array.from({ length: 8 }).map((_, i) => (
                      <span
                        key={i}
                        className={`h-1.5 w-1.5 rounded-full ${
                          i < sharedCount ? 'bg-[#14533c]' : 'bg-[#c3ddd0]'
                        }`}
                      />
                    ))}
                  </span>
                </span>
              </div>
            </div>
          </div>

          <Link
            href="/profile"
            aria-label="Edit profile and privacy"
            className="btn-secondary shrink-0 p-2.5 sm:px-4 sm:py-2.5"
          >
            <SlidersIcon className="h-4 w-4" />
            <span className="hidden sm:inline">Edit profile &amp; privacy</span>
          </Link>
        </div>

        {/* Actionable Live Pulse Strip (only shows when there is something worth noticing) */}
        {stats && (stats.incomingRequests > 0 || stats.unreadAlerts > 0 || stats.matchCount > 0) && (
          <div className="relative mt-5 flex flex-wrap gap-2 border-t border-[#ece8e0] pt-4">
            {stats.matchCount > 0 && (
              <Link
                href="/crushes"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#efc8d2] bg-[#fdf1f4] px-3 py-1 text-xs font-semibold text-[#b82f52] transition hover:bg-[#fce6ec]"
              >
                <RoseIcon className="h-3.5 w-3.5" />
                <span>
                  {stats.matchCount} mutual crush{stats.matchCount === 1 ? '' : 'es'}
                </span>
              </Link>
            )}
            {stats.incomingRequests > 0 && (
              <Link
                href="/friends"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#c3ddd0] bg-[#e8f2ec] px-3 py-1 text-xs font-semibold text-[#14533c] transition hover:bg-[#d8ebdf]"
              >
                <UsersIcon className="h-3.5 w-3.5" />
                <span>
                  {stats.incomingRequests} friend request{stats.incomingRequests === 1 ? '' : 's'}
                </span>
              </Link>
            )}
            {stats.unreadAlerts > 0 && (
              <Link
                href="/notifications"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#e2ddd4] bg-[#faf9f6] px-3 py-1 text-xs font-semibold text-[#171614] transition hover:bg-[#f0ede6]"
              >
                <BellIcon className="h-3.5 w-3.5 text-[#14533c]" />
                <span>{stats.unreadAlerts} unread alert{stats.unreadAlerts === 1 ? '' : 's'}</span>
              </Link>
            )}
          </div>
        )}
      </section>

      {/* Primary Three Rooms — each with its signature color & decorative line-art */}
      <section className="grid gap-3 md:grid-cols-3 md:gap-4">
        <Link
          href="/chat"
          className="group relative flex flex-row items-center justify-between gap-4 overflow-hidden rounded-3xl border border-[#c3ddd0] bg-gradient-to-br from-[#e8f2ec] to-[#f4f9f6] p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#14533c]/60 md:flex-col md:items-stretch md:p-6 md:hover:shadow-[0_14px_30px_-18px_rgba(20,83,60,0.35)]"
        >
          <ChatIcon
            aria-hidden="true"
            className="pointer-events-none absolute -right-5 -bottom-5 hidden h-28 w-28 text-[#14533c] opacity-[0.07] transition-transform duration-300 group-hover:scale-105 md:block"
          />
          <div className="relative flex items-center gap-3.5 md:block">
            <div className="flex items-center justify-between">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#14533c] text-white shadow-xs">
                <ChatIcon className="h-5 w-5" />
              </span>
              <span className="hidden items-center gap-1.5 rounded-full border border-[#c3ddd0] bg-white/85 px-2.5 py-0.5 font-mono text-[10px] font-medium text-[#14533c] md:inline-flex">
                <span className="h-1.5 w-1.5 rounded-full bg-[#14533c]" />
                REAL-TIME
              </span>
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight text-[#171614] md:mt-5 md:text-xl">
                Friend chat
              </h2>
              <p className="mt-1.5 hidden text-sm leading-relaxed text-[#385447] md:block">
                Ordered, real-time messaging with your verified campus friends.
              </p>
              <p className="text-xs font-medium text-[#14533c] md:hidden">
                {stats ? `${stats.friendsCount} friend${stats.friendsCount === 1 ? '' : 's'}` : 'Open chat'}
              </p>
            </div>
          </div>
          <div className="relative flex items-center justify-between text-sm font-semibold text-[#14533c] md:mt-6">
            <span className="hidden md:inline">
              {stats ? `${stats.friendsCount} friend${stats.friendsCount === 1 ? '' : 's'}` : 'Open chat'}
            </span>
            <ArrowRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </div>
        </Link>

        <Link
          href="/anonymous"
          className="group relative flex flex-row items-center justify-between gap-4 overflow-hidden rounded-3xl border border-[#2f363c] bg-[#1d2226] p-4 text-white transition-all duration-200 hover:-translate-y-0.5 hover:border-[#4b555e] md:flex-col md:items-stretch md:p-6 md:hover:shadow-[0_16px_34px_-16px_rgba(23,22,20,0.5)]"
        >
          <MaskIcon
            aria-hidden="true"
            className="pointer-events-none absolute -right-5 -bottom-5 hidden h-28 w-28 text-white opacity-[0.06] transition-transform duration-300 group-hover:scale-105 md:block"
          />
          <div className="relative flex items-center gap-3.5 md:block">
            <div className="flex items-center justify-between">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white">
                <MaskIcon className="h-5 w-5" />
              </span>
              <span className="hidden rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#cfd6dc] md:inline-block">
                Hidden
              </span>
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight md:mt-5 md:text-xl">Anonymous chat</h2>
              <p className="mt-1.5 hidden text-sm leading-relaxed text-[#b5bec5] md:block">
                Opt-in matching with hidden identities until both agree to reveal.
              </p>
              <p className="text-xs text-[#b5bec5] md:hidden">Hidden until reveal</p>
            </div>
          </div>
          <div className="relative flex items-center justify-between text-sm font-semibold text-[#e6ebef] md:mt-6">
            <span className="hidden md:inline">Enter queue</span>
            <ArrowRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </div>
        </Link>

        {/* Secret Crush — dedicated Rose Sanctuary */}
        <Link
          href="/crushes"
          className="group relative flex flex-row items-center justify-between gap-4 overflow-hidden rounded-3xl border border-[#efc8d2] bg-gradient-to-br from-[#fdf1f4] to-[#f8e1e8] p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#b82f52]/55 md:flex-col md:items-stretch md:p-6 md:hover:shadow-[0_14px_30px_-18px_rgba(184,47,82,0.34)]"
        >
          <RoseIcon
            aria-hidden="true"
            className="pointer-events-none absolute -right-5 -bottom-5 hidden h-28 w-28 text-[#b82f52] opacity-[0.09] transition-transform duration-300 group-hover:scale-105 md:block"
          />
          <div className="relative flex items-center gap-3.5 md:block">
            <div className="flex items-center justify-between">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#efc8d2] bg-white text-[#b82f52]">
                <RoseIcon className="h-5 w-5" />
              </span>
              <span className="hidden rounded-full border border-[#efc8d2] bg-white/85 px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#b82f52] md:inline-block">
                {stats && stats.matchCount > 0
                  ? `${stats.matchCount} match${stats.matchCount === 1 ? '' : 'es'}`
                  : 'Private'}
              </span>
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight text-[#7d1f37] md:mt-5 md:text-xl">
                Secret crush
              </h2>
              <p className="mt-1.5 hidden text-sm leading-relaxed text-[#8f4c5d] md:block">
                Keep up to {MAX_CRUSHES} private picks. Revealed only when both choose each other.
              </p>
              <p className="text-xs font-medium text-[#b82f52] md:hidden">
                {stats ? `${stats.crushCount}/${MAX_CRUSHES} slots` : 'Private list'}
              </p>
            </div>
          </div>
          <div className="relative flex items-center justify-between text-sm font-semibold text-[#b82f52] md:mt-6">
            <span className="hidden md:inline">
              {stats ? `${stats.crushCount}/${MAX_CRUSHES} slots used` : 'Open list'}
            </span>
            <ArrowRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </div>
        </Link>
      </section>

      {/* Secondary Workspace Grid */}
      <section className="space-y-3">
        <p className="eyebrow hidden sm:block">Workspace</p>
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
          <Link href="/search" className="card-interactive flex flex-col gap-3 p-4 sm:p-5">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#e2ddd4] bg-[#f5f3ee] text-[#171614]">
              <SearchIcon className="h-[18px] w-[18px]" />
            </span>
            <div>
              <h3 className="font-display text-sm font-bold text-[#171614]">People</h3>
              <p className="mt-1 hidden text-xs leading-relaxed text-[#6e6a61] sm:block">
                Search verified people from {user.campus.name}.
              </p>
            </div>
          </Link>

          <Link href="/friends" className="card-interactive flex flex-col gap-3 p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#e2ddd4] bg-[#f5f3ee] text-[#171614]">
                <UsersIcon className="h-[18px] w-[18px]" />
              </span>
              {stats && stats.incomingRequests > 0 && (
                <span className="rounded-full bg-[#14533c] px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                  {stats.incomingRequests}
                </span>
              )}
            </div>
            <div>
              <h3 className="font-display text-sm font-bold text-[#171614]">Friends</h3>
              <p className="mt-1 hidden text-xs leading-relaxed text-[#6e6a61] sm:block">
                Presets, custom fields, and profile previews.
              </p>
            </div>
          </Link>

          <Link href="/notifications" className="card-interactive flex flex-col gap-3 p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#e2ddd4] bg-[#f5f3ee] text-[#171614]">
                <BellIcon className="h-[18px] w-[18px]" />
              </span>
              {stats && stats.unreadAlerts > 0 && (
                <span className="rounded-full bg-[#14533c] px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                  {stats.unreadAlerts}
                </span>
              )}
            </div>
            <div>
              <h3 className="font-display text-sm font-bold text-[#171614]">Alerts</h3>
              <p className="mt-1 hidden text-xs leading-relaxed text-[#6e6a61] sm:block">
                Requests, messages, and mutual matches.
              </p>
            </div>
          </Link>

          <Link href="/safety" className="card-interactive flex flex-col gap-3 p-4 sm:p-5">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#e2ddd4] bg-[#f5f3ee] text-[#171614]">
              <ShieldIcon className="h-[18px] w-[18px]" />
            </span>
            <div>
              <h3 className="font-display text-sm font-bold text-[#171614]">Safety</h3>
              <p className="mt-1 hidden text-xs leading-relaxed text-[#6e6a61] sm:block">
                Manage blocked accounts and grievance info.
              </p>
            </div>
          </Link>
        </div>
      </section>

      {user.role === 'ADMIN' && (
        <Link
          href="/admin"
          className="card-interactive flex flex-wrap items-center justify-between gap-3 border-[#c3ddd0] bg-[#e8f2ec]/50"
        >
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#14533c] text-white">
              <ShieldIcon className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-sm font-bold text-[#114230]">Admin moderation console</h2>
              <p className="text-xs text-[#385447]">
                Review reports, manage users, approve campus domains, and inspect audit logs.
              </p>
            </div>
          </div>
          <ArrowRightIcon className="h-4 w-4 text-[#14533c]" />
        </Link>
      )}
    </div>
  );
}
