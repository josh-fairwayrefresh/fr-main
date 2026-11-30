'use strict';

const crypto = require('crypto');
const { validateDailyReports } = require('./fleet/customers');

const SENDER = 'admin@fairwayrefresh.com';
const SUBJECT = 'Fairway Refresh Daily Cart Reports';
const BODY = "See attached for today's cart reports:  1) Inventory; 2) On-course metrics.";

class MailDeliveryError extends Error {
  constructor(message, { uncertain = false, status = null } = {}) {
    super(message);
    this.name = 'MailDeliveryError';
    this.uncertain = uncertain;
    this.status = status;
  }
}

function prepareMail(recipient, inventoryPdf, performancePdf) {
  validateDailyReports({ enabled: true, recipient_email: recipient });
  for (const pdf of [inventoryPdf, performancePdf]) {
    if (!Buffer.isBuffer(pdf) || pdf.length < 5 || pdf.subarray(0, 5).toString('ascii') !== '%PDF-') {
      throw new MailDeliveryError('Both PDF attachments are required');
    }
  }
  const boundary = `fairway-${crypto.randomBytes(24).toString('hex')}`;
  const attachment = (filename, pdf) => [
    `--${boundary}`, 'Content-Type: application/pdf',
    `Content-Disposition: attachment; filename="${filename}"`,
    'Content-Transfer-Encoding: base64', '', pdf.toString('base64').match(/.{1,76}/g).join('\r\n'),
  ];
  const message = [
    `From: ${SENDER}`, `To: ${recipient}`, `Subject: ${SUBJECT}`, 'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${boundary}"`, '',
    `--${boundary}`, 'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64', '', Buffer.from(BODY, 'utf8').toString('base64'),
    ...attachment('inventory.pdf', inventoryPdf),
    ...attachment('on-course-metrics.pdf', performancePdf), `--${boundary}--`, '',
  ].join('\r\n');
  return Buffer.from(message, 'utf8').toString('base64url');
}

async function sendPreparedMail({ raw, accessToken, fetchImpl = fetch }) {
  if (typeof raw !== 'string' || !raw || typeof accessToken !== 'string' || !accessToken) {
    throw new MailDeliveryError('Prepared mail and an authorized access token are required');
  }
  let response;
  try {
    response = await fetchImpl(`https://gmail.googleapis.com/gmail/v1/users/${encodeURIComponent(SENDER)}/messages/send`, {
      method: 'POST',
      headers: { authorization: `Bearer ${accessToken}`, 'content-type': 'application/json' },
      body: JSON.stringify({ raw }),
      signal: AbortSignal.timeout(60000),
    });
  } catch (error) {
    throw new MailDeliveryError('Gmail send outcome is uncertain; administrator review is required', { uncertain: true });
  }
  if (!response.ok) {
    throw new MailDeliveryError(`Gmail rejected or could not confirm the send (HTTP ${response.status})`, {
      uncertain: response.status >= 500 || response.status === 408,
      status: response.status,
    });
  }
  let result;
  try {
    result = await response.json();
  } catch (error) {
    throw new MailDeliveryError('Gmail accepted the request but its response could not be verified', { uncertain: true });
  }
  if (typeof result?.id !== 'string' || !result.id) {
    throw new MailDeliveryError('Gmail response did not confirm a message identifier', { uncertain: true });
  }
  return { messageId: result.id };
}

module.exports = { prepareMail, sendPreparedMail, MailDeliveryError, SENDER, SUBJECT, BODY };
