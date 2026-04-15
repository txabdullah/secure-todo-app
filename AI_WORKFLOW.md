# AI Development Workflow

This document describes how AI tooling was used to build Secure Todo, what the AI was good at, and where I made the call by hand.

## Tools & Models

| Tool          | Model                         | Used for                                                             |
| ------------- | ----------------------------- | -------------------------------------------------------------------- |
| Claude Code   | Claude Opus 4.6 (1M context)  | Primary driver — scaffolding, file generation, type checking        |
| ChatGPT       | GPT-5 (quick cross-checks)    | Sanity-check on CBC vs GCM trade-offs, IV-reuse failure modes        |

> For a real engagement I'd also keep Cursor open for in-editor edits. For this take-home everything was built through the Claude Code CLI so the structure and decisions are easy to audit from a single transcript.

## Prompt Sequence (abridged)

1. **Spec intake.** Pasted the assignment verbatim. Asked the model to propose a folder structure and list the modules it would create *before* writing any code. I rejected one early suggestion (a generic `utils/` bucket) in favour of a dedicated `lib/crypto` so the encryption boundary was obvious in the tree.

2. **Crypto module first.** Prompted: "Write `lib/crypto/index.ts` implementing `encrypt`/`decrypt` with AES-256-CBC and per-record IV; fail loudly if `ENCRYPTION_KEY` is missing or wrong length. No fallbacks." Reviewed the output for three specific risks: key caching, IV reuse, and silent default keys. All three were handled correctly; I tightened the error messages.

3. **Schema + service layer.** Asked for a Drizzle SQLite schema with exactly the four columns in the spec and a service module that is the *only* place the crypto functions are called. Made the AI add `userId` to every `WHERE` clause so tenancy isolation is structural, not vibes-based.

4. **Server actions.** Generated `"use server"` actions that validate with Zod and delegate to services. Manually added `revalidatePath("/dashboard")` calls — the AI's first draft relied on form re-submission to refresh state.

5. **UI.** Asked for a minimal Tailwind UI with `useTransition` for pending states. Kept the components small and dumb; logic stays on the server.

6. **Better Auth integration (second pass).** Originally shipped with a mock `getCurrentUser`. Replaced it with real auth in a focused follow-up: added the `user`/`session`/`account`/`verification` Drizzle tables, the `betterAuth({...})` singleton with the Drizzle adapter + `nextCookies()` plugin, the `[...all]/route.ts` handler, an edge middleware cookie check on `/dashboard/*`, a client-side login form using `authClient.signIn.email`, and a seed script that creates the demo user via `auth.api.signUpEmail` so the password hash is produced by the same code path that login verifies against. Kept the `getCurrentUser`/`requireUser` API stable so only `lib/auth/index.ts` changed for consumers.

7. **Docs.** Drafted README + AI_WORKFLOW. Rewrote the trade-offs table myself — the AI's first version read like marketing copy ("blazing fast, production-ready"). Facts only.

## AI vs Human Split

**AI did well:**
- Scaffolding Next.js + Drizzle + Tailwind config without typos.
- Writing the CBC encrypt/decrypt with correct IV handling on the first try.
- Producing consistent types across the `types/`, service, and component layers.
- Boring but tedious work: SQL migration file, Zod schemas, form handlers.
- Generating the Better Auth Drizzle schema (four tables, exact field names and types) without me having to cross-check against the docs.

**Human judgment was required for:**
- **Architecture.** Choosing to put the encryption call inside `lib/services/tasks.ts` rather than inside server actions. This is the single most important design choice — it makes it impossible to add a new feature that accidentally stores plaintext without also modifying the service layer.
- **Threat-model calls.** Deciding CBC is acceptable for the spec but GCM is the production answer; deciding that a single shared key is fine for a take-home but envelope encryption + KMS is the real shape.
- **What NOT to encrypt.** `is_completed` and `created_at` must be plaintext for queries and ordering. This is obvious to an engineer and something an LLM will happily over-encrypt if asked to "encrypt everything".
- **Rejecting suggestions.** The model proposed a `cryptoUtils.ts` in `lib/utils`, a `useOptimistic` hook with rollback code that duplicated server-action revalidation, and a bcrypt-hashed "user password" field that wasn't in the spec. All deleted before they hit the tree.
- **Key-handling policy.** Failing fast at import time on a missing/invalid `ENCRYPTION_KEY` instead of falling back to `process.env.ENCRYPTION_KEY ?? "default-key"` — a pattern LLMs reach for by default.
- **Defence-in-depth for route protection.** AI's first pass only added middleware, which is a cookie-presence check — no cryptographic verification. I kept `requireUser()` inside the dashboard route so a forged cookie fails a real DB-backed session lookup. Middleware is the fast path, not the authority.
- **Seeding users the right way.** First draft inserted a row into `user` + `account` directly with a hand-rolled hash. Rejected — only Better Auth's own sign-up flow produces a hash that its login flow will verify. Rewrote the seed to call `auth.api.signUpEmail` so login can never silently diverge from seeding.
- **Resolving the Node 18 `globalThis.crypto` issue.** When the seed hit `ReferenceError: crypto is not defined`, the AI's first suggestion was to upgrade Node. Correct long-term, but the user was mid-build — shipped a two-line `webcrypto` polyfill with a dynamic import (because ESM hoisting would otherwise run the import before the polyfill). Called out in a code comment so future readers don't "clean it up".
- **Dependency conflict triage.** Bumping Better Auth forced `better-sqlite3@^12`, `drizzle-orm@^0.45`, and `drizzle-kit@^0.31`. AI proposed `--legacy-peer-deps` as the fix; I rejected that (masks real breakage) and bumped each peer explicitly.

## What I'd Do Differently Next Time

- Write a tiny integration test (encrypt → insert → select → decrypt) up front and have the AI keep it green. Cheap safety net for an area where silent bugs are catastrophic.
- Set up BetterAuth on day one even if the rest is a mock; swapping auth providers late always touches more files than expected.
