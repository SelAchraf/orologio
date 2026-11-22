# OROLOGIO — Image Plan

Plan for the non-product images on the storefront. Products already have their own photos and are not covered here. No code has been written for this plan yet; wiring happens once the files are in `client/public/images/`.

## Read this first: what these images may show

`PRODUCT.md` promises authentic branded watches and lists lifestyle photography as "absent, never to be fabricated". `docs/DESIGN.md` §7 forbids fabricated watch branding and product details. A generated picture of a watch would show a watch the store does not sell, on a site whose main promise is authenticity.

So every prompt below follows one rule: **no watch dial, no brand name, no logo, and no readable text anywhere in the frame.** The images show the world around a watch (straps, a watch roll, a case back, a loupe, a box, a sleeve cuff, light on a table), never a product a customer could ask to buy.

Two consequences:

- These images are atmosphere, not evidence. They must never be captioned or laid out as if they showed stock.
- Each prompt also works as a shot list. If the owner can photograph the same scenes with real pieces, those photos should replace the generated ones, and then real watches may appear in them.

Using generated images at all changes the "Evidence on Hand" section of `PRODUCT.md`. That section should be updated once the owner confirms this plan.

## Shared visual style (paste before every prompt)

All images must look like one afternoon in one room, shot by one photographer.

```
STYLE: Editorial still-life photography for a watch boutique. One consistent set:
a table covered in deep forest-green wool felt (#0D2D1E), with warm ivory linen
(#F5F1EA) and small accents of brushed champagne-peach metal and tan leather
(#D4A382). Single natural light source: a tall window on the left, late
afternoon, soft and directional, long gentle shadows falling to the right, no
flash, no studio rim light. Calm, quiet, precise mood. Shot on a medium-format
camera with an 80mm lens at f/4, shallow depth of field, fine natural film
grain, true-to-life colour, slightly matte blacks, no HDR, no glow, no lens
flare. Generous empty space. Real materials with visible texture.

NEVER INCLUDE: any watch dial or watch face, brand names, logos, lettering,
numbers, readable text, people's faces, jewellery other than what is described,
gold glitter, bokeh sparkles, reflections of a studio, gradients, illustration
or 3D-render look, cluttered props.
```

## Summary

| #   | File                      | Where                                                            | Ratio  | Target size (px) |
| --- | ------------------------- | ---------------------------------------------------------------- | ------ | ---------------- |
| 1   | `hero-home.jpg`           | Home hero, full-bleed background of the section (D-030)          | ≈4:5   | 1856 × 2304      |
| 2   | `story-atelier.jpg`       | Home, "La boutique OROLOGIO", full-bleed background (D-031)      | 3:2    | 2496 × 1664      |
| 3   | `divider-strap.jpg`       | Home, band between the trust strip and "Collections" (D-038)     | 21:9   | 2520 × 1080      |
| 4   | ~~`shop-banner.jpg`~~     | Removed 2026-11-17 — the all-watches view has no banner          | —      | —                |
| 5   | `collection-fallback.jpg` | Collection tiles and category header with no image of their own  | 3:2    | 1500 × 1000      |
| 6   | `about-header.jpg`        | About page, above the text                                       | 16:9   | 1920 × 1080      |
| 7   | ~~`empty-tray.jpg`~~      | Removed 2026-11-19 — empty states and the 404 page show no image | —      | —                |
| 8   | `share-card.jpg`          | Link preview on WhatsApp, Facebook, Instagram                    | 1.91:1 | 1200 × 630       |

Sizes are twice the largest size each image is displayed at, so they stay sharp on phone screens. Supply JPG or PNG at these sizes or larger; conversion to WebP and smaller variants happens during setup.

## Images

### 1. Home hero — `hero-home.jpg`

- **Purpose:** the first thing a visitor sees. Since 2026-11-18 (D-030) it is the full-bleed background of the whole home hero, under a forest overlay, with the title, subtitle and shop button centred on it; the hero no longer shows a featured product's photo.
- **Ratio and size:** the supplied 1856 × 2304 portrait, kept at its own ratio (no 4:5 crop). Variants 640, 960, 1280 and 1856 px wide (`scripts/optimize-images.py`, `sizes="100vw"`, loaded with priority). The page crops it with `object-fit: cover` at `object-position: 60% 55%`, which keeps the strap and buckle in frame at 375, 768 and 1440 px.
- **Alt text:** FR "Bracelet de montre en cuir posé sur un feutre vert, dans la lumière de fin d'après-midi." / AR "سوار ساعة جلدي موضوع على لبّاد أخضر في ضوء آخر النهار."
- **Prompt:**

```
[STYLE block]
Vertical 4:5 composition. A man's forearm rests on the forest-green felt table,
entering from the bottom right, wearing an ivory linen shirt with the cuff
buttoned. A tan leather watch strap is visible at the wrist, but the watch
itself is completely hidden under the shirt cuff: only the strap and buckle
show. The hand is relaxed, fingers slightly curled. Window light from the left
rakes across the felt and the leather grain. The upper two thirds of the frame
are empty dark green felt falling into soft shadow, leaving space for nothing
but texture. Focus on the strap buckle.
```

### 2. Home story — `story-atelier.jpg`

- **Purpose:** the background of the whole "La boutique OROLOGIO" section since 2026-11-18 (D-031), under the same forest overlay as the hero, with the title and text centred on it; supports "chaque pièce est décrite avec précision" by showing care and inspection.
- **Ratio and size:** 3:2 landscape, the supplied 2496 × 1664. Variants 640, 1200, 1800 and 2496 px wide (`sizes="100vw"`, lazy). Cropped by the page with `object-fit: cover` at `object-position: 35% 60%`, which keeps the loupe in frame on phones and the loupe and cloth from 768 px.
- **Alt text:** FR "Une loupe d'horloger et un chiffon en lin sur une table de travail." / AR "عدسة ساعاتي وقطعة قماش كتّاني على طاولة العمل."
- **Prompt:**

```
[STYLE block]
Horizontal 3:2 composition, seen from a low three-quarter angle. On the green
felt: a watchmaker's loupe with a brushed champagne-coloured metal body lying
on its side, a folded ivory linen polishing cloth, and a thin spring-bar tool.
In the soft-focus background, the closed lid of a plain, unmarked dark wooden
box. Nothing else. Light from the left catches the rim of the loupe and the
weave of the linen. Focus on the loupe; the box dissolves into blur.
```

### 3. Section divider — `divider-strap.jpg`

- **Purpose:** one wide, quiet band that breaks the run of product grids on the home page. Decorative only.
- **Ratio and size:** 21:9 panoramic, 2520 × 1080. Keep the subject in the middle third so phones can crop the sides.
- **Alt text:** empty (`alt=""`), because it carries no information.
- **Prompt:**

```
[STYLE block]
Very wide 21:9 composition, shot straight down from above. Three leather watch
straps without any watch attached lie parallel on the green felt, evenly
spaced, centred in the frame: one tan, one dark brown, one deep green. Each
has a small brushed champagne-coloured buckle. Wide empty felt on the left and
right. Window light from the left gives each strap a soft shadow to the right.
Everything in focus, macro-level leather texture.
```

### 4. Catalog banner — `shop-banner.jpg` (removed 2026-11-17)

Removed at the owner's request: the all-watches page shows no banner. Kept below for reference only.

    - **Purpose:** header band on the all-watches page, behind or above the page title. A category page uses its own image when the owner has uploaded one.
    - **Ratio and size:** 3:1, 2400 × 800. The left half must stay dark and empty, because the title sits there (it flips to the right half in Arabic, so keep the right half calm too and the subject near the centre-right).
    - **Alt text:** empty (`alt=""`); the page title already says what the page is.
    - **Prompt:**

    ```
    [STYLE block]
    Wide 3:1 composition, eye level with the table edge. A tan leather watch roll
    lies open and unrolled on the green felt, placed slightly right of centre. Its
    three padded slots are empty. The leather tie cord trails toward the camera.
    The left half of the frame is plain dark green felt in shadow. Window light
    from the left skims the surface. Focus on the nearest edge of the roll.
    ```

### 5. Collection fallback — `collection-fallback.jpg`

- **Purpose:** shown in a collection tile on the home page, and in a category page header, when the owner has not uploaded an image for that category. Prevents blank white boxes.
- **Ratio and size:** 3:2 landscape, 1500 × 1000.
- **Alt text:** empty (`alt=""`); the collection name is printed next to it.
- **Prompt:**

```
[STYLE block]
Horizontal 3:2 composition, shot from above at a slight angle. A corner of
ivory linen folded over the forest-green felt, the fold running diagonally
across the frame. A single brushed champagne-coloured strap buckle rests on
the linen near the lower right. No other objects. The image is mostly texture:
weave of linen, nap of felt, soft shadow in the fold.
```

### 6. About page header — `about-header.jpg`

> Not shown since 2026-11-22: the owner asked to remove the photo from the About page. The optimized files stay in `client/public/images/` until the owner decides to delete them.

- **Purpose:** opens the About page, which is plain text today. Shows a place and a way of working without claiming a shop address or a team that has not been confirmed.
- **Ratio and size:** 16:9, 1920 × 1080.
- **Alt text:** FR "Une table de travail couverte de feutre vert près d'une fenêtre, avec un écrin fermé et un chiffon." / AR "طاولة عمل مغطاة بلبّاد أخضر قرب نافذة، وعليها علبة مغلقة وقطعة قماش."
- **Prompt:**

```
[STYLE block]
Horizontal 16:9 composition, a wider view of the same table than the other
images. The green felt table sits beside a tall window on the left with a
sheer ivory linen curtain; the window itself is just out of frame. On the
table: a closed, plain, unmarked dark wooden watch box, the folded linen
cloth, and the loupe, small in the frame. A plain plaster wall in warm ivory
behind. Long soft shadows across the felt. Quiet, empty, unhurried. Focus on
the box.
```

### 7. Empty states — `empty-tray.jpg` (removed 2026-11-19)

Removed at the owner's request: the empty cart, the no-results message and the 404 page show text only. Kept below for reference only.

- **Purpose:** one shared image for three "nothing here" moments: the empty cart, a search or filter with no results, and the 404 page. It says "empty" without a cartoon or an icon. Shown small, above the message.
- **Ratio and size:** 4:3, 1200 × 900 (displayed at about 320 px wide).
- **Alt text:** empty (`alt=""`); the message beside it carries the meaning.
- **Prompt:**

```
[STYLE block]
Horizontal 4:3 composition, shot from above at a slight angle. An empty watch
presentation tray lined with ivory suede, with one empty rounded cushion slot,
sits centred on the green felt. Nothing in it. A soft shadow to the right.
Plenty of plain felt around the tray on all sides. Everything in focus.
```

### 8. Share card — `share-card.jpg`

- **Purpose:** the picture that appears when someone shares a site link on WhatsApp, Facebook or Instagram. Most visitors arrive from social media, so this is often the first image they see. The real logo is added on top during setup; do not generate any logo or text.
- **Ratio and size:** 1.91:1, 1200 × 630. Keep the centre empty for the logo.
- **Alt text:** FR "OROLOGIO, montres en Algérie." / AR "OROLOGIO، ساعات في الجزائر." (set in the page metadata, not on an `<img>`).
- **Prompt:**

```
[STYLE block]
Horizontal 1.91:1 composition, shot straight down. Plain forest-green felt
fills the frame. In the lower left corner, the end of a tan leather strap with
its buckle enters the frame; in the upper right corner, a corner of folded
ivory linen. The entire centre of the image is empty felt, evenly lit, with a
soft vignette of shadow toward the right edge.
```

## Pages that get no image, on purpose

- **Product page, cart with items, checkout, order confirmation:** the customer is completing a task. Product photos and the order summary are the content; decoration would slow the page and distract.
- **Policy pages (delivery, returns, FAQ, privacy, terms):** reading pages. Text only.
- **Trust strip on the home page:** three short statements; images or icons there are the template look that was just removed.
- **Admin:** a work tool. No imagery.

## Consistency checklist before accepting a batch

1. Same felt colour in every image (compare against `#0D2D1E`).
2. Light always comes from the left, shadows fall right.
3. No dial, brand, logo, number or lettering anywhere, including on buckles and boxes.
4. Leather and metal tones match across images (tan and champagne, not yellow gold).
5. No image looks like a 3D render: check fabric texture and shadow edges.

## What setup will do once the files are in `client/public/images/`

- Convert each file to WebP at two or three widths and keep explicit `width` and `height` on every `<img>` so nothing shifts while loading.
- Load the home hero eagerly and everything else lazily.
- Wire each image into its component as listed in the summary table.
