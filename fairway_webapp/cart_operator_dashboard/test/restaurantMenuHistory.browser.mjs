import assert from 'node:assert/strict';
import path from 'node:path';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { chromium } from 'playwright-core';

test('Restaurant Menu close returns to prior navigation while standalone menus remain intact', { timeout: 120000 }, async () => {
  const profile = await mkdtemp(path.join(tmpdir(), 'fairway-restaurant-menu-history-'));
  const server = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    configFile: false,
    appType: 'custom',
    cacheDir: path.join(profile, 'vite-cache'),
    optimizeDeps: { include: ['react', 'react-dom', 'react-dom/client'] },
    server: { host: '127.0.0.1', port: 0 },
  });
  server.middlewares.use(async (request, response, next) => {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    if (pathname !== '/__menu-history' && !pathname.startsWith('/cartmenus/')) return next();
    try {
      response.setHeader('Content-Type', 'text/html');
      response.end(await server.transformIndexHtml(request.url,
        '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><div id="root"></div><script type="module" src="/test/customerMenus.fixture.jsx"></script>'));
    } catch (error) { next(error); }
  });

  let browser;
  try {
    await server.listen();
    const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
    browser = await chromium.launch({
      executablePath: process.env.BROWSER_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      headless: true,
    });
    const page = await browser.newPage();
    await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));

    await page.goto(`${origin}/__menu-history?customer_id=TEST-CUSTOMER&menu_id=TEST-RESTAURANT`);
    await page.getByRole('heading', { name: 'RESTAURANT MENU MANAGEMENT DASHBOARD' }).waitFor();
    const publicLink = page.getByRole('link', { name: 'View public menu' });
    assert.equal(await publicLink.getAttribute('target'), null, 'the dashboard keeps a history entry for the close action');
    await Promise.all([
      page.waitForURL(url => url.pathname === '/cartmenus/fictional-restaurant'),
      publicLink.click(),
    ]);
    await page.getByRole('heading', { name: 'THE FICTIONAL' }).waitFor();
    const close = page.getByRole('button', { name: 'Close Restaurant Menu and return to previous page' });
    await close.waitFor();
    const closeBounds = await close.boundingBox();
    const viewport = page.viewportSize();
    assert.ok(closeBounds && viewport);
    assert.deepEqual(closeBounds, {
      x: viewport.width - 68,
      y: 12,
      width: 56,
      height: 56,
    });
    assert.equal(await page.locator('.public-menu-app iframe').count(), 0, 'Restaurant Menu remains a standalone page');
    await Promise.all([
      page.waitForURL(url => url.pathname === '/__menu-history'),
      close.click(),
    ]);
    await page.getByRole('heading', { name: 'RESTAURANT MENU MANAGEMENT DASHBOARD' }).waitFor();

    await page.goto(`${origin}/cartmenus/fictional-cart`);
    await page.getByRole('link', { name: 'Restaurant Menu' }).waitFor();
    await Promise.all([
      page.waitForURL(url => url.pathname === '/cartmenus/fictional-restaurant'),
      page.getByRole('link', { name: 'Restaurant Menu' }).click(),
    ]);
    await page.getByRole('heading', { name: 'THE FICTIONAL' }).waitFor();
    await Promise.all([
      page.waitForURL(url => url.pathname === '/cartmenus/fictional-cart'),
      page.getByRole('button', { name: 'Close Restaurant Menu and return to previous page' }).click(),
    ]);
    await page.getByText('PAY AT THE CART ONLY').waitFor();

    const standalone = await browser.newPage();
    await standalone.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await standalone.goto('about:blank');
    await standalone.evaluate(url => window.location.replace(url), `${origin}/cartmenus/fictional-restaurant`);
    await standalone.getByRole('heading', { name: 'THE FICTIONAL' }).waitFor();
    assert.equal(await standalone.evaluate(() => window.history.length), 1);
    assert.equal(await standalone.getByRole('button', { name: 'Close Restaurant Menu and return to previous page' }).count(), 0,
      'a direct standalone entry does not show a close control without a previous page');
    assert.equal(await standalone.locator('.public-menu-app iframe').count(), 0);
    assert.deepEqual(pageErrors, []);
  } finally {
    if (browser) await browser.close();
    await server.close();
    await rm(profile, { recursive: true, force: true });
  }
});
