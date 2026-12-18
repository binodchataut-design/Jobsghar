import { useEffect, useMemo, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  ArrowDown,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  ChevronRight,
  Flag,
  Globe,
  LayoutGrid,
  MapPin,
  PhoneCall,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import type { Job, PaginationMeta } from '../types/portal';
import {
  getCategoryStats,
  getOpenKaamJobs,
  resolveKaamJobWorkTypeKey,
} from '../lib/kaamBrowse';
import { isSkilledFieldUrgent } from '../lib/skilledField';
import { DEFAULT_SITE_SETTINGS } from '../lib/siteDefaults';
import { Link, useRouter } from '../lib/router';
import { SITE_COPY, formatStatNumber, useSiteLanguage } from '../lib/i18n';
import { KaamCategoryTile } from '../components/KaamCategoryTile';
import { AdSlot } from '../components/AdSlot';
import type { KaamWorkTypeKey, StandardKaamWorkTypeKey } from '../lib/kaamWorkTypes';

const HOW_STEP_ICONS: readonly LucideIcon[] = [LayoutGrid, MapPin, PhoneCall];

export function KaamPage({
  jobs,
  todayAd,
  contactEmail,
  origin,
}: {
  jobs: Job[];
  todayAd: string;
  ssrPagination?: PaginationMeta;
  hydratedFullData: boolean;
  contactEmail?: string;
  origin?: string;
}) {
  const { lang, toggleLang } = useSiteLanguage();
  const { pathname } = useRouter();
  const copy = SITE_COPY[lang].kaam;
  const common = SITE_COPY[lang].common;
  const neTextClass = lang === 'ne' ? 'leading-[1.45] tracking-normal' : '';

  const [isVerifiedEmployer, setIsVerifiedEmployer] = useState(false);
  const [liveWorkerStats, setLiveWorkerStats] = useState<{
    availableToday: number;
    totalActive: number;
  } | null>(null);

  // Lazy-check verified employer status & worker availability counts on client only.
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
            setIsVerifiedEmployer(false);
            setLiveWorkerStats(null);
            return;
          }
          fetchOwnEmployerProfile(user.uid)
            .then((profile) => {
              if (!active) return;
              if (!profile || !profile.verified) {
                setIsVerifiedEmployer(false);
                setLiveWorkerStats(null);
                return;
              }
              setIsVerifiedEmployer(true);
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
              if (active) {
                setIsVerifiedEmployer(false);
                setLiveWorkerStats(null);
              }
            });
        });
      })
      .catch(() => {
        if (active) {
          setIsVerifiedEmployer(false);
          setLiveWorkerStats(null);
        }
      });

    return () => {
      active = false;
      if (unsub) unsub();
    };
  }, [todayAd]);

  const { standardTiles, otherStat, urgentWorkTypes } = useMemo(() => {
    const allStats = getCategoryStats(jobs, todayAd);
    const other = allStats.find((s) => s.key === 'other') ?? {
      key: 'other' as const,
      en: 'Other',
      ne: 'अन्य',
      jobCount: 0,
      openPositions: 0,
    };

    const indexedStandard = allStats
      .filter((s): s is typeof s & { key: StandardKaamWorkTypeKey } => s.key !== 'other')
      .map((stat, idx) => ({ stat, idx }));

    // Tiles with open jobs sort first (highest openPositions then jobCount); 0-job tiles stay visible after.
    indexedStandard.sort((a, b) => {
      const aHas = a.stat.openPositions > 0 ? 1 : 0;
      const bHas = b.stat.openPositions > 0 ? 1 : 0;
      if (bHas !== aHas) return bHas - aHas;
      if (b.stat.openPositions !== a.stat.openPositions) {
        return b.stat.openPositions - a.stat.openPositions;
      }
      if (b.stat.jobCount !== a.stat.jobCount) {
        return b.stat.jobCount - a.stat.jobCount;
      }
      return a.idx - b.idx;
    });

    const urgentSet = new Set<KaamWorkTypeKey>();
    for (const job of getOpenKaamJobs(jobs, todayAd)) {
      if (isSkilledFieldUrgent(job)) {
        urgentSet.add(resolveKaamJobWorkTypeKey(job));
      }
    }

    return {
      standardTiles: indexedStandard.map((item) => item.stat),
      otherStat: other,
      urgentWorkTypes: urgentSet,
    };
  }, [jobs, todayAd]);

  const scrollToCategories = () => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    const target = document.getElementById('kaam-categories');
    if (!target) return;
    const reduceMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  };

  const reportEmail = (contactEmail || DEFAULT_SITE_SETTINGS.contactEmail).trim();
  const baseOrigin = (origin || 'https://jobsghar.com').replace(/\/+$/, '');
  const currentPageUrl = `${baseOrigin}${pathname || '/kaam'}`;
  const reportMailto = `mailto:${reportEmail}?subject=${encodeURIComponent(
    copy.safetyReportSubject
  )}&body=${encodeURIComponent(copy.safetyReportBody(currentPageUrl))}`;

  return (
    <div className="page-container py-5 sm:py-8 space-y-8 sm:space-y-10 overflow-x-clip">
      {/* Compact Breadcrumb + Small Language Switch */}
      <div className="flex items-center justify-between gap-2 min-w-0">
        <nav
          aria-label={common.breadcrumbAria}
          className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-[#5B6B7E] min-w-0"
        >
          <Link
            to="/"
            className="inline-flex items-center min-h-[44px] -my-2 py-2 hover:text-[#1E4E8C] transition-colors rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F73BF]"
          >
            {common.home}
          </Link>
          <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span className={`font-semibold text-[#1E4E8C] ${neTextClass}`}>
            {SITE_COPY[lang].nav.kaam}
          </span>
        </nav>

        <button
          type="button"
          onClick={toggleLang}
          aria-label={copy.langSwitchAria}
          className="inline-flex items-center justify-center min-h-[44px] px-1.5 shrink-0 cursor-pointer group rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F73BF]"
        >
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DCEBFA] bg-[#EAF3FC]/80 group-hover:bg-[#DCEBFA] text-[#1E4E8C] text-xs font-semibold transition-colors">
            <Globe className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span>{copy.langSwitchLabel}</span>
          </span>
        </button>
      </div>

      {/* 1. Hero — Warm, Friendly Brand Blue with Soft Amber Accent */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#1E4E8C] via-[#265FA4] to-[#2F73BF] text-white px-5 py-7 sm:px-9 sm:py-10 shadow-[0_14px_36px_rgba(30,78,140,0.18)]">
        <div
          className="pointer-events-none absolute -top-20 -right-16 w-64 h-64 rounded-full bg-[#F5A623]/25 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 -left-16 w-56 h-56 rounded-full bg-[#DCEBFA]/15 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative space-y-5 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#FDE6B8]">
            <span className="w-2 h-2 rounded-full bg-[#F5A623] shrink-0" aria-hidden="true" />
            <span className={neTextClass}>{copy.eyebrow}</span>
          </div>

          <h1
            className={`font-heading text-2xl sm:text-3xl lg:text-[2.35rem] font-extrabold text-white ${
              lang === 'ne' ? 'leading-[1.4] tracking-normal' : 'leading-[1.2] tracking-tight'
            }`}
          >
            {copy.heroTitle}
          </h1>

          <p
            className={`text-sm sm:text-base text-white/95 max-w-xl ${
              lang === 'ne' ? 'leading-[1.6] tracking-normal' : 'leading-relaxed'
            }`}
          >
            {copy.heroSubtitle}
          </p>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
            <button
              type="button"
              onClick={scrollToCategories}
              className={`inline-flex items-center justify-center gap-2 min-h-[52px] px-6 py-3 rounded-xl bg-[#F5A623] hover:bg-[#E59616] active:scale-[0.98] motion-reduce:active:scale-100 text-[#1F2A37] text-base font-bold transition-all cursor-pointer shadow-[0_6px_18px_rgba(245,166,35,0.3)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${neTextClass}`}
            >
              <span>{copy.needWorkBtn}</span>
              <ArrowDown className="w-4 h-4 shrink-0" strokeWidth={2.25} aria-hidden="true" />
            </button>

            <Link
              to="/kaam/post"
              className={`inline-flex items-center justify-center gap-2 min-h-[52px] px-6 py-3 rounded-xl bg-white hover:bg-[#EAF3FC] active:scale-[0.98] motion-reduce:active:scale-100 text-[#1E4E8C] text-base font-bold transition-all shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${neTextClass}`}
            >
              <span>{copy.needWorkersBtn}</span>
              <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={2.25} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* 2. Category Tiles */}
      <section id="kaam-categories" className="scroll-mt-24 space-y-4 sm:space-y-5">
        <div className="space-y-1">
          <h2
            className={`font-heading text-xl sm:text-2xl font-bold text-[#1E4E8C] ${neTextClass}`}
          >
            {copy.categoryHeading}
          </h2>
          <p className={`text-sm sm:text-base text-[#5B6B7E] ${neTextClass}`}>
            {copy.categorySub}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {standardTiles.map((stat) => (
            <KaamCategoryTile
              key={stat.key}
              stat={stat}
              lang={lang}
              hasUrgent={urgentWorkTypes.has(stat.key)}
            />
          ))}
        </div>

        {/* Small "अन्य काम" link under the grid */}
        <div className="flex justify-center pt-1">
          <Link
            to="/kaam/other"
            className={`inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-[#E2ECF7] bg-[#F8FBFF] hover:bg-[#EAF3FC] hover:border-[#2F73BF]/40 text-sm font-semibold text-[#1E4E8C] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F73BF] ${neTextClass}`}
          >
            {urgentWorkTypes.has('other') && (
              <span
                className="w-2 h-2 rounded-full bg-[#F5A623] shrink-0"
                aria-hidden="true"
              />
            )}
            <span>{copy.otherWorkLink}</span>
            {otherStat.openPositions > 0 && (
              <span className="text-xs font-semibold text-[#5B6B7E] tabular-nums">
                ({formatStatNumber(otherStat.openPositions, lang)})
              </span>
            )}
            <ChevronRight className="w-4 h-4 shrink-0 text-[#2F73BF]" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* 3. Trust Strip + Safety Line + Non-blocking Report Mailto Link */}
      <section className="rounded-2xl border border-[#DCEBFA] bg-[#EAF3FC]/75 p-4 sm:p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {copy.trustTicks.map((tick) => (
            <div
              key={tick}
              className="flex items-center gap-2.5 text-sm sm:text-base font-semibold text-[#1E4E8C]"
            >
              <CheckCircle2
                className="w-5 h-5 text-[#2F73BF] shrink-0"
                strokeWidth={2.2}
                aria-hidden="true"
              />
              <span className={neTextClass}>{tick}</span>
            </div>
          ))}
        </div>

        <div className="pt-3 border-t border-[#DCEBFA] space-y-1.5">
          <div className="flex items-start gap-2.5 text-xs sm:text-sm text-[#1F2A37]">
            <ShieldAlert
              className="w-4 h-4 sm:w-5 sm:h-5 text-[#9A5B00] shrink-0 mt-0.5"
              strokeWidth={2}
              aria-hidden="true"
            />
            <p className={lang === 'ne' ? 'leading-[1.55] tracking-normal' : 'leading-relaxed'}>
              {copy.safetyLine}
            </p>
          </div>
          <div className="pl-6.5 sm:pl-7.5">
            <a
              href={reportMailto}
              className={`inline-flex items-center gap-1.5 min-h-[44px] -my-2 py-2 text-xs sm:text-sm font-semibold text-[#1E4E8C] hover:text-[#2F73BF] underline underline-offset-2 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F73BF] ${neTextClass}`}
            >
              <Flag className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
              <span>{copy.safetyReportLink}</span>
            </a>
          </div>
        </div>
      </section>

      {/* 4. How It Works — 3 Short Steps */}
      <section className="space-y-4">
        <h2
          className={`font-heading text-lg sm:text-xl font-bold text-[#1E4E8C] ${neTextClass}`}
        >
          {copy.howHeading}
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {copy.howSteps.map((step, index) => {
            const StepIcon = HOW_STEP_ICONS[index] ?? LayoutGrid;
            return (
              <div
                key={step.title}
                className="rounded-2xl border border-[#E2ECF7] bg-white px-4 py-4 flex items-center gap-3.5 shadow-[0_2px_8px_rgba(30,78,140,0.04)]"
              >
                <span className="w-10 h-10 rounded-xl bg-[#EAF3FC] text-[#2F73BF] flex items-center justify-center shrink-0">
                  <StepIcon className="w-5 h-5" strokeWidth={2} aria-hidden="true" />
                </span>
                <p
                  className={`font-heading text-sm sm:text-base font-bold text-[#1F2A37] ${neTextClass}`}
                >
                  {step.title}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5. Employer Band */}
      <section className="rounded-2xl border border-[#DCEBFA] bg-gradient-to-r from-[#EAF3FC] via-[#F4F9FF] to-[#FFF8EB] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <span className="w-11 h-11 rounded-xl bg-[#1E4E8C] text-white flex items-center justify-center shrink-0">
            <Briefcase className="w-5 h-5" strokeWidth={1.9} aria-hidden="true" />
          </span>
          <p
            className={`text-sm sm:text-base font-medium text-[#1F2A37] max-w-xl ${
              lang === 'ne' ? 'leading-[1.55] tracking-normal' : 'leading-relaxed'
            }`}
          >
            {copy.employerBandCopy}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 shrink-0">
          {isVerifiedEmployer ? (
            <>
              <Link
                to="/kaam/post"
                className={`inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-[#2F73BF] hover:bg-[#1E4E8C] text-white text-sm sm:text-base font-semibold text-center sm:whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E4E8C] ${neTextClass}`}
              >
                <span>{copy.employerBandPostBtn}</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </Link>
              <Link
                to="/kaam/employer/jobs"
                className={`inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-white border border-[#2F73BF]/40 hover:border-[#1E4E8C] hover:bg-[#EAF3FC] text-[#1E4E8C] text-sm sm:text-base font-semibold text-center sm:whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F73BF] ${neTextClass}`}
              >
                <span>{copy.employerBandMyJobsBtn}</span>
              </Link>
            </>
          ) : (
            <Link
              to="/kaam/employer"
              className={`inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-[#1E4E8C] hover:bg-[#2F73BF] text-white text-sm sm:text-base font-semibold text-center sm:whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E4E8C] ${neTextClass}`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{copy.employerBandRegisterBtn}</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </Link>
          )}
        </div>
      </section>

      {/* Workers Board Teaser for Employers + Worker Profile Link */}
      <section className="rounded-2xl border border-[#E2ECF7] bg-white p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <span className="w-11 h-11 rounded-xl bg-[#EAF3FC] text-[#1E4E8C] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" strokeWidth={1.85} aria-hidden="true" />
          </span>
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                className={`font-heading text-base sm:text-lg font-bold text-[#1E4E8C] ${neTextClass}`}
              >
                {copy.workersTeaserTitle}
              </h2>
              {liveWorkerStats !== null && (
                <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#EAF3FC] border border-[#DCEBFA] text-[#1E4E8C] text-xs font-bold tabular-nums">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#2F73BF]" aria-hidden="true" />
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
              className={`text-sm text-[#5B6B7E] ${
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
                className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#2F73BF] hover:bg-[#1E4E8C] text-white text-sm font-semibold text-center sm:whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E4E8C] ${neTextClass}`}
              >
                <span>{copy.workersStripOpenBoardBtn}</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </Link>
              <Link
                to="/kaam/employer"
                className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-[#DCEBFA] hover:border-[#2F73BF] text-[#1E4E8C] text-sm font-semibold text-center sm:whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F73BF] ${neTextClass}`}
              >
                <span>{copy.workersStripManageEmployerBtn}</span>
              </Link>
            </>
          ) : (
            <Link
              to="/kaam/workers"
              className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#EAF3FC] hover:bg-[#DCEBFA] text-[#1E4E8C] text-sm font-semibold text-center sm:whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F73BF] ${neTextClass}`}
            >
              <span>{copy.workersStripBoardBtn}</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </Link>
          )}
          <Link
            to="/kaam/profile"
            className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-[#E2ECF7] hover:border-[#2F73BF] text-[#1F2A37] hover:text-[#1E4E8C] text-sm font-semibold text-center sm:whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F73BF] ${neTextClass}`}
          >
            <UserPlus className="w-4 h-4 shrink-0 text-[#2F73BF]" aria-hidden="true" />
            <span>{copy.workerProfileHeroBtn}</span>
          </Link>
        </div>
      </section>

      {/* Ad slot placed strictly below category tiles */}
      <AdSlot placement="jobs_feed" />
    </div>
  );
}
