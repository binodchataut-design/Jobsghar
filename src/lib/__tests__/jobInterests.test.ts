import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DAILY_INTEREST_LIMIT,
  buildInterestCounterId,
  buildInterestId,
  canSaveContactFlags,
  contactModeToFlags,
  flagsToContactMode,
  getNepalDateKey,
  isDailyInterestCapReached,
  normalizeNepalMobile10,
  toNepaliDigits,
  validateInterestInput,
} from '../interestHelpers.ts';

describe('normalizeNepalMobile10', () => {
  it('accepts 96/97/98 10-digit numbers with optional +977, 977, 0, spaces, or dashes', () => {
    assert.equal(normalizeNepalMobile10('9841234567'), '9841234567');
    assert.equal(normalizeNepalMobile10('+977 9841-234567'), '9841234567');
    assert.equal(normalizeNepalMobile10('9779712345678'), '9712345678');
    assert.equal(normalizeNepalMobile10('09612345678'), '9612345678');
  });

  it('rejects landlines, short numbers, and non-Nepal prefixes', () => {
    assert.equal(normalizeNepalMobile10('014123456'), null);
    assert.equal(normalizeNepalMobile10('98412345'), null);
    assert.equal(normalizeNepalMobile10('9512345678'), null);
    assert.equal(normalizeNepalMobile10(''), null);
  });
});

describe('validateInterestInput', () => {
  it('validates a complete worker interest submission', () => {
    const res = validateInterestInput({
      name: '  रमेश  ',
      phone: '+977-9841234567',
      district: 'Kathmandu',
      bestTime: 'morning',
      consent: true,
    });
    assert.deepEqual(res, {
      ok: true,
      data: {
        name: 'रमेश',
        phone: '9841234567',
        district: 'Kathmandu',
        bestTime: 'morning',
        consent: true,
      },
    });
  });

  it('rejects short/long names, invalid phones, unknown districts, invalid bestTime, or missing consent', () => {
    assert.deepEqual(
      validateInterestInput({
        name: 'A',
        phone: '9841234567',
        district: 'Kathmandu',
        bestTime: 'any',
        consent: true,
      }),
      { ok: false, errorKey: 'name' }
    );
    assert.deepEqual(
      validateInterestInput({
        name: 'Sita',
        phone: '014445566',
        district: 'Kathmandu',
        bestTime: 'any',
        consent: true,
      }),
      { ok: false, errorKey: 'phone' }
    );
    assert.deepEqual(
      validateInterestInput({
        name: 'Sita',
        phone: '9841234567',
        district: 'InvalidDistrict',
        bestTime: 'any',
        consent: true,
      }),
      { ok: false, errorKey: 'district' }
    );
    assert.deepEqual(
      validateInterestInput({
        name: 'Sita',
        phone: '9841234567',
        district: 'Kathmandu',
        bestTime: 'midnight',
        consent: true,
      }),
      { ok: false, errorKey: 'bestTime' }
    );
    assert.deepEqual(
      validateInterestInput({
        name: 'Sita',
        phone: '9841234567',
        district: 'Kathmandu',
        bestTime: 'evening',
        consent: false,
      }),
      { ok: false, errorKey: 'consent' }
    );
  });
});

describe('Nepal date key and ID builders', () => {
  it('switches Nepal date key cleanly at 23:59 -> 00:00 NPT (UTC+05:45)', () => {
    // 2026-06-15 23:59:00 NPT = 2026-06-15 18:14:00 UTC
    const beforeMidnightNpt = Date.UTC(2026, 5, 15, 18, 14, 0);
    // 2026-06-16 00:00:00 NPT = 2026-06-15 18:15:00 UTC
    const atMidnightNpt = Date.UTC(2026, 5, 15, 18, 15, 0);

    assert.equal(getNepalDateKey(beforeMidnightNpt), '20260615');
    assert.equal(getNepalDateKey(atMidnightNpt), '20260616');
    assert.equal(
      buildInterestCounterId('worker123', beforeMidnightNpt),
      'worker123_20260615'
    );
    assert.equal(
      buildInterestCounterId('worker123', atMidnightNpt),
      'worker123_20260616'
    );
  });

  it('builds deterministic interest ID', () => {
    assert.equal(buildInterestId('w1', 'j1'), 'w1_j1');
  });
});

describe('daily interest cap helper', () => {
  it('enforces max 10 interests per Nepal day', () => {
    assert.equal(DAILY_INTEREST_LIMIT, 10);
    assert.equal(isDailyInterestCapReached(0), false);
    assert.equal(isDailyInterestCapReached(9), false);
    assert.equal(isDailyInterestCapReached(10), true);
    assert.equal(isDailyInterestCapReached(11), true);
  });
});

describe('contact mode presets and all-off guard', () => {
  it('maps presets to flags and back consistently', () => {
    const allFlags = contactModeToFlags('all');
    assert.deepEqual(allFlags, {
      contactCall: true,
      contactWhatsapp: true,
      acceptInterest: true,
    });
    assert.equal(flagsToContactMode(allFlags), 'all');

    const interestOnly = contactModeToFlags('interest_only');
    assert.deepEqual(interestOnly, {
      contactCall: false,
      contactWhatsapp: false,
      acceptInterest: true,
    });
    assert.equal(flagsToContactMode(interestOnly), 'interest_only');

    const directOnly = contactModeToFlags('direct_only', {
      contactCall: true,
      contactWhatsapp: false,
    });
    assert.deepEqual(directOnly, {
      contactCall: true,
      contactWhatsapp: false,
      acceptInterest: false,
    });
    assert.equal(flagsToContactMode(directOnly), 'direct_only');
  });

  it('prevents saving when all three channels are off', () => {
    assert.equal(
      canSaveContactFlags({
        contactCall: false,
        contactWhatsapp: false,
        acceptInterest: false,
      }),
      false
    );
    assert.equal(
      canSaveContactFlags({
        contactCall: false,
        contactWhatsapp: false,
        acceptInterest: true,
      }),
      true
    );
    assert.equal(
      canSaveContactFlags({
        contactCall: true,
        contactWhatsapp: false,
        acceptInterest: false,
      }),
      true
    );
  });

  it('formats Nepali digits', () => {
    assert.equal(toNepaliDigits(3), '३');
    assert.equal(toNepaliDigits(10), '१०');
  });
});
