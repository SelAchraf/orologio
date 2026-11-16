/** Builds a wa.me link with a URL-encoded prefilled message (ARCHITECTURE §8). */
export function whatsappUrl(number: string, message: string) {
  const digits = number.replace(/\D/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export interface ProductMessageInput {
  labels: {
    greeting: string;
    product: string;
    variant: string;
    quantity: string;
    price: string;
    link: string;
  };
  productName: string;
  variantName: string | null;
  quantity: number;
  price: string;
  url: string;
}

/** Plain-text message describing one product; the customer still has to send it. */
export function productMessage(input: ProductMessageInput) {
  const { labels } = input;
  const lines = [
    labels.greeting,
    '',
    `${labels.product}: ${input.productName}`,
    ...(input.variantName ? [`${labels.variant}: ${input.variantName}`] : []),
    `${labels.quantity}: ${input.quantity}`,
    `${labels.price}: ${input.price}`,
    `${labels.link}: ${input.url}`,
  ];
  return lines.join('\n');
}

export interface CartMessageInput {
  labels: { greeting: string; subtotal: string; deliveryNote: string };
  lines: {
    productName: string;
    variantName: string | null;
    sku: string;
    quantity: number;
    lineTotal: string;
    url: string;
  }[];
  subtotal: string;
}

/**
 * Plain-text message listing the whole cart. Amounts are the cart's display values: staff re-price
 * the order when they record it in the admin (D-020), so the message never states a final total.
 */
export function cartMessage(input: CartMessageInput) {
  const { labels } = input;
  const lines = input.lines.flatMap((line) => [
    `${line.quantity} × ${line.productName}${line.variantName ? ` — ${line.variantName}` : ''} (${line.sku}) — ${line.lineTotal}`,
    line.url,
  ]);
  return [
    labels.greeting,
    '',
    ...lines,
    '',
    `${labels.subtotal}: ${input.subtotal}`,
    labels.deliveryNote,
  ].join('\n');
}
