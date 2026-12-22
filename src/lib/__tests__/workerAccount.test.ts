import assert from 'node:assert/strict';
import {
  isEmployerAccountUser,
  isWorkerAccountUser,
  mapWorkerAuthError,
  maskWorkerPhone,
  workerLoginEmail,
  workerPhoneFromLoginEmail,
  type AuthUserLike,
} from '../workerAccount';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`  PASS  ${name}`);
}

console.log('Running workerAccount unit tests...');

test('workerLoginEmail normalizes valid Nepal mobile numbers to @worker.id.jobsghar.com', () => {
  assert.equal(workerLoginEmail('9841234567'), '9841234567@worker.id.jobsghar.com');
  assert.equal(workerLoginEmail('9741234567'), '9741234567@worker.id.jobsghar.com');
  assert.equal(workerLoginEmail('9612345678'), '9612345678@worker.id.jobsghar.com');
  assert.equal(workerLoginEmail('+977 984-123-4567'), '9841234567@worker.id.jobsghar.com');
  assert.equal(workerLoginEmail('09841234567'), '9841234567@worker.id.jobsghar.com');
  assert.equal(workerLoginEmail('९८४१२३४५६७'), '9841234567@worker.id.jobsghar.com');
});

test('workerLoginEmail rejects invalid or non-mobile numbers', () => {
  assert.throws(() => workerLoginEmail(''));
  assert.throws(() => workerLoginEmail('014445556'));
  assert.throws(() => workerLoginEmail('9512345678'));
  assert.throws(() => workerLoginEmail('984123456'));
  assert.throws(() => workerLoginEmail('98412345678'));
  assert.throws(() => workerLoginEmail('abc9841234'));
});

test('isWorkerAccountUser and isEmployerAccountUser classify full auth user matrix', () => {
  const anonNoEmail: AuthUserLike = { isAnonymous: true, email: null };
  const anonWithEmail: AuthUserLike = {
    isAnonymous: true,
    email: '9841234567@worker.id.jobsghar.com',
  };
  const workerUser: AuthUserLike = {
    isAnonymous: false,
    email: '9841234567@worker.id.jobsghar.com',
  };
  const workerUserUpper: AuthUserLike = {
    isAnonymous: false,
    email: '9841234567@WORKER.ID.JOBSGHAR.COM',
  };
  const employerUser: AuthUserLike = {
    isAnonymous: false,
    email: '9841234567@id.jobsghar.com',
  };
  const adminGoogleUser: AuthUserLike = {
    isAnonymous: false,
    email: 'admin@gmail.com',
  };

  // null / undefined
  assert.equal(isWorkerAccountUser(null), false);
  assert.equal(isEmployerAccountUser(null), false);
  assert.equal(isWorkerAccountUser(undefined), false);
  assert.equal(isEmployerAccountUser(undefined), false);

  // anonymous
  assert.equal(isWorkerAccountUser(anonNoEmail), false);
  assert.equal(isEmployerAccountUser(anonNoEmail), false);
  assert.equal(isWorkerAccountUser(anonWithEmail), false);
  assert.equal(isEmployerAccountUser(anonWithEmail), false);

  // worker email
  assert.equal(isWorkerAccountUser(workerUser), true);
  assert.equal(isEmployerAccountUser(workerUser), false);
  assert.equal(isWorkerAccountUser(workerUserUpper), true);
  assert.equal(isEmployerAccountUser(workerUserUpper), false);

  // employer email (@id.jobsghar.com)
  assert.equal(isWorkerAccountUser(employerUser), false);
  assert.equal(isEmployerAccountUser(employerUser), true);

  // admin Google user
  assert.equal(isWorkerAccountUser(adminGoogleUser), false);
  assert.equal(isEmployerAccountUser(adminGoogleUser), true);
});

test('workerPhoneFromLoginEmail and maskWorkerPhone format masked phone cleanly', () => {
  assert.equal(workerPhoneFromLoginEmail('9812345623@worker.id.jobsghar.com'), '9812345623');
  assert.equal(workerPhoneFromLoginEmail('9812345623@id.jobsghar.com'), '');
  assert.equal(maskWorkerPhone('9812345623'), '98XXXXXX23');
});

test('mapWorkerAuthError returns Nepali messages for key auth error codes', () => {
  assert.equal(
    mapWorkerAuthError({ code: 'auth/email-already-in-use' }, 'ne'),
    'यो नम्बरमा खाता छ, लगइन गर्नुहोस्'
  );
  assert.ok(mapWorkerAuthError({ code: 'auth/weak-password' }, 'ne').includes('८'));
  assert.ok(mapWorkerAuthError({ code: 'auth/network-request-failed' }, 'ne').length > 0);
  assert.ok(mapWorkerAuthError({ code: 'auth/too-many-requests' }, 'ne').length > 0);
  assert.ok(mapWorkerAuthError({ code: 'auth/credential-already-in-use' }, 'ne').length > 0);
});

console.log(`\n${passed} workerAccount tests passed.`);
