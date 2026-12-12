import assert from 'node:assert/strict';
import { getPrimaryNavItems } from '../src/lib/navConfig';
import {
  QUICK_CATEGORY_TABS,
  getHomeVisibleCategories,
  groupHomeJobs,
  isNepalMobilePhone,
  splitFeaturedForPageOne,
} from '../src/lib/jobsView';
import type { Job } from '../src/types/portal';

function makeJob(id: string, overrides: Partial<Job> = {}): Job {
  return {
    id,
    slug: id,
    title: `Job ${id}`,
    company: 'Test Company',
    category: 'IT',
    location: 'Kathmandu',
    jobType: 'Full-time',
    experienceLevel: 'Mid Level',
    description: 'Description',
    deadline: '2099-12-31',
    publishedAt: '2026-12-10',
    status: 'published',
    featured: false,
    ...overrides,
  };
}

let passed = 0;
function test(name: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    console.error(`  FAIL  ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

console.log('Running jobsView & nav tests...');

test('primary nav items include jobs, kaam, business, guides, freeCv', () => {
  const desktop = getPrimaryNavItems(false).map((i) => i.key);
  assert.deepEqual(desktop, ['jobs', 'kaam', 'business', 'guides', 'freeCv']);
  const mobile = getPrimaryNavItems(true).map((i) => i.key);
  assert.deepEqual(mobile, ['home', 'jobs', 'kaam', 'business', 'guides', 'freeCv']);
});

test('quick category tabs exclude Skilled & Field and include real office categories', () => {
  assert.ok(!QUICK_CATEGORY_TABS.includes('Skilled & Field'));
  assert.ok(QUICK_CATEGORY_TABS.includes('Government'));
  assert.ok(QUICK_CATEGORY_TABS.includes('NGO/INGO'));
  assert.ok(QUICK_CATEGORY_TABS.includes('Banking & Finance'));
});

test('groupHomeJobs separates office featured/latest from Skilled & Field and trims latest to multiples of 3', () => {
  const jobs: Job[] = [
    makeJob('f1', { featured: true, publishedAt: '2026-12-11' }),
    makeJob('f2', { featured: true, publishedAt: '2026-12-10' }),
    makeJob('f3', { featured: true, publishedAt: '2026-12-09' }),
    makeJob('f4', { featured: true, publishedAt: '2026-12-08' }),
    makeJob('exp', { featured: true, deadline: '2020-01-01' }),
    ...Array.from({ length: 9 }, (_, i) =>
      makeJob(`n${i}`, { publishedAt: `2026-12-0${(i % 9) + 1}` })
    ),
    makeJob('sf1', { category: 'Skilled & Field', featured: true, publishedAt: '2026-12-12' }),
  ];

  const grouped = groupHomeJobs(jobs, '2026-12-12');
  assert.equal(grouped.featured.length, 3);
  assert.ok(grouped.featured.every((j) => j.featured && j.category !== 'Skilled & Field'));
  assert.equal(grouped.latest.length, 9); // 9 total non-featured office -> 9 (multiple of 3)
  assert.ok(grouped.latest.every((j) => !j.featured && j.category !== 'Skilled & Field'));
  assert.equal(grouped.skilledField.length, 1);
  assert.equal(grouped.skilledField[0].id, 'sf1');

  // 7 non-featured -> trims to 6 (multiple of 3)
  const grouped7 = groupHomeJobs(
    Array.from({ length: 7 }, (_, i) => makeJob(`x${i}`)),
    '2026-12-12'
  );
  assert.equal(grouped7.featured.length, 0);
  assert.equal(grouped7.latest.length, 6);
});

test('splitFeaturedForPageOne pins max 5 open featured jobs on page 1 only', () => {
  const jobs = [
    ...Array.from({ length: 6 }, (_, i) => makeJob(`f${i}`, { featured: true })),
    makeJob('r1'),
  ];
  const p1 = splitFeaturedForPageOne(jobs, '2026-12-12', true);
  assert.equal(p1.featured.length, 5);
  assert.equal(p1.regular.length, 2);

  const p2 = splitFeaturedForPageOne(jobs, '2026-12-12', false);
  assert.equal(p2.featured.length, 0);
  assert.equal(p2.regular.length, 7);
});

test('getHomeVisibleCategories excludes Skilled & Field even when count > 0', () => {
  const cats = getHomeVisibleCategories({ IT: 4, 'Banking & Finance': 2, 'Skilled & Field': 9 }, 6);
  assert.deepEqual(
    cats.map((c) => c.cat),
    ['IT', 'Banking & Finance']
  );
});

test('isNepalMobilePhone distinguishes 98/97 mobiles from landlines', () => {
  assert.equal(isNepalMobilePhone('9841234567'), true);
  assert.equal(isNepalMobilePhone('+977 980-123-4567'), true);
  assert.equal(isNepalMobilePhone('01-4445556'), false);
});

console.log(`\n${passed} tests passed.`);
