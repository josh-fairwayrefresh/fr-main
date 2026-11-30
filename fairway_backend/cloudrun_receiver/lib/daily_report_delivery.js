'use strict';

const crypto = require('crypto');
const { prepareMail, sendPreparedMail, MailDeliveryError } = require('./daily_report_mail');

const LEASE_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 5;

async function transition(db, ref, predicate, fields) {
  return db.runTransaction(async transaction => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists || !predicate(snapshot.data())) return false;
    transaction.update(ref, fields);
    return true;
  });
}

function isDue(job, now) {
  const date = value => value?.toDate ? value.toDate() : value;
  if (job.state === 'pending') return !job.next_attempt_at || date(job.next_attempt_at) <= now;
  return job.state === 'preparing' && date(job.lease_until) <= now;
}

async function transitionToSending(db, ref, leaseId, authorizeSend, now) {
  return db.runTransaction(async transaction => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists || snapshot.data().state !== 'preparing' || snapshot.data().lease_id !== leaseId) {
      return 'lease_lost';
    }
    if (authorizeSend && !await authorizeSend(transaction, snapshot.data())) {
      transaction.update(ref, { state: 'failed', lease_id: null, lease_until: null,
        last_error: 'Daily report delivery configuration changed', next_attempt_at: null });
      return 'revoked';
    }
    transaction.update(ref, { state: 'sending', sending_started_at: now(), lease_until: null });
    return 'sending';
  });
}

async function processDelivery(db, ref, { render, getAccessToken, fetchImpl, now = () => new Date(),
  alert = message => console.error(message), authorizeSend }) {
  const leaseId = crypto.randomUUID();
  const started = now();
  const claimed = await db.runTransaction(async transaction => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists || !isDue(snapshot.data(), started)) return null;
    const job = snapshot.data();
    transaction.update(ref, { state: 'preparing', lease_id: leaseId,
      lease_until: new Date(started.getTime() + LEASE_MS),
      attempts: (job.attempts || 0) + 1 });
    return job;
  });
  if (!claimed) return { state: 'not_claimed' };
  const attempts = (claimed.attempts || 0) + 1;
  const owned = job => job.state === 'preparing' && job.lease_id === leaseId;
  let raw;
  let token;
  try {
    const attachments = await render(claimed);
    raw = prepareMail(claimed.recipient_email, attachments.inventoryPdf, attachments.performancePdf);
    token = await getAccessToken();
    if (typeof token !== 'string' || !token) throw new Error('Authorized Gmail access token is required');
  } catch (error) {
    const terminal = error.permanent === true || attempts >= MAX_ATTEMPTS;
    const saved = await transition(db, ref, owned, { state: terminal ? 'failed' : 'pending',
      lease_id: null, lease_until: null, last_error: 'Report preparation failed',
      next_attempt_at: terminal ? null : new Date(now().getTime() + Math.min(60, 2 ** attempts) * 60000) });
    if (saved && terminal) alert(`Daily report preparation failed after ${attempts} attempts: ${ref.path}`);
    return { state: saved ? (terminal ? 'failed' : 'pending') : 'lease_lost' };
  }
  const sending = await transitionToSending(db, ref, leaseId, authorizeSend, now);
  if (sending === 'revoked') return { state: 'failed' };
  if (sending !== 'sending') return { state: 'lease_lost' };
  try {
    const result = await sendPreparedMail({ raw, accessToken: token, fetchImpl });
    const saved = await transition(db, ref, job => job.state === 'sending' && job.lease_id === leaseId,
      { state: 'sent', sent_at: now(), message_id: result.messageId, lease_id: null, last_error: null });
    if (!saved) {
      alert(`Daily report acknowledgement could not be recorded: ${ref.path}`);
      return { state: 'uncertain' };
    }
    return { state: 'sent' };
  } catch (error) {
    const uncertain = !(error instanceof MailDeliveryError) || error.uncertain;
    const retryable = !uncertain && error.status === 429 && attempts < MAX_ATTEMPTS;
    const state = uncertain ? 'uncertain' : retryable ? 'pending' : 'failed';
    const saved = await transition(db, ref, job => job.state === 'sending' && job.lease_id === leaseId, {
      state, lease_id: null, last_error: uncertain ? 'Gmail delivery outcome uncertain' : 'Gmail rejected delivery',
      next_attempt_at: retryable ? new Date(now().getTime() + Math.min(60, 2 ** attempts) * 60000) : null,
    });
    if (state !== 'pending' || !saved) alert(`Daily report ${state}: ${ref.path}`);
    return { state: saved ? state : 'uncertain' };
  }
}

async function markAbandonedSendUncertain(db, ref, { now = new Date(), alert = message => console.error(message) } = {}) {
  const saved = await transition(db, ref, job => {
    const started = job.sending_started_at?.toDate ? job.sending_started_at.toDate() : job.sending_started_at;
    return job.state === 'sending' && started instanceof Date && started.getTime() + LEASE_MS <= now.getTime();
  }, { state: 'uncertain', lease_id: null, last_error: 'Gmail send was interrupted; outcome uncertain' });
  if (saved) alert(`Daily report interrupted during send: ${ref.path}`);
  return saved;
}

module.exports = { processDelivery, markAbandonedSendUncertain, LEASE_MS, MAX_ATTEMPTS };
