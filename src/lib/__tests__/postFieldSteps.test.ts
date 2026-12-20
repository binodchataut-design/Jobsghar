import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getInitialPostStep,
  getNextPostStep,
  getPrevPostStep,
  resolveEmployerSubmitPlan,
} from '../postFieldStepHelpers.ts';

describe('PostFieldJobPage 3-step navigation', () => {
  it('starts at Step 1 for signed-out or unprofiled employers, and skips Step 1 when signed in with profile', () => {
    assert.equal(getInitialPostStep(false), 1);
    assert.equal(getInitialPostStep(true), 2);
  });

  it('navigates forward and backward without returning to hidden Step 1 when signed in', () => {
    assert.equal(getNextPostStep(1), 2);
    assert.equal(getNextPostStep(2), 3);
    assert.equal(getPrevPostStep(3, false), 2);
    assert.equal(getPrevPostStep(2, false), 1);
    assert.equal(getPrevPostStep(3, true), 2);
    assert.equal(getPrevPostStep(2, true), 2);
  });
});

describe('resolveEmployerSubmitPlan', () => {
  it('creates auth + unverified profile + pending job for signed-out employer', () => {
    assert.deepEqual(resolveEmployerSubmitPlan({ hasUser: false, profile: null }), {
      needsAuthAccount: true,
      needsEmployerProfileDoc: true,
      targetJobStatus: 'pending',
    });
  });

  it('skips auth/profile creation and submits pending job for signed-in unverified employer', () => {
    assert.deepEqual(
      resolveEmployerSubmitPlan({ hasUser: true, profile: { verified: false } }),
      {
        needsAuthAccount: false,
        needsEmployerProfileDoc: false,
        targetJobStatus: 'pending',
      }
    );
  });

  it('skips auth/profile creation and submits published job for signed-in verified employer', () => {
    assert.deepEqual(
      resolveEmployerSubmitPlan({ hasUser: true, profile: { verified: true } }),
      {
        needsAuthAccount: false,
        needsEmployerProfileDoc: false,
        targetJobStatus: 'published',
      }
    );
  });
});
