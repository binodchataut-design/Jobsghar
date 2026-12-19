import { useState, useMemo, useEffect } from 'react';
import {
  ArrowRight,
  Award,
  Briefcase,
  ChevronDown,
  Clock,
  Layers,
  MapPin,
  Phone,
  RotateCcw,
  Search,
  Star,
} from 'lucide-react';
import type { Job, JobCategory, PaginationMeta } from '../types/portal';
import {
  JOB_CATEGORIES,
  JOB_TYPES,
  EXPERIENCE_LEVELS,
  NEPAL_DISTRICTS,
  formatJobLocation,
} from '../types/portal';
import { Link, useRouter } from '../lib/router';
import { isJobExpired } from '../lib/bsDate';
import { JOBS_PAGE_INTRO } from '../lib/landingData';
import { splitFeaturedForPageOne } from '../lib/jobsView';
import { isSkilledFieldJob } from '../lib/skilledField';
import {
  SITE_COPY,
  formatStatNumber,
  translateExperienceLevel,
  translateJobCategory,
  translateJobType,
  translateLocation,
  useSiteLanguage,
} from '../lib/i18n';
import { JobRow } from '../components/JobRow';
import { JobsQuickTabs } from '../components/jobs/JobsQuickTabs';
import { BrowseBySectorLinks } from '../components/jobs/BrowseBySectorLinks';
import { JobsMobileActionStrip, JobsSidebar } from '../components/jobs/JobsSidebar';
import { PaginationNav } from '../components/PaginationNav';
import { AdSlot } from '../components/AdSlot';
import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';
import { JobCardSkeletonGrid } from '../components/ListSkeletons';
import { RevealGridItem } from '../components/MotionPrimitives';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Chip } from '../components/ui/chip';

export function JobsPage({
  jobs,
  todayAd,
  ssrPagination,
  hydratedFullData = true,
}: {
  jobs: Job[];
  todayAd: string;
  ssrPagination?: PaginationMeta;
  hydratedFullData?: boolean;
}) {
  const { search, navigate } = useRouter();
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].jobs;
  const common = SITE_COPY[lang].common;

  const params = useMemo(() => new URLSearchParams(search), [search]);

  const [q, setQ] = useState(params.get('q') || '');
  const [category, setCategory] = useState(params.get('category') || '');
  const [location, setLocation] = useState(params.get('location') || '');
  const [jobType, setJobType] = useState(params.get('type') || '');
  const [experienceLevel, setExperienceLevel] = useState(params.get('level') || '');

  const rawPage = Number(params.get('page') || '1');
  const currentPage = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;

  useEffect(() => {
    setQ(params.get('q') || '');
    setCategory(params.get('category') || '');
    setLocation(params.get('location') || '');
    setJobType(params.get('type') || '');
    setExperienceLevel(params.get('level') || '');
  }, [params]);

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
    navigate('/jobs', { replace: true });
  };

  useEffect(() => {
    if (category === 'Skilled & Field') {
      navigate('/kaam', { replace: true });
    }
  }, [category, navigate]);

  const filteredJobs = useMemo(() => {
    const queryLower = q.trim().toLowerCase();
    return jobs
      .filter((job) => {
        if (isSkilledFieldJob(job)) return false;
        if (queryLower) {
          const hay =
            `${job.title} ${job.company} ${job.category} ${job.location} ${formatJobLocation(job.location)} ${job.description || ''}`.toLowerCase();
          if (!hay.includes(queryLower)) return false;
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

  const hasFilters = Boolean(q || category || location || jobType || experienceLevel);
  const pageSize = 20;
  const usingServerSlice = !hydratedFullData && !hasFilters && Boolean(ssrPagination);
  const totalCount = usingServerSlice
    ? (ssrPagination?.totalItems ?? filteredJobs.length)
    : filteredJobs.length;
  const totalPages = usingServerSlice
    ? Math.max(1, ssrPagination?.totalPages ?? 1)
    : Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  const visibleJobs = usingServerSlice
    ? filteredJobs.slice(0, pageSize)
    : filteredJobs.slice((safePage - 1) * pageSize, safePage * pageSize);

  const showSkeletons = !hydratedFullData && jobs.length === 0 && !ssrPagination;

  const extraQuery = useMemo(() => {
    const p = new URLSearchParams();
    if (q.trim()) p.set('q', q.trim());
    if (category) p.set('category', category);
    if (location) p.set('location', location);
    if (jobType) p.set('type', jobType);
    if (experienceLevel) p.set('level', experienceLevel);
    return p;
  }, [q, category, location, jobType, experienceLevel]);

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

  return (
    <div className="page-container py-8 sm:py-10">
      <PageHeader
        icon={<Briefcase className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />}
        title={copy.title}
        subtitle={JOBS_PAGE_INTRO[lang]}
        className="mb-7"
      />

      {/* Sticky Search Bar */}
      <div className="sticky top-14 md:top-16 z-20 -mx-4 px-4 sm:mx-0 sm:px-0 py-2 mb-3 bg-white/95 backdrop-blur-sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            syncUrl({ q, category, location, type: jobType, level: experienceLevel });
          }}
          className="flex items-center gap-2 rounded-2xl border border-[#CFE2F7] bg-white shadow-[0_4px_14px_rgba(30,78,140,0.06)] p-2"
        >
          <div className="relative flex-1 min-w-0">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted"
              strokeWidth={1.75}
              aria-hidden="true"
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
          <Button type="submit" size="compact" className="shrink-0">
            <Search className="w-5 h-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span className="hidden sm:inline">{SITE_COPY[lang].home.searchSrLabel}</span>
          </Button>
        </form>
      </div>

      {/* Filters Card */}
      <div className="relative overflow-hidden rounded-2xl border border-[#CFE2F7] bg-[linear-gradient(135deg,#FFFFFF_0%,#F6FAFF_62%,#FFFDF7_100%)] shadow-[0_6px_22px_rgba(30,78,140,0.07)] p-2.5 sm:p-3 mb-5">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-[linear-gradient(90deg,#2F73BF_0%,#0EA5E9_52%,#F5A623_100%)]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-8 -top-8 w-28 h-28 rounded-full bg-[#FEF3C7]/60"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -left-8 -bottom-8 w-28 h-28 rounded-full bg-[#DCEBFA]/50"
        />

        <div className="relative z-10 grid grid-cols-2 lg:grid-cols-8 gap-2">

          {/* Category Select */}
          <div
            className={`col-span-1 lg:col-span-2 relative flex items-center gap-1.5 pl-2 pr-6 min-h-[44px] rounded-xl border transition-all duration-150 motion-reduce:transition-none focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15 ${
              category
                ? 'bg-[#F0F7FF] border-primary/60 shadow-[0_2px_8px_rgba(47,115,191,0.1)]'
                : 'bg-white/95 border-[#DCE8F6] hover:border-[#9CC3EC] shadow-[0_1px_3px_rgba(30,78,140,0.04)]'
            }`}
          >
            <span
              aria-hidden="true"
              className="w-6 h-6 rounded-md bg-[#EAF3FC] text-primary flex items-center justify-center shrink-0"
            >
              <Layers className="w-3.5 h-3.5" strokeWidth={2} />
            </span>
            <select
              value={category}
              onChange={(e) => {
                const val = e.target.value;
                setCategory(val);
                syncUrl({ q, category: val, location, type: jobType, level: experienceLevel });
              }}
              aria-label={copy.categoryAria}
              className="w-full min-w-0 min-h-[44px] appearance-none bg-transparent text-[13px] sm:text-sm font-medium text-[#1F2A37] focus:outline-none cursor-pointer truncate"
            >
              <option value="">{copy.allCategories}</option>
              {JOB_CATEGORIES.filter((c) => c !== 'Skilled & Field').map((c) => (
                <option key={c} value={c}>
                  {translateJobCategory(c, lang)}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2 w-3.5 h-3.5 text-muted"
              strokeWidth={2}
              aria-hidden="true"
            />
          </div>

          {/* District Select */}
          <div
            className={`col-span-1 lg:col-span-2 relative flex items-center gap-1.5 pl-2 pr-6 min-h-[44px] rounded-xl border transition-all duration-150 motion-reduce:transition-none focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15 ${
              location
                ? 'bg-emerald-50/70 border-emerald-500/60 shadow-[0_2px_8px_rgba(16,185,129,0.1)]'
                : 'bg-white/95 border-[#DCE8F6] hover:border-[#9CC3EC] shadow-[0_1px_3px_rgba(30,78,140,0.04)]'
            }`}
          >
            <span
              aria-hidden="true"
              className="w-6 h-6 rounded-md bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0"
            >
              <MapPin className="w-3.5 h-3.5" strokeWidth={2} />
            </span>
            <select
              value={location}
              onChange={(e) => {
                const val = e.target.value;
                setLocation(val);
                syncUrl({ q, category, location: val, type: jobType, level: experienceLevel });
              }}
              aria-label={copy.districtAria}
              className="w-full min-w-0 min-h-[44px] appearance-none bg-transparent text-[13px] sm:text-sm font-medium text-[#1F2A37] focus:outline-none cursor-pointer truncate"
            >
              <option value="">{copy.allDistricts}</option>
              <option value="Nepal">{common.nationwide}</option>
              {NEPAL_DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {translateLocation(d, lang)}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2 w-3.5 h-3.5 text-muted"
              strokeWidth={2}
              aria-hidden="true"
            />
          </div>

          {/* Job Type Select */}
          <div
            className={`col-span-1 lg:col-span-2 relative flex items-center gap-1.5 pl-2 pr-6 min-h-[44px] rounded-xl border transition-all duration-150 motion-reduce:transition-none focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15 ${
              jobType
                ? 'bg-[#FFF9ED] border-[#F5A623]/75 shadow-[0_2px_8px_rgba(245,166,35,0.12)]'
                : 'bg-white/95 border-[#DCE8F6] hover:border-[#9CC3EC] shadow-[0_1px_3px_rgba(30,78,140,0.04)]'
            }`}
          >
            <span
              aria-hidden="true"
              className="w-6 h-6 rounded-md bg-[#FFF4DF] text-[#D97706] flex items-center justify-center shrink-0"
            >
              <Clock className="w-3.5 h-3.5" strokeWidth={2} />
            </span>
            <select
              value={jobType}
              onChange={(e) => {
                const val = e.target.value;
                setJobType(val);
                syncUrl({ q, category, location, type: val, level: experienceLevel });
              }}
              aria-label={copy.jobTypeAria}
              className="w-full min-w-0 min-h-[44px] appearance-none bg-transparent text-[13px] sm:text-sm font-medium text-[#1F2A37] focus:outline-none cursor-pointer truncate"
            >
              <option value="">{copy.allJobTypes}</option>
              {JOB_TYPES.map((t) => (
                <option key={t} value={t}>
                  {translateJobType(t, lang)}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2 w-3.5 h-3.5 text-muted"
              strokeWidth={2}
              aria-hidden="true"
            />
          </div>

          {/* Experience Level Select */}
          <div
            className={`col-span-1 lg:col-span-2 relative flex items-center gap-1.5 pl-2 pr-6 min-h-[44px] rounded-xl border transition-all duration-150 motion-reduce:transition-none focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15 ${
              experienceLevel
                ? 'bg-indigo-50/70 border-indigo-400/70 shadow-[0_2px_8px_rgba(99,102,241,0.1)]'
                : 'bg-white/95 border-[#DCE8F6] hover:border-[#9CC3EC] shadow-[0_1px_3px_rgba(30,78,140,0.04)]'
            }`}
          >
            <span
              aria-hidden="true"
              className="w-6 h-6 rounded-md bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0"
            >
              <Award className="w-3.5 h-3.5" strokeWidth={2} />
            </span>
            <select
              value={experienceLevel}
              onChange={(e) => {
                const val = e.target.value;
                setExperienceLevel(val);
                syncUrl({ q, category, location, type: jobType, level: val });
              }}
              aria-label={copy.experienceAria}
              className="w-full min-w-0 min-h-[44px] appearance-none bg-transparent text-[13px] sm:text-sm font-medium text-[#1F2A37] focus:outline-none cursor-pointer truncate"
            >
              <option value="">{copy.allExperience}</option>
              {EXPERIENCE_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {translateExperienceLevel(lvl, lang)}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2 w-3.5 h-3.5 text-muted"
              strokeWidth={2}
              aria-hidden="true"
            />
          </div>
        </div>
      </div>

      {/* Browse by sector */}
      <BrowseBySectorLinks className="mb-4" />

      {/* Quick Category Tabs */}
      <JobsQuickTabs activeCategory={category as JobCategory | ''} />

      {/* Slim Kaam Redirect Callout */}
      <div className="mb-5 rounded-2xl bg-[#F0FDF9] border border-[#0F766E]/25 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-lg bg-[#0F766E] text-white flex items-center justify-center shrink-0">
            <Phone className="w-4 h-4" aria-hidden="true" />
          </span>
          <p className="text-xs sm:text-sm font-medium text-[#1F2A37] leading-[1.45]">
            {copy.kaamNoticePrompt}
          </p>
        </div>
        <Link
          to="/kaam"
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-4 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors"
        >
          <span>{copy.kaamNoticeCta}</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>
      </div>

      {/* Active Filter Chips */}
      {activeFilterChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 mb-4">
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
          {activeFilterChips.length >= 2 && (
            <Button variant="ghost" size="sm" onClick={handleClear}>
              <RotateCcw className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              <span>{copy.clearFilters}</span>
            </Button>
          )}
        </div>
      )}

      {/* Result Count Above List */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4 text-sm">
        <p className="text-muted tabular-nums">{resultCountLabel}</p>
        {hasFilters && (
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-primary-dark active:scale-[0.98] transition-all cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            <span className="link-underline">{copy.resetFilters}</span>
          </button>
        )}
      </div>

      {/* Results List + Sticky Sidebar */}
      <div className="lg:grid lg:grid-cols-12 lg:gap-7 items-start">
        <div className="lg:col-span-8 space-y-4">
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
            (() => {
              const { featured, regular } = splitFeaturedForPageOne(
                visibleJobs,
                todayAd,
                safePage === 1
              );
              const sampleJobSlug = visibleJobs[0]?.slug;
              const combined = [...featured, ...regular];
              const mobileStripAfterIndex = Math.min(4, combined.length - 1);

              return (
                <>
                  {featured.length > 0 && (
                    <div className="rounded-2xl bg-[#FFFDF4] border border-[#F5A623]/35 p-3 sm:p-4 space-y-2.5">
                      <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#9A5B00]">
                        <Star className="w-3.5 h-3.5 fill-[#F5A623] text-[#D97706]" aria-hidden="true" />
                        <span>{copy.featuredHeading}</span>
                      </div>
                      <div className="space-y-2.5">
                        {featured.map((job, idx) => (
                          <div key={job.id} className="space-y-2.5">
                            <RevealGridItem index={idx}>
                              <JobRow job={job} todayAd={todayAd} featured />
                            </RevealGridItem>
                            {idx === mobileStripAfterIndex && (
                              <JobsMobileActionStrip
                                sampleJobSlug={sampleJobSlug}
                                jobs={jobs}
                                todayAd={todayAd}
                              />
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="space-y-3">
                    {regular.map((job, rIdx) => {
                      const globalIdx = featured.length + rIdx;
                      const slotNum = (globalIdx + 1) / 6;
                      const showFeedAd =
                        visibleJobs.length >= 3 && (globalIdx + 1) % 6 === 0 && slotNum <= 3;
                      return (
                        <div key={job.id} className="space-y-3">
                          <RevealGridItem index={globalIdx}>
                            <JobRow job={job} todayAd={todayAd} />
                          </RevealGridItem>
                          {globalIdx === mobileStripAfterIndex && (
                            <JobsMobileActionStrip
                              sampleJobSlug={sampleJobSlug}
                              jobs={jobs}
                              todayAd={todayAd}
                            />
                          )}
                          {showFeedAd && <AdSlot placement="jobs_feed" />}
                        </div>
                      );
                    })}
                  </div>

                  <PaginationNav
                    basePath="/jobs"
                    currentPage={safePage}
                    totalPages={totalPages}
                    extraQuery={extraQuery}
                  />
                </>
              );
            })()
          )}
        </div>

        <div className="lg:col-span-4">
          <JobsSidebar
            sampleJobSlug={visibleJobs[0]?.slug}
            jobs={jobs}
            todayAd={todayAd}
          />
        </div>
      </div>
    </div>
  );
}
