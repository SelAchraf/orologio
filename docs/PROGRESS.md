# OROLOGIO — Development Progress

## Current status
- Project stage: Requirements confirmed; setup in progress.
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

- Checkout: guest only at launch, accounts possible later (D-015).
- Products: variants with own SKU, price, and stock; many-to-many categories; brand and gender attributes (D-016, D-017).
- Stock: decrement on confirmation, restore once on cancellation (D-018).
- Delivery: per-wilaya fees with HOME and STOP_DESK types, amounts entered by admin (D-019).
- WhatsApp orders are recorded by staff in the admin dashboard (D-020).
- WhatsApp number, contact details, and policy texts are entered via admin settings before launch (D-021).

## Proposed, not yet confirmed
- Prisma ORM.
- Cloudinary image storage.
- Secure cookie-based admin authentication.
- Cart-level WhatsApp ordering.

## Outstanding inputs (owner supplies before launch, not blocking development)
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

## Next action
Create the `client/` (React + Vite + TypeScript + Tailwind) and `server/` (Express + TypeScript + Prisma) workspaces with pinned dependency versions, then configure formatting, linting, and `.env.example` files. Then finalize the ERD and Prisma schema (Phase 1) reflecting D-015 to D-021.
