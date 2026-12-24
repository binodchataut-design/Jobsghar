import { ChevronRight, FileSpreadsheet, ArrowRight, Briefcase, MapPin } from 'lucide-react';
import type { FacetCounts, PaginationMeta, Tender } from '../types/portal.ts';
import { Link } from '../lib/router.tsx';
import { isTenderClosed } from '../lib/bsDate.ts';
import {
  TENDER_SECTOR_INTROS,
  TENDER_SECTOR_NEPALI_INTROS,
  getRelatedTenderSectors,
} from '../lib/tendersLandingContent.ts';
import {
  getTopLocationDistricts,
  districtToSlug,
  slugToTenderSector,
  tenderSectorToSlug,
} from '../lib/landingData.ts';
import {
  SITE_COPY,
  formatStatNumber,
  translateLocation,
  translateTenderSector,
  useSiteLanguage,
} from '../lib/i18n';
import { TenderSectorIcon } from '../lib/domainIcons';
import { TenderRow } from '../components/TenderRow.tsx';
import { PaginationNav } from '../components/PaginationNav.tsx';
import { AdSlot } from '../components/AdSlot.tsx';
import { PageHeader } from '../components/PageHeader';
import { RevealGridItem, RevealSection } from '../components/MotionPrimitives';
import { LazyIllustration } from '../components/LazyIllustration';
import { getTenderSectorBadgeTone } from '../components/IconBadge';
import { Icon } from '../components/ui/icon';
import { resolvePodTone } from '../lib/iconTones';
import { buttonVariants } from '../components/ui/button';

export function TendersSectorPage({
  slug,
  tenders,
  todayAd,
  facetCounts,
  currentPage,
  ssrPagination,
  hydratedFullData,
}: {
  slug: string;
  tenders: Tender[];
  todayAd: string;
  facetCounts?: FacetCounts;
  currentPage: number;
  ssrPagination?: PaginationMeta;
  hydratedFullData: boolean;
}) {
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].tendersSector;
  const common = SITE_COPY[lang].common;
  const notFoundCopy = SITE_COPY[lang].notFound;

  const sector = slugToTenderSector(slug);

  if (!sector) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 sm:py-20 text-center space-y-4">
        <LazyIllustration name="notFound" eager />
        <h1 className="page-title">{copy.notFoundTitle}</h1>
        <p className="muted-text">{copy.notFoundBody}</p>
        <div className="pt-2 flex flex-wrap justify-center gap-3">
          <Link to="/tenders" className={buttonVariants({ variant: 'primary' })}>
            {notFoundCopy.browseAllTenders}
          </Link>
          <Link to="/" className={buttonVariants({ variant: 'secondary' })}>
            {notFoundCopy.goHome}
          </Link>
        </div>
      </div>
    );
  }

  const pageSize = 20;
  const openTenders = tenders
    .filter((t) => {
      if (t.status !== 'published') return false;
      if (isTenderClosed(t.closingDate, todayAd)) return false;
      return t.sector === sector;
    })
    .sort((a, b) => a.closingDate.localeCompare(b.closingDate));

  const facetOpenCount = facetCounts?.tenderSectors[sector];
  const totalOpenCount = hydratedFullData
    ? openTenders.length
    : (ssrPagination?.totalItems ?? facetOpenCount ?? openTenders.length);

  const totalPages = hydratedFullData
    ? Math.max(1, Math.ceil(totalOpenCount / pageSize))
    : Math.max(1, ssrPagination?.totalPages ?? Math.ceil(totalOpenCount / pageSize));

  const safePage = Math.min(Math.max(1, currentPage), totalPages);

  const visibleTenders = hydratedFullData
    ? openTenders.slice((safePage - 1) * pageSize, safePage * pageSize)
    : openTenders.slice(0, pageSize);

  const basePath = `/tenders/sector/${tenderSectorToSlug(sector)}`;
  const relatedSectors = getRelatedTenderSectors(sector);
  const activeDistricts = getTopLocationDistricts(facetCounts?.jobDistricts || {}, 6);
  const displaySector = translateTenderSector(sector, lang);
  const sectorTone = resolvePodTone(getTenderSectorBadgeTone(sector)).tone;

  return (
    <div className="page-container py-8 sm:py-10 space-y-8">
      <nav
        aria-label={common.breadcrumbAria}
        lang={lang === 'ne' ? 'ne' : undefined}
        className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-muted"
      >
        <Link to="/" className="inline-flex items-center min-h-[44px] -my-2 py-2 hover:text-primary-text transition-colors">
          {common.home}
        </Link>
        <Icon icon={ChevronRight} size="sm" />
        <Link to="/tenders" className="inline-flex items-center min-h-[44px] -my-2 py-2 hover:text-primary-text transition-colors">
          {common.tenders}
        </Link>
        <Icon icon={ChevronRight} size="sm" />
        <span className="font-medium text-primary-text">{displaySector}</span>
      </nav>

      <PageHeader
        iconTone={sectorTone}
        icon={<TenderSectorIcon sector={sector} size={24} className="!text-current" />}
        topBar={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-text bg-surface px-3 py-1 rounded-lg border border-primary-line tabular-nums">
              <Icon icon={FileSpreadsheet} size="sm" tone="green" />
              <span>
                {formatStatNumber(totalOpenCount, lang)}{' '}
                {totalOpenCount === 1 ? copy.openTenderSingular : copy.openTendersPlural}
              </span>
            </span>

            <Link
              to="/blog/how-to-find-and-read-tender-notices-in-nepal-egp-basics"
              className="text-xs font-semibold text-primary-text hover:text-primary link-underline"
            >
              {copy.egpGuideLink}
            </Link>
          </div>
        }
        title={`${displaySector} ${copy.headingSuffix}`}
        subtitle={
          lang === 'ne' ? TENDER_SECTOR_NEPALI_INTROS[sector] : TENDER_SECTOR_INTROS[sector]
        }
      />

      {totalOpenCount === 0 || visibleTenders.length === 0 ? (
        <section className="ui-card p-8 sm:p-10 space-y-5">
          <div className="space-y-2 max-w-2xl">
            <h2 className="section-title">
              {`${copy.noActivePrefix} ${displaySector} ${copy.noActiveSuffix}`}
            </h2>
            <p className="muted-text leading-relaxed">{copy.noActiveBody}</p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link to="/tenders" className={buttonVariants({ variant: 'primary' })}>
              <span>{copy.browseAllTenders}</span>
              <Icon icon={ArrowRight} size="sm" />
            </Link>
            <Link to="/jobs" className={buttonVariants({ variant: 'secondary' })}>
              <Icon icon={Briefcase} size="sm" />
              <span>{copy.browseOpenJobs}</span>
            </Link>
          </div>
        </section>
      ) : (
        <section className="space-y-4">
          <div className="flex items-center justify-between text-xs sm:text-sm text-muted">
            <p className="tabular-nums">
              {copy.showingPage}{' '}
              <span className="font-semibold text-ink">
                {formatStatNumber(safePage, lang)}
              </span>{' '}
              {lang === 'ne' ? '/' : copy.of}{' '}
              <span className="font-semibold text-ink">
                {formatStatNumber(totalPages, lang)}
              </span>{' '}
              ({formatStatNumber(totalOpenCount, lang)}{' '}
              {totalOpenCount === 1 ? copy.openNoticeSingular : copy.openNoticesPlural})
            </p>
          </div>

          <div className="space-y-4">
            {visibleTenders.map((tender, idx) => {
              const slotNum = (idx + 1) / 8;
              const showFeedAd =
                totalOpenCount >= 3 &&
                visibleTenders.length >= 3 &&
                (idx + 1) % 8 === 0 &&
                slotNum <= 3;
              return (
                <div key={tender.id} className="space-y-4">
                  <RevealGridItem index={idx}>
                    <TenderRow tender={tender} todayAd={todayAd} />
                  </RevealGridItem>
                  {showFeedAd && <AdSlot placement="tenders_feed" />}
                </div>
              );
            })}
          </div>

          <PaginationNav
            basePath={basePath}
            currentPage={safePage}
            totalPages={totalPages}
          />
        </section>
      )}

      {/* Related Tender Sectors & Popular Districts */}
      <RevealSection>
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
          <div className="ui-card p-6 space-y-4">
            <h2 className="card-title text-primary-text">{copy.otherSectorsTitle}</h2>
            <div className="flex flex-wrap gap-2">
              {relatedSectors.map((sec) => {
                const count = facetCounts?.tenderSectors[sec];
                return (
                  <Link
                    key={sec}
                    to={`/tenders/sector/${tenderSectorToSlug(sec)}`}
                    className="group inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary-soft hover:bg-primary-soft border border-primary-line hover:border-primary/60 text-xs sm:text-sm font-medium text-primary-text transition-all"
                  >
                    <TenderSectorIcon
                      sector={sec}
                      size={16}
                      className="transition-transform duration-200 group-hover:translate-x-0.5"
                    />
                    <span>{translateTenderSector(sec, lang)}</span>
                    {typeof count === 'number' && count > 0 && (
                      <span className="text-xs text-primary tabular-nums">
                        ({formatStatNumber(count, lang)})
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="ui-card p-6 space-y-4">
            <h2 className="card-title text-primary-text">{copy.exploreDistrictsTitle}</h2>
            <div className="flex flex-wrap gap-2">
              {activeDistricts.map((d) => (
                <Link
                  key={d.district}
                  to={`/jobs/location/${districtToSlug(d.district)}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary-soft hover:bg-primary-soft border border-primary-line hover:border-primary/60 text-xs sm:text-sm font-medium text-primary-text transition-all"
                >
                  <Icon icon={MapPin} size="sm" tone="cyan" />
                  <span>{translateLocation(d.district, lang)}</span>
                  {d.count > 0 && (
                    <span className="text-xs text-primary tabular-nums">
                      ({formatStatNumber(d.count, lang)})
                    </span>
                  )}
                </Link>
              ))}
            </div>
          </div>
        </section>
      </RevealSection>
    </div>
  );
}
