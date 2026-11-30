'use strict';

const { ID_PREFIXES } = require('./schema');
const { allocateNextId } = require('./ids');
const { mode } = require('../operational_storage');

const CUSTOMERS_COLLECTION = 'customers';

function validateDailyReports(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).some(key => !['enabled', 'recipient_email'].includes(key)) ||
      typeof value.enabled !== 'boolean' || !Object.hasOwn(value, 'recipient_email')) {
    throw new Error('Invalid daily reports configuration');
  }
  const email = value.recipient_email;
  if (email !== null && (typeof email !== 'string' || email.length > 254 || email !== email.trim() ||
      !/^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/.test(email))) {
    throw new Error('Invalid F&B director email address');
  }
  if (value.enabled && !email) throw new Error('F&B director email address is required for daily reports');
  return { enabled: value.enabled, recipient_email: email };
}

/*
 * Customer schema (minimum required fields only; no CRM/billing/contact
 * architecture is introduced here). The Firestore document ID is the
 * canonical CUST-XXXX identity; it is not duplicated as a customer_id field.
 *
 *   customer_name customer/contractual account name
 *   comments      administrator free-text notes
 *   created_at / updated_at   standard metadata
 */

/*
 * Creates a Customer document with a centrally allocated CUST-XXXX id.
 * Used by the authenticated WP5 admin API.
 */
async function createCustomer(db, { customerName, comments = null, dailyReports } = {}) {
  if (typeof customerName !== 'string' || customerName.trim().length === 0) {
    throw new Error('Customer name is required');
  }
  if (comments !== null && typeof comments !== 'string') {
    throw new Error('Customer comments must be a string or null');
  }

  const reports = dailyReports === undefined ? undefined : validateDailyReports(dailyReports);
  const customerId = await allocateNextId(db, ID_PREFIXES.CUSTOMER);
  const now = new Date();

  const customerDoc = {
    operational_storage: { state: mode() },
    ...(mode() === 'customer' ? { authorization_schema_version: 3 } : {}),
    customer_name: customerName,
    comments,
    ...(reports ? { daily_reports: reports } : {}),
    ...(reports?.enabled ? { daily_reports_enabled_at: now } : {}),
    created_at: now,
    updated_at: now,
  };

  await db.collection(CUSTOMERS_COLLECTION).doc(customerId).set(customerDoc);

  return { customer_id: customerId, ...customerDoc };
}

/*
 * Looks up a Customer by ID. Used by devices.js to source the authoritative
 * customer_name display copy when assigning a device.
 */
async function getCustomer(db, customerId) {
  const customerSnap = await db.collection(CUSTOMERS_COLLECTION).doc(customerId).get();

  if (!customerSnap.exists) {
    return null;
  }

  return { customer_id: customerId, ...customerSnap.data() };
}

async function updateCustomer(db, customerId, { customerName, comments, dailyReports } = {}) {
  const customerRef = db.collection(CUSTOMERS_COLLECTION).doc(customerId);
  const customerSnap = await customerRef.get();
  if (!customerSnap.exists) {
    throw new Error(`Unknown customer_id: ${customerId}`);
  }
  if (customerName !== undefined && (typeof customerName !== 'string' || customerName.trim().length === 0)) {
    throw new Error('Customer name is required');
  }
  if (comments !== undefined && comments !== null && typeof comments !== 'string') {
    throw new Error('Customer comments must be a string or null');
  }
  const reports = dailyReports === undefined ? undefined : validateDailyReports(dailyReports);

  const updatedAt = new Date();
  const update = { updated_at: updatedAt };
  if (customerName !== undefined) {
    update.customer_name = customerName;
  }
  if (comments !== undefined) {
    update.comments = comments;
  }
  if (reports !== undefined) update.daily_reports = reports;
  if (reports?.enabled && customerSnap.data().daily_reports?.enabled !== true) {
    update.daily_reports_enabled_at = updatedAt;
  }

  const batch = db.batch();
  batch.update(customerRef, update);

  if (customerName !== undefined) {
    const devicesSnap = await db.collection('devices').where('customer_id', '==', customerId).get();
    for (const deviceSnap of devicesSnap.docs) {
      batch.update(deviceSnap.ref, { customer_name: customerName, updated_at: updatedAt });
    }
  }

  await batch.commit();
  return { customer_id: customerId, ...customerSnap.data(), ...update };
}

module.exports = {
  CUSTOMERS_COLLECTION,
  createCustomer,
  getCustomer,
  updateCustomer,
  validateDailyReports,
};
