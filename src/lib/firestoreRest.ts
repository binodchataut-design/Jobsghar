import fs from 'fs';
import path from 'path';
import type {
  AnnouncementColor,
  Job,
  Tender,
  BlogPost,
  BlogCategory,
  JobCategory,
  JobType,
  ExperienceLevel,
  TenderSector,
  RecordStatus,
  SitePageContent,
  SitePageSlug,
  SiteSettings,
} from '../types/portal.ts';
import {
  DEFAULT_SITE_PAGES,
  SITE_PAGE_SLUGS,
  mergeSitePage,
  mergeSiteSettings,
  normalizeHomeSectionOrder,
} from './siteDefaults.ts';
import { addDaysAd, getTodayNepalAd } from './bsDate.ts';

const IS_PROD =
  process.env.NODE_ENV === 'production' ||
  (process.env.NODE_ENV !== 'development' &&
    fs.existsSync(path.resolve(process.cwd(), 'dist/client/index.html')));
const IS_DEV = !IS_PROD && process.env.NODE_ENV === 'development';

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

function getOptBool(
  fields: Record<string, FirestoreFieldValue> | undefined,
  key: string
): boolean | undefined {
  const v = fields?.[key]?.booleanValue;
  return typeof v === 'boolean' ? v : undefined;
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

async function fetchSingleDocSSR(
  collectionId: string,
  docId: string
): Promise<FirestoreDocument | null> {
  const cfg = getFirebaseConfig();
  if (!cfg || !cfg.projectId || !cfg.apiKey || cfg.projectId === 'remixed-project-id') {
    return null;
  }

  const dbId = cfg.firestoreDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/${encodeURIComponent(dbId)}/documents/${encodeURIComponent(collectionId)}/${encodeURIComponent(docId)}?key=${encodeURIComponent(cfg.apiKey)}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);

  try {
    const res = await fetch(url, { method: 'GET', signal: controller.signal });
    if (!res.ok) return null;
    return (await res.json()) as FirestoreDocument;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function runSitePagesQuerySSR(): Promise<FirestoreDocument[] | null> {
  const results = await Promise.all(
    SITE_PAGE_SLUGS.map((slug) => fetchSingleDocSSR('sitePages', slug))
  );
  const docs = results.filter((d): d is FirestoreDocument => Boolean(d));
  return docs.length > 0 ? docs : null;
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

function parseSiteSettingsSSR(doc: FirestoreDocument | null): SiteSettings {
  if (!doc || !doc.fields) {
    return mergeSiteSettings(null);
  }
  const f = doc.fields;
  const orderArr = getStrArray(f, 'homeSectionOrder');
  return mergeSiteSettings({
    id: 'main',
    siteName: getOptStr(f, 'siteName'),
    tagline: f.tagline?.stringValue,
    logoText: getOptStr(f, 'logoText'),
    contactEmail: getOptStr(f, 'contactEmail'),
    contactPhone: getOptStr(f, 'contactPhone'),
    contactAddress: getOptStr(f, 'contactAddress'),
    facebookUrl: getOptStr(f, 'facebookUrl'),
    instagramUrl: getOptStr(f, 'instagramUrl'),
    tiktokUrl: getOptStr(f, 'tiktokUrl'),
    linkedinUrl: getOptStr(f, 'linkedinUrl'),
    whatsappUrl: getOptStr(f, 'whatsappUrl'),
    footerText: f.footerText?.stringValue,
    copyrightText: getOptStr(f, 'copyrightText'),
    announcementEnabled: getOptBool(f, 'announcementEnabled'),
    announcementText: getOptStr(f, 'announcementText'),
    announcementLink: getOptStr(f, 'announcementLink'),
    announcementColor: getOptStr(f, 'announcementColor') as AnnouncementColor | undefined,
    homeHeroHeadline: getOptStr(f, 'homeHeroHeadline'),
    homeHeroSubheadline: f.homeHeroSubheadline?.stringValue,
    homeHeroDescription: f.homeHeroDescription?.stringValue,
    homeSearchHelperText: f.homeSearchHelperText?.stringValue,
    homePostJobHeadline: getOptStr(f, 'homePostJobHeadline'),
    homePostJobBody: f.homePostJobBody?.stringValue,
    homePostJobCtaText: getOptStr(f, 'homePostJobCtaText'),
    homeResumeEyebrow: f.homeResumeEyebrow?.stringValue,
    homeResumeHeadline: getOptStr(f, 'homeResumeHeadline'),
    homeResumeBody: f.homeResumeBody?.stringValue,
    homeResumeCtaText: getOptStr(f, 'homeResumeCtaText'),
    homeClosingCtaHeadline: getOptStr(f, 'homeClosingCtaHeadline'),
    homeClosingCtaSubtitle: f.homeClosingCtaSubtitle?.stringValue,
    homeSectionOrder:
      orderArr.length > 0 ? normalizeHomeSectionOrder(orderArr) : undefined,
    homeShowCategories: getOptBool(f, 'homeShowCategories'),
    homeShowWhy: getOptBool(f, 'homeShowWhy'),
    homeShowLatestJobs: getOptBool(f, 'homeShowLatestJobs'),
    homeShowLatestTenders: getOptBool(f, 'homeShowLatestTenders'),
    homeShowBlogHighlights: getOptBool(f, 'homeShowBlogHighlights'),
    homeShowResumeBanner: getOptBool(f, 'homeShowResumeBanner'),
    homeShowPostJobBanner: getOptBool(f, 'homeShowPostJobBanner'),
    homeShowClosingCta: getOptBool(f, 'homeShowClosingCta'),
    adsEnabled: getOptBool(f, 'adsEnabled'),
    adPreviewMode: getOptBool(f, 'adPreviewMode'),
    adsensePublisherId: getOptStr(f, 'adsensePublisherId'),
    adSlotHomeBanner: getOptStr(f, 'adSlotHomeBanner'),
    adSlotJobsListFeed: getOptStr(f, 'adSlotJobsListFeed'),
    adSlotJobDetailSidebar: getOptStr(f, 'adSlotJobDetailSidebar'),
    adSlotJobDetailAfterDesc: getOptStr(f, 'adSlotJobDetailAfterDesc'),
    adSlotTendersFeed: getOptStr(f, 'adSlotTendersFeed'),
    adSlotResumeSidebar: getOptStr(f, 'adSlotResumeSidebar'),
    adSlotResumeReady: getOptStr(f, 'adSlotResumeReady'),
    adSlotBlogMiddle: getOptStr(f, 'adSlotBlogMiddle'),
    adSlotBlogEnd: getOptStr(f, 'adSlotBlogEnd'),
    adSlotBlogListFeed: getOptStr(f, 'adSlotBlogListFeed'),
    analyticsEnabled: getOptBool(f, 'analyticsEnabled'),
    gaMeasurementId: getOptStr(f, 'gaMeasurementId'),
    googleSiteVerification: getOptStr(f, 'googleSiteVerification'),
    bingSiteVerification: getOptStr(f, 'bingSiteVerification'),
    updatedAt: f.updatedAt?.timestampValue || doc.updateTime,
  });
}

export async function fetchSiteSettingsSSR(): Promise<SiteSettings> {
  const doc = await fetchSingleDocSSR('siteSettings', 'main');
  return parseSiteSettingsSSR(doc);
}

function parseSitePagesSSR(
  docs: FirestoreDocument[] | null
): Partial<Record<SitePageSlug, SitePageContent>> {
  const pages: Partial<Record<SitePageSlug, SitePageContent>> = {
    about: { ...DEFAULT_SITE_PAGES.about },
    contact: { ...DEFAULT_SITE_PAGES.contact },
    privacy: { ...DEFAULT_SITE_PAGES.privacy },
    terms: { ...DEFAULT_SITE_PAGES.terms },
  };
  if (!Array.isArray(docs)) return pages;

  for (const doc of docs) {
    const slug = docIdFromName(doc.name) as SitePageSlug;
    if (!SITE_PAGE_SLUGS.includes(slug)) continue;
    const f = doc.fields;
    const ts = f?.updatedAt?.timestampValue || doc.updateTime || DEFAULT_SITE_PAGES[slug].updatedAt;
    pages[slug] = mergeSitePage(slug, {
      id: slug,
      slug,
      title: getOptStr(f, 'title'),
      subtitle: f?.subtitle?.stringValue,
      metaDescription: getOptStr(f, 'metaDescription'),
      body: getOptStr(f, 'body'),
      updatedAt: ts,
    });
  }
  return pages;
}

export async function getPublishedPortalDataSSR(): Promise<{
  jobs: Job[];
  tenders: Tender[];
  posts: BlogPost[];
  siteSettings: SiteSettings;
  sitePages: Partial<Record<SitePageSlug, SitePageContent>>;
  source: 'firestore' | 'sample';
}> {
  const [jobDocs, tenderDocs, postDocs, siteSettingsDoc, sitePageDocs] = await Promise.all([
    runPublishedQuery('jobs'),
    runPublishedQuery('tenders'),
    runPublishedQuery('posts'),
    fetchSingleDocSSR('siteSettings', 'main'),
    runSitePagesQuerySSR(),
  ]);

  const siteSettings = parseSiteSettingsSSR(siteSettingsDoc);
  const sitePages = parseSitePagesSSR(sitePageDocs);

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

  let jobs: Job[] = hasFirestoreJobs
    ? jobDocs.map((doc) => {
        const f = doc.fields;
        const id = docIdFromName(doc.name);
        const legacyReqs = getStrArray(f, 'requirements');
        const publishedAt =
          getStr(f, 'publishedAt') ||
          (doc.createTime ? doc.createTime.slice(0, 10) : getTodayNepalAd());
        const rawDeadline = getStr(f, 'deadline');
        const deadline = rawDeadline || addDaysAd(publishedAt, 30);
        const rawDeadlineAuto = getOptBool(f, 'deadlineAuto');
        const deadlineAuto =
          typeof rawDeadlineAuto === 'boolean' ? rawDeadlineAuto : !rawDeadline ? true : undefined;
        const rawSubmittedVia = getOptStr(f, 'submittedVia');
        const submittedVia =
          rawSubmittedVia === 'public-form' ||
          rawSubmittedVia === 'field-form' ||
          rawSubmittedVia === 'kaam-employer' ||
          rawSubmittedVia === 'admin'
            ? rawSubmittedVia
            : undefined;
        const category = (getStr(f, 'category') || 'Other') as JobCategory;
        return {
          id,
          slug: getStr(f, 'slug') || id,
          title: getStr(f, 'title'),
          company: getStr(f, 'company'),
          logoUrl: getOptStr(f, 'logoUrl'),
          category,
          location: getStr(f, 'location') || 'Nepal',
          jobType: (getStr(f, 'jobType') || 'Full-time') as JobType,
          experienceLevel: (getStr(f, 'experienceLevel') || 'Not specified') as ExperienceLevel,
          vacancyCount: getOptStr(f, 'vacancyCount'),
          genderPreference: getOptStr(f, 'genderPreference'),
          experienceYears: getOptStr(f, 'experienceYears'),
          applicantType: getOptStr(f, 'applicantType') as Job['applicantType'],
          salary: getOptStr(f, 'salary'),
          description: getStr(f, 'description'),
          requirementsText: getOptStr(f, 'requirementsText'),
          requirements: legacyReqs.length > 0 ? legacyReqs : undefined,
          howToApply: getOptStr(f, 'howToApply'),
          applyUrl: getOptStr(f, 'applyUrl'),
          contactPhone:
            category === 'Skilled & Field' ? undefined : getOptStr(f, 'contactPhone'),
          aboutCompany: getOptStr(f, 'aboutCompany'),
          companyWebsite: getOptStr(f, 'companyWebsite'),
          deadline,
          deadlineAuto,
          publishedAt,
          status: (getStr(f, 'status') || 'published') as RecordStatus,
          featured: getBool(f, 'featured'),
          submittedVia,
          panVerified: getOptBool(f, 'panVerified'),
          employerUid: getOptStr(f, 'employerUid'),
          contactCall: getOptBool(f, 'contactCall'),
          contactWhatsapp: getOptBool(f, 'contactWhatsapp'),
          acceptInterest: getOptBool(f, 'acceptInterest'),
          callFromMin:
            f?.callFromMin && 'integerValue' in f.callFromMin ? Number(f.callFromMin.integerValue) : undefined,
          callToMin:
            f?.callToMin && 'integerValue' in f.callToMin ? Number(f.callToMin.integerValue) : undefined,
          authorId: getOptStr(f, 'authorId'),
        };
      })
    : [];

  let tenders: Tender[] = hasFirestoreTenders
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
    : [];

  if (IS_DEV && (!hasFirestoreJobs || !hasFirestoreTenders)) {
    const sample = await import('./sampleData.ts');
    if (!hasFirestoreJobs) jobs = sample.SAMPLE_JOBS;
    if (!hasFirestoreTenders) tenders = sample.SAMPLE_TENDERS;
    return { jobs, tenders, posts, siteSettings, sitePages, source: 'sample' };
  }

  return { jobs, tenders, posts, siteSettings, sitePages, source: 'firestore' };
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
