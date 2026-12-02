import React, { useEffect, useMemo, useState } from 'react';
import { KeyRound, RefreshCw, Save, ShieldCheck, UserPlus, UserRound } from 'lucide-react';
import { adminRequest } from './adminApi';

const MANAGED_USER_DOMAIN = 'fairwayrefresh.com';
const MIN_PASSWORD_LENGTH = 12;
const USERNAME_PATTERN = /^[a-z0-9]+(?:[._-][a-z0-9]+)*$/;

const USER_ERROR_MESSAGES = {
  invalid_username: 'Usernames use lowercase letters and numbers, optionally separated by single dots, dashes, or underscores.',
  password_length: `Passwords must be ${MIN_PASSWORD_LENGTH}–128 characters.`,
  password_rejected: 'Firebase Authentication rejected this password. Choose a stronger password.',
  user_already_exists: 'An account with this username already exists.',
  customer_required: 'Select a Customer, or grant global Admin access.',
  customer_not_found: 'The selected Customer no longer exists. Refresh and try again.',
  course_not_in_customer: 'Every selected Course must belong to the selected Customer.',
  schema3_update_required: 'This Customer uses explicit menu and service grants. Legacy Course authorization cannot be saved.',
  admin_scope_must_be_global: 'Admin access is global and cannot be limited to a Customer.',
  user_not_found: 'This account no longer exists. Refresh the directory.',
  cannot_modify_own_account: 'You cannot reset your own password, change your status, or delete your own account here.',
  last_admin_required: 'At least one active Admin must remain.',
  protected_system_admin: 'This protected system Admin cannot be changed here.',
  user_deletion_incomplete: 'The account deletion did not finish. Refresh the directory to verify which records remain before retrying.',
  user_deletion_failed: 'The account could not be deleted. Retry shortly.',
  user_creation_failed: 'The account could not be created. No account was left behind; try again.',
  user_creation_incomplete: 'The account was created but its access could not be saved. It remains deactivated; contact engineering before retrying.',
  user_activation_incomplete: 'The account and its access were saved, but activation failed. It remains deactivated; use Reactivate to finish.',
  session_revocation_incomplete: 'The change was saved, but existing sessions could not be signed out. Retry the action.',
  authentication_service_unavailable: 'Firebase Authentication is unavailable. Retry shortly.',
};

function userErrorMessage(error) {
  const code = error?.details?.error;
  return USER_ERROR_MESSAGES[code] || error?.details?.message || error?.message || 'The request failed.';
}

function validateNewPassword(password, confirmation) {
  if (password.length < MIN_PASSWORD_LENGTH || password.length > 128) return USER_ERROR_MESSAGES.password_length;
  if (password !== confirmation) return 'The password confirmation does not match.';
  return '';
}

function authorizationSummary(authorization) {
  if (!authorization) return '';
  if (authorization.admin) return 'Global Admin';
  if (authorization.schema_version === 2 || (!authorization.schema_version && Array.isArray(authorization.course_ids))) {
    const courses = authorization.course_ids?.length ? authorization.course_ids.join(', ') : 'All courses';
    return `${authorization.customer_id} · legacy access · ${courses}`;
  }
  return `${authorization.customer_id} · ${authorization.menu_ids?.length || 0} menus · ${authorization.service_ids?.length || 0} services`;
}

function recordSummary(user) {
  if (user.status === 'CONFIGURATION ERROR') return 'Invalid access record';
  if (user.status === 'ORPHANED RECORD') {
    return user.access_record_valid
      ? authorizationSummary(user.authorization)
      : 'Orphaned record · invalid access';
  }
  if (user.status === 'NOT PROVISIONED') return 'No access record';
  return authorizationSummary(user.authorization);
}

function UserDirectoryRows({ users, selectedUid, mode, selectUser, statusClass }) {
  return users.map((item) => <button
    type="button"
    key={item.uid}
    className={`a-user-row${mode === 'edit' && selectedUid === item.uid ? ' active' : ''}`}
    onClick={() => selectUser(item.uid)}
  >
    <UserRound size={17} />
    <span>
      <strong>{item.email || item.uid}</strong>
      <small className={statusClass(item.status)}>{item.status}{item.disabled ? ' · Deactivated' : ''}</small>
      <small>{recordSummary(item)}</small>
    </span>
  </button>);
}

function DirectoryGroup({ title, users, selectedUid, mode, selectUser, statusClass }) {
  return <section className="a-user-group">
    <h4>{title}<span>{users.length}</span></h4>
    <UserDirectoryRows users={users} selectedUid={selectedUid} mode={mode}
      selectUser={selectUser} statusClass={statusClass} />
    {users.length === 0 && <p className="a-user-group-empty">None</p>}
  </section>;
}

function AccessFields({ customers, menus, admin, setAdmin, customerId, setCustomerId, menuIds, setMenuIds, serviceIds, setServiceIds }) {
  const customer = customers.find((item) => item.customer_id === customerId) || null;
  const services = useMemo(() => customer?.services || [], [customer]);
  function toggle(setter, id) {
    setter(current => current.includes(id) ? current.filter(value => value !== id) : [...current, id]);
  }
  return <>
    <label className="a-user-admin-toggle"><input type="checkbox" checked={admin} onChange={(event) => {
      setAdmin(event.target.checked);
      if (event.target.checked) {
        setCustomerId('');
        setMenuIds([]);
        setServiceIds([]);
      }
    }} /> Admin — global Admin, Cart, and Inventory access</label>
    {!admin && <>
      <label>Customer<select value={customerId} onChange={(event) => { setCustomerId(event.target.value); setMenuIds([]); setServiceIds([]); }} required>
        <option value="">Select a Customer</option>
        {customers.map((item) => <option key={item.customer_id} value={item.customer_id}>{item.customer_name} ({item.customer_id})</option>)}
      </select></label>
      <fieldset disabled={!customer}>
        <legend>Menu dashboards</legend>
        <p className="a-user-course-help">Each selected menu grants its dashboard only. No selection grants no menus.</p>
        {menus.filter(menu => menu.state === 'active').map(menu => <label key={menu.menu_id} className="a-user-course">
          <input type="checkbox" checked={menuIds.includes(menu.menu_id)} onChange={() => toggle(setMenuIds, menu.menu_id)} />
          {menu.name} ({menu.type === 'restaurant' ? 'Restaurant' : 'Cart'})
        </label>)}
        {customer && menus.length === 0 && <p className="a-user-course-help">No menus are configured for this Customer.</p>}
      </fieldset>
      <fieldset disabled={!customer}>
        <legend>Request services</legend>
        <p className="a-user-course-help">Select each service separately. Menu access does not grant request access.</p>
        {services.map(service => <label key={service.service_id} className="a-user-course">
          <input type="checkbox" checked={serviceIds.includes(service.service_id)} onChange={() => toggle(setServiceIds, service.service_id)} />
          {service.name || service.course_name}
        </label>)}
        {customer && services.length === 0 && <p className="a-user-course-help">No services are configured for this Customer.</p>}
      </fieldset>
    </>}
  </>;
}

function PasswordFields({ password, setPassword, confirmation, setConfirmation, label }) {
  return <>
    <label>{label}<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH} maxLength={128} required /><small>At least {MIN_PASSWORD_LENGTH} characters. Share it with the user through an approved channel; it is not stored or shown again.</small></label>
    <label>Confirm password<input type="password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH} maxLength={128} required /></label>
  </>;
}

export default function AdminUserManagement({ user, apiBaseUrl, customers }) {
  const [users, setUsers] = useState([]);
  const [selectedUid, setSelectedUid] = useState('');
  const [mode, setMode] = useState('edit');
  const [admin, setAdmin] = useState(false);
  const [customerId, setCustomerId] = useState('');
  const [menuIds, setMenuIds] = useState([]);
  const [serviceIds, setServiceIds] = useState([]);
  const [menus, setMenus] = useState([]);
  const [assetError, setAssetError] = useState('');
  const [assetsLoading, setAssetsLoading] = useState(false);
  const [loadState, setLoadState] = useState('loading');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');

  const selectedUser = users.find((item) => item.uid === selectedUid) || null;
  const isSelf = Boolean(selectedUser && user?.uid && selectedUser.uid === user.uid);
  const activeAdminCount = users.filter((item) => (
    item.status !== 'ORPHANED RECORD' && item.disabled !== true &&
    item.authorization?.admin === true
  )).length;
  const userGroups = useMemo(() => {
    const byCustomer = new Map((customers || []).map((customer) => [
      customer.customer_id,
      { customer, users: [] },
    ]));
    const globalAdmins = [];
    const unassigned = [];
    for (const item of users) {
      if (item.status !== 'ORPHANED RECORD' && item.authorization?.admin === true) {
        globalAdmins.push(item);
      } else if (item.customer_id && byCustomer.has(item.customer_id)) {
        byCustomer.get(item.customer_id).users.push(item);
      } else {
        unassigned.push(item);
      }
    }
    return {
      globalAdmins,
      customers: [...byCustomer.values()],
      unassigned,
    };
  }, [customers, users]);

  function clearPasswords() {
    setPassword('');
    setConfirmation('');
  }

  async function loadUsers(preferredUid = selectedUid) {
    setLoading(true);
    setLoadState('loading');
    setError('');
    setNotice('');
    setUsers([]);
    setSelectedUid('');
    try {
      const result = await adminRequest(user, apiBaseUrl, '/api/v1/admin/users');
      if (!result.complete || result.next_page_token || !Array.isArray(result.users)) {
        throw new Error('The server did not return a complete user directory.');
      }
      setUsers(result.users);
      setSelectedUid(
        result.users.some((item) => item.uid === preferredUid)
          ? preferredUid
          : result.users[0]?.uid || ''
      );
      setLoadState('ready');
      return true;
    } catch (loadError) {
      setUsers([]);
      setSelectedUid('');
      setLoadState('error');
      setError(
        loadError.details?.message ||
        'Unable to retrieve the complete user directory. Retry when connectivity is restored.'
      );
      return false;
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadUsers(); }, [user, apiBaseUrl]);

  useEffect(() => {
    setMenus([]);
    setAssetError('');
    if (!customerId || admin) {
      setAssetsLoading(false);
      return undefined;
    }
    const controller = new AbortController();
    setAssetsLoading(true);
    adminRequest(user, apiBaseUrl, `/api/v1/admin/customers/${encodeURIComponent(customerId)}/menus`, { signal: controller.signal })
      .then(result => {
        if (!Array.isArray(result.menus)) throw new Error('The menu register could not be verified.');
        if (!controller.signal.aborted) setMenus(result.menus);
      })
      .catch(reason => { if (!controller.signal.aborted) setAssetError(reason.message); })
      .finally(() => { if (!controller.signal.aborted) setAssetsLoading(false); });
    return () => controller.abort();
  }, [user, apiBaseUrl, customerId, admin]);

  useEffect(() => {
    if (mode !== 'edit' || !selectedUser || selectedUser.status === 'ORPHANED RECORD') return;
    const access = selectedUser.authorization;
    setAdmin(access?.admin === true);
    setCustomerId(access?.admin === true ? '' : access?.customer_id || '');
    setMenuIds(access?.admin === true ? [] : access?.menu_ids || []);
    setServiceIds(access?.admin === true ? [] : access?.service_ids || []);
    clearPasswords();
  }, [mode, selectedUid, selectedUser?.authorization, selectedUser?.status]);

  function startCreate() {
    setMode('create');
    setUsername('');
    setAdmin(false);
    setCustomerId('');
    setMenuIds([]);
    setServiceIds([]);
    clearPasswords();
    setError('');
    setNotice('');
  }

  function selectUser(uid) {
    setMode('edit');
    setSelectedUid(uid);
    setError('');
    setNotice('');
  }

  async function runAction(action, successMessage, preferredUid = selectedUid) {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const result = await action();
      clearPasswords();
      setMode('edit');
      if (await loadUsers(result?.uid || preferredUid)) {
        setNotice(typeof successMessage === 'function' ? successMessage(result) : successMessage);
      } else {
        setError('The change was saved, but the directory could not be refreshed. Retry to confirm current state.');
      }
    } catch (actionError) {
      setError(userErrorMessage(actionError));
    } finally {
      setSaving(false);
    }
  }

  async function createUser(event) {
    event.preventDefault();
    if (!admin && (assetsLoading || assetError || directoryUnavailable)) {
      setError('Customer menu and service access must be verified before creating a user.');
      return;
    }
    const normalized = username.trim().toLowerCase();
    if (normalized.length > 64 || !USERNAME_PATTERN.test(normalized)) {
      setError(USER_ERROR_MESSAGES.invalid_username);
      return;
    }
    const passwordError = validateNewPassword(password, confirmation);
    if (passwordError) {
      setError(passwordError);
      return;
    }
    await runAction(
      () => adminRequest(user, apiBaseUrl, '/api/v1/admin/users', {
        method: 'POST',
        body: {
          username: normalized,
          password,
          admin,
          customer_id: admin ? null : customerId,
          schema_version: 3,
          menu_ids: admin ? [] : menuIds,
          service_ids: admin ? [] : serviceIds,
        },
      }),
      (result) => `Created ${result.email}. Share the initial password with the user through an approved channel.`
    );
  }

  async function save(event) {
    event.preventDefault();
    if (!selectedUser || selectedUser.status === 'ORPHANED RECORD') return;
    if (!admin && (legacyAccess || assetsLoading || assetError || directoryUnavailable)) {
      setError('Migrate legacy access and verify the Customer menu and service directories before saving.');
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await adminRequest(
        user,
        apiBaseUrl,
        `/api/v1/admin/users/${encodeURIComponent(selectedUser.uid)}/access`,
        {
          method: 'PUT',
          body: {
            admin,
            customer_id: admin ? null : customerId,
            schema_version: 3,
            menu_ids: admin ? [] : menuIds,
            service_ids: admin ? [] : serviceIds,
          },
        }
      );
      if (await loadUsers()) {
        setNotice('Authorization settings saved and directory refreshed.');
      } else {
        setError('Authorization was saved, but the directory could not be refreshed. Retry to confirm current state.');
      }
    } catch (saveError) {
      setError(userErrorMessage(saveError));
    } finally {
      setSaving(false);
    }
  }

  async function resetPassword(event) {
    event.preventDefault();
    if (!selectedUser) return;
    const passwordError = validateNewPassword(password, confirmation);
    if (passwordError) {
      setError(passwordError);
      return;
    }
    await runAction(
      () => adminRequest(user, apiBaseUrl, `/api/v1/admin/users/${encodeURIComponent(selectedUser.uid)}/password`, {
        method: 'PUT',
        body: { password },
      }),
      `Password reset for ${selectedUser.email || selectedUser.uid}. Existing sessions were signed out.`
    );
  }

  async function setDisabled(disabled) {
    if (!selectedUser) return;
    const account = selectedUser.email || selectedUser.uid;
    if (disabled && !window.confirm(`Deactivate ${account}? The user is signed out and denied access; the account and its access settings are kept.`)) {
      return;
    }
    await runAction(
      () => adminRequest(user, apiBaseUrl, `/api/v1/admin/users/${encodeURIComponent(selectedUser.uid)}/status`, {
        method: 'PUT',
        body: { disabled },
      }),
      disabled ? `${account} was deactivated and signed out.` : `${account} was reactivated.`
    );
  }

  async function deleteSelectedUser() {
    if (!selectedUser || isSelf) return;
    const account = selectedUser.email || selectedUser.uid;
    const orphan = selectedUser.status === 'ORPHANED RECORD';
    const message = orphan
      ? `Permanently delete the orphaned access record for ${account}? This cannot be undone. Historical operational records and Customer data will be preserved.`
      : `Permanently delete ${account} and its Firebase Authentication identity and access record? This cannot be undone. Historical operational records and Customer data will be preserved.`;
    if (!window.confirm(message)) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await adminRequest(
        user,
        apiBaseUrl,
        `/api/v1/admin/users/${encodeURIComponent(selectedUser.uid)}`,
        { method: 'DELETE' }
      );
      clearPasswords();
      if (await loadUsers('')) {
        setNotice(`${account} was permanently deleted.`);
      } else {
        setError('The account was deleted, but the directory could not be refreshed. Retry to confirm current state.');
      }
    } catch (deleteError) {
      setError(userErrorMessage(deleteError));
    } finally {
      setSaving(false);
    }
  }

  const isOrphan = selectedUser?.status === 'ORPHANED RECORD';
  const selectedIsLastActiveAdmin = selectedUser?.status !== 'ORPHANED RECORD' &&
    selectedUser?.disabled !== true &&
    selectedUser?.authorization?.admin === true && activeAdminCount <= 1;
  const legacyAccess = mode === 'edit' && !admin && (
    selectedUser?.authorization?.schema_version === 2 ||
    (!selectedUser?.authorization?.schema_version && Array.isArray(selectedUser?.authorization?.course_ids))
  );
  const directoryUnavailable = !admin && customerId && !Array.isArray(customers.find(item => item.customer_id === customerId)?.services);
  const statusClass = (status) => status === 'CONFIGURATION ERROR'
    ? 'a-user-status is-error'
    : status === 'ORPHANED RECORD' ? 'a-user-status is-warning' : 'a-user-status';
  const accessFields = <AccessFields
    customers={customers}
    admin={admin}
    setAdmin={setAdmin}
    customerId={customerId}
    setCustomerId={setCustomerId}
    menus={menus}
    menuIds={menuIds}
    setMenuIds={setMenuIds}
    serviceIds={serviceIds}
    setServiceIds={setServiceIds}
  />;

  return <section className="a-view" aria-labelledby="users-title">
    <div className="a-heading">
      <div><p>ACCESS CONTROL</p><h2 id="users-title">User Management</h2></div>
      <div className="a-user-heading-actions">
        <button
          className="a-primary"
          type="button"
          onClick={startCreate}
          disabled={loading || saving}
        ><UserPlus size={16} />New user</button>
        <button
          className="a-icon"
          type="button"
          onClick={() => { void loadUsers(); }}
          disabled={loading || saving}
          aria-label="Refresh users"
        ><RefreshCw size={18} /></button>
      </div>
    </div>
    {error && <div className="a-notice a-error" role="alert">{error}</div>}
    {assetError && <div className="a-notice a-error" role="alert">Unable to load menu grants: {assetError}</div>}
    {directoryUnavailable && <div className="a-notice a-error" role="alert">The Customer service directory is unavailable. Access cannot be changed until it is verified.</div>}
    {legacyAccess && <div className="a-notice a-error" role="alert">This account has legacy Course access. Its existing grants must be migrated before editing; they will not be replaced with empty grants.</div>}
    {notice && <div className="a-notice a-success" role="status">{notice}</div>}
    <div className="a-user-management">
      <section className="a-user-list" aria-label="User directory" aria-busy={loading}>
        <h3>User directory</h3>
        {loadState === 'loading' && <p className="a-empty" role="status">Loading complete user directory…</p>}
        {loadState === 'error' && <button
          type="button"
          className="a-user-retry"
          onClick={() => { void loadUsers(); }}
          disabled={loading}
        >Retry loading users</button>}
        {loadState === 'ready' && <>
          <DirectoryGroup title="Global Administrators" users={userGroups.globalAdmins}
            selectedUid={selectedUid} mode={mode} selectUser={selectUser} statusClass={statusClass} />
          {userGroups.customers.map(({ customer, users: customerUsers }) => <details
            className="a-user-group" key={customer.customer_id} open
          >
            <summary>{customer.customer_name} <small>{customer.customer_id}</small>
              <span>{customerUsers.length}</span></summary>
            <UserDirectoryRows users={customerUsers} selectedUid={selectedUid} mode={mode}
              selectUser={selectUser} statusClass={statusClass} />
            {customerUsers.length === 0 && <p className="a-user-group-empty">No users associated with this Customer.</p>}
          </details>)}
          <DirectoryGroup title="Unassigned / Orphaned Records" users={userGroups.unassigned}
            selectedUid={selectedUid} mode={mode} selectUser={selectUser} statusClass={statusClass} />
        </>}
        {loadState === 'ready' && users.length === 0 && <p className="a-empty">No users or access records found.</p>}
      </section>
      {mode === 'create' && <form className="a-form a-user-editor" onSubmit={createUser} aria-label="Create user">
        <div><UserPlus size={24} /><h3>New user</h3><p>Creates a sign-in account and its application access together.</p></div>
        <label>Username<span className="a-username-field"><input value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={64} required /><span>@{MANAGED_USER_DOMAIN}</span></span><small>Lowercase letters and numbers, optionally separated by single dots, dashes, or underscores.</small></label>
        <PasswordFields password={password} setPassword={setPassword} confirmation={confirmation} setConfirmation={setConfirmation} label="Initial password" />
        {accessFields}
        <div className="a-modal-actions">
          <button type="button" onClick={() => { clearPasswords(); setMode('edit'); setError(''); }} disabled={saving}>Cancel</button>
          <button className="a-primary" type="submit" disabled={saving || loading || assetsLoading || Boolean(assetError) || directoryUnavailable}><UserPlus size={16} />{saving ? 'Creating…' : 'Create user'}</button>
        </div>
      </form>}
      {mode === 'edit' && loadState === 'ready' && isOrphan && <section className="a-form a-user-editor" aria-label="Orphaned access record">
        <div><ShieldCheck size={24} /><h3>{selectedUser.uid}</h3><p>ORPHANED RECORD</p></div>
        <p>This access record has no Firebase Authentication identity. Deleting it will not affect historical operational records.</p>
        {selectedUser.access_record_valid
          ? <p>Stored access: {authorizationSummary(selectedUser.authorization)}</p>
          : <p className="a-user-status is-error">The stored access record also fails validation.</p>}
        {!isSelf && <div className="a-actions">
          <button type="button" className="a-danger" onClick={() => { void deleteSelectedUser(); }}
            disabled={saving || loading}>Permanently delete access record</button>
        </div>}
      </section>}
      {mode === 'edit' && loadState === 'ready' && selectedUser && !isOrphan && <div className="a-user-detail">
        <form className="a-form a-user-editor" onSubmit={save}>
          <div><ShieldCheck size={24} /><h3>{selectedUser.email || selectedUser.uid}</h3><p>
            {selectedUser.status === 'NOT PROVISIONED'
              ? 'This Authentication account has no application access.'
              : selectedUser.status === 'CONFIGURATION ERROR'
                ? 'The existing access record is invalid and grants no access.'
                : 'Review or update this account’s access.'}
          </p></div>
          <p>{recordSummary(selectedUser)}</p>
          {accessFields}
          <button className="a-primary" type="submit" disabled={saving || loading || assetsLoading || Boolean(assetError) || directoryUnavailable || legacyAccess}>
            <Save size={16} />
            {saving ? 'Saving…' : selectedUser.status === 'NOT PROVISIONED'
              ? 'Provision access'
              : selectedUser.status === 'CONFIGURATION ERROR' ? 'Repair access' : 'Save access'}
          </button>
        </form>
        <section className="a-form a-user-editor a-user-account" aria-label="Account status and password">
          <div><KeyRound size={24} /><h3>Account</h3><p>
            {selectedUser.disabled
              ? 'Deactivated — sign-in and application access are denied. Access settings are kept.'
              : 'Active'}
          </p></div>
          {isSelf
            ? <p className="a-user-course-help">This is your account. Another Admin must manage its password, status, or deletion.</p>
            : <>
              <div className="a-actions">
                {selectedUser.disabled
                  ? <button type="button" onClick={() => { void setDisabled(false); }} disabled={saving || loading}>Reactivate account</button>
                  : <button type="button" className="a-danger" onClick={() => { void setDisabled(true); }} disabled={saving || loading}>Deactivate account</button>}
                <button type="button" className="a-danger" onClick={() => { void deleteSelectedUser(); }}
                  disabled={saving || loading || selectedIsLastActiveAdmin}>Permanently delete account</button>
              </div>
              {selectedIsLastActiveAdmin && <p className="a-user-course-help">This is the only active global Admin and cannot be deleted.</p>}
              <form className="a-form" onSubmit={resetPassword} aria-label="Reset password">
                <PasswordFields password={password} setPassword={setPassword} confirmation={confirmation} setConfirmation={setConfirmation} label="New password" />
                <button className="a-primary" type="submit" disabled={saving || loading}><KeyRound size={16} />{saving ? 'Saving…' : 'Reset password'}</button>
              </form>
            </>}
        </section>
      </div>}
    </div>
  </section>;
}
