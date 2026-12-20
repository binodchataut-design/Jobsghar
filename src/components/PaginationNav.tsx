import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from '../lib/router.tsx';
import { SITE_COPY, formatStatNumber, useSiteLanguage } from '../lib/i18n';

export function buildPaginatedHref(
  basePath: string,
  page: number,
  extraQuery?: URLSearchParams | string
): string {
  const params =
    typeof extraQuery === 'string'
      ? new URLSearchParams(extraQuery)
      : new URLSearchParams(extraQuery ? extraQuery.toString() : '');

  if (page <= 1) {
    params.delete('page');
  } else {
    params.set('page', String(page));
  }
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

export function PaginationNav({
  basePath,
  currentPage,
  totalPages,
  extraQuery,
}: {
  basePath: string;
  currentPage: number;
  totalPages: number;
  extraQuery?: URLSearchParams | string;
}) {
  const { lang } = useSiteLanguage();
  const common = SITE_COPY[lang].common;

  if (totalPages <= 1) return null;

  const pages: number[] = [];
  const start = Math.max(1, currentPage - 2);
  const end = Math.min(totalPages, currentPage + 2);
  if (start > 1) pages.push(1);
  for (let p = start; p <= end; p++) {
    pages.push(p);
  }
  if (end < totalPages) pages.push(totalPages);

  return (
    <nav
      aria-label={common.paginationAria}
      className="pt-6 flex flex-wrap items-center justify-center gap-2"
    >
      {currentPage > 1 && (
        <Link
          to={buildPaginatedHref(basePath, currentPage - 1, extraQuery)}
          className="inline-flex items-center gap-1 min-h-[40px] px-3.5 py-2 rounded-xl border border-primary-line bg-surface hover:bg-primary-soft text-xs sm:text-sm font-semibold text-primary-text transition-colors"
        >
          <ChevronLeft className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          <span>{common.previous}</span>
        </Link>
      )}

      {pages.map((p, idx) => {
        const prevPage = idx > 0 ? pages[idx - 1] : null;
        const showEllipsis = prevPage !== null && p - prevPage > 1;
        const active = p === currentPage;
        return (
          <span key={p} className="inline-flex items-center gap-2">
            {showEllipsis && (
              <span className="px-1 text-sm text-muted" aria-hidden="true">
                …
              </span>
            )}
            <Link
              to={buildPaginatedHref(basePath, p, extraQuery)}
              ariaCurrent={active ? 'page' : undefined}
              className={`min-w-[40px] h-10 px-3 inline-flex items-center justify-center rounded-xl text-xs sm:text-sm font-semibold tabular-nums transition-colors ${
                active
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'border border-primary-line bg-surface hover:bg-primary-soft text-primary-text'
              }`}
            >
              {formatStatNumber(p, lang)}
            </Link>
          </span>
        );
      })}

      {currentPage < totalPages && (
        <Link
          to={buildPaginatedHref(basePath, currentPage + 1, extraQuery)}
          className="inline-flex items-center gap-1 min-h-[40px] px-3.5 py-2 rounded-xl border border-primary-line bg-surface hover:bg-primary-soft text-xs sm:text-sm font-semibold text-primary-text transition-colors"
        >
          <span>{common.next}</span>
          <ChevronRight className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
        </Link>
      )}
    </nav>
  );
}
