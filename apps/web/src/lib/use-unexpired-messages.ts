'use client';

import { useEffect, useState } from 'react';

export function useUnexpiredMessages<T extends { expiresAt?: string | null }>(messages: T[]): T[] {
  const [, refresh] = useState(0);
  const now = Date.now();
  let nextExpiry = Infinity;
  const visible = messages.filter((message) => {
    if (!message.expiresAt) return true;
    const expiry = Date.parse(message.expiresAt);
    if (expiry <= now) return false;
    nextExpiry = Math.min(nextExpiry, expiry);
    return true;
  });

  useEffect(() => {
    if (!Number.isFinite(nextExpiry)) return;
    const timer = window.setTimeout(() => refresh((revision) => revision + 1), Math.max(0, nextExpiry - Date.now()));
    return () => window.clearTimeout(timer);
  }, [nextExpiry]);

  return visible;
}
