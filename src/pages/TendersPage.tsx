import { useState, useMemo, useEffect } from 'react';
import { FileSpreadsheet, Search, RotateCcw } from 'lucide-react';
import type { PaginationMeta, Tender } from '../types/portal';
import { TENDER_SECTORS, NEPAL_DISTRICTS } from '../types/portal';
import { useRouter } from '../lib/router';
import { isTenderClosingSoon, isTenderClosed } from '../lib/bsDate';
import { TENDERS_PAGE_INTRO } from '../lib/landingData';
import {
  SITE_COPY,
  formatStatNumber,
  translateLocation,
  translateTenderSector,
  useSiteLanguage,
} from '../lib/i18n';
import { TenderRow } from '../components/TenderRow';
import { PaginationNav } from '../components/PaginationNav';
import { AdSlot } from '../components/AdSlot';
import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';
import { TenderRowSkeletonList } from '../components/ListSkeletons';
import { RevealGridItem } from '../components/MotionPrimitives';
import { LazyIllustration } from '../components/LazyIllustration';

export function TendersPage({
  tenders,
  todayAd,
  ssrPagination,
  hydratedFullData = true,
}: {
  tenders: Tender[];
  todayAd: string;
  ssrPagination?: PaginationMeta;
  hydratedFullData?: boolean;
}) {
  const { search, navigate } = useRouter();
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].tenders;

  const params = useMemo(() => new URLSearchParams(search), [search]);
  const rawPage = Number(params.get('page') || '1');
  const currentPage = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;

  const [q, setQ] = useState(params.get('q') || '');
  const [sector, setSector] = useState(params.get('sector') || '');
  const [location, setLocation] = useState(params.get('location') || '');
  const [onlyClosingSoon, setOnlyClosingSoon] = useState(
    params.get('closing') === 'soon' || params.get('closingSoon') === '1'
  );

  useEffect(() => {
    setQ(params.get('q') || '');
    setSector(params.get('sector') || '');
    setLocation(params.get('location') || '');
    setOnlyClosingSoon(
      params.get('closing') === 'soon' || params.get('closingSoon') === '1'
    );
  }, [params]);

  const syncUrl = (next: {
    q?: string;
    sector?: string;
    location?: string;
    closingSoon?: boolean;
  }) => {
    const p = new URLSearchParams();
    if (next.q?.trim()) p.set('q', next.q.trim());
    if (next.sector) p.set('sector', next.sector);
    if (next.location) p.set('location', next.location);
    if (next.closingSoon) p.set('closing', 'soon');
    const qs = p.toString();
    navigate(qs ? `/tenders?${qs}` : '/tenders', { replace: true });
  };

  const filteredTenders = useMemo(() => {
    const queryLower = q.trim().toLowerCase();
    return tenders
      .filter((t) => {
        if (queryLower) {
          const hay =
            `${t.title} ${t.organization} ${t.sector} ${t.location} ${t.noticeNumber || ''}`.toLowerCase();
          if (!hay.includes(queryLower)) return false;
        }
        if (sector && t.sector !== sector) return false;
        if (location && t.location.toLowerCase() !== location.toLowerCase()) return false;
        if (onlyClosingSoon && !isTenderClosingSoon(t.closingDate, todayAd)) return false;
        return true;
      })
      .sort((a, b) => {
        const aClosed = isTenderClosed(a.closingDate, todayAd) ? 1 : 0;
        const bClosed = isTenderClosed(b.closingDate, todayAd) ? 1 : 0;
        if (aClosed !== bClosed) return aClosed - bClosed;
        return a.closingDate.localeCompare(b.closingDate);
      });
  }, [tenders, q, sector, location, onlyClosingSoon, todayAd]);

  const hasFilters = Boolean(q || sector || location || onlyClosingSoon);
  const pageSize = 20;
  const usingServerSlice = !hydratedFullData && !hasFilters && Boolean(ssrPagination);
  const totalCount = usingServerSlice
    ? (ssrPagination?.totalItems ?? filteredTenders.length)
    : filteredTenders.length;
  const totalPages = usingServerSlice
    ? Math.max(1, ssrPagination?.totalPages ?? 1)
    : Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  const visibleTenders = usingServerSlice
    ? filteredTenders.slice(0, pageSize)
    : filteredTenders.slice((safePage - 1) * pageSize, safePage * pageSize);

  const showSkeletons = !hydratedFullData && tenders.length === 0 && !ssrPagination;

  const handleReset = () => {
    setQ('');
    setSector('');
    setLocation('');
    setOnlyClosingSoon(false);
    navigate('/tenders', { replace: true });
  };

  return (
    <div className="page-container py-8 sm:py-10">
      <PageHeader
        icon={<FileSpreadsheet className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />}
        title={copy.title}
        subtitle={TENDERS_PAGE_INTRO.en}
        nepaliSubtitle={TENDERS_PAGE_INTRO.ne}
        illustration={<LazyIllustration name="tendersHeader" eager />}
        className="mb-7"
      />

      {/* Filters */}
      <div className="ui-card shadow-[0_2px_14px_rgba(30,78,140,0.05)] p-5 mb-8 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 flex items-center gap-2.5 px-3.5 min-h-[44px] rounded-xl bg-[#F8FBFF] border border-[#E2ECF7] focus-within:border-[#4A90D9] focus-within:bg-white transition-colors">
            <Search className="w-4 h-4 text-[#5B6B7E] shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <input
              type="text"
              value={q}
              onChange={(e) => {
                const val = e.target.value;
                setQ(val);
                syncUrl({ q: val, sector, location, closingSoon: onlyClosingSoon });
              }}
              placeholder={copy.searchPlaceholder}
              aria-label={copy.searchAria}
              className="w-full min-w-0 bg-transparent text-sm text-[#1F2A37] placeholder:text-[#5B6B7E] focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={sector}
              onChange={(e) => {
                const val = e.target.value;
                setSector(val);
                syncUrl({ q, sector: val, location, closingSoon: onlyClosingSoon });
              }}
              aria-label={copy.sectorAria}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#F8FBFF] border border-[#E2ECF7] text-sm text-[#1F2A37] focus:outline-none focus:border-[#4A90D9] cursor-pointer"
            >
              <option value="">{copy.allSectors}</option>
              {TENDER_SECTORS.map((s) => (
                <option key={s} value={s}>
                  {translateTenderSector(s, lang)}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={location}
              onChange={(e) => {
                const val = e.target.value;
                setLocation(val);
                syncUrl({ q, sector, location: val, closingSoon: onlyClosingSoon });
              }}
              aria-label={copy.districtAria}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#F8FBFF] border border-[#E2ECF7] text-sm text-[#1F2A37] focus:outline-none focus:border-[#4A90D9] cursor-pointer"
            >
              <option value="">{copy.allDistricts}</option>
              {NEPAL_DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {translateLocation(d, lang)}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2 flex items-center">
            <button
              type="button"
              onClick={() => {
                const next = !onlyClosingSoon;
                setOnlyClosingSoon(next);
                syncUrl({ q, sector, location, closingSoon: next });
              }}
              aria-pressed={onlyClosingSoon}
              className={`w-full min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer border ${
                onlyClosingSoon
                  ? 'bg-[#FEF3DC] border-[#F5A623] text-[#9A5B00]'
                  : 'bg-[#F8FBFF] border-[#E2ECF7] text-[#1F2A37] hover:bg-[#EAF3FC]'
              }`}
            >
              {copy.closingSoonOnly}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs sm:text-sm">
          <p className="text-[#5B6B7E] tabular-nums">
            {lang === 'ne' ? (
              <>
                <span className="font-semibold text-[#1F2A37]">
                  {formatStatNumber(totalCount, lang)}
                </span>{' '}
                {totalCount === 1 ? copy.noticeSingular : copy.noticesPlural} {copy.showingPrefix}
                {totalPages > 1
                  ? ` (${copy.pageLabel} ${formatStatNumber(safePage, lang)} / ${formatStatNumber(totalPages, lang)})`
                  : ''}
              </>
            ) : (
              <>
                {copy.showingPrefix}{' '}
                <span className="font-semibold text-[#1F2A37]">
                  {formatStatNumber(totalCount, lang)}
                </span>{' '}
                {totalCount === 1 ? copy.noticeSingular : copy.noticesPlural}
                {totalPages > 1
                  ? ` (${copy.pageLabel} ${formatStatNumber(safePage, lang)} ${copy.ofWord} ${formatStatNumber(totalPages, lang)})`
                  : ''}
              </>
            )}
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2F73BF] hover:text-[#1E4E8C] active:scale-[0.98] transition-all cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              <span className="link-underline">{copy.resetFilters}</span>
            </button>
          )}
        </div>
      </div>

      {showSkeletons ? (
        <TenderRowSkeletonList count={5} />
      ) : visibleTenders.length === 0 ? (
        hasFilters ? (
          <EmptyState
            variant="search"
            title={copy.noResultsTitle}
            description={copy.noResultsBody}
            actionLabel={copy.clearFilters}
            onAction={handleReset}
          />
        ) : (
          <EmptyState
            variant="tenders"
            title={copy.noOpenTendersTitle}
            description={copy.noOpenTendersBody}
            actionLabel={copy.browseAllJobs}
            actionTo="/jobs"
          />
        )
      ) : (
        <>
          <div className="space-y-4">
            {visibleTenders.map((tender, idx) => {
              const slotNum = (idx + 1) / 8;
              const showFeedAd =
                visibleTenders.length >= 3 && (idx + 1) % 8 === 0 && slotNum <= 3;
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
          {!hasFilters && (
            <PaginationNav basePath="/tenders" currentPage={safePage} totalPages={totalPages} />
          )}
        </>
      )}
    </div>
  );
}
