'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';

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

  if (loading || !user) return <p className="py-12 text-center text-sm text-[#5d5b63]">Loading…</p>;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="card">
        <h1 className="text-xl font-semibold">Safety &amp; blocked users</h1>
        <p className="mt-1 text-sm text-[#5d5b63]">
          Blocking stops all interaction and hides each account from the other across Campus Crush.
        </p>
        {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
        <div className="mt-4 space-y-2">
          {blocks.length === 0 ? (
            <p className="text-sm text-[#5d5b63]">You haven&apos;t blocked anyone.</p>
          ) : (
            blocks.map((b) => (
              <div key={b.id} className="flex items-center justify-between rounded-lg border border-[#e6e1db] p-3">
                <div>
                  <p className="text-sm font-medium">{b.name}</p>
                  <p className="text-xs text-[#5d5b63]">{b.campusName}</p>
                </div>
                <button onClick={() => unblock(b.userId)} className="btn-secondary py-1.5 text-xs">
                  Unblock
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="card">
        <h2 className="font-semibold">Need urgent help?</h2>
        <p className="mt-1 text-sm text-[#5d5b63]">
          For non-consensual intimate imagery, underage accounts, or formal complaints, contact our{' '}
          <Link href="/grievance" className="text-[#c83e59] underline">grievance contact</Link>.
        </p>
      </div>
    </div>
  );
}
