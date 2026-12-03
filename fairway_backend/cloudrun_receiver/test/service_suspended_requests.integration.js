'use strict';

process.env.FAIRWAY_OPERATIONAL_STORAGE = 'customer';

const assert = require('node:assert/strict');
const { Firestore } = require('@google-cloud/firestore');
const { createFairwayHandlers } = require('../index');
const { generateDeviceCredential } = require('../lib/fleet/credentials');
const { dispatchRequestNotifications } = require('../lib/notification_dispatch');
const { setNotificationPreference } = require('../lib/operator_notifications');
const { reportCoursePeriods } = require('../lib/service_reporting');

const PROJECT_ID = 'fairway-refresh-sandbox-test';
const CUSTOMER_ID = 'CUST-SUSPENDED-TEST';
const COURSE_ID = 'COURSE-SUSPENDED-TEST';
const DEVICE_ID = 'FRB-SUSPENDED-TEST';
const OPERATOR_UID = 'operator-suspended-test';

function response() {
  return {
    statusCode: null,
    body: null,
    status(code) { this.statusCode = code; return this; },
    send(body) { this.body = body; return this; },
    json(body) { this.body = body; return this; },
    set() { return this; },
  };
}

function request({ method = 'POST', path = '/', body = {}, headers = {}, query = {} } = {}) {
  return {
    method,
    path,
    body,
    query,
    get(name) { return headers[name.toLowerCase()] || headers[name]; },
  };
}

async function main() {
  if (process.env.GOOGLE_CLOUD_PROJECT !== PROJECT_ID ||
      process.env.GCLOUD_PROJECT !== PROJECT_ID ||
      !/^127\.0\.0\.1:\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST || '') ||
      !process.env.FIRESTORE_EMULATOR_HOST.endsWith(':8787')) {
    throw new Error('Requires the designated sandbox test project and loopback Firestore emulator on port 8787');
  }

  const db = new Firestore({ projectId: PROJECT_ID });
  try {
    const courseRef = db.doc(`customers/${CUSTOMER_ID}/courses/${COURSE_ID}`);
    const serviceRef = db.doc(`customers/${CUSTOMER_ID}/services/${COURSE_ID}`);
    await db.doc(`customers/${CUSTOMER_ID}`).set({
      customer_name: 'Synthetic Service Test',
      authorization_schema_version: 3,
      operational_storage: { state: 'customer' },
    });
    await courseRef.set({
      course_name: 'Synthetic Service Course',
      timezone: 'America/Los_Angeles',
    });
    await serviceRef.set({
      service_id: COURSE_ID,
      course_id: COURSE_ID,
      course_name: 'Synthetic Service Course',
      timezone: 'America/Los_Angeles',
      operation_kind: 'cart',
      service_schedule: { days: [0, 1, 2, 3, 4, 5, 6], start: '00:00', end: '23:59' },
      service_suspension: null,
    });
    const { secret, verifier } = generateDeviceCredential();
    await db.doc(`devices/${DEVICE_ID}`).set({
      state: 'deployed',
      credential: verifier,
      customer_id: CUSTOMER_ID,
      course_id: COURSE_ID,
      service_id: COURSE_ID,
      course_name: 'Synthetic Service Course',
      service_group: 'on_course',
      location: { type: 'hole', hole: 7 },
    });
    await db.doc(`user_access/${OPERATOR_UID}`).set({
      schema_version: 3,
      admin: false,
      customer_id: CUSTOMER_ID,
      menu_ids: [],
      service_ids: [COURSE_ID],
    });
    await db.doc(`course_push_subscriptions/${COURSE_ID}/subscriptions/synthetic`).set({
      operator_uid: OPERATOR_UID,
      customer_id: CUSTOMER_ID,
      course_id: COURSE_ID,
      endpoint: 'https://push.example.test/synthetic',
      keys: { auth: 'synthetic-auth', p256dh: 'synthetic-p256dh' },
      status: 'active',
    });
    await setNotificationPreference(db, OPERATOR_UID, CUSTOMER_ID, COURSE_ID, true);

    const { handleDeviceEvent, fairwayButtonReceiver } = createFairwayHandlers(db, {
      verifyOperatorToken: async (token) => ({ uid: token }),
      now: () => new Date('2026-10-29T18:00:00.000Z'),
    });
    const sendNotification = async (_subscription, encoded) => {
      notifications.push(JSON.parse(encoded));
    };
    const notifications = [];
    const sendDevicePress = async () => {
      const res = response();
      await handleDeviceEvent(request({
        body: { device_id: DEVICE_ID, event_type: 'button_press' },
        headers: { 'x-fairway-device-key': secret },
      }), res);
      return res;
    };

    const accepted = await sendDevicePress();
    assert.equal(accepted.statusCode, 200);
    assert.equal(accepted.body.status, 'accepted');
    let acceptedRecord = await db.doc(`requests/${accepted.body.request_id}`).get();
    assert.equal(acceptedRecord.data().status, 'new');
    const acceptedNotice = await dispatchRequestNotifications(
      db, accepted.body.request_id, sendNotification,
    );
    assert.equal(acceptedNotice.accepted, 1);
    assert.equal(notifications.at(-1).title, 'Fairway Refresh');

    await serviceRef.update({ service_suspension: { suspended_at: new Date() } });
    const deviceRejected = async () => (await db.collection('requests')
      .where('device_id', '==', DEVICE_ID).where('status', '==', 'rejected').get()).docs;
    const assertRejectedRecord = async (id) => {
      const record = await db.doc(`requests/${id}`).get();
      assert.equal(record.data().status, 'rejected');
      assert.equal(record.data().rejection_reason, 'service_suspended');
      assert.deepEqual(record.data().service_state_at_receipt, {
        active: false, suspended: true, service_group: 'on_course',
      });
      assert.equal(record.data().demand_window_expires_at.toDate().toISOString(),
        '2026-10-29T18:05:00.000Z');
      const sent = notifications.length;
      assert.equal((await dispatchRequestNotifications(db, id, sendNotification)).accepted, 1);
      assert.equal(notifications.length, sent + 1);
      assert.equal(notifications.at(-1).title, 'Request Rejected — Service Suspended');
      assert.match(notifications.at(-1).body, /Hole 7/);
      assert.match(notifications.at(-1).url, new RegExp(id));
    };

    // Concurrent duplicate deliveries race through real Firestore transactions.
    const concurrent = await Promise.all(Array.from({ length: 4 }, () => sendDevicePress()));
    assert.deepEqual(concurrent.map((res) => res.statusCode), [503, 503, 503, 503]);
    assert.ok(concurrent.every((res) => res.body.status === 'service_unavailable'
      && res.body.rejection_reason === 'service_suspended'));
    assert.equal(new Set(concurrent.map((res) => res.body.request_id)).size, 1);
    assert.equal(concurrent.filter((res) => res.body.duplicate === true).length, 3);
    assert.equal((await deviceRejected()).length, 1);
    const firstRejected = concurrent[0].body.request_id;
    await assertRejectedRecord(firstRejected);
    const retry = await sendDevicePress();
    assert.equal(retry.statusCode, 503);
    assert.equal(retry.body.request_id, firstRejected);
    assert.equal(retry.body.duplicate, true);
    assert.equal((await deviceRejected()).length, 1, 'a suppressed retry creates no record or notification');

    for (const id of [firstRejected]) {
      for (const action of ['complete', 'cancel']) {
        const res = response();
        await fairwayButtonReceiver(request({
          path: `/api/v1/requests/${id}/${action}`,
          headers: { authorization: `Bearer ${OPERATOR_UID}` },
        }), res);
        assert.equal(res.statusCode, 409);
      }
    }
    await db.doc('user_access/foreign-suspended-test').set({
      schema_version: 3,
      admin: false,
      customer_id: 'CUST-OTHER-TEST',
      menu_ids: [],
      service_ids: ['COURSE-OTHER-TEST'],
    });
    await db.doc('customers/CUST-OTHER-TEST').set({
      customer_name: 'Other synthetic customer',
      authorization_schema_version: 3,
      operational_storage: { state: 'customer' },
    });
    await db.doc('customers/CUST-OTHER-TEST/courses/COURSE-OTHER-TEST').set({
      course_name: 'Other synthetic course', timezone: 'America/Los_Angeles',
    });
    await db.doc('customers/CUST-OTHER-TEST/services/COURSE-OTHER-TEST').set({
      service_id: 'COURSE-OTHER-TEST',
      course_id: 'COURSE-OTHER-TEST',
      course_name: 'Other synthetic course',
      timezone: 'America/Los_Angeles',
      operation_kind: 'cart',
      service_suspension: null,
    });

    const clear = async (id, uid = OPERATOR_UID) => {
      const res = response();
      await fairwayButtonReceiver(request({
        path: `/api/v1/requests/${id}/clear-rejected`,
        headers: { authorization: `Bearer ${uid}` },
      }), res);
      return res;
    };
    assert.equal((await clear(firstRejected)).statusCode, 200);
    assert.equal((await clear(firstRejected)).statusCode, 200);
    // Clearing closes the rejected window; a later suspended press is a new event.
    const afterClear = await sendDevicePress();
    assert.equal(afterClear.statusCode, 503);
    assert.equal(afterClear.body.duplicate, undefined);
    assert.notEqual(afterClear.body.request_id, firstRejected);
    await assertRejectedRecord(afterClear.body.request_id);
    const rejectedIds = [firstRejected, afterClear.body.request_id];
    assert.equal((await clear(rejectedIds[1], 'foreign-suspended-test')).statusCode, 403);
    const cleared = await db.doc(`requests/${rejectedIds[0]}`).get();
    assert.equal(cleared.data().status, 'rejected');
    assert.equal(cleared.data().rejected_cleared_by, OPERATOR_UID);
    assert.ok(cleared.data().rejected_cleared_at);
    const active = await db.collection('requests')
      .where('customer_id', '==', CUSTOMER_ID)
      .where('course_id', '==', COURSE_ID)
      .where('status', 'in', ['new', 'confirmed', 'rejected'])
      .get();
    const activeCards = active.docs.filter((document) => (
      ['new', 'confirmed'].includes(document.data().status) ||
      (document.data().status === 'rejected' && !document.data().rejected_cleared_at)
    ));
    assert.deepEqual(activeCards.map((document) => document.id).sort(), [
      accepted.body.request_id, rejectedIds[1],
    ].sort());

    await serviceRef.update({ service_suspension: null });
    const afterResume = await db.doc(`requests/${rejectedIds[1]}`).get();
    assert.equal(afterResume.data().status, 'rejected');
    const resumedPress = await sendDevicePress();
    assert.equal(resumedPress.statusCode, 200);
    assert.equal(resumedPress.body.status, 'accepted');
    assert.notEqual(resumedPress.body.request_id, rejectedIds[1]);

    const reportingAt = new Date('2026-10-29T20:00:00.000Z');
    const completed = {
      request_id: 'synthetic-completed',
      status: 'completed',
      received_at: new Date('2026-10-29T17:10:00.000Z'),
      completed_at: new Date('2026-10-29T17:20:00.000Z'),
    };
    const history = [completed, ...rejectedIds.map((id) => ({
      request_id: id,
      status: 'rejected',
      rejection_reason: 'service_suspended',
      received_at: new Date('2026-10-29T18:00:00.000Z'),
      rejected_cleared_at: id === rejectedIds[0] ? new Date() : null,
    }))];
    const report = reportCoursePeriods(
      { timezone: 'America/Los_Angeles' },
      [
        { type: 'resumed', recorded_at: new Date('2026-10-29T16:00:00.000Z') },
        { type: 'suspended', recorded_at: new Date('2026-10-29T17:00:00.000Z') },
      ],
      [completed],
      history,
      reportingAt,
    );
    assert.equal(report.daily.summary.completed_requests, 1);
    assert.equal(report.daily.summary.active_cart_hours, 1);
    assert.deepEqual(
      report.daily.history.filter((item) => item.status === 'rejected').map((item) => item.request_id).sort(),
      rejectedIds.sort(),
    );
    assert.equal((await db.doc(`requests/${rejectedIds[0]}`).get()).data().status, 'rejected');
    console.log('PASS real Firestore emulator lifecycle: ON acceptance, suspended persistence, concurrent/retry duplicate suppression with 503, one notification per record, clear-reopened window, no-shift delivery path, forbidden completion/cancellation, authorized durable clear, Course isolation, post-resume rejection, historical visibility and unchanged completion/service-hour metrics.');
  } finally {
    await db.terminate();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
