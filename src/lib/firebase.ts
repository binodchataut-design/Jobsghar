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
  getDoc,
  getDocFromServer,
  getDocs,
  query,
  where,
  setDoc,
  updateDoc,
  deleteDoc,
  deleteField,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  Job,
  Tender,
  RecordStatus,
  CompanyLogoRecord,
  SubmissionContact,
} from '../types/portal';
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

function mapJobDoc(id: string, d: Record<string, unknown>): Job {
  return {
    id,
    slug: String(d.slug || id),
    title: String(d.title || ''),
    company: String(d.company || ''),
    logoUrl: d.logoUrl ? String(d.logoUrl) : undefined,
    category: d.category as Job['category'],
    location: String(d.location || ''),
    jobType: d.jobType as Job['jobType'],
    experienceLevel: d.experienceLevel as Job['experienceLevel'],
    salary: d.salary ? String(d.salary) : undefined,
    description: String(d.description || ''),
    requirements: Array.isArray(d.requirements) ? d.requirements.map(String) : [],
    howToApply: String(d.howToApply || ''),
    applyEmail: d.applyEmail ? String(d.applyEmail) : undefined,
    applyUrl: d.applyUrl ? String(d.applyUrl) : undefined,
    deadline: String(d.deadline || ''),
    publishedAt: String(d.publishedAt || ''),
    status: d.status as RecordStatus,
    featured: Boolean(d.featured),
    submittedVia:
      d.submittedVia === 'public-form' || d.submittedVia === 'admin'
        ? d.submittedVia
        : undefined,
    authorId: d.authorId ? String(d.authorId) : undefined,
  };
}

function mapTenderDoc(id: string, d: Record<string, unknown>): Tender {
  return {
    id,
    slug: String(d.slug || id),
    title: String(d.title || ''),
    organization: String(d.organization || ''),
    sector: d.sector as Tender['sector'],
    location: String(d.location || ''),
    publishedDate: String(d.publishedDate || ''),
    closingDate: String(d.closingDate || ''),
    noticeNumber: d.noticeNumber ? String(d.noticeNumber) : undefined,
    estimatedBudget: d.estimatedBudget ? String(d.estimatedBudget) : undefined,
    description: String(d.description || ''),
    eligibility: Array.isArray(d.eligibility) ? d.eligibility.map(String) : [],
    noticeUrl: String(d.noticeUrl || ''),
    status: d.status as RecordStatus,
    featured: Boolean(d.featured),
    authorId: d.authorId ? String(d.authorId) : undefined,
  };
}

export async function fetchPublishedJobsClient(): Promise<Job[]> {
  try {
    const q = query(collection(db, 'jobs'), where('status', '==', 'published'));
    const snap = await getDocs(q);
    const items: Job[] = [];
    snap.forEach((docSnap) => {
      items.push(mapJobDoc(docSnap.id, docSnap.data()));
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
      items.push(mapTenderDoc(docSnap.id, docSnap.data()));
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
      items.push(mapJobDoc(docSnap.id, docSnap.data()));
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
      items.push(mapTenderDoc(docSnap.id, docSnap.data()));
    });
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'tenders');
  }
}

export async function fetchSavedLogosAdmin(): Promise<CompanyLogoRecord[]> {
  try {
    const snap = await getDocs(collection(db, 'logos'));
    const items: CompanyLogoRecord[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      items.push({
        id: docSnap.id,
        companyName: String(d.companyName || ''),
        companyKey: String(d.companyKey || ''),
        contentType: String(d.contentType || 'image/webp'),
        sizeBytes: Number(d.sizeBytes || 0),
        url: `/logo/${docSnap.id}`,
      });
    });
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'logos');
  }
}

export async function uploadCompanyLogoAdmin(
  params: {
    logoId: string;
    companyName: string;
    contentType: 'image/webp' | 'image/png' | 'image/jpeg';
    dataBase64: string;
    sizeBytes: number;
  },
  user: User
): Promise<CompanyLogoRecord> {
  const path = `logos/${params.logoId}`;
  const trimmedName = params.companyName.trim().slice(0, 120);
  const companyKey = trimmedName.toLowerCase();

  try {
    await setDoc(doc(db, 'logos', params.logoId), {
      companyName: trimmedName,
      companyKey,
      contentType: params.contentType,
      dataBase64: params.dataBase64,
      sizeBytes: params.sizeBytes,
      authorId: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id: params.logoId,
      companyName: trimmedName,
      companyKey,
      contentType: params.contentType,
      sizeBytes: params.sizeBytes,
      url: `/logo/${params.logoId}`,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function seedSampleCatalogToFirestore(
  user: User
): Promise<{ jobsSeeded: number; tendersSeeded: number }> {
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
    if (job.logoUrl) payload.logoUrl = job.logoUrl.slice(0, 500);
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

export async function updateRecordFeaturedAdmin(
  collectionName: 'jobs' | 'tenders',
  docId: string,
  featured: boolean
): Promise<void> {
  const path = `${collectionName}/${docId}`;
  try {
    await updateDoc(doc(db, collectionName, docId), {
      featured,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRecordAdmin(
  collectionName: 'jobs' | 'tenders',
  docId: string
): Promise<void> {
  const path = `${collectionName}/${docId}`;
  try {
    await deleteDoc(doc(db, collectionName, docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createJobAdmin(job: Job, user: User): Promise<void> {
  const path = `jobs/${job.slug}`;
  try {
    const payload: Record<string, unknown> = {
      slug: job.slug,
      title: job.title.trim().slice(0, 140),
      company: job.company.trim().slice(0, 120),
      category: job.category,
      location: job.location.trim().slice(0, 80),
      jobType: job.jobType,
      experienceLevel: job.experienceLevel,
      description: job.description.trim().slice(0, 5000),
      requirements: job.requirements.map((r) => r.trim()).filter(Boolean).slice(0, 25),
      howToApply: job.howToApply.trim().slice(0, 1500),
      deadline: job.deadline,
      publishedAt: job.publishedAt,
      status: job.status,
      featured: job.featured,
      authorId: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (job.logoUrl?.trim()) payload.logoUrl = job.logoUrl.trim().slice(0, 500);
    if (job.salary?.trim()) payload.salary = job.salary.trim().slice(0, 80);
    if (job.applyEmail?.trim()) payload.applyEmail = job.applyEmail.trim().slice(0, 120);
    if (job.applyUrl?.trim()) payload.applyUrl = job.applyUrl.trim().slice(0, 300);
    await setDoc(doc(db, 'jobs', job.slug), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateJobAdmin(job: Job): Promise<void> {
  const docId = job.id || job.slug;
  const path = `jobs/${docId}`;
  try {
    const payload: Record<string, unknown> = {
      title: job.title.trim().slice(0, 140),
      company: job.company.trim().slice(0, 120),
      logoUrl: job.logoUrl?.trim() ? job.logoUrl.trim().slice(0, 500) : deleteField(),
      category: job.category,
      location: job.location.trim().slice(0, 80),
      jobType: job.jobType,
      experienceLevel: job.experienceLevel,
      salary: job.salary?.trim() ? job.salary.trim().slice(0, 80) : deleteField(),
      description: job.description.trim().slice(0, 5000),
      requirements: job.requirements.map((r) => r.trim()).filter(Boolean).slice(0, 25),
      howToApply: job.howToApply.trim().slice(0, 1500),
      applyEmail: job.applyEmail?.trim() ? job.applyEmail.trim().slice(0, 120) : deleteField(),
      applyUrl: job.applyUrl?.trim() ? job.applyUrl.trim().slice(0, 300) : deleteField(),
      deadline: job.deadline,
      publishedAt: job.publishedAt,
      status: job.status,
      featured: job.featured,
      updatedAt: serverTimestamp(),
    };
    await updateDoc(doc(db, 'jobs', docId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function generatePublicRandomId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().replace(/-/g, '')}`;
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}-${hex}`;
}

export async function submitPublicJobToFirestore(params: {
  title: string;
  company: string;
  category: Job['category'];
  location: string;
  jobType: Job['jobType'];
  experienceLevel: Job['experienceLevel'];
  salary?: string;
  description: string;
  requirements: string[];
  howToApply: string;
  applyEmail: string;
  applyUrl?: string;
  deadline: string;
  todayAd: string;
  contactEmail: string;
  contactPhone: string;
  logo?: {
    base64: string;
    contentType: 'image/webp';
    sizeBytes: number;
    previewDataUrl: string;
  } | null;
}): Promise<{ jobId: string; slug: string }> {
  const jobId = generatePublicRandomId('pubjob');
  const titleBase =
    params.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'job-opening';
  const slugNum = Math.floor(1000 + Math.random() * 9000);
  const slug = `${titleBase}-${slugNum}`;

  const batch = writeBatch(db);

  let logoUrl: string | undefined;
  if (params.logo) {
    const logoId = generatePublicRandomId('publogo');
    logoUrl = `/logo/${logoId}`;
    const trimmedCompany = params.company.trim().slice(0, 120);
    batch.set(doc(db, 'logos', logoId), {
      companyName: trimmedCompany,
      companyKey: trimmedCompany.toLowerCase(),
      contentType: params.logo.contentType,
      dataBase64: params.logo.base64,
      dataUrl: params.logo.previewDataUrl,
      sizeBytes: params.logo.sizeBytes,
      jobId,
      authorId: 'public',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const jobPayload: Record<string, unknown> = {
    slug,
    title: params.title.trim().slice(0, 140),
    company: params.company.trim().slice(0, 120),
    category: params.category,
    location: params.location.trim().slice(0, 80),
    jobType: params.jobType,
    experienceLevel: params.experienceLevel,
    description: params.description.trim().slice(0, 5000),
    requirements: params.requirements.map((r) => r.trim().slice(0, 300)).filter(Boolean).slice(0, 25),
    howToApply: params.howToApply.trim().slice(0, 1500),
    applyEmail: params.applyEmail.trim().slice(0, 120),
    deadline: params.deadline,
    publishedAt: params.todayAd,
    status: 'pending',
    featured: false,
    submittedVia: 'public-form',
    authorId: 'public',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (logoUrl) jobPayload.logoUrl = logoUrl;
  if (params.salary?.trim()) jobPayload.salary = params.salary.trim().slice(0, 80);
  if (params.applyUrl?.trim()) jobPayload.applyUrl = params.applyUrl.trim().slice(0, 300);

  batch.set(doc(db, 'jobs', jobId), jobPayload);

  batch.set(doc(db, 'submissionContacts', jobId), {
    jobId,
    company: params.company.trim().slice(0, 120),
    contactEmail: params.contactEmail.trim().slice(0, 120),
    contactPhone: params.contactPhone.trim().slice(0, 30),
    authorId: 'public',
    submittedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return { jobId, slug };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `jobs/${jobId}`);
  }
}

export async function approvePendingJobAdmin(jobId: string, publishedAt: string): Promise<void> {
  const path = `jobs/${jobId}`;
  try {
    await updateDoc(doc(db, 'jobs', jobId), {
      status: 'published',
      publishedAt,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchSubmissionContactAdmin(
  jobId: string
): Promise<SubmissionContact | null> {
  const path = `submissionContacts/${jobId}`;
  try {
    const snap = await getDoc(doc(db, 'submissionContacts', jobId));
    if (!snap.exists()) return null;
    const d = snap.data();
    const ts = d.submittedAt as { toDate?: () => Date } | undefined;
    const submittedAt =
      ts && typeof ts.toDate === 'function' ? ts.toDate().toISOString() : undefined;
    return {
      id: snap.id,
      jobId: String(d.jobId || snap.id),
      company: String(d.company || ''),
      contactEmail: String(d.contactEmail || ''),
      contactPhone: String(d.contactPhone || ''),
      submittedAt,
      authorId: d.authorId ? String(d.authorId) : undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function rejectPendingJobAdmin(jobId: string): Promise<void> {
  const path = `jobs/${jobId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'jobs', jobId));
    batch.delete(doc(db, 'submissionContacts', jobId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createTenderAdmin(tender: Tender, user: User): Promise<void> {
  const path = `tenders/${tender.slug}`;
  try {
    const payload: Record<string, unknown> = {
      slug: tender.slug,
      title: tender.title.trim().slice(0, 180),
      organization: tender.organization.trim().slice(0, 140),
      sector: tender.sector,
      location: tender.location.trim().slice(0, 80),
      publishedDate: tender.publishedDate,
      closingDate: tender.closingDate,
      description: tender.description.trim().slice(0, 5000),
      eligibility: tender.eligibility.map((r) => r.trim()).filter(Boolean).slice(0, 20),
      noticeUrl: tender.noticeUrl.trim().slice(0, 300),
      status: tender.status,
      featured: tender.featured,
      authorId: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (tender.noticeNumber?.trim()) payload.noticeNumber = tender.noticeNumber.trim().slice(0, 80);
    if (tender.estimatedBudget?.trim()) {
      payload.estimatedBudget = tender.estimatedBudget.trim().slice(0, 80);
    }
    await setDoc(doc(db, 'tenders', tender.slug), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTenderAdmin(tender: Tender): Promise<void> {
  const docId = tender.id || tender.slug;
  const path = `tenders/${docId}`;
  try {
    const payload: Record<string, unknown> = {
      title: tender.title.trim().slice(0, 180),
      organization: tender.organization.trim().slice(0, 140),
      sector: tender.sector,
      location: tender.location.trim().slice(0, 80),
      publishedDate: tender.publishedDate,
      closingDate: tender.closingDate,
      noticeNumber: tender.noticeNumber?.trim()
        ? tender.noticeNumber.trim().slice(0, 80)
        : deleteField(),
      estimatedBudget: tender.estimatedBudget?.trim()
        ? tender.estimatedBudget.trim().slice(0, 80)
        : deleteField(),
      description: tender.description.trim().slice(0, 5000),
      eligibility: tender.eligibility.map((r) => r.trim()).filter(Boolean).slice(0, 20),
      noticeUrl: tender.noticeUrl.trim().slice(0, 300),
      status: tender.status,
      featured: tender.featured,
      updatedAt: serverTimestamp(),
    };
    await updateDoc(doc(db, 'tenders', docId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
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
