'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from './AuthProvider';
import { Avatar } from './Avatar';
import {
  BellIcon,
  ChatIcon,
  HomeIcon,
  LogOutIcon,
  MaskIcon,
  MutualMark,
  RoseIcon,
  SearchIcon,
  ShieldIcon,
  UserIcon,
  UsersIcon,
} from './Icons';

const DESKTOP_NAV = [
  { href: '/home', label: 'Home', Icon: HomeIcon },
  { href: '/search', label: 'People', Icon: SearchIcon },
  { href: '/friends', label: 'Friends', Icon: UsersIcon },
  { href: '/chat', label: 'Chat', Icon: ChatIcon },
  { href: '/anonymous', label: 'Anon', Icon: MaskIcon },
  { href: '/crushes', label: 'Crushes', Icon: RoseIcon, isCrush: true },
];

const MOBILE_BOTTOM_NAV = [
  { href: '/home', label: 'Home', Icon: HomeIcon },
  { href: '/search', label: 'People', Icon: SearchIcon },
  { href: '/chat', label: 'Chat', Icon: ChatIcon },
  { href: '/anonymous', label: 'Anon', Icon: MaskIcon },
  { href: '/crushes', label: 'Crushes', Icon: RoseIcon, isCrush: true },
];

export function Navbar() {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [unreadCount, setUnreadCount] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const checkUnread = useCallback(async () => {
    if (!user) {
      setUnreadCount(0);
      return;
    }
    try {
      const res = await api<{ unreadCount: number }>('/api/notifications');
      setUnreadCount(res.unreadCount);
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

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  async function handleLogout() {
    setMenuOpen(false);
    await logout();
    router.push('/');
  }

  const isCrushRoute = pathname === '/crushes';

  return (
    <>
      <header
        data-app-header
        className={`sticky top-0 z-30 border-b backdrop-blur-md transition-colors ${
          isCrushRoute
            ? 'border-[#efc8d2]/80 bg-[#fdf7f9]/90'
            : 'border-[#e2ddd4]/90 bg-[#f5f3ee]/88'
        }`}
      >
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 md:h-15">
          <Link
            href={user ? '/home' : '/'}
            className="flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-[#171614]"
          >
            <MutualMark className="h-5 w-7" />
            <span>Mutual</span>
          </Link>

          {!loading &&
            (user ? (
              <>
                {/* Desktop primary nav */}
                <nav
                  aria-label="Primary"
                  className="hidden items-center gap-1 rounded-2xl border border-[#e2ddd4]/80 bg-white/75 p-1 md:flex"
                >
                  {DESKTOP_NAV.map(({ href, label, Icon, isCrush }) => {
                    const active = pathname === href || (href !== '/home' && pathname.startsWith(href));
                    const activeClass = isCrush
                      ? 'bg-[#fdf1f4] text-[#b82f52] border-[#efc8d2]'
                      : 'bg-[#171614] text-white border-[#171614]';
                    const idleClass = isCrush
                      ? 'border-transparent text-[#6e6a61] hover:bg-[#fdf1f4]/70 hover:text-[#b82f52]'
                      : 'border-transparent text-[#4a4741] hover:bg-[#eeebe4] hover:text-[#171614]';
                    return (
                      <Link
                        key={href}
                        href={href}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[13px] font-medium whitespace-nowrap transition-all ${
                          active ? activeClass : idleClass
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        <span>{label}</span>
                      </Link>
                    );
                  })}
                </nav>

                {/* Right controls */}
                <div className="flex items-center gap-2">
                  <Link
                    href="/notifications"
                    aria-label={unreadCount > 0 ? `Alerts (${unreadCount} unread)` : 'Alerts'}
                    className={`relative inline-flex h-9 w-9 items-center justify-center rounded-xl border transition ${
                      pathname === '/notifications'
                        ? 'border-[#171614] bg-[#171614] text-white'
                        : 'border-[#e2ddd4] bg-white text-[#4a4741] hover:border-[#cbc4b8] hover:text-[#171614]'
                    }`}
                  >
                    <BellIcon className="h-[18px] w-[18px]" />
                    {unreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#14533c] px-1 font-mono text-[10px] font-semibold text-white ring-2 ring-[#f5f3ee]">
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </span>
                    )}
                  </Link>

                  <div className="relative" ref={menuRef}>
                    <button
                      type="button"
                      onClick={() => setMenuOpen((o) => !o)}
                      aria-label="Account menu"
                      aria-expanded={menuOpen}
                      className="flex items-center gap-2 rounded-xl border border-[#e2ddd4] bg-white p-1 pr-2.5 text-sm font-medium text-[#171614] transition hover:border-[#cbc4b8]"
                    >
                      <Avatar name={user.name} src={user.photoUrl} size="xs" />
                      <span className="hidden max-w-[100px] truncate text-[13px] lg:inline">
                        {user.name.split(' ')[0]}
                      </span>
                    </button>

                    {menuOpen && (
                      <div className="animate-rise absolute right-0 mt-2 w-56 overflow-hidden rounded-2xl border border-[#e2ddd4] bg-white p-1.5 shadow-[0_16px_40px_-16px_rgba(23,22,20,0.2)]">
                        <div className="border-b border-[#ece8e0] px-3 py-2.5">
                          <p className="truncate text-sm font-semibold text-[#171614]">{user.name}</p>
                          <p className="truncate text-[11px] text-[#6e6a61]">{user.campus.name}</p>
                        </div>
                        <div className="py-1">
                          <Link
                            href="/profile"
                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-[#4a4741] hover:bg-[#f5f3ee] hover:text-[#171614]"
                          >
                            <UserIcon className="h-4 w-4" />
                            <span>Profile &amp; privacy</span>
                          </Link>
                          <Link
                            href="/friends"
                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-[#4a4741] hover:bg-[#f5f3ee] hover:text-[#171614] md:hidden"
                          >
                            <UsersIcon className="h-4 w-4" />
                            <span>Friends &amp; sharing</span>
                          </Link>
                          <Link
                            href="/safety"
                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-[#4a4741] hover:bg-[#f5f3ee] hover:text-[#171614]"
                          >
                            <ShieldIcon className="h-4 w-4" />
                            <span>Safety &amp; blocks</span>
                          </Link>
                          {user.role === 'ADMIN' && (
                            <Link
                              href="/admin"
                              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[#14533c] hover:bg-[#e8f2ec]"
                            >
                              <ShieldIcon className="h-4 w-4" />
                              <span>Admin console</span>
                            </Link>
                          )}
                        </div>
                        <div className="border-t border-[#ece8e0] pt-1">
                          <button
                            onClick={handleLogout}
                            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-red-700 hover:bg-red-50"
                          >
                            <LogOutIcon className="h-4 w-4" />
                            <span>Log out</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <nav className="flex items-center gap-2">
                <Link href="/login" className="btn-ghost py-2 text-sm">
                  Log in
                </Link>
                <Link href="/signup" className="btn-primary py-2 text-sm">
                  Join campus
                </Link>
              </nav>
            ))}
        </div>
      </header>

      {/* Mobile thumb-friendly bottom tab bar */}
      {user && (
        <nav
          data-app-bottom-nav
          aria-label="Mobile navigation"
          className={`fixed inset-x-0 bottom-0 z-30 border-t px-2 pt-1.5 pb-[calc(0.45rem+env(safe-area-inset-bottom))] backdrop-blur-md md:hidden ${
            isCrushRoute
              ? 'border-[#efc8d2] bg-[#fdf7f9]/95'
              : 'border-[#e2ddd4] bg-[#ffffff]/95'
          }`}
        >
          <div className="mx-auto grid max-w-md grid-cols-5 gap-1">
            {MOBILE_BOTTOM_NAV.map(({ href, label, Icon, isCrush }) => {
              const active = pathname === href || (href !== '/home' && pathname.startsWith(href));
              const activeColor = isCrush ? 'text-[#b82f52]' : 'text-[#14533c]';
              const activeBg = isCrush ? 'bg-[#fdf1f4]' : 'bg-[#e8f2ec]';
              return (
                <Link
                  key={href}
                  href={href}
                  className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium transition ${
                    active ? `${activeColor}` : 'text-[#6e6a61]'
                  }`}
                >
                  <span
                    className={`flex h-7 w-11 items-center justify-center rounded-full transition ${
                      active ? activeBg : ''
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <span>{label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </>
  );
}
