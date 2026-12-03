/**
 * Phase 0 Security Test Specification for JobsGhar Firestore Rules.
 * Verifies that all adversarial payloads are rejected with PERMISSION_DENIED.
 */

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
    description: 'Public visitors can only create jobs with status == "pending" and featured == false.',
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
    description: 'description (>5000), requirementsText (>5000), and aboutCompany (>3000) limits are enforced.',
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
    name: 'Missing Both applyUrl and howToApply',
    collection: 'jobs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'At least one of applyUrl (https://) or howToApply text must be present.',
  },
  {
    id: 11,
    name: 'Disallowed District or Category',
    collection: 'jobs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Job category must be in the 9 allowed categories and location must be one of Nepal 77 districts.',
  },
  {
    id: 12,
    name: 'Invalid or Over-90-Day Deadline',
    collection: 'jobs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Public job deadlines must be strictly in the future and at most 90 days ahead.',
  },
  {
    id: 13,
    name: 'Orphan Job Without Submission Contact',
    collection: 'jobs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Public job create requires an atomic matching submissionContacts/{jobId} via existsAfter().',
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
