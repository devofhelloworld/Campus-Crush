'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AnonPreferences,
  MESSAGE_MAX_LENGTH,
  ReportCategories,
  filterAnonymousText,
  type AnonMessageDTO,
  type AnonPreference,
  type AnonStatusDTO,
  type ReportCategory,
  type RevealedIdentityDTO,
  type WsServerEvent,
} from '@campus-crush/shared';
import { api, ApiError, getWsUrl } from '@/lib/api';
import { useChatViewport } from '@/lib/use-chat-viewport';
import { useUnexpiredMessages } from '@/lib/use-unexpired-messages';
import { useAuth } from '@/components/AuthProvider';
import { Avatar } from '@/components/Avatar';
import { MessageLifetime } from '@/components/MessageLifetime';
import { PrivateMessageBody } from '@/components/PrivateMessageBody';
import { chatDevice, decryptChatMessage, encryptChatMessage, type OpenedMessage } from '@/lib/private-chat';
import {
  BanIcon,
  EyeIcon,
  FlagIcon,
  InfoIcon,
  MaskIcon,
  SendIcon,
  XIcon,
} from '@/components/Icons';

const PREF_META: Record<AnonPreference, { label: string; hint: string }> = {
  WOMAN: { label: 'Women', hint: 'Mutual match with women' },
  MAN: { label: 'Men', hint: 'Mutual match with men' },
  ANYONE: { label: 'Anyone', hint: 'Open to all verified students' },
};

function mergeMessages(prev: AnonMessageDTO[], incoming: AnonMessageDTO[]): AnonMessageDTO[] {
  const map = new Map<string, AnonMessageDTO>();
  for (const m of prev) map.set(m.id, m);
  for (const m of incoming) map.set(m.id, m);
  return [...map.values()].sort(
    (a, b) => new Date(a.sentAt).getTime() - new Date(b.sentAt).getTime() || a.id.localeCompare(b.id)
  );
}

export default function AnonymousChatPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [status, setStatus] = useState<'IDLE' | 'WAITING' | 'MATCHED'>('IDLE');
  const [preference, setPreference] = useState<AnonPreference>('ANYONE');
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AnonMessageDTO[]>([]);
  const [myRevealed, setMyRevealed] = useState(false);
  const [partnerRevealed, setPartnerRevealed] = useState(false);
  const [partnerIdentity, setPartnerIdentity] = useState<RevealedIdentityDTO | null>(null);
  const [draft, setDraft] = useState('');
  const [viewOnce, setViewOnce] = useState(false);
  const [shareEvidence, setShareEvidence] = useState(false);
  const [openedMessages, setOpenedMessages] = useState<Record<string, OpenedMessage>>({});
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [reportCategory, setReportCategory] = useState<ReportCategory>('HARASSMENT');
  const [reportDesc, setReportDesc] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(true);
  const activeSessionId = useRef<string | null>(null);

  const isMatched = status === 'MATCHED' && Boolean(sessionId);
  const { threadPanelRef, messageListRef, composerInputRef, trackMessageScroll, keepComposerFocus } =
    useChatViewport(isMatched && !loading && Boolean(user));
  const visibleMessages = useUnexpiredMessages(messages);

  const syncStatus = useCallback(async () => {
    try {
      const s = await api<AnonStatusDTO>('/api/anonymous/status');
      setStatus(s.status);
      if (s.preference) setPreference(s.preference);
      setSessionId(s.sessionId ?? null);
      setMessages(s.messages ?? []);
      setMyRevealed(Boolean(s.myRevealed));
      setPartnerRevealed(Boolean(s.partnerRevealed));
      setPartnerIdentity(s.partnerIdentity ?? null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load anonymous chat status.');
    }
  }, []);

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
    if (user) void syncStatus();
  }, [loading, user, router, syncStatus]);

  useEffect(() => {
    setOpenedMessages({});
    setDraft('');
    setShareEvidence(false);
  }, [sessionId, user?.userId]);

  useLayoutEffect(() => {
    activeSessionId.current = sessionId;
    return () => { activeSessionId.current = null; };
  }, [sessionId]);

  useEffect(() => {
    if (user && sessionId) void chatDevice(user.userId, sessionId).catch(() => {});
  }, [user, sessionId]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    let ws: WebSocket | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;

    async function connect() {
      if (cancelled) return;
      let wsUrl: string;
      try {
        wsUrl = await getWsUrl();
      } catch (err) {
        if (!cancelled) {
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

      ws = new WebSocket(wsUrl);
      ws.onopen = () => {
        attempt = 0;
        void syncStatus();
      };
      ws.onmessage = (event) => {
        let data: WsServerEvent;
        try {
          data = JSON.parse(event.data) as WsServerEvent;
        } catch {
          return;
        }
        if (data.type === 'anon_matched') {
          setNotice('Matched! You are chatting anonymously.');
          void syncStatus();
        } else if (data.type === 'anon_message') {
          if (data.message.sessionId === activeSessionId.current) {
            setMessages((prev) => mergeMessages(prev, [data.message]));
          }
        } else if (data.type === 'message_viewed') {
          setMessages((prev) => prev.map((message) => message.id === data.messageId ? { ...message, viewed: true } : message));
        } else if (data.type === 'anon_partner_left') {
          if (data.sessionId !== activeSessionId.current) return;
          setStatus('IDLE');
          setSessionId(null);
          setMessages([]);
          setPartnerIdentity(null);
          setMyRevealed(false);
          setPartnerRevealed(false);
          setNotice('Your chat partner ended the session.');
        } else if (data.type === 'anon_reveal_update') {
          setMyRevealed(data.myRevealed);
          setPartnerRevealed(data.partnerRevealed);
          if (data.partnerIdentity) {
            setPartnerIdentity(data.partnerIdentity);
            setNotice(`Both agreed! You're chatting with ${data.partnerIdentity.name}.`);
          }
        }
      };
      ws.onclose = () => {
        if (cancelled) return;
        const delay = Math.min(1000 * 2 ** attempt, 10_000);
        attempt += 1;
        timer = setTimeout(() => void connect(), delay);
      };
    }

    void connect();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      ws?.close();
    };
  }, [user, syncStatus]);

  useLayoutEffect(() => {
    const list = messageListRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [isMatched, messageListRef, messages.length]);

  async function joinQueue() {
    setError('');
    setNotice('');
    try {
      const res = await api<{ status: 'WAITING' | 'MATCHED'; sessionId?: string }>('/api/anonymous/join', {
        method: 'POST',
        body: JSON.stringify({ preference }),
      });
      if (res.status === 'MATCHED') {
        await syncStatus();
      } else {
        setStatus('WAITING');
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not join match queue.');
    }
  }

  async function cancelQueue() {
    await api('/api/anonymous/queue', { method: 'DELETE' }).catch(() => { });
    setStatus('IDLE');
  }

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!sessionId || !user || !draft.trim()) return;
    const body = draft.trim();
    setDraft('');
    setError('');
    try {
      const { text, filtered } = filterAnonymousText(body);
      const encrypted = await encryptChatMessage(user.userId, sessionId, true, text, viewOnce);
      if (activeSessionId.current !== sessionId) return;
      const res = await api<{ message: AnonMessageDTO }>(
        `/api/anonymous/sessions/${sessionId}/messages`,
        { method: 'POST', body: JSON.stringify(encrypted) }
      );
      if (activeSessionId.current !== sessionId) return;
      setMessages((prev) => mergeMessages(prev, [res.message]));
      if (filtered) setNotice('Phone numbers or abusive words were automatically masked.');
    } catch (err) {
      if (activeSessionId.current !== sessionId) return;
      setError(err instanceof Error ? err.message : 'Could not send message.');
      setDraft((current) => current || body);
    }
  }

  async function leaveSession() {
    if (!sessionId) return;
    await api(`/api/anonymous/sessions/${sessionId}/leave`, { method: 'POST' }).catch(() => { });
    setStatus('IDLE');
    setSessionId(null);
    setMessages([]);
    setPartnerIdentity(null);
    setMyRevealed(false);
    setPartnerRevealed(false);
    setNotice('You left the chat.');
  }

  async function blockPartner() {
    if (!sessionId) return;
    try {
      const res = await api<{ message: string }>(`/api/anonymous/sessions/${sessionId}/block`, {
        method: 'POST',
      });
      setStatus('IDLE');
      setSessionId(null);
      setMessages([]);
      setPartnerIdentity(null);
      setNotice(res.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not block partner.');
    }
  }

  async function requestReveal() {
    if (!sessionId) return;
    try {
      const res = await api<{
        myRevealed: boolean;
        partnerRevealed: boolean;
        partnerIdentity: RevealedIdentityDTO | null;
      }>(`/api/anonymous/sessions/${sessionId}/reveal`, { method: 'POST' });
      setMyRevealed(res.myRevealed);
      setPartnerRevealed(res.partnerRevealed);
      if (res.partnerIdentity) setPartnerIdentity(res.partnerIdentity);
      else setNotice('Reveal request sent. Identity is shared only if both agree.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not request reveal.');
    }
  }

  async function submitReport(e: React.FormEvent) {
    e.preventDefault();
    if (!sessionId || !user) return;
    try {
      const evidence = shareEvidence ? (await Promise.all(
        visibleMessages.filter((message) => message.from === 'PARTNER').slice(-20).map(async (message) => {
          const content = message.viewOnce ? openedMessages[message.id]
            : await decryptChatMessage(message, user.userId, true).catch(() => null);
          return content?.body && (content.salt || !message.sealed) ? { id: message.id, ...content } : null;
        }),
      )).filter((entry) => entry !== null) : [];
      const res = await api<{ message: string }>(`/api/anonymous/sessions/${sessionId}/report`, {
        method: 'POST',
        body: JSON.stringify({ category: reportCategory, description: reportDesc, alsoBlock, evidence }),
      });
      setReportOpen(false);
      setReportDesc('');
      setShareEvidence(false);
      setStatus('IDLE');
      setSessionId(null);
      setMessages([]);
      setPartnerIdentity(null);
      setNotice(res.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not submit report.');
    }
  }

  if (loading || !user) {
    return <div className="mx-auto h-96 max-w-2xl animate-pulse rounded-3xl border border-[#e2ddd4] bg-white/70" />;
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {/* Darkroom Header — hidden on mobile during active full-screen session */}
      <div
        className={`relative overflow-hidden rounded-3xl border border-[#2f363c] bg-[#1d2226] p-4 text-white sm:p-6 ${isMatched ? 'hidden md:block' : 'block'
          }`}
      >
        <svg
          viewBox="0 0 240 160"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute -right-6 -bottom-10 hidden w-60 opacity-[0.12] sm:block"
        >
          <circle cx="140" cy="95" r="46" stroke="white" strokeWidth="1.2" />
          <circle cx="140" cy="95" r="76" stroke="white" strokeWidth="1.2" strokeDasharray="4 4" />
          <circle cx="140" cy="95" r="106" stroke="#6dd3a6" strokeWidth="1" />
        </svg>
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-white md:h-11 md:w-11">
              <MaskIcon className="h-5 w-5" />
            </span>
            <div>
              <p className="hidden font-mono text-[10px] uppercase tracking-[0.16em] text-[#9ba5ad] md:block">
                Hidden identities · Mutual reveal
              </p>
              <h1 className="text-lg font-bold tracking-tight md:text-2xl">Anonymous chat</h1>
            </div>
          </div>
          <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-[#cfd6dc]">
            {status === 'MATCHED' ? 'In session' : status === 'WAITING' ? 'Matching…' : 'Standby'}
          </span>
        </div>
        <p className="relative mt-3 hidden text-xs leading-relaxed text-[#b5bec5] md:block">
          Text only — phone numbers and abusive words are automatically masked. Identities stay
          hidden until both students tap <strong className="text-white">Reveal</strong>.
        </p>
      </div>

      {/* ANO-4 & ANO-9 disclosure (concise on mobile, full on desktop; hidden inside fullscreen takeover where compact badge shows) */}
      <p
        className={`alert-warn text-[11px] md:text-xs ${isMatched ? 'hidden md:flex' : 'flex'
          }`}
      >
        <InfoIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 md:h-4 md:w-4" />
        <span>
          <span className="md:hidden">
            New messages expire within 24 hours.
          </span>
          <span className="hidden md:inline">
            New messages are encrypted on your device and expire within 24 hours.
            If you report a chat, you can choose to share recent messages for moderation.
          </span>
        </span>
      </p>

      {notice && !isMatched && <p className="alert-success">{notice}</p>}
      {error && !isMatched && <p className="alert-error">{error}</p>}

      {status === 'IDLE' && (
        <div className="card space-y-5">
          <div>
            <p className="eyebrow hidden md:block">Step 01 · Choose preference</p>
            <h2 className="text-base font-semibold text-[#171614] md:mt-1 md:text-lg">
              Match with
            </h2>
            <div className="mt-3 grid grid-cols-3 gap-2 sm:gap-2.5 md:mt-4">
              {AnonPreferences.map((pref) => {
                const active = preference === pref;
                return (
                  <button
                    key={pref}
                    onClick={() => setPreference(pref)}
                    className={`rounded-2xl border px-3 py-3 text-center transition-all sm:p-4 sm:text-left ${active
                      ? 'border-[#1d2226] bg-[#1d2226] text-white shadow-[0_8px_20px_-12px_rgba(23,22,20,0.4)]'
                      : 'border-[#e2ddd4] bg-[#faf9f6] text-[#171614] hover:border-[#cbc4b8] hover:bg-white'
                      }`}
                  >
                    <p className="font-display text-sm font-semibold">{PREF_META[pref].label}</p>
                    <p className={`mt-1 hidden text-[11px] sm:block ${active ? 'text-[#b5bec5]' : 'text-[#6e6a61]'}`}>
                      {PREF_META[pref].hint}
                    </p>
                  </button>
                );
              })}
            </div>
            <p className="mt-3 hidden text-xs text-[#6e6a61] md:block">
              Matches happen only when both students&apos; preferences align. Set your gender in{' '}
              <Link href="/profile" className="font-medium text-[#14533c] underline">
                Profile
              </Link>{' '}
              if you want gender-filtered queues to find you.
            </p>
          </div>
          <button onClick={joinQueue} className="btn-primary w-full py-3 sm:w-auto sm:px-7">
            <MaskIcon className="h-4 w-4" />
            <span>Find anonymous match</span>
          </button>

          <div className="grid gap-2 border-t border-[#ece8e0] pt-4 text-[11px] text-[#6e6a61] sm:grid-cols-3">
            <div className="rounded-xl bg-[#faf9f6] px-3 py-2">
              <p className="font-semibold text-[#171614]">Mutual preference</p>
              <p className="mt-0.5">Pairs only when both queues align.</p>
            </div>
            <div className="rounded-xl bg-[#faf9f6] px-3 py-2">
              <p className="font-semibold text-[#171614]">Auto-filtered text</p>
              <p className="mt-0.5">Phone numbers &amp; abuse are masked.</p>
            </div>
            <div className="rounded-xl bg-[#faf9f6] px-3 py-2">
              <p className="font-semibold text-[#171614]">One-tap exit</p>
              <p className="mt-0.5">Block or report anytime — no rematch.</p>
            </div>
          </div>
        </div>
      )}

      {status === 'WAITING' && (
        <div className="card flex flex-col items-center space-y-4 py-14 text-center">
          <div className="relative flex h-20 w-20 items-center justify-center">
            <span className="animate-pulse-ring absolute inset-0 rounded-full border-2 border-[#1d2226]/30" />
            <span className="relative flex h-14 w-14 items-center justify-center rounded-full bg-[#1d2226] text-white">
              <MaskIcon className="h-6 w-6" />
            </span>
          </div>
          <div>
            <p className="font-display text-lg font-semibold text-[#171614]">
              Looking for a match ({PREF_META[preference].label})…
            </p>
            <p className="mt-1 text-xs text-[#6e6a61]">
              Stay on this page — you&apos;ll connect automatically as soon as someone joins.
            </p>
          </div>
          <button onClick={cancelQueue} className="btn-secondary">
            Cancel search
          </button>
        </div>
      )}

      {isMatched && (
        <section
          ref={threadPanelRef}
          className="mobile-chat-thread fixed inset-x-0 z-40 flex w-full flex-col overflow-hidden border-t border-[#e2ddd4] bg-[#f4f1ea] md:static md:z-auto md:h-[calc(100dvh-260px)] md:min-h-[420px] md:max-h-[680px] md:rounded-3xl md:border md:bg-white md:shadow-[0_4px_16px_rgba(23,22,20,0.06)]"
        >
          {/* Session top bar */}
          <div className="chat-thread-header flex shrink-0 items-center justify-between gap-2 border-b border-[#2f363c] bg-[#1d2226] px-4 py-3 text-white md:px-5 md:py-3.5">
            <div className="flex min-w-0 items-center gap-2 md:gap-3">
              <button
                onClick={leaveSession}
                aria-label="Leave chat"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white/90 active:bg-white/15 hover:bg-white/10 md:hidden"
              >
                <XIcon className="h-5 w-5" />
              </button>
              {partnerIdentity ? (
                <Avatar name={partnerIdentity.name} size="sm" />
              ) : (
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-white/10">
                  <MaskIcon className="h-4 w-4" />
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate text-[15px] font-semibold leading-tight md:text-sm">
                  {partnerIdentity ? (
                    <Link href={`/users/${partnerIdentity.userId}`} className="underline underline-offset-2">
                      {partnerIdentity.name}
                    </Link>
                  ) : (
                    'Anonymous'
                  )}
                </p>
                <p className="truncate text-[11px] text-[#b5bec5]">
                  {partnerIdentity
                    ? partnerIdentity.campusName
                    : partnerRevealed
                      ? 'Wants to reveal'
                      : myRevealed
                        ? 'Reveal sent…'
                        : 'Identity hidden'}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {!partnerIdentity && (
                <button
                  onClick={requestReveal}
                  disabled={myRevealed}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition disabled:opacity-50 md:rounded-xl ${partnerRevealed
                    ? 'bg-[#14533c] text-white hover:bg-[#0e3d2c]'
                    : 'border border-white/20 bg-white/10 text-white hover:bg-white/20'
                    }`}
                >
                  <EyeIcon className="h-3.5 w-3.5" />
                  <span>{myRevealed ? 'Sent' : partnerRevealed ? 'Accept' : 'Reveal'}</span>
                </button>
              )}
              <button
                onClick={leaveSession}
                className="hidden items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs text-[#e6ebef] hover:bg-white/15 md:inline-flex"
              >
                <XIcon className="h-3.5 w-3.5" />
                <span>Leave</span>
              </button>
              <button
                onClick={() => setReportOpen(true)}
                aria-label="Report chat"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-[#e6ebef] hover:bg-amber-500/20 hover:text-amber-200 md:rounded-xl"
              >
                <FlagIcon className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={blockPartner}
                aria-label="Block partner"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-red-400/30 bg-red-500/15 text-red-200 hover:bg-red-500/30 md:rounded-xl"
              >
                <BanIcon className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {(notice || error) && (
            <div className="shrink-0 space-y-1 bg-[#f4f1ea] px-3 pt-2 md:bg-[#faf9f6]">
              {notice && <p className="alert-success py-1.5 text-[11px]">{notice}</p>}
              {error && <p className="alert-error py-1.5 text-[11px]">{error}</p>}
            </div>
          )}

          <div
            ref={messageListRef}
            onScroll={trackMessageScroll}
            className="min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain bg-[#f4f1ea] px-4 py-4 [overflow-anchor:none] sm:px-6 sm:py-5 md:bg-[#faf9f6]"
          >
            <p className="mx-auto mb-3 w-fit rounded-full border border-[#e2ddd4] bg-white/75 px-3 py-1 text-center font-mono text-[10px] text-[#6e6a61] md:hidden">
              New messages expire within 24 hours
            </p>
            {visibleMessages.length === 0 ? (
              <p className="py-12 text-center text-xs text-[#6e6a61]">
                Connected — say hi anonymously 👋
              </p>
            ) : (
              visibleMessages.map((m) => (
                <div key={m.id} className={`flex flex-col ${m.from === 'ME' ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`max-w-[80%] rounded-[20px] px-4 py-2.5 text-[15px] leading-snug break-words shadow-[0_1px_1px_rgba(23,22,20,0.04)] md:text-sm md:leading-relaxed ${m.from === 'ME'
                      ? 'rounded-br-[6px] bg-[#1d2226] text-white'
                      : 'rounded-bl-[6px] border border-[#e2ddd4] bg-white text-[#171614]'
                      }`}
                  >
                    <PrivateMessageBody
                      message={m}
                      userId={user.userId}
                      outgoing={m.from === 'ME'}
                      anonymous
                      onOpened={(id, body) => setOpenedMessages((previous) => ({ ...previous, [id]: body }))}
                    />
                  </div>
                  <span className="mt-0.5 px-1.5 font-mono text-[10px] text-[#969187]">
                    {m.from === 'ME' ? 'You' : partnerIdentity?.name ?? 'Stranger'}
                  </span>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={sendMessage}
            className="chat-thread-composer shrink-0 border-t border-[#e2ddd4] bg-white px-3.5 py-2.5 md:p-4"
          >
            <div className="flex items-center gap-2">
              <input
                ref={composerInputRef}
                className="input min-w-0 flex-1 rounded-full bg-[#f5f3ee] px-4 py-2.5 text-base md:rounded-xl md:bg-[#faf9f6] md:text-sm"
                maxLength={MESSAGE_MAX_LENGTH}
                placeholder="Message anonymously…"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
              />
              <MessageLifetime viewOnce={viewOnce} onChange={setViewOnce} />
              <button
                type="submit"
                onPointerDown={keepComposerFocus}
                disabled={!draft.trim()}
                aria-label="Send message"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#1d2226] text-white transition active:scale-95 hover:bg-[#323a40] disabled:opacity-40 md:h-[42px] md:w-auto md:gap-2 md:rounded-xl md:px-4 md:text-sm md:font-medium"
              >
                <SendIcon className="h-4 w-4" />
                <span className="hidden md:inline">Send</span>
              </button>
            </div>
          </form>
        </section>
      )}

      {reportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#171614]/50 p-4 backdrop-blur-xs">
          <form
            onSubmit={submitReport}
            className="animate-rise max-h-[90dvh] w-full max-w-md space-y-4 overflow-y-auto rounded-3xl border border-[#e2ddd4] bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-[#171614]">Report anonymous chat</h2>
                <p className="mt-0.5 text-xs text-[#6e6a61]">
                  Ends the chat immediately. You can share recent messages with moderators.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="rounded-xl p-1 text-[#6e6a61] hover:bg-[#f5f3ee]"
              >
                <XIcon className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="label">Reason</label>
              <select
                className="input"
                value={reportCategory}
                onChange={(e) => setReportCategory(e.target.value as ReportCategory)}
              >
                {ReportCategories.map((c) => (
                  <option key={c} value={c}>
                    {c.replaceAll('_', ' ')}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Details (optional)</label>
              <textarea
                className="input min-h-[84px]"
                placeholder="Share helpful context for moderation…"
                value={reportDesc}
                onChange={(e) => setReportDesc(e.target.value)}
              />
            </div>
            <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[#4a4741]">
              <input
                type="checkbox"
                checked={shareEvidence}
                onChange={(event) => setShareEvidence(event.target.checked)}
                className="h-4 w-4 accent-[#14533c]"
              />
              Share up to 20 recent messages with moderators
            </label>
            <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[#4a4741]">
              <input
                type="checkbox"
                checked={alsoBlock}
                onChange={(e) => setAlsoBlock(e.target.checked)}
                className="h-4 w-4 accent-[#14533c]"
              />
              <span>Also block this user so we are never rematched</span>
            </label>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setReportOpen(false)} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" className="btn-danger">
                Submit report
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
