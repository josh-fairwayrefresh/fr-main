export function localEmulatorConfiguration(env, development) {
  if (env.VITE_FAIRWAY_LOCAL_EMULATORS !== 'true') return null;
  if (!development || env.VITE_FAIRWAY_ENV !== 'sandbox' ||
      env.VITE_FIREBASE_PROJECT_ID !== 'fairway-refresh-sandbox-cpo-local') {
    throw new Error('Local emulators require development mode and the isolated CPO project');
  }
  const expected = {
    VITE_API_BASE_URL: 'http://127.0.0.1:8085',
    VITE_ADMIN_API_BASE_URL: 'http://127.0.0.1:8086',
    VITE_FIREBASE_AUTH_DOMAIN: 'fairway-refresh-sandbox-cpo-local.firebaseapp.com',
    VITE_FIREBASE_STORAGE_BUCKET: 'fairway-refresh-sandbox-cpo-local.firebasestorage.app',
    VITE_FIREBASE_API_KEY: 'synthetic-local-api-key',
    VITE_FIREBASE_MESSAGING_SENDER_ID: '000000000000',
    VITE_FIREBASE_APP_ID: '1:000000000000:web:synthetic-cpo-local',
  };
  for (const [name, value] of Object.entries(expected)) {
    if (env[name] !== value) throw new Error(`Invalid isolated emulator configuration: ${name}`);
  }
  return Object.freeze({ authUrl: 'http://127.0.0.1:9099', firestoreHost: '127.0.0.1', firestorePort: 8799 });
}
