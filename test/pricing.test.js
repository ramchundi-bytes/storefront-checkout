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

test('a percentage promo on an odd-cent price still totals whole cents', () => {
  // 4999 less 10% is 4499.1 cents: the discount must round to whole cents before tax and total.
  const price = priceOrder({ items: [{ sku: 'desk-lamp', unitPrice: 4999, quantity: 1 }], promoCode: 'WELCOME10' });
  assert.equal(price.discount, 500);
  assert.equal(price.tax, 399);
  assert.equal(price.total, 5593);
});

test('every synthetic monitor order prices to whole cents', async () => {
  const { SYNTHETIC_ORDERS } = await import('../monitor/orders.js');
  for (const order of SYNTHETIC_ORDERS) {
    const price = priceOrder(order);
    for (const [field, value] of Object.entries(price)) {
      assert.ok(Number.isInteger(value), `${order.id} ${field} is ${value}, not whole cents`);
    }
    assert.doesNotThrow(() => checkout(order), `${order.id} should be authorized`);
  }
});
