# OROLOGIO — Development Tasks

Statuses: `TODO`, `IN_PROGRESS`, `BLOCKED`, `DONE`.

Do not mark a task DONE until its acceptance criteria have been verified.

## Phase 0 — Requirements and setup

- [x] Confirm guest checkout vs customer accounts. `DONE` 2026-11-15 — guest checkout, accounts later (D-015).
- [x] Confirm product categories, variants, and product data fields. `DONE` 2026-11-15 — variants with own price/stock, many-to-many categories, brand + gender (D-016, D-017). Actual category list and product data still to be supplied by the owner before catalog seeding.
- [x] Confirm delivery fee table and delivery coverage. `DONE` 2026-11-15 — per wilaya, home vs stop-desk (D-019). Fee amounts are entered by the admin before launch.
- [x] Confirm stock decrement/cancellation policy. `DONE` 2026-11-15 — decrement on confirmation, restore once on cancellation (D-018).
- [x] Confirm official WhatsApp number and order-handling process. `DONE` 2026-11-15 — staff record WhatsApp orders in admin (D-020); the number is entered in admin settings before launch (D-021). Superseded 2026-11-19 by D-034: WhatsApp is contact only; channels are website and boutique.
- [x] Confirm policies and contact details. `DONE` 2026-11-15 — supplied by the owner via admin settings before launch; placeholders until then (D-021).
- [x] Confirm Node.js, package manager, TypeScript, and dependency versions. `DONE` 2026-11-15 — see D-014; app dependency versions pinned when each workspace is created.
- [x] Initialize Git repository and root scripts. `DONE` 2026-11-15 — pnpm workspace root, root scripts, `.gitignore`, `.editorconfig`, `.nvmrc`.
- [x] Create client and server applications. `DONE` 2026-11-15 — `client/` (Vite 8, React 19, TS 5.9, Tailwind 4, React Router 7, Framer Motion, Lucide, Zod, Axios) and `server/` (Express 5, TS 5.9, Zod, Helmet, CORS, Pino, Vitest, Supertest). Lint, typecheck, build, and test pass.
- [x] Configure formatting, linting, and environment examples. `DONE` 2026-11-15 — root Prettier (+ Tailwind class sorting), ESLint flat configs with `eslint-config-prettier`, `client/.env.example`, `server/.env.example`. `pnpm check` runs format check, lint, typecheck, and tests.

## Phase 1 — Database and backend foundation

- [x] Finalize ERD and Prisma schema. `DONE` 2026-11-15 — `server/prisma/schema.prisma`, summarized in ARCHITECTURE.md §4.0.
- [x] Configure PostgreSQL connection. `DONE` 2026-11-15 — Prisma 7 + `@prisma/adapter-pg`, `DATABASE_URL` validated in `src/config/env.ts`, client in `src/lib/prisma.ts`.
- [x] Create and verify initial migration. `DONE` 2026-11-15 — `20261115130430_init` applied to the local `orologio` database; 14 tables verified.
- [x] Add centralized configuration and error handling. `DONE` 2026-11-15 — `AppError` + `errorHandler`/`notFoundHandler`; stable `{ error: { code, message, details? } }` envelope; Zod, Prisma P2002/P2025, and body-parse errors mapped; 500s logged, never leaked.
- [x] Add request validation conventions. `DONE` 2026-11-15 — `validate({ body, query, params })` middleware storing typed input in `res.locals.input`, read with `getInput(res)`.
- [x] Add health endpoint. `DONE` 2026-11-15 — `GET /api/v1/health` (liveness) and `GET /api/v1/health/ready` (database check, 503 when down).
- [x] Add automated test setup. `DONE` 2026-11-15 — Vitest + Supertest; 9 tests covering app headers, error envelope, validation, and health (readiness runs against the real database from `server/.env`).

## Phase 2 — Admin authentication and catalog

- [x] Implement admin authentication. `DONE` 2026-11-15 — `POST /admin/auth/login`, `POST /admin/auth/logout`, `GET /admin/auth/me`; DB sessions, Argon2id, hardened cookie, Origin CSRF check, login rate limit, `pnpm db:seed` for the first admin (D-013).
- [x] Implement role-based authorization. `DONE` 2026-11-15 — `requireAuth` + `requireRole('ADMIN')` applied to everything under `/api/v1/admin` except `/auth`.
- [x] Implement category management. `DONE` 2026-11-15 — admin CRUD under `/admin/categories` (slug auto-derived from French name, delete refused when products exist), public `GET /categories` (active only). 7 tests.
- [x] Implement product management (including variants, brand, gender, many-to-many categories). `DONE` 2026-11-15 — admin CRUD under `/admin/products` with variant sub-routes and `/admin/brands`; public `GET /products` (filters: search, category, brand, gender, price range, inStock, featured; sort; pagination), `GET /products/:slug`, `GET /brands`. Publishing requires an active variant; deletes refused when orders reference the product. 10 tests.
- [x] Implement product image upload. `DONE` 2026-11-15 — `POST /admin/products/:id/images` (multipart `image`, 5 MB, JPEG/PNG/WebP/AVIF validated by declared type and sniffed content, max 12 per product), `PATCH …/:imageId` (alt text, sortOrder), `POST …/reorder`, `DELETE …/:imageId` (removes from Cloudinary). Returns 503 until Cloudinary credentials are configured. 4 tests with Cloudinary mocked.
- [x] Implement inventory management. `DONE` 2026-11-15 — `GET /admin/inventory` (search, low-stock threshold), `POST /admin/inventory/adjustments` (signed, atomic, never below zero, recorded as `MANUAL_ADJUSTMENT` with actor), `GET /admin/inventory/movements`. 2 tests.
- [x] Add catalog API tests. `DONE` 2026-11-15 — 23 catalog tests across categories, brands, products, inventory, and images (42 tests total). Real Cloudinary upload smoke-tested by the owner from the admin on 2026-11-16 (owner-reported success).

## Phase 3 — Public storefront

- [x] Implement localization and RTL/LTR foundations. `DONE` 2026-11-15 — locale-prefixed routes, typed FR/AR dictionaries with parity test, `lang`/`dir` on `<html>`, Arabic typeface, logical CSS, DZD formatting (D-022).
- [x] Implement shared layout, header, and footer. `DONE` 2026-11-15 — skip link, sticky header with category navigation, accessible mobile drawer (dialog, Escape, focus trap), language switcher, footer fed by public store settings, loading bar on navigation.
- [x] Implement homepage. `DONE` 2026-11-15 — hero, trust strip (COD, WhatsApp, delivery), featured selection, collections, new arrivals, editorial section. (New arrivals grid replaced on 2026-11-22 by the "Nouveau" badge, D-038.) Hero/story copy is placeholder for owner review.
- [x] Implement catalog and category pages. `DONE` 2026-11-15 — `/shop` and `/shop/:categorySlug` with category chips, grid, empty state, pagination; unknown category → 404.
- [x] Implement search, filters, and sorting. `DONE` 2026-11-15 — URL-driven search, brand, gender, price range, in-stock, sort; collapsible filters on mobile.
- [x] Implement product detail and gallery. `DONE` 2026-11-15 — gallery with thumbnails, variant selector (radio semantics, per-variant price), stock badge, description, categories, related products. Quantity/add-to-cart/WhatsApp actions arrive in Phase 4.
- [ ] Implement responsive states and accessibility checks. `IN_PROGRESS` — code-level: semantic landmarks, labels, focus-visible, aria-live result count, reduced motion, keyboard-accessible drawer; responsive grids at 2/3/4 columns. Not yet verified in real browsers/devices (no browser available in this session) — do with Phase 7 QA.

## Phase 4 — Cart, checkout, and WhatsApp

- [x] Implement cart behavior. `DONE` 2026-11-15 — localStorage guest cart (`features/cart`), header badge, quantity stepper, cart page with server revalidation of prices/availability via `POST /orders/quote` (price-changed, insufficient-stock, unavailable states).
- [x] Implement delivery-rate configuration and lookup. `DONE` 2026-11-15 — 58-wilaya reference list, admin `GET/PUT/DELETE /admin/delivery-rates/:wilayaCode` (fees only; names from the reference), public `GET /delivery-rates` (active only). Fee amounts still to be entered by the owner.
- [x] Implement Algerian checkout validation. `DONE` 2026-11-15 — server + client validation: Algerian phone normalization (mobile/landline, +213/00213), wilaya 1–58 with an active rate, stop-desk only where a fee exists, commune/address lengths, strict schemas.
- [x] Implement server-side order total calculation. `DONE` 2026-11-15 — `POST /orders/quote` re-prices from the database (Decimal), adds the delivery fee, returns subtotal/fee/total; the browser never computes authoritative totals.
- [x] Implement transactional website COD order creation. `DONE` 2026-11-15 — `POST /orders`: sellable check, stock check (no decrement, D-018), snapshots, status history, idempotent `clientRequestId`, rate-limited (D-023).
- [x] Implement order confirmation/reference. `DONE` 2026-11-15 — `ORO-XXXXXXXX` reference; confirmation page `/order/:orderNumber` reads the just-created order from sessionStorage (no public lookup endpoint, per ARCHITECTURE §7).
- [x] ~~Implement product WhatsApp ordering.~~ `REMOVED` 2026-11-19 (D-034). Was `DONE` 2026-11-15 — `wa.me` link with a localized prefilled message (product, version, quantity, price, URL); shown only when the store WhatsApp number is configured; customer is told they must send the message.
- [x] ~~Implement cart WhatsApp ordering if approved.~~ `REMOVED` 2026-11-19 (D-034). Was `DONE` 2026-11-16 — approved by the owner (D-024): cart page `wa.me` action with a prefilled message listing all lines and the subtotal; hidden without a configured number, with an unavailable line, or during revalidation. Verified in headless Chrome (link target and message content).
- [x] Test price tampering, stock races, invalid addresses, and duplicate submissions. `DONE` 2026-11-15 — 14 server tests (delivery + orders): client prices rejected (strict schema), unpublished/short-stock refused with structured 409s, invalid phone/wilaya/stop-desk/address rejected, sequential and concurrent duplicate `clientRequestId` yield one order, order rate limit. Stock _decrement_ races belong to confirmation (Phase 5).

## Phase 5 — Order operations

- [x] Implement admin order list and filters. `DONE` 2026-11-15 — `GET /admin/orders` with status, source, date range, search (order number, name, phone), pagination; rows carry `itemCount`. Admin UI arrives with Phase 6.
- [x] Implement order detail. `DONE` 2026-11-15 — `GET /admin/orders/:id` with items, status history (actor), stock movements, timestamps; `PATCH /admin/orders/:id` for the internal note.
- [x] Implement validated status transitions. `DONE` 2026-11-15 — `PATCH /admin/orders/:id/status`; the transition table lives only in `admin-orders.service.ts`; invalid transitions answer 409 with the allowed targets; cancelling requires a reason.
- [x] Implement stock decrement/restoration policy. `DONE` 2026-11-15 — conditional atomic decrement on CONFIRMED (409 `INSUFFICIENT_STOCK` rolls back), restore exactly once on CANCELLED from CONFIRMED/PROCESSING/SHIPPED, pending cancellations touch no stock, DELIVERED terminal (D-018).
- [x] ~~Implement manual WhatsApp order recording.~~ `REMOVED` 2026-11-19 (D-034, replaced by boutique sales). Was `DONE` 2026-11-15 — `POST /admin/orders` (`source` fixed to WHATSAPP) reuses the website creation core: same pricing, stock check, snapshots; records the staff member (D-020).
- [x] Add order audit history where required. `DONE` 2026-11-15 — every status change writes `order_status_history` with actor and note; stock movements reference the order and actor; status timestamps set per transition.
- [x] Test order lifecycle and inventory consistency. `DONE` 2026-11-15 — 6 tests: manual order, list/detail/note, happy path with single decrement, cancel-after-confirm restores once, pending cancel no-op, concurrent confirmation of the last unit never oversells.

## Phase 6 — Admin dashboard and content

- [x] Implement dashboard metrics with defined calculations. `DONE` 2026-11-15 — `GET /admin/dashboard` + dashboard screen: orders by status, new orders in 7 days by source, revenue = subtotal of DELIVERED orders (delivery fees excluded; `collected` = total) for 30 days and all time, published/unpublished products, low stock (≤ 3) list, 10 most recent orders. Definitions documented in `dashboard.service.ts`.
- [x] Implement customer/order views. `DONE` 2026-11-15 — admin sign-in page, admin shell (`/:locale/admin`, FR/AR), order list with filters/search/date range/pagination, order detail with customer and delivery info, items, history, stock movements, status change (allowed transitions from the API, cancellation reason, stock errors surfaced), internal note; WhatsApp order entry screen with product search.
- [x] Implement boutique (in-shop) sales. `DONE` 2026-11-19 — D-034: `POST /admin/boutique-sales` (one transaction, DB prices, stock lock, discount, cash/card, idempotent), variant lookup by SKU/name/brand with barcode-scanner Enter, admin "Vente boutique" screen with printable FR/AR receipt, refund-only lifecycle, dashboard revenue per channel and daily cash check by payment method, orders list channel filter. Two channels only (WhatsApp ordering removed).
- [x] Implement delivery fee settings. `DONE` 2026-11-15, reworked 2026-11-19 — delivery-fees screen in the products-table style: only configured wilayas are listed (formatted fees, status dot); "Add a wilaya" picks from the unconfigured ones of the 58; rows edit inline with Save enabled only after a change; remove with confirmation. Amounts still to be entered by the owner.
- [x] Implement public store settings. `DONE` 2026-11-15 — `GET/PUT /admin/settings` (validated: E.164 WhatsApp number, e-mail, URLs; unknown keys refused) + settings screen; `GET /admin/pages`, `PUT /admin/pages/:key` + pages editor (about, FAQ, policies; publish toggle).
- [x] Implement homepage content management if required. `DONE` 2026-11-16 — not required: the owner confirmed homepage copy stays in the FR/AR dictionaries (D-025). Nothing to build.
- [x] Implement admin catalog management screens (products, variants, images, categories, brands, inventory adjustments). `DONE` 2026-11-16 — full scope approved (D-025): product list (search, status filter), product create/edit (details, categories, brand, feature, publish, delete), variants editor, images editor, categories, brands, inventory with adjustments and recent movements; FR/AR. Verified end to end in headless Chrome against the local API. Not verified: a successful image upload (Cloudinary credentials still missing — the 503 path is verified; real upload stays on the Phase 7 checklist).
- [x] Brand logos (admin) and home brand marquee. `DONE` 2026-11-17 — D-026: migration, `PUT`/`DELETE /admin/brands/:id/image`, logo well on the Marques page (drop/click, preview, replace, remove), "Nos marques" band on the home page. 6 new server tests. Real Cloudinary upload of a logo not yet tried (tests mock Cloudinary).

- [x] Filterable product attributes. `DONE` 2026-11-17 — D-027: `attributes`, `attribute_values`, `product_attribute_values` (migration with seed and Gender backfill); admin Attributs page (CRUD for attributes and values) and one select per attribute in the product form (checkboxes for multi-value Gender); `GET /products` attribute filters (OR within, AND across), `attributeValues` on every product, `GET /attributes` with per-value counts; shop sidebar groups with counts, chips, Clear all, URL state, mobile drawer. 10 new server tests, 4 new client tests.
- [x] Variant-linked product images. `DONE` 2026-11-18 — D-029: nullable `ProductImage.variantId` (SetNull), upload/PATCH accept `variantId` (400 for another product's variant), `variantId` on admin and public detail only; admin "Cette photo montre" select and version tag per image; the storefront gallery shows the selected version's images, then shared ones, and restarts on its first image; the cart line takes the version's first image. 3 server tests, 4 client tests.
- [x] Stock page as a movements ledger. `DONE` 2026-11-19 — `GET /admin/inventory/movements` gains `search` (SKU, variant and product names FR/AR, note), `type` and `productId` filters and returns the variant's current stock and the product's first image; the admin Stock page is now a paginated movements table (same look as Produits) with a filter bar (search, type) and an "Ajuster le stock" panel (`?adjust=1`) with a keyboard-accessible SKU combobox, live new-stock preview and the existing adjustment endpoint. Stock rules unchanged (D-018). 3 new server tests. Verified in headless Chrome (FR, AR, 390 px); multi-page pagination not exercised (only 4 movements in the local data).
- [x] Admin image changes saved with the Save button. `DONE` 2026-11-22 — D-035: on product, category and brand edit pages image changes (add, replace, remove, reorder, variant link) are staged with previews, turn Save on through `useFormDirty`, and are sent only on Save (delete → upload → link → reorder); a failed step keeps the rest pending for a retry. No API change. 14 client unit tests; headless Chrome check with a mocked API (41 checks).
- [x] Admin sidebar: pinned account block and collapsible rail. `DONE` 2026-11-22 — desktop sidebar is a full-height column (header, scrolling nav, account block pinned at the bottom); a toggle collapses it to a 4.5 rem icon rail (icons on every item, aria-label + title in the rail, "O" mark, compact language link, icon-only logout), remembered per browser in `localStorage` (`orologio.admin.sidebar`). Phones unchanged. Client only. Verified in headless Chrome with a mocked API (52 checks, FR/AR, 1440×900, 1280×600, 390).
- [x] Storefront menu Accueil · Boutique · Genre · À propos. `DONE` 2026-11-22 — D-036: Genre dropdown (desktop disclosure, mobile accordion) linking to the shop filtered by gender; Boutique highlighted on shop, category and product pages; selected gender marked; About link. Client only. 16 new tests (nav rules, jsdom component tests); headless Chrome against the local API (76 checks, FR/AR, 1440/390).
- [x] FAQ questions, formatted information pages and drafted content. `DONE` 2026-11-22 — D-037: `FaqItem` model and admin API, FAQ editor in the Pages screen (sent with Save, unsaved-changes guard), formatting subset with preview, storefront FAQ (search, accordion, deep links, contact block, JSON-LD), page layout (date, table of contents, links between pages), Shipping fee table, FR/AR drafts as `db:seed:pages` (unpublished, owner facts marked). 8 server and 30 client tests added.
- [x] Demo watch catalog seed. `DONE` 2026-11-22 — `db:seed:demo-products`: 33 demo products (17 men, 16 women, 0 unisex: `mixte/` is empty) from the photo folders in `client/public/watches/`, data in `server/prisma/seeds/demo-products.json` (FR/AR names and descriptions, categories, attribute values, one default variant `DEMO-<M|W|U>-NNN`, 4 featured). Images uploaded to Cloudinary (D-012) under fixed public ids so reruns upload nothing; one transaction per product; `--reset` removes `demo-*` products and their images, refused when one is in an order. Run twice on the local database (second run: no change), reset and reseed checked. Not covered by `pnpm typecheck` (the server tsconfig only includes `src/`); typechecked separately.
- [x] One curated home section and a "Nouveau" card badge. `DONE` 2026-11-22 — D-038: the home "Nouveautés" grid is removed; "Sélection" shows featured products or, when none is featured, the newest ones (up to 8), and sits under the Collections ring; product cards show "Nouveau" for 30 days after `publishedAt` ("Épuisé" wins). Client only. 11 new client tests; headless Chrome screenshots FR/AR, 1440/390.
- [x] Featured products: admin filter and a limit of 8. `DONE` 2026-11-22 — D-039: `GET /admin/products?isFeatured=` and `featured: { count, max }`; create/update refuse a 9th featured product (409 `FEATURED_LIMIT`, advisory lock); Produits page "Mise en avant" filter and "x / 8" counter; product form checkbox locked at the limit with an explanation. 1 new server test; headless Chrome checks FR/AR.
- [x] Staff accounts: administrators and sellers. `DONE` 2026-11-24 — D-040: `SELLER` role, `mustChangePassword`, `lastLoginAt` (migration); `requirePasswordChanged`; sellers limited to `/admin/orders` and `/admin/boutique-sales`; `/admin/users` (list with filters, detail with `hasHistory`, create, edit, reset password, delete without history; `EMAIL_TAKEN`, `SELF_CHANGE`, `LAST_ADMIN`, `USER_HAS_HISTORY` under an advisory lock); `PATCH /admin/auth/me` and `POST /admin/auth/password`. Admin: Utilisateurs list and edit pages, Mon compte, forced password change screen, nav filtered by role, seller landing on Vente boutique. 19 new server tests (15 users, 4 auth), 4 new client tests; headless Chrome FR/AR (31 checks).
- [ ] Decide whether to add a CONTACT page (PROJECT §4.7). Today contact details live in the footer and the FAQ contact block; recommendation in PROGRESS 2026-11-22.

## Phase 7 — Quality and launch

- [ ] Run responsive QA on real target devices/browsers.
- [ ] Verify Arabic and French content/direction.
- [ ] Run accessibility review.
- [ ] Run security review.
- [ ] Optimize images and performance.
- [ ] Add SEO metadata, sitemap, and robots.txt.
- [ ] Configure production environment and HTTPS.
- [ ] Configure database backups and restore test.
- [ ] Verify policies, contact details, and delivery claims. Includes replacing every `[À compléter : …]` / `[يُستكمل: …]` marker in the drafted pages and FAQ (D-037), then publishing them.
- [ ] Perform end-to-end order tests.
- [ ] Prepare deployment and rollback instructions.

## Current focus

Phases 4 and 6 are now complete: cart-level WhatsApp ordering (D-024) and the admin catalog screens (D-025) were approved and implemented on 2026-11-16. Next: Phase 7 — quality and launch, starting with responsive/RTL/accessibility QA on real devices (which also closes the open Phase 3 task) and the security review. Owner still owes: Cloudinary credentials, real category list and product data, delivery fee amounts, WhatsApp number, contact details, policy texts (all entered via admin before launch). Known issue: the server test suite is intermittently red because test files share one database and run in parallel (`pages.test.ts` and `settings.test.ts` both write the FAQ page) — fix before relying on it in CI.
