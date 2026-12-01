import assert from 'node:assert/strict';
import test from 'node:test';
import { localEmulatorConfiguration } from '../src/lib/localEmulators.mjs';

const config = {
  VITE_FAIRWAY_LOCAL_EMULATORS: 'true', VITE_FAIRWAY_ENV: 'sandbox',
  VITE_FIREBASE_PROJECT_ID: 'fairway-refresh-sandbox-cpo-local',
  VITE_API_BASE_URL: 'http://127.0.0.1:8085', VITE_ADMIN_API_BASE_URL: 'http://127.0.0.1:8086',
  VITE_FIREBASE_AUTH_DOMAIN: 'fairway-refresh-sandbox-cpo-local.firebaseapp.com',
  VITE_FIREBASE_STORAGE_BUCKET: 'fairway-refresh-sandbox-cpo-local.firebasestorage.app',
  VITE_FIREBASE_API_KEY: 'synthetic-local-api-key', VITE_FIREBASE_MESSAGING_SENDER_ID: '000000000000',
  VITE_FIREBASE_APP_ID: '1:000000000000:web:synthetic-cpo-local',
};

test('emulators are opt-in, development-only and limited to synthetic loopback configuration', () => {
  assert.equal(localEmulatorConfiguration({}, false), null);
  assert.equal(localEmulatorConfiguration(config, true).firestorePort, 8799);
  assert.throws(() => localEmulatorConfiguration(config, false), /development/);
  for (const [name, value] of [
    ['VITE_FAIRWAY_ENV', 'production'], ['VITE_FIREBASE_PROJECT_ID', 'savvy-kit-496703-r5'],
    ['VITE_API_BASE_URL', 'https://fairway-button-receiver-sandbox.run.app'],
    ['VITE_ADMIN_API_BASE_URL', 'http://192.168.1.2:8086'],
    ['VITE_FIREBASE_API_KEY', 'real-cloud-key'],
  ]) assert.throws(() => localEmulatorConfiguration({ ...config, [name]: value }, true));
});
