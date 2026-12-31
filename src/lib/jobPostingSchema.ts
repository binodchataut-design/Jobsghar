import type { JobPosting, QuantitativeValue, WithContext } from 'schema-dts';
import type { Job } from '../types/portal';
import { getJobRequirementsText } from '../types/portal';
import { getTodayNepalAd, isJobExpired } from './bsDate';
import { sanitizeKaamPublicText } from './skilledField';

const EMPLOYMENT_TYPE_MAP: Record<string, string> = {
  'Full Time': 'FULL_TIME',
  'Full-time': 'FULL_TIME',
  'Part Time': 'PART_TIME',
  'Part-time': 'PART_TIME',
  Contract: 'CONTRACTOR',
  Internship: 'INTERN',
  Temporary: 'TEMPORARY',
  Volunteer: 'VOLUNTEER',
  Remote: 'FULL_TIME',
};

const MULTI_POSITION_TITLE_RE =
  /\b(?:various|multiple)\s+positions?\b|\bmultiple\s+vacanc(?:y|ies)\b|विभिन्न\s+पद/i;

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

function parseNumericSalaryNpr(salary?: string): {
  currency: 'NPR';
  value: QuantitativeValue;
} | null {
  const raw = (salary || '').trim();
  if (!raw || /negotiable|as\s+per\s+(?:company|rule)|undisclosed/i.test(raw)) {
    return null;
  }
  const rangeMatch =
    /(?:NPR|NRs\.?|Rs\.?)?\s*([\d,]{4,9})\s*(?:-|–|to)\s*(?:NPR|NRs\.?|Rs\.?)?\s*([\d,]{4,9})/i.exec(
      raw
    );
  if (rangeMatch) {
    const minValue = Number.parseInt(rangeMatch[1].replace(/,/g, ''), 10);
    const maxValue = Number.parseInt(rangeMatch[2].replace(/,/g, ''), 10);
    if (Number.isFinite(minValue) && Number.isFinite(maxValue) && minValue > 0 && maxValue >= minValue) {
      return {
        currency: 'NPR',
        value: {
          '@type': 'QuantitativeValue',
          minValue,
          maxValue,
          unitText: /per\s+day|daily/i.test(raw) ? 'DAY' : /per\s+year|annum/i.test(raw) ? 'YEAR' : 'MONTH',
        },
      };
    }
  }
  const singleMatch = /(?:NPR|NRs\.?|Rs\.?)\s*([\d,]{4,9})/i.exec(raw);
  if (singleMatch) {
    const val = Number.parseInt(singleMatch[1].replace(/,/g, ''), 10);
    if (Number.isFinite(val) && val > 0) {
      return {
        currency: 'NPR',
        value: {
          '@type': 'QuantitativeValue',
          value: val,
          unitText: /per\s+day|daily/i.test(raw) ? 'DAY' : /per\s+year|annum/i.test(raw) ? 'YEAR' : 'MONTH',
        },
      };
    }
  }
  return null;
}

function parseClosingTimeHms(closingTime?: string): string {
  const raw = (closingTime || '').trim();
  const m = /^(\d{1,2})[:.](\d{2})\s*(AM|PM)?/i.exec(raw);
  if (!m) return '23:59:59';
  let hour = Number.parseInt(m[1], 10);
  const minute = Number.parseInt(m[2], 10);
  const meridiem = (m[3] || '').toUpperCase();
  if (meridiem === 'PM' && hour < 12) hour += 12;
  if (meridiem === 'AM' && hour === 12) hour = 0;
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return '23:59:59';
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00`;
}

export function isMultiPositionJob(job: Job & { positions?: unknown[] }): boolean {
  if (Array.isArray(job.positions) && job.positions.length > 1) {
    return true;
  }
  const jdDocCount = (job.documentLinks || []).filter(
    (d) => d.doc_type === 'job_description'
  ).length;
  if (jdDocCount >= 2) {
    return true;
  }
  if (MULTI_POSITION_TITLE_RE.test(job.title || '')) {
    return true;
  }
  return false;
}

/**
 * Return true only when `job` is an open, single-role posting with all required
 * Google JobPosting fields. Expired jobs are omitted (matching `noindex` in seo.ts)
 * so stale listings are never presented as active openings.
 */
export function shouldEmitJobPostingSchema(
  job: Job & { positions?: unknown[] },
  todayAd: string = getTodayNepalAd()
): boolean {
  if (!job) return false;
  if (isJobExpired(job.deadline, todayAd)) return false;
  if (isMultiPositionJob(job)) return false;
  // A call for firms is not a job vacancy, so it must not be marked up as one
  if (job.category === 'Consultancy Services' && job.applicantType !== 'Individual') return false;

  const title = (job.title || '').trim();
  const company = (job.company || '').trim();
  const datePosted = (job.publishedAt || '').trim();
  const isSkilledField = job.category === 'Skilled & Field';
  const desc = isSkilledField
    ? sanitizeKaamPublicText(job.description)
    : (job.description || '').trim();

  if (!title || !company || !datePosted || desc.length < 20) {
    return false;
  }
  return true;
}

export function buildJobPostingJsonLd(
  job: Job & { positions?: unknown[] },
  canonicalUrl: string,
  options?: { todayAd?: string; baseUrl?: string }
): WithContext<JobPosting> | null {
  const todayAd = options?.todayAd || getTodayNepalAd();
  if (!shouldEmitJobPostingSchema(job, todayAd)) {
    return null;
  }

  const baseUrl = (options?.baseUrl || 'https://jobsghar.com').replace(/\/+$/, '');
  const isSkilledField = job.category === 'Skilled & Field';
  const trimmedTitle = job.title.trim();
  const trimmedCompany = job.company.trim();
  const trimmedDescription = isSkilledField
    ? sanitizeKaamPublicText(job.description)
    : job.description.trim();

  const reqText = isSkilledField ? '' : getJobRequirementsText(job);
  const descParts = [trimmedDescription];
  if (reqText) {
    descParts.push(`Requirements:\n${reqText}`);
  }
  if (!isSkilledField && job.aboutCompany?.trim()) {
    descParts.push(`About ${trimmedCompany}:\n${job.aboutCompany.trim()}`);
  }
  const descriptionHtml = textToSimpleSchemaHtml(descParts.filter(Boolean).join('\n\n'));

  const safeWebsite =
    !isSkilledField && job.companyWebsite && /^https?:\/\//i.test(job.companyWebsite.trim())
      ? job.companyWebsite.trim()
      : undefined;

  const logoUrl =
    !isSkilledField && job.logoUrl
      ? job.logoUrl.startsWith('/')
        ? `${baseUrl}${job.logoUrl}`
        : /^https?:\/\//i.test(job.logoUrl)
          ? job.logoUrl
          : undefined
      : undefined;

  const rawLoc = (job.location || '').trim();
  const isRemote = job.jobType === 'Remote';
  const hasSpecificLocality =
    Boolean(rawLoc) && !/^(?:nepal|nationwide|remote)$/i.test(rawLoc);

  const employmentType = EMPLOYMENT_TYPE_MAP[job.jobType];
  const parsedSalary = parseNumericSalaryNpr(job.salary);
  const parsedOpenings = job.vacancyCount
    ? Number.parseInt(job.vacancyCount.replace(/[^\d]/g, ''), 10)
    : NaN;
  const totalJobOpenings =
    Number.isFinite(parsedOpenings) && parsedOpenings > 0 ? parsedOpenings : undefined;

  const hasValidDeadline = /^\d{4}-\d{2}-\d{2}$/.test((job.deadline || '').trim());
  const validThrough = hasValidDeadline
    ? `${job.deadline.trim()}T${parseClosingTimeHms(job.closingTime)}+05:45`
    : undefined;

  // Off-site apply URLs, Google Forms, or email instructions are NOT direct on-site apply.
  const hasExternalApply = Boolean(
    (job.applyUrl && /^https?:\/\//i.test(job.applyUrl.trim())) ||
      (job.howToApply && /@|mailto:|https?:\/\//i.test(job.howToApply))
  );
  const directApply = hasExternalApply ? false : undefined;

  const identifierValue = (job.referenceNumber || '').trim() || job.slug;

  const schema: WithContext<JobPosting> = {
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    title: trimmedTitle,
    description: descriptionHtml,
    url: canonicalUrl,
    identifier: {
      '@type': 'PropertyValue',
      name: trimmedCompany,
      value: identifierValue,
    },
    datePosted: job.publishedAt.trim(),
    ...(validThrough ? { validThrough } : {}),
    ...(employmentType ? { employmentType } : {}),
    ...(directApply !== undefined ? { directApply } : {}),
    ...(totalJobOpenings !== undefined ? { totalJobOpenings } : {}),
    hiringOrganization: {
      '@type': 'Organization',
      name: trimmedCompany,
      ...(safeWebsite ? { sameAs: safeWebsite } : {}),
      ...(logoUrl ? { logo: logoUrl } : {}),
    },
    ...(!isRemote || hasSpecificLocality
      ? {
          jobLocation: {
            '@type': 'Place',
            address: {
              '@type': 'PostalAddress',
              ...(hasSpecificLocality ? { addressLocality: rawLoc } : {}),
              addressCountry: 'NP',
            },
          },
        }
      : {}),
    ...(isRemote
      ? {
          jobLocationType: 'TELECOMMUTE',
          applicantLocationRequirements: {
            '@type': 'Country',
            name: 'Nepal',
          },
        }
      : {}),
    ...(parsedSalary
      ? {
          baseSalary: {
            '@type': 'MonetaryAmount',
            currency: parsedSalary.currency,
            value: parsedSalary.value,
          },
        }
      : {}),
  };

  return schema;
}

/**
 * Safely serialize JSON-LD for embedding inside `<script type="application/ld+json">`,
 * escaping `<` as `\u003C` to prevent `</script>` breakout XSS.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003C');
}
