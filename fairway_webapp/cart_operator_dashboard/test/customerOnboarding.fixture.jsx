import React from 'react';
import { createRoot } from 'react-dom/client';
import AdminApp from '../src/admin/AdminApp.jsx';
import '../src/styles.css';

const customers = [{
  customer_id: 'CUST-TEST', customer_name: 'Onboarding fixture Customer', comments: null,
  courses: [{
    course_id: 'COURSE-TEST', course_name: 'Existing Course', timezone: 'America/Los_Angeles',
    operation_kind: 'cart', comments: null, course_location: null,
  }, {
    course_id: 'COURSE-RANGE-TEST', course_name: 'Driving Range', timezone: 'America/Los_Angeles',
    operation_kind: 'driving_range', comments: null, course_location: null,
  }],
  services: [{
    service_id: 'COURSE-TEST', course_id: 'COURSE-TEST',
    name: 'Existing Course', course_name: 'Existing Course',
  }, {
    service_id: 'COURSE-RANGE-TEST', course_id: 'COURSE-RANGE-TEST',
    name: 'Driving Range', course_name: 'Driving Range',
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
    menu_id: 'MENU-TEST-CART', name: 'onboarding_cart', type: 'cart', state: 'active',
    public_url: 'https://app.fairwayrefresh.com/cartmenus/cust-test_onboarding_cart',
    aliases: ['legacy_cart_path'], asset_id: 'ASSET-TEST',
  }],
  'CUST-OTHER': [{
    menu_id: 'MENU-OTHER-CART', name: 'other_cart', type: 'cart', state: 'active',
    public_url: 'https://app.fairwayrefresh.com/cartmenus/cust-other_other_cart',
    aliases: ['legacy_other_cart'], asset_id: 'ASSET-OTHER',
  }],
};
const staffByCustomer = {
  'CUST-TEST': [{
    staff_id: 'STAFF-TEST', name: 'Range Operator', role: 'cart_operator', active: true,
    course_ids: ['COURSE-TEST'],
  }],
  'CUST-OTHER': [],
};
const qrPngBytes = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAKAAAACgCAYAAACLz2ctAAAAAklEQVR4AewaftIAAAYvSURBVO3BUW4du7YgwUxiz3/K2eeTIAyUVJBMv9srwv7DGJcsxrhoMcZFizEuWoxx0Yc/ULmp4onKGxVPVE4VT1R2FW+oPKl4Q+Wmit1ijIsWY1y0GOOixRgXffiiit+g8kbFE5WTyk9QeaJyqtipfEXFE5VdxZOK36LyZDHGRYsxLlqMcdGHl1TeqPgJKm9UvKGyq/ibVJ5U/ASVNyq+azHGRYsxLlqMcdFijIs+/B+hsqs4qXyXyqniicqTiicVJ5VTxU7lpLKr+NctxrhoMcZFizEu+vA/rOKksqv4ioqdyqniicqTiv9fLMa4aDHGRYsxLlqMcdGHlyr+poqdyhsVO5WvqNhVvFGxUzmpPKk4qfyEir9lMcZFizEuWoxx0YcvUrlJZVdxUnmisqs4qTxROVXsVE4VTypOKr9B5abFGBctxrhoMcZFizEu+vAHFf+aip3KqeJfp7Kr+Jsq/iWLMS5ajHHRYoyLFmNc9OEPVJ5UvKHyRsUTlV3FT1HZVZxUnlT8BJXfovKk4icsxrhoMcZFizEu+vCSypOKU8VPqDipPKnYqZwqTio/QWVXcVJ5o2KncqrYqXxFxU7lScWTxRgXLca4aDHGRYsxLvrwBypPKm5SOVU8UdlVfEXFTuWJyk+p+FtUThU7lVPFTuVUsVuMcdFijIsWY1z04Q8qTiq/QeUrKnYVJ5VdxROVNypOKruKJypfobKrOKl8l8obFSeVXcWTxRgXLca4aDHGRYsxLvrwBypvqOwqTiq7ipPKE5U3Kt5Q2amcKnYqP6Vip3KqeKLypOKksqt4onKq2C3GuGgxxkWLMS768JLKqWKncqrYqfyUiicqP6HipLKrOKnsKr5C5YnKb6l4UrFTebIY46LFGBctxrhoMcZFH76oYqfyhsqu4o2KJyqniicqT1ROFU8qdiqnit9SsVN5Q+VUsat4shjjosUYFy3GuOjDSxVvVOxUThVPVE4V36XyFRVPVHYVv6XiicobKqeKXcVJZVfxZDHGRYsxLlqMcdFijIs+vKRyqthVnFR2FSeVN1R2FSeVXcVXqOwqThVPVHYVb6icKn6Lyq7iJyzGuGgxxkWLMS5ajHHRh5cqfoLKqeKJyqniScVO5VTxhsqTiicqp4onKruKk8q/ZDHGRYsxLlqMcdGHX6RyqnhD5Seo7Cp+SsUTlScVJ5UnFTuVU8VO5Q2VU8V3Lca4aDHGRYsxLlqMcZH9h4PKGxVPVN6o2KmcKnYqTyq+QuVJxXepnCqeqNxUcVLZVTxZjHHRYoyLFmNc9OEPKn5LxRsqT1R2FW+o/BaVN1R2FSeVXcUbKqeKncqpYqdyqtgtxrhoMcZFizEuWoxx0Yc/ULmp4knFE5UnFW9UvFGxU/mKip3KGyq7iq9QeaKyq3iyGOOixRgXLca46MMXVfwGlZ+i8qTib1E5VewqvkLlJ1T8lorvWoxx0WKMixZjXLQY46IPL6m8UfFGxU7lt1T8hIrfUnFS2an8loqfsBjjosUYFy3GuGgxxkUf/odUPFF5UnFS+a6Kk8qTiicqb1Q8UTlV7FROFd+1GOOixRgXLca46MP/EJUnFT+h4idUnFROFU9UdhVPVL5C5btUThW7xRgXLca4aDHGRYsxLvrwUsXfpLKreEPlScUTlVPFk4qdyqnijYrvqvgKle+qeLIY46LFGBctxrjowxep/EtUnlQ8qTipnCqeqOwqTiq7iq9Q+a6Kk8qTiicVJ5VdxZPFGBctxrhoMcZFizEusv8wxiWLMS5ajHHRYoyL/h9c6gJoH/pnYQAAAABJRU5ErkJggg=='), character => character.charCodeAt(0));
const users = [
  { uid: 'admin-uid', email: 'admin@fairwayrefresh.com', disabled: false, status: 'PROVISIONED',
    authorization: { schema_version: 3, admin: true, customer_id: null, menu_ids: [], service_ids: [] } },
  { uid: 'customer-active', email: 'shop.manager@example.test', disabled: false, status: 'PROVISIONED',
    customer_id: 'CUST-TEST',
    authorization: { schema_version: 3, admin: false, customer_id: 'CUST-TEST', menu_ids: ['MENU-TEST-CART'], service_ids: [] } },
  { uid: 'customer-disabled', email: 'former.manager@example.test', disabled: true, status: 'PROVISIONED',
    customer_id: 'CUST-TEST',
    authorization: { schema_version: 3, admin: false, customer_id: 'CUST-TEST', menu_ids: [], service_ids: [] } },
  { uid: 'orphan-record', email: null, disabled: null, status: 'ORPHANED RECORD',
    access_record_present: true, access_record_valid: false, customer_id: 'CUST-OTHER', authorization: null },
  { uid: 'unassigned-orphan', email: null, disabled: null, status: 'ORPHANED RECORD',
    access_record_present: true, access_record_valid: false, customer_id: null, authorization: null },
];
let nextCourse = 100;
let nextMenu = 1;
let nextUser = 1;
window.onboardingCalls = [];

function failure(status, error) {
  return Response.json({ error }, { status });
}

window.fetch = async (input, options = {}) => {
  const url = new URL(input, location.origin);
  const path = url.pathname;
  const method = options.method || 'GET';
  const body = options.body ? JSON.parse(options.body) : null;
  window.onboardingCalls.push({ path, method, body, search: url.search });
  if (method === 'GET' && path === '/api/v1/admin/fleet') return Response.json({ customers, devices: [] });
  const customerStaff = path.match(/^\/api\/v1\/admin\/customers\/([^/]+)\/staff$/);
  if (method === 'GET' && customerStaff) {
    return Response.json({ staff: staffByCustomer[decodeURIComponent(customerStaff[1])] || [] });
  }
  const staffMember = path.match(/^\/api\/v1\/admin\/customers\/([^/]+)\/staff\/([^/]+)$/);
  if (method === 'PATCH' && staffMember) {
    const members = staffByCustomer[decodeURIComponent(staffMember[1])] || [];
    const person = members.find(item => item.staff_id === decodeURIComponent(staffMember[2]));
    if (!person) return failure(404, 'staff_not_found');
    Object.assign(person, body);
    return Response.json({ staff: person });
  }
  const customerMenus = path.match(/^\/api\/v1\/admin\/customers\/([^/]+)\/menus$/);
  if (method === 'GET' && customerMenus) {
    return Response.json({ menus: menusByCustomer[customerMenus[1]] || [] });
  }
  if (method === 'POST' && customerMenus) {
    const customerId = customerMenus[1];
    const menu = {
      menu_id: `MENU-CREATED-${nextMenu++}`,
      name: body.name,
      type: body.type,
      state: 'active',
      public_url: `https://app.fairwayrefresh.com/cartmenus/${customerId.toLowerCase()}_${body.name}`,
      aliases: body.aliases,
    };
    menusByCustomer[customerId].push(menu);
    return Response.json({ menu }, { status: 201 });
  }
  const customerMenu = path.match(/^\/api\/v1\/admin\/customers\/([^/]+)\/menus\/([^/]+)$/);
  if (method === 'PATCH' && customerMenu) {
    const menu = menusByCustomer[customerMenu[1]].find(item => item.menu_id === customerMenu[2]);
    Object.assign(menu, body);
    return Response.json({ menu });
  }
  if (method === 'GET' && /^\/api\/v1\/admin\/customers\/[^/]+\/menus\/[^/]+\/qr$/.test(path)) {
    return new Response(qrPngBytes, { headers: { 'Content-Type': 'image/png' } });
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
      customer_id: authorization.customer_id, authorization,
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
    target.customer_id = body.customer_id;
    return Response.json({ uid: target.uid, authorization: body });
  }
  const userDelete = path.match(/^\/api\/v1\/admin\/users\/([^/]+)$/);
  if (method === 'DELETE' && userDelete) {
    const uid = decodeURIComponent(userDelete[1]);
    const index = users.findIndex((item) => item.uid === uid);
    if (index < 0) return failure(404, 'user_not_found');
    users.splice(index, 1);
    return Response.json({ uid, deleted: true });
  }
  throw new Error(`Unexpected onboarding fixture request: ${method} ${path}`);
};

createRoot(document.getElementById('root')).render(<AdminApp
  user={{ uid: 'admin-uid', email: 'admin@fairwayrefresh.com', getIdToken: async () => 'local-only' }}
  apiBaseUrl={location.origin} onSignOut={() => {}} />);
