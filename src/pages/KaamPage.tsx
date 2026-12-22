import { useMemo } from 'react';
import { ArrowDown, ChevronRight, ShieldCheck } from 'lucide-react';
import type { Job, PaginationMeta } from '../types/portal';
import { getCategoryStats } from '../lib/kaamBrowse';
import { Link, useRouter } from '../lib/router';
import { SITE_COPY, useSiteLanguage } from '../lib/i18n';
import { useKaamRole } from '../components/kaam/KaamRoleChooser';
import { KaamAccountStrip } from '../components/kaam/KaamAccountStrip';
import { KaamPhotoCategoryRow } from '../components/kaam/KaamPhotoCategoryRow';
import { KaamJobsListSection } from '../components/kaam/KaamJobsListSection';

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
  const { navigate } = useRouter();
  const { setRole } = useKaamRole();
  const copy = SITE_COPY[lang].kaam;
  const seekerHub = copy.seekerHub;
  const common = SITE_COPY[lang].common;
  const neTextClass = 'font-nepali leading-[1.45] tracking-normal';

  const categoryStats = useMemo(() => {
    const allStats = getCategoryStats(jobs, todayAd);
    const indexed = allStats.map((stat, idx) => ({ stat, idx }));
    indexed.sort((a, b) => {
      const aHas = a.stat.openPositions > 0 ? 1 : 0;
      const bHas = b.stat.openPositions > 0 ? 1 : 0;
      if (bHas !== aHas) return bHas - aHas;
      if (b.stat.openPositions !== a.stat.openPositions) {
        return b.stat.openPositions - a.stat.openPositions;
      }
      return a.idx - b.idx;
    });
    return indexed.map((item) => item.stat);
  }, [jobs, todayAd]);

  const scrollToAllJobs = () => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    const target = document.getElementById('all-kaam-jobs');
    if (!target) return;
    const reduceMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  };

  return (
    <div className="page-atmosphere" data-atmosphere="soft">
      <div className="page-container py-5 sm:py-8 space-y-6 sm:space-y-7 overflow-x-clip">
        {/* Compact Breadcrumb */}
        <nav
          aria-label={common.breadcrumbAria}
          className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-muted min-w-0"
        >
          <Link
            to="/"
            className="inline-flex items-center min-h-[48px] -my-2 py-2 hover:text-primary-text transition-colors rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {common.home}
          </Link>
          <ChevronRight size={20} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
          <span className={`font-semibold text-primary-text ${neTextClass}`}>
            {SITE_COPY[lang].nav.kaam}
          </span>
        </nav>

        {/* 1. Navy Hero */}
        <section className="relative overflow-hidden rounded-2xl bg-primary-dark text-white px-5 py-5 sm:px-7 sm:py-7 border border-primary/20">
          <div className="relative flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2.5 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-white/85">
                <span className="w-2 h-2 rounded-full bg-white/80 shrink-0" aria-hidden="true" />
                <span className={neTextClass}>{copy.eyebrow}</span>
              </div>

              <div className="space-y-0.5">
                <h1 className="font-nepali text-2xl sm:text-3xl lg:text-[2.15rem] font-extrabold text-white leading-[1.4] tracking-normal">
                  {seekerHub.heroTitleNe}
                </h1>
                <p className="text-sm sm:text-base font-medium text-white/85 leading-[1.4]">
                  {seekerHub.heroTitleEn}
                </p>
              </div>

              <p className="font-nepali text-sm sm:text-base text-white/95 leading-[1.55] tracking-normal">
                {seekerHub.heroSub}
              </p>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={scrollToAllJobs}
                  className={`btn-accent min-h-[48px] px-6 ${neTextClass}`}
                >
                  <span>{seekerHub.browseBtn}</span>
                  <ArrowDown size={20} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
                </button>
              </div>
            </div>

            <Link
              to="/kaam/employer"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                setRole('employer');
                navigate('/kaam/employer');
              }}
              className="inline-flex items-center self-start sm:self-end min-h-[48px] -my-2 text-sm sm:text-base font-semibold text-white/95 hover:text-white underline underline-offset-4 shrink-0 rounded focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-4"
            >
              <span className={neTextClass}>{seekerHub.switchToEmployer}</span>
            </Link>
          </div>
        </section>

        {/* 2. Account Strip */}
        <KaamAccountStrip hasWorkerProfile={false} lang={lang} />

        {/* 3. Photo Category Row */}
        <KaamPhotoCategoryRow stats={categoryStats} lang={lang} />

        {/* 4. All Kaam Jobs */}
        <KaamJobsListSection jobs={jobs} todayAd={todayAd} lang={lang} />

        {/* 5. Trust Block */}
        <section className="rounded-2xl border border-primary-line bg-surface px-4 py-3 sm:px-5">
          <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-muted text-center">
            <ShieldCheck size={20} strokeWidth={1.75} className="text-primary shrink-0" aria-hidden="true" />
            <span className={`font-medium text-ink ${neTextClass}`}>{seekerHub.trustLine}</span>
            <Link
              to="/safety"
              className={`inline-flex items-center min-h-[48px] px-1 font-semibold text-primary-text hover:underline focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 ${neTextClass}`}
            >
              {seekerHub.reportLink}
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
