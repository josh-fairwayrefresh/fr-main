'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createDailyReportStore, deliveryAttachments } = require('../lib/daily_report_store');
const { createWorkspaceTokenProvider } = require('../lib/daily_report_google');

test('snapshot storage creates immutable private objects and distinguishes absence from permission errors', async () => {
  let saved;
  let missing = true;
  const object = {
    download: async () => {
      if (missing) throw Object.assign(new Error('Not found'), { code: 404 });
      return [Buffer.from(JSON.stringify(saved.value))];
    },
    save: async (value, options) => {
      if (!missing) throw Object.assign(new Error('Already exists'), { code: 412 });
      saved = { value: JSON.parse(value), options };
      missing = false;
    },
  };
  const store = createDailyReportStore('private-test-bucket', { bucket: () => ({
    file: name => { assert.equal(name, 'daily-reports/CUST-0001/cart/job.json'); return object; },
  }) });
  const job = { customer_id: 'CUST-0001', service_id: 'cart' };
  assert.equal(await store.load(job, 'job'), null);
  await store.save(job, 'job', { immutable: 'first' });
  await store.save(job, 'job', { immutable: 'second' });
  assert.equal((await store.load(job, 'job')).immutable, 'first');
  assert.equal(saved.options.preconditionOpts.ifGenerationMatch, 0);
  assert.equal(saved.options.metadata.cacheControl, 'private, no-store');
  object.download = async () => { throw Object.assign(new Error('Forbidden'), { code: 403 }); };
  await assert.rejects(store.load(job, 'job'), /Forbidden/);
  await assert.rejects(store.load({ ...job, customer_id: '../escape' }, 'job'), /identity/);
});

test('stored snapshot identity mismatch cannot render or send another Customer report', async () => {
  await assert.rejects(deliveryAttachments(null, { load: async () => ({
    customer_id: 'CUST-0002', service_id: 'cart', snapshot_seconds: 1, snapshot_nanos: 0, report: {},
  }) }, { customer_id: 'CUST-0001', service_id: 'cart', snapshot_seconds: 1, snapshot_nanos: 0 }, 'job'),
  /immutable identity/);
});

test('Workspace provider refreshes the authorized sender credential and explicitly rejects missing tokens', async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'fairway-oauth-test-'));
  t.after(() => { fs.unlinkSync(path.join(directory, 'oauth.json')); fs.rmdirSync(directory); });
  const filename = path.join(directory, 'oauth.json');
  fs.writeFileSync(filename, JSON.stringify({ sender: 'admin@fairwayrefresh.com',
    client_id: 'synthetic-client', client_secret: 'synthetic-secret', refresh_token: 'synthetic-refresh' }));
  let token = 'synthetic-access';
  class Client {
    constructor(id, secret) {
      assert.equal(id, 'synthetic-client');
      assert.equal(secret, 'synthetic-secret');
    }
    setCredentials(value) { assert.deepEqual(value, { refresh_token: 'synthetic-refresh' }); }
    async getAccessToken() { return { token }; }
  }
  const provider = createWorkspaceTokenProvider(filename, Client);
  assert.equal(await provider(), 'synthetic-access');
  token = null;
  await assert.rejects(provider(), /did not issue/);
  fs.writeFileSync(filename, JSON.stringify({ sender: 'wrong@example.org' }));
  assert.throws(() => createWorkspaceTokenProvider(filename, Client), /Invalid Google Workspace/);
  assert.throws(() => createWorkspaceTokenProvider(null, Client), /secret file/);
});
