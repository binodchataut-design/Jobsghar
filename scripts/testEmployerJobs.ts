import assert from 'node:assert/strict';
import { computeExtendedKaamDeadline } from '../src/lib/employerJobs';

const today = '2026-06-01';

// Extends active job deadline by 30 days
assert.equal(computeExtendedKaamDeadline('2026-06-15', today), '2026-07-15');

// Extends expired deadline starting from today (+30 days)
assert.equal(computeExtendedKaamDeadline('2026-05-01', today), '2026-07-01');

// Extends undefined deadline starting from today (+30 days)
assert.equal(computeExtendedKaamDeadline(undefined, today), '2026-07-01');

// Caps deadline at today + 89 days to stay within Firestore 90-day future rule
assert.equal(computeExtendedKaamDeadline('2026-08-20', today), '2026-08-29');

console.log('ALL EMPLOYER JOBS UNIT CHECKS PASSED');
