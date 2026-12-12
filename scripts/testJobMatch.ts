import assert from 'node:assert/strict';
import {
  buildCvImprovementReport,
  estimateMissingSkillGains,
  extractCvSignals,
  extractJobSignals,
  matchJobsForCv,
  scoreMatch,
} from '../src/lib/jobMatch';
import { evaluateCvHealth } from '../src/lib/cvHealth';
import { createEmptyCvData } from '../src/lib/cvGuide';
import { CV_SECTOR_SAMPLES, buildSamplePreviewCv } from '../src/lib/cvSamples';
import { SAMPLE_JOBS } from '../src/lib/sampleData';
import type { Job } from '../src/types/portal';

function makeJob(overrides: Partial<Job>): Job {
  return {
    id: 'job-test',
    slug: 'job-test',
    title: 'Senior Accountant',
    company: 'Himalayan Trading Pvt. Ltd.',
    category: 'Banking & Finance',
    location: 'Kathmandu',
    jobType: 'Full-time',
    experienceLevel: 'Mid Level',
    description:
      'Responsible for day-to-day accounting, VAT return filing, TDS, bank reconciliation, financial reporting, and audit preparation.',
    requirementsText:
      'Bachelor in BBS/BBA with at least 2 years experience in Accounting, Tally Prime, MS Excel, VAT, TDS, IRD compliance, and NFRS reporting. Fluent in English and Nepali.',
    deadline: '2099-12-31',
    publishedAt: '2026-01-01',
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
    throw err;
  }
}

console.log('Running JobsGhar keyword match unit tests...\n');

// 1. Exact strong match
test('1. Exact match yields strong band and high score', () => {
  const job = makeJob({});
  const cvText = `Senior Accountant - Kathmandu
  Bachelor of Business Studies (BBS), 4 years experience in accounting.
  Skills: Tally Prime, MS Excel, VAT, TDS, IRD, NFRS, Financial Reporting, Bank Reconciliation, Audit.
  Languages: English, Nepali.`;
  const res = scoreMatch(extractCvSignals(cvText), extractJobSignals(job));
  assert.equal(res.band, 'strong');
  assert.ok(res.score >= 85, `Expected >=85, got ${res.score}`);
  assert.equal(res.limited, false);
  assert.ok(res.matched.includes('Tally'));
  assert.ok(res.matched.includes('VAT'));
});

// 2. Missing key skills lowers score and reports missing skills
test('2. Missing required skills lowers score and lists missing skills', () => {
  const job = makeJob({
    title: 'Full Stack Developer',
    category: 'IT',
    requirementsText:
      'Bachelor in CSIT with 3+ years experience in React, Node.js, TypeScript, PostgreSQL, Docker, AWS, and REST API development.',
    description: 'Build scalable web applications in Kathmandu.',
  });
  const cvText = `Junior Web Developer - Kathmandu
  Bachelor in BIT, 1 year experience in HTML, CSS, JavaScript, React.`;
  const res = scoreMatch(extractCvSignals(cvText), extractJobSignals(job));
  assert.ok(res.score < 70, `Expected <70, got ${res.score}`);
  assert.ok(res.missing.includes('Node.js'));
  assert.ok(res.missing.includes('PostgreSQL'));
  assert.ok(res.matched.includes('React'));
});

// 3. Synonyms match (ms excel / microsoft excel, accountant / accounting, ms office)
test('3. Synonyms match cleanly (Microsoft Excel = MS Excel, Accountant = Accounting)', () => {
  const job = makeJob({
    title: 'Accountant',
    description: 'Manage daily bookkeeping, ledger vouchers, and VAT filing using Microsoft Excel and Tally ERP 9.',
    requirementsText:
      'Minimum 2 years experience in accounting, Microsoft Excel, Microsoft Office, and Tally ERP 9 for VAT filing and bookkeeping.',
  });
  const cvText = `Experienced Accountant in Kathmandu. 3 years using Excel, MS Office, Tally Prime, VAT, and Ledger bookkeeping. Bachelor BBS.`;
  const res = scoreMatch(extractCvSignals(cvText), extractJobSignals(job));
  assert.ok(res.matched.includes('MS Excel'));
  assert.ok(res.matched.includes('MS Office'));
  assert.ok(res.matched.includes('Tally'));
  assert.ok(res.matched.includes('Accounting'));
  assert.ok(res.score >= 80, `Expected >=80, got ${res.score}`);
});

// 4. Nepali (Devanagari) CV + Job text
test('4. Nepali Devanagari CV and job post match accurately', () => {
  const job = makeJob({
    title: 'लेखापाल (Accountant)',
    location: 'काठमाडौं',
    requirementsText:
      'स्नातक तह उत्तीर्ण र कम्तीमा २ वर्ष लेखा, भ्याट, ट्याली, एक्सेल, र नेपाली टाइपिङमा अनुभव भएको। अंग्रेजी र नेपाली भाषामा दक्ष।',
    description: 'कार्यालयको दैनिक लेखापालन, कर विवरण र लेखापरीक्षण तयारी।',
  });
  const cvText = `लेखापाल, काठमाडौं
  स्नातक (BBS), ३ वर्ष अनुभव।
  सीपहरू: लेखा, ट्याली, भ्याट, एक्सेल, नेपाली टाइपिङ, लेखापरीक्षण।
  भाषा: नेपाली, अंग्रेजी।`;
  const jobSig = extractJobSignals(job);
  const cvSig = extractCvSignals(cvText);
  assert.equal(jobSig.minYears, 2);
  assert.equal(jobSig.education.rank, 4);
  assert.equal(cvSig.experienceYears, 3);
  const res = scoreMatch(cvSig, jobSig);
  assert.ok(res.score >= 75, `Expected >=75 for Nepali match, got ${res.score}`);
  assert.ok(res.matched.includes('Accounting'));
  assert.ok(res.matched.includes('Tally'));
  assert.ok(res.matched.includes('VAT'));
});

// 5. Limited requirements text caps band at 'good' and sets limited: true
test('5. Job with sparse/no requirements sets limited=true and caps band at good', () => {
  const job = makeJob({
    title: 'Office Assistant',
    category: 'Other',
    requirementsText: 'MS Office and typing.',
    description: 'General office support.',
  });
  const cvText = `Office Assistant - Kathmandu
  Bachelor, 3 years experience in MS Office, English Typing, Nepali Typing, Office Administration.`;
  const jobSig = extractJobSignals(job);
  assert.equal(jobSig.detailLevel, 'limited');
  const res = scoreMatch(extractCvSignals(cvText), jobSig);
  assert.equal(res.limited, true);
  assert.notEqual(res.band, 'strong');
});

// 6. Very long text performs fast and stays bounded 0-100
test('6. Very long CV and job description runs fast and stays within 0-100', () => {
  const repeated = 'React TypeScript Node.js SQL AWS Docker Git REST API Agile Scrum. '.repeat(250);
  const job = makeJob({
    title: 'Senior Software Engineer',
    category: 'IT',
    requirementsText: repeated,
    description: repeated,
  });
  const start = Date.now();
  const res = scoreMatch(extractCvSignals(`Senior Software Engineer\n${repeated}`), extractJobSignals(job));
  const elapsed = Date.now() - start;
  assert.ok(elapsed < 500, `Expected <500ms, took ${elapsed}ms`);
  assert.ok(res.score >= 0 && res.score <= 100);
});

// 7. Empty CV returns score 0, low band, isReadyForMatch=false
test('7. Empty CV returns score 0 and isReadyForMatch=false', () => {
  const emptyCv = createEmptyCvData();
  const cvSig = extractCvSignals(emptyCv);
  assert.equal(cvSig.isReadyForMatch, false);
  const res = scoreMatch(cvSig, extractJobSignals(makeJob({})));
  assert.equal(res.score, 0);
  assert.equal(res.band, 'low');
});

// 8. Structured CvDocumentData experience date-range estimation
test('8. Structured CV estimates experience years from date ranges', () => {
  const cv = createEmptyCvData();
  cv.personal.headline = 'Credit Officer';
  cv.personal.district = 'Lalitpur';
  cv.skills = ['KYC', 'AML', 'Credit Analysis', 'NRB Directives', 'MS Excel'];
  cv.experiences = [
    {
      id: 'e1',
      jobTitle: 'Credit Officer',
      organization: 'Nabil Bank',
      location: 'Kathmandu',
      startMonth: 'Jan',
      startYear: '2021',
      endMonth: 'Dec',
      endYear: '2025',
      isCurrent: false,
      description: 'Credit appraisal and KYC compliance.',
    },
  ];
  const sig = extractCvSignals(cv);
  assert.equal(sig.isReadyForMatch, true);
  assert.ok((sig.experienceYears ?? 0) >= 4, `Expected >=4 yrs, got ${sig.experienceYears}`);
  assert.equal(sig.location, 'lalitpur');
});

// 9. Kathmandu Valley cross-city match (Lalitpur CV matches Kathmandu job)
test('9. Kathmandu Valley location match (Lalitpur <-> Kathmandu)', () => {
  const job = makeJob({ location: 'Kathmandu' });
  const cvText = `Senior Accountant in Lalitpur. Bachelor, 3 years Tally, VAT, TDS, IRD, NFRS, MS Excel, English, Nepali.`;
  const res = scoreMatch(extractCvSignals(cvText), extractJobSignals(job));
  assert.equal(res.reasons.location, 'Kathmandu Valley match');
});

// 10. Education hierarchy check (+2 vs Master)
test('10. Education hierarchy penalizes +2 against Master requirement', () => {
  const job = makeJob({
    title: 'Program Manager',
    category: 'NGO/INGO',
    requirementsText:
      'Master degree in Development Studies with 5+ years experience in Project Management, MEAL, Proposal Writing, Donor Reporting, and GESI.',
  });
  const cvText = `Program Manager - Kathmandu. +2 Intermediate, 5 years Project Management, MEAL, Proposal Writing, Donor Reporting, GESI.`;
  const res = scoreMatch(extractCvSignals(cvText), extractJobSignals(job));
  assert.ok(res.score < 95, `Expected education shortfall to prevent 100, got ${res.score}`);
  assert.ok(res.reasons.education.includes('Master'));
});

// 11. Never returns 100 when a skill or dimension is missing
test('11. Never returns 100 unless all dimensions are fully met', () => {
  const job = makeJob({
    location: 'Pokhara',
    requirementsText:
      'Bachelor in BBS with 2 years experience in Accounting, Tally, VAT, TDS, IRD, NFRS, and Payroll.',
  });
  const cvText = `Senior Accountant - Kathmandu. Bachelor BBS, 5 years Accounting, Tally, VAT, TDS, IRD, NFRS, Payroll, English, Nepali.`;
  const res = scoreMatch(extractCvSignals(cvText), extractJobSignals(job));
  assert.ok(res.score < 100, `Expected <100 due to different city, got ${res.score}`);
});

// 12. Expired and unpublished jobs are excluded by matchJobsForCv
test('12. matchJobsForCv ignores expired and pending jobs', () => {
  const openJob = makeJob({ id: 'open-1', deadline: '2099-12-31', status: 'published' });
  const expiredJob = makeJob({ id: 'exp-1', deadline: '2020-01-01', status: 'published' });
  const pendingJob = makeJob({ id: 'pend-1', deadline: '2099-12-31', status: 'pending' });
  const cvSig = extractCvSignals('Senior Accountant - Kathmandu. Tally, VAT, TDS, IRD, MS Excel.');
  const ranked = matchJobsForCv(cvSig, [openJob, expiredJob, pendingJob], '2026-06-01');
  assert.equal(ranked.length, 1);
  assert.equal(ranked[0].job.id, 'open-1');
});

// 13. Sample CVs (IT, Banking, Accounting, Nurse, Teacher, Fresher) produce sensible top matches on SAMPLE_JOBS
test('13. Built-in sample CVs produce sensible top matches against SAMPLE_JOBS', () => {
  // Use an early reference date so all sample jobs are open
  const refDate = '2020-01-01';
  const sectorIds = [
    'sample-it',
    'sample-banking',
    'sample-accounting',
    'sample-healthcare',
    'sample-teaching',
    'sample-fresher',
  ];
  for (const id of sectorIds) {
    const sample = CV_SECTOR_SAMPLES.find((s) => s.id === id);
    if (!sample) continue;
    const cv = buildSamplePreviewCv(sample, 'en', sample.recommendedTemplate, false, true);
    const sig = extractCvSignals(cv);
    assert.equal(sig.isReadyForMatch, true, `${id} should be ready for match`);
    const matches = matchJobsForCv(sig, SAMPLE_JOBS, refDate);
    assert.ok(matches.length > 0, `${id} should produce ranked matches`);
    console.log(
      `         ${id.padEnd(18)} -> Top match: "${matches[0].job.title}" (${matches[0].match.score}%, ${matches[0].match.band})`
    );
  }
});

// 14. Unrelated CV gets low/partial score
test('14. Unrelated CV (Driver vs Software Engineer) gets low score', () => {
  const job = makeJob({
    title: 'React Frontend Engineer',
    category: 'IT',
    requirementsText:
      'Bachelor in CSIT with 3 years experience in React, TypeScript, Next.js, Tailwind CSS, REST API, and Git.',
  });
  const cvText = `Heavy Vehicle Driver - Pokhara. SEE passed, 5 years driving experience, 4-Wheeler Licence, delivery.`;
  const res = scoreMatch(extractCvSignals(cvText), extractJobSignals(job));
  assert.equal(res.band, 'low');
  assert.ok(res.score < 35, `Expected <35, got ${res.score}`);
});

// 15. Breakdown sub-scores are 0-100 and align with total score
test('15. scoreMatch returns consistent 0-100 breakdown sub-scores', () => {
  const job = makeJob({});
  const strongCv = `Senior Accountant - Kathmandu
  Bachelor of Business Studies (BBS), 4 years experience in accounting.
  Skills: Tally Prime, MS Excel, VAT, TDS, IRD, NFRS, Financial Reporting, Bank Reconciliation, Audit.
  Languages: English, Nepali.`;
  const strongRes = scoreMatch(extractCvSignals(strongCv), extractJobSignals(job));
  for (const val of Object.values(strongRes.breakdown)) {
    assert.ok(val >= 0 && val <= 100, `Breakdown value out of 0-100 range: ${val}`);
  }
  assert.equal(strongRes.breakdown.role, 100);
  assert.equal(strongRes.breakdown.experience, 100);
  assert.equal(strongRes.breakdown.education, 100);
  assert.equal(strongRes.breakdown.languages, 100);
  assert.equal(strongRes.breakdown.location, 100);
  assert.ok(strongRes.breakdown.skills >= 80);

  const weightedApprox =
    strongRes.breakdown.role * 0.3 +
    strongRes.breakdown.skills * 0.45 +
    strongRes.breakdown.experience * 0.1 +
    strongRes.breakdown.education * 0.1 +
    strongRes.breakdown.languages * 0.02 +
    strongRes.breakdown.location * 0.03;
  assert.ok(
    Math.abs(weightedApprox - strongRes.score) <= 3,
    `Expected weighted breakdown (${weightedApprox}) to align with score (${strongRes.score})`
  );

  const emptyRes = scoreMatch(extractCvSignals(createEmptyCvData()), extractJobSignals(job));
  assert.deepEqual(emptyRes.breakdown, {
    role: 0,
    skills: 0,
    experience: 0,
    education: 0,
    languages: 0,
    location: 0,
  });
});

// 16. Missing skill gain estimates compute exact score delta labeled as estimate
test('16. Missing skill gain estimates match scoreMatch delta and include estimate label', () => {
  const job = makeJob({
    title: 'Full Stack Developer',
    category: 'IT',
    requirementsText:
      'Bachelor in CSIT with 3+ years experience in React, Node.js, TypeScript, PostgreSQL, Docker, AWS, and REST API development.',
    description: 'Build scalable web applications in Kathmandu.',
  });
  const cvSig = extractCvSignals(
    `Junior Web Developer - Kathmandu. Bachelor in BIT, 1 year experience in HTML, CSS, JavaScript, React.`
  );
  const jobSig = extractJobSignals(job);
  const baseline = scoreMatch(cvSig, jobSig);

  const report = buildCvImprovementReport(cvSig, jobSig, baseline, job.title, 'en');
  assert.ok(report.missingSkillGains.length > 0, 'Expected missing skill gain estimates');
  for (const item of report.missingSkillGains) {
    assert.ok(item.estimatedGain >= 0);
    assert.ok(
      item.estimateLabel.includes(`about +${item.estimatedGain}%`) &&
        item.estimateLabel.toLowerCase().includes('estimate'),
      `Unexpected estimateLabel: ${item.estimateLabel}`
    );
    assert.equal(item.newScore, baseline.score + item.estimatedGain);
  }

  const nodeGain = report.missingSkillGains.find((g) => g.skill === 'Node.js');
  assert.ok(nodeGain && nodeGain.estimatedGain > 0, 'Adding Node.js should yield a positive gain estimate');

  const directGains = estimateMissingSkillGains(cvSig, jobSig, baseline, 'ne');
  assert.ok(directGains[0].estimateLabel.includes('अनुमानित'));
});

// 17. CV health check scores complete English CV highly and extracts structural signals
test('17. evaluateCvHealth accurately evaluates complete English CV', () => {
  const goodCv = `Sita Sharma
Kathmandu, Nepal
Email: sita.sharma@example.com | Phone: +977 9841234567

Summary
Detail-oriented Senior Accountant with 4 years of experience in Nepal tax compliance, VAT filing, bank reconciliation, and NFRS financial statements across trading and service companies.

Work Experience
Senior Accountant — Everest Trading Pvt. Ltd. (2022 - Present)
- Prepared monthly VAT and TDS returns in compliance with IRD Nepal deadlines for timely tax submissions.
- Reconciled multi-bank ledgers and managed accounts payable and receivable accurately each month.
- Supported statutory external audits and delivered monthly management profit and loss reports to directors.

Junior Accountant — Lumbini Services Pvt. Ltd. (2020 - 2022)
- Recorded daily vouchers, petty cash transactions, and payroll schedules in Tally Prime and MS Excel.
- Assisted senior finance staff with quarterly stock valuation, vendor reconciliations, and ledger closing.

Education
Bachelor of Business Studies (BBS), Tribhuvan University (2016 - 2020)

Skills
Tally Prime, MS Excel, VAT, TDS, IRD Compliance, Financial Reporting, Bank Reconciliation, NFRS`;

  const health = evaluateCvHealth(goodCv, 'en');
  assert.equal(health.hasEmail, true);
  assert.equal(health.hasPhone, true);
  assert.deepEqual(health.sections, {
    contact: true,
    summary: true,
    experience: true,
    education: true,
    skills: true,
  });
  assert.equal(health.wordCountVerdict, 'good');
  assert.equal(health.hasDates, true);
  assert.equal(health.hasBullets, true);
  assert.ok(health.bulletCount >= 4);
  assert.ok(
    health.experienceYears !== null && health.experienceYears >= 4 && health.experienceYears < 10,
    `Expected ~4-6 experience years (excluding BBS 2016-2020), got ${health.experienceYears}`
  );
  assert.ok(health.score >= 95, `Expected >=95, got ${health.score}`);
  assert.equal(health.checklist.filter((c) => c.status === 'warn').length, 0);
});

// 18. CV health check supports Nepali Devanagari CV text and word-count thresholds
test('18. evaluateCvHealth handles Nepali Devanagari CV text and avoids year-range false phone', () => {
  const nepaliCv = `राम बहादुर थापा
सम्पर्क: ९८४१२३४५६७ | इमेल: ram.thapa@example.com

परिचय
३ वर्षको अनुभव भएको लेखापाल। कर विवरण, भ्याट र दैनिक लेखा व्यवस्थापनमा दक्ष।

कार्य अनुभव
लेखापाल — हिमालयन ट्रेडर्स (२०७८ - हाल)
- दैनिक लेखा तथा भ्याट विवरण समयमै तयार गर्ने।
- बैंक मिलान, तलब सिट र लेखापरीक्षण तयारी गर्ने।

शैक्षिक योग्यता
स्नातक (BBS), त्रिभुवन विश्वविद्यालय (२०७३ - २०७७)

सीपहरू
ट्याली, भ्याट, एक्सेल, नेपाली टाइपिङ`;

  const neHealth = evaluateCvHealth(nepaliCv, 'ne');
  assert.equal(neHealth.hasEmail, true);
  assert.equal(neHealth.hasPhone, true);
  assert.equal(neHealth.sections.summary, true);
  assert.equal(neHealth.sections.experience, true);
  assert.equal(neHealth.sections.education, true);
  assert.equal(neHealth.sections.skills, true);
  assert.equal(neHealth.hasDates, true);
  assert.equal(neHealth.hasBullets, true);
  assert.equal(neHealth.wordCountVerdict, 'too_short'); // ~60 words
  assert.ok(neHealth.experienceYears !== null && neHealth.experienceYears >= 3);

  // Ensure a year range like 2020-2024 is not treated as a phone number
  const noPhoneCv = `Education\nBBS (2020-2024)\nExperience\n2021 - 2023`;
  assert.equal(evaluateCvHealth(noPhoneCv, 'en').hasPhone, false);

  // Over 900 words triggers 'too_long'
  const longCv = `${nepaliCv}\n` + 'Experience responsibility delivered report analysis. '.repeat(200);
  assert.equal(evaluateCvHealth(longCv, 'en').wordCountVerdict, 'too_long');
});

// 19. Empty CV health check returns 0 and all warnings
test('19. evaluateCvHealth handles empty CV text safely', () => {
  const emptyHealth = evaluateCvHealth('   ', 'en');
  assert.equal(emptyHealth.score, 0);
  assert.equal(emptyHealth.wordCount, 0);
  assert.equal(emptyHealth.wordCountVerdict, 'too_short');
  assert.equal(emptyHealth.hasEmail, false);
  assert.equal(emptyHealth.hasPhone, false);
  assert.equal(emptyHealth.hasDates, false);
  assert.equal(emptyHealth.hasBullets, false);
  assert.equal(emptyHealth.experienceYears, null);
  assert.ok(emptyHealth.checklist.every((item) => item.status === 'warn'));
});

// 20. matchJobsForCv excludes Skilled & Field (Kaam) jobs
test('20. matchJobsForCv excludes Skilled & Field jobs from office CV matches', () => {
  const driverCv =
    'Heavy vehicle driver with 6 years delivery driving experience in Kathmandu, MS Excel, fleet logistics coordination.';
  const fieldJob = makeJob({
    id: 'field-driver',
    title: 'Driver needed - Kathmandu',
    category: 'Skilled & Field',
    requirementsText: 'Valid driving license, 5 years driving experience in Kathmandu',
  });
  const officeJob = makeJob({
    id: 'office-coord',
    title: 'Logistics Coordinator',
    category: 'Other',
    requirementsText: 'Transport scheduling, fleet coordination, MS Excel in Kathmandu',
  });
  const ranked = matchJobsForCv(extractCvSignals(driverCv), [fieldJob, officeJob], '2026-12-12');
  assert.ok(ranked.every((entry) => entry.job.id !== 'field-driver'));
  assert.equal(ranked.length, 1);
  assert.equal(ranked[0].job.id, 'office-coord');
});

console.log(`\nAll ${passed} tests passed!`);

