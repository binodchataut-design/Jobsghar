import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { employerLoginEmail, employerPhoneFromLoginEmail } from '../employerProfile';

describe('employerLoginEmail', () => {
  it('accepts valid 10-digit 96/97/98 Nepal mobile numbers', () => {
    assert.equal(employerLoginEmail('9841234567'), '9841234567@id.jobsghar.com');
    assert.equal(employerLoginEmail('9741234567'), '9741234567@id.jobsghar.com');
    assert.equal(employerLoginEmail('9611234567'), '9611234567@id.jobsghar.com');
  });

  it('normalizes spaces, +977, leading 0, and dashes', () => {
    assert.equal(employerLoginEmail('+977 984-123-4567'), '9841234567@id.jobsghar.com');
    assert.equal(employerLoginEmail('977 9841234567'), '9841234567@id.jobsghar.com');
    assert.equal(employerLoginEmail('09841234567'), '9841234567@id.jobsghar.com');
    assert.equal(employerLoginEmail('984 123 4567'), '9841234567@id.jobsghar.com');
  });

  it('rejects too short, wrong prefix (starts with 5), or letters', () => {
    assert.throws(() => employerLoginEmail('98412345'));
    assert.throws(() => employerLoginEmail('5841234567'));
    assert.throws(() => employerLoginEmail('98412abc67'));
    assert.throws(() => employerLoginEmail('9841234567abc'));
    assert.throws(() => employerLoginEmail(''));
  });

  it('extracts mobile number back from login email', () => {
    assert.equal(employerPhoneFromLoginEmail('9841234567@id.jobsghar.com'), '9841234567');
    assert.equal(employerPhoneFromLoginEmail('admin@gmail.com'), '');
  });
});
