// Synthetic checkout monitor: places a fixed set of orders and reports the ones that fail.
// Exit code 1 when any order fails, with a report an on-call person (or agent) can act on.
import { checkout } from '../src/checkout.js';
import { SYNTHETIC_ORDERS } from './orders.js';

const failures = [];
for (const order of SYNTHETIC_ORDERS) {
  try {
    checkout(order);
  } catch (error) {
    failures.push({ order, message: error.message });
  }
}

const total = SYNTHETIC_ORDERS.length;
if (failures.length === 0) {
  console.log(`[OK] Synthetic checkout: ${total} of ${total} orders completed.`);
  process.exit(0);
}

const rate = Math.round((failures.length / total) * 100);
console.log(`[Triggered] Checkout error rate is ${rate}% (threshold 2%) on storefront-checkout, env:production`);
console.log(`Monitor: synthetic checkout. ${failures.length} of ${total} synthetic orders failed.`);
console.log('');
console.log('Failing orders:');
for (const { order, message } of failures) {
  const cart = order.items.map((item) => `${item.quantity} x ${item.sku} @ ${item.unitPrice}`).join(', ');
  console.log(`- ${order.id}: [${cart}] promo=${order.promoCode ?? 'none'} -> ${message}`);
}
console.log('');
console.log('Orders that completed: ' + SYNTHETIC_ORDERS.filter((o) => !failures.some((f) => f.order === o)).map((o) => o.id).join(', '));
process.exit(1);
