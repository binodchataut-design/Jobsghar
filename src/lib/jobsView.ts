import type { Job, JobCategory } from '../types/portal';
import { JOB_CATEGORIES } from '../types/portal';
import { daysBetweenAd, isJobExpired } from './bsDate';
import { normalizeNepalDigitsForChat, sanitizeContactPhone } from './phone';
import { compareSkilledFieldJobs } from './skilledField';

export const QUICK_CATEGORY_TABS: JobCategory[] = [
  'Skilled & Field',
  'Government',
  'NGO/INGO',
  'Banking & Finance',
  'IT',
  'Engineering',
  'Health',
  'Education',
];

export interface HomeJobsGrouped {
  featured: Job[];
  latest: Job[];
  skilledField: Job[];
}

export function groupHomeJobs(jobs: Job[], todayAd: string): HomeJobsGrouped {
  const openNewest = jobs
    .filter((j) => !isJobExpired(j.deadline, todayAd))
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

  const featured = openNewest.filter((j) => j.featured).slice(0, 3);
  const nonFeatured = openNewest.filter((j) => !j.featured);

  const capped = nonFeatured.slice(0, 9);
  const latestCount =
    capped.length >= 3 ? capped.length - (capped.length % 3) : capped.length;
  const latest = capped.slice(0, latestCount);

  const skilledField = openNewest
    .filter((j) => j.category === 'Skilled & Field')
    .sort(compareSkilledFieldJobs)
    .slice(0, 3);

  return { featured, latest, skilledField };
}

export function splitFeaturedForPageOne(
  jobs: Job[],
  todayAd: string,
  isPageOne: boolean
): { featured: Job[]; regular: Job[] } {
  if (!isPageOne) {
    return { featured: [], regular: jobs };
  }
  const featured: Job[] = [];
  const regular: Job[] = [];
  for (const job of jobs) {
    if (job.featured && !isJobExpired(job.deadline, todayAd) && featured.length < 5) {
      featured.push(job);
    } else {
      regular.push(job);
    }
  }
  return { featured, regular };
}

export interface HomeCategoryEntry {
  cat: JobCategory;
  count: number;
}

export function getHomeVisibleCategories(
  categoryCountsMap: Partial<Record<JobCategory, number>>,
  maxTotal = 6
): HomeCategoryEntry[] {
  const skilledCount = categoryCountsMap['Skilled & Field'] ?? 0;

  const others = JOB_CATEGORIES.map((cat, idx) => ({
    cat,
    idx,
    count: categoryCountsMap[cat] ?? 0,
  }))
    .filter((c) => c.cat !== 'Skilled & Field' && c.count > 0)
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.idx - b.idx;
    })
    .slice(0, Math.max(0, maxTotal - 1))
    .map(({ cat, count }) => ({ cat, count }));

  return [{ cat: 'Skilled & Field', count: skilledCount }, ...others];
}

export function isNepalMobilePhone(raw?: string): boolean {
  const safe = sanitizeContactPhone(raw);
  if (!safe) return false;
  const digits = normalizeNepalDigitsForChat(safe);
  return /^9779[678]\d{8}$/.test(digits);
}

export function formatPostedAgoLabel(
  publishedAt: string,
  todayAd: string,
  labels: {
    postedToday: string;
    postedOneDayAgo: string;
    postedDaysAgoSuffix: string;
  },
  formatNum: (n: number) => string
): string {
  const days = Math.max(0, daysBetweenAd(publishedAt, todayAd));
  if (days === 0) return labels.postedToday;
  if (days === 1) return labels.postedOneDayAgo;
  return `${formatNum(days)}${labels.postedDaysAgoSuffix}`;
}
