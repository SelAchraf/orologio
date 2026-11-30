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

- Status: Superseded by D-034 (2026-11-19)
- Decision: Support website checkout and WhatsApp ordering.
- Consequences: Recorded orders should identify their source as WEBSITE or WHATSAPP. A WhatsApp link click alone is not a confirmed order.

## D-009 — Payment

- Status: Accepted; amended by D-034 (boutique sales record CASH or CARD; still no processing)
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

- Date: 2026-11-15
- Status: Accepted (credentials pending)
- Decision: Product images are stored in Cloudinary. The server uploads them (admin-only multipart endpoint) after validating size (5 MB), declared type, and sniffed content; the browser never receives upload credentials. Images live under `CLOUDINARY_FOLDER/<productId>`; the `publicId` is stored so deletions remove the asset.
- Consequences: Uploads answer 503 until `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` are set. The owner must create the Cloudinary account before catalog content entry; a real upload smoke test is on the launch checklist.

## D-013 — Authentication approach

- Date: 2026-11-15
- Status: Accepted
- Decision: Admin access uses server-side sessions stored in PostgreSQL (`sessions` table) referenced by an opaque random token in an HTTP-only cookie. Only the SHA-256 hash of the token is stored. Passwords are hashed with Argon2id (19 MiB, t=2, p=1).
- Cookie: `orologio_admin_session`, `HttpOnly`, `SameSite=Strict`, `Secure` in production, `Path=/api/v1/admin`, absolute lifetime `SESSION_TTL_HOURS` (default 12). Logout deletes the session server-side.
- CSRF: `SameSite=Strict` plus an `Origin` check on every cookie-authenticated state-changing request; the Origin must equal `CLIENT_ORIGIN`.
- Rate limiting: login is limited to 10 attempts per IP per 15 minutes.
- No public admin registration; the first admin is created with `pnpm db:seed` from `ADMIN_EMAIL` / `ADMIN_PASSWORD` (minimum 12 characters).
- Amended by D-041 (2026-11-24): sign-in is by **username**, not email, and the seed takes `ADMIN_USERNAME` / `ADMIN_PHONE` (`ADMIN_EMAIL` optional). Sessions, cookie, CSRF, hashing and the login rate limit are unchanged.
- Amended by D-042 (2026-11-24): the account the seed creates is the `SUPER_ADMIN` (the boutique owner).
- Consequences: Sessions can be revoked by deleting rows. The client and API must share a site in production (same registrable domain) for `SameSite=Strict` cookies to work; a cross-site deployment would require revisiting this decision.

## D-014 — Toolchain and package manager

- Date: 2026-11-15
- Status: Accepted
- Context: Phase 0 requires pinned Node.js, package manager, and TypeScript versions before scaffolding. The development machine has Node.js 20.20.2 and pnpm 12.18.0 installed.
- Decision: Use Node.js 20.20.x (`.nvmrc`), pnpm 12 as the package manager (pinned via `packageManager` in root `package.json`, `engine-strict`), a pnpm workspace with `client/` and `server/` packages, TypeScript in both packages, and exact dependency versions (`save-exact=true`). Application dependency versions are pinned at the time each workspace is created.
- Consequences: All contributors run the same Node/pnpm line. Root scripts (`dev`, `build`, `lint`, `typecheck`, `test`, `check`) delegate to workspaces. Changing the package manager or Node major is a documented decision, not a drive-by change.

## D-015 — Customer checkout model

- Date: 2026-11-15
- Status: Accepted
- Context: Phase 0 question on guest checkout vs accounts.
- Decision: Launch with guest checkout only. No customer registration or login in the initial scope. Keep the data model ready for optional customer accounts later (Order has a nullable `customerId`; User keeps a CUSTOMER role value).
- Consequences: Checkout collects name, phone, wilaya, commune, address, optional note on every order. No customer order history page in Phase 3/4. Adding accounts later is a documented new decision.

## D-016 — Product variants

- Date: 2026-11-15
- Status: Accepted
- Context: Watches may be sold in several versions (color, strap, dial size) under one product.
- Decision: Products support variants. Each variant has its own SKU, its own price (DZD Decimal), and its own stock. A product without variants is modelled as a single default variant so that cart, orders, and inventory always reference a variant.
- Consequences: Inventory is tracked at variant level only. OrderItem snapshots variant SKU, option values, and unit price. Product list price shown in the catalog is derived from variants (for example "from" lowest price). Admin product form must manage options and variants.

## D-017 — Product categorisation and attributes

- Date: 2026-11-15
- Status: Accepted
- Context: Collections such as Men / Women / Automatic / Gifts overlap.
- Decision: Many-to-many relation between Product and Category. Products carry a `brand` (filterable) and a `gender` attribute (MEN / WOMEN / UNISEX). No structured specification table and no compare-at price in the initial scope; specifications live in the localized description.
- Consequences: Catalog filters: category, brand, gender, price range, availability. "New arrivals" and "Featured" use product flags/dates, not categories. (Home page since 2026-11-22: one "Sélection" section and a 30-day "Nouveau" card badge from `publishedAt`, see D-038.)

## D-018 — Stock decrement and cancellation policy

- Date: 2026-11-15
- Status: Accepted (supersedes the "recommended" wording in ARCHITECTURE.md §6)
- Decision: Pending orders do not affect stock. On transition to CONFIRMED, the server atomically verifies and decrements variant stock in one transaction; confirmation fails if stock is insufficient. Cancelling an order that was CONFIRMED, PROCESSING, or SHIPPED restores stock exactly once. Cancelling a PENDING order touches no stock. DELIVERED orders cannot be cancelled.
- Consequences: Stock movements are recorded with the order id so restoration is idempotent. Transitions live in one order service.

## D-019 — Delivery fees

- Date: 2026-11-15
- Status: Accepted (fee amounts pending)
- Decision: Delivery fees are configured per wilaya (58 wilayas) with two delivery types: HOME and STOP_DESK (pickup point). The customer selects the delivery type at checkout. Fee amounts are entered by the admin in store settings; the schema and admin UI are built now, the real table is supplied by the owner before launch.
- Consequences: DeliveryRate model: wilaya code, localized wilaya name, `homeFee`, `stopDeskFee`, `isActive`. Order snapshots delivery type and fee. Checkout for a wilaya with no active rate is refused by the server.

## D-020 — WhatsApp orders are recorded by staff

- Date: 2026-11-15
- Status: Superseded by D-034 (2026-11-19): staff no longer type in remote orders; the form and `POST /admin/orders` are removed
- Decision: Staff manually enter WhatsApp orders in the admin dashboard through an order-creation form with `source = WHATSAPP`. These orders follow the same status, stock, and snapshot rules as website orders.
- Consequences: Admin needs a product/variant picker, customer fields, and delivery selection on the order form. Dashboard metrics cover both sources and can be filtered by source.

## D-021 — Owner-supplied content via admin settings

- Date: 2026-11-15
- Status: Accepted
- Decision: The official WhatsApp number, store contact details, and the shipping, returns, privacy, and terms texts are entered by the owner through admin store settings (localized AR/FR) before launch. The codebase ships with clearly marked placeholders and never invents legal wording or delivery promises.
- Consequences: StoreSetting holds contact and WhatsApp values; a Policy/Page model holds localized policy content. The Phase 7 launch checklist blocks until all placeholders are replaced.

## D-022 — Storefront localization and URL structure

- Date: 2026-11-15
- Status: Accepted
- Context: Phase 3 needs a concrete localization strategy for Arabic (RTL) and French (LTR) and SEO-friendly URLs.
- Decision: Every public URL is prefixed with the locale (`/fr/...`, `/ar/...`); path segments themselves are not translated (`/shop`, `/shop/:categorySlug`, `/product/:slug`, `/pages/:key`). `/` redirects to the last used locale or, failing that, the browser language (Arabic → `ar`, otherwise `fr`). UI strings live in typed dictionaries in `client/src/lib/i18n/` (a test enforces key parity); catalog content uses the API's `*Ar`/`*Fr` fields. `lang` and `dir` are set on `<html>` by the locale provider; components use logical CSS properties. Prices are formatted with `Intl.NumberFormat` (`fr-DZ`, `ar-DZ` with Latin digits) and suffixed `DA` / `د.ج`.
- Consequences: Adding a language means adding a dictionary and extending `LOCALES`. Directional icons are mirrored only where their meaning is directional. Translated copy still requires owner review before launch.

## D-023 — Website checkout and order creation rules

- Date: 2026-11-15
- Status: Accepted
- Context: Phase 4 needed concrete rules for the guest cart, order submission safety, and the confirmation page.
- Decision:
  - The cart is client-side (localStorage) and holds display snapshots only. `POST /orders/quote` re-prices it from the database; the cart and checkout pages apply the quote (updated prices, reduced quantities, unavailable lines).
  - `POST /orders` accepts only `{ variantId, quantity }` per line plus customer and delivery fields; prices, fees, and totals are computed server-side with Decimal. Items must be active variants of published products with enough stock at submission time; stock is not decremented until confirmation (D-018).
  - Each checkout attempt carries a client-generated UUID `clientRequestId` (unique on `orders`). A repeated submission returns the original order instead of creating another, including under concurrent requests.
  - Phones are normalized to the Algerian local form (`0X…`), accepting `+213` / `00213`; mobile (05/06/07, 10 digits) and landline (02–04, 9 digits).
  - Order references are `ORO-` followed by 8 characters from an unambiguous alphabet.
  - Order submission is rate-limited to 10 per IP per hour; quotes to 120 per 15 minutes.
  - No public order lookup endpoint: the confirmation page shows the order from the device's sessionStorage and otherwise only the reference.
  - ~~The product-level WhatsApp action is a `wa.me` link with a localized prefilled message; it is rendered only when the store WhatsApp number exists in settings.~~ Removed by D-034.
- Consequences: Overselling is prevented at confirmation (Phase 5), not at submission; staff may see pending orders exceeding stock if demand spikes. A customer who clears session storage loses the on-page order details but keeps the reference. Cart-level WhatsApp ordering remains unapproved.

## D-024 — Cart-level WhatsApp ordering

- Date: 2026-11-16
- Status: Superseded by D-034 (2026-11-19): the cart action is removed
- Context: PROJECT §4.6 listed a cart-level WhatsApp action "if approved"; D-023 left it unapproved. The owner approved it on 2026-11-16.
- Decision: The cart page offers an "order on WhatsApp" action next to the COD checkout button. It is a `wa.me` link with a localized prefilled message listing every cart line (quantity, product, version, SKU, line amount, product URL) and the cart subtotal, and asking the store to confirm availability and the delivery fee. It follows the product-level rules: rendered only when the store WhatsApp number exists in settings, hidden while the cart contains an unavailable line or is being revalidated, and the customer is told the message must be sent. The link does not create an order and does not empty the cart; staff record the order in the admin (D-020), where it is re-priced from the database.
- Consequences: Amounts in the message are the cart's display values after server revalidation, never a final total (no delivery fee is quoted). No server change. Supersedes the last sentence of D-023's consequences.

## D-025 — Admin catalog screens, homepage copy, and image credentials

- Date: 2026-11-16
- Status: Accepted
- Context: PROJECT §5.3 requires catalog management but Phase 6 shipped without those screens. The owner was asked on 2026-11-16 about scope, homepage editing, and the missing Cloudinary credentials.
- Decision:
  - Build the full admin catalog UI over the existing Phase 2 APIs: products (create, edit, publish/unpublish, feature, delete), variants, images, categories, brands, and inventory adjustments with the movement ledger.
  - Variant stock is set once at creation and afterwards changed only through inventory adjustments, so every change is recorded; the product form links to the inventory screen instead of exposing a stock field.
  - New products are created as drafts with one variant; images, further variants, and publication happen on the edit screen.
  - Homepage copy stays in the FR/AR dictionaries; no homepage content management is built.
  - Cloudinary credentials are supplied by the owner before launch. Until then the image form reports that uploads are not configured (the API answers 503); a real upload smoke test stays on the Phase 7 checklist.
- Consequences: No new API or schema. The catalog cannot receive product photos until the credentials exist, so real catalog entry with images is blocked on the owner, not on development.

## Decision template

### D-XXX — Short title

- Date:
- Status: Proposed / Accepted / Superseded
- Context:
- Decision:
- Consequences:

## D-026 — Brand logos and the home brand band

- Status: Accepted (owner, 2026-11-17)
- Decision: Brands get an optional logo (`imageUrl`, `imagePublicId`, both nullable; migration `20261117090951_brand_image`). Logos reuse the product image pipeline: multipart field `image`, JPEG/PNG/WebP/AVIF only, 5 MB, content sniffed server-side, stored in Cloudinary under `brands/`. They are set through dedicated routes, `PUT /admin/brands/:id/image` and `DELETE /admin/brands/:id/image`; brand create/update stay JSON. Replacing a logo or deleting a brand deletes the old file; a failed Cloudinary delete is logged and does not fail the request. `imageUrl` is added to the admin and public brand lists.
- SVG logos are not accepted: they can carry script and cannot be content-checked with the current middleware. Revisit only with server-side sanitisation (new dependency, needs approval).
- Home page: a "Nos marques" band between "Nouveautés" and the story section shows active brands that have a logo, in two CSS-only marquee rows (opposite directions, duplicated track, transform only), pausing on hover/focus. The pause button was removed at the owner's request (2026-11-17); touch users therefore have no way to stop the motion (WCAG 2.2.2 gap, accepted by the owner). Under reduced motion it is a static wrapped grid. Each logo links to the shop filtered by that brand (`?brand=<slug>`). Without any logo the band is not rendered. (Since D-038 the home "Nouveautés" grid is gone; the band now follows the Sélection section, which sits under the Collections ring, and still precedes the story section.)

## D-027 — Filterable product attributes

- Status: Accepted (owner request, 2026-11-17). Supersedes the "no structured specification table" part of D-017; categories, brand and the many-to-many category relation are unchanged.
- Decision: Tables `attributes` (id, slug, name, name_ar, allow_multiple, sort_order), `attribute_values` (id, attribute_id, slug, label, label_ar, sort_order; unique per attribute) and the join `product_attribute_values` (PK product_id + attribute_value_id, index attribute_value_id + product_id). `name`/`label` hold the French text and `*_ar` the Arabic text, so the FR/AR storefront can label filters. `allow_multiple` decides which attributes accept several values per product (seeded true for Gender only; Gender switched to single choice on 2026-11-18 at the owner's request by migration `20261118100000_gender_single_choice`, which refuses to run while a product holds several Gender values), so the admin form and the server do not hard-code Gender. Migration `20261117123643_product_attributes` seeds Gender, Movement, Display, Strap, Case Size and Water Resistance, plus their values, with fixed ids (idempotent).
- Filtering: `GET /products` and `GET /attributes` accept one query parameter per attribute slug with comma-separated value slugs (`?gender=men,unisex&movement=automatic`): OR within an attribute, AND across attributes. Values are compared lower-case, and keys naming no attribute are ignored. Attribute slugs may not use the reserved catalog keys (page, pageSize, search, q, category, brand, minPrice, maxPrice, min, max, inStock, stock, featured, sort). `GET /attributes` returns every attribute and value with `count`. A value's count applies every filter except its own attribute's, so selecting one Gender value does not hide the others.
- Gender: the `products.gender` enum column is kept. The migration backfilled each product's gender into the Gender attribute, and the public `gender` filter now reads the attribute (the old `?gender=MEN` still works). The server keeps the two in step: saving Gender values sets the column (Men or Women alone map across, anything else is UNISEX), and an API client that only sends `gender` gets the matching Gender value. The admin form edits Gender through the attribute only.
- Deletion: an attribute or a value used by any product cannot be deleted (409), and an attribute cannot be switched to single-value while a product holds several of its values (409).
- Storefront: collapsible checkbox groups with counts (zero-count values hidden unless selected) apply on change through the URL. Active-filter chips and "Clear all" appear above the grid. Brand, price and stock keep their submit form. On screens below `lg` the filters open in a modal drawer from the inline start.

## D-028 — Home Collections as a 3D ring

- Status: Accepted (owner request, 2026-11-17). Replaces the home Collections grid; the brand band (D-026) is unchanged.
- Decision: the active categories (public list, `sortOrder` order) sit on a slowly turning 3D ring on a white ground (deep forest at first, then `champagne-soft`, then white at the owner's request on 2026-11-17; white still separates it from the dark photograph above and the ivory section below). The ring radius is solved from the card width and a gap using the same projection the animation draws with (`ring-geometry.ts`), so neighbouring cards within 60° of the front never overlap. The gap is 0 (set by the owner on 2026-11-17; it was 20 px, 16 px under 640 px), so those cards meet edge to edge; further round, cards turn edge-on and are dimmed into the ground (`components/home/CollectionsRing.tsx`). There is no animation library: one `requestAnimationFrame` loop writes `transform`, `opacity` and `z-index` each frame, and `filter: blur` only when a card moves between three depth steps. The loop stops while the section is off-screen (IntersectionObserver) or the tab is hidden. Hovering or focusing a card eases the turn to a stop, and leaving resumes it. A drag spins the ring with inertia, and the release does not count as a click. Arrow keys move focus to the neighbouring card and bring it to the front, and Enter opens it. Previous and next buttons sit beside the heading. The pause button was removed at the owner's request (2026-11-17). The ring still stops while a card or button has hover or keyboard focus, but touch users have no way to stop the motion (WCAG 2.2.2 gap, accepted by the owner, as for the brand band in D-026). The front card tilts slightly under a mouse cursor. With reduced motion, or fewer than 3 categories, the section is a static row that scrolls sideways.
- Cards: category image (or the house fallback photograph), FR/AR name, published product count, "Découvrir" button. They link to the existing category pages `/:locale/shop/<slug>`; no `/collections/<slug>` route was added.
- API: `GET /categories` now returns `productCount` (published products) for each category.

## D-029 — Variant-linked product images

- Date: 2026-11-18
- Status: Accepted (owner request, 2026-11-18). Amends D-016; D-012 (Cloudinary storage) is unchanged.
- Decision: images stay attached to the product. Each `ProductImage` has an optional `variantId` (foreign key to `ProductVariant`, `onDelete: SetNull`, indexed); `null` means the image is shared by every variant. Deleting a variant makes its images shared rather than deleting them. Existing images were migrated as shared.
- API: the admin upload (`POST /admin/products/:id/images`, multipart field `variantId`, empty = shared) and `PATCH /admin/products/:id/images/:imageId` (`variantId`: cuid or `null`) accept the link; a variant of another product, or an unknown id, is refused with 400. `variantId` is returned only on the admin and public product detail; list and card responses keep their image fields, and the card image is still the first image by `sortOrder`.
- Storefront: with a variant selected, the gallery shows that variant's images, then the shared images, and hides the images of other variants. A variant without images of its own shows the shared images, and when there are none either, all images. Changing the variant returns the gallery to its first image. A cart line stores the selected variant's first image under the same rule. The order confirmation image is unchanged (still the product's first image, chosen by the server).

## D-030 — Full-bleed photo hero on the home page

- Date: 2026-11-18
- Status: Accepted (owner request, 2026-11-18). Replaces the two-column home hero, which showed the first featured product's photo beside the copy.
- Decision: the house photograph `hero-home` fills the whole hero section (absolute, `object-cover`, `object-position: 60% 55%`) under a forest overlay (a gradient darker at the bottom plus a darker ellipse behind the copy, deepened on 2026-11-18 with D-031). The title, a 2 px champagne underline, the subtitle and the "Découvrir la boutique" button sit centred over it (raised to about 12% of the screen height on phones, so the strap and buckle show below the button). The section is the viewport height minus the sticky header (`100svh − 4rem/5rem − 1px`), at least 34rem (36rem from `sm`). The image keeps its supplied ratio, with variants 640/960/1280/1856 (`sizes="100vw"`, priority).
- Entrance (`components/home/PhotoBanner.tsx`, shared with D-031; only opacity and transform animate), inspired by the zoom-out and letter-by-letter style of slider heroes, with our own image and copy:
  - Photograph: from the forest ground, opacity 0 → 1 and scale 1.12 → 1 over 1.4 s, started when the image has loaded (or after 3 s at most, so a slow network never holds the copy back).
  - Overlay: opacity 0 → 1 over 2.5 s with a soft ease-in-out (`EASE_SOFT`, `[0.65, 0, 0.35, 1]`).
  - Copy starts only when the photograph has finished: the title appears letter by letter in French (0.035 s stagger, 0.8 s per letter, y 8 → 0) and word by word in Arabic (0.14 s stagger), so the joined Arabic script is never split; each word stays on one line, and the `h1` carries the full title as its `aria-label`. The underline slides in (x 50 → 0, mirrored in RTL) from 0.35 s for 1 s; the subtitle (from 0.85 s) and the button (from 1.0 s) rise 16 px over 0.7 s. The whole sequence ends about 3 s after the image has loaded; the button works as soon as it is visible.
  - The copy still lifts and dims as the hero scrolls away, and the photograph has a gentle parallax (strength 4).
  - Reduced motion: photograph, overlay and copy are shown at once, without scale or stagger.
- Contrast: measured on screenshots at 375, 768 and 1440 px in FR and AR against the brightest pixel behind each line: title ≥ 6.7:1, subtitle ≥ 5.9:1 (ivory on the overlaid photograph, after the D-031 overlay change), so WCAG AA holds for both.

## D-031 — Full-bleed photo section for the home story

- Date: 2026-11-18
- Status: Accepted (owner request, 2026-11-18). Replaces the story section's two-column layout (3:2 photograph beside the text); extends D-030.
- Decision: "La boutique OROLOGIO" uses the same full-bleed treatment as the hero, through one shared component (`components/home/PhotoBanner.tsx`, which the hero now also uses): `story-atelier` fills the section (`object-position: 35% 60%`), same height rule as the hero, same forest overlay, the `h2` title piece by piece (letters in French, words in Arabic), the champagne underline and the text centred, no button. The section stays the last one before the footer (`data-flush-end`).
- Entrance: the photograph is shown as is from the start, with no fade or zoom (owner request, 2026-11-18). When the section is 35% in view (once), only the overlay deepens (0 → 1 over 2.5 s) and the copy enters with the D-030 timings: the title piece by piece, the underline, then the text, starting at once rather than after a photograph animation; the image is lazy-loaded. No scroll-exit lift on this section. Reduced motion shows everything at once. (`PhotoBanner` option `animateImage={false}`; the hero keeps its zoom.)
- Image: variants 640/1200/1800/2496 (`sizes="100vw"`), the supplied 3:2 frame.
- Overlay: to keep the story paragraph at AA where the linen cloth sits behind it at 768 px, the darker ellipse behind the copy was widened (75% × 60%) and deepened (0.78) for both sections. Measured against the brightest pixel behind each line at 375, 768 and 1440 px in FR and AR: story title ≥ 5.6:1, text ≥ 4.8:1; hero title ≥ 6.7:1, subtitle ≥ 5.9:1.

## D-032 — "Fall perspective" entrance for product grids

- Date: 2026-11-19
- Status: Accepted (owner request, 2026-11-19). Replaces the product card image reveal (scale 1.05 → 1 with a fade, staggered by column) on every `ProductGrid` (shop, category, home Sélection and Nouveautés, related products; the home Nouveautés grid was removed by D-038). `ImageReveal` itself is unchanged for its other uses.
- Decision: each grid item falls into place in 3D (`components/motion/useStaggeredReveal.ts`, used by `components/product/ProductGrid.tsx`; only transform and opacity animate, driven by Framer Motion's `animate()`).
  - The `<ul>` is the stage (`perspective: 1300px`). Each `<li>` stays in place (`transform-style: preserve-3d`) and is what the viewport trigger measures; the wrapper inside it moves (`preserve-3d`, `backface-visibility: hidden`), so the trigger sees the item's real position rather than its transformed box.
  - Fine pointer, 768 px and wider: opacity 0 → 1 and `translateZ(400px) translateY(300px) rotateX(-65deg)` → none, 0.75 s, CSS `ease-in-out` (`[0.42, 0, 0.58, 1]`) for both, centre origin. `will-change: transform, opacity` is set while an item animates; every inline style is removed when it ends.
  - Trigger and stagger: one IntersectionObserver per grid (`rootMargin: 0px 0px -20px 0px`, threshold 0), once per item. Items revealed in the same observer callback form a batch in DOM order; item k (from 1) starts after 100 ms × k, and the count restarts with each batch. Items in view on load are the first batch (at 1440 × 900 the two visible rows cascade 100 … 800 ms).
  - Under 768 px or with a coarse pointer: no 3D; every item fades 0 → 1 over 0.4 s with CSS `ease`, all 200 ms after mount, no stagger and no viewport trigger.
  - Reduced motion (app `MotionConfig`): items show at once, with no fade or transform.
- Robustness: the markup renders visible; the hidden start state is written in a layout effect (before paint), so without JavaScript or IntersectionObserver the items simply show. Each product id plays once per mounted grid: when filters, sort, pagination or the locale change, only newly mounted products animate. RTL needs nothing (rotateX is symmetric).
- Known effect: while a card is near its start state it is enlarged by the 400 px push towards the viewer, so the first column briefly passes over the shop's filter column. No horizontal overflow was measured at 1440 or 390 px, so no overflow clipping was added.

## D-033 — 69 wilayas

- Date: 2026-11-19
- Status: Accepted
- Decision: The wilaya reference list follows the 2026 administrative division: 69 wilayas. Codes 1–58 are unchanged; 59 Aflou, 60 Barika, 61 El Kantara, 62 Bir El Ater, 63 El Aricha, 64 Ksar Chellala, 65 Aïn Ouessara, 66 Messaad, 67 Ksar El Boukhari, 68 Bou Saâda, 69 El Abiodh Sidi Cheikh. Amends the "58 wilayas" of D-019.
- Consequences: Server validation follows `WILAYAS.length`; the checkout schema accepts 1–69. Carriers still ship the new wilayas under their former wilaya code, so each new wilaya's indicative fee is copied from the wilaya it was split from (Aflou ← Laghouat, Barika ← Batna, El Kantara ← Biskra, Bir El Ater ← Tébessa, El Aricha ← Tlemcen, Ksar Chellala ← Tiaret, Aïn Ouessara and Messaad ← Djelfa, Ksar El Boukhari ← Médéa, Bou Saâda ← M'Sila, El Abiodh Sidi Cheikh ← El Bayadh). Existing orders keep the code they were placed with.

## D-034 — Two sales channels: website and boutique

- Date: 2026-11-19
- Status: Accepted (owner decision). Supersedes D-008, D-020 and D-024; amends D-009 and the WhatsApp bullet of D-023.
- Context: Customers who find OROLOGIO on social media (Instagram, TikTok, Facebook, WhatsApp…) are sent to the website to order, and the physical shop needs to record counter sales against the same stock. WhatsApp ordering and staff-typed delivery orders are dropped.
- Decision:
  - Exactly two channels, `OrderSource` = `WEBSITE` | `BOUTIQUE`. `WEBSITE` is the online checkout (cash on delivery, D-023 unchanged). `BOUTIQUE` is an in-person sale recorded by staff at `/:locale/admin/boutique`. The database held no `WHATSAPP` order when the value was replaced (migration `20261119150000_sales_channels_boutique`).
  - WhatsApp stays a contact channel only: footer link, home "Conseil sur WhatsApp" item with a link, the store number in settings and on the receipt. No product or cart order action, no "order" wording.
  - Boutique sale (`POST /admin/boutique-sales`, admin only, Origin-checked): lines `{ variantId, quantity }` priced from the database (D-002); active variants only, published online or not (an item on the shelf can be sold before it is listed); quantity within available stock; payment `CASH` or `CARD` (`PaymentMethod` gains both; recorded only, nothing is processed); optional customer name and phone (phone normalized like checkout); optional internal note; optional per-sale discount in DZD, an amount, `0 ≤ discount ≤ subtotal`, stored on the order (`Order.discount`, 0 for website orders); a client-generated `clientRequestId` makes a retry or double click return the first sale. Everything happens in one transaction: re-price, check stock, create the order with `source = BOUTIQUE`, `deliveryType = IN_STORE`, `deliveryFee = 0`, `total = subtotal − discount`, `status = DELIVERED`, `confirmedAt = deliveredAt = now`, `createdById` = the admin, one status-history row, and the stock decrement with the same row-locking conditional `UPDATE` as website confirmation.
  - Stock movements use a new `BOUTIQUE_SALE` type rather than `ORDER_CONFIRMED`, so the stock ledger tells counter sales apart from website confirmations and can be filtered on them. Cancellation restores any `ORDER_CONFIRMED` or `BOUTIQUE_SALE` decrement exactly once (`ORDER_CANCELLED`).
  - Lifecycle: a boutique sale is created DELIVERED; its only allowed change is DELIVERED → CANCELLED (refund or return), with a required reason, through the existing cancellation path. Every other transition is refused (409). Website orders keep D-018 (DELIVERED is terminal for them).
  - Customer and delivery snapshots (`customerName`, `customerPhone`, `wilayaCode`, `wilayaName`, `commune`, `address`) are nullable in the schema for boutique sales only. Website orders still require all of them: checkout schema, order service, and the database CHECK constraint `orders_website_delivery_check`. `orders_in_store_check` ties `IN_STORE` to `BOUTIQUE`; `orders_discount_check` keeps `0 ≤ discount ≤ subtotal`.
  - Revenue rule (dashboard): only DELIVERED orders count, by `deliveredAt`. `revenue` = sum of (`subtotal − discount`), delivery fees excluded; `collected` = sum of `total` (courier COD for the website, the till for the boutique). Website figures are therefore unchanged (no discount, same rule as before). A boutique sale counts from the moment it is recorded and leaves the figures when cancelled. Figures are given for today (midnight in Algiers, UTC+1), the last 30 days and all time, per channel, and for the boutique per payment method (cash / card) for the daily cash check. The orders list filters by channel.
- Consequences: The WhatsApp order helpers (`lib/whatsapp.ts`), the admin WhatsApp order form and `POST /admin/orders` are deleted. A printable receipt (store name, address, phone from settings; FR/AR) follows each sale. `AGENTS.md`, `PROJECT.md`, `ARCHITECTURE.md` and `PRODUCT.md` describe two channels. The discount is a staff decision at the counter; there are no promotion codes and no website discounts.

## D-035 — Admin image changes are saved with the page's Save button

- Date: 2026-11-22
- Status: Accepted (owner request). Changes the admin behaviour recorded for D-025 (images editor), D-026 (logo well) and D-029 (the "Cette photo montre" select, which saved at once). APIs and schema are unchanged.
- Context: on the product, category and brand edit pages, picking, replacing, removing or reordering an image, or changing an image's variant link, called the image endpoints at once, while Save stayed disabled because the dirty check ignores file inputs. Leaving the page did not undo those changes.
- Decision:
  - On edit pages the image fields only keep pending changes in the browser, with instant previews: new files, removed saved images (shown dimmed with "Rétablir" until Save), the new order and changed variant links for product images; a replacement or a removal for a category picture or brand logo ("Annuler la modification" undoes it). The 12-image limit counts the draft. No confirmation prompt: nothing is deleted before Save.
  - The pending state is passed to `useFormDirty` as a stable snapshot (image ids, order, variant ids, new files as name + size + lastModified), so Save turns on for an image-only change and off again when the change is undone.
  - Save first saves the form fields as before, then applies the images (`features/admin/catalog/imageDraft.ts`) in this order: delete removed images (frees room under the limit), upload new files with their `variantId`, update changed variant links, then reorder with the final id list (new files mapped to the ids the uploads return) when it differs from the server's order. Category/brand: upload the replacement or remove the image.
  - A failed image step (including 503 "uploads not configured") stops the sequence and shows the existing error message; the page stays open, the field values count as saved, and whatever was not applied stays pending so Save can be pressed again. Save is disabled and busy while saving.
  - Create pages are unchanged: images are staged in the same field and uploaded after the record is created.
- Consequences: nothing reaches the server before Save, so leaving an edit page without saving changes nothing (there is no leave/reload warning; none existed before either). Several image changes cost several requests on Save; no batch endpoint was added. Variants keep their own buttons on the product page and still save separately.

## D-036 — Storefront menu: Accueil · Boutique · Genre · À propos

- Date: 2026-11-22
- Status: Accepted (owner request). Replaces the two-item header menu (Accueil, Boutique); the language switcher and cart are unchanged.
- Context: shoppers look for watches by who they are for, and the About page had no link outside the footer.
- Decision:
  - Header menu: Accueil (`/:locale`), Boutique (`/:locale/shop`), Genre (a button, not a link), À propos (`/:locale/pages/ABOUT`, the existing page; upper-case key, as the footer links it, because the pages API only accepts upper-case keys).
  - Genre lists Homme, Femme, Mixte, Enfant, linking to `/:locale/shop?gender=men|women|unisex|kids`, the values of the `gender` attribute (D-027). The labels are fixed strings in the FR/AR dictionaries (`nav.gender*`), matching the attribute labels; they are not loaded from the API, so a renamed or added attribute value needs a code change.
  - Current page: Accueil on the home page only; Boutique on the shop (any query), category and product pages (`aria-current="page"` on the shop, `"true"` on its sub-pages); À propos on its page; the Genre button never. Inside Genre, the link matching a single `?gender=` value on the shop page is marked (`aria-current="page"`, forest text, champagne dot); several values, none, or a category page mark nothing. Read from the URL, so it follows filter-panel changes.
  - Desktop: disclosure pattern (button with `aria-expanded`/`aria-controls`, a list of links). Opens on click and on mouse hover (150 ms close delay; a click after a hover keeps it open); closes on Escape (focus back to the button), outside click, focus leaving and navigation. Mobile drawer: Genre is an accordion section, open by default when one of its links is current; tapping a link closes the drawer.
  - The rules live in one pure function (`components/layout/storeNav.ts`) used by the header and the drawer; `NavItem` gains `children`.
- Consequences: ~~an unpublished ABOUT page still gets the link~~ Amended 2026-11-22 (owner request): "À propos" is shown in the header and the mobile drawer only while the ABOUT page is published (the layout loads `GET /pages`, D-037), like the footer links. Client tests now include jsdom component tests (dev dependencies `jsdom` 27.4.0 — the last major that runs on the project's Node 20 — `@testing-library/react`, `@testing-library/dom`).

## D-037 — FAQ questions, page formatting and drafted information pages

- Date: 2026-11-22
- Status: Accepted (owner request). Refines D-021; keeps D-022 (URLs `/:locale/pages/:key`).
- Context: the FAQ was one block of plain text, every information page rendered as plain text, and no page had any content yet.
- Decision:
  - **FAQ questions.** New model `FaqItem` (`questionFr/Ar`, `answerFr/Ar`, `sortOrder`, `isPublished` default true, timestamps; table `faq_items`, migration `20261122101815_faq_items`). The FAQ `Page` row stays: its title and `isPublished` control the page, and its content becomes an optional intro: the admin upsert accepts empty content for FAQ only (other pages still need content in both languages, 400 otherwise). Public `GET /pages/FAQ` returns `faq` (published questions in `sortOrder`) only while the page is published (otherwise 404 as before). Admin `GET/POST /admin/faq`, `PUT/DELETE /admin/faq/:id`, `PUT /admin/faq/reorder { ids }` (every id exactly once, else 400; unknown id 404; at most 100 questions, 409). A published question needs both languages (question 1–300, answer 1–5000 characters); an unpublished one is a draft and needs a question in at least one language. New public `GET /pages` lists the published pages (key and titles, page order) for the links between pages.
  - **Formatting subset** for page content and FAQ answers: `##`/`###` headings, paragraphs (blank line; single line breaks kept, so existing plain text renders as before), bullet and numbered lists, `**bold**`, `*italic*`/`_italic_`, `[links](url)` limited to `http(s)`, `mailto:`, `tel:` and site paths. Parsed by a small in-house module (`client/src/features/info/content.ts`) that only produces React elements, so typed HTML is shown as text; no Markdown library. The admin preview uses the same renderer as the storefront.
  - **Drafted content.** `server/prisma/seeds/pages.json` holds FR/AR drafts for the six pages and 15 FAQ questions, written only from facts in the docs and code (Algeria only, 69 wilayas offered at checkout, cash on delivery, home or pick-up point (stop desk) delivery, indicative fees per wilaya, ordering on the website without an account, a call to confirm before shipping, prices in DA, the boutique, WhatsApp as a contact channel only per D-034). Every owner-only fact (delays, return terms, warranty, authenticity, legal identity, RC/NIF, address, retention, applicable law) is a visible `[À compléter : …]` / `[يُستكمل: …]` marker. `pnpm --filter server db:seed:pages` creates only missing pages (by key) and missing questions (by their fixed `faq-seed-*` id), never overwrites, creates pages unpublished and questions with a marker unpublished. Rerunning recreates a seeded question the owner deleted. Amended 2026-11-30 (owner request, D-052): new pages are now created **published**; questions with a marker are still created unpublished.
  - **Review before publishing.** The admin asks for confirmation when a save would newly show text with a marker to visitors. (A "Contient des éléments à compléter" badge on pages and questions was removed at the owner's request on 2026-11-22; markers are still highlighted in the Aperçu preview.) D-021 is refined: drafted copy is allowed as long as owner-only facts stay marked and the pages stay unpublished until the owner has reviewed them. Amended 2026-11-30 (D-052): the seed no longer keeps the pages unpublished; the marker confirmation still applies to saves in the admin.
- Consequences: the Phase 7 checklist item "replace all placeholders" now covers these markers. A CONTACT page is not added (contact details stay in the footer and the FAQ contact block; see TASKS). Server test files now each own distinct page rows and restore them (FAQ/SHIPPING and questions in `faq.test.ts`, PRIVACY/RETURNS in `pages.test.ts`).

## D-038 — One curated home section and a "Nouveau" badge on product cards

- Date: 2026-11-22
- Status: Accepted (owner request). Replaces the home "Nouveautés" grid; amends the home layout recorded in D-026 and D-032. No API or schema change.
- Context: the home page showed two near-identical product grids, "Sélection" (featured) and "Nouveautés" (the newest products not already featured, up to 4).
- Decision:
  - **One product section.** The home page keeps a single grid titled "Sélection" / "مختاراتنا": the featured products (`isFeatured`), up to 8. When no product is featured, it shows the newest published products instead (`sort=newest`, up to 8; the server orders by `publishedAt`, then `createdAt`), under the same heading, so the section is only empty when the catalog is. The rule lives in `features/catalog/home-selection.ts` (`loadHomeSelection`), called by `homeLoader`; the newest list is requested only when the featured list is empty. Order of the page: hero, trust strip, divider band, Collections ring (D-028), Sélection, brand band (D-026), story (D-031). (Amended the same day at the owner's request: Sélection moved from above the divider band to below the Collections ring.)
  - **No separate new-arrivals link.** "Voir tout" beside the heading is the section's only link. (A "Voir les nouveautés" link under the grid was added and then removed the same day at the owner's request.) The shop still offers the newest sort (`/:locale/shop?sort=newest`).
  - **"Nouveau" badge.** `ProductCard` shows "Nouveau" / "جديد" when the product's `publishedAt` is at most 30 days old, inclusive (`NEW_PRODUCT_DAYS` and `isNewProduct()` in `features/catalog/new-product.ts`). A missing or unreadable date is never new; a date slightly in the future (server clock ahead of the browser) counts as new. It appears wherever the card is used: home, shop, category pages, related products. The date is checked in the browser at render time, so the badge drops off by itself after 30 days.
  - **Badge style and priority.** Same place, size and type as the out-of-stock badge (top start corner of the photo, `inset-inline-start`, so on the right in Arabic; 11 px, medium, tracked upper case), on a forest ground with ivory text so it reads as a highlight rather than a status. A card shows at most one badge: "Épuisé" wins over "Nouveau", because availability matters more to the buyer. Both sit over the photograph, never over the name or price.
- Consequences: PROJECT.md's "new arrivals" requirement is still met through product dates, as D-017 requires (new arrivals come from flags/dates, not categories): the badge on every card and the shop's newest sort. The `home.newArrivals` string is removed and `product.newBadge` is added in FR and AR. Unpublishing a product clears `publishedAt` and publishing it again sets it to that moment, so a product taken offline and republished counts as new again for 30 days; saving an already published product leaves the date alone.

## D-039 — At most 8 featured products, and a featured filter in the admin

- Date: 2026-11-22
- Status: Accepted (owner request). Completes D-038 (the home "Sélection" shows up to 8 featured products); amends the admin products list of D-025.
- Decision:
  - **Limit.** At most 8 products can be featured ("Mis en avant", `isFeatured`) at once, published or not, so every featured product fits in the home "Sélection". The server enforces it (`MAX_FEATURED_PRODUCTS` in `products.service.ts`): create and update refuse to feature one more product when 8 are featured (409, code `FEATURED_LIMIT`, `details.max`). Updating a product that is already featured is never refused, even when more than 8 are featured (data from before the limit stays editable; only adding one is blocked). The count and the change run in one transaction under a Postgres advisory lock, so two simultaneous saves cannot both take the last slot. Unfeaturing is always allowed.
  - **Admin list.** `GET /admin/products` accepts `isFeatured=true|false` and returns `featured: { count, max }`. The Produits page has a "Mise en avant" select (Tous / Mis en avant / Non mis en avant) next to Statut, kept in the URL (`?isFeatured=`), and shows "4 / 8 produits mis en avant" above the table, with "limite atteinte" when full.
  - **Product form.** The "Mettre en avant sur la page d'accueil" checkbox shows the same count under it. When 8 are featured and this product is not one of them, the checkbox is disabled with "Limite atteinte : 8 produits sont déjà mis en avant. Retirez-en un pour mettre celui-ci en avant." If the limit is reached between loading the page and saving, the save shows "Enregistrement impossible : 8 produits sont déjà mis en avant…" and the page stays open. `useAction` gained per-error-code messages for this.
- Consequences: unpublished featured products take a slot without showing on the home page; the filter shows them. The edit page loads the count with one extra small request (`GET /admin/products?pageSize=1`).

## D-040 — Staff accounts: administrators and sellers

- Date: 2026-11-24
- Status: Accepted (owner request). Extends D-013 (authentication) and D-034 (boutique sales are recorded by staff); keeps the `CUSTOMER` role reserved for D-015.
- Context: only `ADMIN` accounts existed, the first one created by `pnpm db:seed`. Shop staff who sell at the counter and handle website orders needed their own accounts, without access to the catalog or the store settings, and admins had no way to create or manage accounts.
- Decision:
  - **Roles.** `UserRole` is `ADMIN | SELLER | CUSTOMER`. A **seller** records boutique sales and handles website orders (list, detail, status changes, internal note) and nothing else: no catalog, inventory, delivery fees, settings, pages, FAQ, dashboard or users. An **admin** keeps full access and manages accounts. The server enforces this in `routes.ts`: `/admin/orders` and `/admin/boutique-sales` need `ADMIN` or `SELLER`; every other admin route needs `ADMIN`. The panel hides what a seller cannot open, and admin-only URLs send a seller to "Vente boutique", the seller's first screen after sign-in.
  - **Accounts are created by an admin** with a temporary password (12 characters at least, `passwordPolicy`). Creating an account or resetting its password sets `mustChangePassword`; until the person chooses their own password, every admin route except `/admin/auth/*` answers 403 `PASSWORD_CHANGE_REQUIRED`, and the panel shows only the "Choisissez votre mot de passe" screen. Resetting a password also ends the person's sessions.
  - **Own account.** "Mon compte" lets every user change their name (`PATCH /admin/auth/me`) and password (`POST /admin/auth/password`: current password checked, 401 `INVALID_CURRENT_PASSWORD`; the new one must differ, 400 `SAME_PASSWORD`). A password change ends the user's other sessions and keeps the current one. It is rate-limited like login (10 per IP per 15 minutes) with its own counter, so staff sharing the shop's IP do not use up each other's sign-in attempts. Email changes go through an admin.
  - **Deactivate, do not delete.** Deactivating an account ends its sessions at once (the role and `isActive` are already read on every request). An account can be deleted only when it has no history (no order it created, no status change, no stock movement): 409 `USER_HAS_HISTORY` otherwise, so recorded sales keep their seller.
  - **Safety rules**, checked on the server in one transaction under a Postgres advisory lock (as D-039): an admin cannot deactivate, demote, delete or reset the password of their own account (409 `SELF_CHANGE`; their own name and password go through "Mon compte"), and the last active admin cannot be deactivated, demoted or deleted (409 `LAST_ADMIN`). A duplicate email is 409 `EMAIL_TAKEN`; emails are trimmed and lower-cased.
  - **Last sign-in.** `lastLoginAt` is set at each successful sign-in and shown in the Utilisateurs list.
- Amended by D-042 (2026-11-24): a `SUPER_ADMIN` role sits above `ADMIN`; an admin now manages only sellers, and the `LAST_ADMIN` rule is replaced by the protection of the super admin's account (`SUPER_ADMIN_PROTECTED`).
- Consequences: new `User` columns `mustChangePassword` (default false, so the seeded admin is not affected) and `lastLoginAt`, and the `SELLER` enum value (migration `20261124090000_user_roles_seller`). The boutique sale screen now reads the public store settings for the receipt, since a seller cannot read `/admin/settings`. The first admin is still created by `db:seed` (D-013); every later account is created in the panel.

## D-041 — Sign-in by username; every account has a phone

- Date: 2026-11-24
- Status: Accepted (owner request). **Amends D-013** (sign-in was by email) and extends D-040 (staff accounts).
- Context: shop staff do not all have or use an email address; the owner wants a short login name and a phone number on every account.
- Decision:
  - **Account fields.** `username` (required, unique, the only sign-in identifier: trimmed, lower-cased, 3–32 characters among `a–z`, `0–9`, `.`, `_`, `-`); `fullName` (required); `phone` (required, unique, validated and normalized to the local form with `lib/phone.ts`, the checkout rule); `email` (optional, unique when given, trimmed and lower-cased, contact only); `role` unchanged (ADMIN / SELLER).
  - **Sign-in.** `POST /admin/auth/login` takes `{ username, password }`; the username is lower-cased before the lookup. Login by email is no longer accepted. The login field is not checked against the username pattern, so an email, an unknown name, a wrong password and a disabled account all get the same 401 "Invalid username or password"; the dummy-hash timing protection and the login rate limit are kept.
  - **Who edits what.** An admin edits every field of any account (`/admin/users`); a new username ends that user's sessions. Each user edits their own name, phone and email in "Mon compte" (`PATCH /admin/auth/me`); only an admin changes a username or a role. Duplicates are 409 `USERNAME_TAKEN`, `PHONE_TAKEN` or `EMAIL_TAKEN` (from the unique index that failed).
  - **Migration of existing accounts** (`20261124140000_user_username_phone`): the columns are added nullable; each account, oldest first, gets a username from the part of its email before `@`, lower-cased, any other character replaced by `-`, padded to 3 and cut to 32, with a numeric suffix when taken (`admin`, `admin2`…); the phone gets the unique placeholder `pending-<id>`; then both become NOT NULL and unique, and `email` becomes nullable.
  - **Placeholder phones.** The API reports `phoneMissing: true` (`/auth/me`, login, the users list and detail) while the phone starts with `pending-`. After sign-in the panel opens the account setup screen (the one used for the forced password change, D-040), which asks for the phone first; the rest of the panel opens once it is saved. The users list shows "À compléter" for such accounts; an admin may also enter the number.
  - **Seed.** `pnpm db:seed` requires `ADMIN_USERNAME` and `ADMIN_PHONE`, keeps `ADMIN_EMAIL` optional, and is idempotent by username.
- Consequences: existing admins sign in with the username derived from their email (for example `admin@orologio.local` → `admin`) and must enter their phone at their next sign-in; tell them their username before deploying. The phone requirement is enforced by the panel, not by the API (only the password change is enforced server-side, D-040). Actor names on orders, boutique sales, status history and stock movements still come from `fullName`; nothing reads a user's email.

## D-042 — Super admin: the boutique owner's account

- Date: 2026-11-24
- Status: Accepted (owner request). **Amends D-040** (who manages accounts; the `LAST_ADMIN` rule) and D-013 (the seed creates this account); keeps D-041 (username sign-in, account fields) and the `CUSTOMER` role reserved for D-015.
- Context: every admin could create, demote, deactivate or delete every other admin. The owner wants one account above the others that only they hold, so that the administrators they appoint cannot take the shop away from them or from each other.
- Decision:
  - **Roles.** `UserRole` is `SUPER_ADMIN | ADMIN | SELLER | CUSTOMER`, ranked SUPER_ADMIN > ADMIN > SELLER. The **super admin** is the boutique owner's account, normally the only one. It has every ADMIN permission (catalog, orders, boutique sales, inventory, delivery fees, settings, pages, FAQ, dashboard, users). `routes.ts` uses `ADMIN_ROLES = ['SUPER_ADMIN', 'ADMIN']` (`server/src/lib/roles.ts`): `requireRole(...ADMIN_ROLES)` for the admin-only areas and `/users`, `requireRole(...ADMIN_ROLES, 'SELLER')` for `/orders` and `/boutique-sales`. The panel treats both roles alike (`isAdminRole`, `client/src/features/admin/access.ts`).
  - **Who manages whom** (`users.permissions.ts`): the super admin creates, edits, deactivates and reactivates, resets the password of, and deletes (when it has no history) ADMIN and SELLER accounts, and moves an account between ADMIN and SELLER. An admin does the same for SELLER accounts only: creating an admin, promoting anyone to admin, or editing, deactivating, resetting or deleting another admin or the super admin is 403 `ROLE_NOT_ALLOWED`. Everyone may still edit their own account's fields there (and does so in "Mon compte" in the panel). A seller has no access to user management (unchanged). Admins still see every account in the list; the list and the detail carry `canManage` per account for the signed-in user, and the panel opens an account with `canManage: false` read-only.
  - **Nobody assigns SUPER_ADMIN through the API.** Create and update accept `role: ADMIN | SELLER` only; `SUPER_ADMIN` in a body is 400 `VALIDATION_ERROR`. The list filter accepts `SUPER_ADMIN`.
  - **Protection.** The super admin's account is never deactivated, demoted, deleted or reset through `/admin/users`, by anyone, itself included: 409 `SUPER_ADMIN_PROTECTED`. Its owner changes their own name, phone, email and password in "Mon compte" like every user. Since no API path can create, remove or demote a super admin, one active super admin always remains; this replaces D-040's `LAST_ADMIN` rule, and admin accounts may all be removed. `SELF_CHANGE` is kept: nobody deactivates, demotes, resets or deletes their own account.
  - **Order of the checks** for a change to an existing account: 403 `ROLE_NOT_ALLOWED` (the actor does not manage the target, or may not give the requested role), then 409 `SUPER_ADMIN_PROTECTED`, then 409 `SELF_CHANGE`. Create, update, reset and delete re-read the actor's role and active flag in the same transaction, under the users advisory lock (`pg_advisory_xact_lock(7040001)`), so a decision is never made on a role that was changed a moment earlier.
  - **Migration.** `20261124170000_user_role_super_admin` adds the enum value (before `ADMIN`). `20261124170100_promote_first_super_admin` is the data step, on its own because PostgreSQL cannot use a new enum value in the transaction that adds it: when no `SUPER_ADMIN` exists, the oldest active `ADMIN` (by `createdAt`, then `id`) becomes the super admin; otherwise, or with no active admin, it changes nothing.
  - **Seed.** `pnpm db:seed` creates the first account as `SUPER_ADMIN` (same `ADMIN_USERNAME` / `ADMIN_PHONE` / `ADMIN_PASSWORD` / `ADMIN_NAME` / optional `ADMIN_EMAIL` variables). It stays idempotent by username and never changes the role of an existing user.
  - **Panel.** Role badge "Super administrateur" / "مدير عام" on deep forest with a champagne rim and a crown, distinct from Administrateur (forest) and Vendeur (hairline); the role filter includes it. The user form offers ADMIN and SELLER to the super admin and only SELLER to an admin (the select is replaced by the role shown as a badge when there is one choice). The super admin's row never shows deactivate, demote, reset or delete. Localized messages for `ROLE_NOT_ALLOWED` and `SUPER_ADMIN_PROTECTED`. "Mon compte" and the sidebar account card show the role label.
- Amended 2026-11-24 (owner request), same day:
  - **Own username.** The super admin changes their own username in "Mon compte": `PATCH /admin/auth/username` `{ username, currentPassword }` (`requireAuth`; any other role is 403 `ROLE_NOT_ALLOWED`, checked before the rate limit; then `loginRateLimit`, the sign-in counter). Same username rules as everywhere (trimmed, lower-cased, 3–32 among `a–z 0–9 . _ -`, else 400); wrong password 401 `INVALID_CURRENT_PASSWORD`; duplicate 409 `USERNAME_TAKEN`. The role is re-read under the users advisory lock. A new username ends the super admin's other sessions and keeps the current one. Admins and sellers still cannot change their own username: `PATCH /admin/users/:id` on your own account with a new username is 409 `SELF_CHANGE`, for every role (the super admin uses the endpoint above, which asks for the password). Their username is changed by someone who manages their account.
  - **Locked role.** Any role change on a `SUPER_ADMIN` account is 409 `SUPER_ADMIN_PROTECTED`, whoever sends it (an admin included, before the `ROLE_NOT_ALLOWED` check), enforced in `users.service.ts`. Role values in API bodies stay `ADMIN | SELLER` (400 otherwise). Deactivating or deleting the super admin stays forbidden. The panel shows the super admin's role with the note "Rôle non modifiable" / "الدور غير قابل للتعديل" (list, account page, Mon compte) and never a role select.
  - **Recovery outside the web app** (`users.recovery.ts`, run by CLI scripts in `server/prisma/`, never over HTTP): `pnpm --filter server user:reset-super-admin-password -- <username>` sets a random 24-character temporary password (144 random bits), prints it once to the terminal and nowhere else, sets `mustChangePassword` and deletes the user's sessions; it refuses a user who is not `SUPER_ADMIN`. `pnpm --filter server user:transfer-super-admin -- <from> <to>` makes the active staff account `<to>` the `SUPER_ADMIN` and `<from>` an `ADMIN`, in one transaction under the users advisory lock, and deletes both users' sessions; it refuses an unknown or inactive target, a non-staff target, the same user twice, or a `<from>` that is not `SUPER_ADMIN`. These replace fixing the role "in the database" by hand (consequences below).
- Consequences: on deploy, the oldest active admin becomes the super admin; check that this is the owner's account before deploying, and move the role with `user:transfer-super-admin` if not (there is no API to move it). If the owner loses access to the super admin account, an operator with server access runs `user:reset-super-admin-password`. Admins who used to manage other admins can no longer do so. `countOtherActiveAdmins` and the `LAST_ADMIN` code are removed.

## D-043 — Several barcodes per variant

- Date: 2026-11-23
- Numbering: written as D-040 on the `feat/variant-barcodes` branch, which was developed in parallel with the staff-account decisions (D-040 to D-042); renumbered D-043 when both were merged into `main` on 2026-11-24. The comment in the applied migration `20261123095719_variant_barcodes` still says D-040 (applied migrations are never edited).
- Status: Accepted (owner request). Amends D-016 (the SKU is no longer the only scannable code) and the boutique scan of D-034.
- Context: the boutique scanner matched only the variant SKU. When new stock of the same variant arrives with another supplier barcode, it could not be scanned without changing the SKU (old boxes stop scanning) or creating a duplicate variant (stock is split). Scanning into the variant form also caused problems: Enter submitted the form, a second scan was glued onto the first, a QWERTY scanner on an AZERTY PC typed `&é"'(…` instead of digits, and scanners disagree about the leading 0 of UPC codes.
- Decision:
  - **SKU.** The SKU stays the variant's internal, readable, unique code. It is the only code shown on receipts, orders and order snapshots.
  - **Barcodes.** A variant has 0..n barcodes (supplier codes, `VariantBarcode`, stored normalized, globally unique). Each barcode belongs to exactly one variant and is deleted with it. No barcode may equal another variant's SKU, and no SKU may equal another variant's barcode (both directions are checked inside the write transaction; a concurrent duplicate insert is a 409, never a 500).
  - **Normalization** (`server/src/lib/barcode.ts`, authoritative; `client/src/lib/barcode.ts` mirrors it with the same test table): trim and drop whitespace and invisible/control characters; map the AZERTY top row `& é " ' ( - è _ ç à` to `1…0` only when the whole string is made of those characters and digits (so `-` and `_` in alphanumeric codes survive); map Arabic-Indic and Eastern Arabic-Indic digits to `0-9`; uppercase. All-digit codes: 12 digits (UPC-A) are padded to 13 (EAN-13); only 8, 13 or 14 digits are accepted, with a valid GS1 check digit (`INVALID_LENGTH`, `INVALID_CHECK_DIGIT`). Other codes: only `[A-Z0-9._-/+]`, 4–64 characters (`INVALID_CHARACTERS`, `INVALID_LENGTH`).
  - **Scanning.** Every admin scan (boutique sale, "Ajuster le stock") matches the SKU (case-insensitive) or a barcode after normalization. Boutique search rows carry `matchedBy: SKU | BARCODE | TEXT`; exact matches come first. When Enter is pressed on a code with no exact match, the screen offers to attach it to a variant, then continues (adds the line to the sale, or selects the variant to adjust).
  - **API.** `barcodes: string[]` (at most 20) is accepted when a product is created and when a variant is added; `POST`/`DELETE /admin/products/:id/variants/:variantId/barcodes[/:barcodeId]` manage the barcodes of an existing variant. Errors: 400 `INVALID_BARCODE` `{ reason }`, 409 `BARCODE_IN_USE` `{ sku, productNameFr, productNameAr }`; a SKU that equals another variant's barcode is refused like a duplicate SKU (409 `CONFLICT`, `details: { sku, productNameFr, productNameAr }` naming the owner).
  - **Privacy of codes.** Barcodes appear only in admin product payloads and admin searches. They never appear in order snapshots, receipts, the storefront API or WhatsApp links.
  - **Existing data.** The migration copies (never moves) every existing SKU made only of digits, 8/12/13/14 long, with a valid GS1 check digit, into `variant_barcodes`, normalized the same way (12 digits padded to 13). SKUs are not changed.
  - **Form safety.** In the variant form, Enter in the SKU field moves to the next field; the "Codes-barres" field turns each scan into a chip; a price of 8 or more digits without a separator is refused as "Ceci ressemble à un code-barres".
- Consequences: one more table and two endpoints; a variant can be found by any of its supplier codes without touching its SKU. A barcode attached to the wrong variant is fixed by deleting it and attaching it again. Inactive variants are never returned by the boutique search, so their barcodes do not scan there.

## D-044 — Numbered, windowed pagination

- Date: 2026-11-25
- Status: Accepted (owner request). Replaces the Previous · "Page X sur Y" · Next bar on the shop and the admin lists.
- Context: with many pages (orders, stock movements, a large catalog) the only way to reach a far page was clicking Next repeatedly.
- Decision:
  - **One component**, `client/src/features/catalog/Pagination.tsx`, used by the shop and the admin lists (Commandes, Produits, Stock, Utilisateurs). `<Pagination meta={meta} />` is unchanged, and the admin lists look and behave exactly like the shop (a "go to page" field was tried and removed the same day at the owner's request). Links still only set `?page=N` on the current search params, so filters and sort stay in the URL and the route loader refetches. No server change.
  - **Window** (`getPageItems(current, total, siblings)` in `features/catalog/pagination.ts`, unit-tested): first and last pages always shown, `siblings` pages on each side of the current one, an ellipsis never hides a single page (that number is shown instead), and the bar keeps `2 × siblings + 5` items once there are more pages than that, so its width does not change while paging. `siblings` is 1 from `sm` up and 0 on phones, where Précédent / Suivant become chevron-only so the bar fits one row at 360 px.
  - **Look and access.** Bordered 44 px cells as before; the current page is a forest cell with white text, not a link, with `aria-current="page"`. Number links are labelled "Page N" / "الصفحة N"; the ellipsis is `aria-hidden` and not focusable; Précédent / Suivant keep `rel="prev"` / `"next"` and become non-focusable `aria-disabled` cells on the first and last page. Chevrons flip in Arabic and the order of the numbers follows the document direction. A muted "Affichage de 21–40 sur 312" summary sits under the bar (beside it from `lg`), numbers formatted like prices (`formatNumber`).
  - **Scroll.** Page links pass `preventScrollReset`; once the new page has loaded the window scrolls to the top of the list (the pagination's parent), below the sticky header, smoothly unless reduced motion is preferred. Back / forward keep ScrollRestoration's behavior.
- Consequences: the `catalog.page` string ("Page {page} sur {total}") is removed.

## D-045 — Admin dashboard as a daily work screen

- Date: 2026-11-25
- Status: Accepted (owner request: "enhance the admin dashboard with what its users need most, in the easiest way"). Extends PROJECT §5.2 and the dashboard of Phase 6 / D-034. No schema change; `GET /admin/dashboard` only gains fields.
- Context: the dashboard showed counts per status, revenue cards and two lists. It did not say what to do next, how sales were moving, which products and wilayas sell, or how many COD website orders actually end delivered, and the order count waiting for confirmation was visible only on the dashboard (which sellers cannot open).
- Decision:
  - **Quick actions** at the top: Nouvelle vente boutique (primary), Confirmer les commandes (`orders?status=PENDING`), Ajouter un produit, Ajuster le stock (`inventory?adjust=1`).
  - **"À traiter" work queue**, in the order the work is done, each card linking to the filtered list: À confirmer (PENDING; waiting time of the oldest; warnings for orders pending more than 48 h and for pending orders that the current stock cannot fill, since orders reserve no stock, D-018), À préparer (CONFIRMED), À expédier (PROCESSING), En livraison (SHIPPED, with the COD total still to collect), En rupture (active variants of published products at 0). A card at 0 says "Rien en attente". A line below keeps the all-time delivered and cancelled counts (PROJECT §5.2 "order counts by status").
  - **Sales**: the channel filter (unchanged, in the URL) now drives four cards (today, 30 days with the change against the previous 30 days, average basket over 30 days with its change, all time) and a 30-day column chart of delivered revenue per Algiers day, stacked by channel (website forest at the base, boutique champagne: color follows the channel). Hovering a column shows that day in the readout above the plot; "Voir les chiffres par jour" opens the same figures as a table (keyboard and screen readers). No chart library.
  - **Website delivery rate (30 days)**: website orders created in the last 30 days, delivered ÷ (delivered + cancelled), with received / delivered / cancelled / open counts. Open orders are not counted until settled.
  - **Best sellers (30 days)**: top 5 products by units in orders delivered in the last 30 days (line totals, before the boutique sale discount), linking to the product. **Most active wilayas (30 days)**: top 5 wilayas by non-cancelled website orders created in the last 30 days, with their total and a relative bar.
  - Low-stock rows link to the product's stock with the adjust panel open; a variant at 0 reads "Épuisé".
  - **Freshness**: "Mis à jour à HH:MM", an Actualiser button, and an automatic reload every minute while the tab is visible (and when it becomes visible again).
  - **Pending badge**: the "Commandes" nav item shows the number of PENDING orders for every role (from `GET /admin/orders?status=PENDING&pageSize=1`, loaded with the admin layout; a failure only hides the badge); a dot on the collapsed rail icon and on the phone menu button.
- Definitions live in `server/src/modules/dashboard/dashboard.service.ts`. Revenue rules (D-034) are unchanged; `averageOrder` = revenue ÷ delivered orders.
- Consequences: the dashboard request runs about ten more queries (grouped, bounded); the admin layout makes one more small request per navigation.

## D-046 — Search metadata, robots.txt and sitemap

- Date: 2026-11-25
- Status: Accepted (TASKS Phase 7 "Add SEO metadata, sitemap, and robots.txt"). No schema change.
- Context: the storefront is a client-rendered SPA with two languages under `/fr` and `/ar` (D-022). It set only the title and description; there was no canonical URL, language pairing, robots file or sitemap, and private screens could be indexed.
- Decision:
  - **Per-page metadata** (`usePageMeta`, rules in `client/src/lib/seo.ts`): title, description, canonical URL, `hreflang` alternates (`fr`, `ar`, `x-default` = French), `robots`, and Open Graph (`og:title`, `og:description`, `og:url`, `og:type`, `og:image`, `og:locale` `fr_DZ` / `ar_DZ`). Product pages use `og:type=product` and the first product image; other pages the share card.
  - **Canonical URL** = the path plus only `page` (when > 1) and a single `gender`. Listings with any other parameter (search, brand, price, stock, sort, attribute filters) are `noindex, follow` with the canonical pointing to the plain listing. Admin, cart, checkout and order confirmation are always `noindex`.
  - **Product structured data**: schema.org `Product` with brand, images and an `Offer` in DZD (an `AggregateOffer` with low/high price when active variants differ), availability from stock. The FAQ page keeps its `FAQPage` data (D-037).
  - **`/robots.txt` and `/sitemap.xml`** are served by the API at the site root (outside `/api/v1`, module `seo`), built from `CLIENT_ORIGIN` and the database: home, shop, active categories, published products and published pages, each in both languages with `xhtml:link` alternates and `lastmod`. robots.txt disallows `/api/` and the private screens of both locales. Cached for an hour. In development Vite proxies both paths; in production the web server must forward them to the API.
- Consequences: crawlers that do not run JavaScript (most link-preview bots) still see only the static tags in `index.html`; per-product previews on social networks would need server-side rendering or prerendering, which is not part of this decision. `CLIENT_ORIGIN` must be the public origin in production, since the sitemap and robots.txt use it.

## D-047 — Image delivery and page code loading

- Date: 2026-11-25
- Status: Accepted (TASKS Phase 7 "Optimize images and performance"). Extends D-012 (Cloudinary storage is unchanged). No schema or API change.
- Context: product, category and brand photos were shown as the original uploads (for example a full-size PNG for a 300 px card), and the whole client, admin panel included, was one 1.07 MB script (315 KB gzipped) downloaded by every visitor.
- Decision:
  - **Cloudinary delivery** (`client/src/lib/image.ts`): uploaded images are requested with `f_auto,q_auto,c_limit,w_<width>` inserted after `/upload/` (AVIF or WebP as the browser accepts, automatic quality, never enlarged). Storefront images get a `srcset` and `sizes` matching their layout (product card up to 960 px, gallery up to 1600 px for the magnifier, collection ring up to 640 px); thumbnails a single small width (cart 240, brand logos 320, admin lists 160, admin previews 320–640); the product `og:image` 1200 px. URLs that are not Cloudinary uploads (site images, local previews) are used as they are. Stored URLs stay the originals.
  - **Page code on demand**: every route page (storefront and admin) and the admin layout are loaded with React Router's `lazy`, in parallel with the route's loader. The site layout and the error page stay in the main bundle.
- Consequences: each new width of an image costs one Cloudinary transformation the first time it is requested (then cached), which counts towards the Cloudinary plan. Visiting a page for the first time fetches its small chunk alongside its data. Framer Motion is still in the main bundle (used by the site layout); loading it on demand would touch about twelve files and is not done.

## D-048 — Production hosting, releases and backups

- Date: 2026-11-25
- Status: Accepted (owner's choice of a single Linux VPS, 2026-11-25). Resolves "Hosting provider and production topology" (ARCHITECTURE §11).
- Decision:
  - **One Ubuntu 24.04 LTS server** with Nginx (TLS by Let's Encrypt, HTTP and `www` redirected to `https://<domain>`), the API as one Node process under systemd (`orologio` user, hardened unit), and PostgreSQL 16 on the same server. Firewall open on 22, 80 and 443 only. Any VPS provider.
  - **One origin.** Nginx serves the client build and forwards `/api/*`, `/robots.txt` and `/sitemap.xml` to the API, overwriting `X-Forwarded-For` (one trusted hop, `trust proxy` = 1). The API listens on `127.0.0.1` through a new optional `HOST` setting; when unset it keeps listening on every interface, as before. One API process, since rate limits are kept in memory.
  - **Security headers** from Nginx on every response: HSTS, `nosniff`, referrer policy, permissions policy, COOP, and a Content-Security-Policy limited to the site, Google Fonts, Cloudinary images and admin `blob:` previews, with no inline scripts and no eval. zod runs `jitless` in the client so the checkout does not probe for eval.
  - **Caching**: hashed `/assets/` for a year, site images for a week, `index.html` never.
  - **Releases** (`deploy/scripts/release.sh <ref>`): a fresh folder per release from a mirror of the repository, the shared settings file linked in as `server/.env`, install and build, a `pre-release` database backup, `prisma migrate deploy`, then an atomic switch of the `current` link and a restart. If the API is not ready within 30 s, the script switches back to the previous release and deletes the failed one. Five releases are kept.
  - **Rollback** (`rollback.sh`): code only, to the previous or a named release. Migrations are never undone automatically. When the previous code cannot run on the migrated database, the pre-release backup is restored into a new database and `DATABASE_URL` is switched to it.
  - **Backups** (`backup-db.sh`): nightly `pg_dump` (custom format) with a SHA-256 checksum and a readability check, 30 days on the server, copied off the server with rclone. Also before every release and by hand. `restore-db.sh` restores only into an empty database that is not the live one, in one transaction, then compares row counts with the live database. A restore test runs monthly. The scripts pass the database password through the environment, never on a command line.
- Consequences: the full procedure is in `docs/DEPLOYMENT.md`. Each release builds on the server (2 GB RAM minimum). Orders made between a pre-release backup and a database rollback must be re-entered by hand. Moving to several API processes or servers would first need a shared rate-limit store and a new decision.

## D-049 — Bon de commande PDF after a website order

- Date: 2026-11-29
- Status: Accepted (owner request). Adds to the storefront confirmation page of the website channel (D-034); changes no existing decision. No schema, API or server change.
- Context: customers want a document of their order to keep or show: the reference, the lines and the cash-on-delivery total. The confirmation page only shows the order on screen, and there is no public order lookup endpoint (ARCHITECTURE §7).
- Decision:
  - **What and when.** On `/:locale/order/:orderNumber`, a "Bon de commande" / "وصل الطلب" PDF (A4 portrait, in the page's language, Arabic right to left) downloads by itself the first time the page shows that order. A "Télécharger le bon de commande" / "تحميل وصل الطلب" button downloads it again at any time; it is the fallback for browsers that block automatic downloads (mobile Safari above all). The file is named `bon-de-commande-<orderNumber>.pdf` in both languages.
  - **Once per order.** The order number of the last automatic download is kept in `sessionStorage` next to the saved order (`orologio:last-order-document`). A reload, coming back to the page or switching language does not download it again. Without storage there is no automatic download, only the button.
  - **Data.** Built entirely in the browser from the order saved at checkout (`storeLastOrder`: the server's response to `POST /orders`) and the public store settings already loaded by the site layout. Totals, prices and fees are the server's, formatted with `formatPrice`; nothing is recalculated. No lookup endpoint is added. When the order is not saved in this browser (the "not found" branch), there is no download and no button.
  - **Content.** Logo, store name, address and phone (settings); title, order number, date and time; customer name, phone, wilaya (localized), commune, address and delivery type; lines with product name, variant, SKU, unit price, quantity and line total; subtotal, delivery fee and total in DZD; payment "cash on delivery", status "pending confirmation", and the next step (the store calls to confirm). Footer: the WhatsApp number (or the phone) as a way to ask about the order, never as a way to order (D-034). Never a barcode (D-043): order snapshots carry only the SKU.
  - **How it is drawn.** No library. `client/src/features/checkout/order-pdf.ts` draws the document on A4 canvases (200 dpi) with the Canvas 2D API, in the site's web fonts (Cormorant Garamond, Inter, IBM Plex Sans Arabic) and the DESIGN.md colours. The browser's own text engine shapes Arabic and applies the bidi algorithm. Latin runs inside Arabic (phone numbers) are wrapped in LRI/PDI by the data builder, and the renderer also draws them as separate left-to-right runs, so they never depend on a browser's canvas honouring isolates. Each page becomes a JPEG, and `pdf.ts`, a small PDF 1.4 writer, puts one full-page image on each PDF page. Long orders continue on further pages with the table header repeated.
  - **Loading.** The drawing code is imported with a dynamic `import()` only when a document is made (about 9 KB, 4 KB gzipped). The main bundle gains only the FR/AR strings, which live in the dictionaries like every other string (D-047).
  - **Failure.** If the document cannot be made, a quiet line under the button says so and the button stays. The rest of the confirmation page is never affected.
- Alternatives considered: jsPDF with an embedded Arabic font (about 350 KB of library plus a 150–300 KB font, with its own Arabic shaping and bidi, and every line laid out by hand); html2canvas with jsPDF (two dependencies, and html2canvas is no longer maintained); an SVG `foreignObject` snapshot (html-to-image), which has to download the web fonts again with `fetch`, which the production CSP (`connect-src 'self'`) blocks.
- Consequences: the PDF is an image, so its text cannot be selected or searched, and a one-page bon weighs about 200 KB. If the web fonts fail to load, the document is drawn in the system face. Changing the bon's content means changing `order-document.ts` (data, unit-tested) and `order-pdf.ts` (drawing).

## D-050 — Toast notifications, required-field markers and the browser-tab icon

- Date: 2026-11-30
- Status: Accepted (owner request). Implements the "toasts" and "checkout fields" items of DESIGN §5 and uses the approved mark of DESIGN §2. Client only; no schema, API or server change. No new dependency.
- Context: adding a watch to the cart only changed a small status line under the button, easy to miss on a phone. Mandatory fields were marked with a red asterisk on some admin forms only. The site had no favicon, so tabs showed the browser's default icon.
- Decision:
  - **Toasts.** `components/ui/toast-store.ts` keeps the queue and timers outside React (unit-tested); `Toast.tsx` (`ToastProvider`, viewport) and `toast-context.ts` (`useToast`) expose `show({ title, description?, action? })`. The provider is mounted once in `LocaleBoundary`, above every storefront and admin page, because a toast needs the router (its link) and the translations; a toast therefore survives navigation. Each toast stays 4 s (`TOAST_DURATION_MS`), pauses while the pointer is over the stack or focus is inside it and then finishes the time it had left, has a close button, and stacks with the newest last (3 at most; the oldest is dropped). Forest surface, ivory text, champagne check and start border, link with the champagne underline. Bottom of the screen inside the 16 px gutter on phones, bottom end corner (right in French, left in Arabic) from `sm`. Framer Motion fade and 16 px rise; under reduced motion `MotionConfig` keeps only the fade. The always-present `role="status"` `aria-live="polite"` region announces each toast; nothing takes focus.
  - **Add to cart.** `ProductActions` (the only place an item is added) shows "Ajouté au panier", "<product name> — quantité : n" and a "Voir le panier" link. The inline status line under the button is removed so the message is announced once.
  - **Required fields.** A mandatory field is one the server's zod schema refuses empty. Its label shows the red asterisk (`Label required`, or `RequiredMark` in a fieldset legend) and its control carries `required` (`aria-required` on the stock screen's variant combobox). Each form with a mandatory field shows one `RequiredLegend`, "* Champ obligatoire" / "* حقل إلزامي", above its first field. The product page's earlier "Champs obligatoires" legend now uses it.
  - **Tab icon.** The "Ŏ" mark (`brand/orologio-mark-forest.png`, 164×175) is used unchanged, centred on square canvases with ImageMagick (a system tool, not a project dependency): `favicon.ico` (16/32/48, transparent), `favicon-32.png` (transparent) and `apple-touch-icon.png` (180×180 on ivory `#F5F1EA`, because iOS fills transparency with black). No crop, recolour or effect. Declared in `index.html`, so every locale and the admin show it.
- Consequences: other screens can call `useToast()` when they need a passing notice; admin save messages keep their own inline notices (`useFadingSuccess`). If the mark changes, the three icon files must be generated again from it. A toast's link keeps the language it was created in if the visitor switches language within its 4 s.

## D-051 — Commune list per wilaya, and an address for home delivery only

- Date: 2026-11-30
- Status: Accepted (owner request). Changes the D-034 rule that every website order stores an address (constraint `orders_website_delivery_check`); builds on D-019 and D-033. Migration `20261130083944_checkout_commune_code_conditional_address`.
- Context: the checkout asked for the commune as free text, so orders arrived with misspelt or wrong communes, and it asked a detailed address even for stop-desk orders, which the customer collects at the carrier's point.
- Decision:
  - **Reference data.** The 1,541 communes of the 69 wilayas (code, wilaya code, French and Arabic names) live in `server/src/lib/communes-data.ts`, generated from geoalgeria 2.4.0 (`data/csv/communes.csv`, MIT for the names and codes compilation) and read through `lib/communes.ts` (`communesOf`, `findCommune`). Codes are the ONS administrative commune codes, not postal codes; communes moved to wilayas 59–69 keep the code of their former wilaya (717 El Kantara is in wilaya 61). Checked on 2026-11-30 against Law 26-06 (JORADP n° 25 of 5 April 2026): for the 21 wilayas it lists (the 11 new ones and the 10 they were taken from), every commune name and every count matches; the national total, 1,541, is the law's. The other 48 wilayas match an independent ONS-based list (othmanus/algeria-cities) in count per wilaya; Tabelbala is in Béni Abbès, as since 2019. French names are kept as the source spells them (some are unaccented or hyphenated, e.g. "Beni-Abbes").
  - **Where it lives.** On the server, like `lib/wilayas.ts`, because the server has to validate the commune anyway: one source for the list and the check. Served by `GET /api/v1/delivery-rates/:wilayaCode/communes` (`{ communes: [{ code, nameFr, nameAr }] }`, `Cache-Control: public, max-age=86400`; 400 for an unknown wilaya). The client asks for one wilaya when it is chosen and keeps the answer for the visit; no commune name is in any client chunk. A static JSON file in the client was not chosen: it would duplicate the server list.
  - **Checkout.** The commune is a native `<select>`, disabled with "Choisissez d'abord une wilaya" until a wilaya is chosen, then listing that wilaya's communes sorted by name in the page's language; a new wilaya empties the choice. Loading and error states (with "Réessayer") sit under the field in a polite live region. A searchable combobox was not built: a native select is accessible, works in RTL and on phones with their own picker, and wilayas have at most 67 communes.
  - **Order input and snapshot.** `POST /orders` takes `customer.communeCode` instead of `customer.commune`. The schema refuses a code that is not in the chosen wilaya (400, `customer.communeCode`); the client refuses it too. The order keeps `commune` = the French name (as `wilayaName`) and a new nullable `communeCode`; orders placed before stay as they were. The confirmation page and the bon de commande show the commune in the page's language from the names saved at checkout, falling back to the snapshot.
  - **Address.** Asked and required (5–500 characters) only when the effective delivery type is HOME, which is also the case when the wilaya has no stop desk. For STOP_DESK the field is not shown or sent, and the server stores `address = null` even if one is sent. The database constraint now requires `address` for website orders with `deliveryType = HOME` only. The field opens and closes with a height and fade (220 ms, none under reduced motion), keeps its text if the customer switches back, and never takes focus. Where an address is shown (confirmation, admin order, bon de commande) a stop-desk order reads "Retrait au point relais (stop desk)" / "الاستلام من نقطة التسليم".
- Amended 2026-11-30 (owner request): the detailed address is **optional**, also for home delivery. It is still shown only for HOME (labelled "Adresse détaillée (facultatif)" / "العنوان التفصيلي (اختياري)", no asterisk), a blank one is stored as null, and stop desk still stores none. Migration `20261130120000_optional_home_address` drops the address from `orders_website_delivery_check`. A home order without an address shows no address line (confirmation, admin order, bon de commande). The checkout page no longer shows the "* Champ obligatoire" legend (D-050); its mandatory fields keep their asterisks.
- Consequences: changing the commune list means regenerating `communes-data.ts` from a checked source and recording the check; the API keeps accepting only codes it lists. Any client of `POST /orders` must send `communeCode` (the only client is the storefront). No admin form edits a commune today; one that does should use the same endpoint. If carriers later need commune-level fees, `communeCode` is the key to use (D-019 still sets fees per wilaya).

## D-052 — The pages seed creates published pages

- Date: 2026-11-30
- Status: Accepted (owner request). Amends D-037 ("creates pages unpublished") and its D-021 refinement that drafted pages stay unpublished until reviewed. No schema, API or admin change.
- Context: on a new database every information page created by `pnpm --filter server db:seed:pages` had to be published one by one in the admin before the storefront showed it (footer links, "À propos" in the header, the page itself).
- Decision:
  - `seedPages()` (`server/src/modules/pages/pages.seed.ts`) creates each **missing** page (by key) with `isPublished: true`.
  - Unchanged: the seed never updates an existing page (content, titles or publish status), so a page the owner unpublished or edited stays as it is on a rerun. FAQ questions are still created published unless they contain a `[À compléter : …]` / `[يُستكمل: …]` marker.
  - Unchanged: the Prisma default `Page.isPublished @default(false)` and the admin's page save; only the seed differs.
- Consequences: on a database without these pages, the seeded ABOUT, RETURNS, PRIVACY and TERMS pages are visible to visitors at once, **including their `[À compléter : …]` markers** (the seed does not go through the admin's marker confirmation), and the header "À propos" link and the footer links appear. The owner should replace the markers (TASKS Phase 7) before the site is public, or unpublish a page in the admin; a rerun will not publish it again. Databases where the pages already exist (including the local one) are not affected.
