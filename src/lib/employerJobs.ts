import type { Job, RecordStatus } from '../types/portal';
import { addDaysAd, daysBetweenAd, getTodayNepalAd } from './bsDate';
import { normalizeEmployerPhone } from './employerProfile';
import { OperationType, handleFirestoreError } from './firebase';

export interface EmployerJobMetrics {
  reveals: number | null;
  taps: number | null;
}

const VALID_JOB_ID_RE = /^[a-zA-Z0-9_\-]{3,160}$/;

function tsToIso(val: unknown): string | undefined {
  if (val && typeof val === 'object' && 'toDate' in val) {
    const fn = (val as { toDate?: () => Date }).toDate;
    if (typeof fn === 'function') {
      return fn.call(val).toISOString();
    }
  }
  if (typeof val === 'string' && val.trim()) return val.trim();
  return undefined;
}

function mapEmployerJobDoc(id: string, d: Record<string, unknown>, todayAd: string): Job {
  const createdAt = tsToIso(d.createdAt);
  const updatedAt = tsToIso(d.updatedAt);
  const publishedAt =
    typeof d.publishedAt === 'string' && d.publishedAt.trim()
      ? d.publishedAt.trim()
      : createdAt
        ? createdAt.slice(0, 10)
        : todayAd;
  const rawDeadline = typeof d.deadline === 'string' && d.deadline.trim() ? d.deadline.trim() : '';
  const deadline = rawDeadline || addDaysAd(publishedAt, 30);

  return {
    id,
    slug: String(d.slug || id),
    title: String(d.title || ''),
    company: String(d.company || ''),
    category: (typeof d.category === 'string' && d.category.trim() ? d.category : 'Skilled & Field') as Job['category'],
    location: typeof d.location === 'string' && d.location.trim() ? d.location.trim() : 'Nepal',
    jobType: (typeof d.jobType === 'string' && d.jobType.trim() ? d.jobType : 'Full-time') as Job['jobType'],
    experienceLevel: (typeof d.experienceLevel === 'string' && d.experienceLevel.trim()
      ? d.experienceLevel
      : 'Not specified') as Job['experienceLevel'],
    salary: typeof d.salary === 'string' && d.salary.trim() ? d.salary.trim() : undefined,
    description: typeof d.description === 'string' ? d.description : '',
    deadline,
    deadlineAuto: typeof d.deadlineAuto === 'boolean' ? d.deadlineAuto : undefined,
    publishedAt,
    createdAt,
    updatedAt,
    status: (d.status as RecordStatus) || 'published',
    featured: Boolean(d.featured),
    submittedVia:
      d.submittedVia === 'kaam-employer' ||
      d.submittedVia === 'field-form' ||
      d.submittedVia === 'public-form' ||
      d.submittedVia === 'admin'
        ? d.submittedVia
        : undefined,
    panVerified: typeof d.panVerified === 'boolean' ? d.panVerified : undefined,
    employerUid: typeof d.employerUid === 'string' && d.employerUid.trim() ? d.employerUid.trim() : undefined,
    contactCall: typeof d.contactCall === 'boolean' ? d.contactCall : true,
    contactWhatsapp: typeof d.contactWhatsapp === 'boolean' ? d.contactWhatsapp : true,
    acceptInterest: typeof d.acceptInterest === 'boolean' ? d.acceptInterest : true,
    callFromMin:
      typeof d.callFromMin === 'number' && Number.isInteger(d.callFromMin) ? d.callFromMin : undefined,
    callToMin:
      typeof d.callToMin === 'number' && Number.isInteger(d.callToMin) ? d.callToMin : undefined,
  };
}

/**
 * Computes a new deadline extended by 30 days from max(currentDeadline, todayAd),
 * capped at todayAd + 89 days so it always satisfies Firestore's 90-day future deadline rule.
 */
export function computeExtendedKaamDeadline(
  currentDeadline: string | undefined,
  todayAd: string
): string {
  const cleanToday = todayAd || getTodayNepalAd();
  const base =
    currentDeadline && daysBetweenAd(cleanToday, currentDeadline) > 0
      ? currentDeadline
      : cleanToday;
  const candidate = addDaysAd(base, 30);
  const maxAllowed = addDaysAd(cleanToday, 89);
  return daysBetweenAd(maxAllowed, candidate) > 0 ? maxAllowed : candidate;
}

export async function fetchEmployerKaamJobs(
  employerUid: string,
  todayAd: string
): Promise<Job[]> {
  const [{ db }, { collection, getDocs, limit, query, where }] = await Promise.all([
    import('./firebase'),
    import('firebase/firestore'),
  ]);

  const path = 'jobs';
  try {
    const q = query(
      collection(db, 'jobs'),
      where('employerUid', '==', employerUid),
      limit(100)
    );
    const snap = await getDocs(q);
    const jobs: Job[] = [];
    snap.forEach((docSnap) => {
      const mapped = mapEmployerJobDoc(docSnap.id, docSnap.data() as Record<string, unknown>, todayAd);
      if (mapped.category === 'Skilled & Field') {
        jobs.push(mapped);
      }
    });

    return jobs.sort((a, b) => {
      const statusWeight = (job: Job) => {
        if (job.status === 'published') return 0;
        if (job.status === 'pending') return 1;
        return 2;
      };
      const sw = statusWeight(a) - statusWeight(b);
      if (sw !== 0) return sw;
      return (b.createdAt || b.publishedAt || '').localeCompare(a.createdAt || a.publishedAt || '');
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchEmployerJobMetrics(
  jobIds: string[]
): Promise<Record<string, EmployerJobMetrics>> {
  const uniqueIds = Array.from(
    new Set(jobIds.map((id) => id.trim()).filter((id) => VALID_JOB_ID_RE.test(id)))
  );
  if (uniqueIds.length === 0) return {};

  const [{ db }, { collection, getCountFromServer, query, where }] = await Promise.all([
    import('./firebase'),
    import('firebase/firestore'),
  ]);

  const metrics: Record<string, EmployerJobMetrics> = {};
  for (const id of uniqueIds) {
    metrics[id] = { reveals: null, taps: null };
  }

  const batchSize = 6;
  for (let i = 0; i < uniqueIds.length; i += batchSize) {
    const batch = uniqueIds.slice(i, i + batchSize);
    const results = await Promise.all(
      batch.map(async (jobId) => {
        const [revealsRes, tapsRes] = await Promise.allSettled([
          getCountFromServer(query(collection(db, 'jobReveals'), where('jobId', '==', jobId))),
          getCountFromServer(query(collection(db, 'contactTaps'), where('jobId', '==', jobId))),
        ]);
        return {
          jobId,
          reveals: revealsRes.status === 'fulfilled' ? revealsRes.value.data().count : null,
          taps: tapsRes.status === 'fulfilled' ? tapsRes.value.data().count : null,
        };
      })
    );
    for (const item of results) {
      metrics[item.jobId] = {
        reveals: item.reveals,
        taps: item.taps,
      };
    }
  }

  return metrics;
}

export async function toggleEmployerJobChannel(
  jobId: string,
  field: 'contactCall' | 'contactWhatsapp',
  value: boolean
): Promise<void> {
  const [{ db }, { doc, serverTimestamp, updateDoc }] = await Promise.all([
    import('./firebase'),
    import('firebase/firestore'),
  ]);
  const path = `jobs/${jobId}`;
  try {
    await updateDoc(doc(db, 'jobs', jobId), {
      [field]: value,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateEmployerJobContactMode(
  jobId: string,
  flags: {
    contactCall: boolean;
    contactWhatsapp: boolean;
    acceptInterest: boolean;
  }
): Promise<void> {
  if (!flags.contactCall && !flags.contactWhatsapp && !flags.acceptInterest) {
    throw new Error('At least one contact method must be enabled.');
  }
  const [{ db }, { doc, serverTimestamp, updateDoc }] = await Promise.all([
    import('./firebase'),
    import('firebase/firestore'),
  ]);
  const path = `jobs/${jobId}`;
  try {
    await updateDoc(doc(db, 'jobs', jobId), {
      contactCall: flags.contactCall,
      contactWhatsapp: flags.contactWhatsapp,
      acceptInterest: flags.acceptInterest,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function closeEmployerJob(jobId: string): Promise<void> {
  const [{ db }, { doc, serverTimestamp, updateDoc }] = await Promise.all([
    import('./firebase'),
    import('firebase/firestore'),
  ]);
  const path = `jobs/${jobId}`;
  try {
    await updateDoc(doc(db, 'jobs', jobId), {
      status: 'closed',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function extendEmployerJobDeadline(
  jobId: string,
  currentDeadline: string | undefined,
  todayAd: string
): Promise<string> {
  const nextDeadline = computeExtendedKaamDeadline(currentDeadline, todayAd);
  const [{ db }, { doc, serverTimestamp, updateDoc }] = await Promise.all([
    import('./firebase'),
    import('firebase/firestore'),
  ]);
  const path = `jobs/${jobId}`;
  try {
    await updateDoc(doc(db, 'jobs', jobId), {
      deadline: nextDeadline,
      updatedAt: serverTimestamp(),
    });
    return nextDeadline;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchEmployerJobPhone(jobId: string): Promise<string> {
  const [{ db }, { doc, getDoc }] = await Promise.all([
    import('./firebase'),
    import('firebase/firestore'),
  ]);
  const path = `jobContacts/${jobId}`;
  try {
    const snap = await getDoc(doc(db, 'jobContacts', jobId));
    if (!snap.exists()) return '';
    const d = snap.data() as Record<string, unknown>;
    return typeof d.phone === 'string' ? d.phone.trim() : '';
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function updateEmployerJobPhone(jobId: string, rawPhone: string): Promise<string> {
  const check = normalizeEmployerPhone(rawPhone);
  if (!check.valid) {
    throw new Error('INVALID_EMPLOYER_PHONE');
  }

  const [{ db }, { doc, serverTimestamp, updateDoc }] = await Promise.all([
    import('./firebase'),
    import('firebase/firestore'),
  ]);
  const path = `jobContacts/${jobId}`;
  try {
    await updateDoc(doc(db, 'jobContacts', jobId), {
      phone: check.formatted,
      updatedAt: serverTimestamp(),
    });
    return check.formatted;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateEmployerJobCallHours(
  jobId: string,
  callFromMin: number,
  callToMin: number
): Promise<void> {
  const [{ db }, { doc, serverTimestamp, updateDoc }] = await Promise.all([
    import('./firebase'),
    import('firebase/firestore'),
  ]);
  const path = `jobs/${jobId}`;
  try {
    await updateDoc(doc(db, 'jobs', jobId), {
      callFromMin,
      callToMin,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export function doesEmployerJobEditRequireReview(changes: {
  title?: boolean;
  description?: boolean;
  contactCall?: boolean;
  contactWhatsapp?: boolean;
  acceptInterest?: boolean;
  callHours?: boolean;
  status?: 'closed' | 'pending' | 'published';
  deadline?: boolean;
}): boolean {
  return Boolean(changes.title || changes.description);
}

export async function updateEmployerJobText(
  jobId: string,
  title: string,
  description: string
): Promise<void> {
  const cleanTitle = title.trim().slice(0, 140);
  const cleanDescription = description.trim().slice(0, 5000);
  if (cleanTitle.length < 3) {
    throw new Error('INVALID_JOB_TITLE');
  }

  const [{ db }, { doc, serverTimestamp, updateDoc }] = await Promise.all([
    import('./firebase'),
    import('firebase/firestore'),
  ]);
  const path = `jobs/${jobId}`;
  try {
    await updateDoc(doc(db, 'jobs', jobId), {
      title: cleanTitle,
      description: cleanDescription,
      status: 'pending',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

