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

test('percentage promo produces whole cents even with fractional intermediate values', () => {
  // syn-05: desk-lamp $49.99 with WELCOME10 (10% off) should not produce fractional cents
  const price = priceOrder({ items: [{ sku: 'desk-lamp', unitPrice: 4999, quantity: 1 }], promoCode: 'WELCOME10' });
  assert.equal(Number.isInteger(price.total), true, 'total must be a whole number of cents');
  
  // syn-06: headphones $129.99 with SAVE20 (20% off)
  const price2 = priceOrder({ items: [{ sku: 'headphones', unitPrice: 12999, quantity: 1 }], promoCode: 'SAVE20' });
  assert.equal(Number.isInteger(price2.total), true, 'total must be a whole number of cents');
  
  // syn-07: mixed items with WELCOME10
  const price3 = priceOrder({ 
    items: [{ sku: 'notebook', unitPrice: 1299, quantity: 2 }, { sku: 'pen-set', unitPrice: 899, quantity: 1 }], 
    promoCode: 'WELCOME10' 
  });
  assert.equal(Number.isInteger(price3.total), true, 'total must be a whole number of cents');
  
  // syn-12: 2x throw-blanket $59.49 with WELCOME10
  const price4 = priceOrder({ items: [{ sku: 'throw-blanket', unitPrice: 5949, quantity: 2 }], promoCode: 'WELCOME10' });
  assert.equal(Number.isInteger(price4.total), true, 'total must be a whole number of cents');
});
