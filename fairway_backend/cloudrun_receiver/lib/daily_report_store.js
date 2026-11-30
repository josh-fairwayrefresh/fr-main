'use strict';

const { Storage } = require('@google-cloud/storage');
const { captureDailyReport, reportReadTime, renderDailySnapshot } = require('./daily_report_snapshot');

const MAX_SNAPSHOT_AGE_MS = 6 * 86400000;

function createDailyReportStore(bucketName, storage = new Storage()) {
  if (!bucketName || typeof bucketName !== 'string') throw new Error('Private daily report bucket is required');
  const bucket = storage.bucket(bucketName);
  const object = (job, jobId) => {
    if (![job.customer_id, job.service_id, jobId].every(part => typeof part === 'string' && /^[A-Za-z0-9_-]+$/.test(part))) {
      throw new Error('Invalid daily report storage identity');
    }
    return bucket.file(`daily-reports/${job.customer_id}/${job.service_id}/${jobId}.json`);
  };
  return {
    async load(job, jobId) {
      try {
        const [bytes] = await object(job, jobId).download();
        return JSON.parse(bytes.toString('utf8'));
      } catch (error) {
        if (Number(error.code) === 404) return null;
        throw error;
      }
    },
    async save(job, jobId, snapshot) {
      try {
        await object(job, jobId).save(JSON.stringify(snapshot), { resumable: false,
          preconditionOpts: { ifGenerationMatch: 0 },
          metadata: { contentType: 'application/json', cacheControl: 'private, no-store' } });
      } catch (error) {
        if (Number(error.code) !== 412) throw error;
      }
    },
  };
}

async function deliveryAttachments(db, store, job, jobId, { now = new Date(), capture = captureDailyReport } = {}) {
  let stored = await store.load(job, jobId);
  if (!stored) {
    const readTime = reportReadTime(job);
    const age = now.getTime() - readTime.toMillis();
    // Sub-minute Firestore history is only retained for one hour. Never round or substitute live state.
    if ((age > 55 * 60000 && (readTime.nanoseconds !== 0 || readTime.seconds % 60 !== 0)) ||
        age > MAX_SNAPSHOT_AGE_MS) {
      const error = new Error('Exact daily report snapshot is no longer safely readable');
      error.permanent = true;
      throw error;
    }
    stored = { customer_id: job.customer_id, service_id: job.service_id,
      snapshot_seconds: job.snapshot_seconds, snapshot_nanos: job.snapshot_nanos,
      report: await capture(db, job) };
    await store.save(job, jobId, stored);
    stored = await store.load(job, jobId);
  }
  if (!stored || stored.customer_id !== job.customer_id || stored.service_id !== job.service_id ||
      stored.snapshot_seconds !== job.snapshot_seconds || stored.snapshot_nanos !== job.snapshot_nanos) {
    throw new Error('Stored daily report snapshot does not match its immutable identity');
  }
  return renderDailySnapshot(stored.report);
}

module.exports = { createDailyReportStore, deliveryAttachments, MAX_SNAPSHOT_AGE_MS };
