'use strict';

function localClock(instant, timezone) {
  if (!(instant instanceof Date) || !Number.isFinite(instant.getTime()) || !timezone) {
    throw new Error('A valid instant and service timezone are required');
  }
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(instant);
  const value = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return { day: `${value.year}-${value.month}-${value.day}`, hour: Number(value.hour), minute: Number(value.minute) };
}

function closeoutWindow(instant, timezone) {
  const clock = localClock(instant, timezone);
  return { day: clock.day, eligible: clock.hour < 22 };
}

function fallbackWindow(instant, timezone) {
  const clock = localClock(instant, timezone);
  return { day: clock.day, eligible: clock.hour >= 22 };
}

module.exports = { localClock, closeoutWindow, fallbackWindow };
