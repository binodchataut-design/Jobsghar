import assert from 'node:assert/strict';
import {
  filterWorkersForBoard,
  sortWorkersForBoard,
  type WorkersBoardFilters,
} from '../src/lib/workersBoard';
import type { WorkerProfile } from '../src/types/portal';

function makeWorker(overrides: Partial<WorkerProfile> = {}): WorkerProfile {
  return {
    id: 'w-1',
    firstName: 'Ramesh',
    workTypes: ['cook'],
    district: 'Kathmandu',
    area: 'Koteshwor',
    experience: 'oneYear',
    payType: 'monthly',
    payAmount: 25000,
    payNegotiable: false,
    note: 'Nepali & Indian kitchen experience',
    whatsappViber: true,
    status: 'active',
    availableToday: false,
    availableDate: '',
    paused: false,
    createdAt: '2026-12-10T08:00:00.000Z',
    updatedAt: '2026-12-10T08:00:00.000Z',
    ...overrides,
  };
}

const DEFAULT_FILTERS: WorkersBoardFilters = {
  workType: 'all',
  district: '',
  availableTodayOnly: false,
  payFilter: 'all',
};

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`  PASS  ${name}`);
}

console.log('Running workersBoard tests...');

test('sortWorkersForBoard places available-today workers first, then newest updatedAt', () => {
  const todayAd = '2026-12-13';
  const list = [
    makeWorker({
      id: 'newest-not-avail',
      availableToday: false,
      updatedAt: '2026-12-13T10:00:00.000Z',
    }),
    makeWorker({
      id: 'expired-avail',
      availableToday: true,
      availableDate: '2026-12-12',
      updatedAt: '2026-12-13T09:00:00.000Z',
    }),
    makeWorker({
      id: 'older-avail-today',
      availableToday: true,
      availableDate: '2026-12-13',
      updatedAt: '2026-12-11T07:00:00.000Z',
    }),
    makeWorker({
      id: 'newer-avail-today',
      availableToday: true,
      availableDate: '2026-12-13',
      updatedAt: '2026-12-13T06:00:00.000Z',
    }),
  ];

  const sorted = sortWorkersForBoard(list, todayAd);
  assert.deepEqual(
    sorted.map((w) => w.id),
    ['newer-avail-today', 'older-avail-today', 'newest-not-avail', 'expired-avail']
  );
});

test('filterWorkersForBoard excludes pending, hidden, and paused profiles', () => {
  const list = [
    makeWorker({ id: 'active-ok', status: 'active', paused: false }),
    makeWorker({ id: 'pending-skip', status: 'pending', paused: false }),
    makeWorker({ id: 'hidden-skip', status: 'hidden', paused: false }),
    makeWorker({ id: 'paused-skip', status: 'active', paused: true }),
  ];

  const result = filterWorkersForBoard(list, DEFAULT_FILTERS, '2026-12-13');
  assert.deepEqual(
    result.map((w) => w.id),
    ['active-ok']
  );
});

test('filterWorkersForBoard filters by workType, district, availableTodayOnly, and payFilter', () => {
  const todayAd = '2026-12-13';
  const list = [
    makeWorker({
      id: 'cook-ktm-daily-avail',
      workTypes: ['cook', 'kitchenHelper'],
      district: 'Kathmandu',
      payType: 'daily',
      payAmount: 1200,
      payNegotiable: false,
      availableToday: true,
      availableDate: todayAd,
    }),
    makeWorker({
      id: 'barista-pokhara-monthly',
      workTypes: ['barista'],
      district: 'Kaski',
      payType: 'monthly',
      payAmount: 30000,
      payNegotiable: false,
      availableToday: false,
    }),
    makeWorker({
      id: 'cook-ktm-neg',
      workTypes: ['cook'],
      district: 'Kathmandu',
      payType: 'monthly',
      payAmount: null,
      payNegotiable: true,
      availableToday: true,
      availableDate: '2026-12-12', // expired yesterday
    }),
    makeWorker({
      id: 'legacy-role-other',
      workTypes: ['driver' as unknown as WorkerProfile['workTypes'][number]],
      district: 'Lalitpur',
      payType: 'monthly',
      payAmount: null,
      payNegotiable: true,
      availableToday: false,
    }),
  ];

  assert.deepEqual(
    filterWorkersForBoard(list, { ...DEFAULT_FILTERS, workType: 'cook' }, todayAd).map((w) => w.id),
    ['cook-ktm-daily-avail', 'cook-ktm-neg']
  );
  assert.deepEqual(
    filterWorkersForBoard(list, { ...DEFAULT_FILTERS, workType: 'other' }, todayAd).map((w) => w.id),
    ['legacy-role-other']
  );
  assert.deepEqual(
    filterWorkersForBoard(list, { ...DEFAULT_FILTERS, district: 'Kaski' }, todayAd).map((w) => w.id),
    ['barista-pokhara-monthly']
  );
  assert.deepEqual(
    filterWorkersForBoard(list, { ...DEFAULT_FILTERS, availableTodayOnly: true }, todayAd).map((w) => w.id),
    ['cook-ktm-daily-avail']
  );
  assert.deepEqual(
    filterWorkersForBoard(list, { ...DEFAULT_FILTERS, payFilter: 'daily' }, todayAd).map((w) => w.id),
    ['cook-ktm-daily-avail']
  );
  assert.deepEqual(
    filterWorkersForBoard(list, { ...DEFAULT_FILTERS, payFilter: 'monthly' }, todayAd).map((w) => w.id),
    ['barista-pokhara-monthly']
  );
  assert.deepEqual(
    filterWorkersForBoard(list, { ...DEFAULT_FILTERS, payFilter: 'negotiable' }, todayAd).map((w) => w.id),
    ['cook-ktm-neg', 'legacy-role-other']
  );
});

console.log(`\n${passed} workersBoard tests passed.`);
