'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { renderInventoryReport } = require('../lib/inventory_report_pdf');

function fixture(count = 58) {
  const products = Array.from({ length: count }, (_, i) => ({
    product_id: `product-${i}`, name: `Product ${i}`, category_name: 'Beverages',
    state: i % 2 ? 'on_cart' : 'in_inventory', quantity: i + 1,
  }));
  return {
    snapshotAt: '2026-11-29T23:30:00Z', trigger: 'shift_close', operator: 'Jamie Rivera',
    inventory: { customer_id: 'CUST-0001', customer_name: 'Example Customer',
      course_id: 'COURSE-0001', course_name: 'Example Course', timezone: 'America/Los_Angeles',
      products, daily_sales: { total_units: 3, products: [{ product_id: 'product-1', units: 3 }] } },
  };
}

test('representative inventory report fits one page; larger inventory has continuation pages', async () => {
  const first = await renderInventoryReport(fixture());
  assert.equal(first.subarray(0, 5).toString(), '%PDF-');
  assert.equal(first.toString('latin1').match(/\/Type \/Page\b/g).length, 1);
  const large = await renderInventoryReport(fixture(180));
  assert.ok(large.toString('latin1').match(/\/Type \/Page\b/g).length > 1);
});

test('invalid or inconsistent input fails rather than producing a misleading PDF', async () => {
  const value = fixture();
  assert.throws(() => renderInventoryReport({ ...value, snapshotAt: 'invalid' }), /snapshot/);
  assert.throws(() => renderInventoryReport({ ...value, inventory: {
    ...value.inventory, daily_sales: { ...value.inventory.daily_sales, total_units: 9 },
  } }), /reconcile/);
  assert.throws(() => renderInventoryReport({ ...value, operator: '日本' }), /unsupported/);
  assert.throws(() => renderInventoryReport({ ...value, inventory: {
    ...value.inventory, products: [{ ...value.inventory.products[0], quantity: -1 }],
  } }), /product/);
});

test('fallback and sales of no-longer-active items can be rendered', async () => {
  const value = fixture(2);
  value.inventory.daily_sales = { total_units: 5, products: [
    { product_id: 'product-1', units: 3 }, { product_id: 'removed', units: 2 },
  ] };
  assert.equal((await renderInventoryReport({ ...value, trigger: 'fallback', operator: null })).subarray(0, 5).toString(), '%PDF-');
});
