# OROLOGIO — Technical Architecture

## 1. Architecture overview

Use a separated frontend and backend:

- `client/`: React application built with Vite.
- `server/`: Node.js application using Express.
- PostgreSQL: persistent relational database.
- Prisma: schema, migrations, and typed database access.
- Cloudinary: product image asset storage.

The browser must never connect directly to PostgreSQL. All business operations go through the backend API.

## 2. Proposed stack

### Client

- React + Vite.
- TypeScript recommended.
- Tailwind CSS.
- Framer Motion (respect reduced-motion preferences).
- React Router.
- Axios or a consistent fetch wrapper.
- Zod for client-side form schemas where useful.
- Lucide React.
- Client-side documents (D-049): the confirmation page's "Bon de commande" PDF is made in the browser from the order saved at checkout. `features/checkout/order-document.ts` builds the data, `order-pdf.ts` draws A4 pages with the Canvas 2D API (so the browser shapes Arabic), and `pdf.ts` writes a minimal PDF with one JPEG per page. No PDF library; the drawing code is a dynamically imported chunk, and no server endpoint is involved.
- Page content formatting (D-037): in-house parser and renderer (`features/info/content.ts`, `RichContent.tsx`), no Markdown dependency. Component tests use jsdom 27.4.0, `@testing-library/react`, `@testing-library/dom` and `@testing-library/user-event` (dev only).

### Server

- Node.js + Express.
- TypeScript recommended.
- Prisma ORM.
- PostgreSQL.
- Zod request validation.
- Password hashing using Argon2id or bcrypt with appropriate settings.
- Secure, HTTP-only authentication cookies.

Versions must be selected and pinned when bootstrapping; do not assume versions from this planning document.

## 3. Suggested repository layout

```text
client/
  public/
  src/
    app/
    assets/
    components/
      ui/
      layout/
      product/
      cart/
    features/
      catalog/
      checkout/
      account/
      admin/
    hooks/
    lib/
    pages/
    services/
    styles/
    types/

server/
  prisma/
    schema.prisma
    migrations/
  src/
    config/
    middleware/
    modules/
      auth/
      users/
      products/
      categories/
      cart/
      orders/
      delivery/
      uploads/
      settings/
    lib/
    utils/
    app.ts
    server.ts
```

Keep modules aligned with actual complexity. Do not create empty folders or boilerplate without a use.

## 4. Database design

### 4.0 Implemented schema (2026-11-15)

The authoritative schema is `server/prisma/schema.prisma`; migrations live in `server/prisma/migrations/`. Summary of what was implemented, applying D-015 to D-021:

- Localized text uses explicit `nameAr`/`nameFr`, `descriptionAr`/`descriptionFr` columns.
- `User` (staff accounts with role `SUPER_ADMIN`, `ADMIN` or `SELLER`, D-040, D-042; `CUSTOMER` role reserved; `username` unique sign-in name, `phone` unique, `email` optional and unique, D-041; `mustChangePassword`, `lastLoginAt`), `Brand`, `Category`, `Product`, `ProductCategory` (many-to-many), `ProductImage` (Cloudinary `publicId`), `ProductVariant`, `StockMovement`, `DeliveryRate`, `Order`, `OrderItem`, `OrderStatusHistory`, `StoreSetting` (single row), `Page` (about, FAQ, policies), `FaqItem` (FAQ questions, D-037).
- Every product has at least one variant. Price (`Decimal(12,2)`) and `stockQuantity` live on the variant only. Variants are labelled (`nameAr`/`nameFr`) rather than modelled as structured option/value tables; add option tables only if the catalog proves to need them.
- `ProductImage.variantId` (nullable, `onDelete: SetNull`, indexed) links an image to the variant it shows; `null` means shared by every variant, and deleting a variant leaves its images as shared images (D-029, migration `20261118131644_variant_images`). Images always stay on the product.
- `VariantBarcode` (D-043, migration `20261123095719_variant_barcodes`): `variantId` (cascade delete), `code` (normalized by `lib/barcode.ts`, globally unique), `createdById` (nullable, set null), `createdAt`. A variant has 0..n barcodes; no barcode equals another variant's SKU and no SKU equals another variant's barcode (checked by the products service under a Postgres advisory lock, `lockCodes`). The migration copied every existing all-digit SKU of 8/12/13/14 digits with a valid GS1 check digit into this table (12 digits padded to 13); SKUs were not changed.
- `StockMovement` is a signed ledger with `@@unique([orderId, variantId, type])`, which makes confirmation decrements and cancellation restores idempotent.
- `Order` snapshots customer, delivery (`wilayaCode`, `wilayaName`, `commune` (French name) and `communeCode` from the reference list in `lib/communes.ts`, `address`, optional and for home delivery only (D-051), `deliveryType`), and money (`subtotal`, `deliveryFee`, `total`). `OrderItem` snapshots product and variant names, SKU, and unit price.
- `DeliveryRate` has one row per wilaya with `homeFee` and nullable `stopDeskFee`.
- `Order.clientRequestId` (nullable, unique) makes website checkout and boutique sales idempotent (D-023, D-034).
- Sales channels (D-034, migration `20261119150000_sales_channels_boutique`): `OrderSource` = `WEBSITE` | `BOUTIQUE`; `PaymentMethod` = `COD` (website) | `CASH` | `CARD` (boutique, recorded only); `DeliveryType` adds `IN_STORE`; `StockMovementType` adds `BOUTIQUE_SALE`; `Order.discount` (`Decimal(12,2)`, default 0; `total = subtotal − discount + deliveryFee`). The customer and delivery snapshots are nullable for boutique sales only. CHECK constraints, kept in that migration (Prisma does not model them): `orders_website_delivery_check` (a `WEBSITE` order has every customer and delivery field), `orders_in_store_check` (`IN_STORE` if and only if `BOUTIQUE`), `orders_discount_check` (`0 ≤ discount ≤ subtotal`).
- Prisma 7 runs with the `@prisma/adapter-pg` driver adapter; the connection string comes from `DATABASE_URL` via `prisma.config.ts` and `src/config/env.ts`. The generated client is written to `server/src/generated/prisma` (git-ignored; run `pnpm db:generate` after install).

### 4.1 Original logical model (planning reference)

The following was the starting logical model used for planning.

### User

- `id`
- `fullName`
- `email` (nullable if admin login does not require customer email)
- `phone` (nullable/unique only if account requirements justify it)
- `passwordHash` (admin/customer account only)
- `role` (for example ADMIN, CUSTOMER)
- timestamps

### Category

- `id`
- `name` and localized names or translation relation
- `slug`
- `description` (optional)
- `isActive`
- timestamps

### Product

- `id`
- `name` and localized names as required
- `slug`
- `description`
- `price` using PostgreSQL `Decimal`, not floating point
- `sku` (unique if used)
- `isPublished`
- timestamps

### ProductImage

- `id`
- `productId`
- `url`
- `publicId` (Cloudinary identifier)
- `altText`
- `sortOrder`

### ProductCategory

Use either a single `categoryId` on Product or a many-to-many relation. Choose based on whether one product may belong to multiple categories.

### ProductVariant (only if actual inventory requires variants)

- `id`
- `productId`
- `sku`
- option values such as color/model
- price override only if business rules require it
- active flag

### Inventory

Track stock at product or variant level, not both without a clear reason:

- `id`
- `productId` or `variantId`
- `quantityAvailable`
- timestamps

### Cart and CartItem

Optional persistence strategy. Guest cart may initially be client-side; server-side cart persistence is needed only if cross-device/session persistence is required.

- Cart identifier/session or user relation.
- Cart items with product/variant reference and quantity.
  Do not treat cart prices as authoritative.

### Order

- `id`
- human-readable `orderNumber` (unique)
- `source` (WEBSITE or BOUTIQUE since D-034; originally WEBSITE or WHATSAPP)
- `status`
- customer name and phone snapshots
- wilaya, commune (name and code, D-051), and address snapshots; no address for website stop-desk orders (D-051)
- optional customer note
- `subtotal`, `deliveryFee`, `total` as Decimal
- payment method: COD for website orders; CASH or CARD recorded for boutique sales (D-034)
- timestamps

### OrderItem

- `id`
- `orderId`
- optional product/variant reference
- product name/SKU snapshot
- unit price snapshot
- quantity
- line total snapshot

### DeliveryRate

- `id`
- wilaya identifier/code and display name
- fee
- active flag
- optional commune-level override only if the store needs it

### StoreSetting

Use a controlled settings model for values such as public WhatsApp number and store contact details. Do not put secrets in public settings.

## 5. Data integrity rules

- Use Decimal for monetary values.
- Validate quantity as a positive integer.
- Re-fetch product prices and stock on the server during order creation.
- Compute subtotal, delivery fee, and total on the server.
- Create order and order items in a transaction.
- Define when stock is decremented (recommended: on confirmation, with a reservation strategy only if required).
- Prevent overselling with transactional/conditional stock updates.
- Preserve customer, delivery, product-name, SKU, and price snapshots on the order.
- Use explicit status transitions and audit important admin changes.
- Use database constraints and indexes for unique identifiers and frequent lookups.

## 6. Order lifecycle and inventory

Initial status flow:
`PENDING -> CONFIRMED -> PROCESSING -> SHIPPED -> DELIVERED`

Cancellation may be allowed from selected pre-delivery states. Define permitted transitions in one backend service, not scattered across controllers.

Recommended initial stock policy:

- Do not permanently decrement stock merely because an unverified pending order was submitted.
- On confirmation, atomically verify and decrement stock.
- If a confirmed order is cancelled, restore stock exactly once.
- Make status changes and stock movements transactional and idempotent.
  Approved by the store owner on 2026-11-15 (D-018). Cancellation is allowed from PENDING, CONFIRMED, PROCESSING, and SHIPPED; stock is restored only if a confirmation decrement was recorded.

Boutique sales (D-034) are created DELIVERED with their stock already decremented (`BOUTIQUE_SALE` movements). Their only transition is DELIVERED → CANCELLED (refund or return, reason required), which restores the stock once through the same path (`ORDER_CANCELLED`). Transitions per channel live in `allowedTransitions(source, status)` in `admin-orders.service.ts`.

## 7. API conventions

Use a versioned REST prefix, for example `/api/v1`.

Potential public endpoints:

- `GET /products`
- `GET /products/:slug`
- `GET /attributes` (attributes and values with product counts for the current filter, D-027)
- `GET /categories`
- `GET /delivery-rates`
- `GET /delivery-rates/:wilayaCode/communes` (reference list, cached a day, D-051)
- `POST /orders` (website COD checkout)
- `GET /orders/lookup/:orderNumber` only if a secure lookup design is approved

Outside the prefix, at the site root (D-046): `GET /robots.txt` and `GET /sitemap.xml`, built from `CLIENT_ORIGIN` and the database (module `seo`); the web server forwards both paths from the storefront origin to the API.

Potential admin endpoints:

- `POST /admin/auth/login`
- `POST /admin/auth/logout`
- `GET /admin/dashboard`
- CRUD endpoints for products and categories
- `GET /admin/orders`
- `GET /admin/orders/:id`
- `PATCH /admin/orders/:id/status`
- CRUD/configuration endpoints for delivery rates and store settings

These are proposed contracts. Define request/response schemas, authorization, pagination, filtering, and error formats before implementation.

Implemented so far (2026-11-15): public `GET /categories`, `GET /brands`, `GET /attributes` (D-027), `GET /products` (attribute filters `?<attribute-slug>=v1,v2`, D-027), `GET /products/:slug`, `GET /settings`, `GET /pages` (published keys and titles, D-037), `GET /pages/:key` (the FAQ page adds `faq`, D-037), `GET /delivery-rates`, `POST /orders/quote`, `POST /orders`; admin `/admin/auth/*`, `/admin/categories` (+ `PUT`/`DELETE /:id/image` for the collection picture, 2026-11-17), `/admin/brands` (+ `PUT`/`DELETE /:id/image` for the logo, 2026-11-17), `/admin/attributes` (+ `/:id/values`, D-027, 2026-11-17), `/admin/products` (+ variants, images), `/admin/inventory` (+ `/adjustments`, `/movements`), `/admin/delivery-rates`, `/admin/orders` (list, detail, internal note, `PATCH /:id/status`; the manual WhatsApp `POST` was removed by D-034), `/admin/boutique-sales` (D-034), `/admin/settings`, `/admin/pages` (FAQ content optional, D-037), `/admin/faq` (+ `PUT /reorder`, D-037), `/admin/dashboard`. Errors use `{ error: { code, message, details? } }`; money is serialized as decimal strings.

Stock movements (2026-11-19): `GET /admin/inventory/movements` is the admin stock ledger, newest first, paginated (`page`, `pageSize`, default 20). Filters: `search` (case-insensitive on SKU, variant `nameFr`/`nameAr`, product `nameFr`/`nameAr` and the note), `type` (`ORDER_CONFIRMED` \| `BOUTIQUE_SALE` \| `ORDER_CANCELLED` \| `MANUAL_ADJUSTMENT`), `productId`, `variantId`, `orderId`. Each row carries `variant.stockQuantity` (current stock, not the stock at the time of the movement) and `variant.product.image` (`{ url } | null`, the first image by `sortOrder`). `GET /admin/inventory` rows also carry `product.image`. Adjustments still go only through `POST /admin/inventory/adjustments`.

Featured products (2026-11-22, D-039): `GET /admin/products` accepts `isFeatured=true|false` and every response carries `featured: { count, max }` (all products with `isFeatured`, published or not; `max` = 8). `POST /admin/products` and `PATCH /admin/products/:id` refuse to feature a product once 8 are featured: 409 with code `FEATURED_LIMIT` and `details.max`. Saving a product that is already featured never needs a free slot. The check runs inside the product transaction under a Postgres advisory lock, so two saves cannot take the last slot together.

Variant barcodes (D-043, 2026-11-23), admin only:

- `POST /admin/products` and `POST /admin/products/:id/variants` accept `barcodes: string[]` (at most 20) per variant; codes are normalized, duplicates in the request are a 400, and the whole create fails if one code is refused.
- `POST /admin/products/:id/variants/:variantId/barcodes` `{ code }` → 201 `{ barcode: { id, code, createdAt } }`; `DELETE /admin/products/:id/variants/:variantId/barcodes/:barcodeId` → 204 (404 when it belongs to another variant).
- Errors: 400 `INVALID_BARCODE` (`details.reason`: `EMPTY` \| `INVALID_LENGTH` \| `INVALID_CHECK_DIGIT` \| `INVALID_CHARACTERS`); 409 `BARCODE_IN_USE` (`details: { sku, productNameFr, productNameAr }`) when another variant has that barcode or that SKU (a 12-digit SKU counts as its padded EAN-13); a SKU equal to another variant's barcode is a 409 `CONFLICT` with the same details. A concurrent duplicate insert is a 409, never a 500.
- `GET /admin/products?search=` matches the product name (FR/AR), a variant SKU (partial, or exact once normalized) and a variant barcode (partial as typed, spaces ignored, or exact once normalized, so a scan or a 12-digit UPC finds the stored EAN-13).
- Admin product payloads carry `variants[].barcodes: { id, code }[]`. `GET /admin/inventory?search=` also matches the exact SKU or barcode, puts those rows first on the page and adds `matchedBy` to each row. Barcodes never appear in order snapshots, receipts, the storefront API or WhatsApp links.

Boutique sales (D-034, 2026-11-19), admins and sellers (`requireAuth` + `requireRole(...ADMIN_ROLES, 'SELLER')` since D-040, D-042, Origin check on the POST):

- `GET /admin/boutique-sales/variants?search=` — active variants (product published or not). Exact matches first: the SKU (case-insensitive, as typed or normalized) or a barcode equal to the normalized term (D-043); then variants whose SKU, variant name, product name or brand contains the term; at most 20. Each row: `id`, `sku`, `nameFr`/`nameAr`, `price`, `stockQuantity`, `matchedBy` (`SKU` \| `BARCODE` \| `TEXT`), `product { id, nameFr, nameAr, brand, imageUrl }`. Barcodes themselves are not returned.
- `POST /admin/boutique-sales` — body `{ clientRequestId (uuid), lines: [{ variantId, quantity }] (1–20 lines, 1–20 each, no duplicates), paymentMethod: CASH | CARD, discount?, customerName?, customerPhone?, internalNote? }`, strict (any price field is a 400). 201 with `{ sale }` (order number, status, payment method, customer, subtotal, discount, total, items, `createdBy`), or 200 with the first sale for a repeated `clientRequestId`. Rejections: 409 `ITEMS_UNAVAILABLE` (inactive or unknown variant), 409 `INSUFFICIENT_STOCK` (`details: [{ variantId, sku, availableQuantity? }]`), 400 `INVALID_DISCOUNT` (above the subtotal), 400 `VALIDATION_ERROR`.
- `GET /admin/orders?source=WEBSITE|BOUTIQUE` filters by channel; list rows carry `paymentMethod`, and detail adds `discount`.
- `GET /admin/dashboard`: `newOrders7d { WEBSITE, BOUTIQUE }`; `revenue.{today,last30Days,previous30Days,allTime}` = `{ deliveredOrders, revenue, collected, averageOrder, byChannel: { WEBSITE, BOUTIQUE: { …, byPayment: { CASH, CARD } } } }` (revenue rule in D-034). Since D-045 also: `queue { oldestPendingAt, stalePending, staleAfterHours, pendingShortStock, codToCollect, outOfStock }`, `trend` (30 Algiers days, oldest first: `{ date, WEBSITE: { sales, revenue }, BOUTIQUE: { sales, revenue } }`), `topProducts30d`, `website30d { created, delivered, cancelled, open, deliveryRate }`, `topWilayas30d`.

Staff accounts and roles (D-040, 2026-11-24; sign-in by username, D-041):

- `User.username`: required, unique, trimmed and lower-cased, `^[a-z0-9._-]{3,32}$`; the only sign-in identifier. `User.phone`: required, unique, an Algerian number normalized by `lib/phone.ts`, or `pending-<id>` for accounts migrated from email sign-in until their owner enters one. `User.email`: optional (`null`), unique when set, trimmed and lower-cased, contact only.
- `POST /admin/auth/login` — body `{ username, password }` (username trimmed and lower-cased, 1–254 characters, not pattern-checked so every failure is the same 401 `Invalid username or password`). Login by email is not accepted.
- `SessionUser` (login, `GET /auth/me`): `id`, `username`, `fullName`, `phone`, `email`, `role`, `mustChangePassword`, `phoneMissing` (phone starts with `pending-`).

- `User.role`: `SUPER_ADMIN` | `ADMIN` | `SELLER` (`CUSTOMER` reserved, D-015). `SUPER_ADMIN` is the boutique owner's account (D-042), normally the only one. `User.mustChangePassword` (boolean, default false) is set when an admin creates the account or resets its password, and cleared when its owner changes it. `User.lastLoginAt` is set on each successful sign-in.
- Middleware order under `/admin` (`routes.ts`): `/auth` first (each endpoint guards itself), then `requireAuth` + `requirePasswordChanged` (403 `PASSWORD_CHANGE_REQUIRED` while `mustChangePassword`), then `requireRole(...ADMIN_ROLES, 'SELLER')` for `/orders` and `/boutique-sales`, then `requireRole(...ADMIN_ROLES)` for everything else, `ADMIN_ROLES = ['SUPER_ADMIN', 'ADMIN']` (`lib/roles.ts`, D-042).

| Admin area                                                                                                                               | SUPER_ADMIN | ADMIN | SELLER |
| ---------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ----- | ------ |
| `/admin/auth/*` (sign-in, `me`, own name, phone, email and password)                                                                     | yes         | yes   | yes    |
| `/admin/boutique-sales`                                                                                                                  | yes         | yes   | yes    |
| `/admin/orders` (list, detail, status, internal note)                                                                                    | yes         | yes   | yes    |
| `/admin/dashboard`, `/products`, `/categories`, `/brands`, `/attributes`, `/inventory`, `/delivery-rates`, `/settings`, `/pages`, `/faq` | yes         | yes   | 403    |
| `/admin/users`: list and view every staff account                                                                                        | yes         | yes   | 403    |
| `/admin/users`: create, edit, deactivate, reset, delete a SELLER                                                                         | yes         | yes   | 403    |
| `/admin/users`: create, edit, deactivate, reset, delete an ADMIN; move an account between ADMIN and SELLER                               | yes         | 403 ¹ | 403    |
| `/admin/users`: deactivate, reset or delete the SUPER_ADMIN                                                                              | 409 ²       | 403 ¹ | 403    |
| `/admin/users`: change the role of the SUPER_ADMIN                                                                                       | 409 ²       | 409 ² | 403    |
| `PATCH /admin/auth/username` (own username, password confirmed)                                                                          | yes         | 403 ¹ | 403 ¹  |

¹ `ROLE_NOT_ALLOWED` (D-042). ² `SUPER_ADMIN_PROTECTED`, for the super admin itself too; it changes its own details and password in "Mon compte". Nobody can give the `SUPER_ADMIN` role through the API (400). Everyone may edit their own name, phone and email; nobody deactivates, demotes, resets, deletes or renames (new username) their own account through `/admin/users` (`SELF_CHANGE`).

Owner recovery, server CLI only (D-042; `src/modules/users/users.recovery.ts`, scripts in `server/prisma/`):

- `pnpm --filter server user:reset-super-admin-password -- <username>`: random 24-character temporary password printed once to the terminal, `mustChangePassword = true`, the user's sessions deleted. Refuses a user who is not SUPER_ADMIN.
- `pnpm --filter server user:transfer-super-admin -- <from> <to>`: one transaction under `pg_advisory_xact_lock(7040001)`; `<to>` (active, ADMIN or SELLER) becomes SUPER_ADMIN, `<from>` (must be SUPER_ADMIN) becomes ADMIN; both users' sessions deleted.

Auth endpoints added by D-040 (both `requireAuth`, Origin check):

- `PATCH /admin/auth/username` (D-042, SUPER_ADMIN only) — body `{ username, currentPassword }` (strict; `usernameSchema`). Other roles 403 `ROLE_NOT_ALLOWED` (before the limiter); then `loginRateLimit` (shares the sign-in counter, 429). 401 `INVALID_CURRENT_PASSWORD`, 400 invalid username, 409 `USERNAME_TAKEN`. Role re-read under the users advisory lock. A new username deletes the user's other sessions and keeps the current one. 200 `{ user }`.
- `PATCH /admin/auth/me` — body `{ fullName?, phone?, email? }` (strict, at least one; `email: null` or `""` clears it; username and role are refused). 200 `{ user }`; 409 `PHONE_TAKEN`, `EMAIL_TAKEN`.
- `POST /admin/auth/password` — body `{ currentPassword, newPassword }` (strict; `newPassword` uses `passwordPolicy`, 12–256). Rate-limited 10 per IP per 15 minutes (`passwordChangeRateLimit`, its own counter). 401 `INVALID_CURRENT_PASSWORD`, 400 `SAME_PASSWORD`. Clears `mustChangePassword`, deletes the user's other sessions and keeps the current one. 200 `{ user }`.
- `SessionUser` (login, `GET /me`) now carries `mustChangePassword`.

`/admin/users` (SUPER_ADMIN and ADMIN; staff accounts only, `CUSTOMER` rows are never listed or changed; who manages whom is in `users.permissions.ts`, D-042):

- `GET /` — `page`, `pageSize`, `search` (username, name or email, case-insensitive, or phone digits), `role` (`SUPER_ADMIN` | `ADMIN` | `SELLER`), `status` (`active` | `inactive`). `{ users, meta }`; each row: `id`, `username`, `fullName`, `phone`, `phoneMissing`, `email`, `role`, `isActive`, `mustChangePassword`, `lastLoginAt`, `createdAt`, `canManage` (whether the signed-in user may change this account, D-042) (never the hash). Active accounts first, then by name.
- `GET /:id` — the same fields plus `hasHistory` (the user created an order, changed a status or made a stock movement).
- `POST /` — `{ username, fullName, phone, email?, role: ADMIN | SELLER, password }` (strict; `SUPER_ADMIN` is 400). Sets `mustChangePassword`. 201 `{ user }`; 403 `ROLE_NOT_ALLOWED` when an admin creates an admin; 409 `USERNAME_TAKEN`, `PHONE_TAKEN`, `EMAIL_TAKEN` (mapped from the unique index a P2002 names, `users.errors.ts`).
- `PATCH /:id` — `{ username?, fullName?, phone?, email? (null clears), role?, isActive? }` (strict, at least one). Deactivating or a new username deletes the user's sessions. 403 `ROLE_NOT_ALLOWED`; 409 `USERNAME_TAKEN`, `PHONE_TAKEN`, `EMAIL_TAKEN`, `SUPER_ADMIN_PROTECTED` (any role change on a SUPER_ADMIN, checked first), `SELF_CHANGE` (also a new username on your own account).
- `POST /:id/password` — `{ password }` (`passwordPolicy`). New hash, `mustChangePassword = true`, sessions deleted. 403 `ROLE_NOT_ALLOWED`; 409 `SUPER_ADMIN_PROTECTED`, `SELF_CHANGE` on your own account.
- `DELETE /:id` — 204 when the account has no history; 403 `ROLE_NOT_ALLOWED`; 409 `SUPER_ADMIN_PROTECTED`, `SELF_CHANGE`, `USER_HAS_HISTORY`.
- Checks, in order: `ROLE_NOT_ALLOWED`, `SUPER_ADMIN_PROTECTED`, `SELF_CHANGE`. Create, update, reset and delete re-read the actor's role and active flag and run in one transaction under `pg_advisory_xact_lock(7040001)` (`users.guards.ts`), so no decision is made on a role that is changing at that moment.

## 8. WhatsApp boundary

WhatsApp is a contact channel only (D-034): the footer and the home page link to `wa.me/<store number>` without a prefilled order message, and the number is printed on boutique receipts. There is no WhatsApp ordering, no WhatsApp order source, and no WhatsApp API integration.

## 9. Security baseline

- HTTPS in production.
- Secure, HTTP-only, SameSite cookies.
- CSRF protection appropriate to cookie-authenticated state-changing requests.
- CORS allowlist.
- Rate limiting on login, order creation, and lookup endpoints.
- Zod validation for params, query, and body.
- Role checks on every admin route.
- Password hashing.
- Safe error responses and structured server-side logging.
- Upload validation and restricted Cloudinary upload permissions.
- Secrets only in environment variables.
- Avoid storing unnecessary personal data.

## 10. Operational concerns

- Provide `.env.example` with placeholders, never real credentials.
- Use Prisma migrations committed to version control.
- Define database backup and restore procedures before production. Done: D-048, `docs/DEPLOYMENT.md` §6, `deploy/scripts/backup-db.sh` and `restore-db.sh`.
- Add health/readiness endpoints without exposing sensitive internals.
- Add tests for order calculations, stock transitions, permissions, and checkout validation.
- Document deployment configuration separately when the hosting provider is selected. Done: `docs/DEPLOYMENT.md` and `deploy/` (D-048).

## 11. Decisions still requiring confirmation

- Exact delivery-fee amounts per wilaya (structure decided in D-019; amounts entered by admin).
- ~~Hosting provider and production topology.~~ Resolved on 2026-11-25: one Linux VPS (D-048, `docs/DEPLOYMENT.md`).
- Resolved on 2026-11-15: guest checkout (D-015), variants (D-016), multiple categories (D-017), stock timing (D-018), staff-entered WhatsApp orders (D-020, superseded by D-034: two channels, website and boutique).
