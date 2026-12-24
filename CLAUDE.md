# Breaking Belt

A pixel-art factory game in the browser where the boxes on the belt are real internet events (Wikipedia edits, AI news).

**Read before any work:**

- `docs/spec.md` — game rules, economy, data model, API, milestones
- `docs/design.pdf` — how the screens and machines should look (local file, not in the repo)
- `docs/style.md` — sizes, colors and drawing rules taken from the PDF
- `ARCHITECTURE.md` — folder structure, FSD layers, API contract, auth, React Query, new-feature checklist

If this file, the spec and ARCHITECTURE.md disagree — stop and ask me. Don't pick one silently. Known deviations from ARCHITECTURE.md are listed in `docs/spec.md` §14.

# Stack & Monorepo

- Turborepo + Bun (`bun@1.5.0`). Use `bun` for everything, never npm/yarn/pnpm.
- `apps/frontend` — Next.js (App Router), React, Tailwind CSS, React Hook Form, TanStack Query, PixiJS, next-intl
- `apps/backend` — NestJS REST API + SSE, Prisma, PostgreSQL
- `apps/worker` — event ingest, belt builder, BullMQ jobs, Telegram notifications. Redis.
- `packages/database` — Prisma schema & client
- `packages/types` (`@my-app/types`) — ALL shared Zod schemas and types
- `packages/engine` (`@my-app/engine`) — pure game rules and balance numbers
- `packages/error-reports` (`@my-app/error-reports`) — settings of `hubsnag`: what is sent to Project Hub when something breaks

Code, variable names, comments, commits and issues in English. The UI is in English **and** Ukrainian.

# Commands

- `bun run dev` — whole monorepo
- `bun run lint` / `bun run typecheck` / `bun run test`
- `bun run db:migrate` — after any `schema.prisma` change

Before saying a task is done: lint, typecheck and tests must pass.

# Critical Rules

## Game engine

- All game rules live in `packages/engine`: settling, arms, filters, packing, prices, upgrade costs. Frontend and backend both import them. Never re-implement a rule in an app.
- The engine is pure: no I/O, no database, no `Date.now()`, no `Math.random()`. Time and data come in as arguments.
- All balance numbers live in `packages/engine/src/balance.ts`. No prices, rates, limits or multipliers anywhere else.
- Don't change balance numbers or add mechanics on your own. Propose it and wait for my OK.
- The server is the only authority on money, stock and upgrades. Never trust amounts or prices sent by the client.
- Money is integer cents. Never floats.

## Types & validation — Zod everywhere

- All Zod schemas and types live in `packages/types`, imported from `@my-app/types` only (never subpaths).
- No `class-validator` / `class-transformer`. No schemas defined inside apps. Backend `dto/` folders contain only `createZodDto(schema)` wrappers from `nestjs-zod`.
- Frontend forms: `zodResolver(schema)`.
- External data (Wikipedia, RSS, provider tokens) is parsed with Zod before use. A bad event is skipped and counted, it never crashes the worker.
- Env variables of each app are validated with a Zod schema at startup.

## Frontend — FSD

- Layers, imports only downward: `app → widgets → features → entities → shared` (see ARCHITECTURE.md §2).
- Slices on the same layer never import each other.
- Reads (queries) → `entities/*/hooks`. Mutations → `features/*/hooks`. Query keys via key factories.
- Shared requests go through `shared/api/apiClient`.
- Where things go: `entities/factory`, `entities/belt-event`, `entities/user`; `features/sell-boxes`, `features/buy-upgrade`, `features/set-filter`, `features/place-machine`, `features/sign-in`; `widgets/factory-scene`, `widgets/warehouse-scene`, `widgets/hud`; generic Pixi helpers in `shared/lib/pixi`.
- `next/link` for internal links, `next/image` for images.
- Tailwind: use the native spacing scale (`p-6`, `w-35`), arbitrary `[...]` values only when nothing fits.

## Languages & fonts

- Details in `docs/spec.md` §4. Messages live in `apps/frontend/messages/en.json` and `uk.json`; Telegram texts in `apps/worker/messages/`.
- No hardcoded user-facing text anywhere, including Pixi labels, `aria-label`, page metadata, errors and Telegram messages.
- Every new key is added to both languages in the same PR. A test fails if the key sets differ.
- Ukrainian must sound natural, not like a word-for-word translation. If you are unsure about a phrase, show it to me.
- Plurals through ICU (`one` / `few` / `many` for Ukrainian). Never build sentences by joining strings. Numbers, dates and money through `Intl`.
- Backend errors carry a `code`; the frontend translates it. Don't show the raw `error` text to users.
- Event titles are never translated.
- Fonts: Galmuri9 (scene labels, digits and `$` drawn thick), Press Start 2P (logo, large headings, no all-caps Ukrainian), Onest (HUD, buttons, longer text). Don't add or swap fonts without asking. A new font must have the full Ukrainian alphabet, including Ґ Є І Ї Й.

## PixiJS scenes

- Pixi draws the factory and the warehouse. React draws the HUD, dialogs and settings.
- Never put per-frame data in React state. Animate in the Pixi ticker; React only passes in factory state and callbacks.
- Load Pixi only in the browser (dynamic import, no SSR). Destroy the app, textures and listeners on unmount.
- Reuse sprites from a pool. Don't create and destroy them for every box.
- A tab in the background stops animating and resyncs with the server when it returns.
- Scenes contain no game logic. The warehouse look will change later, so it must be replaceable without touching anything else.
- Everything clickable in a scene also works from the keyboard or from an HTML control.

## Visual style

- Fine pixel art in the style of `docs/design.pdf`: steel, brick, orange, green grass and wood. Base resolution 640×360, integer scaling, nearest-neighbour filtering.
- All sprites share one palette, one light direction (top left) and one outline color. Don't mix in sprites from different packs.
- UI panels look like part of the factory. No glassmorphism, purple gradients, glow blobs, emoji icons or generic SaaS cards.
- Pixel fonts only for short labels and headings. Longer text uses Onest.
- Keep the screen calm: no extra panels, badges or hints that are not in the spec.
- If a sprite is missing, use a plain placeholder and tell me. Don't invent a new style.

## Backend

- Services throw NestJS HTTP exceptions; the global filter formats them. Never return `{ success: false }` with 200.
- Every factory mutation follows `docs/spec.md` §12: idempotency key, transaction with a locked factory row, `settle`, checks, change, full state back.
- No per-factory timers or jobs. Factories are settled only when read or changed.
- Never `setInterval` in the API.

## Worker

- The Wikipedia stream is one long-lived connection with reconnect via `Last-Event-ID`, backoff and a descriptive `User-Agent`. It is not a BullMQ job.
- Feed polling, price recompute, notifications, digest and cleanup are BullMQ jobs. They must be idempotent and safe to retry.
- Only one worker builds the belt (Redis lock).
- Never store or log Wikipedia editor names or edit comments.

## Auth

- NextAuth with Google, GitHub and Telegram (OIDC), plus a guest Credentials provider. Details in `docs/spec.md` §11.
- NextAuth sends the provider token to `POST /auth/oauth`; the backend verifies it with the provider and returns its own accessToken + refreshToken.
- From there the flow is exactly ARCHITECTURE.md §5: refreshToken only in the server-side cookie, never in the client session.
- Always check that a token was issued for **our** app (`aud`, or GitHub's token check).
- Never merge accounts by email.

## Security

- Never log, return in errors, or put in URLs: tokens, provider secrets, the bot token.
- Event titles are untrusted text. Render as plain text, escape them in Telegram messages, link only to known source domains.
- Rate-limit guest creation, auth and factory mutations.

## Tests

- Required for `packages/engine`: arm rates, line order, full warehouse, packer buffer, rare boxes and the safe, every price multiplier.
- Required property test: settling A→C equals settling A→B then B→C.
- Required for the backend: two parallel sales of the same stock, a repeated idempotency key, guest → account upgrade, identity already taken.
- Required for the worker: classification rules on saved sample events, reconnect.
- Every bug fix gets a test. Don't test framework glue or Pixi drawing.
- Tests never call real external services.

# Workflow: GitHub Issues + Projects

- All work is tracked in GitHub Issues. No task without an issue.
- Milestones = stages from the spec (M0 Fun check, M1 World, M2 Factory, M3 Away, M4 Accounts & Telegram, M5 Launch, M6 Later). Every issue belongs to one milestone.
- Labels: `feature`, `bug`, `chore`, `docs`, `infra`, `art`, `balance`.
- Board: GitHub Project "Breaking Belt", columns Todo → In progress → Done. Every new issue is added to it.
- Issues are feature-sized (one PR each). Body: short goal + acceptance criteria checklist.
- Use the `gh` CLI for all GitHub actions.
- Don't start a milestone before the previous one is done and I said OK. M0 is throwaway code: don't carry it over.

Working on an issue:

1. Move it to "In progress".
2. Branch `<type>/<issue-number>-<short-name>`, e.g. `feat/12-belt-stream`.
3. Implement, run lint + typecheck + tests.
4. Conventional Commits (`feat:`, `fix:`, `chore:` ...).
5. PR description includes `Closes #<issue-number>`.

# Behavior

- Read the existing code and structure before creating new files. Don't invent imports — check the path exists.
- Never silently delete existing logic, fields or files.
- Never commit, push, open or merge a PR without my explicit OK. Show a summary of changes first.
- Extra work found outside the current issue → propose a new issue, don't do it.
- An architectural decision that deviates from ARCHITECTURE.md → add a row to its ADR table in the same PR. A decision that changes the game → update `docs/spec.md` in the same PR.
- After visual changes, run the app and look at the result in both languages before calling it done.
