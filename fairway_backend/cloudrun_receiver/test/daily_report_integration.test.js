'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { Timestamp } = require('@google-cloud/firestore');
const { FakeFirestore } = require('./fake_firestore');
const { prepareCloseoutReport, writeCloseoutReport, enqueueFallback, enqueueDueFallbacks,
  COLLECTION, tenPm, dayRef } = require('../lib/daily_report_outbox');
const { captureDailyReport } = require('../lib/daily_report_snapshot');
const { deliveryAttachments } = require('../lib/daily_report_store');
const { runControlledReportValidation, COLLECTION: VALIDATION_COLLECTION } =
  require('../lib/daily_report_validation');
const { LEASE_MS } = require('../lib/daily_report_delivery');
const { runDailyReportTick, durableAlert } = require('../lib/daily_report_worker');
const { createDailyReportsHandler } = require('../daily_reports');
const { closeShift, selectShift } = require('../lib/inventory');
const { SENDER, SUBJECT, BODY } = require('../lib/daily_report_mail');
process.env.FAIRWAY_OPERATIONAL_STORAGE = 'customer';

const at = new Date('2026-11-30T00:30:12.123Z');

class HistoricalFirestore extends FakeFirestore {
  checkpoint(timestamp) {
    this.versions ||= [];
    this.versions.push({ timestamp, docs: new Map(this._docs) });
  }
  async runTransaction(callback, options) {
    if (!options?.readOnly) return super.runTransaction(callback);
    const instant = options.readTime.toMillis();
    const version = this.versions?.filter(item => item.timestamp.toMillis() <= instant).at(-1);
    if (!version) throw new Error('No historical version in test database');
    const db = new FakeFirestore();
    db._docs = new Map(version.docs);
    const get = ref => {
      if (ref.collectionPath) {
        const query = new ref.constructor(db, ref.collectionPath, ref.filters, ref.limitCount, ref.ordering, ref.selectedFields);
        return query.get();
      }
      if (typeof ref.doc === 'function') return db.collection(ref.path).get();
      return db.doc(ref.path).get();
    };
    return callback({ get, set: () => { throw new Error('Historical read attempted a write'); } });
  }
}

async function fixture(Db = FakeFirestore) {
  const db = new Db();
  const parent = db.collection('customers').doc('CUST-0001');
  await parent.set({ customer_name: 'Customer at close', operational_storage: { state: 'customer' },
    daily_reports: { enabled: true, recipient_email: 'director@example.org' },
    daily_reports_enabled_at: new Date(at.getTime() - 60000) });
  await parent.collection('services').doc('cart').set({ service_id: 'cart', asset_id: 'asset',
    course_id: 'course', course_name: 'Course', timezone: 'America/Los_Angeles' });
  await parent.collection('courses').doc('course').set({ course_location: {
    latitude: 37, longitude: -122,
  } });
  await parent.collection('courses').doc('course').collection('weather_days').doc('2026-11-29').set({
    avg_f: 65, precipitation_to_1730_in: 0, latitude: 37, longitude: -122,
  });
  const asset = parent.collection('assets').doc('asset');
  await asset.set({ type: 'cart', service_id: 'cart', course_name: 'Course' });
  await asset.collection('inventory_products').doc('water').set({
    name: 'Water', category_name: 'Drinks', state: 'on_cart', quantity: 7,
  });
  await asset.collection('inventory_events').doc('sale').set({
    action: 'sale', product_id: 'water', product_name: 'Water', units: 3, created_at: new Date(at.getTime() - 1000),
  });
  await asset.collection('inventory_shift_closures').doc('close').set({
    amount_minor: 78600, currency_code: 'USD', closed_at: new Date(at.getTime() - 10),
  });
  await db.collection('requests').doc('included').set({ customer_id: 'CUST-0001', course_id: 'course',
    service_id: 'cart', device_id: 'FRB-0001', source: 'nrf9151', event_type: 'button_press', device_label: 'Hole 1',
    received_at: new Date(at.getTime() - 1000), completed_at: new Date(at.getTime() - 500), status: 'completed' });
  await db.collection('requests').doc('other-customer').set({ customer_id: 'CUST-0002', service_id: 'cart',
    source: 'nrf9151', event_type: 'button_press', received_at: at, completed_at: at, status: 'completed' });
  await db.collection('requests').doc('other-service').set({ customer_id: 'CUST-0001', course_id: 'course',
    device_id: 'FRB-0002', service_id: 'another-cart', source: 'nrf9151', event_type: 'button_press',
    received_at: new Date(at.getTime() - 1000), completed_at: new Date(at.getTime() - 500), status: 'completed' });
  return { db, parent, asset };
}

function memoryStore() {
  const entries = new Map();
  return { load: async (job, key) => entries.get(key) || null,
    save: async (job, key, value) => { if (!entries.has(key)) entries.set(key, JSON.parse(JSON.stringify(value))); } };
}

test('historical capture keeps inventory, requests, sales, names and weather at one boundary after later mutations', async () => {
  const { db, parent, asset } = await fixture(HistoricalFirestore);
  const timestamp = Timestamp.fromDate(at);
  db.checkpoint(timestamp);
  await parent.update({ customer_name: 'Changed later' });
  await asset.collection('inventory_products').doc('water').update({ quantity: 1, name: 'Changed water' });
  await asset.collection('inventory_shift_closures').doc('later').set({ amount_minor: 10000, closed_at: new Date(at.getTime() + 1000) });
  await db.collection('requests').doc('included').update({ reporting_state: 'excluded' });
  await parent.collection('courses').doc('course').collection('weather_days').doc('2026-11-29').update({ avg_f: 99 });
  db.checkpoint(Timestamp.fromDate(new Date(at.getTime() + 1000)));
  const job = { customer_id: 'CUST-0001', service_id: 'cart', local_date: '2026-11-29',
    snapshot_seconds: timestamp.seconds, snapshot_nanos: timestamp.nanoseconds,
    trigger: 'shift_close', operator_name: 'Jamie' };
  const snapshot = await captureDailyReport(db, job);
  assert.equal(snapshot.inventory.products[0].quantity, 7);
  assert.equal(snapshot.inventory.products[0].name, 'Water');
  assert.equal(snapshot.performance.customer.customer_name, 'Customer at close');
  assert.equal(snapshot.performance.totals.completed, 1);
  assert.equal(snapshot.performance.days[0].sales_minor, 78600);
  assert.equal(snapshot.performance.days[0].weather.avg_f, 65);
  const store = memoryStore();
  const first = await deliveryAttachments(db, store, job, 'one', { now: new Date(at.getTime() + 30000) });
  const retry = await deliveryAttachments(db, store, job, 'one', {
    now: new Date(at.getTime() + 2 * 86400000), capture: async () => { throw new Error('Must not recapture'); },
  });
  assert.equal(first.inventoryPdf.subarray(0, 5).toString(), '%PDF-');
  assert.equal(retry.performancePdf.subarray(0, 5).toString(), '%PDF-');
  assert.equal((await store.load(job, 'one')).report.inventory.products[0].quantity, 7);
});

test('fallback identifies the active Cart Operator from the historical shift snapshot', async () => {
  const { db, asset } = await fixture(HistoricalFirestore);
  const shift = asset.collection('inventory_shifts').doc('open');
  await shift.set({ status: 'active', staff_name: 'Jamie' });
  const boundary = Timestamp.fromDate(tenPm('2026-11-29', 'America/Los_Angeles'));
  db.checkpoint(boundary);
  await shift.update({ status: 'closed', staff_name: 'Changed later' });
  const snapshot = await captureDailyReport(db, { customer_id: 'CUST-0001', service_id: 'cart',
    local_date: '2026-11-29', trigger: 'fallback', operator_name: null,
    snapshot_seconds: boundary.seconds, snapshot_nanos: boundary.nanoseconds });
  assert.equal(snapshot.operator, 'Jamie');
});

test('multiple closeout events produce separate jobs but suppress fallback even while delivery awaits retry', async () => {
  const { db } = await fixture();
  for (const shiftId of ['first', 'second']) {
    await db.runTransaction(async transaction => {
      const plan = await prepareCloseoutReport(db, transaction, { customerId: 'CUST-0001', assetId: 'asset',
        shiftId, operator: 'Jamie', clock: () => at });
      writeCloseoutReport(transaction, plan);
    });
  }
  assert.equal((await db.collection(COLLECTION).get()).size, 2);
  assert.equal(await enqueueFallback(db, 'CUST-0001', 'cart', tenPm('2026-11-29', 'America/Los_Angeles')), false);
  await db.runTransaction(async transaction => {
    assert.equal(await prepareCloseoutReport(db, transaction, { customerId: 'CUST-0001', assetId: 'asset',
      shiftId: 'late', operator: 'Jamie', clock: () => tenPm('2026-11-29', 'America/Los_Angeles') }), null);
  });
});

test('inactive days get one exact 10 PM fallback; delayed midnight invocation recovers the same day', async () => {
  const { db, asset } = await fixture();
  await db.runTransaction(async tx => tx.delete(asset.collection('inventory_shift_closures').doc('close')));
  const boundary = tenPm('2026-11-29', 'America/Los_Angeles');
  const results = await Promise.all([enqueueFallback(db, 'CUST-0001', 'cart', boundary),
    enqueueFallback(db, 'CUST-0001', 'cart', new Date('2026-11-30T08:05:00Z'))]);
  assert.equal(results.filter(Boolean).length, 1);
  const job = (await db.collection(COLLECTION).get()).docs[0].data();
  assert.equal(job.snapshot_at.toISOString(), '2026-11-30T06:00:00.000Z');
  assert.equal(job.trigger, 'fallback');
  assert.equal(tenPm('2026-07-01', 'America/Los_Angeles').toISOString(), '2026-07-02T05:00:00.000Z');
});

test('fallback eligibility is not changed by unrelated Customer edits or unreported earlier closures', async () => {
  const { db, parent } = await fixture();
  await parent.update({ updated_at: new Date('2026-11-30T07:00:00Z') });
  assert.equal(await enqueueFallback(db, 'CUST-0001', 'cart', new Date('2026-11-30T07:05:00Z')), true);
});

test('durable scheduling cursor recovers missed inactive days without duplicating delivered dates', async () => {
  const { db, parent } = await fixture();
  const customer = (await parent.get()).data();
  const service = (await parent.collection('services').doc('cart').get()).data();
  const alert = message => assert.fail(message);
  assert.equal(await enqueueDueFallbacks(db, 'CUST-0001', 'cart', customer, service,
    new Date('2026-11-30T06:00:00Z'), alert), 1);
  assert.equal(await enqueueDueFallbacks(db, 'CUST-0001', 'cart', customer, service,
    new Date('2026-12-02T06:05:00Z'), alert), 2);
  assert.equal(await enqueueDueFallbacks(db, 'CUST-0001', 'cart', customer, service,
    new Date('2026-12-02T06:06:00Z'), alert), 0);
  assert.equal((await db.collection(COLLECTION).get()).size, 3);
});

test('queue pagination reaches due jobs beyond future retries, and changed recipient configuration prevents sending', async () => {
  const { db, parent } = await fixture();
  for (let index = 0; index < 105; index++) {
    await db.collection(COLLECTION).doc(`a-${String(index).padStart(3, '0')}`).set({
      customer_id: 'CUST-0001', service_id: 'cart', state: 'pending', snapshot_at: Timestamp.fromDate(at),
      next_attempt_at: new Date(at.getTime() + 3600000),
    });
  }
  await db.collection(COLLECTION).doc('z-due').set({
    customer_id: 'CUST-0001', service_id: 'cart', state: 'pending', snapshot_at: Timestamp.fromDate(at),
    recipient_email: 'former@example.org',
  });
  const alerts = [];
  await runDailyReportTick(db, { store: memoryStore(), now: () => at,
    getAccessToken: async () => assert.fail('Do not obtain a token for a retired recipient'),
    alert: async message => alerts.push(message) });
  assert.equal((await db.collection(COLLECTION).doc('z-due').get()).data().state, 'failed');
  assert.equal(alerts.length, 1);
  await parent.update({ daily_reports: { enabled: false, recipient_email: 'director@example.org' } });
  assert.equal(await enqueueFallback(db, 'CUST-0001', 'cart', new Date('2026-11-30T06:00:00Z')), false);
});

test('authenticated HTTP worker renders both historical PDFs, sends once and persists the provider acknowledgement', async () => {
  const { db } = await fixture(HistoricalFirestore);
  const timestamp = Timestamp.fromDate(at);
  db.checkpoint(timestamp);
  await db.collection(COLLECTION).doc('job').set({ customer_id: 'CUST-0001', service_id: 'cart',
    local_date: '2026-11-29', snapshot_at: timestamp, trigger: 'shift_close', operator_name: 'Jamie',
    recipient_email: 'director@example.org', state: 'pending', attempts: 0 });
  let sends = 0;
  const settings = { store: memoryStore(), getAccessToken: async () => 'synthetic-token', now: () => at,
    alert: async message => assert.fail(message),
    fetchImpl: async (url, request) => {
      sends++;
      const text = Buffer.from(JSON.parse(request.body).raw, 'base64url').toString();
      assert.equal((text.match(/Content-Type: application\/pdf/g) || []).length, 2);
      return { ok: true, json: async () => ({ id: 'confirmed-message' }) };
    } };
  const handler = createDailyReportsHandler({ db, store: settings.store, getAccessToken: settings.getAccessToken,
    env: { FAIRWAY_ENV: 'sandbox', FAIRWAY_GCP_PROJECT: 'fairway-refresh-sandbox-test',
      GOOGLE_CLOUD_PROJECT: 'fairway-refresh-sandbox-test', FAIRWAY_OPERATIONAL_STORAGE: 'customer',
      FAIRWAY_DAILY_REPORT_DELIVERY_ENABLED: 'true', FAIRWAY_DAILY_REPORT_AUDIENCE: 'https://worker.test',
      FAIRWAY_DAILY_REPORT_SCHEDULER_EMAIL: 'scheduler@example.org' },
    verify: async (_token, audience) => {
      assert.equal(audience, 'https://worker.test');
      return { email: 'scheduler@example.org', email_verified: true };
    },
    tick: (db, options) => runDailyReportTick(db, { ...options,
      now: settings.now, alert: settings.alert, fetchImpl: settings.fetchImpl }),
  });
  for (let index = 0; index < 2; index++) {
    const res = { status(code) { this.code = code; return this; }, json(value) { this.body = value; return this; } };
    await handler({ method: 'POST', body: {}, get: () => 'Bearer synthetic-oidc' }, res);
    assert.equal(res.code, 200);
  }
  assert.equal(sends, 1);
  assert.equal((await db.collection(COLLECTION).doc('job').get()).data().state, 'sent');
});

test('operational alerts persist an incident independently of the external notification channel', async () => {
  const { db } = await fixture();
  await durableAlert(db)('Synthetic report-delivery failure');
  const incidents = await db.collection('daily_cart_report_incidents').get();
  assert.equal(incidents.size, 1);
  assert.equal(incidents.docs[0].data().resolved, false);
});

test('expired sub-minute snapshot fails explicitly rather than substituting live state', async () => {
  const time = Timestamp.fromDate(at);
  await assert.rejects(deliveryAttachments(null, memoryStore(), { snapshot_seconds: time.seconds,
    snapshot_nanos: time.nanoseconds }, 'job', { now: new Date(at.getTime() + 3600000) }),
  error => error.permanent === true);
});

test('worker HTTP boundary requires enabled delivery, exact scheduler identity and an empty body', async () => {
  const env = { FAIRWAY_ENV: 'sandbox', FAIRWAY_GCP_PROJECT: 'fairway-refresh-sandbox-test',
    GOOGLE_CLOUD_PROJECT: 'fairway-refresh-sandbox-test', FAIRWAY_OPERATIONAL_STORAGE: 'customer',
    FAIRWAY_DAILY_REPORT_DELIVERY_ENABLED: 'true', FAIRWAY_DAILY_REPORT_AUDIENCE: 'https://worker.test',
    FAIRWAY_DAILY_REPORT_SCHEDULER_EMAIL: 'scheduler@example.org' };
  let calls = 0;
  const invoke = async (body, identity, enabled = true) => {
    const handler = createDailyReportsHandler({ env: { ...env, FAIRWAY_DAILY_REPORT_DELIVERY_ENABLED: String(enabled) },
      db: {}, store: {}, getAccessToken: async () => 'token', verify: async () => identity,
      tick: async () => { calls++; return { processed: 1 }; } });
    const res = { status(code) { this.code = code; return this; }, json(value) { this.body = value; return this; } };
    await handler({ method: 'POST', body, get: () => 'Bearer synthetic' }, res);
    return res.code;
  };
  assert.equal(await invoke({}, { email: 'wrong@example.org', email_verified: true }), 403);
  assert.equal(await invoke({ unexpected: 1 }, { email: 'scheduler@example.org', email_verified: true }), 400);
  assert.equal(await invoke({}, { email: 'scheduler@example.org', email_verified: true }, false), 503);
  assert.equal(await invoke({}, { email: 'scheduler@example.org', email_verified: true }), 200);
  assert.equal(calls, 1);
});

test('controlled validation sends one historical 10 PM report without touching operational outbox state', async () => {
  const { db, asset } = await fixture(HistoricalFirestore);
  const localDate = '2026-11-28';
  const boundary = Timestamp.fromDate(tenPm(localDate, 'America/Los_Angeles'));
  db.checkpoint(boundary);
  const inventoryBefore = (await asset.collection('inventory_products').doc('water').get()).data();
  const store = memoryStore();
  const messages = [];
  const settings = {
    customerId: 'CUST-0001',
    serviceId: 'cart',
    localDate,
    store,
    getAccessToken: async () => 'synthetic-token',
    now: () => at,
    fetchImpl: async (url, request) => {
      assert.equal(url, `https://gmail.googleapis.com/gmail/v1/users/${encodeURIComponent(SENDER)}/messages/send`);
      messages.push(Buffer.from(JSON.parse(request.body).raw, 'base64url').toString('utf8'));
      return { ok: true, json: async () => ({ id: 'validation-message' }) };
    },
  };
  const body = { mode: 'controlled_validation', customer_id: 'CUST-0001',
    service_id: 'cart', local_date: localDate };

  const first = await runControlledReportValidation(db, body, settings);
  assert.equal(first.state, 'sent');
  assert.equal(first.snapshot_at, boundary.toDate().toISOString());
  assert.equal(first.reused, false);
  assert.equal(messages.length, 1);
  assert.match(messages[0], new RegExp(`From: ${SENDER}`));
  assert.match(messages[0], /To: director@example\.org/);
  assert.match(messages[0], new RegExp(`Subject: ${SUBJECT}`));
  assert.ok(messages[0].includes(Buffer.from(BODY).toString('base64')));
  assert.equal((messages[0].match(/Content-Type: application\/pdf/g) || []).length, 2);

  const runs = await db.collection(VALIDATION_COLLECTION).get();
  assert.equal(runs.size, 1);
  assert.equal(runs.docs[0].data().state, 'sent');
  const saved = await store.load(runs.docs[0].data(), runs.docs[0].id);
  assert.equal(saved.report.trigger, 'fallback');
  assert.equal(saved.report.snapshotAt, boundary.toDate().toISOString());
  assert.equal((await db.collection(COLLECTION).get()).size, 0);
  assert.equal((await db.collection('daily_cart_report_days').get()).size, 0);
  assert.equal((await db.collection('daily_cart_report_schedule').get()).size, 0);
  assert.deepEqual((await asset.collection('inventory_products').doc('water').get()).data(), inventoryBefore);

  const duplicate = await runControlledReportValidation(db, body, settings);
  assert.equal(duplicate.state, 'sent');
  assert.equal(duplicate.reused, true);
  assert.equal(messages.length, 1);
});

test('controlled validation marks an interrupted send uncertain and never replays it', async () => {
  const { db } = await fixture(HistoricalFirestore);
  const localDate = '2026-11-28';
  const boundary = Timestamp.fromDate(tenPm(localDate, 'America/Los_Angeles'));
  db.checkpoint(boundary);
  const messages = [];
  let alerts = 0;
  const settings = {
    customerId: 'CUST-0001',
    serviceId: 'cart',
    localDate,
    store: memoryStore(),
    getAccessToken: async () => 'synthetic-token',
    now: () => at,
    alert: async () => { alerts++; },
    fetchImpl: async (_url, request) => {
      messages.push(request.body);
      return { ok: true, json: async () => ({ id: 'validation-message' }) };
    },
  };
  const body = { mode: 'controlled_validation', customer_id: 'CUST-0001',
    service_id: 'cart', local_date: localDate };

  assert.equal((await runControlledReportValidation(db, body, settings)).state, 'sent');
  const run = (await db.collection(VALIDATION_COLLECTION).get()).docs[0];
  await run.ref.update({ state: 'sending', lease_id: 'active', sending_started_at: at });

  const activeSend = await runControlledReportValidation(db, body, settings);
  assert.equal(activeSend.state, 'sending');
  assert.equal(alerts, 0);
  assert.equal(messages.length, 1);

  await run.ref.update({
    sending_started_at: new Date(at.getTime() - LEASE_MS - 1),
  });
  const interruptedSend = await runControlledReportValidation(db, body, settings);
  assert.equal(interruptedSend.state, 'uncertain');
  assert.equal(alerts, 1);
  assert.equal(messages.length, 1);

  const retry = await runControlledReportValidation(db, body, settings);
  assert.equal(retry.state, 'uncertain');
  assert.equal(retry.reused, true);
  assert.equal(alerts, 1);
  assert.equal(messages.length, 1);
});

test('controlled validation rejects other Customers and dates outside retained snapshot history', async () => {
  const { db } = await fixture();
  const settings = { customerId: 'CUST-0001', store: memoryStore(),
    serviceId: 'cart', localDate: '2026-11-28',
    getAccessToken: async () => 'unused', now: () => at };
  await assert.rejects(runControlledReportValidation(db, { mode: 'controlled_validation',
    customer_id: 'CUST-0002', service_id: 'cart', local_date: '2026-11-28' }, settings),
  error => error.status === 403);
  await assert.rejects(runControlledReportValidation(db, { mode: 'controlled_validation',
    customer_id: 'CUST-0001', service_id: 'another-cart', local_date: '2026-11-28' }, settings),
  error => error.status === 403);
  await assert.rejects(runControlledReportValidation(db, { mode: 'controlled_validation',
    customer_id: 'CUST-0001', service_id: 'cart', local_date: '2026-11-27' }, settings),
  error => error.status === 403);
  await assert.rejects(runControlledReportValidation(db, { mode: 'controlled_validation',
    customer_id: 'CUST-0001', service_id: 'cart', local_date: '2026-11-28', unexpected: true }, settings),
  error => error.status === 400);
  await assert.rejects(runControlledReportValidation(db, { mode: 'controlled_validation',
    customer_id: 'CUST-0001', service_id: 'cart', local_date: '2026-11-01' },
  { ...settings, localDate: '2026-11-01' }),
  error => error.status === 409);
  await dayRef(db, 'CUST-0001', 'cart', '2026-11-28').set({
    customer_id: 'CUST-0001', service_id: 'cart', local_date: '2026-11-28', closeout_triggered: true,
  });
  await assert.rejects(runControlledReportValidation(db, { mode: 'controlled_validation',
    customer_id: 'CUST-0001', service_id: 'cart', local_date: '2026-11-28' }, settings),
  error => error.status === 409);
  assert.equal((await db.collection(VALIDATION_COLLECTION).get()).size, 0);
});

test('controlled validation is separately gated and cannot invoke the scheduled delivery tick', async () => {
  const env = { FAIRWAY_ENV: 'sandbox', FAIRWAY_GCP_PROJECT: 'fairway-refresh-sandbox-test',
    GOOGLE_CLOUD_PROJECT: 'fairway-refresh-sandbox-test', FAIRWAY_OPERATIONAL_STORAGE: 'customer',
    FAIRWAY_DAILY_REPORT_DELIVERY_ENABLED: 'false', FAIRWAY_DAILY_REPORT_CONTROLLED_TEST_ENABLED: 'true',
    FAIRWAY_DAILY_REPORT_CONTROLLED_TEST_CUSTOMER_ID: 'CUST-0001',
    FAIRWAY_DAILY_REPORT_CONTROLLED_TEST_SERVICE_ID: 'cart',
    FAIRWAY_DAILY_REPORT_CONTROLLED_TEST_LOCAL_DATE: '2026-11-28',
    FAIRWAY_DAILY_REPORT_AUDIENCE: 'https://worker.test',
    FAIRWAY_DAILY_REPORT_SCHEDULER_EMAIL: 'scheduler@example.org' };
  let tests = 0;
  let ticks = 0;
  const invoke = async ({ body = {}, identity = { email: 'scheduler@example.org', email_verified: true },
    enabled = false, testEnabled = true } = {}) => {
    const handler = createDailyReportsHandler({ env: { ...env,
      FAIRWAY_DAILY_REPORT_DELIVERY_ENABLED: String(enabled),
      FAIRWAY_DAILY_REPORT_CONTROLLED_TEST_ENABLED: String(testEnabled) },
      db: {}, store: {}, getAccessToken: async () => 'token', verify: async () => identity,
      controlledValidation: async (_db, _body, options) => {
        tests++;
        assert.equal(options.customerId, 'CUST-0001');
        assert.equal(options.serviceId, 'cart');
        assert.equal(options.localDate, '2026-11-28');
        return { state: 'sent' };
      },
      tick: async () => { ticks++; return { processed: 0 }; } });
    const res = { status(code) { this.code = code; return this; },
      json(value) { this.body = value; return this; } };
    await handler({ method: 'POST', body, get: () => 'Bearer test' }, res);
    return res.code;
  };
  const body = { mode: 'controlled_validation', customer_id: 'CUST-0001',
    service_id: 'cart', local_date: '2026-11-28' };
  assert.equal(await invoke({ body }), 200);
  assert.equal(await invoke(), 503);
  assert.equal(await invoke({ body, enabled: true }), 409);
  assert.equal(await invoke({ body, testEnabled: false }), 503);
  assert.equal(await invoke({ body, identity: { email: 'wrong@example.org', email_verified: true } }), 403);
  assert.equal(await invoke({ body, identity: { email: 'scheduler@example.org', email_verified: false } }), 403);
  assert.equal(tests, 1);
  assert.equal(ticks, 0);
});

test('the actual closeShift transaction commits its outbox and retries without another job', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: at.getTime() });
  const { db, parent, asset } = await fixture();
  const timezone = 'America/Los_Angeles';
  await parent.collection('services').doc('cart').update({ timezone });
  await asset.update({ timezone });
  await parent.collection('staff').doc('jamie').set({
    name: 'Jamie', role: 'cart_operator', active: true, course_ids: ['asset'],
  });
  const selected = await selectShift(db, 'CUST-0001', 'asset', 'actor', {
    session_id: 'session', operation_id: 'select', staff_id: 'jamie',
  });
  const shiftId = selected.shift?.shift_id || selected.shift_id;
  const body = { session_id: 'session', operation_id: 'close', amount_minor: 78600 };
  const first = await closeShift(db, 'CUST-0001', 'asset', shiftId, body, 'actor');
  assert.equal((await db.collection(COLLECTION).get()).size, 1);
  assert.deepEqual(await closeShift(db, 'CUST-0001', 'asset', shiftId, body, 'actor'), first);
  assert.equal((await db.collection(COLLECTION).get()).size, 1);
});

test('a failed close-out transaction leaves neither a closed shift nor a report job', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: at.getTime() });
  const { db, parent } = await fixture();
  await parent.collection('staff').doc('jamie').set({ name: 'Jamie', role: 'cart_operator', active: true });
  const selected = await selectShift(db, 'CUST-0001', 'asset', 'actor', {
    session_id: 'session', operation_id: 'select', staff_id: 'jamie',
  });
  const shiftId = selected.shift?.shift_id || selected.shift_id;
  const transaction = db.runTransaction.bind(db);
  db.runTransaction = callback => transaction(async tx => {
    await callback(tx);
    throw new Error('Synthetic transaction failure before commit');
  });
  await assert.rejects(closeShift(db, 'CUST-0001', 'asset', shiftId,
    { session_id: 'session', operation_id: 'close', amount_minor: 100 }, 'actor'), /before commit/);
  assert.equal((await db.collection(COLLECTION).get()).size, 0);
  assert.equal((await parent.collection('assets').doc('asset').collection('inventory_shifts')
    .doc(shiftId).get()).data().status, 'active');
});
