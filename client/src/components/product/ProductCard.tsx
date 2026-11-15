import { Link } from 'react-router';
import { pick, useLocale, useT } from '@/lib/i18n';
import { paths } from '@/lib/paths';
import type { Product } from '@/types/catalog';
import { PriceTag } from './PriceTag';

export function ProductCard({ product }: { product: Product }) {
  const { locale } = useLocale();
  const t = useT();
  const image = product.images[0];
  const name = pick(product, 'name', locale);
  const hasRange = product.variants.length > 1;

  return (
    <article className="group">
      <Link to={paths.product(locale, product.slug)} className="block">
        <div className="relative aspect-[4/5] overflow-hidden bg-white">
          {image ? (
            <img
              src={image.url}
              alt={pick(image, 'alt', locale) ?? name}
              loading="lazy"
              className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none"
            />
          ) : (
            <div className="flex size-full items-center justify-center text-sm text-muted">
              {t('product', 'noImage')}
            </div>
          )}
          {!product.inStock && (
            <span className="absolute start-3 top-3 bg-ivory px-2 py-1 text-xs tracking-wider text-charcoal uppercase">
              {t('product', 'outOfStock')}
            </span>
          )}
        </div>
        <div className="mt-4 space-y-1">
          {product.brand && (
            <p className="text-xs tracking-widest text-muted uppercase">{product.brand.name}</p>
          )}
          <h3 className="font-display text-xl leading-tight text-forest">{name}</h3>
          <PriceTag amount={product.priceFrom} from={hasRange} className="text-sm" />
        </div>
      </Link>
    </article>
  );
}
