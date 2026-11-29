# Product

<!-- impeccable:product-schema 1 -->

Detailed requirements live in `docs/PROJECT.md`; accepted decisions in `docs/DECISIONS.md`. This file is the short product record for design work and must not contradict them.

## Platform

web

## Users

- **Primary: style-driven buyers in Algeria.** Young adults buying a good-looking watch for themselves, mostly browsing on a phone and often arriving from social media. Many find the store on social media and are sent to the website to order; they pay cash on delivery. Some buy in person at the shop. They read Arabic (RTL) or French (LTR).
- **Secondary: store staff.** Administrators who manage the catalog, stock, delivery fees, and orders, and who record counter sales at the shop on the admin "Vente boutique" screen.

## Product Purpose

OROLOGIO is an online watch store serving customers in Algeria only. It presents the collection with genuine product photography and clear information, and sells through two channels (D-034): a guest website checkout (cash on delivery) and in-person sales at the shop, recorded by staff against the same stock. Success means a visitor can find a watch, trust what they see, and place an order easily on a phone, and that staff can fulfil it reliably.

## Positioning

OROLOGIO sells authentic watches from known brands. Authenticity is the main promise. Copy and design must not overstate it: no certification, warranty, or official-dealer claims unless the store owner supplies them.

## Operating Context

- Customers browse on mobile first; desktop is supported.
- Website payment is cash on delivery, collected by the delivery provider. At the shop, staff record cash or card as paid at the counter. No online payment exists and the site processes no payment.
- Delivery is priced per wilaya, with home and stop-desk options; fees are entered by staff.
- WhatsApp is a contact channel only (footer, home page, receipts); orders are placed on the website or at the shop.
- Prices are in Algerian dinar (DZD).

## Capabilities and Constraints

- Storefront: home, catalog with search, filtering and sorting, product detail with variants, cart, guest COD checkout, order confirmation with a downloadable "Bon de commande" PDF (D-049), informational and policy pages.
- Admin: sign-in, dashboard (revenue per channel, daily cash check), orders (filter by channel), boutique sale with printable receipt, products, variants, images, categories, brands, inventory, delivery fees, store settings, pages.
- Two languages, Arabic (RTL) and French (LTR).
- Prices, delivery fees, totals, and stock are decided by the server, never by the browser alone.
- Out of scope: online payment, international sales, customer accounts at launch, loyalty points, courier integrations, automated WhatsApp messaging, native apps.
- Undecided or still to be supplied by the owner: official WhatsApp number, delivery provider and delivery-time wording, return and exchange policy, public store address and contact details.

## Brand Commitments

- Name: OROLOGIO.
- The supplied logo is the source of truth and must not be redrawn, recoloured, cropped, or given effects without approval.
- The visual system is recorded in `docs/DESIGN.md`.

## Evidence on Hand

- Present: genuine product photographs of the watches sold; an active social media presence.
- Absent, never to be fabricated: customer reviews or testimonials, lifestyle or editorial brand photography, press, sales figures, authenticity certificates or warranty terms.
- Policy texts and delivery promises do not exist until the owner supplies them.

## Product Principles

1. Show the real watch. Genuine photos and accurate details carry the authenticity promise; nothing is invented.
2. Phone first. Every step from discovery to order must be easy with one thumb on a mid-range phone.
3. One way to order online. Every remote order goes through the website checkout; the shop counter is the only other channel, and it shares the same stock.
4. No surprises at the door. The customer sees the full cash-on-delivery total, including the delivery fee, before ordering.
5. Arabic and French are equals. Neither language is a translation afterthought.

## Accessibility & Inclusion

- Arabic RTL and French LTR must both be fully usable.
- Responsive and accessible on mobile, with keyboard access, visible focus, labelled controls, and respect for reduced-motion preferences.
- No formal standard (such as a WCAG level) has been set.
