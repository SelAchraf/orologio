---
title: OROLOGIO Technical Reference
subtitle: How the watch store is built, run, debugged and extended
commit: 9bcc6c4
date: 2026-11-30
---

<!--
This file is the source of docs/technical/OROLOGIO_Technical_Reference.pdf.
Rebuild: cd docs/technical/tools && npm install --no-package-lock && node build-pdf.mjs
When you update the text for a newer commit, change `commit:` and `date:` above: they print on the
cover and in every page footer.
-->

# Summary

**OROLOGIO** is an e-commerce site for a watch shop that sells only in Algeria. Prices are in
Algerian dinars (DZD). The site is in French (left to right) and Arabic (right to left). It has two
sales channels (D-034): website orders paid by **cash on delivery (COD)**, and **in-person sales
in the shop** ("boutique sales") that staff record in the admin panel. WhatsApp is only a contact
channel. The site processes no payments.
Sources: `AGENTS.md`, `docs/PROJECT.md` §1–2, `docs/DECISIONS.md` D-001, D-002, D-009, D-010, D-034.

**Who uses it**

| User                    | What they do                                                                                                           | Where in the code                                             |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Customer (guest)        | Browses the catalogue, keeps a cart in the browser, checks out with COD. There are no customer accounts (D-015).       | `client/src/pages/*.tsx`, public API `/api/v1/*`              |
| `SUPER_ADMIN` (owner)   | Everything an admin does. The only role that can manage administrator accounts. Created from the command line (D-042). | `server/src/lib/roles.ts`, `server/src/modules/users/`        |
| `ADMIN`                 | Catalogue, stock, orders, boutique sales, delivery fees, settings, pages, FAQ, dashboard, and seller accounts.         | `server/src/routes.ts`                                        |
| `SELLER`                | Boutique sales and website orders only (list, details, status, internal note). Lands on "Vente boutique".              | `server/src/routes.ts`, `client/src/features/admin/access.ts` |
| `CUSTOMER` (role value) | Reserved in the enum for later customer accounts (D-015). Nothing uses it.                                             | `server/prisma/schema.prisma` (`UserRole`)                    |

**Current status (2026-11-29).** Phases 0–6 of `docs/TASKS.md` are done. Phase 7 ("Quality and
launch") is partly done. These items are still open: QA on real devices, owner review of the
translated text, the production server itself (domain, certificate), the nightly backup cron and
the first restore test on that server, and replacing the `[À compléter : …]` markers in the drafted
pages. The site has **never been deployed** (`docs/TASKS.md`, Phase 6 note dated 2026-11-26).

> ⚠ Discrepancy — `docs/PROGRESS.md` "Current status" still says "Requirements confirmed; setup in
> progress" and "Phase 7 … is next", and the "Current focus" paragraph at
> the end of `docs/TASKS.md` still talks about WhatsApp ordering (D-024) and says Phase 7 is next.
> Both are out of date. The Phase 7 checklist in `docs/TASKS.md` and the PROGRESS work log
> (latest entry 2026-11-29) are current.

**About this document.** Every fact here comes from the repository at commit `b5e27ed`
(2026-11-29). Each section names its sources. When the docs and the code disagree, a
"⚠ Discrepancy" callout says which one is current. The code wins unless the callout says otherwise.
The `.env.example` files could not be read: `.claude/settings.json` blocks every `.env.*` path
(section 8 explains this). The environment variables listed here come from
`server/src/config/env.ts`, the seed scripts and `docs/DEPLOYMENT.md`.

# Technology stack

Versions are exact: `.npmrc` sets `save-exact=true` and `engine-strict=true` (D-014). They are taken
from `package.json`, `client/package.json` and `server/package.json`, and they match the resolved
versions in `pnpm-lock.yaml` (lockfile v9.0).

## Toolchain and workspace

| Technology | Version                                          | Used for                                              | Configured in                                        | Why (decision)                      |
| ---------- | ------------------------------------------------ | ----------------------------------------------------- | ---------------------------------------------------- | ----------------------------------- |
| Node.js    | `20.20.2` (`.nvmrc`); engines `>=20.20.0 <21`    | Runtime for the server, the tooling and builds        | `.nvmrc`, `package.json` `engines`                   | D-014                               |
| pnpm       | `12.18.0` (`packageManager`); engines `>=12`     | Package manager, workspace with `client` and `server` | `package.json`, `pnpm-workspace.yaml`, `.npmrc`      | D-014                               |
| TypeScript | `5.9.3` (client and server)                      | Types everywhere                                      | `server/tsconfig.json`, `client/tsconfig*.json`      | D-014                               |
| Prettier   | `3.10.1` + `prettier-plugin-tailwindcss` `0.8.1` | Formatting, Tailwind class sorting                    | `.prettierrc.json`, `.prettierignore`                | Repository convention (`CLAUDE.md`) |
| ESLint     | `10.15.0`, `typescript-eslint` `8.72.2`          | Linting, per workspace                                | `client/eslint.config.js`, `server/eslint.config.js` | —                                   |

`pnpm-workspace.yaml` lists the packages `client` and `server`. It allows install scripts only for
`@prisma/engines`, `argon2`, `esbuild` and `prisma` (`allowBuilds`), and it exempts
`eslint-plugin-react-refresh@0.5.8` from pnpm's minimum-release-age rule.

## Client (`client/package.json`)

| Technology        | Version                                                                                         | Used for                                                                    | Configured in                                   | Why (decision)                              |
| ----------------- | ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ----------------------------------------------- | ------------------------------------------- |
| React / React DOM | `19.3.1`                                                                                        | UI                                                                          | `client/src/main.tsx`, `client/src/app/App.tsx` | D-006                                       |
| Vite              | `8.3.8` (`@vitejs/plugin-react` `6.3.0`)                                                        | Dev server on :5173, proxy to the API, production build                     | `client/vite.config.ts`                         | D-006                                       |
| React Router      | `react-router` `7.18.5`                                                                         | Data router (`createBrowserRouter`) with loaders, `lazy` route code (D-047) | `client/src/app/router.tsx`                     | D-022 (URLs), D-047 (code loaded on demand) |
| Tailwind CSS      | `4.3.5` (`@tailwindcss/vite`)                                                                   | Styling, logical properties for RTL                                         | `client/src/styles/index.css`, `vite.config.ts` | D-007, D-011                                |
| Framer Motion     | `14.14.0`                                                                                       | Restrained motion; `MotionConfig reducedMotion="user"`                      | `client/src/app/App.tsx`, `components/motion/`  | D-007                                       |
| axios             | `1.21.1`                                                                                        | HTTP client, one instance with an error interceptor                         | `client/src/services/api.ts`                    | ARCHITECTURE §2                             |
| zod               | `4.6.7`                                                                                         | Checkout form validation, run `jitless` for the CSP                         | `client/src/features/checkout/schema.ts`        | ARCHITECTURE §2, D-048 (`jitless`)          |
| lucide-react      | `1.73.0`                                                                                        | Icons                                                                       | imports in components                           | ARCHITECTURE §2                             |
| Vitest            | `4.1.12`, `jsdom` `27.4.0`, Testing Library (`react` 16.3.3, `dom` 10.4.2, `user-event` 14.6.1) | Unit and component tests                                                    | `client/vitest.config.ts`                       | ARCHITECTURE §2 (D-037)                     |

## Server (`server/package.json`)

| Technology                          | Version                                 | Used for                                                                      | Configured in                                                   | Why (decision)      |
| ----------------------------------- | --------------------------------------- | ----------------------------------------------------------------------------- | --------------------------------------------------------------- | ------------------- |
| Express                             | `5.3.0`                                 | HTTP API under `/api/v1`                                                      | `server/src/app.ts`, `server/src/routes.ts`                     | D-005               |
| Prisma (`prisma`, `@prisma/client`) | `7.10.1`                                | Schema, migrations, typed queries; client generated to `src/generated/prisma` | `server/prisma/schema.prisma`, `server/prisma.config.ts`        | D-004 (implemented) |
| `@prisma/adapter-pg`                | `7.10.1`                                | Prisma driver adapter for `pg`                                                | `server/src/lib/prisma.ts`                                      | ARCHITECTURE §4.0   |
| `pg` / `@types/pg`                  | `8.23.1`                                | Not imported directly; kept on purpose (PROGRESS, dead-code cleanup)          | —                                                               | —                   |
| PostgreSQL                          | 16 in production (Ubuntu 24.04 package) | Source of truth                                                               | `DATABASE_URL`; `docs/DEPLOYMENT.md` §3.3                       | D-003, D-048        |
| zod                                 | `4.6.7`                                 | Request validation, env validation, seed-file validation                      | `server/src/middleware/validate.ts`, `server/src/config/env.ts` | ARCHITECTURE §2     |
| argon2                              | `0.45.2`                                | Argon2id password hashing (19 MiB, t=2, p=1)                                  | `server/src/lib/password.ts`                                    | D-013               |
| helmet                              | `8.3.0`                                 | Security headers on API responses                                             | `server/src/app.ts`                                             | ARCHITECTURE §9     |
| cors                                | `2.8.6`                                 | Allows only `CLIENT_ORIGIN`, with credentials                                 | `server/src/app.ts`                                             | ARCHITECTURE §9     |
| cookie-parser                       | `1.4.7`                                 | Reads the session cookie                                                      | `server/src/app.ts`                                             | D-013               |
| express-rate-limit                  | `8.7.4`                                 | Per-IP limits (login, password, orders, quotes), stored in memory             | `server/src/middleware/rate-limit.ts`                           | D-013, D-023        |
| multer                              | `2.5.0`                                 | Multipart upload, in memory, 5 MB, one file in field `image`                  | `server/src/middleware/upload.ts`                               | D-012               |
| file-type                           | `21.3.4`                                | Checks the real content of an uploaded file                                   | `server/src/middleware/upload.ts`                               | D-012               |
| cloudinary                          | `2.11.0`                                | Image storage and delivery                                                    | `server/src/lib/cloudinary.ts`                                  | D-012, D-047        |
| pino / pino-http                    | `10.4.0` / `11.0.0`                     | JSON logs, one log line per request                                           | `server/src/lib/logger.ts`, `server/src/app.ts`                 | ARCHITECTURE §9     |
| dotenv                              | `18.0.10`                               | Loads `server/.env`                                                           | `server/src/config/env.ts`, `server/prisma.config.ts`           | —                   |
| tsx                                 | `4.23.15`                               | `pnpm dev` (watch mode), seed and CLI scripts                                 | `server/package.json` scripts                                   | —                   |
| Vitest / supertest                  | `4.1.12` / `7.3.2`                      | Unit tests and HTTP tests against a real database                             | `server/vitest.config.ts`                                       | —                   |

# Repository structure

```text
orologio/
├── AGENTS.md, CLAUDE.md          rules for contributors and AI agents (read first)
├── PRODUCT.md, IMAGE_PLAN.md     short product record; plan for non-product storefront images
├── README.md
├── package.json                  root scripts (dev, build, lint, typecheck, test, check, docs:catalog)
├── pnpm-workspace.yaml, pnpm-lock.yaml, .npmrc, .nvmrc, .prettierrc.json, .editorconfig
├── client/                       React + Vite app: storefront and admin panel
│   ├── index.html, vite.config.ts, vitest.config.ts, tsconfig*.json, eslint.config.js
│   ├── public/                   static files (site images, watches/ photos for the demo seed)
│   ├── scripts/optimize-images.py
│   └── src/
│       ├── app/                  router.tsx (all routes + loaders), App.tsx, LocaleBoundary.tsx
│       ├── pages/                one component per storefront route; pages/admin/ per admin route
│       ├── features/             feature logic: cart, catalog, checkout, info, admin/{catalog,dashboard,inventory,pages,users}
│       ├── components/           reusable UI: ui, layout, product, cart, home, motion, admin
│       ├── services/             API calls: api.ts (axios), catalog.ts, orders.ts, admin.ts
│       ├── lib/                  i18n/, format, image (Cloudinary URLs), seo, phone, barcode, paths, dates
│       ├── hooks/, styles/, types/
│       └── main.tsx
├── server/                       Express + Prisma API
│   ├── prisma/
│   │   ├── schema.prisma         the authoritative data model
│   │   ├── migrations/           16 applied migrations (never edit them)
│   │   ├── seeds/*.json          categories, brands, delivery-rates, pages, settings, demo-products
│   │   ├── lib/seed-images.ts    picture upload shared by the category and brand seeds
│   │   └── seed*.ts, user-*.ts   seed scripts and owner-recovery CLIs
│   ├── prisma.config.ts          schema/migrations paths, DATABASE_URL
│   ├── scripts/docs-catalog.ts   generates docs/catalog/*.md
│   └── src/
│       ├── server.ts             entry: listen, hourly expired-session sweep
│       ├── app.ts                createApp(): global middleware, routers, 404, error handler
│       ├── routes.ts             every /api/v1 route and the admin auth/role guards
│       ├── config/env.ts         validated environment
│       ├── middleware/           auth, validate, error-handler, rate-limit, upload
│       ├── lib/                  errors, prisma, money, pagination, password, phone, barcode, wilayas, communes, slug, cloudinary, logger, roles
│       ├── modules/<name>/       one folder per feature (see below)
│       ├── test/                 test helpers (admin-session, users, delivery-rates)
│       └── generated/prisma/     Prisma client output (git-ignored; `pnpm --filter server db:generate`)
├── deploy/                       nginx/, systemd/, scripts/ (release, rollback, backup, restore) — D-048
└── docs/
    ├── PROJECT, ARCHITECTURE, DESIGN, DECISIONS, DEPLOYMENT, TASKS, PROGRESS (.md)
    ├── catalog/                  GENERATED: categories.md, attributes.md, marques.md
    └── technical/                this reference, its diagrams/ and the PDF build tools/
```

**Server module convention** (`server/src/modules/<name>/`): `<name>.router.ts` (Express routers,
usually a `public…Router` and an `admin…Router`), `<name>.service.ts` (business logic and Prisma
calls), `<name>.schemas.ts` (zod schemas grouped as `{ body, query, params }`), `<name>.test.ts`
(supertest + Vitest). Modules: `attributes`, `auth`, `boutique`, `brands`, `categories`,
`dashboard`, `delivery`, `faq`, `health`, `inventory`, `orders` (public `orders.*` plus
`admin-orders.*`), `pages` (router and `pages.seed.ts`, no service), `products` (plus `images.*`,
`barcodes.*`), `seo`, `settings` (plus `settings.seed.ts`), `users` (plus `users.permissions.ts`, `users.guards.ts`,
`users.errors.ts`, `users.recovery.ts`).

**Client conventions** (`CLAUDE.md`):

- The import alias `@/` points to `client/src/` (`client/vite.config.ts`, `client/vitest.config.ts`).
- `pages/` holds route screens: thin components that read loader data. `features/` holds logic tied
  to a feature (cart state, catalog query parsing, checkout schema, admin hooks such as
  `useAction`). `components/` holds UI that does not depend on a feature.
- `services/` is the only place that calls the API. Route loaders call it; pages call it for
  mutations.
- Every user-facing string goes in **both** `client/src/lib/i18n/fr.ts` and `ar.ts`. A test checks
  that both have the same keys (`client/src/lib/i18n/i18n.test.ts`).
- Prettier: single quotes, trailing commas, width 100, Tailwind class sorting (`.prettierrc.json`).

# Architecture

## System overview

![System architecture: browser, edge (Vite in development, Nginx in production), Express API, Prisma, PostgreSQL and Cloudinary](diagrams/architecture.svg)

- The browser never talks to PostgreSQL. All business operations go through the API
  (ARCHITECTURE §1).
- **In development**, Vite serves the client on `http://localhost:5173` and proxies `/api`,
  `/robots.txt` and `/sitemap.xml` to `http://localhost:4000` (`client/vite.config.ts`).
- **In production**, Nginx serves `client/dist` and forwards the same three paths to the API on
  `127.0.0.1:4000`. Shop and API share one origin (`deploy/nginx/orologio.conf`,
  `docs/DEPLOYMENT.md` §1).
- Images are uploaded by the server, never by the browser (D-012). The browser loads them straight
  from `res.cloudinary.com`, with `f_auto,q_auto,c_limit,w_<width>` added to the URL
  (`client/src/lib/image.ts`, D-047).

## Server request lifecycle

Step by step, in the order of `createApp()` (`server/src/app.ts`):

1. `app.disable('x-powered-by')`, then `app.set('trust proxy', 1)`: the client IP is taken from one
   proxy hop (D-048). This matters for the rate limits.
2. `helmet()`: default security headers on every API response.
3. `cors({ origin: env.CLIENT_ORIGIN, credentials: true })`: only the configured origin may read
   responses from another origin.
4. `express.json({ limit: '100kb' })`: parses JSON bodies. A bad body becomes `400 BAD_REQUEST
"Malformed request body"`. A body over 100 kB becomes status 413 with the same code and message
   (`error-handler.ts`).
5. `cookieParser()`: makes `orologio_admin_session` readable.
6. `pinoHttp({ logger, redact: [...] })`: one log line per request; the `authorization` header,
   the `cookie` header and `res.headers["set-cookie"]` are redacted.
7. `app.use('/api/v1', apiRouter)`, then `app.use(seoRouter)` for `/robots.txt` and `/sitemap.xml`.
8. `notFoundHandler`: `404 NOT_FOUND "Route <METHOD> <path> not found"`.
9. `errorHandler`: turns any error into `{ error: { code, message, details? } }` (section 10).

![Server request pipeline (server/src/app.ts, server/src/routes.ts)](diagrams/request-lifecycle.svg)

There are no global rate-limit, session or CSRF middlewares. They are attached per router in
`server/src/routes.ts`, `server/src/modules/*/…router.ts` and `server/src/middleware/auth.ts`:

| Stage                   | Where                                                   | What it does                                                                                                                                                                                                                       |
| ----------------------- | ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rate limit              | per route (`middleware/rate-limit.ts`)                  | `POST /orders` 10 per IP per hour; `POST /orders/quote` 120 per 15 min; `POST /admin/auth/login` and `PATCH /admin/auth/username` 10 per 15 min (one shared counter); `POST /admin/auth/password` 10 per 15 min (its own counter). |
| Session (`requireAuth`) | `adminRouter` after `/auth`; some `/auth` routes        | Reads the cookie, rejects state-changing requests with a bad `Origin`, resolves the session, puts the user in `res.locals.user`.                                                                                                   |
| CSRF Origin check       | inside `requireAuth`                                    | For every method except `GET`/`HEAD`/`OPTIONS`: `Origin` must equal `CLIENT_ORIGIN`, otherwise `403 FORBIDDEN "Cross-site request rejected"`.                                                                                      |
| Password change gate    | `requirePasswordChanged`                                | `403 PASSWORD_CHANGE_REQUIRED` while `mustChangePassword` is true (not applied to `/admin/auth/*`).                                                                                                                                |
| Role                    | `requireRole(...)`                                      | `/orders` and `/boutique-sales`: `SUPER_ADMIN`, `ADMIN`, `SELLER`. Every other admin path: `SUPER_ADMIN`, `ADMIN`. `403 FORBIDDEN` otherwise.                                                                                      |
| Validation              | `validate({ body, query, params })` per route           | zod parse; output stored in `res.locals.input`, read with `getInput(res)` (Express 5 `req.query` is read-only).                                                                                                                    |
| Upload                  | `singleImage`, `verifyImageContent` (image routes only) | Multer in memory, then the content check, before `validate`.                                                                                                                                                                       |
| Handler                 | router                                                  | Calls the service, answers `res.json(...)`, `201` for creations, `204` for deletions; errors go to `next(err)`.                                                                                                                    |

> Note — when looking for the session, CSRF or rate-limit middleware, do not search `app.ts`. They
> are attached per router (table above). `docs/ARCHITECTURE.md` §7 describes the same order under
> `/admin` as the code does.

## Client data flow

- **Routing** (`client/src/app/router.tsx`). `/` redirects to `/<locale>`: the locale saved in
  `localStorage['orologio:locale']`, otherwise `ar` when `navigator.language` starts with `ar`,
  otherwise `fr`. Everything else lives under `/:locale`. `LocaleBoundary` sends an unknown locale
  to `/fr`, wraps the tree in `I18nProvider` and renders `ScrollRestoration`. The `/:locale` route
  has `errorElement: <ErrorPage />`.
- **Storefront routes**: `/:locale` (home), `shop`, `shop/:categorySlug`, `product/:slug`, `cart`,
  `checkout`, `order/:orderNumber`, `pages/:key`, `*` (404). **Admin routes**: `admin/login`,
  `admin/password` (forced account setup), and `admin` with children: index (dashboard), `orders`,
  `orders/:id`, `boutique`, `products`, `products/new`, `products/:id`, `categories[/new|/:id]`,
  `brands[/new|/:id]`, `attributes[/new|/:id]`, `inventory`, `delivery`, `settings`, `pages`,
  `users[/new|/:id]`, `account`. Path builders: `client/src/lib/paths.ts`.
- **Loaders**: each route has a loader that calls `client/src/services/*` (`catalog.ts`,
  `orders.ts`, `admin.ts`). Loaders receive `request.signal`, so a navigation that is replaced
  cancels its requests. Optional data falls back instead of failing the page: settings, published
  pages, brands on the home page and attribute facets each use `.catch(...)`.
- **axios** (`client/src/services/api.ts`): `baseURL` is `import.meta.env.VITE_API_BASE_URL ?? '/api'`,
  timeout 15 s. The response interceptor turns every failure into
  `ApiError(status, code, message, details)`. A network failure has `status` 0 and code
  `NETWORK_ERROR`.
- **401 → login.** `adminLoader` calls `adminMe()` (`GET /admin/auth/me`). On `ApiError` 401 it
  throws `redirect('/<locale>/admin/login')`. If the account needs setup (`mustChangePassword`, or a
  phone still `pending-…`), it redirects to `/<locale>/admin/password`. Admin-only screens are
  wrapped in `adminOnly(...)`: it sends a seller to `/<locale>/admin/boutique` before their 403 can
  surface (`client/src/features/admin/access.ts`).
- **i18n and RTL.** `I18nProvider` (`client/src/lib/i18n/provider.tsx`) sets
  `document.documentElement.lang` and `dir` (`rtl` for `ar`). Components use logical CSS properties
  (D-022). `useT()` returns `t(section, key, params)` with `{name}` interpolation, and
  `pick(obj, 'name', locale)` reads `nameFr`/`nameAr` from API objects
  (`client/src/lib/i18n/index.ts`, `locale.ts`). A Latin value inside Arabic (phone, SKU, slug,
  order number) is wrapped in `<bdi dir="ltr">…</bdi>`; `dir="ltr"` never goes on the block
  around it, or the block lines up on the left in Arabic. In plain strings the same job is done by
  LRI … PDI (`\u2066` … `\u2069`), as in the seeds and the bon de commande.
- **Client-side documents (D-049).** The confirmation page's "Bon de commande" PDF is made in the
  browser from the saved order and the public settings: `features/checkout/order-document.ts`
  builds the strings, `order-pdf.ts` draws A4 pages with the Canvas 2D API (the browser shapes
  Arabic; Latin runs are placed left to right), and `pdf.ts` writes a PDF 1.4 file with one JPEG
  per page. No PDF library; `order-pdf.ts` is loaded with a dynamic `import()` only when a
  document is made.
- **Commune list (D-051).** Once a wilaya is chosen, the checkout asks
  `GET /delivery-rates/:wilayaCode/communes` through `fetchCommunes` (`client/src/services/orders.ts`),
  which keeps each wilaya's answer for the visit (the server also sends a one-day `Cache-Control`).
  The list itself lives only on the server (`server/src/lib/communes-data.ts`, generated; read through
  `communes.ts`), which validates the commune of every order with it.
- **Toasts (D-050).** `ToastProvider` (`client/src/components/ui/Toast.tsx`) is mounted once in
  `LocaleBoundary`, so a toast survives navigation; `useToast()` (`toast-context.ts`) shows one, and
  the queue and timers live in `toast-store.ts`. Used by "Ajouter au panier".
- **Browser storage**: the cart in `localStorage` (`client/src/features/cart/cart.ts`); the
  checkout `clientRequestId`, the last order (for the confirmation page) and
  `orologio:last-order-document` (the order whose bon de commande already downloaded by itself,
  D-049) in `sessionStorage` (`client/src/pages/CheckoutPage.tsx`,
  `client/src/features/checkout/last-order.ts`); the admin
  sidebar state in `localStorage` (`client/src/features/admin/AdminLayout.tsx`).

![Client data flow: route loaders call services, axios calls the API; a 401 redirects to the admin login](diagrams/client-data-flow.svg)

# Data model

Source of truth: `server/prisma/schema.prisma` and `server/prisma/migrations/`. Translated text uses
explicit `…Fr` / `…Ar` columns. IDs are `cuid()` strings except `StoreSetting.id` (always `1`),
`Page.key` (enum) and `DeliveryRate.wilayaCode` (unique int).

![Catalogue entities (key fields only)](diagrams/data-model-catalog.svg)

![Orders, stock and staff entities (key fields only). ProductVariant is the same table as above.](diagrams/data-model-orders.svg)

Four tables stand alone, with no foreign keys: `DeliveryRate`, `StoreSetting`, `Page` and `FaqItem`.

## Enums

| Enum                | Values                                                                     | Notes                                                             |
| ------------------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `UserRole`          | `SUPER_ADMIN`, `ADMIN`, `SELLER`, `CUSTOMER`                               | `CUSTOMER` reserved (D-015). Default `ADMIN`.                     |
| `Gender`            | `MEN`, `WOMEN`, `UNISEX`                                                   | Legacy product column (see Product).                              |
| `OrderSource`       | `WEBSITE`, `BOUTIQUE`                                                      | D-034 replaced `WHATSAPP`.                                        |
| `OrderStatus`       | `PENDING`, `CONFIRMED`, `PROCESSING`, `SHIPPED`, `DELIVERED`, `CANCELLED`  | Lifecycle below.                                                  |
| `PaymentMethod`     | `COD`, `CASH`, `CARD`                                                      | `COD` for the website; `CASH`/`CARD` recorded for boutique sales. |
| `DeliveryType`      | `HOME`, `STOP_DESK`, `IN_STORE`                                            | `IN_STORE` if and only if `BOUTIQUE` (CHECK constraint).          |
| `StockMovementType` | `ORDER_CONFIRMED`, `ORDER_CANCELLED`, `MANUAL_ADJUSTMENT`, `BOUTIQUE_SALE` |                                                                   |
| `PageKey`           | `ABOUT`, `FAQ`, `SHIPPING`, `RETURNS`, `PRIVACY`, `TERMS`                  | Upper case in URLs: `/fr/pages/ABOUT`.                            |

## Models

| Model (table)                                        | Key fields                                                                                                                                                                                                                                                                                                                                                                                                       | Relations / indexes / rules                                                                                                                                         |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `User` (`users`)                                     | `username` unique (3–32 of `[a-z0-9._-]`, lower case); `fullName`; `phone` unique (normalized Algerian number, or `pending-<id>`); `email` optional, unique; `passwordHash`; `role`; `isActive`; `mustChangePassword`; `lastLoginAt`                                                                                                                                                                             | Has sessions, orders created, status changes, stock movements, barcodes created. `ordersAsCustomer` is reserved (D-015).                                            |
| `Session` (`sessions`)                               | `tokenHash` unique (SHA-256 of the cookie token); `expiresAt`; `lastSeenAt`; `ipAddress`; `userAgent` (≤512 chars)                                                                                                                                                                                                                                                                                               | `onDelete: Cascade` from `User`; indexes on `userId`, `expiresAt`.                                                                                                  |
| `Brand` (`brands`)                                   | `slug` unique, `name` unique, `imageUrl`/`imagePublicId` (logo), `isActive`                                                                                                                                                                                                                                                                                                                                      | Deleting a brand with products is refused (409).                                                                                                                    |
| `Category` (`categories`)                            | `slug` unique, `nameFr/Ar`, `descriptionFr/Ar`, `imageUrl`/`imagePublicId`, `sortOrder`, `isActive`                                                                                                                                                                                                                                                                                                              | Many-to-many with products through `ProductCategory` (D-017).                                                                                                       |
| `Product` (`products`)                               | `slug` unique, `nameFr/Ar`, `descriptionFr/Ar`, `gender`, `brandId?`, `isPublished`, `isFeatured`, `publishedAt`                                                                                                                                                                                                                                                                                                 | Indexes `(isPublished, publishedAt)`, `brandId`, `gender`. At most 8 featured (D-039). Cannot be published without an active variant.                               |
| `ProductCategory` (`product_categories`)             | PK `(productId, categoryId)`                                                                                                                                                                                                                                                                                                                                                                                     | Cascade both sides; index `categoryId`.                                                                                                                             |
| `Attribute` (`attributes`)                           | `slug` unique (also a storefront query key, so it may not be a reserved filter name), `name` (FR), `nameAr`, `allowMultiple`, `sortOrder`                                                                                                                                                                                                                                                                        | D-027.                                                                                                                                                              |
| `AttributeValue` (`attribute_values`)                | `slug` (unique per attribute), `label` (FR), `labelAr`, `sortOrder`                                                                                                                                                                                                                                                                                                                                              | Unique `(attributeId, slug)`; index `(attributeId, sortOrder)`.                                                                                                     |
| `ProductAttributeValue` (`product_attribute_values`) | PK `(productId, attributeValueId)`                                                                                                                                                                                                                                                                                                                                                                               | Index `(attributeValueId, productId)`.                                                                                                                              |
| `ProductImage` (`product_images`)                    | `url`, `publicId` unique (Cloudinary), `altFr/Ar`, `sortOrder`, `variantId?`                                                                                                                                                                                                                                                                                                                                     | `variantId` null means the image is shared by every variant; deleting the variant makes it shared (`SetNull`, D-029). At most 12 per product (`images.service.ts`). |
| `ProductVariant` (`product_variants`)                | `sku` unique, `nameFr/Ar`, `price` `Decimal(12,2)`, `stockQuantity`, `isDefault`, `isActive`, `sortOrder`                                                                                                                                                                                                                                                                                                        | Every product has at least one variant (D-016). Index `(productId, sortOrder)`. A variant that appears in orders cannot be deleted (deactivate it instead).         |
| `VariantBarcode` (`variant_barcodes`)                | `code` unique (normalized by `server/src/lib/barcode.ts`), `createdById?`                                                                                                                                                                                                                                                                                                                                        | 0..20 per variant (`MAX_BARCODES_PER_VARIANT`); never equal to another variant's SKU and the other way round (D-043).                                               |
| `StockMovement` (`stock_movements`)                  | `type`, `quantity` (signed delta), `orderId?`, `note`, `createdById?`                                                                                                                                                                                                                                                                                                                                            | **Unique `(orderId, variantId, type)`**: makes the confirmation decrement and the cancellation restore idempotent. Index `(variantId, createdAt)`.                  |
| `DeliveryRate` (`delivery_rates`)                    | `wilayaCode` unique (1–69, D-033), `nameFr/Ar`, `homeFee`, `stopDeskFee?` (null = no stop desk), `isActive`                                                                                                                                                                                                                                                                                                      | D-019.                                                                                                                                                              |
| `Order` (`orders`)                                   | `orderNumber` unique, `clientRequestId` unique (idempotency), `source`, `status`, `paymentMethod`, customer and delivery snapshots (nullable; `commune` is the French name and `communeCode` its code from `lib/communes.ts`, D-051), `deliveryType`, `subtotal`, `discount`, `deliveryFee`, `total`, `internalNote`, `cancellationReason`, `createdById`, `confirmedAt`/`shippedAt`/`deliveredAt`/`cancelledAt` | Indexes `(status, createdAt)`, `(source, createdAt)`, `customerPhone`. CHECK constraints below.                                                                     |
| `OrderItem` (`order_items`)                          | Snapshots: `productNameFr/Ar`, `variantNameFr/Ar`, `sku`, `unitPrice`, `quantity`, `lineTotal`                                                                                                                                                                                                                                                                                                                   | `productId`/`variantId` are `SetNull`, so old orders survive catalogue edits. Barcodes are never copied into snapshots (D-043).                                     |
| `OrderStatusHistory` (`order_status_history`)        | `fromStatus?` (null on creation), `toStatus`, `note`, `changedById?`                                                                                                                                                                                                                                                                                                                                             | Index `(orderId, createdAt)`. Shown as the admin order timeline.                                                                                                    |
| `StoreSetting` (`store_settings`)                    | Single row `id = 1`: store names, `whatsappNumber` (`+213…`), contact phone/email, addresses, `addressMapsUrl`, Instagram/Facebook/TikTok URLs (http(s) only)                                                                                                                                                                                                                                                    | Public values only, never secrets (D-021).                                                                                                                          |
| `Page` (`pages`)                                     | PK `key`, `titleFr/Ar`, `contentFr/Ar`, `isPublished`                                                                                                                                                                                                                                                                                                                                                            | Non-FAQ pages need content in both languages to save.                                                                                                               |
| `FaqItem` (`faq_items`)                              | `questionFr/Ar`, `answerFr/Ar`, `sortOrder`, `isPublished`                                                                                                                                                                                                                                                                                                                                                       | At most 100 (D-037).                                                                                                                                                |

**CHECK constraints** live only in `server/prisma/migrations/20261119150000_sales_channels_boutique/migration.sql`
`20261130083944_checkout_commune_code_conditional_address/migration.sql` and `20261130120000_optional_home_address/migration.sql` (Prisma does not model them):

- `orders_website_delivery_check`: a `WEBSITE` order has `customerName`, `customerPhone`, `wilayaCode`,
  `wilayaName` and `commune`; the address is optional (D-051).
- `orders_in_store_check`: `deliveryType = IN_STORE` if and only if `source = BOUTIQUE`.
- `orders_discount_check`: `0 ≤ discount ≤ subtotal`.

> ⚠ Discrepancy — `Product.gender` is still a column (D-017). Since D-027 the storefront filters by
> the **Gender attribute** (`?gender=men`). `products.service.ts` keeps the column in step with the
> attribute ("The legacy `products.gender` column follows the Gender attribute"). Treat the attribute
> as current and the column as legacy.

## Money

- Every amount is a PostgreSQL `Decimal(12,2)` (`price`, `homeFee`, `stopDeskFee`, `subtotal`,
  `discount`, `deliveryFee`, `total`, `unitPrice`, `lineTotal`). The server never uses floating
  point for money (D-002).
- Input: `moneySchema` (`server/src/lib/money.ts`) accepts a number or a numeric string, normalizes
  it to a string and requires `^\d{1,10}(\.\d{1,2})?$`. Arithmetic uses `Prisma.Decimal` (`decimal()`).
- Output: money is serialized as **decimal strings** (`"25000.00"`), never numbers
  (ARCHITECTURE §7).
- `total = subtotal − discount + deliveryFee` (schema comment). The discount exists only on boutique
  sales; website orders have `discount = 0`.
- Prices, fees and totals are always computed by the server from the database. Order and sale
  requests carry only `{ variantId, quantity }`, and the boutique schema is `.strict()`, so a price
  field is a 400 (D-023, D-034).

## Stock and inventory rules

- Stock lives on `ProductVariant.stockQuantity` only (D-016). After creation it changes only through
  recorded movements (D-025).
- **Website orders do not reserve stock.** `POST /orders` checks availability but does not
  decrement. Stock is decremented on `PENDING → CONFIRMED` (D-018).
- Decrements use a conditional update: `updateMany({ where: { id, stockQuantity: { gte: qty } },
data: { decrement: qty } })`. If any line fails, the transaction throws `409 INSUFFICIENT_STOCK`
  and rolls back (`decrementStock` in `admin-orders.service.ts`).
- **Restore exactly once.** On cancellation, `restoreStock` looks for `ORDER_CONFIRMED` or
  `BOUTIQUE_SALE` movements of the order. With none, it does nothing (a `PENDING` order). If an
  `ORDER_CANCELLED` movement already exists, it does nothing. Otherwise it adds the quantities back
  and writes `ORDER_CANCELLED` rows. The unique `(orderId, variantId, type)` index stops a
  concurrent double restore.
- **Manual adjustments**: `POST /admin/inventory/adjustments` (signed, non-zero quantity, optional
  note). A result below zero is `409 "Adjustment would make stock negative"`.

## Order number format

`ORO-` followed by 8 characters from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (no `0`/`O`/`1`/`I`), drawn
with `crypto.randomInt`. `freeOrderNumber` retries up to 5 times on a collision, then throws
(`server/src/modules/orders/orders.service.ts`). Boutique sales use the same generator.

## Order status lifecycle

![Order status state machine for website orders and boutique sales](diagrams/order-status.svg)

The transitions are defined in one place: `ALLOWED_TRANSITIONS`, `BOUTIQUE_TRANSITIONS` and
`allowedTransitions(source, status)` in `server/src/modules/orders/admin-orders.service.ts`.

| From \ source | WEBSITE allowed next      | BOUTIQUE allowed next |
| ------------- | ------------------------- | --------------------- |
| `PENDING`     | `CONFIRMED`, `CANCELLED`  | —                     |
| `CONFIRMED`   | `PROCESSING`, `CANCELLED` | —                     |
| `PROCESSING`  | `SHIPPED`, `CANCELLED`    | —                     |
| `SHIPPED`     | `DELIVERED`, `CANCELLED`  | —                     |
| `DELIVERED`   | none (final)              | `CANCELLED`           |
| `CANCELLED`   | none (final)              | none (final)          |

- `PATCH /admin/orders/:id/status` takes `{ status, note? }`. `status` cannot be `PENDING`. `note`
  is required when `status = CANCELLED` (it becomes the cancellation reason). Any other transition
  is `409 CONFLICT "Cannot change status from X to Y"` with `details: { from, allowed }`.
- Each change sets its timestamp (`confirmedAt`, `shippedAt`, `deliveredAt`, `cancelledAt`) and adds
  an `OrderStatusHistory` row in the same transaction.

## Boutique sales

`POST /admin/boutique-sales` (`server/src/modules/boutique/boutique.service.ts`, D-034, D-043):

1. If the `clientRequestId` already belongs to a boutique sale, that sale is returned with 200. If
   it belongs to a website order: `409 "This request id belongs to another order"`.
2. In one transaction: load the **active** variants (published product or not). An unknown or
   inactive variant is `409 ITEMS_UNAVAILABLE`.
3. Check stock, so that `409 INSUFFICIENT_STOCK` reports `{ variantId, sku, availableQuantity }`.
4. `subtotal = Σ price × quantity`. A discount above the subtotal is `400 INVALID_DISCOUNT`.
5. Create the order: `source = BOUTIQUE`, `status = DELIVERED`, `deliveryType = IN_STORE`,
   `deliveryFee = 0`, `paymentMethod = CASH|CARD`, `createdById` = the seller. Write the status
   history, decrement stock with the same conditional update as a confirmation, and write
   `BOUTIQUE_SALE` movements.
6. 201 `{ sale }`. The only later change is `DELIVERED → CANCELLED` (refund or return), which puts
   the stock back once.

The variant search `GET /admin/boutique-sales/variants?search=` returns exact SKU and barcode
matches first (normalized, so AZERTY scanner output, Arabic digits and UPC/EAN forms all match),
then text matches on SKU, variant name, product name or brand, up to 20. Each row has a `matchedBy`
of `SKU`, `BARCODE` or `TEXT`.

# API reference

Built from the router files (`server/src/routes.ts`, `server/src/modules/*/*.router.ts`) and their
schemas (`*.schemas.ts`). All paths are under `/api/v1` unless marked "root".

**Errors that can happen on many endpoints, not repeated in each row:**

- Any route with `validate(...)`: `400 VALIDATION_ERROR` (zod), and `400 BAD_REQUEST` for an
  unparseable JSON body.
- Every `/admin/*` route except `POST /admin/auth/login`: `401 UNAUTHORIZED` (no cookie, or the
  session expired, is unknown or belongs to an inactive user).
- Every `/admin/*` route behind `requireAuth`, for methods other than GET/HEAD/OPTIONS:
  `403 FORBIDDEN "Cross-site request rejected"` when `Origin ≠ CLIENT_ORIGIN`.
- Every `/admin/*` route outside `/admin/auth`: `403 PASSWORD_CHANGE_REQUIRED`, and
  `403 FORBIDDEN` when the role is not allowed.
- Any route: `404 NOT_FOUND` from Prisma `P2025`, `409 CONFLICT` from `P2002`/`P2003`,
  `500 INTERNAL_ERROR` for anything unexpected.

Access legend: **Public**; **Staff** = `SUPER_ADMIN`, `ADMIN`, `SELLER`; **Admin** =
`SUPER_ADMIN`, `ADMIN`.

## Health, SEO

| Method | Path                  | Access | Validation | Success                                                 | Errors                                                |
| ------ | --------------------- | ------ | ---------- | ------------------------------------------------------- | ----------------------------------------------------- |
| GET    | `/health`             | Public | —          | 200 `{ status: "ok" }`                                  | —                                                     |
| GET    | `/health/ready`       | Public | —          | 200 `{ status: "ok", database: "ok" }`                  | 503 `SERVICE_UNAVAILABLE` "Database is not reachable" |
| GET    | `/robots.txt` (root)  | Public | —          | 200 `text/plain`, `Cache-Control: public, max-age=3600` | —                                                     |
| GET    | `/sitemap.xml` (root) | Public | —          | 200 `application/xml`, cached 1 h                       | 500 on a database error                               |

## Catalogue (public)

| Method | Path                                   | Access                                         | Validation                                                                                                                                                                                                                                                                             | Success                                                                | Errors                                        |
| ------ | -------------------------------------- | ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | --------------------------------------------- |
| GET    | `/categories`                          | Public                                         | —                                                                                                                                                                                                                                                                                      | 200 `{ categories }` (active)                                          | —                                             |
| GET    | `/brands`                              | Public                                         | —                                                                                                                                                                                                                                                                                      | 200 `{ brands }`                                                       | —                                             |
| GET    | `/products`                            | Public                                         | `publicListProductsSchema`: `page`, `pageSize` (1–100, default 20), `search`, `category`, `brand`, `minPrice`, `maxPrice`, `inStock`, `featured`, `sort` (`newest`, `price_asc`, `price_desc`, `name_asc`); plus attribute filters `?<attribute-slug>=v1,v2` (`parseAttributeFilters`) | 200 `{ products, meta }`                                               | —                                             |
| GET    | `/products/:slug`                      | Public                                         | `productSlugSchema` (slug pattern)                                                                                                                                                                                                                                                     | 200 `{ product }` (published only)                                     | 404 "Product not found"                       |
| GET    | `/attributes`                          | Public                                         | `publicProductFiltersSchema` (same filters, no sort/page)                                                                                                                                                                                                                              | 200 `{ attributes }` with counts                                       | —                                             |
| GET    | `/settings`                            | Public                                         | —                                                                                                                                                                                                                                                                                      | 200 `{ settings }` (public fields)                                     | —                                             |
| GET    | `/pages`                               | Public                                         | —                                                                                                                                                                                                                                                                                      | 200 `{ pages: [{ key, titleFr, titleAr }] }` (published, in key order) | —                                             |
| GET    | `/pages/:key`                          | Public                                         | `key` ∈ `PageKey`                                                                                                                                                                                                                                                                      | 200 `{ page }`; FAQ adds `faq` (published questions)                   | 404 "Page not found" (unknown or unpublished) |
| GET    | `/delivery-rates`                      | Public                                         | —                                                                                                                                                                                                                                                                                      | 200 `{ rates }`                                                        | —                                             |
| GET    | `/delivery-rates/:wilayaCode/communes` | Public, `Cache-Control: public, max-age=86400` | `wilayaCode` 1–69                                                                                                                                                                                                                                                                      | 200 `{ communes: [{ code, nameFr, nameAr }] }` (D-051)                 | 400 unknown wilaya                            |

## Checkout (public)

| Method | Path            | Access                    | Validation                                                                                                                                                                                                                                                         | Success                                                                    | Errors                                                                                                                                                          |
| ------ | --------------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST   | `/orders/quote` | Public, 120 / 15 min / IP | `quoteSchema`: `items` (1–20 lines `{ variantId, quantity 1–20 }`, no duplicate variants), `delivery` `{ wilayaCode 1–69, deliveryType HOME/STOP_DESK }` or null (strict)                                                                                          | 200 `{ quote }`                                                            | 400 "Delivery is not available for this wilaya" / "Stop-desk delivery is not available…"; 429 `TOO_MANY_REQUESTS`                                               |
| POST   | `/orders`       | Public, 10 / hour / IP    | `createOrderSchema`: `clientRequestId` (uuid), `items`, `customer` `{ fullName 2–120, phone (Algerian), communeCode (a commune of the chosen wilaya, D-051), address? ≤500 for HOME only (blank → null; dropped for STOP_DESK), note? ≤500 }`, `delivery` (strict) | 201 `{ order }`; 200 with the first order for a repeated `clientRequestId` | 409 `ITEMS_UNAVAILABLE` (`details: [{ variantId }]`); 409 `INSUFFICIENT_STOCK` (`details: [{ variantId, availableQuantity }]`); 400 delivery not available; 429 |

There is no public order lookup endpoint. The confirmation page reads the order from
`sessionStorage` (D-023), and builds the "Bon de commande" PDF from that same saved order in the
browser (D-049): it downloads by itself once per order, and a button downloads it again.

## Admin authentication (`/admin/auth`)

| Method | Path                   | Access                                                   | Validation                                                                                         | Success                                                             | Errors                                                                            |
| ------ | ---------------------- | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| POST   | `/admin/auth/login`    | Public, `loginRateLimit` 10 / 15 min                     | `loginSchema` `{ username (trimmed, lower case, 1–254), password 1–256 }`                          | 200 `{ user }` + `Set-Cookie: orologio_admin_session`               | 401 `UNAUTHORIZED` "Invalid username or password" (also inactive accounts); 429   |
| POST   | `/admin/auth/logout`   | `requireAuth`                                            | —                                                                                                  | 204, cookie cleared                                                 | —                                                                                 |
| GET    | `/admin/auth/me`       | `requireAuth`                                            | —                                                                                                  | 200 `{ user }` (`SessionUser`)                                      | —                                                                                 |
| PATCH  | `/admin/auth/me`       | `requireAuth`                                            | `updateMeSchema` `{ fullName?, phone?, email? }` (strict, at least one; `email: null`/`""` clears) | 200 `{ user }`                                                      | 409 `PHONE_TAKEN`, `EMAIL_TAKEN`                                                  |
| PATCH  | `/admin/auth/username` | `requireAuth`, `SUPER_ADMIN` only, then `loginRateLimit` | `changeUsernameSchema` `{ username, currentPassword }` (strict)                                    | 200 `{ user }`; other sessions deleted                              | 403 `ROLE_NOT_ALLOWED`; 401 `INVALID_CURRENT_PASSWORD`; 409 `USERNAME_TAKEN`; 429 |
| POST   | `/admin/auth/password` | `requireAuth`, `passwordChangeRateLimit` 10 / 15 min     | `changePasswordSchema` `{ currentPassword, newPassword (12–256) }` (strict)                        | 200 `{ user }`; clears `mustChangePassword`; other sessions deleted | 401 `INVALID_CURRENT_PASSWORD`; 400 `SAME_PASSWORD`; 429                          |

`SessionUser`: `id`, `username`, `fullName`, `phone`, `email`, `role`, `mustChangePassword`,
`phoneMissing` (`server/src/modules/auth/auth.service.ts`).

## Orders and boutique sales (Staff)

| Method | Path                             | Access | Validation                                                                                                                                                                                 | Success                                              | Errors                                                                                                                                                                              |
| ------ | -------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/admin/orders`                  | Staff  | `listOrdersSchema`: `page`, `pageSize`, `status`, `source` (`WEBSITE`/`BOUTIQUE`), `search` (number, name or phone), `from`, `to` (ISO datetimes)                                          | 200 `{ orders, meta }`                               | —                                                                                                                                                                                   |
| GET    | `/admin/orders/:id`              | Staff  | `orderParamsSchema`                                                                                                                                                                        | 200 `{ order }` (with items, history, movements)     | 404 "Order not found"                                                                                                                                                               |
| PATCH  | `/admin/orders/:id`              | Staff  | `updateOrderSchema` `{ internalNote: string ≤1000 or null }` (strict)                                                                                                                      | 200 `{ order }`                                      | 404                                                                                                                                                                                 |
| PATCH  | `/admin/orders/:id/status`       | Staff  | `changeStatusSchema` `{ status (not PENDING), note? 1–500 }`; `note` required for `CANCELLED`                                                                                              | 200 `{ order }`                                      | 404; 409 `CONFLICT` "Cannot change status from X to Y" (`details: { from, allowed }`); 409 `INSUFFICIENT_STOCK` on confirmation                                                     |
| GET    | `/admin/boutique-sales/variants` | Staff  | `searchVariantsSchema` `{ search 1–100 }`                                                                                                                                                  | 200 `{ variants }` (≤20, `matchedBy`)                | —                                                                                                                                                                                   |
| POST   | `/admin/boutique-sales`          | Staff  | `createSaleSchema`: `clientRequestId` (uuid), `lines` (as checkout items), `paymentMethod` `CASH`/`CARD`, `discount?` (money), `customerName?`, `customerPhone?`, `internalNote?` (strict) | 201 `{ sale }`; 200 for a repeated `clientRequestId` | 409 `ITEMS_UNAVAILABLE`; 409 `INSUFFICIENT_STOCK` (`details: [{ variantId, sku, availableQuantity }]`); 400 `INVALID_DISCOUNT`; 409 `CONFLICT` (request id used by a website order) |

## Catalogue management (Admin)

| Method | Path                                                          | Validation                                                                                                                                                                                                                | Success                                            | Errors                                                                                                                                                                                         |
| ------ | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/admin/categories`                                           | —                                                                                                                                                                                                                         | 200 `{ categories }`                               | —                                                                                                                                                                                              |
| POST   | `/admin/categories`                                           | `createCategorySchema` (`nameFr/Ar` 1–120, `slug?`, descriptions ≤2000, `sortOrder`, `isActive`)                                                                                                                          | 201 `{ category }`                                 | 409 slug in use; 400 "Could not derive a slug"                                                                                                                                                 |
| GET    | `/admin/categories/:id`                                       | `categoryParamsSchema`                                                                                                                                                                                                    | 200 `{ category }`                                 | 404                                                                                                                                                                                            |
| PATCH  | `/admin/categories/:id`                                       | `updateCategorySchema` (partial, at least one field)                                                                                                                                                                      | 200 `{ category }`                                 | 404; 409 slug                                                                                                                                                                                  |
| DELETE | `/admin/categories/:id`                                       | `categoryParamsSchema`                                                                                                                                                                                                    | 204                                                | 404; 409 "Category has products…"                                                                                                                                                              |
| PUT    | `/admin/categories/:id/image`                                 | multipart field `image` (JPEG/PNG/WebP/AVIF ≤5 MB, content checked)                                                                                                                                                       | 200 `{ category }`                                 | 400 `BAD_REQUEST`/`UPLOAD_ERROR`; 404; 503 "Image uploads are not configured"                                                                                                                  |
| DELETE | `/admin/categories/:id/image`                                 | `categoryParamsSchema`                                                                                                                                                                                                    | 200 `{ category }`                                 | 404                                                                                                                                                                                            |
| GET    | `/admin/brands`                                               | —                                                                                                                                                                                                                         | 200 `{ brands }`                                   | —                                                                                                                                                                                              |
| POST   | `/admin/brands`                                               | `createBrandSchema` (`name` 1–120, `slug?`, `isActive`)                                                                                                                                                                   | 201 `{ brand }`                                    | 409 "A brand with the same name or slug already exists"                                                                                                                                        |
| PATCH  | `/admin/brands/:id`                                           | `updateBrandSchema`                                                                                                                                                                                                       | 200 `{ brand }`                                    | 404; 409                                                                                                                                                                                       |
| DELETE | `/admin/brands/:id`                                           | `brandParamsSchema`                                                                                                                                                                                                       | 204                                                | 404; 409 "Brand has products…"                                                                                                                                                                 |
| PUT    | `/admin/brands/:id/image`                                     | multipart `image` (as categories; SVG refused, D-026)                                                                                                                                                                     | 200 `{ brand }`                                    | 400; 404; 503                                                                                                                                                                                  |
| DELETE | `/admin/brands/:id/image`                                     | `brandParamsSchema`                                                                                                                                                                                                       | 200 `{ brand }`                                    | 404                                                                                                                                                                                            |
| GET    | `/admin/attributes`                                           | —                                                                                                                                                                                                                         | 200 `{ attributes }`                               | —                                                                                                                                                                                              |
| POST   | `/admin/attributes`                                           | `createAttributeSchema` (`name`, `nameAr`, `slug?` not reserved, `allowMultiple`, `sortOrder`)                                                                                                                            | 201 `{ attribute }`                                | 409 slug                                                                                                                                                                                       |
| GET    | `/admin/attributes/:id`                                       | `attributeParamsSchema`                                                                                                                                                                                                   | 200 `{ attribute }`                                | 404                                                                                                                                                                                            |
| PATCH  | `/admin/attributes/:id`                                       | `updateAttributeSchema`                                                                                                                                                                                                   | 200 `{ attribute }`                                | 404; 409 slug; 409 "Some products have several values…" (switching to single choice)                                                                                                           |
| DELETE | `/admin/attributes/:id`                                       | `attributeParamsSchema`                                                                                                                                                                                                   | 204                                                | 409 "Attribute is used by products…"                                                                                                                                                           |
| POST   | `/admin/attributes/:id/values`                                | `createValueSchema` (`label`, `labelAr`, `slug?`, `sortOrder`)                                                                                                                                                            | 201 `{ attribute }`                                | 404; 409 slug                                                                                                                                                                                  |
| PATCH  | `/admin/attributes/:id/values/:valueId`                       | `updateValueSchema`                                                                                                                                                                                                       | 200 `{ attribute }`                                | 404 "Attribute value not found"                                                                                                                                                                |
| DELETE | `/admin/attributes/:id/values/:valueId`                       | `valueParamsSchema`                                                                                                                                                                                                       | 200 `{ attribute }`                                | 409 "Value is used by products…"                                                                                                                                                               |
| GET    | `/admin/products`                                             | `adminListProductsSchema` (`page`, `pageSize`, `search` name/SKU/barcode, `isPublished`, `isFeatured`, `categoryId`, `brandId`)                                                                                           | 200 `{ products, meta, featured: { count, max } }` | —                                                                                                                                                                                              |
| POST   | `/admin/products`                                             | `createProductSchema` (names, descriptions 1–10 000, `slug?`, `gender`, `brandId`, `categoryIds` ≤20, `attributeValueIds` ≤50, `isFeatured`, `variants` 1–50 with `sku`, names, `price`, `stockQuantity`, `barcodes` ≤20) | 201 `{ product }`                                  | 400 unknown brand/categories/attribute values, duplicate SKUs, `INVALID_BARCODE`; 409 SKU in use, `BARCODE_IN_USE`, `FEATURED_LIMIT` (`details.max`)                                           |
| GET    | `/admin/products/:id`                                         | `productParamsSchema`                                                                                                                                                                                                     | 200 `{ product }`                                  | 404                                                                                                                                                                                            |
| PATCH  | `/admin/products/:id`                                         | `updateProductSchema` (partial; adds `isPublished`)                                                                                                                                                                       | 200 `{ product }`                                  | 404; 409 "Cannot publish a product without an active variant"; 409 `FEATURED_LIMIT`                                                                                                            |
| DELETE | `/admin/products/:id`                                         | `productParamsSchema`                                                                                                                                                                                                     | 204                                                | 404; 409 "Product appears in orders; unpublish it instead of deleting"                                                                                                                         |
| POST   | `/admin/products/:id/variants`                                | `addVariantSchema` (`variantInput`)                                                                                                                                                                                       | 201 `{ product }`                                  | 404; 409 SKU/barcode conflicts                                                                                                                                                                 |
| PATCH  | `/admin/products/:id/variants/:variantId`                     | `updateVariantSchema` (no `stockQuantity`, no `barcodes`; strict, partial)                                                                                                                                                | 200 `{ product }`                                  | 404; 409 SKU equals another variant's barcode (`CONFLICT` with owner details)                                                                                                                  |
| DELETE | `/admin/products/:id/variants/:variantId`                     | `variantParamsSchema`                                                                                                                                                                                                     | 200 `{ product }`                                  | 404; 409 "Variant appears in orders…"; 409 "A product must keep at least one variant"                                                                                                          |
| POST   | `/admin/products/:id/variants/:variantId/barcodes`            | `addBarcodeSchema` `{ code ≤200 }` (strict)                                                                                                                                                                               | 201 `{ barcode: { id, code, createdAt } }`         | 400 `INVALID_BARCODE` (`details.reason`: `EMPTY`, `INVALID_LENGTH`, `INVALID_CHECK_DIGIT`, `INVALID_CHARACTERS`); 404; 409 `BARCODE_IN_USE` (`details: { sku, productNameFr, productNameAr }`) |
| DELETE | `/admin/products/:id/variants/:variantId/barcodes/:barcodeId` | `barcodeParamsSchema`                                                                                                                                                                                                     | 204                                                | 404 "Barcode not found"                                                                                                                                                                        |
| POST   | `/admin/products/:id/images`                                  | multipart `image` + `uploadImageSchema` (`altFr?`, `altAr?`, `variantId?`)                                                                                                                                                | 201 `{ product }`                                  | 400 type/content/size, "variantId must be a variant of this product"; 404; 409 "at most 12 images"; 503                                                                                        |
| POST   | `/admin/products/:id/images/reorder`                          | `reorderImagesSchema` `{ imageIds 1–50 }`                                                                                                                                                                                 | 200 `{ product }`                                  | 400 "imageIds must list every image of the product exactly once"                                                                                                                               |
| PATCH  | `/admin/products/:id/images/:imageId`                         | `updateImageSchema` (`altFr/Ar`, `sortOrder`, `variantId`)                                                                                                                                                                | 200 `{ product }`                                  | 404 "Image not found"                                                                                                                                                                          |
| DELETE | `/admin/products/:id/images/:imageId`                         | `imageParamsSchema`                                                                                                                                                                                                       | 200 `{ product }`                                  | 404                                                                                                                                                                                            |

## Stock, delivery, settings, content, dashboard (Admin)

| Method | Path                                | Validation                                                                                             | Success                                                                                                                                                           | Errors                                                              |
| ------ | ----------------------------------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| GET    | `/admin/inventory`                  | `listInventorySchema` (`page`, `pageSize`, `search`, `lowStock`, `threshold` default 3, `productId`)   | 200 `{ variants, meta }` (rows may carry `matchedBy`)                                                                                                             | —                                                                   |
| POST   | `/admin/inventory/adjustments`      | `adjustStockSchema` `{ variantId, quantity (±1 000 000, not 0), note? }` (strict)                      | 201 `{ variant, movement }`                                                                                                                                       | 404 "Variant not found"; 409 "Adjustment would make stock negative" |
| GET    | `/admin/inventory/movements`        | `listMovementsSchema` (`page`, `pageSize`, `variantId`, `orderId`, `search`, `type`, `productId`)      | 200 `{ movements, meta }`                                                                                                                                         | —                                                                   |
| GET    | `/admin/delivery-rates`             | —                                                                                                      | 200 `{ wilayas }` (all 69, rate or null)                                                                                                                          | —                                                                   |
| PUT    | `/admin/delivery-rates/:wilayaCode` | `upsertRateSchema` `{ homeFee, stopDeskFee? (null), isActive }` (strict)                               | 200 `{ rate }`                                                                                                                                                    | 404 "Unknown wilaya"                                                |
| DELETE | `/admin/delivery-rates/:wilayaCode` | `wilayaParamsSchema`                                                                                   | 204                                                                                                                                                               | 404 "No rate configured for this wilaya"                            |
| GET    | `/admin/settings`                   | —                                                                                                      | 200 `{ settings }`                                                                                                                                                | —                                                                   |
| PUT    | `/admin/settings`                   | `updateSettingsSchema` (partial, strict; `whatsappNumber` `+\d{8,15}`; URLs http(s) only; `""` clears) | 200 `{ settings }`                                                                                                                                                | —                                                                   |
| GET    | `/admin/pages`                      | —                                                                                                      | 200 `{ pages: [{ key, page or null }] }`                                                                                                                          | —                                                                   |
| PUT    | `/admin/pages/:key`                 | `upsertPageSchema` (titles 1–160, contents ≤50 000, `isPublished`) (strict)                            | 200 `{ page }`                                                                                                                                                    | 400 "Content is required in both languages" (not for FAQ)           |
| GET    | `/admin/faq`                        | —                                                                                                      | 200 `{ items }`                                                                                                                                                   | —                                                                   |
| POST   | `/admin/faq`                        | `createFaqSchema` (published: all four texts required)                                                 | 201 `{ item }`                                                                                                                                                    | 409 "The FAQ can hold at most 100 questions"                        |
| PUT    | `/admin/faq/reorder`                | `reorderFaqSchema` `{ ids }` (strict)                                                                  | 200 `{ items }`                                                                                                                                                   | 400 "ids must list every question exactly once"; 404                |
| PUT    | `/admin/faq/:id`                    | `updateFaqSchema`                                                                                      | 200 `{ item }`                                                                                                                                                    | 404 "Question not found"                                            |
| DELETE | `/admin/faq/:id`                    | `faqIdSchema`                                                                                          | 204                                                                                                                                                               | 404                                                                 |
| GET    | `/admin/dashboard`                  | —                                                                                                      | 200 summary: `newOrders7d`, `revenue.{today,last30Days,previous30Days,allTime}`, `queue`, `trend`, `topProducts30d`, `website30d`, `topWilayas30d` (D-034, D-045) | —                                                                   |

Dashboard revenue rule (D-034): only `DELIVERED` orders count, by `deliveredAt`.
`revenue = Σ(subtotal − discount)` (delivery fees excluded); `collected = Σ total`.

## Users (Admin)

| Method | Path                        | Validation                                                                                           | Success                                         | Errors                                                                             |
| ------ | --------------------------- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------- | ---------------------------------------------------------------------------------- |
| GET    | `/admin/users`              | `listUsersSchema` (`page`, `pageSize`, `search`, `role`, `status` `active`/`inactive`)               | 200 `{ users, meta }`; each row has `canManage` | —                                                                                  |
| GET    | `/admin/users/:id`          | `userParamsSchema`                                                                                   | 200 `{ user }` + `hasHistory`                   | 404 "User not found"                                                               |
| POST   | `/admin/users`              | `createUserSchema` `{ username, fullName, phone, email?, role ADMIN/SELLER, password ≥12 }` (strict) | 201 `{ user }` (`mustChangePassword = true`)    | 403 `ROLE_NOT_ALLOWED`; 409 `USERNAME_TAKEN`, `PHONE_TAKEN`, `EMAIL_TAKEN`         |
| PATCH  | `/admin/users/:id`          | `updateUserSchema` (partial, strict: `username`, `fullName`, `phone`, `email`, `role`, `isActive`)   | 200 `{ user }`                                  | 403 `ROLE_NOT_ALLOWED`; 409 `SUPER_ADMIN_PROTECTED`, `SELF_CHANGE`, `*_TAKEN`; 404 |
| POST   | `/admin/users/:id/password` | `resetPasswordSchema` `{ password ≥12 }` (strict)                                                    | 200 `{ user }`; sessions deleted                | 403 `ROLE_NOT_ALLOWED`; 409 `SUPER_ADMIN_PROTECTED`, `SELF_CHANGE`                 |
| DELETE | `/admin/users/:id`          | `userParamsSchema`                                                                                   | 204                                             | 403; 409 `SUPER_ADMIN_PROTECTED`, `SELF_CHANGE`, `USER_HAS_HISTORY`                |

# Authentication and authorization

## Sessions

Sources: `server/src/modules/auth/auth.service.ts`, `server/src/middleware/auth.ts`, D-013.

- **Login** (`POST /admin/auth/login`): the username is trimmed and lower-cased, then looked up. The
  password is **always** verified, against a dummy hash when the user does not exist, so unknown
  and known usernames take a similar time. A wrong password, an unknown user and an inactive user
  all get the same `401 "Invalid username or password"`.
- **Token**: 32 random bytes, base64url. The cookie holds the raw token; the `sessions` table stores
  only its SHA-256 hash (`tokenHash`). The session also records IP and user agent.
- **Cookie** `orologio_admin_session` (`sessionCookieOptions`): `httpOnly`, `sameSite: 'strict'`,
  `path: '/api/v1/admin'`, `secure` only when `NODE_ENV=production`, `expires` = session expiry.
- **TTL**: `SESSION_TTL_HOURS` (default 12, at most 720). The expiry is absolute; activity only
  updates `lastSeenAt` (at most once a minute), never `expiresAt`.
- **Validation per request** (`getSessionUser`): no session, an expired one, or an inactive user →
  `null`; `requireAuth` then clears the cookie and answers `401 "Session expired or invalid"`.
- **Cleanup**: `server.ts` deletes expired session rows at start and every hour
  (`deleteExpiredSessions`).
- **Sessions are ended** when: the user logs out (that session); changes their own password or
  username (all others, the current one is kept); an admin deactivates, renames or resets the
  password of the account (all); an owner-recovery script runs (all).

## Password-change requirement

`mustChangePassword` is set when an admin creates the account or resets its password, and by
`user:reset-super-admin-password`. While it is true, `requirePasswordChanged` answers
`403 PASSWORD_CHANGE_REQUIRED "Choose a new password before continuing"` on every admin route except
`/admin/auth/*`. The client sends the user to `/<locale>/admin/password`. `POST /admin/auth/password`
clears the flag. The password policy is 12–256 characters (`passwordPolicy`, `auth.schemas.ts`).
Argon2id parameters: `memoryCost 19456` (19 MiB), `timeCost 2`, `parallelism 1`
(`server/src/lib/password.ts`).

## Roles and who manages whom

Route access is in `server/src/routes.ts` (`ADMIN_ROLES = ['SUPER_ADMIN', 'ADMIN']`,
`server/src/lib/roles.ts`). Account management is in `server/src/modules/users/users.permissions.ts`:

```ts
const MANAGED_ROLES = {
  SUPER_ADMIN: ['ADMIN', 'SELLER'],
  ADMIN: ['SELLER'],
}; // SELLER manages nobody; these are also the roles each one may give
```

- `canManage(actor, target)`: true for your own account, or when the target's role is one you manage.
- Checks run in this order: `ROLE_NOT_ALLOWED` (403) → `SUPER_ADMIN_PROTECTED` (409) →
  `SELF_CHANGE` (409).
- Nobody can give the `SUPER_ADMIN` role through the API (it is not in `ASSIGNABLE_ROLES`, so 400).
  The super admin's account cannot be deactivated, demoted, reset or deleted by anyone, including
  itself (`SUPER_ADMIN_PROTECTED`). Nobody deactivates, demotes, renames, resets or deletes their
  own account through `/admin/users` (`SELF_CHANGE`). Everyone edits their own name, phone and email
  through `PATCH /admin/auth/me`.
- An account with history (orders created, status changes, stock movements) cannot be deleted
  (`USER_HAS_HISTORY`); deactivate it instead.
- Create, update, reset and delete re-read the actor's role and active flag inside one transaction
  under `pg_advisory_xact_lock(7040001)` (`users.guards.ts`), so no decision rests on a role that
  is changing at that moment.
- The panel hides what a role cannot open (`client/src/features/admin/access.ts`). The server
  enforces the same rules independently.

## CSRF protection

Two layers (`server/src/middleware/auth.ts`): the cookie is `SameSite=Strict`, and `requireAuth`
rejects any state-changing request whose `Origin` header is not exactly `CLIENT_ORIGIN`
(`403 FORBIDDEN "Cross-site request rejected"`). `POST /admin/auth/login` has no Origin check
(login CSRF). The security review judged this low impact with `SameSite=Strict` (PROGRESS,
2026-11-25).

## Rate limits

`server/src/middleware/rate-limit.ts`, using `express-rate-limit` with `standardHeaders: 'draft-8'`
(`RateLimit` and `RateLimit-Policy` response headers) and the default in-memory store:

| Limiter                   | Window | Limit | Applied to                                             |
| ------------------------- | ------ | ----- | ------------------------------------------------------ |
| `loginRateLimit`          | 15 min | 10    | `POST /admin/auth/login`, `PATCH /admin/auth/username` |
| `passwordChangeRateLimit` | 15 min | 10    | `POST /admin/auth/password`                            |
| `orderRateLimit`          | 1 h    | 10    | `POST /orders` (idempotent retries count too)          |
| `quoteRateLimit`          | 15 min | 120   | `POST /orders/quote`                                   |

When a limit is exceeded: `429 TOO_MANY_REQUESTS "Too many requests"`. Counters are per IP and per
process. They reset when the API restarts, and only one API process may run (D-048).

## Owner recovery (D-042)

Run on the server by an operator, never through the API (`server/src/modules/users/users.recovery.ts`):

```bash
pnpm --filter server user:reset-super-admin-password -- <username>
#   prints a random 24-character temporary password once; sets mustChangePassword; deletes sessions;
#   refuses a user who is not SUPER_ADMIN
pnpm --filter server user:transfer-super-admin -- <from> <to>
#   one transaction under pg_advisory_xact_lock(7040001): <to> (active ADMIN or SELLER) becomes
#   SUPER_ADMIN, <from> (must be SUPER_ADMIN) becomes ADMIN; both users' sessions deleted
```

The migration `20261124170100_promote_first_super_admin` promotes the oldest active `ADMIN` when no
`SUPER_ADMIN` exists, and does nothing otherwise.

# Configuration

## Server environment (`server/src/config/env.ts`)

`import 'dotenv/config'` loads `server/.env` (in production that is a symlink to
`/srv/orologio/shared/server.env`, `docs/DEPLOYMENT.md` §3.6). The variables are then validated with
zod.

| Variable                | Required?              | Default                 | Effect                                                                                                                                                | Example                                           |
| ----------------------- | ---------------------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| `NODE_ENV`              | no                     | `development`           | `development`, `test` or `production`. Production: `Secure` cookie, `info` logs. Test: silent logs. Development: `debug` logs, Prisma `warn`+`error`. | `production`                                      |
| `PORT`                  | no                     | `4000`                  | Listening port (positive integer). Must match `proxy_pass` in `orologio.conf`.                                                                        | `4000`                                            |
| `HOST`                  | no (yes in production) | all interfaces          | Interface to bind. Production uses `127.0.0.1` so that only Nginx reaches the API (D-048).                                                            | `127.0.0.1`                                       |
| `CLIENT_ORIGIN`         | no                     | `http://localhost:5173` | Must be a URL. Used by CORS, the CSRF Origin check, `robots.txt` and `sitemap.xml`. Must match the browser origin **exactly** (no trailing slash).    | `https://example.dz`                              |
| `DATABASE_URL`          | **yes**                | —                       | Must start with `postgresql://`. Used by the Prisma adapter and `prisma.config.ts`.                                                                   | `postgresql://orologio:…@127.0.0.1:5432/orologio` |
| `SESSION_TTL_HOURS`     | no                     | `12`                    | Admin session lifetime, integer 1–720.                                                                                                                | `12`                                              |
| `CLOUDINARY_CLOUD_NAME` | for uploads            | —                       | Uploads work only when all three credentials are set; otherwise image endpoints answer 503.                                                           | `demo-cloud`                                      |
| `CLOUDINARY_API_KEY`    | for uploads            | —                       | —                                                                                                                                                     | (secret)                                          |
| `CLOUDINARY_API_SECRET` | for uploads            | —                       | —                                                                                                                                                     | (secret)                                          |
| `CLOUDINARY_FOLDER`     | no                     | `orologio/products`     | Prefix of every public id: `<folder>/<productId>/…`, `<folder>/brands/…`.                                                                             | `orologio/products`                               |

**Seed-only variables** (`server/prisma/seed.ts`), read only by `pnpm --filter server db:seed`:
`ADMIN_USERNAME` (username rules), `ADMIN_PHONE` (Algerian phone), `ADMIN_PASSWORD` (≥12),
`ADMIN_NAME` (default `Store Admin`), `ADMIN_EMAIL` (optional).

**Deploy-script variables** (`deploy/scripts/*.sh`): `OROLOGIO_ROOT`, `OROLOGIO_ENV_FILE`,
`OROLOGIO_BACKUP_DIR` (default `/var/backups/orologio`), `OROLOGIO_BACKUP_KEEP_DAYS` (default 30),
`OROLOGIO_BACKUP_REMOTE` (rclone remote; off-server copy when set), `OROLOGIO_SYSTEMCTL` (default
`sudo systemctl`). Defaults are in `deploy/scripts/lib.sh` and each script.

**What happens when a value is missing or wrong.** `env.ts` runs `safeParse`. On failure it prints
`Invalid environment configuration:` followed by `z.treeifyError(...)` (field names and rule
messages, never values) and calls `process.exit(1)`. For example, a missing `DATABASE_URL` produces
an error under `DATABASE_URL`, and a `postgres://` URL produces
`DATABASE_URL must be a postgresql:// connection string`. The module is imported by `logger.ts` and
`prisma.ts`, so **any** server entry point (API, tests, seeds, recovery CLIs) stops on a bad value.
The Prisma CLI reads `DATABASE_URL` separately through `prisma.config.ts` (`env('DATABASE_URL')`).

## Client environment

| Variable            | Required? | Default | Effect                                                                                                                       |
| ------------------- | --------- | ------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `VITE_API_BASE_URL` | no        | `/api`  | axios `baseURL` (`client/src/services/api.ts`). Leave it unset: dev uses the Vite proxy and production uses the same origin. |

The production client needs no settings (`docs/DEPLOYMENT.md` §3.6).

> ⚠ Discrepancy — `server/.env.example` and `client/.env.example` exist, but they could not be read
> for this document: `.claude/settings.json` denies `Read(./**/.env.*)`, which also matches
> `.env.example`. `docs/TASKS.md` (Phase 6) records that `server/.env.example` was **not** updated
> for D-041 (`ADMIN_USERNAME`, `ADMIN_PHONE`, optional `ADMIN_EMAIL`), and PROGRESS (2026-11-25)
> adds `HOST`. Treat `server/src/config/env.ts` and the table above as current, and update the
> example file by hand.

# Running the project

## First setup (development)

```bash
nvm use                                  # Node 20.20.2 from .nvmrc
corepack enable                          # pnpm 12.18.0 from "packageManager"
pnpm install                             # both workspaces; argon2/prisma build scripts allowed
cp server/.env.example server/.env       # then set DATABASE_URL (and Cloudinary for uploads)
pnpm --filter server db:migrate          # prisma migrate dev: applies migrations to your database
pnpm --filter server db:generate         # prisma generate → server/src/generated/prisma
ADMIN_USERNAME=owner ADMIN_PHONE=0555123456 ADMIN_PASSWORD='at-least-12-chars' \
  pnpm --filter server db:seed           # the SUPER_ADMIN account
pnpm --filter server db:seed:categories
pnpm --filter server db:seed:brands
pnpm --filter server db:seed:delivery
pnpm --filter server db:seed:pages
pnpm --filter server db:seed:settings
pnpm dev                                 # client :5173 + server :4000 in parallel
```

`db:migrate` also generates the client: the installed Prisma 7.10.1 describes `migrate dev` as
"apply it to the database, trigger generators (e.g. Prisma Client)" (`prisma migrate dev --help`),
which matches `README.md`. The explicit `db:generate` line is for the cases `CLAUDE.md` mentions:
a fresh clone against a database that is already migrated, or a missing `src/generated/prisma`.
`prisma migrate deploy` (production) does not generate; `pnpm --filter server build` runs
`prisma generate` first.

> ⚠ Discrepancy — `README.md` still describes "WhatsApp ordering" and says `pnpm check` is
> "lint + typecheck + test". The root `package.json` runs `format:check` first, and WhatsApp
> ordering was removed by D-034.

## Database and migrations

| Command (`pnpm --filter server …`) | Runs                    | Use                                                                   |
| ---------------------------------- | ----------------------- | --------------------------------------------------------------------- |
| `db:migrate`                       | `prisma migrate dev`    | Development: apply migrations; with schema changes, create a new one. |
| `db:deploy`                        | `prisma migrate deploy` | Production (used by `release.sh`): apply pending migrations only.     |
| `db:status`                        | `prisma migrate status` | Check for drift or pending migrations.                                |
| `db:generate`                      | `prisma generate`       | (Re)create `server/src/generated/prisma` (git-ignored).               |
| `db:studio`                        | `prisma studio`         | Browse data.                                                          |

The 18 migrations, in order (`server/prisma/migrations/`): `init`, `add_sessions`,
`stock_movements_cascade_variant`, `order_client_request_id`, `brand_image`, `product_attributes`,
`store_address_maps_url`, `gender_single_choice`, `variant_images`, `sales_channels_boutique`,
`faq_items`, `variant_barcodes`, `user_roles_seller`, `user_username_phone`,
`user_role_super_admin`, `promote_first_super_admin`, `checkout_commune_code_conditional_address`, `optional_home_address`. Never edit an applied migration (`CLAUDE.md`).

## Seed scripts

| Command (`pnpm --filter server …`)         | File                            | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Idempotent?                                                                              |
| ------------------------------------------ | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| `db:seed`                                  | `prisma/seed.ts`                | Creates the `SUPER_ADMIN` from `ADMIN_*` variables (validated; values never printed).                                                                                                                                                                                                                                                                                                                                                                                                                                    | Yes: does nothing if the username exists, and never changes that user's role.            |
| `db:seed:categories` [`-- --force-images`] | `prisma/seed-categories.ts`     | Upserts categories from `seeds/categories.json` by slug; uploads each entry's `image` (a file in `client/public/categories/`, checked like an admin upload) to Cloudinary under `categories/seed-<slug>` and sets `imageUrl` / `imagePublicId`. A rerun uploads nothing; an image set in the admin is kept unless `--force-images` (old asset then deleted). Without Cloudinary: text only, images skipped with a warning. Lists categories not in the file with their product counts.                                   | Yes (upsert; never deletes).                                                             |
| `db:seed:brands` [`-- --force-images`]     | `prisma/seed-brands.ts`         | Upserts brands from `seeds/brands.json` by slug (name, active flag); stops before writing if a listed name belongs to another slug. Each entry's `image` (a file in `client/public/brands/`) goes through the same pipeline as the category pictures (`prisma/lib/seed-images.ts`): checked like an admin upload, uploaded once to Cloudinary under `brands/seed-<slug>`, an admin logo kept unless `--force-images`, skipped with a warning without Cloudinary. Lists brands not in the file with their product counts. | Yes (upsert; never deletes).                                                             |
| `db:seed:delivery` [`-- --missing-only`]   | `prisma/seed-delivery-rates.ts` | Upserts indicative per-wilaya fees from `seeds/delivery-rates.json` through the admin upsert. `--missing-only` creates only absent wilayas.                                                                                                                                                                                                                                                                                                                                                                              | Yes; without `--missing-only` it **overwrites** edited fees.                             |
| `db:seed:pages`                            | `prisma/seed-pages.ts`          | Creates missing pages, **published** (D-052; drafted text still holds `[À compléter : …]` markers), and FAQ questions (unpublished while they hold a marker) from `seeds/pages.json`.                                                                                                                                                                                                                                                                                                                                    | Yes: never overwrites content or publish status.                                         |
| `db:seed:settings` [`-- --force`]          | `prisma/seed-settings.ts`       | Fills the store settings (row id 1, D-021) from `seeds/settings.json`, validated with the admin schema (`updateSettingsSchema`; a refused value stops it before writing). Creates the row if missing, fills only null/empty fields (store names only while still `OROLOGIO`); `--force` overwrites every field in the file.                                                                                                                                                                                              | Yes: never overwrites an owner edit unless `--force`.                                    |
| `db:seed:demo-products` [`-- --reset`]     | `prisma/seed-demo-products.ts`  | Demo catalogue from `seeds/demo-products.json` + `client/public/watches/…`, images uploaded to Cloudinary (required). `--reset` deletes `demo-*` products and their images (refused if any is in an order).                                                                                                                                                                                                                                                                                                              | Yes (by slug/SKU/fixed public id). **Never in production** (`docs/DEPLOYMENT.md` §3.10). |

## Day-to-day commands

| Command (repo root) | What it runs                                                                    |
| ------------------- | ------------------------------------------------------------------------------- |
| `pnpm dev`          | `pnpm -r --parallel --if-present dev`: Vite and `tsx watch src/server.ts`       |
| `pnpm build`        | client `tsc -b && vite build`; server `prisma generate && tsc -p tsconfig.json` |
| `pnpm lint`         | ESLint in each workspace                                                        |
| `pnpm typecheck`    | client `tsc -b --noEmit`; server `tsc --noEmit`                                 |
| `pnpm test`         | `vitest run` in each workspace                                                  |
| `pnpm check`        | `format:check` + `lint` + `typecheck` + `test`                                  |
| `pnpm format`       | `prettier --write .`                                                            |
| `pnpm docs:catalog` | regenerates `docs/catalog/*.md` from the database, then runs Prettier on them   |

The built server starts with `pnpm --filter server start` (`node dist/server.js`).

## Production deployment (summary of `docs/DEPLOYMENT.md`, D-048)

- One Ubuntu 24.04 VPS with Nginx (Let's Encrypt TLS; HTTP and `www` redirect to
  `https://<domain>`), the API as one Node process under systemd (`deploy/systemd/orologio-api.service`:
  user `orologio`, `ExecStart=/usr/bin/node dist/server.js`, `Restart=on-failure`, hardening such as
  `ProtectSystem=strict` and `ReadOnlyPaths=/srv/orologio`), and PostgreSQL 16 on the same host.
  Firewall: ports 22, 80 and 443 only.
- Nginx (`deploy/nginx/orologio.conf`): forwards `/api/`, `/robots.txt` and `/sitemap.xml` to
  `127.0.0.1:4000` and overwrites `X-Forwarded-For`; serves `/srv/orologio/current/client/dist` with
  an SPA fallback; `client_max_body_size 6m`; `/assets/` cached for a year, images for a week,
  `index.html` never (`no-cache`). Security headers, including the CSP, come from
  `deploy/nginx/orologio-security-headers.conf`.
- Layout: `/srv/orologio/{repo.git, releases/<UTC time>-<sha>, current → releases/…, shared/server.env, releases.log}`;
  backups in `/var/backups/orologio`.
- **Release**: tag on your machine (`git tag v1.1.0 && git push origin v1.1.0`), then on the server
  `/srv/orologio/current/deploy/scripts/release.sh v1.1.0`. The script fetches the tag, runs
  `pnpm install --frozen-lockfile` and `pnpm build`, takes a `pre-release` backup, runs
  `prisma migrate deploy`, switches `current`, restarts the API, waits up to 30 s for
  `/api/v1/health/ready`, and switches back automatically on failure. It keeps 5 releases.
- **Rollback**: `rollback.sh [release-folder]` switches code only. Migrations never run backwards.
  When the previous code cannot run on the migrated schema, restore the `pre-release` dump into a
  new database (`restore-db.sh`) and point `DATABASE_URL` at it (`docs/DEPLOYMENT.md` §5.2).
- **Backups**: `backup-db.sh daily` from cron at 02:15, a `pg_dump` plus a `.sha256`, 30 days kept,
  optional rclone copy off the server. `restore-db.sh` only writes into an empty database and refuses
  the live one. Do a restore test every month (§6.2).

# Error handling, logging and debugging

## `AppError` and the error envelope

`server/src/lib/errors.ts` defines `AppError(statusCode, code, message, details?)` and helpers.
**Only `AppError` messages reach clients.** Every other error becomes a generic 500. Every failed
request gets the same body:

```json
{
  "error": {
    "code": "INSUFFICIENT_STOCK",
    "message": "Some items exceed the available stock",
    "details": [{ "variantId": "…", "availableQuantity": 1 }]
  }
}
```

| Helper                          | Status | Code                  | Default message            |
| ------------------------------- | ------ | --------------------- | -------------------------- |
| `AppError.badRequest(msg, d?)`  | 400    | `BAD_REQUEST`         | (required)                 |
| `AppError.unauthorized(msg?)`   | 401    | `UNAUTHORIZED`        | "Authentication required"  |
| `AppError.forbidden(msg?)`      | 403    | `FORBIDDEN`           | "Insufficient permissions" |
| `AppError.notFound(msg?)`       | 404    | `NOT_FOUND`           | "Resource not found"       |
| `AppError.conflict(msg, d?)`    | 409    | `CONFLICT`            | (required)                 |
| `AppError.tooManyRequests()`    | 429    | `TOO_MANY_REQUESTS`   | "Too many requests"        |
| `AppError.serviceUnavailable()` | 503    | `SERVICE_UNAVAILABLE` | "Service unavailable"      |

**Every specific code** raised with `new AppError(...)` in `server/src` (from a search of the source):

| Code                       | Status | Message (exact)                                                               | Raised in                                                                  |
| -------------------------- | ------ | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `VALIDATION_ERROR`         | 400    | "Request validation failed" (`details: [{ path, message }]`)                  | `middleware/error-handler.ts` (from `ZodError`)                            |
| `UPLOAD_ERROR`             | 400    | "Image exceeds the 5 MB limit" / "Upload rejected: <multer code>"             | `middleware/error-handler.ts` (from `MulterError`)                         |
| `INTERNAL_ERROR`           | 500    | "An unexpected error occurred"                                                | `middleware/error-handler.ts` (fallback)                                   |
| `PASSWORD_CHANGE_REQUIRED` | 403    | "Choose a new password before continuing"                                     | `middleware/auth.ts`                                                       |
| `INVALID_CURRENT_PASSWORD` | 401    | "The current password is incorrect"                                           | `modules/auth/auth.service.ts`                                             |
| `SAME_PASSWORD`            | 400    | "The new password must differ from the current one"                           | `modules/auth/auth.service.ts`                                             |
| `ROLE_NOT_ALLOWED`         | 403    | "Your role cannot manage this account or role"                                | `modules/users/users.permissions.ts`                                       |
| `SUPER_ADMIN_PROTECTED`    | 409    | "The owner's account cannot be deactivated, demoted, deleted or reset here"   | `modules/users/users.permissions.ts`                                       |
| `SELF_CHANGE`              | 409    | "You cannot deactivate, demote or delete your own account" (or a variant)     | `modules/users/users.permissions.ts`                                       |
| `USER_HAS_HISTORY`         | 409    | "This account has recorded activity; deactivate it instead"                   | `modules/users/users.service.ts`                                           |
| `USERNAME_TAKEN`           | 409    | "Another account already uses this username"                                  | `modules/users/users.errors.ts`                                            |
| `PHONE_TAKEN`              | 409    | "Another account already uses this phone number"                              | `modules/users/users.errors.ts`                                            |
| `EMAIL_TAKEN`              | 409    | "Another account already uses this email address"                             | `modules/users/users.errors.ts`                                            |
| `ITEMS_UNAVAILABLE`        | 409    | "Some items are no longer available" / "…are inactive or no longer exist"     | `modules/orders/orders.service.ts`, `modules/boutique/boutique.service.ts` |
| `INSUFFICIENT_STOCK`       | 409    | "Some items exceed the available stock" / "Insufficient stock for this order" | `orders.service.ts`, `boutique.service.ts`, `admin-orders.service.ts`      |
| `INVALID_DISCOUNT`         | 400    | "The discount cannot exceed the subtotal" (`details.subtotal`)                | `modules/boutique/boutique.service.ts`                                     |
| `FEATURED_LIMIT`           | 409    | "At most 8 products can be featured" (`details.max`)                          | `modules/products/products.service.ts`                                     |
| `INVALID_BARCODE`          | 400    | "Invalid barcode" (`details.reason`)                                          | `modules/products/barcodes.service.ts`                                     |
| `BARCODE_IN_USE`           | 409    | `Barcode "<code>" is already in use` (`details`: owner SKU and names)         | `modules/products/barcodes.service.ts`                                     |

All other failures use the generic helpers with a specific message ("Order not found", "Category has
products; …", "Image uploads are not configured", and so on). See the API tables in section 6.

## How framework errors are translated (`toAppError`)

| Error                                     | Becomes                                                                  |
| ----------------------------------------- | ------------------------------------------------------------------------ |
| `AppError`                                | itself                                                                   |
| `ZodError` (from `validate`)              | 400 `VALIDATION_ERROR`, `details: [{ path: "customer.phone", message }]` |
| `multer.MulterError`                      | 400 `UPLOAD_ERROR`; `LIMIT_FILE_SIZE` → "Image exceeds the 5 MB limit"   |
| Prisma `P2002` (unique)                   | 409 `CONFLICT` "A record with the same unique value already exists"      |
| Prisma `P2025` (record not found)         | 404 `NOT_FOUND` "Resource not found"                                     |
| Prisma `P2003` (foreign key)              | 409 `CONFLICT` "Operation conflicts with related records"                |
| Body parser error (`type` + 4xx `status`) | same status, `BAD_REQUEST` "Malformed request body"                      |
| anything else                             | 500 `INTERNAL_ERROR`; the real error is logged, not returned             |

Modules translate some Prisma errors themselves first. `users.errors.ts` (`rethrowTaken`) reads the
violated unique index from `meta.target` or, with the pg adapter,
`meta.driverAdapterError.cause.constraint` and maps it to `USERNAME_TAKEN`/`PHONE_TAKEN`/`EMAIL_TAKEN`.
`barcodes.service.ts` (`conflictFor`) turns a concurrent duplicate insert into
`409 BARCODE_IN_USE` instead of a 500. `orders.service.ts` (`isUniqueViolation`) uses a
`clientRequestId` clash to return the order that won the race.

**What is hidden**: stack traces, Prisma messages, Cloudinary errors (an upload failure after the
checks is a plain `Error` → 500), database CHECK-constraint violations, and the details of a failed
env validation (printed to the console only).

## How the client shows errors

- **`ApiError`** (`client/src/services/api.ts`) carries `status`, `code`, `message` and `details`.
  The client shows translated messages chosen by status or code. It never displays the server's
  English `message` directly.
- **Route errors**: loaders throw. `ErrorPage` (`client/src/pages/ErrorPage.tsx`) is the
  `errorElement` of `/:locale`. It shows "not found" for a `Response` 404 or an `ApiError` 404, and
  a generic error otherwise (`states.notFound`, `states.error` in the dictionaries). It wraps its
  own `I18nProvider` because it can render outside the layout.
- **Admin mutations**: `useAction()` (`client/src/features/admin/useAction.ts`) picks the message
  in this order: `describe(err)` → `codes[err.code]` → `conflict` (409) → `unavailable` (503) →
  `error`. Successes clear after 2 s (`useFadingSuccess`); errors stay until the next action.
  Shared code maps: `features/admin/users/userErrors.ts` (`useUserErrorCodes`),
  `features/admin/catalog/barcodeMessages.ts` (`barcodeErrorMessage`, which names the variant that
  owns a code). Field errors come from `features/admin/catalog/fieldErrors.ts` and `FieldError.tsx`.
  There is no toast library: messages are inline `Notice` / `FlashNotice` components
  (`client/src/components/admin/Notice.tsx`).
- **Checkout** (`client/src/pages/CheckoutPage.tsx`): form errors come from the zod schema in
  `features/checkout/schema.ts`, whose issue messages are keys of the `checkout` dictionary. On
  submit: 409 → revalidate the cart and show the lines that need review; 429 → a "too many
  attempts" message; 400 → a validation message.
- **Login** (`AdminLoginPage.tsx`): 429 gets its own message; every other failure gets the
  generic "invalid credentials" text.

## Logging (pino)

- Logger: `server/src/lib/logger.ts`. The level is `silent` in `test`, `info` in `production`, and
  `debug` otherwise. Output is **JSON lines on stdout**; there is no pretty printer and no log file.
- Request logs: `pino-http` writes one line per request when it finishes, at `info` level:
  `"request completed"`, or `"request errored"` for status ≥ 500. Each line includes `req`
  (method, url, headers), `res` (status, headers), `responseTime` and `req.id`.
- **Request ids** are pino-http's default: an integer counter per process (`req.id`). They are not
  read from or sent in any HTTP header, and they restart at 1 with each process. Use them to match a
  request line with the `Unhandled error` line for the same request.
- Errors: `errorHandler` logs only status ≥ 500, as
  `logger.error({ err, reqId, method, url }, 'Unhandled error')`. 4xx answers appear only in the
  request line.
- Other lines: `OROLOGIO API listening` (host, port, env), `Deleted expired sessions`, `Expired
session cleanup failed`, failed Cloudinary deletes (logged without failing the request, D-026),
  and Prisma's own `warn`/`error` output (`server/src/lib/prisma.ts`).
- Redacted: `req.headers.authorization`, `req.headers.cookie`, `res.headers["set-cookie"]`.
- **Where to read them**: in development, the terminal running `pnpm dev` (pipe through
  `npx pino-pretty` if you want readable output; it is not a project dependency). In production,
  journald: `journalctl -u orologio-api -f`. Nginx writes `/var/log/nginx/access.log` and
  `error.log`. Release history is in `/srv/orologio/releases.log`, backup logs in
  `journalctl -t orologio-backup`.

```bash
# production: all 5xx in the last hour, with the matching error line
journalctl -u orologio-api --since "1 hour ago" -o cat | grep -E '"statusCode":5|Unhandled error'
```

## Troubleshooting playbook

| Symptom                                                                                                                                     | Probable cause                                                                                                                                                                                                       | Where to look                                                                                      | Fix                                                                                                                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Server exits at start with `Invalid environment configuration:`                                                                             | A variable fails `env.ts`: missing `DATABASE_URL`, `postgres://` instead of `postgresql://`, `CLIENT_ORIGIN` not a URL, `SESSION_TTL_HOURS` > 720                                                                    | The printed tree names the field; `server/src/config/env.ts`                                       | Fix `server/.env` (prod: `shared/server.env`), restart.                                                                                  |
| `Cannot find module '…/generated/prisma/client.js'` or typecheck errors on `generated/prisma`                                               | The Prisma client was never generated (git-ignored folder), or the schema changed                                                                                                                                    | `server/src/generated/prisma/`                                                                     | `pnpm --filter server db:generate`.                                                                                                      |
| `migrate dev` asks to reset the database, or reports drift                                                                                  | The database was changed by hand, or an applied migration was edited                                                                                                                                                 | `pnpm --filter server db:status`; `server/prisma/migrations/`                                      | Never edit applied migrations. In dev, reset a throwaway database; in prod, add a new forward migration.                                 |
| `/api/v1/health/ready` returns 503 "Database is not reachable"; Prisma `ECONNREFUSED`                                                       | PostgreSQL is down, wrong host/port/password, or the database does not exist                                                                                                                                         | `journalctl -u postgresql`, the `DATABASE_URL` host and port, `psql "$DATABASE_URL" -c 'select 1'` | Start PostgreSQL; fix the URL; create the role and database (`docs/DEPLOYMENT.md` §3.3).                                                 |
| Admin keeps returning to the login page (401 loop)                                                                                          | Cookie not sent: `NODE_ENV=production` over plain HTTP (the `Secure` cookie is dropped); session expired (`SESSION_TTL_HOURS`); account deactivated; cookie path is `/api/v1/admin`, so the API must be on that path | DevTools → Application → Cookies; the `Set-Cookie` on login; `sessions` table                      | Use HTTPS in production, or `NODE_ENV=development` locally; sign in again; reactivate the account.                                       |
| Every admin call returns 403 `PASSWORD_CHANGE_REQUIRED`                                                                                     | Account created or reset by an admin                                                                                                                                                                                 | `users.mustChangePassword`                                                                         | Change the password at `/<locale>/admin/password` (`POST /admin/auth/password`).                                                         |
| Seller sent to "Vente boutique" or gets 403 `FORBIDDEN`                                                                                     | Admin-only route for the `SELLER` role (by design, D-040)                                                                                                                                                            | `server/src/routes.ts`; `client/src/features/admin/access.ts`                                      | Use an admin account, or change the role (who may do it: section 7).                                                                     |
| Admin GET requests work but saves fail with 403 "Cross-site request rejected"                                                               | `Origin` ≠ `CLIENT_ORIGIN`: the client was opened at `127.0.0.1:5173` instead of `localhost:5173`, a trailing slash or `www.` in `CLIENT_ORIGIN`, or a proxy rewrote the origin                                      | Request headers in DevTools; `CLIENT_ORIGIN`                                                       | Open the exact origin; set `CLIENT_ORIGIN` exactly (no trailing slash); redirect `www` (Nginx does).                                     |
| Browser console shows a CORS error                                                                                                          | The client calls the API from another origin (for example `VITE_API_BASE_URL` set to `http://localhost:4000`) and that origin ≠ `CLIENT_ORIGIN`                                                                      | Network tab; `client/src/services/api.ts`; `app.ts` CORS                                           | Leave `VITE_API_BASE_URL` unset (use the Vite proxy or one origin). The design assumes one origin: the cookie is `SameSite=Strict`.      |
| Image upload: 503 "Image uploads are not configured"                                                                                        | One of the three `CLOUDINARY_*` credentials is missing                                                                                                                                                               | `server/src/lib/cloudinary.ts` (`isConfigured`)                                                    | Set all three, restart.                                                                                                                  |
| Image upload: 400 `UPLOAD_ERROR` "Image exceeds the 5 MB limit", 400 "Unsupported image type…", 400 "File content is not a supported image" | File over 5 MB, or not JPEG/PNG/WebP/AVIF (SVG is refused), or content does not match                                                                                                                                | `server/src/middleware/upload.ts`                                                                  | Convert or resize the file (`client/scripts/optimize-images.py` exists for site images).                                                 |
| Image upload: 413 page from Nginx                                                                                                           | Body over `client_max_body_size 6m`                                                                                                                                                                                  | `/var/log/nginx/error.log`                                                                         | Use a smaller file (the API limit is 5 MB anyway).                                                                                       |
| Image upload: 500 `INTERNAL_ERROR`                                                                                                          | Cloudinary refused the upload (bad secret, network)                                                                                                                                                                  | The `Unhandled error` log line with the same `reqId`                                               | Check the credentials and outbound network.                                                                                              |
| Image upload: 409 "A product can have at most 12 images"                                                                                    | Limit reached                                                                                                                                                                                                        | `images.service.ts`                                                                                | Delete an image first.                                                                                                                   |
| 429 `TOO_MANY_REQUESTS`                                                                                                                     | A limiter was exceeded (section 7); behind a proxy without `X-Forwarded-For`, every visitor shares one IP                                                                                                            | The `RateLimit` response headers; Nginx `proxy_set_header X-Forwarded-For`                         | Wait for the window to pass, or restart the API (in-memory counters). Keep exactly one proxy hop (`trust proxy` = 1).                    |
| Arabic page laid out left to right, or mixed directions                                                                                     | A component uses physical CSS (`left`/`ml-`) instead of logical (`start`/`ms-`), or renders outside `I18nProvider`                                                                                                   | `<html dir>` in DevTools; `client/src/lib/i18n/provider.tsx`; `docs/DESIGN.md` §10                 | Use logical properties; render inside `LocaleBoundary`.                                                                                  |
| A string shows in French on the Arabic site, or the i18n test fails                                                                         | Key missing in `ar.ts` (or `fr.ts`), or an empty string                                                                                                                                                              | `client/src/lib/i18n/i18n.test.ts`                                                                 | Add the key to both dictionaries.                                                                                                        |
| Page shows old data after a save                                                                                                            | The loader did not run again: navigating with `preventScrollReset` or a `shouldRevalidate` that returns false (the inventory `?adjust` panel), or the page keeps local state                                         | `client/src/app/router.tsx` (`inventoryShouldRevalidate`)                                          | Navigate or call `revalidate()` (`useRevalidator`) after the mutation; check `shouldRevalidate`.                                         |
| Server tests fail with connection errors or many DB-backed failures                                                                         | No `DATABASE_URL`, or the database is down, or migrations are not applied                                                                                                                                            | `server/.env`; `pnpm --filter server db:status`                                                    | Point `DATABASE_URL` at a disposable local database, run `db:migrate`, retry. Report such runs as **not run / blocked**, not as passing. |
| Checkout says items must be reviewed; `POST /orders` 409                                                                                    | Price or stock changed since the item was put in the cart (`ITEMS_UNAVAILABLE` / `INSUFFICIENT_STOCK`)                                                                                                               | The response `details`                                                                             | Expected behaviour (D-023). The cart page re-quotes.                                                                                     |
| Confirming an order: 409 `INSUFFICIENT_STOCK`                                                                                               | Pending orders reserve no stock (D-018); another order or a boutique sale took it                                                                                                                                    | Dashboard "À confirmer" short-stock warning; inventory                                             | Adjust stock or cancel the order.                                                                                                        |
| `release.sh` stops before switching                                                                                                         | Install, build, backup or migration failed (`current` is untouched)                                                                                                                                                  | Script output; `releases.log`                                                                      | Fix and rerun (`docs/DEPLOYMENT.md` §4).                                                                                                 |
| `release.sh` switched back automatically                                                                                                    | The API was not ready within 30 s (env error, DB, crash)                                                                                                                                                             | `journalctl -u orologio-api -n 100`                                                                | Fix the cause; rerun. Read the migrations before any rollback (§5).                                                                      |
| Production 502 from Nginx                                                                                                                   | The API is down or listening on another port or host                                                                                                                                                                 | `systemctl status orologio-api`; `PORT`/`HOST` vs `proxy_pass`                                     | Restart; align `PORT`, `HOST=127.0.0.1` and `orologio.conf`.                                                                             |
| Browser console shows a CSP violation in production                                                                                         | A new external source (font, script, image host) not in the CSP                                                                                                                                                      | `deploy/nginx/orologio-security-headers.conf`                                                      | Add the source deliberately, or keep the asset local.                                                                                    |

## How to trace a failing request end to end

1. **Reproduce in the browser** with DevTools → Network open. Note the method, URL, status and the
   response body `{ error: { code, message, details } }`. The `code` is the key fact.
2. **Find the client code that sent it.** URLs map to `client/src/services/*.ts`. Search for the
   path, for example `grep -rn "boutique-sales" client/src/services`. Then find the loader in
   `client/src/app/router.tsx`, or the page that calls it.
3. **Find the route**: `server/src/routes.ts` gives the mount point and the guards (auth, password,
   role). The module's `*.router.ts` gives the middleware chain (`validate(...)`, limiter, upload)
   and the service function.
4. **Classify by code**:
   - `VALIDATION_ERROR`: compare `details[].path` with the schema in `*.schemas.ts`.
   - `UNAUTHORIZED`, `FORBIDDEN`, `PASSWORD_CHANGE_REQUIRED`: section 7 and the troubleshooting
     table above.
   - Business codes (`INSUFFICIENT_STOCK`, `CONFLICT` …): search for the code or message in
     `server/src/modules`: `grep -rn "INSUFFICIENT_STOCK" server/src/modules`.
   - `INTERNAL_ERROR`: go to the logs (next step).
5. **Read the server log**. In dev, the `pnpm dev` terminal; in prod, `journalctl -u orologio-api`.
   Find the `request errored` line for the URL, take its `req.id`, and find the `Unhandled error`
   line with the same `reqId`. Its `err` has the stack.
6. **Reproduce without the browser**. For public endpoints, `curl -s localhost:4000/api/v1/...`. For
   admin endpoints, log in and reuse the cookie, and send `Origin` on writes:

   ```bash
   curl -s -c /tmp/c -H 'Content-Type: application/json' \
     -d '{"username":"owner","password":"…"}' localhost:4000/api/v1/admin/auth/login
   curl -s -b /tmp/c -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' \
     -X PATCH -d '{"status":"CONFIRMED"}' localhost:4000/api/v1/admin/orders/<id>/status
   ```

7. **Check the data**: `pnpm --filter server db:studio`, or `psql`. For stock problems, read
   `stock_movements` for the `orderId`/`variantId`. For status problems, read
   `order_status_history`.
8. **Fix with a test**: add a failing case to the module's `*.test.ts` first (section 11), then fix.
   The `/fix-bug` workflow is in `.claude/commands/`.

## How to debug a failing test

1. Run only that file: `pnpm --filter server exec vitest run src/modules/orders/orders.test.ts`
   (or `client`). Narrow further with `-t "part of the test name"`.
2. Server test failing on connection or "relation does not exist": the tests use the real database
   in `DATABASE_URL` (loaded from `server/.env`), with no mocks. Apply migrations
   (`db:migrate`), and generate the client (`db:generate`).
3. Logs are `silent` under `NODE_ENV=test` (`vitest.config.ts` sets it). To see them while
   debugging, temporarily print `res.body` in the test. Every failing response carries `error.code`.
4. Flaky only when the whole suite runs: files share one database. Tests must assert on their own
   rows, not on whole-table totals. PROGRESS (2026-11-25) records two causes fixed this way:
   variants sharing `createdAt` inside one transaction, and dashboard totals compared across files.
5. Admin endpoints in tests: use `adminSession(app, email)` from `server/src/test/admin-session.ts`.
   It creates a user, logs in, and sends the cookie plus `Origin: CLIENT_ORIGIN` on every request.
   Without `Origin`, writes get 403.
6. Client component tests run in jsdom. `Not implemented: Window's scrollTo()` warnings are
   harmless (they appear in a passing run).
7. Watch mode: `pnpm --filter server exec vitest` (without `run`).

# Testing

| Workspace | Runner                                                           | Files                                                                                                                                           | Count (latest recorded)                            | Database                                |
| --------- | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- | --------------------------------------- |
| server    | Vitest 4.1.12 + supertest                                        | 33 files: `src/**/*.test.ts` next to the code (`modules/*/*.test.ts`, `lib/*.test.ts`, `middleware/*.test.ts`, `app.test.ts`, `routes.test.ts`) | **201 passed** (run for this document, 2026-11-29) | **Real PostgreSQL** from `DATABASE_URL` |
| client    | Vitest 4.1.12 (node; jsdom per component test) + Testing Library | 30 files: `src/**/*.test.ts(x)`                                                                                                                 | **180 passed** (run for this document, 2026-11-29) | none                                    |

- Run everything: `pnpm test`. One workspace: `pnpm --filter server test`. One file:
  `pnpm --filter server exec vitest run src/lib/phone.test.ts`. One test: add `-t "name"`.
- **Server DB requirement**: the tests create and delete their own rows in the database named by
  `DATABASE_URL`. Use a disposable local database, never production. Without a reachable database,
  the DB-backed tests fail. Report that as "not run / blocked" (`CLAUDE.md`).
- **Covered** (from the test file names): every module's HTTP behaviour (auth, username change,
  boutique sales, brands and logos, categories and images, dashboard, delivery, FAQ, health,
  inventory, website and admin orders, pages, products, barcodes, images, SEO, settings, users,
  permissions, the D-042 migration and the recovery CLIs), middleware (auth, validate, error handler,
  rate limit), libraries (barcode, phone, slug). Client: i18n key parity, cart, catalog query and
  pagination, home selection, variant images, ring geometry, SEO, image URLs, phone, barcode,
  formatting, admin access and initials, and components (Header, Footer, FaqList, RichContent).
- **Notable gaps** (PROGRESS, TASKS Phase 7): no automated end-to-end browser tests in the repo (the
  32-check puppeteer run was kept outside the repository); no tests for `deploy/scripts`
  (`bash -n` only, no `shellcheck`); no tests for most admin page components; no screen reader or
  real-device testing; nothing tested on a production host (HTTPS cookies, Nginx, CSP).

# Extending the project

Follow `AGENTS.md` (working protocol) and the slash-command workflows in `.claude/commands/`
(`/new-feature`, `/fix-bug`, `/review-code`). Record new decisions in `docs/DECISIONS.md` and update
`docs/TASKS.md` and `docs/PROGRESS.md`.

## Add an API module

1. Create `server/src/modules/<name>/` with `<name>.schemas.ts`, `<name>.service.ts`,
   `<name>.router.ts` and `<name>.test.ts`.
2. Schemas: group them as `{ body, query, params }`. Use `.strict()` for write bodies, `moneySchema`
   for amounts, `paginationQuery` for lists, and `phoneSchema` for phone numbers.
3. Service: use Prisma from `server/src/lib/prisma.ts`. Put multi-step writes in
   `prisma.$transaction`. Throw `AppError` with a stable `code` for anything the client must tell
   apart.
4. Router, following the existing pattern:

   ```ts
   export const adminThingsRouter = Router();
   adminThingsRouter.post('/', validate(createThingSchema), async (_req, res, next) => {
     try {
       const { body } = getInput<typeof createThingSchema>(res);
       res.status(201).json({ thing: await things.create(body, currentUser(res).id) });
     } catch (err) {
       next(err);
     }
   });
   ```

5. Mount it in `server/src/routes.ts`. Public routes go on `apiRouter`. Admin routes go on
   `adminRouter`, **after** `requireRole(...ADMIN_ROLES)`, or with `staff` if sellers need them.
   Add a rate limiter for anything abuse-prone.
6. Tests: supertest against `createApp()`, and `adminSession` for admin calls. Cover the role
   checks.
7. Client: add functions to `client/src/services/admin.ts` (or `catalog.ts`) and types to
   `client/src/types/`.

## Add an admin page

1. Create `client/src/pages/admin/Admin<Thing>Page.tsx` and export the loader data type.
2. Add a child route under the `admin` route in `client/src/app/router.tsx`, using
   `lazy: lazyPage(() => import('@/pages/admin/Admin<Thing>Page'), 'Admin<Thing>Page')` and a
   loader. Wrap the loader in `adminOnly(...)` unless sellers may open the page.
3. Add the path to `adminPaths` (`client/src/lib/paths.ts`) and the menu item with its `roles` in
   `client/src/features/admin/AdminLayout.tsx` (`navForRole`).
4. For mutations, use `useAction()` with translated `error`/`codes`, and
   `useFormDirty`/`useUnsavedChangesGuard` for forms. Use the shared `Pagination` for lists (D-044).
5. Add every string to both dictionaries (next recipe).

## Add a storefront page

1. Create `client/src/pages/<Thing>Page.tsx`. Add a child of the `SiteLayout` route in
   `router.tsx` (path without locale), with a loader that calls `services/catalog.ts`.
2. Add a builder to `paths` in `client/src/lib/paths.ts`.
3. Set the metadata with `usePageMeta` and the rules in `client/src/lib/seo.ts`. Private screens
   are `noindex` (D-046). Add the page to `seo.service.ts` if it belongs in the sitemap, and to
   `PRIVATE_PATHS` if it must not be indexed.
4. Check both directions (`/fr/…` and `/ar/…`), reduced motion, and phone width (`docs/DESIGN.md`).

## Add a Prisma field (with a migration)

1. Edit `server/prisma/schema.prisma`, using `Decimal(12,2)` for money and `…Fr`/`…Ar` for text.
2. `pnpm --filter server exec prisma migrate dev --name <short_name> --create-only` writes
   `prisma/migrations/<timestamp>_<short_name>/migration.sql` without applying it. Read the SQL and
   add any CHECK constraint or data move by hand, then run `pnpm --filter server db:migrate` to
   apply it (this also regenerates the client). Without `--create-only` the migration is applied at
   once.
3. Update the service `select`s, the schemas, the client types and the tests.
4. Never edit an applied migration. A migration that renames or drops something makes the code
   rollback unsafe (`docs/DEPLOYMENT.md` §5.1), so mention that in the release notes.

## Add an i18n string

1. Add the key to the right section of `client/src/lib/i18n/fr.ts` **and** `ar.ts` (`{name}`
   placeholders allowed).
2. Use it with `const t = useT(); t('section', 'key', { name })`. For API fields, use
   `pick(obj, 'name', locale)`.
3. `pnpm --filter client test` runs the parity and no-empty-string checks.

## Regenerate `docs/catalog`

The three files are generated from the database by `server/scripts/docs-catalog.ts`. Change the
data (in the admin or the seeds), then run `pnpm docs:catalog` from the root. It writes
`categories.md`, `attributes.md` and `marques.md` and formats them with Prettier. Never hand-edit
them.

# Security notes

- **Passwords**: Argon2id 19 MiB / t=2 / p=1. Login runs a dummy verification for unknown users.
  Passwords are 12–256 characters. Password changes and resets end other sessions.
- **Sessions**: an opaque 32-byte token in an `HttpOnly`, `SameSite=Strict` cookie scoped to
  `/api/v1/admin`, `Secure` in production. Only the SHA-256 hash is stored. Expired rows are swept
  every hour.
- **Headers**: `helmet()` on the API. Nginx adds HSTS, `nosniff`, referrer policy, permissions
  policy, COOP and a CSP limited to the site, Google Fonts, `res.cloudinary.com` images and admin
  `blob:` previews, with no inline scripts and no `eval` (`deploy/nginx/orologio-security-headers.conf`).
- **Uploads**: admin only, in memory, at most 5 MB, one file. The declared MIME type must be
  JPEG/PNG/WebP/AVIF, and so must the content sniffed by `file-type`. SVG is refused because it can
  carry scripts (D-026). The browser never gets Cloudinary credentials.
- **Input**: every route validates with zod; write bodies are `.strict()`. Raw SQL is used only for
  advisory locks with constant keys (`$executeRawUnsafe` with a numeric constant). Settings URLs are
  http(s) only, and the footer drops other schemes (PROGRESS, security review).
- **Secrets**: only in `server/.env` / `shared/server.env` (mode 600, never committed: `.gitignore`
  ignores `.env` and `.env.*` except `.env.example`). Logs redact cookies and `Set-Cookie`. Keep a
  copy of `server.env` in the owner's password manager; it is not in the backups.
- **Privacy**: guest checkout collects only what delivery needs. There is no public order lookup.
  Order numbers are random.

**Known risks and TODOs**

- Rate limits are in memory: one process only, and they reset on restart (D-048).
- `trust proxy = 1`: running behind zero or two proxies breaks per-IP limits (D-048).
- Login has no Origin check (accepted, PROGRESS 2026-11-25).
- No WCAG 2.2.2 pause control on the brand marquee for touch users (accepted by the owner, D-026).
- `server/.env.example` is out of date (TASKS Phase 6).

> ⚠ Discrepancy — two different advisory locks share the key `7_040_001`: `USERS_LOCK_KEY` in
> `server/src/modules/users/users.guards.ts` and `CODES_LOCK_KEY` in
> `server/src/modules/products/barcodes.service.ts`. The featured-products lock uses `7_039_001`.
> This is not a correctness bug: the only effect is that account changes and barcode/SKU saves wait
> for each other. It probably comes from D-043 being written as D-040 on a parallel branch (see the
> D-043 "Numbering" note). Changing it is a code change and was not made here.

# Decision log summary

Full text: [`docs/DECISIONS.md`](../DECISIONS.md). Status as recorded there.

| ID    | Decision (one line)                                                                              | Status                                         |
| ----- | ------------------------------------------------------------------------------------------------ | ---------------------------------------------- |
| D-001 | Sell only in Algeria.                                                                            | Accepted                                       |
| D-002 | Prices and totals in DZD; no floating point for money.                                           | Accepted                                       |
| D-003 | PostgreSQL.                                                                                      | Accepted                                       |
| D-004 | Prisma as the ORM.                                                                               | "Proposed" in the file; implemented (Prisma 7) |
| D-005 | Node.js + Express REST API.                                                                      | Accepted                                       |
| D-006 | React + Vite client.                                                                             | Accepted                                       |
| D-007 | Tailwind CSS and Framer Motion, restrained motion, reduced motion respected.                     | Accepted                                       |
| D-008 | Website and WhatsApp ordering.                                                                   | Superseded by D-034                            |
| D-009 | COD is the only website payment.                                                                 | Accepted; amended by D-034                     |
| D-010 | Arabic and French.                                                                               | Accepted                                       |
| D-011 | "Luxury Typography" style in forest green and champagne.                                         | Accepted                                       |
| D-012 | Images in Cloudinary, uploaded by the server after size/type/content checks.                     | Accepted                                       |
| D-013 | DB sessions with a hashed opaque token in an HttpOnly cookie; Argon2id.                          | Accepted (amended by D-041, D-042)             |
| D-014 | Node 20.20, pnpm 12 workspace, TypeScript, exact versions.                                       | Accepted                                       |
| D-015 | Guest checkout only; `customerId` and the `CUSTOMER` role kept for later.                        | Accepted                                       |
| D-016 | Variants with their own SKU, price and stock; at least one per product.                          | Accepted (amended by D-029, D-043)             |
| D-017 | Many-to-many categories; brand and gender on products.                                           | Accepted (partly superseded by D-027)          |
| D-018 | Stock decremented on confirmation and restored once on cancellation; DELIVERED is final.         | Accepted                                       |
| D-019 | Delivery fees per wilaya, HOME and STOP_DESK.                                                    | Accepted (69 wilayas since D-033)              |
| D-020 | Staff typed in WhatsApp orders.                                                                  | Superseded by D-034                            |
| D-021 | Owner supplies WhatsApp number, contact details and policy texts through the admin.              | Accepted                                       |
| D-022 | Every URL prefixed with `/fr` or `/ar`; typed dictionaries; `lang`/`dir` on `<html>`.            | Accepted                                       |
| D-023 | Client-side cart, server quote, idempotent `clientRequestId`, `ORO-` numbers, order rate limits. | Accepted                                       |
| D-024 | Cart-level WhatsApp ordering.                                                                    | Superseded by D-034                            |
| D-025 | Full admin catalogue screens; stock only through adjustments; homepage copy in the dictionaries. | Accepted                                       |
| D-026 | Optional brand logos and the home brand marquee; no SVG logos.                                   | Accepted                                       |
| D-027 | Filterable attributes (`attributes`, `attribute_values`, join table); `?<slug>=` filters.        | Accepted                                       |
| D-028 | Home collections as a turning 3D ring.                                                           | Accepted                                       |
| D-029 | Images optionally linked to a variant (`variantId`, SetNull).                                    | Accepted                                       |
| D-030 | Full-bleed photo hero on the home page.                                                          | Accepted                                       |
| D-031 | Full-bleed photo for the home story section.                                                     | Accepted                                       |
| D-032 | "Fall perspective" entrance for product grids.                                                   | Accepted                                       |
| D-033 | 69 wilayas (2026 division).                                                                      | Accepted                                       |
| D-034 | Two channels: WEBSITE (COD) and BOUTIQUE (cash/card recorded); WhatsApp contact only.            | Accepted                                       |
| D-035 | Admin image changes are applied when Save is pressed.                                            | Accepted                                       |
| D-036 | Storefront menu: Accueil · Boutique · Genre · À propos.                                          | Accepted                                       |
| D-037 | FAQ questions, a formatting subset for page content, drafted information pages.                  | Accepted (amended by D-052)                    |
| D-038 | One curated home "Sélection" section and a "Nouveau" badge.                                      | Accepted                                       |
| D-039 | At most 8 featured products; featured filter in the admin.                                       | Accepted                                       |
| D-040 | Staff accounts: administrators and sellers, forced password change.                              | Accepted (amended by D-042)                    |
| D-041 | Sign-in by username; every account has a phone; email optional.                                  | Accepted                                       |
| D-042 | Super admin (the owner's account), who-manages-whom rules, recovery CLIs.                        | Accepted                                       |
| D-043 | Several normalized barcodes per variant; SKU stays the internal code.                            | Accepted                                       |
| D-044 | Numbered, windowed pagination component.                                                         | Accepted                                       |
| D-045 | Admin dashboard as a daily work screen (queue, trend, best sellers, wilayas).                    | Accepted                                       |
| D-046 | Per-page SEO metadata, `robots.txt` and `sitemap.xml` from the API.                              | Accepted                                       |
| D-047 | Cloudinary transformations with `srcset`; route code loaded on demand.                           | Accepted                                       |
| D-048 | Single Ubuntu VPS: Nginx, systemd API, PostgreSQL 16, release/rollback/backup scripts.           | Accepted                                       |
| D-049 | Bon de commande PDF on the confirmation page, drawn in the browser from the saved order.         | Accepted                                       |
| D-050 | Toast notifications, required-field asterisks and legends, browser-tab icon.                     | Accepted                                       |
| D-051 | Commune chosen from the wilaya's list (server reference data); address optional, home only.      | Accepted (amended 2026-11-30)                  |
| D-052 | The pages seed creates missing pages published; existing pages are never changed.                | Accepted                                       |

# Glossary and appendix

## Glossary

| Term                          | Meaning                                                                                                                                   |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| **Wilaya**                    | Algerian province. 69 since the 2026 division (D-033), codes 1–69 (`server/src/lib/wilayas.ts`). Delivery fees are per wilaya.            |
| **Commune**                   | Municipality inside a wilaya. Chosen from the wilaya's list at checkout (D-051).                                                          |
| **COD**                       | Cash on delivery: the courier collects the order total. The only website payment.                                                         |
| **Bon de commande**           | The PDF of a website order (FR "Bon de commande", AR "وصل الطلب") downloaded from the confirmation page (D-049). Not an invoice.          |
| **Stop desk** (`STOP_DESK`)   | Courier pickup point. Cheaper or unavailable depending on the wilaya (`stopDeskFee` null = not offered).                                  |
| **Boutique sale**             | An in-person sale at the shop counter, recorded by staff on "Vente boutique" (`/admin/boutique`). Source `BOUTIQUE`, created `DELIVERED`. |
| **Vente boutique**            | French name of the admin sale screen; the seller's landing page.                                                                          |
| **Variant**                   | A sellable version of a product with its own SKU, price and stock. Every product has at least one.                                        |
| **SKU**                       | The variant's internal readable code, shown on orders and receipts.                                                                       |
| **Barcode**                   | A supplier code (EAN/UPC/GTIN or alphanumeric) linked to a variant for scanning. Never shown on receipts.                                 |
| **Stock movement**            | A signed ledger row explaining every stock change.                                                                                        |
| **Snapshot**                  | A copy of names, SKU and prices stored on the order, so later catalogue edits do not change history.                                      |
| **`clientRequestId`**         | A UUID the browser generates per checkout attempt or sale; it makes retries safe.                                                         |
| **Quote**                     | The server's re-pricing of a cart (`POST /orders/quote`).                                                                                 |
| **Featured** ("Mis en avant") | Shown in the home "Sélection"; at most 8.                                                                                                 |
| **Super admin**               | The owner's account (`SUPER_ADMIN`); the only one that manages admins.                                                                    |
| **`[À compléter : …]`**       | Marker in drafted page text that the owner must replace (D-037); seeded pages are published (D-052).                                      |
| **DZD / DA**                  | Algerian dinar.                                                                                                                           |

## Scripts cheat sheet

```bash
# root
pnpm dev | build | lint | typecheck | test | check | format | docs:catalog
pnpm dev:client | dev:server
# server
pnpm --filter server db:generate | db:migrate | db:deploy | db:status | db:studio
pnpm --filter server db:seed | db:seed:categories | db:seed:brands [-- --force-images]
pnpm --filter server db:seed:delivery [-- --missing-only]
pnpm --filter server db:seed:pages | db:seed:demo-products [-- --reset]
pnpm --filter server db:seed:settings [-- --force]
pnpm --filter server user:reset-super-admin-password -- <username>
pnpm --filter server user:transfer-super-admin -- <from> <to>
pnpm --filter server start                    # node dist/server.js
# production (as the orologio user)
/srv/orologio/current/deploy/scripts/release.sh <tag>
/srv/orologio/current/deploy/scripts/rollback.sh [release-folder]
/srv/orologio/current/deploy/scripts/backup-db.sh daily|manual
/srv/orologio/current/deploy/scripts/restore-db.sh <dump> <empty-database-url>
journalctl -u orologio-api -f
# this document
cd docs/technical/tools && npm install --no-package-lock && node build-pdf.mjs
```

## File index

| Path                                                                                                      | What it is                                                                   |
| --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `server/src/server.ts`                                                                                    | Entry point: listen, session sweep                                           |
| `server/src/app.ts`                                                                                       | `createApp()`: global middleware and error handling                          |
| `server/src/routes.ts`                                                                                    | Every route mount and the admin guards                                       |
| `server/src/config/env.ts`                                                                                | Environment schema                                                           |
| `server/src/lib/errors.ts`                                                                                | `AppError`, `ErrorResponse`                                                  |
| `server/src/middleware/error-handler.ts`                                                                  | `toAppError`, `errorHandler`, `notFoundHandler`                              |
| `server/src/middleware/auth.ts`                                                                           | Cookie, `requireAuth`, Origin check, `requireRole`, `requirePasswordChanged` |
| `server/src/middleware/validate.ts`                                                                       | `validate`, `getInput`                                                       |
| `server/src/middleware/rate-limit.ts`                                                                     | The four limiters                                                            |
| `server/src/middleware/upload.ts`                                                                         | Multer and content sniffing                                                  |
| `server/src/lib/{money,pagination,phone,barcode,wilayas,slug,password,cloudinary,logger,prisma,roles}.ts` | Shared helpers                                                               |
| `server/src/modules/orders/admin-orders.service.ts`                                                       | Status transitions and stock effects                                         |
| `server/src/modules/orders/orders.service.ts`                                                             | Quote, website order, order numbers                                          |
| `server/src/modules/boutique/boutique.service.ts`                                                         | Counter sales and variant search                                             |
| `server/src/modules/users/users.permissions.ts`                                                           | Who manages whom                                                             |
| `server/src/modules/users/users.recovery.ts`                                                              | Owner-recovery logic                                                         |
| `server/prisma/schema.prisma`                                                                             | Data model                                                                   |
| `server/prisma/migrations/`                                                                               | 16 migrations (CHECK constraints in `…sales_channels_boutique`)              |
| `server/prisma/seed*.ts`, `server/prisma/seeds/*.json`                                                    | Seeds                                                                        |
| `server/scripts/docs-catalog.ts`                                                                          | Generator for `docs/catalog/*.md`                                            |
| `client/src/app/router.tsx`                                                                               | Routes, loaders, admin guards                                                |
| `client/src/services/api.ts`                                                                              | axios instance, `ApiError`                                                   |
| `client/src/lib/i18n/`                                                                                    | Dictionaries, provider, `useT`, `pick`                                       |
| `client/src/features/admin/access.ts`                                                                     | Panel visibility per role                                                    |
| `client/src/features/admin/useAction.ts`                                                                  | Admin mutation messages                                                      |
| `client/src/features/cart/cart.ts`                                                                        | Cart storage and logic                                                       |
| `client/src/features/checkout/schema.ts`                                                                  | Checkout validation                                                          |
| `client/src/features/checkout/last-order.ts`                                                              | Saved last order and the once-per-order download flag                        |
| `client/src/features/checkout/order-document.ts`                                                          | Bon de commande data from the saved order (D-049)                            |
| `client/src/features/checkout/order-pdf.ts`                                                               | Draws the bon de commande on canvases (lazy chunk)                           |
| `client/src/features/checkout/pdf.ts`                                                                     | Minimal PDF writer, one JPEG per page                                        |
| `client/src/features/checkout/OrderDocumentDownload.tsx`                                                  | Download button, automatic download, error line                              |
| `client/src/pages/ErrorPage.tsx`                                                                          | Route error boundary                                                         |
| `client/src/lib/seo.ts`, `client/src/lib/image.ts`                                                        | SEO rules, Cloudinary URL transforms                                         |
| `deploy/nginx/*.conf`, `deploy/systemd/*.service`, `deploy/scripts/*.sh`                                  | Production configuration and operations scripts                              |
| `docs/technical/diagrams/*.mmd` (+ `.svg`)                                                                | Diagram sources and renders for this document                                |
| `docs/technical/tools/build-pdf.mjs`                                                                      | Builds this PDF                                                              |
