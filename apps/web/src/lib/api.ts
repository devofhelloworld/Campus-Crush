const isDev = process.env.NODE_ENV === 'development';
const API_BASE = (process.env.NEXT_PUBLIC_API_URL || (isDev ? '/backend' : 'http://localhost:4000')).replace(/\/$/, '');

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...init.headers,
    },
  });

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = data?.error;
    throw new ApiError(res.status, err?.code || 'REQUEST_FAILED', err?.message || 'Request failed.');
  }
  return data as T;
}

/** Uses a ticket for an explicit WebSocket host and cookies for the local development proxy. */
export async function getWsUrl(): Promise<string> {
  const explicit = process.env.NEXT_PUBLIC_WS_URL?.trim().replace(/\/$/, '');
  if (explicit) {
    const { ticket } = await api<{ ticket: string }>('/api/auth/ws-ticket', { method: 'POST' });
    const sep = explicit.includes('?') ? '&' : '?';
    return `${explicit}${sep}ticket=${encodeURIComponent(ticket)}`;
  }

  if (API_BASE.startsWith('http')) {
    return `${API_BASE.replace(/^http/, 'ws')}/ws`;
  }

  if (isDev && API_BASE === '/backend') {
    return `${window.location.origin.replace(/^http/, 'ws')}/backend/ws`;
  }

  throw new Error('Set NEXT_PUBLIC_WS_URL on Vercel (e.g. wss://mutual-hf0d.onrender.com/ws) to enable live chat.');
}
