import { useLoaderData } from 'react-router';
import { pick, useLocale, useT } from '@/lib/i18n';
import { usePageMeta } from '@/hooks/usePageMeta';
import type { InfoPage as InfoPageData } from '@/types/catalog';
import { Container } from '@/components/ui/Container';
import { SiteImage } from '@/components/ui/SiteImage';
import { ImageReveal } from '@/components/motion/Reveal';

export function InfoPage() {
  const { page } = useLoaderData() as { page: InfoPageData };
  const { locale } = useLocale();
  const t = useT();
  const title = pick(page, 'title', locale);
  const content = pick(page, 'content', locale);
  usePageMeta(title, content.slice(0, 160));

  return (
    <Container className="py-14">
      {page.key === 'ABOUT' && (
        <ImageReveal className="mx-auto mb-12 aspect-video max-w-5xl overflow-hidden bg-forest">
          <SiteImage
            name="about-header"
            alt={t('images', 'about')}
            sizes="(min-width: 1024px) 1024px, 100vw"
            priority
            className="size-full object-cover"
          />
        </ImageReveal>
      )}
      <article className="mx-auto max-w-[68ch]">
        <h1 className="font-display text-4xl text-forest sm:text-5xl">{title}</h1>
        <div className="mt-8 leading-[1.75] whitespace-pre-line text-charcoal">{content}</div>
      </article>
    </Container>
  );
}
