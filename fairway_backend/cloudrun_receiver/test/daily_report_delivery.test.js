'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { FakeFirestore } = require('./fake_firestore');
const { processDelivery, markAbandonedSendUncertain, LEASE_MS } = require('../lib/daily_report_delivery');

const time = new Date('2026-11-30T06:00:00Z');
const pdf = Buffer.from('%PDF-1.4 example');
const settings = { now: () => time, render: async () => ({ inventoryPdf: pdf, performancePdf: pdf }),
  getAccessToken: async () => 'token', fetchImpl: async () => ({ ok: true, json: async () => ({ id: 'm1' }) }),
  alert: () => {} };

async function fixture() {
  const db = new FakeFirestore();
  const ref = db.collection('daily_reports').doc('report');
  await ref.set({ state: 'pending', attempts: 0, recipient_email: 'director@example.org' });
  return { db, ref };
}

test('concurrent workers deliver one complete email and persist acknowledgement', async () => {
  const { db, ref } = await fixture();
  let sends = 0;
  const options = { ...settings, fetchImpl: async () => {
    sends++;
    return { ok: true, json: async () => ({ id: 'sent-id' }) };
  } };
  const results = await Promise.all([processDelivery(db, ref, options), processDelivery(db, ref, options)]);
  assert.equal(sends, 1);
  assert.deepEqual(results.map(result => result.state).sort(), ['not_claimed', 'sent']);
  assert.equal((await ref.get()).data().message_id, 'sent-id');
  assert.equal((await processDelivery(db, ref, options)).state, 'not_claimed');
});

test('transaction callback retries cannot retain a claim from an aborted attempt', async () => {
  const { db, ref } = await fixture();
  const original = db.runTransaction.bind(db);
  let first = true;
  db.runTransaction = async callback => {
    if (!first) return original(callback);
    first = false;
    await callback({
      get: async () => ref.get(),
      update: () => {},
    });
    await ref.update({ state: 'preparing', lease_id: 'another-worker',
      lease_until: new Date(time.getTime() + LEASE_MS) });
    return original(callback);
  };
  let renders = 0;
  assert.equal((await processDelivery(db, ref, { ...settings, render: async () => {
    renders++;
    return { inventoryPdf: pdf, performancePdf: pdf };
  } })).state, 'not_claimed');
  assert.equal(renders, 0);
});

test('preparation failures retry without sending and eventually alert', async () => {
  const { db, ref } = await fixture();
  let alerts = 0;
  let current = time;
  for (let i = 0; i < 5; i++) {
    const result = await processDelivery(db, ref, { ...settings, now: () => current,
      render: async () => { throw new Error('render failed'); }, alert: () => alerts++ });
    assert.equal(result.state, i === 4 ? 'failed' : 'pending');
    current = new Date(current.getTime() + 61 * 60000);
  }
  assert.equal(alerts, 1);
});

test('uncertain Gmail outcome is not automatically retried', async () => {
  const { db, ref } = await fixture();
  let sends = 0;
  let alerts = 0;
  const options = { ...settings, alert: () => alerts++, fetchImpl: async () => {
    sends++;
    throw new Error('response lost');
  } };
  assert.equal((await processDelivery(db, ref, options)).state, 'uncertain');
  assert.equal((await processDelivery(db, ref, options)).state, 'not_claimed');
  assert.equal(sends, 1);
  assert.equal(alerts, 1);
});

test('interrupted send is marked uncertain rather than re-sent', async () => {
  const { db, ref } = await fixture();
  await ref.update({ state: 'sending', lease_id: 'old', sending_started_at: time });
  let alerts = 0;
  assert.equal(await markAbandonedSendUncertain(db, ref, {
    now: new Date(time.getTime() + LEASE_MS), alert: () => alerts++,
  }), true);
  assert.equal((await ref.get()).data().state, 'uncertain');
  assert.equal((await processDelivery(db, ref, settings)).state, 'not_claimed');
  assert.equal(alerts, 1);
});

test('rate limit retries, while permission rejection is terminal', async () => {
  for (const [status, state] of [[429, 'pending'], [403, 'failed']]) {
    const { db, ref } = await fixture();
    const result = await processDelivery(db, ref, { ...settings,
      fetchImpl: async () => ({ ok: false, status }) });
    assert.equal(result.state, state);
  }
});

test('recipient is reauthorized atomically with the durable transition into sending', async () => {
  const { db, ref } = await fixture();
  const customer = db.collection('customers').doc('CUST-0001');
  await customer.set({ daily_reports: { enabled: true, recipient_email: 'director@example.org' } });
  let sends = 0;
  const result = await processDelivery(db, ref, {
    ...settings,
    render: async () => {
      await customer.update({ daily_reports: { enabled: false, recipient_email: 'director@example.org' } });
      return { inventoryPdf: pdf, performancePdf: pdf };
    },
    authorizeSend: async (transaction, job) => {
      const current = await transaction.get(customer);
      return current.data().daily_reports.enabled && current.data().daily_reports.recipient_email === job.recipient_email;
    },
    fetchImpl: async () => { sends++; return { ok: true, json: async () => ({ id: 'm1' }) }; },
  });
  assert.equal(result.state, 'failed');
  assert.equal(sends, 0);
  assert.equal((await ref.get()).data().state, 'failed');
});
