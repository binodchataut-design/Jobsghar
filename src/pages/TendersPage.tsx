import { useState, useMemo, useEffect } from 'react';
import {
  ChevronDown,
  Clock,
  FileSpreadsheet,
  Layers,
  MapPin,
  RotateCcw,
  Search,
} from 'lucide-react';
import type { PaginationMeta, Tender } from '../types/portal';
import { TENDER_SECTORS, NEPAL_DISTRICTS } from '../types/portal';
import { useRouter } from '../lib/router';
import { isTenderClosingSoon, isTenderClosed } from '../lib/bsDate';
import { TENDERS_PAGE_INTRO } from '../lib/tendersLandingContent';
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
import { ICON_TONE_META } from '../lib/iconTones';

export function TendersPage({
  tenders,
  todayAd,
  ssrPagination,
  hydratedFullData = true,
  loadError = false,
  onRetryLoad,
}: {
  tenders: Tender[];
  todayAd: string;
  ssrPagination?: PaginationMeta;
  hydratedFullData?: boolean;
  loadError?: boolean;
  onRetryLoad?: () => void;
}) {
  const { search, navigate } = useRouter();
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].tenders;
  const common = SITE_COPY[lang].common;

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
    <div className="page-atmosphere" data-atmosphere="soft">
      <div className="page-container py-8 sm:py-10">
      <PageHeader
        icon={<FileSpreadsheet className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />}
        iconTone={ICON_TONE_META.tenders.tone as unknown as 'cool'}
        title={copy.title}
        subtitle={TENDERS_PAGE_INTRO[lang]}
        illustration={<LazyIllustration name="tendersHeader" eager />}
        className="mb-7"
      />

      {/* Filters */}
      <div className="relative overflow-hidden rounded-2xl border border-primary-line bg-[linear-gradient(135deg,#FFFFFF_0%,#F6FAFF_62%,#FFFDF7_100%)] dark:bg-none dark:bg-surface shadow-[0_6px_22px_rgba(0,1,94,0.07)] p-2.5 sm:p-3 mb-6">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-[linear-gradient(90deg,#0038A8_0%,var(--color-primary-hover)_52%,#F5A623_100%)]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-8 -top-8 w-28 h-28 rounded-full bg-[var(--tone-amber-bg)]/60"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -left-8 -bottom-8 w-28 h-28 rounded-full bg-primary-tint/50"
        />

        <div className="relative z-10 grid grid-cols-2 md:grid-cols-12 gap-2">
          {/* Search Input */}
          <div
            className={`col-span-2 md:col-span-5 flex items-center gap-2 pl-3 pr-3 min-h-[44px] rounded-xl border transition-all duration-150 motion-reduce:transition-none focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15 focus-within:bg-surface ${
              q.trim()
                ? 'bg-primary-soft border-primary/60 shadow-[0_2px_8px_rgba(0,1,94,0.1)]'
                : 'bg-surface border-primary-line hover:border-primary/45 shadow-[0_1px_3px_rgba(0,1,94,0.04)]'
            }`}
          >
            <Search
              className="w-4 h-4 text-[var(--tone-blue-fg)] shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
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
              className="w-full min-w-0 bg-transparent text-[13px] sm:text-sm text-ink placeholder:text-muted focus:outline-none"
            />
          </div>

          {/* Sector Select */}
          <div
            className={`col-span-1 md:col-span-3 relative flex items-center gap-1.5 pl-3 pr-6 min-h-[44px] rounded-xl border transition-all duration-150 motion-reduce:transition-none focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15 ${
              sector
                ? 'bg-primary-soft border-primary/60 shadow-[0_2px_8px_rgba(0,1,94,0.1)]'
                : 'bg-surface border-primary-line hover:border-primary/45 shadow-[0_1px_3px_rgba(0,1,94,0.04)]'
            }`}
          >
            <Layers
              className="w-4 h-4 text-[var(--tone-blue-fg)] shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <select
              value={sector}
              onChange={(e) => {
                const val = e.target.value;
                setSector(val);
                syncUrl({ q, sector: val, location, closingSoon: onlyClosingSoon });
              }}
              aria-label={copy.sectorAria}
              className="w-full min-w-0 min-h-[44px] appearance-none bg-transparent text-[13px] sm:text-sm font-medium text-ink focus:outline-none cursor-pointer truncate"
            >
              <option value="">{copy.allSectors}</option>
              {TENDER_SECTORS.map((s) => (
                <option key={s} value={s}>
                  {translateTenderSector(s, lang)}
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
            className={`col-span-1 md:col-span-2 relative flex items-center gap-1.5 pl-3 pr-6 min-h-[44px] rounded-xl border transition-all duration-150 motion-reduce:transition-none focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15 ${
              location
                ? 'bg-[var(--tone-cyan-bg)] border-[var(--tone-cyan-fg)]/45 shadow-sm'
                : 'bg-surface border-primary-line hover:border-primary/45 shadow-[0_1px_3px_rgba(0,1,94,0.04)]'
            }`}
          >
            <MapPin
              className="w-4 h-4 text-[var(--tone-cyan-fg)] shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <select
              value={location}
              onChange={(e) => {
                const val = e.target.value;
                setLocation(val);
                syncUrl({ q, sector, location: val, closingSoon: onlyClosingSoon });
              }}
              aria-label={copy.districtAria}
              className="w-full min-w-0 min-h-[44px] appearance-none bg-transparent text-[13px] sm:text-sm font-medium text-ink focus:outline-none cursor-pointer truncate"
            >
              <option value="">{copy.allDistricts}</option>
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

          {/* Closing Soon Toggle */}
          <div className="col-span-2 md:col-span-2 flex items-center">
            <button
              type="button"
              onClick={() => {
                const next = !onlyClosingSoon;
                setOnlyClosingSoon(next);
                syncUrl({ q, sector, location, closingSoon: next });
              }}
              aria-pressed={onlyClosingSoon}
              className={`w-full min-h-[44px] px-2.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all duration-150 motion-reduce:transition-none active:scale-[0.98] cursor-pointer border ${
                onlyClosingSoon
                  ? 'bg-[var(--tone-amber-bg)] border-[var(--tone-amber-fg)]/45 text-[var(--tone-amber-fg)] shadow-sm'
                  : 'bg-surface border-primary-line text-ink hover:border-[var(--tone-amber-fg)]/50 hover:bg-[var(--tone-amber-bg)]/45 shadow-[0_1px_3px_rgba(0,1,94,0.04)]'
              }`}
            >
              <Clock
                className="w-3.5 h-3.5 shrink-0 text-[var(--tone-amber-fg)]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span className="truncate">{copy.closingSoonOnly}</span>
            </button>
          </div>
        </div>

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 mt-2 pt-2 border-t border-primary-line px-1 text-xs">
          <p className="text-muted tabular-nums">
            {lang === 'ne' ? (
              <>
                <span className="font-semibold text-ink">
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
                <span className="font-semibold text-ink">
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
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:text-primary-text active:scale-[0.98] transition-all motion-reduce:transition-none cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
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
        ) : loadError ? (
          <EmptyState
            variant="tenders"
            title={common.loadErrorTitle}
            description={common.loadErrorBody}
            actionLabel={common.retryLoadBtn}
            onAction={onRetryLoad}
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
    </div>
  );
}
