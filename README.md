# Secure Todo

A minimal, production-minded task manager where every task title is **encrypted at rest** with AES-256-CBC. Built as a take-home to demonstrate clean architecture, secure defaults, and an effective AI-assisted workflow.

---

## Project Overview

- Per-user tasks, stored in SQLite via Drizzle ORM.
- Titles are encrypted in the Node process before they ever touch disk; the database never sees plaintext.
- Every read and write is scoped to the authenticated user — the encryption boundary is paired with a tenancy boundary.
- UI is Next.js App Router + Server Actions + Tailwind. No client-side secrets.

## Tech Stack

| Layer          | Choice                                            |
| -------------- | ------------------------------------------------- |
| Framework      | Next.js 15 (App Router, Server Actions)           |
| Language       | TypeScript (strict, `noUnusedLocals`, no `any`)   |
| Database       | SQLite via `better-sqlite3`                       |
| ORM            | Drizzle ORM + Drizzle Kit                         |
| Auth           | Better Auth (email + password, Drizzle adapter)   |
| Encryption     | Node `crypto` — AES-256-CBC, per-record random IV |
| Validation     | Zod                                               |
| Styling        | Tailwind                                          |

## Setup Instructions

```bash
# 1. Install
npm install

# 2. Configure
cp .env.example .env
# generate a real key:
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
# paste into ENCRYPTION_KEY

# 3. Create the DB (runs the SQL migration)
npm run db:migrate

# 4. Seed a demo user (demo@example.com / demo12345)
npm run db:seed

# 5. Run
npm run dev
# open http://localhost:3000
```

Middleware redirects unauthenticated visitors to `/auth/login`. Sign in with the seeded credentials to reach the dashboard.

## Architecture Decisions

```
/app                       Next.js routes
  /api/auth/[...all]       Better Auth request handler
  /api/tasks               JSON read endpoint (for non-RSC clients)
  /auth/login              Email+password login form
  /dashboard               Task UI (protected by middleware)
/components                Presentational + small interactive components
/lib
  /auth
    config.ts              Better Auth server instance (singleton)
    client.ts              Better Auth React client for the browser
    index.ts               getCurrentUser / requireUser — app-facing API
  /crypto                  encrypt / decrypt — the only place the key is read
  /db                      Drizzle client, schema, migrator, seed script
  /services                Domain services — the ONLY module that encrypts
/server/actions            "use server" entry points; validate then delegate
/types                     Cross-cutting type definitions
/drizzle                   SQL migrations
/middleware.ts             Session-cookie guard for /dashboard/*
```

Key rules enforced by the folder layout:

1. **Encryption lives in one module.** Routes, components, and actions call the service layer, never the crypto module directly. Misuse (e.g. storing plaintext) becomes a reviewable one-line diff.
2. **Server actions are thin.** They authenticate, validate with Zod, and delegate. Business logic is in `lib/services`.
3. **Tenancy is enforced at the query layer.** Every service function takes `userId` and every `WHERE` clause includes it — not relying on callers to remember.
4. **No secrets on the client.** The encryption key is read once at server start; it cannot leak into a React bundle because it lives in `lib/crypto` which is imported only from server code.
5. **Auth has a stable internal API.** The rest of the app only calls `getCurrentUser()` / `requireUser()` from `lib/auth`. Better Auth is an implementation detail — swapping providers is a one-file change.
6. **Defence in depth for `/dashboard`.** `middleware.ts` rejects requests without a session cookie at the edge; the dashboard server component *also* calls `requireUser()`, which performs a real DB-backed session check. A forged cookie fails the second gate.

## Authentication Approach

- **Provider:** Better Auth with its Drizzle adapter, so sessions/users/accounts live in the same SQLite file as tasks — one transactional boundary, one backup, one migration story.
- **Method:** Email + password. Passwords are hashed by Better Auth (scrypt) and stored in the `account` table. We never see or store plaintext passwords.
- **Session:** 7-day session, stored server-side in the `session` table, referenced from the browser via a signed cookie. The `nextCookies()` plugin handles `Set-Cookie` propagation through server actions.
- **Enforcement:** Middleware rejects unauthenticated traffic to `/dashboard/*` before it reaches any React code. Inside the route, `requireUser()` performs a full session lookup and redirects on miss.
- **Seeding:** `npm run db:seed` creates one demo user through Better Auth's public API so the password hash matches the login flow exactly — no hand-rolled INSERTs that would silently break login.

## Encryption Approach

- **Algorithm:** AES-256-CBC.
- **Key:** 32 bytes, loaded once at module import from `ENCRYPTION_KEY` (hex). Start-up fails loudly if absent or wrong length — no silent fallback to a default key.
- **IV:** 16 fresh random bytes on every `encrypt()` call. Reusing an IV under CBC leaks plaintext equality, so we never cache or derive one.
- **Storage format:** `ivHex:ciphertextHex` in a single TEXT column. The IV is not a secret; keeping it beside the ciphertext is standard practice and makes the row self-describing.
- **Scope:** only the task title is encrypted. `id`, `user_id`, `is_completed`, and `created_at` are queryable metadata and must remain plaintext for indexing and filters.

See `lib/crypto/index.ts`.

## Trade-offs

| Decision                    | Why it's fine here                                                    | What I'd change in production                                                                    |
| --------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| **SQLite**                  | Zero-setup, embedded, perfect for a demo.                             | Postgres with pgcrypto or app-level envelope encryption; move key to KMS/Vault.                  |
| **AES-256-CBC, not GCM**    | Spec asked for CBC; simple, well-understood.                          | Switch to **AES-256-GCM** for authenticated encryption — detects tampering with no extra table. |
| **Email+password only**     | Covers the spec; no external OAuth configuration needed to run locally. | Add OAuth providers (Google, GitHub), email verification, and rate-limit the login endpoint.    |
| **Single encryption key**   | Simplest correct thing; meets the brief.                              | Envelope encryption — a per-user DEK wrapped by a KMS-managed KEK; enables rotation and revocation. |
| **Titles only encrypted**   | `is_completed`, timestamps need to be indexable.                      | Same — but I'd also encrypt optional "notes"/body fields if added.                               |
| **Encrypt, not hash**       | Hashing is one-way; we need to show the user their task again.        | Unchanged — hashing would be a category error here.                                              |

## AI Development Workflow

See [`AI_WORKFLOW.md`](./AI_WORKFLOW.md) for the full prompt sequence, division of labor, and where human judgment overrode AI suggestions.

## Time Taken

~2 hours of focused build time: ~90 minutes for the initial scaffolding + encryption + UI, ~30 minutes to swap the mock for Better Auth (schema additions, middleware, login form, seed script, and the Node 18 `globalThis.crypto` polyfill for the seed runner).
