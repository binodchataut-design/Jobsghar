import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from '../lib/router.tsx';
import { Icon } from './ui/icon';
import { buttonVariants } from './ui/button';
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
          className={buttonVariants({ variant: 'secondary', size: 'compact' })}
        >
          <Icon icon={ChevronLeft} size="sm" />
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
              className={buttonVariants({
                variant: active ? 'primary' : 'secondary',
                size: 'compact',
                className: 'min-w-[44px] tabular-nums',
              })}
            >
              {formatStatNumber(p, lang)}
            </Link>
          </span>
        );
      })}

      {currentPage < totalPages && (
        <Link
          to={buildPaginatedHref(basePath, currentPage + 1, extraQuery)}
          className={buttonVariants({ variant: 'secondary', size: 'compact' })}
        >
          <span>{common.next}</span>
          <Icon icon={ChevronRight} size="sm" />
        </Link>
      )}
    </nav>
  );
}
