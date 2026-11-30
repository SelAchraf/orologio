import { api } from './api';
import type {
  Commune,
  CreateOrderInput,
  DeliveryInput,
  DeliveryRate,
  LineItemInput,
  Order,
  Quote,
} from '@/types/order';

const V1 = '/v1';

export async function fetchDeliveryRates(signal?: AbortSignal): Promise<DeliveryRate[]> {
  const { data } = await api.get<{ rates: DeliveryRate[] }>(`${V1}/delivery-rates`, { signal });
  return data.rates;
}

// One request per wilaya per visit: the list is static reference data (D-051).
const communeCache = new Map<number, Promise<Commune[]>>();

/** The communes of a wilaya (D-051). A failed request is forgotten so a retry asks again. */
export function fetchCommunes(wilayaCode: number): Promise<Commune[]> {
  let pending = communeCache.get(wilayaCode);
  if (!pending) {
    pending = api
      .get<{ communes: Commune[] }>(`${V1}/delivery-rates/${wilayaCode}/communes`)
      .then(({ data }) => data.communes);
    pending.catch(() => communeCache.delete(wilayaCode));
    communeCache.set(wilayaCode, pending);
  }
  return pending;
}

/** Server-side re-pricing of the cart; never trusts prices stored in the browser. */
export async function quoteOrder(
  items: LineItemInput[],
  delivery: DeliveryInput | null,
  signal?: AbortSignal,
): Promise<Quote> {
  const { data } = await api.post<{ quote: Quote }>(
    `${V1}/orders/quote`,
    { items, delivery },
    { signal },
  );
  return data.quote;
}

export async function createOrder(input: CreateOrderInput): Promise<Order> {
  const { data } = await api.post<{ order: Order }>(`${V1}/orders`, input);
  return data.order;
}
