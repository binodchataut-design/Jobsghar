/**
 * JobsGhar Kaam — Reverse SMS + 6-digit PIN Authentication Worker
 *
 * Standalone Cloudflare Worker (zero npm dependencies, standard Web Fetch + crypto.subtle).
 * Target: Firebase Spark (free plan) + Cloudflare Workers (free plan, < 10ms CPU).
 *
 * Target Firebase Project: abstract-design-7wx5p
 * Target Named Firestore Database: ai-studio-e27afc66-7d15-4809-b3a2-ce4fc3095719
 */

const TEXT_ENCODER = new TextEncoder();
const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; // Unambiguous uppercase (no 0/O, 1/I/L)
const SESSION_TTL_MS = 5 * 60 * 1000; // 5 minutes
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000; // 1 hour
const RATE_LIMIT_MAX_REQUESTS = 3;
const LOCKOUT_MAX_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes
const WEBHOOK_TIMESTAMP_TOLERANCE_SEC = 300; // ±5 minutes
const KAAM_EMAIL_DOMAIN = '@kaam.jobsghar.com';

const NEPALI_DIGIT_MAP = {
  '०': '0',
  '१': '1',
  '२': '2',
  '३': '3',
  '४': '4',
  '५': '5',
  '६': '6',
  '७': '7',
  '८': '8',
  '९': '9',
};

// Module-scoped cache for Google OAuth2 Service Account access token (~50 min cache)
let cachedToken = null; // { accessToken: string, expiresAtMs: number, email: string }

function jsonResponse(body, status = 200, corsHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...corsHeaders,
    },
  });
}

function parseAllowedOrigins(env) {
  return String(env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

function buildCorsHeaders(request, env) {
  const origin = (request.headers.get('Origin') || '').trim().replace(/\/+$/, '');
  const allowed = parseAllowedOrigins(env);
  if (!origin || !allowed.includes(origin)) {
    return null;
  }
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function convertNepaliDigits(input) {
  return String(input || '').replace(/[०-९]/g, (ch) => NEPALI_DIGIT_MAP[ch] || ch);
}

/**
 * Normalizes any Nepal mobile input into strict 10-digit 97/98 format: /^9[78]\d{8}$/
 */
export function normalizeNepalPhone(raw) {
  const converted = convertNepaliDigits(String(raw || '').trim());
  if (!converted) return null;
  let digits = converted.replace(/[\s\-().+]/g, '');
  if (!/^\d+$/.test(digits)) return null;
  if (digits.startsWith('00977')) {
    digits = digits.slice(5);
  } else if (digits.startsWith('977')) {
    digits = digits.slice(3);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  return /^9[78]\d{8}$/.test(digits) ? digits : null;
}

function isValidPassword(password) {
  if (typeof password !== 'string') return null;
  if (password.length < 8 || password.length > 128) return null;
  if (password.trim().length === 0) return null;
  return password;
}

function randomCodeChars(length) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

function randomHex(byteCount) {
  const bytes = new Uint8Array(byteCount);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(value) {
  const digest = await crypto.subtle.digest('SHA-256', TEXT_ENCODER.encode(String(value)));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function constantTimeEqual(a, b) {
  const strA = String(a || '');
  const strB = String(b || '');
  const len = Math.max(strA.length, strB.length);
  let diff = strA.length ^ strB.length;
  for (let i = 0; i < len; i++) {
    diff |= (strA.charCodeAt(i) || 0) ^ (strB.charCodeAt(i) || 0);
  }
  return diff === 0;
}

function base64UrlEncode(input) {
  const bytes = typeof input === 'string' ? TEXT_ENCODER.encode(input) : new Uint8Array(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function pemToArrayBuffer(pem) {
  const cleanPem = String(pem || '')
    .replace(/\\n/g, '\n')
    .replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '')
    .replace(/\s+/g, '');
  const binary = atob(cleanPem);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

async function getServiceAccountAccessToken(env) {
  const email = String(env.FIREBASE_SERVICE_ACCOUNT_EMAIL || '').trim();
  const privateKeyPem = String(env.FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY || '').trim();
  if (!email || !privateKeyPem) {
    throw new Error('Missing Firebase Service Account credentials in Worker secrets.');
  }

  const nowMs = Date.now();
  if (
    cachedToken &&
    cachedToken.email === email &&
    cachedToken.expiresAtMs - nowMs > 60_000
  ) {
    return cachedToken.accessToken;
  }

  const iat = Math.floor(nowMs / 1000);
  const exp = iat + 3600;
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64UrlEncode(
    JSON.stringify({
      iss: email,
      scope:
        'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/identitytoolkit',
      aud: 'https://oauth2.googleapis.com/token',
      iat,
      exp,
    })
  );
  const unsigned = `${header}.${claim}`;

  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8',
    pemToArrayBuffer(privateKeyPem),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    TEXT_ENCODER.encode(unsigned)
  );
  const assertion = `${unsigned}.${base64UrlEncode(signature)}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }).toString(),
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text();
    throw new Error(`OAuth2 token exchange failed (${tokenRes.status}): ${errText.slice(0, 200)}`);
  }

  const tokenJson = await tokenRes.json();
  const accessToken = String(tokenJson.access_token || '');
  const expiresInSec = Number(tokenJson.expires_in || 3600);
  if (!accessToken) {
    throw new Error('OAuth2 token response missing access_token.');
  }

  // Cache up to 50 minutes (or expiresIn - 10 min)
  const ttlMs = Math.min(50 * 60_000, Math.max(60_000, (expiresInSec - 600) * 1000));
  cachedToken = {
    accessToken,
    expiresAtMs: nowMs + ttlMs,
    email,
  };
  return accessToken;
}

// --- Firestore REST helpers (explicit named database) ---

function toFirestoreValue(val) {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    if (Number.isInteger(val)) return { integerValue: String(val) };
    return { doubleValue: val };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (val instanceof Date) return { timestampValue: val.toISOString() };
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map((item) => toFirestoreValue(item)) } };
  }
  if (typeof val === 'object') {
    const fields = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) fields[k] = toFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function fromFirestoreValue(fv) {
  if (!fv || typeof fv !== 'object') return null;
  if ('nullValue' in fv) return null;
  if ('booleanValue' in fv) return Boolean(fv.booleanValue);
  if ('integerValue' in fv) return Number(fv.integerValue);
  if ('doubleValue' in fv) return Number(fv.doubleValue);
  if ('stringValue' in fv) return String(fv.stringValue);
  if ('timestampValue' in fv) return String(fv.timestampValue);
  if ('arrayValue' in fv) {
    return Array.isArray(fv.arrayValue?.values)
      ? fv.arrayValue.values.map((v) => fromFirestoreValue(v))
      : [];
  }
  if ('mapValue' in fv) {
    const out = {};
    for (const [k, v] of Object.entries(fv.mapValue?.fields || {})) {
      out[k] = fromFirestoreValue(v);
    }
    return out;
  }
  return null;
}

function decodeFirestoreDoc(docJson) {
  if (!docJson || !docJson.fields) return null;
  const out = {};
  for (const [k, v] of Object.entries(docJson.fields)) {
    out[k] = fromFirestoreValue(v);
  }
  const fullName = String(docJson.name || '');
  out._id = fullName.split('/').pop() || '';
  return out;
}

function firestoreBaseUrl(env) {
  const projectId = String(env.FIREBASE_PROJECT_ID || 'abstract-design-7wx5p').trim();
  const databaseId = String(
    env.FIRESTORE_DATABASE_ID || 'ai-studio-e27afc66-7d15-4809-b3a2-ce4fc3095719'
  ).trim();
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(databaseId)}/documents`;
}

async function firestoreGetDoc(env, token, collection, docId) {
  const url = `${firestoreBaseUrl(env)}/${encodeURIComponent(collection)}/${encodeURIComponent(docId)}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Firestore GET ${collection}/${docId} failed (${res.status}): ${txt.slice(0, 200)}`);
  }
  return decodeFirestoreDoc(await res.json());
}

async function firestoreSetDoc(env, token, collection, docId, data) {
  const url = `${firestoreBaseUrl(env)}/${encodeURIComponent(collection)}/${encodeURIComponent(docId)}`;
  const fields = {};
  for (const [k, v] of Object.entries(data)) {
    if (v !== undefined) fields[k] = toFirestoreValue(v);
  }
  const res = await fetch(url, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ fields }),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Firestore SET ${collection}/${docId} failed (${res.status}): ${txt.slice(0, 200)}`);
  }
  return decodeFirestoreDoc(await res.json());
}

async function firestorePatchFields(env, token, collection, docId, updates) {
  const params = new URLSearchParams();
  const fields = {};
  for (const [k, v] of Object.entries(updates)) {
    if (v !== undefined) {
      fields[k] = toFirestoreValue(v);
      params.append('updateMask.fieldPaths', k);
    }
  }
  params.set('currentDocument.exists', 'true');
  const url = `${firestoreBaseUrl(env)}/${encodeURIComponent(collection)}/${encodeURIComponent(docId)}?${params.toString()}`;
  const res = await fetch(url, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ fields }),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Firestore PATCH ${collection}/${docId} failed (${res.status}): ${txt.slice(0, 200)}`);
  }
  return decodeFirestoreDoc(await res.json());
}

async function firestoreQueryByField(env, token, collection, fieldPath, value, limit = 10) {
  const url = `${firestoreBaseUrl(env)}:runQuery`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: collection }],
        where: {
          fieldFilter: {
            field: { fieldPath },
            op: 'EQUAL',
            value: toFirestoreValue(value),
          },
        },
        limit,
      },
    }),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Firestore runQuery ${collection} failed (${res.status}): ${txt.slice(0, 200)}`);
  }
  const rows = await res.json();
  const docs = [];
  for (const row of Array.isArray(rows) ? rows : []) {
    if (row.document) {
      const decoded = decodeFirestoreDoc(row.document);
      if (decoded) docs.push(decoded);
    }
  }
  return docs;
}

async function verifyTurnstileIfConfigured(request, env, tokenValue) {
  const secret = String(env.TURNSTILE_SECRET_KEY || '').trim();
  if (!secret) return true;
  if (!tokenValue || typeof tokenValue !== 'string') return false;

  const form = new URLSearchParams({
    secret,
    response: tokenValue.trim(),
  });
  const ip = request.headers.get('CF-Connecting-IP');
  if (ip) form.set('remoteip', ip);

  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
  });
  if (!res.ok) return false;
  const data = await res.json();
  return Boolean(data?.success);
}

async function verifySmsGateHmac(rawBody, xSignature, xTimestamp, signingKey) {
  if (!rawBody || !xSignature || !xTimestamp || !signingKey) return false;
  const tsSec = Number(String(xTimestamp).trim());
  if (!Number.isFinite(tsSec)) return false;
  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - tsSec) > WEBHOOK_TIMESTAMP_TOLERANCE_SEC) {
    return false;
  }

  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    TEXT_ENCODER.encode(signingKey),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const macBuffer = await crypto.subtle.sign(
    'HMAC',
    cryptoKey,
    TEXT_ENCODER.encode(`${rawBody}${String(xTimestamp).trim()}`)
  );
  const computedHex = Array.from(new Uint8Array(macBuffer), (b) =>
    b.toString(16).padStart(2, '0')
  ).join('');

  const providedNormalized = String(xSignature).trim().replace(/^sha256=/i, '').toLowerCase();
  if (/^[0-9a-f]{64}$/.test(providedNormalized)) {
    return constantTimeEqual(computedHex, providedNormalized);
  }

  // Fallback check if base64 encoded signature was supplied
  let binary = '';
  const macBytes = new Uint8Array(macBuffer);
  for (let i = 0; i < macBytes.length; i++) binary += String.fromCharCode(macBytes[i]);
  const computedB64 = btoa(binary);
  return constantTimeEqual(computedB64, String(xSignature).trim());
}

async function readJsonBody(request, maxBytes = 16384) {
  const txt = await request.text();
  if (txt.length > maxBytes) {
    throw new Error('PAYLOAD_TOO_LARGE');
  }
  if (!txt.trim()) return {};
  return JSON.parse(txt);
}

// --- Route Handlers ---

async function handleRequestCode(request, env, corsHeaders) {
  let body;
  try {
    body = await readJsonBody(request);
  } catch {
    return jsonResponse({ error: 'Invalid JSON request.' }, 400, corsHeaders);
  }

  const phone = normalizeNepalPhone(body.phone);
  if (!phone) {
    return jsonResponse(
      { error: 'Please enter a valid 10-digit Nepal mobile number (97 or 98).' },
      400,
      corsHeaders
    );
  }

  const purpose = body.purpose === 'reset' ? 'reset' : body.purpose === 'signup' ? 'signup' : null;
  if (!purpose) {
    return jsonResponse({ error: 'Invalid purpose.' }, 400, corsHeaders);
  }

  const role = body.role === 'employer' ? 'employer' : body.role === 'employee' ? 'employee' : null;
  if (purpose === 'signup' && body.role !== undefined && !role) {
    return jsonResponse({ error: 'Invalid account role.' }, 400, corsHeaders);
  }

  const turnstileOk = await verifyTurnstileIfConfigured(request, env, body.turnstileToken);
  if (!turnstileOk) {
    return jsonResponse({ error: 'Human verification failed. Please retry.' }, 403, corsHeaders);
  }

  const token = await getServiceAccountAccessToken(env);
  const phoneDoc = await firestoreGetDoc(env, token, 'kaam_phones', phone);

  if (purpose === 'signup' && phoneDoc) {
    return jsonResponse(
      {
        error: 'This mobile number is already registered. Please sign in or reset your password.',
        code: 'PHONE_ALREADY_REGISTERED',
      },
      409,
      corsHeaders
    );
  }
  if (purpose === 'reset' && !phoneDoc) {
    return jsonResponse(
      {
        error: 'No Kaam account found for this mobile number.',
        code: 'ACCOUNT_NOT_FOUND',
      },
      404,
      corsHeaders
    );
  }

  // Enforce 3 requests per hour per phone in kaam_rate_limits/{phoneHash}
  const nowMs = Date.now();
  const phoneHash = await sha256Hex(phone);
  const rateDoc = await firestoreGetDoc(env, token, 'kaam_rate_limits', phoneHash);
  let nextCount = 1;
  let windowStartMs = nowMs;
  if (rateDoc && Number(rateDoc.windowStartMs || 0) + RATE_LIMIT_WINDOW_MS > nowMs) {
    const prevCount = Number(rateDoc.count || 0);
    if (prevCount >= RATE_LIMIT_MAX_REQUESTS) {
      return jsonResponse(
        {
          error: 'Too many SMS code requests for this number. Please wait 1 hour and try again.',
          code: 'RATE_LIMITED',
        },
        429,
        corsHeaders
      );
    }
    nextCount = prevCount + 1;
    windowStartMs = Number(rateDoc.windowStartMs);
  }

  await firestoreSetDoc(env, token, 'kaam_rate_limits', phoneHash, {
    count: nextCount,
    windowStartMs,
    updatedAtMs: nowMs,
  });

  const sessionId = randomHex(16);
  const pollToken = randomHex(24);
  const pollTokenHash = await sha256Hex(pollToken);
  const code =
    purpose === 'reset' ? `JG-R${randomCodeChars(5)}` : `JG-${randomCodeChars(6)}`;
  const expiresAtMs = nowMs + SESSION_TTL_MS;

  await firestoreSetDoc(env, token, 'kaam_sessions', sessionId, {
    phone,
    purpose,
    role: role || '',
    code,
    pollTokenHash,
    status: 'pending',
    consumed: false,
    createdAtMs: nowMs,
    expiresAtMs,
  });

  return jsonResponse(
    {
      sessionId,
      pollToken,
      code,
      gatewayNumber: String(env.GATEWAY_PHONE_NUMBER || '').trim(),
      expiresAt: new Date(expiresAtMs).toISOString(),
    },
    200,
    corsHeaders
  );
}

async function handleSmsGateWebhook(request, env) {
  const signingKey = String(env.SMSGATE_WEBHOOK_SIGNING_KEY || '').trim();
  if (!signingKey) {
    return jsonResponse({ error: 'Webhook signing key not configured.' }, 500);
  }

  const rawBody = await request.text();
  const xSignature = request.headers.get('X-Signature') || '';
  const xTimestamp = request.headers.get('X-Timestamp') || '';

  const validSig = await verifySmsGateHmac(rawBody, xSignature, xTimestamp, signingKey);
  if (!validSig) {
    return jsonResponse({ error: 'Invalid webhook signature.' }, 401);
  }

  let body;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ error: 'Invalid JSON.' }, 400);
  }

  if (body?.event !== 'sms:received') {
    return jsonResponse({ ok: true, ignored: 'unsupported_event' }, 200);
  }

  const payload = body?.payload || {};
  const senderPhone = normalizeNepalPhone(payload.sender || '');
  const messageText = String(payload.message || '');
  const messageId = String(payload.messageId || '').trim();

  if (!senderPhone || !messageText) {
    return jsonResponse({ ok: true, ignored: 'missing_sender_or_message' }, 200);
  }

  const codeMatch = /\b(JG-[2-9A-HJ-NP-Z]{6})\b/i.exec(messageText);
  if (!codeMatch) {
    return jsonResponse({ ok: true, ignored: 'no_verification_code' }, 200);
  }
  const code = codeMatch[1].toUpperCase();

  const token = await getServiceAccountAccessToken(env);

  if (messageId) {
    const dedupId = await sha256Hex(messageId);
    const existingDedup = await firestoreGetDoc(env, token, 'kaam_webhook_dedup', dedupId);
    if (existingDedup) {
      return jsonResponse({ ok: true, duplicate: true }, 200);
    }
    await firestoreSetDoc(env, token, 'kaam_webhook_dedup', dedupId, {
      messageId: messageId.slice(0, 128),
      receivedAtMs: Date.now(),
    });
  }

  const sessions = await firestoreQueryByField(env, token, 'kaam_sessions', 'code', code, 10);
  const nowMs = Date.now();
  const match = sessions.find(
    (s) =>
      s.phone === senderPhone &&
      s.status === 'pending' &&
      s.consumed !== true &&
      Number(s.expiresAtMs || 0) > nowMs
  );

  if (!match) {
    return jsonResponse({ ok: true, matched: false }, 200);
  }

  await firestorePatchFields(env, token, 'kaam_sessions', match._id, {
    status: 'verified',
    verifiedAtMs: nowMs,
    messageId: messageId.slice(0, 128),
  });

  return jsonResponse({ ok: true, matched: true }, 200);
}

async function handleSessionStatus(request, env, corsHeaders) {
  const url = new URL(request.url);
  const sessionId = (url.searchParams.get('sessionId') || '').trim();
  const pollToken = (url.searchParams.get('pollToken') || '').trim();

  if (!/^[a-f0-9]{16,64}$/i.test(sessionId) || !/^[a-f0-9]{24,96}$/i.test(pollToken)) {
    return jsonResponse({ error: 'Invalid session credentials.' }, 400, corsHeaders);
  }

  const token = await getServiceAccountAccessToken(env);
  const session = await firestoreGetDoc(env, token, 'kaam_sessions', sessionId);
  if (!session) {
    return jsonResponse({ error: 'Session not found.' }, 404, corsHeaders);
  }

  const expectedHash = await sha256Hex(pollToken);
  if (!constantTimeEqual(expectedHash, session.pollTokenHash)) {
    return jsonResponse({ error: 'Forbidden.' }, 403, corsHeaders);
  }

  const nowMs = Date.now();
  const expiresAtMs = Number(session.expiresAtMs || 0);
  let status = String(session.status || 'pending');
  if (status === 'pending' && expiresAtMs <= nowMs) {
    status = 'expired';
  }

  return jsonResponse(
    {
      status,
      expiresAt: new Date(expiresAtMs).toISOString(),
    },
    200,
    corsHeaders
  );
}

async function handleCompleteSignup(request, env, corsHeaders) {
  let body;
  try {
    body = await readJsonBody(request);
  } catch {
    return jsonResponse({ error: 'Invalid JSON request.' }, 400, corsHeaders);
  }

  const sessionId = String(body.sessionId || '').trim();
  const pollToken = String(body.pollToken || '').trim();
  const password = isValidPassword(body.password);
  const role = body.role === 'employer' ? 'employer' : body.role === 'employee' ? 'employee' : null;
  const name = String(body.name || '').trim().slice(0, 80);

  if (!/^[a-f0-9]{16,64}$/i.test(sessionId) || !/^[a-f0-9]{24,96}$/i.test(pollToken)) {
    return jsonResponse({ error: 'Invalid session credentials.' }, 400, corsHeaders);
  }
  if (!password) {
    return jsonResponse({ error: 'Password must be at least 8 characters.' }, 400, corsHeaders);
  }
  if (!role) {
    return jsonResponse({ error: 'Role must be employee or employer.' }, 400, corsHeaders);
  }
  if (name.length < 2) {
    return jsonResponse({ error: 'Please enter your full name.' }, 400, corsHeaders);
  }

  const token = await getServiceAccountAccessToken(env);
  const session = await firestoreGetDoc(env, token, 'kaam_sessions', sessionId);
  if (!session) {
    return jsonResponse({ error: 'Session not found.' }, 404, corsHeaders);
  }

  const expectedHash = await sha256Hex(pollToken);
  if (!constantTimeEqual(expectedHash, session.pollTokenHash)) {
    return jsonResponse({ error: 'Forbidden.' }, 403, corsHeaders);
  }

  const nowMs = Date.now();
  if (session.purpose !== 'signup') {
    return jsonResponse({ error: 'Session purpose mismatch.' }, 400, corsHeaders);
  }
  if (session.consumed === true) {
    return jsonResponse({ error: 'Verification session already used.' }, 409, corsHeaders);
  }
  if (session.status !== 'verified') {
    return jsonResponse({ error: 'Verification is not completed yet.' }, 409, corsHeaders);
  }
  if (Number(session.expiresAtMs || 0) <= nowMs) {
    return jsonResponse({ error: 'Verification session expired.' }, 410, corsHeaders);
  }

  const phone = normalizeNepalPhone(session.phone);
  if (!phone) {
    return jsonResponse({ error: 'Invalid session phone.' }, 400, corsHeaders);
  }

  const existingPhone = await firestoreGetDoc(env, token, 'kaam_phones', phone);
  if (existingPhone) {
    return jsonResponse(
      { error: 'An account already exists for this mobile number.', code: 'PHONE_ALREADY_REGISTERED' },
      409,
      corsHeaders
    );
  }

  const webApiKey = String(env.FIREBASE_WEB_API_KEY || '').trim();
  if (!webApiKey) {
    return jsonResponse({ error: 'Server auth key is not configured.' }, 500, corsHeaders);
  }

  const email = `${phone}${KAAM_EMAIL_DOMAIN}`;
  const signUpRes = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${encodeURIComponent(webApiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        password,
        returnSecureToken: true,
      }),
    }
  );

  const signUpData = await signUpRes.json();
  if (!signUpRes.ok || !signUpData.localId) {
    const fbErr = String(signUpData?.error?.message || 'SIGNUP_FAILED');
    if (fbErr.includes('EMAIL_EXISTS')) {
      return jsonResponse(
        { error: 'This mobile number is already registered.', code: 'PHONE_ALREADY_REGISTERED' },
        409,
        corsHeaders
      );
    }
    return jsonResponse({ error: `Could not create account (${fbErr}).` }, 502, corsHeaders);
  }

  const uid = String(signUpData.localId);
  const nowIso = new Date(nowMs).toISOString();

  await Promise.all([
    firestoreSetDoc(env, token, 'kaam_users', uid, {
      uid,
      phone,
      role,
      name,
      phoneVerified: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    }),
    firestoreSetDoc(env, token, 'kaam_phones', phone, {
      uid,
      role,
      phoneVerified: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    }),
    firestorePatchFields(env, token, 'kaam_sessions', sessionId, {
      consumed: true,
      status: 'consumed',
      consumedAtMs: nowMs,
    }),
  ]);

  return jsonResponse({ ok: true, uid, role, name, phone }, 200, corsHeaders);
}

async function handleCompleteReset(request, env, corsHeaders) {
  let body;
  try {
    body = await readJsonBody(request);
  } catch {
    return jsonResponse({ error: 'Invalid JSON request.' }, 400, corsHeaders);
  }

  const sessionId = String(body.sessionId || '').trim();
  const pollToken = String(body.pollToken || '').trim();
  const newPassword = isValidPassword(body.newPassword);

  if (!/^[a-f0-9]{16,64}$/i.test(sessionId) || !/^[a-f0-9]{24,96}$/i.test(pollToken)) {
    return jsonResponse({ error: 'Invalid session credentials.' }, 400, corsHeaders);
  }
  if (!newPassword) {
    return jsonResponse({ error: 'New password must be at least 8 characters.' }, 400, corsHeaders);
  }

  const token = await getServiceAccountAccessToken(env);
  const session = await firestoreGetDoc(env, token, 'kaam_sessions', sessionId);
  if (!session) {
    return jsonResponse({ error: 'Session not found.' }, 404, corsHeaders);
  }

  const expectedHash = await sha256Hex(pollToken);
  if (!constantTimeEqual(expectedHash, session.pollTokenHash)) {
    return jsonResponse({ error: 'Forbidden.' }, 403, corsHeaders);
  }

  const nowMs = Date.now();
  if (session.purpose !== 'reset') {
    return jsonResponse({ error: 'Session purpose mismatch.' }, 400, corsHeaders);
  }
  if (session.consumed === true) {
    return jsonResponse({ error: 'Verification session already used.' }, 409, corsHeaders);
  }
  if (session.status !== 'verified') {
    return jsonResponse({ error: 'Verification is not completed yet.' }, 409, corsHeaders);
  }
  if (Number(session.expiresAtMs || 0) <= nowMs) {
    return jsonResponse({ error: 'Verification session expired.' }, 410, corsHeaders);
  }

  const phone = normalizeNepalPhone(session.phone);
  if (!phone) {
    return jsonResponse({ error: 'Invalid session phone.' }, 400, corsHeaders);
  }

  const phoneDoc = await firestoreGetDoc(env, token, 'kaam_phones', phone);
  const uid = String(phoneDoc?.uid || '').trim();
  if (!uid) {
    return jsonResponse({ error: 'Account record not found for this phone.' }, 404, corsHeaders);
  }

  const projectId = String(env.FIREBASE_PROJECT_ID || 'abstract-design-7wx5p').trim();
  const updateRes = await fetch(
    `https://identitytoolkit.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/accounts:update`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        localId: uid,
        password: newPassword,
      }),
    }
  );

  if (!updateRes.ok) {
    const errText = await updateRes.text();
    return jsonResponse(
      { error: `Failed to update password (${errText.slice(0, 120)}).` },
      502,
      corsHeaders
    );
  }

  await Promise.all([
    firestorePatchFields(env, token, 'kaam_sessions', sessionId, {
      consumed: true,
      status: 'consumed',
      consumedAtMs: nowMs,
    }),
    firestoreSetDoc(env, token, 'kaam_lockouts', phone, {
      attempts: 0,
      lockedUntilMs: 0,
      updatedAtMs: nowMs,
    }),
  ]);

  return jsonResponse({ ok: true, phone }, 200, corsHeaders);
}

async function handleLogin(request, env, corsHeaders) {
  let body;
  try {
    body = await readJsonBody(request);
  } catch {
    return jsonResponse({ error: 'Invalid JSON request.' }, 400, corsHeaders);
  }

  const phone = normalizeNepalPhone(body.phone);
  const password = isValidPassword(body.password);
  if (!phone) {
    return jsonResponse(
      { error: 'Please enter a valid 10-digit Nepal mobile number (97 or 98).' },
      400,
      corsHeaders
    );
  }
  if (!password) {
    return jsonResponse({ error: 'Password must be at least 8 characters.' }, 400, corsHeaders);
  }

  const token = await getServiceAccountAccessToken(env);
  const nowMs = Date.now();
  const lockoutDoc = await firestoreGetDoc(env, token, 'kaam_lockouts', phone);
  const lockedUntilMs = Number(lockoutDoc?.lockedUntilMs || 0);
  if (lockedUntilMs > nowMs) {
    const minutesLeft = Math.max(1, Math.ceil((lockedUntilMs - nowMs) / 60_000));
    return jsonResponse(
      {
        error: `Too many wrong password attempts. Locked for ${minutesLeft} minute(s). Use "Forgot password?" to reset.`,
        code: 'LOCKED_OUT',
        lockedUntil: new Date(lockedUntilMs).toISOString(),
        minutesLeft,
      },
      429,
      corsHeaders
    );
  }

  const webApiKey = String(env.FIREBASE_WEB_API_KEY || '').trim();
  if (!webApiKey) {
    return jsonResponse({ error: 'Server auth key is not configured.' }, 500, corsHeaders);
  }

  const email = `${phone}${KAAM_EMAIL_DOMAIN}`;
  const signInRes = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(webApiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        password,
        returnSecureToken: true,
      }),
    }
  );

  const signInData = await signInRes.json();
  if (!signInRes.ok || !signInData.localId) {
    const prevAttempts =
      lockedUntilMs > 0 && lockedUntilMs <= nowMs ? 0 : Number(lockoutDoc?.attempts || 0);
    const nextAttempts = prevAttempts + 1;
    const isNowLocked = nextAttempts >= LOCKOUT_MAX_ATTEMPTS;
    const nextLockedUntilMs = isNowLocked ? nowMs + LOCKOUT_DURATION_MS : 0;

    await firestoreSetDoc(env, token, 'kaam_lockouts', phone, {
      attempts: nextAttempts,
      lockedUntilMs: nextLockedUntilMs,
      updatedAtMs: nowMs,
    });

    if (isNowLocked) {
      return jsonResponse(
        {
          error:
            '5 wrong password attempts. Account sign-in is locked for 15 minutes. Use "Forgot password?" to reset.',
          code: 'LOCKED_OUT',
          remainingAttempts: 0,
          lockedUntil: new Date(nextLockedUntilMs).toISOString(),
          minutesLeft: 15,
        },
        429,
        corsHeaders
      );
    }

    const remainingAttempts = Math.max(0, LOCKOUT_MAX_ATTEMPTS - nextAttempts);
    return jsonResponse(
      {
        error: `Mobile number or password is incorrect. ${remainingAttempts} attempt(s) left before 15-min lockout.`,
        code: 'INVALID_CREDENTIALS',
        remainingAttempts,
      },
      401,
      corsHeaders
    );
  }

  const uid = String(signInData.localId);
  const [userDoc] = await Promise.all([
    firestoreGetDoc(env, token, 'kaam_users', uid),
    firestoreSetDoc(env, token, 'kaam_lockouts', phone, {
      attempts: 0,
      lockedUntilMs: 0,
      updatedAtMs: nowMs,
    }),
  ]);

  const role = userDoc?.role === 'employer' ? 'employer' : 'employee';
  const name = String(userDoc?.name || '');

  return jsonResponse(
    {
      idToken: signInData.idToken,
      refreshToken: signInData.refreshToken,
      uid,
      role,
      name,
      phone,
    },
    200,
    corsHeaders
  );
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';

    // Server-to-server SMSGate webhook (no browser CORS needed)
    if (path === '/api/webhooks/smsgate') {
      if (request.method !== 'POST') {
        return jsonResponse({ error: 'Method not allowed.' }, 405);
      }
      try {
        return await handleSmsGateWebhook(request, env);
      } catch (err) {
        console.error('[KaamAuth Worker] Webhook error:', err);
        return jsonResponse({ error: 'Internal webhook error.' }, 500);
      }
    }

    const corsHeaders = buildCorsHeaders(request, env);
    if (request.method === 'OPTIONS') {
      if (!corsHeaders) {
        return new Response('Forbidden Origin', { status: 403 });
      }
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (!corsHeaders) {
      return jsonResponse({ error: 'Origin not allowed by CORS policy.' }, 403);
    }

    try {
      if (path === '/api/kaam/request-code' && request.method === 'POST') {
        return await handleRequestCode(request, env, corsHeaders);
      }
      if (path === '/api/kaam/session-status' && request.method === 'GET') {
        return await handleSessionStatus(request, env, corsHeaders);
      }
      if (path === '/api/kaam/complete-signup' && request.method === 'POST') {
        return await handleCompleteSignup(request, env, corsHeaders);
      }
      if (path === '/api/kaam/complete-reset' && request.method === 'POST') {
        return await handleCompleteReset(request, env, corsHeaders);
      }
      if (path === '/api/kaam/login' && request.method === 'POST') {
        return await handleLogin(request, env, corsHeaders);
      }
      return jsonResponse({ error: 'Not found.' }, 404, corsHeaders);
    } catch (err) {
      console.error('[KaamAuth Worker] Unhandled error:', err);
      return jsonResponse({ error: 'Internal server error.' }, 500, corsHeaders);
    }
  },
};
