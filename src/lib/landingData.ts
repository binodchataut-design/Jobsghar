import type {
  BlogCategory,
  BlogPost,
  FacetCounts,
  Job,
  JobCategory,
  Tender,
  TenderSector,
} from '../types/portal.ts';
import {
  BLOG_CATEGORIES,
  JOB_CATEGORIES,
  NEPAL_DISTRICTS,
  TENDER_SECTORS,
} from '../types/portal.ts';
import { isJobExpired, isTenderClosed } from './bsDate.ts';

export function toUrlSlug(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, ' ')
    .replace(/\//g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const JOB_CATEGORY_SLUG_MAP: Record<string, JobCategory> = Object.fromEntries(
  JOB_CATEGORIES.map((cat) => [toUrlSlug(cat), cat])
) as Record<string, JobCategory>;

const DISTRICT_SLUG_MAP: Record<string, string> = Object.fromEntries(
  NEPAL_DISTRICTS.map((dist) => [toUrlSlug(dist), dist])
);

const TENDER_SECTOR_SLUG_MAP: Record<string, TenderSector> = Object.fromEntries(
  TENDER_SECTORS.map((sec) => [toUrlSlug(sec), sec])
) as Record<string, TenderSector>;

const BLOG_CATEGORY_SLUG_MAP: Record<string, BlogCategory> = Object.fromEntries(
  BLOG_CATEGORIES.map((cat) => [toUrlSlug(cat), cat])
) as Record<string, BlogCategory>;

export function jobCategoryToSlug(cat: JobCategory): string {
  return toUrlSlug(cat);
}

export function slugToJobCategory(slug: string): JobCategory | null {
  return JOB_CATEGORY_SLUG_MAP[slug.toLowerCase()] ?? null;
}

export function districtToSlug(district: string): string {
  return toUrlSlug(district);
}

export function slugToDistrict(slug: string): string | null {
  return DISTRICT_SLUG_MAP[slug.toLowerCase()] ?? null;
}

export function tenderSectorToSlug(sector: TenderSector): string {
  return toUrlSlug(sector);
}

export function slugToTenderSector(slug: string): TenderSector | null {
  return TENDER_SECTOR_SLUG_MAP[slug.toLowerCase()] ?? null;
}

export function blogCategoryToSlug(cat: BlogCategory): string {
  return toUrlSlug(cat);
}

export function slugToBlogCategory(slug: string): BlogCategory | null {
  return BLOG_CATEGORY_SLUG_MAP[slug.toLowerCase()] ?? null;
}

export function computeFacetCounts(
  jobs: Job[],
  tenders: Tender[],
  posts: BlogPost[],
  todayAd: string
): FacetCounts {
  const jobCategories: Record<string, number> = {};
  const jobDistricts: Record<string, number> = {};
  const tenderSectors: Record<string, number> = {};
  const blogCategories: Record<string, number> = {};

  let totalOpenJobs = 0;
  let totalOpenKaamJobs = 0;
  for (const job of jobs) {
    if (job.status !== 'published' || isJobExpired(job.deadline, todayAd)) continue;
    if (job.category === 'Skilled & Field') {
      totalOpenKaamJobs++;
      continue;
    }
    totalOpenJobs++;
    jobCategories[job.category] = (jobCategories[job.category] || 0) + 1;
    if (job.location && job.location !== 'Nepal') {
      jobDistricts[job.location] = (jobDistricts[job.location] || 0) + 1;
    }
  }

  let totalOpenTenders = 0;
  for (const tender of tenders) {
    if (tender.status !== 'published' || isTenderClosed(tender.closingDate, todayAd)) continue;
    totalOpenTenders++;
    tenderSectors[tender.sector] = (tenderSectors[tender.sector] || 0) + 1;
  }

  let totalPublishedPosts = 0;
  for (const post of posts) {
    if (post.status !== 'published') continue;
    totalPublishedPosts++;
    blogCategories[post.category] = (blogCategories[post.category] || 0) + 1;
  }

  return {
    jobCategories,
    jobDistricts,
    tenderSectors,
    blogCategories,
    totalOpenJobs,
    totalOpenKaamJobs,
    totalOpenTenders,
    totalPublishedPosts,
  };
}

const FALLBACK_KEY_DISTRICTS = [
  'Kathmandu',
  'Lalitpur',
  'Bhaktapur',
  'Kaski',
  'Morang',
  'Sunsari',
  'Jhapa',
  'Chitwan',
  'Rupandehi',
  'Banke',
  'Kailali',
  'Makwanpur',
];

export function getTopLocationDistricts(
  jobDistrictCounts: Record<string, number>,
  limit = 12,
  includeFallback = true
): Array<{ district: string; count: number }> {
  const withCounts = NEPAL_DISTRICTS.map((district) => ({
    district,
    count: jobDistrictCounts[district] || 0,
  })).filter((d) => d.count > 0);

  withCounts.sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return a.district.localeCompare(b.district);
  });

  if (!includeFallback || withCounts.length >= limit) {
    return withCounts.slice(0, limit);
  }

  const seen = new Set(withCounts.map((d) => d.district));
  for (const fallback of FALLBACK_KEY_DISTRICTS) {
    if (!seen.has(fallback)) {
      withCounts.push({ district: fallback, count: 0 });
      seen.add(fallback);
    }
    if (withCounts.length >= limit) break;
  }
  return withCounts;
}
