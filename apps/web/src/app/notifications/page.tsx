'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { NotificationDTO } from '@campus-crush/shared';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';
import {
  BellIcon,
  ChatIcon,
  CheckIcon,
  RoseIcon,
  UsersIcon,
} from '@/components/Icons';

const META: Record<
  string,
  { text: string; href: string; Icon: typeof BellIcon; tone: string }
> = {
  FRIEND_REQUEST: {
    text: 'You have a new friend request.',
    href: '/friends',
    Icon: UsersIcon,
    tone: 'border-[#c3d3df] bg-[#e6ecf0] text-[#1f4259]',
  },
  FRIEND_MESSAGE: {
    text: 'You received a new friend message.',
    href: '/chat',
    Icon: ChatIcon,
    tone: 'border-[#c3ddd0] bg-[#e8f2ec] text-[#14533c]',
  },
  MUTUAL_CRUSH: {
    text: "It's a mutual crush — open your match.",
    href: '/crushes',
    Icon: RoseIcon,
    tone: 'border-[#efc8d2] bg-[#fdf1f4] text-[#b82f52]',
  },
};

export default function NotificationsPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [items, setItems] = useState<NotificationDTO[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await api<{ unreadCount: number; notifications: NotificationDTO[] }>('/api/notifications');
      setItems(data.notifications);
      setUnreadCount(data.unreadCount);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load notifications.');
    }
  }, []);

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
    if (user) void load();
  }, [loading, user, router, load]);

  async function markAllRead() {
    await api('/api/notifications/read-all', { method: 'POST' });
    await load();
    window.dispatchEvent(new Event('notifications-changed'));
  }

  if (loading || !user) {
    return <div className="mx-auto h-72 max-w-2xl animate-pulse rounded-3xl border border-[#e2ddd4] bg-white/70" />;
  }

  return (
    <div className="animate-rise mx-auto max-w-2xl space-y-5">
      <section className="relative overflow-hidden rounded-3xl border border-[#e2ddd4] bg-white p-5 sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -right-12 h-44 w-44 rounded-full bg-[#14533c]/[0.06] blur-3xl"
        />
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="eyebrow hidden sm:block">Inbox</p>
            <h1 className="text-xl font-bold tracking-tight text-[#171614] sm:mt-1 sm:text-3xl">
              Notifications
            </h1>
            <p className="mt-1 inline-flex items-center gap-1.5 font-mono text-[11px] text-[#6e6a61]">
              <span
                className={`h-2 w-2 rounded-full ${
                  unreadCount > 0 ? 'bg-[#14533c]' : 'bg-[#d6d0c4]'
                }`}
              />
              <span>{unreadCount} unread</span>
            </p>
          </div>
          {unreadCount > 0 && (
            <button onClick={markAllRead} className="btn-secondary py-2 text-xs">
              <CheckIcon className="h-3.5 w-3.5" />
              <span>Mark all read</span>
            </button>
          )}
        </div>
      </section>

      {error && <p className="alert-error">{error}</p>}

      {items.length === 0 ? (
        <div className="card relative overflow-hidden py-16 text-center">
          <svg
            viewBox="0 0 220 120"
            fill="none"
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 w-56 -translate-x-1/2 -translate-y-1/2 opacity-40"
          >
            <circle cx="88" cy="60" r="42" stroke="#14533c" strokeOpacity="0.1" strokeWidth="1.5" />
            <circle cx="132" cy="60" r="42" stroke="#14533c" strokeOpacity="0.08" strokeWidth="1.5" />
          </svg>
          <div className="relative space-y-2">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#e2ddd4] bg-[#faf9f6] text-[#6e6a61]">
              <BellIcon className="h-5 w-5" />
            </span>
            <p className="font-display text-base font-bold text-[#171614]">All caught up</p>
            <p className="mx-auto max-w-xs text-xs text-[#6e6a61]">
              Friend requests, new messages, and mutual crush matches will appear right here.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => {
            const meta = META[n.type] ?? {
              text: n.type,
              href: '/home',
              Icon: BellIcon,
              tone: 'border-[#e2ddd4] bg-[#f5f3ee] text-[#4a4741]',
            };
            const Icon = meta.Icon;
            const isCrush = n.type === 'MUTUAL_CRUSH';
            return (
              <Link
                key={n.id}
                href={meta.href}
                className={`card-interactive relative flex items-center justify-between gap-3.5 overflow-hidden p-4 ${
                  n.readAt
                    ? 'opacity-75'
                    : isCrush
                    ? 'border-[#efc8d2] bg-[#fdf1f4]/70'
                    : 'border-[#c3ddd0] bg-white'
                }`}
              >
                {!n.readAt && (
                  <span
                    aria-hidden="true"
                    className={`absolute inset-y-2 left-0 w-1 rounded-r-full ${
                      isCrush ? 'bg-[#b82f52]' : 'bg-[#14533c]'
                    }`}
                  />
                )}
                <div className="flex min-w-0 items-center gap-3.5 pl-1">
                  <span
                    className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${meta.tone}`}
                  >
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#171614]">{meta.text}</p>
                    <p className="mt-0.5 font-mono text-[10px] text-[#6e6a61]">
                      {new Date(n.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>
                {!n.readAt && (
                  <span
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                      isCrush ? 'bg-[#b82f52]' : 'bg-[#14533c]'
                    }`}
                  />
                )}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
