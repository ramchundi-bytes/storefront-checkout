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

test('a WELCOME10 percent discount on a non-round price stays whole cents (synthetic order syn-05)', () => {
  const price = priceOrder({ items: [{ sku: 'desk-lamp', unitPrice: 4999, quantity: 1 }], promoCode: 'WELCOME10' });
  assert.equal(price.discount, 500);
  assert.equal(price.total, 5593);
  assert.ok(Number.isInteger(price.total));
});

test('a SAVE20 percent discount on a non-round price stays whole cents (synthetic order syn-06)', () => {
  const price = priceOrder({ items: [{ sku: 'headphones', unitPrice: 12999, quantity: 1 }], promoCode: 'SAVE20' });
  assert.equal(price.discount, 2600);
  assert.equal(price.total, 11322);
  assert.ok(Number.isInteger(price.total));
});

test('percent promos always produce whole-cent discount, tax and total', () => {
  for (const promoCode of ['WELCOME10', 'SAVE20']) {
    for (let unitPrice = 1; unitPrice <= 20001; unitPrice += 97) {
      for (const quantity of [1, 2, 3, 5, 7]) {
        const price = priceOrder({ items: [{ sku: 'x', unitPrice, quantity }], promoCode });
        assert.ok(Number.isInteger(price.discount), `${promoCode} discount ${price.discount} for ${unitPrice} x ${quantity}`);
        assert.ok(Number.isInteger(price.tax), `${promoCode} tax ${price.tax} for ${unitPrice} x ${quantity}`);
        assert.ok(Number.isInteger(price.total), `${promoCode} total ${price.total} for ${unitPrice} x ${quantity}`);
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
