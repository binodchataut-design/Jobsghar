import { useEffect, useMemo, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  ArrowDown,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  ChevronRight,
  HandHeart,
  LayoutGrid,
  MapPin,
  PhoneCall,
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
import { Link } from '../lib/router';
import { SITE_COPY, formatStatNumber, useSiteLanguage } from '../lib/i18n';
import { KaamCategoryTile } from '../components/KaamCategoryTile';
import { AdSlot } from '../components/AdSlot';
import type { KaamWorkTypeKey } from '../lib/kaamWorkTypes';

const HOW_STEP_ICONS: readonly LucideIcon[] = [LayoutGrid, MapPin, PhoneCall];

const TRUST_CHIPS: ReadonlyArray<{ label: string; Icon: LucideIcon }> = [
  { label: 'PAN प्रमाणित व्यवसाय', Icon: ShieldCheck },
  { label: 'कामदारलाई निःशुल्क', Icon: CheckCircle2 },
  { label: 'सिधै फोन / इच्छुक', Icon: HandHeart },
];

export function KaamPage({
  jobs,
  todayAd,
}: {
  jobs: Job[];
  todayAd: string;
  ssrPagination?: PaginationMeta;
  hydratedFullData: boolean;
  contactEmail?: string;
  origin?: string;
}) {
  const { lang } = useSiteLanguage();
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

  const { allTiles, totalOpenPositions, urgentWorkTypes } = useMemo(() => {
    const allStats = getCategoryStats(jobs, todayAd);
    const other = allStats.find((s) => s.key === 'other') ?? {
      key: 'other' as const,
      en: 'Other',
      ne: 'अन्य',
      jobCount: 0,
      openPositions: 0,
    };

    const indexedStandard = allStats
      .filter((s) => s.key !== 'other')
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

    const tiles = [...indexedStandard.map((item) => item.stat), other];
    const totalOpen = tiles.reduce((sum, t) => sum + t.openPositions, 0);

    const urgentSet = new Set<KaamWorkTypeKey>();
    for (const job of getOpenKaamJobs(jobs, todayAd)) {
      if (isSkilledFieldUrgent(job)) {
        urgentSet.add(resolveKaamJobWorkTypeKey(job));
      }
    }

    return {
      allTiles: tiles,
      totalOpenPositions: totalOpen,
      urgentWorkTypes: urgentSet,
    };
  }, [jobs, todayAd]);

  const availableWorkersCount = liveWorkerStats?.availableToday ?? 0;
  const showLiveStrip = totalOpenPositions > 0 || availableWorkersCount > 0;

  const scrollToCategories = () => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    const target = document.getElementById('kaam-categories');
    if (!target) return;
    const reduceMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  };

  return (
    <div className="page-container py-5 sm:py-8 space-y-7 sm:space-y-9 overflow-x-clip">
      {/* Compact Breadcrumb */}
      <nav
        aria-label={common.breadcrumbAria}
        className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-muted min-w-0"
      >
        <Link
          to="/"
          className="inline-flex items-center min-h-[48px] -my-2 py-2 hover:text-primary-dark transition-colors rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {common.home}
        </Link>
        <ChevronRight size={20} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
        <span className={`font-semibold text-primary-dark ${neTextClass}`}>
          {SITE_COPY[lang].nav.kaam}
        </span>
      </nav>

      {/* 1. Hero + Optional Live Strip */}
      <div className="space-y-3">
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary-dark via-[#265FA4] to-primary text-white px-5 py-7 sm:px-8 sm:py-9 border border-primary/20">
          <div className="relative space-y-4 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#FDE6B8]">
              <span className="w-2 h-2 rounded-full bg-[#F5A623] shrink-0" aria-hidden="true" />
              <span className={neTextClass}>{copy.eyebrow}</span>
            </div>

            <h1
              className={`font-heading text-2xl sm:text-3xl lg:text-[2.25rem] font-extrabold text-white ${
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
                className={`inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl bg-[#F5A623] hover:bg-[#E59616] text-[#1F2A37] text-base font-bold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${neTextClass}`}
              >
                <span>{copy.needWorkBtn}</span>
                <ArrowDown size={20} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
              </button>

              <Link
                to="/kaam/post"
                className={`inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl bg-white hover:bg-primary-soft text-primary-dark text-base font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${neTextClass}`}
              >
                <span>{copy.needWorkersBtn}</span>
                <ArrowRight size={20} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        {showLiveStrip && (
          <p
            className={`text-xs sm:text-sm font-semibold text-primary-dark bg-primary-soft border border-primary-line rounded-2xl px-4 py-2.5 tabular-nums ${neTextClass}`}
          >
            {totalOpenPositions > 0 && availableWorkersCount > 0
              ? `आज ${formatStatNumber(totalOpenPositions, lang)} नयाँ काम · ${formatStatNumber(availableWorkersCount, lang)} कामदार उपलब्ध`
              : totalOpenPositions > 0
                ? `आज ${formatStatNumber(totalOpenPositions, lang)} नयाँ काम`
                : `${formatStatNumber(availableWorkersCount, lang)} कामदार उपलब्ध`}
          </p>
        )}
      </div>

      {/* 2. Category Grid — 3 cols on phone, 4 to 6 on desktop */}
      <section id="kaam-categories" className="scroll-mt-24 space-y-4">
        <div className="space-y-1">
          <h2
            className={`font-heading text-xl sm:text-2xl font-bold text-primary-dark ${neTextClass}`}
          >
            {copy.categoryHeading}
          </h2>
          <p className={`text-sm sm:text-base text-muted ${neTextClass}`}>
            {copy.categorySub}
          </p>
        </div>

        {totalOpenPositions === 0 && (
          <div className="rounded-2xl border border-primary-line bg-primary-soft px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <p className={`text-sm font-semibold text-primary-dark ${neTextClass}`}>
              कामहरू छिट्टै थपिँदैछन् — रोजगारदाता भए पहिलो जागिर पोस्ट गर्नुहोस्
            </p>
            <Link
              to="/kaam/post"
              className={`inline-flex items-center justify-center gap-1.5 min-h-[48px] px-4 py-2 rounded-xl bg-primary hover:bg-primary-dark text-on-primary text-sm font-bold whitespace-nowrap transition-colors ${neTextClass}`}
            >
              <span>जागिर पोस्ट गर्नुहोस्</span>
              <ArrowRight size={20} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
            </Link>
          </div>
        )}

        <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 sm:gap-3">
          {allTiles.map((stat) => (
            <KaamCategoryTile
              key={stat.key}
              stat={stat}
              lang={lang}
              hasUrgent={urgentWorkTypes.has(stat.key)}
            />
          ))}
        </div>
      </section>

      {/* 3. Trust Strip + Single Safety Line */}
      <section className="rounded-2xl border border-primary-line bg-primary-soft p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {TRUST_CHIPS.map(({ label, Icon }) => (
            <span
              key={label}
              className={`inline-flex items-center gap-2 rounded-xl border border-primary-line bg-white px-3 py-2 text-xs sm:text-sm font-semibold text-primary-dark ${neTextClass}`}
            >
              <Icon size={20} strokeWidth={1.75} className="text-primary shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </span>
          ))}
        </div>

        <Link
          to="/safety"
          className={`inline-flex items-center gap-1.5 min-h-[48px] -my-1.5 py-1.5 text-sm font-semibold text-primary-dark hover:text-primary underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${neTextClass}`}
        >
          <span>जागिरको नाममा पैसा माग्यो? रिपोर्ट गर्नुहोस् →</span>
        </Link>
      </section>

      {/* 4. How It Works — Compact Horizontal 3-Step Row (No Boxes) */}
      <section className="space-y-3">
        <h2
          className={`font-heading text-lg sm:text-xl font-bold text-primary-dark ${neTextClass}`}
        >
          {copy.howHeading}
        </h2>

        <ol className="grid grid-cols-3 gap-2 sm:gap-4 py-2">
          {copy.howSteps.map((step, index) => {
            const StepIcon = HOW_STEP_ICONS[index] ?? LayoutGrid;
            const cleanTitle = step.title.replace(/^[०-९0-9]+[.)]\s*/, '');
            return (
              <li
                key={step.title}
                className="flex flex-col items-center text-center gap-2 min-w-0"
              >
                <span className="relative inline-flex items-center justify-center w-11 h-11 rounded-xl bg-primary-soft border border-primary-line text-primary shrink-0">
                  <StepIcon size={20} strokeWidth={1.75} aria-hidden="true" />
                  <span className="absolute -top-1.5 -right-1.5 inline-flex items-center justify-center min-w-[20px] h-5 px-1 rounded-full bg-primary text-on-primary text-[11px] font-bold tabular-nums">
                    {formatStatNumber(index + 1, lang)}
                  </span>
                </span>
                <p className={`text-xs sm:text-sm font-bold text-[#1F2A37] break-words ${neTextClass}`}>
                  {cleanTitle}
                </p>
              </li>
            );
          })}
        </ol>
      </section>

      {/* 5. Two Compact Cards: Employer CTA + Available Workers / Profile */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-primary-line bg-white p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
              <Briefcase size={20} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div className="space-y-1 min-w-0">
              <h2 className={`font-heading text-base sm:text-lg font-bold text-primary-dark ${neTextClass}`}>
                रोजगारदाताका लागि
              </h2>
              <p className={`text-sm text-muted ${neTextClass}`}>
                {copy.employerBandCopy}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/kaam/post"
              className={`inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-dark text-on-primary text-sm font-bold transition-colors ${neTextClass}`}
            >
              <span>जागिर पोस्ट गर्नुहोस्</span>
              <ArrowRight size={20} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
            </Link>
            <Link
              to={isVerifiedEmployer ? '/kaam/employer/jobs' : '/kaam/employer'}
              className={`inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl bg-white border border-primary-line hover:bg-primary-soft text-primary-dark text-sm font-semibold transition-colors ${neTextClass}`}
            >
              <span>{isVerifiedEmployer ? copy.employerBandMyJobsBtn : 'मेरो जागिर व्यवस्थापन'}</span>
            </Link>
          </div>
        </div>

        <div className="rounded-2xl border border-primary-line bg-white p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
              <Users size={20} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className={`font-heading text-base sm:text-lg font-bold text-primary-dark ${neTextClass}`}>
                  {copy.workersTeaserTitle}
                </h2>
                {liveWorkerStats !== null && (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-primary-soft text-primary-dark text-xs font-bold tabular-nums">
                    {copy.workersStripLiveCount(
                      liveWorkerStats.availableToday,
                      liveWorkerStats.totalActive
                    )}
                  </span>
                )}
              </div>
              <p className={`text-sm text-muted ${neTextClass}`}>
                {liveWorkerStats !== null ? copy.workersStripLiveBody : copy.workersTeaserBody}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/kaam/workers"
              className={`inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl bg-primary-soft hover:bg-primary-tint text-primary-dark text-sm font-semibold transition-colors ${neTextClass}`}
            >
              <span>{liveWorkerStats !== null ? copy.workersStripOpenBoardBtn : copy.workersStripBoardBtn}</span>
              <ArrowRight size={20} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
            </Link>
            <Link
              to="/kaam/profile"
              className={`inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl bg-white border border-primary-line hover:bg-primary-soft text-[#1F2A37] text-sm font-semibold transition-colors ${neTextClass}`}
            >
              <UserPlus size={20} strokeWidth={1.75} className="text-primary shrink-0" aria-hidden="true" />
              <span>{copy.workerProfileHeroBtn}</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Ad slot placed strictly below category tiles */}
      <AdSlot placement="jobs_feed" />
    </div>
  );
}
