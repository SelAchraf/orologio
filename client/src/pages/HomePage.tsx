import { motion } from 'framer-motion';
import { Link, useLoaderData, useRouteLoaderData } from 'react-router';
import { pick, useLocale, useT } from '@/lib/i18n';
import { paths } from '@/lib/paths';
import { usePageMeta } from '@/hooks/usePageMeta';
import type { Product } from '@/types/catalog';
import type { LayoutData } from '@/components/layout/SiteLayout';
import { Container } from '@/components/ui/Container';
import { ButtonLink } from '@/components/ui/Button';
import { SiteImage } from '@/components/ui/SiteImage';
import { SectionHeading } from '@/components/ui/States';
import { ProductGrid } from '@/components/product/ProductGrid';
import { EASE_OUT } from '@/components/motion/ease';
import { ImageReveal, Reveal } from '@/components/motion/Reveal';

// Hero entrance: headline, sentence, then the button, each rising into place in reading order.
const heroSequence = {
  hidden: {},
  shown: { transition: { staggerChildren: 0.11, delayChildren: 0.1 } },
};
// Collection tile pictures share one hover: a slow, eased zoom inside the frame.
const tileImage =
  'size-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04] motion-reduce:transform-none motion-reduce:transition-none';

const heroLine = {
  hidden: { opacity: 0, y: 20 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.75, ease: EASE_OUT } },
};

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

  // The hero shows the first featured product's photo when there is one, and the house photograph otherwise.
  const heroProduct =
    featured[0] && featured[0].images[0]
      ? { product: featured[0], image: featured[0].images[0] }
      : null;

  const trust = [
    { title: t('home', 'trustCod'), text: t('home', 'trustCodText') },
    { title: t('home', 'trustWhatsapp'), text: t('home', 'trustWhatsappText') },
    { title: t('home', 'trustDelivery'), text: t('home', 'trustDeliveryText') },
  ];

  return (
    <>
      <section className="bg-forest text-ivory">
        <Container className="grid min-h-[70vh] items-center gap-10 py-20 lg:grid-cols-12">
          <motion.div
            className="lg:col-span-7"
            variants={heroSequence}
            initial="hidden"
            animate="shown"
          >
            <motion.h1
              variants={heroLine}
              className="font-display text-5xl leading-[1.05] sm:text-6xl lg:text-7xl"
            >
              {t('home', 'heroTitle')}
            </motion.h1>
            <motion.p
              variants={heroLine}
              className="mt-6 max-w-xl text-base text-ivory/80 sm:text-lg"
            >
              {t('home', 'heroSubtitle')}
            </motion.p>
            <motion.div variants={heroLine} className="mt-10">
              <ButtonLink to={paths.shop(locale)} variant="accent">
                {t('home', 'heroCta')}
              </ButtonLink>
            </motion.div>
          </motion.div>
          <div className="lg:col-span-5">
            {/* The picture settles from slightly enlarged while the headline arrives. */}
            {heroProduct ? (
              <Link
                to={paths.product(locale, heroProduct.product.slug)}
                className="block aspect-4/5 overflow-hidden bg-forest-deep"
              >
                <motion.img
                  src={heroProduct.image.url}
                  alt={
                    pick(heroProduct.image, 'alt', locale) ??
                    pick(heroProduct.product, 'name', locale)
                  }
                  fetchPriority="high"
                  decoding="async"
                  className="size-full object-cover"
                  initial={{ opacity: 0, scale: 1.08 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 1.2, ease: EASE_OUT }}
                />
              </Link>
            ) : (
              <div className="aspect-4/5 overflow-hidden bg-forest-deep">
                <motion.div
                  className="size-full"
                  initial={{ opacity: 0, scale: 1.08 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 1.2, ease: EASE_OUT }}
                >
                  <SiteImage
                    name="hero-home"
                    alt={t('images', 'hero')}
                    sizes="(min-width: 1024px) 40vw, 100vw"
                    priority
                    className="size-full object-cover"
                  />
                </motion.div>
              </div>
            )}
          </div>
        </Container>
      </section>

      <section className="border-b border-line bg-white">
        <Container>
          <dl className="grid divide-y divide-line sm:grid-cols-3 sm:divide-y-0">
            {trust.map(({ title, text }) => (
              <div
                key={title}
                className="py-6 sm:border-s sm:border-line sm:px-8 sm:py-10 sm:first:border-s-0 sm:first:ps-0 sm:last:pe-0"
              >
                <dt className="font-display text-2xl leading-tight text-forest">{title}</dt>
                <dd className="mt-2 text-sm text-muted">{text}</dd>
              </div>
            ))}
          </dl>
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

      <ImageReveal className="aspect-3/2 overflow-hidden bg-forest sm:aspect-21/9">
        <SiteImage name="divider-strap" alt="" sizes="100vw" className="size-full object-cover" />
      </ImageReveal>

      {categories.length > 0 && (
        <section className="bg-white">
          <Container className="py-20">
            <SectionHeading title={t('home', 'collections')} />
            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((c, i) => (
                <li key={c.id}>
                  <Link
                    to={paths.category(locale, c.slug)}
                    className="group block border border-line bg-ivory"
                  >
                    <div className="aspect-3/2 overflow-hidden bg-white">
                      <ImageReveal order={i % 3} className="size-full">
                        {c.imageUrl ? (
                          <img
                            src={c.imageUrl}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            className={tileImage}
                          />
                        ) : (
                          <SiteImage
                            name="collection-fallback"
                            alt=""
                            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                            className={tileImage}
                          />
                        )}
                      </ImageReveal>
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
        <Container className="grid items-center gap-10 py-20 lg:grid-cols-12 lg:gap-16 lg:py-28">
          <ImageReveal className="aspect-3/2 overflow-hidden bg-forest-deep lg:col-span-7">
            <SiteImage
              name="story-atelier"
              alt={t('images', 'story')}
              sizes="(min-width: 1024px) 55vw, 100vw"
              className="size-full object-cover"
            />
          </ImageReveal>
          <Reveal className="lg:col-span-5" delay={0.1}>
            <h2 className="font-display text-4xl leading-[1.1] sm:text-5xl">
              {t('home', 'storyTitle')}
            </h2>
            <p className="mt-6 max-w-[60ch] text-lg leading-relaxed text-ivory/85">
              {t('home', 'storyText')}
            </p>
          </Reveal>
        </Container>
      </section>
    </>
  );
}
