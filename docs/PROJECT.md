# OROLOGIO — Product Requirements

## 1. Product summary

OROLOGIO is a premium watch-store e-commerce website serving customers exclusively in Algeria. It combines an editorial luxury-brand experience with practical shopping and order-management functionality.

## 2. Business constraints

- Market: Algeria only.
- Currency: Algerian dinar (DZD).
- Languages: Arabic and French.
- Arabic interface: right-to-left (RTL).
- French interface: left-to-right (LTR).
- Website checkout payment: Cash on Delivery (COD).
- Alternative ordering: WhatsApp.
- Online payment gateways and card processing are out of scope.

## 3. Goals

- Present the watch collection with premium photography and clear product information.
- Make product discovery and ordering straightforward on mobile and desktop.
- Offer both website checkout and WhatsApp ordering.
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
- WhatsApp order action with a prefilled message.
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
- Municipality/commune.
- Detailed delivery address.
- Optional order note.

Show a final summary with products, quantities, subtotal, delivery fee, and total. The only payment method is COD. The server must calculate the authoritative total and create the order. Show a confirmation page with an order reference after successful creation.

### 4.6 WhatsApp ordering

- Product-level WhatsApp action.
- Cart-level WhatsApp action if approved in implementation scope.
- Prefill a message containing relevant product/order details and a link where available.
- Use a configurable store WhatsApp number.
- Clearly tell the customer that they must send the message in WhatsApp.
- Do not imply that a WhatsApp message automatically creates a confirmed database order. If staff later records the order in the admin system, record its source as WhatsApp.

### 4.7 Informational pages

- About.
- Contact.
- FAQ.
- Shipping/delivery policy.
- Returns and exchanges policy.
- Privacy policy.
- Terms and conditions.

Policy wording and actual delivery promises must be supplied or approved by the store owner; do not invent legal terms or delivery guarantees.

## 5. Administration scope

### 5.1 Admin access

- Protected admin sign-in.
- Server-side role authorization.
- No public admin registration.

### 5.2 Overview

- Order counts by status.
- Completed-order revenue, clearly defined.
- Recent orders.
- Product/stock indicators.
- Sales summaries only when supported by recorded data.

### 5.3 Catalog management

- Create, edit, archive/unpublish, and manage products.
- Manage categories.
- Manage product images.
- Manage variants if required.
- Set prices in DZD.
- Manage stock.

### 5.4 Order management

- List and search orders.
- View order details and customer delivery information.
- Track order source: website or WhatsApp.
- Update order status using documented transitions.
- Record cancellation and relevant operational notes.
- Preserve order item and price snapshots.

### 5.5 Store settings

- Store contact information.
- WhatsApp number.
- Delivery fees by wilaya or configured delivery area.
- Homepage content and promotions where included in scope.

## 6. Initial order lifecycle

Suggested statuses:

- `PENDING`: website order received, awaiting review.
- `CONFIRMED`: staff confirmed the order.
- `PROCESSING`: order is being prepared.
- `SHIPPED`: handed to the delivery provider.
- `DELIVERED`: customer received the order.
- `CANCELLED`: order cancelled.

The allowed transitions and stock effects must be defined in `ARCHITECTURE.md`. COD collection is operationally recorded; the site does not process payment.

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
