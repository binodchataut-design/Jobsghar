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
  limit,
  setDoc,
  updateDoc,
  deleteDoc,
  deleteField,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  AnnouncementColor,
  Job,
  Tender,
  BlogPost,
  BlogStatus,
  HomeSectionKey,
  RecordStatus,
  CompanyLogoRecord,
  PortalImageRecord,
  SitePageContent,
  SitePageSlug,
  SiteSettings,
  SubmissionContact,
} from '../types/portal';
import { STARTER_BLOG_DRAFTS } from './blogStarterPosts';
import { addDaysAd, getTodayNepalAd, isJobExpired } from './bsDate';
import { sanitizeContactPhone } from './phone';
import { describeFirestoreFailure } from './firestoreErrors';
export { describeFirestoreFailure };
import {
  DEFAULT_SITE_PAGES,
  DEFAULT_SITE_SETTINGS,
  SITE_PAGE_SLUGS,
  mergeSitePage,
  mergeSiteSettings,
  normalizeHomeSectionOrder,
} from './siteDefaults';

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
  const rawCode =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  const rawMessage = error instanceof Error ? error.message : String(error);

  const errInfo: FirestoreErrorInfo & { errorCode?: string } = {
    error: rawMessage,
    errorCode: rawCode || undefined,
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
  console.error('Firestore Error: ', errInfo, error);
  const wrapped = new Error(JSON.stringify(errInfo)) as Error & {
    code?: string;
    originalMessage?: string;
  };
  if (rawCode) wrapped.code = rawCode;
  wrapped.originalMessage = rawMessage;
  throw wrapped;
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
  const legacyReqs = Array.isArray(d.requirements)
    ? d.requirements.map(String).filter(Boolean)
    : [];
  const reqText =
    typeof d.requirementsText === 'string' && d.requirementsText.trim()
      ? d.requirementsText
      : undefined;

  const createdTs = d.createdAt as { toDate?: () => Date } | undefined;
  const createdAt =
    createdTs && typeof createdTs.toDate === 'function'
      ? createdTs.toDate().toISOString()
      : typeof d.createdAt === 'string' && d.createdAt.trim()
        ? d.createdAt
        : undefined;

  const updatedTs = d.updatedAt as { toDate?: () => Date } | undefined;
  const updatedAt =
    updatedTs && typeof updatedTs.toDate === 'function'
      ? updatedTs.toDate().toISOString()
      : typeof d.updatedAt === 'string' && d.updatedAt.trim()
        ? d.updatedAt
        : undefined;

  const publishedAt =
    typeof d.publishedAt === 'string' && d.publishedAt.trim()
      ? d.publishedAt
      : createdAt
        ? createdAt.slice(0, 10)
        : getTodayNepalAd();
  const rawDeadline = typeof d.deadline === 'string' && d.deadline.trim() ? d.deadline.trim() : '';
  const deadline = rawDeadline || addDaysAd(publishedAt, 30);
  const deadlineAuto =
    typeof d.deadlineAuto === 'boolean' ? d.deadlineAuto : !rawDeadline ? true : undefined;

  const category = (
    typeof d.category === 'string' && d.category.trim() ? d.category : 'Other'
  ) as Job['category'];

  return {
    id,
    slug: String(d.slug || id),
    title: String(d.title || ''),
    company: String(d.company || ''),
    logoUrl: d.logoUrl ? String(d.logoUrl) : undefined,
    category,
    location: typeof d.location === 'string' && d.location.trim() ? d.location : 'Nepal',
    jobType: (
      typeof d.jobType === 'string' && d.jobType.trim() ? d.jobType : 'Full-time'
    ) as Job['jobType'],
    experienceLevel: (
      typeof d.experienceLevel === 'string' && d.experienceLevel.trim()
        ? d.experienceLevel
        : 'Not specified'
    ) as Job['experienceLevel'],
    vacancyCount:
      typeof d.vacancyCount === 'string' && d.vacancyCount.trim() ? d.vacancyCount.trim() : undefined,
    genderPreference:
      typeof d.genderPreference === 'string' && d.genderPreference.trim()
        ? d.genderPreference.trim()
        : undefined,
    applicantType:
      typeof d.applicantType === 'string' && d.applicantType
        ? (d.applicantType as Job['applicantType'])
        : undefined,
    experienceYears:
      typeof d.experienceYears === 'string' && d.experienceYears.trim()
        ? d.experienceYears.trim()
        : undefined,
    salary: typeof d.salary === 'string' && d.salary.trim() ? d.salary : undefined,
    description: typeof d.description === 'string' ? d.description : '',
    requirementsText: reqText,
    requirements: legacyReqs.length > 0 ? legacyReqs : undefined,
    howToApply:
      typeof d.howToApply === 'string' && d.howToApply.trim() ? d.howToApply : undefined,
    applyUrl: typeof d.applyUrl === 'string' && d.applyUrl.trim() ? d.applyUrl : undefined,
    contactPhone:
      category === 'Skilled & Field'
        ? undefined
        : sanitizeContactPhone(typeof d.contactPhone === 'string' ? d.contactPhone : undefined),
    aboutCompany:
      typeof d.aboutCompany === 'string' && d.aboutCompany.trim()
        ? d.aboutCompany
        : undefined,
    companyWebsite:
      typeof d.companyWebsite === 'string' && d.companyWebsite.trim()
        ? d.companyWebsite
        : undefined,
    deadline,
    deadlineAuto,
    publishedAt,
    createdAt,
    updatedAt,
    status: d.status as RecordStatus,
    featured: Boolean(d.featured),
    submittedVia:
      d.submittedVia === 'public-form' ||
      d.submittedVia === 'field-form' ||
      d.submittedVia === 'kaam-employer' ||
      d.submittedVia === 'admin'
        ? d.submittedVia
        : undefined,
    panVerified: typeof d.panVerified === 'boolean' ? d.panVerified : undefined,
    employerUid: typeof d.employerUid === 'string' && d.employerUid.trim() ? d.employerUid : undefined,
    contactCall:
      typeof d.contactCall === 'boolean'
        ? d.contactCall
        : category === 'Skilled & Field' && !(typeof d.employerUid === 'string' && d.employerUid.trim())
          ? true
          : undefined,
    contactWhatsapp:
      typeof d.contactWhatsapp === 'boolean'
        ? d.contactWhatsapp
        : category === 'Skilled & Field' && !(typeof d.employerUid === 'string' && d.employerUid.trim())
          ? true
          : undefined,
    acceptInterest:
      typeof d.acceptInterest === 'boolean' ? d.acceptInterest : undefined,
    callFromMin:
      typeof d.callFromMin === 'number' && Number.isInteger(d.callFromMin) ? d.callFromMin : undefined,
    callToMin:
      typeof d.callToMin === 'number' && Number.isInteger(d.callToMin) ? d.callToMin : undefined,
    authorId: d.authorId ? String(d.authorId) : undefined,
  };
}

function mapTenderDoc(id: string, d: Record<string, unknown>): Tender {
  const createdTs = d.createdAt as { toDate?: () => Date } | undefined;
  const createdAt =
    createdTs && typeof createdTs.toDate === 'function'
      ? createdTs.toDate().toISOString()
      : typeof d.createdAt === 'string' && d.createdAt.trim()
        ? d.createdAt
        : undefined;

  const updatedTs = d.updatedAt as { toDate?: () => Date } | undefined;
  const updatedAt =
    updatedTs && typeof updatedTs.toDate === 'function'
      ? updatedTs.toDate().toISOString()
      : typeof d.updatedAt === 'string' && d.updatedAt.trim()
        ? d.updatedAt
        : undefined;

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
    createdAt,
    updatedAt,
    authorId: d.authorId ? String(d.authorId) : undefined,
  };
}

function mapPostDoc(id: string, d: Record<string, unknown>): BlogPost {
  const updatedTs = d.updatedAt as { toDate?: () => Date } | undefined;
  const updatedAt =
    updatedTs && typeof updatedTs.toDate === 'function'
      ? updatedTs.toDate().toISOString().slice(0, 10)
      : typeof d.updatedAt === 'string' && d.updatedAt.trim()
        ? d.updatedAt.slice(0, 10)
        : undefined;

  const createdTs = d.createdAt as { toDate?: () => Date } | undefined;
  const createdAt =
    createdTs && typeof createdTs.toDate === 'function'
      ? createdTs.toDate().toISOString()
      : typeof d.createdAt === 'string' && d.createdAt.trim()
        ? d.createdAt
        : undefined;

  return {
    id,
    slug: String(d.slug || id),
    title: String(d.title || ''),
    excerpt: String(d.excerpt || ''),
    category: (d.category || 'Career Advice') as BlogPost['category'],
    coverImageUrl: d.coverImageUrl ? String(d.coverImageUrl) : undefined,
    body: String(d.body || ''),
    status: (d.status === 'published' ? 'published' : 'draft') as BlogStatus,
    publishedAt: String(d.publishedAt || ''),
    updatedAt,
    createdAt,
    authorName: String(d.authorName || 'JobsGhar Team'),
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
    const q = query(collection(db, 'logos'), limit(200));
    const snap = await getDocs(q);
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
  if (!import.meta.env.DEV) {
    throw new Error('Sample data seeding is only available in development mode.');
  }
  const { SAMPLE_JOBS, SAMPLE_TENDERS } = await import('./sampleData');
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
      description: job.description.slice(0, 15000),
      requirementsText: (job.requirementsText || '').slice(0, 5000),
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
    if (job.howToApply?.trim()) payload.howToApply = job.howToApply.trim().slice(0, 1500);
    if (job.applyUrl?.trim()) payload.applyUrl = job.applyUrl.trim().slice(0, 300);
    if (job.aboutCompany?.trim()) payload.aboutCompany = job.aboutCompany.trim().slice(0, 3000);
    if (job.companyWebsite?.trim()) payload.companyWebsite = job.companyWebsite.trim().slice(0, 300);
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
      description: tender.description.slice(0, 15000),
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
    const publishedAt = job.publishedAt?.trim() || getTodayNepalAd();
    const rawDeadline = job.deadline?.trim() || '';
    const deadlineAuto = Boolean(job.deadlineAuto || !rawDeadline);
    const deadline = rawDeadline || addDaysAd(publishedAt, 30);

    const payload: Record<string, unknown> = {
      slug: job.slug,
      title: job.title.trim().slice(0, 140),
      company: job.company.trim().slice(0, 120),
      category: job.category || 'Other',
      location: (job.location?.trim() || 'Nepal').slice(0, 80),
      jobType: job.jobType || 'Full-time',
      experienceLevel: job.experienceLevel || 'Not specified',
      deadline,
      publishedAt,
      status: job.status,
      featured: Boolean(job.featured),
      authorId: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (deadlineAuto) payload.deadlineAuto = true;
    if (job.description?.trim()) payload.description = job.description.trim().slice(0, 15000);
    if (job.requirementsText?.trim()) {
      payload.requirementsText = job.requirementsText.trim().slice(0, 5000);
    }
    if (job.logoUrl?.trim()) payload.logoUrl = job.logoUrl.trim().slice(0, 500);
    if (job.vacancyCount?.trim()) payload.vacancyCount = job.vacancyCount.trim().slice(0, 40);
    if (job.genderPreference?.trim()) {
      payload.genderPreference = job.genderPreference.trim().slice(0, 40);
    }
    if (job.experienceYears?.trim()) {
      payload.experienceYears = job.experienceYears.trim().slice(0, 40);
    }
    if (job.category === 'Consultancy Services' && job.applicantType) {
      payload.applicantType = job.applicantType;
    }
    if (job.salary?.trim()) payload.salary = job.salary.trim().slice(0, 80);
    if (job.howToApply?.trim()) payload.howToApply = job.howToApply.trim().slice(0, 1500);
    if (job.applyUrl?.trim()) payload.applyUrl = job.applyUrl.trim().slice(0, 300);
    const safePhone = sanitizeContactPhone(job.contactPhone);
    if (safePhone && job.category !== 'Skilled & Field') payload.contactPhone = safePhone;
    if (job.aboutCompany?.trim()) payload.aboutCompany = job.aboutCompany.trim().slice(0, 3000);
    if (job.companyWebsite?.trim()) payload.companyWebsite = job.companyWebsite.trim().slice(0, 300);
    await setDoc(doc(db, 'jobs', job.slug), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateJobAdmin(job: Job): Promise<void> {
  const docId = job.id || job.slug;
  const path = `jobs/${docId}`;
  try {
    const publishedAt = job.publishedAt?.trim() || getTodayNepalAd();
    const rawDeadline = job.deadline?.trim() || '';
    const deadlineAuto = Boolean(job.deadlineAuto || !rawDeadline);
    const deadline = rawDeadline || addDaysAd(publishedAt, 30);
    const safePhone = sanitizeContactPhone(job.contactPhone);

    const payload: Record<string, unknown> = {
      title: job.title.trim().slice(0, 140),
      company: job.company.trim().slice(0, 120),
      logoUrl: job.logoUrl?.trim() ? job.logoUrl.trim().slice(0, 500) : deleteField(),
      category: job.category || 'Other',
      location: (job.location?.trim() || 'Nepal').slice(0, 80),
      jobType: job.jobType || 'Full-time',
      experienceLevel: job.experienceLevel || 'Not specified',
      vacancyCount: job.vacancyCount?.trim() ? job.vacancyCount.trim().slice(0, 40) : deleteField(),
      genderPreference: job.genderPreference?.trim()
        ? job.genderPreference.trim().slice(0, 40)
        : deleteField(),
      experienceYears: job.experienceYears?.trim()
        ? job.experienceYears.trim().slice(0, 40)
        : deleteField(),
      applicantType:
        job.category === 'Consultancy Services' && job.applicantType
          ? job.applicantType
          : deleteField(),
      salary: job.salary?.trim() ? job.salary.trim().slice(0, 80) : deleteField(),
      description: job.description?.trim() ? job.description.trim().slice(0, 15000) : deleteField(),
      requirementsText: job.requirementsText?.trim()
        ? job.requirementsText.trim().slice(0, 5000)
        : deleteField(),
      requirements: deleteField(),
      howToApply: job.howToApply?.trim() ? job.howToApply.trim().slice(0, 1500) : deleteField(),
      applyEmail: deleteField(),
      applyUrl: job.applyUrl?.trim() ? job.applyUrl.trim().slice(0, 300) : deleteField(),
      contactPhone:
        safePhone && job.category !== 'Skilled & Field' ? safePhone : deleteField(),
      aboutCompany: job.aboutCompany?.trim()
        ? job.aboutCompany.trim().slice(0, 3000)
        : deleteField(),
      companyWebsite: job.companyWebsite?.trim()
        ? job.companyWebsite.trim().slice(0, 300)
        : deleteField(),
      deadline,
      deadlineAuto: deadlineAuto ? true : deleteField(),
      publishedAt,
      status: job.status,
      featured: Boolean(job.featured),
      ...(typeof job.panVerified === 'boolean' ? { panVerified: job.panVerified } : {}),
      updatedAt: serverTimestamp(),
    };
    await updateDoc(doc(db, 'jobs', docId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateJobPanVerifiedAdmin(
  jobId: string,
  panVerified: boolean
): Promise<void> {
  const path = `jobs/${jobId}`;
  try {
    await updateDoc(doc(db, 'jobs', jobId), {
      panVerified,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeLegacyApplyEmailsAdmin(): Promise<{
  scanned: number;
  cleared: number;
}> {
  try {
    const snap = await getDocs(collection(db, 'jobs'));
    const targets = snap.docs.filter((docSnap) => 'applyEmail' in docSnap.data());
    const CHUNK_SIZE = 400;

    for (let i = 0; i < targets.length; i += CHUNK_SIZE) {
      const chunk = targets.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const docSnap of chunk) {
        batch.update(docSnap.ref, {
          applyEmail: deleteField(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }

    return {
      scanned: snap.size,
      cleared: targets.length,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'jobs');
  }
}

export async function migrateExistingFieldJobPhonesToPrivateAdmin(): Promise<{
  scanned: number;
  migratedContacts: number;
  alreadyPrivate: number;
  cleanedJobDocs: number;
  skippedInvalid: number;
}> {
  try {
    const snap = await getDocs(
      query(collection(db, 'jobs'), where('category', '==', 'Skilled & Field'))
    );
    const targets = snap.docs.filter((docSnap) => {
      const d = docSnap.data();
      const hasLegacyPhone = 'contactPhone' in d;
      const missingChannels =
        !(typeof d.employerUid === 'string' && d.employerUid.trim()) &&
        (typeof d.contactCall !== 'boolean' || typeof d.contactWhatsapp !== 'boolean');
      return hasLegacyPhone || missingChannels;
    });

    let migratedContacts = 0;
    let alreadyPrivate = 0;
    let cleanedJobDocs = 0;
    let skippedInvalid = 0;

    const batch = writeBatch(db);
    let opsInBatch = 0;

    const flushBatch = async (activeBatch: ReturnType<typeof writeBatch>) => {
      await activeBatch.commit();
    };

    let currentBatch = batch;

    for (const docSnap of targets) {
      const d = docSnap.data();
      const jobId = docSnap.id;
      const rawPhone = typeof d.contactPhone === 'string' ? d.contactPhone.trim() : '';
      const validPhone = sanitizeContactPhone(rawPhone);
      const employerUid = typeof d.employerUid === 'string' ? d.employerUid.trim() : '';

      if ('contactPhone' in d) {
        if (validPhone) {
          const contactRef = doc(db, 'jobContacts', jobId);
          const existingContact = await getDoc(contactRef);
          if (!existingContact.exists()) {
            const now = serverTimestamp();
            currentBatch.set(contactRef, {
              phone: validPhone,
              employerUid,
              createdAt: now,
              updatedAt: now,
            });
            opsInBatch += 1;
            migratedContacts += 1;
          } else {
            alreadyPrivate += 1;
          }
        } else if (rawPhone) {
          skippedInvalid += 1;
        }
      }

      const jobUpdates: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };
      if ('contactPhone' in d) {
        jobUpdates.contactPhone = deleteField();
      }
      if (!employerUid && typeof d.contactCall !== 'boolean') {
        jobUpdates.contactCall = true;
      }
      if (!employerUid && typeof d.contactWhatsapp !== 'boolean') {
        jobUpdates.contactWhatsapp = true;
      }

      currentBatch.update(docSnap.ref, jobUpdates);
      opsInBatch += 1;
      cleanedJobDocs += 1;

      if (opsInBatch >= 380) {
        await flushBatch(currentBatch);
        currentBatch = writeBatch(db);
        opsInBatch = 0;
      }
    }

    if (opsInBatch > 0) {
      await flushBatch(currentBatch);
    }

    return {
      scanned: snap.size,
      migratedContacts,
      alreadyPrivate,
      cleanedJobDocs,
      skippedInvalid,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'jobs');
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
  category?: Job['category'];
  applicantType?: Job['applicantType'];
  location?: string;
  jobType?: Job['jobType'];
  experienceLevel?: Job['experienceLevel'];
  salary?: string;
  description?: string;
  requirementsText?: string;
  howToApply?: string;
  applyUrl?: string;
  aboutCompany?: string;
  companyWebsite?: string;
  deadline?: string;
  deadlineAuto?: boolean;
  todayAd: string;
  submittedVia?: 'public-form' | 'field-form';
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  publicContactPhone?: string;
  panNumber?: string;
  logo?: {
    base64: string;
    contentType: 'image/webp';
    sizeBytes: number;
    previewDataUrl: string;
  } | null;
}): Promise<{ jobId: string; slug: string }> {
  const submittedVia: 'public-form' | 'field-form' =
    params.submittedVia === 'field-form' ? 'field-form' : 'public-form';
  const isFieldForm = submittedVia === 'field-form';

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

  const rawDeadline = params.deadline?.trim() || '';
  const isAutoDeadline = Boolean(params.deadlineAuto || !rawDeadline);
  const resolvedDeadline = rawDeadline || addDaysAd(params.todayAd, 30);

  const jobPayload: Record<string, unknown> = {
    slug,
    title: params.title.trim().slice(0, 140),
    company: params.company.trim().slice(0, 120),
    category: params.category || 'Other',
    location: (params.location?.trim() || 'Nepal').slice(0, 80),
    jobType: params.jobType || 'Full-time',
    experienceLevel: params.experienceLevel || 'Not specified',
    deadline: resolvedDeadline,
    publishedAt: params.todayAd,
    status: 'pending',
    featured: false,
    submittedVia,
    ...(isFieldForm ? { panVerified: false } : {}),
    authorId: 'public',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (isAutoDeadline) jobPayload.deadlineAuto = true;
  if (params.category === 'Consultancy Services' && params.applicantType) {
    jobPayload.applicantType = params.applicantType;
  }
  if (logoUrl) jobPayload.logoUrl = logoUrl;
  if (params.description?.trim()) jobPayload.description = params.description.trim().slice(0, 5000);
  if (params.requirementsText?.trim()) {
    jobPayload.requirementsText = params.requirementsText.trim().slice(0, 5000);
  }
  if (params.salary?.trim()) jobPayload.salary = params.salary.trim().slice(0, 80);
  if (params.howToApply?.trim()) jobPayload.howToApply = params.howToApply.trim().slice(0, 1500);
  if (params.applyUrl?.trim()) jobPayload.applyUrl = params.applyUrl.trim().slice(0, 300);
  if (params.aboutCompany?.trim()) jobPayload.aboutCompany = params.aboutCompany.trim().slice(0, 3000);
  if (params.companyWebsite?.trim()) jobPayload.companyWebsite = params.companyWebsite.trim().slice(0, 300);
  const safePublicPhone = sanitizeContactPhone(params.publicContactPhone);
  if (safePublicPhone) jobPayload.contactPhone = safePublicPhone;

  batch.set(doc(db, 'jobs', jobId), jobPayload);

  const trimmedEmail = params.contactEmail?.trim().slice(0, 120) || '';
  const trimmedPhone = params.contactPhone?.trim().slice(0, 30) || '';
  const cleanContactName = isFieldForm ? (params.contactName || '').trim().slice(0, 80) : '';
  const cleanPan = isFieldForm ? (params.panNumber || '').replace(/\D/g, '').slice(0, 9) : '';
  const hasValidPan = isFieldForm && /^\d{9}$/.test(cleanPan);
  const hasValidContactName = isFieldForm && cleanContactName.length >= 2;

  if (trimmedEmail || trimmedPhone || hasValidPan || hasValidContactName) {
    const contactPayload: Record<string, unknown> = {
      jobId,
      company: params.company.trim().slice(0, 120),
      authorId: 'public',
      submittedAt: serverTimestamp(),
    };
    if (trimmedEmail) contactPayload.contactEmail = trimmedEmail;
    if (trimmedPhone) contactPayload.contactPhone = trimmedPhone;
    if (hasValidContactName) contactPayload.contactName = cleanContactName;
    if (hasValidPan) contactPayload.panNumber = cleanPan;
    batch.set(doc(db, 'submissionContacts', jobId), contactPayload);
  }

  try {
    await batch.commit();
    return { jobId, slug };
  } catch (error) {
    console.error('[JobsGhar] Public job batch commit failed:', error);
    handleFirestoreError(error, OperationType.CREATE, `jobs/${jobId}`);
  }
}

export async function fetchEmployerOpenKaamJobCount(
  employerUid: string,
  todayAd: string
): Promise<number> {
  const path = 'jobs';
  try {
    const q = query(
      collection(db, 'jobs'),
      where('employerUid', '==', employerUid),
      where('status', '==', 'published')
    );
    const snap = await getDocs(q);
    return snap.docs.filter((docSnap) => {
      const d = docSnap.data();
      if (d.category !== 'Skilled & Field') return false;
      const deadline = typeof d.deadline === 'string' ? d.deadline : '';
      return !deadline || !isJobExpired(deadline, todayAd);
    }).length;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitVerifiedEmployerKaamJobToFirestore(params: {
  employerUid: string;
  businessName: string;
  contactName?: string;
  contactPhone: string;
  title: string;
  location: string;
  jobType: Job['jobType'];
  experienceLevel: Job['experienceLevel'];
  salary: string;
  description: string;
  requirementsText?: string;
  howToApply?: string;
  deadline: string;
  todayAd: string;
  panVerified?: boolean;
  contactCall?: boolean;
  contactWhatsapp?: boolean;
  acceptInterest?: boolean;
  callFromMin?: number;
  callToMin?: number;
}): Promise<{ jobId: string; slug: string; status: 'published' | 'pending' }> {
  const contactCall = params.contactCall !== false;
  const contactWhatsapp = params.contactWhatsapp !== false;
  const acceptInterest = params.acceptInterest !== false;
  if (!contactCall && !contactWhatsapp && !acceptInterest) {
    throw new Error('At least one contact method must be enabled.');
  }
  const jobId = generatePublicRandomId('kaamjob');
  const titleBase =
    params.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'kaam-opening';
  const slugNum = Math.floor(1000 + Math.random() * 9000);
  const slug = `${titleBase}-${slugNum}`;

  const cleanBusiness = params.businessName.trim().slice(0, 120);
  const cleanPhone = (sanitizeContactPhone(params.contactPhone) || params.contactPhone.trim()).slice(0, 20);
  const isVerified = params.panVerified !== false;
  const targetStatus: 'published' | 'pending' = isVerified ? 'published' : 'pending';

  const batch = writeBatch(db);

  const jobPayload: Record<string, unknown> = {
    slug,
    title: params.title.trim().slice(0, 140),
    company: cleanBusiness,
    category: 'Skilled & Field',
    location: (params.location.trim() || 'Nepal').slice(0, 80),
    jobType: params.jobType || 'Full-time',
    experienceLevel: params.experienceLevel || 'Not specified',
    salary: params.salary.trim().slice(0, 80),
    description: params.description.trim().slice(0, 5000),
    deadline: params.deadline,
    deadlineAuto: true,
    publishedAt: params.todayAd,
    status: targetStatus,
    featured: false,
    submittedVia: 'kaam-employer',
    panVerified: isVerified,
    employerUid: params.employerUid,
    contactCall,
    contactWhatsapp,
    acceptInterest,
    callFromMin:
      typeof params.callFromMin === 'number' && Number.isInteger(params.callFromMin)
        ? params.callFromMin
        : 480,
    callToMin:
      typeof params.callToMin === 'number' && Number.isInteger(params.callToMin)
        ? params.callToMin
        : 1200,
    authorId: params.employerUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (params.requirementsText?.trim()) {
    jobPayload.requirementsText = params.requirementsText.trim().slice(0, 5000);
  }
  if (params.howToApply?.trim()) {
    jobPayload.howToApply = params.howToApply.trim().slice(0, 1500);
  }

  batch.set(doc(db, 'jobs', jobId), jobPayload);
  batch.set(doc(db, 'jobContacts', jobId), {
    phone: cleanPhone,
    employerUid: params.employerUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return { jobId, slug, status: targetStatus };
  } catch (error) {
    console.error('[JobsGhar] Verified employer Kaam job batch commit failed:', error);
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
    if (snap.exists()) {
      const d = snap.data();
      const ts = d.submittedAt as { toDate?: () => Date } | undefined;
      const submittedAt =
        ts && typeof ts.toDate === 'function' ? ts.toDate().toISOString() : undefined;
      return {
        id: snap.id,
        jobId: String(d.jobId || snap.id),
        company: String(d.company || ''),
        contactName:
          typeof d.contactName === 'string' && d.contactName.trim()
            ? d.contactName.trim()
            : undefined,
        contactEmail:
          typeof d.contactEmail === 'string' && d.contactEmail.trim()
            ? d.contactEmail.trim()
            : undefined,
        contactPhone:
          typeof d.contactPhone === 'string' && d.contactPhone.trim()
            ? d.contactPhone.trim()
            : undefined,
        panNumber:
          typeof d.panNumber === 'string' && d.panNumber.trim()
            ? d.panNumber.trim()
            : undefined,
        submittedAt,
        authorId: d.authorId ? String(d.authorId) : undefined,
      };
    }

    const jobContactSnap = await getDoc(doc(db, 'jobContacts', jobId));
    if (!jobContactSnap.exists()) return null;
    const jd = jobContactSnap.data();
    const ts = jd.createdAt as { toDate?: () => Date } | undefined;
    const submittedAt =
      ts && typeof ts.toDate === 'function' ? ts.toDate().toISOString() : undefined;
    return {
      id: jobContactSnap.id,
      jobId,
      company: '',
      contactPhone: typeof jd.phone === 'string' && jd.phone.trim() ? jd.phone.trim() : undefined,
      submittedAt,
      authorId: jd.employerUid ? String(jd.employerUid) : undefined,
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
      description: tender.description.trim().slice(0, 15000),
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
      description: tender.description.trim().slice(0, 15000),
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

export async function fetchPublishedPostsClient(): Promise<BlogPost[]> {
  try {
    const q = query(collection(db, 'posts'), where('status', '==', 'published'));
    const snap = await getDocs(q);
    const items: BlogPost[] = [];
    snap.forEach((docSnap) => {
      items.push(mapPostDoc(docSnap.id, docSnap.data()));
    });
    return items.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'posts');
  }
}

export async function fetchAllPostsAdmin(): Promise<BlogPost[]> {
  try {
    const snap = await getDocs(collection(db, 'posts'));
    const items: BlogPost[] = [];
    snap.forEach((docSnap) => {
      items.push(mapPostDoc(docSnap.id, docSnap.data()));
    });
    return items.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'posts');
  }
}

export async function createPostAdmin(post: BlogPost, user: User): Promise<void> {
  const path = `posts/${post.slug}`;
  try {
    const payload: Record<string, unknown> = {
      slug: post.slug,
      title: post.title.trim().slice(0, 160),
      excerpt: post.excerpt.trim().slice(0, 400),
      category: post.category,
      body: post.body.trim().slice(0, 30000),
      status: post.status,
      publishedAt: post.publishedAt,
      authorName: post.authorName.trim().slice(0, 80) || 'JobsGhar Team',
      authorId: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (post.coverImageUrl?.trim()) {
      payload.coverImageUrl = post.coverImageUrl.trim().slice(0, 500);
    }
    await setDoc(doc(db, 'posts', post.slug), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePostAdmin(post: BlogPost): Promise<void> {
  const docId = post.id || post.slug;
  const path = `posts/${docId}`;
  try {
    const payload: Record<string, unknown> = {
      title: post.title.trim().slice(0, 160),
      excerpt: post.excerpt.trim().slice(0, 400),
      category: post.category,
      coverImageUrl: post.coverImageUrl?.trim()
        ? post.coverImageUrl.trim().slice(0, 500)
        : deleteField(),
      body: post.body.trim().slice(0, 30000),
      status: post.status,
      publishedAt: post.publishedAt,
      authorName: post.authorName.trim().slice(0, 80) || 'JobsGhar Team',
      updatedAt: serverTimestamp(),
    };
    await updateDoc(doc(db, 'posts', docId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updatePostStatusAdmin(
  postId: string,
  status: BlogStatus,
  publishedAt?: string
): Promise<void> {
  const path = `posts/${postId}`;
  try {
    const payload: Record<string, unknown> = {
      status,
      updatedAt: serverTimestamp(),
    };
    if (publishedAt) {
      payload.publishedAt = publishedAt;
    }
    await updateDoc(doc(db, 'posts', postId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePostAdmin(postId: string): Promise<void> {
  const path = `posts/${postId}`;
  try {
    await deleteDoc(doc(db, 'posts', postId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function uploadBlogCoverAdmin(
  params: {
    imageId: string;
    title: string;
    contentType: 'image/webp' | 'image/png' | 'image/jpeg';
    dataBase64: string;
    sizeBytes: number;
  },
  user: User
): Promise<PortalImageRecord> {
  const path = `images/${params.imageId}`;
  const cleanTitle = params.title.trim().slice(0, 140);
  try {
    const payload: Record<string, unknown> = {
      contentType: params.contentType,
      dataBase64: params.dataBase64,
      sizeBytes: params.sizeBytes,
      authorId: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (cleanTitle) {
      payload.title = cleanTitle;
    }
    await setDoc(doc(db, 'images', params.imageId), payload);
    return {
      id: params.imageId,
      title: cleanTitle || undefined,
      contentType: params.contentType,
      sizeBytes: params.sizeBytes,
      url: `/img/${params.imageId}`,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function seedStarterBlogDraftsAdmin(
  user: User,
  existingPosts: BlogPost[]
): Promise<{ created: number }> {
  const existingSlugs = new Set(existingPosts.map((p) => p.slug));
  const missing = STARTER_BLOG_DRAFTS.filter((d) => !existingSlugs.has(d.slug));
  if (missing.length === 0) {
    return { created: 0 };
  }

  const todayAd = getTodayNepalAd();
  const batch = writeBatch(db);
  for (const draft of missing) {
    batch.set(doc(db, 'posts', draft.slug), {
      slug: draft.slug,
      title: draft.title.slice(0, 160),
      excerpt: draft.excerpt.slice(0, 400),
      category: draft.category,
      body: draft.body.slice(0, 30000),
      status: 'draft',
      publishedAt: todayAd,
      authorName: draft.authorName.slice(0, 80),
      authorId: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return { created: missing.length };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'posts');
  }
}

export async function checkIsAdminUser(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email?.toLowerCase() === 'b.chataut@gmail.com') {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

function mapTimestampToIso(val: unknown): string | undefined {
  const ts = val as { toDate?: () => Date } | undefined;
  if (ts && typeof ts.toDate === 'function') {
    return ts.toDate().toISOString();
  }
  if (typeof val === 'string' && val.trim()) {
    return val.trim();
  }
  return undefined;
}

function mapSiteSettingsDoc(d: Record<string, unknown>): SiteSettings {
  return mergeSiteSettings({
    id: 'main',
    siteName: typeof d.siteName === 'string' ? d.siteName : undefined,
    tagline: typeof d.tagline === 'string' ? d.tagline : undefined,
    logoText: typeof d.logoText === 'string' ? d.logoText : undefined,
    contactEmail: typeof d.contactEmail === 'string' ? d.contactEmail : undefined,
    contactPhone: typeof d.contactPhone === 'string' ? d.contactPhone : undefined,
    contactAddress: typeof d.contactAddress === 'string' ? d.contactAddress : undefined,
    facebookUrl: typeof d.facebookUrl === 'string' ? d.facebookUrl : undefined,
    instagramUrl: typeof d.instagramUrl === 'string' ? d.instagramUrl : undefined,
    tiktokUrl: typeof d.tiktokUrl === 'string' ? d.tiktokUrl : undefined,
    linkedinUrl: typeof d.linkedinUrl === 'string' ? d.linkedinUrl : undefined,
    whatsappUrl: typeof d.whatsappUrl === 'string' ? d.whatsappUrl : undefined,
    footerText: typeof d.footerText === 'string' ? d.footerText : undefined,
    copyrightText: typeof d.copyrightText === 'string' ? d.copyrightText : undefined,
    announcementEnabled:
      typeof d.announcementEnabled === 'boolean' ? d.announcementEnabled : undefined,
    announcementText: typeof d.announcementText === 'string' ? d.announcementText : undefined,
    announcementLink: typeof d.announcementLink === 'string' ? d.announcementLink : undefined,
    announcementColor:
      typeof d.announcementColor === 'string'
        ? (d.announcementColor as AnnouncementColor)
        : undefined,
    homeHeroHeadline: typeof d.homeHeroHeadline === 'string' ? d.homeHeroHeadline : undefined,
    homeHeroSubheadline:
      typeof d.homeHeroSubheadline === 'string' ? d.homeHeroSubheadline : undefined,
    homeHeroDescription:
      typeof d.homeHeroDescription === 'string' ? d.homeHeroDescription : undefined,
    homeSearchHelperText:
      typeof d.homeSearchHelperText === 'string' ? d.homeSearchHelperText : undefined,
    homePostJobHeadline:
      typeof d.homePostJobHeadline === 'string' ? d.homePostJobHeadline : undefined,
    homePostJobBody: typeof d.homePostJobBody === 'string' ? d.homePostJobBody : undefined,
    homePostJobCtaText:
      typeof d.homePostJobCtaText === 'string' ? d.homePostJobCtaText : undefined,
    homeResumeEyebrow:
      typeof d.homeResumeEyebrow === 'string' ? d.homeResumeEyebrow : undefined,
    homeResumeHeadline:
      typeof d.homeResumeHeadline === 'string' ? d.homeResumeHeadline : undefined,
    homeResumeBody: typeof d.homeResumeBody === 'string' ? d.homeResumeBody : undefined,
    homeResumeCtaText:
      typeof d.homeResumeCtaText === 'string' ? d.homeResumeCtaText : undefined,
    homeClosingCtaHeadline:
      typeof d.homeClosingCtaHeadline === 'string' ? d.homeClosingCtaHeadline : undefined,
    homeClosingCtaSubtitle:
      typeof d.homeClosingCtaSubtitle === 'string' ? d.homeClosingCtaSubtitle : undefined,
    homeSectionOrder: normalizeHomeSectionOrder(d.homeSectionOrder) as HomeSectionKey[],
    homeShowCategories:
      typeof d.homeShowCategories === 'boolean' ? d.homeShowCategories : undefined,
    homeShowWhy: typeof d.homeShowWhy === 'boolean' ? d.homeShowWhy : undefined,
    homeShowLatestJobs:
      typeof d.homeShowLatestJobs === 'boolean' ? d.homeShowLatestJobs : undefined,
    homeShowLatestTenders:
      typeof d.homeShowLatestTenders === 'boolean' ? d.homeShowLatestTenders : undefined,
    homeShowBlogHighlights:
      typeof d.homeShowBlogHighlights === 'boolean' ? d.homeShowBlogHighlights : undefined,
    homeShowResumeBanner:
      typeof d.homeShowResumeBanner === 'boolean' ? d.homeShowResumeBanner : undefined,
    homeShowPostJobBanner:
      typeof d.homeShowPostJobBanner === 'boolean' ? d.homeShowPostJobBanner : undefined,
    homeShowClosingCta:
      typeof d.homeShowClosingCta === 'boolean' ? d.homeShowClosingCta : undefined,
    adsEnabled: typeof d.adsEnabled === 'boolean' ? d.adsEnabled : undefined,
    adPreviewMode: typeof d.adPreviewMode === 'boolean' ? d.adPreviewMode : undefined,
    adsensePublisherId:
      typeof d.adsensePublisherId === 'string' ? d.adsensePublisherId : undefined,
    adSlotHomeBanner: typeof d.adSlotHomeBanner === 'string' ? d.adSlotHomeBanner : undefined,
    adSlotJobsListFeed:
      typeof d.adSlotJobsListFeed === 'string' ? d.adSlotJobsListFeed : undefined,
    adSlotJobDetailSidebar:
      typeof d.adSlotJobDetailSidebar === 'string' ? d.adSlotJobDetailSidebar : undefined,
    adSlotJobDetailAfterDesc:
      typeof d.adSlotJobDetailAfterDesc === 'string' ? d.adSlotJobDetailAfterDesc : undefined,
    adSlotTendersFeed:
      typeof d.adSlotTendersFeed === 'string' ? d.adSlotTendersFeed : undefined,
    adSlotResumeSidebar:
      typeof d.adSlotResumeSidebar === 'string' ? d.adSlotResumeSidebar : undefined,
    adSlotResumeReady:
      typeof d.adSlotResumeReady === 'string' ? d.adSlotResumeReady : undefined,
    adSlotBlogMiddle: typeof d.adSlotBlogMiddle === 'string' ? d.adSlotBlogMiddle : undefined,
    adSlotBlogEnd: typeof d.adSlotBlogEnd === 'string' ? d.adSlotBlogEnd : undefined,
    adSlotBlogListFeed:
      typeof d.adSlotBlogListFeed === 'string' ? d.adSlotBlogListFeed : undefined,
    analyticsEnabled:
      typeof d.analyticsEnabled === 'boolean' ? d.analyticsEnabled : undefined,
    gaMeasurementId: typeof d.gaMeasurementId === 'string' ? d.gaMeasurementId : undefined,
    googleSiteVerification:
      typeof d.googleSiteVerification === 'string' ? d.googleSiteVerification : undefined,
    bingSiteVerification:
      typeof d.bingSiteVerification === 'string' ? d.bingSiteVerification : undefined,
    createdAt: mapTimestampToIso(d.createdAt),
    updatedAt: mapTimestampToIso(d.updatedAt),
    authorId: typeof d.authorId === 'string' ? d.authorId : undefined,
  });
}

export async function fetchSiteSettingsClient(): Promise<SiteSettings> {
  try {
    const snap = await getDoc(doc(db, 'siteSettings', 'main'));
    if (!snap.exists()) {
      return mergeSiteSettings(null);
    }
    return mapSiteSettingsDoc(snap.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'siteSettings/main');
  }
}

export async function saveSiteSettingsAdmin(
  settings: SiteSettings,
  user: User
): Promise<SiteSettings> {
  const path = 'siteSettings/main';
  const ref = doc(db, 'siteSettings', 'main');

  try {
    const existingSnap = await getDoc(ref);
    const existsInDb = existingSnap.exists();

    const phone = settings.contactPhone?.trim().slice(0, 40) || '';
    const fb = settings.facebookUrl?.trim().slice(0, 300) || '';
    const ig = settings.instagramUrl?.trim().slice(0, 300) || '';
    const tt = settings.tiktokUrl?.trim().slice(0, 300) || '';
    const li = settings.linkedinUrl?.trim().slice(0, 300) || '';
    const wa = settings.whatsappUrl?.trim().slice(0, 300) || '';
    const annText = settings.announcementText?.trim().slice(0, 240) || '';
    const annLink = settings.announcementLink?.trim().slice(0, 300) || '';

    const pubId = settings.adsensePublisherId?.trim() || '';
    const slotHomeBanner = settings.adSlotHomeBanner?.trim() || '';
    const slotJobsFeed = settings.adSlotJobsListFeed?.trim() || '';
    const slotJobSidebar = settings.adSlotJobDetailSidebar?.trim() || '';
    const slotJobAfterDesc = settings.adSlotJobDetailAfterDesc?.trim() || '';
    const slotTendersFeed = settings.adSlotTendersFeed?.trim() || '';
    const slotResumeSidebar = settings.adSlotResumeSidebar?.trim() || '';
    const slotResumeReady = settings.adSlotResumeReady?.trim() || '';
    const slotBlogMiddle = settings.adSlotBlogMiddle?.trim() || '';
    const slotBlogEnd = settings.adSlotBlogEnd?.trim() || '';
    const slotBlogFeed = settings.adSlotBlogListFeed?.trim() || '';
    const gaId = settings.gaMeasurementId?.trim() || '';
    const gVerification = settings.googleSiteVerification?.trim() || '';
    const bVerification = settings.bingSiteVerification?.trim() || '';

    const coreFields: Record<string, unknown> = {
      siteName: settings.siteName.trim().slice(0, 80) || DEFAULT_SITE_SETTINGS.siteName,
      tagline: settings.tagline.trim().slice(0, 160),
      logoText: settings.logoText.trim().slice(0, 60) || DEFAULT_SITE_SETTINGS.logoText,
      contactEmail:
        settings.contactEmail.trim().slice(0, 120) || DEFAULT_SITE_SETTINGS.contactEmail,
      contactAddress:
        settings.contactAddress.trim().slice(0, 160) || DEFAULT_SITE_SETTINGS.contactAddress,
      footerText: settings.footerText.trim().slice(0, 300),
      copyrightText:
        settings.copyrightText.trim().slice(0, 160) || DEFAULT_SITE_SETTINGS.copyrightText,
      announcementEnabled: Boolean(settings.announcementEnabled),
      announcementColor: settings.announcementColor || 'blue',
      homeHeroHeadline:
        settings.homeHeroHeadline.trim().slice(0, 140) ||
        DEFAULT_SITE_SETTINGS.homeHeroHeadline,
      homeHeroSubheadline: settings.homeHeroSubheadline.trim().slice(0, 180),
      homeHeroDescription: settings.homeHeroDescription.trim().slice(0, 400),
      homeSearchHelperText: settings.homeSearchHelperText.trim().slice(0, 240),
      homePostJobHeadline:
        settings.homePostJobHeadline.trim().slice(0, 120) ||
        DEFAULT_SITE_SETTINGS.homePostJobHeadline,
      homePostJobBody: settings.homePostJobBody.trim().slice(0, 400),
      homePostJobCtaText:
        settings.homePostJobCtaText.trim().slice(0, 60) ||
        DEFAULT_SITE_SETTINGS.homePostJobCtaText,
      homeResumeEyebrow: settings.homeResumeEyebrow.trim().slice(0, 60),
      homeResumeHeadline:
        settings.homeResumeHeadline.trim().slice(0, 140) ||
        DEFAULT_SITE_SETTINGS.homeResumeHeadline,
      homeResumeBody: settings.homeResumeBody.trim().slice(0, 400),
      homeResumeCtaText:
        settings.homeResumeCtaText.trim().slice(0, 60) ||
        DEFAULT_SITE_SETTINGS.homeResumeCtaText,
      homeClosingCtaHeadline:
        (settings.homeClosingCtaHeadline || '').trim().slice(0, 140) ||
        DEFAULT_SITE_SETTINGS.homeClosingCtaHeadline,
      homeClosingCtaSubtitle: (settings.homeClosingCtaSubtitle || '').trim().slice(0, 300),
      homeSectionOrder: normalizeHomeSectionOrder(settings.homeSectionOrder),
      homeShowCategories: Boolean(settings.homeShowCategories),
      homeShowWhy: Boolean(settings.homeShowWhy),
      homeShowLatestJobs: Boolean(settings.homeShowLatestJobs),
      homeShowLatestTenders: Boolean(settings.homeShowLatestTenders),
      homeShowBlogHighlights: Boolean(settings.homeShowBlogHighlights),
      homeShowResumeBanner: Boolean(settings.homeShowResumeBanner),
      homeShowPostJobBanner: Boolean(settings.homeShowPostJobBanner),
      homeShowClosingCta: Boolean(settings.homeShowClosingCta),
      adsEnabled: Boolean(settings.adsEnabled),
      adPreviewMode: Boolean(settings.adPreviewMode),
      analyticsEnabled: Boolean(settings.analyticsEnabled),
      updatedAt: serverTimestamp(),
    };

    if (existsInDb) {
      coreFields.contactPhone = phone ? phone : deleteField();
      coreFields.facebookUrl = fb ? fb : deleteField();
      coreFields.instagramUrl = ig ? ig : deleteField();
      coreFields.tiktokUrl = tt ? tt : deleteField();
      coreFields.linkedinUrl = li ? li : deleteField();
      coreFields.whatsappUrl = wa ? wa : deleteField();
      coreFields.announcementText = annText ? annText : deleteField();
      coreFields.announcementLink = annLink ? annLink : deleteField();
      coreFields.adsensePublisherId = pubId ? pubId : deleteField();
      coreFields.adSlotHomeBanner = slotHomeBanner ? slotHomeBanner : deleteField();
      coreFields.adSlotJobsListFeed = slotJobsFeed ? slotJobsFeed : deleteField();
      coreFields.adSlotJobDetailSidebar = slotJobSidebar ? slotJobSidebar : deleteField();
      coreFields.adSlotJobDetailAfterDesc = slotJobAfterDesc ? slotJobAfterDesc : deleteField();
      coreFields.adSlotTendersFeed = slotTendersFeed ? slotTendersFeed : deleteField();
      coreFields.adSlotResumeSidebar = slotResumeSidebar ? slotResumeSidebar : deleteField();
      coreFields.adSlotResumeReady = slotResumeReady ? slotResumeReady : deleteField();
      coreFields.adSlotBlogMiddle = slotBlogMiddle ? slotBlogMiddle : deleteField();
      coreFields.adSlotBlogEnd = slotBlogEnd ? slotBlogEnd : deleteField();
      coreFields.adSlotBlogListFeed = slotBlogFeed ? slotBlogFeed : deleteField();
      coreFields.gaMeasurementId = gaId ? gaId : deleteField();
      coreFields.googleSiteVerification = gVerification ? gVerification : deleteField();
      coreFields.bingSiteVerification = bVerification ? bVerification : deleteField();
      await updateDoc(ref, coreFields);
    } else {
      if (phone) coreFields.contactPhone = phone;
      if (fb) coreFields.facebookUrl = fb;
      if (ig) coreFields.instagramUrl = ig;
      if (tt) coreFields.tiktokUrl = tt;
      if (li) coreFields.linkedinUrl = li;
      if (wa) coreFields.whatsappUrl = wa;
      if (annText) coreFields.announcementText = annText;
      if (annLink) coreFields.announcementLink = annLink;
      if (pubId) coreFields.adsensePublisherId = pubId;
      if (slotHomeBanner) coreFields.adSlotHomeBanner = slotHomeBanner;
      if (slotJobsFeed) coreFields.adSlotJobsListFeed = slotJobsFeed;
      if (slotJobSidebar) coreFields.adSlotJobDetailSidebar = slotJobSidebar;
      if (slotJobAfterDesc) coreFields.adSlotJobDetailAfterDesc = slotJobAfterDesc;
      if (slotTendersFeed) coreFields.adSlotTendersFeed = slotTendersFeed;
      if (slotResumeSidebar) coreFields.adSlotResumeSidebar = slotResumeSidebar;
      if (slotResumeReady) coreFields.adSlotResumeReady = slotResumeReady;
      if (slotBlogMiddle) coreFields.adSlotBlogMiddle = slotBlogMiddle;
      if (slotBlogEnd) coreFields.adSlotBlogEnd = slotBlogEnd;
      if (slotBlogFeed) coreFields.adSlotBlogListFeed = slotBlogFeed;
      if (gaId) coreFields.gaMeasurementId = gaId;
      if (gVerification) coreFields.googleSiteVerification = gVerification;
      if (bVerification) coreFields.bingSiteVerification = bVerification;
      coreFields.authorId = user.uid;
      coreFields.createdAt = serverTimestamp();
      await setDoc(ref, coreFields);
    }

    return mergeSiteSettings({
      ...settings,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchSitePagesClient(): Promise<
  Partial<Record<SitePageSlug, SitePageContent>>
> {
  try {
    const snaps = await Promise.all(
      SITE_PAGE_SLUGS.map((slug) => getDoc(doc(db, 'sitePages', slug)))
    );
    const pages: Partial<Record<SitePageSlug, SitePageContent>> = {};
    snaps.forEach((docSnap, idx) => {
      if (!docSnap.exists()) return;
      const slug = SITE_PAGE_SLUGS[idx];
      const d = docSnap.data();
      pages[slug] = mergeSitePage(slug, {
        id: slug,
        slug,
        title: typeof d.title === 'string' ? d.title : undefined,
        subtitle: typeof d.subtitle === 'string' ? d.subtitle : undefined,
        metaDescription:
          typeof d.metaDescription === 'string' ? d.metaDescription : undefined,
        body: typeof d.body === 'string' ? d.body : undefined,
        createdAt: mapTimestampToIso(d.createdAt),
        updatedAt: mapTimestampToIso(d.updatedAt) || DEFAULT_SITE_PAGES[slug].updatedAt,
        authorId: typeof d.authorId === 'string' ? d.authorId : undefined,
      });
    });
    return pages;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'sitePages');
  }
}

export async function saveSitePageAdmin(
  page: SitePageContent,
  user: User
): Promise<SitePageContent> {
  const path = `sitePages/${page.slug}`;
  const ref = doc(db, 'sitePages', page.slug);

  try {
    const existingSnap = await getDoc(ref);
    const existsInDb = existingSnap.exists();
    const cleanSubtitle = page.subtitle?.trim().slice(0, 300) || '';

    const cleanTitle = page.title.trim().slice(0, 140) || DEFAULT_SITE_PAGES[page.slug].title;
    const cleanMeta =
      page.metaDescription.trim().slice(0, 320) ||
      DEFAULT_SITE_PAGES[page.slug].metaDescription;
    const cleanBody = page.body.trim().slice(0, 30000) || DEFAULT_SITE_PAGES[page.slug].body;

    if (existsInDb) {
      await updateDoc(ref, {
        title: cleanTitle,
        subtitle: cleanSubtitle ? cleanSubtitle : deleteField(),
        metaDescription: cleanMeta,
        body: cleanBody,
        updatedAt: serverTimestamp(),
      });
    } else {
      const payload: Record<string, unknown> = {
        slug: page.slug,
        title: cleanTitle,
        metaDescription: cleanMeta,
        body: cleanBody,
        authorId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (cleanSubtitle) {
        payload.subtitle = cleanSubtitle;
      }
      await setDoc(ref, payload);
    }

    return mergeSitePage(page.slug, {
      ...page,
      title: cleanTitle,
      subtitle: cleanSubtitle,
      metaDescription: cleanMeta,
      body: cleanBody,
      updatedAt: new Date().toISOString(),
    });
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
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem('jobsghar_admin_hint');
      window.dispatchEvent(new Event('jobsghar-admin-auth-changed'));
    } catch {
      // ignore
    }
  }
  await signOut(auth);
}
