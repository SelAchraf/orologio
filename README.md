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

Read `AGENTS.md` and `docs/` before contributing.
