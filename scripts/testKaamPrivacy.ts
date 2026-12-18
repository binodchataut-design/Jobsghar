import assert from 'node:assert/strict';
import { sanitizeKaamPublicText } from '../src/lib/kaamWorkTypes.ts';
import { resolvePageMeta } from '../src/lib/seo.ts';
import type { Job } from '../src/types/portal.ts';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`  PASS  ${name}`);
}

console.log('Running Kaam privacy & business-name-only tests...');

test('sanitizeKaamPublicText strips private contact lines and inline PII while keeping job details', () => {
  const dirty = [
    '- Work location: Thamel, Kathmandu',
    '- Pay: NPR 24,000 / Monthly',
    '- Shift: Day',
    '- Benefits: Food, Accommodation',
    '- Contact person: Ram Bahadur Thapa',
    '- Contact phone: +977 9801234567',
    '- PAN: 123456789',
    '- Email: owner@hotel.com.np',
    '',
    'Looking for an experienced cook. Call 9841234567 or write ram@hotel.np (PAN No: 987654321).',
  ].join('\n');

  const cleaned = sanitizeKaamPublicText(dirty);
  assert.ok(cleaned.includes('Thamel, Kathmandu'));
  assert.ok(cleaned.includes('NPR 24,000 / Monthly'));
  assert.ok(cleaned.includes('Benefits: Food, Accommodation'));
  assert.ok(!/Ram Bahadur/i.test(cleaned));
  assert.ok(!/9801234567/.test(cleaned));
  assert.ok(!/9841234567/.test(cleaned));
  assert.ok(!/123456789/.test(cleaned));
  assert.ok(!/987654321/.test(cleaned));
  assert.ok(!/hotel\.com\.np|ram@hotel/i.test(cleaned));
});

test('sanitizeKaamPublicText removes legacy Call-at howToApply lines', () => {
  const howTo = 'Call Sita Sharma (Himalayan Cafe) at 9812345678 directly between 9 AM and 6 PM.';
  assert.equal(sanitizeKaamPublicText(howTo), '');
});

test('resolvePageMeta keeps Kaam hiringOrganization as business name only without logo, website, or aboutCompany', () => {
  const kaamJob: Job = {
    id: 'kaam-cook-test-1234',
    slug: 'cook-chef-kathmandu-1234',
    title: 'Cook needed - Thamel',
    company: 'Annapurna Kitchen',
    logoUrl: '/logo/secret-logo',
    category: 'Skilled & Field',
    location: 'Kathmandu',
    jobType: 'Full-time',
    experienceLevel: 'Not specified',
    salary: 'NPR 25,000 / Monthly',
    description: [
      '- Work location: Thamel, Kathmandu',
      '- Contact person: Hari Prasad',
      '- Phone: 9801112233',
      'Experienced Nepali and Indian cook needed for morning and evening shift.',
    ].join('\n'),
    requirementsText: '- Should not appear in Kaam schema',
    aboutCompany: 'Private about text that must stay hidden on Kaam.',
    companyWebsite: 'https://annapurnakitchen.example.com',
    applyUrl: 'https://annapurnakitchen.example.com/apply',
    deadline: '2026-12-30',
    publishedAt: '2026-12-15',
    status: 'published',
    featured: false,
    panVerified: true,
    submittedVia: 'kaam-employer',
    employerUid: 'emp-1',
  };

  const meta = resolvePageMeta({
    pathname: `/jobs/${kaamJob.slug}`,
    origin: 'https://jobsghar.com',
    jobs: [kaamJob],
    tenders: [],
    posts: [],
    todayAd: '2026-12-18',
  });

  assert.ok(meta.title.includes('Annapurna Kitchen'));
  assert.ok(!meta.title.includes('Hari Prasad'));
  assert.ok(!meta.description.includes('9801112233'));

  assert.ok(Array.isArray(meta.jsonLd));
  const jobSchema = (meta.jsonLd as Array<Record<string, unknown>>).find(
    (entry) => entry['@type'] === 'JobPosting'
  );
  assert.ok(jobSchema);
  assert.deepEqual(jobSchema.hiringOrganization, {
    '@type': 'Organization',
    name: 'Annapurna Kitchen',
  });
  const schemaDesc = String(jobSchema.description || '');
  assert.ok(!/Hari Prasad|9801112233|Private about text|Should not appear/i.test(schemaDesc));
  assert.equal(jobSchema.directApply, undefined);
});

test('SAMPLE_JOBS Kaam listings contain no public contactPhone numbers', async () => {
  const { SAMPLE_JOBS } = await import('../src/lib/sampleData.ts');
  const kaamSamples = SAMPLE_JOBS.filter((j) => j.category === 'Skilled & Field');
  assert.ok(kaamSamples.length > 0);
  for (const job of kaamSamples) {
    assert.equal(job.contactPhone, undefined);
    assert.ok(!/\b9[678]\d{8}\b/.test(`${job.title} ${job.description} ${job.howToApply || ''}`));
  }
});

test('Kaam contact channel helpers handle call/whatsapp enabled, disabled, and both-off states', async () => {
  const {
    hasSkilledFieldWhatsApp,
    isKaamCallEnabled,
    isKaamContactUnavailable,
  } = await import('../src/lib/skilledField.ts');

  const bothOn: Job = {
    id: 'k1',
    slug: 'k1',
    title: 'Cook needed - Kathmandu',
    company: 'Test Cafe',
    category: 'Skilled & Field',
    location: 'Kathmandu',
    jobType: 'Full-time',
    experienceLevel: 'Not specified',
    description: 'Cook needed',
    deadline: '2099-01-01',
    publishedAt: '2026-12-18',
    status: 'published',
    featured: false,
    contactCall: true,
    contactWhatsapp: true,
  };
  assert.equal(isKaamCallEnabled(bothOn), true);
  assert.equal(hasSkilledFieldWhatsApp(bothOn), true);
  assert.equal(isKaamContactUnavailable(bothOn), false);

  const callOff = { ...bothOn, contactCall: false, contactWhatsapp: true };
  assert.equal(isKaamCallEnabled(callOff), false);
  assert.equal(hasSkilledFieldWhatsApp(callOff), true);
  assert.equal(isKaamContactUnavailable(callOff), false);

  const bothOff = { ...bothOn, contactCall: false, contactWhatsapp: false };
  assert.equal(isKaamCallEnabled(bothOff), false);
  assert.equal(hasSkilledFieldWhatsApp(bothOff), false);
  assert.equal(isKaamContactUnavailable(bothOff), true);
});

console.log(`\n${passed} Kaam privacy tests passed.`);
