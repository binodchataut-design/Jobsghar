import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { isJobExpired } from './bsDate';
import type {
  EmployerProfile,
  KaamWorkTypeKey,
  WorkerExperienceKey,
  WorkerPayType,
  WorkerProfile,
  WorkerReveal,
  WorkerStatus,
} from '../types/portal';
import { db, OperationType, handleFirestoreError } from './firebase';
import { mapEmployerDoc } from './employerProfile';

export interface WorkerWithContact extends WorkerProfile {
  phone?: string;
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

function mapWorkerAdminDoc(id: string, d: Record<string, unknown>, phone?: string): WorkerWithContact {
  const workTypes = Array.isArray(d.workTypes)
    ? (d.workTypes.map(String) as KaamWorkTypeKey[])
    : [];
  const exp: WorkerExperienceKey =
    d.experience === 'oneYear' || d.experience === 'threeYears' ? d.experience : 'notNeeded';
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
    phone,
  };
}

export async function fetchAllEmployersAdmin(): Promise<EmployerProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'employers'), limit(200)));
    const items: EmployerProfile[] = [];
    snap.forEach((docSnap) => {
      items.push(mapEmployerDoc(docSnap.id, docSnap.data() as Record<string, unknown>));
    });
    return items.sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'employers');
  }
}

export async function updateEmployerVerifiedAdmin(
  uid: string,
  verified: boolean
): Promise<void> {
  const path = `employers/${uid}`;
  try {
    await updateDoc(doc(db, 'employers', uid), {
      verified,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function applyVerifiedEmployerBusinessNameToJobsAdmin(
  employerUid: string,
  businessName: string,
  todayAd: string
): Promise<{ openCount: number; updatedCount: number }> {
  const cleanName = businessName.trim().slice(0, 120);
  if (!cleanName) {
    throw new Error('Verified business name cannot be empty.');
  }
  const path = 'jobs';
  try {
    const q = query(
      collection(db, 'jobs'),
      where('employerUid', '==', employerUid),
      where('status', '==', 'published')
    );
    const snap = await getDocs(q);
    const openDocs = snap.docs.filter((docSnap) => {
      const d = docSnap.data();
      if (d.category !== 'Skilled & Field') return false;
      const deadline = typeof d.deadline === 'string' ? d.deadline : '';
      return !deadline || !isJobExpired(deadline, todayAd);
    });
    const targets = openDocs.filter((docSnap) => {
      const d = docSnap.data();
      const current = typeof d.company === 'string' ? d.company : '';
      return current !== cleanName || d.panVerified !== true;
    });

    const CHUNK_SIZE = 400;
    for (let i = 0; i < targets.length; i += CHUNK_SIZE) {
      const chunk = targets.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const docSnap of chunk) {
        batch.update(docSnap.ref, {
          company: cleanName,
          panVerified: true,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }

    return {
      openCount: openDocs.length,
      updatedCount: targets.length,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchAllWorkersAdmin(): Promise<WorkerWithContact[]> {
  let workersSnap;
  try {
    workersSnap = await getDocs(query(collection(db, 'workers'), limit(200)));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'workers');
  }

  const phoneMap = new Map<string, string>();
  try {
    const contactsSnap = await getDocs(query(collection(db, 'workerContacts'), limit(200)));
    contactsSnap.forEach((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      if (typeof d.phone === 'string' && d.phone.trim()) {
        phoneMap.set(docSnap.id, d.phone.trim());
      }
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'workerContacts');
  }

  const items: WorkerWithContact[] = [];
  workersSnap.forEach((docSnap) => {
    items.push(
      mapWorkerAdminDoc(
        docSnap.id,
        docSnap.data() as Record<string, unknown>,
        phoneMap.get(docSnap.id)
      )
    );
  });

  return items.sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''));
}

export async function updateWorkerStatusAdmin(
  uid: string,
  status: WorkerStatus
): Promise<void> {
  const path = `workers/${uid}`;
  try {
    await updateDoc(doc(db, 'workers', uid), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchAllWorkerRevealsAdmin(): Promise<WorkerReveal[]> {
  try {
    const snap = await getDocs(query(collection(db, 'workerReveals'), limit(200)));
    const items: WorkerReveal[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      items.push({
        id: docSnap.id,
        employerUid: String(d.employerUid || ''),
        workerId: String(d.workerId || ''),
        createdAt: tsToIso(d.createdAt),
      });
    });
    return items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'workerReveals');
  }
}
