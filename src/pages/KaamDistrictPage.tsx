import { useEffect, useMemo } from 'react';
import {
  ArrowRight,
  ChevronRight,
  Flag,
  MapPin,
  ShieldAlert,
  UserPlus,
} from 'lucide-react';
import type { Job, PaginationMeta } from '../types/portal';
import {
  getDistrictStats,
  getJobsFor,
  resolveKaamJobPositions,
  writeSavedKaamDistrictSlug,
} from '../lib/kaamBrowse';
import { getKaamWorkTypeLabel, type KaamWorkTypeKey } from '../lib/kaamWorkTypes';
import { DEFAULT_SITE_SETTINGS } from '../lib/siteDefaults';
import { Link, useRouter } from '../lib/router';
import { SITE_COPY, translateLocation, useSiteLanguage } from '../lib/i18n';
import { JobRow } from '../components/JobRow';
import { PaginationNav } from '../components/PaginationNav';
import { TenderRowSkeletonList } from '../components/ListSkeletons';
import { AdSlot } from '../components/AdSlot';
import { IconPod } from '../components/ui/icon-pod';
import { ICON_TONE_META } from '../lib/iconTones';

const PAGE_SIZE = 20;

export function KaamDistrictPage({
  typeKey,
  districtSlug,
  districtName,
  isOther,
  jobs,
  todayAd,
  currentPage,
  ssrPagination,
  hydratedFullData,
  contactEmail,
  origin,
}: {
  typeKey: KaamWorkTypeKey;
  districtSlug: string;
  districtName: string;
  isOther: boolean;
  jobs: Job[];
  todayAd: string;
  currentPage: number;
  ssrPagination?: PaginationMeta;
  hydratedFullData: boolean;
  contactEmail?: string;
  origin?: string;
}) {
  const { lang } = useSiteLanguage();
  const { pathname } = useRouter();
  const copy = SITE_COPY[lang].kaam;
  const browse = copy.browse;
  const common = SITE_COPY[lang].common;
  const neTextClass = lang === 'ne' ? 'leading-[1.45] tracking-normal' : '';

  // Remember the worker's last opened district for "मेरो जिल्ला" chip on /kaam/:typeKey
  useEffect(() => {
    writeSavedKaamDistrictSlug(districtSlug);
  }, [districtSlug]);

  const workLabel = getKaamWorkTypeLabel(typeKey, lang);
  const districtLabel = isOther
    ? browse.otherDistrictName
    : translateLocation(districtName, lang);

  const matchingJobs = useMemo(
    () => getJobsFor(jobs, typeKey, districtSlug, todayAd),
    [jobs, typeKey, districtSlug, todayAd]
  );

  const totalOpenPositions = useMemo(
    () => matchingJobs.reduce((sum, job) => sum + resolveKaamJobPositions(job), 0),
    [matchingJobs]
  );

  const totalItems = hydratedFullData
    ? matchingJobs.length
    : (ssrPagination?.totalItems ?? matchingJobs.length);
  const totalPages = hydratedFullData
    ? Math.max(1, Math.ceil(totalItems / PAGE_SIZE))
    : Math.max(1, ssrPagination?.totalPages ?? Math.ceil(totalItems / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);

  const visibleJobs =
    hydratedFullData || matchingJobs.length > PAGE_SIZE
      ? matchingJobs.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)
      : matchingJobs.slice(0, PAGE_SIZE);

  const otherDistrictsWithJobs = useMemo(
    () =>
      getDistrictStats(jobs, typeKey, todayAd).filter(
        (d) => d.districtSlug !== districtSlug && d.openPositions > 0
      ),
    [jobs, typeKey, districtSlug, todayAd]
  );

  const isLoading = !hydratedFullData && jobs.length === 0 && !ssrPagination;
  const basePath = `/kaam/${typeKey}/${districtSlug}`;
  const reportEmail = (contactEmail || DEFAULT_SITE_SETTINGS.contactEmail).trim();
  const baseOrigin = (origin || 'https://jobsghar.com').replace(/\/+$/, '');
  const currentPageUrl = `${baseOrigin}${pathname || basePath}`;
  const reportMailto = `mailto:${reportEmail}?subject=${encodeURIComponent(
    copy.safetyReportSubject
  )}&body=${encodeURIComponent(copy.safetyReportBody(currentPageUrl))}`;

  return (
    <div className="page-container py-5 sm:py-8 space-y-6 sm:space-y-8 overflow-x-clip">
      {/* Breadcrumb: काम > {काम} > {जिल्ला} */}
      <nav
        aria-label={common.breadcrumbAria}
        className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-muted min-w-0"
      >
        <Link
          to="/kaam"
          className={`inline-flex items-center min-h-[44px] -my-2 py-2 hover:text-primary-text transition-colors font-medium rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${neTextClass}`}
        >
          {SITE_COPY[lang].nav.kaam}
        </Link>
        <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <Link
          to={`/kaam/${typeKey}`}
          className={`inline-flex items-center min-h-[44px] -my-2 py-2 hover:text-primary-text transition-colors font-medium rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${neTextClass}`}
        >
          {workLabel}
        </Link>
        <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span className={`font-semibold text-primary-text truncate ${neTextClass}`}>
          {districtLabel}
        </span>
      </nav>

      {/* District Page Title */}
      <header className="rounded-2xl border border-primary-line bg-gradient-to-r from-primary-soft via-primary-soft/50 to-surface px-5 py-5 sm:px-7 sm:py-6 space-y-1.5">
        <h1
          className={`font-heading text-xl sm:text-2xl lg:text-3xl font-extrabold text-primary-text ${
            lang === 'ne' ? 'leading-[1.4] tracking-normal' : 'leading-tight'
          }`}
        >
          {browse.districtTitle(districtLabel, workLabel)}
        </h1>
        {totalItems > 0 && (
          <p className={`text-sm font-semibold text-primary tabular-nums ${neTextClass}`}>
            {browse.districtSubtitleCount(
              Math.max(totalOpenPositions, totalItems),
              totalItems
            )}
          </p>
        )}
      </header>

      {/* Matching Field Jobs — Reusing Existing JobRow (business name only, PAN verified, pay first, benefits, Call/WhatsApp reveal) */}
      <section className="space-y-3.5">
        {isLoading ? (
          <TenderRowSkeletonList count={4} />
        ) : visibleJobs.length === 0 ? (
          <div className="rounded-2xl border border-primary-line bg-primary-soft p-6 sm:p-8 text-center space-y-4">
            <p className={`font-heading text-lg sm:text-xl font-bold text-primary-text ${neTextClass}`}>
              {browse.districtEmptyTitle(districtLabel, workLabel)}
            </p>
            <p
              className={`text-sm sm:text-base text-muted max-w-xl mx-auto ${
                lang === 'ne' ? 'leading-[1.6] tracking-normal' : 'leading-relaxed'
              }`}
            >
              {browse.districtEmptyBody}
            </p>
            <div className="flex flex-col sm:flex-row flex-wrap justify-center gap-3 pt-1">
              <Link
                to={`/kaam/${typeKey}`}
                className={`inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-semibold transition-colors ${neTextClass}`}
              >
                <span>{browse.allDistrictsForWorkBtn(workLabel)}</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </Link>
              <Link
                to="/kaam/profile"
                className={`inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-surface border border-primary-line hover:border-primary text-primary-text text-sm font-semibold transition-colors ${neTextClass}`}
              >
                <UserPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{copy.workerProfileHeroBtn}</span>
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-3.5">
            {visibleJobs.map((job) => (
              <JobRow key={job.id} job={job} todayAd={todayAd} featured={job.featured} />
            ))}

            {totalPages > 1 && (
              <PaginationNav
                currentPage={safePage}
                totalPages={totalPages}
                basePath={basePath}
              />
            )}
          </div>
        )}
      </section>

      {/* Same Work in Nearby / Other Districts */}
      <section className="rounded-2xl border border-primary-line bg-primary-soft p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className={`font-heading text-base sm:text-lg font-bold text-primary-text ${neTextClass}`}>
            {browse.nearbyDistrictsHeading(workLabel)}
          </h2>
          <Link
            to={`/kaam/${typeKey}`}
            className={`inline-flex items-center gap-1 min-h-[44px] px-2 text-sm font-semibold text-primary hover:text-primary-text transition-colors ${neTextClass}`}
          >
            <span>{browse.allDistrictsForWorkBtn(workLabel)}</span>
            <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </Link>
        </div>

        {otherDistrictsWithJobs.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
            {otherDistrictsWithJobs.map((dist) => {
              const label = dist.isOther
                ? browse.otherDistrictName
                : translateLocation(dist.districtName, lang);
              return (
                <Link
                  key={dist.districtSlug}
                  to={`/kaam/${typeKey}/${dist.districtSlug}`}
                  className="flex flex-col justify-between gap-1 min-h-[64px] px-3.5 py-2.5 rounded-xl bg-surface border border-primary-line hover:border-primary hover:bg-primary-soft/40 transition-colors min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <span className="flex items-center gap-1.5 text-sm font-bold text-primary-text truncate">
                    <MapPin className="w-3.5 h-3.5 text-[var(--tone-cyan-fg)] shrink-0" aria-hidden="true" />
                    <span className={`truncate ${neTextClass}`}>{label}</span>
                  </span>
                  <span className={`text-xs font-semibold text-muted tabular-nums pl-5 ${neTextClass}`}>
                    {copy.tileOpenCount(dist.openPositions)}
                  </span>
                </Link>
              );
            })}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-primary-line">
          <Link
            to="/kaam"
            className={`inline-flex items-center gap-1.5 min-h-[44px] text-sm font-semibold text-primary-text hover:text-primary transition-colors rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${neTextClass}`}
          >
            <span>{browse.allCategoriesBtn}</span>
            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </Link>
          <Link
            to="/kaam/post"
            className={`inline-flex items-center gap-1.5 min-h-[44px] text-sm font-semibold text-primary hover:text-primary-text transition-colors rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${neTextClass}`}
          >
            <span>{browse.postForEmployerLink}</span>
            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* Subtle Safety Line + Non-blocking Report Link */}
      <div className="rounded-2xl border border-primary-line bg-primary-soft/65 px-4 py-3.5 space-y-1">
        <div className="flex items-start gap-2.5 text-xs sm:text-sm text-ink">
          <IconPod
            size="sm"
            tone={ICON_TONE_META.safety.tone}
            look={ICON_TONE_META.safety.look}
            icon={ShieldAlert}
            className="mt-0.5"
          />
          <p className={lang === 'ne' ? 'leading-[1.55] tracking-normal' : 'leading-relaxed'}>
            {copy.safetyLine}
          </p>
        </div>
        <div className="pl-10">
          <a
            href={reportMailto}
            className={`inline-flex items-center gap-1.5 min-h-[44px] -my-2 py-2 text-xs sm:text-sm font-semibold text-primary-text hover:text-primary underline underline-offset-2 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${neTextClass}`}
          >
            <Flag className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>{copy.safetyReportLink}</span>
          </a>
        </div>
      </div>

      <AdSlot placement="jobs_feed" />
    </div>
  );
}
