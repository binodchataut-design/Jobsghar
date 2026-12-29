import { useState, useMemo, useEffect } from 'react';
import { lazy, Suspense } from 'react';
import {
  Award,
  Briefcase,
  ChevronDown,
  Clock,
  Layers,
  MapPin,
  RotateCcw,
  Search,
  Star,
  FileSearch,
  SlidersHorizontal,
} from 'lucide-react';
import type { Job, JobCategory, PaginationMeta } from '../types/portal';
import {
  JOB_CATEGORIES,
  JOB_TYPES,
  EXPERIENCE_LEVELS,
  NEPAL_DISTRICTS,
  formatJobLocation,
} from '../types/portal';
import { useRouter } from '../lib/router';
import { isJobExpired } from '../lib/bsDate';
import { JOBS_PAGE_INTRO } from '../lib/jobsLandingContent';
import { splitFeaturedForPageOne } from '../lib/jobsView';
import { isSkilledFieldJob } from '../lib/skilledField';
import {
  SITE_COPY,
  formatStatNumber,
  getNepaliLangAttr,
  translateExperienceLevel,
  translateJobCategory,
  translateJobType,
  translateLocation,
  useSiteLanguage,
} from '../lib/i18n';
import { JobRow } from '../components/JobRow';
const LazyCvMatchModal = lazy(() => import('../components/jobDetail/CvMatchModal'));
import { AdSlot, hasActiveAdPlacement, useAdConfig } from '../components/AdSlot';
import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';
import { JobCardSkeletonGrid } from '../components/ListSkeletons';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Chip } from '../components/ui/chip';
import { IconPod } from '../components/ui/icon-pod';
import { Icon } from '../components/ui/icon';
import { ICON_TONE_META } from '../lib/iconTones';

const JOBS_BATCH_SIZE = 12; // Easily changeable to 15

function resolveCategoryParam(p: URLSearchParams): string {
  const cat = p.get('category');
  if (cat) return cat;
  const track = (p.get('track') || '').toLowerCase();
  if (track === 'government') return 'Government';
  if (track === 'ngo' || track === 'ngo-ingo') return 'NGO/INGO';
  return '';
}

export function JobsPage({
  jobs,
  todayAd,
  ssrPagination,
  hydratedFullData = true,
  loadError = false,
  onRetryLoad,
}: {
  jobs: Job[];
  todayAd: string;
  ssrPagination?: PaginationMeta;
  hydratedFullData?: boolean;
  loadError?: boolean;
  onRetryLoad?: () => void;
}) {
  const { search, navigate } = useRouter();
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].jobs;
  const common = SITE_COPY[lang].common;
  const adConfig = useAdConfig();
  const hasRightRailAd = hasActiveAdPlacement(adConfig, 'job_sidebar');

  const params = useMemo(() => new URLSearchParams(search), [search]);

  const [q, setQ] = useState(params.get('q') || '');
  // null = closed unless a filter is already applied (for example from a shared link)
  const [showFilters, setShowFilters] = useState<boolean | null>(null);
  const [cvMatchOpen, setCvMatchOpen] = useState(false);
  const [category, setCategory] = useState(resolveCategoryParam(params));
  const [location, setLocation] = useState(params.get('location') || params.get('district') || '');
  const [jobType, setJobType] = useState(params.get('type') || '');
  const [experienceLevel, setExperienceLevel] = useState(
    params.get('level') || params.get('experience') || ''
  );
  const [visibleCount, setVisibleCount] = useState(JOBS_BATCH_SIZE);

  useEffect(() => {
    setQ(params.get('q') || '');
    setCategory(resolveCategoryParam(params));
    setLocation(params.get('location') || params.get('district') || '');
    setJobType(params.get('type') || '');
    setExperienceLevel(params.get('level') || params.get('experience') || '');
  }, [params]);

  // Reset batch size whenever search/filter criteria change
  useEffect(() => {
    setVisibleCount(JOBS_BATCH_SIZE);
  }, [q, category, location, jobType, experienceLevel]);

  const syncUrl = (next: {
    q?: string;
    category?: string;
    location?: string;
    type?: string;
    level?: string;
  }) => {
    const p = new URLSearchParams();
    if (next.q?.trim()) p.set('q', next.q.trim());
    if (next.category) p.set('category', next.category);
    if (next.location) p.set('location', next.location);
    if (next.type) p.set('type', next.type);
    if (next.level) p.set('level', next.level);
    const qs = p.toString();
    navigate(qs ? `/jobs?${qs}` : '/jobs', { replace: true });
  };

  const handleClear = () => {
    setQ('');
    setCategory('');
    setLocation('');
    setJobType('');
    setExperienceLevel('');
    setVisibleCount(JOBS_BATCH_SIZE);
    navigate('/jobs', { replace: true });
  };

  useEffect(() => {
    if (category === 'Skilled & Field') {
      navigate('/kaam', { replace: true });
    }
  }, [category, navigate]);

  const filteredJobs = useMemo(() => {
    // Every typed word must appear somewhere; filler words are ignored.
    const queryWords = q
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w && !['job', 'jobs', 'in', 'vacancy', 'vacancies'].includes(w));
    return jobs
      .filter((job) => {
        if (isSkilledFieldJob(job)) return false;
        if (queryWords.length > 0) {
          const hay =
            `${job.title} ${job.company} ${job.category} ${job.location} ${formatJobLocation(job.location)} ${job.description || ''}`.toLowerCase();
          if (!queryWords.every((w) => hay.includes(w))) return false;
        }
        if (category && job.category !== category) return false;
        if (location && job.location.toLowerCase() !== location.toLowerCase()) return false;
        if (jobType && job.jobType !== jobType) return false;
        if (experienceLevel && job.experienceLevel !== experienceLevel) return false;
        return true;
      })
      .sort((a, b) => {
        const aExp = isJobExpired(a.deadline, todayAd) ? 1 : 0;
        const bExp = isJobExpired(b.deadline, todayAd) ? 1 : 0;
        if (aExp !== bExp) return aExp - bExp;
        return b.publishedAt.localeCompare(a.publishedAt);
      });
  }, [jobs, q, category, location, jobType, experienceLevel, todayAd]);

  const { featured: allFeatured, regular: allRegular } = useMemo(
    () => splitFeaturedForPageOne(filteredJobs, todayAd, true),
    [filteredJobs, todayAd]
  );

  const orderedJobs = useMemo(
    () => [...allFeatured, ...allRegular],
    [allFeatured, allRegular]
  );

  const featuredIds = useMemo(
    () => new Set(allFeatured.map((j) => j.id)),
    [allFeatured]
  );

  const filtersOpen = showFilters ?? Boolean(category || location || jobType || experienceLevel);
  const hasFilters = Boolean(q || category || location || jobType || experienceLevel);
  const usingServerSlice = !hydratedFullData && !hasFilters && Boolean(ssrPagination);
  const totalCount = usingServerSlice
    ? (ssrPagination?.totalItems ?? orderedJobs.length)
    : orderedJobs.length;

  const visibleJobs = usingServerSlice
    ? orderedJobs.slice(0, JOBS_BATCH_SIZE)
    : orderedJobs.slice(0, visibleCount);

  const visibleFeatured = visibleJobs.filter((j) => featuredIds.has(j.id));
  const visibleRegular = visibleJobs.filter((j) => !featuredIds.has(j.id));

  const showSkeletons = !hydratedFullData && jobs.length === 0 && !ssrPagination;
  const remainingCount = Math.max(0, totalCount - visibleJobs.length);
  const canSeeMore = !usingServerSlice && remainingCount > 0;
  const progressPct = totalCount > 0 ? Math.min(100, Math.round((visibleJobs.length / totalCount) * 100)) : 0;

  const resultCountLabel =
    totalCount === 0
      ? copy.showingZero
      : lang === 'ne'
        ? `${formatStatNumber(totalCount, lang)} ${copy.ofWord} ${formatStatNumber(visibleJobs.length, lang)} ${
            totalCount === 1 ? copy.jobSingular : copy.jobsPlural
          } ${copy.showingPrefix}`
        : `${copy.showingPrefix} ${formatStatNumber(visibleJobs.length, lang)} ${copy.ofWord} ${formatStatNumber(totalCount, lang)} ${
            totalCount === 1 ? copy.jobSingular : copy.jobsPlural
          }`;

  const activeFilterChips = useMemo(() => {
    const chips: Array<{
      key: string;
      label: string;
      removeLabel: string;
      onRemove: () => void;
    }> = [];
    const removeWord = common.remove;

    if (q.trim()) {
      const trimmed = q.trim();
      chips.push({
        key: 'q',
        label: trimmed,
        removeLabel: `${removeWord}: ${trimmed}`,
        onRemove: () => {
          setQ('');
          syncUrl({ q: '', category, location, type: jobType, level: experienceLevel });
        },
      });
    }
    if (category) {
      const label = translateJobCategory(category as JobCategory, lang);
      chips.push({
        key: 'category',
        label,
        removeLabel: `${removeWord}: ${label}`,
        onRemove: () => {
          setCategory('');
          syncUrl({ q, category: '', location, type: jobType, level: experienceLevel });
        },
      });
    }
    if (location) {
      const label =
        location === 'Nepal' ? common.nationwide : translateLocation(location, lang);
      chips.push({
        key: 'location',
        label,
        removeLabel: `${removeWord}: ${label}`,
        onRemove: () => {
          setLocation('');
          syncUrl({ q, category, location: '', type: jobType, level: experienceLevel });
        },
      });
    }
    if (jobType) {
      const label = translateJobType(jobType, lang);
      chips.push({
        key: 'type',
        label,
        removeLabel: `${removeWord}: ${label}`,
        onRemove: () => {
          setJobType('');
          syncUrl({ q, category, location, type: '', level: experienceLevel });
        },
      });
    }
    if (experienceLevel) {
      const label = translateExperienceLevel(experienceLevel, lang);
      chips.push({
        key: 'level',
        label,
        removeLabel: `${removeWord}: ${label}`,
        onRemove: () => {
          setExperienceLevel('');
          syncUrl({ q, category, location, type: jobType, level: '' });
        },
      });
    }
    return chips;
  }, [q, category, location, jobType, experienceLevel, lang, common.remove, common.nationwide]);

  const feedContent = (
    <div className="space-y-4">
      {showSkeletons ? (
        <JobCardSkeletonGrid count={6} />
      ) : visibleJobs.length === 0 ? (
        hasFilters ? (
          <EmptyState
            variant="search"
            title={copy.noResultsTitle}
            description={copy.noResultsBody}
            actionLabel={copy.clearFilters}
            onAction={handleClear}
          />
        ) : loadError ? (
          <EmptyState
            compact
            variant="jobs"
            title={common.loadErrorTitle}
            description={common.loadErrorBody}
            actionLabel={common.retryLoadBtn}
            onAction={onRetryLoad}
          />
        ) : (
          <EmptyState
            variant="jobs"
            title={copy.noOpenJobsTitle}
            description={copy.noOpenJobsBody}
            actionLabel={copy.postJobFree}
            actionTo="/post-job"
          />
        )
      ) : (
        <>
          {visibleFeatured.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <IconPod size="sm" {...ICON_TONE_META.featured} icon={Star} />
                <h2
                  lang={getNepaliLangAttr(copy.featuredHeading, lang)}
                  className="font-heading font-bold text-[15px] text-navy dark:text-[#F1F5FF]"
                >
                  {copy.featuredHeading}
                </h2>
              </div>
              <div className="space-y-3">
                {visibleFeatured.map((job) => (
                  <JobRow key={job.id} job={job} todayAd={todayAd} featured />
                ))}
              </div>
            </div>
          )}

          {visibleRegular.length > 0 && (
            <div className="space-y-3">
              {visibleRegular.map((job, rIdx) => {
                const globalIdx = visibleFeatured.length + rIdx;
                const slotNum = (globalIdx + 1) / 6;
                const showFeedAd =
                  visibleJobs.length >= 3 && (globalIdx + 1) % 6 === 0 && slotNum <= 3;
                return (
                  <div key={job.id} className="space-y-3">
                    <JobRow job={job} todayAd={todayAd} />
                    {showFeedAd && <AdSlot placement="jobs_feed" />}
                  </div>
                );
              })}
            </div>
          )}

          {canSeeMore && (
            <div className="pt-4 flex flex-col items-center gap-3">
              <div className="w-full max-w-xs space-y-1.5 text-center">
                <p className="text-[12.5px] font-medium text-muted tabular-nums">
                  {resultCountLabel}
                </p>
                <div className="h-[2px] w-full rounded-full bg-primary-line overflow-hidden">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setVisibleCount((prev) => prev + JOBS_BATCH_SIZE)}
              >
                <span>
                  {copy.seeMoreJobs} ({formatStatNumber(Math.min(JOBS_BATCH_SIZE, remainingCount), lang)}{' '}
                  {copy.moreRemaining})
                </span>
                <Icon icon={ChevronDown} size="sm" />
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );

  return (
    <div className="page-atmosphere px-4 sm:px-6 lg:px-8 py-5 sm:py-7" data-atmosphere="soft">
      <div className={hasRightRailAd ? 'max-w-7xl mx-auto' : 'max-w-5xl mx-auto'}>
        <PageHeader
          compact
          iconTone={ICON_TONE_META.jobs.tone}
          icon={<Icon icon={Briefcase} size="lg" />}
          title={copy.title}
          subtitle={JOBS_PAGE_INTRO[lang]}
          className="mb-4"
        />

        {/* Unified Search + Filter Panel */}
        <div className="relative overflow-hidden rounded-2xl glass p-2.5 sm:p-3 mb-4">
          {/* Row 1: Keyword search + CTA */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              syncUrl({ q, category, location, type: jobType, level: experienceLevel });
            }}
            className="relative z-10 flex items-center gap-2"
          >
            <div className="relative flex-1 min-w-0">
              <Icon
                icon={Search}
                size="sm"
                tone="blue"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
              />
              <Input
                type="text"
                leadingIcon
                value={q}
                onChange={(e) => {
                  const val = e.target.value;
                  setQ(val);
                  syncUrl({ q: val, category, location, type: jobType, level: experienceLevel });
                }}
                placeholder={copy.searchPlaceholder}
                aria-label={copy.searchAria}
              />
            </div>
            <Button
              type="submit"
              variant="finish"
              size="compact"
              aria-label={SITE_COPY[lang].home.searchSrLabel}
              className="shrink-0"
            >
              <Icon icon={Search} size="sm" />
              <span className="hidden sm:inline">{SITE_COPY[lang].home.searchSrLabel}</span>
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="compact"
              aria-expanded={filtersOpen}
              aria-controls="job-filters"
              onClick={() => setShowFilters(!filtersOpen)}
              className="shrink-0"
            >
              <Icon icon={SlidersHorizontal} size="sm" />
              <span className="sr-only sm:not-sr-only">{lang === 'ne' ? 'फिल्टर' : 'Filters'}</span>
            </Button>
          </form>

          {/* Row 2: 4 Dropdown filters */}
          <div
            id="job-filters"
            hidden={!filtersOpen}
            className={`relative z-10 ${filtersOpen ? 'grid' : 'hidden'} grid-cols-2 lg:grid-cols-8 gap-2 border-t border-primary-line pt-2.5 mt-2.5`}
          >
            {/* Category Select */}
            <div
              className={`col-span-1 lg:col-span-2 relative flex items-center gap-2 pl-3 pr-6 min-h-[44px] rounded-xl border transition-all duration-150 motion-reduce:transition-none focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15 ${
                category
                  ? 'bg-primary-soft border-primary/60 shadow-[0_2px_8px_rgba(0,1,94,0.1)]'
                  : 'bg-surface/90 border-primary-line hover:border-primary/45 shadow-[0_1px_3px_rgba(0,1,94,0.04)]'
              }`}
            >
              <Icon icon={Layers} size="sm" tone="blue" />
              <select
                value={category}
                onChange={(e) => {
                  const val = e.target.value;
                  setCategory(val);
                  syncUrl({ q, category: val, location, type: jobType, level: experienceLevel });
                }}
                aria-label={copy.categoryAria}
                className="w-full min-w-0 min-h-[44px] appearance-none bg-transparent text-[13px] sm:text-sm font-medium text-ink focus:outline-none cursor-pointer truncate"
              >
                <option value="" className="bg-surface text-ink">
                  {copy.allCategories}
                </option>
                {JOB_CATEGORIES.filter((c) => c !== 'Skilled & Field').map((c) => (
                  <option key={c} value={c} className="bg-surface text-ink">
                    {translateJobCategory(c, lang)}
                  </option>
                ))}
              </select>
              <Icon icon={ChevronDown} size="xs" className="pointer-events-none absolute right-2 text-muted" />
            </div>

            {/* District Select */}
            <div
              className={`col-span-1 lg:col-span-2 relative flex items-center gap-2 pl-3 pr-6 min-h-[44px] rounded-xl border transition-all duration-150 motion-reduce:transition-none focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15 ${
                location
                  ? 'bg-primary-soft border-primary/60 shadow-[0_2px_8px_rgba(0,56,168,0.1)]'
                  : 'bg-surface/90 border-primary-line hover:border-primary/45 shadow-[0_1px_3px_rgba(0,1,94,0.04)]'
              }`}
            >
              <Icon icon={MapPin} size="sm" tone="cyan" />
              <select
                value={location}
                onChange={(e) => {
                  const val = e.target.value;
                  setLocation(val);
                  syncUrl({ q, category, location: val, type: jobType, level: experienceLevel });
                }}
                aria-label={copy.districtAria}
                className="w-full min-w-0 min-h-[44px] appearance-none bg-transparent text-[13px] sm:text-sm font-medium text-ink focus:outline-none cursor-pointer truncate"
              >
                <option value="" className="bg-surface text-ink">
                  {copy.allDistricts}
                </option>
                <option value="Nepal" className="bg-surface text-ink">
                  {common.nationwide}
                </option>
                {NEPAL_DISTRICTS.map((d) => (
                  <option key={d} value={d} className="bg-surface text-ink">
                    {translateLocation(d, lang)}
                  </option>
                ))}
              </select>
              <Icon icon={ChevronDown} size="xs" className="pointer-events-none absolute right-2 text-muted" />
            </div>

            {/* Job Type Select */}
            <div
              className={`col-span-1 lg:col-span-2 relative flex items-center gap-2 pl-3 pr-6 min-h-[44px] rounded-xl border transition-all duration-150 motion-reduce:transition-none focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15 ${
                jobType
                  ? 'bg-[var(--tone-violet-bg)] border-[var(--tone-violet-fg)]/45 shadow-[0_2px_8px_rgba(75,50,176,0.1)]'
                  : 'bg-surface/90 border-primary-line hover:border-primary/45 shadow-[0_1px_3px_rgba(0,1,94,0.04)]'
              }`}
            >
              <Icon icon={Clock} size="sm" tone="violet" />
              <select
                value={jobType}
                onChange={(e) => {
                  const val = e.target.value;
                  setJobType(val);
                  syncUrl({ q, category, location, type: val, level: experienceLevel });
                }}
                aria-label={copy.jobTypeAria}
                className="w-full min-w-0 min-h-[44px] appearance-none bg-transparent text-[13px] sm:text-sm font-medium text-ink focus:outline-none cursor-pointer truncate"
              >
                <option value="" className="bg-surface text-ink">
                  {copy.allJobTypes}
                </option>
                {JOB_TYPES.map((t) => (
                  <option key={t} value={t} className="bg-surface text-ink">
                    {translateJobType(t, lang)}
                  </option>
                ))}
              </select>
              <Icon icon={ChevronDown} size="xs" className="pointer-events-none absolute right-2 text-muted" />
            </div>

            {/* Experience Level Select */}
            <div
              className={`col-span-1 lg:col-span-2 relative flex items-center gap-2 pl-3 pr-6 min-h-[44px] rounded-xl border transition-all duration-150 motion-reduce:transition-none focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15 ${
                experienceLevel
                  ? 'bg-primary-soft border-primary/60 shadow-[0_2px_8px_rgba(0,56,168,0.1)]'
                  : 'bg-surface/90 border-primary-line hover:border-primary/45 shadow-[0_1px_3px_rgba(0,1,94,0.04)]'
              }`}
            >
              <Icon icon={Award} size="sm" tone="amber" />
              <select
                value={experienceLevel}
                onChange={(e) => {
                  const val = e.target.value;
                  setExperienceLevel(val);
                  syncUrl({ q, category, location, type: jobType, level: val });
                }}
                aria-label={copy.experienceAria}
                className="w-full min-w-0 min-h-[44px] appearance-none bg-transparent text-[13px] sm:text-sm font-medium text-ink focus:outline-none cursor-pointer truncate"
              >
                <option value="" className="bg-surface text-ink">
                  {copy.allExperience}
                </option>
                {EXPERIENCE_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl} className="bg-surface text-ink">
                    {translateExperienceLevel(lvl, lang)}
                  </option>
                ))}
              </select>
              <Icon icon={ChevronDown} size="xs" className="pointer-events-none absolute right-2 text-muted" />
            </div>
          </div>
        </div>

        {/* Active Filter Chips (only when at least one filter/query is active) */}
        {activeFilterChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 mb-3">
            {activeFilterChips.map((chip) => (
              <Chip
                key={chip.key}
                selected
                removable
                removeLabel={chip.removeLabel}
                onClick={chip.onRemove}
              >
                {chip.label}
              </Chip>
            ))}
            <Button variant="secondary" onClick={handleClear}>
              <Icon icon={RotateCcw} size="sm" />
              <span>{copy.clearFilters}</span>
            </Button>
          </div>
        )}

        {/* Result Count Above List */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <p
            lang={getNepaliLangAttr(resultCountLabel, lang)}
            className="text-[13px] font-medium text-muted tabular-nums"
          >
            {resultCountLabel}
          </p>
          {jobs.length > 0 && (
            <Button type="button" variant="link" size="sm" onClick={() => setCvMatchOpen(true)}>
              <Icon icon={FileSearch} size="sm" />
              <span>{copy.sidebarCheckCvTitle}</span>
            </Button>
          )}
        </div>

        {/* Clean Single-Column Job Feed (with optional zero-height AdSlot right rail when active) */}
        {hasRightRailAd ? (
          <div className="grid xl:grid-cols-[minmax(0,1fr)_300px] gap-6 items-start">
            <div className="min-w-0">{feedContent}</div>
            <aside className="hidden xl:block xl:sticky xl:top-24">
              <AdSlot placement="job_sidebar" />
            </aside>
          </div>
        ) : (
          feedContent
        )}

        {cvMatchOpen && (
          <Suspense fallback={null}>
            <LazyCvMatchModal isOpen onClose={() => setCvMatchOpen(false)} jobs={jobs} todayAd={todayAd} />
          </Suspense>
        )}
      </div>
    </div>
  );
}
