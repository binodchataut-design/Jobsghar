import type { User } from 'firebase/auth';
import type { EmployerProfile } from '../types/portal';
import { fromNepaliDigits } from './bsDate';
import { OperationType, handleFirestoreError } from './firebase';

export interface EmployerProfileInput {
  businessName: string;
  contactName: string;
  phone: string;
  panNumber: string;
  district: string;
}

const EMPLOYER_PHONE_RE = /^[0-9+\-\s]{7,20}$/;

export function normalizeEmployerPan(raw: string): string {
  return fromNepaliDigits(raw).replace(/\D/g, '').slice(0, 9);
}

export function isValidEmployerPan(raw: string): boolean {
  return /^[0-9]{9}$/.test(normalizeEmployerPan(raw));
}

export function normalizeEmployerPhone(raw: string): { valid: boolean; formatted: string } {
  const ascii = fromNepaliDigits(raw).trim();
  if (!ascii || !EMPLOYER_PHONE_RE.test(ascii)) {
    return { valid: false, formatted: '' };
  }
  const digits = ascii.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) {
    return { valid: false, formatted: '' };
  }
  return { valid: true, formatted: ascii.slice(0, 20) };
}

function tsToIso(val: unknown): string | undefined {
  if (val && typeof val === 'object' && 'toDate' in val) {
    const fn = (val as { toDate?: () => Date }).toDate;
    if (typeof fn === 'function') {
      return fn.call(val).toISOString();
    }
  }
  if (typeof val === 'string' && val.trim()) return val;
  return undefined;
}

export function mapEmployerDoc(id: string, d: Record<string, unknown>): EmployerProfile {
  return {
    id,
    businessName: String(d.businessName || ''),
    contactName: String(d.contactName || ''),
    phone: String(d.phone || ''),
    panNumber: String(d.panNumber || ''),
    district: String(d.district || ''),
    verified: Boolean(d.verified),
    createdAt: tsToIso(d.createdAt),
    updatedAt: tsToIso(d.updatedAt),
  };
}

export function employerLoginEmail(phone: string): string {
  const raw = (phone || '').trim();
  if (!raw || /[a-zA-Z\u0900-\u097F]/.test(raw)) {
    throw new Error('Invalid Nepal mobile number');
  }
  const stripped = fromNepaliDigits(raw).replace(/[\s\-().+]/g, '');
  if (!/^\d+$/.test(stripped)) {
    throw new Error('Invalid Nepal mobile number');
  }
  let digits = stripped;
  if (digits.length === 13 && digits.startsWith('977')) {
    digits = digits.slice(3);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  if (!/^9[678]\d{8}$/.test(digits)) {
    throw new Error('Invalid Nepal mobile number');
  }
  return `${digits}@id.jobsghar.com`;
}

export function employerPhoneFromLoginEmail(email?: string | null): string {
  const raw = (email || '').trim().toLowerCase();
  const match = /^(9[678]\d{8})@id\.jobsghar\.com$/.exec(raw);
  return match ? match[1] : '';
}

export function mapEmployerAuthError(code: string, lang: 'en' | 'ne' = 'ne'): string {
  const normalized = (code || '').trim();
  if (normalized === 'auth/email-already-in-use') {
    return lang === 'en'
      ? 'This mobile number is already registered. Please log in.'
      : 'यो नम्बर पहिले नै दर्ता भइसकेको छ। लगइन गर्नुहोस्।';
  }
  if (
    normalized === 'auth/invalid-credential' ||
    normalized === 'auth/wrong-password' ||
    normalized === 'auth/user-not-found'
  ) {
    return lang === 'en'
      ? 'Mobile number or password is incorrect.'
      : 'नम्बर वा पासवर्ड मिलेन।';
  }
  if (normalized === 'auth/weak-password') {
    return lang === 'en'
      ? 'Password must be at least 8 characters.'
      : 'पासवर्ड कम्तीमा ८ अक्षरको राख्नुहोस्।';
  }
  if (normalized === 'auth/too-many-requests') {
    return lang === 'en'
      ? 'Too many attempts. Please try again shortly.'
      : 'धेरै प्रयास भयो। केही बेरपछि फेरि प्रयास गर्नुहोस्।';
  }
  if (normalized === 'auth/operation-not-allowed') {
    return lang === 'en'
      ? 'Login is not available right now. Please contact the JobsGhar team.'
      : 'लगइन अहिले उपलब्ध छैन। JobsGhar टोलीलाई भन्नुहोस्।';
  }
  return lang === 'en'
    ? 'Could not sign in or register. Please try again.'
    : 'लगइन वा दर्ता गर्न सकिएन। कृपया फेरि प्रयास गर्नुहोस्।';
}

export function subscribeEmployerAuth(onChange: (user: User | null) => void): () => void {
  let active = true;
  let unsub: (() => void) | undefined;

  Promise.all([import('firebase/auth'), import('./firebase')])
    .then(([{ onAuthStateChanged }, { auth, testConnection: checkConn }]) => {
      if (!active) return;
      void checkConn();
      unsub = onAuthStateChanged(auth, (u) => {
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

export async function registerEmployerAccount(phone: string, password: string): Promise<User> {
  const email = employerLoginEmail(phone);
  const [{ createUserWithEmailAndPassword }, { auth, testConnection: checkConn }] = await Promise.all([
    import('firebase/auth'),
    import('./firebase'),
  ]);
  void checkConn();
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  return cred.user;
}

export async function signInEmployerWithPhone(phone: string, password: string): Promise<User> {
  const email = employerLoginEmail(phone);
  const [{ signInWithEmailAndPassword }, { auth, testConnection: checkConn }] = await Promise.all([
    import('firebase/auth'),
    import('./firebase'),
  ]);
  void checkConn();
  const cred = await signInWithEmailAndPassword(auth, email, password);
  return cred.user;
}

export async function signOutEmployer(): Promise<void> {
  const [{ signOut }, { auth }] = await Promise.all([
    import('firebase/auth'),
    import('./firebase'),
  ]);
  await signOut(auth);
}

export async function fetchOwnEmployerProfile(uid: string): Promise<EmployerProfile | null> {
  const [{ db }, { doc, getDoc }] = await Promise.all([
    import('./firebase'),
    import('firebase/firestore'),
  ]);

  const path = `employers/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'employers', uid));
    if (!snap.exists()) return null;
    return mapEmployerDoc(snap.id, snap.data() as Record<string, unknown>);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function createEmployerProfile(
  uid: string,
  input: EmployerProfileInput
): Promise<void> {
  const [{ db }, { doc, setDoc, serverTimestamp }] = await Promise.all([
    import('./firebase'),
    import('firebase/firestore'),
  ]);

  const path = `employers/${uid}`;
  const now = serverTimestamp();

  try {
    await setDoc(doc(db, 'employers', uid), {
      businessName: input.businessName.trim().slice(0, 120),
      contactName: input.contactName.trim().slice(0, 80),
      phone: input.phone.trim().slice(0, 20),
      panNumber: normalizeEmployerPan(input.panNumber),
      district: input.district,
      verified: false,
      createdAt: now,
      updatedAt: now,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateOwnEmployerProfile(
  uid: string,
  input: EmployerProfileInput
): Promise<void> {
  const [{ db }, { doc, updateDoc, serverTimestamp }] = await Promise.all([
    import('./firebase'),
    import('firebase/firestore'),
  ]);

  const path = `employers/${uid}`;

  try {
    await updateDoc(doc(db, 'employers', uid), {
      businessName: input.businessName.trim().slice(0, 120),
      contactName: input.contactName.trim().slice(0, 80),
      phone: input.phone.trim().slice(0, 20),
      panNumber: normalizeEmployerPan(input.panNumber),
      district: input.district,
      verified: false,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}
