'use strict';

const { FieldValue } = require('@google-cloud/firestore');
const { coursesCollection } = require('./fleet/courses');
const { courseOperation } = require('./course_operation');
const { resolveCourseServiceState, serviceRef, requireService } = require('./course_service');
const { resolveCourseLocalDateHour } = require('./fleet/hierarchy');
const { RequestError } = require('./request_lifecycle');
const { assertOwner, mode } = require('./operational_storage');
const { randomUUID } = require('node:crypto');

const BAY_ID = /^[A-Za-z0-9_-]{24,64}$/;
const OPERATION_ID = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const MAX_BAY_COUNT = 250;

function validateBayMappings(bays) {
  const bayCount = Array.isArray(bays) ? bays.length / 2 : 0;
  if (!hasValidBayMappings(bays, bayCount)) {
    throw new Error(`A complete ordered A/B register for 1 to ${MAX_BAY_COUNT} bays is required`);
  }
}

function hasValidBayMappings(bays, bayCount) {
  return Number.isInteger(bayCount) && bayCount >= 1 && bayCount <= MAX_BAY_COUNT &&
    new Set(bays.map((bay) => bay?.id)).size === bays.length &&
    bays.every((bay, index) => bay && BAY_ID.test(bay.id) &&
      bay.bay_number === Math.floor(index / 2) + 1 && bay.bay_side === (index % 2 ? 'B' : 'A'));
}

function generateBayMappings(bayCount) {
  if (!Number.isInteger(bayCount) || bayCount < 1 || bayCount > MAX_BAY_COUNT) {
    throw new RequestError(400, `Bay count must be an integer from 1 to ${MAX_BAY_COUNT}`);
  }
  return Array.from({ length: bayCount * 2 }, (_, index) => ({
    id: randomUUID(),
    bay_number: Math.floor(index / 2) + 1,
    bay_side: index % 2 ? 'B' : 'A',
  }));
}

async function getQrBayRegister(db, customerId, courseId) {
  await assertOwner(db, customerId);
  const courseRef = coursesCollection(db, customerId).doc(courseId);
  const course = await courseRef.get();
  if (!course.exists) throw new RequestError(404, 'Driving Range Course not found');

  let serviceId = courseId;
  if (mode() === 'customer') {
    const services = await db.collection('customers').doc(customerId).collection('services')
      .where('course_id', '==', courseId).get();
    const matches = services.docs.filter((doc) => doc.data().service_id === doc.id);
    if (matches.length !== 1) throw new RequestError(409, 'A unique Customer-owned Driving Range service is required');
    serviceId = matches[0].id;
  }

  const service = await serviceRef(db, customerId, serviceId).get();
  if (!service.exists || courseOperation(mode() === 'customer' ? service.data() : course.data()).kind !== 'driving_range') {
    throw new RequestError(409, 'The Course must have an initialized Driving Range service');
  }

  const records = await db.collection('qr_bays').where('course_id', '==', courseId).get();
  const bays = records.docs
    .filter((doc) => doc.data().customer_id === customerId)
    .map((doc) => ({ id: doc.id, ...doc.data() }))
    .sort((left, right) => (left.bay_number ?? 0) - (right.bay_number ?? 0) ||
      String(left.bay_side ?? '').localeCompare(String(right.bay_side ?? '')));
  if (bays.length > 0) {
    if (!hasValidBayMappings(bays, bays.length / 2)) {
      throw new RequestError(409, 'The permanent Customer bay register is incomplete or invalid');
    }
    if (mode() === 'customer' && bays.some((bay) => bay.service_id !== serviceId)) {
      throw new RequestError(409, 'The permanent bay register references a different Customer service');
    }
  }

  return {
    customer_id: customerId,
    course_id: courseId,
    service_id: serviceId,
    service_suspended: resolveCourseServiceState(service.data()).suspended,
    bay_count: bays.length / 2,
    max_bay_count: MAX_BAY_COUNT,
    bays,
  };
}

async function provisionQrBays(db, customerId, courseId, bays) {
  validateBayMappings(bays);
  return db.runTransaction(async (transaction) => {
    let serviceId = courseId;
    if (mode() === 'customer') {
      const services = await transaction.get(db.collection('customers').doc(customerId)
        .collection('services').where('course_id', '==', courseId));
      if (services.size !== 1 || services.docs[0].data().service_id !== services.docs[0].id) {
        throw new Error('A unique Customer-owned Driving Range service is required');
      }
      serviceId = services.docs[0].id;
    }
    const [course, service] = await Promise.all([
      transaction.get(coursesCollection(db, customerId).doc(courseId)),
      transaction.get(serviceRef(db, customerId, serviceId)),
    ]);
    if (!(mode() === 'customer' ? service.exists : course.exists) ||
        courseOperation(mode() === 'customer' ? service.data() : course.data()).kind !== 'driving_range' ||
        !service.exists || resolveCourseServiceState(service.data()).active) {
      throw new Error('Provisioning requires the owning Driving Range Course to be suspended');
    }
    await assertOwner(db, customerId, transaction);
    const existing = await transaction.get(db.collection('qr_bays').where('course_id', '==', courseId));
    const customerExisting = existing.docs.filter((doc) => doc.data().customer_id === customerId);
    const snapshots = await Promise.all(bays.map((bay) => transaction.get(bayRef(db, bay.id))));
    if (customerExisting.some((doc) => !bays.some((bay) => bay.id === doc.id))) {
      throw new Error('Course already has a different permanent bay register');
    }
    snapshots.forEach((snapshot, index) => {
      if (!snapshot.exists) return;
      const current = snapshot.data();
      const bay = bays[index];
      if (current.customer_id !== customerId || current.course_id !== courseId ||
          current.bay_number !== bay.bay_number || current.bay_side !== bay.bay_side) {
        throw new Error('Permanent bay identity conflicts with existing configuration');
      }
    });
    snapshots.forEach((snapshot, index) => {
      if (!snapshot.exists) transaction.set(snapshot.ref, {
        customer_id: customerId, course_id: courseId,
        ...(mode() === 'customer' ? { service_id: serviceId } : {}),
        bay_number: bays[index].bay_number, bay_side: bays[index].bay_side,
        enabled: true, active_request_id: null,
      });
    });
    return { customer_id: customerId, course_id: courseId, locations: bays.length };
  });
}

async function provisionQrBayCount(db, customerId, courseId, bayCount) {
  if (!Number.isInteger(bayCount) || bayCount < 1 || bayCount > MAX_BAY_COUNT) {
    throw new RequestError(400, `Bay count must be an integer from 1 to ${MAX_BAY_COUNT}`);
  }
  const existing = await getQrBayRegister(db, customerId, courseId);
  if (existing.bay_count > 0) {
    if (existing.bay_count !== bayCount) {
      throw new RequestError(409, 'The permanent bay register already exists with a different bay count');
    }
    return existing;
  }
  if (!existing.service_suspended) {
    throw new RequestError(409, 'Suspend the Driving Range service before provisioning its bay register');
  }
  await provisionQrBays(db, customerId, courseId, generateBayMappings(bayCount));
  return getQrBayRegister(db, customerId, courseId);
}

function bayRef(db, id) {
  if (typeof id !== 'string' || !BAY_ID.test(id)) throw new RequestError(404, 'Bay not found');
  return db.collection('qr_bays').doc(id);
}

function validateBay(bay, course) {
  if (!bay?.enabled || !Number.isInteger(bay.bay_number) || bay.bay_number < 1 ||
      (bay.bay_side !== undefined && !['A', 'B'].includes(bay.bay_side)) ||
      !course || courseOperation(course).kind !== 'driving_range') {
    throw new RequestError(404, 'Bay not found');
  }
}

// The bay page embeds its Customer's restaurant menu only when exactly one
// active restaurant menu is registered; otherwise the menu link is hidden.
async function restaurantMenuSlug(db, customerId) {
  if (typeof customerId !== 'string' || !customerId) return null;
  const menus = (await db.collection('customers').doc(customerId).collection('menus').get()).docs
    .map((doc) => doc.data())
    .filter((menu) => menu.type === 'restaurant' && menu.state === 'active' && typeof menu.slug === 'string' && menu.slug);
  return menus.length === 1 ? menus[0].slug : null;
}

async function publicBay(db, id) {
  const snapshot = await bayRef(db, id).get();
  if (!snapshot.exists) throw new RequestError(404, 'Bay not found');
  const bay = snapshot.data();
  if (mode() === 'customer' && !bay.service_id) throw new RequestError(503, 'Customer service reference is unavailable');
  const course = await coursesCollection(db, bay.customer_id).doc(bay.course_id).get();
  const service = await requireService(db, bay.customer_id, bay.service_id || bay.course_id);
  validateBay(bay, mode() === 'customer' ? service : course.exists ? course.data() : null);
  const available = resolveCourseServiceState(service).active;
  const menuSlug = available ? await restaurantMenuSlug(db, bay.customer_id) : null;
  return {
    bay_number: bay.bay_number,
    ...(bay.bay_side ? { bay_side: bay.bay_side } : {}),
    course_name: mode() === 'customer' ? service.course_name : course.data().course_name,
    available,
    ...(menuSlug ? { restaurant_menu_slug: menuSlug } : {}),
  };
}

async function acceptQrRequest(db, id, operationId, networkId, now = new Date()) {
  const ref = bayRef(db, id);
  if (typeof operationId !== 'string' || !OPERATION_ID.test(operationId)) {
    throw new RequestError(400, 'A valid submission ID is required');
  }
  if (typeof networkId !== 'string' || !/^[a-f0-9]{64}$/.test(networkId)) {
    throw new RequestError(503, 'Request protection is unavailable');
  }
  const receiptRef = ref.collection('submissions').doc(operationId);
  const requestRef = db.collection('requests').doc();
  return db.runTransaction(async (transaction) => {
    const baySnapshot = await transaction.get(ref);
    if (!baySnapshot.exists) throw new RequestError(404, 'Bay not found');
    const bay = baySnapshot.data();
    if (mode() === 'customer' && !bay.service_id) throw new RequestError(503, 'Customer service reference is unavailable');
    await assertOwner(db, bay.customer_id, transaction);
    const [courseSnapshot, serviceSnapshot, receipt] = await Promise.all([
      transaction.get(coursesCollection(db, bay.customer_id).doc(bay.course_id)),
      transaction.get(serviceRef(db, bay.customer_id, bay.service_id || bay.course_id)),
      transaction.get(receiptRef),
    ]);
    const course = mode() === 'customer'
      ? serviceSnapshot.exists ? serviceSnapshot.data() : null
      : courseSnapshot.exists ? courseSnapshot.data() : null;
    validateBay(bay, course);
    // A lost response remains the same submission even after suspension or completion.
    if (receipt.exists) return { status: 'accepted' };
    if (!serviceSnapshot.exists) {
      throw new RequestError(503, 'Customer service storage context is unavailable');
    }
    if (!resolveCourseServiceState(serviceSnapshot.data()).active) {
      throw new RequestError(409, 'Server requests are currently unavailable. Please visit the restaurant.');
    }
    const window = Math.floor(now.getTime() / 60000);
    const networkRef = db.collection('qr_request_limits').doc(`${networkId}-${window}`);
    const [network, bayWindow, outstanding] = await Promise.all([
      transaction.get(networkRef),
      transaction.get(ref.collection('rate_windows').doc(String(window))),
      bay.active_request_id
        ? transaction.get(db.collection('requests').doc(bay.active_request_id))
        : Promise.resolve(null),
    ]);
    if ((network.data()?.count || 0) >= 120 || (bayWindow.data()?.count || 0) >= 60) {
      throw new RequestError(429, 'Too many submissions. Please wait a minute and retry.');
    }
    if (bay.active_request_id && (!outstanding?.exists ||
        !['new', 'confirmed'].includes(outstanding.data().status))) {
      throw new RequestError(503, 'This bay needs staff assistance. Please visit the restaurant.');
    }
    const acceptedId = bay.active_request_id || requestRef.id;
    const expiresAt = new Date(now.getTime() + 2 * 86400000);
    transaction.set(networkRef, { count: (network.data()?.count || 0) + 1, expires_at: expiresAt });
    transaction.set(bayWindow.ref, { count: (bayWindow.data()?.count || 0) + 1, expires_at: expiresAt });
    transaction.set(receiptRef, { request_id: acceptedId, accepted_at: now });
    if (!bay.active_request_id) {
      const local = resolveCourseLocalDateHour(now, course.timezone);
      transaction.set(requestRef, {
        customer_id: bay.customer_id,
        service_id: bay.service_id || bay.course_id,
        course_id: bay.course_id,
        course_name: course.course_name,
        bay_id: id,
        bay_number: bay.bay_number,
        ...(bay.bay_side ? { bay_side: bay.bay_side } : {}),
        location_label: `Bay ${bay.bay_number}${bay.bay_side || ''}`,
        source: 'qr',
        event_type: 'server_request',
        status: 'new',
        received_at: FieldValue.serverTimestamp(),
        confirmed_at: null,
        completed_at: null,
        cancelled_at: null,
        operator_id: null,
        course_local_date: local.date,
        course_local_hour: local.hour,
      });
      transaction.update(ref, { active_request_id: acceptedId });
    }
    return { status: 'accepted' };
  });
}

module.exports = {
  MAX_BAY_COUNT,
  publicBay,
  acceptQrRequest,
  generateBayMappings,
  getQrBayRegister,
  provisionQrBays,
  provisionQrBayCount,
  validateBayMappings,
};
