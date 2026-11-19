import type { Product } from '@/types/catalog';
import { useStaggeredReveal } from '@/components/motion/useStaggeredReveal';
import { ProductCard } from './ProductCard';

/**
 * Product grid with the "fall perspective" entrance (D-032): the list is the 3D stage, each <li>
 * stays in place for the viewport trigger, and the wrapper inside it falls into place.
 */
export function ProductGrid({ products }: { products: Product[] }) {
  const listRef = useStaggeredReveal<HTMLUListElement>(products.map((p) => p.id));
  return (
    <ul
      ref={listRef}
      className="grid grid-cols-2 gap-x-4 gap-y-12 perspective-[1300px] sm:gap-x-6 lg:grid-cols-3 lg:gap-x-8 xl:grid-cols-4"
    >
      {products.map((p) => (
        <li key={p.id} data-reveal-key={p.id} className="transform-3d">
          <div className="backface-hidden transform-3d">
            <ProductCard product={p} />
          </div>
        </li>
      ))}
    </ul>
  );
}
