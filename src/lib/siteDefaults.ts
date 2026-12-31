import type {
  AdPlacementKey,
  AnnouncementColor,
  HomeSectionKey,
  SitePageContent,
  SitePageSlug,
  SiteSettings,
} from '../types/portal';

export const DEFAULT_HOME_SECTION_ORDER: HomeSectionKey[] = [
  'categories',
  'latestJobs',
  'latestTenders',
  'why',
  'resumeBanner',
  'postJobBanner',
  'blogHighlights',
  'closingCta',
];

export const HOME_SECTION_LABELS: Record<
  HomeSectionKey,
  { title: string; description: string }
> = {
  categories: {
    title: 'Browse by category',
    description: 'Top active job categories with live open vacancy counts',
  },
  why: {
    title: 'Why choose JobsGhar',
    description: 'Four key benefits of using JobsGhar with quick links to browse jobs, build a CV, and post jobs',
  },
  latestJobs: {
    title: 'Latest Jobs',
    description: 'Grid of the newest active job openings across Nepal',
  },
  latestTenders: {
    title: 'Latest Tenders & Sectors',
    description: 'Recent public/institutional tenders with AD/BS dates and sector links',
  },
  blogHighlights: {
    title: 'Career & Tender Guides',
    description: '3 latest published blog articles (shown when published posts exist)',
  },
  resumeBanner: {
    title: 'Free Resume Builder Banner',
    description: 'Promotional callout linking job seekers to /resume-builder',
  },
  postJobBanner: {
    title: 'Post a Job for Free Banner',
    description: 'Employer callout linking to the free /post-job submission form',
  },
  closingCta: {
    title: 'Closing Call-to-Action',
    description: 'Full-width closing banner above the footer with links to Jobs, Resume Builder, and Post a Job',
  },
};

export const ANNOUNCEMENT_COLOR_STYLES: Record<
  AnnouncementColor,
  { label: string; barClass: string; swatchClass: string }
> = {
  blue: {
    label: 'Mild Blue (Default)',
    barClass: 'bg-primary-dark text-white border-[#163B6B]',
    swatchClass: 'bg-primary-dark',
  },
  amber: {
    label: 'Warm Amber',
    barClass: 'bg-[#FEF3DC] text-[#7A4500] border-[#F5A623]/40',
    swatchClass: 'bg-[#F5A623]',
  },
  emerald: {
    label: 'Fresh Green',
    barClass: 'bg-emerald-700 text-white border-emerald-800',
    swatchClass: 'bg-emerald-600',
  },
  rose: {
    label: 'Urgent Coral',
    barClass: 'bg-rose-700 text-white border-rose-800',
    swatchClass: 'bg-rose-600',
  },
};

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  id: 'main',
  siteName: 'JobsGhar',
  tagline: "Nepal's simple job portal",
  logoText: 'JobsGhar',
  contactEmail: 'hello@jobsghar.com',
  contactPhone: '',
  contactAddress: 'New Baneshwor, Kathmandu, Nepal',
  facebookUrl: '',
  instagramUrl: '',
  tiktokUrl: '',
  linkedinUrl: '',
  whatsappUrl: '',
  footerText: 'नेपालभरि रोजगारी र टेन्डर अवसरहरूको सरल मञ्च',
  copyrightText: '© 2026 JobsGhar (jobsghar.com). Built for Nepal.',
  announcementEnabled: false,
  announcementText: '',
  announcementLink: '',
  announcementColor: 'blue',
  homeHeroHeadline: "Your Career's New Home in Nepal.",
  homeHeroSubheadline:
    'Find jobs, NGO vacancies, Lok Sewa notices and consultancy services across Nepal, all in one place.',
  homeHeroDescription:
    'Explore reviewed vacancies and consultancy service notices across Kathmandu, Pokhara, Lalitpur, Biratnagar, and all 77 districts of Nepal.',
  homeSearchHelperText:
    'Search by job title, company, or select any of Nepal’s 77 districts to filter active openings.',
  homePostJobHeadline: 'Post a job for free',
  homePostJobBody:
    'Hiring in Kathmandu, Pokhara, Biratnagar, or anywhere across Nepal? Reach qualified candidates directly without complicated forms or hidden fees.',
  homePostJobCtaText: 'Post a Job for Free',
  homeResumeEyebrow: 'FREE CAREER TOOL',
  homeResumeHeadline: 'Build a clean CV with our free Resume Builder',
  homeResumeBody:
    'Create a clear, employer-ready resume formatted specifically for Nepali banks, tech companies, NGOs, and hospitality teams—completely free.',
  homeResumeCtaText: 'Build my CV free',
  homeClosingCtaHeadline: 'Build Your Future, Right Here at Home.',
  homeClosingCtaSubtitle:
    'Search jobs, build your CV and post vacancies free, with no login needed.',
  homeSectionOrder: [...DEFAULT_HOME_SECTION_ORDER],
  homeShowCategories: true,
  homeShowWhy: true,
  homeShowLatestJobs: true,
  homeShowLatestTenders: true,
  homeShowBlogHighlights: true,
  homeShowResumeBanner: true,
  homeShowPostJobBanner: true,
  homeShowClosingCta: true,
  adsEnabled: false,
  adPreviewMode: false,
  adsensePublisherId: '',
  adSlotHomeBanner: '',
  adSlotJobsListFeed: '',
  adSlotJobDetailSidebar: '',
  adSlotJobDetailAfterDesc: '',
  adSlotTendersFeed: '',
  adSlotResumeSidebar: '',
  adSlotResumeReady: '',
  adSlotBlogMiddle: '',
  adSlotBlogEnd: '',
  adSlotBlogListFeed: '',
  analyticsEnabled: false,
  gaMeasurementId: '',
  googleSiteVerification: '',
  bingSiteVerification: '',
};

export interface AdPlacementMeta {
  key: AdPlacementKey;
  settingsField: keyof SiteSettings;
  label: string;
  description: string;
  group: 'listings' | 'job_detail' | 'resume' | 'blog';
  sizeHint: string;
  minHeightClass: string;
}

export const AD_PLACEMENT_META: AdPlacementMeta[] = [
  {
    key: 'home_banner',
    settingsField: 'adSlotHomeBanner',
    label: 'Home Banner',
    description: 'Shown below the category chips on the Home page.',
    group: 'listings',
    sizeHint: 'Responsive horizontal banner (min 100px tall)',
    minHeightClass: 'min-h-[100px]',
  },
  {
    key: 'jobs_feed',
    settingsField: 'adSlotJobsListFeed',
    label: 'Jobs List In-Feed',
    description: 'Appears after every 6th job card on /jobs and category/district job pages (max 3 per page).',
    group: 'listings',
    sizeHint: 'Responsive in-feed unit (min 100px tall)',
    minHeightClass: 'min-h-[100px]',
  },
  {
    key: 'tenders_feed',
    settingsField: 'adSlotTendersFeed',
    label: 'Tenders In-Feed',
    description: 'Appears after every 8th tender row on /tenders and sector pages (max 3 per page).',
    group: 'listings',
    sizeHint: 'Responsive in-feed unit (min 100px tall)',
    minHeightClass: 'min-h-[100px]',
  },
  {
    key: 'job_sidebar',
    settingsField: 'adSlotJobDetailSidebar',
    label: 'Job Detail Sidebar',
    description: 'Shown below the sticky summary cards on desktop job detail pages.',
    group: 'job_detail',
    sizeHint: 'Sidebar rectangle (min 250px tall)',
    minHeightClass: 'min-h-[250px]',
  },
  {
    key: 'job_after_desc',
    settingsField: 'adSlotJobDetailAfterDesc',
    label: 'Job Detail After Description',
    description: 'Shown after the Job Description block, kept well clear of Apply and Share buttons.',
    group: 'job_detail',
    sizeHint: 'Responsive content unit (min 100px tall)',
    minHeightClass: 'min-h-[100px]',
  },
  {
    key: 'resume_sidebar',
    settingsField: 'adSlotResumeSidebar',
    label: 'Resume Builder Sidebar',
    description: 'Shown on desktop beside the Resume Builder form (never inside CV preview or print).',
    group: 'resume',
    sizeHint: 'Responsive banner (min 100px tall)',
    minHeightClass: 'min-h-[100px]',
  },
  {
    key: 'resume_ready',
    settingsField: 'adSlotResumeReady',
    label: 'Resume Ready Panel',
    description: 'Shown below the "Ready to apply with your CV?" card away from download buttons.',
    group: 'resume',
    sizeHint: 'Responsive banner (min 100px tall)',
    minHeightClass: 'min-h-[100px]',
  },
  {
    key: 'blog_feed',
    settingsField: 'adSlotBlogListFeed',
    label: 'Blog List In-Feed',
    description: 'Appears after every 4th article card on /blog and category pages.',
    group: 'blog',
    sizeHint: 'Responsive in-feed unit (min 100px tall)',
    minHeightClass: 'min-h-[100px]',
  },
  {
    key: 'blog_middle',
    settingsField: 'adSlotBlogMiddle',
    label: 'Blog Article Middle',
    description: 'Shown after the 3rd paragraph on blog articles of 300+ words.',
    group: 'blog',
    sizeHint: 'Responsive in-article unit (min 100px tall)',
    minHeightClass: 'min-h-[100px]',
  },
  {
    key: 'blog_end',
    settingsField: 'adSlotBlogEnd',
    label: 'Blog Article End',
    description: 'Shown at the end of blog articles (300+ words) before Related Articles.',
    group: 'blog',
    sizeHint: 'Responsive horizontal unit (min 100px tall)',
    minHeightClass: 'min-h-[100px]',
  },
];

export const DEFAULT_SITE_PAGES: Record<SitePageSlug, SitePageContent> = {
  about: {
    id: 'about',
    slug: 'about',
    title: 'About JobsGhar',
    subtitle: "Nepal's simple job and tender portal",
    metaDescription:
      'Learn how JobsGhar connects job seekers, employers, and tender bidders across all 77 districts of Nepal with clarity and zero clutter.',
    body: `JobsGhar (jobsghar.com) is built to make finding jobs and public tenders in Nepal simple, fast, and transparent. Many job portals clutter listings with confusing ads, hidden deadlines, and broken links. We focus on clear, reviewed information so candidates and organizations across all 77 districts can connect effortlessly.

## Nepal-First

District-level filtering across all 77 districts plus dual AD and Bikram Sambat (BS) dates on tender notices.

## No Login Needed

Visitors can browse jobs, read full application steps, create free CVs, and view tender notices without creating an account.

## Clean & Honest

Expired jobs are clearly marked so you never waste time applying to closed positions, and every listing is reviewed before going live.`,
    updatedAt: '2026-12-01',
  },
  contact: {
    id: 'contact',
    slug: 'contact',
    title: 'Contact Us',
    subtitle:
      'Have a question about a job posting, tender notice, or employer listing? Send us a note and our Kathmandu team will respond promptly.',
    metaDescription:
      'Get in touch with the JobsGhar team in Kathmandu for job listing questions, tender updates, or employer support.',
    body: `Whether you are an employer verifying a free job submission, a job seeker reporting a suspicious vacancy, or an organization sharing a public procurement notice, we are happy to help.

## How we can help

- Employer job submission updates, edits, or removals
- Corrections or official notice links for public tenders
- Reporting suspicious listings or fake recruitment fee requests`,
    updatedAt: '2026-12-01',
  },
  privacy: {
    id: 'privacy',
    slug: 'privacy',
    title: 'Privacy Policy',
    subtitle: 'Effective Date: December 2026 · jobsghar.com',
    metaDescription:
      'Read the JobsGhar Privacy Policy explaining visitor privacy, Resume Builder local storage, cookie consent, Google Analytics, and Google AdSense.',
    body: `JobsGhar respects your privacy. Visitors can search and read all published job postings, tenders, and career guides on JobsGhar without registering, signing in, or creating an account.

## 1. Information We Collect & Local Browser Storage

When you voluntarily contact us via email, we receive only the information you send so our team can reply. Resume Builder data (your CV details, work history, education, and optional photo) stays strictly inside your browser's local storage and is never uploaded to our servers. We also store your cookie consent preference locally in your browser.

## 2. Analytics & Cookies (Google Analytics 4)

If enabled by JobsGhar and only after you click **Accept** in our cookie notice, we use Google Analytics 4 with IP anonymization to measure general page visits and anonymized feature usage (such as job apply clicks, share actions, and CV download formats). We never send names, phone numbers, email addresses, or Resume Builder content to analytics.

## 3. Advertising (Google AdSense)

When advertising is enabled on JobsGhar, Google AdSense may serve advertisements on eligible public pages (never inside your CV preview, print pages, or job submission forms).
- If you click **Accept** on the cookie notice, Google and its partners may use cookies to serve ads tailored to your interests.
- If you click **Decline** (or before you accept), JobsGhar requests **non-personalized ads** only and does not load Google Analytics.
- You can clear or change your cookie preference anytime by clearing browser site data for jobsghar.com, or manage Google ad preferences at Google Ad Settings.

## 4. Third-Party Applications & Tender Portals

Job listings and tender notices link to hiring organizations or official procurement portals (such as bolpatra.gov.np). When you apply via external links, your application is governed by the respective organization's privacy practices.

## 5. Employer Verification Contacts

When employers submit a job via our free public form, verification phone numbers and emails are stored privately for team review and are never shown publicly on job pages.

## 6. Contact

For privacy questions or data removal requests, email hello@jobsghar.com.`,
    updatedAt: '2026-12-01',
  },
  terms: {
    id: 'terms',
    slug: 'terms',
    title: 'Terms of Use',
    subtitle: 'Effective Date: December 2026 · jobsghar.com',
    metaDescription:
      'Review the JobsGhar Terms of Use governing job listings, tender notices, and employer responsibilities in Nepal.',
    body: `By accessing JobsGhar (jobsghar.com), you agree to use this portal strictly for lawful career search, recruitment, and procurement notice discovery in Nepal.

## 1. Accuracy of Listings

While we review published jobs and tenders carefully, applicants and bidders should always verify official deadlines, eligibility, and terms directly with the hiring organization or linked official notice before submitting applications or bids.

## 2. No Recruitment Fees

JobsGhar never charges job seekers to browse or apply for vacancies. Please report any suspicious listing requesting payment for job interviews to hello@jobsghar.com.

## 3. Employer Submissions

Employers submitting free job openings confirm that the role is genuine, lawful in Nepal, and free of misleading or discriminatory terms.`,
    updatedAt: '2026-12-01',
  },
};

export const SITE_PAGE_SLUGS: SitePageSlug[] = ['about', 'contact', 'privacy', 'terms'];

export const SITE_PAGE_LABELS: Record<SitePageSlug, string> = {
  about: 'About Page',
  contact: 'Contact Page',
  privacy: 'Privacy Policy',
  terms: 'Terms of Use',
};

export function normalizeHomeSectionOrder(order?: unknown): HomeSectionKey[] {
  const validSet = new Set<HomeSectionKey>(DEFAULT_HOME_SECTION_ORDER);
  const seen = new Set<HomeSectionKey>();
  const normalized: HomeSectionKey[] = [];

  if (Array.isArray(order)) {
    for (const item of order) {
      if (typeof item === 'string' && validSet.has(item as HomeSectionKey)) {
        const key = item as HomeSectionKey;
        if (!seen.has(key)) {
          seen.add(key);
          normalized.push(key);
        }
      }
    }
  }

  for (const key of DEFAULT_HOME_SECTION_ORDER) {
    if (!seen.has(key)) {
      seen.add(key);
      if (key === 'why') {
        const resumeIdx = normalized.indexOf('resumeBanner');
        const catIdx = normalized.indexOf('categories');
        if (resumeIdx !== -1 && (catIdx === -1 || resumeIdx > catIdx)) {
          normalized.splice(resumeIdx, 0, 'why');
        } else if (catIdx !== -1) {
          normalized.splice(catIdx + 1, 0, 'why');
        } else {
          normalized.push('why');
        }
      } else {
        normalized.push(key);
      }
    }
  }

  return normalized;
}

export function mergeSiteSettings(partial?: Partial<SiteSettings> | null): SiteSettings {
  if (!partial) {
    return {
      ...DEFAULT_SITE_SETTINGS,
      homeSectionOrder: [...DEFAULT_HOME_SECTION_ORDER],
    };
  }
  const color = partial.announcementColor;
  const safeColor: AnnouncementColor =
    color === 'blue' || color === 'amber' || color === 'emerald' || color === 'rose'
      ? color
      : DEFAULT_SITE_SETTINGS.announcementColor;

  return {
    ...DEFAULT_SITE_SETTINGS,
    ...partial,
    id: 'main',
    siteName: partial.siteName?.trim() || DEFAULT_SITE_SETTINGS.siteName,
    tagline: partial.tagline?.trim() ?? DEFAULT_SITE_SETTINGS.tagline,
    logoText: partial.logoText?.trim() || DEFAULT_SITE_SETTINGS.logoText,
    contactEmail: partial.contactEmail?.trim() || DEFAULT_SITE_SETTINGS.contactEmail,
    contactPhone: partial.contactPhone?.trim() || '',
    contactAddress: partial.contactAddress?.trim() || DEFAULT_SITE_SETTINGS.contactAddress,
    facebookUrl: partial.facebookUrl?.trim() || '',
    instagramUrl: partial.instagramUrl?.trim() || '',
    tiktokUrl: partial.tiktokUrl?.trim() || '',
    linkedinUrl: partial.linkedinUrl?.trim() || '',
    whatsappUrl: partial.whatsappUrl?.trim() || '',
    footerText: partial.footerText?.trim() ?? DEFAULT_SITE_SETTINGS.footerText,
    copyrightText: partial.copyrightText?.trim() || DEFAULT_SITE_SETTINGS.copyrightText,
    announcementEnabled: Boolean(partial.announcementEnabled),
    announcementText: partial.announcementText?.trim() || '',
    announcementLink: partial.announcementLink?.trim() || '',
    announcementColor: safeColor,
    homeHeroHeadline: partial.homeHeroHeadline?.trim() || DEFAULT_SITE_SETTINGS.homeHeroHeadline,
    homeHeroSubheadline:
      partial.homeHeroSubheadline?.trim() ?? DEFAULT_SITE_SETTINGS.homeHeroSubheadline,
    homeHeroDescription:
      partial.homeHeroDescription?.trim() ?? DEFAULT_SITE_SETTINGS.homeHeroDescription,
    homeSearchHelperText:
      partial.homeSearchHelperText?.trim() ?? DEFAULT_SITE_SETTINGS.homeSearchHelperText,
    homePostJobHeadline:
      partial.homePostJobHeadline?.trim() || DEFAULT_SITE_SETTINGS.homePostJobHeadline,
    homePostJobBody: partial.homePostJobBody?.trim() ?? DEFAULT_SITE_SETTINGS.homePostJobBody,
    homePostJobCtaText:
      partial.homePostJobCtaText?.trim() || DEFAULT_SITE_SETTINGS.homePostJobCtaText,
    homeResumeEyebrow:
      partial.homeResumeEyebrow?.trim() ?? DEFAULT_SITE_SETTINGS.homeResumeEyebrow,
    homeResumeHeadline:
      partial.homeResumeHeadline?.trim() || DEFAULT_SITE_SETTINGS.homeResumeHeadline,
    homeResumeBody: partial.homeResumeBody?.trim() ?? DEFAULT_SITE_SETTINGS.homeResumeBody,
    homeResumeCtaText:
      partial.homeResumeCtaText?.trim() || DEFAULT_SITE_SETTINGS.homeResumeCtaText,
    homeClosingCtaHeadline:
      partial.homeClosingCtaHeadline?.trim() || DEFAULT_SITE_SETTINGS.homeClosingCtaHeadline,
    homeClosingCtaSubtitle:
      partial.homeClosingCtaSubtitle?.trim() ?? DEFAULT_SITE_SETTINGS.homeClosingCtaSubtitle,
    homeSectionOrder: normalizeHomeSectionOrder(partial.homeSectionOrder),
    homeShowCategories:
      partial.homeShowCategories === undefined ? true : Boolean(partial.homeShowCategories),
    homeShowWhy: partial.homeShowWhy === undefined ? true : Boolean(partial.homeShowWhy),
    homeShowLatestJobs:
      partial.homeShowLatestJobs === undefined ? true : Boolean(partial.homeShowLatestJobs),
    homeShowLatestTenders:
      partial.homeShowLatestTenders === undefined ? true : Boolean(partial.homeShowLatestTenders),
    homeShowBlogHighlights:
      partial.homeShowBlogHighlights === undefined
        ? true
        : Boolean(partial.homeShowBlogHighlights),
    homeShowResumeBanner:
      partial.homeShowResumeBanner === undefined ? true : Boolean(partial.homeShowResumeBanner),
    homeShowPostJobBanner:
      partial.homeShowPostJobBanner === undefined ? true : Boolean(partial.homeShowPostJobBanner),
    homeShowClosingCta:
      partial.homeShowClosingCta === undefined ? true : Boolean(partial.homeShowClosingCta),
    adsEnabled: Boolean(partial.adsEnabled),
    adPreviewMode: Boolean(partial.adPreviewMode),
    adsensePublisherId: partial.adsensePublisherId?.trim() || '',
    adSlotHomeBanner: partial.adSlotHomeBanner?.trim() || '',
    adSlotJobsListFeed: partial.adSlotJobsListFeed?.trim() || '',
    adSlotJobDetailSidebar: partial.adSlotJobDetailSidebar?.trim() || '',
    adSlotJobDetailAfterDesc: partial.adSlotJobDetailAfterDesc?.trim() || '',
    adSlotTendersFeed: partial.adSlotTendersFeed?.trim() || '',
    adSlotResumeSidebar: partial.adSlotResumeSidebar?.trim() || '',
    adSlotResumeReady: partial.adSlotResumeReady?.trim() || '',
    adSlotBlogMiddle: partial.adSlotBlogMiddle?.trim() || '',
    adSlotBlogEnd: partial.adSlotBlogEnd?.trim() || '',
    adSlotBlogListFeed: partial.adSlotBlogListFeed?.trim() || '',
    analyticsEnabled: Boolean(partial.analyticsEnabled),
    gaMeasurementId: partial.gaMeasurementId?.trim() || '',
    googleSiteVerification: partial.googleSiteVerification?.trim() || '',
    bingSiteVerification: partial.bingSiteVerification?.trim() || '',
  };
}

export function mergeSitePage(
  slug: SitePageSlug,
  partial?: Partial<SitePageContent> | null
): SitePageContent {
  const def = DEFAULT_SITE_PAGES[slug];
  if (!partial) return { ...def };
  return {
    ...def,
    ...partial,
    id: slug,
    slug,
    title: partial.title?.trim() || def.title,
    subtitle: partial.subtitle !== undefined ? partial.subtitle.trim() : def.subtitle,
    metaDescription: partial.metaDescription?.trim() || def.metaDescription,
    body: partial.body?.trim() || def.body,
    updatedAt: partial.updatedAt?.trim() || def.updatedAt,
  };
}
