import type { Job } from '../types/portal';
import { fromNepaliDigits, getTodayNepalAd, isJobExpired } from './bsDate';
import {
  KAAM_WORK_TYPES,
  KAAM_WORK_TYPE_KEYS,
  KAAM_WORK_TYPE_LABELS,
  KAAM_WORK_TYPE_PATTERNS,
  STANDARD_KAAM_WORK_TYPE_KEYS,
  isKaamWorkTypeKey,
  normalizeKaamWorkTypeKey,
  type KaamWorkTypeKey,
} from './kaamWorkTypes';
import { districtToSlug, slugToDistrict } from './landingData';
import { compareSkilledFieldJobs, isSkilledFieldJob } from './skilledField';

export const OTHER_DISTRICT_SLUG = 'other';

export type KaamBrowseJob = Job & {
  numberOfPositions?: number | string;
  workType?: string;
};

export interface KaamBrowseCounts {
  jobCount: number;
  openPositions: number;
}

export interface KaamCategoryStat extends KaamBrowseCounts {
  key: KaamWorkTypeKey;
  en: string;
  ne: string;
}

export interface KaamDistrictStat extends KaamBrowseCounts {
  districtSlug: string;
  districtName: string;
  isOther: boolean;
}

export interface KaamBrowseSummary {
  byCategory: Record<KaamWorkTypeKey, KaamBrowseCounts>;
  byCategoryAndDistrict: Record<KaamWorkTypeKey, Record<string, KaamDistrictStat>>;
  byDistrictTotal: Record<string, KaamDistrictStat>;
  totalJobs: number;
  totalOpenPositions: number;
}

function parsePositivePositions(raw: unknown): number | null {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return null;
    const floored = Math.floor(raw);
    return floored >= 1 ? Math.min(floored, 999) : null;
  }
  if (typeof raw === 'string') {
    const cleaned = fromNepaliDigits(raw).trim();
    const match = cleaned.match(/\d+/);
    if (!match) return null;
    const parsed = Number.parseInt(match[0], 10);
    if (!Number.isFinite(parsed) || parsed < 1) return null;
    return Math.min(parsed, 999);
  }
  return null;
}

/**
 * Resolves the open position count for a Kaam job:
 * 1. Explicit `numberOfPositions` if present
 * 2. `vacancyCount` if present
 * 3. `- Workers needed: N` line written by the Kaam post form in `description`
 * 4. Defaults to 1 per job.
 */
export function resolveKaamJobPositions(
  job: Pick<KaamBrowseJob, 'numberOfPositions' | 'vacancyCount' | 'description'>
): number {
  const fromExplicit = parsePositivePositions(job.numberOfPositions);
  if (fromExplicit !== null) return fromExplicit;

  const fromVacancyCount = parsePositivePositions(job.vacancyCount);
  if (fromVacancyCount !== null) return fromVacancyCount;

  const desc = job.description || '';
  const descMatch = desc.match(/^\s*(?:[-•*]\s*)?Workers\s+needed\s*:\s*([0-9०-९]+)/im);
  if (descMatch) {
    const fromDesc = parsePositivePositions(descMatch[1]);
    if (fromDesc !== null) return fromDesc;
  }

  return 1;
}

function matchStandardWorkType(text: string): KaamWorkTypeKey | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();

  for (const key of STANDARD_KAAM_WORK_TYPE_KEYS) {
    const entry = KAAM_WORK_TYPE_LABELS[key];
    if (entry.en.toLowerCase() === lower || entry.ne.toLowerCase() === lower) {
      return key;
    }
  }

  for (const key of STANDARD_KAAM_WORK_TYPE_KEYS) {
    if (KAAM_WORK_TYPE_PATTERNS[key].test(trimmed)) {
      return key;
    }
  }

  return null;
}

/**
 * Maps a Kaam job to one of the 12 canonical work type keys from `kaamWorkTypes.ts`.
 * Checks explicit `workType`, structured title/role line first, and falls back to
 * description only for unstructured titles so custom "other" posts are not misclassified.
 */
export function resolveKaamJobWorkTypeKey(
  job: Pick<KaamBrowseJob, 'workType' | 'title' | 'requirementsText' | 'description'>
): KaamWorkTypeKey {
  if (isKaamWorkTypeKey(job.workType)) {
    return job.workType;
  }

  const title = (job.title || '').trim();
  const neededMatch = title.match(/^(.+?)\s+needed\s*[-–—]\s*/i);
  const rawRole = neededMatch ? neededMatch[1].trim() : title;

  const fromTitle = matchStandardWorkType(rawRole);
  if (fromTitle) return fromTitle;

  const reqs = job.requirementsText || '';
  const roleLineMatch = reqs.match(/^\s*(?:[-•*]\s*)?Role\s*:\s*(.+)$/im);
  if (roleLineMatch) {
    const fromRoleLine = matchStandardWorkType(roleLineMatch[1]);
    if (fromRoleLine) return fromRoleLine;
  }

  // Only scan description if the title did not already name a specific role.
  if (!neededMatch && !roleLineMatch && job.description) {
    const fromDesc = matchStandardWorkType(job.description);
    if (fromDesc) return fromDesc;
  }

  return 'other';
}

/**
 * Maps a job location string to a canonical Nepal district slug using `landingData.ts`.
 * Empty, nationwide, or unrecognized locations fall under `"other"`.
 */
export function resolveKaamDistrict(location?: string): {
  districtSlug: string;
  districtName: string;
  isOther: boolean;
} {
  const trimmed = (location || '').trim();
  if (!trimmed) {
    return { districtSlug: OTHER_DISTRICT_SLUG, districtName: 'Other', isOther: true };
  }

  const lower = trimmed.toLowerCase();
  if (lower === 'nepal' || lower === 'nationwide' || lower === OTHER_DISTRICT_SLUG) {
    return { districtSlug: OTHER_DISTRICT_SLUG, districtName: 'Other', isOther: true };
  }

  const slug = districtToSlug(trimmed);
  const canonical = slug ? slugToDistrict(slug) : null;
  if (!canonical) {
    return { districtSlug: OTHER_DISTRICT_SLUG, districtName: 'Other', isOther: true };
  }

  return {
    districtSlug: districtToSlug(canonical),
    districtName: canonical,
    isOther: false,
  };
}

/**
 * Resolves a route or query district slug to a canonical Kaam district slug
 * (`<nepal-district-slug>` or `"other"`), or `null` if the slug is unrecognized.
 */
export function resolveKaamDistrictSlugParam(rawSlug?: string): string | null {
  if (typeof rawSlug !== 'string') return null;
  const trimmed = rawSlug.trim();
  if (!trimmed || trimmed.toLowerCase() === OTHER_DISTRICT_SLUG) {
    return OTHER_DISTRICT_SLUG;
  }
  const normalized = districtToSlug(trimmed);
  const canonical = normalized ? slugToDistrict(normalized) : null;
  return canonical ? districtToSlug(canonical) : null;
}

export function getOpenKaamJobs(
  jobs: readonly KaamBrowseJob[],
  todayAd: string = getTodayNepalAd()
): KaamBrowseJob[] {
  return jobs.filter(
    (job) =>
      job.status === 'published' &&
      isSkilledFieldJob(job) &&
      !isJobExpired(job.deadline, todayAd)
  );
}

function compareDistrictStats(a: KaamDistrictStat, b: KaamDistrictStat): number {
  if (b.openPositions !== a.openPositions) return b.openPositions - a.openPositions;
  if (b.jobCount !== a.jobCount) return b.jobCount - a.jobCount;
  if (a.isOther !== b.isOther) return a.isOther ? 1 : -1;
  return a.districtName.localeCompare(b.districtName);
}

/**
 * Computes open Kaam job counts and open position totals:
 * - per work type key (all 12 keys present)
 * - per work type + district
 * - per district total
 */
export function computeKaamBrowseSummary(
  jobs: readonly KaamBrowseJob[],
  todayAd: string = getTodayNepalAd()
): KaamBrowseSummary {
  const byCategory = {} as Record<KaamWorkTypeKey, KaamBrowseCounts>;
  const byCategoryAndDistrict = {} as Record<
    KaamWorkTypeKey,
    Record<string, KaamDistrictStat>
  >;

  for (const key of KAAM_WORK_TYPE_KEYS) {
    byCategory[key] = { jobCount: 0, openPositions: 0 };
    byCategoryAndDistrict[key] = {};
  }

  const byDistrictTotal: Record<string, KaamDistrictStat> = {};
  let totalJobs = 0;
  let totalOpenPositions = 0;

  for (const job of getOpenKaamJobs(jobs, todayAd)) {
    const typeKey = resolveKaamJobWorkTypeKey(job);
    const positions = resolveKaamJobPositions(job);
    const district = resolveKaamDistrict(job.location);

    totalJobs += 1;
    totalOpenPositions += positions;

    byCategory[typeKey].jobCount += 1;
    byCategory[typeKey].openPositions += positions;

    const catDistrictMap = byCategoryAndDistrict[typeKey];
    if (!catDistrictMap[district.districtSlug]) {
      catDistrictMap[district.districtSlug] = {
        districtSlug: district.districtSlug,
        districtName: district.districtName,
        isOther: district.isOther,
        jobCount: 0,
        openPositions: 0,
      };
    }
    catDistrictMap[district.districtSlug].jobCount += 1;
    catDistrictMap[district.districtSlug].openPositions += positions;

    if (!byDistrictTotal[district.districtSlug]) {
      byDistrictTotal[district.districtSlug] = {
        districtSlug: district.districtSlug,
        districtName: district.districtName,
        isOther: district.isOther,
        jobCount: 0,
        openPositions: 0,
      };
    }
    byDistrictTotal[district.districtSlug].jobCount += 1;
    byDistrictTotal[district.districtSlug].openPositions += positions;
  }

  return {
    byCategory,
    byCategoryAndDistrict,
    byDistrictTotal,
    totalJobs,
    totalOpenPositions,
  };
}

/**
 * Returns stats for all 12 hospitality & shop work types in canonical order,
 * always including categories with 0 open jobs.
 */
export function getCategoryStats(
  jobs: readonly KaamBrowseJob[],
  todayAd: string = getTodayNepalAd()
): KaamCategoryStat[] {
  const summary = computeKaamBrowseSummary(jobs, todayAd);
  return KAAM_WORK_TYPES.map((item) => ({
    key: item.key,
    en: item.en,
    ne: item.ne,
    jobCount: summary.byCategory[item.key].jobCount,
    openPositions: summary.byCategory[item.key].openPositions,
  }));
}

/**
 * Returns districts with open jobs for a given work type key,
 * sorted by openPositions desc, then jobCount desc.
 */
export function getDistrictStats(
  jobs: readonly KaamBrowseJob[],
  typeKey: KaamWorkTypeKey,
  todayAd: string = getTodayNepalAd()
): KaamDistrictStat[] {
  const normalizedKey = normalizeKaamWorkTypeKey(typeKey);
  const summary = computeKaamBrowseSummary(jobs, todayAd);
  return Object.values(summary.byCategoryAndDistrict[normalizedKey]).sort(
    compareDistrictStats
  );
}

/**
 * Returns per-district totals across all open Kaam jobs,
 * sorted by openPositions desc, then jobCount desc.
 */
export function getAllDistrictStats(
  jobs: readonly KaamBrowseJob[],
  todayAd: string = getTodayNepalAd()
): KaamDistrictStat[] {
  const summary = computeKaamBrowseSummary(jobs, todayAd);
  return Object.values(summary.byDistrictTotal).sort(compareDistrictStats);
}

/**
 * Returns open Kaam jobs for a work type (and optional district slug),
 * sorted urgent first, then newest.
 */
export function getJobsFor(
  jobs: readonly KaamBrowseJob[],
  typeKey: KaamWorkTypeKey,
  districtSlug?: string,
  todayAd: string = getTodayNepalAd()
): KaamBrowseJob[] {
  const normalizedKey = normalizeKaamWorkTypeKey(typeKey);
  let targetDistrictSlug: string | null = null;

  if (districtSlug !== undefined) {
    targetDistrictSlug = resolveKaamDistrictSlugParam(districtSlug);
    if (targetDistrictSlug === null) {
      return [];
    }
  }

  return getOpenKaamJobs(jobs, todayAd)
    .filter((job) => {
      if (resolveKaamJobWorkTypeKey(job) !== normalizedKey) return false;
      if (targetDistrictSlug !== null) {
        return resolveKaamDistrict(job.location).districtSlug === targetDistrictSlug;
      }
      return true;
    })
    .sort(compareSkilledFieldJobs);
}

const RESERVED_KAAM_SUBPATHS = new Set([
  'post',
  'workers',
  'profile',
  'employer',
]);

export type ParsedKaamBrowseRoute =
  | {
      kind: 'category';
      typeKey: KaamWorkTypeKey;
    }
  | {
      kind: 'district';
      typeKey: KaamWorkTypeKey;
      districtSlug: string;
      districtName: string;
      isOther: boolean;
    };

/**
 * Parses `/kaam/:typeKey` and `/kaam/:typeKey/:districtSlug`.
 * Returns `null` for reserved Kaam sub-routes, unknown work types, or invalid district slugs.
 */
export function parseKaamBrowsePath(cleanPath: string): ParsedKaamBrowseRoute | null {
  if (!cleanPath.startsWith('/kaam/')) return null;
  const rawRest = cleanPath.slice('/kaam/'.length);
  if (!rawRest) return null;

  const segments = rawRest.split('/').map((seg) => {
    try {
      return decodeURIComponent(seg);
    } catch {
      return seg;
    }
  });

  if (segments.length === 0 || segments.length > 2) return null;

  const [rawTypeKey, rawDistrictSlug] = segments;
  if (!rawTypeKey || RESERVED_KAAM_SUBPATHS.has(rawTypeKey)) return null;
  if (!isKaamWorkTypeKey(rawTypeKey)) return null;

  if (segments.length === 1) {
    return {
      kind: 'category',
      typeKey: rawTypeKey,
    };
  }

  if (!rawDistrictSlug) return null;

  if (rawDistrictSlug === OTHER_DISTRICT_SLUG) {
    return {
      kind: 'district',
      typeKey: rawTypeKey,
      districtSlug: OTHER_DISTRICT_SLUG,
      districtName: 'Other',
      isOther: true,
    };
  }

  const canonicalDistrict = slugToDistrict(rawDistrictSlug);
  if (!canonicalDistrict) return null;
  const canonicalSlug = districtToSlug(canonicalDistrict);
  if (canonicalSlug !== rawDistrictSlug) return null;

  return {
    kind: 'district',
    typeKey: rawTypeKey,
    districtSlug: canonicalSlug,
    districtName: canonicalDistrict,
    isOther: false,
  };
}

const KAAM_MY_DISTRICT_STORAGE_KEY = 'jobsghar_kaam_my_district';

export function readSavedKaamDistrictSlug(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(KAAM_MY_DISTRICT_STORAGE_KEY);
    if (!raw) return null;
    const trimmed = raw.trim();
    if (trimmed === OTHER_DISTRICT_SLUG) return OTHER_DISTRICT_SLUG;
    const canonical = slugToDistrict(trimmed);
    return canonical ? districtToSlug(canonical) : null;
  } catch {
    return null;
  }
}

export function writeSavedKaamDistrictSlug(districtSlug: string): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = districtSlug.trim();
    if (trimmed === OTHER_DISTRICT_SLUG) {
      window.localStorage.setItem(KAAM_MY_DISTRICT_STORAGE_KEY, OTHER_DISTRICT_SLUG);
      return;
    }
    const canonical = slugToDistrict(trimmed);
    if (canonical) {
      window.localStorage.setItem(KAAM_MY_DISTRICT_STORAGE_KEY, districtToSlug(canonical));
    }
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

