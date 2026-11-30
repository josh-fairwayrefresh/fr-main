'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { closeoutWindow, fallbackWindow } = require('../lib/daily_report_schedule');

test('closeout cutoff and fallback use service-local time rather than UTC', () => {
  const zone = 'America/Los_Angeles';
  assert.deepEqual(closeoutWindow(new Date('2026-11-30T05:59:59Z'), zone),
    { day: '2026-11-29', eligible: true });
  assert.deepEqual(closeoutWindow(new Date('2026-11-30T06:00:00Z'), zone),
    { day: '2026-11-29', eligible: false });
  assert.deepEqual(fallbackWindow(new Date('2026-11-30T06:00:00Z'), zone),
    { day: '2026-11-29', eligible: true });
  assert.deepEqual(fallbackWindow(new Date('2026-11-30T08:01:00Z'), zone),
    { day: '2026-11-30', eligible: false });
});

test('10 PM follows daylight saving changes and rejects invalid input', () => {
  assert.equal(closeoutWindow(new Date('2026-07-01T04:59:59Z'), 'America/Los_Angeles').eligible, true);
  assert.equal(fallbackWindow(new Date('2026-07-01T05:00:00Z'), 'America/Los_Angeles').eligible, true);
  assert.throws(() => closeoutWindow(new Date('invalid'), 'UTC'), /valid instant/);
  assert.throws(() => closeoutWindow(new Date(), 'not/a-zone'), RangeError);
});
