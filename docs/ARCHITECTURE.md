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
- `User` (admins now, `CUSTOMER` role reserved), `Brand`, `Category`, `Product`, `ProductCategory` (many-to-many), `ProductImage` (Cloudinary `publicId`), `ProductVariant`, `StockMovement`, `DeliveryRate`, `Order`, `OrderItem`, `OrderStatusHistory`, `StoreSetting` (single row), `Page` (about, FAQ, policies).
- Every product has at least one variant. Price (`Decimal(12,2)`) and `stockQuantity` live on the variant only. Variants are labelled (`nameAr`/`nameFr`) rather than modelled as structured option/value tables; add option tables only if the catalog proves to need them.
- `ProductImage.variantId` (nullable, `onDelete: SetNull`, indexed) links an image to the variant it shows; `null` means shared by every variant, and deleting a variant leaves its images as shared images (D-029, migration `20261118131644_variant_images`). Images always stay on the product.
- `StockMovement` is a signed ledger with `@@unique([orderId, variantId, type])`, which makes confirmation decrements and cancellation restores idempotent.
- `Order` snapshots customer, delivery (`wilayaCode`, `wilayaName`, `commune`, `address`, `deliveryType`), and money (`subtotal`, `deliveryFee`, `total`). `OrderItem` snapshots product and variant names, SKU, and unit price.
- `DeliveryRate` has one row per wilaya with `homeFee` and nullable `stopDeskFee`.
- `Order.clientRequestId` (nullable, unique) makes website checkout idempotent (D-023).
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
- `source` (WEBSITE or WHATSAPP)
- `status`
- customer name and phone snapshots
- wilaya, commune, and address snapshots
- optional customer note
- `subtotal`, `deliveryFee`, `total` as Decimal
- payment method fixed to COD for this scope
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

## 7. API conventions

Use a versioned REST prefix, for example `/api/v1`.

Potential public endpoints:

- `GET /products`
- `GET /products/:slug`
- `GET /attributes` (attributes and values with product counts for the current filter, D-027)
- `GET /categories`
- `GET /delivery-rates`
- `POST /orders` (website COD checkout)
- `GET /orders/lookup/:orderNumber` only if a secure lookup design is approved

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

Implemented so far (2026-11-15): public `GET /categories`, `GET /brands`, `GET /attributes` (D-027), `GET /products` (attribute filters `?<attribute-slug>=v1,v2`, D-027), `GET /products/:slug`, `GET /settings`, `GET /pages/:key`, `GET /delivery-rates`, `POST /orders/quote`, `POST /orders`; admin `/admin/auth/*`, `/admin/categories` (+ `PUT`/`DELETE /:id/image` for the collection picture, 2026-11-17), `/admin/brands` (+ `PUT`/`DELETE /:id/image` for the logo, 2026-11-17), `/admin/attributes` (+ `/:id/values`, D-027, 2026-11-17), `/admin/products` (+ variants, images), `/admin/inventory` (+ `/adjustments`, `/movements`), `/admin/delivery-rates`, `/admin/orders` (list, manual WhatsApp order, detail, internal note, `PATCH /:id/status`), `/admin/settings`, `/admin/pages`, `/admin/dashboard`. Errors use `{ error: { code, message, details? } }`; money is serialized as decimal strings.

Stock movements (2026-11-19): `GET /admin/inventory/movements` is the admin stock ledger, newest first, paginated (`page`, `pageSize`, default 20). Filters: `search` (case-insensitive on SKU, variant `nameFr`/`nameAr`, product `nameFr`/`nameAr` and the note), `type` (`ORDER_CONFIRMED` \| `ORDER_CANCELLED` \| `MANUAL_ADJUSTMENT`), `productId`, `variantId`, `orderId`. Each row carries `variant.stockQuantity` (current stock, not the stock at the time of the movement) and `variant.product.image` (`{ url } | null`, the first image by `sortOrder`). `GET /admin/inventory` rows also carry `product.image`. Adjustments still go only through `POST /admin/inventory/adjustments`.

## 8. WhatsApp integration boundary

Use a `wa.me` link with a URL-encoded prefilled message for the initial implementation. The message can include product name, quantity, displayed price, and public product URL. The customer must send it. The same mechanism serves the cart page, where the message lists every line and the cart subtotal (D-024).

A click or prefilled message does not prove an order was placed. If staff enters a WhatsApp order into the admin system, create an Order with `source = WHATSAPP` and follow the same stock and status rules.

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
- Define database backup and restore procedures before production.
- Add health/readiness endpoints without exposing sensitive internals.
- Add tests for order calculations, stock transitions, permissions, and checkout validation.
- Document deployment configuration separately when the hosting provider is selected.

## 11. Decisions still requiring confirmation

- Exact delivery-fee amounts per wilaya (structure decided in D-019; amounts entered by admin).
- Hosting provider and production topology.
- Resolved on 2026-11-15: guest checkout (D-015), variants (D-016), multiple categories (D-017), stock timing (D-018), staff-entered WhatsApp orders (D-020).
