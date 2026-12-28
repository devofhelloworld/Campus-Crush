'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  MESSAGE_MAX_LENGTH,
  type ChatMessageDTO,
  type FriendConversationDTO,
  type WsServerEvent,
} from '@campus-crush/shared';
import { api, ApiError, getWsUrl } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';

function mergeOrdered(existing: ChatMessageDTO[], incoming: ChatMessageDTO[]): ChatMessageDTO[] {
  const byId = new Map<string, ChatMessageDTO>();
  for (const m of existing) byId.set(m.id, m);
  for (const m of incoming) byId.set(m.id, m);
  return [...byId.values()].sort(
    (a, b) => new Date(a.sentAt).getTime() - new Date(b.sentAt).getTime() || a.id.localeCompare(b.id)
  );
}

export default function ChatPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [conversations, setConversations] = useState<FriendConversationDTO[]>([]);
  const [selected, setSelected] = useState<FriendConversationDTO | null>(null);
  const [messages, setMessages] = useState<ChatMessageDTO[]>([]);
  const [draft, setDraft] = useState('');
  const [wsStatus, setWsStatus] = useState<'connecting' | 'connected' | 'reconnecting'>('connecting');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const wsRef = useRef<WebSocket | null>(null);
  const selectedRef = useRef<FriendConversationDTO | null>(null);
  const lastSentAtRef = useRef<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  selectedRef.current = selected;

  const loadConversations = useCallback(async () => {
    try {
      const data = await api<{ conversations: FriendConversationDTO[] }>('/api/chat/friends');
      setConversations(data.conversations);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load conversations.');
    }
  }, []);

  const loadMessages = useCallback(async (sessionId: string, after?: string | null) => {
    const qs = after ? `?after=${encodeURIComponent(after)}` : '';
    const data = await api<{ messages: ChatMessageDTO[] }>(`/api/chat/sessions/${sessionId}/messages${qs}`);
    setMessages((prev) => {
      const merged = after ? mergeOrdered(prev, data.messages) : data.messages;
      lastSentAtRef.current = merged[merged.length - 1]?.sentAt ?? null;
      return merged;
    });
    await api(`/api/chat/sessions/${sessionId}/read`, { method: 'POST' }).catch(() => {});
    window.dispatchEvent(new Event('notifications-changed'));
  }, []);

  const openConversation = useCallback(
    async (conv: FriendConversationDTO) => {
      setError('');
      setNotice('');
      try {
        let sessionId = conv.sessionId;
        if (!sessionId) {
          const created = await api<{ sessionId: string }>(`/api/chat/friends/${conv.friendUserId}/session`, {
            method: 'POST',
          });
          sessionId = created.sessionId;
        }
        const active = { ...conv, sessionId, unreadCount: 0 };
        setSelected(active);
        setConversations((prev) =>
          prev.map((c) => (c.friendUserId === conv.friendUserId ? active : c))
        );
        lastSentAtRef.current = null;
        await loadMessages(sessionId);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Could not open chat.');
      }
    },
    [loadMessages]
  );

  // Initial load + redirect if unauthenticated.
  useEffect(() => {
    if (!loading && !user) router.replace('/login');
    if (user) void loadConversations();
  }, [loading, user, router, loadConversations]);

  // Real-time WebSocket with exponential backoff reconnection & catch-up fetch (MSG-1).
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    let attempt = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;

    async function connect() {
      if (cancelled) return;
      setWsStatus(attempt === 0 ? 'connecting' : 'reconnecting');
      let wsUrl: string;
      try {
        wsUrl = await getWsUrl();
      } catch (err) {
        if (!cancelled) {
          setWsStatus('reconnecting');
          if (err instanceof Error && err.message.includes('NEXT_PUBLIC_WS_URL')) {
            setError(err.message);
            return;
          }
          timer = setTimeout(() => void connect(), Math.min(1000 * 2 ** attempt, 10_000));
          attempt += 1;
        }
        return;
      }
      if (cancelled) return;

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        attempt = 0;
        setWsStatus('connected');
        const active = selectedRef.current;
        if (active?.sessionId) {
          void loadMessages(active.sessionId, lastSentAtRef.current);
        }
      };

      ws.onmessage = (event) => {
        let data: WsServerEvent;
        try {
          data = JSON.parse(event.data) as WsServerEvent;
        } catch {
          return;
        }
        if (data.type === 'error') {
          setError(data.message);
          return;
        }
        if (data.type === 'message') {
          const msg = data.message;
          const active = selectedRef.current;
          if (active?.sessionId === msg.sessionId) {
            setMessages((prev) => {
              const next = mergeOrdered(prev, [msg]);
              lastSentAtRef.current = next[next.length - 1]?.sentAt ?? null;
              return next;
            });
            if (msg.senderId !== user?.userId) {
              void api(`/api/chat/sessions/${msg.sessionId}/read`, { method: 'POST' }).catch(() => {});
            }
          }
          setConversations((prev) =>
            prev.map((c) => {
              if (c.sessionId !== msg.sessionId && c.friendUserId !== msg.senderId) return c;
              const isActive = active?.sessionId === msg.sessionId;
              return {
                ...c,
                sessionId: msg.sessionId,
                lastMessage: msg,
                unreadCount: isActive || msg.senderId === user?.userId ? c.unreadCount : c.unreadCount + 1,
              };
            })
          );
        }
      };

      ws.onclose = () => {
        if (cancelled) return;
        const delay = Math.min(1000 * 2 ** attempt, 10_000);
        attempt += 1;
        setWsStatus('reconnecting');
        timer = setTimeout(() => void connect(), delay);
      };
    }

    void connect();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      wsRef.current?.close();
    };
  }, [user, loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body || !selected?.sessionId) return;
    setError('');
    setDraft('');

    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'send_message', sessionId: selected.sessionId, body }));
      return;
    }

    try {
      const res = await api<{ message: ChatMessageDTO }>(`/api/chat/sessions/${selected.sessionId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ body }),
      });
      setMessages((prev) => {
        const next = mergeOrdered(prev, [res.message]);
        lastSentAtRef.current = next[next.length - 1]?.sentAt ?? null;
        return next;
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send message.');
      setDraft(body);
    }
  }

  async function reportMessage(msg: ChatMessageDTO) {
    const confirm = window.confirm('Report this message to moderation for harassment or abuse?');
    if (!confirm) return;
    try {
      await api('/api/safety/reports', {
        method: 'POST',
        body: JSON.stringify({ targetType: 'MESSAGE', targetId: msg.id, category: 'HARASSMENT' }),
      });
      setNotice('Message reported for moderation review.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not report message.');
    }
  }

  if (loading || !user) return <p className="py-12 text-center text-sm text-[#5d5b63]">Loading…</p>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">Friend chat</h1>
          <p className="text-xs text-[#5d5b63]">Text only · real-time delivery with automatic reconnect.</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e6e1db] bg-white px-2.5 py-1 text-xs">
          <span
            className={`h-2 w-2 rounded-full ${
              wsStatus === 'connected' ? 'bg-emerald-500' : 'bg-amber-500'
            }`}
          />
          {wsStatus === 'connected' ? 'Connected' : wsStatus === 'reconnecting' ? 'Reconnecting…' : 'Connecting…'}
        </span>
      </div>

      {notice && <p className="rounded-lg bg-emerald-50 p-2.5 text-xs text-emerald-800">{notice}</p>}
      {error && <p className="rounded-lg bg-red-50 p-2.5 text-xs text-red-700">{error}</p>}

      <div className="grid gap-4 md:grid-cols-[260px_1fr]">
        <aside className={`card p-3 space-y-1 ${selected ? 'hidden md:block' : 'block'}`}>
          <p className="px-2 pb-1 text-xs font-semibold text-[#5d5b63]">Friends</p>
          {conversations.length === 0 ? (
            <p className="p-2 text-xs text-[#5d5b63]">
              No friends yet. Add someone from <Link href="/search" className="text-[#c83e59] underline">People</Link>.
            </p>
          ) : (
            conversations.map((c) => {
              const active = selected?.friendUserId === c.friendUserId;
              return (
                <button
                  key={c.friendUserId}
                  onClick={() => openConversation(c)}
                  className={`w-full rounded-xl px-3 py-2.5 text-left transition ${
                    active ? 'bg-[#fdf2f4] text-[#a93048]' : 'hover:bg-[#f4f1ed]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium">{c.name}</span>
                    {c.unreadCount > 0 && (
                      <span className="rounded-full bg-[#c83e59] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        {c.unreadCount}
                      </span>
                    )}
                  </div>
                  <p className="truncate text-xs text-[#5d5b63]">
                    {c.lastMessage ? c.lastMessage.body : 'Start a conversation'}
                  </p>
                </button>
              );
            })
          )}
        </aside>

        <section className={`card flex h-[calc(100dvh-210px)] min-h-[380px] max-h-[680px] flex-col p-0 ${selected ? 'flex' : 'hidden md:flex'}`}>
          {!selected ? (
            <div className="flex flex-1 items-center justify-center p-6 text-sm text-[#5d5b63]">
              Select a friend to start chatting.
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between border-b border-[#e6e1db] px-4 py-3">
                <div className="flex items-center gap-2">
                  <button onClick={() => setSelected(null)} className="text-xs text-[#c83e59] md:hidden">
                    ← Back
                  </button>
                  <div>
                    <Link href={`/users/${selected.friendUserId}`} className="text-sm font-semibold hover:underline">
                      {selected.name}
                    </Link>
                    <p className="text-[11px] text-[#5d5b63]">{selected.campusName}</p>
                  </div>
                </div>
                <Link href="/friends" className="text-xs text-[#5d5b63] hover:text-[#1a1a1f]">
                  Sharing settings
                </Link>
              </div>

              <div className="flex-1 space-y-2 overflow-y-auto p-4">
                {messages.length === 0 ? (
                  <p className="py-8 text-center text-xs text-[#5d5b63]">No messages yet. Say hello!</p>
                ) : (
                  messages.map((m) => {
                    const mine = m.senderId === user.userId;
                    return (
                      <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                        <div
                          className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm break-words ${
                            mine
                              ? 'bg-[#c83e59] text-white'
                              : 'border border-[#e6e1db] bg-[#faf9f7] text-[#1a1a1f]'
                          }`}
                        >
                          {m.body}
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 px-1 text-[10px] text-[#8c8992]">
                          <span>{new Date(m.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                          {!mine && (
                            <button onClick={() => reportMessage(m)} className="hover:text-red-600">
                              Report
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              <form onSubmit={handleSend} className="flex gap-2 border-t border-[#e6e1db] p-3">
                <input
                  className="input"
                  maxLength={MESSAGE_MAX_LENGTH}
                  placeholder="Write a message…"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                />
                <button type="submit" disabled={!draft.trim()} className="btn-primary whitespace-nowrap">
                  Send
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
