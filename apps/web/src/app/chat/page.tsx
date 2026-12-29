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
import { Avatar } from '@/components/Avatar';
import {
  ArrowLeftIcon,
  ChatIcon,
  FlagIcon,
  SearchIcon,
  SendIcon,
  SlidersIcon,
} from '@/components/Icons';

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
  const [filter, setFilter] = useState('');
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
    await api(`/api/chat/sessions/${sessionId}/read`, { method: 'POST' }).catch(() => { });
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

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
    if (user) void loadConversations();
  }, [loading, user, router, loadConversations]);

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
              void api(`/api/chat/sessions/${msg.sessionId}/read`, { method: 'POST' }).catch(() => { });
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

  // Toggle true full-screen mobile chat mode (hides top bar & bottom nav).
  useEffect(() => {
    if (selected) {
      document.body.dataset.fullscreenChat = 'true';
    } else {
      delete document.body.dataset.fullscreenChat;
    }
    return () => {
      delete document.body.dataset.fullscreenChat;
    };
  }, [selected]);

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

  const filteredConversations = conversations.filter((c) =>
    c.name.toLowerCase().includes(filter.trim().toLowerCase())
  );

  if (loading || !user) {
    return <div className="h-[520px] animate-pulse rounded-3xl border border-[#e2ddd4] bg-white/70" />;
  }

  return (
    <div className="space-y-3 md:space-y-4">
      <div className={`flex items-center justify-between gap-3 ${selected ? 'hidden md:flex' : 'flex'}`}>
        <div>
          <p className="eyebrow hidden md:block">Real-time messaging</p>
          <h1 className="text-xl font-bold tracking-tight text-[#171614] md:text-2xl">Chats</h1>
          <p className="hidden text-xs text-[#6e6a61] md:block">
            Text only · ordered delivery with auto-reconnect.
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] font-medium md:px-3 md:text-[11px] ${wsStatus === 'connected'
            ? 'border-[#c3ddd0] bg-[#e8f2ec] text-[#14533c]'
            : 'border-amber-200 bg-amber-50 text-amber-800'
            }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${wsStatus === 'connected' ? 'bg-[#14533c]' : 'animate-pulse bg-amber-500'
              }`}
          />
          {wsStatus === 'connected' ? 'Live' : wsStatus === 'reconnecting' ? 'Reconnecting…' : 'Connecting…'}
        </span>
      </div>

      {notice && !selected && <p className="alert-success">{notice}</p>}
      {error && !selected && <p className="alert-error">{error}</p>}

      <div
        className={`grid bg-white md:overflow-hidden md:rounded-3xl md:border md:border-[#e2ddd4] md:shadow-[0_2px_8px_rgba(23,22,20,0.04)] md:grid-cols-[290px_1fr] ${selected ? '' : 'overflow-hidden rounded-2xl border border-[#e2ddd4] shadow-[0_2px_8px_rgba(23,22,20,0.04)]'
          }`}
      >
        {/* Conversation list */}
        <aside
          className={`flex min-h-[calc(100dvh-210px)] flex-col border-[#ece8e0] md:h-[calc(100dvh-250px)] md:min-h-[420px] md:max-h-[680px] md:border-r ${selected ? 'hidden md:flex' : 'flex'
            }`}
        >
          <div className="border-b border-[#ece8e0] p-2.5 md:p-3">
            <div className="relative">
              <input
                className="input rounded-full bg-[#f5f3ee] py-2 pr-9 text-xs md:rounded-xl md:bg-white"
                placeholder="Search chats…"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
              <SearchIcon className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#969187]" />
            </div>
          </div>

          <div className="flex-1 divide-y divide-[#f2efe9] overflow-y-auto md:space-y-1 md:divide-y-0 md:p-2">
            {filteredConversations.length === 0 ? (
              <div className="px-4 py-12 text-center">
                <p className="text-xs text-[#6e6a61]">
                  {conversations.length === 0 ? (
                    <>
                      No friends yet. Find verified students in{' '}
                      <Link href="/search" className="font-semibold text-[#14533c] underline">
                        People
                      </Link>
                      .
                    </>
                  ) : (
                    'No matching friends.'
                  )}
                </p>
              </div>
            ) : (
              filteredConversations.map((c) => {
                const active = selected?.friendUserId === c.friendUserId;
                return (
                  <button
                    key={c.friendUserId}
                    onClick={() => openConversation(c)}
                    className={`flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition md:rounded-2xl md:px-3.5 md:py-3 ${active
                      ? 'bg-[#e8f2ec] text-[#114230]'
                      : 'active:bg-[#f5f3ee] hover:bg-[#f5f3ee] text-[#171614]'
                      }`}
                  >
                    <Avatar name={c.name} size="md" className="md:h-9 md:w-9 md:text-xs" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[15px] font-semibold md:text-sm">{c.name}</span>
                        {c.unreadCount > 0 ? (
                          <span className="rounded-full bg-[#14533c] px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                            {c.unreadCount}
                          </span>
                        ) : (
                          c.lastMessage && (
                            <span className="shrink-0 font-mono text-[10px] text-[#969187]">
                              {new Date(c.lastMessage.sentAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          )
                        )}
                      </div>
                      <p className="truncate text-xs text-[#6e6a61]">
                        {c.lastMessage ? c.lastMessage.body : 'Tap to start chatting'}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Active thread — full width with slight top/bottom breathing space on mobile */}
        <section
          className={`flex-col border-y border-[#e2ddd4] bg-[#f4f1ea] md:border-y-0 md:bg-[#faf9f6] ${selected
            ? 'fixed inset-x-0 top-[calc(0.75rem+env(safe-area-inset-top))] bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 flex w-full shadow-[0_8px_28px_-12px_rgba(23,22,20,0.16)] md:static md:z-auto md:h-[calc(100dvh-250px)] md:min-h-[420px] md:max-h-[680px] md:shadow-none'
            : 'hidden md:flex md:h-[calc(100dvh-250px)] md:min-h-[420px] md:max-h-[680px]'
            }`}
        >
          {!selected ? (
            <div className="relative flex flex-1 flex-col items-center justify-center gap-4 overflow-hidden p-8 text-center">
              <svg
                viewBox="0 0 240 160"
                fill="none"
                aria-hidden="true"
                className="pointer-events-none absolute w-72 opacity-50"
              >
                <circle cx="95" cy="80" r="56" stroke="#14533c" strokeOpacity="0.09" strokeWidth="1.5" />
                <circle cx="145" cy="80" r="56" stroke="#14533c" strokeOpacity="0.07" strokeWidth="1.5" />
              </svg>
              <span className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-[#c3ddd0] bg-[#e8f2ec] text-[#14533c]">
                <ChatIcon className="h-6 w-6" />
              </span>
              <div className="relative space-y-1">
                <p className="font-display text-lg font-bold text-[#171614]">Pick a friend to chat</p>
                <p className="mx-auto max-w-xs text-xs leading-relaxed text-[#6e6a61]">
                  Messages stay ordered and sync automatically if your connection drops.
                </p>
              </div>
              <div className="relative flex items-center gap-2 pt-1">
                <Link href="/friends" className="btn-secondary py-1.5 px-3 text-xs">
                  Manage sharing
                </Link>
                <Link href="/search" className="btn-ghost py-1.5 px-3 text-xs text-[#14533c]">
                  Find people
                </Link>
              </div>
            </div>
          ) : (
            <>
              {/* Sticky native-feel chat header */}
              <div className="flex shrink-0 items-center justify-between border-b border-[#e2ddd4] bg-white px-4 py-3 md:px-5 md:py-3.5">
                <div className="flex min-w-0 items-center gap-2 md:gap-3">
                  <button
                    onClick={() => setSelected(null)}
                    aria-label="Back to chats"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#171614] active:bg-[#eeebe4] hover:bg-[#f5f3ee] md:hidden"
                  >
                    <ArrowLeftIcon className="h-5 w-5" />
                  </button>
                  <Avatar name={selected.name} size="sm" />
                  <div className="min-w-0">
                    <Link
                      href={`/users/${selected.friendUserId}`}
                      className="block truncate text-[15px] font-semibold leading-tight text-[#171614] hover:text-[#14533c] md:text-sm"
                    >
                      {selected.name}
                    </Link>
                    <p className="flex items-center gap-1.5 truncate text-[11px] text-[#6e6a61]">
                      <span
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${wsStatus === 'connected' ? 'bg-[#14533c]' : 'bg-amber-500'
                          }`}
                      />
                      <span className="truncate">
                        {wsStatus === 'connected' ? selected.campusName : 'Reconnecting…'}
                      </span>
                    </p>
                  </div>
                </div>
                <Link
                  href="/friends"
                  aria-label="Sharing settings"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#4a4741] transition hover:bg-[#eeebe4] hover:text-[#171614] md:h-auto md:w-auto md:gap-1.5 md:rounded-xl md:border md:border-[#e2ddd4] md:bg-[#f9f8f5] md:px-2.5 md:py-1.5 md:text-xs md:font-medium"
                >
                  <SlidersIcon className="h-4 w-4 md:h-3.5 md:w-3.5" />
                  <span className="hidden md:inline">Sharing</span>
                </Link>
              </div>

              {(notice || error) && (
                <div className="shrink-0 space-y-1 bg-[#f4f1ea] px-3 pt-2 md:bg-[#faf9f6]">
                  {notice && <p className="alert-success py-1.5 text-[11px]">{notice}</p>}
                  {error && <p className="alert-error py-1.5 text-[11px]">{error}</p>}
                </div>
              )}

              {/* Scrollable message stream */}
              <div className="flex-1 space-y-2.5 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5">
                {messages.length === 0 ? (
                  <p className="py-16 text-center text-xs text-[#6e6a61]">
                    Say hello to {selected.name.split(' ')[0]} 👋
                  </p>
                ) : (
                  messages.map((m) => {
                    const mine = m.senderId === user.userId;
                    return (
                      <div key={m.id} className={`group flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                        <div
                          className={`max-w-[80%] rounded-[20px] px-4 py-2.5 text-[15px] leading-snug break-words shadow-[0_1px_1px_rgba(23,22,20,0.04)] md:text-sm md:leading-relaxed ${mine
                            ? 'rounded-br-[6px] bg-[#14533c] text-white'
                            : 'rounded-bl-[6px] border border-[#e2ddd4] bg-white text-[#171614]'
                            }`}
                        >
                          {m.body}
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 px-1.5 font-mono text-[10px] text-[#969187]">
                          <span>
                            {new Date(m.sentAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                          {!mine && (
                            <button
                              onClick={() => reportMessage(m)}
                              className="inline-flex items-center gap-1 opacity-70 transition hover:text-red-600 hover:opacity-100 md:opacity-0 md:group-hover:opacity-100"
                            >
                              <FlagIcon className="h-2.5 w-2.5" />
                              <span>Report</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              {/* Sticky WhatsApp/IG-style pill composer */}
              <form
                onSubmit={handleSend}
                className="shrink-0 border-t border-[#e2ddd4] bg-white px-3.5 py-2.5 md:p-4"
              >
                <div className="flex items-center gap-2">
                  <input
                    className="input flex-1 rounded-full bg-[#f5f3ee] px-4 py-2.5 text-[15px] md:rounded-xl md:bg-[#faf9f6] md:py-2.5 md:text-sm"
                    maxLength={MESSAGE_MAX_LENGTH}
                    placeholder="Message"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                  />
                  <button
                    type="submit"
                    disabled={!draft.trim()}
                    aria-label="Send message"
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#14533c] text-white transition active:scale-95 hover:bg-[#0e3d2c] disabled:opacity-40 md:h-[42px] md:w-auto md:gap-2 md:rounded-xl md:px-4 md:text-sm md:font-medium"
                  >
                    <SendIcon className="h-4 w-4" />
                    <span className="hidden md:inline">Send</span>
                  </button>
                </div>
                {draft.length > MESSAGE_MAX_LENGTH - 120 && (
                  <p className="mt-1 text-right font-mono text-[10px] text-[#6e6a61]">
                    {draft.length}/{MESSAGE_MAX_LENGTH}
                  </p>
                )}
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
