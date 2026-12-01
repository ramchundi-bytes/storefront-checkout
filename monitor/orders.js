// Synthetic orders the monitor places after every deploy: the common shapes of real carts.
export const SYNTHETIC_ORDERS = [
  { id: 'syn-01', items: [{ sku: 'desk-lamp', unitPrice: 4999, quantity: 1 }] },
  { id: 'syn-02', items: [{ sku: 'notebook', unitPrice: 1299, quantity: 3 }] },
  { id: 'syn-03', items: [{ sku: 'ceramic-mug', unitPrice: 1899, quantity: 6 }] },
  { id: 'syn-04', items: [{ sku: 'backpack', unitPrice: 8999, quantity: 1 }, { sku: 'water-bottle', unitPrice: 2499, quantity: 2 }] },
  { id: 'syn-05', items: [{ sku: 'desk-lamp', unitPrice: 4999, quantity: 1 }], promoCode: 'WELCOME10' },
  { id: 'syn-06', items: [{ sku: 'headphones', unitPrice: 12999, quantity: 1 }], promoCode: 'SAVE20' },
  { id: 'syn-07', items: [{ sku: 'notebook', unitPrice: 1299, quantity: 2 }, { sku: 'pen-set', unitPrice: 899, quantity: 1 }], promoCode: 'WELCOME10' },
  { id: 'syn-08', items: [{ sku: 'ceramic-mug', unitPrice: 1899, quantity: 5 }], promoCode: 'SAVE20' },
  { id: 'syn-09', items: [{ sku: 'pen-set', unitPrice: 899, quantity: 1 }], promoCode: 'TAKE15' },
  { id: 'syn-10', items: [{ sku: 'backpack', unitPrice: 8999, quantity: 1 }], promoCode: 'TAKE15' },
  { id: 'syn-11', items: [{ sku: 'water-bottle', unitPrice: 2499, quantity: 1 }], promoCode: 'FREESHIP' },
  { id: 'syn-12', items: [{ sku: 'throw-blanket', unitPrice: 5949, quantity: 2 }], promoCode: 'WELCOME10' },
];
