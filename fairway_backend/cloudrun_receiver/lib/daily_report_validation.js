'use strict';

const crypto = require('crypto');
const { Timestamp } = require('@google-cloud/firestore');
const { deliveryAttachments, MAX_SNAPSHOT_AGE_MS } = require('./daily_report_store');
const { processDelivery, markAbandonedSendUncertain } = require('./daily_report_delivery');
const { dayRef, tenPm } = require('./daily_report_outbox');
const { durableAlert } = require('./daily_report_worker');
const { validateDailyReports } = require('./fleet/customers');
const operationalStorage = require('./operational_storage');

const COLLECTION = 'daily_cart_report_validation_runs';
const MODE = 'controlled_validation';

class ControlledReportValidationError extends Error {
  constructor(status, code) {
    super(code);
    this.name = 'ControlledReportValidationError';
    this.status = status;
    this.code = code;
  }
}

function reject(status, code) {
  throw new ControlledReportValidationError(status, code);
}

function validateRequest(body, { customerId: allowedCustomerId, serviceId: allowedServiceId,
  localDate: allowedLocalDate }) {
  if (!allowedCustomerId || !allowedServiceId || !allowedLocalDate) {
    reject(503, 'controlled_validation_not_configured');
  }
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
      Object.keys(body).sort().join(',') !== 'customer_id,local_date,mode,service_id' ||
      body.mode !== MODE) {
    reject(400, 'invalid_controlled_validation_request');
  }
  if (body.customer_id !== allowedCustomerId) reject(403, 'controlled_validation_customer_forbidden');
  if (body.service_id !== allowedServiceId || body.local_date !== allowedLocalDate) {
    reject(403, 'controlled_validation_target_forbidden');
  }
  const parsedDate = typeof body.local_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.local_date) ?
    Date.parse(`${body.local_date}T00:00:00.000Z`) : NaN;
  if (typeof body.service_id !== 'string' || !/^[A-Za-z0-9_-]+$/.test(body.service_id) ||
      !Number.isFinite(parsedDate) || new Date(parsedDate).toISOString().slice(0, 10) !== body.local_date) {
    reject(400, 'invalid_controlled_validation_identity');
  }
  return { customerId: body.customer_id, serviceId: body.service_id, localDate: body.local_date };
}

function validationId(customerId, serviceId, localDate) {
  const digest = crypto.createHash('sha256')
    .update(JSON.stringify([customerId, serviceId, localDate])).digest('hex');
  return `validation-${digest}`;
}

function snapshotTime(job) {
  if (job.snapshot_at instanceof Timestamp) return job.snapshot_at;
  if (job.snapshot_at instanceof Date) return Timestamp.fromDate(job.snapshot_at);
  const error = new Error('Controlled validation report has no committed snapshot time');
  error.permanent = true;
  throw error;
}

async function runControlledReportValidation(db, body, {
  customerId: allowedCustomerId, serviceId: allowedServiceId, localDate: allowedLocalDate,
  store, getAccessToken, fetchImpl, now = () => new Date(),
  capture, alert = durableAlert(db),
} = {}) {
  const request = validateRequest(body, {
    customerId: allowedCustomerId, serviceId: allowedServiceId, localDate: allowedLocalDate,
  });
  const startedAt = now();
  await operationalStorage.assertOwner(db, request.customerId);

  const customerRef = db.collection('customers').doc(request.customerId);
  const customer = await customerRef.get();
  if (!customer.exists) reject(404, 'controlled_validation_customer_not_found');
  if (customer.data()?.daily_reports?.enabled !== true) reject(409, 'daily_reports_not_enabled');
  const config = validateDailyReports(customer.data().daily_reports);

  const serviceSnapshot = await operationalStorage.serviceRef(db, request.customerId, request.serviceId).get();
  const service = serviceSnapshot.data();
  if (!serviceSnapshot.exists || service.service_id !== request.serviceId ||
      typeof service.asset_id !== 'string' || !service.asset_id ||
      typeof service.timezone !== 'string' || !service.timezone) {
    reject(409, 'controlled_validation_service_unavailable');
  }
  const assetSnapshot = await operationalStorage.inventoryRef(db, request.customerId, service.asset_id).get();
  const asset = assetSnapshot.data();
  if (!assetSnapshot.exists || asset.type !== 'cart' || asset.service_id !== request.serviceId) {
    reject(409, 'controlled_validation_cart_unavailable');
  }

  const boundary = tenPm(request.localDate, service.timezone);
  if (boundary.getTime() >= startedAt.getTime()) reject(400, 'controlled_validation_snapshot_not_historical');
  if (startedAt.getTime() - boundary.getTime() > MAX_SNAPSHOT_AGE_MS) {
    reject(409, 'controlled_validation_snapshot_outside_history');
  }

  const ref = db.collection(COLLECTION).doc(validationId(
    request.customerId, request.serviceId, request.localDate));
  const existing = await ref.get();
  const existingJob = existing.data();
  if (existing.exists && (existingJob.customer_id !== request.customerId ||
      existingJob.service_id !== request.serviceId || existingJob.local_date !== request.localDate ||
      existingJob.trigger !== 'fallback' || existingJob.validation_mode !== MODE ||
      snapshotTime(existingJob).toMillis() !== Timestamp.fromDate(boundary).toMillis())) {
    reject(409, 'controlled_validation_identity_conflict');
  }
  if (existing.exists && existingJob?.state === 'sending') {
    await markAbandonedSendUncertain(db, ref, { now: startedAt, alert });
    const final = (await ref.get()).data();
    return { state: final.state, local_date: request.localDate, snapshot_at: boundary.toISOString(),
      reused: true };
  }
  if (existing.exists && existingJob?.state !== 'pending' && existingJob?.state !== 'preparing') {
    return { state: existingJob.state, local_date: request.localDate, snapshot_at: boundary.toISOString(),
      reused: true };
  }

  const marker = await dayRef(db, request.customerId, request.serviceId, request.localDate).get();
  if (marker.data()?.closeout_triggered || marker.data()?.fallback_triggered) {
    reject(409, 'report_already_triggered_for_day');
  }

  const timestamp = Timestamp.fromDate(boundary);
  const job = {
    customer_id: request.customerId,
    service_id: request.serviceId,
    asset_id: service.asset_id,
    local_date: request.localDate,
    timezone: service.timezone,
    trigger: 'fallback',
    operator_name: null,
    recipient_email: config.recipient_email,
    snapshot_at: timestamp,
    state: 'pending',
    attempts: 0,
    validation_mode: MODE,
    created_at: Timestamp.fromDate(startedAt),
  };
  await db.runTransaction(async transaction => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists) {
      transaction.set(ref, job);
      return;
    }
    const current = snapshot.data();
    if (current.customer_id !== request.customerId || current.service_id !== request.serviceId ||
        current.local_date !== request.localDate || current.trigger !== 'fallback' ||
        current.validation_mode !== MODE ||
        snapshotTime(current).toMillis() !== timestamp.toMillis()) {
      reject(409, 'controlled_validation_identity_conflict');
    }
  });

  const currentJob = (await ref.get()).data();
  if (currentJob.state === 'sending') {
    await markAbandonedSendUncertain(db, ref, { now: startedAt, alert });
    const final = (await ref.get()).data();
    return { state: final.state, local_date: request.localDate, snapshot_at: boundary.toISOString(),
      reused: true };
  }

  const result = await processDelivery(db, ref, {
    now,
    getAccessToken,
    fetchImpl,
    alert,
    authorizeSend: async (transaction, queuedJob) => {
      const currentCustomer = await transaction.get(customerRef);
      const reports = currentCustomer.data()?.daily_reports;
      return reports?.enabled === true && reports.recipient_email === queuedJob.recipient_email;
    },
    render: async queuedJob => {
      const savedAt = snapshotTime(queuedJob);
      return deliveryAttachments(db, store, {
        ...queuedJob, snapshot_seconds: savedAt.seconds, snapshot_nanos: savedAt.nanoseconds,
      }, ref.id, { now: now(), capture });
    },
  });
  const final = (await ref.get()).data();
  return { state: final?.state || result.state, local_date: request.localDate,
    snapshot_at: boundary.toISOString(), reused: existing.exists };
}

module.exports = {
  COLLECTION,
  MODE,
  ControlledReportValidationError,
  runControlledReportValidation,
};
