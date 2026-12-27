'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [loading, user, router]);

  if (loading || !user) {
    return <p className="py-12 text-center text-sm text-[#5d5b63]">Loading…</p>;
  }

  return (
    <div className="space-y-6">
      <div className="card">
        <p className="text-xs font-medium uppercase tracking-wide text-[#c83e59]">
          {user.campus.name} · Verified
        </p>
        <h1 className="mt-1 text-2xl font-bold">Welcome, {user.name}</h1>
        <p className="mt-1 text-sm text-[#5d5b63]">
          Account status: <span className="font-medium text-[#1a1a1f]">{user.status}</span> ·
          Search visibility:{' '}
          <span className="font-medium text-[#1a1a1f]">
            {user.isSearchable ? 'Discoverable' : 'Hidden from search'}
          </span>
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Link href="/profile" className="card transition hover:border-[#c83e59]/50">
          <h2 className="font-semibold">Your profile &amp; privacy</h2>
          <p className="mt-1 text-sm text-[#5d5b63]">
            Update your details, choose which fields are visible, or delete your account.
          </p>
        </Link>
        <Link href="/friends" className="card transition hover:border-[#c83e59]/50">
          <h2 className="font-semibold">Friends &amp; sharing</h2>
          <p className="mt-1 text-sm text-[#5d5b63]">
            Manage friend requests, presets, per-friend visibility, and profile previews.
          </p>
        </Link>
        <Link href="/chat" className="card transition hover:border-[#c83e59]/50">
          <h2 className="font-semibold">Friend chat</h2>
          <p className="mt-1 text-sm text-[#5d5b63]">
            Real-time text messaging with your friends, ordered delivery, and auto-reconnect.
          </p>
        </Link>
        <Link href="/anonymous" className="card transition hover:border-[#c83e59]/50">
          <h2 className="font-semibold">Anonymous chat</h2>
          <p className="mt-1 text-sm text-[#5d5b63]">
            Opt-in filtered matching, hidden identities until mutual reveal, and one-tap safety controls.
          </p>
        </Link>
        <Link href="/crushes" className="card transition hover:border-[#c83e59]/50">
          <h2 className="font-semibold">Secret crush</h2>
          <p className="mt-1 text-sm text-[#5d5b63]">
            Keep up to 5 private crushes. Revealed only when both students pick each other.
          </p>
        </Link>
        <Link href="/notifications" className="card transition hover:border-[#c83e59]/50">
          <h2 className="font-semibold">Notifications</h2>
          <p className="mt-1 text-sm text-[#5d5b63]">
            Friend requests, new messages, and mutual crush matches in one place.
          </p>
        </Link>
        <Link href="/search" className="card transition hover:border-[#c83e59]/50">
          <h2 className="font-semibold">Find students</h2>
          <p className="mt-1 text-sm text-[#5d5b63]">
            Search verified students from {user.campus.name}. Only shared fields appear.
          </p>
        </Link>
        <Link href="/safety" className="card transition hover:border-[#c83e59]/50">
          <h2 className="font-semibold">Safety &amp; blocked users</h2>
          <p className="mt-1 text-sm text-[#5d5b63]">
            Manage blocked accounts and find our grievance contact.
          </p>
        </Link>
        {user.role === 'ADMIN' && (
          <Link href="/admin" className="card border-[#f2d0d7] bg-[#fdf2f4]/60 transition hover:border-[#c83e59]">
            <h2 className="font-semibold text-[#a93048]">Admin console</h2>
            <p className="mt-1 text-sm text-[#5d5b63]">
              Review reports, moderate users, approve campus domains, and inspect audit logs.
            </p>
          </Link>
        )}
      </div>
    </div>
  );
}
