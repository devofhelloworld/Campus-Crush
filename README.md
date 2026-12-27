# Campus Crush (Milestone M1)

Privacy-first social platform for verified college students (18+). Built from [`docs/SRS.md`](docs/SRS.md) as a TypeScript monorepo.

> **Disclaimer:** Independent portfolio project. Not officially affiliated with or endorsed by any educational institute. Draft legal pages must be reviewed before public launch.

## Structure

- `apps/api` — Express + TypeScript + Prisma + PostgreSQL (+ `ws` scaffolded for M3/M4)
- `apps/web` — Next.js App Router + Tailwind CSS (responsive down to 360px)
- `packages/shared` — Shared types, enums, and constants
- `docs/SRS.md` — Software Requirements Specification v1.0

## What M1 Includes

- **Auth & Accounts (`AUTH-1`–`AUTH-7`)**: Approved campus domain check, 6-digit hashed OTP (10 min expiry, 5-attempt lockout, rate limited), non-editable campus assignment, 18+ age check, consent capture before account creation, passwordless email OTP login/reset, and full account deletion.
- **Profiles (`PRO-1`–`PRO-3`)**: Name required; all other fields optional and hidden by default; server-enforced visibility and search opt-out.
- **Safety (`SAF-1`, `SAF-2`, `SAF-5`, `SAF-6`)**: Bidirectional blocking, profile reporting with urgent SLA tagging, and published draft Terms, Privacy Notice, and Grievance Contact.
- **Admin (`SAF-3`, `SAF-4`)**: Report queue (urgent first), user warn/suspend/reactivate (revoking sessions immediately), campus domain approval, and immutable audit log.

## Quick Start

1. Copy environment variables:
   ```bash
   cp .env.example .env
   cp .env.example apps/api/.env
   ```
2. Start PostgreSQL:
   ```bash
   docker compose up -d
   ```
3. Install dependencies and build shared types:
   ```bash
   npm install
   npm run build --workspace=@campus-crush/shared
   ```
4. Push schema and seed NIT Patna (`nitp.ac.in`) + initial admin (`admin@nitp.ac.in`):
   ```bash
   npm run db:generate
   npm run db:push
   npm run db:seed
   ```
5. Run API (`:4000`) and Web (`:3000`):
   ```bash
   npm run dev:api
   npm run dev:web
   ```
   In development, OTP codes print in the API terminal (`[EMAIL:CONSOLE]`).

## Commands

- `npm test` — Run Vitest unit & integration tests
- `npm run typecheck` — Type-check all workspaces
- `npm run build` — Build shared, API, and Next.js web app
