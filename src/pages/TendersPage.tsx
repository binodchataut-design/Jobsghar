import { useState, useMemo } from 'react';
import { Search, RotateCcw } from 'lucide-react';
import type { PaginationMeta, Tender } from '../types/portal';
import { TENDER_SECTORS, NEPAL_DISTRICTS } from '../types/portal';
import { useRouter } from '../lib/router';
import { isTenderClosingSoon, isTenderClosed } from '../lib/bsDate';
import { TenderRow } from '../components/TenderRow';
import { PaginationNav } from '../components/PaginationNav';
import { AdSlot } from '../components/AdSlot';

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
  const { search } = useRouter();
  const params = useMemo(() => new URLSearchParams(search), [search]);
  const rawPage = Number(params.get('page') || '1');
  const currentPage = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;

  const [q, setQ] = useState('');
  const [sector, setSector] = useState('');
  const [location, setLocation] = useState('');
  const [onlyClosingSoon, setOnlyClosingSoon] = useState(false);

  const filteredTenders = useMemo(() => {
    const queryLower = q.trim().toLowerCase();
    return tenders
      .filter((t) => {
        if (queryLower) {
          const hay = `${t.title} ${t.organization} ${t.sector} ${t.location} ${t.noticeNumber || ''}`.toLowerCase();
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
  const totalCount = usingServerSlice ? (ssrPagination?.totalItems ?? filteredTenders.length) : filteredTenders.length;
  const totalPages = usingServerSlice
    ? Math.max(1, ssrPagination?.totalPages ?? 1)
    : Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  const visibleTenders = usingServerSlice
    ? filteredTenders.slice(0, pageSize)
    : filteredTenders.slice((safePage - 1) * pageSize, safePage * pageSize);

  const handleReset = () => {
    setQ('');
    setSector('');
    setLocation('');
    setOnlyClosingSoon(false);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
      <div className="mb-8 space-y-2">
        <h1 className="font-heading text-3xl sm:text-4xl font-bold text-[#1E4E8C]">
          Tenders in Nepal
        </h1>
        <p className="text-sm sm:text-base text-[#6B7A8C]">
          Procurement notices with published and closing dates in both AD and Bikram Sambat (BS).
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-[#E2ECF7] shadow-[0_2px_14px_rgba(30,78,140,0.05)] p-5 mb-8 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] focus-within:border-[#4A90D9] focus-within:bg-white">
            <Search className="w-4 h-4 text-[#6B7A8C] shrink-0" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search tender title, organization, or notice no..."
              aria-label="Search tenders"
              className="w-full bg-transparent text-sm text-[#1F2A37] placeholder:text-[#6B7A8C] focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={sector}
              onChange={(e) => setSector(e.target.value)}
              aria-label="Filter by sector"
              className="w-full px-3 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm text-[#1F2A37] focus:outline-none focus:border-[#4A90D9]"
            >
              <option value="">All Sectors</option>
              {TENDER_SECTORS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              aria-label="Filter by district"
              className="w-full px-3 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm text-[#1F2A37] focus:outline-none focus:border-[#4A90D9]"
            >
              <option value="">All Districts</option>
              {NEPAL_DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2 flex items-center">
            <button
              type="button"
              onClick={() => setOnlyClosingSoon((prev) => !prev)}
              aria-pressed={onlyClosingSoon}
              className={`w-full px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer border ${
                onlyClosingSoon
                  ? 'bg-[#FEF3DC] border-[#F5A623] text-[#9A5B00]'
                  : 'bg-[#F8FBFF] border-[#DCE8F6] text-[#1F2A37] hover:bg-[#EAF3FC]'
              }`}
            >
              Closing Soon Only
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs sm:text-sm">
          <p className="text-[#6B7A8C] tabular-nums">
            Showing <span className="font-semibold text-[#1F2A37]">{totalCount}</span>{' '}
            {totalCount === 1 ? 'tender notice' : 'tender notices'}
            {totalPages > 1 ? ` (page ${safePage} of ${totalPages})` : ''}
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4A90D9] hover:text-[#1E4E8C] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset filters
            </button>
          )}
        </div>
      </div>

      {visibleTenders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E2ECF7] p-12 text-center space-y-4">
          <p className="font-heading text-lg font-semibold text-[#1F2A37]">
            No matching tender notices found
          </p>
          <p className="text-sm text-[#6B7A8C]">
            Try clearing your filters or searching with broader keywords.
          </p>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#4A90D9] hover:bg-[#1E4E8C] text-white text-sm font-semibold cursor-pointer transition-colors"
          >
            Show all tenders
          </button>
        </div>
      ) : (
        <>
          <div className="space-y-4">
            {visibleTenders.map((tender, idx) => {
              const slotNum = (idx + 1) / 8;
              const showFeedAd =
                visibleTenders.length >= 3 && (idx + 1) % 8 === 0 && slotNum <= 3;
              return (
                <div key={tender.id} className="space-y-4">
                  <TenderRow tender={tender} todayAd={todayAd} />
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
