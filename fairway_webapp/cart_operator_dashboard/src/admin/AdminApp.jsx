import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight, Building2, Check, ChevronRight, QrCode,
  Clipboard, Download, FileDown, HardDrive, LayoutDashboard, MapPin, Upload,
  LogOut, Plus, RefreshCw, Save, Search, ShieldCheck, Users,
  Wrench, X,
} from 'lucide-react';
import { adminRequest, downloadBlob } from './adminApi';
import AdminUserManagement from './AdminUserManagement';
import OtaManagement from './OtaManagement';
import CustomerStaff from './CustomerStaff';
import CustomerMenus from './CustomerMenus';
import CustomerLogoEditor from './CustomerLogoEditor';
import DrivingRangeProvisioning from './DrivingRangeProvisioning';
import ButtonActivityReport from './ButtonActivityReport';
import { serviceCategories } from '../lib/serviceCategories.mjs';
import { COURSE_OPERATION_KINDS, courseOperation, courseOperationLabel } from '../lib/courseOperation.mjs';
import './admin.css';

const NAVIGATION = [
  ['overview', 'Overview / Fleet', LayoutDashboard],
  ['customers', 'Customers & Courses', Building2],
  ['provision', 'Provision Device', Plus],
  ['export', 'Device-to-SIM Export', FileDown],
  ['reports', 'Reports', FileDown],
  ['users', 'User Management', Users],
  ['ota', 'Firmware Updates', Upload],
];
const STATES = ['in_inventory', 'deployed', 'maintenance', 'retired'];
const STATE_LABEL = { in_inventory: 'In Inventory', deployed: 'Deployed', maintenance: 'Maintenance', retired: 'Retired' };
const FIELD_STATUS_LABEL = {
  not_recorded: 'Not recorded',
  unavailable_at_acquisition: 'Unavailable for this observation',
  known_stale: 'Known stale — current value unavailable',
};

function asDate(value) {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const seconds = value.seconds ?? value._seconds;
  const date = typeof seconds === 'number' ? new Date(seconds * 1000) : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}
function formatDate(value, fallback = 'Not recorded') {
  const date = asDate(value);
  return date ? date.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : fallback;
}
function locationText(location) {
  if (location?.type === 'hole') return `Hole ${location.hole}`;
  if (location?.type === 'custom') return location.name || 'Custom location';
  return 'Unassigned';
}
function FieldStatus({ status }) {
  if (!status || status === 'available') return null;
  return <small className={`a-field-status a-field-${status}`}>{FIELD_STATUS_LABEL[status]}</small>;
}
function valueOrStatus(value, status, fallback = 'Not recorded') {
  return value === null || value === undefined || value === ''
    ? FIELD_STATUS_LABEL[status] || fallback
    : value;
}
function StateBadge({ state }) {
  return <span className={`a-state a-state-${state || 'unknown'}`}>{STATE_LABEL[state] || state || 'Unknown'}</span>;
}
function Notice({ error, children }) {
  if (!error && !children) return null;
  return <div className={error ? 'a-notice a-error' : 'a-notice a-success'} role={error ? 'alert' : 'status'}>{error || children}</div>;
}
function LocationFields({ value, onChange, disabled = false }) {
  const type = value?.type || 'hole';
  return <div className="a-form-grid">
    <label>Location type<select value={type} disabled={disabled} onChange={(event) => onChange(event.target.value === 'hole' ? { type: 'hole', hole: 1 } : { type: 'custom', name: '' })}><option value="hole">Hole</option><option value="custom">Custom</option></select></label>
    {type === 'hole' ? <label>Hole<input type="number" min="1" max="18" value={value?.hole ?? ''} disabled={disabled} onChange={(event) => onChange({ type: 'hole', hole: Number(event.target.value) })} required /></label> : <label>Location name<input value={value?.name || ''} disabled={disabled} onChange={(event) => onChange({ type: 'custom', name: event.target.value })} placeholder={disabled ? 'Not recorded' : 'Practice Green'} required /></label>}
  </div>;
}

function FleetView({ fleet, loading, error, refresh, openDevice }) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const devices = useMemo(() => fleet.devices.filter((device) => {
    const matchState = filter === 'all' || device.state === filter;
    const text = [device.device_id, device.customer_name, device.course_name, locationText(device.location), device.sim_iccid, device.comments].join(' ').toLowerCase();
    return matchState && text.includes(search.trim().toLowerCase());
  }), [fleet.devices, filter, search]);
  return <section className="a-view" aria-labelledby="fleet-title">
    <PageHeading eyebrow="FLEET OPERATIONS" title="Overview" id="fleet-title"><button className="a-icon" type="button" onClick={refresh} disabled={loading} aria-label="Refresh fleet"><RefreshCw size={18} /></button></PageHeading>
    <Notice error={error} />
    <div className="a-stats">{STATES.map((state) => <button type="button" className={filter === state ? 'active' : ''} key={state} onClick={() => setFilter(filter === state ? 'all' : state)}><span>{STATE_LABEL[state]}</span><strong>{fleet.devices.filter((device) => device.state === state).length}</strong></button>)}</div>
    <div className="a-toolbar"><label className="a-search"><Search size={17} /><span className="sr-only">Search fleet</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search ID, customer, course, location, SIM" /></label><label><span className="sr-only">State filter</span><select value={filter} onChange={(event) => setFilter(event.target.value)}><option value="all">All states</option>{STATES.map((state) => <option key={state} value={state}>{STATE_LABEL[state]}</option>)}</select></label></div>
    <div className="a-table-wrap"><table className="a-table"><thead><tr><th>Device</th><th>Assignment</th><th>Location</th><th>State</th><th>SIM ICCID</th><th>Updated</th><th /></tr></thead><tbody>{devices.map((device) => <tr key={device.device_id} tabIndex="0" onClick={() => openDevice(device.device_id)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') openDevice(device.device_id); }}><td><strong>{device.device_id}</strong></td><td>{device.customer_name || 'Unassigned'}<small>{device.course_name || 'No course'}</small></td><td>{locationText(device.location)}</td><td><StateBadge state={device.state} /></td><td>{valueOrStatus(device.sim_iccid, device.field_status?.sim_iccid)}</td><td>{formatDate(device.updated_at)}</td><td><ChevronRight size={16} /></td></tr>)}</tbody></table>{!loading && devices.length === 0 && <div className="a-empty">No devices match these filters.</div>}{loading && fleet.devices.length === 0 && <div className="a-empty">Loading fleet…</div>}</div>
  </section>;
}
function PageHeading({ eyebrow, title, id, children }) {
  return <div className="a-heading"><div><p>{eyebrow}</p><h2 id={id}>{title}</h2></div>{children}</div>;
}

export function DeviceDetail({ user, apiBaseUrl, device, customers, close, refresh }) {
  const headquartersHeld = ['in_inventory', 'maintenance'].includes(device.state);
  const assignmentFromDevice = () => headquartersHeld
    ? { customer_id: '', course_id: '', location: null, service_group: 'on_course' }
    : { customer_id: device.customer_id || '', course_id: device.course_id || '', location: device.location, service_group: device.service_group || 'on_course' };
  const [assignment, setAssignment] = useState(assignmentFromDevice);
  const [metadata, setMetadata] = useState({ comments: device.comments || '', sim_iccid: device.sim_iccid || '' });
  const [pending, setPending] = useState(''); const [error, setError] = useState('');
  const [credential, setCredential] = useState(null);
  const customer = customers.find((item) => item.customer_id === assignment.customer_id);
  const identitySource = device.system_identity?.source === 'verified_provenance'
      ? 'Verified build / flash provenance'
      : 'Authoritative source unavailable';
  useEffect(() => { setAssignment(assignmentFromDevice()); }, [device]);
  async function mutate(name, path, options) { setPending(name); setError(''); try { await adminRequest(user, apiBaseUrl, path, options); await refresh(); } catch (err) { setError(err.message); } finally { setPending(''); } }
  function saveAssignment(event) { event.preventDefault(); mutate('assignment', `/api/v1/admin/devices/${device.device_id}/assignment`, { method: 'PATCH', body: { customer_id: assignment.customer_id || null, course_id: assignment.course_id || null, location: assignment.location, ...(assignment.course_id ? { service_group: assignment.service_group } : {}) } }); }
  function saveMetadata(event) { event.preventDefault(); mutate('metadata', `/api/v1/admin/devices/${device.device_id}/metadata`, { method: 'PATCH', body: metadata }); }
  function changeState(event) { const state = event.target.value; if (state === device.state) return; if (state === 'deployed' && (!assignment.customer_id || !assignment.course_id || !assignment.location || (assignment.location.type === 'hole' ? !Number.isInteger(assignment.location.hole) || assignment.location.hole < 1 || assignment.location.hole > 18 : !assignment.location.name?.trim()))) { setError('Select a valid Customer, Course, and location before deploying.'); return; } const detail = state === 'retired' ? ' Retired devices cannot communicate.' : ['in_inventory', 'maintenance'].includes(state) ? ' The current Customer, Course, and location assignment will be cleared.' : ''; if (!window.confirm(`Change ${device.device_id} to ${STATE_LABEL[state]}?${detail}`)) return; const body = state === 'deployed' ? { state, customer_id: assignment.customer_id, course_id: assignment.course_id, location: assignment.location, service_group: assignment.service_group } : { state }; mutate('state', `/api/v1/admin/devices/${device.device_id}/state`, { method: 'PATCH', body }); }
  function record(action) { if (!window.confirm(`Record ${action} for ${device.device_id}? This writes your administrator identity and server time.`)) return; mutate(action, `/api/v1/admin/devices/${device.device_id}/${action}`, { method: 'POST' }); }
  async function recoverCredential() {
    if (!window.confirm(`Replace the credential for ${device.device_id}? The old credential will stop working. This keeps the same Device identity and does not change its assignment or operational history.`)) return;
    setPending('credential');
    setError('');
    try {
      const result = await adminRequest(user, apiBaseUrl, `/api/v1/admin/devices/${encodeURIComponent(device.device_id)}/credential-recovery`, { method: 'POST' });
      setCredential(result);
      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setPending('');
    }
  }
  return <><div className="a-overlay a-drawer-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}><aside className="a-drawer" role="dialog" aria-modal="true" aria-labelledby="device-title"><header><div><p>DEVICE RECORD</p><h2 id="device-title">{device.device_id}</h2></div><button className="a-icon" type="button" onClick={close} aria-label="Close device detail"><X size={20} /></button></header><div className="a-drawer-body">
    <div className="a-device-head"><div><StateBadge state={device.state} /><span>{headquartersHeld ? 'Headquarters-held; no active deployment' : `${device.customer_name || 'Unassigned'} · ${device.course_name || 'No course'} · ${locationText(device.location)}`}</span></div><label>Lifecycle state<select value={device.state} onChange={changeState} disabled={Boolean(pending)}>{STATES.map((state) => <option key={state} value={state}>{STATE_LABEL[state]}</option>)}</select><FieldStatus status={device.field_status?.state} /></label></div><Notice error={error} />
    <section className="a-panel"><div className="a-section-heading"><div><p>IDENTITY & CONFIG</p><h3>Registry record</h3></div></div><dl className="a-definition"><div><dt>Hardware revision</dt><dd>{valueOrStatus(device.hardware_revision, device.field_status?.hardware_revision)}<FieldStatus status={device.field_status?.hardware_revision} /></dd></div><div><dt>Firmware generation</dt><dd>{device.confirmed_firmware_version || 'Unknown — no device confirmation'}{device.confirmed_firmware_version && <small className="a-field-status">Last confirmed running: {formatDate(device.confirmed_firmware_at)}</small>}</dd></div><div><dt>Identity source</dt><dd>{identitySource}</dd></div><div><dt>Credential</dt><dd>{device.credential_status ? `${device.credential_status.algorithm} · updated ${formatDate(device.credential_status.updated_at)}` : 'Not issued'}<FieldStatus status={device.field_status?.credential_status} /></dd></div><div><dt>Created</dt><dd>{formatDate(device.created_at)}<FieldStatus status={device.field_status?.created_at} /></dd></div><div><dt>Updated</dt><dd>{formatDate(device.updated_at)}<FieldStatus status={device.field_status?.updated_at} /></dd></div><div><dt>Commissioned</dt><dd>{formatDate(device.commissioning?.commissioned_at)}<FieldStatus status={device.field_status?.commissioning} /></dd></div><div><dt>Last service</dt><dd>{formatDate(device.service?.last_service_at)}<FieldStatus status={device.field_status?.service} /></dd></div></dl></section>
    <form className="a-panel a-form" onSubmit={saveAssignment}><SectionTitle eyebrow="PLACEMENT" title={headquartersHeld ? 'Prepare deployment assignment' : 'Assignment'} /><div className="a-form-grid"><label>Customer<select value={assignment.customer_id} onChange={(event) => setAssignment({ ...assignment, customer_id: event.target.value, course_id: '', location: null })} disabled={!headquartersHeld && Boolean(device.customer_id)}><option value="">Unassigned</option>{customers.map((item) => <option key={item.customer_id} value={item.customer_id}>{item.customer_name}</option>)}</select><FieldStatus status={device.field_status?.customer_id} /></label><label>Course<select value={assignment.course_id} onChange={(event) => setAssignment({ ...assignment, course_id: event.target.value, location: event.target.value ? (assignment.location || { type: 'hole', hole: 1 }) : null })} disabled={!assignment.customer_id}><option value="">No course</option>{(customer?.courses || []).map((course) => <option key={course.course_id} value={course.course_id}>{course.course_name}</option>)}</select><FieldStatus status={device.field_status?.course_id} /></label><label>Service group<select value={assignment.service_group} disabled={!assignment.course_id || Boolean(pending)} onChange={(event) => setAssignment({ ...assignment, service_group: event.target.value })}>{serviceCategories.map(({ id, display_name }) => <option key={id} value={id}>{display_name}</option>)}</select></label></div><LocationFields value={assignment.location} onChange={(location) => setAssignment({ ...assignment, location })} disabled={!assignment.course_id} /><FieldStatus status={device.field_status?.location} />{!headquartersHeld && <PrimaryButton pending={pending === 'assignment'} text="Save assignment" />}{headquartersHeld && <p>These fields are applied only when changing the lifecycle to Deployed.</p>}</form>
    <form className="a-panel a-form" onSubmit={saveMetadata}><SectionTitle eyebrow="ADMIN METADATA" title="SIM & comments" /><div className="a-form-grid"><label>SIM ICCID<input value={metadata.sim_iccid} placeholder="Not recorded" onChange={(event) => setMetadata({ ...metadata, sim_iccid: event.target.value })} /><FieldStatus status={device.field_status?.sim_iccid} /></label><label className="wide">Comments<textarea rows="3" value={metadata.comments} placeholder="Not recorded" onChange={(event) => setMetadata({ ...metadata, comments: event.target.value })} /><FieldStatus status={device.field_status?.comments} /></label></div><PrimaryButton pending={pending === 'metadata'} text="Save metadata" /></form>
    <section className="a-panel"><SectionTitle eyebrow="LIFECYCLE" title="Operational events" /><div className="a-actions"><button type="button" onClick={() => record('service')} disabled={Boolean(pending)}><Wrench size={16} />Record service</button><button type="button" onClick={() => record('commission')} disabled={Boolean(pending)}><Check size={16} />Record commissioning</button></div></section>
    {device.state === 'in_inventory' && <section className="a-panel"><SectionTitle eyebrow="CREDENTIAL LIFECYCLE" title="Credential recovery" /><p>Use this when the initial credential was not received or is no longer available. Recovery replaces the credential for this permanent Device ID.</p><button type="button" onClick={recoverCredential} disabled={Boolean(pending)}>{pending === 'credential' ? 'Recovering…' : 'Replace / recover credential'}</button></section>}
  </div></aside></div>{credential && <CredentialModal value={credential} close={() => setCredential(null)} />}</>;
}
function SectionTitle({ eyebrow, title }) { return <div className="a-section-heading"><div><p>{eyebrow}</p><h3>{title}</h3></div></div>; }
function PrimaryButton({ pending, text }) { return <button className="a-primary" disabled={pending}><Save size={16} />{pending ? 'Saving…' : text}</button>; }

const COURSE_TIMEZONE_SUGGESTIONS = [
  'America/Los_Angeles', 'America/Denver', 'America/Phoenix', 'America/Chicago',
  'America/New_York', 'America/Anchorage', 'Pacific/Honolulu',
];

function isIanaTimezone(value) {
  try { new Intl.DateTimeFormat('en-US', { timeZone: value }).format(); return true; } catch { return false; }
}

function CustomerModal({ user, apiBaseUrl, customer, course, close, refresh }) {
  const isCourse = course !== null; const editing = Boolean(isCourse ? course?.course_id : customer?.customer_id);
  const [form, setForm] = useState(isCourse ? {
    course_name: course?.course_name || '',
    timezone: course?.timezone || '',
    course_location: course?.course_location?.label || '',
    comments: course?.comments || '',
    operation_kind: editing ? courseOperation(course).kind : 'cart',
  } : { customer_name: customer?.customer_name || '', comments: customer?.comments || '',
    daily_reports: { enabled: customer?.daily_reports?.enabled === true,
      recipient_email: customer?.daily_reports?.recipient_email || '' } });
  const [pending, setPending] = useState(false); const [error, setError] = useState('');
  async function submit(event) {
    event.preventDefault(); setError('');
    if (isCourse && !isIanaTimezone(form.timezone.trim())) {
      setError('Timezone must be an IANA timezone name, for example America/Los_Angeles.');
      return;
    }
    setPending(true);
    let path = '/api/v1/admin/customers'; if (isCourse) path = `${path}/${customer.customer_id}/courses${editing ? `/${course.course_id}` : ''}`; else if (editing) path += `/${customer.customer_id}`;
    const body = isCourse ? {
      course_name: form.course_name, timezone: form.timezone.trim(), course_location: form.course_location, comments: form.comments,
      ...(editing ? {} : { operation_kind: form.operation_kind }),
    } : { ...form, daily_reports: { ...form.daily_reports,
      recipient_email: form.daily_reports.recipient_email.trim() || null } };
    try { await adminRequest(user, apiBaseUrl, path, { method: editing ? 'PATCH' : 'POST', body }); await refresh(); close(); } catch (err) { setError(err.message); } finally { setPending(false); }
  }
  const operationHelp = form.operation_kind === 'driving_range'
    ? 'Driving Range Courses take QR bay requests, have no call buttons or Inventory, and start with service suspended until activated.'
    : 'Cart service Courses use on-course call buttons, cart metrics, and Inventory.';
  const courseFields = <>
    <label>Course name<input value={form.course_name} onChange={(event) => setForm({ ...form, course_name: event.target.value })} required /></label>
    {editing
      ? <div className="a-readonly-field"><span>Operation type</span><strong>{courseOperationLabel(form.operation_kind)}</strong><small>Set when the Course was created; it cannot be changed.</small></div>
      : <label>Operation type<select value={form.operation_kind} onChange={(event) => setForm({ ...form, operation_kind: event.target.value })} required>
        {COURSE_OPERATION_KINDS.map((kind) => <option key={kind} value={kind}>{courseOperationLabel(kind)}</option>)}
      </select><small>{operationHelp} The operation type cannot be changed after the Course is created.</small></label>}
    <label>Timezone<input value={form.timezone} onChange={(event) => setForm({ ...form, timezone: event.target.value })} placeholder="America/Los_Angeles" list="course-timezone-suggestions" autoComplete="off" required /><datalist id="course-timezone-suggestions">{COURSE_TIMEZONE_SUGGESTIONS.map((zone) => <option key={zone} value={zone} />)}</datalist><small>IANA timezone name used for the Course service day and reports, for example America/Los_Angeles.</small></label>
    <label>Location (City, ST)<input value={form.course_location} onChange={(event) => setForm({ ...form, course_location: event.target.value })} placeholder="San Leandro, CA" /><small>Optional. Use “City, ST” (for example San Leandro, CA). Used for the average temperature and rain in Cart Request Performance Reports.</small></label>
  </>;
  return <div className="a-overlay"><div className="a-modal" role="dialog" aria-modal="true" aria-labelledby="customer-modal-title"><header><h2 id="customer-modal-title">{editing ? 'Edit' : 'Add'} {isCourse ? 'course' : 'customer'}</h2><button className="a-icon" type="button" onClick={close} aria-label="Close"><X size={20} /></button></header><form className="a-form" onSubmit={submit}><Notice error={error} />{isCourse ? <>{!editing && <p className="a-modal-context">Customer: <strong>{customer.customer_name}</strong> ({customer.customer_id})</p>}{courseFields}</> : <><label>Customer name<input value={form.customer_name} onChange={(event) => setForm({ ...form, customer_name: event.target.value })} required /></label><label className="a-user-admin-toggle"><input type="checkbox" checked={form.daily_reports.enabled} onChange={(event) => setForm({ ...form, daily_reports: { ...form.daily_reports, enabled: event.target.checked } })} />SEND DAILY REPORTS TO F&amp;B DIRECTOR?</label><label>F&amp;B director email address<input type="email" value={form.daily_reports.recipient_email} required={form.daily_reports.enabled} onChange={(event) => setForm({ ...form, daily_reports: { ...form.daily_reports, recipient_email: event.target.value } })} /><small>Use the director’s actual email address, not their Fairway Refresh username.</small></label>{editing ? <CustomerLogoEditor user={user} apiBaseUrl={apiBaseUrl} customer={customer} /> : <p className="a-modal-context">Save the Customer first, then open Edit Customer to configure its logo.</p>}</>}<label>Comments<textarea rows="4" value={form.comments} onChange={(event) => setForm({ ...form, comments: event.target.value })} /></label><div className="a-modal-actions"><button type="button" onClick={close}>Cancel</button><PrimaryButton pending={pending} text="Save" /></div></form></div></div>;
}
function CustomersView({ user, apiBaseUrl, customers, refresh }) {
  const [editor, setEditor] = useState(null);
  const [rangeEditor, setRangeEditor] = useState(null);
  const [menuEditor, setMenuEditor] = useState(null);
  return <section className="a-view">
    <PageHeading eyebrow="ACCOUNT STRUCTURE" title="Customers & Courses" id="customers-title"><button className="a-primary" type="button" onClick={() => setEditor({ customer: null, course: null })}><Plus size={16} />Add customer</button></PageHeading>
    <div className="a-customers">{customers.map(customer => <article key={customer.customer_id}>
      <header><div><span>{customer.customer_id}</span><h3>{customer.customer_name}</h3><p>{valueOrStatus(customer.comments, customer.field_status?.comments)}</p><FieldStatus status={customer.field_status?.comments} /></div><div className="a-customer-header-actions"><div className="a-customer-create-actions">
        <button type="button" className="a-customer-action" onClick={() => setEditor({ customer, course: {} })} aria-label={`Add course to ${customer.customer_name}`}><Plus size={16} aria-hidden="true" />Add course</button>
        <button type="button" className="a-customer-action" onClick={() => setMenuEditor({ customer_id: customer.customer_id, editing: { name: '', type: 'cart', asset_id: '', aliases: '' } })} aria-label={`Add menu to ${customer.customer_name}`}><Plus size={16} aria-hidden="true" />Add menu</button>
      </div><button className="a-icon" type="button" onClick={() => setEditor({ customer, course: null })} aria-label={`Edit ${customer.customer_name}`}><Wrench size={16} /></button></div></header>
      <CustomerMenus user={user} apiBaseUrl={apiBaseUrl} customer={customer}
        editing={menuEditor?.customer_id === customer.customer_id ? menuEditor.editing : null}
        onEditingChange={editing => setMenuEditor(editing ? { customer_id: customer.customer_id, editing } : null)} />
      <CustomerStaff user={user} apiBaseUrl={apiBaseUrl} customer={customer} />
      <div className="a-courses"><h4>Courses</h4>{(customer.courses || []).map(course => <div className="a-course-row" key={course.course_id}>
        <button type="button" className="a-course-edit" onClick={() => setEditor({ customer, course })}><MapPin size={17} /><span><strong>{course.course_name}</strong><small>{course.course_id} · {valueOrStatus(course.timezone, course.field_status?.timezone)}</small><small>Operation: {courseOperationLabel(courseOperation(course).kind)}</small><small>Location: {course.course_location ? `${course.course_location.label} (${course.course_location.latitude}, ${course.course_location.longitude})` : 'Not set'}</small><small>Comments: {valueOrStatus(course.comments, course.field_status?.comments)}</small></span><ChevronRight size={16} /></button>
        {courseOperation(course).kind === 'driving_range' && <button className="a-course-open-cart" type="button" aria-label={`Configure QR bays and signs for ${course.course_name}`} onClick={() => setRangeEditor({ customer, course })}><QrCode size={15} />QR bays &amp; signs</button>}
        <button className="a-course-open-cart" type="button" onClick={() => { const query = new URLSearchParams({ customer_id: customer.customer_id, course_id: course.course_id }); window.location.assign(`/?${query}`); }}>Open Cart UI <ArrowUpRight size={15} /></button>
      </div>)}{customer.courses?.length === 0 && <p>No courses configured.</p>}</div>
    </article>)}{customers.length === 0 && <div className="a-empty">No customers are configured.</div>}</div>
    {editor && <CustomerModal user={user} apiBaseUrl={apiBaseUrl} customer={editor.customer} course={editor.course} close={() => setEditor(null)} refresh={refresh} />}
    {rangeEditor && <DrivingRangeProvisioning user={user} apiBaseUrl={apiBaseUrl} customer={rangeEditor.customer} course={rangeEditor.course} close={() => setRangeEditor(null)} />}
  </section>;
}

function CredentialModal({ value, close, onProgram }) {
  const [acknowledged, setAcknowledged] = useState(false); const [copyStatus, setCopyStatus] = useState('');
  const content = `#define FAIRWAY_DEVICE_ID "${value.device_id}"\n#define FAIRWAY_DEVICE_KEY "${value.one_time_credential}"\n`;
  async function copy() { try { await navigator.clipboard.writeText(content); setCopyStatus('Copied to clipboard.'); } catch { setCopyStatus('Clipboard access failed. Use Download header to save the credential.'); } }
  return <div className="a-overlay credential"><div className="a-modal a-credential" role="alertdialog" aria-modal="true" aria-labelledby="credential-title"><ShieldCheck size={30} /><h2 id="credential-title">One-time device credential</h2><p>This secret cannot be retrieved again. Install it only on <strong>{value.device_id}</strong>.</p><pre>{content}</pre><div className="a-actions"><button type="button" onClick={copy}><Clipboard size={16} />Copy</button><button type="button" onClick={() => downloadBlob(new Blob([content], { type: 'text/plain;charset=utf-8' }), `${value.device_id}-fairway_device_key.h`)}><Download size={16} />Download header</button></div>{copyStatus && <p className={copyStatus.startsWith('Copied') ? 'copy-ok' : 'copy-error'} role="status">{copyStatus}</p>}<button className="a-primary" type="button" onClick={() => onProgram(value)}>Continue to Firmware Updates</button><label className="a-ack"><input type="checkbox" checked={acknowledged} onChange={(event) => setAcknowledged(event.target.checked)} />I have securely saved this credential and understand it will not be shown again.</label><button className="a-primary" type="button" disabled={!acknowledged} onClick={close}>Acknowledge and close</button></div></div>;
}
function ProvisionView({ user, apiBaseUrl, refresh, onProgram }) {
  const initial = { sim_iccid: '', comments: '' };
  const [form, setForm] = useState(initial); const [pending, setPending] = useState(false); const [error, setError] = useState(''); const [credential, setCredential] = useState(null);
  async function submit(event) {
    event.preventDefault();
    setPending(true);
    setError('');
    try {
      const result = await adminRequest(user, apiBaseUrl, '/api/v1/admin/devices', {
        method: 'POST',
        body: form,
      });
      setCredential(result);
      setForm(initial);
      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  }
  return <section className="a-view"><PageHeading eyebrow="READY FOR DEPLOYMENT" title="Provision Device" id="provision-title" /><div className="a-provision"><div className="a-provision-note"><HardDrive size={30} /><h3>Allocate a permanent identity</h3><p>The backend assigns the next FRB ID and returns its credential once. Inventory Devices remain completely unassigned until deployment. If a provisioning result is uncertain, inspect the fleet registry before starting another request; there is no automatic retry or duplicate prevention.</p></div><form className="a-form a-provision-form" onSubmit={submit}><Notice error={error} /><div className="a-form-grid"><label className="wide">SIM ICCID<input value={form.sim_iccid} disabled={pending} onChange={(event) => setForm({ ...form, sim_iccid: event.target.value })} /></label><label className="wide">Comments<textarea rows="4" value={form.comments} disabled={pending} onChange={(event) => setForm({ ...form, comments: event.target.value })} /></label></div><button className="a-primary provision-submit" disabled={pending}><Plus size={17} />{pending ? 'Provisioning…' : 'Provision device'}</button></form></div>{credential && <CredentialModal value={credential} close={() => setCredential(null)} onProgram={onProgram} />}</section>;
}
function ExportView({ user, apiBaseUrl }) {
  const [pending, setPending] = useState(false); const [error, setError] = useState(''); const [done, setDone] = useState(false);
  async function exportCsv() { setPending(true); setError(''); setDone(false); try { const blob = await adminRequest(user, apiBaseUrl, '/api/v1/admin/export/device-sim', { responseType: 'blob' }); downloadBlob(blob, 'fairway-device-sim.csv'); setDone(true); } catch (err) { setError(err.message); } finally { setPending(false); } }
  return <section className="a-view"><PageHeading eyebrow="FLEET DATA" title="Device-to-SIM Export" id="export-title" /><div className="a-export"><FileDown size={36} /><h3>Device and SIM registry</h3><p>Download the authorized fleet mapping as CSV. Credential material is not included.</p><Notice error={error}>{done ? 'Export downloaded.' : ''}</Notice><button className="a-primary" type="button" onClick={exportCsv} disabled={pending}><Download size={17} />{pending ? 'Preparing…' : 'Download CSV'}</button></div></section>;
}

export default function AdminApp({ user, apiBaseUrl, onSignOut }) {
  const [section, setSection] = useState('overview'); const [fleet, setFleet] = useState({ customers: [], devices: [] }); const [status, setStatus] = useState('loading'); const [error, setError] = useState(''); const [deviceId, setDeviceId] = useState(null);
  const [provisioningCredential, setProvisioningCredential] = useState(null);
  async function refresh() { setStatus('loading'); setError(''); try { const result = await adminRequest(user, apiBaseUrl, '/api/v1/admin/fleet'); setFleet({ customers: result.customers || [], devices: result.devices || [] }); setStatus('ready'); } catch (err) { setError(err.message); setStatus('error'); } }
  useEffect(() => { refresh(); }, []);
  const selected = fleet.devices.find((device) => device.device_id === deviceId);
  const navigation = <>{NAVIGATION.map(([id, label, Icon]) => <button type="button" key={id} className={section === id ? 'active' : ''} onClick={() => setSection(id)} title={label}><Icon size={18} /><span>{label}</span></button>)}</>;
  const isSandbox = import.meta.env.MODE === 'sandbox';
  const reportView = section === 'reports' && <ButtonActivityReport user={user} apiBaseUrl={apiBaseUrl} customers={fleet.customers} directoryError={error} />;
  return <main className="admin-app"><aside className="a-sidebar"><Brand /> <nav aria-label="Admin sections">{navigation}</nav><footer><span>{user.email}</span><button type="button" onClick={onSignOut}><LogOut size={16} />Sign out</button></footer></aside><div className="a-main"><header className="a-mobile-head"><Brand /><button className="a-icon" type="button" onClick={onSignOut} aria-label="Sign out"><LogOut size={19} /></button></header><nav className="a-mobile-nav" aria-label="Admin sections">{navigation}</nav><div className="a-admin-banner"><ShieldCheck size={16} /><strong>{isSandbox ? 'Sandbox environment' : 'Live production fleet'}</strong><span>Authorized administration</span></div>{reportView}{section === 'overview' && <FleetView fleet={fleet} loading={status === 'loading'} error={error} refresh={refresh} openDevice={setDeviceId} />}{section === 'customers' && <CustomersView user={user} apiBaseUrl={apiBaseUrl} customers={fleet.customers} refresh={refresh} />}{section === 'provision' && <ProvisionView user={user} apiBaseUrl={apiBaseUrl} refresh={refresh} onProgram={(value) => { setProvisioningCredential(value); setSection('ota'); }} />}{section === 'export' && <ExportView user={user} apiBaseUrl={apiBaseUrl} />}{section === 'users' && <AdminUserManagement user={user} apiBaseUrl={apiBaseUrl} customers={fleet.customers} />}{section === 'ota' && <OtaManagement user={user} apiBaseUrl={apiBaseUrl} provisioningCredential={provisioningCredential} onProvisioningComplete={() => setProvisioningCredential(null)} />}</div>{selected && <DeviceDetail key={selected.device_id} user={user} apiBaseUrl={apiBaseUrl} device={selected} customers={fleet.customers} close={() => setDeviceId(null)} refresh={refresh} />}</main>;
}
function Brand() { return <div className="a-brand"><i><ShieldCheck size={20} /></i><div><strong>Fairway Refresh</strong><small>Internal Admin</small></div></div>; }