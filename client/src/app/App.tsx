import { RouterProvider } from 'react-router';
import { CartProvider } from '@/features/cart/CartProvider';
import { router } from './router';

export function App() {
  return (
    <CartProvider>
      <RouterProvider router={router} />
    </CartProvider>
  );
}
