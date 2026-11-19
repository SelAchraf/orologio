import type { StockMovement } from '@/types/admin';

export type MovementType = StockMovement['type'];

/** Filter order on the stock page. */
export const MOVEMENT_TYPES: readonly MovementType[] = [
  'ORDER_CONFIRMED',
  'BOUTIQUE_SALE',
  'ORDER_CANCELLED',
  'MANUAL_ADJUSTMENT',
];

export function isMovementType(value: string | null): value is MovementType {
  return MOVEMENT_TYPES.includes(value as MovementType);
}

/** Status dot per type, from existing colour tokens only. */
export const MOVEMENT_DOT: Record<MovementType, string> = {
  ORDER_CONFIRMED: 'bg-warning',
  BOUTIQUE_SALE: 'bg-forest',
  ORDER_CANCELLED: 'bg-success',
  MANUAL_ADJUSTMENT: 'bg-muted',
};

/** Same threshold as the dashboard's low-stock list and the API default. */
export const LOW_STOCK = 3;
