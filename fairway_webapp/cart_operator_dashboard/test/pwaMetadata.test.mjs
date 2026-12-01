import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const manifest = JSON.parse(await readFile(
  new URL('../public/manifest.webmanifest', import.meta.url),
  'utf8'
));
const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');

test('shared PWA metadata is Customer-neutral', () => {
  assert.equal(manifest.name, 'Fairway Refresh Cart Operator');
  assert.equal(manifest.short_name, 'Fairway');
  assert.match(manifest.description, /Fairway Refresh/);
  assert.doesNotMatch(
    `${manifest.name} ${manifest.short_name} ${manifest.description} ${html}`,
    /Monarch Bay/i
  );
});
