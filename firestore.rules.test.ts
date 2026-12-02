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
    name: 'Guessable Public Job ID',
    collection: 'jobs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Public job submissions require random non-guessable IDs (>= 20 chars) matching ^[a-zA-Z0-9_-]+$.',
  },
  {
    id: 8,
    name: 'Oversized Description Bomb',
    collection: 'jobs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Descriptions exceeding 5000 characters are rejected.',
  },
  {
    id: 9,
    name: 'Disallowed District or Category',
    collection: 'jobs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Job category must be in the 9 allowed categories and location must be one of Nepal 77 districts.',
  },
  {
    id: 10,
    name: 'Invalid or Over-90-Day Deadline',
    collection: 'jobs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Public job deadlines must be strictly in the future and at most 90 days ahead.',
  },
  {
    id: 11,
    name: 'Orphan Job Without Submission Contact',
    collection: 'jobs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Public job create requires an atomic matching submissionContacts/{jobId} via existsAfter().',
  },
  {
    id: 12,
    name: 'Orphan Submission Contact Without Pending Job',
    collection: 'submissionContacts',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'submissionContacts create requires an atomic pending job via existsAfter()/getAfter().',
  },
  {
    id: 13,
    name: 'Shadow Field Injection',
    collection: 'jobs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Extra keys outside allowlist are rejected by hasOnly().',
  },
  {
    id: 14,
    name: 'Author Identity Spoofing on Public Submit',
    collection: 'jobs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Public job submissions must set authorId == "public" and cannot spoof an admin UID.',
  },
  {
    id: 15,
    name: 'Visitor Update or Delete of Pending Job',
    collection: 'jobs',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'Only verified admins can update, approve, or delete jobs.',
  },
  {
    id: 16,
    name: 'Unlinked Public Logo Upload',
    collection: 'logos',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Public logo creation must link via jobId to an atomic pending job whose logoUrl matches /logo/{logoId}.',
  },
  {
    id: 17,
    name: 'Oversized or Non-Image Logo Payload',
    collection: 'logos',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Logos exceeding 30720 bytes or lacking valid raster dataUrl/base64 are rejected.',
  },
  {
    id: 18,
    name: 'Unauthenticated Logo List Scrape',
    collection: 'logos',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    description: 'Public visitors cannot list the logos collection.',
  },
  {
    id: 19,
    name: 'Unfiltered Tender List Scrape',
    collection: 'tenders',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    description: 'List query on tenders without status == published fails for visitors.',
  },
  {
    id: 20,
    name: 'Self-Assigned Admin Escalation',
    collection: 'admins',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'No client writes allowed to /admins.',
  },
];
