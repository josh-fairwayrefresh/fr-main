const functions = require('@google-cloud/functions-framework');
const { publicReviewConfiguration, provisionPublicReviewer } = require('./lib/public_sandbox_review');
const { Firestore, FieldValue } = require('@google-cloud/firestore');
require('./notifier');
require('./daily_reports');
const { PRODUCTION_PROJECT_ID, resolveRuntimeEnvironment } = require('./lib/environment');
const { createCustomer, updateCustomer } = require('./lib/fleet/customers');
const { createCourse, getCourseForCustomer, updateCourse, coursesCollection } = require('./lib/fleet/courses');
const { resolveCourseServiceState, resolveServiceGroup, requireService, serviceRef } = require('./lib/course_service');
const operationalStorage = require('./lib/operational_storage');
const {
  aggregateCourseReports,
  historyRequestsInRange,
  periodBounds,
  reportCoursePeriods,
} = require('./lib/service_reporting');
const {
  authenticateDeviceCredential,
  updateDeviceAssignment,
  updateDeviceState,
  updateDeviceMetadata,
  recordDeviceService,
  recordDeviceCommissioning,
} = require('./lib/fleet/devices');
const {
  provisionNewDevice,
  issueCredentialForExistingDevice,
  ProvisioningError,
} = require('./lib/fleet/provisioning');
const {
  CredentialLifecycleError,
  prepareCredentialRotation,
  activateCredentialRotation,
  cancelCredentialRotation,
  getCredentialRotationStatus,
  getPendingCredentialRotationStatus,
} = require('./lib/fleet/credential_lifecycle');
const {
  isDeviceCommunicationAllowed,
  isValidEventType,
  EVENT_TYPES,
  deriveHoleFromLocation,
  deriveDisplayLabelFromLocation,
  DEMAND_WINDOW_MS,
} = require('./lib/fleet/schema');
const { resolveDeviceHierarchy, resolveCourseLocalDateHour } = require('./lib/fleet/hierarchy');
const { createOtaService, OtaError, HARDWARE_ID } = require('./lib/ota/ota_service');
const { createGcsArtifactStore } = require('./lib/ota/gcs_artifact_store');
const inventory = require('./lib/inventory');
const customerMenus = require('./lib/customer_menus');
const customerBranding = require('./lib/customer_branding');
const restaurantCatalog = require('./lib/restaurant_catalog');
const crypto = require('crypto');
const { courseOperation } = require('./lib/course_operation');
const { RequestError, transitionRequest, completeCommandId } = require('./lib/request_lifecycle');
const {
  publicBay, acceptQrRequest, getQrBayRegister, provisionQrBayCount,
} = require('./lib/qr_requests');
const { renderSignsPdf } = require('./scripts/qr_signs');
const { generateButtonReport, ButtonReportError } = require('./lib/button_activity_report');
const { CourseLocationError, geocodeCourseLocation } = require('./lib/course_weather');
const {
  RequestReportingError,
  listExcludedRequests,
  setRequestReportingState,
} = require('./lib/request_reporting');
const { renderButtonReport } = require('./lib/button_report_pdf');
const {
  getOperatorAssignment,
  getNotificationPreferences,
  registerPushSubscription,
  setNotificationPreference,
} = require('./lib/operator_notifications');
const {
  AUTHORIZATION_SCHEMA_VERSION,
  getUserAccess,
  listCustomerCourses,
  normalizeAccessRecord,
  resolveAuthorizedCourses,
  validateAccessRecord,
} = require('./lib/user_access');

const DEVICE_KEY_HEADER = 'x-fairway-device-key';
const OPERATOR_AUTH_HEADER = 'authorization';
const COMPLETE_COMMAND_TYPE = 'complete';
const MAX_ADMIN_DIRECTORY_ENTRIES = 10000;
const MAX_ADMIN_DIRECTORY_RESPONSE_BYTES = 8 * 1024 * 1024;
const MANAGED_USER_EMAIL_DOMAIN = 'fairwayrefresh.com';
const MANAGED_USERNAME_PATTERN = /^[a-z0-9]+(?:[._-][a-z0-9]+)*$/;
const MAX_MANAGED_USERNAME_LENGTH = 64;
const MIN_MANAGED_PASSWORD_LENGTH = 12;
const MAX_MANAGED_PASSWORD_LENGTH = 128;
const PROTECTED_SYSTEM_ADMIN_UIDS = Object.freeze({
  'fairway-refresh-sandbox-260930': Object.freeze([
    'zY75qapxaIYe0Z35Ss8lOQwdUq72',
  ]),
  'savvy-kit-496703-r5': Object.freeze([
    '8ChxN9ikI3Zi4H4Tq4cS1dJSAQH3',
    'ALri7tjCy1XsXz0TcYQ6oyQs9of2',
  ]),
});

class AdminDirectoryError extends Error {
  constructor(code, message, status = 503) {
    super(message);
    this.name = 'AdminDirectoryError';
    this.code = code;
    this.status = status;
  }
}

function resolveProtectedSystemAdminUids(projectId, configuration = PROTECTED_SYSTEM_ADMIN_UIDS) {
  const isProduction = projectId === PRODUCTION_PROJECT_ID;
  const invalidConfiguration = () => {
    throw new Error('Protected System Administrator configuration is invalid');
  };

  if (typeof projectId !== 'string' || !projectId) {
    return invalidConfiguration();
  }
  if (!configuration || typeof configuration !== 'object' || Array.isArray(configuration)) {
    if (isProduction) return invalidConfiguration();
    return [];
  }

  if (!Object.prototype.hasOwnProperty.call(configuration, projectId)) {
    if (isProduction) return invalidConfiguration();
    return [];
  }

  const protectedUids = configuration[projectId];
  if (!Array.isArray(protectedUids)
      || protectedUids.length === 0
      || protectedUids.some((uid) => typeof uid !== 'string' || !uid.trim() || uid.trim() !== uid)
      || new Set(protectedUids).size !== protectedUids.length) {
    return invalidConfiguration();
  }

  return protectedUids;
}

const KNOWN_STALE_DEVICE_FIELDS = Object.freeze({
  'FRB-0002': new Set(['hardware_revision', 'firmware_generation']),
});

function availability(value, stale = false, unavailableAtAcquisition = false) {
  if (stale) return 'known_stale';
  if (value === null || value === undefined) {
    return unavailableAtAcquisition ? 'unavailable_at_acquisition' : 'not_recorded';
  }
  return 'available';
}

async function verifyFirebaseIdToken(token, { checkRevoked = false } = {}) {
  const { getApps, initializeApp } = require('firebase-admin/app');
  const { getAuth } = require('firebase-admin/auth');

  if (getApps().length === 0) {
    initializeApp({
      projectId: process.env.GOOGLE_CLOUD_PROJECT || process.env.FAIRWAY_GCP_PROJECT,
    });
  }

  return getAuth().verifyIdToken(token, checkRevoked);
}

/*
 * The Admin service checks revocation (which also rejects disabled accounts), so
 * deactivation and password resets take effect on its next request; its runtime
 * identity holds Firebase Auth access. The receiver keeps signature/expiry
 * verification: its identity has no Auth access, so a deactivated user's
 * already-issued token remains usable there until expiry (at most one hour).
 */
function operatorTokenVerifier(serviceMode) {
  const checkRevoked = serviceMode === 'admin';
  return (token) => verifyFirebaseIdToken(token, { checkRevoked });
}

function toDate(value) {
  if (value instanceof Date) {
    return value;
  }

  if (value && typeof value.toDate === 'function') {
    return value.toDate();
  }

  return null;
}

function setCorsHeaders(res) {
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
}

function sendCorsOk(res) {
  setCorsHeaders(res);
  return res.status(204).send('');
}

/*
 * Builds the production Device-event/status-update handlers against the
 * given Firestore client. Production registers these against a real
 * Firestore instance below; tests call this same factory with the fake
 * Firestore double so the identical handler logic executes in both cases
 * (no test-only duplicate handler).
 */
function createFairwayHandlers(db, {
  verifyOperatorToken = verifyFirebaseIdToken,
  firebaseAuth = null,
  now = () => new Date(),
  buttonReportSource,
  fetchImpl = (...args) => fetch(...args),
  allowedAdminOrigins = [],
  vapidPublicKey = process.env.FAIRWAY_VAPID_PUBLIC_KEY || null,
  vapidKeyVersion = process.env.FAIRWAY_VAPID_KEY_VERSION || null,
  qrEnabled = process.env.FAIRWAY_QR_ENABLED === 'true',
  qrRateKey = process.env.FAIRWAY_QR_RATE_KEY,
  publicReviewAccess = publicReviewConfiguration(),
  protectedSystemAdminUids = resolveProtectedSystemAdminUids(
    process.env.GOOGLE_CLOUD_PROJECT || process.env.GCLOUD_PROJECT || process.env.FAIRWAY_GCP_PROJECT
  ),
  artifactStore = null,
  artifactDeliveryEnabled = false,
  acceptedOtaReleases,
  otaPublicationApprovals,
  headquartersTimeZone,
} = {}) {
  const otaService = createOtaService(db, {
    artifactStore, now, acceptedReleases: acceptedOtaReleases,
    publicationApprovals: otaPublicationApprovals, headquartersTimeZone, artifactDeliveryEnabled,
  });
  /*
   * Persists a golfer request using the validated demand-window suppression.
   * The window query and the new record are one transaction: Firestore's
   * serializable transactions prevent concurrent deliveries from both
   * passing the query and creating duplicate authoritative records.
   * Service-suspended presses use the same fixed window against their
   * rejected records, so device retries and repeat presses within it do not
   * create further records or notifications, while still returning 503.
   */
  async function persistButtonPressRequest(res, deviceId, device, body, eventType, course, now, rejection = null) {
    const requests = db.collection('requests');
    const requestRef = requests.doc();
    const windowQuery = requests
      .where('device_id', '==', deviceId)
      .where('status', 'in', rejection ? ['rejected'] : ['new', 'confirmed'])
      .where('demand_window_expires_at', '>', now);

    const courseLocalDateHour = course
      ? resolveCourseLocalDateHour(now, course.timezone)
      : null;

    const requestDoc = {
      customer_id: device.customer_id || null,
      course_id: device.course_id || 'unknown_course',
      service_id: course?.service_id || device.service_id || device.course_id || 'unknown_service',
      course_name: device.course_name || null,
      device_id: deviceId,
      device_label: deriveDisplayLabelFromLocation(device.location),
      service_group: resolveServiceGroup(device.service_group),
      hole: deriveHoleFromLocation(device.location),
      event_type: eventType,
      status: rejection ? 'rejected' : 'new',
      source: 'nrf9151',
      received_at: FieldValue.serverTimestamp(),
      confirmed_at: null,
      completed_at: null,
      operator_id: null,
      repeat_press_count: 0,
      last_repeat_press_at: null,
      demand_window_expires_at: new Date(now.getTime() + DEMAND_WINDOW_MS),
      device_state_at_request: device.state,
      course_local_date: courseLocalDateHour ? courseLocalDateHour.date : null,
      course_local_hour: courseLocalDateHour ? courseLocalDateHour.hour : null,
      raw_payload: body,
      ...(rejection ? {
        rejection_reason: 'service_suspended',
        rejected_at: FieldValue.serverTimestamp(),
        service_state_at_receipt: {
          active: rejection.active,
          suspended: rejection.suspended,
          service_group: resolveServiceGroup(device.service_group),
        },
      } : {}),
    };

    const existingRequestId = await db.runTransaction(async (transaction) => {
      if (requestDoc.customer_id) await operationalStorage.assertOwner(db, requestDoc.customer_id, transaction);
      const openRequests = await transaction.get(windowQuery);
      // An operator-cleared rejection closes its window, as COMPLETE/Cancel do.
      const existing = openRequests.docs.find((doc) => !(rejection && doc.data().rejected_cleared_at));
      if (existing) return existing.id;
      transaction.set(requestRef, requestDoc);
      return null;
    });

    if (existingRequestId) {
      console.log('Suppressed duplicate button request because its demand window remains active:', {
        device_id: deviceId,
        existing_request_id: existingRequestId,
        service_suspended: Boolean(rejection),
      });
      if (rejection) {
        return res.status(503).json({
          status: 'service_unavailable',
          event_type: EVENT_TYPES.BUTTON_PRESS,
          request_id: existingRequestId,
          rejection_reason: 'service_suspended',
          duplicate: true,
        });
      }
      return res.status(200).json({
        status: 'accepted',
        event_type: EVENT_TYPES.BUTTON_PRESS,
        request_id: existingRequestId,
        duplicate: true,
      });
    }

    console.log('Fairway button request stored:', {
      request_id: requestRef.id,
      device_id: deviceId,
      event_type: eventType
    });

    if (rejection) {
      return res.status(503).json({
        status: 'service_unavailable',
        event_type: EVENT_TYPES.BUTTON_PRESS,
        request_id: requestRef.id,
        rejection_reason: 'service_suspended',
      });
    }

    return res.status(200).json({
      status: 'accepted',
      event_type: EVENT_TYPES.BUTTON_PRESS,
      request_id: requestRef.id,
    });
  }

  /*
  * Authenticated Device button request entry point. Device lookup,
  * lifecycle-state, credential, and
   * Customer/Course-hierarchy checks happen exactly once here, before any
   * event-type-specific persistence. A Device with no Customer/Course
   * assignment at all is legitimately unassigned and proceeds normally; a
   * Device that claims an assignment which cannot resolve through the
   * authoritative hierarchy is rejected outright, with zero persistence,
   * rather than silently accepted. An event_type outside the known set
   * fails closed rather than being silently treated as button_press.
   */
  async function handleDeviceEvent(req, res) {
    const requestTime = now();
    const body = req.body || {};

    const deviceId = body.device_id || body.device || 'unknown_device';
    const eventType = body.event_type || body.event || EVENT_TYPES.BUTTON_PRESS;
    const presentedCredential = req.get(DEVICE_KEY_HEADER);

    const deviceRef = db.collection('devices').doc(deviceId);
    const deviceSnap = await deviceRef.get();

    if (!deviceSnap.exists) {
      console.warn('Rejected device request from unknown device:', {
        device_id: deviceId
      });

      return res.status(404).send('Unknown device\n');
    }

    const device = deviceSnap.data();

    if (!isDeviceCommunicationAllowed(device.state)) {
      console.warn('Rejected device request from inactive device:', {
        device_id: deviceId
      });

      return res.status(403).send('Inactive device\n');
    }

    if (!authenticateDeviceCredential(device, presentedCredential)) {
      console.warn('Rejected device request with missing or invalid device credential:', {
        device_id: deviceId
      });

      return res.status(401).send('Unauthorized\n');
    }

    const hierarchy = await resolveDeviceHierarchy(db, device);

    if (!hierarchy.valid) {
      console.warn('Rejected device request with invalid Customer/Course hierarchy:', {
        device_id: deviceId
      });

      return res.status(422).send('Invalid device hierarchy\n');
    }

    if (!isValidEventType(eventType)) {
      console.warn('Rejected device request with unknown event_type:', {
        device_id: deviceId,
        event_type: eventType
      });

      return res.status(400).send('Unknown event\n');
    }

    if (eventType === EVENT_TYPES.BUTTON_PRESS && device.state !== 'deployed') {
      console.warn('Rejected operational request from a non-deployed device:', {
        device_id: deviceId,
        state: device.state,
      });
      return res.status(403).send('Device is not deployed\n');
    }

    let serviceGroup;
    try {
      serviceGroup = resolveServiceGroup(device.service_group);
    } catch (error) {
      console.warn('Rejected device request with invalid stored service group:', { device_id: deviceId });
      return res.status(422).send(`${error.message}\n`);
    }
    const serviceState = hierarchy.course
      ? resolveCourseServiceState(hierarchy.course, serviceGroup)
      : null;
    if (serviceState && !serviceState.active) {
      console.log('Rejected golfer request because Course service is unavailable:', {
        device_id: deviceId,
        course_id: device.course_id,
      });
      return persistButtonPressRequest(
        res, deviceId, device, body, eventType, hierarchy.course, requestTime, serviceState
      );
    }

    return persistButtonPressRequest(res, deviceId, device, body, eventType, hierarchy.course, requestTime);
  }

  async function authenticateOperator(req, res) {
    const authorization = req.get(OPERATOR_AUTH_HEADER) || '';
    const match = authorization.match(/^Bearer\s+(.+)$/i);

    if (!match) {
      res.status(401).send('Unauthorized\n');
      return null;
    }

    try {
      const identity = await verifyOperatorToken(match[1]);

      if (!identity || typeof identity.uid !== 'string' || identity.uid.length === 0) {
        res.status(401).send('Unauthorized\n');
        return null;
      }

      return identity;
    } catch {
      console.warn('Rejected operator request with invalid Firebase ID token; invalid_token');
      res.status(401).send('Unauthorized\n');
      return null;
    }
  }

  async function authenticateAdmin(req, res) {
    const identity = await authenticateOperator(req, res);

    if (!identity) {
      return null;
    }

    const access = await getUserAccess(db, identity.uid);
    if (!access?.admin) {
      res.status(403).send('Admin access required\n');
      return null;
    }

    return identity;
  }

  async function authorizeOperator(req, res) {
    const identity = await authenticateOperator(req, res);
    if (!identity) return null;

    const assignment = await getOperatorAssignment(db, identity.uid);
    if (!assignment) {
      res.status(403).send('Assigned course access required\n');
      return null;
    }

    return { identity, assignment };
  }

  function authClient() {
    if (firebaseAuth) return firebaseAuth;
    const { getApps, initializeApp } = require('firebase-admin/app');
    const { getAuth } = require('firebase-admin/auth');
    if (getApps().length === 0) {
      initializeApp({
        projectId: process.env.GOOGLE_CLOUD_PROJECT || process.env.FAIRWAY_GCP_PROJECT,
      });
    }
    return getAuth();
  }

  async function listAdminUsers(req, res) {
    try {
      const authUsers = [];
      const authUids = new Set();
      const pageTokens = new Set();
      let pageToken;
      const auth = authClient();

      do {
        // eslint-disable-next-line no-await-in-loop
        const page = await auth.listUsers(1000, pageToken);
        if (!page || !Array.isArray(page.users) ||
            (page.pageToken !== undefined && page.pageToken !== null &&
              typeof page.pageToken !== 'string')) {
          throw new AdminDirectoryError(
            'user_directory_unavailable',
            'The complete user directory could not be retrieved. Retry.'
          );
        }
        for (const user of page.users) {
          if (!user || typeof user.uid !== 'string' || !user.uid || authUids.has(user.uid)) {
            throw new AdminDirectoryError(
              'user_directory_unavailable',
              'The complete user directory could not be retrieved. Retry.'
            );
          }
          authUids.add(user.uid);
          authUsers.push(user);
          if (authUsers.length > MAX_ADMIN_DIRECTORY_ENTRIES) {
            throw new AdminDirectoryError(
              'user_directory_too_large',
              'The complete user directory exceeds the supported size; no partial list was returned.'
            );
          }
        }

        pageToken = page.pageToken || undefined;
        if (pageToken) {
          if (pageTokens.has(pageToken)) {
            throw new AdminDirectoryError(
              'user_directory_unavailable',
              'The complete user directory could not be retrieved. Retry.'
            );
          }
          pageTokens.add(pageToken);
        }
      } while (pageToken);

      const accessSnapshot = await db.collection('user_access')
        .limit(MAX_ADMIN_DIRECTORY_ENTRIES + 1)
        .get();
      if (accessSnapshot.size > MAX_ADMIN_DIRECTORY_ENTRIES) {
        throw new AdminDirectoryError(
          'user_directory_too_large',
          'The complete user directory exceeds the supported size; no partial list was returned.'
        );
      }

      const records = new Map(accessSnapshot.docs.map((doc) => [doc.id, doc]));
      const orphanRecords = accessSnapshot.docs.filter((doc) => !authUids.has(doc.id));
      if (authUsers.length + orphanRecords.length > MAX_ADMIN_DIRECTORY_ENTRIES) {
        throw new AdminDirectoryError(
          'user_directory_too_large',
          'The complete user directory exceeds the supported size; no partial list was returned.'
        );
      }

      const customerCoursesCache = new Map();
      const users = [];
      for (const user of authUsers) {
        const accessRecord = records.get(user.uid);
        if (!accessRecord) {
          users.push({
            uid: user.uid,
            email: user.email || null,
            display_name: user.displayName || null,
            disabled: user.disabled === true,
            customer_id: null,
            status: 'NOT PROVISIONED',
            access_record_present: false,
            access_record_valid: null,
            authorization: null,
          });
          continue;
        }

        // eslint-disable-next-line no-await-in-loop
        const authorization = await validateAccessRecord(
          db,
          accessRecord.data(),
          customerCoursesCache
        );
        users.push({
          uid: user.uid,
          email: user.email || null,
          display_name: user.displayName || null,
          disabled: user.disabled === true,
          customer_id: typeof accessRecord.get('customer_id') === 'string'
            ? accessRecord.get('customer_id')
            : null,
          status: authorization ? 'PROVISIONED' : 'CONFIGURATION ERROR',
          access_record_present: true,
          access_record_valid: Boolean(authorization),
          authorization,
        });
      }

      for (const accessRecord of orphanRecords) {
        // eslint-disable-next-line no-await-in-loop
        const authorization = await validateAccessRecord(
          db,
          accessRecord.data(),
          customerCoursesCache
        );
        users.push({
          uid: accessRecord.id,
          email: null,
          display_name: null,
          disabled: null,
          customer_id: typeof accessRecord.get('customer_id') === 'string'
            ? accessRecord.get('customer_id')
            : null,
          status: 'ORPHANED RECORD',
          access_record_present: true,
          access_record_valid: Boolean(authorization),
          authorization,
        });
      }

      const response = {
        complete: true,
        users,
        next_page_token: null,
      };
      if (Buffer.byteLength(JSON.stringify(response), 'utf8') >
          MAX_ADMIN_DIRECTORY_RESPONSE_BYTES) {
        throw new AdminDirectoryError(
          'user_directory_too_large',
          'The complete user directory exceeds the supported response size; no partial list was returned.'
        );
      }
      return res.status(200).json(response);
    } catch (error) {
      if (error instanceof AdminDirectoryError) throw error;
      console.error(
        'Admin user directory reconciliation failed:',
        error.code || error.message || 'unclassified error'
      );
      throw new AdminDirectoryError(
        'user_directory_unavailable',
        'The complete user directory could not be retrieved. Retry.'
      );
    }
  }

  function isAuthorizationRequest(body) {
    if (body.schema_version === 3) {
      return Boolean(normalizeAccessRecord(body));
    }
    return typeof body.admin === 'boolean' &&
      Array.isArray(body.course_ids) &&
      body.course_ids.every((courseId) => typeof courseId === 'string' && courseId) &&
      new Set(body.course_ids).size === body.course_ids.length;
  }

  function hasExactFields(body, fields) {
    return Boolean(body) && typeof body === 'object' && !Array.isArray(body) &&
      Object.keys(body).length === fields.length &&
      Object.keys(body).every((field) => fields.includes(field));
  }

  // Shared by access updates and user creation so both enforce one entitlement contract.
  async function resolveRequestedAuthorization(body) {
    if (body.schema_version === 3) {
      const access = await validateAccessRecord(db, body);
      if (!access) return { error: 'invalid_authorization' };
      return { v3: access, admin: access.admin };
    }
    if (body.admin) {
      if (body.customer_id !== null || body.course_ids.length !== 0) {
        return { error: 'admin_scope_must_be_global' };
      }
      return { admin: true, customerId: null, courseIds: [], canonicalCourses: [] };
    }
    if (typeof body.customer_id !== 'string' || !body.customer_id) {
      return { error: 'customer_required' };
    }
    const customer = await db.collection('customers').doc(body.customer_id).get();
    if (customer.data()?.authorization_schema_version === 3) return { error: 'schema3_update_required' };
    const canonicalCourses = await listCustomerCourses(db, body.customer_id);
    if (!canonicalCourses) return { error: 'customer_not_found' };
    if (body.course_ids.some((courseId) => !canonicalCourses.some((course) => course.course_id === courseId))) {
      return { error: 'course_not_in_customer' };
    }
    return {
      admin: false,
      customerId: body.customer_id,
      courseIds: body.course_ids,
      canonicalCourses,
    };
  }

  function accessRecord(authorization, actingUid) {
    if (authorization.v3) return {
      ...authorization.v3,
      updated_at: FieldValue.serverTimestamp(),
      updated_by: actingUid,
      enabled: true,
    };
    const legacyCourses = authorization.admin
      ? []
      : authorization.courseIds.length
        ? authorization.canonicalCourses.filter((course) => authorization.courseIds.includes(course.course_id))
        : authorization.canonicalCourses;
    return {
      schema_version: AUTHORIZATION_SCHEMA_VERSION,
      admin: authorization.admin,
      customer_id: authorization.customerId,
      course_ids: authorization.courseIds,
      updated_at: FieldValue.serverTimestamp(),
      updated_by: actingUid,
      user_type: authorization.admin ? 'fairway_staff' : 'customer_staff',
      enabled: true,
      courses: legacyCourses.map((course) => ({
        customer_id: course.customer_id,
        course_id: course.course_id,
        ...(operationalStorage.mode() === 'customer' ? { service_id: course.service_id || course.course_id } : {}),
        course_name: course.course_name,
      })),
    };
  }

  async function listActiveAuthUids() {
    const active = new Set();
    let token;
    do {
      // eslint-disable-next-line no-await-in-loop
      const page = await authClient().listUsers(1000, token);
      page.users.filter((user) => !user.disabled).forEach((user) => active.add(user.uid));
      token = page.pageToken;
    } while (token);
    return active;
  }

  async function getAuthUserOrNull(uid) {
    try {
      return await authClient().getUser(uid);
    } catch (error) {
      if (error.code === 'auth/user-not-found') return null;
      throw error;
    }
  }

  function managedPasswordError(password) {
    if (typeof password !== 'string') return 'invalid_password';
    if (password.length < MIN_MANAGED_PASSWORD_LENGTH || password.length > MAX_MANAGED_PASSWORD_LENGTH) {
      return 'password_length';
    }
    return null;
  }

  // Firebase Auth errors are mapped to stable codes; request bodies (and so
  // passwords) are never logged or echoed.
  function sendAuthServiceError(res, error, operation) {
    const code = typeof error?.code === 'string' ? error.code : 'unclassified';
    if (code === 'auth/user-not-found') return res.status(404).json({ error: 'user_not_found' });
    if (code === 'auth/email-already-exists') return res.status(409).json({ error: 'user_already_exists' });
    if (code === 'auth/invalid-email') return res.status(400).json({ error: 'invalid_username' });
    if (code === 'auth/invalid-password' || code === 'auth/password-does-not-meet-requirements') {
      return res.status(400).json({ error: 'password_rejected' });
    }
    console.error(`Admin user ${operation} failed; ${code}`);
    return res.status(502).json({ error: 'authentication_service_unavailable' });
  }

  async function updateAdminUserAccess(req, res, actingAdmin, uid) {
    const body = req.body;
    const fields = body?.schema_version === 3
      ? ['schema_version', 'admin', 'customer_id', 'menu_ids', 'service_ids']
      : ['admin', 'customer_id', 'course_ids'];
    if (!hasExactFields(body, fields) || !isAuthorizationRequest(body)) {
      return res.status(400).json({ error: 'invalid_authorization' });
    }

    const authUser = await getAuthUserOrNull(uid);
    if (!authUser) return res.status(404).json({ error: 'user_not_found' });
    const authorization = await resolveRequestedAuthorization(body);
    if (authorization.error) return res.status(400).json({ error: authorization.error });

    if (!body.admin && protectedSystemAdminUids.includes(uid)) {
      return res.status(403).json({ error: 'protected_system_admin' });
    }

    const accessRef = db.collection('user_access').doc(uid);
    const accessCollection = db.collection('user_access');
    const record = accessRecord(authorization, actingAdmin.uid);

    let activeAuthUsers = null;
    await db.runTransaction(async (transaction) => {
      const records = await transaction.get(accessCollection);
      const current = records.docs.find((doc) => doc.id === uid);
      const currentAccess = current ? normalizeAccessRecord(current.data()) : null;
      for (const customerId of new Set([record.customer_id, currentAccess?.customer_id].filter(Boolean))) {
        await operationalStorage.assertOwner(db, customerId, transaction);
      }
      if (current?.data()?.schema_version === 3 && body.schema_version !== 3) {
        const error = new Error('Legacy access updates cannot modify v3 authorization');
        error.code = 'schema3_update_required';
        throw error;
      }
      if (currentAccess?.admin === true && body.admin === false && !activeAuthUsers) {
        activeAuthUsers = await listActiveAuthUids();
      }
      const adminCount = records.docs.filter((doc) => (
        normalizeAccessRecord(doc.data())?.admin &&
        (!activeAuthUsers || activeAuthUsers.has(doc.id))
      )).length;
      if (currentAccess?.admin === true && body.admin === false && adminCount <= 1) {
        const error = new Error('At least one Admin must remain authorized');
        error.code = 'last_admin';
        throw error;
      }
      transaction.set(accessRef, record, { merge: true });
    });

    const saved = await getUserAccess(db, authUser.uid);
    return res.status(200).json({ uid, authorization: saved });
  }

  /*
   * Creates a Firebase Auth account plus its user_access record. The account
   * is created disabled and only enabled after its access record exists, so a
   * partial failure never leaves an enabled account with undefined access.
   */
  async function createAdminUser(req, res, actingAdmin) {
    const body = req.body;
    const authorizationBody = body?.schema_version === 3
      ? { schema_version: body.schema_version, admin: body.admin, customer_id: body.customer_id,
        menu_ids: body.menu_ids, service_ids: body.service_ids }
      : body;
    const userFields = body?.schema_version === 3
      ? ['username', 'password', 'schema_version', 'admin', 'customer_id', 'menu_ids', 'service_ids']
      : ['username', 'password', 'admin', 'customer_id', 'course_ids'];
    if (!hasExactFields(body, userFields) || !isAuthorizationRequest(authorizationBody)) {
      return res.status(400).json({ error: 'invalid_user_request' });
    }
    if (typeof body.username !== 'string' ||
        body.username.length > MAX_MANAGED_USERNAME_LENGTH ||
        !MANAGED_USERNAME_PATTERN.test(body.username)) {
      return res.status(400).json({ error: 'invalid_username' });
    }
    const passwordError = managedPasswordError(body.password);
    if (passwordError) return res.status(400).json({ error: passwordError });
    const authorization = await resolveRequestedAuthorization(authorizationBody);
    if (authorization.error) return res.status(400).json({ error: authorization.error });

    const email = `${body.username}@${MANAGED_USER_EMAIL_DOMAIN}`;
    let created;
    try {
      created = await authClient().createUser({ email, password: body.password, disabled: true });
    } catch (error) {
      return sendAuthServiceError(res, error, 'creation');
    }

    try {
      const record = accessRecord(authorization, actingAdmin.uid);
      await db.runTransaction(async transaction => {
        if (record.customer_id) await operationalStorage.assertOwner(db, record.customer_id, transaction);
        transaction.set(db.collection('user_access').doc(created.uid), record);
      });
    } catch (accessError) {
      console.error(`Admin user creation access write failed; ${accessError.code || 'unclassified'}`);
      try {
        await authClient().deleteUser(created.uid);
      } catch (cleanupError) {
        console.error(`Admin user creation compensation failed; ${cleanupError.code || 'unclassified'}`);
        return res.status(500).json({
          error: 'user_creation_incomplete',
          uid: created.uid,
          email,
          disabled: true,
        });
      }
      return res.status(500).json({ error: 'user_creation_failed' });
    }

    try {
      await authClient().updateUser(created.uid, { disabled: false });
    } catch (error) {
      console.error(`Admin user creation activation failed; ${error.code || 'unclassified'}`);
      return res.status(500).json({
        error: 'user_activation_incomplete',
        uid: created.uid,
        email,
        disabled: true,
      });
    }

    return res.status(201).json({
      uid: created.uid,
      email,
      disabled: false,
      authorization: await getUserAccess(db, created.uid),
    });
  }

  async function resetAdminUserPassword(req, res, actingAdmin, uid) {
    if (!hasExactFields(req.body, ['password'])) {
      return res.status(400).json({ error: 'invalid_password_request' });
    }
    const passwordError = managedPasswordError(req.body.password);
    if (passwordError) return res.status(400).json({ error: passwordError });
    if (uid === actingAdmin.uid) return res.status(409).json({ error: 'cannot_modify_own_account' });
    if (protectedSystemAdminUids.includes(uid)) {
      return res.status(403).json({ error: 'protected_system_admin' });
    }

    try {
      await authClient().updateUser(uid, { password: req.body.password });
    } catch (error) {
      return sendAuthServiceError(res, error, 'password reset');
    }
    try {
      await authClient().revokeRefreshTokens(uid);
    } catch (error) {
      console.error(`Admin user password reset session revocation failed; ${error.code || 'unclassified'}`);
      return res.status(500).json({ error: 'session_revocation_incomplete', uid, password_reset: true });
    }
    return res.status(200).json({ uid, password_reset: true, sessions_revoked: true });
  }

  async function setAdminUserStatus(req, res, actingAdmin, uid) {
    if (!hasExactFields(req.body, ['disabled']) || typeof req.body.disabled !== 'boolean') {
      return res.status(400).json({ error: 'invalid_status_request' });
    }
    const { disabled } = req.body;
    const authUser = await getAuthUserOrNull(uid);
    if (!authUser) return res.status(404).json({ error: 'user_not_found' });

    if (disabled) {
      if (uid === actingAdmin.uid) return res.status(409).json({ error: 'cannot_modify_own_account' });
      if (protectedSystemAdminUids.includes(uid)) {
        return res.status(403).json({ error: 'protected_system_admin' });
      }
      if ((await getUserAccess(db, uid))?.admin === true) {
        const activeAuthUsers = await listActiveAuthUids();
        const accessRecords = await db.collection('user_access').get();
        const remainingAdmins = accessRecords.docs.filter((doc) => (
          doc.id !== uid &&
          activeAuthUsers.has(doc.id) &&
          normalizeAccessRecord(doc.data())?.admin
        )).length;
        if (remainingAdmins === 0) return res.status(409).json({ error: 'last_admin_required' });
      }
    }

    try {
      await authClient().updateUser(uid, { disabled });
    } catch (error) {
      return sendAuthServiceError(res, error, disabled ? 'deactivation' : 'reactivation');
    }
    if (disabled) {
      try {
        await authClient().revokeRefreshTokens(uid);
      } catch (error) {
        console.error(`Admin user deactivation session revocation failed; ${error.code || 'unclassified'}`);
        return res.status(500).json({ error: 'session_revocation_incomplete', uid, disabled: true });
      }
    }
    return res.status(200).json({ uid, disabled });
  }

  async function deleteAdminUser(req, res, actingAdmin, uid) {
    if (uid === actingAdmin.uid) return res.status(409).json({ error: 'cannot_modify_own_account' });
    if (protectedSystemAdminUids.includes(uid)) {
      return res.status(403).json({ error: 'protected_system_admin' });
    }

    let authUser;
    try {
      authUser = await getAuthUserOrNull(uid);
    } catch (error) {
      return sendAuthServiceError(res, error, 'deletion');
    }

    const accessRef = db.collection('user_access').doc(uid);
    const accessSnapshot = await accessRef.get();
    if (!authUser && !accessSnapshot.exists) {
      return res.status(404).json({ error: 'user_not_found' });
    }

    let authenticationDeleted = false;
    let accessRecordDeleted = false;
    const activeGlobalAdmin = authUser && !authUser.disabled &&
      normalizeAccessRecord(accessSnapshot.data())?.admin === true;

    if (activeGlobalAdmin) {
      try {
        const activeAuthUsers = await listActiveAuthUids();
        await db.runTransaction(async (transaction) => {
          const records = await transaction.get(db.collection('user_access'));
          const activeAdmins = records.docs.filter((doc) => (
            activeAuthUsers.has(doc.id) &&
            normalizeAccessRecord(doc.data())?.admin === true
          )).length;
          if (activeAdmins <= 1) {
            const error = new Error('At least one active Admin must remain');
            error.code = 'last_admin_required';
            throw error;
          }
          transaction.delete(accessRef);
        });
        accessRecordDeleted = true;
      } catch (error) {
        if (error.code === 'last_admin_required') {
          return res.status(409).json({ error: 'last_admin_required' });
        }
        console.error(`Admin global user access deletion failed; ${error.code || 'unclassified'}`);
        return res.status(500).json({ error: 'user_deletion_failed' });
      }
    }

    if (authUser) {
      try {
        await authClient().deleteUser(uid);
        authenticationDeleted = true;
      } catch (error) {
        if (error.code === 'auth/user-not-found') {
          authenticationDeleted = true;
        } else {
          if (accessRecordDeleted) {
            console.error(`Admin user deletion incomplete; Authentication identity remains after access removal; ${error.code || 'unclassified'}`);
            return res.status(500).json({
              error: 'user_deletion_incomplete',
              uid,
              authentication_deleted: false,
              access_record_deleted: true,
            });
          }
          return sendAuthServiceError(res, error, 'deletion');
        }
      }
    }

    if (accessSnapshot.exists) {
      if (!accessRecordDeleted) {
        try {
          await accessRef.delete();
          accessRecordDeleted = true;
        } catch (error) {
          console.error(`Admin user access deletion failed; ${error.code || 'unclassified'}`);
          return res.status(500).json({
            error: 'user_deletion_incomplete',
            uid,
            authentication_deleted: authenticationDeleted,
            access_record_deleted: false,
          });
        }
      }
    }

    return res.status(200).json({
      uid,
      deleted: true,
      authentication_deleted: authenticationDeleted,
      access_record_deleted: accessRecordDeleted,
    });
  }

  async function getOperatorBootstrap(req, res) {
    const operator = await authorizeOperator(req, res);
    if (!operator) return res;

    return res.status(200).json({
      courses: operator.assignment.courses,
      push: vapidPublicKey && vapidKeyVersion ? {
        vapid_public_key: vapidPublicKey,
        vapid_key_version: vapidKeyVersion,
      } : null,
      notification_preferences: await getNotificationPreferences(
        db,
        operator.identity.uid,
        operator.assignment.courses
      ),
    });
  }

  async function updateOperatorNotificationPreference(req, res) {
    const operator = await authorizeOperator(req, res);
    if (!operator) return res;
    try {
      const preference = await setNotificationPreference(
        db,
        operator.identity.uid,
        req.body?.customer_id,
        req.body?.course_id,
        req.body?.enabled,
        now()
      );
      return res.status(200).json(preference);
    } catch (error) {
      if (/not authorized/.test(error.message)) {
        return res.status(403).send(`${error.message}\n`);
      }
      if (/Invalid notification preference/.test(error.message)) {
        return res.status(400).send(`${error.message}\n`);
      }
      throw error;
    }
  }

  async function postOperatorPushSubscription(req, res) {
    const operator = await authorizeOperator(req, res);
    if (!operator) return res;
    if (!vapidKeyVersion) {
      return res.status(503).send('Push notifications are not configured\n');
    }

    try {
      const result = await registerPushSubscription(db, operator.identity.uid, {
        customerId: req.body?.customer_id,
        courseId: req.body?.course_id,
        subscription: req.body?.subscription,
        userAgent: req.get('user-agent'),
        vapidKeyVersion,
        now: now(),
      });
      return res.status(200).json(result);
    } catch (error) {
      if (/not authorized/.test(error.message)) {
        return res.status(403).send(`${error.message}\n`);
      }
      if (/Invalid push subscription/.test(error.message)) {
        return res.status(400).send(`${error.message}\n`);
      }
      throw error;
    }
  }

  async function authorizedCourse(operator, courseId, customerId = null) {
    const matches = operator.assignment.courses.filter((course) => (
      course.course_id === courseId && (!customerId || course.customer_id === customerId)
    ));
    if (matches.length !== 1) return null;
    const assignment = matches[0];
    if (operationalStorage.mode() === 'customer') {
      const service = await requireService(db, assignment.customer_id, assignment.service_id || assignment.course_id);
      return { ...assignment, ...service, course_id: assignment.service_id || assignment.course_id };
    }
    return getCourseForCustomer(db, assignment.customer_id, assignment.course_id);
  }

  async function courseServiceReadModel(course) {
    const [assignedDevices, service] = await Promise.all([
      db.collection('devices').where('customer_id', '==', course.customer_id)
        .where(operationalStorage.mode() === 'customer' ? 'service_id' : 'course_id', '==', course.service_id || course.course_id).get(),
      requireService(db, course.customer_id, course.course_id),
    ]);
    return {
      customer_id: course.customer_id,
      course_id: course.course_id,
      ...(operationalStorage.mode() === 'customer' ? { service_id: course.service_id || course.course_id } : {}),
      course_name: course.course_name,
      timezone: course.timezone,
      operation_kind: courseOperation(course).kind,
      service_state: resolveCourseServiceState(service),
      on_premise_service_state: resolveCourseServiceState(service, 'on_premise'),
      has_on_premise_devices: assignedDevices.docs.some((document) => (
        document.data().service_group === 'on_premise'
      )),
    };
  }

  function operatorCourseServiceModel(course) {
    const { service_events: _serviceEvents, ...model } = course;
    return model;
  }

  async function courseReportingSummary(course, requestTime, historyRequests) {
    const bounds = periodBounds(requestTime, course.timezone);
    const summaryRangeStart = bounds.weekly.start < bounds.monthly.start
      ? bounds.weekly.start
      : bounds.monthly.start;
    const serviceEvents = serviceRef(db, course.customer_id, course.course_id)
      .collection('service_events');
    const [priorEventSnapshot, periodEventSnapshot, completedRequestSnapshot] = await Promise.all([
      serviceEvents.where('recorded_at', '<', summaryRangeStart)
        .orderBy('recorded_at', 'desc').limit(1).get(),
      serviceEvents.where('recorded_at', '>=', summaryRangeStart)
        .where('recorded_at', '<=', requestTime)
        .orderBy('recorded_at', 'asc').get(),
      db.collection('requests')
        .where('customer_id', '==', course.customer_id)
        .where(operationalStorage.mode() === 'customer' ? 'service_id' : 'course_id', '==', course.service_id || course.course_id)
        .where('completed_at', '>=', summaryRangeStart)
        .where('completed_at', '<=', requestTime)
        .orderBy('completed_at', 'asc')
        .get(),
    ]);
    const events = [
      ...priorEventSnapshot.docs,
      ...periodEventSnapshot.docs,
    ].map((document) => document.data());
    const requests = completedRequestSnapshot.docs.map((document) => document.data());
    const completedHistory = completedRequestSnapshot.docs.map((document) => ({
      request_id: document.id,
      ...document.data(),
    }));
    const historyById = new Map([
      ...historyRequests.map((request) => [request.request_id, request]),
      ...completedHistory.map((request) => [request.request_id, request]),
    ]);
    return reportCoursePeriods(
      course,
      events,
      requests,
      [...historyById.values()],
      requestTime,
    );
  }

  async function getOperatorDashboard(req, res) {
    const operator = await authorizeOperator(req, res);
    if (!operator) return res;
    const requestTime = now();
    let assignedCourses = operator.assignment.courses;
    if (req.query?.course_id !== undefined || req.query?.customer_id !== undefined) {
      const courseId = req.query.course_id;
      const customerId = req.query.customer_id;
      if (typeof courseId !== 'string' || typeof customerId !== 'string') {
        return res.status(400).json({ error: 'invalid_course_context' });
      }
      assignedCourses = assignedCourses.filter((course) => (
        course.course_id === courseId && course.customer_id === customerId
      ));
      if (assignedCourses.length !== 1) {
        return res.status(403).send('Operator is not authorized for this Course\n');
      }
    }
    const courses = (await Promise.all(assignedCourses.map((assignment) =>
      authorizedCourse(operator, assignment.course_id, assignment.customer_id))))
      .filter(Boolean);
    const [serviceCourses, requestSnapshots] = await Promise.all([
      Promise.all(courses.map((course) =>
        courseServiceReadModel(course))),
      Promise.all(courses.map((course) => db.collection('requests')
        .where('customer_id', '==', course.customer_id)
        .where(operationalStorage.mode() === 'customer' ? 'service_id' : 'course_id', '==', course.service_id || course.course_id)
        .get())),
    ]);
    const courseRequests = requestSnapshots.map((snapshot) => (
      snapshot.docs.map((document) => ({ request_id: document.id, ...document.data() }))
    ));
    const courseReports = await Promise.all(courses.map((course, index) => {
      if (courseOperation(course).cart_metrics) {
        return courseReportingSummary(course, requestTime, courseRequests[index]);
      }
      const bounds = periodBounds(requestTime, course.timezone);
      return Object.fromEntries(Object.entries(bounds).map(([period, range]) => [period, {
        history: historyRequestsInRange(courseRequests[index], range),
      }]));
    }));
    const cartReports = courseReports.filter((_, index) => courseOperation(courses[index]).cart_metrics);
    const reports = aggregateCourseReports(cartReports.length ? cartReports : courseReports, {
      includeSummaries: cartReports.length > 0,
    });
    const summaries = Object.fromEntries(Object.entries(reports)
      .map(([period, report]) => [period, report.summary]));
    return res.status(200).json({
      courses: serviceCourses.map(operatorCourseServiceModel),
      reports,
      summaries,
      history: reports.daily.history,
    });
  }

  async function updateCourseService(req, res, action) {
    const operator = await authorizeOperator(req, res);
    if (!operator) return res;
    let group;
    try {
      group = resolveServiceGroup(req.body?.service_group);
    } catch (error) {
      return res.status(400).send(`${error.message}\n`);
    }
    const courseId = req.body?.course_id;
    const course = await authorizedCourse(operator, courseId, req.body?.customer_id);
    if (!course) return res.status(403).send('Operator is not authorized for this Course\n');
    if (!courseOperation(course).physical_devices && group !== 'on_course') {
      return res.status(400).send('This Course has one service control\n');
    }
    const requestTime = now();
    const courseRef = serviceRef(db, course.customer_id, course.course_id);
    const suspended = action === 'suspend';
    const eventRef = courseRef.collection(group === 'on_course' ? 'service_events' : 'on_premise_service_events').doc();
    await db.runTransaction(async (transaction) => {
      const courseSnapshot = await transaction.get(courseRef);
      await operationalStorage.assertOwner(db, course.customer_id, transaction);
      if (!courseSnapshot.exists) throw new Error('Course disappeared during service update');
      if (resolveCourseServiceState(courseSnapshot.data(), group).suspended === suspended) return;
      const stateUpdate = group === 'on_course' ? {
        service_suspension: suspended
          ? { suspended_at: requestTime, suspended_by: operator.identity.uid }
          : null,
      } : {
        on_premise_service: { active: !suspended, updated_at: requestTime, updated_by: operator.identity.uid },
      };
      transaction.update(courseRef, {
        ...stateUpdate,
        updated_at: requestTime,
      });
      transaction.set(eventRef, {
        service_group: group,
        type: suspended ? 'suspended' : 'resumed',
        recorded_at: requestTime,
        operator_id: operator.identity.uid,
      });
    });
    const updated = operationalStorage.mode() === 'customer'
      ? course : await getCourseForCustomer(db, course.customer_id, course.course_id);
    return res.status(200).json(operatorCourseServiceModel(
      await courseServiceReadModel(updated)
    ));
  }

  function requireBodyFields(body, allowedFields) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new Error('Invalid JSON body');
    }

    const fields = Object.keys(body);
    if (fields.length === 0 || fields.some((field) => !allowedFields.includes(field))) {
      throw new Error('Invalid request fields');
    }
  }

  function sendAdminError(res, error) {
    if (error instanceof RequestError) {
      return res.status(error.status).json({ error: error.message });
    }
    if (error instanceof operationalStorage.OperationalStorageError) {
      console.error('Customer operations unavailable:', { code: error.code });
      return res.status(error.status).json({ error: error.code, message: error.message });
    }
    if (error instanceof OtaError) {
      return res.status(error.status).json({
        error: error.code,
        message: error.message,
      });
    }
    if (error instanceof CourseLocationError) {
      return res.status(error.status).json({ error: error.message, code: error.code });
    }
    if (error instanceof ButtonReportError) {
      return res.status(error.status).json({ error: error.message, code: error.code });
    }
    if (error instanceof CredentialLifecycleError) {
      return res.status(error.status).json({
        error: error.code,
        message: error.message,
      });
    }
    if (error instanceof AdminDirectoryError) {
      return res.status(error.status).json({
        error: error.code,
        message: error.message,
      });
    }
    if (error instanceof inventory.InventoryError) {
      return res.status(error.status).json({
        error: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {}),
      });
    }
    if (error instanceof ProvisioningError) {
      if (error.cause?.message === 'Device already has a credential') {
        return res.status(409).json({ error: error.cause.message });
      }
      return res.status(error.status).json({
        error: error.code,
        message: error.message,
        stage: error.stage,
        ...(error.deviceId ? { device_id: error.deviceId } : {}),
        recovery_required: error.stage === 'issue_credential',
      });
    }

    if (/^Unknown (customer_id|course_id|device_id)/.test(error.message)) {
      return res.status(404).json({ error: error.message });
    }
    if (/cross-customer|does not belong to customer|cannot have an active assignment/.test(error.message)) {
      return res.status(409).json({ error: error.message });
    }
    if (/Invalid|require(?:d|s)?|must be assigned|Valid Course/.test(error.message)) {
      return res.status(400).json({ error: error.message });
    }

    throw error;
  }

  function deviceReadModel(deviceSnap, customersById, coursesByPath, otaStatus) {
    const device = deviceSnap.data();
    const identityIsAuthoritative = device.system_identity?.source === 'verified_provenance';
    const customer = device.customer_id ? customersById.get(device.customer_id) : null;
    const course = device.customer_id && device.course_id
      ? coursesByPath.get(`${device.customer_id}/${device.course_id}`)
      : null;
    const values = {
      device_id: deviceSnap.id,
      state: device.state ?? null,
      customer_id: device.customer_id ?? null,
      customer_name: customer?.customer_name ?? null,
      course_id: device.course_id ?? null,
      course_name: course?.course_name ?? null,
      location: device.location ?? null,
      service_group: resolveServiceGroup(device.service_group),
      comments: device.comments ?? null,
      sim_iccid: device.sim_iccid ?? null,
      hardware_revision: device.hardware_revision ?? null,
      firmware_generation: device.firmware_generation ?? null,
      confirmed_firmware_version: otaStatus?.confirmed_firmware_version ?? null,
      confirmed_firmware_at: otaStatus?.confirmed_at ?? null,
      system_identity: identityIsAuthoritative ? {
        source: device.system_identity.source,
        observed_at: device.system_identity.observed_at ?? null,
      } : null,
      commissioning: device.commissioning ?? null,
      service: device.service ?? null,
      credential_status: device.credential ? {
        algorithm: device.credential.algorithm,
        updated_at: device.credential.updated_at,
      } : null,
      created_at: device.created_at ?? null,
      updated_at: device.updated_at ?? null,
    };
    values.field_status = Object.fromEntries(Object.keys(values)
      .filter((field) => field !== 'device_id')
      .map((field) => [field, availability(
        values[field],
        ['hardware_revision', 'firmware_generation'].includes(field) && !identityIsAuthoritative
      )]));
    return values;
  }

  async function listAdminFleet(req, res) {
    const [customersSnap, devicesSnap, otaStatuses] = await Promise.all([
      db.collection('customers').limit(500).get(),
      db.collection('devices').limit(500).get(),
      otaService.listDeviceStatus(),
    ]);

    const customersById = new Map();
    const coursesByPath = new Map();
    const customers = await Promise.all(customersSnap.docs.map(async (customerSnap) => {
      const source = customerSnap.data();
      const [coursesSnap, servicesSnap] = await Promise.all([
        customerSnap.ref.collection('courses').limit(500).get(),
        customerSnap.ref.collection('services').limit(501).get(),
      ]);
      const serviceByContext = new Map(servicesSnap.docs.map((doc) => [doc.data().course_id, doc.data()]));
      const courses = coursesSnap.docs.map((courseSnap) => {
        const courseSource = courseSnap.data();
        const course = {
          course_id: courseSnap.id,
          course_name: courseSource.course_name ?? null,
          timezone: courseSource.timezone ?? null,
          operation_kind: courseOperation(courseSource).kind,
          service_suspension: operationalStorage.mode() === 'customer'
            ? serviceByContext.get(courseSnap.id)?.service_suspension ?? null
            : courseSource.service_suspension ?? null,
          comments: courseSource.comments ?? null,
          course_location: courseSource.course_location ?? null,
        };
        course.field_status = Object.fromEntries(['course_name', 'timezone', 'service_suspension', 'comments', 'course_location']
          .map((field) => [field, availability(course[field])]));
        coursesByPath.set(`${customerSnap.id}/${courseSnap.id}`, course);
        return course;
      });
      const courseById = new Map(courses.map((course) => [course.course_id, course]));
      // Absence or invalid entries are not an empty entitlement directory.
      // Until migration establishes the registry, leave this field unavailable.
      let services;
      if (servicesSnap.size > 0 && servicesSnap.size <= 500 &&
          servicesSnap.docs.every((doc) => (
            operationalStorage.mode() === 'customer'
              ? doc.data().service_id === doc.id
              : doc.data().course_id === doc.id && courseById.has(doc.id)
          ))) {
        services = servicesSnap.docs.map((doc) => {
          const course = courseById.get(doc.data().course_id);
          return {
            service_id: doc.id,
            course_id: doc.data().course_id ?? null,
            name: doc.data().name ?? course?.course_name,
            course_name: operationalStorage.mode() === 'customer' ? doc.data().course_name : course.course_name,
            timezone: operationalStorage.mode() === 'customer' ? doc.data().timezone : course.timezone,
          };
        });
      }
      const customer = {
        customer_id: customerSnap.id,
        customer_name: source.customer_name ?? null,
        comments: source.comments ?? null,
        daily_reports: source.daily_reports ?? { enabled: false, recipient_email: null },
        field_status: {
          customer_name: availability(source.customer_name),
          comments: availability(source.comments),
        },
        courses,
        ...(services ? { services } : {}),
      };
      customersById.set(customerSnap.id, customer);
      return customer;
    }));

    const statusById = new Map(otaStatuses.map((status) => [status.device_id, status]));
    const devices = devicesSnap.docs.map((deviceSnap) =>
      deviceReadModel(deviceSnap, customersById, coursesByPath, statusById.get(deviceSnap.id)));

    return res.status(200).json({
      review_mode: 'production_admin',
      field_status_values: ['available', 'not_recorded', 'unavailable_at_acquisition', 'known_stale'],
      customers,
      devices,
    });
  }

  async function createAdminCustomer(req, res, admin) {
    requireBodyFields(req.body, ['customer_name', 'comments', 'daily_reports']);
    const customer = await createCustomer(db, {
      customerName: req.body.customer_name,
      comments: req.body.comments,
      dailyReports: req.body.daily_reports,
    });
    await customerMenus.ensureProvisionedMenus(db, customer.customer_id, admin.uid);
    return res.status(201).json(customer);
  }

  async function patchAdminCustomer(req, res, customerId) {
    requireBodyFields(req.body, ['customer_name', 'comments', 'daily_reports']);
    const customer = await updateCustomer(db, customerId, {
      customerName: req.body.customer_name,
      comments: req.body.comments,
      dailyReports: req.body.daily_reports,
    });
    return res.status(200).json(customer);
  }

  // Optional "City, ST" label; empty clears it. Resolved to coordinates only when it changes.
  async function resolveCourseLocation(label, current = null) {
    if (label === undefined) return undefined;
    if (label === null || (typeof label === 'string' && label.trim() === '')) return null;
    if (typeof label !== 'string') throw new CourseLocationError('Course location must be "City, ST".');
    if (current && current.label === label.trim()) return undefined;
    return geocodeCourseLocation(label, { fetchImpl });
  }

  async function createAdminCourse(req, res, customerId, admin) {
    requireBodyFields(req.body, ['course_name', 'timezone', 'comments', 'course_location', 'service_schedule', 'operation_kind']);
    const courseLocation = await resolveCourseLocation(req.body.course_location);
    const course = await createCourse(db, {
      customerId,
      courseName: req.body.course_name,
      timezone: req.body.timezone,
      operationKind: req.body.operation_kind,
      comments: req.body.comments,
      courseLocation: courseLocation ?? null,
    });
    await customerMenus.ensureProvisionedMenus(db, customerId, admin.uid);
    return res.status(201).json(course);
  }

  async function patchAdminCourse(req, res, customerId, courseId) {
    if (req.body && typeof req.body === 'object' && Object.hasOwn(req.body, 'operation_kind')) {
      throw new Error('Invalid request: Course operation type is set at creation and cannot be changed');
    }
    requireBodyFields(req.body, ['course_name', 'timezone', 'comments', 'course_location', 'service_schedule']);
    let courseLocation;
    if (req.body.course_location !== undefined) {
      const existing = await getCourseForCustomer(db, customerId, courseId);
      if (!existing) throw new Error(`Unknown course_id: ${courseId}`);
      courseLocation = await resolveCourseLocation(req.body.course_location, existing.course_location);
    }
    const course = await updateCourse(db, customerId, courseId, {
      courseName: req.body.course_name,
      timezone: req.body.timezone,
      comments: req.body.comments,
      courseLocation,
    });
    return res.status(200).json(course);
  }

  async function provisionAdminDevice(req, res) {
    requireBodyFields(req.body, [
      'comments', 'sim_iccid',
    ]);
    const result = await provisionNewDevice(db, {
      comments: req.body.comments,
      simIccid: req.body.sim_iccid,
    });
    res.set('Cache-Control', 'no-store');
    return res.status(201).json({
      device_id: result.deviceId,
      one_time_credential: result.plaintextCredential,
    });
  }

  async function recoverAdminDeviceCredential(res, deviceId, adminUid) {
    const result = await issueCredentialForExistingDevice(db, deviceId, adminUid);
    res.set('Cache-Control', 'no-store');
    return res.status(200).json({
      device_id: result.deviceId,
      one_time_credential: result.plaintextCredential,
    });
  }

  async function patchAdminDeviceAssignment(req, res, deviceId) {
    requireBodyFields(req.body, ['customer_id', 'course_id', 'location', 'service_group']);
    const device = await updateDeviceAssignment(db, deviceId, {
      customerId: req.body.customer_id,
      courseId: req.body.course_id,
      location: req.body.location,
      serviceGroup: req.body.service_group,
    });
    return res.status(200).json(redactDeviceResult(device));
  }

  async function patchAdminDeviceState(req, res, deviceId) {
    requireBodyFields(req.body, ['state', 'customer_id', 'course_id', 'location', 'service_group']);
    const device = await updateDeviceState(db, deviceId, req.body.state, {
      customerId: req.body.customer_id,
      courseId: req.body.course_id,
      location: req.body.location,
      serviceGroup: req.body.service_group,
    });
    return res.status(200).json(redactDeviceResult(device));
  }

  async function patchAdminDeviceMetadata(req, res, deviceId) {
    requireBodyFields(req.body, ['comments', 'sim_iccid']);
    const device = await updateDeviceMetadata(db, deviceId, req.body);
    return res.status(200).json(redactDeviceResult(device));
  }

  function redactDeviceResult(device) {
    const { credential, ...redacted } = device;
    return redacted;
  }

  async function recordAdminDeviceEvent(res, deviceId, admin, event) {
    const recordedAt = FieldValue.serverTimestamp();
    const device = event === 'service'
      ? await recordDeviceService(db, deviceId, admin.uid, recordedAt)
      : await recordDeviceCommissioning(db, deviceId, admin.uid, recordedAt);
    return res.status(200).json(redactDeviceResult(device));
  }

  function csvValue(value) {
    const text = value === null || value === undefined ? '' : String(value);
    return `"${text.replace(/"/g, '""')}"`;
  }

  async function exportDeviceSimCsv(res) {
    const devicesSnap = await db.collection('devices').limit(5000).get();
    const columns = [
      'device_id', 'sim_iccid', 'customer_id', 'customer_name',
      'course_id', 'course_name', 'state',
    ];
    const rows = devicesSnap.docs.map((deviceSnap) => {
      const device = deviceSnap.data();
      return columns.map((column) => csvValue(column === 'device_id' ? deviceSnap.id : device[column])).join(',');
    });

    res.set('Content-Type', 'text/csv; charset=utf-8');
    res.set('Content-Disposition', 'attachment; filename="fairway-device-sim.csv"');
    return res.status(200).send(`${columns.join(',')}\n${rows.join('\n')}\n`);
  }

  async function handleAdminRequest(req, res, path) {
    const admin = await authenticateAdmin(req, res);
    if (!admin) {
      return res;
    }

    try {
      if (req.method === 'GET' && path === '/api/v1/admin/ota/releases') {
        return res.status(200).json({ releases: await otaService.listReleases() });
      }
      const physicalArtifactMatch = path.match(
        /^\/api\/v1\/admin\/ota\/releases\/([^/]+)\/physical-artifact$/
      );
      if (req.method === 'GET' && physicalArtifactMatch) {
        const { release, artifact, programmingCompatibility } = await otaService.getAdminPhysicalArtifact(
          decodeURIComponent(physicalArtifactMatch[1])
        );
        res.set('Content-Type', 'application/octet-stream');
        res.set('Content-Length', String(artifact.length));
        res.set('Cache-Control', 'private, no-store');
        res.set('X-Fairway-Release-Id', release.release_id);
        res.set('X-Fairway-Release-Sha256', release.sha256);
        res.set('X-Fairway-Signing-Fingerprint', release.provenance?.signing_fingerprint || '');
        res.set('X-Fairway-Programming-Compatibility', programmingCompatibility);
        res.set('Access-Control-Expose-Headers',
          'X-Fairway-Release-Id, X-Fairway-Release-Sha256, X-Fairway-Signing-Fingerprint, '
          + 'X-Fairway-Programming-Compatibility');
        return res.status(200).send(artifact);
      }
      if (req.method === 'POST' && path === '/api/v1/admin/ota/releases') {
        return res.status(201).json(await otaService.registerRelease(req.body, admin.uid));
      }
      if (req.method === 'GET' && path === '/api/v1/admin/ota/deployments') {
        return res.status(200).json({
          deployments: await otaService.listDeployments(),
          devices: await otaService.listDeviceStatus(),
        });
      }
      if (req.method === 'GET' && path === '/api/v1/admin/ota/fleet') {
        return res.status(200).json(await otaService.listFleet());
      }
      if (req.method === 'POST' && path === '/api/v1/admin/ota/assignment-reviews') {
        return res.status(201).json(await otaService.prepareAssignment(req.body, admin.uid));
      }
      const otaReviewMatch = path.match(/^\/api\/v1\/admin\/ota\/assignment-reviews\/([a-f0-9-]{36})\/confirm$/);
      if (req.method === 'POST' && otaReviewMatch) {
        return res.status(200).json(await otaService.confirmAssignment(otaReviewMatch[1], admin.uid));
      }
      const otaAssignmentMatch = path.match(
        /^\/api\/v1\/admin\/ota\/devices\/([^/]+)\/assignment$/
      );
      if (req.method === 'POST' && otaAssignmentMatch) {
        if (!req.body || typeof req.body.release_id !== 'string') {
          throw new OtaError('release_required', 'A release ID is required.');
        }
        return res.status(201).json(await otaService.assignRelease(
          decodeURIComponent(otaAssignmentMatch[1]),
          req.body.release_id,
          admin.uid,
          req.body.not_before ?? null
        ));
      }

      if (req.method === 'GET' && path === '/api/v1/admin/requests/excluded') {
        const { customer_id: customerId, course_id: courseId } = req.query || {};
        if (typeof customerId !== 'string' || typeof courseId !== 'string' ||
            !customerId.trim() || !courseId.trim()) {
          return res.status(400).json({ error: 'customer_id and course_id are required' });
        }
        return res.status(200).json(await listExcludedRequests(db, customerId, courseId));
      }
      const reportingStateMatch = path.match(/^\/api\/v1\/admin\/requests\/([^/]+)\/reporting-state$/);
      if (req.method === 'PATCH' && reportingStateMatch) {
        requireBodyFields(req.body, ['customer_id', 'course_id', 'reporting_state']);
        const result = await setRequestReportingState(db, {
          requestId: decodeURIComponent(reportingStateMatch[1]),
          customerId: req.body.customer_id,
          courseId: req.body.course_id,
          reportingState: req.body.reporting_state,
          adminUid: admin.uid,
        });
        return res.status(200).json(result);
      }
      if (req.method === 'POST' && path === '/api/v1/admin/reports/button-activity') {
        requireBodyFields(req.body, ['customer_id', 'course_id', 'start_date', 'end_date']);
        const report = await generateButtonReport(db, req.body, { asOf: now(), source: buttonReportSource, fetchImpl });
        const pdf = await renderButtonReport(report);
        res.set('Cache-Control', 'no-store');
        res.set('Content-Type', 'application/pdf');
        res.set('Content-Disposition', `attachment; filename="cart-request-performance-${req.body.start_date}-${req.body.end_date}.pdf"`);
        return res.status(200).send(pdf);
      }
      const menuAdminMatch = path.match(/^\/api\/v1\/admin\/customers\/([^/]+)\/menus(?:\/([^/]+))?(?:\/(qr))?$/);
      if (menuAdminMatch) {
        const customerId = decodeURIComponent(menuAdminMatch[1]);
        const menuId = menuAdminMatch[2] ? decodeURIComponent(menuAdminMatch[2]) : null;
        if (req.method === 'GET' && !menuId) return res.status(200).json(await customerMenus.listMenus(db, customerId));
        if (req.method === 'POST' && !menuId) return res.status(201).json(await customerMenus.saveMenu(db, customerId, null, req.body, admin.uid));
        if (req.method === 'PATCH' && menuId && !menuAdminMatch[3]) return res.status(200).json(await customerMenus.saveMenu(db, customerId, menuId, req.body, admin.uid));
        if (req.method === 'GET' && menuId && menuAdminMatch[3]) {
          const image = await customerMenus.qr(db, customerId, menuId, req.query?.format);
          res.set('Content-Type', image.type);
          return res.status(200).send(image.data);
        }
      }
      const brandingLogoMatch = path.match(/^\/api\/v1\/admin\/customers\/([^/]+)\/branding\/logo$/);
      if (brandingLogoMatch) {
        const customerId = decodeURIComponent(brandingLogoMatch[1]);
        if (req.method === 'GET') return res.status(200).json(await customerBranding.getBranding(db, customerId));
        if (req.method === 'PUT') return res.status(200).json(await customerBranding.setLogo(db, customerId, req.body, admin.uid));
        if (req.method === 'POST') return res.status(200).json(await customerBranding.setLogoFromSource(db, customerId, req.body, admin.uid));
        if (req.method === 'DELETE') return res.status(200).json(await customerBranding.clearLogo(db, customerId, admin.uid));
        return res.status(405).json({ error: 'method_not_allowed' });
      }
      const qrBaysMatch = path.match(/^\/api\/v1\/admin\/customers\/([^/]+)\/courses\/([^/]+)\/qr-bays(?:\/(signs\.pdf))?$/);
      if (qrBaysMatch) {
        const customerId = decodeURIComponent(qrBaysMatch[1]);
        const courseId = decodeURIComponent(qrBaysMatch[2]);
        if (req.method === 'GET' && !qrBaysMatch[3]) {
          return res.status(200).json(await getQrBayRegister(db, customerId, courseId));
        }
        if (req.method === 'POST' && !qrBaysMatch[3]) {
          if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body) ||
              Object.keys(req.body).length !== 1 || !Object.hasOwn(req.body, 'bay_count') ||
              !Number.isInteger(req.body.bay_count)) {
            return res.status(400).json({ error: 'bay_count must be an integer' });
          }
          return res.status(200).json(await provisionQrBayCount(db, customerId, courseId, req.body.bay_count));
        }
        if (req.method === 'GET' && qrBaysMatch[3] === 'signs.pdf') {
          const register = await getQrBayRegister(db, customerId, courseId);
          if (register.bay_count === 0) {
            return res.status(409).json({ error: 'Provision the permanent bay register before generating signs' });
          }
          const customer = await customerMenus.customerRef(db, customerId).get();
          const branding = await customerBranding.getBranding(db, customerId);
          const logo = branding.logo
            ? await customerBranding.publicLogo(db, customerId, branding.logo.sha256)
            : null;
          const pdf = await renderSignsPdf({
            bays: register.bays,
            origin: 'https://app.fairwayrefresh.com',
            customerId,
            courseId,
            customerName: customer.data().customer_name,
            customerLogo: logo?.data,
          });
          const safeCourseId = courseId.replace(/[^A-Za-z0-9_-]/g, '-');
          res.set('Cache-Control', 'no-store');
          res.set('Content-Type', 'application/pdf');
          res.set('Content-Disposition', `attachment; filename="driving-range-${safeCourseId}-signs.pdf"`);
          return res.status(200).send(pdf);
        }
        return res.status(405).json({ error: 'method_not_allowed' });
      }
      const assetsMatch = path.match(/^\/api\/v1\/admin\/customers\/([^/]+)\/assets$/);
      if (req.method === 'GET' && assetsMatch) {
        const customer = customerMenus.customerRef(db, decodeURIComponent(assetsMatch[1]));
        if (!(await customer.get()).exists) return res.status(404).json({ error: 'customer_not_found' });
        const assets = await customer.collection('assets').get();
        return res.status(200).json({ assets: assets.docs.map((doc) => ({
          asset_id: doc.id, type: doc.data().type, course_id: doc.data().course_id,
          course_name: doc.data().course_name, timezone: doc.data().timezone,
        })) });
      }
      const staffMatch = path.match(/^\/api\/v1\/admin\/customers\/([^/]+)\/staff(?:\/([^/]+))?$/);
      if (staffMatch) {
        const customerId = decodeURIComponent(staffMatch[1]);
        if (req.method === 'GET' && !staffMatch[2]) {
          return res.status(200).json(await inventory.listStaff(db, customerId));
        }
        if (req.method === 'POST' && !staffMatch[2]) {
          return res.status(201).json(await inventory.createStaff(db, customerId, req.body, admin.uid));
        }
        if (req.method === 'PATCH' && staffMatch[2]) {
          return res.status(200).json(await inventory.updateStaff(db, customerId, decodeURIComponent(staffMatch[2]), req.body, admin.uid));
        }
      }
      if (req.method === 'GET' && path === '/api/v1/admin/users') {
        return await listAdminUsers(req, res);
      }
      if (req.method === 'POST' && path === '/api/v1/admin/users') {
        return await createAdminUser(req, res, admin);
      }
      const userAccessMatch = path.match(/^\/api\/v1\/admin\/users\/([^/]+)\/access$/);
      if (req.method === 'PUT' && userAccessMatch) {
        return await updateAdminUserAccess(
          req, res, admin, decodeURIComponent(userAccessMatch[1])
        );
      }
      const userPasswordMatch = path.match(/^\/api\/v1\/admin\/users\/([^/]+)\/password$/);
      if (req.method === 'PUT' && userPasswordMatch) {
        return await resetAdminUserPassword(req, res, admin, decodeURIComponent(userPasswordMatch[1]));
      }
      const userStatusMatch = path.match(/^\/api\/v1\/admin\/users\/([^/]+)\/status$/);
      if (req.method === 'PUT' && userStatusMatch) {
        return await setAdminUserStatus(req, res, admin, decodeURIComponent(userStatusMatch[1]));
      }
      const userDeleteMatch = path.match(/^\/api\/v1\/admin\/users\/([^/]+)$/);
      if (req.method === 'DELETE' && userDeleteMatch) {
        return await deleteAdminUser(req, res, admin, decodeURIComponent(userDeleteMatch[1]));
      }
      if (req.method === 'GET' && path === '/api/v1/admin/fleet') {
        return await listAdminFleet(req, res);
      }
      if (req.method === 'GET' && path === '/api/v1/admin/export/device-sim') {
        return await exportDeviceSimCsv(res);
      }

      if (req.method === 'POST' && path === '/api/v1/admin/customers') {
        return await createAdminCustomer(req, res, admin);
      }
      if (req.method === 'POST' && path === '/api/v1/admin/devices') {
        return await provisionAdminDevice(req, res);
      }

      const customerMatch = path.match(/^\/api\/v1\/admin\/customers\/([^/]+)$/);
      if (req.method === 'PATCH' && customerMatch) {
        return await patchAdminCustomer(req, res, customerMatch[1]);
      }

      const provisionMenusMatch = path.match(/^\/api\/v1\/admin\/customers\/([^/]+)\/provision-menus$/);
      if (req.method === 'POST' && provisionMenusMatch) {
        return res.status(200).json(await customerMenus.ensureProvisionedMenus(
          db, decodeURIComponent(provisionMenusMatch[1]), admin.uid
        ));
      }

      const coursesMatch = path.match(/^\/api\/v1\/admin\/customers\/([^/]+)\/courses$/);
      if (req.method === 'POST' && coursesMatch) {
        return await createAdminCourse(req, res, coursesMatch[1], admin);
      }
      const courseMatch = path.match(/^\/api\/v1\/admin\/customers\/([^/]+)\/courses\/([^/]+)$/);
      if (req.method === 'PATCH' && courseMatch) {
        return await patchAdminCourse(req, res, courseMatch[1], courseMatch[2]);
      }

      const menuSlugMatch = path.match(/^\/api\/v1\/admin\/customers\/([^/]+)\/courses\/([^/]+)\/inventory-menu$/);
      if (req.method === 'PATCH' && menuSlugMatch) {
        const customerId = decodeURIComponent(menuSlugMatch[1]);
        const courseId = decodeURIComponent(menuSlugMatch[2]);
        const asset = await customerMenus.assetRef(db, customerId, courseId).get();
        if (asset.exists) return res.status(410).json({ error: 'menu_register_required' });
        requireBodyFields(req.body, ['public_menu_slug']);
        return res.status(200).json(await inventory.configurePublicMenuSlug(
          db, customerId, courseId, req.body.public_menu_slug, admin.uid
        ));
      }

      const deviceActionMatch = path.match(/^\/api\/v1\/admin\/devices\/([^/]+)\/(assignment|state|metadata|service|commission)$/);
      if (deviceActionMatch) {
        const [, deviceId, action] = deviceActionMatch;
        if (req.method === 'PATCH' && action === 'assignment') {
          return await patchAdminDeviceAssignment(req, res, deviceId);
        }
        if (req.method === 'PATCH' && action === 'state') {
          return await patchAdminDeviceState(req, res, deviceId);
        }
        if (req.method === 'PATCH' && action === 'metadata') {
          return await patchAdminDeviceMetadata(req, res, deviceId);
        }
        if (req.method === 'POST' && (action === 'service' || action === 'commission')) {
          return await recordAdminDeviceEvent(res, deviceId, admin, action);
        }
      }

      const credentialRecoveryMatch = path.match(/^\/api\/v1\/admin\/devices\/([^/]+)\/credential-recovery$/);
      if (req.method === 'POST' && credentialRecoveryMatch) {
        return await recoverAdminDeviceCredential(res, credentialRecoveryMatch[1], admin.uid);
      }

      const credentialRotationsMatch = path.match(
        /^\/api\/v1\/admin\/devices\/([^/]+)\/credential-rotations(?:\/([^/]+)(?:\/(activate|cancel))?)?$/
      );
      if (credentialRotationsMatch) {
        const [, deviceId, operationId, action] = credentialRotationsMatch;
        if (req.method === 'POST' && !operationId) {
          requireBodyFields(req.body, ['reason']);
          const result = await prepareCredentialRotation(db, {
            deviceId,
            adminUid: admin.uid,
            reason: req.body.reason,
          });
          const { plaintext_credential: oneTimeCredential, ...rotation } = result;
          return res.status(201).json({
            ...rotation,
            one_time_credential: oneTimeCredential,
          });
        }
        if (req.method === 'GET' && !operationId) {
          return res.status(200).json(await getPendingCredentialRotationStatus(db, deviceId));
        }
        if (req.method === 'GET' && operationId && !action) {
          return res.status(200).json(await getCredentialRotationStatus(db, {
            deviceId,
            operationId,
          }));
        }
        if (req.method === 'POST' && operationId && action === 'activate') {
          requireBodyFields(req.body, ['confirmed']);
          return res.status(200).json(await activateCredentialRotation(db, {
            deviceId,
            operationId,
            adminUid: admin.uid,
            confirmed: req.body.confirmed,
          }));
        }
        if (req.method === 'POST' && operationId && action === 'cancel') {
          requireBodyFields(req.body, ['confirmed']);
          if (req.body.confirmed !== true) {
            throw new CredentialLifecycleError(
              'cancellation_confirmation_required',
              'Explicit cancellation confirmation is required.',
              400
            );
          }
          return res.status(200).json(await cancelCredentialRotation(db, {
            deviceId,
            operationId,
            adminUid: admin.uid,
          }));
        }
      }

      return res.status(404).send('Not Found\n');
    } catch (error) {
      if (error instanceof RequestReportingError) {
        return res.status(error.status).json({ error: error.message, code: error.code });
      }
      if (path.startsWith('/api/v1/admin/ota/') && !(error instanceof OtaError)) {
        console.error('Failed to handle OTA Admin request; internal_error');
        return res.status(500).json({ error: 'internal_error' });
      }
      if (error.code === 'last_admin') {
        return res.status(409).json({ error: 'last_admin_required' });
      }
      if (error.code === 'schema3_update_required') {
        return res.status(409).json({ error: 'schema3_update_required' });
      }
      if (error instanceof inventory.InventoryError) return sendInventoryError(res, error);
      return sendAdminError(res, error);
    }
  }

  async function authenticateDevice(req, res, deviceId) {
    const deviceSnap = await db.collection('devices').doc(deviceId).get();

    if (!deviceSnap.exists) {
      res.status(404).send('Unknown device\n');
      return null;
    }

    const device = deviceSnap.data();

    if (!isDeviceCommunicationAllowed(device.state)) {
      res.status(403).send('Inactive device\n');
      return null;
    }

    if (!authenticateDeviceCredential(device, req.get(DEVICE_KEY_HEADER))) {
      res.status(401).send('Unauthorized\n');
      return null;
    }

    return device;
  }

  async function updateRequestStatus(req, res, requestId, action) {
    const operator = await authorizeOperator(req, res);
    if (!operator) return res;
    try {
      const result = await transitionRequest(db, requestId, action, operator.assignment, operator.identity.uid);
      return res.status(200).send(`OK ${requestId} ${result.status}\n`);
    } catch (error) {
      if (error instanceof RequestError) return res.status(error.status).json({ error: error.message });
      throw error;
    }
  }

  async function pollDeviceCommand(req, res) {
    const body = req.body || {};
    const deviceId = body.device_id;
    const activeRequestId = body.active_request_id;

    if (typeof deviceId !== 'string' || typeof activeRequestId !== 'string') {
      return res.status(400).send('Invalid command poll\n');
    }

    if (!await authenticateDevice(req, res, deviceId)) {
      return res;
    }

    const commandId = completeCommandId(activeRequestId);
    const logPollOutcome = (reason) => {
      console.log('COMPLETE poll correlation:', {
        device_id: deviceId,
        active_request_id: activeRequestId,
        command_id: commandId,
        reason,
      });
    };

    const requestSnap = await db.collection('requests').doc(activeRequestId).get();

    if (!requestSnap.exists || requestSnap.data().device_id !== deviceId) {
      logPollOutcome(!requestSnap.exists ? 'request_not_found' : 'request_device_mismatch');
      return res.status(200).json({ status: 'accepted', command: null });
    }

    const commandSnap = await db.collection('devices').doc(deviceId)
      .collection('commands').doc(commandId).get();

    if (!commandSnap.exists) {
      logPollOutcome('no_command_doc');
      return res.status(200).json({ status: 'accepted', command: null });
    }

    const command = commandSnap.data();
    const expiresAt = toDate(command.expires_at);
    const matches = command.command_id === commandId &&
      command.device_id === deviceId &&
      command.type === COMPLETE_COMMAND_TYPE &&
      command.request_id === activeRequestId &&
      command.status === 'pending' &&
      expiresAt && expiresAt.getTime() > now().getTime();

    if (!matches) {
      logPollOutcome(command.status !== 'pending' ? `status_${command.status}` :
        (expiresAt && expiresAt.getTime() <= now().getTime() ? 'expired' : 'field_mismatch'));
      return res.status(200).json({ status: 'accepted', command: null });
    }

    logPollOutcome('matched');

    return res.status(200).json({
      status: 'accepted',
      command: {
        command_id: command.command_id,
        device_id: command.device_id,
        type: command.type,
        request_id: command.request_id,
        expires_at: expiresAt.toISOString(),
      },
    });
  }

  async function acknowledgeDeviceCommand(req, res, commandId) {
    const body = req.body || {};
    const deviceId = body.device_id;
    const requestId = body.request_id;

    if (typeof deviceId !== 'string' || typeof requestId !== 'string') {
      return res.status(400).send('Invalid command acknowledgement\n');
    }

    if (!await authenticateDevice(req, res, deviceId)) {
      return res;
    }

    const expectedCommandId = completeCommandId(requestId);

    if (commandId !== expectedCommandId) {
      return res.status(409).send('Command correlation mismatch\n');
    }

    const commandRef = db.collection('devices').doc(deviceId)
      .collection('commands').doc(commandId);
    const result = await db.runTransaction(async (transaction) => {
      const commandSnap = await transaction.get(commandRef);

      if (!commandSnap.exists) {
        return { notFound: true };
      }

      const command = commandSnap.data();
      const matches = command.command_id === commandId &&
        command.device_id === deviceId &&
        command.type === COMPLETE_COMMAND_TYPE &&
        command.request_id === requestId;

      if (!matches) {
        return { mismatch: true };
      }

      if (command.status === 'acknowledged') {
        return {};
      }

      const expiresAt = toDate(command.expires_at);

      if (!expiresAt || expiresAt.getTime() <= now().getTime()) {
        return { expired: true };
      }

      transaction.update(commandRef, {
        status: 'acknowledged',
        acknowledged_at: FieldValue.serverTimestamp(),
      });

      return {};
    });

    const ackReason = result.notFound ? 'not_found' :
      result.mismatch ? 'mismatch' :
      result.expired ? 'expired' : 'acknowledged';

    console.log('COMPLETE ack correlation:', {
      device_id: deviceId,
      request_id: requestId,
      command_id: commandId,
      reason: ackReason,
    });

    if (result.notFound) {
      return res.status(404).send('Command not found\n');
    }
    if (result.mismatch) {
      return res.status(409).send('Command correlation mismatch\n');
    }
    if (result.expired) {
      return res.status(409).send('Command expired\n');
    }

    return res.status(200).json({ status: 'acknowledged', command_id: commandId });
  }

  async function fairwayButtonReceiver(req, res) {
    setCorsHeaders(res);

    try {
      if (req.method === 'OPTIONS') {
        return sendCorsOk(res);
      }

      const path = req.path || '/';
      if (path.startsWith('/api/v1/device-ota/')) {
        res.set('Cache-Control', 'private, no-store');
        res.set('Referrer-Policy', 'no-referrer');
        res.set('X-Content-Type-Options', 'nosniff');
      }
      if (path === '/api/v1/sandbox/review-access') {
        res.set('Cache-Control', 'no-store');
        if (!publicReviewAccess) return res.status(404).json({ error: 'not_found' });
        if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });
        const identity = await authenticateOperator(req, res);
        if (!identity) return res;
        if (!await provisionPublicReviewer(db, identity, publicReviewAccess)) {
          return res.status(403).json({ error: 'Anonymous review session required' });
        }
        return res.status(200).json({ status: 'ready' });
      }
      const publicBayMatch = path.match(/^\/api\/v1\/public\/bays\/([A-Za-z0-9_-]+)(\/requests)?$/);
      if (publicBayMatch) {
        res.set('Cache-Control', 'no-store');
        if (!qrEnabled) return res.status(404).json({ error: 'Bay not found' });
        if (req.method === 'GET' && !publicBayMatch[2]) {
          return res.status(200).json(await publicBay(db, publicBayMatch[1]));
        }
        if (req.method === 'POST' && publicBayMatch[2]) {
          if (!qrRateKey) throw new RequestError(503, 'Request protection is unavailable');
          if (!req.body || Object.keys(req.body).length !== 1 || !req.body.operation_id) {
            throw new RequestError(400, 'Only a submission ID is accepted');
          }
          const networkId = crypto.createHmac('sha256', qrRateKey).update(req.ip || req.socket?.remoteAddress || 'unknown').digest('hex');
          return res.status(200).json(await acceptQrRequest(
            db, publicBayMatch[1], req.body.operation_id, networkId, now()
          ));
        }
        return res.status(405).send('Method Not Allowed\n');
      }
      if (path.startsWith('/api/v1/admin/')) {
        return res.status(404).send('Not Found\n');
      }

      const otaArtifactMatch = path.match(/^\/api\/v1\/device-ota\/artifacts\/([^/]+)$/);
      if (req.method === 'GET' && otaArtifactMatch) {
        try {
          const { grant, release } = await otaService.getAuthorizedArtifact(
            decodeURIComponent(otaArtifactMatch[1])
          );
          const size = release.size_bytes;
          const rangeHeader = req.get('range');
          let start = 0;
          let end = size - 1;
          let statusCode = 200;
          if (rangeHeader) {
            const rangeMatch = rangeHeader.match(/^bytes=(\d*)-(\d*)$/);
            if (!rangeMatch || (!rangeMatch[1] && !rangeMatch[2])) {
              res.set('Content-Range', `bytes */${size}`);
              return res.status(416).send('');
            }
            if (rangeMatch[1]) {
              start = Number(rangeMatch[1]);
              end = rangeMatch[2] ? Number(rangeMatch[2]) : size - 1;
            } else {
              const suffixLength = Number(rangeMatch[2]);
              start = Math.max(0, size - suffixLength);
              end = size - 1;
            }
            if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end)
                || start < 0 || start >= size || end < start || end >= size) {
              res.set('Content-Range', `bytes */${size}`);
              return res.status(416).send('');
            }
            statusCode = 206;
          }
          res.set('Accept-Ranges', 'bytes');
          res.set('Content-Type', 'application/octet-stream');
          res.set('Cache-Control', 'private, no-store');
          res.set('Content-Length', String(end - start + 1));
          if (statusCode === 206) {
            res.set('Content-Range', `bytes ${start}-${end}/${size}`);
          }
          const artifactStream = await otaService.streamArtifact(grant.object_path, { start, end });
          artifactStream.on('error', () => {
            console.error('OTA artifact stream failed; storage_error');
            if (!res.headersSent) {
              res.status(502).send('Artifact unavailable\n');
            } else {
              res.destroy();
            }
          });
          return artifactStream.pipe(res.status(statusCode));
        } catch (error) {
          if (error instanceof OtaError) {
            return res.status(error.status).json({ error: error.code, message: error.message });
          }
          console.error('OTA artifact retrieval failed; storage_error');
          return res.status(502).send('Artifact unavailable\n');
        }
      }

      if (req.method === 'GET' && path === '/api/v1/operator/bootstrap') {
        return await getOperatorBootstrap(req, res);
      }
      if (req.method === 'GET' && path === '/api/v1/operator/dashboard') {
        return await getOperatorDashboard(req, res);
      }
      if (req.method === 'PATCH' && path === '/api/v1/operator/notification-preferences') {
        return await updateOperatorNotificationPreference(req, res);
      }
      if (req.method === 'POST' && path === '/api/v1/operator/push-subscriptions') {
        return await postOperatorPushSubscription(req, res);
      }
      if (req.method === 'POST' && path === '/api/v1/operator/service/suspend') {
        return await updateCourseService(req, res, 'suspend');
      }
      if (req.method === 'POST' && path === '/api/v1/operator/service/resume') {
        return await updateCourseService(req, res, 'resume');
      }

      if (req.method !== 'POST') {
        return res.status(405).send('Method Not Allowed\n');
      }

      if (path === '/api/v1/device-ota/schedule' ||
          path === '/api/v1/device-ota/check') {
        const deviceId = req.body?.device_id;
        if (typeof deviceId !== 'string') {
          return res.status(400).json({ error: 'device_id_required' });
        }
        const device = await authenticateDevice(req, res, deviceId);
        if (!device) return res;
        if (req.body.hardware_id !== HARDWARE_ID) {
          return res.status(409).json({ error: 'unsupported_hardware' });
        }
        if (path.endsWith('/schedule')) {
          return res.status(200).json({
            next_check_at_utc_ms: await otaService.getNextCheck(device),
          });
        }
        return res.status(200).json(await otaService.checkForUpdate(
          deviceId, device, req.body.hardware_id
        ));
      }

      if (path === '/api/v1/device-ota/confirmation') {
        const deviceId = req.body?.device_id;
        if (typeof deviceId !== 'string') {
          return res.status(400).json({ error: 'device_id_required' });
        }
        const device = await authenticateDevice(req, res, deviceId);
        if (!device) return res;
        return res.status(200).json(await otaService.confirmRunningFirmware(deviceId, req.body));
      }

      const otaEventMatch = path.match(
        /^\/api\/v1\/device-ota\/deployments\/([^/]+)\/events$/
      );
      if (otaEventMatch) {
        const deviceId = req.body?.device_id;
        if (typeof deviceId !== 'string') {
          return res.status(400).json({ error: 'device_id_required' });
        }
        const device = await authenticateDevice(req, res, deviceId);
        if (!device) return res;
        return res.status(200).json(await otaService.reportUpdateEvent(
          decodeURIComponent(otaEventMatch[1]),
          deviceId,
          req.body
        ));
      }

      if (path === '/api/v1/device-commands/poll') {
        return await pollDeviceCommand(req, res);
      }

      const commandAckMatch = path.match(/^\/api\/v1\/device-commands\/([^/]+)\/ack$/);
      if (commandAckMatch) {
        return await acknowledgeDeviceCommand(req, res, commandAckMatch[1]);
      }

      const statusMatch = path.match(/^\/api\/v1\/requests\/([^/]+)\/(confirm|complete|cancel|clear-rejected)$/);
      if (statusMatch) {
        const requestId = statusMatch[1];
        const action = statusMatch[2] === 'clear-rejected' ? 'clear_rejected' : statusMatch[2];

        return await updateRequestStatus(req, res, requestId, action);
      }

      if (path === '/' || path === '/api/v1/button-events') {
        return await handleDeviceEvent(req, res);
      }

      return res.status(404).send('Not Found\n');
    } catch (error) {
      if (error instanceof operationalStorage.OperationalStorageError) {
        console.error('Customer operations unavailable:', { code: error.code });
        return res.status(error.status).json({ error: error.code, message: error.message });
      }
      if (error instanceof RequestError) {
        if (error.status === 429) res.set('Retry-After', '60');
        return res.status(error.status).json({ error: error.message });
      }
      if (error && error.type === 'entity.parse.failed') {
        return res.status(400).send('Invalid JSON\n');
      }
      if (error instanceof OtaError) {
        return res.status(error.status).json({
          error: error.code,
          message: error.message,
        });
      }
      if ((req.path || '').startsWith('/api/v1/device-ota/')) {
        console.error('Failed to handle OTA device request; internal_error');
      } else {
        console.error('Failed to handle Fairway request:', error);
      }
      return res.status(500).send('Internal Server Error\n');
    }
  }

  async function fairwayAdmin(req, res) {
    res.set('Cache-Control', 'no-store');
    res.set('Vary', 'Origin');
    res.set('X-Content-Type-Options', 'nosniff');
    const origin = req.get('origin');
    if (origin && !allowedAdminOrigins.includes(origin)) {
      return res.status(403).send('Origin not allowed\n');
    }
    if (origin && allowedAdminOrigins.includes(origin)) {
      res.set('Access-Control-Allow-Origin', origin);
    }
    if (req.method === 'OPTIONS') {
      res.set('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE');
      res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      return res.status(204).send('');
    }
    const path = req.path || '/';
    if (req.method === 'GET' && path === '/api/v1/access/bootstrap') {
      const identity = await authenticateOperator(req, res);
      if (!identity) return res;
      try {
        const access = await getUserAccess(db, identity.uid);
        if (!access) return res.status(403).json({ error: 'user_access_required' });
        const courseIds = access.schema_version === 3 && !access.admin
          ? (await resolveAuthorizedCourses(db, access)).map((course) => course.course_id)
          : access.course_ids || [];
        return res.status(200).json({
          admin: access.admin,
          customer_id: access.customer_id,
          course_ids: courseIds,
          ...(access.schema_version === 3 ? {
            schema_version: 3,
            menu_ids: access.menu_ids,
            service_ids: access.service_ids,
          } : {}),
          user_type: access.admin ? 'fairway_staff' : 'customer_staff',
        });
      } catch (error) {
        console.error('Failed to read user access record:', error);
        return res.status(500).json({ error: 'internal_error' });
      }
    }
    if (path.startsWith('/api/v1/inventory/')) {
      return handleInventoryRequest(req, res, path);
    }
    if (path.startsWith('/api/v1/menus/')) {
      return handleMenusRequest(req, res, path);
    }
    if (path.startsWith('/api/v1/public/customers/')) {
      if (req.method !== 'GET') return res.status(405).json({ error: 'method_not_allowed' });
      try {
        const match = path.match(/^\/api\/v1\/public\/customers\/([^/]+)\/logo\/([a-f0-9]{64})$/);
        if (!match) return res.status(404).json({ error: 'logo_not_found' });
        const logo = await customerBranding.publicLogo(db, decodeURIComponent(match[1]), match[2]);
        res.set('Content-Type', logo.type);
        res.set('Cache-Control', 'public, max-age=31536000, immutable');
        res.set('X-Content-Type-Options', 'nosniff');
        return res.status(200).send(logo.data);
      } catch (error) {
        return sendInventoryError(res, error);
      }
    }
    if (path.startsWith('/api/v1/public/menus/')) {
      if (req.method !== 'GET') return res.status(405).json({ error: 'method_not_allowed' });
      try {
        const match = path.match(/^\/api\/v1\/public\/menus\/([^/]+)$/);
        if (!match) return res.status(404).json({ error: 'menu_not_found' });
        return res.status(200).json(await restaurantCatalog.publicMenu(db, decodeURIComponent(match[1])));
      } catch (error) {
        return sendInventoryError(res, error);
      }
    }
    if (!path.startsWith('/api/v1/admin/')) {
      return res.status(404).send('Not Found\n');
    }
    return handleAdminRequest(req, res, path);
  }

  async function handleMenusRequest(req, res, path) {
    const identity = await authenticateOperator(req, res);
    if (!identity) return res;
    try {
      if (req.method === 'GET' && path === '/api/v1/menus/bootstrap') {
        return res.status(200).json(await customerMenus.bootstrap(db, identity.uid));
      }
      const match = path.match(/^\/api\/v1\/menus\/customers\/([^/]+)\/([^/]+)(?:\/(.*))?$/);
      if (!match) return res.status(404).json({ error: 'not_found' });
      const customerId = decodeURIComponent(match[1]);
      const menuId = decodeURIComponent(match[2]);
      const suffix = match[3] || '';
      if (req.method === 'GET' && (suffix === '' || suffix === 'products')) {
        return res.status(200).json(await restaurantCatalog.catalog(db, identity.uid, customerId, menuId));
      }
      if (req.method === 'POST' && suffix === 'categories') {
        return res.status(201).json(await restaurantCatalog.mutate(db, identity.uid, customerId, menuId, 'category_create', null, req.body));
      }
      const category = suffix.match(/^categories\/([^/]+)$/);
      if (req.method === 'DELETE' && category) {
        return res.status(200).json(await restaurantCatalog.mutate(db, identity.uid, customerId, menuId, 'category_delete', decodeURIComponent(category[1]), req.body));
      }
      if (req.method === 'POST' && suffix === 'products') {
        return res.status(201).json(await restaurantCatalog.mutate(db, identity.uid, customerId, menuId, 'product_create', null, req.body));
      }
      const product = suffix.match(/^products\/([^/]+)$/);
      if (req.method === 'PATCH' && product) {
        return res.status(200).json(await restaurantCatalog.mutate(db, identity.uid, customerId, menuId, 'product_update', decodeURIComponent(product[1]), req.body));
      }
      return res.status(404).json({ error: 'not_found' });
    } catch (error) {
      return sendInventoryError(res, error);
    }
  }

  async function handleInventoryRequest(req, res, path) {
    const identity = await authenticateOperator(req, res);
    if (!identity) return res;

    try {
      if (req.method === 'GET' && path === '/api/v1/inventory/bootstrap') {
        return res.status(200).json(await inventory.getInventoryBootstrap(db, identity.uid));
      }

      const match = path.match(/^\/api\/v1\/inventory\/(?:courses|customers)\/([^/]+)\/([^/]+)(?:\/(.*))?$/);
      if (!match) return res.status(404).json({ error: 'not_found' });
      const customerId = decodeURIComponent(match[1]);
      const courseId = decodeURIComponent(match[2]);
      const action = match[3] || '';
      await inventory.requireCourseAccess(db, identity.uid, customerId, courseId);

      if (req.method === 'GET' && action === '') {
        return res.status(200).json(await inventory.listInventory(db, customerId, courseId));
      }
      if (req.method === 'GET' && action === 'staff') {
        return res.status(200).json(await inventory.listStaff(db, customerId, { activeOnly: true, courseId }));
      }
      if (req.method === 'POST' && action === 'staff') {
        return res.status(201).json(await inventory.createStaff(db, customerId, req.body, identity.uid, { operational: true, courseId }));
      }
      if (req.method === 'POST' && action === 'shifts/select') {
        return res.status(200).json(await inventory.selectShift(db, customerId, courseId, identity.uid, req.body));
      }
      if (req.method === 'GET' && action === 'shifts/session') {
        return res.status(200).json(await inventory.getSessionShift(db, customerId, courseId, identity.uid, req.query?.session_id));
      }
      const closeShiftMatch = action.match(/^shifts\/([^/]+)\/close$/);
      if (req.method === 'POST' && closeShiftMatch) {
        return res.status(200).json(await inventory.closeShift(db, customerId, courseId, decodeURIComponent(closeShiftMatch[1]), req.body, identity.uid));
      }
      if (req.method === 'POST' && action === 'audits') {
        return res.status(201).json(await inventory.createAudit(db, customerId, courseId, req.body, identity.uid));
      }
      if (req.method === 'GET' && action === 'audits') {
        return res.status(200).json(await inventory.auditHistory(db, customerId, courseId));
      }
      const stockMatch = action.match(/^products\/([^/]+)\/stock$/);
      if (req.method === 'POST' && stockMatch) {
        return res.status(200).json(await inventory.updateStock(db, customerId, courseId, decodeURIComponent(stockMatch[1]), req.body, identity.uid));
      }
      if (action === 'preview' || action === 'publish') {
        return res.status(410).json({
          error: 'manual_publication_retired',
          message: 'The golfer menu automatically reflects saved On Cart products. Refresh Inventory and use View golfer menu.',
        });
      }
      if (req.method === 'POST' && action === 'categories') {
        requireBodyFields(req.body, ['name', 'shift_id', 'operation_id']);
        return res.status(201).json(await inventory.createCategory(
          db, customerId, courseId, req.body.name, identity.uid, req.body
        ));
      }
      const subcategoryMatch = action.match(/^categories\/([^/]+)\/subcategories$/);
      if (req.method === 'POST' && subcategoryMatch) {
        requireBodyFields(req.body, ['name', 'shift_id', 'operation_id']);
        return res.status(201).json(await inventory.createSubcategory(
          db, customerId, courseId, decodeURIComponent(subcategoryMatch[1]), req.body.name, identity.uid, req.body
        ));
      }
      const categoryIdMatch = action.match(/^categories\/([^/]+)$/);
      if (req.method === 'DELETE' && categoryIdMatch) {
        return res.status(200).json(await inventory.deleteCategory(
          db, customerId, courseId, decodeURIComponent(categoryIdMatch[1]), identity.uid, req.body
        ));
      }
      if (req.method === 'POST' && action === 'products') {
        return res.status(201).json(await inventory.createProduct(
          db, customerId, courseId, req.body, identity.uid
        ));
      }
      const productMatch = action.match(/^products\/([^/]+)$/);
      if (productMatch && req.method === 'PATCH') {
        return res.status(200).json(await inventory.updateProduct(
          db, customerId, courseId, decodeURIComponent(productMatch[1]), req.body, identity.uid
        ));
      }
      const archiveMatch = action.match(/^products\/([^/]+)\/archive$/);
      if (archiveMatch && req.method === 'POST') {
        return res.status(200).json(await inventory.archiveProduct(
          db, customerId, courseId, decodeURIComponent(archiveMatch[1]), identity.uid, req.body
        ));
      }
      return res.status(404).json({ error: 'not_found' });
    } catch (error) {
      return sendInventoryError(res, error);
    }
  }

  function sendInventoryError(res, error) {
    if (error instanceof operationalStorage.OperationalStorageError) {
      console.error('Customer inventory unavailable:', { code: error.code });
      return res.status(error.status).json({ error: error.code, message: error.message });
    }
    if (error instanceof inventory.InventoryError) {
      return res.status(error.status).json({
        error: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {}),
      });
    }
    console.error('Failed to handle Inventory request:', error);
    return res.status(500).json({ error: 'internal_error', message: 'Inventory request failed' });
  }

  return {
    fairwayAdmin,
    fairwayButtonReceiver,
    handleDeviceEvent,
    updateRequestStatus,
    listAdminFleet,
    pollDeviceCommand,
    acknowledgeDeviceCommand,
  };
}

const runtimeEnvironment = resolveRuntimeEnvironment();
const handlers = createFairwayHandlers(new Firestore({
  projectId: runtimeEnvironment.projectId,
}), {
  verifyOperatorToken: operatorTokenVerifier(runtimeEnvironment.serviceMode),
  allowedAdminOrigins: runtimeEnvironment.allowedAdminOrigins,
  artifactStore: createGcsArtifactStore(process.env.FAIRWAY_OTA_BUCKET),
  artifactDeliveryEnabled: process.env.FAIRWAY_OTA_DELIVERY_ENABLED === 'true',
});

if (runtimeEnvironment.serviceMode === 'admin') {
  functions.http('fairwayAdmin', handlers.fairwayAdmin);
} else {
  functions.http('fairwayButtonReceiver', handlers.fairwayButtonReceiver);
}

module.exports = {
  createFairwayHandlers, resolveProtectedSystemAdminUids, verifyFirebaseIdToken, operatorTokenVerifier,
};