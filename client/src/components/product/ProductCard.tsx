import { Link } from 'react-router';
import { pick, useLocale, useT } from '@/lib/i18n';
import { paths } from '@/lib/paths';
import type { Product } from '@/types/catalog';
import { ImageReveal } from '@/components/motion/Reveal';
import { PriceTag } from './PriceTag';

export function ProductCard({ product, order = 0 }: { product: Product; order?: number }) {
  const { locale } = useLocale();
  const t = useT();
  const image = product.images[0];
  const name = pick(product, 'name', locale);
  const hasRange = product.variants.length > 1;

  return (
    <article className="group">
      <Link to={paths.product(locale, product.slug)} className="block">
        {/* Hover: the frame lifts 2px with a soft shadow while the photo eases in slightly. */}
        <div className="relative aspect-4/5 overflow-hidden bg-white transition-[transform,box-shadow] duration-500 ease-out-soft group-hover:-translate-y-0.5 group-hover:shadow-lift motion-reduce:transform-none">
          {image ? (
            <ImageReveal order={order} className="size-full">
              <img
                src={image.url}
                alt={pick(image, 'alt', locale) ?? name}
                loading="lazy"
                className="size-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-focus-within:scale-[1.03] group-hover:scale-[1.03] motion-reduce:transform-none motion-reduce:transition-none"
              />
            </ImageReveal>
          ) : (
            <div className="flex size-full items-center justify-center text-sm text-muted">
              {t('product', 'noImage')}
            </div>
          )}
          {!product.inStock && (
            <span className="absolute inset-s-3 top-3 border border-line bg-ivory px-2.5 py-1 text-[11px] font-medium tracking-wider text-charcoal uppercase">
              {t('product', 'outOfStock')}
            </span>
          )}
        </div>
        <div className="mt-5 space-y-1.5">
          {product.brand && (
            <p className="text-[11px] tracking-[0.18em] text-muted uppercase">
              {product.brand.name}
            </p>
          )}
          <h3 className="font-display text-[1.375rem] leading-tight text-forest">
            <span className="link-draw">{name}</span>
          </h3>
          <PriceTag amount={product.priceFrom} from={hasRange} className="text-[0.9375rem]" />
        </div>
      </Link>
    </article>
  );
}
