# OROLOGIO — Development Progress

## Current status

- Project stage: Requirements confirmed; setup in progress.
- Implementation status: Backend APIs complete for catalog, orders, delivery, settings, pages, and dashboard; public storefront with cart and COD checkout (WhatsApp as a contact link only); admin UI for sign-in, dashboard (revenue per channel, daily cash check), orders, boutique sale with printable receipt (D-034), catalog (products, variants, images, categories, brands, inventory), delivery fees, store settings, pages, and staff accounts with administrator and seller roles (D-040).
- Current phase: Phases 0–6 implemented; Phase 7 — Quality and launch is next.
- Last updated: 2026-11-24.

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
- Sales channels: website checkout (COD) and boutique counter sales (D-034, supersedes D-008).
- Website payment: Cash on Delivery (COD) only.
- No online payment gateway.
- Languages planned: Arabic and French.
- Visual direction: Luxury Typography adapted to OROLOGIO brand identity.
- Toolchain: Node.js 20.20.x, pnpm 12, TypeScript in client and server, pnpm workspace (D-014).
- ORM: Prisma 7 with the pg driver adapter (D-004 now implemented).
- Admin auth: PostgreSQL-backed sessions, HTTP-only strict cookie, Argon2id, Origin CSRF check, login rate limit (D-013).
- Staff roles: administrators and sellers; accounts created by an admin with a temporary password changed at first sign-in (D-040).
- Images: Cloudinary via server-side validated upload (D-012); credentials set locally and a real upload confirmed by the owner on 2026-11-16.

- Checkout: guest only at launch, accounts possible later (D-015).
- Products: variants with own SKU, price, and stock; many-to-many categories; brand and gender attributes (D-016, D-017).
- Stock: decrement on confirmation, restore once on cancellation (D-018).
- Delivery: per-wilaya fees with HOME and STOP_DESK types, amounts entered by admin (D-019).
- ~~WhatsApp orders are recorded by staff in the admin dashboard (D-020).~~ Superseded by D-034: staff record boutique counter sales instead.
- WhatsApp number, contact details, and policy texts are entered via admin settings before launch (D-021).

- ~~Cart-level WhatsApp ordering (D-024).~~ Removed by D-034.
- Full admin catalog screens; homepage copy stays in the dictionaries; Cloudinary credentials supplied before launch (D-025).

## Proposed, not yet confirmed

- Nothing pending.

## Outstanding inputs (owner supplies before launch, not blocking development)

0. ~~Cloudinary account credentials~~ — supplied 2026-11-16 in `server/.env`; the owner reported a successful real image upload from the admin. The same three values must be set in the production environment.
   0b. OROLOGIO logo file (SVG/PNG) — a text wordmark is used until supplied.
   0c. Review of homepage copy and all FR/AR interface strings.
1. Real category list and product data (names, brands, variants, prices, images).
2. Delivery fee amounts per wilaya for home and stop-desk delivery. Indicative amounts are loaded (2026-11-19, `db:seed:delivery`); the owner confirms or edits them against the real carrier contract.
3. Official WhatsApp number and public contact details.
4. Approved shipping, returns, privacy, and terms texts in Arabic and French.
5. Hosting provider.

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

### 2026-11-15 — Phase 4: cart, delivery rates, checkout, orders, WhatsApp

- Migration `20261115160000_order_client_request_id`: nullable unique `clientRequestId` on `orders` for idempotent website checkout.
- Server: `src/lib/wilayas.ts` (58 wilayas, FR/AR), `src/lib/phone.ts` (Algerian phone normalization), `src/modules/delivery/*` (admin upsert by wilaya code, public active list, `resolveFee`), `src/modules/orders/*` (`POST /orders/quote`, `POST /orders`), order and quote rate limits. Prices, delivery fee, and totals are computed from the database with Prisma Decimal; items are `{ variantId, quantity }` only and any extra key (e.g. a price) is a 400. Creation is one transaction (order, items, status history); stock is checked but not decremented (D-018). Duplicate `clientRequestId` returns the first order (200), including under concurrent submission (unique-violation fallback). Order numbers: `ORO-` + 8 unambiguous characters.
- Client: `features/cart` (reducer, localStorage persistence, provider/hook), `components/cart` (line, quantity stepper), `components/product/ProductActions` (quantity, add to cart, WhatsApp link), `pages/CartPage`, `pages/CheckoutPage` (Zod client validation mirrored from the server, wilaya select fed by `GET /delivery-rates`, HOME/STOP_DESK radio with fees, server quote for the summary, COD notice, idempotency key per attempt in sessionStorage), `pages/OrderConfirmationPage`, `lib/whatsapp.ts`, `services/orders.ts`, `types/order.ts`; routes `/cart`, `/checkout`, `/order/:orderNumber`; header cart badge. New FR/AR sections: cart, checkout, order, whatsapp.
- Tests: server 17 files / 58 tests (delivery rates, quote, creation, tampering, invalid addresses, stock, duplicates, rate limit, phone); client 4 files / 12 tests (cart reducer, quote application, WhatsApp helpers, phone). `pnpm check` and `pnpm build` pass.
- Smoke test through the Vite proxy: admin configured wilaya 16 (home 600 / stop desk 400), created and published a demo product, quote returned `90000 + 400 = 90400`, order created (201), replay returned the same order (200), a payload with `unitPrice` was rejected (400). The smoke order was deleted; the dev database keeps the Alger rate and the published "Montre démo" product (SKU `DEMO-SMOKE-1`, stock 3) so the flow can be reviewed in a browser — remove them before any real catalog entry.
- Not done / caveats: no browser verification this session (cart, checkout, confirmation pages unverified visually, including RTL); cart-level WhatsApp still awaiting approval; the WhatsApp button is hidden until the owner enters the number in settings; no public order lookup endpoint (confirmation details live in the customer's sessionStorage only); confirmation/stock decrement and admin order views are Phase 5.

### 2026-11-15 — Phase 5: order operations (API)

- `orders.service.ts` now exposes `createOrderRecord(tx, …)`, shared by website checkout and staff-recorded orders.
- `src/modules/orders/admin-orders.*`: `GET /admin/orders` (filters: status, source, from/to, search; pagination), `POST /admin/orders` (WhatsApp order entered by staff, `createdById` recorded), `GET /admin/orders/:id` (items, status history with actor, stock movements), `PATCH /admin/orders/:id` (internal note), `PATCH /admin/orders/:id/status`.
- Transitions: `PENDING → CONFIRMED | CANCELLED`, `CONFIRMED → PROCESSING | CANCELLED`, `PROCESSING → SHIPPED | CANCELLED`, `SHIPPED → DELIVERED | CANCELLED`; DELIVERED and CANCELLED are terminal. Invalid transitions answer 409 with `{ from, allowed }`. Cancellation requires a note, stored as `cancellationReason`.
- Stock: confirmation runs a conditional `updateMany` per line (`stockQuantity >= quantity`) and records `ORDER_CONFIRMED` movements; any short line throws 409 `INSUFFICIENT_STOCK` and the transaction rolls back. Cancellation restores only when confirmation movements exist and no `ORDER_CANCELLED` row exists yet (unique index guards concurrency). Verified: two concurrent confirmations of the last unit yield one 200 and one 409, stock ends at 0, one ledger row.
- Tests: server 18 files / 64 tests; `pnpm check` and `pnpm build` pass.
- Not done / caveats: no admin UI yet (Phase 6); no stock reservation for pending orders (by decision D-018), so staff may confirm in arrival order; order edits beyond the internal note (customer details, items) are not supported — cancel and re-record instead.

### 2026-11-15 — Phase 6: admin dashboard and content

- Server: `src/modules/dashboard/*` (`GET /admin/dashboard`), `src/modules/settings/*` (`GET/PUT /admin/settings`, strict validation, empty strings clear a value), `src/modules/pages/pages.router.ts` (`GET /admin/pages` for all six keys, `PUT /admin/pages/:key` upsert with publish flag). Order detail responses now carry `allowedTransitions`. Tests: 19 files / 67 tests.
- Client: `services/admin.ts`, `types/admin.ts`, `features/admin/AdminLayout.tsx` (sidebar shell, mobile toggle, language switcher, logout), `pages/admin/*` (login, dashboard, orders list, order detail, new WhatsApp order, delivery fees, settings, pages), `components/admin/*` (status badge, metric card, notice), `lib/dates.ts`. Routes live under `/:locale/admin` so the admin follows the same FR/AR and RTL rules; the loader redirects to the sign-in page on 401. Dictionary gained `status`, `source`, `deliveryType`, and the `admin*` sections.
- Dashboard definitions: revenue is the subtotal of delivered orders (fees excluded), `collected` is the delivered total; windows are 30 days (by `deliveredAt`) and all time; low stock threshold 3.
- Verified: `pnpm check` and `pnpm build` pass; smoke test through the proxy: unauthenticated dashboard 401, login, dashboard, filtered order list, pages list, admin shell routes served. A settings `PUT` from a Vite instance on a different port was refused with 403 by the Origin check, as designed.
- Not done / caveats: no browser verification of the admin screens (forms, RTL, mobile menu); no admin catalog management UI (new TODO in Phase 6, needs go-ahead); homepage content management judged not required for now; order rows cannot be edited beyond status and internal note.

### 2026-11-16 — Cart-level WhatsApp ordering and admin catalog screens

- Owner decisions recorded as D-024 (cart WhatsApp approved) and D-025 (full catalog screens; homepage copy stays in code; Cloudinary credentials before launch).
- Cart WhatsApp: `cartMessage` in `lib/whatsapp.ts`, action and hint on `pages/CartPage.tsx`, new `whatsapp.subtotal`, `whatsapp.deliveryNote`, and `cart.whatsappHint` strings.
- Admin catalog (client only, no API or schema change): `pages/admin/AdminProductsPage.tsx`, `AdminProductEditPage.tsx` (new and edit), `AdminCategoriesPage.tsx`, `AdminBrandsPage.tsx`, `AdminInventoryPage.tsx`; `features/admin/catalog/` (`VariantsEditor`, `ImagesEditor`, `VariantFields`, `form.ts`); `features/admin/useAction.ts` (busy flag + message chosen from the HTTP status: 409 conflict, 503 not configured); catalog functions in `services/admin.ts`, types in `types/admin.ts`; routes `/admin/products`, `/admin/products/new`, `/admin/products/:id`, `/admin/categories`, `/admin/brands`, `/admin/inventory`; four sidebar entries; `adminCatalog` dictionary section in FR and AR. `MONEY_PATTERN` moved to `lib/format.ts` and shared with the delivery screen.
- Tests: client 5 files / 16 tests (new: cart message, variant form parsing). `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, and `pnpm build` pass.
- Browser verification (first one in this project): headless Chrome 1280 px and 390 px against the local API with a temporary admin, removed afterwards. Verified: sign-in, category create/edit/delete (delete refused while it has products), brand create/duplicate conflict/delete, product create with client-side price validation, add variant, duplicate SKU conflict, set default, edit variant, publish, stock adjustment (5 + 3 = 8) with the movement listed, product list, product delete, Arabic admin in RTL without horizontal overflow, and the cart WhatsApp link (number and message). Image upload reached the server and showed the "not configured" message (503), as expected without credentials.
- Known issue (pre-existing, server untouched): `pnpm test` in `server/` is intermittently red — 1 run in 3 here — because test files run in parallel against one database; `pages.test.ts` and `settings.test.ts` both write the FAQ page, and an order-list test also failed once. All 67 tests pass when the run is not hit by the race.
- Not done / caveats: no successful image upload verified (needs Cloudinary credentials); real-device QA is still Phase 7; deletions use the browser's native confirm dialog; the new strings need the same owner review as the rest of the FR/AR copy.

### 2026-11-16 — Design audit and UI-layer cleanup (impeccable)

- Added `PRODUCT.md` (repo root): primary user, positioning (authentic branded watches), evidence on hand. Audit report saved under `client/.impeccable/audit/`.
- UI layer only; no routes, API calls, or data logic changed.
- Tokens (`client/src/styles/index.css`): `muted` and `warning` darkened to pass 4.5:1 on ivory and white; tracking utilities no longer apply to Arabic text; Latin runs marked `dir="ltr"` (wordmark, references) keep the display face in Arabic; selection, caret, and heading/paragraph wrapping themed; spinners keep turning under reduced motion.
- Shared components: `Field.tsx` gained `Textarea`, 16 px controls on phones (prevents iOS focus zoom), sentence-case labels; `Button.tsx` gained `accent` and `whatsapp` variants and `ExternalButtonLink`.
- Uppercase tracked micro-labels reduced from 45 to 9 uses (kept for table headers, brand names, and stock badges); the eyebrow lines above the home, catalog, and error headings were removed.
- Home: the hero button was invisible (forest on forest) and now uses the `accent` variant; icon trust strip replaced by a divided list; story section recomposed. Trust copy no longer promises "58 wilayas" or an adviser's confirmation (FR and AR) — owner to confirm final wording.
- Touch targets raised to 44 px (header, drawer, cart remove, stepper, chips, pagination); mobile drawer now slides from the correct side in Arabic; footer hides the Contact column when no contact details are set; catalog gained a screen-reader heading so product cards no longer skip a level.
- Verified: `pnpm typecheck`, `pnpm lint`, `pnpm test` (5 files / 16 tests), `pnpm build`, and `prettier --check` pass in `client/`; headless Chrome screenshots of home (FR 1280 px and 390 px, AR 390 px), shop, and empty checkout.
- Not done / caveats: only those pages were looked at in a browser, with one demo product; product, filled cart, filled checkout, and admin screens were changed but not viewed. Fonts (three families, render-blocking), responsive image sizes, admin tables on phones, the typed wordmark versus the real logo, and the missing favicon are still open.

### 2026-11-16 — Image plan and storefront motion

- `IMAGE_PLAN.md` (repo root): eight non-product images (home hero, story, divider, catalog banner, collection fallback, About header, empty states, share card) with purpose, ratio, size, FR/AR alt text, and generation prompts in one shared style. Rule: no watch dial, brand, logo, or text in any generated image, because `PRODUCT.md` forbids fabricated product imagery. Images are not wired yet; that waits for the files in `client/public/images/`.
- Motion uses the existing `framer-motion` (no new dependency), transform and opacity only: `components/motion/` (`ease.ts`, `Reveal.tsx`), `MotionConfig reducedMotion="user"` in `app/App.tsx`, page fade on path change in `SiteLayout.tsx` (no remount), home hero sequence, image reveals on product cards and collection tiles, a rule that draws under `SectionHeading`, and a slower eased hover zoom on cards.
- Verified: `pnpm typecheck`, `pnpm lint`, `pnpm test` (5 files / 16 tests), `pnpm build`, `prettier --check` pass in `client/`; headless Chrome screenshots of home and shop; the reduced-motion end state is pixel-identical to the normal one. Detector: no new findings.
- Not done / caveats: motion was checked as end-state screenshots, not watched on a phone; `PRODUCT.md` "Evidence on Hand" must be updated if the owner accepts generated atmosphere images.

### 2026-11-16 — Storefront photographs wired in

- Owner supplied eight images per `IMAGE_PLAN.md`. Originals (39 MB) moved from `client/public/images/` to `client/image-sources/` so they are not shipped; `client/scripts/optimize-images.py` (Pillow) crops and writes WebP variants to `client/public/images/` (1.6 MB total) and generates `client/src/lib/site-images.ts`.
- `components/ui/SiteImage.tsx` renders them with real `width`/`height`, `srcset`/`sizes`, lazy loading by default, and eager + high priority for the hero and About header.
- Placement: home hero (when no featured product has a photo), home divider band, home story section, collection tile fallback, catalog header banner (tablet and up; category image when set), About page header, and `og:image` in `index.html` (`share-card.jpg`, JPEG).
- Two supplied images were 2:1 instead of the planned ratio: the divider is cropped to 21:9 and the catalog banner to 5:2 (3:1 would cut the watch roll).
- New `images` dictionary section (FR/AR alt text).
- Verified: `pnpm typecheck`, `pnpm lint`, `pnpm test` (5 files / 16 tests), `pnpm build`, `prettier --check`; real-time Chrome capture of home (FR 1280 px, AR 390 px), shop, and empty cart: every image loaded, was revealed, picked the expected srcset file, and no page overflowed horizontally.
- Not done / caveats: About page could not be viewed (no published About page in the local database); 404 image seen only in an earlier capture; `og:image` uses a root-relative URL and needs the production domain (Phase 7 SEO); no logo on the share card (no logo file); `client/image-sources/` is untracked — decide whether to commit 39 MB of originals or ignore them.

## Next action

Phase 7: responsive/RTL/accessibility QA on real devices, security review, SEO, production configuration. Owner: enter categories, brands, and products at http://localhost:5173/fr/admin (dev admin `admin@orologio.local`). Recommended first engineering step: make the server tests deterministic (serial files or per-file data isolation).

### 2026-11-17 — Scroll-linked motion

- Library: stays on Framer Motion per D-007 (owner chose this over adding GSAP ScrollTrigger); no new dependency.
- `components/motion/Parallax.tsx`: the picture sits in a layer 8% taller than its frame at top and bottom and drifts with the scroll (`useScroll` + `useTransform`, transform only, no pinning) while the frame crosses the viewport. Static and exactly fitted under `prefers-reduced-motion`.
- Applied to: home hero image (strength 4), home divider band (6), home story image (5), About header (4). The home hero copy lifts up to 48 px and dims to 25% opacity as the hero scrolls away (off under reduced motion).
- Verified: `pnpm typecheck`, `pnpm lint`, `pnpm test` (5 files / 16 tests), `pnpm build`; headless Chrome over CDP on home at 1280 px and 390 px (FR, AR): parallax translateY changes with scroll position, no frame edge exposed in screenshots, hero opacity measured 1 → 0.86 → 0.62, no horizontal overflow, and no parallax layers when reduced motion is emulated.
- Not done / caveats: the About page has no published content locally, so its header parallax was not viewed; not yet watched on a real phone for smoothness.

### 2026-11-17 — Shop banner removed

- At the owner's request, the all-watches page (`/:locale/shop`) no longer shows a header banner; the title block spans the full width. Category pages keep their own image or the collection fallback.
- Deleted `client/image-sources/shop-banner.jpg` and `client/public/images/shop-banner-{640,1200,1800}.webp`; removed the entry from `lib/site-images.ts` and `scripts/optimize-images.py`; `IMAGE_PLAN.md` marks image 4 as removed (and was reformatted by Prettier).
- Verified: typecheck, lint, test (16), build, Prettier; headless Chrome screenshot of `/fr/shop` at 1280 px — no banner, no horizontal overflow, no remaining `shop-banner` references.

### 2026-11-17 — Visual polish pass (storefront and admin)

- UI-only: no change to logic, routes, API calls, validation, handlers, props, ids, data or aria attributes; same palette (opacity and existing tokens only) and same copy. No new dependency.
- Foundations (`styles/index.css`): fluid display type scale, section/page spacing tokens, `shadow-lift`, champagne focus ring on forest surfaces (verified by keyboard Tab: 2px champagne on the hero button), danger border on `aria-invalid` fields, one drawn select arrow (RTL-aware), `link-draw` underline, lining numerals for the display face, admin table rows.
- Components: buttons lift 1px on hover and settle on press; fields share one 44px height with hover/disabled states; header nav underline draws, champagne cart badge; footer regrid with the language switch in the bottom bar and the empty column removed; product and collection cards lift with a soft shadow and underline the title; empty/error states without the dashed box.
- Pages: home hero, trust strip, sections and story band (no ivory gap above the footer); catalog toolbar, sticky filters and pagination; product page with a sticky buying column; cart and checkout summaries; confirmation, info and error pages; admin shell (sticky sidebar, active rail), metric cards, notices, status pills, 12 page titles.
- Verified: typecheck, lint, test (16), build, Prettier; headless Chrome at 1440, 1024, 768 and 390 px (FR and AR home, shop, product, filled cart, checkout, admin login); no horizontal overflow at 320 px on seven pages.
- Not done / caveats: signed-in admin pages were not viewed (no admin session in this check); hover and press motion was checked in code, not watched; only the demo product exists locally, so dense grids were not seen.

### 2026-11-17 — Brand logos and home brand marquee (D-026)

- Server: `Brand.imageUrl` / `imagePublicId` (nullable) via migration `20261117090951_brand_image` (additive, applied with `prisma migrate deploy`); `brands.service` `setImage` / `removeImage`, old file deleted on replace and on brand delete; routes `PUT`/`DELETE /admin/brands/:id/image` reusing `singleImage` + `verifyImageContent`; `imageUrl` in admin and public lists. New `brand-image.test.ts` (6 tests, Cloudinary mocked): upload, public exposure, replace deletes old file, remove, brand delete removes file, storage delete failure tolerated, non-image/SVG/missing/unknown rejected, 401 and 503.
- Admin: `features/admin/catalog/BrandImageField.tsx` — logo well per brand row (drop or click, instant preview, replace, remove with confirm, monogram placeholder); on the creation row the file is staged and uploaded right after the brand is created. Upload limits moved to `catalog/form.ts` and shared with `ImagesEditor`.
- Home: `components/home/BrandMarquee.tsx` + marquee CSS in `styles/index.css`; loader fetches brands (failure tolerated) and keeps those with a logo. Also fixed a pre-existing horizontal overflow: the enlarged reveal of the full-bleed strap band widened the page until it scrolled into view (now clipped by a wrapper).
- Verified: server 20 files / 73 tests, server build; client typecheck, lint, 16 tests, build, Prettier. Headless Chrome with mocked brand responses: both copies of each track equal width, seam offset 0, set 2 at loop end lands exactly where set 1 starts, set wider than the viewport at 1440/768/390 and with a single brand, opposite directions, pause button pauses both rows, Arabic page scrolls the same way, reduced motion shows the static grid, no logos → no section, no horizontal overflow; admin Marques page renders the logo wells and a file upload shows "Logo enregistré.".
- Not done / caveats: no real Cloudinary upload of a logo in this session (tests mock it); the signed-in admin page was checked with a mocked session; visual speed judged from computed durations (about 30–37 px/s), not watched on a device.
- 2026-11-17 follow-up: pause/play button removed from the "Nos marques" band at the owner's request (component, CSS and the two FR/AR strings). Rows still pause on hover and keyboard focus; reduced motion still shows the static grid. Client typecheck, lint, tests and build pass.

### 2026-11-17 — Product gallery: magnifier, arrows and swipe

- `components/product/ProductGallery.tsx` (no new dependency): a 180 px round lens follows a mouse pointer and shows the area under it at 2.5× (cursor mapped through the `object-cover` crop; moved on the element once per animation frame, no re-render); hidden over the arrows and when the pointer leaves; never shown for touch or pen (`pointerType`). Previous/next arrows on the main image loop in both directions and are mirrored in Arabic; a "n / total" counter is announced politely; ←/→ keys work inside the gallery; horizontal swipe (≥ 40 px, more horizontal than vertical) changes image on touch screens while vertical scrolling stays native. Short cross-fade on change (`gallery-fade`), reduced by the global reduced-motion rule. New FR/AR strings `previousImage`, `nextImage`.
- Verified in headless Chrome on the demo product (2 images): lens appears, follows and hides; next/next/previous and ArrowRight loop correctly; on a 390 px touch emulation swipe left/right changes image, a 15 px drag does not, no lens, no horizontal overflow; Arabic places "previous" on the right. Typecheck, lint, tests and build pass.
- Caveat: headless Chrome reports no hover capability, so the lens is gated on the pointer type, not on `(hover: hover)`; checked with emulated mouse events, not by eye on a real desktop.

### 2026-11-17 — Filterable product attributes (D-027)

- Server: Prisma models `Attribute`, `AttributeValue`, `ProductAttributeValue` mapped to `attributes`, `attribute_values`, `product_attribute_values` (snake_case columns as requested; join PK + index on `attribute_value_id, product_id`). Migration `20261117123643_product_attributes` creates them, seeds 6 attributes / 27 values (FR + AR labels) and backfills Gender from `products.gender`. New module `modules/attributes` (schemas with `parseAttributeFilters` and reserved keys, `attribute-filters.ts`, service, router): admin CRUD `/admin/attributes` and `/:id/values`, public `GET /attributes` with counts. `products.service`: `attributeValues` on admin and public products, `attributeValueIds` on create/update (validated, one value per single-value attribute), legacy gender kept in step, `publicProductWhere` shared by the list and the counts. `products.schemas`: public filters split out; `gender` left the declared schema because it is now an attribute filter.
- Client: `features/catalog/AttributeFilters.tsx`, `ActiveFilters.tsx`, `FiltersDrawer.tsx`, `attribute-labels.ts`; `query.ts` reads/writes attribute filters from the URL (`toggleAttributeValue`, `clearAllFilters`); catalog loader also fetches `GET /attributes` (failure tolerated); old gender select removed from the shop form. Admin: `pages/admin/AdminAttributesPage.tsx` (route `/admin/attributes`, nav item "Attributs") and attribute selects in the product form (gender select replaced by the Gender attribute). Unused gender/filter i18n keys removed.
- Verified: server typecheck, lint, 21 files / 83 tests (10 new in `attributes.test.ts`: parsing, CRUD, reserved/duplicate slugs, delete and single-value guards, gender sync, OR/AND filtering, counts per attribute); client typecheck, lint, 6 files / 20 tests (4 new in `query.test.ts`), build. Live API: demo product carries `gender:unisex` after backfill; `GET /attributes?gender=men` counts Unisex 1. Headless Chrome screenshots of `/fr/shop?gender=unisex` at 1440 px and `/ar/shop?gender=unisex` at 390 px: group, count, chip, Clear all and the mobile filters button render.
- Not verified: the drawer open state and the signed-in admin Attributs page and product form were not viewed in a browser (no admin session in this check; code type-checks and the API they call is tested); only one local product, so dense facet lists were not seen.

### 2026-11-17 — Watch categories seed

- `categories-montres.md` moved to `docs/catalog/categories.md` (referenced from a new "Docs" section in the README). Its data is in `server/prisma/seeds/categories.json` (12 categories; 1–10 active, 11–12 GMT and Vintage inactive), loaded by `server/prisma/seed-categories.ts` (`pnpm --filter server db:seed:categories`): validated with Zod, upsert by slug in one transaction, images untouched, never deletes; prints categories missing from the file with their product count.
- No schema change: `categories` already has `nameFr`, `nameAr`, `slug` (unique), `sortOrder`, `descriptionFr`, `descriptionAr`, `isActive` (camelCase columns, the project convention).
- Ran the seed locally twice: 12 created, then 12 updated and 0 created. No other categories existed, so none awaits a decision. Server typecheck and 83 tests pass on the seeded database.

### 2026-11-17 — Generated catalog docs

- `server/scripts/docs-catalog.ts` (root `pnpm docs:catalog` / `npm run docs:catalog`, which also runs Prettier on the output) regenerates `docs/catalog/categories.md`, `attributes.md` and `marques.md` from the database: one section per item with a Champ/Valeur table, attribute values in a table under their attribute, brand product counts, and a "Généré le … à partir de …" line. Technical fields (ids, timestamps, foreign keys, `imagePublicId`) are left out. Linked from the README "Docs" section.
- Ran it: 12 categories, 6 attributes (27 values), 17 brands (0 products each). The hand-written intro and "optional categories" heading of `categories.md` are replaced by the generated version (GMT and Vintage now show "Active: Non").

### 2026-11-17 — Category images (admin upload, home Collections)

- Server: `categories.service` `setImage` / `removeImage` and image clean-up on category delete; routes `PUT`/`DELETE /admin/categories/:id/image` reusing `singleImage` + `verifyImageContent` and the Cloudinary pipeline of D-026 (folder `categories/`). The existing `imageUrl` / `imagePublicId` columns are used; no migration. New `category-image.test.ts` (3 tests, Cloudinary mocked).
- Admin: `features/admin/catalog/CategoryImageField.tsx` (3:2 well, click or drop, preview, replace, remove) in the category form; on a new category the file is staged and uploaded right after creation (failure reported by an alert). Thumbnail column in the category list. FR/AR strings.
- Storefront: unchanged — the home Collections cards already show `imageUrl` and fall back to the default picture.
- Verified: server typecheck, lint, tests; client typecheck, lint, 20 tests, build. Not verified: the signed-in admin form in a browser, and a real Cloudinary upload.

### 2026-11-17 — Home Collections 3D ring (D-028)

- Client: new `components/home/CollectionsRing.tsx` replaces the Collections grid in `HomePage.tsx`; FR/AR strings for the count, CTA, controls and hint; `Category.productCount`. Server: `categories.service` `listPublic` adds `productCount` (published products only), asserted in `products.test.ts`.
- Verified: client typecheck, lint, 20 tests, build; server 86 tests. Headless Chrome over CDP (16 checks): the ring renders and turns, side and back cards are blurred, hover stops it fully, the front card tilts, leaving resumes, a drag spins it without opening a card, focus and ArrowRight bring the focused card to the front and hold it, Enter and click open `/fr/shop/<slug>`, it rests off-screen, reduced motion shows the static row, no horizontal overflow at 390 px in Arabic. Screenshots at 1440 (FR) and 390 (AR).
- Not verified: frame rate on a real device (headless rendering is software-only); a touch swipe on a real phone (the drag path is shared with the mouse); exactly 3 or 12 categories (the local database has 10 active); no category has an image yet, so every card shows the fallback photograph.

### 2026-11-17 — Collections ring: card gap and ground

- `components/home/ring-geometry.ts`: placement maths shared by the animation and a radius solver (bisection over the on-screen gap, after perspective, scale and side turn, sampled across a whole step of the turn, for cards within 60° of the front). Gap 20 px, 16 px under 640 px. The old radius capped at 42% of the stage width, so neighbouring cards could overlap. `ring-geometry.test.ts` checks 3–12 cards at phone and desktop widths.
- Section ground `forest-deep` → `champagne-soft`; heading and buttons in forest; side-card dimming now fades towards the ground. Animation and behaviour unchanged.
- Verified: client typecheck, lint, 22 tests, build; in headless Chrome the smallest gap between front-arc cards measured over 6 s is 20.5 px at 1440, 20.1 px at 1024 and 16 px at 390 (Arabic); the 16 behaviour checks still pass.
- 2026-11-17 follow-up: pause button removed from the Collections ring at the owner's request (component state, button and the two FR/AR strings). Hover and focus still stop the ring; previous/next stay. Client typecheck, lint and tests pass.
- 2026-11-17 follow-up: Collections ring ground changed to white at the owner's request (section, side-card fade and focus-ring offset). Screenshot at 1440 checked; card gap still 20.5 px; typecheck and lint pass.
- 2026-11-17 follow-up: the owner set the ring gap to 0 (`GAP`, `GAP_PHONE`); front cards now meet edge to edge without overlapping. Comment and D-028 updated; typecheck, lint and 22 tests pass.
- 2026-11-17 follow-up: more space between the two brand marquee rows (`.marquee-rows` row-gap 1.5rem / 2rem from 640 px / 2.5rem from 1024 px). Measured in headless Chrome: 64 px between logo rows at 1440, 48 px at 390. The reduced-motion grid is unchanged.

### 2026-11-17 — Store phone hidden, footer address links to Google Maps

- The contact phone is no longer edited in the admin store settings or shown in the footer. The `contactPhone` column stays, and saving the settings leaves it untouched (partial update). The public settings API still returns it.
- New setting "Lien Google Maps": column `address_maps_url` (`StoreSetting.addressMapsUrl`, migration `20261117145231_store_address_maps_url`), validated as an http(s) URL (`javascript:`, `ftp:` and non-URLs are refused; an empty value clears it). The admin field sits under the address, full width, with a hint. The footer address links to it in a new tab (`noopener noreferrer`), falling back to `https://www.google.com/maps/search/?api=1&query=<address>` in the current language. No icon; hover matches the other footer links.
- Verified: server typecheck, lint, 87 tests (new: http(s)-only validation, public exposure, clearing); client typecheck, lint, 22 tests; headless Chrome footer in FR and AR (fallback link, new tab, no icon, no `tel:` link, WhatsApp kept). Not verified in a browser: the footer with a saved Maps link (the local database has none) and the signed-in admin form.

### 2026-11-17 — Admin brands page as a table

- `AdminBrandsPage.tsx` follows the categories page: "Nouvelle marque" button, a create/edit form panel above the list (logo field with staging on create, name, slug, visible on site), and the same table markup and classes (logo thumbnail with name and slug, product count, status, Edit/Delete; horizontal scroll on small screens). The categories table has no search, sort, pagination or inline active toggle, so none were added. New FR/AR strings `editBrand`, `brandLogoMissing`; unused `addBrand` removed.
- Verified: client typecheck, lint, 22 tests; headless Chrome with mocked admin API responses (real public brand data): 18 rows, headers, the edit form prefilled, no page overflow at 1440 (FR) and 390 (AR). Not verified: real save, upload and delete against a signed-in session.

### 2026-11-17 — Admin categories, brands and attributes edited on their own pages

- Routes `/:locale/admin/{categories|brands|attributes}/new` and `/:locale/admin/{…}/:id`, named like `products/new` and `products/:id`. New pages `AdminCategoryEditPage`, `AdminBrandEditPage`, `AdminAttributeEditPage`, laid out like the product page (back link, title, form cards, save with loading, inline messages) through the shared `features/admin/AdminFormPage.tsx` (`AdminFormHeader`, `AdminFormActions` with an "Annuler" link, `FlashNotice`). Saving redirects to the list, which shows the result passed in navigation state. There is no toast component in the app, so the message is the usual inline notice.
- The list pages lost their inline forms; "Nouveau…" and "Modifier" are links. The attributes page is now a table (attribute, values, single or multiple choice, product count, actions). The attribute form edits its values in place (add, remove, move up/down; order = position). Saving calls the existing endpoints in order (attribute, removed values, changed values, new values). A value used by products cannot be removed. After a partly failed save the page reloads its data so a retry never repeats an operation; a new attribute whose values failed continues on its edit page.
- The API is unchanged. The brand page picks the brand from `GET /admin/brands` (there is no single-brand read). An image or logo upload that fails right after creating opens the new item's edit page with the error.
- Verified: client typecheck, lint, 22 tests, build. Headless Chrome with a mocked admin API recording each write (15 checks): new and edit pages open from the list buttons, forms prefilled, POST/PATCH sent then redirected to the list with the message, Annuler returns to the list, the attribute value add/remove/reorder sends PATCH attribute, DELETE removed, POST new, PATCH moved, a value in use cannot be removed, no overflow at 390 px in Arabic. Not verified against the real API with a signed-in session.

### 2026-11-18 — Variant-linked product images (D-029)

- Schema: `ProductImage.variantId` (nullable FK to `ProductVariant`, `onDelete: SetNull`, index), migration `20261118131644_variant_images`; existing images stay shared (`null`).
- API: `POST /admin/products/:id/images` (multipart `variantId`, empty = shared) and `PATCH …/images/:imageId` (`variantId` cuid or `null`) link an image; a variant of another product or an unknown id answers 400. Admin and public product detail return `images[].variantId`; the admin and public lists use a separate select and keep their image fields, so the card image is still the first by `sortOrder`.
- Admin: the selected image's panel ("Image N") has a "Cette photo montre" select (Toutes les versions or a saved version), saved at once through PATCH with the usual spinner and messages; linked thumbnails carry the version name. The create page has no select, since its version is not saved yet.
- Storefront: `imagesForVariant` (`features/catalog/variant-images.ts`) orders the gallery: the selected version's images, then shared ones, never other versions'; falls back to shared, then to all. The gallery is keyed by version, so a change restarts on the first image; magnifier, arrows, swipe and reduced motion are unchanged. A new cart line stores the version's first image. The order confirmation image is unchanged (server-side, product's first image).
- Verified: `pnpm --filter server db:generate`, `pnpm lint`, `pnpm typecheck`, `pnpm test` (client 26, server 90, including 3 new server and 4 new client tests), all passing. Headless Chrome with mocked API data: FR at 1440 and AR at 390, gallery per version (other version hidden, reset from image 2 to image 1 on switch, no page overflow); admin select prefilled with the linked version and the thumbnail tag. Not verified against the real API in a browser (no admin credentials in this session).
- Follow-up fix: the gallery counter read "3 / 1" in Arabic (the page direction mirrored "1 / 3"); the visible counter is now `dir="ltr"` (`ProductGallery.tsx`), checked at 390 px in AR.

### 2026-11-18 — Full-bleed home hero (D-030)

- `components/home/HomeHero.tsx` replaces the two-column hero in `HomePage.tsx`: `hero-home` as a full-bleed background under a forest overlay, centred title, champagne underline, subtitle and shop button; the featured-product photo is gone from the hero.
- Entrance: photograph zooms out from 1.12 and fades in from the forest ground (1.4 s, after the image loads, 3 s fallback), overlay deepens over 2.5 s, then the title letter by letter (FR) or word by word (AR), the underline, the subtitle and the button; about 3 s in all. Reduced motion shows everything at once; the scroll-exit lift and dim is kept. New `EASE_SOFT` in `components/motion/ease.ts`; `SiteImage` gained optional `onLoad`/`onError`.
- `scripts/optimize-images.py`: a `None` ratio keeps the source ratio; `hero-home` is now 1856 × 2304 with 640/960/1280/1856 variants (regenerated; the other images are unchanged byte for byte).
- `.prettierignore` now skips `client/.impeccable/` (local design-tool output, untracked), which made `pnpm format:check` fail.
- Verified: `pnpm check` (format, lint, typecheck, client 26 and server 90 tests) passes. Headless Chrome (CDP script against the Vite dev server with mocked API data; Playwright is not installed in the repo) at 375×812, 768×1024 and 1440×900 in FR and AR: hero height = viewport minus header, no horizontal overflow, the copy never becomes visible before the photograph is at opacity 1 and scale 1 (sampled every 100 ms), the button opens `/fr/shop`, reduced motion shows everything at rest at once. Contrast measured on the screenshots: title ≥ 5.8:1 and subtitle ≥ 5.3:1 against the brightest pixel behind them.

### 2026-11-18 — Full-bleed home story section (D-031)

- `components/home/HomeHero.tsx` became the shared `components/home/PhotoBanner.tsx` (image, crop, heading level, text, optional button, `trigger="load" | "view"`, optional scroll-exit lift); `HomePage.tsx` renders the hero and "La boutique OROLOGIO" with it. The story section is now a full-bleed `story-atelier` background with the same overlay and entrance as the hero, started when it scrolls into view.
- `story-atelier` gained a 2496 px variant (`scripts/optimize-images.py`); the copy backdrop in the overlay was widened and deepened for both sections (AA for the story paragraph at 768 px).
- Verified: `pnpm check` passes. Headless Chrome (mocked API with 8 products so the page has its real length) at 375×812, 768×1024 and 1440×900 in FR and AR: the story section is hidden until scrolled into view, its copy never shows before the photograph is at opacity 1 and scale 1, no horizontal overflow, reduced motion shows it at rest at once; the hero checks from D-030 still pass and its button opens `/fr/shop`. Contrast against the brightest pixel behind each line: story title ≥ 5.6:1, text ≥ 4.8:1; hero title ≥ 6.7:1, subtitle ≥ 5.9:1.
- Test note: React Router's `ScrollRestoration` restores the scroll position on a reload of the same page (normal reload behaviour), which the capture script has to reset between runs.
- Follow-up (owner request): the story photograph is no longer animated; it is visible from the start, and only the overlay and the copy enter when the section scrolls into view (`animateImage={false}`). Checked in headless Chrome at 375, 768 and 1440 px in FR and AR: photograph at opacity 1 and scale 1 throughout, overlay and copy hidden before the section is in view, then animated; reduced motion shows everything at rest.

### 2026-11-18 — Home divider band without motion

- `HomePage.tsx`: the `divider-strap` band no longer uses `ImageReveal` or `Parallax`; the photograph is static in its 3:2 / 21:9 frame (owner request). This supersedes "home divider band (6)" in the 2026-11-17 scroll-motion entry.

### 2026-11-19 — Product grid "fall perspective" entrance (D-032)

- New `components/motion/useStaggeredReveal.ts`: one IntersectionObserver per grid, batches staggered 100 ms × k with the count restarting per batch, a 0.4 s fade from 200 ms on small screens or coarse pointers, nothing under reduced motion; each product id plays once per mounted grid.
- `ProductGrid.tsx`: the `<ul>` has `perspective: 1300px`; each `<li>` (`data-reveal-key`) holds a wrapper that falls from `translateZ(400px) translateY(300px) rotateX(-65deg)` at opacity 0 over 0.75 s ease-in-out. `ProductCard.tsx`: the `ImageReveal` entrance and the `order` prop were removed. This supersedes "image reveals on product cards" in the 2026-11-17 motion entry.
- Verified in headless Chrome on `/fr/shop` with the product list repeated to 16 items in the browser only: at 1440 × 900 the first 8 items cascade 100 ms apart and later rows restart at 100 ms; at 390 × 844 (touch) all items fade together with no transform; under reduced motion no item is ever hidden; after scrolling to the bottom every item is at opacity 1 with no inline style; no horizontal overflow at either width.

### 2026-11-19 — Home and empty-state touch-ups

- Removed the empty-state photograph (`empty-tray`): the empty cart, no-results message and 404 page show text only (owner request).
- Home: the brand marquee has no visible title (still named for screen readers) and tighter vertical padding; the story section title is "La boutique OROLOGIO" (AR "بوتيك OROLOGIO").

### 2026-11-19 — Admin stock page as a movements ledger

- Server (`modules/inventory`): `listMovementsSchema` adds `search`, `type` (`z.enum` over the Prisma `StockMovementType`; zod 4's form of `nativeEnum`) and `productId`; `listMovements` builds the `where` from them (OR over SKU, variant and product names FR/AR, note). Movement rows and inventory rows return the product's first image as `product.image` (same `sortOrder` ordering as the admin product list); movement rows return `variant.stockQuantity`. Adjustments unchanged (atomic, never below zero, `MANUAL_ADJUSTMENT` with actor). 3 new tests (search by SKU, product name and note; product and type filters with stock and thumbnail; pagination meta) — 93 server tests pass against the local database.
- Client: `fetchStockMovements({ page, search, type, productId }, signal)` returns `{ movements, meta }` with the API's default page size; `adjustStock` returns the updated variant and movement; the inventory loader calls only `fetchStockMovements`, and the route skips refetching when only `?adjust` changes. `AdminInventoryPage.tsx` is the movements table (product with thumbnail and link, date, type dot linked to the order, signed variation, current stock with the low-stock hint, note and author) with the products page's filter bar, count line, empty state and pagination; the per-variant table and the "Derniers mouvements" section are gone. New `features/admin/inventory/AdjustPanel.tsx` (SKU combobox with 250 ms debounce, 2-character minimum, abortable requests, arrow/Enter/Escape; picked-variant summary with "Changer"; signed quantity with live "Nouveau stock" preview; note; the existing messages) and `movements.ts` (types, dots, `LOW_STOCK`). `Input` accepts a `ref`.
- i18n FR/AR: new `close`, `movementsSearchPlaceholder`, `movementsResults`, `variantPicker*`, `variantSearching`, `stockShort`, `changeVariant`, `currentStock`, `newStockPreview`, `newStockNegative`; removed `lowStockOnly`, `recentMovements`; `quantity`, `note`, `noteColumn` and `filteredByProduct` reworded. The count line uses its own `movementsResults` ("{count} mouvement(s)") because the products page's `results` reads "produit(s)".
- Verified in headless Chrome as a temporary admin (deleted afterwards): panel toggle with `aria-expanded`, `?adjust=1`, focus to the SKU field and back to the toggle; keyboard pick; +5 then −5 add two rows at the top and the stock column and picked stock follow; −(stock + 1) shows the negative preview and the "Refusé" error; type and search filters keep the panel open; the product editor's "Ajuster le stock" link filters the table and shows the notice; `/ar` is RTL with no overflow; 390 px has no page overflow (the table scrolls inside its box). The local ledger now holds those four test movements (net stock change 0, author cleared). Not exercised: more than one page of movements.

### 2026-11-19 — Admin Save enabled only after a change

- New `features/admin/useFormDirty.ts`: snapshots a form's named, enabled controls (including controls joined with `form="…"`; file inputs excluded, since images upload on their own) when the page opens, re-checks on every `input`/`change`, and accepts an extra snapshot for state outside the form. Changing a field back to its saved value disables Save again.
- `AdminFormActions` takes `dirty`; when it is false the Save button is disabled and, if the page gives no hint of its own, the bar says "Aucune modification à enregistrer." / "لا توجد تعديلات لحفظها." (new `admin.noChanges`).
- Applied in edit mode only (create pages keep Save enabled): product (fields on the bar form; variants and images keep their own buttons), category, brand, attribute (value rows compared in order, so reordering counts), Boutique settings (the baseline resets after a successful save), Pages and each delivery-fee row with a saved rate.
- Verified in headless Chrome as a temporary admin (deleted afterwards): Save disabled on load, enabled after typing, ticking a category, changing the brand, editing or reordering an attribute value, and disabled again after undoing; a new category keeps Save enabled; Boutique is disabled again after saving. Not exercised: the Pages editor on an existing page (none exist locally).

### 2026-11-19 — Delivery fees as a products-style table

- `pages/admin/AdminDeliveryPage.tsx` rewritten: the table now lists only configured wilayas, styled like the products table (formatted fees, `—` for no stop desk, status dot Active/Inactive, Edit / Delete actions). The 58-row grid of inputs is gone.
- "Ajouter une wilaya" / "إضافة ولاية" opens a panel to pick one of the unconfigured wilayas with its fees and active flag (`PUT /admin/delivery-rates/:code`); the button is disabled once all 58 are configured. Delete asks for confirmation (`DELETE`), so the wilaya returns to the add list.
- Edit is inline, one row at a time; Save stays disabled until a value differs from the saved rate (amounts compared numerically, so `600` = `600.00`), and Cancel restores the read-only row.
- New FR/AR strings in `adminDelivery`. No server change.

### 2026-11-19 — Indicative delivery fees for all 58 wilayas

- `server/prisma/seeds/delivery-rates.json` + `prisma/seed-delivery-rates.ts` (`pnpm --filter server db:seed:delivery`): idempotent upsert through `delivery.service.upsert`, validated with the admin schema; each row's `nameFr` must match the reference name for its code.
- Source: the public indicative table at dropdz.space/livraison-algerie (2026; carrier and origin wilaya not stated; Oran is the cheapest destination, so likely not shipped from Alger). Its codes 49–58 do not follow the official numbering, so rows were matched by name. In Salah had no stop desk in the source; it was given 600 DA (same as Adrar and Tamanrasset) on 2026-11-22. Home 450–1 700 DA, stop desk 250–1 100 DA.
- Run on the local database: 57 created, 1 updated (an existing rate was overwritten); read back 58 rates, all active. Real carrier prices (e.g. Yalidine contract from Alger) still to be confirmed by the owner.

### 2026-11-19 — 69 wilayas (D-033)

- `server/src/lib/wilayas.ts` gains codes 59–69 (FR/AR names); admin/public delivery endpoints and order validation follow the list length. Checkout schema accepts 1–69; delivery test expects `WILAYA_COUNT`.
- Seed: the 11 new wilayas copy the indicative fee of the wilaya they were split from; re-run on the local database.
- Note: `delivery.test.ts` uses wilayas 57 and 58 as fixtures and deletes their rates before and after it runs; re-run `db:seed:delivery` after the server tests.

### 2026-11-19 — Two sales channels: website and boutique (D-034)

- Decision D-034 recorded (supersedes D-008, D-020, D-024; amends D-009 and D-023's WhatsApp bullet). `AGENTS.md`, `PROJECT.md` (§2, §3, §4.3, §4.6, §5.4, §6), `ARCHITECTURE.md` (schema, lifecycle, API, §8), `PRODUCT.md`, `DESIGN.md` and `CLAUDE.md` updated.
- Data: the database held no orders at all (so no `WHATSAPP` order) when checked. Migration `20261119150000_sales_channels_boutique` (generated with `prisma migrate diff`, since `migrate dev` refuses non-interactive shells, applied with `migrate deploy`): `OrderSource` WEBSITE | BOUTIQUE, `PaymentMethod` + CASH, CARD, `DeliveryType` + IN_STORE, `StockMovementType` + BOUTIQUE_SALE, `Order.discount`, nullable customer/delivery snapshots, and three CHECK constraints (website orders keep every delivery field; IN_STORE ⇔ BOUTIQUE; 0 ≤ discount ≤ subtotal). `migrate diff` against the schema is empty afterwards.
- Part A, WhatsApp ordering removed: product and cart order actions, `lib/whatsapp.ts` and its test, the `whatsapp` dictionary section and related keys (FR + AR), `Button`'s `whatsapp` variant and `ExternalButtonLink`, the admin WhatsApp order page and `POST /admin/orders`. The home trust item "Commande par WhatsApp" became a contact item "Conseil sur WhatsApp" with an "Écrire sur WhatsApp" link (shown only when the number is set). Footer WhatsApp contact link kept. Checkout's "no rates" message no longer sends customers to WhatsApp.
- Part B, server: new `modules/boutique` (`GET /admin/boutique-sales/variants`, `POST /admin/boutique-sales`). One transaction: active variants priced from the database, stock checked then decremented with the row-locking conditional update shared with confirmation (`decrementStock` now takes the movement type and actor), discount checked against the subtotal, order created DELIVERED / IN_STORE / fee 0 with history and `BOUTIQUE_SALE` movements; `clientRequestId` idempotency including concurrent retries. Lifecycle per channel (`allowedTransitions(source, status)`): a boutique sale can only be cancelled, which restores stock once. Website order creation is now website-only and refuses missing delivery details in the service as well as the schema.
- Dashboard: revenue for today (Algiers midnight), 30 days and all time, per channel, boutique split by cash/card; revenue = subtotal − discount of DELIVERED orders (website figures unchanged). Orders list: channel filter (Site web / Boutique), payment method per row, anonymous boutique customers shown as such.
- Admin search fix found by the new tests: an order-number search no longer matches phones through its digits (phone matching only for phone-like input).
- Client: `pages/admin/AdminBoutiquePage.tsx` (scan + Enter adds an exact SKU, a second scan adds one more, quantities capped at stock, cash/card toggle, discount, optional customer, display totals, confirmation with receipt, "Nouvelle vente", "Imprimer le reçu"), print CSS `.print-receipt` (76 mm, receipt only), nav link "Vente boutique" / "بيع في المتجر", order detail for boutique sales (payment, discount, refund-only status with its own hint), dashboard channel toggle (in the URL) and cash-check card, stock ledger type `BOUTIQUE_SALE`.
- Tests: new `boutique.test.ts` (happy path with stock decrement and movements, optional customer and phone validation, client prices/COD/discount bounds refused, insufficient stock and inactive variant, idempotent retry sequential and concurrent, last-unit race, refund-only lifecycle restoring stock, variant lookup, auth and Origin check); `orders.test.ts` proves website orders still require every customer/delivery field (schema, service, database CHECK); `admin-orders.test.ts` uses website orders and checks the removed endpoint (404) and the old `WHATSAPP` filter (400); `dashboard.test.ts` covers per-channel and cash figures and the Algiers day start.
- Verified in headless Chrome against the local API with a temporary admin and product (all removed afterwards; the database is back to 0 orders): scan + Enter, search by name, quantity bump, discount, card, sale recorded, receipt text and print rendering, order detail offering only "Annulée", dashboard Boutique filter, orders list filter, Arabic RTL at 390 px without horizontal overflow, home contact item.

### 2026-11-22 — Admin image changes saved with the Save button (D-035)

- Cause: `ProductImagesField`, `CategoryImageField` and `BrandImageField` called the image endpoints from their own handlers whenever a saved record was given (the create pages already staged files), and `useFormDirty` skips file inputs, so Save stayed disabled for an image-only change. This replaces the "saved at once" behaviour noted in the D-029 and "Save enabled only after a change" entries above.
- New `features/admin/catalog/imageDraft.ts`: the gallery draft (saved images and new files with object-URL previews, removed images kept in place, variant links), its dirty snapshot, edit helpers, and `applyProductImages` (delete → upload with `variantId` → link → reorder with the uploaded ids, skipped when uploads already land in order; stops at the first failure and returns what is still pending); `ImageChange` + `applyImageChange` for the category picture and brand logo; `imageErrorKey` maps 503/409/upload errors to the existing messages.
- The three fields are now controlled and send nothing; the pages own the drafts, pass them to `useFormDirty` as `extra`, apply them after saving the fields, show a progress label on the product page, and on a failure stay open with the error, `reset('')` (new optional `reset(extraBaseline)`) and revalidate so only the unsent changes keep Save on. Save is disabled while saving and while product data reloads. The `window.confirm` prompts before an image or logo removal are gone: a removed product image is shown dimmed with "Rétablir"; a category/brand change shows a pending line with "Annuler la modification". Create pages still stage and upload after creation, through the same field.
- Strings (FR + AR): `imagesHintEdit` and `editBarHint` no longer say images save on their own; new `imageNewBadge`, `imageRemovedBadge`, `imageRestore`, `imageUndo`, `categoryImageChangePending`, `categoryImageRemovePending`, `brandLogoChangePending`, `brandLogoRemovePending`; removed the unused `categoryImageSaved/Removed/ConfirmRemove` and `brandLogoSaved/Removed/ConfirmRemove`.
- Verified: `pnpm check` passes (format, lint, typecheck; client 36 tests including 14 new in `imageDraft.test.ts`, server 104 against the local database). Headless Chrome on the running Vite dev client with a mocked admin API recording every write (41 checks): on each edit page Save is off on load, turns on for an image-only change and off again after undoing it, no request is sent before Save or when leaving without saving, Save sends `PATCH` fields then delete, upload, link, reorder (`["s1","i2"]`) in that order, a 503 keeps the page open with the "uploads not configured" message and the file pending, and the retry uploads it; no confirm dialog appears; the create page still stages. Not verified against the real API with a signed-in session (creating a temporary admin was not permitted in this session), and not with real Cloudinary uploads.

### 2026-11-22 — Admin sidebar: pinned account block and collapsible rail

- `features/admin/AdminLayout.tsx`: from `lg` the aside is a full-height flex column: header (wordmark, title, toggle), the nav as the only scrolling part (`flex-1 min-h-0 overflow-y-auto`, thin scrollbar), and the account block pinned at the bottom (`shrink-0`, top border, white). On a 1280×600 screen the nav scrolls while header and account block stay put. Below `lg` nothing changed: the menu button opens the nav with the account block under it.
- Collapse toggle (`PanelLeftClose` / `PanelLeftOpen`, mirrored in RTL; `aria-expanded`, `aria-controls="admin-sidebar"`, label "Réduire le menu" / "Agrandir le menu", "طيّ القائمة" / "توسيع القائمة", new `admin.collapseSidebar` / `admin.expandSidebar`). Collapsed: a 4.5 rem rail with an "O" mark (OROLOGIO for screen readers), icon-only links with `aria-label` and `title`, the active item still forest with the champagne edge. Account block in the rail: name and "Connecté en tant que" hidden, logout as an icon button, and the language link kept in a compact form ("AR" / "FR", full accessible name and tooltip) — `LanguageSwitcher` gained a `compact` prop that only applies from `lg`.
- Icons: Tableau de bord `LayoutDashboard`, Vente boutique `ScanBarcode`, Commandes `ShoppingBag`, Produits `Watch`, Catégories `FolderTree`, Marques `BadgeCheck`, Attributs `SlidersHorizontal`, Stock `Boxes`, Frais de livraison `Truck`, Boutique `Settings`, Pages `FileText`, Voir le site `Store`.
- The choice is stored per browser under `orologio.admin.sidebar` (`collapsed` / `expanded`), read in the `useState` initialiser (no flash) and written on toggle, both in try/catch; default expanded; blocked storage still renders and toggles. Only the width animates (200 ms, ease-out), none under reduced motion. Nav links use an inset focus ring (a ring outside would be clipped by the scrolling nav), champagne on the active item.
- No decision or design doc described the admin shell, so no D-number; no server change.
- Verified: `pnpm check` (format, lint, typecheck, client 36 tests; server 104 tests, see the note below). Headless Chrome on the Vite dev client with a mocked admin API, 52 checks: 256 px / 72 px widths, sidebar left in FR and right in AR, no horizontal scroll, account block flush with the bottom at 1440×900 and 1280×600, nav scrolled to its end with header and account block unmoved, toggle `aria-expanded` and labels, rail links ≥ 40 px with `aria-label` = `title`, language and logout 40×40 in the rail, collapsed state survives a reload in both languages, Tab order toggle → 11 items → Voir le site → language → logout → main with a visible 2 px ring on each, 390 px menu closed by default and opening with labels and the account block (also with the rail stored), reduced motion removes the transition, blocked `localStorage` falls back to expanded. Screenshots reviewed (a first run showed the rail header off-centre, fixed). Not checked on real devices or with a real signed-in session.
- Note: one `pnpm check` run had 2 server failures (a Prisma error and a 404 in DB-backed tests) with no server code changed; the server suite passed 104/104 on two reruns, matching the known shared-database flakiness listed in TASKS.

### 2026-11-22 — Admin sidebar buttons: collapse toggle and phone menu

- Both header buttons share one style: a square with a hairline `line` border on white that turns forest with an ivory fill on hover and presses to 95 % on click (150 ms; still under reduced motion), like the image-field buttons.
- Desktop toggle: one `ChevronsLeft` that turns 180° with the sidebar (200 ms) instead of swapping panel icons, mirrored in RTL, and nudges 2 px toward the way the sidebar will move on hover. Labels, `aria-expanded` and `aria-controls` unchanged.
- Phone menu button: 44 px; menu and close icons cross-fade and turn into each other; its label now switches to "Fermer le menu" / "إغلاق القائمة" when open (it always said "Ouvrir le menu"; new `admin.closeMenu`); Escape closes the menu and returns focus to the button.
- Fixes found while checking: the desktop toggle showed on phones (the shared `inline-flex` beat `hidden`; display classes now sit on each button); the rail's "O" took the Arabic display face in `ar` (now `dir="ltr"` like the wordmark).
- Verified: `pnpm check` passes (client 36, server 104). Headless Chrome with a mocked API, 63 checks (the 52 sidebar checks plus: 44 px menu button, label switch and icon cross-fade, Escape and focus return, hover border/fill and chevron nudge, press scale, chevron at 180° collapsed and back, no transitions under reduced motion) in FR and AR; zoomed screenshots reviewed. Hover was checked by starting Chrome with a mouse pointer type (`--blink-settings=primaryHoverType=…`), because headless Chrome reports `hover: none` and Tailwind only applies `hover:` under `(hover: hover)`.

### 2026-11-22 — Storefront menu: Accueil · Boutique · Genre · À propos (D-036)

- New `components/layout/storeNav.ts`: `buildStoreNav(locale, label, pathname, search)` returns the four items with `aria-current` worked out from the URL (rules in D-036); the selected gender uses the shop's own `attributeFiltersFromSearchParams`, so `?gender=men,women` or a repeated parameter counts as several values. `NavItem` (moved here from `MobileNav`) gains `children`.
- New `components/layout/NavDropdown.tsx` (desktop): Genre button with a turning chevron and a Framer Motion panel (opacity + 6 px, 180 ms, none under reduced motion) under the header, aligned to the button's start edge in both directions; a transparent top padding bridges the header so the pointer never crosses a gap. Closes on Escape (focus back to the button), outside pointer down, focus leaving, and any navigation (location key). Panel links: forest text and a champagne dot when current, inset focus ring.
- `Header.tsx` renders the items from `buildStoreNav` (links with `aria-current`, the dropdown for Genre); language switcher and cart unchanged. `MobileNav.tsx`: Genre is an accordion section (56 px button, 44 px indented links), open by default when a gender is selected; tapping a link closes the drawer. `.link-draw` also keeps its underline for `aria-current="true"` (Boutique on category and product pages).
- Strings (FR/AR): `nav.gender`, `genderMen/Women/Unisex/Kids`, `about` (À propos / من نحن, as in the footer).
- Tests: `storeNav.test.ts` (5, links in both locales and every current-page rule) and `Header.test.tsx` (11, jsdom + Testing Library: open/close on click, Escape returns focus, outside click, hrefs in FR and AR, Boutique highlighted and Genre never on `/fr/shop`, `/fr/shop?gender=women`, `/fr/shop/montres-sport`, a product page, Femme `aria-current` on `?gender=women`, the mark following a URL change and the panel closing on it). Vitest now also runs `*.test.tsx`; component tests opt into jsdom with a file comment. New dev dependencies: `jsdom` 27.4.0 (31.x needs Node 22), `@testing-library/react` 16.3.3, `@testing-library/dom` 10.4.2.
- Verified: `pnpm check` passes (format, lint, typecheck, client 52 tests, server 104). Headless Chrome on the Vite dev client against the local API, 76 checks in FR and AR: bar order and the unchanged language switcher and cart; hover opens, moving into the panel keeps it open, leaving closes it after the delay; a click keeps it open; each gender link opens `/:locale/shop?gender=…` with that value ticked in the shop's filter panel and the list filtered (local data: 1 Mixte product, the others show the empty message), Boutique the only highlighted bar item and only that gender marked in the panel; Boutique highlighted on a category and a product page; keyboard Tab to Genre with a 2 px ring, Enter opens, Tab through the four links, Shift+Tab back, Escape closes and refocuses, tabbing past the last link closes it; panel under the header, aligned to the start edge, no horizontal scroll; reduced motion shows the panel at once; at 390 px the drawer shows the four items, the accordion opens with indented 44 px links, tapping one closes the drawer and filters, and reopening shows Genre open with the gender marked. Screenshots reviewed.
- Note: the local database has no published ABOUT page, so À propos (`/:locale/pages/ABOUT`) shows the existing "Page introuvable" page until it is published in admin. The request said `/pages/about`; the link uses the upper-case key like the footer, because the pages API rejects lower-case keys (400).
- Follow-up (same day): the Genre button sat 2 px higher than the other items. `.link-draw` gives the links a 2 px bottom padding in place of `py-1`'s 4 px, while the button kept `py-1` around its `link-draw` label, so its box was 4 px taller and, centred in the bar, its text rose 2 px. The button now uses `pt-1` (same 26 px box, text at the same height in FR and AR, measured), and the panel's top bridge went from `pt-6.5` to `pt-7` so it still meets the header's bottom line. Browser suite rerun: 76/76.

### 2026-11-22 — FAQ questions, formatted information pages and drafted content (D-037)

- Server: `FaqItem` model (migration `20261122101815_faq_items`, created and applied with `db:migrate`); new `modules/faq` (router, service, schemas, test) with `GET/POST /admin/faq`, `PUT/DELETE /admin/faq/:id`, `PUT /admin/faq/reorder`; the public FAQ page returns `faq` (published questions in order) only while published; `PUT /admin/pages/FAQ` accepts an empty intro, other pages still need content (400); new public `GET /pages` (published keys and titles). `modules/pages/pages.seed.ts` + `prisma/seed-pages.ts` (`db:seed:pages`) and `prisma/seeds/pages.json` (6 pages, 15 questions, FR/AR).
- Seed run on the local database: 5 pages created unpublished, SHIPPING kept (the owner's existing published text was not touched), 15 questions created (9 published, 6 hidden because they still contain a marker); a second run created nothing.
- Client: formatting subset parsed in `features/info/content.ts` and rendered by `RichContent.tsx` (React elements only; unsafe links become text; leftover `[À compléter …]` markers highlighted). `InfoPage` redesigned (date, "Sur cette page" for 3+ sections, links to other published pages, plain-text meta description); `/pages/faq` (lower case) now works. FAQ: `FaqList` (search ignoring case, accents and Arabic letter variants; accordion; `#q-<id>` deep links; contact block from settings; FAQPage JSON-LD). Shipping: `DeliveryFees` table with wilaya search.
- Admin Pages screen: formatting hint and "Aperçu" (same renderer), FAQ intro fields, `FaqEditor` (rows with status, draft badge, move up/down, delete with confirmation, add; FR/AR side by side; field errors), all sent by the one Save button (`faqDraft.ts`: delete, create, update, then reorder only when needed; stops at a failure and keeps the rest pending), draft badges on tabs, a confirmation when a save newly shows marked text to visitors, and an unsaved-changes guard (new `useUnsavedChangesGuard`: other routes, language switch, reload; plus tab switches). Drag and drop was not added (arrows only). Found while checking: the editor lost its "Enregistré." message when it remounted after a save (also before this change), and the form overflowed at 390 px with long questions; both fixed.
- Tests: server `faq.test.ts` (auth on every admin route, CRUD, validation, reorder valid/mismatched/duplicate/unknown, FAQ intro optional, public FAQ order and unpublished page, seed idempotent and not overwriting) and reworked `pages.test.ts` (also takes the page checks from `settings.test.ts`). Each file now owns distinct page rows and restores them with their `updatedAt`, which removes the known FAQ race between `pages.test.ts` and `settings.test.ts`. Client: `content.test.ts`, `RichContent.test.tsx`, `FaqList.test.tsx` (aria, keyboard with user-event, hash, search, JSON-LD), `faqDraft.test.ts`. New dev dependency `@testing-library/user-event` 14.6.1.
- Verified: `pnpm check` (format, lint, typecheck, client 77, server 113; one run had an intermittent `products.test.ts` failure on variant order that passed on two reruns, unrelated). Headless Chrome on the dev client, 93 checks in FR and AR at 1440 and 390: every page (FAQ, ABOUT, SHIPPING with the real fee table of 62 active wilayas, RETURNS, PRIVACY, TERMS) with title, date, table of contents (sticky beside the text at 1440, inline at 390), other-pages row, no raw markup, no horizontal scroll; FAQ keyboard, search with empty state, deep link, JSON-LD, contact block from the real settings; reduced motion; admin preview, publish confirmation, tab-switch guard, field errors, and the Save sequence. The drafted pages were served as published through request interception (they are unpublished locally) and the admin API was mocked (no admin login available in this session); SHIPPING, settings and delivery rates came from the local API.
- CONTACT page (PROJECT §4.7): not added. Recommendation: keep contact details in the footer and the FAQ block for now; add a CONTACT key only if the owner wants a page with opening hours, a map and the boutique photo, since it would mostly repeat settings data.
- Content still owed by the owner: every `[À compléter : …]` / `[يُستكمل: …]` marker (delivery delays and carrier, failed delivery, parcel check, return period, conditions and costs, refunds, warranty, authenticity, boutique address and hours, story, legal identity, RC/NIF, data retention, applicable law), then a review of the drafted wording and publication.
- Follow-up (owner request, same day): the "Contient des éléments à compléter" badge is removed from the admin (page tabs, page editor, FAQ rows; `PlaceholderBadge` and its string deleted); the publish confirmation and the highlighted markers in Aperçu stay. The SHIPPING page was rewritten in FR and AR from the owner's own facts (delivery times by zone, the call or message at shipping, the 48-hour window for a wrong or faulty watch) plus what the site does (home or pick-up point, fees and the table, confirmation call, cash on delivery); its Arabic version was in French before. Updated on the local database (still published) and in `seeds/pages.json`. No marker left in it.
- Follow-up (owner request, same day): the footer "Informations" column links only published pages. The layout loader also loads `GET /pages` (on failure no page link is shown rather than links that could lead to "Page introuvable"); the column is hidden when no page is published. New `Footer.test.tsx`. Checked against the local API: only "Livraison" / "التوصيل" is listed while the other pages are unpublished. The header's "À propos" link is unchanged (D-036 keeps it even when the page is unpublished).
- Follow-up (owner request, same day): "À propos" is also hidden from the header bar and the mobile drawer until the ABOUT page is published (D-036 amended). `buildStoreNav` takes `aboutPublished`; `Header` receives the published page keys from the layout. Tests updated (`storeNav.test.ts`, `Header.test.tsx`). Checked against the local API, FR and AR, 1440 and 390: the menu shows Accueil · Boutique · Genre while ABOUT is unpublished.
- Follow-up (owner request, same day): the header photograph is removed from the About page (`InfoPage.tsx`; the unused `images.about` alt text removed in FR and AR). The files `client/public/images/about-header-*.webp` are kept (the generated `site-images.ts` still lists them); delete them and rerun `scripts/optimize-images.py` if the photo will not come back.

### 2026-11-22 — Demo watch catalog seed

- Source: `client/public/watches/<men|women|mixte>/<folder>/` — 33 folders, 128 JPEG/PNG files, no stray or non-image files; `mixte/` is empty, so there are no unisex demo products. Each folder is one product; its files, in natural order, are the gallery.
- Data: `server/prisma/seeds/demo-products.json` (one entry per folder: folder, ordered image files, gender, slug `demo-…`, FR/AR names, 2–3 sentence FR/AR descriptions ending with the folder's reference, categories, attribute values, featured flag, one default variant `DEMO-M-001`…`DEMO-W-016`, price in DZD, stock 3–12). Written from the photos only: specifications appear only when printed on the dial or caseback (water resistance on 6 products); movement and case size are left empty because no photo shows them; display is Analog for all. Every product has `brandId: null`: the photos show Viceroy, Sandoz, Claude Bernard, Rodania, Cobra Paris, Mark Maddox and Yves Bertelin, none of which is in the brands table. Featured: 2 men, 2 women. Arabic descriptions wrap the reference in LRI/PDI so "81393-57" is not displayed as "57-81393".
- Script: `server/prisma/seed-demo-products.ts` (`pnpm --filter server db:seed:demo-products`). Validates the file with zod (folder ↔ gender, SKU format and letter, one default variant, unique slugs/folders/SKUs, files exist, ≤ 5 MB, sniffed JPEG/PNG/WebP), resolves categories, brands and attribute values by slug and stops listing any that are missing. Products upserted by slug, variants by SKU (stock written only when a variant is created), categories and attribute values replaced only when they differ, so an unchanged file writes nothing. Images go to Cloudinary under `CLOUDINARY_FOLDER/<productId>/<file-name>` (`uploadImage` gained an optional fixed name, `publicIdFor`); that id is how a rerun recognises an uploaded image. One interactive transaction per product; on failure the images uploaded for it are deleted. Without Cloudinary credentials it stops (no local `/watches/…` URLs). `--reset` deletes `demo-*` products and their Cloudinary images, refusing if any is in an order item.
- `slugify` now spells out "œ"/"æ" ("cœur" gave "c-ur"); new `src/lib/slug.test.ts`.
- Verified on the local database with real Cloudinary: first run 33 created, 128 images uploaded (2 min 20 s); second run 33 unchanged, 0 uploads; after a change to the Arabic descriptions 33 updated, 0 uploads, then unchanged; `--reset` deleted 33 products and 128 images and left `montre-demo` alone; reseed and rerun as above. `GET /products?gender=men` 17, `women` 16, `unisex` 1 (the existing `montre-demo`), `featured=true` the 4 demo products; product detail with categories, attributes and 4 Cloudinary images (HTTP 200); `GET /attributes?gender=men` counts. Product page `/fr/product/…` and `/ar/product/…` checked in headless Chrome (gallery, price, stock, description, category chips, RTL). `pnpm typecheck`, `lint`, `format:check`, `test` (client 81, server 117) pass; the seed script itself is outside the server tsconfig (`include: ["src"]`) and was typechecked with a temporary config.
- For the owner to review: genders follow the folders, but several photos look like the other gender's models (in `men/`: the Rodania mother-of-pearl moon dial `ref-2510625`, the Mark Maddox `ref-mm0020-05`, and Viceroy pieces delivered with a "Penélope Cruz collection" card; in `women/`: the Sandoz multifunction `ref-81465-57`); prices are illustrative; adding the seven brands to the brands table would let the products carry them. The photos in `client/public/watches/` (20 MB) are not committed and are also served by the Vite build as long as they stay in `public/`.

### 2026-11-22 — One curated home section and a "Nouveau" badge (D-038)

- Home: the "Nouveautés" section and `newArrivals` are removed from `homeLoader` (`app/router.tsx`) and `HomePage.tsx`. "Sélection" now gets `selection` from `loadHomeSelection` (`features/catalog/home-selection.ts`): featured products (up to 8), or, when none is featured, the newest published ones (up to 8); the second request is made only in that case. Under the grid, a centred "Voir les nouveautés" / "عرض أحدث الساعات" `link-draw` link to `/:locale/shop?sort=newest`; "Voir tout" stays beside the heading. The brand band comment now says it follows the collections.
- Cards: `ProductCard` shows "Nouveau" / "جديد" (forest ground, ivory text, same size and corner as "Épuisé") when `isNewProduct(product.publishedAt)` (`features/catalog/new-product.ts`, `NEW_PRODUCT_DAYS = 30`, inclusive; null or unreadable dates are not new; future dates are). At most one badge per card; out of stock wins.
- Strings: `home.newArrivals` removed (no other use); `home.viewNewArrivals` and `product.newBadge` added in FR and AR.
- Tests: `new-product.test.ts` (today, 30 days exactly, 30 days + 1 ms, 31 days, null/undefined/empty/invalid, a future date, default `now`) and `home-selection.test.ts` (featured only, one request; no featured → newest with the signal passed on; empty catalog; size 8).
- Docs: D-038 added; pointer notes on D-017, D-026 and D-032; DESIGN.md product card badge rule; TASKS.
- Verified: `pnpm format`, `pnpm lint`, `pnpm typecheck`, `pnpm test` (client 92, server 117 against the local database) pass. Headless Chrome against the local dev servers (33 demo products, all published today, 4 featured): home FR/AR at 1440 and 390 (sections: hero, Sélection with 4 cards, Collections, story; link to `?sort=newest`; badge on the left in FR and on the right in AR; no horizontal scroll), shop FR 1440 and AR 390 (12 badges each). With intercepted API responses: no featured product → 8 newest cards in "Sélection"; two products out of stock → "Épuisé" only on those two. The brand band was not on screen because no local brand has a logo. Not checked: a product older than 30 days in the browser (none in the local data; covered by the unit tests).
- Follow-up (owner request, same day): "Sélection" moved under the Collections ring (order: hero, trust strip, divider band, Collections, Sélection, brand band, story), and the "Voir les nouveautés" link under the grid removed with its `home.viewNewArrivals` string (FR/AR). D-038, D-026 note, `IMAGE_PLAN.md` (divider band now follows the trust strip) and TASKS updated.

### 2026-11-22 — Featured products: admin filter and limit of 8 (D-039)

- Server: `adminListProductsSchema` accepts `isFeatured`; `listAdmin` filters on it and returns `featured: { count, max }`. `assertFeaturedSlot` (advisory lock, then count) runs in `create` when `isFeatured` is true and in `update` only when a product not yet featured becomes featured; refusal is `AppError(409, 'FEATURED_LIMIT', …, { max: 8 })`.
- Client: `ProductListQuery` gains `isFeatured` and `pageSize`, new `FeaturedSlots` type; Produits page "Mise en avant" select and counter ("· limite atteinte" when full); product edit loader fetches the slots (`pageSize=1`); the checkbox is disabled with a hint when full, otherwise shows the count; `useAction` maps API error codes to messages (`codes`), used for `FEATURED_LIMIT`. `Checkbox` labels look disabled (muted, not-allowed cursor) when their input is. Strings in FR and AR.
- Tests: server `products.test.ts` adds a limit test (fill to 8, 9th refused on create and update with `FEATURED_LIMIT`, editing a featured one still allowed at the limit, `isFeatured=true|false` filters, freeing a slot lets another in). The file now sets aside products featured outside it in `beforeAll` and restores them in `afterAll`, so the count is predictable on a database with real featured products.
- Verified: `pnpm format`, `lint`, `typecheck`, `test` (client 92, server 118). Headless Chrome with a temporary admin user (deleted afterwards) against a fresh API instance on :4001, because the running `tsx watch` dev server on :4000 had stopped reloading (it still served the code from before; restart `pnpm dev` to pick this change up): list with 4 / 8, `?isFeatured=true` (4 rows, all featured), AR 390 `?isFeatured=false` (none featured), edit page with a free slot (checkbox enabled, "4 / 8"); with intercepted responses, 8 / 8 (checkbox disabled with the hint, FR and AR; list shows "limite atteinte") and a save refused with `FEATURED_LIMIT` (message shown, page stays). The product used was left unfeatured.

### 2026-11-22 — Logo replaces the text wordmark

- Assets: `client/public/brand/orologio-logo-{forest,champagne,ivory}.png` (818×224) and `orologio-mark-{forest,champagne,ivory}.png` (164×175), cut from the supplied `public/logo.jpg` by removing the green background (anti-aliased alpha) and cropping to the artwork.
- Client: `components/ui/Logo.tsx` (`variant`, `mark`, `alt`); used in the header (link keeps its `aria-label`, image `alt=""`), mobile menu, footer, admin sidebar (full logo; mark in the collapsed rail) and admin login, replacing the "OROLOGIO" text. DESIGN.md §2 lists the approved versions.
- Verified: `pnpm --filter client lint`, `typecheck`, `test` (92) pass. Headless Chrome against the Vite dev server with intercepted API responses: shop FR 1280 (header and footer), 390 (header and mobile menu), admin brands page with the sidebar expanded and collapsed, admin login.

### 2026-11-24 — Staff accounts: administrators and sellers (D-040)

- Schema: `UserRole` gains `SELLER`; `User.mustChangePassword` (default false) and `User.lastLoginAt`. Migration `20261124090000_user_roles_seller` (additive).
- Server: `SessionUser` carries `mustChangePassword`; `login()` sets `lastLoginAt` and opens the session through the new `createSession()`. `requirePasswordChanged` (403 `PASSWORD_CHANGE_REQUIRED`). `PATCH /admin/auth/me`, `POST /admin/auth/password` (`passwordChangeRateLimit`, same budget as login, separate counter). `routes.ts`: `/orders` and `/boutique-sales` for ADMIN and SELLER, everything else ADMIN. New `users` module (router, service, schemas, guards, test) at `/admin/users`; safety rules under `pg_advisory_xact_lock(7040001)`. Test helper `testSessionCookie()` opens sessions in the database so tests do not hit the login rate limit.
- Client: `AdminUser.role` is `ADMIN | SELLER` with `mustChangePassword`; `AdminUserRow`, `AdminUserDetail`. Services `fetchUsers`, `fetchUser`, `createUser`, `updateUser`, `resetUserPassword`, `deleteUser`, `updateMe`, `changeOwnPassword`; `adminMe()` shares one in-flight request between the layout loader and the admin-only check. `features/admin/access.ts` (`navForRole`, `landingPath`, `adminOnlyRedirect`, `afterSignInPath`); `adminOnly()` wraps admin-only loaders and sends a seller to `admin/boutique`; `adminLoader` sends a pending password change to `admin/password`. Sign-in goes to the forced change or the role's landing. New pages: Utilisateurs (filters in the URL, role badge, status, pending-password flag, last sign-in), user create/edit (active toggle, reset, delete only without history, localized error codes, own account links to Mon compte), Mon compte, forced password change. Sidebar filtered by role, Utilisateurs item, role and Mon compte in the account block. The boutique sale loader reads the public settings for the receipt. Strings in FR and AR.
- Tests: server `users.test.ts` (15: 401; seller 403 on users/products/settings/dashboard/inventory and 200 on orders and boutique variants; create with email normalisation; duplicate email, short password and CUSTOMER refused; list filters without hashes; edit and EMAIL_TAKEN; 404; delete without history; USER_HAS_HISTORY; PASSWORD_CHANGE_REQUIRED until changed; reset ends sessions; deactivation ends sessions; SELF_CHANGE for deactivate/demote/delete/reset; LAST_ADMIN, with the active-admin count forced to 0 to simulate the two-admin race; demoting another admin). `auth.test.ts` adds `lastLoginAt`, `PATCH /me`, and the password change (wrong current, short, same, other sessions ended, current kept, old password refused). Client `access.test.ts` (nav by role, seller redirect, landing).
- Verified: `pnpm check` (format, lint, typecheck, tests: client 96, server 137 against the local database) passes. Headless Chrome against the running dev servers, FR and AR, with temporary QA accounts deleted afterwards: seller created, first sign-in shows the forced change (orders redirect there; mismatch message), then lands on Vente boutique; seller nav shows only Vente boutique and Commandes; admin-only URLs (`/`, products, users, users/new, settings, inventory, pages) redirect to the boutique; a boutique sale recorded as the seller (through the API from the seller's page) shows the seller's name on the order detail for seller and admin, then cancelled by the seller so the stock is back; deactivating the seller sends their next request to sign-in; own account shows the Mon compte link; duplicate email message; AR: RTL, reset password then forced change, delete without history; 390 px without horizontal scroll (an `sr-only` header label escaped the table's scroll box; fixed with `relative`).
- Local database note: the dev database already held the `variant_barcodes` migration from the unmerged `feat/variant-barcodes` branch, so `prisma migrate dev` asked to reset it. The new migration was written by hand and applied with `prisma migrate deploy` (no reset); `prisma migrate diff` against the schema shows only the barcode table as extra.
