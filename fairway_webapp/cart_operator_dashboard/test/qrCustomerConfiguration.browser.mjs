import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { chromium } from 'playwright-core';

test('Admin manages Customer logo and configures property-specific Driving Range signs', { timeout: 120000 }, async () => {
  const server = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    configFile: false,
    appType: 'custom',
    server: { host: '127.0.0.1', port: 0 },
  });
  server.middlewares.use(async (request, response, next) => {
    if (!request.url.startsWith('/__configuration')) return next();
    try {
      response.setHeader('Content-Type', 'text/html');
      response.end(await server.transformIndexHtml('/__configuration',
        '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><div id="root"></div><script type="module" src="/test/qrCustomerConfiguration.fixture.jsx"></script>'));
    } catch (error) {
      next(error);
    }
  });

  let browser;
  try {
    await server.listen();
    const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
    const logoBytes = await readFile(new URL(
      '../../../fairway_backend/cloudrun_receiver/assets/fairway-refresh-report-logo.png',
      import.meta.url,
    ));
    browser = await chromium.launch({
      executablePath: process.env.BROWSER_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      headless: true,
    });
    const page = await browser.newPage({ acceptDownloads: true });
    await page.route('**/*', (route) =>
      new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await page.route('**/api/v1/public/customers/CUST-TEST/logo/**', (route) =>
      route.fulfill({ status: 200, contentType: 'image/png', body: logoBytes }));
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(`${origin}/__configuration`);
    await page.locator('.a-sidebar nav').getByRole('button', { name: 'Customers & Courses' }).click();

    await page.getByRole('button', { name: 'Edit Placeholder Hills' }).click();
    const customerDialog = page.getByRole('dialog', { name: 'Edit customer' });
    await customerDialog.locator('input[type="file"]').setInputFiles({
      name: 'customer-logo.png',
      mimeType: 'image/png',
      buffer: logoBytes,
    });
    await customerDialog.getByRole('status').filter({ hasText: 'Customer logo saved.' }).waitFor();
    const uploadCall = await page.evaluate(() => configurationCalls.find((call) =>
      call.method === 'POST' && call.path.endsWith('/branding/logo')));
    assert.equal(uploadCall.body.png_base64, logoBytes.toString('base64'));
    assert.equal(await customerDialog.getByRole('img', { name: 'Placeholder Hills logo' }).count(), 1);
    await customerDialog.getByRole('button', { name: 'Clear active logo' }).click();
    await customerDialog.getByRole('status').filter({ hasText: 'Customer logo cleared.' }).waitFor();
    assert.ok(await page.evaluate(() => configurationCalls.some((call) =>
      call.method === 'DELETE' && call.path.endsWith('/branding/logo'))));
    await customerDialog.getByRole('button', { name: 'Close' }).click();
    await customerDialog.waitFor({ state: 'detached' });

    await page.getByRole('button', { name: 'Configure QR bays and signs for North Range' }).click();
    const qrDialog = page.getByRole('dialog', { name: 'North Range' });
    const bayCountInput = qrDialog.getByLabel('Number of bays');
    assert.equal(await bayCountInput.getAttribute('min'), '1');
    assert.equal(await bayCountInput.getAttribute('max'), '250');
    await qrDialog.getByText(/Enter a whole number from 1 to 250 bays/).waitFor();
    await bayCountInput.fill('4');
    await qrDialog.getByRole('button', { name: 'Register bays' }).click();
    await qrDialog.getByRole('status').filter({ hasText: '4 bays registered' }).waitFor();
    const provisionCall = await page.evaluate(() => configurationCalls.find((call) =>
      call.method === 'POST' && call.path.endsWith('/qr-bays')));
    assert.deepEqual(provisionCall.body, { bay_count: 4 });

    const download = page.waitForEvent('download');
    await qrDialog.getByRole('button', { name: 'Download printable QR signs' }).click();
    const file = await download;
    assert.equal(file.suggestedFilename(), 'driving-range-COURSE-RANGE-signs.pdf');
    assert.ok(await page.evaluate(() => configurationCalls.some((call) =>
      call.method === 'GET' && call.path.endsWith('/qr-bays/signs.pdf'))));
    assert.deepEqual(errors, []);
  } finally {
    if (browser) await browser.close();
    await server.close();
  }
});
