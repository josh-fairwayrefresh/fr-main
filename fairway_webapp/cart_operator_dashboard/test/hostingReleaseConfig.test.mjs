import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const readJson = async (path) =>
  JSON.parse(await readFile(new URL(path, root), 'utf8'));

test('production Hosting serves only the isolated production build output', async () => {
  const [production, sandbox, packageJson] = await Promise.all([
    readJson('firebase.json'),
    readJson('firebase.sandbox.json'),
    readJson('package.json'),
  ]);

  assert.equal(production.hosting.public, '.release/hosting-production');
  assert.equal(sandbox.hosting.public, 'dist');
  assert.match(packageJson.scripts['build:production'], /--outDir \.release\/hosting-production --emptyOutDir/);
  assert.match(packageJson.scripts['build:production'], /verify_driving_range_assets\.mjs \.release\/hosting-production$/);
});
