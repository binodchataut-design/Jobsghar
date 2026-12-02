/**
 * Phase 0 Security Test Specification for JobsGhar Firestore Rules.
 * Verifies that all adversarial payloads are rejected with PERMISSION_DENIED.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: 'jobs' | 'tenders' | 'logos' | 'admins';
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  description: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Job Creation',
    collection: 'jobs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Visitors cannot create job listings.',
  },
  {
    id: 2,
    name: 'Unverified Admin Email Spoof',
    collection: 'jobs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Requires request.auth.token.email_verified == true.',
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
    name: 'Unfiltered Tender List Scrape',
    collection: 'tenders',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    description: 'List query without status == published filter fails.',
  },
  {
    id: 5,
    name: 'Shadow Field Injection',
    collection: 'jobs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Extra keys outside allowlist are rejected by hasOnly().',
  },
  {
    id: 6,
    name: 'Document ID Poisoning',
    collection: 'jobs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Invalid characters or oversized IDs rejected by isValidId().',
  },
  {
    id: 7,
    name: 'Oversized Description Bomb',
    collection: 'tenders',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Strings exceeding maxLength 5000 are rejected.',
  },
  {
    id: 8,
    name: 'Array Element Poisoning',
    collection: 'jobs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Non-string or >25 requirements items are rejected.',
  },
  {
    id: 9,
    name: 'Author Identity Spoofing',
    collection: 'jobs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'authorId must equal request.auth.uid on create.',
  },
  {
    id: 10,
    name: 'Immortal Field Mutation',
    collection: 'tenders',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'createdAt and authorId cannot change on update.',
  },
  {
    id: 11,
    name: 'Client Timestamp Forgery',
    collection: 'jobs',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'updatedAt must equal request.time.',
  },
  {
    id: 12,
    name: 'Self-Assigned Admin Escalation',
    collection: 'admins',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'No client writes allowed to /admins.',
  },
  {
    id: 13,
    name: 'Unsafe Job logoUrl Scheme',
    collection: 'jobs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'logoUrl must match /logo/<id> or https?://; javascript: and data: are rejected.',
  },
  {
    id: 14,
    name: 'Unauthenticated Logo Upload',
    collection: 'logos',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Only verified admins can write to /logos.',
  },
  {
    id: 15,
    name: 'Oversized Logo Payload (>30 KB)',
    collection: 'logos',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Logos exceeding 30720 bytes or 45000 base64 chars are rejected.',
  },
  {
    id: 16,
    name: 'Invalid Logo Content Type',
    collection: 'logos',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Non-raster types like image/svg+xml are rejected.',
  },
  {
    id: 17,
    name: 'Unauthenticated Logo List Scrape',
    collection: 'logos',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    description: 'Public visitors can get a logo by ID, not list the logos collection.',
  },
];
