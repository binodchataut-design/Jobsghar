import type {
  AnnouncementColor,
  HomeSectionKey,
  SitePageContent,
  SitePageSlug,
  SiteSettings,
} from '../types/portal';

export const DEFAULT_HOME_SECTION_ORDER: HomeSectionKey[] = [
  'categories',
  'latestJobs',
  'locations',
  'latestTenders',
  'blogHighlights',
  'resumeBanner',
  'postJobBanner',
];

export const HOME_SECTION_LABELS: Record<
  HomeSectionKey,
  { title: string; description: string }
> = {
  categories: {
    title: 'Browse by category',
    description: 'Category quick links (IT, Banking & Finance, NGO/INGO, etc.)',
  },
  latestJobs: {
    title: 'Latest Jobs',
    description: 'Grid of the newest active job openings across Nepal',
  },
  locations: {
    title: 'Browse by location',
    description: 'Top 12 active hiring districts with open vacancy counts',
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
};

export const ANNOUNCEMENT_COLOR_STYLES: Record<
  AnnouncementColor,
  { label: string; barClass: string; swatchClass: string }
> = {
  blue: {
    label: 'Mild Blue (Default)',
    barClass: 'bg-[#1E4E8C] text-white border-[#163B6B]',
    swatchClass: 'bg-[#1E4E8C]',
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
  homeHeroHeadline: 'Find your next job in Nepal',
  homeHeroSubheadline: 'नेपालका उत्कृष्ट रोजगारी र टेन्डर सूचनाहरू एकै ठाउँमा',
  homeHeroDescription:
    'Explore verified vacancies and public tender notices across Kathmandu, Pokhara, Lalitpur, Biratnagar, and all 77 districts of Nepal.',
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
  homeResumeCtaText: 'Try Resume Builder',
  homeSectionOrder: [...DEFAULT_HOME_SECTION_ORDER],
  homeShowCategories: true,
  homeShowLatestJobs: true,
  homeShowLocations: true,
  homeShowLatestTenders: true,
  homeShowBlogHighlights: true,
  homeShowResumeBanner: true,
  homeShowPostJobBanner: true,
};

export const DEFAULT_SITE_PAGES: Record<SitePageSlug, SitePageContent> = {
  about: {
    id: 'about',
    slug: 'about',
    title: 'About JobsGhar',
    subtitle: 'नेपालको सरल र भरपर्दो रोजगारी तथा बोलपत्र पोर्टल',
    metaDescription:
      'Learn how JobsGhar connects job seekers, employers, and tender bidders across all 77 districts of Nepal with clarity and zero clutter.',
    body: `JobsGhar (jobsghar.com) is built to make finding jobs and public tenders in Nepal simple, fast, and transparent. Many job portals clutter listings with confusing ads, hidden deadlines, and broken links. We focus on clear, verified information so candidates and organizations across all 77 districts can connect effortlessly.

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
      'Read the JobsGhar Privacy Policy explaining how we handle visitor data, job applications, and security across jobsghar.com.',
    body: `JobsGhar respects your privacy. Visitors can search and read all published job postings and tender notices on JobsGhar without registering, signing in, or providing personal information.

## 1. Information We Collect

When you voluntarily contact us via the Contact page or email our support address, we collect only your name, email address, and message to reply to your inquiry. Resume Builder data stays strictly in your browser and never leaves your device.

## 2. Third-Party Applications & Tender Portals

Job listings and tender notices link to hiring organizations or official procurement portals (such as bolpatra.gov.np). When you apply via email or external links, your application is governed by the respective organization's privacy practices.

## 3. Employer Verification Contacts

When employers submit a job via our free public form, verification phone numbers and emails are stored privately for team review and are never shown publicly on job pages.

## 4. Contact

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
      normalized.push(key);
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
    homeSectionOrder: normalizeHomeSectionOrder(partial.homeSectionOrder),
    homeShowCategories:
      partial.homeShowCategories === undefined ? true : Boolean(partial.homeShowCategories),
    homeShowLatestJobs:
      partial.homeShowLatestJobs === undefined ? true : Boolean(partial.homeShowLatestJobs),
    homeShowLocations:
      partial.homeShowLocations === undefined ? true : Boolean(partial.homeShowLocations),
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
