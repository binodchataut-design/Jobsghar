import assert from 'node:assert/strict';
import {
  OTHER_DISTRICT_SLUG,
  computeKaamBrowseSummary,
  getAllDistrictStats,
  getCategoryStats,
  getDistrictStats,
  getJobsFor,
  resolveKaamDistrict,
  resolveKaamJobPositions,
  resolveKaamJobWorkTypeKey,
  type KaamBrowseJob,
} from '../src/lib/kaamBrowse';
import { KAAM_WORK_TYPE_KEYS } from '../src/lib/kaamWorkTypes';
import { SAMPLE_JOBS } from '../src/lib/sampleData';

const TODAY_AD = '2026-12-15';

function makeKaamJob(id: string, overrides: Partial<KaamBrowseJob> = {}): KaamBrowseJob {
  return {
    id,
    slug: id,
    title: 'Cook / Chef needed - Kathmandu',
    company: 'Himalayan Kitchen Pvt. Ltd.',
    category: 'Skilled & Field',
    location: 'Kathmandu',
    jobType: 'Full-time',
    experienceLevel: 'Not specified',
    salary: 'NPR 25,000 / Monthly',
    description: '- Work location: Thamel, Kathmandu\n- Pay: Monthly NPR 25,000',
    deadline: '2026-12-30',
    publishedAt: '2026-12-10',
    createdAt: '2026-12-10T08:00:00.000Z',
    status: 'published',
    featured: false,
    ...overrides,
  };
}

let passed = 0;
function test(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    console.error(`  FAIL  ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

console.log('Running kaamBrowse unit tests...');

test('getCategoryStats always returns all 12 work types even with 0 open jobs', () => {
  const emptyStats = getCategoryStats([], TODAY_AD);
  assert.equal(emptyStats.length, 12);
  assert.deepEqual(
    emptyStats.map((s) => s.key),
    KAAM_WORK_TYPE_KEYS
  );
  assert.ok(emptyStats.every((s) => s.jobCount === 0 && s.openPositions === 0));
});

test('ignores office jobs, non-published jobs, and expired jobs', () => {
  const jobs: KaamBrowseJob[] = [
    makeKaamJob('valid-cook', { location: 'Kathmandu', numberOfPositions: 3 }),
    makeKaamJob('expired-cook', { deadline: '2026-12-14', numberOfPositions: 5 }),
    makeKaamJob('pending-cook', { status: 'pending', numberOfPositions: 4 }),
    makeKaamJob('closed-cook', { status: 'closed', numberOfPositions: 2 }),
    makeKaamJob('office-it', {
      category: 'IT',
      title: 'Cook Portal Developer',
      numberOfPositions: 6,
    }),
  ];

  const stats = getCategoryStats(jobs, TODAY_AD);
  const cook = stats.find((s) => s.key === 'cook');
  assert.ok(cook);
  assert.equal(cook.jobCount, 1);
  assert.equal(cook.openPositions, 3);

  const summary = computeKaamBrowseSummary(jobs, TODAY_AD);
  assert.equal(summary.totalJobs, 1);
  assert.equal(summary.totalOpenPositions, 3);
});

test('resolveKaamJobPositions reads numberOfPositions, vacancyCount, description Workers needed, and defaults to 1', () => {
  assert.equal(resolveKaamJobPositions(makeKaamJob('p1', { numberOfPositions: 4 })), 4);
  assert.equal(resolveKaamJobPositions(makeKaamJob('p2', { numberOfPositions: '३' })), 3);
  assert.equal(resolveKaamJobPositions(makeKaamJob('p3', { vacancyCount: '5' })), 5);
  assert.equal(
    resolveKaamJobPositions(
      makeKaamJob('p4', { description: '- Workers needed: 2 (2 जना)\n- Shift: Day' })
    ),
    2
  );
  assert.equal(
    resolveKaamJobPositions(
      makeKaamJob('p5', { description: '- Work location: Pokhara\nNo count specified' })
    ),
    1
  );
  assert.equal(resolveKaamJobPositions(makeKaamJob('p6', { numberOfPositions: 0 })), 1);
});

test('getDistrictStats sorts by openPositions desc then jobCount desc and maps unknown/empty districts to other', () => {
  const jobs: KaamBrowseJob[] = [
    // Lalitpur: 1 job, 5 positions -> should rank 1st by openPositions
    makeKaamJob('l1', { location: 'Lalitpur', numberOfPositions: 5 }),
    // Kathmandu: 3 jobs, 3 positions -> should rank 2nd (same positions as Kaski, higher jobCount)
    makeKaamJob('k1', { location: 'Kathmandu' }),
    makeKaamJob('k2', { location: 'Kathmandu' }),
    makeKaamJob('k3', { location: 'Kathmandu' }),
    // Kaski: 1 job, 3 positions -> should rank 3rd
    makeKaamJob('ks1', { location: 'Kaski', numberOfPositions: 3 }),
    // Nawalparasi East: 1 job, 2 positions
    makeKaamJob('ne1', { location: 'Nawalparasi East', numberOfPositions: 2 }),
    // Empty and unknown districts -> combined under "other" (2 jobs, 2 positions)
    makeKaamJob('o1', { location: '' }),
    makeKaamJob('o2', { location: 'Pokhara Valley Unknown' }),
    // Different category (waiter) in Bhaktapur -> should not appear in cook district stats, should appear in totals
    makeKaamJob('w1', {
      title: 'Waiter / Waitress needed - Bhaktapur',
      location: 'Bhaktapur',
      numberOfPositions: 4,
    }),
  ];

  const cookDistricts = getDistrictStats(jobs, 'cook', TODAY_AD);
  assert.deepEqual(
    cookDistricts.map((d) => ({
      slug: d.districtSlug,
      jobs: d.jobCount,
      positions: d.openPositions,
    })),
    [
      { slug: 'lalitpur', jobs: 1, positions: 5 },
      { slug: 'kathmandu', jobs: 3, positions: 3 },
      { slug: 'kaski', jobs: 1, positions: 3 },
      { slug: 'other', jobs: 2, positions: 2 },
      { slug: 'nawalparasi-east', jobs: 1, positions: 2 },
    ]
  );

  const allDistricts = getAllDistrictStats(jobs, TODAY_AD);
  assert.equal(allDistricts[0].districtSlug, 'lalitpur');
  assert.equal(allDistricts[1].districtSlug, 'bhaktapur');
  assert.equal(allDistricts[1].openPositions, 4);
});

test('resolveKaamDistrict reuses Nepal district slugs and puts empty/Nepal/unknown under other', () => {
  assert.deepEqual(resolveKaamDistrict('Kathmandu'), {
    districtSlug: 'kathmandu',
    districtName: 'Kathmandu',
    isOther: false,
  });
  assert.deepEqual(resolveKaamDistrict('Nawalparasi East'), {
    districtSlug: 'nawalparasi-east',
    districtName: 'Nawalparasi East',
    isOther: false,
  });
  assert.equal(resolveKaamDistrict('').districtSlug, OTHER_DISTRICT_SLUG);
  assert.equal(resolveKaamDistrict('Nepal').districtSlug, OTHER_DISTRICT_SLUG);
  assert.equal(resolveKaamDistrict('Unknown Place').districtSlug, OTHER_DISTRICT_SLUG);
});

test('getJobsFor filters by workType + districtSlug and sorts urgent first, then newest', () => {
  const jobs: KaamBrowseJob[] = [
    makeKaamJob('cook-old-regular', {
      location: 'Kathmandu',
      publishedAt: '2026-12-08',
      createdAt: '2026-12-08T08:00:00.000Z',
    }),
    makeKaamJob('cook-new-regular', {
      location: 'Kathmandu',
      publishedAt: '2026-12-14',
      createdAt: '2026-12-14T09:00:00.000Z',
    }),
    makeKaamJob('cook-old-urgent', {
      location: 'Kathmandu',
      publishedAt: '2026-12-09',
      description: '- Joining: Urgent - start immediately',
    }),
    makeKaamJob('cook-new-urgent', {
      location: 'Kathmandu',
      publishedAt: '2026-12-13',
      description: '- Joining: Urgent - start immediately',
    }),
    makeKaamJob('cook-other-dist', {
      location: '',
      publishedAt: '2026-12-15',
    }),
    makeKaamJob('barista-ktm', {
      title: 'Barista / Tea & coffee maker needed - Kathmandu',
      location: 'Kathmandu',
      publishedAt: '2026-12-15',
    }),
  ];

  const ktmCooks = getJobsFor(jobs, 'cook', 'kathmandu', TODAY_AD);
  assert.deepEqual(
    ktmCooks.map((j) => j.id),
    ['cook-new-urgent', 'cook-old-urgent', 'cook-new-regular', 'cook-old-regular']
  );

  const otherCooks = getJobsFor(jobs, 'cook', 'other', TODAY_AD);
  assert.deepEqual(
    otherCooks.map((j) => j.id),
    ['cook-other-dist']
  );

  assert.deepEqual(getJobsFor(jobs, 'cook', 'not-a-real-district', TODAY_AD), []);
});

test('custom other work type does not get misclassified by description keywords', () => {
  const customJob = makeKaamJob('custom-other', {
    title: 'Parking Attendant needed - Kathmandu',
    requirementsText: '- Role: Parking Attendant (Parking Attendant)',
    description: 'Parking staff needed outside our mart and cafe.',
  });
  assert.equal(resolveKaamJobWorkTypeKey(customJob), 'other');
});

test('computes clean stats from SAMPLE_JOBS', () => {
  const sampleStats = getCategoryStats(SAMPLE_JOBS, TODAY_AD);
  assert.equal(sampleStats.length, 12);
  const cook = sampleStats.find((s) => s.key === 'cook');
  const waiter = sampleStats.find((s) => s.key === 'waiter');
  assert.equal(cook?.jobCount, 1);
  assert.equal(cook?.openPositions, 2);
  assert.equal(waiter?.jobCount, 1);
  assert.equal(waiter?.openPositions, 2);
});

console.log(`\n${passed} kaamBrowse tests passed.`);
