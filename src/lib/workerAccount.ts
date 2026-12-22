import type { User } from 'firebase/auth';
import { fromNepaliDigits } from './bsDate';
import { isLikelyNepalMobile, normalizeNepalDigitsForChat } from './phone';
import { ensureWorkerAuthSession, hasOwnWorkerProfile } from './workerProfile';

export const WORKER_LOGIN_EMAIL_DOMAIN = '@worker.id.jobsghar.com';

export interface AuthUserLike {
  isAnonymous?: boolean | null;
  email?: string | null;
}

export class WorkerAccountError extends Error {
  code?: string;
  requiresConfirm?: boolean;

  constructor(message: string, opts?: { code?: string; requiresConfirm?: boolean }) {
    super(message);
    this.name = 'WorkerAccountError';
    this.code = opts?.code;
    this.requiresConfirm = opts?.requiresConfirm;
  }
}

export function isAnonymousProfileSwitchError(err: unknown): boolean {
  return Boolean(
    err &&
      typeof err === 'object' &&
      'requiresConfirm' in err &&
      (err as { requiresConfirm?: unknown }).requiresConfirm === true
  );
}

/**
 * Normalizes a Nepal mobile number (10 digits starting with 96/97/98)
 * using the existing helpers in src/lib/phone.ts and formats it as the
 * synthetic email used for worker email/password authentication.
 */
export function normalizeWorkerPhone10(phone: string): string {
  const raw = (phone || '').trim();
  const converted = fromNepaliDigits(raw);
  if (!converted || /[a-zA-Z\u0900-\u097F]/.test(converted)) {
    throw new Error('Invalid Nepal mobile number');
  }
  const ascii = converted.replace(/[\s\-()]/g, '');
  const cleaned = ascii.startsWith('+') ? ascii.slice(1) : ascii;
  if (!/^\d+$/.test(cleaned) || !isLikelyNepalMobile(ascii)) {
    throw new Error('Invalid Nepal mobile number');
  }
  const withCountry = normalizeNepalDigitsForChat(cleaned);
  const phone10 =
    withCountry.length === 13 && withCountry.startsWith('977')
      ? withCountry.slice(3)
      : '';
  if (!/^(96|97|98)\d{8}$/.test(phone10)) {
    throw new Error('Invalid Nepal mobile number');
  }
  return phone10;
}

export function workerLoginEmail(phone: string): string {
  const phone10 = normalizeWorkerPhone10(phone);
  return `${phone10}${WORKER_LOGIN_EMAIL_DOMAIN}`;
}

export function workerPhoneFromLoginEmail(email?: string | null): string {
  const raw = (email || '').trim().toLowerCase();
  const match = /^(9[678]\d{8})@worker\.id\.jobsghar\.com$/.exec(raw);
  return match ? match[1] : '';
}

export function maskWorkerPhone(phone: string): string {
  const digits = fromNepaliDigits(phone || '').replace(/\D/g, '');
  if (digits.length === 10) {
    return `${digits.slice(0, 2)}XXXXXX${digits.slice(-2)}`;
  }
  if (digits.length >= 4) {
    return `${digits.slice(0, 2)}XXXXXX${digits.slice(-2)}`;
  }
  return phone || '—';
}

export function isWorkerAccountUser(user: AuthUserLike | null | undefined): boolean {
  if (!user || user.isAnonymous) return false;
  const email = (user.email || '').trim().toLowerCase();
  return email.endsWith(WORKER_LOGIN_EMAIL_DOMAIN);
}

export function isEmployerAccountUser(user: AuthUserLike | null | undefined): boolean {
  if (!user || user.isAnonymous) return false;
  return !isWorkerAccountUser(user);
}

export function mapWorkerAuthError(err: unknown, lang: 'en' | 'ne' = 'ne'): string {
  if (err instanceof WorkerAccountError) {
    return err.message;
  }
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code || '').trim()
      : '';

  if (code === 'auth/email-already-in-use') {
    return lang === 'en'
      ? 'This number already has an account. Please log in.'
      : 'यो नम्बरमा खाता छ, लगइन गर्नुहोस्';
  }
  if (code === 'auth/credential-already-in-use') {
    return lang === 'en'
      ? 'This number is already linked to an account. Please log in.'
      : 'यो नम्बरमा पहिले नै खाता छ, लगइन गर्नुहोस्।';
  }
  if (code === 'auth/weak-password') {
    return lang === 'en'
      ? 'Password must be at least 8 characters.'
      : 'पासवर्ड कम्तीमा ८ अक्षरको राख्नुहोस्।';
  }
  if (code === 'auth/network-request-failed') {
    return lang === 'en'
      ? 'Network error. Check your internet connection and try again.'
      : 'इन्टरनेट जडान जाँच गरेर फेरि प्रयास गर्नुहोस्।';
  }
  if (code === 'auth/too-many-requests') {
    return lang === 'en'
      ? 'Too many attempts. Please try again shortly.'
      : 'धेरै प्रयास भयो। केही बेरपछि फेरि प्रयास गर्नुहोस्।';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return lang === 'en'
      ? 'Mobile number or password is incorrect.'
      : 'मोबाइल नम्बर वा पासवर्ड मिलेन।';
  }
  if (code === 'auth/operation-not-allowed') {
    return lang === 'en'
      ? 'Worker account login is currently unavailable. Please contact us.'
      : 'खाता सेवा अहिले उपलब्ध छैन। कृपया सम्पर्क गर्नुहोस्।';
  }
  return lang === 'en'
    ? 'Could not complete request. Please try again.'
    : 'प्रक्रिया पूरा हुन सकेन। कृपया फेरि प्रयास गर्नुहोस्।';
}

export function subscribeWorkerAuth(onChange: (user: User | null) => void): () => void {
  let active = true;
  let unsub: (() => void) | undefined;

  Promise.all([import('firebase/auth'), import('./firebase')])
    .then(([{ onIdTokenChanged }, { auth }]) => {
      if (!active) return;
      unsub = onIdTokenChanged(auth, (u) => {
        if (!active) return;
        onChange(u);
      });
    })
    .catch(() => {
      if (active) onChange(null);
    });

  return () => {
    active = false;
    if (unsub) unsub();
  };
}

export async function registerWorkerAccount(phone: string, password: string): Promise<User> {
  let email = '';
  try {
    email = workerLoginEmail(phone);
  } catch {
    throw new WorkerAccountError('मान्य १० अंकको मोबाइल नम्बर राख्नुहोस्।');
  }
  if (password.length < 8) {
    throw new WorkerAccountError('पासवर्ड कम्तीमा ८ अक्षरको राख्नुहोस्।', {
      code: 'auth/weak-password',
    });
  }

  const currentUser = await ensureWorkerAuthSession();

  if (isEmployerAccountUser(currentUser)) {
    throw new WorkerAccountError(
      'तपाईं रोजगारदाता खाताबाट लगइन हुनुहुन्छ। पहिले लगआउट गरेर कामदार खाता बनाउनुहोस्।'
    );
  }
  if (isWorkerAccountUser(currentUser)) {
    throw new WorkerAccountError('यो सत्रमा कामदार खाता पहिले नै बनेको छ।');
  }

  const { EmailAuthProvider, linkWithCredential } = await import('firebase/auth');
  const credential = EmailAuthProvider.credential(email, password);
  const linked = await linkWithCredential(currentUser, credential);
  return linked.user;
}

export async function signInWorkerWithPhone(
  phone: string,
  password: string,
  options?: { confirmDiscardAnonymousProfile?: boolean }
): Promise<User> {
  let email = '';
  try {
    email = workerLoginEmail(phone);
  } catch {
    throw new WorkerAccountError('मान्य १० अंकको मोबाइल नम्बर राख्नुहोस्।');
  }
  if (password.length < 8) {
    throw new WorkerAccountError('पासवर्ड कम्तीमा ८ अक्षरको राख्नुहोस्।', {
      code: 'auth/weak-password',
    });
  }

  const [{ onAuthStateChanged, signInWithEmailAndPassword }, { auth, testConnection }] =
    await Promise.all([import('firebase/auth'), import('./firebase')]);

  void testConnection();

  let currentUser = auth.currentUser;
  if (!currentUser) {
    currentUser = await new Promise<User | null>((resolve) => {
      const unsub = onAuthStateChanged(auth, (u) => {
        unsub();
        resolve(u);
      });
    });
  }

  if (isEmployerAccountUser(currentUser)) {
    throw new WorkerAccountError(
      'तपाईं रोजगारदाता खाताबाट लगइन हुनुहुन्छ। कामदार खातामा जान पहिले लगआउट गर्नुहोस्।'
    );
  }

  if (currentUser && currentUser.isAnonymous && !options?.confirmDiscardAnonymousProfile) {
    const hasProfile = await hasOwnWorkerProfile(currentUser.uid);
    if (hasProfile) {
      throw new WorkerAccountError('यो फोनको अस्थायी प्रोफाइल हट्नेछ। जारी राख्ने?', {
        requiresConfirm: true,
      });
    }
  }

  const cred = await signInWithEmailAndPassword(auth, email, password);
  return cred.user;
}

export async function signOutWorker(): Promise<void> {
  const [{ signOut }, { auth }] = await Promise.all([
    import('firebase/auth'),
    import('./firebase'),
  ]);
  await signOut(auth);
}
