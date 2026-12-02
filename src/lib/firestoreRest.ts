import fs from 'fs';
import path from 'path';
import type {
  Job,
  Tender,
  BlogPost,
  BlogCategory,
  JobCategory,
  JobType,
  ExperienceLevel,
  TenderSector,
  RecordStatus,
} from '../types/portal.ts';
import { SAMPLE_JOBS, SAMPLE_TENDERS } from './sampleData.ts';

interface FirebaseAppletConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId: string;
}

interface FirestoreFieldValue {
  stringValue?: string;
  booleanValue?: boolean;
  integerValue?: string;
  timestampValue?: string;
  arrayValue?: { values?: FirestoreFieldValue[] };
}

interface FirestoreDocument {
  name: string;
  fields?: Record<string, FirestoreFieldValue>;
  createTime?: string;
  updateTime?: string;
}

interface RunQueryRow {
  document?: FirestoreDocument;
}

let cachedConfig: FirebaseAppletConfig | null = null;

function getFirebaseConfig(): FirebaseAppletConfig | null {
  if (cachedConfig) return cachedConfig;
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return null;
    const raw = fs.readFileSync(configPath, 'utf-8');
    cachedConfig = JSON.parse(raw) as FirebaseAppletConfig;
    return cachedConfig;
  } catch {
    return null;
  }
}

function getStr(fields: Record<string, FirestoreFieldValue> | undefined, key: string): string {
  return fields?.[key]?.stringValue ?? '';
}

function getOptStr(
  fields: Record<string, FirestoreFieldValue> | undefined,
  key: string
): string | undefined {
  const val = fields?.[key]?.stringValue;
  return val ? val : undefined;
}

function getBool(fields: Record<string, FirestoreFieldValue> | undefined, key: string): boolean {
  return Boolean(fields?.[key]?.booleanValue);
}

function getStrArray(
  fields: Record<string, FirestoreFieldValue> | undefined,
  key: string
): string[] {
  const values = fields?.[key]?.arrayValue?.values;
  if (!Array.isArray(values)) return [];
  return values.map((v) => v.stringValue ?? '').filter(Boolean);
}

function docIdFromName(name: string): string {
  const parts = name.split('/');
  return parts[parts.length - 1] || '';
}

async function runPublishedQuery(
  collectionId: 'jobs' | 'tenders' | 'posts'
): Promise<FirestoreDocument[] | null> {
  const cfg = getFirebaseConfig();
  if (!cfg || !cfg.projectId || !cfg.apiKey || cfg.projectId === 'remixed-project-id') {
    return null;
  }

  const dbId = cfg.firestoreDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/${encodeURIComponent(dbId)}/documents:runQuery?key=${encodeURIComponent(cfg.apiKey)}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'status' },
              op: 'EQUAL',
              value: { stringValue: 'published' },
            },
          },
          limit: 300,
        },
      }),
    });

    if (!res.ok) {
      return null;
    }

    const rows = (await res.json()) as RunQueryRow[];
    return rows.map((r) => r.document).filter((d): d is FirestoreDocument => Boolean(d));
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function getPublishedPortalDataSSR(): Promise<{
  jobs: Job[];
  tenders: Tender[];
  posts: BlogPost[];
  source: 'firestore' | 'sample';
}> {
  const [jobDocs, tenderDocs, postDocs] = await Promise.all([
    runPublishedQuery('jobs'),
    runPublishedQuery('tenders'),
    runPublishedQuery('posts'),
  ]);

  const hasFirestoreJobs = Array.isArray(jobDocs) && jobDocs.length > 0;
  const hasFirestoreTenders = Array.isArray(tenderDocs) && tenderDocs.length > 0;
  const hasFirestorePosts = Array.isArray(postDocs) && postDocs.length > 0;

  const posts: BlogPost[] = hasFirestorePosts
    ? postDocs
        .map((doc) => {
          const f = doc.fields;
          const id = docIdFromName(doc.name);
          const tsVal = f?.updatedAt?.timestampValue || doc.updateTime || '';
          const updatedAt = tsVal ? tsVal.slice(0, 10) : getStr(f, 'publishedAt');
          return {
            id,
            slug: getStr(f, 'slug') || id,
            title: getStr(f, 'title'),
            excerpt: getStr(f, 'excerpt'),
            category: (getStr(f, 'category') || 'Career Advice') as BlogCategory,
            coverImageUrl: getOptStr(f, 'coverImageUrl'),
            body: getStr(f, 'body'),
            status: 'published' as const,
            publishedAt: getStr(f, 'publishedAt'),
            updatedAt,
            authorName: getStr(f, 'authorName') || 'JobsGhar Team',
            authorId: getOptStr(f, 'authorId'),
          };
        })
        .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    : [];

  if (hasFirestoreJobs || hasFirestoreTenders || hasFirestorePosts) {
    const jobs: Job[] = hasFirestoreJobs
      ? jobDocs.map((doc) => {
          const f = doc.fields;
          const id = docIdFromName(doc.name);
          const legacyReqs = getStrArray(f, 'requirements');
          return {
            id,
            slug: getStr(f, 'slug') || id,
            title: getStr(f, 'title'),
            company: getStr(f, 'company'),
            logoUrl: getOptStr(f, 'logoUrl'),
            category: (getStr(f, 'category') || 'IT') as JobCategory,
            location: getStr(f, 'location'),
            jobType: (getStr(f, 'jobType') || 'Full-time') as JobType,
            experienceLevel: (getStr(f, 'experienceLevel') || 'Mid Level') as ExperienceLevel,
            salary: getOptStr(f, 'salary'),
            description: getStr(f, 'description'),
            requirementsText: getOptStr(f, 'requirementsText'),
            requirements: legacyReqs.length > 0 ? legacyReqs : undefined,
            howToApply: getOptStr(f, 'howToApply'),
            applyUrl: getOptStr(f, 'applyUrl'),
            aboutCompany: getOptStr(f, 'aboutCompany'),
            companyWebsite: getOptStr(f, 'companyWebsite'),
            deadline: getStr(f, 'deadline'),
            publishedAt: getStr(f, 'publishedAt'),
            status: (getStr(f, 'status') || 'published') as RecordStatus,
            featured: getBool(f, 'featured'),
            authorId: getOptStr(f, 'authorId'),
          };
        })
      : SAMPLE_JOBS;

    const tenders: Tender[] = hasFirestoreTenders
      ? tenderDocs.map((doc) => {
          const f = doc.fields;
          const id = docIdFromName(doc.name);
          return {
            id,
            slug: getStr(f, 'slug') || id,
            title: getStr(f, 'title'),
            organization: getStr(f, 'organization'),
            sector: (getStr(f, 'sector') || 'Construction & Infrastructure') as TenderSector,
            location: getStr(f, 'location'),
            publishedDate: getStr(f, 'publishedDate'),
            closingDate: getStr(f, 'closingDate'),
            noticeNumber: getOptStr(f, 'noticeNumber'),
            estimatedBudget: getOptStr(f, 'estimatedBudget'),
            description: getStr(f, 'description'),
            eligibility: getStrArray(f, 'eligibility'),
            noticeUrl: getStr(f, 'noticeUrl'),
            status: (getStr(f, 'status') || 'published') as RecordStatus,
            featured: getBool(f, 'featured'),
            authorId: getOptStr(f, 'authorId'),
          };
        })
      : SAMPLE_TENDERS;

    return { jobs, tenders, posts, source: 'firestore' };
  }

  return {
    jobs: SAMPLE_JOBS,
    tenders: SAMPLE_TENDERS,
    posts: [],
    source: 'sample',
  };
}

async function getStoredBinaryAssetByIdSSR(
  collectionName: 'logos' | 'images',
  assetId: string
): Promise<{ contentType: string; buffer: Buffer } | null> {
  if (!/^[a-zA-Z0-9_-]{3,160}$/.test(assetId)) {
    return null;
  }

  const cfg = getFirebaseConfig();
  if (!cfg || !cfg.projectId || !cfg.apiKey || cfg.projectId === 'remixed-project-id') {
    return null;
  }

  const dbId = cfg.firestoreDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/${encodeURIComponent(dbId)}/documents/${collectionName}/${encodeURIComponent(assetId)}?key=${encodeURIComponent(cfg.apiKey)}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);

  try {
    const res = await fetch(url, { method: 'GET', signal: controller.signal });
    if (!res.ok) return null;
    const doc = (await res.json()) as FirestoreDocument;
    const f = doc.fields;
    const contentType = getStr(f, 'contentType') || 'image/webp';
    const dataBase64 = getStr(f, 'dataBase64');
    if (!dataBase64) return null;
    if (!['image/webp', 'image/png', 'image/jpeg'].includes(contentType)) {
      return null;
    }
    return {
      contentType,
      buffer: Buffer.from(dataBase64, 'base64'),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function getLogoByIdSSR(
  logoId: string
): Promise<{ contentType: string; buffer: Buffer } | null> {
  return getStoredBinaryAssetByIdSSR('logos', logoId);
}

export async function getImageByIdSSR(
  imageId: string
): Promise<{ contentType: string; buffer: Buffer } | null> {
  return getStoredBinaryAssetByIdSSR('images', imageId);
}
