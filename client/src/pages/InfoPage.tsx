import { useLoaderData } from 'react-router';
import { pick, useLocale } from '@/lib/i18n';
import { usePageMeta } from '@/hooks/usePageMeta';
import type { InfoPage as InfoPageData } from '@/types/catalog';
import { Container } from '@/components/ui/Container';

export function InfoPage() {
  const { page } = useLoaderData() as { page: InfoPageData };
  const { locale } = useLocale();
  const title = pick(page, 'title', locale);
  const content = pick(page, 'content', locale);
  usePageMeta(title, content.slice(0, 160));

  return (
    <Container className="py-14">
      <article className="mx-auto max-w-3xl">
        <h1 className="font-display text-4xl text-forest sm:text-5xl">{title}</h1>
        <div className="mt-8 leading-relaxed whitespace-pre-line text-charcoal">{content}</div>
      </article>
    </Container>
  );
}
