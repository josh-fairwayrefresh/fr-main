'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { FakeFirestore } = require('./fake_firestore');
const { createFairwayHandlers } = require('../index');

const storageMode = process.env.FAIRWAY_OPERATIONAL_STORAGE || 'customer';
const customerPath = (customerId) => `customers/${customerId}`;
const coursePath = (customerId, courseId) => `${customerPath(customerId)}/courses/${courseId}`;
const servicePath = (customerId, serviceId) => `${customerPath(customerId)}/services/${serviceId}`;
const registerPath = (customerId, courseId) =>
  `/api/v1/admin/customers/${customerId}/courses/${courseId}/qr-bays`;

async function harness() {
  const db = new FakeFirestore();
  for (const customerId of ['CUST-0002', 'CUST-0003']) {
    await db.doc(customerPath(customerId)).set({
      customer_name: customerId === 'CUST-0002' ? 'Placeholder Hills' : 'Second Customer',
      ...(storageMode === 'customer' ? {
        authorization_schema_version: 3,
        operational_storage: { state: 'customer' },
      } : {}),
    });
    await db.doc(coursePath(customerId, 'COURSE-0001')).set({
      course_name: 'North Range',
      operation_kind: 'driving_range',
      timezone: 'America/Los_Angeles',
      ...(storageMode === 'legacy' ? { service_suspension: { suspended_at: new Date() } } : {}),
    });
    if (storageMode === 'customer') {
      await db.doc(servicePath(customerId, 'COURSE-0001')).set({
        service_id: 'COURSE-0001',
        course_id: 'COURSE-0001',
        course_name: 'North Range',
        operation_kind: 'driving_range',
        timezone: 'America/Los_Angeles',
        service_suspension: { suspended_at: new Date() },
      });
    }
  }
  await db.doc(customerPath('CUST-0002') + '/courses/COURSE-0002').set({
    course_name: 'Active Range',
    operation_kind: 'driving_range',
    timezone: 'America/Los_Angeles',
    ...(storageMode === 'legacy' ? { service_suspension: null } : {}),
  });
  if (storageMode === 'customer') {
    await db.doc(servicePath('CUST-0002', 'COURSE-0002')).set({
      service_id: 'COURSE-0002',
      course_id: 'COURSE-0002',
      course_name: 'Active Range',
      operation_kind: 'driving_range',
      timezone: 'America/Los_Angeles',
      service_suspension: null,
    });
  }
  await db.doc('user_access/admin').set({
    schema_version: 3, admin: true, customer_id: null, menu_ids: [], service_ids: [],
  });

  const { fairwayAdmin } = createFairwayHandlers(db, {
    verifyOperatorToken: async (uid) => ({ uid }),
    firebaseAuth: { getUser: async (uid) => ({ uid, disabled: false, email: `${uid}@example.invalid` }) },
  });
  const request = async (method, path, body) => {
    const response = {
      statusCode: 0,
      headers: {},
      set(name, value) { this.headers[name] = value; return this; },
      status(value) { this.statusCode = value; return this; },
      json(value) { this.body = value; return this; },
      send(value) { this.body = value; return this; },
    };
    await fairwayAdmin({
      method, path, body, query: {},
      get: (name) => name === 'authorization' ? 'Bearer admin' : null,
    }, response);
    return response;
  };
  return { db, request };
}

for (const mode of ['legacy', 'customer']) {
  test(`Admin provisions a permanent configurable QR register and signs in ${mode} storage`, {
    skip: storageMode !== mode,
  }, async () => {
    const { request } = await harness();
    const route = registerPath('CUST-0002', 'COURSE-0001');
    const initial = await request('GET', route);
    assert.equal(initial.statusCode, 200);
    assert.equal(initial.body.bay_count, 0);
    assert.equal(initial.body.service_suspended, true);

    assert.equal((await request('POST', route, { bay_count: 0 })).statusCode, 400);
    assert.equal((await request('POST', route, { bay_count: 251 })).statusCode, 400);
    assert.equal((await request('POST', route, { bay_count: 2, bays: [] })).statusCode, 400);
    const created = await request('POST', route, { bay_count: 4 });
    assert.equal(created.statusCode, 200);
    assert.equal(created.body.bay_count, 4);
    assert.equal(created.body.bays.length, 8);
    assert.deepEqual(created.body.bays.map(({ bay_number, bay_side }) => [bay_number, bay_side]), [
      [1, 'A'], [1, 'B'], [2, 'A'], [2, 'B'],
      [3, 'A'], [3, 'B'], [4, 'A'], [4, 'B'],
    ]);
    if (mode === 'customer') {
      assert.ok(created.body.bays.every((bay) => bay.service_id === 'COURSE-0001'));
    }

    const retry = await request('POST', route, { bay_count: 4 });
    assert.deepEqual(retry.body.bays.map((bay) => bay.id), created.body.bays.map((bay) => bay.id));
    assert.equal((await request('POST', route, { bay_count: 3 })).statusCode, 409);

    const pdf = await request('GET', `${route}/signs.pdf`);
    assert.equal(pdf.statusCode, 200);
    assert.equal(pdf.headers['Content-Type'], 'application/pdf');
    assert.equal(pdf.headers['Cache-Control'], 'no-store');
    assert.equal((pdf.body.toString('latin1').match(/\/Type \/Page\b/g) || []).length, 4);
  });

  test(`QR provisioning is scoped by Customer as well as Course in ${mode} storage`, {
    skip: storageMode !== mode,
  }, async () => {
    const { request } = await harness();
    const first = await request('POST', registerPath('CUST-0002', 'COURSE-0001'), { bay_count: 2 });
    const second = await request('POST', registerPath('CUST-0003', 'COURSE-0001'), { bay_count: 2 });
    assert.equal(first.statusCode, 200);
    assert.equal(second.statusCode, 200);
    assert.notDeepEqual(first.body.bays.map((bay) => bay.id), second.body.bays.map((bay) => bay.id));
  });
}

test('QR provisioning requires a suspended Driving Range service', async () => {
  const { request } = await harness();
  assert.equal((await request('GET', registerPath('CUST-0002', 'COURSE-0002'))).body.service_suspended, false);
  const response = await request('POST', registerPath('CUST-0002', 'COURSE-0002'), { bay_count: 1 });
  assert.equal(response.statusCode, 409);
  assert.match(response.body.error, /Suspend/);
});
