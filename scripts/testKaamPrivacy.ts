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

test('Legacy Kaam job without employerUid and missing flags defaults call and whatsapp toggles to true', async () => {
  const {
    hasSkilledFieldWhatsApp,
    isKaamCallEnabled,
    isKaamContactUnavailable,
  } = await import('../src/lib/skilledField.ts');

  const legacyJob: Job = {
    id: 'legacy-kaam-1',
    slug: 'legacy-cook-kathmandu-1001',
    title: 'Cook needed - Kathmandu',
    company: 'Himalayan Momo Corner',
    category: 'Skilled & Field',
    location: 'Kathmandu',
    jobType: 'Full-time',
    experienceLevel: 'Not specified',
    description: '- Work location: Lazimpat, Kathmandu\nExperienced momo cook needed.',
    deadline: '2099-01-01',
    publishedAt: '2026-12-18',
    status: 'published',
    featured: false,
  };

  assert.equal(isKaamCallEnabled(legacyJob), true);
  assert.equal(hasSkilledFieldWhatsApp(legacyJob), true);
  assert.equal(isKaamContactUnavailable(legacyJob), false);
});

test('revealKaamJobContact enforces channel toggles, category, and ID gating before reading contacts', async () => {
  const { revealKaamJobContact } = await import('../src/lib/jobReveal.ts');

  await assert.rejects(
    () =>
      revealKaamJobContact(
        {
          id: 'office-1',
          slug: 'office-1',
          category: 'IT',
          contactCall: true,
          contactWhatsapp: true,
        },
        'call'
      ),
    /only used for Kaam jobs/i
  );

  await assert.rejects(
    () =>
      revealKaamJobContact(
        {
          id: 'kaam-1',
          slug: 'kaam-1',
          category: 'Skilled & Field',
          contactCall: false,
          contactWhatsapp: true,
        },
        'call'
      ),
    /not taking calls/i
  );

  await assert.rejects(
    () =>
      revealKaamJobContact(
        {
          id: 'kaam-1',
          slug: 'kaam-1',
          category: 'Skilled & Field',
          contactCall: true,
          contactWhatsapp: false,
        },
        'whatsapp'
      ),
    /WhatsApp contact is currently turned off/i
  );
});

test('Hospitality work types exclude legacy construction/trade roles and include shop/hospitality staff', async () => {
  const { KAAM_WORK_TYPE_KEYS, KAAM_WORK_TYPE_LABELS } = await import('../src/lib/kaamWorkTypes.ts');
  const keys = new Set<string>(KAAM_WORK_TYPE_KEYS);
  assert.equal(keys.size, 12);
  for (const required of ['cook', 'waiter', 'housekeeping', 'kitchenHelper', 'cashier', 'barista', 'shopHelper', 'martHelper']) {
    assert.ok(keys.has(required), `Missing hospitality work type: ${required}`);
  }
  for (const removed of ['plumber', 'electrician', 'mason', 'carpenter', 'painter', 'driver']) {
    assert.ok(!keys.has(removed), `Removed work type should not be in KAAM_WORK_TYPE_KEYS: ${removed}`);
    const allLabels = Object.values(KAAM_WORK_TYPE_LABELS).map((v) => `${v.en} ${v.ne}`).join(' ');
    assert.ok(!new RegExp(`\\b${removed}\\b`, 'i').test(allLabels));
  }
});

test('SSR Kaam job detail renders business name only and hides aboutCompany, logo, and direct phone links', async () => {
  const { render } = await import('../src/entry-server.tsx');
  const { DEFAULT_SITE_PAGES, DEFAULT_SITE_SETTINGS } = await import('../src/lib/siteDefaults.ts');
  const { computeFacetCounts } = await import('../src/lib/landingData.ts');

  const kaamJob: Job = {
    id: 'kaam-ssr-1',
    slug: 'waiter-pokhara-7777',
    title: 'Waiter / Waitress needed - Pokhara',
    company: 'Lakeside Bistro Pvt. Ltd.',
    logoUrl: '/logo/hidden-logo-id',
    category: 'Skilled & Field',
    location: 'Kaski',
    jobType: 'Full-time',
    experienceLevel: 'Not specified',
    salary: 'NPR 20,000 / Monthly',
    description: '- Work location: Lakeside, Kaski\nFriendly dining staff required.',
    aboutCompany: 'SECRET_ABOUT_COMPANY_TEXT_SHOULD_STAY_HIDDEN',
    contactPhone: '9809998877',
    deadline: '2099-01-01',
    publishedAt: '2026-12-18',
    status: 'published',
    featured: false,
    panVerified: true,
    submittedVia: 'kaam-employer',
    employerUid: 'emp-ssr-1',
    contactCall: false,
    contactWhatsapp: false,
  };

  const out = render(`/jobs/${kaamJob.slug}`, {
    origin: 'https://jobsghar.com',
    todayAd: '2026-12-18',
    source: 'sample',
    jobs: [kaamJob],
    tenders: [],
    posts: [],
    facetCounts: computeFacetCounts([kaamJob], [], [], '2026-12-18'),
    siteSettings: DEFAULT_SITE_SETTINGS,
    sitePages: DEFAULT_SITE_PAGES,
  });

  const { SITE_COPY } = await import('../src/lib/i18n.tsx');

  assert.equal(out.status, 200);
  assert.ok(out.html.includes('Lakeside Bistro Pvt. Ltd.'));
  assert.ok(!out.html.includes('SECRET_ABOUT_COMPANY_TEXT_SHOULD_STAY_HIDDEN'));
  assert.ok(!out.html.includes('/logo/hidden-logo-id'));
  assert.ok(!out.html.includes('9809998877'));
  assert.ok(!/\btel:|\bhttps:\/\/wa\.me\//i.test(out.html));
  assert.ok(out.html.includes(SITE_COPY.ne.jobDetail.employerNotTakingCalls));
  assert.ok(!out.html.includes(SITE_COPY.en.common.languageSwitchAria));
  assert.ok(!out.html.includes(SITE_COPY.ne.common.languageSwitchAria));

  const kaamHome = render('/kaam', {
    origin: 'https://jobsghar.com',
    todayAd: '2026-12-18',
    source: 'sample',
    jobs: [kaamJob],
    tenders: [],
    posts: [],
    facetCounts: computeFacetCounts([kaamJob], [], [], '2026-12-18'),
    siteSettings: DEFAULT_SITE_SETTINGS,
    sitePages: DEFAULT_SITE_PAGES,
  });
  assert.equal(kaamHome.status, 200);
  assert.ok(kaamHome.html.includes('कुक'));
  assert.ok(kaamHome.html.includes('भान्सा सहयोगी'));
  assert.ok(kaamHome.html.includes('चिया बनाउने'));
  assert.ok(!kaamHome.html.includes('Cook / Chef'));
  assert.ok(!kaamHome.html.includes(SITE_COPY.en.common.languageSwitchAria));
  assert.ok(!kaamHome.html.includes(SITE_COPY.ne.common.languageSwitchAria));

  const officeJobs = render('/jobs', {
    origin: 'https://jobsghar.com',
    todayAd: '2026-12-18',
    source: 'sample',
    jobs: [kaamJob],
    tenders: [],
    posts: [],
    facetCounts: computeFacetCounts([kaamJob], [], [], '2026-12-18'),
    siteSettings: DEFAULT_SITE_SETTINGS,
    sitePages: DEFAULT_SITE_PAGES,
  });
  assert.equal(officeJobs.status, 200);
  assert.ok(officeJobs.html.includes(SITE_COPY.en.common.languageSwitchAria));
});

test('Kaam work type Nepali labels are short one-line names without slashes', async () => {
  const { KAAM_WORK_TYPES, KAAM_WORK_TYPE_LABELS } = await import('../src/lib/kaamWorkTypes.ts');
  const expected: Record<string, string> = {
    cook: 'कुक',
    kitchenHelper: 'भान्सा सहयोगी',
    waiter: 'वेटर',
    housekeeping: 'हाउसकिपिङ',
    shopHelper: 'पसल सहयोगी',
    martHelper: 'मार्ट सहयोगी',
    cashier: 'क्यासियर',
    dishwasher: 'भाँडा माझ्ने',
    barista: 'चिया बनाउने',
    receptionist: 'रिसेप्सनिस्ट',
    bakeryStaff: 'बेकरी सहयोगी',
    other: 'अन्य',
  };
  for (const item of KAAM_WORK_TYPES) {
    assert.equal(item.ne, expected[item.key]);
    assert.equal(KAAM_WORK_TYPE_LABELS[item.key].ne, expected[item.key]);
    assert.ok(!item.ne.includes('/'), `Work type label should not contain '/': ${item.ne}`);
  }
});

console.log(`\n${passed} Kaam privacy tests passed.`);
