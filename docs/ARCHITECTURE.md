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

## 4. Database design — initial logical model

The following is a starting logical model, not a command to create every table before confirming requirements.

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
  The store owner must approve this operational policy before implementation.

## 7. API conventions

Use a versioned REST prefix, for example `/api/v1`.

Potential public endpoints:

- `GET /products`
- `GET /products/:slug`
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

## 8. WhatsApp integration boundary

Use a `wa.me` link with a URL-encoded prefilled message for the initial implementation. The message can include product name, quantity, displayed price, and public product URL. The customer must send it.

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

- Whether customers need accounts or guest checkout only.
- Whether products have variants.
- Whether a product can belong to multiple categories.
- Exact wilaya/commune delivery-rate source and maintenance process.
- Stock decrement timing approval.
- Whether WhatsApp orders are manually entered by staff.
- Hosting provider and production topology.
