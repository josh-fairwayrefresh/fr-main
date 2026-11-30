'use strict';

const functions = require('@google-cloud/functions-framework');
const { Firestore } = require('@google-cloud/firestore');
const { OAuth2Client } = require('google-auth-library');
const { resolveRuntimeEnvironment } = require('./lib/environment');
const { createDailyReportStore } = require('./lib/daily_report_store');
const { createWorkspaceTokenProvider } = require('./lib/daily_report_google');
const { runDailyReportTick } = require('./lib/daily_report_worker');
const { runControlledReportValidation, ControlledReportValidationError, MODE } =
  require('./lib/daily_report_validation');

function createDailyReportsHandler({ env = process.env, db, store, getAccessToken, verify,
  tick = runDailyReportTick, controlledValidation = runControlledReportValidation } = {}) {
  return async (req, res) => {
    if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });
    const controlledTest = req.body?.mode === MODE;
    if (controlledTest && env.FAIRWAY_DAILY_REPORT_DELIVERY_ENABLED !== 'false') {
      return res.status(409).json({ error: 'controlled_validation_requires_delivery_disabled' });
    }
    if (controlledTest && env.FAIRWAY_DAILY_REPORT_CONTROLLED_TEST_ENABLED !== 'true') {
      return res.status(503).json({ error: 'controlled_validation_disabled' });
    }
    if (!controlledTest && env.FAIRWAY_DAILY_REPORT_DELIVERY_ENABLED !== 'true') {
      return res.status(503).json({ error: 'daily_reports_disabled' });
    }
    try {
      const runtime = resolveRuntimeEnvironment(env);
      if (env.FAIRWAY_OPERATIONAL_STORAGE !== 'customer' ||
          !env.FAIRWAY_DAILY_REPORT_AUDIENCE || !env.FAIRWAY_DAILY_REPORT_SCHEDULER_EMAIL) {
        throw new Error('Daily report worker identity configuration is required');
      }
      const bearer = req.get('authorization') || '';
      if (!bearer.startsWith('Bearer ')) return res.status(401).json({ error: 'unauthorized' });
      let identity;
      try {
        identity = verify ? await verify(bearer.slice(7), env.FAIRWAY_DAILY_REPORT_AUDIENCE) :
          (await new OAuth2Client().verifyIdToken({ idToken: bearer.slice(7),
            audience: env.FAIRWAY_DAILY_REPORT_AUDIENCE })).getPayload();
      } catch (error) {
        return res.status(401).json({ error: 'unauthorized' });
      }
      if (identity?.email !== env.FAIRWAY_DAILY_REPORT_SCHEDULER_EMAIL || identity.email_verified !== true) {
        return res.status(403).json({ error: 'forbidden' });
      }
      if (controlledTest) {
        const result = await controlledValidation(db || new Firestore({ projectId: runtime.projectId }), req.body, {
          customerId: env.FAIRWAY_DAILY_REPORT_CONTROLLED_TEST_CUSTOMER_ID,
          serviceId: env.FAIRWAY_DAILY_REPORT_CONTROLLED_TEST_SERVICE_ID,
          localDate: env.FAIRWAY_DAILY_REPORT_CONTROLLED_TEST_LOCAL_DATE,
          store: store || createDailyReportStore(env.FAIRWAY_DAILY_REPORT_BUCKET),
          getAccessToken: getAccessToken || createWorkspaceTokenProvider(env.FAIRWAY_GMAIL_OAUTH_FILE),
        });
        if (result.state !== 'sent') {
          return res.status(503).json({ error: 'controlled_validation_not_sent', state: result.state });
        }
        return res.status(200).json(result);
      }
      if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body) || Object.keys(req.body).length) {
        return res.status(400).json({ error: 'empty_body_required' });
      }
      const result = await tick(db || new Firestore({ projectId: runtime.projectId }), {
        store: store || createDailyReportStore(env.FAIRWAY_DAILY_REPORT_BUCKET),
        getAccessToken: getAccessToken || createWorkspaceTokenProvider(env.FAIRWAY_GMAIL_OAUTH_FILE),
      });
      return res.status(200).json(result);
    } catch (error) {
      if (error instanceof ControlledReportValidationError) {
        return res.status(error.status).json({ error: error.code });
      }
      console.error(JSON.stringify({ severity: 'ERROR', event: 'daily_cart_report_failure',
        message: 'Daily report worker invocation failed' }));
      return res.status(503).json({ error: 'daily_report_worker_failed' });
    }
  };
}

functions.http('fairwayDailyReports', createDailyReportsHandler());
module.exports = { createDailyReportsHandler };
