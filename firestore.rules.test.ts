/**
 * Phase 0 Security Test Specification for JobsGhar Firestore Rules.
 * Verifies that all adversarial payloads are rejected with PERMISSION_DENIED.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: 'jobs' | 'tenders' | 'logos' | 'submissionContacts' | 'admins';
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
];
