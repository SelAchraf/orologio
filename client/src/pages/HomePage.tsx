import { Link, useLoaderData, useRouteLoaderData } from 'react-router';
import { useLocale, useT } from '@/lib/i18n';
import { paths } from '@/lib/paths';
import { usePageMeta } from '@/hooks/usePageMeta';
import type { Brand, Product } from '@/types/catalog';
import type { LayoutData } from '@/components/layout/SiteLayout';
import { Container } from '@/components/ui/Container';
import { SiteImage } from '@/components/ui/SiteImage';
import { SectionHeading } from '@/components/ui/States';
import { ProductGrid } from '@/components/product/ProductGrid';
import { BrandMarquee } from '@/components/home/BrandMarquee';
import { CollectionsRing } from '@/components/home/CollectionsRing';
import { PhotoBanner } from '@/components/home/PhotoBanner';

export interface HomeData {
  featured: Product[];
  newArrivals: Product[];
  /** Active brands that have a logo; the brand band is skipped when empty. */
  brands: (Brand & { imageUrl: string })[];
}

export function HomePage() {
  const { featured, newArrivals, brands } = useLoaderData() as HomeData;
  const { categories, settings } = useRouteLoaderData('layout') as LayoutData;
  const { locale } = useLocale();
  const t = useT();
  usePageMeta(t('nav', 'home'), t('meta', 'tagline'));

  // WhatsApp is a contact channel only (D-034): orders go through the website checkout.
  const whatsapp = settings?.whatsappNumber
    ? `https://wa.me/${settings.whatsappNumber.replace(/\D/g, '')}`
    : null;
  const trust = [
    { title: t('home', 'trustCod'), text: t('home', 'trustCodText'), link: null },
    {
      title: t('home', 'trustContact'),
      text: t('home', 'trustContactText'),
      link: whatsapp ? { href: whatsapp, label: t('home', 'trustContactLink') } : null,
    },
    { title: t('home', 'trustDelivery'), text: t('home', 'trustDeliveryText'), link: null },
  ];

  return (
    <>
      {/* First screen: the house photograph under the headline and the shop button (D-030). */}
      <PhotoBanner
        image="hero-home"
        alt={t('images', 'hero')}
        imageClassName="object-[60%_55%]"
        priority
        title={t('home', 'heroTitle')}
        headingLevel={1}
        text={t('home', 'heroSubtitle')}
        action={{ to: paths.shop(locale), label: t('home', 'heroCta') }}
        trigger="load"
        liftOnExit
        // On phones the copy sits higher, so the strap and buckle stay visible below the button.
        copyClassName="pt-[12svh] pb-16 sm:py-24"
      />

      <section className="border-b border-line bg-white">
        <Container>
          <dl className="grid divide-y divide-line sm:grid-cols-3 sm:divide-y-0">
            {trust.map(({ title, text, link }) => (
              <div
                key={title}
                className="py-7 sm:border-s sm:border-line sm:px-8 sm:py-12 sm:first:border-s-0 sm:first:ps-0 sm:last:pe-0 lg:px-10"
              >
                <dt className="font-display text-display-4 text-forest">{title}</dt>
                <dd className="mt-2.5 max-w-xs text-sm leading-relaxed text-muted">
                  {text}
                  {link && (
                    <a
                      href={link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="link-draw mt-2 block w-fit font-medium text-forest"
                    >
                      {link.label}
                    </a>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </Container>
      </section>

      {featured.length > 0 && (
        <section>
          <Container className="py-section">
            <SectionHeading
              title={t('home', 'featured')}
              action={
                <Link
                  to={paths.shop(locale)}
                  className="link-draw shrink-0 text-sm font-medium text-forest"
                >
                  {t('home', 'viewAll')}
                </Link>
              }
            />
            <ProductGrid products={featured} />
          </Container>
        </section>
      )}

      {/* Static divider band: no reveal or parallax. */}
      <div className="aspect-3/2 overflow-hidden bg-forest sm:aspect-21/9">
        <SiteImage name="divider-strap" alt="" sizes="100vw" className="size-full object-cover" />
      </div>

      <CollectionsRing categories={categories} />

      {newArrivals.length > 0 && (
        <section>
          <Container className="py-section">
            <SectionHeading
              title={t('home', 'newArrivals')}
              action={
                <Link
                  to={`${paths.shop(locale)}?sort=newest`}
                  className="link-draw shrink-0 text-sm font-medium text-forest"
                >
                  {t('home', 'viewAll')}
                </Link>
              }
            />
            <ProductGrid products={newArrivals} />
          </Container>
        </section>
      )}

      {/* Placed after the newest pieces and before the house's story: who the house carries. */}
      <BrandMarquee brands={brands} />

      {/* The house's story on a full-bleed photograph; its overlay and copy enter in view (D-031). */}
      <PhotoBanner
        image="story-atelier"
        alt={t('images', 'story')}
        imageClassName="object-[35%_60%]"
        title={t('home', 'storyTitle')}
        headingLevel={2}
        text={t('home', 'storyText')}
        trigger="view"
        // The photograph is there from the start; only the overlay and the copy enter.
        animateImage={false}
        flushEnd
      />
    </>
  );
}
