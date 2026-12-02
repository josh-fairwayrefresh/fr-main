import React from 'react';
import { createRoot } from 'react-dom/client';
import AdminApp from '../src/admin/AdminApp.jsx';
import '../src/styles.css';

const customers = [{
  customer_id: 'CUST-TEST',
  customer_name: 'Placeholder Hills',
  comments: null,
  daily_reports: { enabled: false, recipient_email: null },
  courses: [{
    customer_id: 'CUST-TEST',
    course_id: 'COURSE-RANGE',
    course_name: 'North Range',
    timezone: 'America/Los_Angeles',
    operation_kind: 'driving_range',
    comments: null,
    course_location: null,
  }],
}];
let logo = null;
let register = {
  customer_id: 'CUST-TEST',
  course_id: 'COURSE-RANGE',
  service_id: 'COURSE-RANGE',
  service_suspended: true,
  bay_count: 0,
  max_bay_count: 250,
  bays: [],
};
window.configurationCalls = [];

window.fetch = async (input, options = {}) => {
  const path = new URL(input, location.origin).pathname;
  const method = options.method || 'GET';
  const body = options.body ? JSON.parse(options.body) : null;
  window.configurationCalls.push({ path, method, body });

  if (method === 'GET' && path === '/api/v1/admin/fleet') return Response.json({ customers, devices: [] });
  if (method === 'GET' && path === '/api/v1/admin/customers/CUST-TEST/menus') return Response.json({ menus: [] });
  if (method === 'GET' && path === '/api/v1/admin/customers/CUST-TEST/staff') return Response.json({ staff: [] });
  if (path === '/api/v1/admin/customers/CUST-TEST/branding/logo') {
    if (method === 'GET') return Response.json({ customer_id: 'CUST-TEST', logo });
    if (method === 'POST') {
      logo = {
        sha256: 'a'.repeat(64),
        logo_url: '/api/v1/public/customers/CUST-TEST/logo/' + 'a'.repeat(64),
      };
      return Response.json({ customer_id: 'CUST-TEST', logo });
    }
    if (method === 'DELETE') {
      logo = null;
      return Response.json({ customer_id: 'CUST-TEST', logo });
    }
  }
  const qrPath = '/api/v1/admin/customers/CUST-TEST/courses/COURSE-RANGE/qr-bays';
  if (path === qrPath && method === 'GET') return Response.json(register);
  if (path === qrPath && method === 'POST') {
    const bayCount = body.bay_count;
    register = {
      ...register,
      bay_count: bayCount,
      bays: Array.from({ length: bayCount * 2 }, (_, index) => ({
        id: `test-bay-${String(index + 1).padStart(15, '0')}`,
        bay_number: Math.floor(index / 2) + 1,
        bay_side: index % 2 ? 'B' : 'A',
        customer_id: 'CUST-TEST',
        course_id: 'COURSE-RANGE',
        service_id: 'COURSE-RANGE',
      })),
    };
    return Response.json(register);
  }
  if (path === `${qrPath}/signs.pdf` && method === 'GET') {
    return new Response(new Uint8Array([37, 80, 68, 70]), {
      headers: { 'Content-Type': 'application/pdf' },
    });
  }
  throw new Error(`Unexpected configuration fixture request: ${method} ${path}`);
};

createRoot(document.getElementById('root')).render(<AdminApp
  user={{ uid: 'admin-uid', email: 'admin@fairwayrefresh.com', getIdToken: async () => 'local-only' }}
  apiBaseUrl={location.origin}
  onSignOut={() => {}}
/>);
