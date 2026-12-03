import { ChevronRight, FileSpreadsheet, ArrowRight, Briefcase } from 'lucide-react';
import type { FacetCounts, PaginationMeta, Tender } from '../types/portal.ts';
import { Link } from '../lib/router.tsx';
import { isTenderClosed } from '../lib/bsDate.ts';
import {
  TENDER_SECTOR_INTROS,
  getRelatedTenderSectors,
  getTopLocationDistricts,
  districtToSlug,
  slugToTenderSector,
  tenderSectorToSlug,
} from '../lib/landingData.ts';
import { TenderRow } from '../components/TenderRow.tsx';
import { PaginationNav } from '../components/PaginationNav.tsx';
import { AdSlot } from '../components/AdSlot.tsx';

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
  const sector = slugToTenderSector(slug);

  if (!sector) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center space-y-4">
        <h1 className="font-heading text-3xl font-bold text-[#1E4E8C]">Tender Sector Not Found</h1>
        <p className="text-sm text-[#5B6B7E]">
          The procurement sector you are looking for does not exist on JobsGhar.
        </p>
        <div className="pt-2 flex flex-wrap justify-center gap-3">
          <Link
            to="/tenders"
            className="px-5 py-2.5 rounded-xl bg-[#2F73BF] text-white text-sm font-semibold hover:bg-[#1E4E8C] transition-colors"
          >
            Browse All Tenders
          </Link>
          <Link
            to="/"
            className="px-5 py-2.5 rounded-xl bg-[#EAF3FC] text-[#1E4E8C] text-sm font-semibold hover:bg-[#D7E9FA] transition-colors"
          >
            Go Home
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

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-[#5B6B7E]">
        <Link to="/" className="hover:text-[#1E4E8C] transition-colors">
          Home
        </Link>
        <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <Link to="/tenders" className="hover:text-[#1E4E8C] transition-colors">
          Tenders
        </Link>
        <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span className="font-medium text-[#1E4E8C]">{sector}</span>
      </nav>

      <header className="bg-gradient-to-b from-[#EAF3FC] to-[#F7FBFF] rounded-3xl border border-[#DCE8F6] p-6 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E4E8C] bg-white px-3 py-1 rounded-lg border border-[#DCE8F6] tabular-nums">
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#2F73BF]" />
            <span>
              {totalOpenCount} open {totalOpenCount === 1 ? 'tender' : 'tenders'}
            </span>
          </span>

          <Link
            to="/blog/how-to-find-and-read-tender-notices-in-nepal-egp-basics"
            className="text-xs font-semibold text-[#1E4E8C] hover:text-[#2F73BF] underline underline-offset-2"
          >
            Guide: How to read Nepal e-GP tenders
          </Link>
        </div>

        <h1 className="font-heading text-2xl sm:text-3xl lg:text-4xl font-bold text-[#1E4E8C] leading-tight">
          {sector} tenders in Nepal
        </h1>

        <p className="text-sm sm:text-base text-[#1F2A37]/85 leading-relaxed max-w-4xl">
          {TENDER_SECTOR_INTROS[sector]}
        </p>
      </header>

      {totalOpenCount === 0 || visibleTenders.length === 0 ? (
        <section className="bg-white rounded-3xl border border-[#E2ECF7] p-8 sm:p-10 space-y-5">
          <div className="space-y-2 max-w-2xl">
            <h2 className="font-heading text-xl sm:text-2xl font-bold text-[#1F2A37]">
              No active {sector} tender notices right now
            </h2>
            <p className="text-sm sm:text-base text-[#5B6B7E] leading-relaxed">
              Notices automatically close once their submission cutoff passes. Browse other active
              procurement sectors below or check all current Nepal tenders.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              to="/tenders"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2F73BF] hover:bg-[#1E4E8C] text-white text-sm font-semibold transition-colors"
            >
              <span>Browse all tenders</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/jobs"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#EAF3FC] hover:bg-[#D7E9FA] text-[#1E4E8C] text-sm font-semibold transition-colors"
            >
              <Briefcase className="w-4 h-4" />
              <span>Browse open jobs</span>
            </Link>
          </div>
        </section>
      ) : (
        <section className="space-y-4">
          <div className="flex items-center justify-between text-xs sm:text-sm text-[#5B6B7E]">
            <p className="tabular-nums">
              Showing page <span className="font-semibold text-[#1F2A37]">{safePage}</span> of{' '}
              <span className="font-semibold text-[#1F2A37]">{totalPages}</span> ({totalOpenCount}{' '}
              open {totalOpenCount === 1 ? 'notice' : 'notices'})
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
                  <TenderRow tender={tender} todayAd={todayAd} />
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
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
        <div className="bg-white rounded-2xl border border-[#E2ECF7] p-6 space-y-4">
          <h2 className="font-heading text-lg font-bold text-[#1E4E8C]">
            Other tender sectors in Nepal
          </h2>
          <div className="flex flex-wrap gap-2">
            {relatedSectors.map((sec) => {
              const count = facetCounts?.tenderSectors[sec];
              return (
                <Link
                  key={sec}
                  to={`/tenders/sector/${tenderSectorToSlug(sec)}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F4F8FD] hover:bg-[#EAF3FC] border border-[#DCE8F6] text-xs sm:text-sm font-medium text-[#1E4E8C] transition-colors"
                >
                  <span>{sec}</span>
                  {typeof count === 'number' && count > 0 && (
                    <span className="text-xs text-[#2F73BF] tabular-nums">({count})</span>
                  )}
                </Link>
              );
            })}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E2ECF7] p-6 space-y-4">
          <h2 className="font-heading text-lg font-bold text-[#1E4E8C]">
            Explore jobs in key Nepal districts
          </h2>
          <div className="flex flex-wrap gap-2">
            {activeDistricts.map((d) => (
              <Link
                key={d.district}
                to={`/jobs/location/${districtToSlug(d.district)}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F4F8FD] hover:bg-[#EAF3FC] border border-[#DCE8F6] text-xs sm:text-sm font-medium text-[#1E4E8C] transition-colors"
              >
                <span>{d.district}</span>
                {d.count > 0 && (
                  <span className="text-xs text-[#2F73BF] tabular-nums">({d.count})</span>
                )}
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
