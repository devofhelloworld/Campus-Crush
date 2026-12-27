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
  const [menuOpen, setMenuOpen] = useState(false);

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
    setMenuOpen(false);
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

  const linkClass = (href: string, mobile = false) =>
    `${mobile ? 'w-full' : 'whitespace-nowrap'} rounded-md px-2.5 py-2 lg:py-1.5 text-sm transition ${
      pathname === href
        ? 'bg-[#fdf2f4] font-medium text-[#c83e59]'
        : 'text-[#4a4850] hover:bg-[#f4f1ed] hover:text-[#1a1a1f]'
    }`;

  async function handleLogout() {
    setMenuOpen(false);
    await logout();
    router.push('/');
  }

  const navLinks = (mobile = false) => (
    <>
      <Link href="/home" className={linkClass('/home', mobile)}>Home</Link>
      <Link href="/friends" className={linkClass('/friends', mobile)}>Friends</Link>
      <Link href="/chat" className={linkClass('/chat', mobile)}>Chat</Link>
      <Link href="/anonymous" className={linkClass('/anonymous', mobile)}>Anonymous</Link>
      <Link href="/crushes" className={linkClass('/crushes', mobile)}>Crushes</Link>
      <Link href="/notifications" className={`${linkClass('/notifications', mobile)} inline-flex items-center gap-1.5`}>
        <span>Alerts</span>
        {hasUnread && <span aria-label="Unread alerts" className="h-2 w-2 rounded-full bg-red-500" />}
      </Link>
      <Link href="/search" className={linkClass('/search', mobile)}>People</Link>
      <Link href="/profile" className={linkClass('/profile', mobile)}>Profile</Link>
      <Link href="/safety" className={linkClass('/safety', mobile)}>Safety</Link>
      {user?.role === 'ADMIN' && (
        <Link href="/admin" className={linkClass('/admin', mobile)}>Admin</Link>
      )}
      <button
        onClick={handleLogout}
        className={`${mobile ? 'w-full text-left' : 'ml-1'} rounded-md px-2.5 py-2 lg:py-1.5 text-sm text-[#5d5b63] hover:bg-[#f4f1ed]`}
      >
        Log out
      </button>
    </>
  );

  return (
    <header className="sticky top-0 z-30 border-b border-[#e6e1db] bg-[#faf9f7]/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-3 sm:px-4">
        <Link href={user ? '/home' : '/'} className="flex items-center gap-2 font-semibold tracking-tight">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#c83e59]" />
          <span>Campus Crush</span>
        </Link>

        {!loading &&
          (user ? (
            <>
              <nav className="hidden items-center gap-0.5 lg:flex">{navLinks(false)}</nav>
              <button
                type="button"
                aria-label="Toggle menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((o) => !o)}
                className="relative inline-flex items-center gap-1.5 rounded-lg border border-[#e6e1db] bg-white px-3 py-1.5 text-sm font-medium lg:hidden"
              >
                {hasUnread && (
                  <span aria-label="Unread alerts" className="h-2 w-2 rounded-full bg-red-500" />
                )}
                <span>{menuOpen ? 'Close' : 'Menu'}</span>
              </button>
            </>
          ) : (
            <nav className="flex items-center gap-1.5">
              <Link href="/login" className={linkClass('/login')}>Log in</Link>
              <Link href="/signup" className="btn-primary py-1.5 text-sm">Sign up</Link>
            </nav>
          ))}
      </div>

      {user && menuOpen && (
        <nav className="flex flex-col gap-0.5 border-t border-[#e6e1db] bg-[#faf9f7] px-3 py-2 sm:px-4 lg:hidden">
          {navLinks(true)}
        </nav>
      )}
    </header>
  );
}
