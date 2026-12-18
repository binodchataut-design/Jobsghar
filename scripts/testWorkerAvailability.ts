import assert from 'node:assert/strict';
import {
  didWorkerReviewFieldsChange,
  isWorkerAvailableToday,
  normalizeNepalMobileForWorker,
} from '../src/lib/workerAvailability';
import {
  KAAM_WORK_TYPE_KEYS,
  getKaamWorkTypeLabel,
  normalizeKaamWorkTypeKey,
  normalizeKaamWorkTypeList,
} from '../src/lib/kaamWorkTypes';
import type { WorkerProfile } from '../src/types/portal';

function makeWorker(overrides: Partial<WorkerProfile> = {}): WorkerProfile {
  return {
    id: 'uid-123',
    firstName: 'Ramesh',
    workTypes: ['cook'],
    district: 'Kathmandu',
    area: 'Koteshwor',
    experience: 'oneYear',
    payType: 'monthly',
    payAmount: 22000,
    payNegotiable: false,
    note: '3 years hotel kitchen experience',
    whatsappViber: true,
    status: 'active',
    availableToday: true,
    availableDate: '2026-12-12',
    paused: false,
    ...overrides,
  };
}

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`  PASS  ${name}`);
}

console.log('Running workerAvailability tests...');

test('KAAM_WORK_TYPE_KEYS contains the 12 hospitality and shop staff keys', () => {
  assert.deepEqual(KAAM_WORK_TYPE_KEYS, [
    'cook',
    'kitchenHelper',
    'waiter',
    'housekeeping',
    'shopHelper',
    'martHelper',
    'cashier',
    'dishwasher',
    'barista',
    'receptionist',
    'bakeryStaff',
    'other',
  ]);
});

test('removed historical work types safely normalize to other without crashing', () => {
  assert.equal(normalizeKaamWorkTypeKey('driver'), 'other');
  assert.equal(normalizeKaamWorkTypeKey('electrician'), 'other');
  assert.equal(normalizeKaamWorkTypeKey('cook'), 'cook');
  assert.deepEqual(normalizeKaamWorkTypeList(['driver', 'helper', 'cook']), ['other', 'cook']);
  assert.equal(getKaamWorkTypeLabel('driver', 'en'), 'Other');
  assert.equal(getKaamWorkTypeLabel('driver', 'ne'), 'अन्य');
});

test('isWorkerAvailableToday returns true only when active, unpaused, availableToday, and matching Nepal date', () => {
  assert.equal(isWorkerAvailableToday(makeWorker(), '2026-12-12'), true);
  assert.equal(isWorkerAvailableToday(makeWorker({ availableDate: '2026-12-11' }), '2026-12-12'), false);
  assert.equal(isWorkerAvailableToday(makeWorker({ availableToday: false }), '2026-12-12'), false);
  assert.equal(isWorkerAvailableToday(makeWorker({ paused: true }), '2026-12-12'), false);
  assert.equal(isWorkerAvailableToday(makeWorker({ status: 'pending' }), '2026-12-12'), false);
  assert.equal(isWorkerAvailableToday(makeWorker({ status: 'hidden' }), '2026-12-12'), false);
});

test('normalizeNepalMobileForWorker validates 97/98 Nepal numbers in English and Nepali digits', () => {
  assert.deepEqual(normalizeNepalMobileForWorker('9841234567'), {
    valid: true,
    formatted: '9841234567',
  });
  assert.deepEqual(normalizeNepalMobileForWorker('+977 974-123-4567'), {
    valid: true,
    formatted: '+977 9741234567',
  });
  assert.deepEqual(normalizeNepalMobileForWorker('९८४१२३४५६७'), {
    valid: true,
    formatted: '9841234567',
  });
  assert.equal(normalizeNepalMobileForWorker('9612345678').valid, false);
  assert.equal(normalizeNepalMobileForWorker('014445556').valid, false);
});

test('didWorkerReviewFieldsChange triggers only when workTypes, district, or note change', () => {
  const base = makeWorker();
  assert.equal(
    didWorkerReviewFieldsChange(base, {
      workTypes: ['cook'],
      district: 'Kathmandu',
      note: '3 years hotel kitchen experience',
    }),
    false
  );
  assert.equal(
    didWorkerReviewFieldsChange(base, {
      workTypes: ['cook', 'kitchenHelper'],
      district: 'Kathmandu',
      note: '3 years hotel kitchen experience',
    }),
    true
  );
  assert.equal(
    didWorkerReviewFieldsChange(base, {
      workTypes: ['cook'],
      district: 'Lalitpur',
      note: '3 years hotel kitchen experience',
    }),
    true
  );
  assert.equal(
    didWorkerReviewFieldsChange(base, {
      workTypes: ['cook'],
      district: 'Kathmandu',
      note: 'Updated kitchen note',
    }),
    true
  );
});

console.log(`\n${passed} workerAvailability tests passed.`);
