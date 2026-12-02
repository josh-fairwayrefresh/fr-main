import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const userManagementSource = await readFile(
  new URL('../src/admin/AdminUserManagement.jsx', import.meta.url),
  'utf8'
);
const adminAppSource = await readFile(new URL('../src/admin/AdminApp.jsx', import.meta.url), 'utf8');

test('User Management loads the complete backend directory whenever the section opens', () => {
  assert.match(userManagementSource, /useEffect\(\(\) => \{ void loadUsers\(\); \}, \[user, apiBaseUrl\]\)/);
  assert.match(userManagementSource, /adminRequest\(user, apiBaseUrl, '\/api\/v1\/admin\/users'\)/);
  assert.match(userManagementSource, /!result\.complete \|\| result\.next_page_token/);
  assert.match(userManagementSource, /loadState === 'ready' && <>/);
  assert.doesNotMatch(userManagementSource, /Load more users/);
});

test('User Management presents each reconciliation state and access summary', () => {
  for (const status of [
    'PROVISIONED',
    'NOT PROVISIONED',
    'CONFIGURATION ERROR',
    'ORPHANED RECORD',
  ]) {
    assert.ok(userManagementSource.includes(status), `Missing presentation for ${status}`);
  }
  assert.match(userManagementSource, /authorizationSummary/);
  assert.match(userManagementSource, /All courses/);
  assert.match(userManagementSource, /Global Admin/);
});

test('User Management offers retry and does not present failed loads as an empty directory', () => {
  assert.match(userManagementSource, /loadState === 'error'/);
  assert.match(userManagementSource, /Retry loading users/);
  assert.match(userManagementSource, /loadState === 'ready' && users\.length === 0/);
  assert.match(userManagementSource, /Unable to retrieve the complete user directory/);
});

test('successful explicit access save refreshes the unified directory', () => {
  assert.match(userManagementSource, /method: 'PUT'/);
  assert.match(userManagementSource, /if \(await loadUsers\(\)\)/);
  assert.match(userManagementSource, /Authorization settings saved and directory refreshed/);
});

test('User Management groups validated global and Customer access without changing grants', () => {
  assert.match(userManagementSource, /item\.status !== 'ORPHANED RECORD' && item\.disabled !== true &&\s*item\.authorization\?\.admin === true/);
  assert.match(userManagementSource, /byCustomer\.has\(item\.customer_id\)/);
  assert.match(userManagementSource, /Global Administrators/);
  assert.match(userManagementSource, /Unassigned \/ Orphaned Records/);
  assert.match(userManagementSource, /customer\.customer_name/);
  assert.match(userManagementSource, /customer\.customer_id/);
  assert.match(userManagementSource, /<details[\s\S]*className="a-user-group"[\s\S]*open/);
});

test('permanent deletion requires account confirmation and preserves self and last-Admin protections', () => {
  assert.match(userManagementSource, /window\.confirm\(message\)/);
  assert.match(userManagementSource, /method: 'DELETE'/);
  assert.match(userManagementSource, /if \(!selectedUser \|\| isSelf\) return/);
  assert.match(userManagementSource, /selectedIsLastActiveAdmin/);
  assert.match(userManagementSource, /Permanently delete the orphaned access record/);
  assert.match(userManagementSource, /[Hh]istorical operational records and Customer data will be preserved/);
});

test('Device detail supports locating an inventory record and recovering its credential', () => {
  assert.match(adminAppSource, /device\.comments\]\.join\(' '\)/);
  assert.match(adminAppSource, /device\.state === 'in_inventory'.*Credential recovery/s);
  assert.match(adminAppSource, /\/credential-recovery/);
  assert.match(adminAppSource, /Replace \/ recover credential/);
  assert.match(adminAppSource, /<CredentialModal value=\{credential\}/);
  assert.doesNotMatch(adminAppSource, /Idempotency-Key|PROVISIONING_ATTEMPT_STORAGE_KEY|crypto\.randomUUID/);
});
