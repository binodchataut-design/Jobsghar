import type { User } from 'firebase/auth';
import type {
  KaamWorkTypeKey,
  WorkerContact,
  WorkerExperienceKey,
  WorkerPayType,
  WorkerProfile,
  WorkerStatus,
} from '../types/portal';
import { getTodayNepalAd } from './bsDate';
import {
  OperationType,
  handleFirestoreError,
  testConnection,
} from './firebase';
import { didWorkerReviewFieldsChange } from './workerAvailability';

export interface WorkerProfileInput {
  firstName: string;
  workTypes: KaamWorkTypeKey[];
  district: string;
  area: string;
  experience: WorkerExperienceKey;
  payType: WorkerPayType;
  payAmount: number | null;
  payNegotiable: boolean;
  note: string;
  whatsappViber: boolean;
  phone: string;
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

function mapWorkerDoc(id: string, d: Record<string, unknown>): WorkerProfile {
  const workTypes = Array.isArray(d.workTypes)
    ? (d.workTypes.map(String) as KaamWorkTypeKey[])
    : [];
  const exp: WorkerExperienceKey =
    d.experience === 'oneYear' || d.experience === 'threeYears'
      ? d.experience
      : 'notNeeded';
  const payType: WorkerPayType = d.payType === 'daily' ? 'daily' : 'monthly';
  const status: WorkerStatus =
    d.status === 'active' || d.status === 'hidden' ? d.status : 'pending';

  return {
    id,
    firstName: String(d.firstName || ''),
    workTypes,
    district: String(d.district || ''),
    area: typeof d.area === 'string' ? d.area : '',
    experience: exp,
    payType,
    payAmount: typeof d.payAmount === 'number' && Number.isFinite(d.payAmount) ? d.payAmount : null,
    payNegotiable: Boolean(d.payNegotiable),
    note: typeof d.note === 'string' ? d.note : '',
    whatsappViber: Boolean(d.whatsappViber),
    status,
    availableToday: Boolean(d.availableToday),
    availableDate: typeof d.availableDate === 'string' ? d.availableDate : '',
    paused: Boolean(d.paused),
    createdAt: tsToIso(d.createdAt),
    updatedAt: tsToIso(d.updatedAt),
  };
}

/**
 * Ensures an authenticated Firebase session for /kaam/profile without loading
 * anonymous auth code on other routes and without overwriting an existing session
 * (such as a Google-signed-in admin or employer).
 */
export async function ensureWorkerAuthSession(): Promise<User> {
  const [{ onAuthStateChanged, signInAnonymously }, { auth }] = await Promise.all([
    import('firebase/auth'),
    import('./firebase'),
  ]);

  void testConnection();

  if (auth.currentUser) {
    return auth.currentUser;
  }

  const initialUser = await new Promise<User | null>((resolve) => {
    const unsub = onAuthStateChanged(auth, (u) => {
      unsub();
      resolve(u);
    });
  });

  if (initialUser) {
    return initialUser;
  }

  const cred = await signInAnonymously(auth);
  return cred.user;
}

export async function hasOwnWorkerProfile(uid: string): Promise<boolean> {
  const [{ db }, { doc, getDoc }] = await Promise.all([
    import('./firebase'),
    import('firebase/firestore'),
  ]);

  try {
    const workerSnap = await getDoc(doc(db, 'workers', uid));
    return workerSnap.exists();
  } catch {
    return false;
  }
}

export async function fetchOwnWorkerProfile(uid: string): Promise<{
  profile: WorkerProfile | null;
  contact: WorkerContact | null;
}> {
  const [{ db }, { doc, getDoc }] = await Promise.all([
    import('./firebase'),
    import('firebase/firestore'),
  ]);

  let workerSnap;
  try {
    workerSnap = await getDoc(doc(db, 'workers', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `workers/${uid}`);
  }

  if (!workerSnap.exists()) {
    return { profile: null, contact: null };
  }

  const profile = mapWorkerDoc(workerSnap.id, workerSnap.data() as Record<string, unknown>);

  let contact: WorkerContact | null = null;
  try {
    const contactSnap = await getDoc(doc(db, 'workerContacts', uid));
    if (contactSnap.exists()) {
      const cd = contactSnap.data() as Record<string, unknown>;
      contact = {
        id: contactSnap.id,
        phone: String(cd.phone || ''),
        createdAt: tsToIso(cd.createdAt),
        updatedAt: tsToIso(cd.updatedAt),
      };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `workerContacts/${uid}`);
  }

  return { profile, contact };
}

export async function createWorkerProfile(
  uid: string,
  input: WorkerProfileInput
): Promise<void> {
  const [{ db }, { doc, writeBatch, serverTimestamp }] = await Promise.all([
    import('./firebase'),
    import('firebase/firestore'),
  ]);

  const batch = writeBatch(db);
  const now = serverTimestamp();

  batch.set(doc(db, 'workers', uid), {
    firstName: input.firstName.trim(),
    workTypes: input.workTypes,
    district: input.district,
    area: input.area.trim(),
    experience: input.experience,
    payType: input.payType,
    payAmount: input.payNegotiable ? null : input.payAmount,
    payNegotiable: input.payNegotiable,
    note: input.note.trim(),
    whatsappViber: input.whatsappViber,
    status: 'pending',
    availableToday: false,
    availableDate: '',
    paused: false,
    createdAt: now,
    updatedAt: now,
  });

  batch.set(doc(db, 'workerContacts', uid), {
    phone: input.phone.trim(),
    createdAt: now,
    updatedAt: now,
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `workers/${uid}`);
  }
}

export async function updateOwnWorkerProfile(
  uid: string,
  prev: WorkerProfile,
  prevContactExists: boolean,
  input: WorkerProfileInput
): Promise<{ nextStatus: WorkerStatus; resetToPending: boolean }> {
  const [{ db }, { doc, writeBatch, serverTimestamp }] = await Promise.all([
    import('./firebase'),
    import('firebase/firestore'),
  ]);

  const reviewChanged = didWorkerReviewFieldsChange(prev, {
    workTypes: input.workTypes,
    district: input.district,
    note: input.note,
  });
  const resetToPending = reviewChanged && prev.status === 'active';
  const nextStatus: WorkerStatus = resetToPending ? 'pending' : prev.status;

  const batch = writeBatch(db);
  const now = serverTimestamp();

  const workerPatch: Record<string, unknown> = {
    firstName: input.firstName.trim(),
    workTypes: input.workTypes,
    district: input.district,
    area: input.area.trim(),
    experience: input.experience,
    payType: input.payType,
    payAmount: input.payNegotiable ? null : input.payAmount,
    payNegotiable: input.payNegotiable,
    note: input.note.trim(),
    whatsappViber: input.whatsappViber,
    updatedAt: now,
  };

  if (resetToPending) {
    workerPatch.status = 'pending';
    workerPatch.availableToday = false;
    workerPatch.availableDate = '';
  }

  batch.update(doc(db, 'workers', uid), workerPatch);

  const contactRef = doc(db, 'workerContacts', uid);
  if (prevContactExists) {
    batch.update(contactRef, {
      phone: input.phone.trim(),
      updatedAt: now,
    });
  } else {
    batch.set(contactRef, {
      phone: input.phone.trim(),
      createdAt: now,
      updatedAt: now,
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `workers/${uid}`);
  }

  return { nextStatus, resetToPending };
}

export async function setWorkerAvailableToday(
  uid: string,
  available: boolean
): Promise<string> {
  const [{ db }, { doc, updateDoc, serverTimestamp }] = await Promise.all([
    import('./firebase'),
    import('firebase/firestore'),
  ]);

  const availableDate = available ? getTodayNepalAd() : '';
  try {
    await updateDoc(doc(db, 'workers', uid), {
      availableToday: available,
      availableDate,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `workers/${uid}`);
  }
  return availableDate;
}

export async function setWorkerPaused(
  uid: string,
  paused: boolean
): Promise<void> {
  const [{ db }, { doc, updateDoc, serverTimestamp }] = await Promise.all([
    import('./firebase'),
    import('firebase/firestore'),
  ]);

  const patch: Record<string, unknown> = {
    paused,
    updatedAt: serverTimestamp(),
  };
  if (paused) {
    patch.availableToday = false;
  }

  try {
    await updateDoc(doc(db, 'workers', uid), patch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `workers/${uid}`);
  }
}
