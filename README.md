# OROLOGIO

Premium watch-store e-commerce website for Algeria. DZD pricing, Arabic (RTL) and French (LTR), Cash on Delivery checkout and WhatsApp ordering.

## Toolchain

- Node.js 20.20.x (see `.nvmrc`)
- pnpm 12 (pinned in `package.json` `packageManager`)
- TypeScript on both client and server

## Layout

- `client/` — React + Vite storefront and admin UI. Dev server on http://localhost:5173, proxies `/api` to the server.
- `server/` — Express + Prisma API over PostgreSQL. Listens on port 4000 by default; health at `/api/v1/health`.
- `docs/` — product, architecture, design, decisions, tasks, and progress.

## Root scripts

```sh
pnpm install       # install all workspaces
cp server/.env.example server/.env   # then set DATABASE_URL
pnpm --filter server db:migrate      # apply migrations and generate the Prisma client
pnpm dev           # run client and server in parallel
pnpm build         # build all workspaces
pnpm lint          # lint all workspaces
pnpm typecheck     # type-check all workspaces
pnpm test          # test all workspaces
pnpm check         # lint + typecheck + test
```

## Docs

- `docs/PROJECT.md`, `docs/ARCHITECTURE.md`, `docs/DESIGN.md`, `docs/DECISIONS.md` — product requirements, technical design, visual rules and accepted decisions.
- `docs/TASKS.md`, `docs/PROGRESS.md` — implementation status.
- `docs/catalog/categories.md` — the watch categories (FR/AR names, slugs, order, descriptions). Its seed data lives in `server/prisma/seeds/categories.json`; load it with `pnpm --filter server db:seed:categories` (idempotent, upsert by slug, never deletes).
- `docs/catalog/attributes.md` — the filterable attributes (Genre, Mouvement…) and their values.
- `docs/catalog/marques.md` — the brands, with the number of linked products.

The three `docs/catalog/` files are generated from the database: run `pnpm docs:catalog` (or `npm run docs:catalog`) after catalog changes to keep them in sync. Edit the data in the admin or the seeds, not in these files.

Read `AGENTS.md` and `docs/` before contributing.
