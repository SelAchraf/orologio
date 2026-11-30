# Claude Code — OROLOGIO

Read and follow `AGENTS.md` for repository-wide instructions. This file adds Claude-specific
guidance and a map of the codebase; it does not override `AGENTS.md` or `docs/`.

## Required reading

Before starting a task, read the relevant files:

- `docs/PROJECT.md` — product requirements.
- `docs/ARCHITECTURE.md` — technical boundaries and data/API design.
- `docs/DESIGN.md` — visual and interaction rules.
- `docs/DECISIONS.md` — accepted decisions (D-001 … D-051).
- `docs/TASKS.md` and `docs/PROGRESS.md` — current implementation status.
- `PRODUCT.md` (repo root) — short product record for design work; must not contradict `docs/`.
- `IMAGE_PLAN.md` (repo root) — rules and plan for non-product storefront images.
- `docs/catalog/*.md` — categories, attributes and brands. **Generated** from the database by
  `pnpm docs:catalog`; never hand-edit them — change the data (admin or seeds) and regenerate.

Do not implement undocumented features or change established decisions silently.

## Stack

- pnpm workspace (`client`, `server`); Node.js 20.20.x (`.nvmrc`), pnpm 12, TypeScript everywhere.
- **client/** — React 19, Vite 8, React Router 7 (data router with loaders), Tailwind CSS 4,
  Framer Motion, axios, zod, lucide-react. Vitest for unit tests.
- **server/** — Express 5, Prisma 7 (`@prisma/adapter-pg`) over PostgreSQL, zod 4, argon2,
  helmet, express-rate-limit, multer + file-type, Cloudinary, pino. Vitest + supertest.

## Commands

Run from the repo root unless noted.

```bash
pnpm install
pnpm dev                 # client (:5173, proxies /api) + server (:4000) in parallel
pnpm build
pnpm lint
pnpm typecheck
pnpm test
pnpm check               # format:check + lint + typecheck + test
pnpm format              # prettier --write .
pnpm docs:catalog        # regenerate docs/catalog/*.md from the database
pnpm --filter server db:generate          # prisma generate (client output: server/src/generated/prisma)
pnpm --filter server db:migrate           # prisma migrate dev
pnpm --filter server db:seed              # the super admin (owner, D-042) from ADMIN_USERNAME / ADMIN_PHONE / ADMIN_PASSWORD / ADMIN_NAME (ADMIN_EMAIL optional); idempotent by username, never changes an existing user's role
pnpm --filter server db:seed:categories   # upsert categories from prisma/seeds/categories.json, plus each one's picture from
                                          # client/public/categories/ uploaded to Cloudinary (fixed id seed-<slug>, never twice; an owner's
                                          # admin image is kept unless `-- --force-images`; without Cloudinary, text only + warning)
pnpm --filter server db:seed:brands       # upsert brands from prisma/seeds/brands.json, plus each one's logo from client/public/brands/
                                          # (same image rules as db:seed:categories: fixed id seed-<slug>, admin logo kept unless
                                          # `-- --force-images`); stops if a listed name belongs to another slug; never deletes
pnpm --filter server db:seed:delivery     # upsert indicative delivery fees from prisma/seeds/delivery-rates.json; `-- --missing-only` adds only wilayas with no rate, never overwriting edited fees
pnpm --filter server db:seed:pages        # create missing pages (published, D-052) and FAQ questions (prisma/seeds/pages.json); never overwrites
pnpm --filter server db:seed:settings     # store settings ("Boutique", D-021) from prisma/seeds/settings.json, validated with the admin rules; fills only
                                          # empty fields (store names only while still "OROLOGIO"), never an owner edit; `-- --force` overwrites every field in the file
pnpm --filter server db:seed:demo-products  # demo watch catalog from client/public/watches + prisma/seeds/demo-products.json (Cloudinary required); `-- --reset` deletes demo-* products
# Owner recovery only (D-042): run by the operator on the server, never part of normal setup.
pnpm --filter server user:reset-super-admin-password -- <username>    # prints a temporary password once; forces a change; ends sessions
pnpm --filter server user:transfer-super-admin -- <from> <to>        # <to> (active) becomes SUPER_ADMIN, <from> becomes ADMIN; ends both sessions
```

- Server tests hit a real PostgreSQL database (`DATABASE_URL`); without one, DB-backed tests fail.
  Report that as "not run / blocked", not as passing.
- Run `db:generate` before server typecheck/build if `src/generated/prisma` is missing.
- Server config is validated in `server/src/config/env.ts` (`DATABASE_URL`, `PORT`, optional `HOST`,
  `CLIENT_ORIGIN`, `SESSION_TTL_HOURS`, optional `CLOUDINARY_*`). Production setup: `docs/DEPLOYMENT.md`
  and `deploy/` (D-048). `.env` files are denied to Claude
  by `.claude/settings.json`; use the `.env.example` files as reference and never read real `.env`.

## Server layout and conventions

- Entry: `src/server.ts` → `src/app.ts` (`createApp()`); all routes under `/api/v1` via `src/routes.ts`.
- Admin API is `/api/v1/admin/*`: `/admin/auth` is public, everything else is behind
  `requireAuth` + `requirePasswordChanged` (`src/middleware/auth.ts`, session cookie + Origin CSRF
  check); `/orders` and `/boutique-sales` allow `SUPER_ADMIN`, `ADMIN` and `SELLER`, the rest
  `requireRole(...ADMIN_ROLES)` = `SUPER_ADMIN` + `ADMIN` (`src/lib/roles.ts`; D-040, D-042). Who manages
  which account is in `modules/users/users.permissions.ts` (an admin manages sellers only).
- Feature modules in `src/modules/<name>/`: `<name>.router.ts`, `<name>.service.ts`,
  `<name>.schemas.ts`, `<name>.test.ts`. Modules: attributes, auth, boutique (in-shop sales, D-034),
  brands, categories, dashboard, delivery, faq (D-037), health, inventory, orders (public + `admin-orders.*`),
  pages, products (+ `images.*`), settings, users (staff accounts and roles, D-040). Most export a public and an admin router.
- Validation: `validate({ body, query, params })` from `src/middleware/validate.ts`; read parsed
  input with `getInput(res)` (Express 5 `req.query` is read-only).
- Errors: throw `AppError` (`src/lib/errors.ts`); only its messages reach clients.
- Shared helpers in `src/lib/` (money, phone, wilayas, slug, pagination, prisma, cloudinary, …).
- Schema changes: edit `prisma/schema.prisma` and add a migration with `db:migrate`; never edit
  applied migrations.

## Client layout and conventions

- Routes in `src/app/router.tsx`. Every page lives under `/:locale` (`fr` default, `ar` RTL):
  storefront at `/:locale/{shop,shop/:categorySlug,product/:slug,cart,checkout,order/:orderNumber,pages/:key}`,
  admin at `/:locale/admin/*` (loader redirects to `admin/login` on 401).
- Data is loaded in route loaders through `src/services/` (`api.ts`, `catalog.ts`, `orders.ts`, `admin.ts`).
- `src/pages/` (route screens, `pages/admin/` for admin), `src/features/` (feature logic: cart,
  catalog, checkout, admin), `src/components/` (ui, layout, product, cart, home, motion, admin).
- i18n: dictionaries in `src/lib/i18n/{fr,ar}.ts`; add every user-facing string to both. Use
  `pick(obj, 'name', locale)` for localized API fields (`nameFr` / `nameAr`).
- Import alias `@/` → `client/src/`.
- Formatting: Prettier (single quotes, trailing commas, width 100, Tailwind class sorting).

## Project workflows

Slash commands in `.claude/commands/`: `/new-feature`, `/fix-bug`, `/review-code`.

## Finishing work

Report:

1. What changed.
2. Which files changed.
3. Checks/tests executed and their results.
4. Any remaining issues or assumptions.
5. Documentation/task status updates (`docs/TASKS.md`, `docs/PROGRESS.md`).

Do not claim tests, builds, or integrations succeeded unless you actually ran and verified them.

## Documentation PDFs

- `docs/technical/OROLOGIO_Technical_Reference.pdf` is built from `docs/technical/TECHNICAL_REFERENCE.md`
  (`cd docs/technical/tools && npm install --no-package-lock && node build-pdf.mjs`). Its front matter
  `commit:` / `date:` record which commit the text describes.
- At the end of a task, decide whether the change makes the technical reference wrong or incomplete:
  routes/API, data model or migrations, enums, roles and permissions, auth/CSRF/rate limits, env
  variables/config, stack or dependency versions, repository structure, deployment, or a new or changed
  decision in `docs/DECISIONS.md`. If yes: update only the affected sections of the Markdown (keep its
  style and its "Sources: … D-0xx" citations), update `docs/technical/diagrams/*.mmd` only if a flow
  changed, set `commit:` to the current HEAD short hash and `date:` to today, rebuild the PDF and check
  that the build succeeded. If no (refactors, tests, styling, i18n wording, images, catalog docs, small
  fixes): don't touch it.
- `outreach/devis-orologio.pdf` (the client quote): only when a change adds, removes or changes a feature
  in the agreed scope (`docs/PROJECT.md` / `docs/TASKS.md`), flag it in the report and ask before editing.
  Never change prices, amounts, payment terms, validity dates or legal wording.
- In the "Finishing work" report, always state the decision for each PDF: "updated (sections …)" or
  "not needed (reason)".

## Git

- Never commit, push, or create branches. Leave every change uncommitted in the working tree on
  `main`; the owner reviews, commits, and pushes. This holds even when a task or command asks
  to "commit and push": point to this rule and ask first.
