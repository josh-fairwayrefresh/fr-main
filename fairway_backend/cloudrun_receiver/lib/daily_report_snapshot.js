'use strict';

const { Timestamp } = require('@google-cloud/firestore');
const { firestoreSnapshot } = require('./firestore_snapshot');
const { inventoryReportSnapshot } = require('./inventory');
const { generateButtonReport } = require('./button_activity_report');
const { createReportSources } = require('./button_report_sources');
const { renderInventoryReport } = require('./inventory_report_pdf');
const { renderButtonReport } = require('./button_report_pdf');

function reportReadTime(job) {
  if (!Number.isSafeInteger(job.snapshot_seconds) || !Number.isSafeInteger(job.snapshot_nanos) ||
      job.snapshot_nanos < 0 || job.snapshot_nanos >= 1000000000) {
    throw new Error('Invalid daily report snapshot time');
  }
  return new Timestamp(job.snapshot_seconds, job.snapshot_nanos);
}

async function captureDailyReport(db, job) {
  const readTime = reportReadTime(job);
  const historical = firestoreSnapshot(db, readTime);
  const [inventory, performance] = await Promise.all([
    inventoryReportSnapshot(db, job.customer_id, job.service_id, readTime, job.local_date),
    generateButtonReport(historical, {
      customer_id: job.customer_id, service_id: job.service_id,
      start_date: job.local_date, end_date: job.local_date,
    }, { asOf: readTime.toDate(), source: createReportSources(historical, { readOnly: true }) }),
  ]);
  return { inventory, performance, snapshotAt: readTime.toDate().toISOString(),
    operator: job.operator_name || inventory.operator_names.join(', ') || null, trigger: job.trigger };
}

async function renderDailySnapshot(snapshot) {
  const [inventoryPdf, performancePdf] = await Promise.all([
    renderInventoryReport(snapshot),
    renderButtonReport(snapshot.performance, { showSnapshot: true }),
  ]);
  return { inventoryPdf, performancePdf };
}

module.exports = { reportReadTime, captureDailyReport, renderDailySnapshot };
