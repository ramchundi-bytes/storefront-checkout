// Pricing for a storefront order. All money is in whole cents.

export const TAX_RATE = 0.08875;
export const SHIPPING_CENTS = 695;
export const FREE_SHIPPING_FROM_CENTS = 7500;
export const BULK_QUANTITY = 5;
export const BULK_RATE = 0.05;

export const PROMOS = {
  WELCOME10: { type: 'percent', value: 10 },
  SAVE20: { type: 'percent', value: 20 },
  TAKE15: { type: 'fixed', value: 1500 },
  FREESHIP: { type: 'shipping' },
};

/** The price of one line, with the bulk discount for five or more of the same item. */
function linePrice(item) {
  const full = item.unitPrice * item.quantity;
  const bulk = item.quantity >= BULK_QUANTITY ? Math.round(full * BULK_RATE) : 0;
  return { full, bulk };
}

/** What a promo code takes off the discounted subtotal. Rounded once, with the order's totals. */
function promoDiscount(promo, amount) {
  if (!promo) return 0;
  if (promo.type === 'percent') return Math.round((amount * promo.value) / 100);
  if (promo.type === 'fixed') return Math.min(promo.value, amount);
  return 0;
}

/**
 * Prices an order: { items: [{ sku, unitPrice, quantity }], promoCode? }.
 * Returns subtotal, discount, shipping, tax and total, each in cents.
 */
export function priceOrder(order) {
  if (!order || !Array.isArray(order.items) || order.items.length === 0) {
    throw new Error('order has no items');
  }
  const promo = order.promoCode ? PROMOS[order.promoCode] : null;
  if (order.promoCode && !promo) throw new Error(`unknown promo code ${order.promoCode}`);

  let subtotal = 0;
  let bulk = 0;
  for (const item of order.items) {
    if (!Number.isInteger(item.unitPrice) || item.unitPrice < 0) throw new Error(`bad price for ${item.sku}`);
    if (!Number.isInteger(item.quantity) || item.quantity < 1) throw new Error(`bad quantity for ${item.sku}`);
    const line = linePrice(item);
    subtotal += line.full;
    bulk += line.bulk;
  }

  const afterBulk = subtotal - bulk;
  const promoOff = promoDiscount(promo, afterBulk);
  const discount = bulk + promoOff;
  const taxable = subtotal - discount;
  const freeShipping = promo?.type === 'shipping' || taxable >= FREE_SHIPPING_FROM_CENTS;
  const shipping = freeShipping ? 0 : SHIPPING_CENTS;
  const tax = Math.round(taxable * TAX_RATE);
  const total = taxable + shipping + tax;

  return { subtotal, discount: Math.round(discount), shipping, tax, total };
}
