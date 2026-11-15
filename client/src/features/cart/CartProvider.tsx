import { useEffect, useMemo, useReducer, type ReactNode } from 'react';
import { cartCount, cartReducer, loadCart, saveCart } from './cart';
import { CartContext } from './context';

/** Client-side guest cart persisted in localStorage (ARCHITECTURE §4.1: cart prices are never authoritative). */
export function CartProvider({ children }: { children: ReactNode }) {
  const [items, dispatch] = useReducer(cartReducer, undefined, loadCart);

  useEffect(() => {
    saveCart(items);
  }, [items]);

  const value = useMemo(() => ({ items, count: cartCount(items), dispatch }), [items]);
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
