import crypto from 'crypto';
import type http from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import type { PrismaClient } from '@prisma/client';
import type { WsClientEvent, WsServerEvent } from '@campus-crush/shared';
import { env } from './config/env';
import { hashSessionToken } from './lib/crypto';
import { sendFriendMessage } from './lib/chat';
import { HttpError } from './middleware/error';

function parseCookie(header: string | undefined, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

export interface ChatHub {
  attach(server: http.Server): void;
  issueTicket(userId: string): string;
  sendToUsers(userIds: string[], event: WsServerEvent): void;
  close(): void;
}

const WS_TICKET_TTL_MS = 60_000;

export function createChatHub(db: PrismaClient): ChatHub {
  const socketsByUser = new Map<string, Set<WebSocket>>();
  const tickets = new Map<string, { userId: string; expiresAt: number }>();
  let wss: WebSocketServer | null = null;

  function issueTicket(userId: string): string {
    const now = Date.now();
    for (const [key, entry] of tickets) {
      if (entry.expiresAt <= now) tickets.delete(key);
    }
    const ticket = crypto.randomBytes(24).toString('base64url');
    tickets.set(ticket, { userId, expiresAt: now + WS_TICKET_TTL_MS });
    return ticket;
  }

  function consumeTicket(ticket: string | null): string | null {
    if (!ticket) return null;
    const entry = tickets.get(ticket);
    if (!entry) return null;
    tickets.delete(ticket);
    return entry.expiresAt > Date.now() ? entry.userId : null;
  }

  function addSocket(userId: string, ws: WebSocket) {
    let set = socketsByUser.get(userId);
    if (!set) {
      set = new Set();
      socketsByUser.set(userId, set);
    }
    set.add(ws);
  }

  function removeSocket(userId: string, ws: WebSocket) {
    const set = socketsByUser.get(userId);
    if (!set) return;
    set.delete(ws);
    if (set.size === 0) socketsByUser.delete(userId);
  }

  function sendJson(ws: WebSocket, event: WsServerEvent) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(event));
    }
  }

  function sendToUsers(userIds: string[], event: WsServerEvent) {
    for (const userId of new Set(userIds)) {
      const set = socketsByUser.get(userId);
      if (!set) continue;
      for (const ws of set) sendJson(ws, event);
    }
  }

  // Lightweight per-user sliding window: max 20 messages per 10 seconds.
  const recentSends = new Map<string, number[]>();
  function isRateLimited(userId: string): boolean {
    const now = Date.now();
    const hits = (recentSends.get(userId) ?? []).filter((t) => now - t < 10_000);
    if (hits.length >= 20) {
      recentSends.set(userId, hits);
      return true;
    }
    hits.push(now);
    recentSends.set(userId, hits);
    return false;
  }

  function attach(server: http.Server) {
    wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16 * 1024 });

    wss.on('connection', async (ws, req) => {
      // CSWSH check (NFR-5): verify Origin when present.
      const origin = req.headers.origin?.replace(/\/$/, '');
      if (origin && !env.allowedOrigins.includes(origin)) {
        ws.close(4403, 'Origin not allowed');
        return;
      }

      // Authenticate via single-use ticket (cross-domain free deploys) or session cookie (same-site).
      const reqUrl = new URL(req.url || '/ws', 'http://localhost');
      const ticketUserId = consumeTicket(reqUrl.searchParams.get('ticket'));
      let userId: string;

      if (ticketUserId) {
        const user = await db.user
          .findUnique({ where: { id: ticketUserId }, select: { id: true, status: true } })
          .catch(() => null);
        if (!user || user.status === 'SUSPENDED') {
          ws.close(4403, 'Account unavailable');
          return;
        }
        userId = user.id;
      } else {
        const token = parseCookie(req.headers.cookie, env.sessionCookieName);
        if (!token) {
          ws.close(4401, 'Unauthorized');
          return;
        }

        const session = await db.session
          .findUnique({
            where: { tokenHash: hashSessionToken(token) },
            include: { user: { select: { id: true, status: true } } },
          })
          .catch(() => null);

        if (!session || session.expiresAt.getTime() <= Date.now()) {
          ws.close(4401, 'Session expired');
          return;
        }
        if (session.user.status === 'SUSPENDED') {
          ws.close(4403, 'Account suspended');
          return;
        }
        userId = session.user.id;
      }

      addSocket(userId, ws);
      sendJson(ws, { type: 'connected', userId });

      ws.on('message', async (raw) => {
        let parsed: WsClientEvent;
        try {
          parsed = JSON.parse(raw.toString()) as WsClientEvent;
        } catch {
          sendJson(ws, { type: 'error', code: 'BAD_JSON', message: 'Invalid JSON payload.' });
          return;
        }

        if (parsed.type === 'ping') {
          sendJson(ws, { type: 'pong' });
          return;
        }

        if (parsed.type === 'send_message') {
          if (typeof parsed.sessionId !== 'string' || typeof parsed.body !== 'string') {
            sendJson(ws, { type: 'error', code: 'INVALID_EVENT', message: 'Missing sessionId or body.' });
            return;
          }
          if (isRateLimited(userId)) {
            sendJson(ws, { type: 'error', code: 'RATE_LIMITED', message: 'Sending too fast. Slow down.' });
            return;
          }

          try {
            const { message, recipientId } = await sendFriendMessage(db, parsed.sessionId, userId, parsed.body);
            sendToUsers([userId, recipientId], {
              type: 'message',
              message,
              ...(parsed.clientId ? { clientId: parsed.clientId } : {}),
            });
          } catch (err) {
            if (err instanceof HttpError) {
              sendJson(ws, { type: 'error', code: err.code, message: err.message });
            } else {
              sendJson(ws, { type: 'error', code: 'INTERNAL_ERROR', message: 'Could not send message.' });
            }
          }
        }
      });

      ws.on('close', () => removeSocket(userId, ws));
      ws.on('error', () => removeSocket(userId, ws));
    });
  }

  return {
    attach,
    issueTicket,
    sendToUsers,
    close: () => wss?.close(),
  };
}
