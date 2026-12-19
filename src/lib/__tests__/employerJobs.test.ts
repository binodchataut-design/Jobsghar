import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { doesEmployerJobEditRequireReview } from '../employerJobs.ts';
import {
  isValidEmployerPan,
  normalizeEmployerPan,
  normalizeEmployerPhone,
} from '../employerProfile.ts';

describe('doesEmployerJobEditRequireReview', () => {
  it('requires re-review when title or description changes', () => {
    assert.equal(doesEmployerJobEditRequireReview({ title: true }), true);
    assert.equal(doesEmployerJobEditRequireReview({ description: true }), true);
    assert.equal(
      doesEmployerJobEditRequireReview({ title: true, description: true }),
      true
    );
  });

  it('does not require re-review when only contact toggles, deadline, or closing change', () => {
    assert.equal(doesEmployerJobEditRequireReview({ contactCall: true }), false);
    assert.equal(doesEmployerJobEditRequireReview({ contactWhatsapp: true }), false);
    assert.equal(doesEmployerJobEditRequireReview({ deadline: true }), false);
    assert.equal(doesEmployerJobEditRequireReview({ status: 'closed' }), false);
    assert.equal(doesEmployerJobEditRequireReview({}), false);
  });
});

describe('employer normalization helpers reuse', () => {
  it('normalizes Nepal digits in PAN and validates 9-digit PAN', () => {
    assert.equal(normalizeEmployerPan('१२३४५६७८९'), '123456789');
    assert.equal(isValidEmployerPan('123456789'), true);
    assert.equal(isValidEmployerPan('12345'), false);
  });

  it('normalizes employer phone numbers with Nepal digits and spaces', () => {
    assert.deepEqual(normalizeEmployerPhone('९८४१२३४५६७'), {
      valid: true,
      formatted: '9841234567',
    });
    assert.deepEqual(normalizeEmployerPhone('123'), {
      valid: false,
      formatted: '',
    });
  });
});
