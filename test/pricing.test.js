import { test } from 'node:test';
import assert from 'node:assert/strict';
import { priceOrder } from '../src/pricing.js';
import { checkout } from '../src/checkout.js';

test('prices a single item with shipping and tax', () => {
  const price = priceOrder({ items: [{ sku: 'mug', unitPrice: 2000, quantity: 1 }] });
  assert.deepEqual(price, { subtotal: 2000, discount: 0, shipping: 695, tax: 178, total: 2873 });
});

test('ships free from $75', () => {
  const price = priceOrder({ items: [{ sku: 'lamp', unitPrice: 8000, quantity: 1 }] });
  assert.equal(price.shipping, 0);
  assert.equal(price.total, 8710);
});

test('takes 5% off a line of five or more', () => {
  const price = priceOrder({ items: [{ sku: 'mug', unitPrice: 2000, quantity: 5 }] });
  assert.equal(price.discount, 500);
  assert.equal(price.total, 9500 + 843);
});

test('applies a percentage promo code', () => {
  const price = priceOrder({ items: [{ sku: 'lamp', unitPrice: 5000, quantity: 1 }], promoCode: 'WELCOME10' });
  assert.equal(price.discount, 500);
  assert.equal(price.total, 4500 + 695 + 399);
});

test('a percentage promo on a price that is not a multiple of 10 gives whole cents', () => {
  // 10% of 4999 is 499.9 cents. The discount is rounded before it sets the taxable amount, so the total is whole cents.
  const price = priceOrder({ items: [{ sku: 'desk-lamp', unitPrice: 4999, quantity: 1 }], promoCode: 'WELCOME10' });
  assert.equal(price.discount, 500);
  assert.equal(price.total, 4499 + 695 + 399);
  assert.ok(Number.isInteger(price.total));
});

test('synthetic orders that failed in production now total whole cents', () => {
  // syn-05, syn-06, syn-07 and syn-12 were declined at 5593.1, 11322.2, 4121.3 and 11658.2.
  const cases = [
    { items: [{ sku: 'desk-lamp', unitPrice: 4999, quantity: 1 }], promoCode: 'WELCOME10' }, // syn-05
    { items: [{ sku: 'headphones', unitPrice: 12999, quantity: 1 }], promoCode: 'SAVE20' }, // syn-06
    { items: [{ sku: 'notebook', unitPrice: 1299, quantity: 2 }, { sku: 'pen-set', unitPrice: 899, quantity: 1 }], promoCode: 'WELCOME10' }, // syn-07
    { items: [{ sku: 'throw-blanket', unitPrice: 5949, quantity: 2 }], promoCode: 'WELCOME10' }, // syn-12
  ];
  const totals = cases.map((order) => priceOrder(order).total);
  assert.deepEqual(totals, [5593, 11322, 4121, 11658]);
  for (const order of cases) assert.ok(Number.isInteger(checkout(order).payment.amount));
});

test('a passing promo order is unchanged', () => {
  // syn-08 was already whole cents: 9495 - 2279 off, 695 shipping, 640 tax.
  const price = priceOrder({ items: [{ sku: 'ceramic-mug', unitPrice: 1899, quantity: 5 }], promoCode: 'SAVE20' });
  assert.deepEqual(price, { subtotal: 9495, discount: 2279, shipping: 695, tax: 640, total: 8551 });
});

test('every synthetic monitor order is priced in whole cents', async () => {
  const { SYNTHETIC_ORDERS } = await import('../monitor/orders.js');
  for (const order of SYNTHETIC_ORDERS) {
    const price = priceOrder(order);
    for (const field of ['subtotal', 'discount', 'shipping', 'tax', 'total']) {
      assert.ok(Number.isInteger(price[field]), `${order.id} ${field} is ${price[field]}`);
    }
    assert.ok(Number.isInteger(checkout(order).payment.amount), `${order.id} payment amount`);
  }
});

test('a fixed promo never takes more than the order is worth', () => {
  const price = priceOrder({ items: [{ sku: 'pen', unitPrice: 1000, quantity: 1 }], promoCode: 'TAKE15' });
  assert.equal(price.discount, 1000);
  assert.equal(price.total, 695);
});

test('FREESHIP removes shipping', () => {
  const price = priceOrder({ items: [{ sku: 'mug', unitPrice: 2000, quantity: 1 }], promoCode: 'FREESHIP' });
  assert.equal(price.shipping, 0);
});

test('rejects an unknown promo code and an empty order', () => {
  assert.throws(() => priceOrder({ items: [{ sku: 'mug', unitPrice: 2000, quantity: 1 }], promoCode: 'NOPE' }), /unknown promo/);
  assert.throws(() => priceOrder({ items: [] }), /no items/);
});

test('checkout authorizes the order total', () => {
  const result = checkout({ id: 'o-1', items: [{ sku: 'mug', unitPrice: 2000, quantity: 2 }] });
  assert.equal(result.payment.authorized, true);
  assert.equal(result.payment.amount, result.total);
});
