'use strict';

const { Timestamp, FieldPath } = require('@google-cloud/firestore');
const { COLLECTION, enqueueDueFallbacks } = require('./daily_report_outbox');
const { processDelivery, markAbandonedSendUncertain } = require('./daily_report_delivery');
const { deliveryAttachments } = require('./daily_report_store');

function durableAlert(db) {
  return async message => {
    console.error(JSON.stringify({ severity: 'ERROR', event: 'daily_cart_report_failure', message }));
    await db.collection('daily_cart_report_incidents').add({ message, created_at: new Date(), resolved: false });
  };
}

async function runDailyReportTick(db, { store, getAccessToken, fetchImpl, now = () => new Date(),
  alert = durableAlert(db), capture, maxJobs = 50 }) {
  const incidents = [];
  const recordAlert = message => { incidents.push(message); };
  let deliveries = 0;
  let fallbacks = 0;
  const deadline = Date.now() + 8 * 60000;
  const customers = await db.collection('customers').limit(10001).get();
  if (customers.size > 10000) throw new Error('Daily report Customer scan exceeds its supported bound');
  for (const customer of customers.docs) {
    if (customer.data().daily_reports?.enabled !== true) continue;
    const services = await customer.ref.collection('services').get();
    for (const service of services.docs) {
      try {
        if (!service.data().asset_id) continue;
        const asset = await customer.ref.collection('assets').doc(service.data().asset_id).get();
        if (asset.data()?.type !== 'cart') continue;
        fallbacks += await enqueueDueFallbacks(db, customer.id, service.id,
          customer.data(), service.data(), now(), recordAlert);
      } catch (error) {
        recordAlert(`Daily report scheduling failed for ${customer.id}/${service.id}`);
      }
    }
  }
  const queue = db.collection(COLLECTION).where('state', 'in', ['pending', 'preparing', 'sending'])
    .orderBy(FieldPath.documentId()).limit(100);
  let cursor;
  let scanned = 0;
  while (deliveries < maxJobs && scanned < 10000 && Date.now() < deadline) {
    const jobs = await (cursor ? queue.startAfter(cursor) : queue).get();
    if (!jobs.size) break;
    for (const document of jobs.docs) {
      if (deliveries >= maxJobs || Date.now() >= deadline) break;
      scanned++;
      const data = document.data();
      if (data.state === 'sending') {
        await markAbandonedSendUncertain(db, document.ref, { now: now(), alert: recordAlert });
        continue;
      }
      try {
        const result = await processDelivery(db, document.ref, {
          now, getAccessToken, fetchImpl, alert: recordAlert,
          authorizeSend: async (transaction, job) => {
            const customer = await transaction.get(db.collection('customers').doc(job.customer_id));
            const config = customer.data()?.daily_reports;
            return config?.enabled === true && config.recipient_email === job.recipient_email;
          },
          render: async job => {
            const timestamp = job.snapshot_at instanceof Timestamp ? job.snapshot_at :
              job.snapshot_at instanceof Date ? Timestamp.fromDate(job.snapshot_at) : null;
            if (!timestamp) {
              const error = new Error('Daily report does not have a committed snapshot timestamp');
              error.permanent = true;
              throw error;
            }
            const customer = await db.collection('customers').doc(job.customer_id).get();
            const config = customer.data()?.daily_reports;
            if (config?.enabled !== true || config.recipient_email !== job.recipient_email) {
              const error = new Error('Daily report delivery configuration changed after enqueue');
              error.permanent = true;
              throw error;
            }
            return deliveryAttachments(db, store, {
              ...job, snapshot_seconds: timestamp.seconds, snapshot_nanos: timestamp.nanoseconds,
            }, document.id, { now: now(), capture });
          },
        });
        if (result.state !== 'not_claimed') deliveries++;
      } catch (error) {
        recordAlert(`Daily report worker failed for ${document.ref.path}`);
      }
    }
    cursor = jobs.docs.at(-1);
    if (jobs.size < 100) break;
  }
  if (scanned >= 10000) recordAlert('Daily report queue exceeds the per-invocation scan bound');
  await Promise.all(incidents.map(alert));
  return { fallbacks, processed: deliveries };
}

module.exports = { runDailyReportTick, durableAlert };
