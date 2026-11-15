# OROLOGIO — Development Progress

## Current status
- Project stage: Planning and requirements.
- Implementation status: Repository bootstrapped (Git, pnpm workspace root, root scripts). No application code yet.
- Current phase: Phase 0 — Requirements and setup.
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

## Proposed, not yet confirmed
- Prisma ORM.
- Cloudinary image storage.
- Guest checkout as the initial customer flow.
- Secure cookie-based admin authentication.
- Initial stock decrement on order confirmation.

## Outstanding questions
1. Will customers check out as guests, or must they create accounts?
2. Do watches have variants such as color, strap, or model?
3. Can one product belong to multiple categories?
4. What are the delivery fees and coverage by wilaya/commune?
5. When should stock be decremented, and how should cancellations restore it?
6. Will WhatsApp orders be manually entered into the admin dashboard?
7. What is the official WhatsApp number?
8. What are the store's approved shipping, return, and exchange policies?
9. Which hosting provider will be used?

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

## Next action
Create the `client/` (React + Vite + TypeScript + Tailwind) and `server/` (Express + TypeScript + Prisma) workspaces with pinned dependency versions, then configure formatting, linting, and `.env.example` files. Continue to chase the outstanding business inputs in parallel; do not begin feature implementation that depends on them until they are confirmed.
