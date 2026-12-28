'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ANON_CHAT_RETENTION_DAYS,
  AnonPreferences,
  MESSAGE_MAX_LENGTH,
  ReportCategories,
  type AnonMessageDTO,
  type AnonPreference,
  type AnonStatusDTO,
  type ReportCategory,
  type RevealedIdentityDTO,
  type WsServerEvent,
} from '@campus-crush/shared';
import { api, ApiError, getWsUrl } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';

const PREF_LABELS: Record<AnonPreference, string> = {
  WOMAN: 'Women',
  MAN: 'Men',
  ANYONE: 'Anyone',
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
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [reportCategory, setReportCategory] = useState<ReportCategory>('HARASSMENT');
  const [reportDesc, setReportDesc] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(true);

  const bottomRef = useRef<HTMLDivElement | null>(null);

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
          setMessages((prev) => mergeMessages(prev, [data.message]));
        } else if (data.type === 'anon_partner_left') {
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

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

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
    await api('/api/anonymous/queue', { method: 'DELETE' }).catch(() => {});
    setStatus('IDLE');
  }

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!sessionId || !draft.trim()) return;
    const body = draft.trim();
    setDraft('');
    setError('');
    try {
      const res = await api<{ message: AnonMessageDTO; filtered: boolean }>(
        `/api/anonymous/sessions/${sessionId}/messages`,
        { method: 'POST', body: JSON.stringify({ body }) }
      );
      setMessages((prev) => mergeMessages(prev, [res.message]));
      if (res.filtered) setNotice('Phone numbers or abusive words were automatically masked.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send message.');
      setDraft(body);
    }
  }

  async function leaveSession() {
    if (!sessionId) return;
    await api(`/api/anonymous/sessions/${sessionId}/leave`, { method: 'POST' }).catch(() => {});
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
    if (!sessionId) return;
    try {
      const res = await api<{ message: string }>(`/api/anonymous/sessions/${sessionId}/report`, {
        method: 'POST',
        body: JSON.stringify({ category: reportCategory, description: reportDesc, alsoBlock }),
      });
      setReportOpen(false);
      setReportDesc('');
      setStatus('IDLE');
      setSessionId(null);
      setMessages([]);
      setPartnerIdentity(null);
      setNotice(res.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not submit report.');
    }
  }

  if (loading || !user) return <p className="py-12 text-center text-sm text-[#5d5b63]">Loading…</p>;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Anonymous chat</h1>
        <p className="mt-1 text-xs text-[#5d5b63]">
          Neither student sees the other&apos;s identity unless both agree. Text only — phone numbers
          and abusive words are filtered.
        </p>
      </div>

      {/* ANO-4 & ANO-9 clear disclosure */}
      <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
        For safety moderation, chats are linked to verified accounts internally (never shown to
        your chat partner). Logs are deleted {ANON_CHAT_RETENTION_DAYS} days after the chat ends
        unless under review or legal hold.
      </p>

      {notice && <p className="rounded-lg bg-emerald-50 p-2.5 text-xs text-emerald-800">{notice}</p>}
      {error && <p className="rounded-lg bg-red-50 p-2.5 text-xs text-red-700">{error}</p>}

      {status === 'IDLE' && (
        <div className="card space-y-4">
          <div>
            <p className="label">Who would you like to chat with?</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {AnonPreferences.map((pref) => (
                <button
                  key={pref}
                  onClick={() => setPreference(pref)}
                  className={`rounded-lg border px-4 py-2 text-sm transition ${
                    preference === pref
                      ? 'border-[#c83e59] bg-[#fdf2f4] font-medium text-[#c83e59]'
                      : 'border-[#e6e1db] bg-white hover:bg-[#f4f1ed]'
                  }`}
                >
                  {PREF_LABELS[pref]}
                </button>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-[#5d5b63]">
              Matches happen only when both users&apos; preferences fit. Set your own gender in{' '}
              <Link href="/profile" className="underline">Profile</Link> if you want others filtering by gender to find you.
            </p>
          </div>
          <button onClick={joinQueue} className="btn-primary w-full sm:w-auto">
            Find anonymous match
          </button>
        </div>
      )}

      {status === 'WAITING' && (
        <div className="card space-y-3 text-center py-10">
          <p className="text-sm font-medium">Looking for a match ({PREF_LABELS[preference]})…</p>
          <p className="text-xs text-[#5d5b63]">Stay on this page—you&apos;ll connect automatically.</p>
          <button onClick={cancelQueue} className="btn-secondary">Cancel</button>
        </div>
      )}

      {status === 'MATCHED' && sessionId && (
        <div className="card flex h-[calc(100dvh-240px)] min-h-[380px] max-h-[680px] flex-col p-0">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e6e1db] px-4 py-3">
            <div>
              <p className="text-sm font-semibold">
                {partnerIdentity ? (
                  <Link href={`/users/${partnerIdentity.userId}`} className="underline">
                    {partnerIdentity.name}
                  </Link>
                ) : (
                  'Anonymous student'
                )}
              </p>
              <p className="text-[11px] text-[#5d5b63]">
                {partnerIdentity
                  ? `Revealed · ${partnerIdentity.campusName}`
                  : partnerRevealed
                  ? 'Partner wants to reveal identities'
                  : myRevealed
                  ? 'Waiting for partner to agree to reveal'
                  : 'Identity hidden'}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {!partnerIdentity && (
                <button
                  onClick={requestReveal}
                  disabled={myRevealed}
                  className="btn-secondary py-1 px-2.5 text-xs"
                >
                  {myRevealed ? 'Reveal requested' : 'Reveal'}
                </button>
              )}
              <button onClick={leaveSession} className="btn-secondary py-1 px-2.5 text-xs">Leave</button>
              <button onClick={() => setReportOpen(true)} className="btn-secondary py-1 px-2.5 text-xs">Report</button>
              <button onClick={blockPartner} className="btn-danger py-1 px-2.5 text-xs">Block</button>
            </div>
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto p-4">
            {messages.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#5d5b63]">Say hi to start the chat!</p>
            ) : (
              messages.map((m) => (
                <div key={m.id} className={`flex flex-col ${m.from === 'ME' ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm break-words ${
                      m.from === 'ME'
                        ? 'bg-[#c83e59] text-white'
                        : 'border border-[#e6e1db] bg-[#faf9f7] text-[#1a1a1f]'
                    }`}
                  >
                    {m.body}
                  </div>
                  <span className="mt-0.5 px-1 text-[10px] text-[#8c8992]">
                    {m.from === 'ME' ? 'You' : partnerIdentity?.name ?? 'Stranger'}
                  </span>
                </div>
              ))
            )}
            <div ref={bottomRef} />
          </div>

          <form onSubmit={sendMessage} className="flex gap-2 border-t border-[#e6e1db] p-3">
            <input
              className="input"
              maxLength={MESSAGE_MAX_LENGTH}
              placeholder="Write a message (no phone numbers)…"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            <button type="submit" disabled={!draft.trim()} className="btn-primary whitespace-nowrap">
              Send
            </button>
          </form>
        </div>
      )}

      {reportOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={submitReport} className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#e6e1db] bg-white p-5 shadow-lg space-y-3">
            <h2 className="text-base font-semibold">Report anonymous chat</h2>
            <p className="text-xs text-[#5d5b63]">This ends the chat and preserves the log for moderation review.</p>
            <select className="input" value={reportCategory} onChange={(e) => setReportCategory(e.target.value as ReportCategory)}>
              {ReportCategories.map((c) => <option key={c} value={c}>{c.replaceAll('_', ' ')}</option>)}
            </select>
            <textarea
              className="input min-h-[80px]"
              placeholder="Details (optional)"
              value={reportDesc}
              onChange={(e) => setReportDesc(e.target.value)}
            />
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={alsoBlock} onChange={(e) => setAlsoBlock(e.target.checked)} />
              Also block this user so we are never rematched
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReportOpen(false)} className="btn-secondary">Cancel</button>
              <button type="submit" className="btn-danger">Submit report</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
