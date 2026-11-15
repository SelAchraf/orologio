# OROLOGIO — Development Progress

## Current status

- Project stage: Requirements confirmed; setup in progress.
- Implementation status: Backend catalog API complete; public storefront (localized layout, home, catalog, product detail, info pages) implemented. Cart/checkout not started.
- Current phase: Phase 3 implemented (browser verification pending); Phase 4 — Cart, checkout, and WhatsApp is next.
- Last updated: 2026-11-15.

## Confirmed

- Store name: OROLOGIO.
- Business: Premium watch store.
- Market: Algeria only.
- Currency: DZD.
- Database: PostgreSQL.
- Frontend: React + Vite.
- Backend: Node.js + Express.
- Styling: Tailwind CSS.
- Animation: Framer Motion.
- Sales channels: Website checkout and WhatsApp ordering.
- Website payment: Cash on Delivery (COD) only.
- No online payment gateway.
- Languages planned: Arabic and French.
- Visual direction: Luxury Typography adapted to OROLOGIO brand identity.
- Toolchain: Node.js 20.20.x, pnpm 12, TypeScript in client and server, pnpm workspace (D-014).
- ORM: Prisma 7 with the pg driver adapter (D-004 now implemented).
- Admin auth: PostgreSQL-backed sessions, HTTP-only strict cookie, Argon2id, Origin CSRF check, login rate limit (D-013).
- Images: Cloudinary via server-side validated upload (D-012); credentials still to be supplied by the owner.

- Checkout: guest only at launch, accounts possible later (D-015).
- Products: variants with own SKU, price, and stock; many-to-many categories; brand and gender attributes (D-016, D-017).
- Stock: decrement on confirmation, restore once on cancellation (D-018).
- Delivery: per-wilaya fees with HOME and STOP_DESK types, amounts entered by admin (D-019).
- WhatsApp orders are recorded by staff in the admin dashboard (D-020).
- WhatsApp number, contact details, and policy texts are entered via admin settings before launch (D-021).

## Proposed, not yet confirmed

- Cart-level WhatsApp ordering.

## Outstanding inputs (owner supplies before launch, not blocking development)

0. Cloudinary account credentials (needed before product images can be uploaded).
   0b. OROLOGIO logo file (SVG/PNG) — a text wordmark is used until supplied.
   0c. Review of homepage copy and all FR/AR interface strings.
1. Real category list and product data (names, brands, variants, prices, images).
2. Delivery fee amounts per wilaya for home and stop-desk delivery.
3. Official WhatsApp number and public contact details.
4. Approved shipping, returns, privacy, and terms texts in Arabic and French.
5. Hosting provider.
6. Whether cart-level WhatsApp ordering is wanted.

## Work log

### 2026-11-15 — Initial planning

- Established business scope and sales channels.
- Selected PostgreSQL.
- Confirmed COD as the only payment method.
- Selected Luxury Typography as the design direction.
- Created initial documentation and AI coding-agent guidance.

### 2026-11-15 — Repository bootstrap

- Pinned toolchain: Node.js 20.20.x via `.nvmrc`, pnpm 12.18.0 via `packageManager`, exact dependency versions via `.npmrc` (D-014).
- Added pnpm workspace root (`package.json`, `pnpm-workspace.yaml`) with `client` and `server` packages declared; root scripts `dev`, `build`, `lint`, `typecheck`, `test`, `format`, `check` delegate to workspaces.
- Added `.gitignore` (env files, build output, node_modules), `.gitattributes`, `.editorconfig`, and `README.md`.
- Initialized Git repository on branch `main` with the initial commit.
- Verified: `pnpm install` and `pnpm run lint` execute at the root (no workspaces exist yet, so they match nothing).
- Marked the six business-confirmation tasks in Phase 0 as `BLOCKED` pending store owner input.

### 2026-11-15 — Phase 0 business inputs confirmed

- Owner answered the six Phase 0 confirmation questions; recorded as D-015 to D-021 in `DECISIONS.md`.
- Remaining owner inputs are content and figures that will be entered through admin settings, so they no longer block implementation.

### 2026-11-15 — Client and server applications created

- `client/`: Vite 8.3.8 + React 19.3.1 + TypeScript 5.9.3, Tailwind CSS 4.3.5 via `@tailwindcss/vite`, React Router 7.18.5, Framer Motion 14.14.0, Lucide React 1.73.0, Zod 4.6.7, Axios 1.21.1. Brand color and font tokens from `DESIGN.md` declared in `src/styles/index.css` with a global reduced-motion rule. Dev server proxies `/api` to the backend on port 4000.
- `server/`: Express 5.3.0 + TypeScript 5.9.3 (NodeNext ESM), Zod-validated environment config (`src/config/env.ts`), Helmet, CORS allowlist from `CLIENT_ORIGIN`, Pino structured logging with cookie/authorization redaction, `tsx` for dev, Vitest 4.1.12 + Supertest for tests. One scaffold test asserts security headers.
- Prisma intentionally not installed yet; it is added in Phase 1 with the schema and PostgreSQL connection (Prisma 7 requires a driver adapter and `prisma.config.ts`, to be set up and verified together).
- pnpm 12 build-script approval recorded in `pnpm-workspace.yaml` (`allowBuilds: esbuild`).
- Verified: `pnpm check` (lint + typecheck + test) and `pnpm build` pass for both workspaces; the server boots and answers with Helmet headers and no `X-Powered-By`.
- Risk noted: Node.js 20 reached end-of-life in April 2026 and Vitest 5 already requires Node 22. Recommend moving to Node 22 LTS before production (would supersede D-014).

### 2026-11-15 — Formatting, linting, and environment examples

- Root Prettier 3.10.1 with `prettier-plugin-tailwindcss` (`.prettierrc.json`, `.prettierignore`); `pnpm format` and `pnpm format:check` added, and `pnpm check` now starts with the format check.
- `eslint-config-prettier` added to both workspace ESLint configs so lint and format rules do not conflict.
- `client/.env.example` (`VITE_API_BASE_URL`) and `server/.env.example` (`NODE_ENV`, `PORT`, `CLIENT_ORIGIN`, commented `DATABASE_URL` for Phase 1). Real `.env` files stay ignored by Git.
- Whole repository formatted once; Markdown docs only gained blank lines after headings.
- Verified: `pnpm check` passes (format, lint, typecheck, tests).

### 2026-11-15 — Phase 1: database and backend foundation

- Local development database: PostgreSQL 18, database `orologio`, role `orologio` (dev-only credentials live in the git-ignored `server/.env`; see `server/.env.example`).
- Prisma 7.10.1 + `@prisma/adapter-pg` + `pg`; `prisma.config.ts` reads `DATABASE_URL`. Generated client in `server/src/generated/prisma` (git-ignored). Scripts: `db:generate`, `db:migrate`, `db:deploy`, `db:status`, `db:studio`; `build` runs `prisma generate` first.
- Schema implements D-015 to D-021 (14 tables). Variants are labelled rather than option/value tables; see ARCHITECTURE.md §4.0. Initial migration `20261115130430_init` applied and verified.
- Error handling: `AppError` with factories, central `errorHandler` and `notFoundHandler`, stable error envelope, Zod/Prisma/body-parse mapping, unexpected errors logged with request id and returned as generic 500.
- Validation: `validate({ body, query, params })` + `getInput(res)`; typed via Zod output types.
- Health: `/api/v1/health` and `/api/v1/health/ready`. Router composition in `src/routes.ts` under `/api/v1`.
- Tests: 4 files, 9 tests. `pnpm check` and `pnpm build` pass; compiled server probed with curl.
- Note for CI: tests and `prisma generate` need `DATABASE_URL`; readiness test needs a reachable PostgreSQL.

### 2026-11-15 — Phase 2: admin authentication and authorization

- Migration `20261115130840_add_sessions` adds the `sessions` table.
- `src/lib/password.ts` (Argon2id), `src/modules/auth/*` (schemas, service, router), `src/middleware/auth.ts` (`requireAuth`, `requireRole`, cookie options, Origin check), `src/middleware/rate-limit.ts`.
- Unknown emails run a dummy Argon2 verification so timing does not reveal account existence; login errors are identical for wrong password, unknown email, and disabled account.
- `prisma/seed.ts` + `pnpm db:seed` create the first admin from `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME`; idempotent and enforces a 12-character minimum. Verified: create, re-run no-op, weak password rejected.
- Local dev admin seeded: `admin@orologio.local` (dev-only password shared in chat; change before any shared deployment).
- Tests: 7 files, 19 tests (login, cookie flags, 401/403, CSRF Origin, logout, expiry, rate limit). `pnpm check` passes.

### 2026-11-15 — Phase 2: category management

- `src/modules/categories/*` (schemas, service, router), shared `src/lib/slug.ts` and `src/lib/pagination.ts`, test helper `src/test/admin-session.ts`.
- Response shapes: `{ categories: [...] }`, `{ category }`; admin rows include `_count.products`; public rows omit `isActive` and timestamps.
- Tests: 8 files, 26 tests. `pnpm check` passes.

### 2026-11-15 — Phase 2: brands and product management

- `src/modules/brands/*`, `src/modules/products/*`, `src/lib/money.ts` (DZD amounts validated as numbers or numeric strings with at most 2 decimals; serialized as decimal strings such as `"39999.5"`).
- Product create is transactional: slug derivation, brand/category existence, SKU uniqueness, variants, exactly one default variant. Variant stock is set only at creation; later changes go through inventory adjustments.
- Public listing derives `priceFrom` and `inStock` from active variants. Price sorting applies within the returned page (documented limitation; revisit if the catalog grows large).
- Tests: 10 files, 36 tests. `pnpm check` passes.

### 2026-11-15 — Phase 2: inventory management

- `src/modules/inventory/*`. Adjustments use a conditional `updateMany` so concurrent decrements cannot push stock negative.
- Migration `20261115131835_stock_movements_cascade_variant`: stock movements now cascade when their variant is deleted (variants referenced by orders are never deletable, so order-related ledger rows persist). Prisma foreign-key errors (P2003) map to 409.
- Tests: 11 files, 38 tests. `pnpm check` passes.

### 2026-11-15 — Phase 2: product image upload

- `src/lib/cloudinary.ts` (configured only when all credentials exist), `src/middleware/upload.ts` (multer memory storage, 5 MB, declared-type filter, `file-type` content sniffing), `src/modules/products/images.*`. Multer errors map to 400 `UPLOAD_ERROR`.
- Tests: 12 files, 42 tests. `pnpm check` passes. Phase 2 complete.
- Owner input now needed: Cloudinary account credentials (add to `server/.env`).

### 2026-11-15 — Phase 3: public storefront

- Server: public `GET /settings` (single-row store settings, upserted on first read) and `GET /pages/:key` (published informational pages only). 15 test files, 44 tests.
- Client structure: `lib/i18n` (dictionaries, provider, hooks), `lib/format.ts`, `lib/paths.ts`, `services/` (axios wrapper with error envelope mapping), `types/catalog.ts`, `components/{ui,layout,product}`, `features/catalog`, `pages/`, `app/router.tsx` (React Router data loaders handle loading/error states; `errorElement` renders 404 vs generic error).
- Design tokens from DESIGN.md in `styles/index.css` (`@theme`); Cormorant Garamond / Inter / IBM Plex Sans Arabic via Google Fonts.
- Client tests: dictionary parity, interpolation, price formatting, locale path switching (7 tests). `pnpm check` and `pnpm build` pass.
- Smoke test: server + Vite dev server started; SPA shell served, `/api` proxy answers categories, products, settings, and the 404 envelope.
- Not done / caveats: no visual verification in a browser this session; logo file not supplied, so a text wordmark is used; homepage editorial copy and all translations need owner review; price sorting applies within a page (API limitation noted in Phase 2).

## Next action

Phase 4: cart (client state with server revalidation), delivery-rate configuration and lookup, Algerian checkout validation, server-side totals and transactional COD order creation, confirmation page, product WhatsApp ordering. Before that, open the storefront in a browser (`pnpm dev`, http://localhost:5173) to review Phase 3 visually.
