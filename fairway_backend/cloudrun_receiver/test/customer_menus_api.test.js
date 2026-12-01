'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { FakeFirestore } = require('./fake_firestore');
const { createFairwayHandlers } = require('../index');
const registry = require('../lib/customer_menus');

async function harness() {
  const db = new FakeFirestore();
  const customer = db.collection('customers').doc('customer');
  await customer.set({ customer_name: 'Customer' });
  await customer.collection('courses').doc('course').set({ course_name: 'Course', timezone: 'UTC' });
  await customer.collection('assets').doc('course').set({
    type: 'cart', asset_id: 'course', service_id: 'course', course_id: 'course',
    course_name: 'Course', timezone: 'UTC',
  });
  await customer.collection('services').doc('course').set({
    service_id: 'course', asset_id: 'course', course_id: 'course',
  });
  await db.collection('user_access').doc('admin').set({ schema_version: 3, admin: true, customer_id: null, menu_ids: [], service_ids: [] });
  const { fairwayAdmin } = createFairwayHandlers(db, {
    verifyOperatorToken: async (uid) => ({ uid }),
    firebaseAuth: { getUser: async (uid) => ({ uid, disabled: false, email: `${uid}@example.invalid` }) },
  });
  const request = async (method, path, body, uid = 'admin', query = {}) => {
    const res = {
      statusCode: 0, headers: {},
      set(k, v) { this.headers[k] = v; return this; },
      status(code) { this.statusCode = code; return this; },
      json(value) { this.body = value; return this; },
      send(value) { this.body = value; return this; },
    };
    await fairwayAdmin({ method, path, body, query, get: (name) => name === 'authorization' ? `Bearer ${uid}` : null }, res);
    return res;
  };
  return { db, customer, request };
}

test('new Customer and Cart Course setup provision empty dashboards and canonical public menus', async () => {
  const { db, request } = await harness();
  const createdCustomer = await request('POST', '/api/v1/admin/customers', {
    customer_name: 'New Customer',
    comments: null,
    daily_reports: { enabled: false, recipient_email: null },
  });
  assert.equal(createdCustomer.statusCode, 201);
  const customerId = createdCustomer.body.customer_id;
  let result = await registry.listMenus(db, customerId);
  assert.equal(result.menus.length, 1);
  assert.equal(result.menus[0].name, 'restaurant_menu');
  assert.equal(result.menus[0].type, 'restaurant');
  assert.equal(result.menus[0].public_url.endsWith(`/${customerId.toLowerCase()}_restaurant_menu`), true);

  const emptyProvisioning = await request(
    'POST', `/api/v1/admin/customers/${customerId}/provision-menus`, {}
  );
  assert.equal(emptyProvisioning.statusCode, 200);
  assert.equal(emptyProvisioning.body.status, 'awaiting_cart_asset');
  assert.deepEqual(emptyProvisioning.body.readiness, {
    restaurant_menu: true, cart_inventory: false, cart_menus: false,
  });
  assert.deepEqual(emptyProvisioning.body.missing, ['cart_inventory_asset']);

  const createdCourse = await request('POST', `/api/v1/admin/customers/${customerId}/courses`, {
    course_name: 'New Cart Course',
    timezone: 'America/Los_Angeles',
    comments: null,
    course_location: null,
    service_schedule: null,
    operation_kind: 'cart',
  });
  assert.equal(createdCourse.statusCode, 201);
  result = await registry.listMenus(db, customerId);
  const cartMenu = result.menus.find((menu) => menu.type === 'cart');
  const restaurantMenu = result.menus.find((menu) => menu.type === 'restaurant');
  assert.ok(cartMenu);
  assert.ok(restaurantMenu);
  assert.equal(cartMenu.name, 'cart_menu');
  assert.equal(cartMenu.asset_id, createdCourse.body.course_id);
  assert.equal(cartMenu.public_url.endsWith(`/${customerId.toLowerCase()}_cart_menu`), true);
  assert.equal((await db.collection('customers').doc(customerId)
    .collection('menu_qr_codes').doc(cartMenu.menu_id).get()).exists, true);

  const foreignRestaurant = await request('POST', '/api/v1/admin/customers/customer/menus', {
    name: 'foreign_restaurant', type: 'restaurant',
  });
  assert.equal(foreignRestaurant.statusCode, 201);
  const cartPublic = await request('GET', `/api/v1/public/menus/${cartMenu.slug}`);
  assert.equal(cartPublic.statusCode, 200);
  assert.equal(cartPublic.body.products.length, 0);
  assert.equal(cartPublic.body.restaurant_menu_slug, restaurantMenu.slug);
  const restaurantPublic = await request('GET', `/api/v1/public/menus/${restaurantMenu.slug}`);
  assert.equal(restaurantPublic.statusCode, 200);
  assert.equal(restaurantPublic.body.products.length, 0);

  const secondRestaurant = await request('POST', `/api/v1/admin/customers/${customerId}/menus`, {
    name: 'second_restaurant_menu', type: 'restaurant',
  });
  assert.equal(secondRestaurant.statusCode, 201);
  const ambiguousCartPublic = await request('GET', `/api/v1/public/menus/${cartMenu.slug}`);
  assert.equal(Object.hasOwn(ambiguousCartPublic.body, 'restaurant_menu_slug'), false);
});

test('Admin menu reconciliation is repeatable and preserves inventory, menu settings, and grants', async () => {
  const { db, customer, request } = await harness();
  const product = customer.collection('courses').doc('course')
    .collection('inventory_products').doc('preserved-product');
  await product.set({ name: 'Water', state: 'on_cart', quantity: 8, stock_revision: 4 });
  await customer.collection('assets').doc('course-2').set({
    type: 'cart', asset_id: 'course-2', service_id: 'course-2', course_id: 'course-2',
    course_name: 'Second Cart', timezone: 'UTC',
  });
  await customer.collection('courses').doc('course-2').set({
    course_name: 'Second Cart', timezone: 'UTC',
  });
  await customer.collection('services').doc('course-2').set({
    service_id: 'course-2', asset_id: 'course-2', course_id: 'course-2',
  });
  const existingRestaurant = await request('POST', '/api/v1/admin/customers/customer/menus', {
    name: 'cafe', type: 'restaurant', aliases: ['customer_cafe'], title: 'Cafe',
  });
  assert.equal(existingRestaurant.statusCode, 201);
  const existingCart = await request('POST', '/api/v1/admin/customers/customer/menus', {
    name: 'course_menu', type: 'cart', asset_id: 'course', aliases: ['customer_cart'],
  });
  assert.equal(existingCart.statusCode, 201);
  const menuSettingsBefore = (await registry.listMenus(db, 'customer')).menus;
  await db.collection('user_access').doc('worker').set({
    schema_version: 3, admin: false, customer_id: 'customer', menu_ids: [], service_ids: ['course'],
  });
  const inventoryBefore = (await product.get()).data();
  const grantsBefore = (await db.collection('user_access').doc('worker').get()).data();
  const provisionPath = '/api/v1/admin/customers/customer/provision-menus';
  const denied = await request('POST', provisionPath, {}, 'worker');
  assert.equal(denied.statusCode, 403);
  assert.equal((await registry.listMenus(db, 'customer')).menus.length, 2);

  const first = await request('POST', provisionPath, {});
  assert.equal(first.statusCode, 200);
  assert.equal(first.body.status, 'ready');
  assert.equal(first.body.created.restaurant_menu, null);
  assert.equal(first.body.created.cart_menus.length, 1);
  assert.equal(first.body.readiness.restaurant_menu, true);
  assert.equal(first.body.readiness.cart_menus, true);
  assert.deepEqual(first.body.cart_menus.map((entry) => entry.menu.name).sort(), [
    'cart_menu_course-2', 'course_menu',
  ]);

  const second = await request('POST', provisionPath, {});
  assert.equal(second.statusCode, 200);
  assert.equal(second.body.status, 'ready');
  assert.deepEqual(second.body.created, { restaurant_menu: null, cart_menus: [] });
  assert.deepEqual((await product.get()).data(), inventoryBefore);
  assert.deepEqual((await db.collection('user_access').doc('worker').get()).data(), grantsBefore);
  const menusAfter = (await registry.listMenus(db, 'customer')).menus;
  assert.equal(menusAfter.length, 3);
  assert.deepEqual(menusAfter.filter((menu) =>
    menu.menu_id === existingRestaurant.body.menu.menu_id ||
    menu.menu_id === existingCart.body.menu.menu_id), menuSettingsBefore);
});

test('menu ownership, explicit grants, public aliases, restaurant isolation and archive', async () => {
  const { db, customer, request } = await harness();
  const base = '/api/v1/admin/customers/customer/menus';
  const created = await request('POST', base, {
    name: 'restaurant_menu', type: 'restaurant', aliases: ['restaurant', 'restaurant_menu'],
  });
  assert.equal(created.statusCode, 201);
  const menuId = created.body.menu.menu_id;
  await db.collection('user_access').doc('worker').set({
    schema_version: 3, admin: false, customer_id: 'customer', menu_ids: [menuId], service_ids: [],
  });
  const restaurant = `/api/v1/menus/customers/customer/${menuId}`;
  let response = await request('POST', `${restaurant}/categories`, { name: 'Food' }, 'worker');
  assert.equal(response.statusCode, 201);
  const categoryId = response.body.category_id;
  response = await request('POST', `${restaurant}/products`, {
    name: 'Lunch', category_id: categoryId, subcategory_id: null, description: 'Good',
    brand: null, price: { amount_minor: 1200, currency_code: 'USD' }, state: 'on_menu',
  }, 'worker');
  assert.equal(response.statusCode, 201);
  const productId = response.body.product_id;
  assert.equal((await request('POST', `${restaurant}/products`, {
    name: 'Bad', category_id: categoryId, quantity: 3,
  }, 'worker')).statusCode, 400);
  response = await request('GET', '/api/v1/public/menus/restaurant');
  assert.equal(response.body.type, 'restaurant');
  assert.equal(response.statusCode, 200);
  assert.equal(response.body.products[0].name, 'Lunch');
  assert.equal(response.body.products[0].price.amount_minor, 1200);
  assert.equal(Object.hasOwn(response.body.products[0], 'quantity'), false);
  assert.equal((await request('GET', '/api/v1/inventory/customers/customer/course', null, 'worker')).statusCode, 403);
  response = await request('PATCH', `${restaurant}/products/${productId}`, { state: 'sold_out' }, 'worker');
  assert.equal(response.statusCode, 200);
  assert.equal((await request('GET', '/api/v1/public/menus/restaurant_menu')).body.products.length, 0);
  assert.equal((await request('PATCH', `${base}/${menuId}`, { slug: 'changed' })).statusCode, 400);
  assert.equal((await request('PATCH', `${base}/${menuId}`, { state: 'archived' })).statusCode, 200);
  assert.equal((await request('GET', '/api/v1/public/menus/restaurant')).statusCode, 410);
  assert.equal((await request('POST', base, { name: 'other', type: 'restaurant', aliases: ['restaurant'] })).statusCode, 409);
  assert.equal((await customer.collection('menus').doc(menuId).get()).data().state, 'archived');
});

test('cart grant authorizes old and new paths without service grants and QR encodes permanent URL', async () => {
  const { db, request } = await harness();
  const base = '/api/v1/admin/customers/customer/menus';
  const result = await request('POST', base, {
    name: 'cart_menu', type: 'cart', slug: 'monarchbay_tony_lema_course', aliases: ['monarch-bay'], asset_id: 'course',
  });
  assert.equal(result.statusCode, 201);
  const menuId = result.body.menu.menu_id;
  await db.collection('user_access').doc('worker').set({
    schema_version: 3, admin: false, customer_id: 'customer', menu_ids: [menuId], service_ids: [],
  });
  for (const prefix of ['courses', 'customers']) {
    const response = await request('GET', `/api/v1/inventory/${prefix}/customer/course`, null, 'worker');
    assert.equal(response.statusCode, 200);
    assert.equal(response.body.course_id, 'course');
  }
  const qr = await request('GET', `${base}/${menuId}/qr`, null, 'admin', { format: 'png' });
  assert.equal(qr.statusCode, 200);
  assert.equal(qr.headers['Content-Type'], 'image/png');
  assert.equal((await request('GET', '/api/v1/public/menus/monarch-bay')).statusCode, 200);
});

test('administrative registration preserves all existing cart records and permanent URL mappings', async () => {
  const { db, customer, request } = await harness();
  const course = customer.collection('courses').doc('course');
  await course.collection('inventory_products').doc('stable-product').set({
    name: 'Water', category_name: 'Drinks', state: 'on_cart', quantity: 7, stock_revision: 12,
  });
  await course.collection('inventory_shifts').doc('stable-shift').set({ status: 'active', actor_uid: 'worker' });
  await course.collection('inventory_events').doc('stable-event').set({ quantity: 2, actor_uid: 'worker' });
  await db.collection('public_menu_slugs').doc('monarch-bay').set({
    customer_id: 'customer', course_id: 'course',
  });
  const before = [...db._docs].filter(([path]) => path.startsWith(course.path));
  await registry.registerCustomerAssets(db, 'customer', 'admin');
  assert.deepEqual([...db._docs].filter(([path]) => path.startsWith(course.path)), before);
  assert.equal((await registry.registerCustomerAssets(db, 'customer', 'admin')).registered, 0);
  const created = await request('POST', '/api/v1/admin/customers/customer/menus', {
    name: 'cart_menu', type: 'cart', asset_id: 'course',
    slug: 'monarchbay_tony_lema_course', aliases: ['monarch-bay'],
  });
  assert.equal(created.statusCode, 201);
  const menuId = created.body.menu.menu_id;
  await db.collection('user_access').doc('worker').set({
    schema_version: 3, admin: false, customer_id: 'customer', menu_ids: [menuId], service_ids: [],
  });
  const inventory = await request('GET', '/api/v1/inventory/customers/customer/course', null, 'worker');
  assert.equal(inventory.body.products[0].product_id, 'stable-product');
  assert.equal(inventory.body.products[0].quantity, 7);
  assert.equal(inventory.body.products[0].stock_revision, 12);
  assert.deepEqual([...db._docs].filter(([path]) => path.startsWith(course.path)), before);
  const publicMenu = await request('GET', '/api/v1/public/menus/monarch-bay');
  assert.equal(publicMenu.body.type, 'cart', 'the shared template distinguishes cart menus by registered type');
  assert.equal(publicMenu.body.products[0].name, 'Water');
  assert.equal(Object.hasOwn(publicMenu.body.products[0], 'quantity'), false);
  assert.equal((await customer.collection('menu_qr_codes').doc(menuId).get()).data().menu_id, menuId);
  const bootstrap = await request('GET', '/api/v1/inventory/bootstrap', null, 'worker');
  assert.equal(bootstrap.body.courses[0].course_id, 'course', 'menu grant is independent of services');
});

test('Customer menu names are unique even after archive and cannot consume another cart URL', async () => {
  const { request } = await harness();
  const base = '/api/v1/admin/customers/customer/menus';
  const first = await request('POST', base, { name: 'restaurant_menu', type: 'restaurant' });
  assert.equal(first.statusCode, 201);
  assert.equal((await request('POST', base, {
    name: 'restaurant_menu', type: 'restaurant',
  })).statusCode, 409);
  await request('PATCH', `${base}/${first.body.menu.menu_id}`, { state: 'archived' });
  assert.equal((await request('POST', base, {
    name: 'restaurant_menu', type: 'restaurant',
  })).statusCode, 409);
});

test('renames derive the current URL from the sole menu name and permanently preserve every earlier URL', async () => {
  const { request } = await harness();
  const base = '/api/v1/admin/customers/customer/menus';
  const created = await request('POST', base, { name: 'restaurant_menu', type: 'restaurant' });
  assert.equal(created.statusCode, 201);
  const menuId = created.body.menu.menu_id;
  assert.equal(created.body.menu.public_url, `https://${process.env.FAIRWAY_GCP_PROJECT}.web.app/cartmenus/customer_restaurant_menu`);
  const renamed = await request('PATCH', `${base}/${menuId}`, { name: 'bistro_menu' });
  assert.equal(renamed.statusCode, 200);
  assert.equal(renamed.body.menu.public_url, `https://${process.env.FAIRWAY_GCP_PROJECT}.web.app/cartmenus/customer_bistro_menu`);
  assert.deepEqual(renamed.body.menu.aliases, ['customer_restaurant_menu']);
  for (const slug of ['customer_restaurant_menu', 'customer_bistro_menu']) {
    const response = await request('GET', `/api/v1/public/menus/${slug}`);
    assert.equal(response.statusCode, 200);
    assert.equal(response.body.menu_id, menuId);
    assert.equal(response.body.name, 'bistro_menu');
  }
  assert.equal((await request('POST', base, { name: 'restaurant_menu', type: 'restaurant' })).statusCode, 409);
  assert.equal((await request('PATCH', `${base}/${menuId}`, { aliases: [] })).statusCode, 409);
  const back = await request('PATCH', `${base}/${menuId}`, { name: 'restaurant_menu' });
  assert.equal(back.statusCode, 200);
  assert.deepEqual(back.body.menu.aliases, ['customer_bistro_menu']);
  assert.equal((await request('GET', `${base}/${menuId}/qr`, null, 'admin', { format: 'png' })).statusCode, 200);
});

test('completed Customer cutover denies legacy authorization and prevents old Admin clients recreating it', async () => {
  const { db, customer, request } = await harness();
  await customer.update({ authorization_schema_version: 3 });
  const legacy = { schema_version: 2, admin: false, customer_id: 'customer', course_ids: ['course'] };
  await db.collection('user_access').doc('legacy').set(legacy);
  assert.equal((await request('GET', '/api/v1/inventory/courses/customer/course', null, 'legacy')).statusCode, 403);
  const changed = await request('PUT', '/api/v1/admin/users/legacy/access', {
    admin: false, customer_id: 'customer', course_ids: [],
  });
  assert.equal(changed.statusCode, 400);
  assert.equal(changed.body.error, 'schema3_update_required');
  assert.deepEqual((await db.collection('user_access').doc('legacy').get()).data(), legacy);
});
