import type { User } from 'firebase/auth';
import { fromNepaliDigits } from './bsDate';
import { isEmployerAccountUser, isWorkerAccountUser, type AuthUserLike } from './workerAccount';

export const KAAM_EMAIL_DOMAIN = '@kaam.jobsghar.com';
export type KaamAccountRole = 'employee' | 'employer';

export interface KaamUserProfile {
  uid: string;
  phone: string;
  role: KaamAccountRole;
  name: string;
  phoneVerified: boolean;
}

export interface KaamRequestCodeResponse {
  sessionId: string;
  pollToken: string;
  code: string;
  gatewayNumber: string;
  expiresAt: string;
}

export interface KaamSessionStatusResponse {
  status: 'pending' | 'verified' | 'expired' | 'consumed';
  expiresAt: string;
}

export interface KaamLoginResponse {
  idToken?: string;
  refreshToken?: string;
  uid: string;
  role: KaamAccountRole;
  name: string;
  phone: string;
}

export interface KaamSessionState {
  ready: boolean;
  uid: string | null;
  role: KaamAccountRole | 'admin_or_legacy' | null;
  isSignedInAccount: boolean;
  isEmployee: boolean;
  isEmployer: boolean;
  phone: string;
  maskedPhone: string;
  name: string;
  isMock: boolean;
}

export class KaamAuthError extends Error {
  code?: string;
  remainingAttempts?: number;
  minutesLeft?: number;

  constructor(
    message: string,
    opts?: { code?: string; remainingAttempts?: number; minutesLeft?: number }
  ) {
    super(message);
    this.name = 'KaamAuthError';
    this.code = opts?.code;
    this.remainingAttempts = opts?.remainingAttempts;
    this.minutesLeft = opts?.minutesLeft;
  }
}

export function formatKaamAuthError(
  err: unknown,
  lang: 'en' | 'ne',
  fallback?: { en: string; ne: string }
): string {
  const code =
    err && typeof err === 'object' && 'code' in err && typeof (err as { code?: unknown }).code === 'string'
      ? (err as { code: string }).code
      : '';
  const rawMessage = err instanceof Error ? err.message : '';

  if (
    code === 'CONFIG_MISSING' ||
    /VITE_KAAM_WORKER_URL|not configured/i.test(rawMessage)
  ) {
    return lang === 'ne'
      ? 'लगइन अझै उपलब्ध छैन। कृपया केही समयपछि फेरि प्रयास गर्नुहोस्।'
      : 'Login is not available yet. Please try again soon.';
  }

  if (code === 'NETWORK_ERROR' || code === 'auth/network-request-failed') {
    return lang === 'ne'
      ? 'इन्टरनेट जडानमा समस्या भयो। कृपया फेरि प्रयास गर्नुहोस्।'
      : 'Network error. Please check your connection and try again.';
  }

  if (code === 'INVALID_PHONE') {
    return lang === 'ne'
      ? '९७ वा ९८ बाट सुरु हुने १० अंकको मोबाइल नम्बर हाल्नुहोस्।'
      : 'Please enter a valid 10-digit Nepal mobile number (97 or 98).';
  }

  if (code === 'INVALID_PASSWORD') {
    return lang === 'ne'
      ? 'पासवर्ड कम्तिमा ८ अक्षर वा अंकको हुनुपर्छ।'
      : 'Password must be at least 8 characters.';
  }

  if (code === 'PHONE_ALREADY_REGISTERED') {
    return lang === 'ne'
      ? 'यो नम्बर पहिले नै दर्ता छ। कृपया लगइन गर्नुहोस् वा पासवर्ड रिसेट गर्नुहोस्।'
      : 'This mobile number is already registered. Please log in or reset your password.';
  }

  if (code === 'ACCOUNT_NOT_FOUND') {
    return lang === 'ne'
      ? 'यो मोबाइल नम्बरको खाता भेटिएन।'
      : 'No account found for this mobile number.';
  }

  if (code === 'LOCKED_OUT') {
    const mins =
      err instanceof KaamAuthError && typeof err.minutesLeft === 'number' && err.minutesLeft > 0
        ? err.minutesLeft
        : 15;
    return lang === 'ne'
      ? `धेरै पटक गलत पासवर्ड हालियो। ${mins} मिनेटपछि फेरि प्रयास गर्नुहोस् वा पासवर्ड रिसेट गर्नुहोस्।`
      : `Too many wrong password attempts. Please wait ${mins} minute(s) or use "Forgot Password".`;
  }

  if (
    code === 'INVALID_CREDENTIALS' ||
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    const rem =
      err instanceof KaamAuthError && typeof err.remainingAttempts === 'number'
        ? err.remainingAttempts
        : undefined;
    if (lang === 'ne') {
      return typeof rem === 'number'
        ? `मोबाइल नम्बर वा पासवर्ड मिलेन। अब ${rem} प्रयास बाँकी छ।`
        : 'मोबाइल नम्बर वा पासवर्ड मिलेन।';
    }
    return typeof rem === 'number'
      ? `Mobile number or password is incorrect. ${rem} attempt(s) left.`
      : 'Mobile number or password is incorrect.';
  }

  if (code === 'RATE_LIMITED' || code === 'auth/too-many-requests') {
    return lang === 'ne'
      ? 'धेरै पटक प्रयास भयो। कृपया केही समयपछि फेरि प्रयास गर्नुहोस्।'
      : 'Too many attempts. Please wait a bit and try again.';
  }

  if (code === 'SESSION_NOT_FOUND') {
    return lang === 'ne'
      ? 'प्रमाणीकरण समय सकियो। कृपया फेरि सुरु गर्नुहोस्।'
      : 'Verification session expired. Please start again.';
  }

  if (lang === 'ne') {
    if (rawMessage && /[\u0900-\u097F]/.test(rawMessage)) {
      return rawMessage;
    }
    return fallback?.ne || 'माफ गर्नुहोस्, समस्या आयो। कृपया फेरि प्रयास गर्नुहोस्।';
  }

  if (rawMessage && !/^Firebase:/i.test(rawMessage)) {
    return rawMessage;
  }

  return fallback?.en || 'Something went wrong. Please try again.';
}

export function getKaamWorkerBaseUrl(): string {
  const raw =
    typeof import.meta !== 'undefined' && import.meta.env?.VITE_KAAM_WORKER_URL
      ? String(import.meta.env.VITE_KAAM_WORKER_URL)
      : '';
  return raw.trim().replace(/\/+$/, '');
}

export function getKaamTurnstileSiteKey(): string {
  const raw =
    typeof import.meta !== 'undefined' && import.meta.env?.VITE_TURNSTILE_SITE_KEY
      ? String(import.meta.env.VITE_TURNSTILE_SITE_KEY)
      : '';
  return raw.trim();
}

/**
 * Dev Preview Mock Mode is strictly compiled ONLY for development / local preview
 * when VITE_KAAM_WORKER_URL is unset. Production builds never enable mock bypass.
 */
export function isKaamMockMode(): boolean {
  if (getKaamWorkerBaseUrl()) return false;
  return Boolean(typeof import.meta !== 'undefined' && import.meta.env?.DEV);
}

export function assertKaamBackendReady(): { mode: 'worker'; baseUrl: string } | { mode: 'mock' } {
  const baseUrl = getKaamWorkerBaseUrl();
  if (baseUrl) {
    return { mode: 'worker', baseUrl };
  }
  if (typeof import.meta !== 'undefined' && import.meta.env?.DEV) {
    return { mode: 'mock' };
  }
  throw new KaamAuthError(
    'Login is not available yet. Please try again soon.',
    { code: 'CONFIG_MISSING' }
  );
}

/**
 * Strictly normalizes Nepal NTC/Ncell mobile numbers to 10-digit `9[78]XXXXXXXX`.
 */
export function normalizeKaamPhone(raw: string): string {
  const trimmed = fromNepaliDigits(String(raw || '').trim());
  if (!trimmed || /[a-zA-Z\u0900-\u097F]/.test(trimmed)) {
    throw new KaamAuthError('Please enter a valid 10-digit Nepal mobile number (97 or 98).', {
      code: 'INVALID_PHONE',
    });
  }
  let digits = trimmed.replace(/[\s\-().+]/g, '');
  if (!/^\d+$/.test(digits)) {
    throw new KaamAuthError('Please enter a valid 10-digit Nepal mobile number (97 or 98).', {
      code: 'INVALID_PHONE',
    });
  }
  if (digits.startsWith('00977')) {
    digits = digits.slice(5);
  } else if (digits.startsWith('977')) {
    digits = digits.slice(3);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  if (!/^9[78]\d{8}$/.test(digits)) {
    throw new KaamAuthError('Mobile number must be 10 digits starting with 97 or 98.', {
      code: 'INVALID_PHONE',
    });
  }
  return digits;
}

export function isValidKaamPhoneSoft(raw: string): boolean {
  try {
    normalizeKaamPhone(raw);
    return true;
  } catch {
    return false;
  }
}

export const KAAM_PASSWORD_MIN_LENGTH = 8;
export const KAAM_PASSWORD_MAX_LENGTH = 128;

export function validateKaamPassword(raw: string): string {
  const password = String(raw ?? '');
  if (password.length < KAAM_PASSWORD_MIN_LENGTH) {
    throw new KaamAuthError('Password must be at least 8 characters.', {
      code: 'INVALID_PASSWORD',
    });
  }
  if (password.length > KAAM_PASSWORD_MAX_LENGTH) {
    throw new KaamAuthError('Password must be 128 characters or fewer.', {
      code: 'INVALID_PASSWORD',
    });
  }
  if (password.trim().length === 0) {
    throw new KaamAuthError('Password cannot be blank spaces.', {
      code: 'INVALID_PASSWORD',
    });
  }
  return password;
}

export function kaamLoginEmail(phone: string): string {
  return `${normalizeKaamPhone(phone)}${KAAM_EMAIL_DOMAIN}`;
}

export function kaamPhoneFromLoginEmail(email?: string | null): string {
  const raw = String(email || '').trim().toLowerCase();
  const match = /^(9[78]\d{8})@kaam\.jobsghar\.com$/.exec(raw);
  return match ? match[1] : '';
}

export function isKaamEmailUser(user: AuthUserLike | null | undefined): boolean {
  if (!user || user.isAnonymous) return false;
  return String(user.email || '').trim().toLowerCase().endsWith(KAAM_EMAIL_DOMAIN);
}

export function maskKaamPhone(phone: string): string {
  const digits = fromNepaliDigits(String(phone || '')).replace(/\D/g, '');
  if (digits.length === 10) {
    return `${digits.slice(0, 2)}••••••${digits.slice(-2)}`;
  }
  if (digits.length >= 4) {
    return `${digits.slice(0, 2)}••••••${digits.slice(-2)}`;
  }
  return phone || '—';
}

export function buildSmsVerificationUri(gatewayNumber: string, code: string): string {
  const cleanGateway = String(gatewayNumber || '').replace(/[^\d+]/g, '');
  const recipient = cleanGateway.startsWith('+')
    ? cleanGateway
    : cleanGateway.startsWith('977')
      ? `+${cleanGateway}`
      : `+977${cleanGateway}`;
  return `sms:${recipient}?&body=${encodeURIComponent(code)}`;
}

// --- Firestore role lookup cache ---
const roleCache = new Map<string, KaamUserProfile>();

export function clearKaamRoleCache(uid?: string): void {
  if (uid) roleCache.delete(uid);
  else roleCache.clear();
}

export async function fetchKaamUserProfile(uid: string): Promise<KaamUserProfile | null> {
  if (!uid) return null;
  const cached = roleCache.get(uid);
  if (cached) return cached;

  const [{ db }, { doc, getDoc }] = await Promise.all([
    import('./firebase'),
    import('firebase/firestore'),
  ]);

  try {
    const snap = await getDoc(doc(db, 'kaam_users', uid));
    if (!snap.exists()) return null;
    const d = snap.data() as Record<string, unknown>;
    const profile: KaamUserProfile = {
      uid,
      phone: String(d.phone || ''),
      role: d.role === 'employer' ? 'employer' : 'employee',
      name: String(d.name || ''),
      phoneVerified: Boolean(d.phoneVerified),
    };
    roleCache.set(uid, profile);
    return profile;
  } catch {
    return null;
  }
}

export async function resolveKaamSessionState(user: User | null): Promise<KaamSessionState> {
  if (!user || user.isAnonymous) {
    return {
      ready: true,
      uid: user?.uid || null,
      role: null,
      isSignedInAccount: false,
      isEmployee: false,
      isEmployer: false,
      phone: '',
      maskedPhone: '',
      name: '',
      isMock: false,
    };
  }

  if (isKaamEmailUser(user)) {
    const phone = kaamPhoneFromLoginEmail(user.email);
    const profile = await fetchKaamUserProfile(user.uid);
    const role: KaamAccountRole = profile?.role === 'employer' ? 'employer' : 'employee';
    return {
      ready: true,
      uid: user.uid,
      role,
      isSignedInAccount: true,
      isEmployee: role === 'employee',
      isEmployer: role === 'employer',
      phone: profile?.phone || phone,
      maskedPhone: maskKaamPhone(profile?.phone || phone),
      name: profile?.name || '',
      isMock: false,
    };
  }

  if (isWorkerAccountUser(user)) {
    const phone = String(user.email || '').split('@')[0] || '';
    return {
      ready: true,
      uid: user.uid,
      role: 'employee',
      isSignedInAccount: true,
      isEmployee: true,
      isEmployer: false,
      phone,
      maskedPhone: maskKaamPhone(phone),
      name: '',
      isMock: false,
    };
  }

  if (isEmployerAccountUser(user)) {
    const email = String(user.email || '').toLowerCase();
    const isLegacyEmployer = email.endsWith('@id.jobsghar.com');
    const phone = isLegacyEmployer ? email.split('@')[0] || '' : '';
    return {
      ready: true,
      uid: user.uid,
      role: isLegacyEmployer ? 'employer' : 'admin_or_legacy',
      isSignedInAccount: true,
      isEmployee: false,
      isEmployer: true,
      phone,
      maskedPhone: phone ? maskKaamPhone(phone) : '',
      name: '',
      isMock: false,
    };
  }

  return {
    ready: true,
    uid: user.uid,
    role: null,
    isSignedInAccount: false,
    isEmployee: false,
    isEmployer: false,
    phone: '',
    maskedPhone: '',
    name: '',
    isMock: false,
  };
}

// =========================================================================
// DEV PREVIEW MOCK STORE (ONLY active when VITE_KAAM_WORKER_URL is blank & DEV)
// =========================================================================

const MOCK_STORE_KEY = 'jobsghar_kaam_sms_mock_v1';

interface MockAccount {
  uid: string;
  phone: string;
  password: string;
  role: KaamAccountRole;
  name: string;
}

interface MockSession {
  sessionId: string;
  pollToken: string;
  phone: string;
  purpose: 'signup' | 'reset';
  role?: KaamAccountRole;
  code: string;
  status: 'pending' | 'verified' | 'consumed';
  expiresAtMs: number;
}

interface MockLockout {
  attempts: number;
  lockedUntilMs: number;
}

interface MockDbState {
  accounts: Record<string, MockAccount>;
  sessions: Record<string, MockSession>;
  lockouts: Record<string, MockLockout>;
  currentPhone: string | null;
}

const mockListeners = new Set<() => void>();

function readMockDb(): MockDbState {
  if (typeof window === 'undefined') {
    return { accounts: {}, sessions: {}, lockouts: {}, currentPhone: null };
  }
  try {
    const raw = window.localStorage.getItem(MOCK_STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<MockDbState>;
      return {
        accounts: parsed.accounts || {},
        sessions: parsed.sessions || {},
        lockouts: parsed.lockouts || {},
        currentPhone: typeof parsed.currentPhone === 'string' ? parsed.currentPhone : null,
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return { accounts: {}, sessions: {}, lockouts: {}, currentPhone: null };
}

function writeMockDb(state: MockDbState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MOCK_STORE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage write errors
  }
  mockListeners.forEach((fn) => fn());
}

export function getActiveMockSessionState(): KaamSessionState | null {
  if (!isKaamMockMode()) return null;
  const db = readMockDb();
  if (!db.currentPhone) return null;
  const acct = db.accounts[db.currentPhone];
  if (!acct) return null;
  return {
    ready: true,
    uid: acct.uid,
    role: acct.role,
    isSignedInAccount: true,
    isEmployee: acct.role === 'employee',
    isEmployer: acct.role === 'employer',
    phone: acct.phone,
    maskedPhone: maskKaamPhone(acct.phone),
    name: acct.name,
    isMock: true,
  };
}

export function subscribeMockKaamSession(onChange: () => void): () => void {
  mockListeners.add(onChange);
  return () => {
    mockListeners.delete(onChange);
  };
}

export function simulateMockSmsVerified(sessionId: string): boolean {
  if (!isKaamMockMode()) return false;
  const db = readMockDb();
  const sess = db.sessions[sessionId];
  if (!sess) return false;
  sess.status = 'verified';
  writeMockDb(db);
  return true;
}

function makeMockCode(purpose: 'signup' | 'reset'): string {
  const alphabet = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  const len = purpose === 'reset' ? 5 : 6;
  let body = '';
  for (let i = 0; i < len; i++) {
    body += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return purpose === 'reset' ? `JG-R${body}` : `JG-${body}`;
}

// =========================================================================
// WORKER API OPERATIONS
// =========================================================================

async function workerFetch<T>(
  baseUrl: string,
  path: string,
  init: RequestInit
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${baseUrl}${path}`, init);
  } catch {
    throw new KaamAuthError('Network error while connecting to verification service.', {
      code: 'NETWORK_ERROR',
    });
  }

  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    // Non-JSON response
  }

  if (!res.ok) {
    throw new KaamAuthError(String(data.error || `Request failed (${res.status}).`), {
      code: typeof data.code === 'string' ? data.code : undefined,
      remainingAttempts:
        typeof data.remainingAttempts === 'number' ? data.remainingAttempts : undefined,
      minutesLeft: typeof data.minutesLeft === 'number' ? data.minutesLeft : undefined,
    });
  }
  return data as T;
}

export async function requestKaamSmsCode(params: {
  phone: string;
  purpose: 'signup' | 'reset';
  role?: KaamAccountRole;
  turnstileToken?: string;
}): Promise<KaamRequestCodeResponse> {
  const phone = normalizeKaamPhone(params.phone);
  const backend = assertKaamBackendReady();

  if (backend.mode === 'mock') {
    const db = readMockDb();
    if (params.purpose === 'signup' && db.accounts[phone]) {
      throw new KaamAuthError(
        'This mobile number is already registered. Please sign in or use Forgot password.',
        { code: 'PHONE_ALREADY_REGISTERED' }
      );
    }
    if (params.purpose === 'reset' && !db.accounts[phone]) {
      throw new KaamAuthError('No account found for this mobile number in Preview Mode.', {
        code: 'ACCOUNT_NOT_FOUND',
      });
    }
    const sessionId = `mock_${Date.now().toString(16)}_${Math.random().toString(16).slice(2, 10)}`;
    const pollToken = `tok_${Math.random().toString(36).slice(2)}_${Date.now()}`;
    const code = makeMockCode(params.purpose);
    const expiresAtMs = Date.now() + 5 * 60_000;
    db.sessions[sessionId] = {
      sessionId,
      pollToken,
      phone,
      purpose: params.purpose,
      role: params.role,
      code,
      status: 'pending',
      expiresAtMs,
    };
    writeMockDb(db);
    return {
      sessionId,
      pollToken,
      code,
      gatewayNumber: '+9779800000000',
      expiresAt: new Date(expiresAtMs).toISOString(),
    };
  }

  return workerFetch<KaamRequestCodeResponse>(backend.baseUrl, '/api/kaam/request-code', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      phone,
      purpose: params.purpose,
      role: params.role,
      turnstileToken: params.turnstileToken || undefined,
    }),
  });
}

export async function pollKaamSessionStatus(params: {
  sessionId: string;
  pollToken: string;
}): Promise<KaamSessionStatusResponse> {
  const backend = assertKaamBackendReady();

  if (backend.mode === 'mock') {
    const db = readMockDb();
    const sess = db.sessions[params.sessionId];
    if (!sess || sess.pollToken !== params.pollToken) {
      throw new KaamAuthError('Verification session not found.', { code: 'SESSION_NOT_FOUND' });
    }
    const expired = sess.status === 'pending' && Date.now() > sess.expiresAtMs;
    return {
      status: expired ? 'expired' : sess.status,
      expiresAt: new Date(sess.expiresAtMs).toISOString(),
    };
  }

  const qs = new URLSearchParams({
    sessionId: params.sessionId,
    pollToken: params.pollToken,
  });
  return workerFetch<KaamSessionStatusResponse>(
    backend.baseUrl,
    `/api/kaam/session-status?${qs.toString()}`,
    { method: 'GET' }
  );
}

export async function completeKaamSignup(params: {
  sessionId: string;
  pollToken: string;
  phone: string;
  password: string;
  role: KaamAccountRole;
  name: string;
}): Promise<KaamLoginResponse> {
  const phone = normalizeKaamPhone(params.phone);
  const password = validateKaamPassword(params.password);
  const name = params.name.trim();
  if (name.length < 2) {
    throw new KaamAuthError('Please enter your full name.');
  }
  const backend = assertKaamBackendReady();

  if (backend.mode === 'mock') {
    const db = readMockDb();
    const sess = db.sessions[params.sessionId];
    if (!sess || sess.pollToken !== params.pollToken || sess.status !== 'verified') {
      throw new KaamAuthError('Verification is not completed yet.');
    }
    const uid = `mock_${phone}`;
    db.accounts[phone] = {
      uid,
      phone,
      password,
      role: params.role,
      name,
    };
    sess.status = 'consumed';
    db.currentPhone = phone;
    writeMockDb(db);
    return { uid, role: params.role, name, phone };
  }

  const res = await workerFetch<{ ok: boolean; uid: string; role: KaamAccountRole; name: string; phone: string }>(
    backend.baseUrl,
    '/api/kaam/complete-signup',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: params.sessionId,
        pollToken: params.pollToken,
        password,
        role: params.role,
        name,
      }),
    }
  );

  // Establish live Firebase Auth SDK session using synthetic email + password
  const [{ signInWithEmailAndPassword }, { auth }] = await Promise.all([
    import('firebase/auth'),
    import('./firebase'),
  ]);
  const cred = await signInWithEmailAndPassword(auth, kaamLoginEmail(phone), password);
  roleCache.set(cred.user.uid, {
    uid: cred.user.uid,
    phone,
    role: res.role,
    name: res.name,
    phoneVerified: true,
  });

  return {
    uid: cred.user.uid,
    role: res.role,
    name: res.name,
    phone,
  };
}

export async function completeKaamPasswordReset(params: {
  sessionId: string;
  pollToken: string;
  phone: string;
  newPassword: string;
}): Promise<KaamLoginResponse> {
  const phone = normalizeKaamPhone(params.phone);
  const newPassword = validateKaamPassword(params.newPassword);
  const backend = assertKaamBackendReady();

  if (backend.mode === 'mock') {
    const db = readMockDb();
    const sess = db.sessions[params.sessionId];
    if (!sess || sess.pollToken !== params.pollToken || sess.status !== 'verified') {
      throw new KaamAuthError('Verification is not completed yet.');
    }
    const acct = db.accounts[phone];
    if (!acct) {
      throw new KaamAuthError('Account not found for this phone.');
    }
    acct.password = newPassword;
    delete db.lockouts[phone];
    sess.status = 'consumed';
    db.currentPhone = phone;
    writeMockDb(db);
    return {
      uid: acct.uid,
      role: acct.role,
      name: acct.name,
      phone,
    };
  }

  await workerFetch<{ ok: boolean; phone: string }>(
    backend.baseUrl,
    '/api/kaam/complete-reset',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: params.sessionId,
        pollToken: params.pollToken,
        newPassword,
      }),
    }
  );

  // Sign user in immediately with their new password
  const [{ signInWithEmailAndPassword }, { auth }] = await Promise.all([
    import('firebase/auth'),
    import('./firebase'),
  ]);
  const cred = await signInWithEmailAndPassword(auth, kaamLoginEmail(phone), newPassword);
  clearKaamRoleCache(cred.user.uid);
  const profile = await fetchKaamUserProfile(cred.user.uid);
  return {
    uid: cred.user.uid,
    role: profile?.role || 'employee',
    name: profile?.name || '',
    phone,
  };
}

export async function loginWithKaamPassword(params: {
  phone: string;
  password: string;
}): Promise<KaamLoginResponse> {
  const phone = normalizeKaamPhone(params.phone);
  const password = validateKaamPassword(params.password);
  const backend = assertKaamBackendReady();

  if (backend.mode === 'mock') {
    const db = readMockDb();
    const nowMs = Date.now();
    const lock = db.lockouts[phone];
    if (lock && lock.lockedUntilMs > nowMs) {
      const minutesLeft = Math.max(1, Math.ceil((lock.lockedUntilMs - nowMs) / 60_000));
      throw new KaamAuthError(
        `Too many wrong password attempts. Locked for ${minutesLeft} minute(s). Use "Forgot password?" to reset.`,
        { code: 'LOCKED_OUT', minutesLeft, remainingAttempts: 0 }
      );
    }

    const acct = db.accounts[phone];
    if (!acct || acct.password !== password) {
      const prevAttempts = lock && lock.lockedUntilMs <= nowMs ? 0 : lock?.attempts || 0;
      const nextAttempts = prevAttempts + 1;
      const locked = nextAttempts >= 5;
      db.lockouts[phone] = {
        attempts: nextAttempts,
        lockedUntilMs: locked ? nowMs + 15 * 60_000 : 0,
      };
      writeMockDb(db);
      if (locked) {
        throw new KaamAuthError(
          '5 wrong password attempts. Locked for 15 minutes. Use "Forgot password?" to reset.',
          { code: 'LOCKED_OUT', minutesLeft: 15, remainingAttempts: 0 }
        );
      }
      const rem = 5 - nextAttempts;
      throw new KaamAuthError(
        `Mobile number or password is incorrect. ${rem} attempt(s) left before 15-min lockout.`,
        { code: 'INVALID_CREDENTIALS', remainingAttempts: rem }
      );
    }

    delete db.lockouts[phone];
    db.currentPhone = phone;
    writeMockDb(db);
    return {
      uid: acct.uid,
      role: acct.role,
      name: acct.name,
      phone,
    };
  }

  const loginRes = await workerFetch<KaamLoginResponse>(backend.baseUrl, '/api/kaam/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone, password }),
  });

  // Also establish local Firebase SDK session
  const [{ signInWithEmailAndPassword }, { auth }] = await Promise.all([
    import('firebase/auth'),
    import('./firebase'),
  ]);
  const cred = await signInWithEmailAndPassword(auth, kaamLoginEmail(phone), password);
  roleCache.set(cred.user.uid, {
    uid: cred.user.uid,
    phone,
    role: loginRes.role,
    name: loginRes.name,
    phoneVerified: true,
  });

  return {
    ...loginRes,
    uid: cred.user.uid,
  };
}

export async function signOutKaamSession(): Promise<void> {
  if (isKaamMockMode()) {
    const db = readMockDb();
    if (db.currentPhone) {
      db.currentPhone = null;
      writeMockDb(db);
    }
  }
  clearKaamRoleCache();
  const [{ signOut }, { auth }] = await Promise.all([
    import('firebase/auth'),
    import('./firebase'),
  ]);
  if (auth.currentUser) {
    await signOut(auth);
  }
}

const INITIAL_UNREADY_SESSION: KaamSessionState = {
  ready: false,
  uid: null,
  role: null,
  isSignedInAccount: false,
  isEmployee: false,
  isEmployer: false,
  phone: '',
  maskedPhone: '',
  name: '',
  isMock: false,
};

const EMPTY_READY_SESSION: KaamSessionState = {
  ...INITIAL_UNREADY_SESSION,
  ready: true,
};

let sharedSession: KaamSessionState = INITIAL_UNREADY_SESSION;
let lastFbUser: User | null = null;
const sessionSubscribers = new Set<(state: KaamSessionState) => void>();
let singletonStarted = false;
let resolveInitPromise: Promise<KaamSessionState> | null = null;
let resolvePending: ((state: KaamSessionState) => void) | null = null;

function broadcastSharedSession(next: KaamSessionState): void {
  sharedSession = next;
  if (next.ready && resolvePending) {
    resolvePending(next);
    resolvePending = null;
  }
  sessionSubscribers.forEach((fn) => fn(next));
}

async function recomputeSharedSession(u: User | null): Promise<KaamSessionState> {
  const mockState = getActiveMockSessionState();
  if (mockState) {
    broadcastSharedSession(mockState);
    return mockState;
  }
  const resolved = await resolveKaamSessionState(u);
  broadcastSharedSession(resolved);
  return resolved;
}

function startSharedSessionSingleton(): void {
  if (singletonStarted || typeof window === 'undefined') return;
  singletonStarted = true;

  if (!resolveInitPromise) {
    resolveInitPromise = new Promise<KaamSessionState>((resolve) => {
      resolvePending = resolve;
    });
  }

  if (isKaamMockMode()) {
    subscribeMockKaamSession(() => {
      void recomputeSharedSession(lastFbUser);
    });
  }

  Promise.all([import('firebase/auth'), import('./firebase')])
    .then(([{ onIdTokenChanged }, { auth }]) => {
      onIdTokenChanged(auth, (u) => {
        lastFbUser = u;
        void recomputeSharedSession(u);
      });
    })
    .catch(() => {
      const mockState = getActiveMockSessionState();
      broadcastSharedSession(mockState || EMPTY_READY_SESSION);
    });
}

export function getKaamSessionSnapshot(): KaamSessionState {
  if (typeof window !== 'undefined' && isKaamMockMode()) {
    const mockState = getActiveMockSessionState();
    if (mockState) return mockState;
  }
  return sharedSession;
}

export async function ensureKaamSessionChecked(): Promise<KaamSessionState> {
  if (typeof window === 'undefined') return EMPTY_READY_SESSION;
  const mockState = getActiveMockSessionState();
  if (mockState) return mockState;
  startSharedSessionSingleton();
  if (sharedSession.ready) return sharedSession;
  if (resolveInitPromise) {
    return resolveInitPromise;
  }
  return EMPTY_READY_SESSION;
}

export function subscribeKaamSession(onChange: (state: KaamSessionState) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  sessionSubscribers.add(onChange);
  startSharedSessionSingleton();
  const snap = getKaamSessionSnapshot();
  if (snap.ready) {
    onChange(snap);
  }
  return () => {
    sessionSubscribers.delete(onChange);
  };
}
