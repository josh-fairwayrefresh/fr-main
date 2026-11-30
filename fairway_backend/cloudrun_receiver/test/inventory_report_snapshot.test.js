'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { FakeFirestore } = require('./fake_firestore');
const { Timestamp } = require('@google-cloud/firestore');
const { inventoryReportSnapshot } = require('../lib/inventory');
process.env.FAIRWAY_OPERATIONAL_STORAGE = 'customer';

async function fixture() {
  const db = new FakeFirestore();
  const customer = db.collection('customers').doc('CUST-0001');
  await customer.set({ customer_name: 'Customer', operational_storage: { state: 'customer' } });
  await customer.collection('services').doc('cart').set({
    service_id: 'cart', asset_id: 'cart-asset', course_id: 'course-a',
    course_name: 'Course', timezone: 'America/Los_Angeles',
  });
  const asset = customer.collection('assets').doc('cart-asset');
  await asset.set({ type: 'cart', service_id: 'cart' });
  await asset.collection('inventory_products').doc('water').set({
    name: 'Water', category_name: 'Drinks', state: 'on_cart', quantity: 5,
  });
  await asset.collection('inventory_products').doc('old').set({
    name: 'Archived', category_name: 'Drinks', state: 'in_inventory', quantity: 9, archived: true,
  });
  const events = asset.collection('inventory_events');
  await events.doc('today').set({ action: 'sale', product_id: 'water', product_name: 'Water',
    units: 2, created_at: new Date('2026-11-29T23:00:00Z') });
  await events.doc('after').set({ action: 'sale', product_id: 'water', product_name: 'Water',
    units: 4, created_at: new Date('2026-11-30T01:00:00Z') });
  await events.doc('yesterday').set({ action: 'sale', product_id: 'water', product_name: 'Water',
    units: 8, created_at: new Date('2026-11-29T07:00:00Z') });
  return { db, asset };
}

test('snapshot uses an explicit historical transaction and Customer service/asset boundary', async () => {
  const { db } = await fixture();
  const run = db.runTransaction.bind(db);
  let options;
  db.runTransaction = (fn, value) => { options = value; return run(fn); };
  const asOf = new Date('2026-11-30T00:30:00Z');
  const result = await inventoryReportSnapshot(db, 'CUST-0001', 'cart', asOf);
  assert.equal(options.readOnly, true);
  assert.equal(options.readTime.toDate().toISOString(), asOf.toISOString());
  assert.equal(result.customer_name, 'Customer');
  assert.equal(result.course_name, 'Course');
  assert.deepEqual(result.products.map(product => product.product_id), ['water']);
  assert.deepEqual(result.daily_sales, { local_date: '2026-11-29', total_units: 2,
    products: [{ product_id: 'water', name: 'Water', units: 2 }] });
});

test('snapshot preserves sub-millisecond Firestore read time', async () => {
  const { db } = await fixture();
  const run = db.runTransaction.bind(db);
  let readTime;
  db.runTransaction = (fn, options) => { readTime = options.readTime; return run(fn); };
  const asOf = new Timestamp(1795998600, 123456000);
  await inventoryReportSnapshot(db, 'CUST-0001', 'cart', asOf);
  assert.equal(readTime.seconds, asOf.seconds);
  assert.equal(readTime.nanoseconds, 123456000);
});

test('close-out report keeps the recorded local day when its committed snapshot crosses midnight', async () => {
  const { db } = await fixture();
  const asOf = new Date('2026-11-30T08:00:00Z');
  const result = await inventoryReportSnapshot(db, 'CUST-0001', 'cart', asOf, '2026-11-29');
  assert.equal(result.daily_sales.local_date, '2026-11-29');
  assert.equal(result.daily_sales.total_units, 6);
});

test('snapshot rejects cross-service assets, missing services and invalid times', async () => {
  const { db, asset } = await fixture();
  await assert.rejects(inventoryReportSnapshot(db, 'CUST-0001', 'other', new Date()), /service and timezone/);
  await asset.update({ service_id: 'other' });
  await assert.rejects(inventoryReportSnapshot(db, 'CUST-0001', 'cart', new Date()), /does not match/);
  await assert.rejects(inventoryReportSnapshot(db, 'CUST-0001', 'cart', new Date('invalid')), /valid inventory snapshot/);
});
