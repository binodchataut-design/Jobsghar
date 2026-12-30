import { useMemo } from 'react';
import { ArrowDown, ChevronRight, ShieldCheck } from 'lucide-react';
import type { Job, PaginationMeta } from '../types/portal';
import { getCategoryStats } from '../lib/kaamBrowse';
import { Link, useRouter } from '../lib/router';
import { SITE_COPY, useSiteLanguage } from '../lib/i18n';
import { useKaamRole } from '../components/kaam/KaamRoleChooser';
import { KaamAccountStrip } from '../components/kaam/KaamAccountStrip';
import { KaamHero } from '../components/kaam/KaamHero';
import { KaamPhotoCategoryRow } from '../components/kaam/KaamPhotoCategoryRow';
import { KaamJobsListSection } from '../components/kaam/KaamJobsListSection';
import { ToneIcon } from '../components/kaam/ToneIcon';
import { Icon } from '../components/ui/icon';
import { Button } from '../components/ui/button';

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
          <Icon icon={ChevronRight} size="sm" />
          <span className={`font-semibold text-primary-text ${neTextClass}`}>
            {SITE_COPY[lang].nav.kaam}
          </span>
        </nav>

        {/* 1. Navy Hero with Dhaka Weave + Seeker Warm Glow */}
        <KaamHero
          variant="seeker"
          eyebrow={copy.eyebrow}
          titleNe={seekerHub.heroTitleNe}
          titleEn={seekerHub.heroTitleEn}
          subtitle={seekerHub.heroSub}
          action={
            <Button
              type="button"
              variant="finish"
              size="lg"
              onClick={scrollToAllJobs}
              className={`w-full sm:w-auto ${neTextClass}`}
            >
              <span>{seekerHub.browseBtn}</span>
              <Icon icon={ArrowDown} size="md" />
            </Button>
          }
          switchLink={{
            to: '/kaam/employer',
            label: seekerHub.switchToEmployer,
            onClick: (e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              setRole('employer');
              navigate('/kaam/employer');
            },
          }}
        />

        {/* 3. Photo Category Row */}
        <KaamPhotoCategoryRow stats={categoryStats} lang={lang} />

        {/* 4. All Kaam Jobs */}
        <KaamJobsListSection jobs={jobs} todayAd={todayAd} lang={lang} />

        {/* Account box sits after the jobs: browsing never needs a login */}
        <KaamAccountStrip hasWorkerProfile={false} lang={lang} />

        {/* 5. Trust Block */}
        <section className="rounded-2xl border border-primary-line bg-surface px-4 py-3 sm:px-5">
          <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-muted text-center">
            <ToneIcon tone="rose" size="xs" icon={ShieldCheck} />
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
