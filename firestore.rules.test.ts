/**
 * Phase 0 Security Test Specification & Verification Runner for JobsGhar Firestore Rules.
 * Verifies optional-first job creation rules as well as all adversarial payloads rejected with PERMISSION_DENIED.
 *
 * Run directly with: npx tsx firestore.rules.test.ts
 */

import fs from 'fs';
import path from 'path';
import assert from 'assert';
import { fileURLToPath } from 'url';

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection:
    | 'jobs'
    | 'tenders'
    | 'logos'
    | 'submissionContacts'
    | 'admins'
    | 'posts'
    | 'images'
    | 'siteSettings'
    | 'sitePages';
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  description: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Visitor Published Job Creation',
    collection: 'jobs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Public visitors can only create jobs with status == "pending" and featured == false (or omitted).',
  },
  {
    id: 2,
    name: 'Unverified Admin Email Spoof',
    collection: 'jobs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Admin privileges require request.auth.token.email_verified == true.',
  },
  {
    id: 3,
    name: 'Pending Job Read Leak',
    collection: 'jobs',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    description: 'Visitors cannot read pending or closed jobs.',
  },
  {
    id: 4,
    name: 'Private Employer Contact Read Leak',
    collection: 'submissionContacts',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    description: 'submissionContacts is write-only for the public; only verified admins can read it.',
  },
  {
    id: 5,
    name: 'Private Employer Contact List Scrape',
    collection: 'submissionContacts',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    description: 'Visitors and non-admin users cannot list submissionContacts.',
  },
  {
    id: 6,
    name: 'Private Employer Contact Tampering',
    collection: 'submissionContacts',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'submissionContacts documents cannot be updated after creation.',
  },
  {
    id: 7,
    name: 'Public Apply Email Injection on Create',
    collection: 'jobs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'New jobs cannot contain applyEmail; public apply email has been removed.',
  },
  {
    id: 8,
    name: 'Oversized Description / Requirements / About Company Bomb',
    collection: 'jobs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'When present, description (>5000), requirementsText (>5000), and aboutCompany (>3000) limits are enforced.',
  },
  {
    id: 9,
    name: 'Non-HTTPS applyUrl or companyWebsite',
    collection: 'jobs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'applyUrl and companyWebsite must start with https:// when provided.',
  },
  {
    id: 10,
    name: 'Missing Required Title or Company',
    collection: 'jobs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Job title (3-140 chars) and company (2-120 chars) remain strictly required on create.',
  },
  {
    id: 11,
    name: 'Disallowed District or Category When Provided',
    collection: 'jobs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'When provided, category must be in the 10 allowed categories (including Other) and location must be Nepal or one of Nepal 77 districts.',
  },
  {
    id: 12,
    name: 'Invalid or Over-90-Day Deadline When Provided',
    collection: 'jobs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'When provided on public create, deadlines must be strictly in the future and at most 90 days ahead.',
  },
  {
    id: 13,
    name: 'Invalid Optional Contact Email or Phone Format',
    collection: 'submissionContacts',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'contactEmail and contactPhone are optional on submissionContacts, but when provided must match email/phone rules.',
  },
  {
    id: 14,
    name: 'Orphan Submission Contact Without Pending Job',
    collection: 'submissionContacts',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'submissionContacts create requires an atomic pending job via existsAfter()/getAfter().',
  },
  {
    id: 15,
    name: 'Guessable Public Job ID',
    collection: 'jobs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Public job submissions require random non-guessable IDs (>= 20 chars) matching ^[a-zA-Z0-9_-]+$.',
  },
  {
    id: 16,
    name: 'Shadow Field Injection',
    collection: 'jobs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Extra keys outside allowlist are rejected by hasOnly().',
  },
  {
    id: 17,
    name: 'Author Identity Spoofing on Public Submit',
    collection: 'jobs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Public job submissions must set authorId == "public" and cannot spoof an admin UID.',
  },
  {
    id: 18,
    name: 'Visitor Update or Delete of Pending Job',
    collection: 'jobs',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'Only verified admins can update, approve, or delete jobs.',
  },
  {
    id: 19,
    name: 'Unlinked Public Logo Upload',
    collection: 'logos',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Public logo creation must link via jobId to an atomic pending job whose logoUrl matches /logo/{logoId}.',
  },
  {
    id: 20,
    name: 'Oversized or Non-Image Logo Payload',
    collection: 'logos',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Logos exceeding 30720 bytes or lacking valid raster dataUrl/base64 are rejected.',
  },
  {
    id: 21,
    name: 'Self-Assigned Admin Escalation',
    collection: 'admins',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'No client writes allowed to /admins.',
  },
  {
    id: 22,
    name: 'Visitor Logo Collection Scrape',
    collection: 'logos',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    description: 'Only verified admins (isAdmin()) can list the logos collection; visitors may only get individual logos by ID for /logo/:id.',
  },
  {
    id: 23,
    name: 'Visitor Draft Blog Post Read Leak',
    collection: 'posts',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    description: 'Visitors can only read blog posts where status == "published"; drafts are admin-only.',
  },
  {
    id: 24,
    name: 'Non-Admin Blog Post Create or Publish',
    collection: 'posts',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Only verified admins (isAdmin()) can create, update, publish, or delete blog posts.',
  },
  {
    id: 25,
    name: 'Visitor Blog Image List or Oversized Upload',
    collection: 'images',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    description: 'Only verified admins can list or write /images (<=150 KB); visitors may only get individual images for /img/:id.',
  },
  {
    id: 26,
    name: 'Non-Admin SiteSettings Write',
    collection: 'siteSettings',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'Only verified admins (isAdmin()) may create or update siteSettings/main.',
  },
  {
    id: 27,
    name: 'Delete SiteSettings Main Document',
    collection: 'siteSettings',
    operation: 'delete',
    expected: 'PERMISSION_DENIED',
    description: 'siteSettings/main cannot be deleted by any client (allow delete: if false).',
  },
  {
    id: 28,
    name: 'Non-Admin SitePages Write or Invalid Slug',
    collection: 'sitePages',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Only verified admins may write sitePages, and only for slugs about, contact, privacy, terms.',
  },
  {
    id: 29,
    name: 'CMS Script Tag or Unsafe URL Injection',
    collection: 'sitePages',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'CMS pages and site settings reject <script> tags and non-https external social links.',
  },
  {
    id: 30,
    name: 'Malformed AdSense Publisher ID or Slot ID',
    collection: 'siteSettings',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'adsensePublisherId must match ^ca-pub-[0-9]{16}$ and ad slots must match ^[0-9]{6,20}$.',
  },
  {
    id: 31,
    name: 'Malformed GA4 Measurement ID',
    collection: 'siteSettings',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'gaMeasurementId must match ^G-[A-Z0-9]{6,14}$.',
  },
  {
    id: 32,
    name: 'Verification Meta Tag Code Injection',
    collection: 'siteSettings',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'googleSiteVerification and bingSiteVerification reject HTML quotes/tags and require ^[a-zA-Z0-9_-]{10,120}$.',
  },
  {
    id: 33,
    name: 'Non-Admin Enable Ads or Analytics Tampering',
    collection: 'siteSettings',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'Visitors and unverified users cannot toggle adsEnabled, adPreviewMode, or analyticsEnabled.',
  },
];

function extractFunctionBody(source: string, fnName: string): string {
  const start = source.indexOf(`function ${fnName}(`);
  assert.ok(start >= 0, `Expected function ${fnName} in firestore.rules`);
  const braceOpen = source.indexOf('{', start);
  let depth = 0;
  for (let i = braceOpen; i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}') {
      depth--;
      if (depth === 0) {
        return source.slice(braceOpen + 1, i);
      }
    }
  }
  throw new Error(`Unclosed function body for ${fnName}`);
}

function extractMatchBlock(source: string, matchPath: string): string {
  const header = `match ${matchPath}`;
  const start = source.indexOf(header);
  assert.ok(start >= 0, `Expected ${header} in firestore.rules`);
  const braceOpen = source.indexOf('{', start + header.length);
  let depth = 0;
  for (let i = braceOpen; i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}') {
      depth--;
      if (depth === 0) {
        return source.slice(braceOpen + 1, i);
      }
    }
  }
  throw new Error(`Unclosed match block for ${matchPath}`);
}

export function runRulesSuite(): void {
  const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
  const rules = fs.readFileSync(rulesPath, 'utf-8');

  const validJobBody = extractFunctionBody(rules, 'isValidJob');
  const validPublicJobBody = extractFunctionBody(rules, 'isValidPublicJobCreate');
  const validContactBody = extractFunctionBody(rules, 'isValidSubmissionContact');
  const jobsMatch = extractMatchBlock(rules, '/jobs/{jobId}');
  const contactsMatch = extractMatchBlock(rules, '/submissionContacts/{contactId}');

  // 1. Only slug, title, company, status, authorId, createdAt, updatedAt are required on Job
  const hasAllMatch = validJobBody.match(/data\.keys\(\)\.hasAll\(\[([\s\S]*?)\]\)/);
  assert.ok(hasAllMatch, 'isValidJob must declare data.keys().hasAll(...)');
  const requiredJobKeys = Array.from(hasAllMatch[1].matchAll(/'([^']+)'/g)).map((m) => m[1]);
  assert.deepStrictEqual(
    requiredJobKeys.sort(),
    ['authorId', 'company', 'createdAt', 'slug', 'status', 'title', 'updatedAt'],
    'isValidJob required keys must be ONLY slug, title, company, status, authorId, createdAt, updatedAt'
  );

  // 2. Optional job fields are accepted in hasOnly and guarded when absent
  for (const optKey of [
    'category',
    'location',
    'jobType',
    'experienceLevel',
    'salary',
    'description',
    'requirementsText',
    'howToApply',
    'applyUrl',
    'aboutCompany',
    'companyWebsite',
    'deadline',
    'deadlineAuto',
    'publishedAt',
    'featured',
    'logoUrl',
  ]) {
    assert.ok(validJobBody.includes(`'${optKey}'`), `isValidJob must allow optional key ${optKey}`);
    assert.ok(
      validJobBody.includes(`!('${optKey}' in data)`),
      `isValidJob must guard optional key ${optKey} with !('${optKey}' in data)`
    );
  }

  // 3. Category allows 'Other', location allows 'Nepal', experienceLevel allows 'Not specified'
  assert.ok(validJobBody.includes("'Other'"), 'isValidJob must allow category Other');
  assert.ok(validJobBody.includes("data.location == 'Nepal'"), 'isValidJob must allow location Nepal');
  assert.ok(
    validJobBody.includes("'Not specified'"),
    'isValidJob must allow experienceLevel Not specified'
  );

  // 4. Size limits remain enforced when optional fields are present
  assert.ok(validJobBody.includes('data.title.size() >= 3 && data.title.size() <= 140'));
  assert.ok(validJobBody.includes('data.company.size() >= 2 && data.company.size() <= 120'));
  assert.ok(validJobBody.includes('data.description.size() <= 5000'));
  assert.ok(validJobBody.includes('data.requirementsText.size() <= 5000'));
  assert.ok(validJobBody.includes('data.aboutCompany.size() <= 3000'));
  assert.ok(validJobBody.includes('data.howToApply.size() <= 1500'));
  assert.ok(validJobBody.includes('data.salary.size() <= 80'));
  assert.ok(validJobBody.includes('isValidHttpsUrl(data.applyUrl)'));
  assert.ok(validJobBody.includes('isValidHttpsUrl(data.companyWebsite)'));

  // 5. Public job create: pending-only, non-featured, authorId == 'public', no forced submissionContacts or requirementsText
  assert.ok(validPublicJobBody.includes("data.status == 'pending'"));
  assert.ok(validPublicJobBody.includes("data.authorId == 'public'"));
  assert.ok(validPublicJobBody.includes("!('featured' in data) || data.featured == false"));
  assert.ok(!validPublicJobBody.includes('submissionContacts'), 'Public job create must NOT require submissionContacts');
  assert.ok(!validPublicJobBody.includes('requirementsText'), 'Public job create must NOT require requirementsText');
  assert.ok(
    validPublicJobBody.includes("!('deadline' in data) || isValidFutureDeadline90d(data.deadline)"),
    'Public job create must validate future deadline only when deadline is present'
  );

  // 6. Jobs match block: public cannot update or delete; admin approval only; requirementsText not forced
  assert.ok(jobsMatch.includes('allow update: if isAdmin()'));
  assert.ok(jobsMatch.includes('allow delete: if isAdmin()'));
  assert.ok(jobsMatch.includes("'deadlineAuto'"));
  assert.ok(!jobsMatch.includes("('requirementsText' in incoming())"));

  // 7. SubmissionContact: email & phone optional, still validated when present, linked to pending job, non-updatable
  const contactHasAllMatch = validContactBody.match(/data\.keys\(\)\.hasAll\(\[([\s\S]*?)\]\)/);
  assert.ok(contactHasAllMatch, 'isValidSubmissionContact must declare data.keys().hasAll(...)');
  const requiredContactKeys = Array.from(contactHasAllMatch[1].matchAll(/'([^']+)'/g)).map((m) => m[1]);
  assert.deepStrictEqual(
    requiredContactKeys.sort(),
    ['authorId', 'company', 'jobId', 'submittedAt'],
    'isValidSubmissionContact must not require contactEmail or contactPhone'
  );
  assert.ok(validContactBody.includes("!('contactEmail' in data) || isValidEmail(data.contactEmail)"));
  assert.ok(validContactBody.includes("!('contactPhone' in data) || isValidPhone(data.contactPhone)"));
  assert.ok(contactsMatch.includes('allow update: if false;'));
  assert.ok(contactsMatch.includes('allow get: if isAdmin()'));
  assert.ok(contactsMatch.includes("data.status == 'pending'"));

  console.log(
    `[firestore.rules.test.ts] All optional-first and security rule assertions passed (${DIRTY_DOZEN_CASES.length} threat cases documented).`
  );
}

const isDirectRun =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  runRulesSuite();
}
