import { Link } from 'react-router';
import { pick, useLocale, useT } from '@/lib/i18n';
import { paths } from '@/lib/paths';
import type { Product } from '@/types/catalog';
import { isNewProduct } from '@/features/catalog/new-product';
import { PriceTag } from './PriceTag';
import { responsiveImage } from '@/lib/image';

/** The card has no entrance of its own; the grid animates it (D-032). */
export function ProductCard({ product }: { product: Product }) {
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
            <img
              {...responsiveImage(
                image.url,
                '(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw',
                960,
                320,
              )}
              alt={pick(image, 'alt', locale) ?? name}
              loading="lazy"
              className="size-full object-cover transition-transform duration-700 ease-out-soft group-focus-within:scale-[1.03] group-hover:scale-[1.03] motion-reduce:transform-none motion-reduce:transition-none"
            />
          ) : (
            <div className="flex size-full items-center justify-center text-sm text-muted">
              {t('product', 'noImage')}
            </div>
          )}
          {/* One badge at most, top start corner over the photo: "Épuisé" wins over "Nouveau" (D-038). */}
          {!product.inStock ? (
            <span className="absolute inset-s-3 top-3 border border-line bg-ivory px-2.5 py-1 text-[11px] font-medium tracking-wider text-charcoal uppercase">
              {t('product', 'outOfStock')}
            </span>
          ) : (
            isNewProduct(product.publishedAt) && (
              <span className="absolute inset-s-3 top-3 border border-forest bg-forest px-2.5 py-1 text-[11px] font-medium tracking-wider text-ivory uppercase">
                {t('product', 'newBadge')}
              </span>
            )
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
