import { useState, useMemo, useEffect } from 'react';
import {
  ChevronDown,
  Clock,
  FileSpreadsheet,
  Layers,
  MapPin,
  RotateCcw,
  Search,
  SlidersHorizontal,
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
import { Icon } from '../components/ui/icon';
import { ICON_TONE_META } from '../lib/iconTones';
import { Button } from '../components/ui/button';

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

  const [showFilters, setShowFilters] = useState<boolean | null>(null);
  const filtersOpen = showFilters ?? Boolean(sector || location || onlyClosingSoon);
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
        icon={<Icon icon={FileSpreadsheet} size="lg" />}
        iconTone={ICON_TONE_META.tenders.tone}
        title={copy.title}
        subtitle={TENDERS_PAGE_INTRO[lang]}
        illustration={<LazyIllustration name="tendersHeader" eager />}
        className="mb-7"
      />

      {/* Filters */}
      <div className="relative overflow-hidden rounded-2xl border border-primary-line bg-surface shadow-[0_6px_22px_rgba(0,1,94,0.07)] p-2.5 sm:p-3 mb-6">
        <div className="relative z-10 flex items-center gap-2">
          {/* Search Input */}
          <div
            className={`flex-1 min-w-0 flex items-center gap-2 pl-3 pr-3 min-h-[44px] rounded-xl border transition-all duration-150 motion-reduce:transition-none focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15 focus-within:bg-surface ${
              q.trim()
                ? 'bg-primary-soft border-primary/60 shadow-[0_2px_8px_rgba(0,1,94,0.1)]'
                : 'bg-surface border-primary-line hover:border-primary/45 shadow-[0_1px_3px_rgba(0,1,94,0.04)]'
            }`}
          >
            <Icon icon={Search} size="sm" tone="blue" />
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

          <Button
            type="button"
            variant="secondary"
            size="compact"
            aria-expanded={filtersOpen}
            aria-controls="tender-filters"
            onClick={() => setShowFilters(!filtersOpen)}
            className="shrink-0"
          >
            <Icon icon={SlidersHorizontal} size="sm" />
            <span className="sr-only sm:not-sr-only">{lang === 'ne' ? 'फिल्टर' : 'Filters'}</span>
          </Button>
        </div>

        <div
          id="tender-filters"
          hidden={!filtersOpen}
          className={`relative z-10 ${filtersOpen ? 'grid' : 'hidden'} grid-cols-2 md:grid-cols-12 gap-2 mt-2`}
        >
          {/* Sector Select */}
          <div
            className={`col-span-1 md:col-span-5 relative flex items-center gap-1.5 pl-3 pr-6 min-h-[44px] rounded-xl border transition-all duration-150 motion-reduce:transition-none focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15 ${
              sector
                ? 'bg-primary-soft border-primary/60 shadow-[0_2px_8px_rgba(0,1,94,0.1)]'
                : 'bg-surface border-primary-line hover:border-primary/45 shadow-[0_1px_3px_rgba(0,1,94,0.04)]'
            }`}
          >
            <Icon icon={Layers} size="sm" tone="blue" />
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
            <Icon icon={ChevronDown} size="xs" className="pointer-events-none absolute right-2 text-muted" />
          </div>

          {/* District Select */}
          <div
            className={`col-span-1 md:col-span-4 relative flex items-center gap-1.5 pl-3 pr-6 min-h-[44px] rounded-xl border transition-all duration-150 motion-reduce:transition-none focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15 ${
              location
                ? 'bg-[var(--tone-cyan-bg)] border-[var(--tone-cyan-fg)]/45 shadow-sm'
                : 'bg-surface border-primary-line hover:border-primary/45 shadow-[0_1px_3px_rgba(0,1,94,0.04)]'
            }`}
          >
            <Icon icon={MapPin} size="sm" tone="cyan" />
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
            <Icon icon={ChevronDown} size="xs" className="pointer-events-none absolute right-2 text-muted" />
          </div>

          {/* Closing Soon Toggle */}
          <div className="col-span-2 md:col-span-3 flex items-center">
            <Button
              type="button"
              variant={onlyClosingSoon ? 'toneSoft' : 'secondary'}
              tone={onlyClosingSoon ? 'amber' : undefined}
              size="compact"
              onClick={() => {
                const next = !onlyClosingSoon;
                setOnlyClosingSoon(next);
                syncUrl({ q, sector, location, closingSoon: next });
              }}
              aria-pressed={onlyClosingSoon}
              className="w-full"
              leadingIcon={<Icon icon={Clock} size="sm" tone="amber" />}
            >
              <span className="truncate">{copy.closingSoonOnly}</span>
            </Button>
          </div>
        </div>

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 mt-2 pt-2 border-t border-primary-line px-1 text-xs">
          <p lang={lang === 'ne' ? 'ne' : undefined} className="text-muted tabular-nums">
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
            <Button
              type="button"
              variant="link"
              size="sm"
              onClick={handleReset}
              leadingIcon={<Icon icon={RotateCcw} size="xs" />}
            >
              <span>{copy.resetFilters}</span>
            </Button>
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
            compact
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
