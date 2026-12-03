import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { chromium } from 'playwright-core';

function luminance([r, g, b]) {
  const channel = (value) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(foreground, background) {
  const [light, dark] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

const rgb = (value) => value.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number);
const INITIAL_PASSWORD = 'Initial-Secret-4821';
const RESET_PASSWORD = 'Replacement-Secret-9375';

test('Customer onboarding and menu controls remain scoped and responsive', { timeout: 120000 }, async () => {
  const screenshotDir = process.env.FAIRWAY_CUSTOMER_MENU_SCREENSHOT_DIR;
  if (screenshotDir) await mkdir(screenshotDir, { recursive: true });
  const server = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, mode: 'sandbox',
    appType: 'custom', server: { host: '127.0.0.1', port: 0 },
  });
  server.middlewares.use(async (request, response, next) => {
    if (!request.url.startsWith('/__onboarding')) return next();
    try {
      response.setHeader('Content-Type', 'text/html');
      response.end(await server.transformIndexHtml('/__onboarding',
        '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><div id="root"></div><script type="module" src="/test/customerOnboarding.fixture.jsx"></script>'));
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
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const calls = (predicate) => page.evaluate(`onboardingCalls.filter(${predicate})`);
    await page.goto(origin + '/__onboarding');
    await page.getByText('Sandbox environment', { exact: true }).waitFor();

    for (const width of [375, 768, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      const navigation = page.locator(width <= 700 ? '.a-mobile-nav' : '.a-sidebar nav');
      await navigation.getByRole('button', { name: 'Customers & Courses' }).click();
      const addCourse = page.getByRole('button', { name: 'Add course to Onboarding fixture Customer' });
      const addMenu = page.getByRole('button', { name: 'Add menu to Onboarding fixture Customer' });
      await addCourse.waitFor();
      await addMenu.waitFor();
      const menuRow = page.locator('.a-menu-row').filter({ hasText: 'onboarding_cart' });
      await menuRow.waitFor();
      assert.equal(await addCourse.innerText(), 'Add course');
      assert.equal(await addMenu.innerText(), 'Add menu');
      const colors = await addCourse.evaluate(element => {
        const style = getComputedStyle(element);
        return { color: style.color, background: style.backgroundColor };
      });
      assert.ok(contrast(rgb(colors.color), rgb(colors.background)) >= 4.5,
        `Add course label contrast at ${width}px: ${JSON.stringify(colors)}`);
      const box = await addCourse.boundingBox();
      assert.ok(box && box.x >= 0 && box.x + box.width <= width + 1 && box.height >= 38);
      const [courseBox, menuBox] = await Promise.all([addCourse.boundingBox(), addMenu.boundingBox()]);
      assert.ok(courseBox && menuBox);
      assert.ok(Math.abs(menuBox.x - courseBox.x) < 1, `Add menu aligns below Add course at ${width}px`);
      assert.ok(menuBox.y >= courseBox.y + courseBox.height, `Add menu is below Add course at ${width}px`);
      const styles = await Promise.all([addCourse, addMenu].map(button => button.evaluate(element => {
        const style = getComputedStyle(element);
        return {
          width: style.width, height: style.height, color: style.color,
          background: style.backgroundColor, border: style.borderColor,
          radius: style.borderRadius, fontSize: style.fontSize, fontWeight: style.fontWeight,
        };
      })));
      assert.deepEqual(styles[0], styles[1]);
      assert.equal(await addCourse.locator('svg').count(), 1);
      assert.equal(await addMenu.locator('svg').count(), 1);
      assert.equal(await page.getByRole('button', { name: 'Provision missing defaults' }).count(), 0);
      const actions = menuRow.locator('.a-menu-actions button');
      assert.equal(await actions.count(), 2);
      const actionBoxes = await Promise.all([0, 1].map(index => actions.nth(index).boundingBox()));
      assert.ok(actionBoxes[0] && actionBoxes[1]);
      assert.ok(Math.abs(actionBoxes[0].y - actionBoxes[1].y) < 1,
        `menu actions stay on one row at ${width}px`);
      assert.equal(await menuRow.evaluate(element => element.scrollWidth > element.clientWidth), false,
        `menu row has no horizontal overflow at ${width}px`);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false,
        `Customer layout has no horizontal overflow at ${width}px`);
    }

    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.getByRole('button', { name: 'Add menu to Onboarding fixture Customer' }).click();
    const menuForm = page.getByRole('form', { name: 'Add menu' });
    await menuForm.locator('label').filter({ hasText: /^Name/ }).locator('input').fill('admin_created_menu');
    await menuForm.locator('label').filter({ hasText: /^Existing Customer cart inventory asset ID/ })
      .locator('input').fill('ASSET-TEST');
    await menuForm.locator('label').filter({ hasText: /^Aliases, one per line/ }).locator('textarea')
      .fill('admin_created_alias');
    await menuForm.getByRole('button', { name: 'Save menu' }).click();
    const createdMenuRow = page.locator('.a-menu-row').filter({ hasText: 'admin_created_menu' });
    await createdMenuRow.waitFor();
    assert.equal((await calls("call => call.method === 'POST' && call.path.endsWith('/customers/CUST-TEST/menus')")).length, 1);
    assert.deepEqual((await calls("call => call.method === 'POST' && call.path.endsWith('/customers/CUST-TEST/menus')"))[0].body,
      { name: 'admin_created_menu', type: 'cart', asset_id: 'ASSET-TEST', aliases: ['admin_created_alias'] });
    const otherCustomer = page.locator('.a-customers > article').filter({ hasText: 'Other fixture Customer' });
    const otherCustomerMenus = otherCustomer.locator('.a-menu-row');
    assert.equal(await otherCustomerMenus.count(), 1, 'menu creation does not add an entry to another Customer');
    await otherCustomerMenus.getByText('other_cart', { exact: true }).waitFor();
    assert.equal(await otherCustomerMenus.filter({ hasText: 'admin_created_menu' }).count(), 0);
    await createdMenuRow.getByRole('button', { name: 'Edit' }).click();
    const editMenuForm = page.getByRole('form', { name: 'Edit menu' });
    await editMenuForm.getByRole('button', { name: 'Save menu' }).click();
    await editMenuForm.waitFor({ state: 'detached' });
    assert.equal((await calls(
      "call => call.method === 'PATCH' && call.path.endsWith('/customers/CUST-TEST/menus/MENU-CREATED-1')"
    )).length, 1);
    assert.deepEqual((await calls(
      "call => call.method === 'PATCH' && call.path.endsWith('/customers/CUST-TEST/menus/MENU-CREATED-1')"
    ))[0].body, { name: 'admin_created_menu', aliases: ['admin_created_alias'] });
    assert.equal(await createdMenuRow.getByRole('button', { name: 'Archive' }).count(), 0);
    assert.equal(await createdMenuRow.getByRole('button').count(), 2);
    assert.equal(await page.getByRole('button', { name: /Download QR PNG/ }).count(), 0);
    assert.equal(await page.getByRole('button', { name: /Download QR SVG/ }).count(), 0);
    assert.equal(await page.getByRole('button', { name: 'Provision missing defaults' }).count(), 0);
    if (screenshotDir) {
      await page.screenshot({ path: path.join(screenshotDir, 'customer-menu-qr-closed.png'), fullPage: true });
    }
    await createdMenuRow.getByRole('button', { name: 'View QR Code' }).click();
    const qrImage = createdMenuRow.getByRole('img', { name: 'QR code for admin_created_menu' });
    await qrImage.waitFor();
    await qrImage.evaluate(image => image.decode());
    const qrDownload = createdMenuRow.getByRole('link', { name: 'Download QR PNG' });
    assert.equal(await qrDownload.getAttribute('download'), 'MENU-CREATED-1-qr.png');
    assert.ok((await qrDownload.getAttribute('href')).startsWith('blob:'));
    assert.equal((await calls("call => call.path.endsWith('/menus/MENU-CREATED-1/qr') && call.search === '?format=png'")).length, 1);
    if (screenshotDir) {
      await page.screenshot({ path: path.join(screenshotDir, 'customer-menu-qr-open.png'), fullPage: true });
    }
    const [download] = await Promise.all([page.waitForEvent('download'), qrDownload.click()]);
    assert.equal(download.suggestedFilename(), 'MENU-CREATED-1-qr.png');
    await createdMenuRow.getByRole('button', { name: 'View QR Code' }).click();
    await qrImage.waitFor({ state: 'detached' });

    await page.getByRole('button', { name: 'Add course to Onboarding fixture Customer' }).click();
    const modal = page.getByRole('dialog');
    await modal.getByText('Onboarding fixture Customer', { exact: true }).waitFor();
    const cancel = modal.getByRole('button', { name: 'Cancel' });
    const cancelColors = await cancel.evaluate(element => [getComputedStyle(element).color, getComputedStyle(element).backgroundColor]);
    assert.ok(contrast(rgb(cancelColors[0]), rgb(cancelColors[1])) >= 4.5, 'modal Cancel is readable');
    const operation = modal.locator('label').filter({ hasText: /^Operation type/ }).locator('select');
    assert.deepEqual(await operation.locator('option').evaluateAll(options => options.map(option => [option.value, option.textContent])),
      [['cart', 'Cart service'], ['driving_range', 'Driving Range']]);
    assert.equal(await operation.inputValue(), 'cart');
    await operation.selectOption('driving_range');
    await modal.getByText(/start with service suspended/).waitFor();
    await modal.locator('label').filter({ hasText: /^Course name/ }).locator('input').fill('North Range');
    const timezone = modal.locator('label').filter({ hasText: /^Timezone/ }).locator('input');
    await timezone.fill('Pacific Time');
    await modal.getByRole('button', { name: 'Save' }).click();
    await modal.getByText('Timezone must be an IANA timezone name, for example America/Los_Angeles.').waitFor();
    assert.equal((await calls("call => call.method === 'POST' && call.path.endsWith('/courses')")).length, 0);
    await timezone.fill('America/Denver');
    await modal.getByRole('button', { name: 'Save' }).click();
    await page.getByText('North Range', { exact: true }).waitFor();
    assert.deepEqual((await calls("call => call.method === 'POST' && call.path.endsWith('/courses')"))[0].body, {
      course_name: 'North Range', timezone: 'America/Denver', course_location: '', comments: '', operation_kind: 'driving_range',
    });
    await page.locator('.a-course-row').filter({ hasText: 'North Range' })
      .getByText('Operation: Driving Range', { exact: true }).waitFor();

    await page.getByRole('button', { name: /North Range/ }).first().click();
    const editModal = page.getByRole('dialog');
    await editModal.getByText('Set when the Course was created; it cannot be changed.').waitFor();
    assert.equal(await editModal.locator('select').count(), 0, 'operation type is read-only when editing');
    await editModal.getByText('Driving Range', { exact: true }).waitFor();
    await editModal.getByRole('button', { name: 'Save' }).click();
    await editModal.waitFor({ state: 'detached' });
    const patch = (await calls("call => call.method === 'PATCH'"))[0];
    assert.equal(Object.hasOwn(patch.body, 'operation_kind'), false);

    await page.locator('.a-sidebar nav').getByRole('button', { name: 'User Management' }).click();
    await page.getByText('admin@fairwayrefresh.com', { exact: true }).first().waitFor();
    await page.getByText('This is your account. Another Admin must manage its password, status, or deletion.').waitFor();
    const userDirectory = page.getByRole('region', { name: 'User directory' });
    await userDirectory.getByRole('heading', { name: 'Global Administrators' }).waitFor();
    assert.equal(await userDirectory.locator('details').count(), 2, 'one collapsible section exists per Customer');
    const firstCustomerUsers = userDirectory.locator('details').filter({ hasText: 'CUST-TEST' });
    const otherCustomerUsers = userDirectory.locator('details').filter({ hasText: 'CUST-OTHER' });
    await firstCustomerUsers.locator('summary').getByText('Onboarding fixture Customer').waitFor();
    await firstCustomerUsers.locator('summary').getByText('CUST-TEST', { exact: true }).waitFor();
    await firstCustomerUsers.getByText('shop.manager@example.test', { exact: true }).waitFor();
    await firstCustomerUsers.getByText('former.manager@example.test', { exact: true }).waitFor();
    await firstCustomerUsers.getByText('PROVISIONED · Deactivated').waitFor();
    await otherCustomerUsers.getByText('orphan-record', { exact: true }).waitFor();
    await userDirectory.getByRole('heading', { name: 'Unassigned / Orphaned Records' }).waitFor();
    await userDirectory.getByRole('button', { name: 'unassigned-orphan' }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Permanently delete account' }).count(), 0,
      'the current administrator cannot delete their own account');
    await page.getByRole('button', { name: 'shop.manager@example.test' }).click();
    await page.getByRole('button', { name: 'Save access' }).waitFor();
    assert.equal(await page.getByRole('checkbox', { name: 'other_cart (Cart)' }).count(), 0,
      'Customer grouping does not weaken access isolation');
    if (screenshotDir) {
      await page.setViewportSize({ width: 1440, height: 1000 });
      await page.screenshot({ path: path.join(screenshotDir, 'user-management-desktop.png'), fullPage: true });
      await page.setViewportSize({ width: 375, height: 1000 });
      await page.screenshot({ path: path.join(screenshotDir, 'user-management-mobile.png'), fullPage: true });
    }
    for (const width of [375, 768, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false,
        `User Management has no horizontal overflow at ${width}px`);
      assert.equal(await userDirectory.evaluate(element => element.scrollWidth > element.clientWidth), false,
        `User directory has no horizontal overflow at ${width}px`);
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.getByRole('button', { name: 'New user' }).click();
    const form = page.getByRole('form', { name: 'Create user' });
    await form.getByText('@fairwayrefresh.com', { exact: true }).waitFor();
    await form.locator('label').filter({ hasText: /^Username/ }).locator('input').fill(' Pro.Shop ');
    await form.locator('label').filter({ hasText: /^Initial password/ }).locator('input').fill(INITIAL_PASSWORD);
    await form.locator('label').filter({ hasText: /^Confirm password/ }).locator('input').fill('Mismatched-Secret-000');
    const customer = form.locator('label').filter({ hasText: /^Customer/ }).locator('select');
    await customer.selectOption('CUST-TEST');
    const cartMenu = form.getByRole('checkbox', { name: 'onboarding_cart (Cart)' });
    const rangeService = form.getByRole('checkbox', { name: 'North Range' });
    await cartMenu.waitFor();
    await rangeService.waitFor();
    assert.equal(await form.getByRole('checkbox', { name: 'other_cart (Cart)' }).count(), 0,
      'another Customer menu is not available in this Customer scope');
    assert.equal(await form.getByRole('checkbox', { name: 'Other Range' }).count(), 0,
      'another Customer service is not available in this Customer scope');
    await customer.selectOption('CUST-OTHER');
    await form.getByRole('checkbox', { name: 'other_cart (Cart)' }).waitFor();
    await form.getByRole('checkbox', { name: 'Other Range' }).waitFor();
    assert.equal(await form.getByRole('checkbox', { name: 'onboarding_cart (Cart)' }).count(), 0,
      'the first Customer menu is not available in another Customer scope');
    assert.equal(await form.getByRole('checkbox', { name: 'North Range' }).count(), 0,
      'the first Customer service is not available in another Customer scope');
    await customer.selectOption('CUST-TEST');
    await cartMenu.waitFor();
    await rangeService.waitFor();
    await cartMenu.check();
    assert.equal(await rangeService.isChecked(), false,
      'menu access does not implicitly grant a request service');
    await form.getByRole('button', { name: 'Create user' }).click();
    await page.getByText('The password confirmation does not match.').waitFor();
    assert.equal((await calls("call => call.method === 'POST' && call.path === '/api/v1/admin/users'")).length, 0);
    await form.locator('label').filter({ hasText: /^Confirm password/ }).locator('input').fill(INITIAL_PASSWORD);
    await form.getByRole('button', { name: 'Create user' }).click();
    await page.getByText('Created pro.shop@fairwayrefresh.com. Share the initial password with the user through an approved channel.').waitFor();
    const createdAccess = (await calls("call => call.method === 'POST' && call.path === '/api/v1/admin/users'"))[0].body;
    assert.deepEqual(createdAccess, {
      username: 'pro.shop', password: INITIAL_PASSWORD, admin: false, customer_id: 'CUST-TEST',
      schema_version: 3, menu_ids: ['MENU-TEST-CART'], service_ids: [],
    });
    assert.equal(Object.hasOwn(createdAccess, 'course_ids'), false);
    assert.equal(await page.evaluate(password => document.body.innerHTML.includes(password), INITIAL_PASSWORD), false);
    await page.locator('.a-user-editor h3', { hasText: 'pro.shop@fairwayrefresh.com' }).waitFor();

    const createdRangeService = page.getByRole('checkbox', { name: 'North Range' });
    await createdRangeService.waitFor();
    assert.equal(await createdRangeService.isChecked(), false);
    await createdRangeService.check();
    await page.getByRole('button', { name: 'Save access' }).click();
    await page.getByText('Authorization settings saved and directory refreshed.').waitFor();
    const updatedAccess = (await calls(
      "call => call.method === 'PUT' && call.path === '/api/v1/admin/users/created-1/access'"
    ))[0].body;
    assert.deepEqual(updatedAccess, {
      admin: false, customer_id: 'CUST-TEST', schema_version: 3,
      menu_ids: ['MENU-TEST-CART'], service_ids: ['COURSE-101'],
    });
    assert.equal(Object.hasOwn(updatedAccess, 'course_ids'), false);

    const reset = page.getByRole('form', { name: 'Reset password' });
    await reset.locator('label').filter({ hasText: /^New password/ }).locator('input').fill(RESET_PASSWORD);
    await reset.locator('label').filter({ hasText: /^Confirm password/ }).locator('input').fill(RESET_PASSWORD);
    await reset.getByRole('button', { name: 'Reset password' }).click();
    await page.getByText('Password reset for pro.shop@fairwayrefresh.com. Existing sessions were signed out.').waitFor();
    assert.deepEqual((await calls("call => call.path === '/api/v1/admin/users/created-1/password'"))[0].body, { password: RESET_PASSWORD });

    page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: 'Deactivate account' }).click();
    await page.getByText('pro.shop@fairwayrefresh.com was deactivated and signed out.').waitFor();
    await userDirectory.getByRole('button', { name: 'pro.shop@fairwayrefresh.com' })
      .getByText('PROVISIONED · Deactivated').waitFor();
    await page.getByRole('button', { name: 'Reactivate account' }).click();
    await page.getByText('pro.shop@fairwayrefresh.com was reactivated.').waitFor();
    assert.deepEqual((await calls("call => call.path === '/api/v1/admin/users/created-1/status'")).map(call => call.body),
      [{ disabled: true }, { disabled: false }]);

    await page.getByRole('button', { name: 'New user' }).click();
    const duplicate = page.getByRole('form', { name: 'Create user' });
    await duplicate.locator('label').filter({ hasText: /^Username/ }).locator('input').fill('pro.shop');
    await duplicate.locator('label').filter({ hasText: /^Initial password/ }).locator('input').fill(INITIAL_PASSWORD);
    await duplicate.locator('label').filter({ hasText: /^Confirm password/ }).locator('input').fill(INITIAL_PASSWORD);
    await duplicate.locator('label').filter({ hasText: /Admin — global Admin/ }).locator('input').check();
    await duplicate.getByRole('button', { name: 'Create user' }).click();
    await page.getByText('An account with this username already exists.').waitFor();
    await page.getByRole('button', { name: 'Cancel' }).click();
    page.once('dialog', async dialog => {
      assert.match(dialog.message(), /pro\.shop@fairwayrefresh\.com/);
      assert.match(dialog.message(), /cannot be undone/);
      await dialog.accept();
    });
    await page.getByRole('button', { name: 'Permanently delete account' }).click();
    await page.getByText('pro.shop@fairwayrefresh.com was permanently deleted.').waitFor();
    assert.equal((await calls("call => call.method === 'DELETE' && call.path.endsWith('/created-1')")).length, 1);
    assert.equal(await page.getByText('pro.shop@fairwayrefresh.com', { exact: true }).count(), 0);

    await userDirectory.getByRole('button', { name: 'orphan-record' }).click();
    page.once('dialog', async dialog => {
      assert.match(dialog.message(), /orphan-record/);
      assert.match(dialog.message(), /access record/);
      await dialog.accept();
    });
    await page.getByRole('button', { name: 'Permanently delete access record' }).click();
    await page.getByText('orphan-record was permanently deleted.').waitFor();
    assert.equal((await calls("call => call.method === 'DELETE' && call.path.endsWith('/orphan-record')")).length, 1);

    for (const width of [375, 768]) {
      await page.setViewportSize({ width, height: 1000 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `no overflow at ${width}px`);
    }

    for (const width of [375, 768, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      const navigation = page.locator(width <= 700 ? '.a-mobile-nav' : '.a-sidebar nav');
      await navigation.getByRole('button', { name: 'Customers & Courses' }).click();
      const customerCard = page.locator('.a-customers > article').filter({ hasText: 'Onboarding fixture Customer' });
      const staffToggle = customerCard.getByRole('button', { name: 'Staff list · Onboarding fixture Customer' });
      if (await staffToggle.getAttribute('aria-expanded') !== 'true') await staffToggle.click();
      const staffEditor = customerCard.locator('form');
      await customerCard.getByRole('button', { name: 'Range Operator · Cart Operator' }).waitFor();
      const courseOption = staffEditor.locator('.a-staff-course-option').filter({ hasText: 'Driving Range' });
      const activeOption = staffEditor.locator('.a-staff-active');
      const [courseInput, courseName, activeInput, activeName] = await Promise.all([
        courseOption.locator('input').boundingBox(),
        courseOption.locator('span').boundingBox(),
        activeOption.locator('input').boundingBox(),
        activeOption.locator('span').boundingBox(),
      ]);
      assert.ok(courseInput && courseName && activeInput && activeName);
      for (const [label, input, text] of [
        ['Driving Range', courseInput, courseName], ['Active', activeInput, activeName],
      ]) {
        assert.ok(Math.abs(input.width - 16) < 1 && Math.abs(input.height - 16) < 1,
          `${label} checkbox is 16px at ${width}px`);
        assert.ok(text.x >= input.x + input.width + 7, `${label} text sits next to its checkbox at ${width}px`);
        assert.ok(Math.abs(input.y + input.height / 2 - (text.y + text.height / 2)) < 2,
          `${label} checkbox aligns with its text at ${width}px`);
      }
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false,
        `staff editor has no horizontal overflow at ${width}px`);
    }

    await page.setViewportSize({ width: 1440, height: 1000 });
    const staffCustomer = page.locator('.a-customers > article').filter({ hasText: 'Onboarding fixture Customer' });
    const drivingRange = staffCustomer.locator('.a-staff-course-option').filter({ hasText: 'Driving Range' }).locator('input');
    assert.equal(await drivingRange.isChecked(), false);
    await staffCustomer.getByRole('button', { name: 'Range Operator · Cart Operator' }).click();
    await drivingRange.check();
    await staffCustomer.getByRole('button', { name: 'Save staff' }).click();
    await staffCustomer.locator('li small').filter({ hasText: 'Existing Course, Driving Range' }).waitFor();
    const assignmentPath = '/api/v1/admin/customers/CUST-TEST/staff/STAFF-TEST';
    const addedAssignment = (await calls(`call => call.method === 'PATCH' && call.path === '${assignmentPath}'`))[0];
    assert.deepEqual(addedAssignment.body, {
      name: 'Range Operator', role: 'cart_operator', active: true,
      course_ids: ['COURSE-TEST', 'COURSE-RANGE-TEST'],
    });
    await staffCustomer.getByRole('button', { name: 'Range Operator · Cart Operator' }).click();
    const editableRange = staffCustomer.locator('.a-staff-course-option').filter({ hasText: 'Driving Range' }).locator('input');
    assert.equal(await editableRange.isChecked(), true);
    await editableRange.uncheck();
    await staffCustomer.getByRole('button', { name: 'Save staff' }).click();
    await staffCustomer.locator('li small').filter({ hasText: /^Existing Course$/ }).waitFor();
    const assignments = await calls(`call => call.method === 'PATCH' && call.path === '${assignmentPath}'`);
    assert.deepEqual(assignments.map(call => call.body.course_ids), [
      ['COURSE-TEST', 'COURSE-RANGE-TEST'],
      ['COURSE-TEST'],
    ]);
    assert.deepEqual(errors, []);
  } finally {
    await browser?.close();
    await server.close();
  }
});
