import { MotionConfig } from 'framer-motion';
import { RouterProvider } from 'react-router';
import { CartProvider } from '@/features/cart/CartProvider';
import { router } from './router';

export function App() {
  return (
    // reducedMotion="user": when the visitor asks for less motion, transforms are skipped and fades stay.
    <MotionConfig reducedMotion="user">
      <CartProvider>
        <RouterProvider router={router} />
      </CartProvider>
    </MotionConfig>
  );
}
