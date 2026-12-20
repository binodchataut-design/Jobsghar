import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CALL_FROM_MIN,
  DEFAULT_CALL_TO_MIN,
  formatCallWindowSummary,
  formatClosedCallMessage,
  formatNepalMinutesLabel,
  getNepalMinuteOfDay,
  isCallWindowOpenNow,
  isValidCallWindow,
  minutesToTimeString,
  resolveCallWindow,
  timeStringToMinutes,
} from '../callHours';

// Helper to build a UTC timestamp corresponding to a Nepal time (UTC+05:45)
function nptUtcMs(hour: number, minute: number): number {
  const utcBase = Date.UTC(2026, 11, 20, hour, minute, 0);
  return utcBase - (5 * 60 + 45) * 60 * 1000;
}

test('minutes to/from time strings', () => {
  assert.equal(minutesToTimeString(480), '08:00');
  assert.equal(minutesToTimeString(1200), '20:00');
  assert.equal(minutesToTimeString(555), '09:15');
  assert.equal(timeStringToMinutes('08:00'), 480);
  assert.equal(timeStringToMinutes('20:00'), 1200);
  assert.equal(timeStringToMinutes('08:10'), null); // not 15-min multiple
  assert.equal(timeStringToMinutes('24:00'), null); // out of bounds
});

test('window validation: from < to, 15-minute steps, bounds', () => {
  assert.equal(isValidCallWindow(480, 1200), true);
  assert.equal(isValidCallWindow(0, 1425), true);
  assert.equal(isValidCallWindow(500, 1200), false); // 500 not multiple of 15
  assert.equal(isValidCallWindow(1200, 1200), false); // from == to
  assert.equal(isValidCallWindow(1200, 480), false); // overnight / from > to
  assert.equal(isValidCallWindow(-15, 480), false);
  assert.equal(isValidCallWindow(480, 1440), false); // > 1439
});

test('default window when fields are absent', () => {
  const win = resolveCallWindow(undefined);
  assert.equal(win.fromMin, DEFAULT_CALL_FROM_MIN);
  assert.equal(win.toMin, DEFAULT_CALL_TO_MIN);
  assert.equal(resolveCallWindow({ callFromMin: 500, callToMin: 1200 }).fromMin, 480);
});

test('isCallWindowOpenNow at exact Nepal time boundaries using fixed UTC timestamps', () => {
  assert.equal(getNepalMinuteOfDay(nptUtcMs(7, 59)), 479);
  assert.equal(isCallWindowOpenNow(undefined, nptUtcMs(7, 59)), false);
  assert.equal(isCallWindowOpenNow(undefined, nptUtcMs(8, 0)), true);
  assert.equal(isCallWindowOpenNow(undefined, nptUtcMs(19, 59)), true);
  assert.equal(isCallWindowOpenNow(undefined, nptUtcMs(20, 0)), false);

  const custom = { callFromMin: 540, callToMin: 1080 }; // 09:00 to 18:00
  assert.equal(isCallWindowOpenNow(custom, nptUtcMs(8, 30)), false);
  assert.equal(isCallWindowOpenNow(custom, nptUtcMs(9, 0)), true);
  assert.equal(isCallWindowOpenNow(custom, nptUtcMs(18, 0)), false);
});

test('next-opening-time and summary labels in Nepali and English', () => {
  assert.equal(formatNepalMinutesLabel(480, 'ne'), 'बिहान ८');
  assert.equal(formatNepalMinutesLabel(1200, 'ne'), 'बेलुका ८');
  assert.equal(formatCallWindowSummary(undefined, 'ne'), 'फोन गर्ने समय: बिहान ८ – बेलुका ८');
  assert.equal(
    formatClosedCallMessage(undefined, 'ne'),
    'अहिले फोन गर्ने समय होइन। बिहान ८ बजेपछि फोन गर्नुहोस् वा WhatsApp गर्नुहोस्।'
  );
  assert.equal(
    formatClosedCallMessage({ callFromMin: 540, callToMin: 1080 }, 'en'),
    'Outside call hours. Please call after 9:00 AM or message on WhatsApp.'
  );
});
