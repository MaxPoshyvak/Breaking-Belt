# 🏗️ Universal Full-Stack Monorepo Architecture Guide

> **Next.js (App Router + FSD) · NestJS · Prisma · Zod · Shared Types · Turborepo · Bun**
> A tech-stack-fixed, domain-agnostic "Single Source of Truth" — the boilerplate you copy into **any** new project (B2B, B2C, e-commerce, internal tools) so you never have to relearn your own conventions.
>
> 📌 If you're staring at your editor thinking "where does this go?" or "how did I standardize this last time?" — the answer is in this file. Read it before you improvise.

---

## 📑 Table of Contents

1. [Monorepo Structure](#-1-monorepo-structure)
2. [Frontend Architecture (FSD)](#️-2-frontend-architecture-feature-sliced-design)
3. [Routing Strategy (Protected vs Public)](#-3-routing-strategy-protected-vs-public-zones)
4. [Error Handling & API Response Contract](#️-4-error-handling--api-response-contract-nestjs--exception-filter)
5. [Authentication & Tokens](#-5-authentication--tokens-nextauth--jwt)
6. [React Query Standards](#-6-react-query-standards-tanstack-query)
7. [New Feature Checklist](#-7-new-feature-development-checklist)
8. [Quick FAQ / "Where Does This Go?"](#-8-quick-faq--where-does-this-go)
9. [Architecture Decision Log (ADR)](#-9-architecture-decision-log-adr)

---

## 📐 1. Monorepo Structure

Package manager: **Bun (v1.3+)**. Build orchestration: **Turborepo**.

```text
project-monorepo/
├── apps/
│   ├── backend/                    # NestJS REST API + WebSocket/SSE
│   └── frontend/                   # Next.js 14+ (App Router + FSD)
├── packages/
│   ├── database/                   # Prisma Schema & Client
│   ├── error-reports/              # What is sent to Project Hub when something breaks
│   └── types/                      # Shared DTOs, Zod schemas, API types
├── package.json                    # Root workspace config
└── turbo.json                      # Turborepo pipeline config
```

**Why this shape:**
- `packages/types` is the single source of truth for types shared between backend and frontend. Change a DTO on the backend → the frontend immediately shows type errors instead of failing silently at runtime.
- `packages/database` holds the Prisma schema once; it's imported by NestJS services and any seed/migration scripts — never duplicated.
- Turborepo caches builds and lets you run `bun run dev` for the whole monorepo with one command.

---

## 🏛️ 2. Frontend Architecture (Feature-Sliced Design)

The frontend follows **FSD**. Imports are allowed strictly **bottom-up**:

```
shared → entities → features → widgets → app
```

⚠️ **The one rule that matters most**: a lower layer never imports from a higher layer. `shared` doesn't know `entities` exist. `entities` doesn't know `features` exist. If you're tempted to import upward, that's a signal the logic is in the wrong layer — move it down, or move the caller up.

```text
apps/frontend/src/
├── app/                            # Next.js App Router (routing & server pages ONLY)
│   ├── (auth)/                     # /login, /register
│   ├── onboarding/                 # First-workspace / first-run setup flow
│   └── dashboard/                  # Protected area
│       ├── page.tsx                # Smart hub (redirect logic)
│       └── [workspaceId]/          # Dynamic route for a specific workspace/account
│           ├── layout.tsx          # Dashboard layout (sidebar + header)
│           ├── page.tsx            # Overview
│           ├── products/           # Example domain module #1
│           ├── orders/             # Example domain module #2
│           └── settings/           # Workspace/account settings
│
├── features/                       # User actions / flows (usually mutations)
│   ├── auth/                       # Login/register forms, NextAuth config
│   ├── onboarding/                 # Workspace creation (CreateWorkspaceForm, useCreateWorkspace)
│   └── dashboard/                  # Dashboard-level components (Sidebar, WorkspaceSwitcher)
│
├── entities/                       # Business entities (data models & read hooks)
│   ├── user/
│   │   ├── api/                    # user.service.ts (raw API calls)
│   │   ├── hooks/                  # useGetCurrentUser, useGetUserById
│   │   └── ui/                     # UserAvatar, UserBadge
│   └── product/
│       ├── api/                    # product.service.ts
│       ├── hooks/                  # useGetProducts, useGetProductById
│       └── ui/                     # ProductCard
│
├── widgets/                        # Composed UI blocks combining multiple entities/features
│   └── dashboard-header/           # WorkspaceSwitcher + UserMenu + Notifications, composed
│
└── shared/                         # Universal tools (zero business awareness)
    ├── api/                        # apiClient.ts (fetch wrapper with 401 interceptor)
    ├── ui/                         # Button, Modal, Input, Skeleton primitives
    ├── hooks/                      # useClickOutside, useDebounce
    ├── config/                     # animations.ts, constants.ts
    └── lib/                        # slugify, formatCurrency, generic utils
```

### 🎯 Layer Boundaries — The Decision Table

| Layer | What lives here | The test | Generic example |
|---|---|---|---|
| **`shared/`** | Tools with zero business awareness | Would this work unchanged if you copy-pasted it into a totally unrelated project (a taxi app, a blog CMS)? If yes → `shared` | `Button`, `useDebounce`, `apiClient.ts`, `formatCurrency` |
| **`entities/`** | Business nouns, read-only data | Is this a "noun" from your domain (`User`, `Product`, `Order`, `Post`)? Does it only *read* data? | `entities/product/hooks/useGetProductById.ts` |
| **`features/`** | User actions, usually mutations | Is this a "verb" — something the user *does* (create, update, delete, submit)? | `features/product-creation/CreateProductForm.tsx` |
| **`widgets/`** | Composition of multiple entities/features | Does this block combine several independent pieces into one UI section? | `DashboardHeader` (WorkspaceSwitcher + UserMenu) |
| **`app/`** | Routing, layouts, server page components only | Is this literally what the Next.js router resolves directly (`page.tsx`, `layout.tsx`)? | `app/dashboard/[workspaceId]/products/page.tsx` |

**The fast heuristic when you're unsure:**
- **Reads** and displays data → `entities`.
- **Changes** data (a form, a "Create/Delete" button, a checkout flow) → `features`.
- Still unsure? Default to `features` — it's the safer default, and you can always extract a shared read-hook into `entities` later.

---

## 🌐 3. Routing Strategy (Protected vs Public Zones)

To avoid conflicting layouts and middleware, routing is strictly split into two independent zones. Names below are examples — swap `dashboard` for `admin`, `app`, `portal`, whatever fits your product; the *separation* is what matters.

### 🔒 Protected Zone (Requires Authentication)

| Route | Purpose |
|---|---|
| `/dashboard` | **Smart hub** — redirect logic (see below) |
| `/dashboard/[workspaceId]` | Main overview for a specific workspace/account |
| `/dashboard/[workspaceId]/products` | Example CRUD module |
| `/dashboard/[workspaceId]/orders` | Example CRUD module |
| `/dashboard/[workspaceId]/settings` | Workspace/account settings |

**Smart Hub redirect logic at `/dashboard`:**

```text
0 workspaces owned by the user   →  redirect to /onboarding
1 workspace                      →  redirect to /dashboard/[workspaceId]
2+ workspaces                    →  show workspace-selection grid
```

*(If your product has no multi-tenancy concept at all, replace "workspace" with whatever the user's primary owned resource is — or drop the smart hub entirely and route straight to `/dashboard`.)*

### 🌍 Public Zone (No Authentication Required)

| Route | Purpose |
|---|---|
| `/` | Public landing / marketing page |
| `/[slug]` | Public-facing profile/page for a shareable resource |
| `/[slug]/…` | Any further public sub-pages (product listing, public order status, etc.) |

### ⚔️ Why the split matters

- The protected zone has its own `middleware`/layout that checks the session — an unauthenticated visitor never renders anything under `/dashboard`, even by accident.
- The public zone stays deliberately lightweight — no auth providers, no protected-only context — so public pages load fast for anonymous visitors (this matters a lot for anything mobile-first or SEO-relevant).
- Never mix components between the two zones: protected routes contain admin logic and mutations; public routes are read-only display. If a public page needs to show data, reuse a read-only hook from `entities/`, never a component from `features/` built for the protected zone.

---

## 🛡️ 4. Error Handling & API Response Contract (NestJS + Exception Filter)

### 1. The Unified Response Contract

Every API endpoint returns one of these two shapes:

```typescript
// Success response (HTTP 200/201)
type SuccessResponse<T> = {
  success: true;
  data: T;
};

// Error response (HTTP 4xx/5xx)
type ErrorResponse = {
  success: false;
  error: string;
  statusCode: number;
};
```

### 2. Backend Standard (NestJS)

❌ **Forbidden anti-pattern**: manually returning `{ success: false }` with HTTP status `200 OK`.

✅ **Correct**: services always throw native NestJS HTTP exceptions; a global filter converts them into the contract above.

```typescript
// Example in ProductsService:
if (existingProducts.length >= plan.maxProducts) {
  throw new ForbiddenException('Product limit reached for your plan.');
}

if (!product) {
  throw new NotFoundException('Product not found or access denied.');
}

if (productWithSameSlug) {
  throw new ConflictException('A product with this slug already exists.');
}
```

**Exception lookup table:**

| Situation | NestJS Exception | HTTP code |
|---|---|---|
| No permission / plan limit exceeded | `ForbiddenException` | 403 |
| Resource not found / access denied (avoid leaking existence) | `NotFoundException` | 404 |
| Uniqueness conflict (slug, email, SKU already taken) | `ConflictException` | 409 |
| Invalid input beyond automatic DTO validation | `BadRequestException` | 400 |
| Invalid/expired token | `UnauthorizedException` | 401 |

All exceptions are automatically caught by a global `HttpExceptionFilter` in `main.ts`, which formats them into `ErrorResponse`.

### 3. Frontend Standard (`apiClient`)

`apiClient` checks `response.ok`. If the status isn't 2xx, it parses `errorData.error` and throws a JavaScript `Error`, which React Query (`onError`) or React Hook Form (`setError`) picks up automatically.

```typescript
// shared/api/apiClient.ts (simplified)
export async function apiClient<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, options);
  if (!res.ok) {
    const errorData = await res.json().catch(() => null);
    throw new Error(errorData?.error ?? 'An unknown error occurred');
  }
  const json = (await res.json()) as SuccessResponse<T>;
  return json.data;
}
```

> 📌 **Fast debug check:** if the frontend "isn't seeing" an error, check whether the backend actually threw an `HttpException` instead of manually returning `200 OK` with `success: false` — that's the anti-pattern this contract forbids.

---

## 🔐 5. Authentication & Tokens (NextAuth + JWT)

### Flow overview

```text
1. Login:
   Client → credentials → NestJS /auth/login
   Backend → returns accessToken (short-lived) + refreshToken (long-lived)

2. NextAuth callbacks:
   jwt()     → stores accessToken + refreshToken in an encrypted server-side cookie
   session() → exposes ONLY accessToken to the client (session.accessToken)

3. Every request:
   apiClient → getSession() → reads session.accessToken
             → adds header Authorization: Bearer <token>

4. Refresh flow:
   Access token expires → NextAuth's jwt() callback silently calls
   NestJS /auth/refresh → issues a new access token, no user interaction needed
```

### 🔒 The one security rule that matters

`refreshToken` **never** reaches the client-side session (`useSession()` on the client cannot see it) — it lives only inside NextAuth's encrypted, HttpOnly server-side cookie. This protects the long-lived token from theft via XSS.

**Token storage table:**

| Token | Lifetime | Stored where | Visible to |
|---|---|---|---|
| `accessToken` | Short (e.g. 15 min) | `session.accessToken` (client) + server cookie | Client and server |
| `refreshToken` | Long (e.g. 30 days) | Only inside NextAuth's encrypted HttpOnly cookie | Server only |

> 📌 **Fast debug check for a mystery 401:** confirm `apiClient` is reading a fresh `accessToken` via `getSession()`, not a stale session object captured in an earlier render.

---

## 🔄 6. React Query Standards (TanStack Query)

`queryKey`s are built with hierarchical **Query Key Factories** — never ad-hoc arrays.

### Example factory

```typescript
// entities/product/api/product.keys.ts
export const productKeys = {
  all: ['products'] as const,
  lists: () => [...productKeys.all, 'list'] as const,
  list: (filters: string) => [...productKeys.lists(), filters] as const,
  details: () => [...productKeys.all, 'detail'] as const,
  detail: (id: string) => [...productKeys.details(), id] as const,
};
```

| Query type | Key | Example hook |
|---|---|---|
| List | `['products', 'list']` | `useGetProducts()` |
| Detail | `['products', 'detail', id]` | `useGetProductById(id)` |

### Invalidation after a mutation

On a successful mutation (e.g. creating a product), invalidate the shared root — this automatically refreshes both lists and details:

```typescript
// features/product-creation/hooks/useCreateProduct.ts
const queryClient = useQueryClient();

const { mutate } = useMutation({
  mutationFn: createProduct,
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: productKeys.all });
  },
});
```

> 📌 **Rule:** mutations live in `features/*/hooks/`, reads (queries) live in `entities/*/hooks/`. Never mix the two in a single hook.

---

## 📋 7. New Feature Development Checklist

Example: adding a new feature — **"Product Categories"**. Substitute your own domain noun.

1. **[Backend] Prisma** — update `schema.prisma`, run `bun run db:migrate`.
2. **[Shared] Types** — add the DTO to `packages/types/src/index.ts`.
3. **[Backend] NestJS**:
   - Create `dto/`, `product-category.service.ts`, `product-category.controller.ts`, `product-category.module.ts`.
   - Throw exceptions (`NotFoundException`, `ConflictException`, etc.) per the table in Section 4.
4. **[Frontend] Entity**:
   - `src/entities/product-category/api/product-category.service.ts` (raw API calls).
   - `src/entities/product-category/hooks/useGetProductCategories.ts` (React Query reads).
   - `src/entities/product-category/api/product-category.keys.ts` (Query Key Factory).
5. **[Frontend] Feature**:
   - `src/features/product-category-management/` — create/edit forms, mutations (`useCreateProductCategory`, `useUpdateProductCategory`).
6. **[Frontend] App Page**:
   - Wire the components into `app/dashboard/[workspaceId]/products/categories/page.tsx`.
7. **Contract check**:
   - Does the backend throw exceptions instead of returning `200` with `success: false`? ✅
   - Do the frontend hooks use the correct `queryKeys` and invalidate the root after a mutation? ✅

---

## ❓ 8. Quick FAQ / "Where Does This Go?"

**Q: A new component shows a list of products. `entities` or `widgets`?**
A: If it's a pure data render (a card, a list) → `entities/product/ui/`. If it combines several unrelated pieces (product list + filters + stats panel) → `widgets/`.

**Q: An "edit order" form — `entities` or `features`?**
A: A form is a user action (mutation) → always `features/`. `entities` is read-only, always.

**Q: The backend returned 200 but the frontend shows an error. What do I check?**
A: Check whether the service manually returned `{ success: false }` instead of `throw new XException(...)`. That breaks the Section 4 contract.

**Q: Where should `refreshToken` live on the client?**
A: Nowhere. It should never reach `session` on the client at all — only NextAuth's server-side cookie.

**Q: How do I invalidate the cache after deleting a product?**
A: `queryClient.invalidateQueries({ queryKey: productKeys.all })` — invalidating the root refreshes both lists and details.

**Q: Does the public page (`/[slug]`) use the same hooks as the protected admin page (`/dashboard/[workspaceId]/…`)?**
A: Read hooks (`entities`) can be reused if the endpoint is public. Mutations (`features`) never — the public zone must not have access to protected-zone features.

**Q: Where do I put a currency-formatting utility?**
A: If it's domain-agnostic (just formats a number) → `shared/lib/`. If it's specific to your domain logic (e.g. formatting price with workspace-specific discount rules) → closer to `entities`.

**Q: I have a component that's almost generic but needs one business-specific prop. Where does it go?**
A: If the *component* has zero business logic and just accepts data via props, it can stay in `shared/ui/` — the caller (an `entities` or `features` component) supplies the business-specific data. The moment the component itself imports a business type or calls a business API, it no longer belongs in `shared`.

---

## 🗂️ 9. Architecture Decision Log (ADR)

A running log of what changed and why — so future-you never has to ask "wait, why did we decide this?" Copy this table into every new project and append to it as decisions are made.

| Date/Version | Decision | Reason |
|---|---|---|
| v1.0 | Native NestJS HTTP exceptions instead of `{ success: false, status: 200 }` | Preserves correct HTTP semantics; simplifies frontend error handling and monitoring/alerting |
| v1.0 | Strict FSD (`shared` → `entities` → `features` → `widgets` → `app`) | Prevents spaghetti imports and ad-hoc component placement as the codebase grows |
| v1.0 | Protected vs public routing split with separate layouts/middleware | Guests can never accidentally reach protected routes; public pages stay lightweight and fast |
| v1.0 | `refreshToken` lives only in a server-side cookie, never in client session | Protects the long-lived token from theft via XSS |
| 2026-12-05 | Project Hub: sign-in via NextAuth GitHub provider → `POST /auth/github` instead of credentials `POST /auth/login` | Single developer user, no passwords to store; the rest of §5 (tokens, refresh, cookie) is unchanged |
| 2026-12-05 | Project Hub: stateless JWT refresh tokens (rotated on refresh, `type` claim distinguishes access/refresh), no DB table | Enough for a single-user app; add a token table later if revocation is needed |
| 2026-12-06 | Project Hub: the worker (not the backend) owns BullMQ uptime schedulers and reconciles them from Postgres every 60 s | The DB stays the single source of truth; the free Render backend needs no Redis; sync is idempotent and self-healing |
| v1.0 | Query Key Factories instead of ad-hoc key arrays | Predictable, centralized cache invalidation |
| 2026-12-22 | `apps/worker` and `packages/engine` added to the monorepo | 24/7 ingest must not live in the API; game rules must be identical in the browser and on the server |
| 2026-12-22 | Sign-in through Google, GitHub or Telegram plus a guest Credentials provider; `POST /auth/oauth` and `POST /auth/guest` instead of `POST /auth/login` | Play without sign-up, no passwords. The rest of §5 is unchanged |
| 2026-12-22 | No workspaces and no `/dashboard`. `/` is the game (public, guest allowed), `/settings` is open to guests with language, sound and music only | One factory per user; the game must open instantly |
| 2026-12-22 | Factories are settled on read from stored belt minutes, no per-factory jobs | Cost depends on active players, not on all factories |
| 2026-12-22 | The Wikipedia stream is a long-lived connection in the worker, not a BullMQ job | It is an endless stream; polling, cleanup and notifications stay in BullMQ |
| 2026-12-22 | `ErrorResponse` gets an extra `code` field | The UI is bilingual, so the frontend translates errors by code |
| 2026-12-22 | `next-intl`, English at `/`, Ukrainian at `/uk` | Two full languages and shareable links in both |
| 2026-12-22 | Frontend on Vercel; backend, worker, Redis and PostgreSQL on one Oracle Cloud machine | Free, the worker never sleeps, and free remote databases run out of projects (Supabase) or hours (Neon) |
| 2026-12-22 | PixiJS for the scenes, React for UI around them | Dozens of moving sprites at 60 fps without React re-renders |
| 2026-12-22 | `bun test` is the test runner everywhere | Already in the stack, runs TypeScript and Nest decorators without any setup |
| 2026-12-22 | The worker runs its TypeScript directly with Bun, without a build step | One long-lived process, nothing to bundle |
| 2026-12-22 | The language is switched in the browser: texts are swapped, the address and cookie follow, no navigation | A normal link to `/uk` would build the page again and reset the scene |
| 2026-12-22 | The worker fills the belt 30 seconds ahead | The picture and the server's count are the same thing, without a delay on the client and without a race between saving and settling |
| 2026-12-22 | `next-auth` 5 beta | Version 4 does not support the App Router helpers that the token flow in §5 needs |
| 2026-12-22 | Session helpers (`hasSession`, `startGuestSession`) live in `shared/api`, only the NextAuth config is in `features/sign-in` | `apiClient` and `entities/factory` need them, and imports go only downward |
| 2026-12-22 | Request limits are counted in the memory of the API | There is one API process. With a second one they move to Redis |
| 2026-12-22 | Each belt slot is saved when it happens, in one SQL statement, before it is published | Players never see a box the server does not know, and a crash loses at most one slot |
| 2026-12-22 | Connecting one more provider uses the upgrade token and `POST /auth/oauth`, there is no `POST /me/identities` | One path for guests and accounts, so the checks of a provider token live in one place |
| 2026-12-22 | The access guard compares `tokenVersion` with the database on every request | "Sign out everywhere" and deletion work at once, not after the access token expires |
| 2026-12-22 | `BeltHistory` and the mapping of factory rows live in `packages/database` | The evening list of the worker settles a factory in memory exactly like the API does |
| 2026-12-22 | Telegram messages have their own BullMQ queue | A slow Telegram must not hold up prices, feeds and cleanup |
| 2026-12-22 | The leading worker asks Telegram for `/start` messages with one long request, not a webhook and not a job | No public address or extra secret is needed. Only in production: Telegram gives each message to one reader |
| 2026-12-24 | `packages/error-reports` holds the settings of `hubsnag` for all three apps; each app starts it itself | What must never leave the app (secrets, query values, private addresses) is cut in one place |

> ✍️ Add a new row every time you make an architectural decision that deviates from the current standard — this table, kept honest, is what makes the file an actual "Single Source of Truth" instead of a snapshot of good intentions.

---

*Keep this file at the root of every new project as `ARCHITECTURE.md`. When starting a new project, copy it as-is — the tech stack and patterns don't change; only the domain nouns in your own code do.*
