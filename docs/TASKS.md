# OROLOGIO — Development Tasks

Statuses: `TODO`, `IN_PROGRESS`, `BLOCKED`, `DONE`.

Do not mark a task DONE until its acceptance criteria have been verified.

## Phase 0 — Requirements and setup
- [ ] Confirm guest checkout vs customer accounts. `BLOCKED` — awaiting store owner input.
- [ ] Confirm product categories, variants, and product data fields. `BLOCKED` — awaiting store owner input.
- [ ] Confirm delivery fee table and delivery coverage. `BLOCKED` — awaiting store owner input.
- [ ] Confirm stock decrement/cancellation policy. `BLOCKED` — awaiting store owner input.
- [ ] Confirm official WhatsApp number and order-handling process. `BLOCKED` — awaiting store owner input.
- [ ] Confirm policies and contact details. `BLOCKED` — awaiting store owner input.
- [x] Confirm Node.js, package manager, TypeScript, and dependency versions. `DONE` 2026-11-15 — see D-014; app dependency versions pinned when each workspace is created.
- [x] Initialize Git repository and root scripts. `DONE` 2026-11-15 — pnpm workspace root, root scripts, `.gitignore`, `.editorconfig`, `.nvmrc`.
- [ ] Create client and server applications. `TODO` — next.
- [ ] Configure formatting, linting, and environment examples.

## Phase 1 — Database and backend foundation
- [ ] Finalize ERD and Prisma schema.
- [ ] Configure PostgreSQL connection.
- [ ] Create and verify initial migration.
- [ ] Add centralized configuration and error handling.
- [ ] Add request validation conventions.
- [ ] Add health endpoint.
- [ ] Add automated test setup.

## Phase 2 — Admin authentication and catalog
- [ ] Implement admin authentication.
- [ ] Implement role-based authorization.
- [ ] Implement category management.
- [ ] Implement product management.
- [ ] Implement product image upload.
- [ ] Implement inventory management.
- [ ] Add catalog API tests.

## Phase 3 — Public storefront
- [ ] Implement localization and RTL/LTR foundations.
- [ ] Implement shared layout, header, and footer.
- [ ] Implement homepage.
- [ ] Implement catalog and category pages.
- [ ] Implement search, filters, and sorting.
- [ ] Implement product detail and gallery.
- [ ] Implement responsive states and accessibility checks.

## Phase 4 — Cart, checkout, and WhatsApp
- [ ] Implement cart behavior.
- [ ] Implement delivery-rate configuration and lookup.
- [ ] Implement Algerian checkout validation.
- [ ] Implement server-side order total calculation.
- [ ] Implement transactional website COD order creation.
- [ ] Implement order confirmation/reference.
- [ ] Implement product WhatsApp ordering.
- [ ] Implement cart WhatsApp ordering if approved.
- [ ] Test price tampering, stock races, invalid addresses, and duplicate submissions.

## Phase 5 — Order operations
- [ ] Implement admin order list and filters.
- [ ] Implement order detail.
- [ ] Implement validated status transitions.
- [ ] Implement stock decrement/restoration policy.
- [ ] Implement manual WhatsApp order recording if approved.
- [ ] Add order audit history where required.
- [ ] Test order lifecycle and inventory consistency.

## Phase 6 — Admin dashboard and content
- [ ] Implement dashboard metrics with defined calculations.
- [ ] Implement customer/order views.
- [ ] Implement delivery fee settings.
- [ ] Implement public store settings.
- [ ] Implement homepage content management if required.

## Phase 7 — Quality and launch
- [ ] Run responsive QA on real target devices/browsers.
- [ ] Verify Arabic and French content/direction.
- [ ] Run accessibility review.
- [ ] Run security review.
- [ ] Optimize images and performance.
- [ ] Add SEO metadata, sitemap, and robots.txt.
- [ ] Configure production environment and HTTPS.
- [ ] Configure database backups and restore test.
- [ ] Verify policies, contact details, and delivery claims.
- [ ] Perform end-to-end order tests.
- [ ] Prepare deployment and rollback instructions.

## Current focus
Phase 0 — repository bootstrapped. Next: create the `client/` and `server/` workspaces, then formatting/linting/env examples. Business-input confirmations remain blocked on the store owner and do not block scaffolding.
