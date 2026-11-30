'use strict';

const crypto = require('crypto');
const { FieldValue } = require('@google-cloud/firestore');
const { closeoutWindow, localClock } = require('./daily_report_schedule');
const { validateDailyReports } = require('./fleet/customers');
const storage = require('./operational_storage');

const COLLECTION = 'daily_cart_reports';
const id = (...parts) => crypto.createHash('sha256').update(JSON.stringify(parts)).digest('hex');
const dayRef = (db, customerId, serviceId, day) => db.collection('daily_cart_report_days').doc(id(customerId, serviceId, day));

async function prepareCloseoutReport(db, transaction, { customerId, assetId, shiftId, operator,
  clock = () => new Date() }) {
  if (storage.mode() !== 'customer') return null;
  const customer = await transaction.get(db.collection('customers').doc(customerId));
  if (customer.data()?.daily_reports?.enabled !== true) return null;
  const config = validateDailyReports(customer.data().daily_reports);
  const asset = await transaction.get(storage.inventoryRef(db, customerId, assetId));
  const serviceId = asset.data()?.service_id;
  if (asset.data()?.type !== 'cart' || typeof serviceId !== 'string' || !serviceId) {
    throw new Error('Enabled daily reports require a matching cart asset');
  }
  const service = await transaction.get(storage.serviceRef(db, customerId, serviceId));
  if (!service.exists || service.data().asset_id !== assetId || service.data().service_id !== serviceId) {
    throw new Error('Enabled daily reports require a matching cart service');
  }
  let candidate = clock();
  while (true) {
    const window = closeoutWindow(candidate, service.data().timezone);
    if (!window.eligible) return null;
    const marker = dayRef(db, customerId, serviceId, window.day);
    await transaction.get(marker);
    const closedAt = clock();
    const exactWindow = closeoutWindow(closedAt, service.data().timezone);
    if (!exactWindow.eligible) return null;
    if (exactWindow.day !== window.day) {
      candidate = closedAt;
      continue;
    }
    return {
      marker, closedAt,
      ref: db.collection(COLLECTION).doc(id(customerId, serviceId, window.day, shiftId)),
      data: { customer_id: customerId, service_id: serviceId, asset_id: assetId,
        local_date: window.day, timezone: service.data().timezone, trigger: 'shift_close',
        operator_name: operator, recipient_email: config.recipient_email, state: 'pending', attempts: 0,
        snapshot_at: FieldValue.serverTimestamp(), created_at: FieldValue.serverTimestamp() },
    };
  }
}

function writeCloseoutReport(transaction, plan) {
  if (!plan) return;
  transaction.set(plan.ref, plan.data);
  transaction.set(plan.marker, { customer_id: plan.data.customer_id, service_id: plan.data.service_id,
    local_date: plan.data.local_date, closeout_triggered: true }, { merge: true });
}

function tenPm(day, timezone) {
  let guess = new Date(`${day}T22:00:00Z`);
  for (let i = 0; i < 4; i++) {
    const clock = localClock(guess, timezone);
    const rendered = Date.parse(`${clock.day}T${String(clock.hour).padStart(2, '0')}:${String(clock.minute).padStart(2, '0')}:00Z`);
    guess = new Date(guess.getTime() + Date.parse(`${day}T22:00:00Z`) - rendered);
  }
  const clock = localClock(guess, timezone);
  if (clock.day !== day || clock.hour !== 22 || clock.minute !== 0) throw new Error('Could not resolve service-local 10 PM');
  return guess;
}

function latestFallbackDay(now, timezone) {
  const clock = localClock(now, timezone);
  return clock.hour >= 22 ? clock.day :
    new Date(Date.parse(`${clock.day}T00:00:00Z`) - 86400000).toISOString().slice(0, 10);
}

async function enqueueFallback(db, customerId, serviceId, now, targetDay) {
  return db.runTransaction(async transaction => {
    await storage.assertOwner(db, customerId, transaction);
    const customer = await transaction.get(db.collection('customers').doc(customerId));
    if (customer.data()?.daily_reports?.enabled !== true) return false;
    const config = validateDailyReports(customer.data().daily_reports);
    const service = await transaction.get(storage.serviceRef(db, customerId, serviceId));
    if (!service.exists || !service.data().asset_id) return false;
    const asset = await transaction.get(storage.inventoryRef(db, customerId, service.data().asset_id));
    if (asset.data()?.type !== 'cart') return false;
    if (asset.data().service_id !== serviceId || service.data().service_id !== serviceId) {
      throw new Error('Daily report service/asset ownership mismatch');
    }
    const latest = latestFallbackDay(now, service.data().timezone);
    const day = targetDay || latest;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day > latest) throw new Error('Invalid fallback day');
    const boundary = tenPm(day, service.data().timezone);
    const enabledAt = customer.data().daily_reports_enabled_at?.toDate?.() || customer.data().daily_reports_enabled_at;
    if (enabledAt instanceof Date && boundary < enabledAt) return false;
    const markerRef = dayRef(db, customerId, serviceId, day);
    const marker = await transaction.get(markerRef);
    const ref = db.collection(COLLECTION).doc(id(customerId, serviceId, day, 'fallback'));
    const previous = await transaction.get(ref);
    if (marker.data()?.closeout_triggered || previous.exists) return false;
    transaction.set(ref, { customer_id: customerId, service_id: serviceId, asset_id: service.data().asset_id,
      local_date: day, timezone: service.data().timezone, trigger: 'fallback', operator_name: null,
      recipient_email: config.recipient_email, state: 'pending', attempts: 0,
      snapshot_at: boundary, created_at: now });
    // Both close-out and fallback transactions touch this marker, forcing races to retry.
    transaction.set(markerRef, { customer_id: customerId, service_id: serviceId, local_date: day,
      fallback_triggered: true }, { merge: true });
    return true;
  });
}

async function enqueueDueFallbacks(db, customerId, serviceId, customer, service, now, alert) {
  const latest = latestFallbackDay(now, service.timezone);
  const cursorRef = db.collection('daily_cart_report_schedule').doc(id(customerId, serviceId));
  const cursor = await cursorRef.get();
  const previous = cursor.data()?.last_checked_day;
  const enabledAt = customer.daily_reports_enabled_at?.toDate?.() || customer.daily_reports_enabled_at;
  const enabledDay = localClock(enabledAt instanceof Date ? enabledAt : now, service.timezone).day;
  const oldest = new Date(Date.parse(`${latest}T00:00:00Z`) - 5 * 86400000).toISOString().slice(0, 10);
  let first = previous ? new Date(Date.parse(`${previous}T00:00:00Z`) + 86400000).toISOString().slice(0, 10) : enabledDay;
  if (first < enabledDay) first = enabledDay;
  if (first < oldest) {
    alert(`Daily report scheduling gap exceeds recoverable snapshot history: ${customerId}/${serviceId}`);
    first = oldest;
  }
  let count = 0;
  for (let day = first; day <= latest; day = new Date(Date.parse(`${day}T00:00:00Z`) + 86400000).toISOString().slice(0, 10)) {
    if (await enqueueFallback(db, customerId, serviceId, now, day)) count++;
    await db.runTransaction(async transaction => {
      const current = await transaction.get(cursorRef);
      if (!current.data()?.last_checked_day || current.data().last_checked_day < day) {
        transaction.set(cursorRef, { customer_id: customerId, service_id: serviceId, last_checked_day: day });
      }
    });
  }
  return count;
}

module.exports = {
  COLLECTION, prepareCloseoutReport, writeCloseoutReport, enqueueFallback, enqueueDueFallbacks, tenPm,
  dayRef,
};
