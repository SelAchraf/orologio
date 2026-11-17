import type { CSSProperties } from 'react';
import { Link } from 'react-router';
import { useLocale, useT } from '@/lib/i18n';
import { paths } from '@/lib/paths';
import type { Brand } from '@/types/catalog';
import { Container } from '@/components/ui/Container';
import { SectionHeading } from '@/components/ui/States';

/**
 * A set must be at least this wide so a row never shows an empty end, even on very wide screens.
 * The narrowest logo cell (phone: 7rem box + 2.5rem gap) is used, so wider screens over-fill.
 */
const FILL_WIDTH = 2560;
const NARROWEST_CELL = 152;

type LogoBrand = Brand & { imageUrl: string };

function repeatToFill(row: LogoBrand[]) {
  const times = Math.max(1, Math.ceil(FILL_WIDTH / (row.length * NARROWEST_CELL)));
  return Array.from({ length: times }, () => row).flat();
}

function Logo({ brand, hidden }: { brand: LogoBrand; hidden: boolean }) {
  const { locale } = useLocale();
  return (
    <Link
      to={`${paths.shop(locale)}?brand=${encodeURIComponent(brand.slug)}`}
      className="marquee-item flex shrink-0 items-center justify-center"
      // Repeated copies exist only to fill the loop; assistive tech and Tab see each brand once.
      aria-hidden={hidden || undefined}
      tabIndex={hidden ? -1 : undefined}
    >
      <img
        src={brand.imageUrl}
        alt={hidden ? '' : brand.name}
        width={160}
        height={64}
        loading="lazy"
        decoding="async"
        className="marquee-logo h-12 w-28 object-contain sm:h-14 sm:w-36 lg:h-16 lg:w-40"
      />
    </Link>
  );
}

function Row({
  brands,
  reverse,
  announced,
}: {
  brands: LogoBrand[];
  reverse: boolean;
  /** False when this row only repeats the other one, so none of its logos are announced. */
  announced: boolean;
}) {
  const set = repeatToFill(brands);
  return (
    <div
      className="marquee-row py-3"
      data-reverse={reverse || undefined}
      style={{ '--marquee-items': set.length } as CSSProperties}
    >
      <div className="marquee-track">
        {[0, 1].map((copy) => (
          <div key={copy} className="marquee-set">
            {set.map((b, i) => (
              <Logo
                key={`${b.id}-${i}`}
                brand={b}
                hidden={!announced || copy > 0 || i >= brands.length}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * "Our brands": two rows of logos drifting in opposite directions, pausing on hover or focus.
 * Under reduced motion it becomes a still, wrapped grid.
 * Each logo opens the shop filtered by that brand.
 */
export function BrandMarquee({ brands }: { brands: LogoBrand[] }) {
  const t = useT();
  if (brands.length === 0) return null;

  // Alternate brands between the rows; a single brand fills both.
  const first = brands.filter((_, i) => i % 2 === 0);
  const second = brands.length > 1 ? brands.filter((_, i) => i % 2 === 1) : first;

  return (
    <section className="marquee overflow-hidden bg-white py-section" aria-labelledby="home-brands">
      <Container>
        <SectionHeading id="home-brands" title={t('home', 'brands')} />
      </Container>

      {/* The loop always runs left-to-right in layout terms, so the Arabic page scrolls the same way. */}
      <div className="marquee-rows" dir="ltr">
        <Row brands={first} reverse={false} announced />
        <Row brands={second} reverse announced={brands.length > 1} />
      </div>

      <Container className="marquee-static flex-wrap items-center justify-center gap-x-12 gap-y-8">
        {brands.map((b) => (
          <Logo key={b.id} brand={b} hidden={false} />
        ))}
      </Container>
    </section>
  );
}
