import type { Job, Tender } from '../types/portal';
import { getJobRequirementsText } from '../types/portal';
import { isJobExpired, formatAdDate, adToBs } from './bsDate';
import { CV_FAQS } from './cvGuide';

export interface PageMeta {
  title: string;
  description: string;
  canonicalUrl: string;
  robots: string;
  ogType: 'website' | 'article';
  jsonLd?: Record<string, unknown> | null;
}

export function resolvePageMeta(params: {
  pathname: string;
  origin: string;
  jobs: Job[];
  tenders: Tender[];
  todayAd: string;
}): PageMeta {
  const { pathname, origin, jobs, tenders, todayAd } = params;
  const cleanPath = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');
  const base = origin.replace(/\/+$/, '');
  const canonicalUrl = `${base}${cleanPath === '/' ? '' : cleanPath}`;

  if (cleanPath === '/') {
    return {
      title: "JobsGhar – Nepal's Simple Job Portal & Tender Board",
      description:
        'Find your next job in Nepal across Kathmandu, Pokhara, Lalitpur, Biratnagar and all 77 districts. Browse verified jobs and public tenders with AD and BS dates.',
      canonicalUrl: `${base}/`,
      robots: 'index, follow',
      ogType: 'website',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'JobsGhar',
        url: `${base}/`,
        description: "Nepal's simple job portal for jobs and tenders across all 77 districts.",
        potentialAction: {
          '@type': 'SearchAction',
          target: `${base}/jobs?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
    };
  }

  if (cleanPath === '/jobs') {
    return {
      title: 'Browse Jobs in Nepal | JobsGhar',
      description:
        'Search verified full-time, part-time, contract, and remote jobs in Nepal by category, district, job type, and experience level on JobsGhar.',
      canonicalUrl,
      robots: 'index, follow',
      ogType: 'website',
    };
  }

  if (cleanPath.startsWith('/jobs/')) {
    const slug = cleanPath.slice('/jobs/'.length);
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
    const reqText = getJobRequirementsText(job);
    const schemaDescParts = [job.description.trim()];
    if (reqText) {
      schemaDescParts.push(`Requirements:\n${reqText}`);
    }
    if (job.aboutCompany && job.aboutCompany.trim()) {
      schemaDescParts.push(`About ${job.company}:\n${job.aboutCompany.trim()}`);
    }
    const schemaDescription = schemaDescParts.filter(Boolean).join('\n\n');

    const safeWebsite =
      job.companyWebsite && /^https:\/\//i.test(job.companyWebsite.trim())
        ? job.companyWebsite.trim()
        : undefined;

    return {
      title: `${job.title} at ${job.company} (${job.location}) | JobsGhar`,
      description: expired
        ? `This job posting for ${job.title} at ${job.company} in ${job.location}, Nepal has expired.`
        : `${job.title} at ${job.company} in ${job.location}, Nepal. ${job.jobType} · ${job.experienceLevel}. Apply before ${formatAdDate(job.deadline)}.`,
      canonicalUrl,
      robots: expired ? 'noindex, nofollow' : 'index, follow',
      ogType: 'article',
      jsonLd: expired
        ? null
        : {
            '@context': 'https://schema.org',
            '@type': 'JobPosting',
            title: job.title,
            description: schemaDescription,
            datePosted: job.publishedAt,
            validThrough: `${job.deadline}T23:59:59+05:45`,
            employmentType: job.jobType.toUpperCase().replace('-', '_'),
            hiringOrganization: {
              '@type': 'Organization',
              name: job.company,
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
                addressLocality: job.location,
                addressCountry: 'NP',
              },
            },
          },
    };
  }

  if (cleanPath === '/tenders') {
    return {
      title: 'Nepal Tenders & Procurement Notices (AD & BS) | JobsGhar',
      description:
        'Browse active public and institutional tenders across Nepal with published and closing dates in both AD and Bikram Sambat (BS) on JobsGhar.',
      canonicalUrl,
      robots: 'index, follow',
      ogType: 'website',
    };
  }

  if (cleanPath.startsWith('/tenders/')) {
    const slug = cleanPath.slice('/tenders/'.length);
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
    return {
      title: "About JobsGhar – Nepal's Simple Job Portal",
      description:
        'Learn how JobsGhar connects job seekers, employers, and tender bidders across all 77 districts of Nepal with clarity and zero clutter.',
      canonicalUrl,
      robots: 'index, follow',
      ogType: 'website',
    };
  }

  if (cleanPath === '/contact') {
    return {
      title: 'Contact Us | JobsGhar',
      description:
        'Get in touch with the JobsGhar team in Kathmandu for job listing questions, tender updates, or employer support.',
      canonicalUrl,
      robots: 'index, follow',
      ogType: 'website',
    };
  }

  if (cleanPath === '/privacy') {
    return {
      title: 'Privacy Policy | JobsGhar',
      description:
        'Read the JobsGhar Privacy Policy explaining how we handle visitor data, job applications, and security across jobsghar.com.',
      canonicalUrl,
      robots: 'index, follow',
      ogType: 'website',
    };
  }

  if (cleanPath === '/terms') {
    return {
      title: 'Terms of Use | JobsGhar',
      description:
        'Review the JobsGhar Terms of Use governing job listings, tender notices, and employer responsibilities in Nepal.',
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
