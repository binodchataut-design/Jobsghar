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
import { isJobExpired, isTenderClosed, formatAdDate, adToBs } from './bsDate.ts';
import { CV_FAQS } from './cvGuide.ts';
import {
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

export interface PageMeta {
  title: string;
  description: string;
  canonicalUrl: string;
  prevUrl?: string;
  nextUrl?: string;
  ogImage?: string;
  robots: string;
  ogType: 'website' | 'article';
  jsonLd?: Record<string, unknown> | null;
  googleSiteVerification?: string;
  bingSiteVerification?: string;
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
      ? 'Find verified jobs in Nepal, government & private tenders with BS and AD dates, and build your CV with our free resume builder on JobsGhar across all 77 districts.'
      : settings.homeHeroDescription ||
        settings.tagline ||
        'Browse verified jobs, tenders, and resume tools in Nepal.';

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
          'Search verified full-time, part-time, contract, and remote jobs in Nepal by category, district, job type, and experience level on JobsGhar.',
        canonicalUrl: `${base}/jobs`,
        robots: 'noindex, follow',
        ogType: 'website',
      };
    }

    const totalJobs =
      pagination?.totalItems ??
      facetCounts?.totalOpenJobs ??
      jobs.filter((j) => j.status === 'published').length;
    const totalPages = pagination?.totalPages ?? Math.max(1, Math.ceil(totalJobs / 20));
    const pager = buildPaginationUrls(base, '/jobs', page, totalPages);
    return {
      title: page > 1 ? `Browse Jobs in Nepal – Page ${page} | JobsGhar` : 'Browse Jobs in Nepal | JobsGhar',
      description:
        'Search verified full-time, part-time, contract, and remote jobs in Nepal by category, district, job type, and experience level on JobsGhar.',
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
          ? `Explore ${openCount} verified open ${openCount === 1 ? 'job' : 'jobs'} in ${district}, Nepal across banking, IT, NGOs, engineering, education, and healthcare.`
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

    const expired = isJobExpired(job.deadline, todayAd);
    const trimmedTitle = job.title?.trim() || '';
    const trimmedCompany = job.company?.trim() || '';
    const trimmedDescription = job.description?.trim() || '';
    const displayLocation = formatJobLocation(job.location);
    const isNationwide = !job.location?.trim() || job.location.trim().toLowerCase() === 'nepal';
    const locationPhrase = isNationwide ? 'Nepal (Nationwide)' : `${displayLocation}, Nepal`;

    const reqText = getJobRequirementsText(job);
    const schemaDescParts = [trimmedDescription];
    if (reqText) {
      schemaDescParts.push(`Requirements:\n${reqText}`);
    }
    if (job.aboutCompany && job.aboutCompany.trim()) {
      schemaDescParts.push(`About ${trimmedCompany}:\n${job.aboutCompany.trim()}`);
    }
    const schemaDescription = schemaDescParts.filter(Boolean).join('\n\n');

    const safeWebsite =
      job.companyWebsite && /^https:\/\//i.test(job.companyWebsite.trim())
        ? job.companyWebsite.trim()
        : undefined;

    const expMetaPart =
      job.experienceLevel && job.experienceLevel !== 'Not specified'
        ? ` · ${job.experienceLevel}`
        : '';
    const deadlineMetaPart = job.deadlineAuto
      ? 'Open until filled.'
      : `Apply before ${formatAdDate(job.deadline)}.`;

    const canEmitJobPostingJsonLd =
      !expired &&
      trimmedTitle.length > 0 &&
      trimmedCompany.length > 0 &&
      trimmedDescription.length >= 20;

    return {
      title: `${trimmedTitle} at ${trimmedCompany} (${displayLocation}) | JobsGhar`,
      description: expired
        ? `This job posting for ${trimmedTitle} at ${trimmedCompany} in ${locationPhrase} has expired.`
        : `${trimmedTitle} at ${trimmedCompany} in ${locationPhrase}. ${job.jobType}${expMetaPart}. ${deadlineMetaPart}`,
      canonicalUrl,
      robots: expired ? 'noindex, nofollow' : 'index, follow',
      ogType: 'article',
      jsonLd: canEmitJobPostingJsonLd
        ? {
            '@context': 'https://schema.org',
            '@type': 'JobPosting',
            title: trimmedTitle,
            description: schemaDescription,
            datePosted: job.publishedAt,
            validThrough: `${job.deadline}T23:59:59+05:45`,
            employmentType: job.jobType.toUpperCase().replace('-', '_'),
            hiringOrganization: {
              '@type': 'Organization',
              name: trimmedCompany,
              ...(safeWebsite ? { sameAs: safeWebsite } : {}),
              ...(job.logoUrl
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
          }
        : null,
    };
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
        title: 'Search Nepal Tenders & Procurement Notices | JobsGhar',
        description:
          'Browse active public and institutional tenders across Nepal with published and closing dates in both AD and Bikram Sambat (BS) on JobsGhar.',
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
          ? `Nepal Tenders & Procurement Notices – Page ${page} | JobsGhar`
          : 'Nepal Tenders & Procurement Notices (AD & BS) | JobsGhar',
      description:
        'Browse active public and institutional tenders across Nepal with published and closing dates in both AD and Bikram Sambat (BS) on JobsGhar.',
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
        description: 'The requested tender sector page could not be found on JobsGhar.',
        canonicalUrl,
        robots: 'noindex, nofollow',
        ogType: 'website',
      };
    }
    const sector = slugToTenderSector(slug);
    if (!sector) {
      return {
        title: 'Tender Sector Not Found | JobsGhar',
        description: 'This procurement sector page could not be found on JobsGhar.',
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
        ? `${openCount} Open ${sector} ${openCount === 1 ? 'Tender' : 'Tenders'} in Nepal`
        : `${sector} Tenders in Nepal`;

    return {
      title: page > 1 ? `${countLabel} – Page ${page} | JobsGhar` : `${countLabel} | JobsGhar`,
      description:
        openCount > 0
          ? `View ${openCount} open ${sector} tender ${openCount === 1 ? 'notice' : 'notices'} in Nepal with published and closing dates in AD and Bikram Sambat (BS).`
          : `Currently 0 open ${sector} tenders on JobsGhar. Explore active tenders in other sectors across Nepal.`,
      canonicalUrl: pager.canonicalUrl,
      prevUrl: pager.prevUrl,
      nextUrl: pager.nextUrl,
      robots: openCount === 0 ? 'noindex, nofollow' : 'index, follow',
      ogType: 'website',
      jsonLd: makeBreadcrumbJsonLd(base, [
        { name: 'Home', path: '/' },
        { name: 'Tenders', path: '/tenders' },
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
        'Build a free CV for jobs in Nepal in English or Nepali. Includes Classic, Modern Blue, Compact, and Nepal Government (Loksewa style) templates with PDF, Word, and print.',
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
