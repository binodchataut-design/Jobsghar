import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  buildSmsVerificationUri,
  formatKaamAuthError,
  KaamAuthError,
  kaamLoginEmail,
  kaamPhoneFromLoginEmail,
  maskKaamPhone,
  normalizeKaamPhone,
  validateKaamPassword,
} from '../kaamAuth';
import { generateQrMatrix } from '../qrSvg';
import worker, { normalizeNepalPhone as workerNormalizePhone } from '../../../workers/kaam-sms-auth/worker.js';

describe('kaamAuth client helpers', () => {
  it('normalizes valid 97/98 Nepal numbers including +977, 00977, leading 0, spaces, and Nepali digits', () => {
    assert.equal(normalizeKaamPhone('9841234567'), '9841234567');
    assert.equal(normalizeKaamPhone('9741234567'), '9741234567');
    assert.equal(normalizeKaamPhone('+977 984-123-4567'), '9841234567');
    assert.equal(normalizeKaamPhone('00977 9801234567'), '9801234567');
    assert.equal(normalizeKaamPhone('09841234567'), '9841234567');
    assert.equal(normalizeKaamPhone('९८४१२३४५६७'), '9841234567');
  });

  it('rejects non-97/98 prefixes, landlines, wrong length, and letters', () => {
    assert.throws(() => normalizeKaamPhone('9611234567'));
    assert.throws(() => normalizeKaamPhone('014412345'));
    assert.throws(() => normalizeKaamPhone('984123456'));
    assert.throws(() => normalizeKaamPhone('98412abc67'));
    assert.throws(() => normalizeKaamPhone(''));
  });

  it('validates passwords with a strict minimum of 8 characters', () => {
    assert.equal(validateKaamPassword('nepal123'), 'nepal123');
    assert.equal(validateKaamPassword('Ram@2026!'), 'Ram@2026!');
    assert.equal(validateKaamPassword('12345678'), '12345678');
    assert.throws(() => validateKaamPassword('1234567'));
    assert.throws(() => validateKaamPassword('short'));
    assert.throws(() => validateKaamPassword('        '));
    assert.throws(() => validateKaamPassword(''));
  });

  it('maps kaam synthetic email, phone mask, and sms: URI', () => {
    assert.equal(kaamLoginEmail('+977 9841234567'), '9841234567@kaam.jobsghar.com');
    assert.equal(kaamPhoneFromLoginEmail('9841234567@kaam.jobsghar.com'), '9841234567');
    assert.equal(kaamPhoneFromLoginEmail('9841234567@id.jobsghar.com'), '');
    assert.equal(maskKaamPhone('9841234567'), '98••••••67');
    assert.equal(
      buildSmsVerificationUri('9800000000', 'JG-4K9P2M'),
      'sms:+9779800000000?&body=JG-4K9P2M'
    );
  });

  it('hides technical errors like VITE_KAAM_WORKER_URL and returns Nepali errors on Nepali screens', () => {
    const cfgErr = new KaamAuthError('VITE_KAAM_WORKER_URL is not configured', {
      code: 'CONFIG_MISSING',
    });
    const enMsg = formatKaamAuthError(cfgErr, 'en');
    const neMsg = formatKaamAuthError(cfgErr, 'ne');
    assert.equal(enMsg, 'Login is not available yet. Please try again soon.');
    assert.ok(!enMsg.includes('VITE_KAAM_WORKER_URL'));
    assert.ok(!neMsg.includes('VITE_KAAM_WORKER_URL'));
    assert.match(neMsg, /[\u0900-\u097F]/);

    const credErr = new KaamAuthError('Mobile number or password is incorrect.', {
      code: 'INVALID_CREDENTIALS',
      remainingAttempts: 3,
    });
    assert.match(formatKaamAuthError(credErr, 'ne'), /३|3/);
    assert.match(formatKaamAuthError(credErr, 'ne'), /[\u0900-\u097F]/);

    const lockErr = new KaamAuthError('Locked', { code: 'LOCKED_OUT', minutesLeft: 12 });
    assert.match(formatKaamAuthError(lockErr, 'ne'), /12/);
    assert.match(formatKaamAuthError(lockErr, 'ne'), /[\u0900-\u097F]/);

    const rawEnglishErr = new Error('Some backend error');
    assert.equal(
      formatKaamAuthError(rawEnglishErr, 'ne', {
        ne: 'लगइन हुन सकेन।',
        en: 'Sign in failed.',
      }),
      'लगइन हुन सकेन।'
    );
  });
});

describe('qrSvg generator', () => {
  it('generates a valid QR matrix with three 7x7 finder corners and SVG path', () => {
    const uri = buildSmsVerificationUri('+9779800000000', 'JG-4K9P2M');
    const qr = generateQrMatrix(uri);
    assert.ok(qr.size >= 25);
    assert.equal(qr.modules.length, qr.size * qr.size);
    assert.ok(qr.svgPath.startsWith('M'));

    // Top-left 7x7 finder outer border must be dark (1) and inner 5x5 ring light (0)
    assert.equal(qr.modules[0], 1);
    assert.equal(qr.modules[6], 1);
    assert.equal(qr.modules[1 * qr.size + 1], 0);
    assert.equal(qr.modules[3 * qr.size + 3], 1);

    // Top-right and bottom-left finder corners
    assert.equal(qr.modules[qr.size - 1], 1);
    assert.equal(qr.modules[(qr.size - 1) * qr.size], 1);
  });
});

describe('Cloudflare Worker auth + password (min 8 chars) flow', () => {
  const { privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
  });

  const PROJECT_ID = 'abstract-design-7wx5p';
  const DB_ID = 'ai-studio-e27afc66-7d15-4809-b3a2-ce4fc3095719';
  const SENDER_KEY = 'test-smsgate-hmac-secret-123456';

  const env = {
    ALLOWED_ORIGINS: 'https://jobsghar.com,http://localhost:3000',
    FIREBASE_PROJECT_ID: PROJECT_ID,
    FIREBASE_DATABASE_ID: DB_ID,
    FIREBASE_WEB_API_KEY: 'test-web-api-key',
    FIREBASE_SERVICE_ACCOUNT_EMAIL: 'kaam-worker@abstract-design-7wx5p.iam.gserviceaccount.com',
    FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY: String(privateKey),
    SMSGATE_WEBHOOK_SIGNING_KEY: SENDER_KEY,
    GATEWAY_PHONE_NUMBER: '+9779800000000',
  };

  let originalFetch: typeof globalThis.fetch;
  let firestoreDocs: Map<string, Record<string, unknown>>;
  let authUsersByEmail: Map<string, { uid: string; email: string; password: string }>;
  let uidCounter = 1;

  function decodeFsVal(v: Record<string, unknown>): unknown {
    if ('nullValue' in v) return null;
    if ('booleanValue' in v) return Boolean(v.booleanValue);
    if ('integerValue' in v) return Number(v.integerValue);
    if ('doubleValue' in v) return Number(v.doubleValue);
    if ('stringValue' in v) return String(v.stringValue);
    return null;
  }

  function encodeFsVal(val: unknown): Record<string, unknown> {
    if (val === null || val === undefined) return { nullValue: null };
    if (typeof val === 'boolean') return { booleanValue: val };
    if (typeof val === 'number') return { integerValue: String(Math.trunc(val)) };
    return { stringValue: String(val) };
  }

  function encodeFsDoc(name: string, obj: Record<string, unknown>) {
    const fields: Record<string, Record<string, unknown>> = {};
    for (const [k, v] of Object.entries(obj)) {
      if (v !== undefined) fields[k] = encodeFsVal(v);
    }
    return { name, fields };
  }

  function decodeFsFields(fields: Record<string, Record<string, unknown>>): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(fields || {})) {
      out[k] = decodeFsVal(v);
    }
    return out;
  }

  async function signWebhookHeaders(rawBody: string, timestampSec: number) {
    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(SENDER_KEY),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );
    const mac = await crypto.subtle.sign(
      'HMAC',
      key,
      new TextEncoder().encode(`${rawBody}${timestampSec}`)
    );
    const sigB64 = Buffer.from(new Uint8Array(mac)).toString('base64');
    return {
      'Content-Type': 'application/json',
      'X-Timestamp': String(timestampSec),
      'X-Signature': sigB64,
    };
  }

  beforeEach(() => {
    originalFetch = globalThis.fetch;
    firestoreDocs = new Map();
    authUsersByEmail = new Map();
    uidCounter = 1;

    const dbPrefix = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${DB_ID}/documents/`;

    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const url = typeof input === 'string' ? input : input.toString();

      if (url === 'https://oauth2.googleapis.com/token') {
        return new Response(
          JSON.stringify({ access_token: 'mock-oauth-token', expires_in: 3600 }),
          { status: 200 }
        );
      }

      if (url.startsWith('https://identitytoolkit.googleapis.com/v1/accounts:signUp')) {
        const body = JSON.parse(String(init?.body || '{}')) as { email: string; password: string };
        if (authUsersByEmail.has(body.email)) {
          return new Response(JSON.stringify({ error: { message: 'EMAIL_EXISTS' } }), { status: 400 });
        }
        const uid = `uid_kaam_${uidCounter++}`;
        authUsersByEmail.set(body.email, { uid, email: body.email, password: body.password });
        return new Response(
          JSON.stringify({ localId: uid, idToken: `id_${uid}`, refreshToken: `ref_${uid}` }),
          { status: 200 }
        );
      }

      if (url.startsWith('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword')) {
        const body = JSON.parse(String(init?.body || '{}')) as { email: string; password: string };
        const user = authUsersByEmail.get(body.email);
        if (!user || user.password !== body.password) {
          return new Response(
            JSON.stringify({ error: { message: 'INVALID_LOGIN_CREDENTIALS' } }),
            { status: 400 }
          );
        }
        return new Response(
          JSON.stringify({
            localId: user.uid,
            idToken: `id_${user.uid}`,
            refreshToken: `ref_${user.uid}`,
          }),
          { status: 200 }
        );
      }

      if (url === `https://identitytoolkit.googleapis.com/v1/projects/${PROJECT_ID}/accounts:update`) {
        const body = JSON.parse(String(init?.body || '{}')) as { localId: string; password: string };
        for (const u of authUsersByEmail.values()) {
          if (u.uid === body.localId) {
            u.password = body.password;
            return new Response(JSON.stringify({ localId: u.uid }), { status: 200 });
          }
        }
        return new Response(JSON.stringify({ error: { message: 'USER_NOT_FOUND' } }), { status: 404 });
      }

      if (url.startsWith(dbPrefix.replace(/\/$/, ''))) {
        if (url.endsWith(':runQuery')) {
          const qBody = JSON.parse(String(init?.body || '{}')) as {
            structuredQuery: {
              from: Array<{ collectionId: string }>;
              where: {
                fieldFilter: { field: { fieldPath: string }; value: Record<string, unknown> };
              };
            };
          };
          const col = qBody.structuredQuery.from[0].collectionId;
          const fieldPath = qBody.structuredQuery.where.fieldFilter.field.fieldPath;
          const targetVal = decodeFsVal(qBody.structuredQuery.where.fieldFilter.value);
          const matches: Array<{ document: Record<string, unknown> }> = [];
          for (const [docKey, obj] of firestoreDocs.entries()) {
            if (docKey.startsWith(`${col}/`) && obj[fieldPath] === targetVal) {
              matches.push({
                document: encodeFsDoc(`projects/${PROJECT_ID}/databases/${DB_ID}/documents/${docKey}`, obj),
              });
            }
          }
          return new Response(JSON.stringify(matches), { status: 200 });
        }

        const rel = url.slice(dbPrefix.length).split('?')[0];
        const method = (init?.method || 'GET').toUpperCase();
        if (method === 'GET') {
          const doc = firestoreDocs.get(rel);
          if (!doc) return new Response(JSON.stringify({ error: { status: 'NOT_FOUND' } }), { status: 404 });
          return new Response(
            JSON.stringify(encodeFsDoc(`projects/${PROJECT_ID}/databases/${DB_ID}/documents/${rel}`, doc)),
            { status: 200 }
          );
        }
        if (method === 'PATCH') {
          const body = JSON.parse(String(init?.body || '{}')) as {
            fields: Record<string, Record<string, unknown>>;
          };
          const decoded = decodeFsFields(body.fields);
          const prev = firestoreDocs.get(rel) || {};
          const next = url.includes('updateMask.fieldPaths=') ? { ...prev, ...decoded } : decoded;
          firestoreDocs.set(rel, next);
          return new Response(
            JSON.stringify(encodeFsDoc(`projects/${PROJECT_ID}/databases/${DB_ID}/documents/${rel}`, next)),
            { status: 200 }
          );
        }
      }

      throw new Error(`Unexpected fetch URL in worker test: ${url}`);
    }) as typeof globalThis.fetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('matches phone normalization helper and rejects disallowed CORS origins', async () => {
    assert.equal(workerNormalizePhone('+977-9801234567'), '9801234567');
    assert.equal(workerNormalizePhone('9612345678'), null);

    const res = await worker.fetch(
      new Request('https://auth.jobsghar.com/api/kaam/request-code', {
        method: 'POST',
        headers: { Origin: 'https://evil.example.com', 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: '9841234567', purpose: 'signup' }),
      }),
      env
    );
    assert.equal(res.status, 403);
  });

  it('verifies Reverse SMS HMAC webhook, completes signup, enforces PIN lockout, and resets PIN', async () => {
    // 1. Request SMS verification code
    const reqCodeRes = await worker.fetch(
      new Request('https://auth.jobsghar.com/api/kaam/request-code', {
        method: 'POST',
        headers: { Origin: 'https://jobsghar.com', 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: '9841234567', purpose: 'signup', role: 'employee' }),
      }),
      env
    );
    assert.equal(reqCodeRes.status, 200);
    const reqCodeData = (await reqCodeRes.json()) as {
      sessionId: string;
      pollToken: string;
      code: string;
    };
    assert.match(reqCodeData.code, /^JG-[2-9A-HJ-NP-Z]{6}$/);

    // 2. Poll with invalid token must fail 403; valid token returns pending
    const badPoll = await worker.fetch(
      new Request(
        `https://auth.jobsghar.com/api/kaam/session-status?sessionId=${reqCodeData.sessionId}&pollToken=${'a'.repeat(48)}`,
        { method: 'GET', headers: { Origin: 'https://jobsghar.com' } }
      ),
      env
    );
    assert.equal(badPoll.status, 403);

    // 3. Webhook rejects bad signature and stale timestamp
    const webhookBody = JSON.stringify({
      event: 'sms:received',
      payload: {
        sender: '+9779841234567',
        message: reqCodeData.code,
        messageId: 'msg-signup-1',
      },
    });
    const badSigRes = await worker.fetch(
      new Request('https://auth.jobsghar.com/api/webhooks/smsgate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Timestamp': String(Math.floor(Date.now() / 1000)),
          'X-Signature': 'invalid',
        },
        body: webhookBody,
      }),
      env
    );
    assert.equal(badSigRes.status, 401);

    const staleTs = Math.floor(Date.now() / 1000) - 600;
    const staleRes = await worker.fetch(
      new Request('https://auth.jobsghar.com/api/webhooks/smsgate', {
        method: 'POST',
        headers: await signWebhookHeaders(webhookBody, staleTs),
        body: webhookBody,
      }),
      env
    );
    assert.equal(staleRes.status, 401);

    // 4. Valid HMAC webhook marks session verified, duplicate webhook is ignored
    const nowTs = Math.floor(Date.now() / 1000);
    const okWebhookRes = await worker.fetch(
      new Request('https://auth.jobsghar.com/api/webhooks/smsgate', {
        method: 'POST',
        headers: await signWebhookHeaders(webhookBody, nowTs),
        body: webhookBody,
      }),
      env
    );
    assert.equal(okWebhookRes.status, 200);
    assert.equal(((await okWebhookRes.json()) as { matched?: boolean }).matched, true);

    const dupWebhookRes = await worker.fetch(
      new Request('https://auth.jobsghar.com/api/webhooks/smsgate', {
        method: 'POST',
        headers: await signWebhookHeaders(webhookBody, nowTs),
        body: webhookBody,
      }),
      env
    );
    assert.equal(((await dupWebhookRes.json()) as { duplicate?: boolean }).duplicate, true);

    // 5. Short password (<8 chars) is rejected; valid 8+ char password completes signup
    const shortSignupRes = await worker.fetch(
      new Request('https://auth.jobsghar.com/api/kaam/complete-signup', {
        method: 'POST',
        headers: { Origin: 'https://jobsghar.com', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: reqCodeData.sessionId,
          pollToken: reqCodeData.pollToken,
          password: 'short',
          role: 'employee',
          name: 'Ram Thapa',
        }),
      }),
      env
    );
    assert.equal(shortSignupRes.status, 400);

    const signupRes = await worker.fetch(
      new Request('https://auth.jobsghar.com/api/kaam/complete-signup', {
        method: 'POST',
        headers: { Origin: 'https://jobsghar.com', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: reqCodeData.sessionId,
          pollToken: reqCodeData.pollToken,
          password: 'NepalPassword123',
          role: 'employee',
          name: 'Ram Thapa',
        }),
      }),
      env
    );
    assert.equal(signupRes.status, 200);
    const signupJson = (await signupRes.json()) as { uid: string; role: string; phone: string };
    assert.equal(signupJson.role, 'employee');
    assert.equal(signupJson.phone, '9841234567');
    assert.ok(firestoreDocs.has(`kaam_users/${signupJson.uid}`));
    assert.ok(firestoreDocs.has('kaam_phones/9841234567'));

    // 6. Five wrong password logins lock out the account
    for (let i = 1; i <= 5; i++) {
      const failLogin = await worker.fetch(
        new Request('https://auth.jobsghar.com/api/kaam/login', {
          method: 'POST',
          headers: { Origin: 'https://jobsghar.com', 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: '9841234567', password: 'WrongPassword1' }),
        }),
        env
      );
      if (i < 5) {
        assert.equal(failLogin.status, 401);
        const d = (await failLogin.json()) as { remainingAttempts: number };
        assert.equal(d.remainingAttempts, 5 - i);
      } else {
        assert.equal(failLogin.status, 429);
        const d = (await failLogin.json()) as { code: string };
        assert.equal(d.code, 'LOCKED_OUT');
      }
    }

    // Even valid password is blocked while locked out
    const lockedRes = await worker.fetch(
      new Request('https://auth.jobsghar.com/api/kaam/login', {
        method: 'POST',
        headers: { Origin: 'https://jobsghar.com', 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: '9841234567', password: 'NepalPassword123' }),
      }),
      env
    );
    assert.equal(lockedRes.status, 429);

    // 7. Reset password clears lockout and updates password
    const resetReq = await worker.fetch(
      new Request('https://auth.jobsghar.com/api/kaam/request-code', {
        method: 'POST',
        headers: { Origin: 'https://jobsghar.com', 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: '9841234567', purpose: 'reset' }),
      }),
      env
    );
    assert.equal(resetReq.status, 200);
    const resetData = (await resetReq.json()) as {
      sessionId: string;
      pollToken: string;
      code: string;
    };
    assert.match(resetData.code, /^JG-R[2-9A-HJ-NP-Z]{5}$/);

    const resetHookBody = JSON.stringify({
      event: 'sms:received',
      payload: { sender: '9841234567', message: resetData.code, messageId: 'msg-reset-1' },
    });
    const resetHookRes = await worker.fetch(
      new Request('https://auth.jobsghar.com/api/webhooks/smsgate', {
        method: 'POST',
        headers: await signWebhookHeaders(resetHookBody, nowTs),
        body: resetHookBody,
      }),
      env
    );
    assert.equal(((await resetHookRes.json()) as { matched?: boolean }).matched, true);

    const completeReset = await worker.fetch(
      new Request('https://auth.jobsghar.com/api/kaam/complete-reset', {
        method: 'POST',
        headers: { Origin: 'https://jobsghar.com', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: resetData.sessionId,
          pollToken: resetData.pollToken,
          newPassword: 'KathmanduNew99',
        }),
      }),
      env
    );
    assert.equal(completeReset.status, 200);

    // Login with new password succeeds immediately
    const okLogin = await worker.fetch(
      new Request('https://auth.jobsghar.com/api/kaam/login', {
        method: 'POST',
        headers: { Origin: 'https://jobsghar.com', 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: '9841234567', password: 'KathmanduNew99' }),
      }),
      env
    );
    assert.equal(okLogin.status, 200);
    const loginJson = (await okLogin.json()) as { uid: string; name: string; role: string };
    assert.equal(loginJson.name, 'Ram Thapa');
    assert.equal(loginJson.role, 'employee');
  });

  it('enforces 3 SMS code requests per hour per phone rate limit', async () => {
    for (let i = 1; i <= 3; i++) {
      const ok = await worker.fetch(
        new Request('https://auth.jobsghar.com/api/kaam/request-code', {
          method: 'POST',
          headers: { Origin: 'http://localhost:3000', 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: '9741234567', purpose: 'signup', role: 'employer' }),
        }),
        env
      );
      assert.equal(ok.status, 200);
    }
    const fourth = await worker.fetch(
      new Request('https://auth.jobsghar.com/api/kaam/request-code', {
        method: 'POST',
        headers: { Origin: 'http://localhost:3000', 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: '9741234567', purpose: 'signup', role: 'employer' }),
      }),
      env
    );
    assert.equal(fourth.status, 429);
    assert.equal(((await fourth.json()) as { code: string }).code, 'RATE_LIMITED');
  });
});
