'use strict';

const fs = require('fs');
const { OAuth2Client } = require('google-auth-library');
const { SENDER } = require('./daily_report_mail');

function createWorkspaceTokenProvider(filename, Client = OAuth2Client) {
  if (!filename) throw new Error('Google Workspace OAuth secret file is required');
  const config = JSON.parse(fs.readFileSync(filename, 'utf8'));
  if (config.sender !== SENDER || !['client_id', 'client_secret', 'refresh_token'].every(
    key => typeof config[key] === 'string' && config[key])) {
    throw new Error('Invalid Google Workspace sending configuration');
  }
  const client = new Client(config.client_id, config.client_secret);
  client.setCredentials({ refresh_token: config.refresh_token });
  return async () => {
    const result = await client.getAccessToken();
    if (!result.token) throw new Error('Google Workspace did not issue a sending token');
    return result.token;
  };
}

module.exports = { createWorkspaceTokenProvider };
