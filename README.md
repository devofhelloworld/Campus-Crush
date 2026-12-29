# Mutual (v1.0 — M1–M5 Complete)

Privacy-first social platform for verified college students (18+). Built from [`docs/SRS.md`](docs/SRS.md) as a TypeScript monorepo.

> **Disclaimer:** Independent portfolio project. Not officially affiliated with or endorsed by any educational institute. Draft legal pages must be reviewed before public launch.

## Structure

- `apps/api` — Express + TypeScript + Prisma + PostgreSQL + WebSockets (`ws`)
- `apps/web` — Next.js App Router + Tailwind CSS (responsive down to 360px)
- `packages/shared` — Shared types, presets, enums, and constants
- `docs/SRS.md` — Software Requirements Specification v1.0

## Completed Milestones

- **M1 — Auth, Profiles, Safety & Admin**: Approved campus domain check, hashed 10-min OTP with lockout and rate limits, 18+ DOB check, consent capture, passwordless login/reset, account deletion, default-hidden profiles with search opt-out, bidirectional blocking, urgent reporting (24h SLA), admin moderation console, campus domain approval, and immutable audit log.
- **M2 — Friends & Per-Friend Sharing**: Send/accept/decline/cancel/remove requests, restrictive `ACQUAINTANCE` default (`[]`), independent presets (`ACQUAINTANCE`, `FRIEND`, `CLOSE_FRIEND`) and custom field toggles, preview-as-friend, friend profile page (`/users/[userId]`), and immediate server-side revocation on unfriend or block.
- **M3 — Real-Time Friend Chat**: Canonical friend sessions, cookie-authenticated WebSockets with `Origin` check, ordered delivery, exponential-backoff reconnect with `?after=` catch-up, unread counts, and one-tap message reporting.
- **M4 — Anonymous Chat with Filters**: Opt-in mutual-preference matching (`WOMAN`/`MAN`/`ANYONE`), strict identity hiding until mutual reveal, phone number & abusive word filtering, moderation disclosure, one-tap leave/block/report (never rematched), legal-hold retention, audited admin chat-log access, and purge endpoint.
- **M5 — Secret Crush & Notifications**: Up to 5 private crushes, concurrency-safe single match creation on canonical `(userAId, userBId)` pair, 5-changes/24h anti-probing limit, unified notifications inbox (`/notifications`), and optional email notification opt-out (security emails always sent).

## Quick Start

1. Copy environment variables:
   ```bash
   cp .env.example .env && cp .env.example apps/api/.env
   ```
2. Start PostgreSQL (via Docker Desktop):
   ```bash
   docker compose up -d
   ```
3. Install dependencies, generate Prisma client, push schema, and seed:
   ```bash
   npm install
   npm run build --workspace=@campus-crush/shared
   npm run db:generate && npm run db:push && npm run db:seed
   ```
4. Start API (`:4000`) and Web (`:3000`):
   ```bash
   npm run dev:api   # OTPs print to stdout as [EMAIL:CONSOLE]
   npm run dev:web   # http://localhost:3000
   ```

For testing on a phone through a development tunnel, forward port 3000. Set
`DEV_TUNNEL_ORIGIN` in `apps/web/.env.local` to the forwarded origin and append
the same origin to the comma-delimited `WEB_ORIGIN` in `apps/api/.env`.
Restart both development servers after changing these values. The web server
proxies REST and WebSocket requests to the local API on port 4000. With
`EMAIL_PROVIDER=console`, verification codes appear in the API terminal.

## Encrypted chat rollout

- Apply the additive Prisma schema before releasing the API and web client together.
  Configure `REPORT_EVIDENCE_KEY` as a separate 32-byte hex secret on the API.
  Keep a secure backup of that key to retain access to submitted evidence.
- Browsers enroll on sign-in over HTTPS or localhost. Private keys remain in
  the browser's IndexedDB. Each chat needs an enrolled device for each participant.
  A newly enrolled device can receive new messages. Browsers that have lost
  their local keys cannot recover old device-encrypted messages. The browser
  trusts the service to publish the correct initial public keys and to serve
  the official web client. This implementation has no forward-secrecy ratchet.
- The API hides expired messages immediately and removes expired database rows
  on its next cleanup pass. A successful one-time view atomically clears its
  stored ciphertext. Backups follow the database provider's separate retention
  settings. An anonymous chat report can include verified messages voluntarily
  shared with moderators. These copies are encrypted separately and audit-logged
  when opened.
- Run `npm run db:encrypt-chat-history --workspace=@campus-crush/api` to check
  legacy migration coverage. Add `-- --apply` to seal eligible history to both
  participants' enrolled devices while keeping original timestamps and expiry.
  Messages lacking a participant device are left intact until enrollment. For
  historical anonymous moderation holds, configure the evidence key first so
  the job can preserve a restricted evidence copy. Previously stored plaintext
  may still exist in database backups after migration.

## Commands

- `npm test` — Run Vitest unit & integration tests
- `npm run typecheck` — Type-check all workspaces
- `npm run build` — Build shared, API, and Next.js web app
