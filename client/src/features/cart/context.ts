import { createContext } from 'react';
import type { CartAction, CartItem } from './cart';

export interface CartContextValue {
  items: CartItem[];
  count: number;
  dispatch: (action: CartAction) => void;
}

export const CartContext = createContext<CartContextValue | null>(null);
