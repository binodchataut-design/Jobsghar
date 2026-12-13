import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Hammer,
  MapPin,
  Phone,
  ShieldCheck,
  UserPlus,
  Users,
  Zap,
} from 'lucide-react';
import type { Job, PaginationMeta } from '../types/portal';
import { NEPAL_DISTRICTS } from '../types/portal';
import { isJobExpired } from '../lib/bsDate';
import {
  compareSkilledFieldJobs,
  extractSkilledFieldWorkType,
  isSkilledFieldJob,
  isSkilledFieldUrgent,
} from '../lib/skilledField';
import { Link, useRouter } from '../lib/router';
import {
  SITE_COPY,
  formatStatNumber,
  translateLocation,
  useSiteLanguage,
} from '../lib/i18n';
import { JobRow } from '../components/JobRow';
import { PaginationNav } from '../components/PaginationNav';
import { TenderRowSkeletonList } from '../components/ListSkeletons';
import { PageHeader } from '../components/PageHeader';
import { AdSlot } from '../components/AdSlot';

type WorkTypeChipKey = keyof (typeof SITE_COPY)['en']['postFieldJob']['workTypes'];

const KAAM_WORK_TYPE_KEYS: WorkTypeChipKey[] = [
  'driver',
  'helper',
  'electrician',
  'plumber',
  'cook',
  'securityGuard',
  'deliveryRider',
  'mason',
  'carpenter',
  'welder',
  'cleaner',
  'other',
];

const WORK_TYPE_PATTERNS: Record<Exclude<WorkTypeChipKey, 'other'>, RegExp> = {
  driver: /\bdriver\b|ड्राइभर/i,
  helper: /\bhelper\b|हेल्पर|सहयोगी/i,
  electrician: /\belectrician\b|इलेक्ट्रिसियन/i,
  plumber: /\bplumber\b|प्लम्बर/i,
  cook: /\bcook\b|\bchef\b|कुक|भान्से/i,
  securityGuard: /security\s*guard|\bguard\b|सेक्युरिटी/i,
  deliveryRider: /delivery|rider|डेलिभरी|राइडर/i,
  mason: /\bmason\b|डकर्मी|मिस्त्री/i,
  carpenter: /\bcarpenter\b|सिकर्मी/i,
  welder: /\bwelder\b|वेल्डर/i,
  cleaner: /\bcleaner\b|सरसफाइ/i,
};

function matchesWorkTypeChip(job: Job, chip: WorkTypeChipKey): boolean {
  const hay = `${job.title} ${extractSkilledFieldWorkType(job, 'en')} ${job.description || ''}`;
  if (chip === 'other') {
    const matchesKnown = (Object.keys(WORK_TYPE_PATTERNS) as Array<Exclude<WorkTypeChipKey, 'other'>>).some(
      (k) => WORK_TYPE_PATTERNS[k].test(hay)
    );
    return !matchesKnown || /\bother\b|अन्य/i.test(hay);
  }
  return WORK_TYPE_PATTERNS[chip].test(hay);
}

export function KaamPage({
  jobs,
  todayAd,
  ssrPagination,
  hydratedFullData,
}: {
  jobs: Job[];
  todayAd: string;
  ssrPagination?: PaginationMeta;
  hydratedFullData: boolean;
}) {
  const { lang } = useSiteLanguage();
  const { search } = useRouter();
  const copy = SITE_COPY[lang].kaam;
  const workTypes = SITE_COPY[lang].postFieldJob.workTypes;
  const common = SITE_COPY[lang].common;

  const [selectedRole, setSelectedRole] = useState<WorkTypeChipKey | ''>('');
  const [selectedDistrict, setSelectedDistrict] = useState('');
  const [urgentOnly, setUrgentOnly] = useState(false);
  const [liveWorkerStats, setLiveWorkerStats] = useState<{
    availableToday: number;
    totalActive: number;
  } | null>(null);

  // Only load worker availability counts for signed-in PAN-verified employers.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let active = true;
    let unsub: (() => void) | undefined;

    import('../lib/employerProfile')
      .then(({ subscribeEmployerAuth, fetchOwnEmployerProfile }) => {
        if (!active) return;
        unsub = subscribeEmployerAuth((user) => {
          if (!active) return;
          if (!user || user.isAnonymous) {
            setLiveWorkerStats(null);
            return;
          }
          fetchOwnEmployerProfile(user.uid)
            .then((profile) => {
              if (!active) return;
              if (!profile || !profile.verified) {
                setLiveWorkerStats(null);
                return;
              }
              return Promise.all([
                import('../lib/workersBoard'),
                import('../lib/workerAvailability'),
              ]).then(([{ fetchActiveWorkersForBoard }, { isWorkerAvailableToday }]) =>
                fetchActiveWorkersForBoard().then((list) => {
                  if (!active) return;
                  const availableToday = list.filter((w) =>
                    isWorkerAvailableToday(w, todayAd)
                  ).length;
                  setLiveWorkerStats({ availableToday, totalActive: list.length });
                })
              );
            })
            .catch(() => {
              if (active) setLiveWorkerStats(null);
            });
        });
      })
      .catch(() => {
        if (active) setLiveWorkerStats(null);
      });

    return () => {
      active = false;
      if (unsub) unsub();
    };
  }, [todayAd]);

  const urlParams = useMemo(() => new URLSearchParams(search), [search]);
  const pageParam = Number(urlParams.get('page') || '1');
  const currentPage = Number.isFinite(pageParam) && pageParam > 1 ? Math.floor(pageParam) : 1;

  useEffect(() => {
    const roleParam = (urlParams.get('role') || '').trim();
    const locParam = (urlParams.get('location') || '').trim();
    const urgentParam = urlParams.get('urgent') === '1';

    if (roleParam && KAAM_WORK_TYPE_KEYS.includes(roleParam as WorkTypeChipKey)) {
      setSelectedRole(roleParam as WorkTypeChipKey);
    } else {
      setSelectedRole('');
    }
    setSelectedDistrict(NEPAL_DISTRICTS.includes(locParam) ? locParam : '');
    setUrgentOnly(urgentParam);
  }, [urlParams]);

  const allOpenFieldJobs = useMemo(
    () =>
      jobs
        .filter((j) => j.status === 'published' && isSkilledFieldJob(j) && !isJobExpired(j.deadline, todayAd))
        .sort(compareSkilledFieldJobs),
    [jobs, todayAd]
  );

  const filteredJobs = useMemo(() => {
    return allOpenFieldJobs.filter((job) => {
      if (selectedRole && !matchesWorkTypeChip(job, selectedRole)) return false;
      if (selectedDistrict && job.location.toLowerCase() !== selectedDistrict.toLowerCase()) {
        return false;
      }
      if (urgentOnly && !isSkilledFieldUrgent(job)) return false;
      return true;
    });
  }, [allOpenFieldJobs, selectedRole, selectedDistrict, urgentOnly]);

  const hasFilters = Boolean(selectedRole || selectedDistrict || urgentOnly);
  const pageSize = 20;
  const totalOpenCount =
    hydratedFullData || hasFilters
      ? filteredJobs.length
      : (ssrPagination?.totalItems ?? filteredJobs.length);
  const totalPages =
    hydratedFullData || hasFilters
      ? Math.max(1, Math.ceil(totalOpenCount / pageSize))
      : Math.max(1, ssrPagination?.totalPages ?? Math.ceil(totalOpenCount / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const visibleJobs =
    hydratedFullData || hasFilters
      ? filteredJobs.slice((safePage - 1) * pageSize, safePage * pageSize)
      : filteredJobs.slice(0, pageSize);

  const districtOptions = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const j of allOpenFieldJobs) {
      if (j.location && j.location !== 'Nepal') {
        counts[j.location] = (counts[j.location] || 0) + 1;
      }
    }
    return NEPAL_DISTRICTS.map((dist) => ({
      dist,
      count: counts[dist] || 0,
    })).sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.dist.localeCompare(b.dist);
    });
  }, [allOpenFieldJobs]);

  const scrollToVacancies = () => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    const target = document.getElementById('kaam-vacancies');
    if (!target) return;
    const reduceMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  };

  const resetAllFilters = () => {
    setSelectedRole('');
    setSelectedDistrict('');
    setUrgentOnly(false);
  };

  const isLoading = !hydratedFullData && jobs.length === 0;

  return (
    <div className="page-container py-7 sm:py-10 space-y-8">
      {/* Breadcrumb */}
      <nav
        aria-label={common.breadcrumbAria}
        className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-[#5B6B7E]"
      >
        <Link to="/" className="hover:text-[#0F766E] transition-colors">
          {common.home}
        </Link>
        <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span className="font-semibold text-[#0F766E]">
          {SITE_COPY[lang].nav.kaam}
        </span>
      </nav>

      {/* Dual-Audience Hero (Nepali-first with English helper) */}
      <PageHeader
        icon={<Hammer className="w-6 h-6 text-[#0F766E]" strokeWidth={1.85} aria-hidden="true" />}
        tagline={copy.eyebrow}
        title={copy.heroTitle}
        subtitle={copy.heroSubtitle}
        topBar={
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F766E] bg-[#F0FDF9] border border-[#0F766E]/25 px-3 py-1 rounded-full">
              <span className="w-2 h-2 rounded-full bg-[#0F766E]" aria-hidden="true" />
              <span>{copy.heroHelper}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E4E8C] bg-white px-3 py-1 rounded-lg border border-[#E2ECF7] tabular-nums">
              <Phone className="w-3.5 h-3.5 text-[#0F766E]" strokeWidth={1.85} aria-hidden="true" />
              <span>
                {formatStatNumber(allOpenFieldJobs.length, lang)}{' '}
                {allOpenFieldJobs.length === 1
                  ? SITE_COPY[lang].home.openJobSingular
                  : SITE_COPY[lang].home.openJobsPlural}
              </span>
            </span>
          </div>
        }
      >
        <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 pt-1">
          <button
            type="button"
            onClick={scrollToVacancies}
            className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] active:scale-[0.98] text-white text-sm sm:text-base font-semibold transition-all cursor-pointer shadow-sm"
          >
            <span>{copy.needWorkBtn}</span>
            <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
          </button>

          <Link
            to="/kaam/post"
            className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-xl bg-white border-2 border-[#0F766E]/35 hover:border-[#0F766E] hover:bg-[#F0FDF9] text-[#0F766E] text-sm sm:text-base font-semibold transition-colors"
          >
            <span>{copy.needWorkersBtn}</span>
            <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
          </Link>

          <Link
            to="/kaam/profile"
            className={`inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-xl bg-[#EAF3FC] hover:bg-[#DCEBFA] border border-[#D4E6FA] text-[#1E4E8C] text-sm sm:text-base font-semibold transition-colors ${
              lang === 'ne' ? 'leading-[1.45] tracking-normal' : ''
            }`}
          >
            <UserPlus className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span>{copy.workerProfileHeroBtn}</span>
          </Link>
        </div>
      </PageHeader>

      {/* Vacancies Filter Bar & List */}
      <section id="kaam-vacancies" className="scroll-mt-24 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            className={`font-heading text-xl sm:text-2xl font-bold text-[#1E4E8C] ${
              lang === 'ne' ? 'leading-[1.45] tracking-normal' : ''
            }`}
          >
            {copy.vacanciesHeading}
          </h2>
          <span className="text-xs sm:text-sm font-medium text-[#5B6B7E] tabular-nums">
            {copy.showingCount(visibleJobs.length, totalOpenCount)}
          </span>
        </div>

        {/* Work-type chips + District select + Urgent toggle */}
        <div className="rounded-2xl border border-[#E2ECF7] bg-[#F8FBFF] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedRole('')}
              className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                selectedRole === ''
                  ? 'bg-[#0F766E] border-[#0F766E] text-white'
                  : 'bg-white border-[#E2ECF7] text-[#1F2A37] hover:border-[#0F766E]'
              }`}
            >
              {copy.allWorkTypesChip}
            </button>

            {KAAM_WORK_TYPE_KEYS.map((key) => {
              const active = selectedRole === key;
              const entry = workTypes[key];
              const label = lang === 'ne' ? `${entry.ne} (${entry.en})` : `${entry.en} • ${entry.ne}`;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelectedRole(active ? '' : key)}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0F766E] border-[#0F766E] text-white'
                      : 'bg-white border-[#E2ECF7] text-[#1F2A37] hover:border-[#0F766E]'
                  } ${lang === 'ne' ? 'leading-[1.45] tracking-normal' : ''}`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1 border-t border-[#E2ECF7]">
            <div className="flex items-center gap-2 min-w-[210px] flex-1 sm:flex-initial">
              <MapPin className="w-4 h-4 text-[#0F766E] shrink-0" aria-hidden="true" />
              <select
                value={selectedDistrict}
                onChange={(e) => setSelectedDistrict(e.target.value)}
                aria-label={copy.districtAria}
                className="w-full sm:w-56 min-h-[44px] px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-sm text-[#1F2A37] focus:outline-none focus:border-[#0F766E]"
              >
                <option value="">{copy.allDistricts}</option>
                {districtOptions.map(({ dist, count }) => (
                  <option key={dist} value={dist}>
                    {translateLocation(dist, lang)}
                    {count > 0 ? ` (${formatStatNumber(count, lang)})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setUrgentOnly((prev) => !prev)}
              aria-pressed={urgentOnly}
              className={`inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                urgentOnly
                  ? 'bg-[#FEF3DC] border-[#F5A623] text-[#9A5B00]'
                  : 'bg-white border-[#DCE8F6] text-[#1F2A37] hover:border-[#0F766E]'
              }`}
            >
              <Zap className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              <span>{copy.urgentOnlyLabel}</span>
            </button>

            {hasFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="min-h-[44px] px-3.5 py-2 rounded-xl text-sm font-semibold text-[#0F766E] hover:bg-[#F0FDF9] transition-colors cursor-pointer"
              >
                {copy.resetFilters}
              </button>
            )}
          </div>
        </div>

        {/* Listings */}
        {isLoading ? (
          <TenderRowSkeletonList count={4} />
        ) : visibleJobs.length === 0 ? (
          <div className="rounded-2xl border border-[#0F766E]/25 bg-[#F0FDF9] p-6 sm:p-10 text-center space-y-4">
            <p className="font-heading text-lg sm:text-xl font-bold text-[#1E4E8C]">
              {copy.emptyTitle}
            </p>
            <p className="text-sm sm:text-base text-[#1F2A37]/80 max-w-xl mx-auto leading-[1.6]">
              {copy.emptyBody}
            </p>
            <div className="pt-1 flex flex-wrap justify-center gap-3">
              <Link
                to="/kaam/post"
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white text-sm font-semibold transition-colors"
              >
                <span>{copy.emptyPostCta}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              {hasFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="btn-secondary min-h-[48px]"
                >
                  {copy.resetFilters}
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-3.5">
            {visibleJobs.map((job) => (
              <JobRow key={job.id} job={job} todayAd={todayAd} featured={job.featured} />
            ))}

            {!hasFilters && totalPages > 1 && (
              <PaginationNav
                currentPage={safePage}
                totalPages={totalPages}
                basePath="/kaam"
              />
            )}
          </div>
        )}
      </section>

      <AdSlot placement="jobs_feed" />

      {/* Workers Available Today Live Strip */}
      <section className="rounded-2xl border border-[#0F766E]/25 bg-[#F0FDF9] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <span className="w-11 h-11 rounded-xl bg-[#0F766E] text-white flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" strokeWidth={1.85} aria-hidden="true" />
          </span>
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                className={`font-heading text-base sm:text-lg font-bold text-[#0F766E] ${
                  lang === 'ne' ? 'leading-[1.45] tracking-normal' : ''
                }`}
              >
                {copy.workersTeaserTitle}
              </h2>
              {liveWorkerStats !== null && (
                <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#E8F8EE] border border-[#CBEAD7] text-[#146C3B] text-xs font-bold tabular-nums">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {copy.workersStripLiveCount(
                      liveWorkerStats.availableToday,
                      liveWorkerStats.totalActive
                    )}
                  </span>
                </span>
              )}
            </div>
            <p
              className={`text-sm text-[#1F2A37]/85 ${
                lang === 'ne' ? 'leading-[1.55] tracking-normal' : 'leading-relaxed'
              }`}
            >
              {liveWorkerStats !== null ? copy.workersStripLiveBody : copy.workersTeaserBody}
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 shrink-0">
          {liveWorkerStats !== null ? (
            <>
              <Link
                to="/kaam/workers"
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white text-sm font-semibold text-center sm:whitespace-nowrap transition-colors"
              >
                <span>{copy.workersStripOpenBoardBtn}</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </Link>
              <Link
                to="/kaam/employer"
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-[#0F766E]/35 hover:border-[#0F766E] text-[#0F766E] text-sm font-semibold text-center sm:whitespace-nowrap transition-colors"
              >
                <span>{copy.workersStripManageEmployerBtn}</span>
              </Link>
            </>
          ) : (
            <>
              <Link
                to="/kaam/employer"
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white text-sm font-semibold text-center sm:whitespace-nowrap transition-colors"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{copy.workersTeaserBtn}</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </Link>
              <Link
                to="/kaam/workers"
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-[#0F766E]/35 hover:border-[#0F766E] text-[#0F766E] text-sm font-semibold text-center sm:whitespace-nowrap transition-colors"
              >
                <span>{copy.workersStripBoardBtn}</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </Link>
            </>
          )}
        </div>
      </section>

      {/* How Kaam Works (3-step section) */}
      <section className="space-y-4 pt-2 border-t border-[#E2ECF7]">
        <h2 className="font-heading text-xl sm:text-2xl font-bold text-[#1E4E8C] flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-[#0F766E]" strokeWidth={2} aria-hidden="true" />
          <span>{copy.howHeading}</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {copy.howSteps.map((step) => (
            <div
              key={step.title}
              className="rounded-2xl border border-[#E2ECF7] bg-white p-5 space-y-1.5 shadow-[0_2px_8px_rgba(30,78,140,0.04)]"
            >
              <h3
                className={`font-heading text-base font-bold text-[#0F766E] ${
                  lang === 'ne' ? 'leading-[1.45] tracking-normal' : ''
                }`}
              >
                {step.title}
              </h3>
              <p
                className={`text-sm text-[#5B6B7E] ${
                  lang === 'ne' ? 'leading-[1.6] tracking-normal' : 'leading-relaxed'
                }`}
              >
                {step.body}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
