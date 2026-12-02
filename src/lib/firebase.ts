import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  getDocFromServer,
  getDocs,
  query,
  where,
  setDoc,
  updateDoc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { Job, Tender, RecordStatus } from '../types/portal';
import { SAMPLE_JOBS, SAMPLE_TENDERS } from './sampleData';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;

export async function testConnection(): Promise<void> {
  if (connectionTested || typeof window === 'undefined') return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export async function fetchPublishedJobsClient(): Promise<Job[]> {
  try {
    const q = query(collection(db, 'jobs'), where('status', '==', 'published'));
    const snap = await getDocs(q);
    const items: Job[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      items.push({
        id: docSnap.id,
        slug: String(d.slug || docSnap.id),
        title: String(d.title || ''),
        company: String(d.company || ''),
        category: d.category,
        location: String(d.location || ''),
        jobType: d.jobType,
        experienceLevel: d.experienceLevel,
        salary: d.salary ? String(d.salary) : undefined,
        description: String(d.description || ''),
        requirements: Array.isArray(d.requirements) ? d.requirements.map(String) : [],
        howToApply: String(d.howToApply || ''),
        applyEmail: d.applyEmail ? String(d.applyEmail) : undefined,
        applyUrl: d.applyUrl ? String(d.applyUrl) : undefined,
        deadline: String(d.deadline || ''),
        publishedAt: String(d.publishedAt || ''),
        status: d.status,
        featured: Boolean(d.featured),
        authorId: d.authorId ? String(d.authorId) : undefined,
      });
    });
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'jobs');
  }
}

export async function fetchPublishedTendersClient(): Promise<Tender[]> {
  try {
    const q = query(collection(db, 'tenders'), where('status', '==', 'published'));
    const snap = await getDocs(q);
    const items: Tender[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      items.push({
        id: docSnap.id,
        slug: String(d.slug || docSnap.id),
        title: String(d.title || ''),
        organization: String(d.organization || ''),
        sector: d.sector,
        location: String(d.location || ''),
        publishedDate: String(d.publishedDate || ''),
        closingDate: String(d.closingDate || ''),
        noticeNumber: d.noticeNumber ? String(d.noticeNumber) : undefined,
        estimatedBudget: d.estimatedBudget ? String(d.estimatedBudget) : undefined,
        description: String(d.description || ''),
        eligibility: Array.isArray(d.eligibility) ? d.eligibility.map(String) : [],
        noticeUrl: String(d.noticeUrl || ''),
        status: d.status,
        featured: Boolean(d.featured),
        authorId: d.authorId ? String(d.authorId) : undefined,
      });
    });
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'tenders');
  }
}

export async function fetchAllJobsAdmin(): Promise<Job[]> {
  try {
    const snap = await getDocs(collection(db, 'jobs'));
    const items: Job[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      items.push({
        id: docSnap.id,
        slug: String(d.slug || docSnap.id),
        title: String(d.title || ''),
        company: String(d.company || ''),
        category: d.category,
        location: String(d.location || ''),
        jobType: d.jobType,
        experienceLevel: d.experienceLevel,
        salary: d.salary ? String(d.salary) : undefined,
        description: String(d.description || ''),
        requirements: Array.isArray(d.requirements) ? d.requirements.map(String) : [],
        howToApply: String(d.howToApply || ''),
        applyEmail: d.applyEmail ? String(d.applyEmail) : undefined,
        applyUrl: d.applyUrl ? String(d.applyUrl) : undefined,
        deadline: String(d.deadline || ''),
        publishedAt: String(d.publishedAt || ''),
        status: d.status,
        featured: Boolean(d.featured),
        authorId: d.authorId ? String(d.authorId) : undefined,
      });
    });
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'jobs');
  }
}

export async function fetchAllTendersAdmin(): Promise<Tender[]> {
  try {
    const snap = await getDocs(collection(db, 'tenders'));
    const items: Tender[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      items.push({
        id: docSnap.id,
        slug: String(d.slug || docSnap.id),
        title: String(d.title || ''),
        organization: String(d.organization || ''),
        sector: d.sector,
        location: String(d.location || ''),
        publishedDate: String(d.publishedDate || ''),
        closingDate: String(d.closingDate || ''),
        noticeNumber: d.noticeNumber ? String(d.noticeNumber) : undefined,
        estimatedBudget: d.estimatedBudget ? String(d.estimatedBudget) : undefined,
        description: String(d.description || ''),
        eligibility: Array.isArray(d.eligibility) ? d.eligibility.map(String) : [],
        noticeUrl: String(d.noticeUrl || ''),
        status: d.status,
        featured: Boolean(d.featured),
        authorId: d.authorId ? String(d.authorId) : undefined,
      });
    });
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'tenders');
  }
}

export async function seedSampleCatalogToFirestore(user: User): Promise<{ jobsSeeded: number; tendersSeeded: number }> {
  const batch = writeBatch(db);
  for (const job of SAMPLE_JOBS) {
    const ref = doc(db, 'jobs', job.slug);
    const payload: Record<string, unknown> = {
      slug: job.slug,
      title: job.title.slice(0, 140),
      company: job.company.slice(0, 120),
      category: job.category,
      location: job.location.slice(0, 80),
      jobType: job.jobType,
      experienceLevel: job.experienceLevel,
      description: job.description.slice(0, 5000),
      requirements: job.requirements.slice(0, 25),
      howToApply: job.howToApply.slice(0, 1500),
      deadline: job.deadline,
      publishedAt: job.publishedAt,
      status: job.status,
      featured: job.featured,
      authorId: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (job.salary) payload.salary = job.salary.slice(0, 80);
    if (job.applyEmail) payload.applyEmail = job.applyEmail.slice(0, 120);
    if (job.applyUrl) payload.applyUrl = job.applyUrl.slice(0, 300);
    batch.set(ref, payload);
  }

  for (const tender of SAMPLE_TENDERS) {
    const ref = doc(db, 'tenders', tender.slug);
    const payload: Record<string, unknown> = {
      slug: tender.slug,
      title: tender.title.slice(0, 180),
      organization: tender.organization.slice(0, 140),
      sector: tender.sector,
      location: tender.location.slice(0, 80),
      publishedDate: tender.publishedDate,
      closingDate: tender.closingDate,
      description: tender.description.slice(0, 5000),
      eligibility: tender.eligibility.slice(0, 20),
      noticeUrl: tender.noticeUrl.slice(0, 300),
      status: tender.status,
      featured: tender.featured,
      authorId: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (tender.noticeNumber) payload.noticeNumber = tender.noticeNumber.slice(0, 80);
    if (tender.estimatedBudget) payload.estimatedBudget = tender.estimatedBudget.slice(0, 80);
    batch.set(ref, payload);
  }

  try {
    await batch.commit();
    return { jobsSeeded: SAMPLE_JOBS.length, tendersSeeded: SAMPLE_TENDERS.length };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'jobs/tenders');
  }
}

export async function updateRecordStatusAdmin(
  collectionName: 'jobs' | 'tenders',
  docId: string,
  status: RecordStatus
): Promise<void> {
  const path = `${collectionName}/${docId}`;
  try {
    await updateDoc(doc(db, collectionName, docId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createOrUpdateJobAdmin(job: Job, user: User): Promise<void> {
  const path = `jobs/${job.slug}`;
  try {
    const payload: Record<string, unknown> = {
      slug: job.slug,
      title: job.title.slice(0, 140),
      company: job.company.slice(0, 120),
      category: job.category,
      location: job.location.slice(0, 80),
      jobType: job.jobType,
      experienceLevel: job.experienceLevel,
      description: job.description.slice(0, 5000),
      requirements: job.requirements.slice(0, 25),
      howToApply: job.howToApply.slice(0, 1500),
      deadline: job.deadline,
      publishedAt: job.publishedAt,
      status: job.status,
      featured: job.featured,
      authorId: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (job.salary) payload.salary = job.salary.slice(0, 80);
    if (job.applyEmail) payload.applyEmail = job.applyEmail.slice(0, 120);
    if (job.applyUrl) payload.applyUrl = job.applyUrl.slice(0, 300);
    await setDoc(doc(db, 'jobs', job.slug), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function signInAdminWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function signOutAdmin(): Promise<void> {
  await signOut(auth);
}
