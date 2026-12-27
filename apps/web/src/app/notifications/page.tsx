'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { NotificationDTO } from '@campus-crush/shared';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';

const LABELS: Record<string, { text: string; href: string }> = {
  FRIEND_REQUEST: { text: 'You have a new friend request.', href: '/friends' },
  FRIEND_MESSAGE: { text: 'You received a new friend message.', href: '/chat' },
  MUTUAL_CRUSH: { text: "It's a mutual crush! View your match.", href: '/crushes' },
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

  if (loading || !user) return <p className="py-12 text-center text-sm text-[#5d5b63]">Loading…</p>;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">Notifications</h1>
          <p className="text-xs text-[#5d5b63]">{unreadCount} unread</p>
        </div>
        {unreadCount > 0 && (
          <button onClick={markAllRead} className="btn-secondary py-1.5 text-xs">
            Mark all read
          </button>
        )}
      </div>

      {error && <p className="rounded-lg bg-red-50 p-3 text-xs text-red-700">{error}</p>}

      {items.length === 0 ? (
        <p className="card text-center text-sm text-[#5d5b63]">No notifications yet.</p>
      ) : (
        <div className="space-y-2">
          {items.map((n) => {
            const meta = LABELS[n.type] ?? { text: n.type, href: '/home' };
            return (
              <Link
                key={n.id}
                href={meta.href}
                className={`card flex items-center justify-between gap-3 py-3 transition hover:border-[#c83e59]/50 ${
                  n.readAt ? 'opacity-75' : 'border-[#f2d0d7] bg-[#fdf2f4]/50'
                }`}
              >
                <span className="text-sm font-medium">{meta.text}</span>
                <span className="whitespace-nowrap text-[11px] text-[#5d5b63]">
                  {new Date(n.createdAt).toLocaleString()}
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
