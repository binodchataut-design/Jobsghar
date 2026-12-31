import firebaseConfig from '../../firebase-applet-config.json';
import type {
  AnnouncementColor,
  BlogCategory,
  BlogPost,
  ExperienceLevel,
  Job,
  JobCategory,
  JobType,
  RecordStatus,
  SitePageContent,
  SitePageSlug,
  SiteSettings,
  Tender,
  TenderSector,
} from '../types/portal';
import {
  DEFAULT_SITE_PAGES,
  SITE_PAGE_SLUGS,
  mergeSitePage,
  mergeSiteSettings,
  normalizeHomeSectionOrder,
} from './siteDefaults';
import { addDaysAd, getTodayNepalAd } from './bsDate';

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

function isConfigured(): boolean {
  return Boolean(
    firebaseConfig &&
      firebaseConfig.projectId &&
      firebaseConfig.apiKey &&
      firebaseConfig.projectId !== 'remixed-project-id'
  );
}

function firestoreBaseUrl(): string {
  const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseConfig.projectId)}/databases/${encodeURIComponent(dbId)}/documents`;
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

async function runPublishedRestQuery(
  collectionId: 'jobs' | 'tenders' | 'posts'
): Promise<FirestoreDocument[]> {
  if (!isConfigured()) {
    throw new Error('Firebase configuration missing');
  }
  const url = `${firestoreBaseUrl()}:runQuery?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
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
    throw new Error(`Firestore REST query failed (${res.status})`);
  }
  const rows = (await res.json()) as RunQueryRow[];
  return rows.map((r) => r.document).filter((d): d is FirestoreDocument => Boolean(d));
}

async function fetchSingleRestDoc(
  collectionId: string,
  docId: string
): Promise<FirestoreDocument | null> {
  if (!isConfigured()) {
    throw new Error('Firebase configuration missing');
  }
  const url = `${firestoreBaseUrl()}/${encodeURIComponent(collectionId)}/${encodeURIComponent(docId)}?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
  const res = await fetch(url, { method: 'GET' });
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Firestore REST get failed (${res.status})`);
  }
  return (await res.json()) as FirestoreDocument;
}

export async function fetchPublishedJobsPublicRest(): Promise<Job[]> {
  const docs = await runPublishedRestQuery('jobs');
  return docs.map((doc) => {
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
    const employerUid = getOptStr(f, 'employerUid');
    const rawCall = getOptBool(f, 'contactCall');
    const rawWhatsapp = getOptBool(f, 'contactWhatsapp');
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
      contactPhone: category === 'Skilled & Field' ? undefined : getOptStr(f, 'contactPhone'),
      aboutCompany: getOptStr(f, 'aboutCompany'),
      companyWebsite: getOptStr(f, 'companyWebsite'),
      deadline,
      deadlineAuto,
      publishedAt,
      status: (getStr(f, 'status') || 'published') as RecordStatus,
      featured: getBool(f, 'featured'),
      submittedVia,
      panVerified: getOptBool(f, 'panVerified'),
      employerUid,
      contactCall:
        typeof rawCall === 'boolean'
          ? rawCall
          : category === 'Skilled & Field' && !employerUid
            ? true
            : undefined,
      contactWhatsapp:
        typeof rawWhatsapp === 'boolean'
          ? rawWhatsapp
          : category === 'Skilled & Field' && !employerUid
            ? true
            : undefined,
      acceptInterest: getOptBool(f, 'acceptInterest'),
      callFromMin:
        f?.callFromMin && 'integerValue' in f.callFromMin ? Number(f.callFromMin.integerValue) : undefined,
      callToMin:
        f?.callToMin && 'integerValue' in f.callToMin ? Number(f.callToMin.integerValue) : undefined,
      authorId: getOptStr(f, 'authorId'),
    };
  });
}

export async function fetchPublishedTendersPublicRest(): Promise<Tender[]> {
  const docs = await runPublishedRestQuery('tenders');
  return docs.map((doc) => {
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
  });
}

export async function fetchPublishedPostsPublicRest(): Promise<BlogPost[]> {
  const docs = await runPublishedRestQuery('posts');
  return docs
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
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

export async function fetchSiteSettingsPublicRest(): Promise<SiteSettings> {
  const doc = await fetchSingleRestDoc('siteSettings', 'main');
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

export async function fetchSitePagesPublicRest(): Promise<
  Partial<Record<SitePageSlug, SitePageContent>>
> {
  const docs = await Promise.all(
    SITE_PAGE_SLUGS.map((slug) => fetchSingleRestDoc('sitePages', slug))
  );
  const pages: Partial<Record<SitePageSlug, SitePageContent>> = {};
  docs.forEach((docSnap, idx) => {
    if (!docSnap) return;
    const slug = SITE_PAGE_SLUGS[idx];
    const f = docSnap.fields;
    const ts = f?.updatedAt?.timestampValue || docSnap.updateTime || DEFAULT_SITE_PAGES[slug].updatedAt;
    pages[slug] = mergeSitePage(slug, {
      id: slug,
      slug,
      title: getOptStr(f, 'title'),
      subtitle: f?.subtitle?.stringValue,
      metaDescription: getOptStr(f, 'metaDescription'),
      body: getOptStr(f, 'body'),
      updatedAt: ts,
    });
  });
  return pages;
}
