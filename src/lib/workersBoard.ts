import type {
  KaamWorkTypeKey,
  WorkerExperienceKey,
  WorkerPayType,
  WorkerProfile,
  WorkerStatus,
} from '../types/portal';
import { isWorkerAvailableToday } from './workerAvailability';
import {
  normalizeKaamWorkTypeKey,
  normalizeKaamWorkTypeList,
} from './kaamWorkTypes';

export type WorkerPayFilter = 'all' | 'daily' | 'monthly' | 'negotiable';

export interface WorkersBoardFilters {
  workType: KaamWorkTypeKey | 'all';
  district: string;
  availableTodayOnly: boolean;
  payFilter: WorkerPayFilter;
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

function mapWorkerBoardDoc(id: string, d: Record<string, unknown>): WorkerProfile {
  const workTypes = normalizeKaamWorkTypeList(d.workTypes);
  const experience: WorkerExperienceKey =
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
    experience,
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
 * Pure sort: workers available today (matching Nepal todayAd) first, then newest updated/created.
 */
export function sortWorkersForBoard(workers: WorkerProfile[], todayAd: string): WorkerProfile[] {
  return [...workers].sort((a, b) => {
    const aAvail = isWorkerAvailableToday(a, todayAd) ? 1 : 0;
    const bAvail = isWorkerAvailableToday(b, todayAd) ? 1 : 0;
    if (aAvail !== bAvail) return bAvail - aAvail;
    const aTime = a.updatedAt || a.createdAt || '';
    const bTime = b.updatedAt || b.createdAt || '';
    return bTime.localeCompare(aTime);
  });
}

/**
 * Pure filter + sort for the Kaam Workers Board.
 */
export function filterWorkersForBoard(
  workers: WorkerProfile[],
  filters: WorkersBoardFilters,
  todayAd: string
): WorkerProfile[] {
  const filtered = workers.filter((w) => {
    if (w.status !== 'active' || w.paused) return false;
    if (
      filters.workType !== 'all' &&
      !w.workTypes.some((wt) => normalizeKaamWorkTypeKey(wt) === filters.workType)
    ) {
      return false;
    }
    if (filters.district && w.district !== filters.district) {
      return false;
    }
    if (filters.availableTodayOnly && !isWorkerAvailableToday(w, todayAd)) {
      return false;
    }
    if (filters.payFilter === 'negotiable' && !w.payNegotiable) {
      return false;
    }
    if (filters.payFilter === 'daily' && (w.payNegotiable || w.payType !== 'daily')) {
      return false;
    }
    if (filters.payFilter === 'monthly' && (w.payNegotiable || w.payType !== 'monthly')) {
      return false;
    }
    return true;
  });

  return sortWorkersForBoard(filtered, todayAd);
}

/**
 * Fetch active, non-paused worker profiles.
 * Caller MUST only invoke when the current user is a PAN-verified employer.
 */
export async function fetchActiveWorkersForBoard(): Promise<WorkerProfile[]> {
  const [{ db, OperationType, handleFirestoreError }, { collection, getDocs, limit, query, where }] =
    await Promise.all([import('./firebase'), import('firebase/firestore')]);

  try {
    const snap = await getDocs(
      query(
        collection(db, 'workers'),
        where('status', '==', 'active'),
        where('paused', '==', false),
        limit(200)
      )
    );
    const items: WorkerProfile[] = [];
    snap.forEach((docSnap) => {
      items.push(mapWorkerBoardDoc(docSnap.id, docSnap.data() as Record<string, unknown>));
    });
    return items;
  } catch (err) {
    throw handleFirestoreError(err, OperationType.LIST, 'workers');
  }
}

/**
 * Fetch worker IDs already revealed by this verified employer.
 */
export async function fetchOwnWorkerReveals(employerUid: string): Promise<Set<string>> {
  const [{ db, OperationType, handleFirestoreError }, { collection, getDocs, limit, query, where }] =
    await Promise.all([import('./firebase'), import('firebase/firestore')]);

  try {
    const snap = await getDocs(
      query(collection(db, 'workerReveals'), where('employerUid', '==', employerUid), limit(200))
    );
    const revealedIds = new Set<string>();
    snap.forEach((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      if (typeof d.workerId === 'string' && d.workerId.trim()) {
        revealedIds.add(d.workerId.trim());
      }
    });
    return revealedIds;
  } catch (err) {
    throw handleFirestoreError(err, OperationType.LIST, 'workerReveals');
  }
}

/**
 * Logged reveal flow:
 * 1. If workerReveals/{employerUid}_{workerId} does not exist yet, create it (create-only audit log).
 * 2. Read workerContacts/{workerId} (enforced by Firestore rules via exists(workerReveals/...)).
 */
export async function revealWorkerContact(
  employerUid: string,
  workerId: string,
  alreadyRevealed = false
): Promise<{ phone: string }> {
  const [{ db, OperationType, handleFirestoreError }, { doc, getDoc, setDoc, serverTimestamp }] =
    await Promise.all([import('./firebase'), import('firebase/firestore')]);

  const revealId = `${employerUid}_${workerId}`;
  const revealPath = `workerReveals/${revealId}`;
  const revealRef = doc(db, 'workerReveals', revealId);

  if (!alreadyRevealed) {
    let existsAlready = false;
    try {
      const existingSnap = await getDoc(revealRef);
      existsAlready = existingSnap.exists();
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, revealPath);
    }

    if (!existsAlready) {
      try {
        await setDoc(revealRef, {
          employerUid,
          workerId,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        // Handle concurrent tab race where the create-only doc was just written
        let racedExists = false;
        try {
          const checkAgain = await getDoc(revealRef);
          racedExists = checkAgain.exists();
        } catch {
          racedExists = false;
        }
        if (!racedExists) {
          handleFirestoreError(err, OperationType.CREATE, revealPath);
        }
      }
    }
  }

  const contactPath = `workerContacts/${workerId}`;
  try {
    const contactSnap = await getDoc(doc(db, 'workerContacts', workerId));
    if (!contactSnap.exists()) {
      return { phone: '' };
    }
    const d = contactSnap.data() as Record<string, unknown>;
    return { phone: typeof d.phone === 'string' ? d.phone.trim() : '' };
  } catch (err) {
    throw handleFirestoreError(err, OperationType.GET, contactPath);
  }
}
