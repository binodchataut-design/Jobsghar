import { MapPin, Building2, ArrowRight, Calendar } from 'lucide-react';
import type { Tender } from '../types/portal';
import { Link } from '../lib/router';
import { isTenderClosingSoon, isTenderClosed } from '../lib/bsDate';
import {
  SITE_COPY,
  formatLocalizedDualDate,
  translateLocation,
  translateTenderSector,
  useSiteLanguage,
} from '../lib/i18n';
import { TenderSectorIcon } from '../lib/domainIcons';
import { IconBadge, getTenderSectorBadgeTone } from './IconBadge';

export function TenderRow({ tender, todayAd }: { tender: Tender; todayAd: string }) {
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].tenderRow;

  const closingSoon = isTenderClosingSoon(tender.closingDate, todayAd);
  const closed = isTenderClosed(tender.closingDate, todayAd);
  const pub = formatLocalizedDualDate(tender.publishedDate, lang);
  const close = formatLocalizedDualDate(tender.closingDate, lang);

  return (
    <Link
      to={`/tenders/${tender.slug}`}
      className="group block bg-white rounded-2xl p-5 sm:p-6 border border-[#E2ECF7] shadow-[0_1px_4px_rgba(30,78,140,0.04)] hover:shadow-[0_10px_28px_rgba(30,78,140,0.11)] hover:border-primary hover:-translate-y-[3px] active:scale-[0.995] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0 flex-1">
          <IconBadge
            size="sm"
            tone={getTenderSectorBadgeTone(tender.sector)}
            className="hidden sm:inline-flex mt-0.5"
          >
            <TenderSectorIcon sector={tender.sector} size={24} />
          </IconBadge>

          <div className="space-y-2 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
              <span className="inline-flex items-center gap-1.5 font-medium text-primary-dark">
                <TenderSectorIcon sector={tender.sector} size={16} className="sm:hidden" />
                <span>{translateTenderSector(tender.sector, lang)}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-4 h-4 text-primary shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>{translateLocation(tender.location, lang)}</span>
              </span>
              {tender.noticeNumber && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {copy.noticePrefix} {tender.noticeNumber}
                  </span>
                </>
              )}
            </div>

            <h3 className="card-title group-hover:text-primary-dark transition-colors">
              {tender.title}
            </h3>

            <p className="inline-flex items-center gap-1.5 text-sm text-primary font-medium">
              <Building2 className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{tender.organization}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end justify-between gap-3 shrink-0 border-t lg:border-t-0 pt-3 lg:pt-0 border-[#E2ECF7]">
          <div className="flex items-center gap-2">
            {closed ? (
              <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-rose-50 text-rose-700">
                {copy.closed}
              </span>
            ) : closingSoon ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-[#FEF3DC] text-[#9A5B00]">
                <span
                  aria-hidden="true"
                  className="closing-soon-dot w-1.5 h-1.5 rounded-full bg-[#9A5B00] shrink-0"
                />
                <span>{copy.closingSoon}</span>
              </span>
            ) : null}
          </div>

          <div className="text-xs sm:text-right space-y-1 tabular-nums">
            <p className="text-muted">
              {copy.published}{' '}
              <span className="text-[#1F2A37] font-medium">{pub.primary}</span>
              {pub.secondary ? <span className="text-muted"> ({pub.secondary})</span> : null}
            </p>
            <p className="inline-flex items-center gap-1 text-muted">
              <Calendar className="w-4 h-4 text-primary shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>
                {copy.closing}{' '}
                <span className="text-primary-dark font-semibold">{close.primary}</span>
                {close.secondary ? (
                  <span className="text-primary font-medium"> ({close.secondary})</span>
                ) : null}
              </span>
            </p>
          </div>

          <span className="hidden lg:inline-flex items-center gap-1 text-xs font-semibold text-primary-dark">
            <span className="link-underline">{copy.viewNotice}</span>
            <ArrowRight
              className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </span>
        </div>
      </div>
    </Link>
  );
}
