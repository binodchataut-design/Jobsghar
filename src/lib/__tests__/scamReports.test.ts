import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  SCAM_CHECKER_ITEM_IDS,
  SCAM_REPORT_REASONS,
  evaluateScamRisk,
  isValidScamReportReason,
  validateScamReportInput,
} from '../scamReports.ts';

describe('evaluateScamRisk', () => {
  it('returns low for 0 ticks, medium for 1 tick, and high for 2+ ticks', () => {
    assert.equal(evaluateScamRisk(0), 'low');
    assert.equal(evaluateScamRisk(-2), 'low');
    assert.equal(evaluateScamRisk(1), 'medium');
    assert.equal(evaluateScamRisk(2), 'high');
    assert.equal(evaluateScamRisk(SCAM_CHECKER_ITEM_IDS.length), 'high');
  });

  it('has 8 to 10 checklist items', () => {
    assert.ok(SCAM_CHECKER_ITEM_IDS.length >= 8 && SCAM_CHECKER_ITEM_IDS.length <= 10);
  });
});

describe('scam report reason and field validation', () => {
  it('accepts all documented reasons and rejects unknown reasons', () => {
    for (const reason of SCAM_REPORT_REASONS) {
      assert.equal(isValidScamReportReason(reason), true);
    }
    assert.equal(isValidScamReportReason('spam'), false);
    assert.equal(isValidScamReportReason(''), false);
    assert.equal(isValidScamReportReason(null), false);
  });

  it('validates a complete valid report payload', () => {
    const res = validateScamReportInput({
      jobId: 'job-123',
      jobTitle: 'Cook needed - Kathmandu',
      company: 'Himalayan Cafe',
      section: 'kaam',
      reason: 'asked_money',
      details: 'Asked for NPR 2000 registration fee.',
      reporterPhone: '9841234567',
    });

    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.payload.jobId, 'job-123');
      assert.equal(res.payload.section, 'kaam');
      assert.equal(res.payload.reason, 'asked_money');
    }
  });

  it('rejects missing title, invalid section, and over-length fields', () => {
    const missingTitle = validateScamReportInput({
      jobTitle: '   ',
      company: 'ABC',
      section: 'jobs',
      reason: 'fake_company',
    });
    assert.deepEqual(missingTitle, { ok: false, errorKey: 'missing_title' });

    const badSection = validateScamReportInput({
      jobTitle: 'Accountant',
      company: 'ABC',
      section: 'tenders' as 'jobs',
      reason: 'other',
    });
    assert.deepEqual(badSection, { ok: false, errorKey: 'invalid_section' });

    const longDetails = validateScamReportInput({
      jobTitle: 'Accountant',
      company: 'ABC',
      section: 'jobs',
      reason: 'advance_fee',
      details: 'x'.repeat(501),
    });
    assert.deepEqual(longDetails, { ok: false, errorKey: 'details_too_long' });

    const longPhone = validateScamReportInput({
      jobTitle: 'Accountant',
      company: 'ABC',
      section: 'jobs',
      reason: 'foreign_job_fee',
      reporterPhone: '9'.repeat(21),
    });
    assert.deepEqual(longPhone, { ok: false, errorKey: 'phone_too_long' });

    const longJobId = validateScamReportInput({
      jobId: 'a'.repeat(129),
      jobTitle: 'Accountant',
      company: 'ABC',
      section: 'jobs',
      reason: 'wrong_details',
    });
    assert.deepEqual(longJobId, { ok: false, errorKey: 'job_id_too_long' });
  });
});
