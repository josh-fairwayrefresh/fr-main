import React from 'react';
import { createRoot } from 'react-dom/client';
import AdminApp from '../src/admin/AdminApp.jsx';
import '../src/styles.css';

const customers = [{
  customer_id: 'CUST-TEST', customer_name: 'Onboarding fixture Customer', comments: null,
  courses: [{
    course_id: 'COURSE-TEST', course_name: 'Existing Course', timezone: 'America/Los_Angeles',
    operation_kind: 'cart', comments: null, course_location: null,
  }],
  services: [{
    service_id: 'COURSE-TEST', course_id: 'COURSE-TEST',
    name: 'Existing Course', course_name: 'Existing Course',
  }],
}, {
  customer_id: 'CUST-OTHER', customer_name: 'Other fixture Customer', comments: null,
  courses: [{
    course_id: 'COURSE-OTHER', course_name: 'Other Range', timezone: 'America/Los_Angeles',
    operation_kind: 'driving_range', comments: null, course_location: null,
  }],
  services: [{
    service_id: 'COURSE-OTHER', course_id: 'COURSE-OTHER',
    name: 'Other Range', course_name: 'Other Range',
  }],
}];
const menusByCustomer = {
  'CUST-TEST': [{
    menu_id: 'MENU-TEST-CART', name: 'Onboarding Cart', type: 'cart', state: 'active',
  }],
  'CUST-OTHER': [{
    menu_id: 'MENU-OTHER-CART', name: 'Other Cart', type: 'cart', state: 'active',
  }],
};
const users = [
  { uid: 'admin-uid', email: 'admin@fairwayrefresh.com', disabled: false, status: 'PROVISIONED',
    authorization: { schema_version: 3, admin: true, customer_id: null, menu_ids: [], service_ids: [] } },
];
let nextCourse = 100;
let nextUser = 1;
window.onboardingCalls = [];

function failure(status, error) {
  return Response.json({ error }, { status });
}

window.fetch = async (input, options = {}) => {
  const path = new URL(input, location.origin).pathname;
  const method = options.method || 'GET';
  const body = options.body ? JSON.parse(options.body) : null;
  window.onboardingCalls.push({ path, method, body });
  if (method === 'GET' && path === '/api/v1/admin/fleet') return Response.json({ customers, devices: [] });
  if (method === 'GET' && path.endsWith('/staff')) return Response.json({ staff: [] });
  const customerMenus = path.match(/^\/api\/v1\/admin\/customers\/([^/]+)\/menus$/);
  if (method === 'GET' && customerMenus) {
    return Response.json({ menus: menusByCustomer[customerMenus[1]] || [] });
  }
  if (method === 'GET' && path === '/api/v1/admin/users') {
    return Response.json({ users, complete: true, next_page_token: null });
  }
  const courseCreate = path.match(/^\/api\/v1\/admin\/customers\/([^/]+)\/courses$/);
  if (method === 'POST' && courseCreate) {
    if (!['cart', 'driving_range'].includes(body.operation_kind)) return failure(400, 'Invalid Course operation kind');
    nextCourse += 1;
    const course = {
      course_id: `COURSE-${nextCourse}`,
      customer_id: courseCreate[1],
      course_location: null,
      ...body,
    };
    const customer = customers.find((item) => item.customer_id === courseCreate[1]);
    customer.courses.push(course);
    customer.services.push({
      service_id: course.course_id,
      course_id: course.course_id,
      name: course.course_name,
      course_name: course.course_name,
    });
    return Response.json(course, { status: 201 });
  }
  const coursePatch = path.match(/^\/api\/v1\/admin\/customers\/([^/]+)\/courses\/([^/]+)$/);
  if (method === 'PATCH' && coursePatch) {
    if (Object.hasOwn(body, 'operation_kind')) return failure(400, 'operation_kind is immutable');
    const course = customers.find((item) => item.customer_id === coursePatch[1])
      .courses.find((item) => item.course_id === coursePatch[2]);
    Object.assign(course, { ...body, course_location: null });
    return Response.json(course);
  }
  if (method === 'POST' && path === '/api/v1/admin/users') {
    if (body.schema_version !== 3 || !Array.isArray(body.menu_ids) || !Array.isArray(body.service_ids)) {
      return failure(400, 'invalid_access');
    }
    const email = `${body.username}@fairwayrefresh.com`;
    if (users.some((item) => item.email === email)) return failure(409, 'user_already_exists');
    const authorization = {
      schema_version: body.schema_version,
      admin: body.admin,
      customer_id: body.customer_id,
      menu_ids: body.menu_ids,
      service_ids: body.service_ids,
    };
    const created = {
      uid: `created-${nextUser++}`, email, disabled: false, status: 'PROVISIONED',
      authorization,
    };
    users.push(created);
    return Response.json({ uid: created.uid, email, disabled: false, authorization: created.authorization }, { status: 201 });
  }
  const userAction = path.match(/^\/api\/v1\/admin\/users\/([^/]+)\/(password|status|access)$/);
  if (method === 'PUT' && userAction) {
    const target = users.find((item) => item.uid === decodeURIComponent(userAction[1]));
    if (userAction[2] === 'status') {
      target.disabled = body.disabled;
      return Response.json({ uid: target.uid, disabled: body.disabled });
    }
    if (userAction[2] === 'password') return Response.json({ uid: target.uid, password_reset: true, sessions_revoked: true });
    if (body.schema_version !== 3 || !Array.isArray(body.menu_ids) || !Array.isArray(body.service_ids)) {
      return failure(400, 'invalid_access');
    }
    target.authorization = body;
    return Response.json({ uid: target.uid, authorization: body });
  }
  throw new Error(`Unexpected onboarding fixture request: ${method} ${path}`);
};

createRoot(document.getElementById('root')).render(<AdminApp
  user={{ uid: 'admin-uid', email: 'admin@fairwayrefresh.com', getIdToken: async () => 'local-only' }}
  apiBaseUrl={location.origin} onSignOut={() => {}} />);
