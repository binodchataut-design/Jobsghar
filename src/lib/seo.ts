import type {
  BlogPost,
  FacetCounts,
  Job,
  PaginationMeta,
  SitePageContent,
  SitePageSlug,
  SiteSettings,
  Tender,
} from '../types/portal.ts';
import { formatJobLocation, getJobRequirementsText } from '../types/portal.ts';
import { isJobExpired, isTenderClosed, formatAdDate, adToBs, toNepaliDigits } from './bsDate.ts';
import { CV_FAQS } from './cvGuide.ts';
import {
  jobCategoryToSlug,
  slugToBlogCategory,
  slugToDistrict,
  slugToJobCategory,
  slugToTenderSector,
} from './landingData.ts';
import {
  DEFAULT_SITE_PAGES,
  DEFAULT_SITE_SETTINGS,
  mergeSitePage,
  mergeSiteSettings,
} from './siteDefaults.ts';
import { KAAM_WORK_TYPE_LABELS, sanitizeKaamPublicText } from './kaamWorkTypes.ts';
import {
  getJobsFor,
  parseKaamBrowsePath,
  resolveKaamDistrict,
  resolveKaamJobPositions,
  resolveKaamJobWorkTypeKey,
} from './kaamBrowse.ts';
import { DISTRICT_NE } from './i18n.tsx';

export type JsonLdPayload = Record<string, unknown> | Array<Record<string, unknown>> | null;

export interface PageMeta {
  title: string;
  description: string;
  canonicalUrl: string;
  prevUrl?: string;
  nextUrl?: string;
  ogImage?: string;
  robots: string;
  ogType: 'website' | 'article';
  jsonLd?: JsonLdPayload;
  googleSiteVerification?: string;
  bingSiteVerification?: string;
}

function truncateAtWordBoundary(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  if (maxLen <= 1) return clean.slice(0, maxLen);
  const sliced = clean.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const cut = lastSpace >= Math.floor(maxLen * 0.45) ? sliced.slice(0, lastSpace) : sliced;
  return `${cut.replace(/[,.;:\-–—]+$/, '').trim()}…`;
}

function formatJobPageTitle(
  title: string,
  company: string,
  displayLocation: string,
  isNationwide: boolean
): string {
  const place = isNationwide ? 'Nepal' : displayLocation;
  const fixedTail = `, ${place} | JobsGhar`;
  const cleanTitle = title.replace(/\s+/g, ' ').trim();
  let cleanCompany = company.replace(/\s+/g, ' ').trim();

  const candidateFull = `${cleanTitle} – ${cleanCompany}${fixedTail}`;
  if (candidateFull.length <= 60) {
    return candidateFull;
  }

  // Ensure enough room for a readable title (>= 18 chars) before keeping full long company names
  const maxCompanyForMinTitle = Math.max(12, 60 - fixedTail.length - 3 - 18);
  if (cleanCompany.length > maxCompanyForMinTitle && 60 - (` – ${cleanCompany}${fixedTail}`).length < 18) {
    cleanCompany = truncateAtWordBoundary(cleanCompany, maxCompanyForMinTitle);
  }

  const suffix = ` – ${cleanCompany}${fixedTail}`;
  const availableTitleLen = 60 - suffix.length;
  if (availableTitleLen >= 8) {
    return `${truncateAtWordBoundary(cleanTitle, availableTitleLen)}${suffix}`;
  }

  return truncateAtWordBoundary(`${cleanTitle} | JobsGhar`, 60);
}

function formatJobMetaDescription(params: {
  title: string;
  company: string;
  district: string;
  jobType: string;
  experienceLevel?: string;
  salary?: string;
  deadlineSentence: string;
}): string {
  const cleanTitle = params.title.replace(/\s+/g, ' ').trim();
  const cleanCompany = params.company.replace(/\s+/g, ' ').trim();
  const expPart =
    params.experienceLevel && params.experienceLevel !== 'Not specified'
      ? `${params.jobType}, ${params.experienceLevel}.`
      : `${params.jobType}.`;
  const salaryPart = params.salary?.trim()
    ? `${params.salary.trim().replace(/\.+$/, '')}.`
    : '';

  const buildDesc = (
    compText: string,
    titleText: string,
    salText: string,
    ctaText: string
  ) =>
    [
      `${compText} is hiring ${titleText} in ${params.district}.`,
      expPart,
      salText,
      params.deadlineSentence,
      ctaText,
    ]
      .filter(Boolean)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();

  const ctaOptions = [
    'Apply free on JobsGhar.',
    'Apply free on JobsGhar — no login required.',
    'View full details and apply free on JobsGhar — no login needed.',
    'View full job details, deadline and apply free on JobsGhar without login.',
  ];

  let desc = buildDesc(cleanCompany, cleanTitle, salaryPart, ctaOptions[0]);
  if (desc.length < 140) {
    for (const cta of ctaOptions.slice(1)) {
      const candidate = buildDesc(cleanCompany, cleanTitle, salaryPart, cta);
      if (candidate.length <= 155) {
        desc = candidate;
        if (desc.length >= 140) break;
      }
    }
    return desc;
  }

  if (desc.length <= 155) {
    return desc;
  }

  // Try dropping salary first if it keeps the rest within <= 155
  if (salaryPart) {
    const withoutSalary = buildDesc(cleanCompany, cleanTitle, '', ctaOptions[0]);
    if (withoutSalary.length <= 155) {
      if (withoutSalary.length < 140) {
        const expanded = buildDesc(cleanCompany, cleanTitle, '', ctaOptions[1]);
        if (expanded.length <= 155) return expanded;
      }
      return withoutSalary;
    }
  }

  // Fit title and, if needed, cap very long company names so deadline & CTA stay intact
  let comp = cleanCompany;
  const overheadWithFullComp = buildDesc(comp, '', '', ctaOptions[0]).length;
  if (155 - overheadWithFullComp < 20 && comp.length > 28) {
    comp = truncateAtWordBoundary(comp, 28);
  }
  const overhead = buildDesc(comp, '', '', ctaOptions[0]).length;
  const maxTitleLen = 155 - overhead;
  if (maxTitleLen >= 12) {
    let fitted = buildDesc(
      comp,
      truncateAtWordBoundary(cleanTitle, maxTitleLen),
      '',
      ctaOptions[0]
    );
    if (fitted.length < 140) {
      for (const cta of [
        ctaOptions[1],
        'View details and apply free on JobsGhar.',
        'Apply free without login on JobsGhar.',
      ]) {
        const expanded = buildDesc(
          comp,
          truncateAtWordBoundary(cleanTitle, maxTitleLen),
          '',
          cta
        );
        if (expanded.length <= 155 && expanded.length > fitted.length) {
          fitted = expanded;
          if (fitted.length >= 140) break;
        }
      }
    }
    if (fitted.length <= 155) {
      return fitted;
    }
  }

  return truncateAtWordBoundary(desc, 155);
}

function escapeSchemaHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function textToSimpleSchemaHtml(raw: string): string {
  const lines = raw.replace(/\r\n?/g, '\n').split('\n');
  const out: string[] = [];
  let inUl = false;
  let inOl = false;

  const closeLists = () => {
    if (inUl) {
      out.push('</ul>');
      inUl = false;
    }
    if (inOl) {
      out.push('</ol>');
      inOl = false;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      closeLists();
      continue;
    }
    const ulMatch = /^[-•*]\s+(.+)$/.exec(line);
    if (ulMatch) {
      if (inOl) {
        out.push('</ol>');
        inOl = false;
      }
      if (!inUl) {
        out.push('<ul>');
        inUl = true;
      }
      out.push(`<li>${escapeSchemaHtml(ulMatch[1])}</li>`);
      continue;
    }
    const olMatch = /^\d+[.)]\s+(.+)$/.exec(line);
    if (olMatch) {
      if (inUl) {
        out.push('</ul>');
        inUl = false;
      }
      if (!inOl) {
        out.push('<ol>');
        inOl = true;
      }
      out.push(`<li>${escapeSchemaHtml(olMatch[1])}</li>`);
      continue;
    }
    closeLists();
    out.push(`<p>${escapeSchemaHtml(line)}</p>`);
  }
  closeLists();
  return out.join('');
}

const JOB_EMPLOYMENT_TYPE_MAP: Record<string, string> = {
  'Full-time': 'FULL_TIME',
  'Part-time': 'PART_TIME',
  Contract: 'CONTRACTOR',
  Internship: 'INTERN',
  Remote: 'FULL_TIME',
};

function parseBaseSalaryNpr(rawSalary?: string): Record<string, unknown> | undefined {
  const input = (rawSalary || '').trim();
  if (!input) return undefined;

  // Avoid parsing ambiguous or incentive-mixed salary descriptions
  if (/[+()]|negotiable|commensurate|company|rule|doe|depend|upto|up to/i.test(input)) {
    return undefined;
  }

  let unitText: 'MONTH' | 'YEAR' | 'WEEK' | 'DAY' | 'HOUR' | null = null;
  let core = input;
  const periodMatch = /(?:\/|\bper\b|\bp\.?[ma]\.?|\b)\s*(month|months|mo|monthly|year|years|yr|yrs|annum|annual|annually|week|weeks|wk|weekly|day|days|daily|hour|hours|hr|hrs)\b\.?$/i.exec(
    core
  );
  if (periodMatch) {
    const token = periodMatch[1].toLowerCase();
    if (/^(month|months|mo|monthly)$/.test(token)) unitText = 'MONTH';
    else if (/^(year|years|yr|yrs|annum|annual|annually)$/.test(token)) unitText = 'YEAR';
    else if (/^(week|weeks|wk|weekly)$/.test(token)) unitText = 'WEEK';
    else if (/^(day|days|daily)$/.test(token)) unitText = 'DAY';
    else if (/^(hour|hours|hr|hrs)$/.test(token)) unitText = 'HOUR';
    core = core.slice(0, periodMatch.index).trim();
  }

  // Strip currency prefix (NPR, Rs, Rs., रु) and validate only numbers & separators remain
  const cleaned = core
    .replace(/\b(?:npr|rs\.?)\b/gi, '')
    .replace(/रु\.?/g, '')
    .replace(/\b(?:to|and)\b/gi, '-')
    .trim();

  const rangeMatch = /^(\d[\d,]*(?:\.\d+)?)\s*(?:[-–—]\s*(\d[\d,]*(?:\.\d+)?))?$/.exec(cleaned);
  if (!rangeMatch) return undefined;

  const minVal = Number(rangeMatch[1].replace(/,/g, ''));
  const maxVal = rangeMatch[2] ? Number(rangeMatch[2].replace(/,/g, '')) : minVal;
  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal) || minVal <= 0 || maxVal <= 0) {
    return undefined;
  }
  const low = Math.min(minVal, maxVal);
  const high = Math.max(minVal, maxVal);
  const resolvedUnit = unitText || (low >= 5000 ? 'MONTH' : null);
  if (!resolvedUnit) return undefined;

  return {
    '@type': 'MonetaryAmount',
    currency: 'NPR',
    value: {
      '@type': 'QuantitativeValue',
      ...(low === high ? { value: low } : { minValue: low, maxValue: high }),
      unitText: resolvedUnit,
    },
  };
}

function parsePageNumber(search?: string): number {
  if (!search) return 1;
  const raw = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search).get('page');
  const num = Number(raw || '1');
  return Number.isFinite(num) && num >= 1 ? Math.floor(num) : 1;
}

function buildPaginationUrls(
  base: string,
  basePath: string,
  page: number,
  totalPages: number
): { canonicalUrl: string; prevUrl?: string; nextUrl?: string } {
  const safeTotal = Math.max(1, totalPages);
  const safePage = Math.min(Math.max(1, page), safeTotal);
  const canonicalUrl =
    safePage > 1 ? `${base}${basePath}?page=${safePage}` : `${base}${basePath}`;
  const prevUrl =
    safePage === 2
      ? `${base}${basePath}`
      : safePage > 2
        ? `${base}${basePath}?page=${safePage - 1}`
        : undefined;
  const nextUrl = safePage < safeTotal ? `${base}${basePath}?page=${safePage + 1}` : undefined;
  return { canonicalUrl, prevUrl, nextUrl };
}

function makeBreadcrumbJsonLd(
  base: string,
  items: Array<{ name: string; path: string }>
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: `${base}${item.path === '/' ? '/' : item.path}`,
    })),
  };
}

export function resolvePageMeta(params: {
  pathname: string;
  search?: string;
  origin: string;
  jobs: Job[];
  tenders: Tender[];
  posts?: BlogPost[];
  todayAd: string;
  facetCounts?: FacetCounts;
  pagination?: PaginationMeta;
  siteSettings?: SiteSettings;
  sitePages?: Partial<Record<SitePageSlug, SitePageContent>>;
}): PageMeta {
  const settings = mergeSiteSettings(params.siteSettings);
  const meta = resolvePageMetaInner(params, settings);
  return {
    ...meta,
    googleSiteVerification: settings.googleSiteVerification?.trim() || undefined,
    bingSiteVerification: settings.bingSiteVerification?.trim() || undefined,
  };
}

function resolvePageMetaInner(
  params: {
    pathname: string;
    search?: string;
    origin: string;
    jobs: Job[];
    tenders: Tender[];
    posts?: BlogPost[];
    todayAd: string;
    facetCounts?: FacetCounts;
    pagination?: PaginationMeta;
    siteSettings?: SiteSettings;
    sitePages?: Partial<Record<SitePageSlug, SitePageContent>>;
  },
  settings: SiteSettings
): PageMeta {
  const {
    pathname,
    search,
    origin,
    jobs,
    tenders,
    posts = [],
    todayAd,
    facetCounts,
    pagination,
    sitePages,
  } = params;

  const brand = settings.siteName || 'JobsGhar';
  const cleanPath = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');
  const base = origin.replace(/\/+$/, '');
  const canonicalUrl = `${base}${cleanPath === '/' ? '' : cleanPath}`;
  const page = parsePageNumber(search);

  if (cleanPath === '/') {
    const isDefaultBranding =
      brand === DEFAULT_SITE_SETTINGS.siteName &&
      settings.tagline === DEFAULT_SITE_SETTINGS.tagline;
    const homeTitle = isDefaultBranding
      ? 'Jobs in Nepal – Latest Vacancies, Tenders & Free CV Builder | JobsGhar'
      : settings.tagline
        ? `${brand} – ${settings.tagline}`
        : brand;
    const isDefaultHeroDesc =
      settings.homeHeroDescription === DEFAULT_SITE_SETTINGS.homeHeroDescription;
    const homeDescription = isDefaultHeroDesc
      ? 'Find reviewed jobs in Nepal, government & private tenders with BS and AD dates, and build your CV with our free resume builder on JobsGhar across all 77 districts.'
      : settings.homeHeroDescription ||
        settings.tagline ||
        'Browse reviewed jobs, tenders, and resume tools in Nepal.';

    return {
      title: homeTitle,
      description: homeDescription,
      canonicalUrl: `${base}/`,
      robots: 'index, follow',
      ogType: 'website',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: brand,
        url: `${base}/`,
        description: settings.tagline || "Nepal's simple job portal for jobs and tenders across all 77 districts.",
        potentialAction: {
          '@type': 'SearchAction',
          target: `${base}/jobs?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
    };
  }

  if (cleanPath === '/jobs') {
    const qs = new URLSearchParams(
      search ? (search.startsWith('?') ? search.slice(1) : search) : ''
    );
    const hasFilterParams = ['q', 'category', 'location', 'type', 'level'].some((k) =>
      qs.has(k)
    );
    if (hasFilterParams) {
      return {
        title: 'Search Jobs in Nepal | JobsGhar',
        description:
          'Search reviewed full-time, part-time, contract, and remote jobs in Nepal by category, district, job type, and experience level on JobsGhar.',
        canonicalUrl: `${base}/jobs`,
        robots: 'noindex, follow',
        ogType: 'website',
      };
    }

    const totalJobs =
      pagination?.totalItems ??
      facetCounts?.totalOpenJobs ??
      jobs.filter((j) => j.status === 'published' && j.category !== 'Skilled & Field').length;
    const totalPages = pagination?.totalPages ?? Math.max(1, Math.ceil(totalJobs / 20));
    const pager = buildPaginationUrls(base, '/jobs', page, totalPages);
    return {
      title: page > 1 ? `Browse Jobs in Nepal – Page ${page} | JobsGhar` : 'Browse Jobs in Nepal | JobsGhar',
      description:
        'Search reviewed full-time, part-time, contract, and remote jobs in Nepal by category, district, job type, and experience level on JobsGhar.',
      canonicalUrl: pager.canonicalUrl,
      prevUrl: pager.prevUrl,
      nextUrl: pager.nextUrl,
      robots: 'index, follow',
      ogType: 'website',
    };
  }

  if (cleanPath.startsWith('/jobs/category/')) {
    const slug = cleanPath.slice('/jobs/category/'.length);
    if (slug.includes('/')) {
      return {
        title: 'Page Not Found | JobsGhar',
        description: 'The requested job category page could not be found on JobsGhar.',
        canonicalUrl,
        robots: 'noindex, nofollow',
        ogType: 'website',
      };
    }
    const category = slugToJobCategory(slug);
    if (!category) {
      return {
        title: 'Category Not Found | JobsGhar',
        description: 'This job category page could not be found on JobsGhar.',
        canonicalUrl,
        robots: 'noindex, nofollow',
        ogType: 'website',
      };
    }

    const openCount =
      pagination?.totalItems ??
      facetCounts?.jobCategories[category] ??
      jobs.filter(
        (j) =>
          j.status === 'published' &&
          !isJobExpired(j.deadline, todayAd) &&
          j.category === category
      ).length;

    const totalPages = pagination?.totalPages ?? Math.max(1, Math.ceil(openCount / 20));
    const pager = buildPaginationUrls(base, cleanPath, page, totalPages);
    const countLabel =
      openCount > 0
        ? `${openCount} Open ${category} ${openCount === 1 ? 'Job' : 'Jobs'} in Nepal`
        : `${category} Jobs in Nepal`;

    return {
      title: page > 1 ? `${countLabel} – Page ${page} | JobsGhar` : `${countLabel} | JobsGhar`,
      description:
        openCount > 0
          ? `Browse ${openCount} open ${category} job ${openCount === 1 ? 'vacancy' : 'vacancies'} across Nepal with clear requirements and AD/BS deadlines on JobsGhar.`
          : `Currently 0 open ${category} jobs on JobsGhar. Explore related categories across Nepal or build a clean CV for upcoming openings.`,
      canonicalUrl: pager.canonicalUrl,
      prevUrl: pager.prevUrl,
      nextUrl: pager.nextUrl,
      robots: openCount === 0 ? 'noindex, nofollow' : 'index, follow',
      ogType: 'website',
      jsonLd: makeBreadcrumbJsonLd(base, [
        { name: 'Home', path: '/' },
        { name: 'Jobs', path: '/jobs' },
        { name: category, path: cleanPath },
      ]),
    };
  }

  if (cleanPath.startsWith('/jobs/location/')) {
    const slug = cleanPath.slice('/jobs/location/'.length);
    if (slug.includes('/')) {
      return {
        title: 'Page Not Found | JobsGhar',
        description: 'The requested district page could not be found on JobsGhar.',
        canonicalUrl,
        robots: 'noindex, nofollow',
        ogType: 'website',
      };
    }
    const district = slugToDistrict(slug);
    if (!district) {
      return {
        title: 'District Not Found | JobsGhar',
        description: 'This Nepal district job page could not be found on JobsGhar.',
        canonicalUrl,
        robots: 'noindex, nofollow',
        ogType: 'website',
      };
    }

    const openCount =
      pagination?.totalItems ??
      facetCounts?.jobDistricts[district] ??
      jobs.filter(
        (j) =>
          j.status === 'published' &&
          !isJobExpired(j.deadline, todayAd) &&
          j.location.toLowerCase() === district.toLowerCase()
      ).length;

    const totalPages = pagination?.totalPages ?? Math.max(1, Math.ceil(openCount / 20));
    const pager = buildPaginationUrls(base, cleanPath, page, totalPages);
    const countLabel =
      openCount > 0
        ? `${openCount} Open ${openCount === 1 ? 'Job' : 'Jobs'} in ${district}, Nepal`
        : `Jobs in ${district}, Nepal`;

    return {
      title: page > 1 ? `${countLabel} – Page ${page} | JobsGhar` : `${countLabel} | JobsGhar`,
      description:
        openCount > 0
          ? `Explore ${openCount} reviewed open ${openCount === 1 ? 'job' : 'jobs'} in ${district}, Nepal across banking, IT, NGOs, engineering, education, and healthcare.`
          : `Currently 0 open jobs in ${district}, Nepal. Browse nearby districts or prepare your CV for free on JobsGhar.`,
      canonicalUrl: pager.canonicalUrl,
      prevUrl: pager.prevUrl,
      nextUrl: pager.nextUrl,
      robots: openCount === 0 ? 'noindex, nofollow' : 'index, follow',
      ogType: 'website',
      jsonLd: makeBreadcrumbJsonLd(base, [
        { name: 'Home', path: '/' },
        { name: 'Jobs', path: '/jobs' },
        { name: district, path: cleanPath },
      ]),
    };
  }

  if (cleanPath.startsWith('/jobs/')) {
    const slug = decodeURIComponent(cleanPath.slice('/jobs/'.length));
    if (slug.includes('/')) {
      return {
        title: 'Page Not Found | JobsGhar',
        description: 'The requested page could not be found on JobsGhar.',
        canonicalUrl,
        robots: 'noindex, nofollow',
        ogType: 'website',
      };
    }

    const job = jobs.find((j) => j.slug === slug);
    if (!job) {
      return {
        title: 'Job Not Found | JobsGhar',
        description: 'This job listing could not be found on JobsGhar.',
        canonicalUrl,
        robots: 'noindex, nofollow',
        ogType: 'website',
      };
    }

    const isSkilledField = job.category === 'Skilled & Field';
    const expired = isJobExpired(job.deadline, todayAd);
    const trimmedTitle = job.title?.trim() || '';
    const trimmedCompany = job.company?.trim() || '';
    const trimmedDescription = isSkilledField
      ? sanitizeKaamPublicText(job.description)
      : job.description?.trim() || '';
    const displayLocation = formatJobLocation(job.location);
    const isNationwide = !job.location?.trim() || job.location.trim().toLowerCase() === 'nepal';
    const locationPhrase = isNationwide ? 'Nepal (Nationwide)' : `${displayLocation}, Nepal`;
    const districtShort = isNationwide ? 'Nepal' : displayLocation;

    const reqText = isSkilledField ? '' : getJobRequirementsText(job);
    const schemaDescParts = [trimmedDescription];
    if (reqText) {
      schemaDescParts.push(`Requirements:\n${reqText}`);
    }
    if (!isSkilledField && job.aboutCompany && job.aboutCompany.trim()) {
      schemaDescParts.push(`About ${trimmedCompany}:\n${job.aboutCompany.trim()}`);
    }
    const schemaDescriptionHtml = textToSimpleSchemaHtml(schemaDescParts.filter(Boolean).join('\n\n'));

    const safeWebsite =
      !isSkilledField &&
      job.companyWebsite &&
      /^https:\/\//i.test(job.companyWebsite.trim())
        ? job.companyWebsite.trim()
        : undefined;
    const directApplyHttps = Boolean(
      !isSkilledField && job.applyUrl && /^https:\/\//i.test(job.applyUrl.trim())
    );

    const deadlineSentence = job.deadlineAuto
      ? 'Open until filled.'
      : `Apply before ${formatAdDate(job.deadline)}.`;

    const canEmitJobPostingJsonLd =
      !expired &&
      trimmedTitle.length > 0 &&
      trimmedCompany.length > 0 &&
      trimmedDescription.length >= 20;

    const kaamBreadcrumbItems =
      job.category === 'Skilled & Field'
        ? (() => {
            const workKey = resolveKaamJobWorkTypeKey(job);
            const workNe = KAAM_WORK_TYPE_LABELS[workKey].ne;
            const dist = resolveKaamDistrict(job.location);
            const distNe = dist.isOther
              ? 'अन्य जिल्ला'
              : DISTRICT_NE[dist.districtName] || dist.districtName;
            return [
              { name: 'काम', path: '/kaam' },
              { name: workNe, path: `/kaam/${workKey}` },
              { name: distNe, path: `/kaam/${workKey}/${dist.districtSlug}` },
              { name: trimmedTitle || job.slug, path: `/jobs/${job.slug}` },
            ];
          })()
        : [
            { name: 'Home', path: '/' },
            { name: 'Jobs', path: '/jobs' },
            { name: job.category, path: `/jobs/category/${jobCategoryToSlug(job.category)}` },
            { name: trimmedTitle || job.slug, path: `/jobs/${job.slug}` },
          ];

    const breadcrumbJsonLd = makeBreadcrumbJsonLd(base, kaamBreadcrumbItems);

    const parsedSalary = parseBaseSalaryNpr(job.salary);
    const employmentType = JOB_EMPLOYMENT_TYPE_MAP[job.jobType] || 'FULL_TIME';
    const isRemote = job.jobType === 'Remote';

    const parsedOpenings = job.vacancyCount
      ? Number.parseInt(job.vacancyCount.replace(/[^\d]/g, ''), 10)
      : NaN;
    const totalJobOpenings =
      Number.isFinite(parsedOpenings) && parsedOpenings > 0 ? parsedOpenings : undefined;

    const expYearsTrim = job.experienceYears?.trim() || '';
    const expLevelTrim =
      job.experienceLevel && job.experienceLevel !== 'Not specified' ? job.experienceLevel : '';
    let experienceRequirements: string | Record<string, unknown> | undefined;
    if (expYearsTrim) {
      if (/no\s+experience/i.test(expYearsTrim)) {
        experienceRequirements = 'no requirements';
      } else {
        const monthsMatch = expYearsTrim.match(/(\d+)\s*months?/i);
        const yearsMatch = expYearsTrim.match(/(\d+)/);
        if (monthsMatch) {
          experienceRequirements = {
            '@type': 'OccupationalExperienceRequirements',
            monthsOfExperience: Number.parseInt(monthsMatch[1], 10),
          };
        } else if (yearsMatch) {
          experienceRequirements = {
            '@type': 'OccupationalExperienceRequirements',
            monthsOfExperience: Number.parseInt(yearsMatch[1], 10) * 12,
          };
        } else {
          experienceRequirements = expYearsTrim;
        }
      }
    } else if (expLevelTrim) {
      experienceRequirements = expLevelTrim;
    }

    const jobPostingJsonLd: Record<string, unknown> | null = canEmitJobPostingJsonLd
      ? {
          '@context': 'https://schema.org',
          '@type': 'JobPosting',
          title: trimmedTitle,
          description: schemaDescriptionHtml,
          url: canonicalUrl,
          identifier: {
            '@type': 'PropertyValue',
            name: trimmedCompany,
            value: job.slug,
          },
          datePosted: job.publishedAt,
          validThrough: `${job.deadline}T23:59:59+05:45`,
          employmentType,
          ...(directApplyHttps ? { directApply: true } : {}),
          ...(totalJobOpenings !== undefined ? { totalJobOpenings } : {}),
          ...(experienceRequirements !== undefined ? { experienceRequirements } : {}),
          hiringOrganization: {
            '@type': 'Organization',
            name: trimmedCompany,
            ...(!isSkilledField && safeWebsite ? { sameAs: safeWebsite } : {}),
            ...(!isSkilledField && job.logoUrl
              ? {
                  logo: job.logoUrl.startsWith('/') ? `${base}${job.logoUrl}` : job.logoUrl,
                }
              : {}),
          },
          jobLocation: {
            '@type': 'Place',
            address: {
              '@type': 'PostalAddress',
              ...(isNationwide ? {} : { addressLocality: displayLocation }),
              addressCountry: 'NP',
            },
          },
          ...(isRemote
            ? {
                jobLocationType: 'TELECOMMUTE',
                applicantLocationRequirements: {
                  '@type': 'Country',
                  name: 'Nepal',
                },
              }
            : {}),
          ...(parsedSalary ? { baseSalary: parsedSalary } : {}),
        }
      : null;

    const kaamDetailTitle = isSkilledField
      ? (() => {
          const workKey = resolveKaamJobWorkTypeKey(job);
          const workNe = KAAM_WORK_TYPE_LABELS[workKey].ne;
          const dist = resolveKaamDistrict(job.location);
          const distNe = dist.isOther
            ? 'नेपाल'
            : DISTRICT_NE[dist.districtName] || dist.districtName;
          return `${distNe}मा ${workNe} – ${trimmedCompany} | JobsGhar काम`;
        })()
      : formatJobPageTitle(trimmedTitle, trimmedCompany, displayLocation, isNationwide);

    return {
      title: kaamDetailTitle,
      description: expired
        ? `This job posting for ${trimmedTitle} at ${trimmedCompany} in ${locationPhrase} has expired.`
        : formatJobMetaDescription({
            title: trimmedTitle,
            company: trimmedCompany,
            district: districtShort,
            jobType: job.jobType,
            experienceLevel: job.experienceLevel,
            salary: job.salary,
            deadlineSentence,
          }),
      canonicalUrl,
      robots: expired ? 'noindex, nofollow' : 'index, follow',
      ogType: 'article',
      jsonLd: jobPostingJsonLd ? [jobPostingJsonLd, breadcrumbJsonLd] : breadcrumbJsonLd,
    };
  }

  if (cleanPath === '/kaam') {
    const qs = new URLSearchParams(
      search ? (search.startsWith('?') ? search.slice(1) : search) : ''
    );
    const hasFilterParams = ['role', 'location', 'urgent'].some((k) => qs.has(k));
    if (hasFilterParams) {
      return {
        title: 'काम खोज्नुहोस् · होटल, रेस्टुरेन्ट र पसल | JobsGhar काम',
        description:
          'तपाईंको नजिकैका होटल, रेस्टुरेन्ट, पसल र मार्टमा काम — कुक, वेटर, हाउसकिपिङ, भान्सा सहयोगी, क्यासियर, चिया बनाउने र पसल सहयोगी।',
        canonicalUrl: `${base}/kaam`,
        robots: 'noindex, follow',
        ogType: 'website',
      };
    }

    const totalFieldJobs =
      pagination?.totalItems ??
      jobs.filter(
        (j) =>
          j.status === 'published' &&
          !isJobExpired(j.deadline, todayAd) &&
          j.category === 'Skilled & Field'
      ).length;
    const totalPages = pagination?.totalPages ?? Math.max(1, Math.ceil(totalFieldJobs / 20));
    const pager = buildPaginationUrls(base, '/kaam', page, totalPages);
    return {
      title:
        page > 1
          ? `काम · होटल, रेस्टुरेन्ट र पसल – पृष्ठ ${toNepaliDigits(page)} | JobsGhar काम`
          : 'काम · होटल, रेस्टुरेन्ट र पसलमा काम | JobsGhar काम',
      description:
        'तपाईंको नजिकैका होटल, रेस्टुरेन्ट, पसल र मार्टमा काम — कुक, वेटर, हाउसकिपिङ, भान्सा सहयोगी, क्यासियर, चिया बनाउने र पसल सहयोगी। सिधै फोन, सिधै कुराकानी।',
      canonicalUrl: pager.canonicalUrl,
      prevUrl: pager.prevUrl,
      nextUrl: pager.nextUrl,
      robots: 'index, follow',
      ogType: 'website',
      jsonLd: makeBreadcrumbJsonLd(base, [
        { name: 'गृहपृष्ठ', path: '/' },
        { name: 'काम', path: '/kaam' },
      ]),
    };
  }

  if (cleanPath === '/kaam/workers') {
    return {
      title: 'कामदार बोर्ड | JobsGhar काम',
      description:
        'नेपालभरिका उपलब्ध कुक, वेटर, हाउसकिपिङ, पसल तथा मार्ट कामदारहरू — PAN प्रमाणित रोजगारदाताका लागि मात्र।',
      canonicalUrl: `${base}/kaam/workers`,
      robots: 'noindex, nofollow',
      ogType: 'website',
    };
  }

  if (cleanPath === '/kaam/profile') {
    return {
      title: 'कामदार प्रोफाइल | JobsGhar काम',
      description:
        'JobsGhar काममा निःशुल्क कामदार प्रोफाइल बनाउनुहोस् र आज उपलब्ध स्थिति व्यवस्थापन गर्नुहोस्।',
      canonicalUrl: `${base}/kaam/profile`,
      robots: 'noindex, nofollow',
      ogType: 'website',
    };
  }

  if (cleanPath === '/kaam/employer') {
    return {
      title: 'व्यवसाय PAN प्रमाणीकरण | JobsGhar काम',
      description:
        'Google बाट लगइन गरी ९ अंकको नेपाल व्यवसाय PAN प्रमाणित गर्नुहोस् र निःशुल्क काम पोस्ट गर्नुहोस्।',
      canonicalUrl: `${base}/kaam/employer`,
      robots: 'noindex, nofollow',
      ogType: 'website',
    };
  }

  if (cleanPath === '/kaam/employer/jobs') {
    return {
      title: 'मेरा काम व्यवस्थापन | JobsGhar काम',
      description:
        'आफ्ना होटल, रेस्टुरेन्ट र पसलका काम, फोन तथा WhatsApp स्विच र म्याद व्यवस्थापन गर्नुहोस्।',
      canonicalUrl: `${base}/kaam/employer/jobs`,
      robots: 'noindex, nofollow',
      ogType: 'website',
    };
  }

  if (cleanPath.startsWith('/kaam/')) {
    const kaamBrowse = parseKaamBrowsePath(cleanPath);
    if (kaamBrowse) {
      const workNe = KAAM_WORK_TYPE_LABELS[kaamBrowse.typeKey].ne;
      const makeJobItemList = (listName: string, listJobs: Job[]) => ({
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: listName,
        numberOfItems: listJobs.length,
        itemListElement: listJobs.slice(0, 20).map((item, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          url: `${base}/jobs/${item.slug}`,
          name: item.title,
        })),
      });

      if (kaamBrowse.kind === 'category') {
        const matching = getJobsFor(jobs, kaamBrowse.typeKey, undefined, todayAd);
        const openPositions = matching.reduce(
          (sum, item) => sum + resolveKaamJobPositions(item),
          0
        );
        const pageTitle = `${workNe} — नेपालभरका काम | JobsGhar काम`;
        const description =
          openPositions > 0
            ? `नेपालका विभिन्न जिल्लामा ${workNe}का ${toNepaliDigits(openPositions)} खुला पद। जिल्ला छान्नुहोस् र PAN प्रमाणित व्यवसायसँग सिधै फोन वा WhatsApp मा कुरा गर्नुहोस्।`
            : `नेपालभरिका होटल, रेस्टुरेन्ट र पसलमा ${workNe}का नयाँ कामहरू JobsGhar काममा हेर्नुहोस् र जिल्ला छान्नुहोस्।`;
        return {
          title: pageTitle,
          description,
          canonicalUrl: `${base}/kaam/${kaamBrowse.typeKey}`,
          robots: 'index, follow',
          ogType: 'website',
          jsonLd: [
            makeBreadcrumbJsonLd(base, [
              { name: 'काम', path: '/kaam' },
              { name: workNe, path: `/kaam/${kaamBrowse.typeKey}` },
            ]),
            makeJobItemList(`${workNe} — JobsGhar काम`, matching),
          ],
        };
      }

      const districtNe = kaamBrowse.isOther
        ? 'अन्य जिल्ला'
        : DISTRICT_NE[kaamBrowse.districtName] || kaamBrowse.districtName;
      const matching = getJobsFor(
        jobs,
        kaamBrowse.typeKey,
        kaamBrowse.districtSlug,
        todayAd
      );
      const openPositions = matching.reduce(
        (sum, item) => sum + resolveKaamJobPositions(item),
        0
      );
      const totalItems = pagination?.totalItems ?? matching.length;
      const totalPages = pagination?.totalPages ?? Math.max(1, Math.ceil(totalItems / 20));
      const basePath = `/kaam/${kaamBrowse.typeKey}/${kaamBrowse.districtSlug}`;
      const pager = buildPaginationUrls(base, basePath, page, totalPages);
      const baseHeadline = `${districtNe}मा ${workNe} चाहिएको छ`;
      const pageTitle =
        page > 1
          ? `${baseHeadline} – पृष्ठ ${toNepaliDigits(page)} | JobsGhar काम`
          : `${baseHeadline} | JobsGhar काम`;
      const description =
        openPositions > 0
          ? `${districtNe}मा ${workNe}का ${toNepaliDigits(openPositions)} खुला पद। PAN प्रमाणित व्यवसायमा सिधै फोन वा WhatsApp बाट सम्पर्क गर्नुहोस् — JobsGhar काम।`
          : `${districtNe}मा ${workNe}का नयाँ कामहरू JobsGhar काममा हेर्नुहोस् वा नजिकैका जिल्लाका खुला पदहरू खोज्नुहोस्।`;

      return {
        title: pageTitle,
        description,
        canonicalUrl: pager.canonicalUrl,
        prevUrl: pager.prevUrl,
        nextUrl: pager.nextUrl,
        robots: 'index, follow',
        ogType: 'website',
        jsonLd: [
          makeBreadcrumbJsonLd(base, [
            { name: 'काम', path: '/kaam' },
            { name: workNe, path: `/kaam/${kaamBrowse.typeKey}` },
            { name: districtNe, path: basePath },
          ]),
          makeJobItemList(baseHeadline, matching),
        ],
      };
    }
  }

  if (cleanPath === '/tenders') {
    const qs = new URLSearchParams(
      search ? (search.startsWith('?') ? search.slice(1) : search) : ''
    );
    const hasFilterParams = [
      'q',
      'sector',
      'location',
      'closing',
      'closingSoon',
      'closing_soon',
    ].some((k) => qs.has(k));
    if (hasFilterParams) {
      return {
        title: 'Search Nepal Business Opportunities, EOI, RFQ & Bids | JobsGhar',
        description:
          'Browse private company, NGO and consultancy opportunities (EOI, RFQ, bids, supply and procurement notices) across Nepal with AD and Bikram Sambat (BS) dates on JobsGhar.',
        canonicalUrl: `${base}/tenders`,
        robots: 'noindex, follow',
        ogType: 'website',
      };
    }

    const totalTenders =
      pagination?.totalItems ??
      facetCounts?.totalOpenTenders ??
      tenders.filter((t) => t.status === 'published').length;
    const totalPages = pagination?.totalPages ?? Math.max(1, Math.ceil(totalTenders / 20));
    const pager = buildPaginationUrls(base, '/tenders', page, totalPages);
    return {
      title:
        page > 1
          ? `Nepal Business Opportunities, EOI, RFQ & Bids – Page ${page} | JobsGhar`
          : 'Nepal Business Opportunities – EOI, RFQ, Consultancy & Bids | JobsGhar',
      description:
        'Browse private company, NGO and consultancy opportunities (EOI, RFQ, bids, supply and procurement notices) across Nepal with published and closing dates in AD and BS on JobsGhar.',
      canonicalUrl: pager.canonicalUrl,
      prevUrl: pager.prevUrl,
      nextUrl: pager.nextUrl,
      robots: 'index, follow',
      ogType: 'website',
    };
  }

  if (cleanPath.startsWith('/tenders/sector/')) {
    const slug = cleanPath.slice('/tenders/sector/'.length);
    if (slug.includes('/')) {
      return {
        title: 'Page Not Found | JobsGhar',
        description: 'The requested business sector page could not be found on JobsGhar.',
        canonicalUrl,
        robots: 'noindex, nofollow',
        ogType: 'website',
      };
    }
    const sector = slugToTenderSector(slug);
    if (!sector) {
      return {
        title: 'Business Sector Not Found | JobsGhar',
        description: 'This business sector page could not be found on JobsGhar.',
        canonicalUrl,
        robots: 'noindex, nofollow',
        ogType: 'website',
      };
    }

    const openCount =
      pagination?.totalItems ??
      facetCounts?.tenderSectors[sector] ??
      tenders.filter(
        (t) =>
          t.status === 'published' &&
          !isTenderClosed(t.closingDate, todayAd) &&
          t.sector === sector
      ).length;

    const totalPages = pagination?.totalPages ?? Math.max(1, Math.ceil(openCount / 20));
    const pager = buildPaginationUrls(base, cleanPath, page, totalPages);
    const countLabel =
      openCount > 0
        ? `${openCount} Open ${sector} Business ${openCount === 1 ? 'Opportunity' : 'Opportunities'} in Nepal`
        : `${sector} Business Opportunities in Nepal`;

    return {
      title: page > 1 ? `${countLabel} – Page ${page} | JobsGhar` : `${countLabel} | JobsGhar`,
      description:
        openCount > 0
          ? `View ${openCount} open ${sector} EOI, RFQ, consultancy and bid ${openCount === 1 ? 'notice' : 'notices'} in Nepal with published and closing dates in AD and Bikram Sambat (BS).`
          : `Currently 0 open ${sector} business notices on JobsGhar. Explore active opportunities in other sectors across Nepal.`,
      canonicalUrl: pager.canonicalUrl,
      prevUrl: pager.prevUrl,
      nextUrl: pager.nextUrl,
      robots: openCount === 0 ? 'noindex, nofollow' : 'index, follow',
      ogType: 'website',
      jsonLd: makeBreadcrumbJsonLd(base, [
        { name: 'Home', path: '/' },
        { name: 'Business', path: '/tenders' },
        { name: sector, path: cleanPath },
      ]),
    };
  }

  if (cleanPath.startsWith('/tenders/')) {
    const slug = decodeURIComponent(cleanPath.slice('/tenders/'.length));
    if (slug.includes('/')) {
      return {
        title: 'Page Not Found | JobsGhar',
        description: 'The requested page could not be found on JobsGhar.',
        canonicalUrl,
        robots: 'noindex, nofollow',
        ogType: 'website',
      };
    }

    const tender = tenders.find((t) => t.slug === slug);
    if (!tender) {
      return {
        title: 'Tender Notice Not Found | JobsGhar',
        description: 'This tender notice could not be found on JobsGhar.',
        canonicalUrl,
        robots: 'noindex, nofollow',
        ogType: 'website',
      };
    }
    const bsClosing = adToBs(tender.closingDate)?.formattedEn ?? '';
    return {
      title: `${tender.title} – ${tender.organization} | JobsGhar`,
      description: `${tender.sector} tender in ${tender.location}, Nepal by ${tender.organization}. Closing date: ${formatAdDate(tender.closingDate)}${bsClosing ? ` (${bsClosing})` : ''}.`,
      canonicalUrl,
      robots: 'index, follow',
      ogType: 'article',
    };
  }

  if (cleanPath === '/blog') {
    const publishedCount =
      pagination?.totalItems ??
      facetCounts?.totalPublishedPosts ??
      posts.filter((p) => p.status === 'published').length;
    const totalPages = pagination?.totalPages ?? Math.max(1, Math.ceil(publishedCount / 9));
    const pager = buildPaginationUrls(base, '/blog', page, totalPages);
    return {
      title:
        page > 1
          ? `Career & Tender Guides for Nepal – Page ${page} | JobsGhar Blog`
          : 'Career & Tender Guides for Nepal | JobsGhar Blog',
      description:
        'Practical guides on writing CVs and cover letters in Nepal, interview preparation, e-GP tender basics, and job search safety tips.',
      canonicalUrl: pager.canonicalUrl,
      prevUrl: pager.prevUrl,
      nextUrl: pager.nextUrl,
      robots: 'index, follow',
      ogType: 'website',
      jsonLd: makeBreadcrumbJsonLd(base, [
        { name: 'Home', path: '/' },
        { name: 'Blog', path: '/blog' },
      ]),
    };
  }

  if (cleanPath.startsWith('/blog/category/')) {
    const slug = cleanPath.slice('/blog/category/'.length);
    if (slug.includes('/')) {
      return {
        title: 'Page Not Found | JobsGhar',
        description: 'The requested blog category page could not be found on JobsGhar.',
        canonicalUrl,
        robots: 'noindex, nofollow',
        ogType: 'website',
      };
    }
    const category = slugToBlogCategory(slug);
    if (!category) {
      return {
        title: 'Blog Category Not Found | JobsGhar',
        description: 'This blog category could not be found on JobsGhar.',
        canonicalUrl,
        robots: 'noindex, nofollow',
        ogType: 'website',
      };
    }
    const publishedCount =
      pagination?.totalItems ??
      facetCounts?.blogCategories[category] ??
      posts.filter((p) => p.status === 'published' && p.category === category).length;
    const totalPages = pagination?.totalPages ?? Math.max(1, Math.ceil(publishedCount / 9));
    const pager = buildPaginationUrls(base, cleanPath, page, totalPages);

    return {
      title:
        page > 1
          ? `${category} Guides for Nepal – Page ${page} | JobsGhar Blog`
          : `${category} Guides for Nepal | JobsGhar Blog`,
      description: `Read practical ${category.toLowerCase()} guides written for job seekers and professionals in Nepal on JobsGhar.`,
      canonicalUrl: pager.canonicalUrl,
      prevUrl: pager.prevUrl,
      nextUrl: pager.nextUrl,
      robots: publishedCount === 0 ? 'noindex, nofollow' : 'index, follow',
      ogType: 'website',
      jsonLd: makeBreadcrumbJsonLd(base, [
        { name: 'Home', path: '/' },
        { name: 'Blog', path: '/blog' },
        { name: category, path: cleanPath },
      ]),
    };
  }

  if (cleanPath.startsWith('/blog/')) {
    const slug = decodeURIComponent(cleanPath.slice('/blog/'.length));
    if (slug.includes('/')) {
      return {
        title: 'Page Not Found | JobsGhar',
        description: 'The requested page could not be found on JobsGhar.',
        canonicalUrl,
        robots: 'noindex, nofollow',
        ogType: 'website',
      };
    }
    const post = posts.find((p) => p.slug === slug && p.status === 'published');
    if (!post) {
      return {
        title: 'Article Not Found | JobsGhar',
        description: 'This blog article could not be found or is not published yet on JobsGhar.',
        canonicalUrl,
        robots: 'noindex, nofollow',
        ogType: 'website',
      };
    }

    const absCover = post.coverImageUrl
      ? post.coverImageUrl.startsWith('/')
        ? `${base}${post.coverImageUrl}`
        : post.coverImageUrl
      : undefined;

    return {
      title: `${post.title} | JobsGhar`,
      description: post.excerpt,
      canonicalUrl,
      ogImage: absCover,
      robots: 'index, follow',
      ogType: 'article',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: post.title,
        description: post.excerpt,
        datePublished: post.publishedAt,
        dateModified: post.updatedAt || post.publishedAt,
        articleSection: post.category,
        ...(absCover ? { image: [absCover] } : {}),
        author: {
          '@type': 'Organization',
          name: post.authorName || 'JobsGhar Team',
          url: `${base}/`,
        },
        publisher: {
          '@type': 'Organization',
          name: 'JobsGhar',
          url: `${base}/`,
        },
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': canonicalUrl,
        },
      },
    };
  }

  if (cleanPath === '/resume-builder') {
    return {
      title: 'Free Resume & CV Builder for Nepal (PDF & Word) | JobsGhar',
      description:
        'Choose from 18 free CV templates Nepal job seekers use: modern resume template Nepal layouts, Nepali bio-data format, and Lok Sewa CV format Nepal styles with PDF, Word, and print.',
      canonicalUrl,
      robots: 'index, follow',
      ogType: 'website',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: CV_FAQS.map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: faq.answer,
          },
        })),
      },
    };
  }

  if (cleanPath === '/resume-builder/editor') {
    return {
      title: 'Resume editor | JobsGhar',
      description: 'Edit and export your CV locally in your browser on JobsGhar.',
      canonicalUrl,
      robots: 'noindex, follow',
      ogType: 'website',
      jsonLd: null,
    };
  }

  if (cleanPath === '/resume-builder/print') {
    return {
      title: 'Print CV | JobsGhar',
      description: 'Print-ready A4 CV sheet generated locally in your browser on JobsGhar.',
      canonicalUrl,
      robots: 'noindex, nofollow',
      ogType: 'website',
      jsonLd: null,
    };
  }

  if (cleanPath === '/post-job') {
    return {
      title: 'Post a Job for Free in Nepal | JobsGhar',
      description:
        'Post your job opening in Nepal for free on JobsGhar. Reach qualified candidates across all 77 districts after quick team review.',
      canonicalUrl,
      robots: 'index, follow',
      ogType: 'website',
    };
  }

  if (cleanPath === '/kaam/post' || cleanPath === '/post-job/field') {
    return {
      title: 'निःशुल्क काम पोस्ट गर्नुहोस् · होटल, रेस्टुरेन्ट र पसल | JobsGhar काम',
      description:
        '२ मिनेटमै निःशुल्क होटल, रेस्टुरेन्ट, पसल र मार्टको काम पोस्ट गर्नुहोस् — कुक, वेटर, हाउसकिपिङ, भान्सा सहयोगी, क्यासियर र चिया बनाउने।',
      canonicalUrl: `${base}/kaam/post`,
      robots: 'index, follow',
      ogType: 'website',
    };
  }

  if (cleanPath === '/about') {
    const aboutPage = mergeSitePage('about', sitePages?.about);
    const isDefaultAbout =
      aboutPage.title === DEFAULT_SITE_PAGES.about.title &&
      brand === DEFAULT_SITE_SETTINGS.siteName;
    return {
      title: isDefaultAbout
        ? "About JobsGhar – Nepal's Simple Job Portal"
        : `${aboutPage.title} | ${brand}`,
      description: aboutPage.metaDescription,
      canonicalUrl,
      robots: 'index, follow',
      ogType: 'website',
    };
  }

  if (cleanPath === '/contact') {
    const contactPage = mergeSitePage('contact', sitePages?.contact);
    return {
      title: `${contactPage.title} | ${brand}`,
      description: contactPage.metaDescription,
      canonicalUrl,
      robots: 'index, follow',
      ogType: 'website',
    };
  }

  if (cleanPath === '/privacy') {
    const privacyPage = mergeSitePage('privacy', sitePages?.privacy);
    return {
      title: `${privacyPage.title} | ${brand}`,
      description: privacyPage.metaDescription,
      canonicalUrl,
      robots: 'index, follow',
      ogType: 'website',
    };
  }

  if (cleanPath === '/terms') {
    const termsPage = mergeSitePage('terms', sitePages?.terms);
    return {
      title: `${termsPage.title} | ${brand}`,
      description: termsPage.metaDescription,
      canonicalUrl,
      robots: 'index, follow',
      ogType: 'website',
    };
  }

  if (cleanPath === '/admin/review-queue') {
    return {
      title: 'Newsroom Review Queue | JobsGhar Admin',
      description: 'JobsGhar automated staging draft review queue.',
      canonicalUrl,
      robots: 'noindex, nofollow',
      ogType: 'website',
    };
  }

  if (cleanPath === '/admin') {
    return {
      title: 'Portal Administration | JobsGhar',
      description: 'JobsGhar content management console.',
      canonicalUrl,
      robots: 'noindex, nofollow',
      ogType: 'website',
    };
  }

  return {
    title: 'Page Not Found | JobsGhar',
    description: 'The page you requested could not be found on JobsGhar.',
    canonicalUrl,
    robots: 'noindex, nofollow',
    ogType: 'website',
  };
}
