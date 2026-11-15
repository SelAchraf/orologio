import { Link, useLoaderData, useRouteLoaderData } from 'react-router';
import { MessageCircle, Truck, Wallet } from 'lucide-react';
import { pick, useLocale, useT } from '@/lib/i18n';
import { paths } from '@/lib/paths';
import { usePageMeta } from '@/hooks/usePageMeta';
import type { Product } from '@/types/catalog';
import type { LayoutData } from '@/components/layout/SiteLayout';
import { Container } from '@/components/ui/Container';
import { ButtonLink } from '@/components/ui/Button';
import { SectionHeading } from '@/components/ui/States';
import { ProductGrid } from '@/components/product/ProductGrid';

export interface HomeData {
  featured: Product[];
  newArrivals: Product[];
}

export function HomePage() {
  const { featured, newArrivals } = useLoaderData() as HomeData;
  const { categories } = useRouteLoaderData('layout') as LayoutData;
  const { locale } = useLocale();
  const t = useT();
  usePageMeta(t('nav', 'home'), t('meta', 'tagline'));

  const trust = [
    { icon: Wallet, title: t('home', 'trustCod'), text: t('home', 'trustCodText') },
    {
      icon: MessageCircle,
      title: t('home', 'trustWhatsapp'),
      text: t('home', 'trustWhatsappText'),
    },
    { icon: Truck, title: t('home', 'trustDelivery'), text: t('home', 'trustDeliveryText') },
  ];

  return (
    <>
      <section className="bg-forest text-ivory">
        <Container className="grid min-h-[70vh] items-center gap-10 py-20 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <p className="text-xs tracking-[0.3em] text-champagne uppercase">OROLOGIO</p>
            <h1 className="mt-6 font-display text-5xl leading-[1.05] sm:text-6xl lg:text-7xl">
              {t('home', 'heroTitle')}
            </h1>
            <p className="mt-6 max-w-xl text-base text-ivory/80 sm:text-lg">
              {t('home', 'heroSubtitle')}
            </p>
            <div className="mt-10">
              <ButtonLink
                to={paths.shop(locale)}
                className="border-champagne bg-champagne text-forest hover:bg-champagne-soft"
              >
                {t('home', 'heroCta')}
              </ButtonLink>
            </div>
          </div>
          {featured[0]?.images[0] && (
            <div className="lg:col-span-5">
              <Link
                to={paths.product(locale, featured[0].slug)}
                className="block aspect-[4/5] overflow-hidden bg-forest-deep"
              >
                <img
                  src={featured[0].images[0].url}
                  alt={
                    pick(featured[0].images[0], 'alt', locale) ?? pick(featured[0], 'name', locale)
                  }
                  className="size-full object-cover"
                />
              </Link>
            </div>
          )}
        </Container>
      </section>

      <section className="border-b border-line bg-white">
        <Container className="grid gap-8 py-10 sm:grid-cols-3">
          {trust.map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex gap-4">
              <Icon className="mt-1 size-5 shrink-0 text-champagne" aria-hidden="true" />
              <div>
                <p className="font-medium text-forest">{title}</p>
                <p className="mt-1 text-sm text-muted">{text}</p>
              </div>
            </div>
          ))}
        </Container>
      </section>

      {featured.length > 0 && (
        <section>
          <Container className="py-20">
            <SectionHeading
              title={t('home', 'featured')}
              action={
                <Link
                  to={paths.shop(locale)}
                  className="text-sm underline-offset-4 hover:underline"
                >
                  {t('home', 'viewAll')}
                </Link>
              }
            />
            <ProductGrid products={featured} />
          </Container>
        </section>
      )}

      {categories.length > 0 && (
        <section className="bg-white">
          <Container className="py-20">
            <SectionHeading title={t('home', 'collections')} />
            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((c) => (
                <li key={c.id}>
                  <Link
                    to={paths.category(locale, c.slug)}
                    className="group block border border-line bg-ivory"
                  >
                    <div className="aspect-[3/2] overflow-hidden bg-white">
                      {c.imageUrl && (
                        <img
                          src={c.imageUrl}
                          alt=""
                          loading="lazy"
                          className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none"
                        />
                      )}
                    </div>
                    <div className="p-5">
                      <h3 className="font-display text-2xl text-forest">
                        {pick(c, 'name', locale)}
                      </h3>
                      {pick(c, 'description', locale) && (
                        <p className="mt-1 line-clamp-2 text-sm text-muted">
                          {pick(c, 'description', locale)}
                        </p>
                      )}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </Container>
        </section>
      )}

      {newArrivals.length > 0 && (
        <section>
          <Container className="py-20">
            <SectionHeading
              title={t('home', 'newArrivals')}
              action={
                <Link
                  to={`${paths.shop(locale)}?sort=newest`}
                  className="text-sm underline-offset-4 hover:underline"
                >
                  {t('home', 'viewAll')}
                </Link>
              }
            />
            <ProductGrid products={newArrivals} />
          </Container>
        </section>
      )}

      <section className="bg-forest text-ivory">
        <Container className="py-20 lg:py-28">
          <div className="max-w-2xl">
            <h2 className="font-display text-4xl sm:text-5xl">{t('home', 'storyTitle')}</h2>
            <p className="mt-6 text-ivory/80">{t('home', 'storyText')}</p>
          </div>
        </Container>
      </section>
    </>
  );
}
