import { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { Link, useLoaderData, useRouteLoaderData } from 'react-router';
import { pick, useLocale, useT } from '@/lib/i18n';
import { paths } from '@/lib/paths';
import { usePageMeta } from '@/hooks/usePageMeta';
import type { Brand, Product } from '@/types/catalog';
import type { LayoutData } from '@/components/layout/SiteLayout';
import { Container } from '@/components/ui/Container';
import { ButtonLink } from '@/components/ui/Button';
import { SiteImage } from '@/components/ui/SiteImage';
import { SectionHeading } from '@/components/ui/States';
import { ProductGrid } from '@/components/product/ProductGrid';
import { EASE_OUT } from '@/components/motion/ease';
import { ImageReveal, Reveal } from '@/components/motion/Reveal';
import { Parallax } from '@/components/motion/Parallax';
import { BrandMarquee } from '@/components/home/BrandMarquee';

// Hero entrance: headline, sentence, then the button, each rising into place in reading order.
const heroSequence = {
  hidden: {},
  shown: { transition: { staggerChildren: 0.11, delayChildren: 0.1 } },
};
// Collection tile pictures share one hover: a slow, eased zoom inside the frame.
const tileImage =
  'size-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03] motion-reduce:transform-none motion-reduce:transition-none';

const heroLine = {
  hidden: { opacity: 0, y: 20 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.75, ease: EASE_OUT } },
};

export interface HomeData {
  featured: Product[];
  newArrivals: Product[];
  /** Active brands that have a logo; the brand band is skipped when empty. */
  brands: (Brand & { imageUrl: string })[];
}

export function HomePage() {
  const { featured, newArrivals, brands } = useLoaderData() as HomeData;
  const { categories } = useRouteLoaderData('layout') as LayoutData;
  const { locale } = useLocale();
  const t = useT();
  usePageMeta(t('nav', 'home'), t('meta', 'tagline'));

  // As the hero scrolls away, its copy lifts slightly and dims, handing focus to the page below.
  const hero = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress: heroExit } = useScroll({
    target: hero,
    offset: ['start start', 'end start'],
  });
  const heroCopyY = useTransform(heroExit, [0, 1], [0, -48]);
  const heroCopyOpacity = useTransform(heroExit, [0, 0.8], [1, 0.25]);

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
      <section ref={hero} className="relative bg-forest text-ivory">
        <Container className="grid items-center gap-10 py-12 sm:py-20 lg:grid-cols-12 lg:gap-16 lg:py-28">
          <motion.div
            className="lg:col-span-7"
            style={reduce ? undefined : { y: heroCopyY, opacity: heroCopyOpacity }}
          >
            <motion.div variants={heroSequence} initial="hidden" animate="shown">
              <motion.h1 variants={heroLine} className="font-display text-display-1">
                {t('home', 'heroTitle')}
              </motion.h1>
              <motion.p
                variants={heroLine}
                className="mt-6 max-w-xl text-base leading-relaxed text-ivory/80 sm:text-lg"
              >
                {t('home', 'heroSubtitle')}
              </motion.p>
              <motion.div variants={heroLine} className="mt-10 [&>a]:w-full sm:[&>a]:w-auto">
                <ButtonLink to={paths.shop(locale)} variant="accent">
                  {t('home', 'heroCta')}
                </ButtonLink>
              </motion.div>
            </motion.div>
          </motion.div>
          <div className="lg:col-span-5">
            {/* The picture settles from slightly enlarged while the headline arrives. */}
            {heroProduct ? (
              <Link
                to={paths.product(locale, heroProduct.product.slug)}
                className="block aspect-4/3 overflow-hidden bg-forest-deep sm:aspect-4/5"
              >
                <Parallax strength={4}>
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
                </Parallax>
              </Link>
            ) : (
              <div className="aspect-4/3 overflow-hidden bg-forest-deep sm:aspect-4/5">
                <Parallax strength={4}>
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
                </Parallax>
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
                className="py-7 sm:border-s sm:border-line sm:px-8 sm:py-12 sm:first:border-s-0 sm:first:ps-0 sm:last:pe-0 lg:px-10"
              >
                <dt className="font-display text-display-4 text-forest">{title}</dt>
                <dd className="mt-2.5 max-w-xs text-sm leading-relaxed text-muted">{text}</dd>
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

      {/* Clipped by a wrapper: the reveal starts enlarged, which would otherwise widen the page. */}
      <div className="overflow-hidden">
        <ImageReveal className="aspect-3/2 overflow-hidden bg-forest sm:aspect-21/9">
          <Parallax>
            <SiteImage
              name="divider-strap"
              alt=""
              sizes="100vw"
              className="size-full object-cover"
            />
          </Parallax>
        </ImageReveal>
      </div>

      {categories.length > 0 && (
        <section className="bg-white">
          <Container className="py-section">
            <SectionHeading title={t('home', 'collections')} />
            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
              {categories.map((c, i) => (
                <li key={c.id}>
                  <Link
                    to={paths.category(locale, c.slug)}
                    className="group block border border-line bg-ivory transition-[transform,box-shadow,border-color] duration-500 ease-out-soft hover:-translate-y-0.5 hover:border-champagne-soft hover:shadow-lift motion-reduce:transform-none"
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
                    <div className="p-6">
                      <h3 className="font-display text-display-4 text-forest">
                        <span className="link-draw">{pick(c, 'name', locale)}</span>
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

      <section className="bg-forest text-ivory" data-flush-end>
        <Container className="grid items-center gap-10 py-section lg:grid-cols-12 lg:gap-16">
          <ImageReveal className="aspect-3/2 overflow-hidden bg-forest-deep lg:col-span-7">
            <Parallax strength={5}>
              <SiteImage
                name="story-atelier"
                alt={t('images', 'story')}
                sizes="(min-width: 1024px) 55vw, 100vw"
                className="size-full object-cover"
              />
            </Parallax>
          </ImageReveal>
          <Reveal className="lg:col-span-5" delay={0.1}>
            <h2 className="font-display text-display-2">{t('home', 'storyTitle')}</h2>
            <p className="mt-6 max-w-[60ch] text-lg leading-relaxed text-ivory/85">
              {t('home', 'storyText')}
            </p>
          </Reveal>
        </Container>
      </section>
    </>
  );
}
