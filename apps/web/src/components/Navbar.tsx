'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from './AuthProvider';

export function Navbar() {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [hasUnread, setHasUnread] = useState(false);

  const checkUnread = useCallback(async () => {
    if (!user) {
      setHasUnread(false);
      return;
    }
    try {
      const res = await api<{ unreadCount: number }>('/api/notifications');
      setHasUnread(res.unreadCount > 0);
    } catch {
      // Ignore transient errors in nav indicator.
    }
  }, [user]);

  useEffect(() => {
    void checkUnread();
  }, [checkUnread, pathname]);

  useEffect(() => {
    if (!user) return;
    const onChange = () => void checkUnread();
    window.addEventListener('notifications-changed', onChange);
    const interval = setInterval(onChange, 30_000);
    return () => {
      window.removeEventListener('notifications-changed', onChange);
      clearInterval(interval);
    };
  }, [user, checkUnread]);

  const linkClass = (href: string) =>
    `whitespace-nowrap rounded-md px-2.5 py-1.5 text-sm transition ${
      pathname === href
        ? 'bg-[#fdf2f4] font-medium text-[#c83e59]'
        : 'text-[#4a4850] hover:bg-[#f4f1ed] hover:text-[#1a1a1f]'
    }`;

  async function handleLogout() {
    await logout();
    router.push('/');
  }

  return (
    <header className="sticky top-0 z-20 border-b border-[#e6e1db] bg-[#faf9f7]/90 backdrop-blur">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-3">
        <Link href={user ? '/home' : '/'} className="flex items-center gap-2 font-semibold tracking-tight">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#c83e59]" />
          <span>Campus Crush</span>
        </Link>

        {!loading && (
          <nav className="flex flex-wrap items-center gap-1">
            {user ? (
              <>
                <Link href="/home" className={linkClass('/home')}>Home</Link>
                <Link href="/friends" className={linkClass('/friends')}>Friends</Link>
                <Link href="/chat" className={linkClass('/chat')}>Chat</Link>
                <Link href="/anonymous" className={linkClass('/anonymous')}>Anonymous</Link>
                <Link href="/crushes" className={linkClass('/crushes')}>Crushes</Link>
                <Link href="/notifications" className={`${linkClass('/notifications')} relative inline-flex items-center gap-1`}>
                  Alerts
                  {hasUnread && (
                    <span
                      aria-label="Unread alerts"
                      className="h-2 w-2 rounded-full bg-red-500"
                    />
                  )}
                </Link>
                <Link href="/search" className={linkClass('/search')}>People</Link>
                <Link href="/profile" className={linkClass('/profile')}>Profile</Link>
                <Link href="/safety" className={linkClass('/safety')}>Safety</Link>
                {user.role === 'ADMIN' && (
                  <Link href="/admin" className={linkClass('/admin')}>Admin</Link>
                )}
                <button onClick={handleLogout} className="ml-1 rounded-md px-2.5 py-1.5 text-sm text-[#5d5b63] hover:bg-[#f4f1ed]">
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link href="/login" className={linkClass('/login')}>Log in</Link>
                <Link href="/signup" className="btn-primary py-1.5 text-sm">Sign up</Link>
              </>
            )}
          </nav>
        )}
      </div>
    </header>
  );
}
