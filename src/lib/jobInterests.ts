import {
  DAILY_INTEREST_LIMIT,
  buildInterestCounterId,
  buildInterestId,
  getNepalDateKey,
  validateInterestInput,
} from './interestHelpers';
import type {
  JobInterest,
  JobInterestBestTime,
  JobInterestStatus,
} from '../types/portal';

const SAVED_WORKER_INTEREST_KEY = 'jobsghar_kaam_worker_interest_v1';

export interface SavedWorkerInterestProfile {
  name: string;
  phone: string;
  district: string;
  bestTime: JobInterestBestTime;
}

export function loadSavedWorkerInterestProfile(): SavedWorkerInterestProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SAVED_WORKER_INTEREST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedWorkerInterestProfile>;
    if (
      typeof parsed?.name === 'string' &&
      typeof parsed?.phone === 'string' &&
      typeof parsed?.district === 'string' &&
      (parsed.bestTime === 'any' ||
        parsed.bestTime === 'morning' ||
        parsed.bestTime === 'day' ||
        parsed.bestTime === 'evening')
    ) {
      return {
        name: parsed.name,
        phone: parsed.phone,
        district: parsed.district,
        bestTime: parsed.bestTime,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveWorkerInterestProfile(
  profile: SavedWorkerInterestProfile
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      SAVED_WORKER_INTEREST_KEY,
      JSON.stringify(profile)
    );
  } catch {
    // Ignore storage errors
  }
}

export function mapJobInterestError(
  err: unknown,
  lang: 'np' | 'en' = 'np'
): string {
  const msg = err instanceof Error ? err.message : String(err || '');
  const code =
    typeof err === 'object' && err && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';

  if (msg === 'DAILY_LIMIT') {
    return lang === 'en'
      ? 'Daily limit reached. Please try again tomorrow.'
      : 'आजको लागि धेरै रुचि पठाइयो। भोलि फेरि प्रयास गर्नुहोस्।';
  }
  if (msg === 'INVALID_INPUT') {
    return lang === 'en'
      ? 'Please check your name, mobile number, district, and consent.'
      : 'कृपया नाम, मोबाइल नम्बर, जिल्ला र सहमति जाँच गर्नुहोस्।';
  }
  if (code.includes('permission-denied') || msg.includes('permission-denied')) {
    return lang === 'en'
      ? 'Could not send interest right now (rules may not be published yet or daily limit reached).'
      : 'अहिले रुचि पठाउन मिलेन (नियम प्रकाशित नभएको वा आजको सीमा पुगेको हुन सक्छ)।';
  }
  if (
    code.includes('unavailable') ||
    msg.includes('offline') ||
    msg.includes('network')
  ) {
    return lang === 'en'
      ? 'Check your internet connection and try again.'
      : 'इन्टरनेट जडान जाँच गरेर फेरि प्रयास गर्नुहोस्।';
  }
  if (code.includes('not-found') || code.includes('failed-precondition')) {
    return lang === 'en'
      ? 'This job is no longer accepting interest.'
      : 'यो जागिर अहिले उपलब्ध छैन।';
  }
  return lang === 'en'
    ? 'Something went wrong. Please try again.'
    : 'केही समस्या आयो। कृपया फेरि प्रयास गर्नुहोस्।';
}

export async function fetchOwnJobInterestStatus(jobId: string): Promise<boolean> {
  if (!jobId) return false;
  const [{ auth, db }, { doc, getDoc }] = await Promise.all([
    import('./firebase'),
    import('firebase/firestore'),
  ]);
  const uid = auth.currentUser?.uid;
  if (!uid) return false;
  try {
    const snap = await getDoc(
      doc(db, 'jobInterests', buildInterestId(uid, jobId))
    );
    return snap.exists();
  } catch {
    return false;
  }
}

export async function submitKaamInterest(params: {
  jobId: string;
  employerUid: string;
  name: string;
  phone: string;
  district: string;
  bestTime: JobInterestBestTime;
  consent: boolean;
}): Promise<void> {
  const validated = validateInterestInput({
    name: params.name,
    phone: params.phone,
    district: params.district,
    bestTime: params.bestTime,
    consent: params.consent,
  });
  if (!validated.ok) {
    throw new Error('INVALID_INPUT');
  }
  if (!params.jobId || !params.employerUid) {
    throw new Error('not-found');
  }

  const [
    { ensureWorkerAuthSession },
    { db },
    { doc, getDoc, increment, serverTimestamp, writeBatch },
  ] = await Promise.all([
    import('./workerProfile'),
    import('./firebase'),
    import('firebase/firestore'),
  ]);

  const workerUser = await ensureWorkerAuthSession();
  const uid = workerUser.uid;
  const counterId = buildInterestCounterId(uid);
  const counterRef = doc(db, 'interestCounters', counterId);
  const interestRef = doc(db, 'jobInterests', buildInterestId(uid, params.jobId));

  try {
    const counterSnap = await getDoc(counterRef);
    const currentCount = counterSnap.exists()
      ? Number(counterSnap.data()?.count || 0)
      : 0;
    if (currentCount >= DAILY_INTEREST_LIMIT) {
      throw new Error('DAILY_LIMIT');
    }
  } catch (err) {
    if (err instanceof Error && err.message === 'DAILY_LIMIT') {
      throw err;
    }
    // Let batch write enforce the rule if read failed
  }

  const batch = writeBatch(db);
  batch.set(interestRef, {
    jobId: params.jobId,
    employerUid: params.employerUid,
    workerUid: uid,
    name: validated.data.name,
    phone: validated.data.phone,
    district: validated.data.district,
    bestTime: validated.data.bestTime,
    consent: true,
    status: 'new',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(
    counterRef,
    {
      workerUid: uid,
      dateKey: getNepalDateKey(),
      count: increment(1),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  await batch.commit();

  saveWorkerInterestProfile({
    name: validated.data.name,
    phone: validated.data.phone,
    district: validated.data.district,
    bestTime: validated.data.bestTime,
  });
}

export async function withdrawKaamInterest(jobId: string): Promise<void> {
  if (!jobId) return;
  const [{ ensureWorkerAuthSession }, { db }, { deleteDoc, doc }] =
    await Promise.all([
      import('./workerProfile'),
      import('./firebase'),
      import('firebase/firestore'),
    ]);
  const workerUser = await ensureWorkerAuthSession();
  await deleteDoc(doc(db, 'jobInterests', buildInterestId(workerUser.uid, jobId)));
}

function toIsoString(val: unknown): string | undefined {
  if (!val) return undefined;
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && val !== null && 'toDate' in val) {
    const fn = (val as { toDate?: () => Date }).toDate;
    if (typeof fn === 'function') {
      return fn.call(val).toISOString();
    }
  }
  return undefined;
}

export async function fetchEmployerJobInterests(
  employerUid: string
): Promise<JobInterest[]> {
  if (!employerUid) return [];
  const [{ db }, { collection, getDocs, query, where }] = await Promise.all([
    import('./firebase'),
    import('firebase/firestore'),
  ]);
  const snap = await getDocs(
    query(
      collection(db, 'jobInterests'),
      where('employerUid', '==', employerUid)
    )
  );
  const items: JobInterest[] = snap.docs.map((docSnap) => {
    const d = docSnap.data() as Record<string, unknown>;
    return {
      id: docSnap.id,
      jobId: String(d.jobId || ''),
      employerUid: String(d.employerUid || ''),
      workerUid: String(d.workerUid || ''),
      name: String(d.name || ''),
      phone: String(d.phone || ''),
      district: String(d.district || ''),
      bestTime:
        d.bestTime === 'morning' ||
        d.bestTime === 'day' ||
        d.bestTime === 'evening'
          ? d.bestTime
          : 'any',
      consent: Boolean(d.consent),
      status:
        d.status === 'called' || d.status === 'not_suitable'
          ? d.status
          : 'new',
      createdAt: toIsoString(d.createdAt),
      updatedAt: toIsoString(d.updatedAt),
    };
  });
  items.sort((a, b) => {
    const ta = a.createdAt ? Date.parse(a.createdAt) : 0;
    const tb = b.createdAt ? Date.parse(b.createdAt) : 0;
    return tb - ta;
  });
  return items;
}

export async function updateJobInterestStatus(
  interestId: string,
  status: JobInterestStatus
): Promise<void> {
  if (!interestId) return;
  const [{ db }, { doc, serverTimestamp, updateDoc }] = await Promise.all([
    import('./firebase'),
    import('firebase/firestore'),
  ]);
  await updateDoc(doc(db, 'jobInterests', interestId), {
    status,
    updatedAt: serverTimestamp(),
  });
}
