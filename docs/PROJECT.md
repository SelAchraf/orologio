# OROLOGIO — Product Requirements

## 1. Product summary

OROLOGIO is a premium watch-store e-commerce website serving customers exclusively in Algeria. It combines an editorial luxury-brand experience with practical shopping and order-management functionality.

## 2. Business constraints

- Market: Algeria only.
- Currency: Algerian dinar (DZD).
- Languages: Arabic and French.
- Arabic interface: right-to-left (RTL).
- French interface: left-to-right (LTR).
- Sales channels (D-034): the website (online checkout, Cash on Delivery) and the boutique (in-person sales at the physical shop, recorded by staff in the admin). Customers who find the store on social media are sent to the website to order.
- Website checkout payment: Cash on Delivery (COD). Boutique sales record cash or card as paid at the counter; nothing is processed by the site.
- WhatsApp is a contact channel only, not an ordering channel.
- Online payment gateways and card processing are out of scope.

## 3. Goals

- Present the watch collection with premium photography and clear product information.
- Make product discovery and ordering straightforward on mobile and desktop.
- Offer a simple website checkout, and let shop staff record counter sales against the same stock.
- Give administrators reliable tools for catalog, inventory, and order operations.
- Build trust through transparent pricing, delivery information, policies, and contact details.

## 4. Customer-facing scope

### 4.1 Home

- Brand-led hero section with a clear path to shop.
- Featured collections, new arrivals, and selected products.
- Editorial brand/story section.
- Trust information such as COD and delivery details, once operational details are confirmed.
- Testimonials only when genuine and approved.
- Footer with contact, social links, policies, and language selection.

### 4.2 Catalog

- Browse all published products.
- Category navigation.
- Search.
- Filtering and sorting based on available catalog data.
- Availability indication.
- Responsive product grid.

### 4.3 Product detail

- Product name, price in DZD, description, specifications, and images.
- Variants only when a product actually has variants.
- Stock/availability indication.
- Quantity selection.
- Add to cart.
- Related products where relevant.

### 4.4 Cart

- Add, remove, and update quantities.
- Display item subtotals and order subtotal.
- Preserve cart state appropriately across visits.
- Revalidate current prices and availability at checkout.

### 4.5 Website checkout

Collect the minimum information needed to fulfill an order:

- Customer full name.
- Algerian phone number.
- Wilaya.
- Municipality/commune, chosen from the list of the selected wilaya's communes (D-051).
- Detailed delivery address: optional, asked for home delivery only; stop-desk orders have none (D-051).
- Optional order note.

Show a final summary with products, quantities, subtotal, delivery fee, and total. The only payment method is COD. The server must calculate the authoritative total and create the order. Show a confirmation page with an order reference after successful creation. The confirmation page downloads a "Bon de commande" PDF of the order once (order details, cash on delivery, pending confirmation, the store's contact number) and offers a "Télécharger le bon de commande" button to download it again. The PDF is made in the browser from the order saved at checkout, with no order lookup endpoint (D-049).

### 4.6 Sales channels (D-034)

OROLOGIO has exactly two sales channels:

1. **Website** — the online checkout above (cash on delivery). Visitors arriving from social media (Instagram, TikTok, Facebook, WhatsApp…) order here.
2. **Boutique** — an in-person sale at the physical shop, recorded by staff on the admin "Vente boutique" screen (§5.4).

WhatsApp ordering is removed (D-034 supersedes D-020 and D-024). The store WhatsApp number stays a contact channel: footer, a home-page contact link, and the boutique receipt. Nothing on the site says or implies that an order can be placed by WhatsApp.

### 4.7 Informational pages

- About.
- FAQ.
- Shipping/delivery policy.
- Returns and exchanges policy.
- Privacy policy.
- Terms and conditions.

No separate Contact page (owner decision, 2026-11-23): contact details are shown in the footer and the FAQ contact block.

Policy wording and actual delivery promises must be supplied or approved by the store owner; do not invent legal terms or delivery guarantees.

## 5. Administration scope

### 5.1 Admin access

- Protected admin sign-in.
- Server-side role authorization.
- No public admin registration. The super administrator is created from the command line (D-013, D-042); every other account is created in the panel: administrators by the super administrator, sellers by the super administrator or an administrator (D-040, D-042).
- Staff sign in with a **username** and password (D-041). Every account has a username, a full name, a phone number (Algerian, required) and a role; the email address is optional and used only to contact the person. Each user can change their own name, phone and email in "Mon compte"; only an administrator changes a username or a role.
- Three staff roles (D-040, D-042):
  - **Super administrateur** — the boutique owner's account, normally the only one. Everything an administrator does, and the only role that creates and manages administrator accounts. Created by the setup command; its role cannot be changed by anyone, and it cannot be deactivated or deleted. Its owner changes their username (confirmed with their password) and password in "Mon compte". If the owner loses access, or the role must move to another account, an operator with server access uses the two recovery commands (D-042).
  - **Administrateur** — full access: catalog, stock, orders, boutique sales, delivery fees, store settings, pages, dashboard, and seller accounts. Sees every account, but cannot create or change another administrator or the super administrator.
  - **Vendeur** — records boutique sales and handles website orders (list, details, status, internal note). No access to the catalog, stock, delivery fees, settings, pages, FAQ, dashboard or users. "Vente boutique" is their first screen.
- User accounts ("Utilisateurs", super administrator and administrators; an administrator manages sellers only): create an account with a temporary password (12 characters at least) that the person must replace at first sign-in; edit name, email and role; deactivate (ends the person's sessions at once; their history is kept); reset a password; delete only an account with no recorded activity. The list shows role, status, whether a password change is pending, and the last sign-in.
- Safety: nobody can deactivate, demote, reset or delete their own account, and the super administrator's account cannot be deactivated, demoted or deleted by anyone, so there is always one active super administrator (D-042).
- "Mon compte": every user changes their own name and password (current password required; other sessions are signed out).

### 5.2 Overview

- Order counts by status.
- Completed-order revenue, clearly defined.
- Recent orders.
- Product/stock indicators.
- Sales summaries only when supported by recorded data.
- Daily work screen (D-045): quick actions, an "À traiter" queue (to confirm, prepare, ship, collect; sold-out variants), a 30-day sales chart per channel with the change against the previous 30 days and the average basket, the website delivery rate, best sellers and most active wilayas; a pending-orders badge on the Commandes menu for every role.

### 5.3 Catalog management

- Create, edit, archive/unpublish, and manage products.
- Manage categories.
- Manage product images.
- Search products by name, SKU or barcode.
- Manage variants if required. Each variant has one internal SKU (shown on receipts and orders) and any number of supplier barcodes (D-043): the variant form has a "Codes-barres" field where each scan becomes a chip; Enter in the SKU field moves to the next field instead of saving; a price that looks like a barcode (8+ digits, no separator) is refused.
- Set prices in DZD.
- Manage stock.

### 5.4 Order management and tracking

- List and search orders; filter by channel (Site web / Boutique), status, and date.
- View order details: customer and delivery information for website orders; payment method, discount and the seller for boutique sales.
- Every order records its channel: `WEBSITE` or `BOUTIQUE`.
- Update order status using documented transitions (§6).
- Record cancellation and relevant operational notes.
- Preserve order item and price snapshots.

### 5.4.1 Boutique sale ("Vente boutique", D-034)

- Find a variant by scanning its SKU or one of its barcodes (then Enter adds it; codes are normalized, so AZERTY input, Arabic digits and UPC/EAN forms all match, D-043), or by product name or brand; see its image, name, version, price and available stock. A scanned code that matches nothing can be attached to a variant on the spot, and the line is then added. The same scan works in "Ajuster le stock".
- Add lines with a quantity that cannot exceed the available stock; change or remove lines.
- Prices come from the database only. An optional discount in DZD applies to the whole sale (never below 0, never above the subtotal).
- Payment method: cash or card. Customer name and phone are optional (the phone is validated when given). Optional internal note.
- One "Valider la vente" button. The sale is recorded already delivered and the stock is decremented at once, in the same stock as the website.
- After the sale: a confirmation with the number, lines, discount, total and payment method, "Nouvelle vente", and "Imprimer le reçu" (store name, address and phone from settings; French or Arabic).

### 5.5 Store settings

- Store contact information.
- WhatsApp number (contact only).
- Delivery fees by wilaya or configured delivery area.
- Homepage content and promotions where included in scope.

## 6. Order lifecycle

Website orders:

- `PENDING`: website order received, awaiting review.
- `CONFIRMED`: staff confirmed the order (stock is decremented, D-018).
- `PROCESSING`: order is being prepared.
- `SHIPPED`: handed to the delivery provider.
- `DELIVERED`: customer received the order.
- `CANCELLED`: order cancelled.

Boutique sales are created `DELIVERED` (paid and handed over at the counter). Their only allowed change is a cancellation (refund or return), which needs a reason and puts the stock back.

The allowed transitions and stock effects are defined in `ARCHITECTURE.md`. COD collection is operationally recorded; the site does not process payment.

## 7. Out of scope unless explicitly approved

- Online payment gateways.
- International sales or multi-currency checkout.
- Customer loyalty points.
- Subscription billing.
- Automated courier integrations.
- Automated WhatsApp API messaging.
- Native mobile applications.

## 8. Quality requirements

- Responsive, accessible, and usable on mobile.
- Arabic RTL and French LTR.
- Search-engine-friendly public pages.
- Secure admin and order APIs.
- Server-authoritative prices, delivery fees, totals, and stock checks.
- Useful loading, empty, validation, success, and error states.
- No fake reviews, fake stock claims, or fabricated product specifications.

## 9. Open business inputs

Confirm with the store owner before production:

- Official WhatsApp number.
- Product categories and product data.
- Delivery fee table and delivery coverage by wilaya/commune.
- Delivery provider and expected delivery wording.
- Return/exchange policy.
- Store address and contact details, if public.
- Whether customer accounts are required; guest checkout is the recommended initial default.
- Whether product variants are needed for the actual inventory.
