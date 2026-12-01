import { priceOrder } from './pricing.js';

/** The payment provider takes a positive whole number of cents and nothing else. */
export function authorizePayment(amount) {
  if (!Number.isInteger(amount) || amount <= 0) {
    throw new Error(`payment declined: amount ${amount} is not a whole number of cents`);
  }
  return { authorized: true, amount };
}

/** Prices an order and authorizes its payment. Throws when the payment is declined. */
export function checkout(order) {
  const price = priceOrder(order);
  const payment = authorizePayment(price.total);
  return { orderId: order.id ?? null, ...price, payment };
}
