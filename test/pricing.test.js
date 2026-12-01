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

test('a percentage promo on a price that is not a multiple of 10 still gives whole cents (syn-05)', () => {
  const price = priceOrder({ items: [{ sku: 'desk-lamp', unitPrice: 4999, quantity: 1 }], promoCode: 'WELCOME10' });
  assert.deepEqual(price, { subtotal: 4999, discount: 500, shipping: 695, tax: 399, total: 5593 });
});

test('a 20% promo on a price that is not a multiple of 5 still gives whole cents (syn-06)', () => {
  const price = priceOrder({ items: [{ sku: 'headphones', unitPrice: 12999, quantity: 1 }], promoCode: 'SAVE20' });
  assert.deepEqual(price, { subtotal: 12999, discount: 2600, shipping: 0, tax: 923, total: 11322 });
});

test('percentage promos always produce whole-cent discounts, taxes and totals', () => {
  for (const promoCode of ['WELCOME10', 'SAVE20']) {
    for (let unitPrice = 1; unitPrice <= 20000; unitPrice += 37) {
      for (let quantity = 1; quantity <= 6; quantity += 1) {
        const price = priceOrder({ items: [{ sku: 'x', unitPrice, quantity }], promoCode });
        for (const field of ['discount', 'tax', 'total']) {
          assert.ok(Number.isInteger(price[field]), `${promoCode} ${unitPrice}x${quantity}: ${field}=${price[field]}`);
        }
      }
    }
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
