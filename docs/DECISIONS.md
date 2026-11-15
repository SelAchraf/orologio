# OROLOGIO — Architecture and Product Decisions

Record accepted decisions here. Add new decisions with date, context, decision, and consequences. Do not silently reverse an accepted decision.

## D-001 — Store market
- Status: Accepted
- Decision: OROLOGIO sells exclusively in Algeria.
- Consequences: Algerian delivery information and phone validation are relevant; international shipping and multi-currency checkout are out of scope.

## D-002 — Currency
- Status: Accepted
- Decision: Store prices and order totals use Algerian dinars (DZD).
- Consequences: Use precise decimal/integer-safe monetary handling; never use floating-point arithmetic for authoritative money calculations.

## D-003 — Database
- Status: Accepted
- Decision: Use PostgreSQL.
- Consequences: Model relational data and constraints explicitly.

## D-004 — ORM
- Status: Proposed
- Decision: Prisma is the recommended ORM for PostgreSQL.
- Consequences: Confirm during project bootstrap before generating migrations.

## D-005 — Backend
- Status: Accepted
- Decision: Use Node.js with Express.
- Consequences: Expose a REST API consumed by the frontend.

## D-006 — Frontend
- Status: Accepted
- Decision: Use React with Vite.
- Consequences: Build a separate client application.

## D-007 — Styling and motion
- Status: Accepted
- Decision: Use Tailwind CSS and Framer Motion.
- Consequences: Motion must remain restrained and respect reduced-motion preferences.

## D-008 — Sales channels
- Status: Accepted
- Decision: Support website checkout and WhatsApp ordering.
- Consequences: Recorded orders should identify their source as WEBSITE or WHATSAPP. A WhatsApp link click alone is not a confirmed order.

## D-009 — Payment
- Status: Accepted
- Decision: Cash on Delivery (COD) is the only payment method.
- Consequences: No online payment gateway, card processing, or payment-provider integration. Payment is collected upon delivery.

## D-010 — Languages
- Status: Accepted
- Decision: Arabic and French are the planned interface languages.
- Consequences: Support RTL for Arabic and LTR for French. Final translation content requires review.

## D-011 — Visual direction
- Status: Accepted
- Decision: Use Luxury Typography as the primary style, adapted to OROLOGIO's forest-green and champagne identity.
- Consequences: Follow `docs/DESIGN.md`; do not copy another brand's identity.

## D-012 — Product image storage
- Status: Proposed
- Decision: Cloudinary is the recommended product-image storage service.
- Consequences: Confirm account, upload strategy, and environment configuration before implementation.

## D-013 — Authentication approach
- Status: Proposed
- Decision: Use secure cookie-based authentication for admin access.
- Consequences: Define CSRF, cookie, session/token lifecycle, and deployment settings in the architecture before implementation.

## D-014 — Toolchain and package manager
- Date: 2026-11-15
- Status: Accepted
- Context: Phase 0 requires pinned Node.js, package manager, and TypeScript versions before scaffolding. The development machine has Node.js 20.20.2 and pnpm 12.18.0 installed.
- Decision: Use Node.js 20.20.x (`.nvmrc`), pnpm 12 as the package manager (pinned via `packageManager` in root `package.json`, `engine-strict`), a pnpm workspace with `client/` and `server/` packages, TypeScript in both packages, and exact dependency versions (`save-exact=true`). Application dependency versions are pinned at the time each workspace is created.
- Consequences: All contributors run the same Node/pnpm line. Root scripts (`dev`, `build`, `lint`, `typecheck`, `test`, `check`) delegate to workspaces. Changing the package manager or Node major is a documented decision, not a drive-by change.

## Decision template
### D-XXX — Short title
- Date:
- Status: Proposed / Accepted / Superseded
- Context:
- Decision:
- Consequences:
