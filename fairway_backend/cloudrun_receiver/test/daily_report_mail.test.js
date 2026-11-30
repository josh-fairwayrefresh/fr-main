'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { prepareMail, sendPreparedMail, BODY } = require('../lib/daily_report_mail');

const pdf = Buffer.from('%PDF-1.4 example');

test('message contains exact subject, body, sender and two actual PDF attachments', () => {
  const raw = prepareMail('director@example.org', pdf, pdf);
  const message = Buffer.from(raw, 'base64url').toString();
  assert.match(message, /From: admin@fairwayrefresh\.com\r\n/);
  assert.match(message, /To: director@example\.org\r\n/);
  assert.match(message, /Subject: Fairway Refresh Daily Cart Reports\r\n/);
  assert.ok(message.includes(Buffer.from(BODY).toString('base64')));
  assert.equal((message.match(/Content-Type: application\/pdf/g) || []).length, 2);
  assert.ok(message.includes(pdf.toString('base64')));
  assert.throws(() => prepareMail('a@example.org\r\nBcc: other@example.org', pdf, pdf), /Invalid/);
  assert.throws(() => prepareMail('a@example.org', pdf, Buffer.from('not pdf')), /Both PDF/);
});

test('send returns Gmail message id only when acknowledged', async () => {
  let request;
  const result = await sendPreparedMail({ raw: 'payload', accessToken: 'secret', fetchImpl: async (url, options) => {
    request = { url, options };
    return { ok: true, json: async () => ({ id: 'message-id' }) };
  } });
  assert.deepEqual(result, { messageId: 'message-id' });
  assert.equal(request.url, 'https://gmail.googleapis.com/gmail/v1/users/admin%40fairwayrefresh.com/messages/send');
  assert.deepEqual(JSON.parse(request.options.body), { raw: 'payload' });
});

test('network, server and unreadable success responses remain uncertain', async () => {
  for (const fetchImpl of [
    async () => { throw new Error('connection lost'); },
    async () => ({ ok: false, status: 503 }),
    async () => ({ ok: true, json: async () => { throw new Error('bad response'); } }),
    async () => ({ ok: true, json: async () => ({}) }),
  ]) {
    await assert.rejects(sendPreparedMail({ raw: 'x', accessToken: 'x', fetchImpl }), error => error.uncertain === true);
  }
  await assert.rejects(sendPreparedMail({ raw: 'x', accessToken: 'x',
    fetchImpl: async () => ({ ok: false, status: 403 }) }), error => error.uncertain === false && error.status === 403);
});
