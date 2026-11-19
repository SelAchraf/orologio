# OROLOGIO — Design System

## 1. Design direction

Primary style: **Luxury Typography**, adapted to OROLOGIO's own logo and brand colors.

The site should feel like a refined watch boutique: editorial, confident, calm, and premium. It must remain a usable commerce interface, not merely a fashion editorial.

## 2. Brand identity

Use the supplied OROLOGIO logo as the source of truth. Do not redraw, distort, recolor, crop, or add effects to the logo without approval.

Initial palette sampled/approximated from the supplied logo:

- Forest green: `#0D2D1E`
- Champagne/peach: `#D4A382`

Supporting proposed UI colors:

- Warm ivory: `#F5F1EA`
- Charcoal: `#22251F`
- Muted text: `#77766F`
- Border: `#E4DED4`
- White: `#FFFFFF`

Treat supporting colors as design proposals; validate contrast and adjust accessible states during implementation.

## 3. Typography

Suggested Latin typography:

- Display/headings: Cormorant Garamond.
- Body/UI: Inter.

Arabic typography must use a high-quality Arabic typeface with good readability and compatible weights; evaluate a font such as IBM Plex Sans Arabic or Noto Sans Arabic. Do not force Latin serif typography onto Arabic text.

Rules:

- Strong typographic hierarchy.
- Elegant large headlines with restrained line lengths.
- Readable body sizes and form labels.
- Use uppercase and letter spacing sparingly for short Latin labels.
- Avoid tiny text for important product information.

Implemented scale (`client/src/styles/index.css`): `text-display-1` (hero) to `text-display-4` (card and block titles) for serif headings, fluid between phone and desktop; display figures use lining numerals.

## 4. Layout and composition

- Generous but purposeful whitespace.
- Strong alignment and consistent spacing.
- Editorial image-led sections.
- Thin separators and restrained borders.
- Product photography is the main visual asset.
- Use consistent image ratios within a product collection.
- Keep navigation, filters, cart, and checkout immediately understandable.
- Avoid excessive cards, heavy shadows, glass effects, gradients, and ornamental decoration.

Implemented rhythm: `py-section` between home sections, `pt-page` at the top of a page, and the layout adds the space above the footer (a page ending on a full-bleed band sets `data-flush-end`). One soft shadow token, `shadow-lift`, is used only on hovered cards.

## 5. Components

Define reusable tokens and components for:

- Header/navigation and mobile navigation.
- Announcement strip (only for real, current information).
- Buttons and links.
- Product cards.
- Product gallery.
- Price and stock indicators.
- Category/collection tiles.
- Search and filter controls.
- Cart line items.
- Checkout fields and order summary.
- Alerts, toasts, dialogs, and confirmation states.
- Footer.
- Admin tables, forms, status labels, and dashboard metrics.

Components must have accessible focus, hover, disabled, loading, and error states as appropriate.

## 6. Buttons and actions

- Primary action: forest-green surface with accessible contrasting text.
- Secondary action: restrained outline or neutral surface.
- Champagne accent is for emphasis, not every button.
- WhatsApp appears only as a contact link (D-034), never as an order action.
- Do not use ambiguous labels such as "Continue" when a more specific action is possible.

## 7. Photography and imagery

- Prefer genuine, high-resolution product images supplied or approved by the store.
- Maintain consistent lighting, cropping, and backgrounds across product images.
- Use macro/detail images where they communicate craftsmanship.
- Do not fabricate watch branding, specifications, or product details.
- Use optimized modern formats and responsive image sizes.
- Provide meaningful alt text.

## 8. Motion

- Use subtle transitions for menus, drawers, product interactions, and page transitions.
- Motion must support hierarchy and feedback, not distract.
- Respect `prefers-reduced-motion`.
- Avoid long, blocking entrance animations.
- Keep interaction responsive on lower-powered mobile devices.

## 9. Responsive behavior

Design and verify at mobile, tablet, and desktop widths.

- Mobile: compact navigation, usable product cards, simple checkout, reachable actions.
- Tablet: balanced grids and spacing.
- Desktop: editorial composition, generous image presentation, clear product discovery.
  Do not simply shrink desktop layouts.

## 10. Localization and direction

- French uses LTR.
- Arabic uses RTL.
- Direction must be applied at the page/layout level and supported by components.
- Use logical CSS properties (`margin-inline`, `padding-inline`, `inset-inline`) rather than left/right assumptions.
- Mirror directional icons only when their meaning is directional.
- Ensure number, price, phone, and address formatting remains legible in both languages.
- Avoid mixing language strings directly into components; use a localization strategy.

## 11. Accessibility

- Maintain WCAG-conscious contrast.
- Provide visible keyboard focus.
- Label all form controls.
- Use semantic landmarks and heading order.
- Ensure dialogs and menus are keyboard accessible.
- Do not communicate status through color alone.

## 12. Design acceptance checklist

- Brand colors and logo are used consistently.
- Typography is readable in both languages.
- Arabic RTL and French LTR are verified.
- Product imagery is consistent and optimized.
- All key flows work on mobile.
- Focus, hover, disabled, loading, and error states are designed.
- Animations respect reduced-motion preferences.
- Checkout remains clear and trustworthy.
