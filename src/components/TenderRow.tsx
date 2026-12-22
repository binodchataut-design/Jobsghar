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
import { getTenderSectorBadgeTone } from './IconBadge';
import { IconPod } from './ui/icon-pod';
import { ICON_TONE_META, resolvePodTone } from '../lib/iconTones';

export function TenderRow({ tender, todayAd }: { tender: Tender; todayAd: string }) {
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].tenderRow;

  const closingSoon = isTenderClosingSoon(tender.closingDate, todayAd);
  const closed = isTenderClosed(tender.closingDate, todayAd);
  const pub = formatLocalizedDualDate(tender.publishedDate, lang);
  const close = formatLocalizedDualDate(tender.closingDate, lang);
  const sectorTone = resolvePodTone(getTenderSectorBadgeTone(tender.sector)).tone;

  return (
    <Link
      to={`/tenders/${tender.slug}`}
      className="group block glass-card glass-card-interactive rounded-2xl p-5 sm:p-6 active:scale-[0.995] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0 flex-1">
          <IconPod
            size="md"
            look="soft"
            tone={sectorTone}
            interactive
            className="hidden sm:inline-flex mt-0.5"
          >
            <TenderSectorIcon sector={tender.sector} size={20} className="!text-current" />
          </IconPod>

          <div className="space-y-2 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
              <span className="inline-flex items-center gap-1.5 font-medium text-primary-text">
                <TenderSectorIcon sector={tender.sector} size={16} className="sm:hidden" />
                <span>{translateTenderSector(tender.sector, lang)}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-primary-text shrink-0" strokeWidth={1.75} aria-hidden="true" />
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

            <h3 className="card-title group-hover:text-primary-text transition-colors">
              {tender.title}
            </h3>

            <p className="inline-flex items-center gap-1.5 text-sm text-primary-text font-medium">
              <Building2 className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{tender.organization}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end justify-between gap-3 shrink-0 border-t lg:border-t-0 pt-3 lg:pt-0 border-primary-line">
          <div className="flex items-center gap-2">
            {closed ? (
              <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-[var(--tone-coral-bg)] text-[var(--tone-coral-fg)]">
                {copy.closed}
              </span>
            ) : closingSoon ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]">
                <span
                  aria-hidden="true"
                  className="closing-soon-dot w-1.5 h-1.5 rounded-full bg-[var(--tone-amber-fg)] shrink-0"
                />
                <span>{copy.closingSoon}</span>
              </span>
            ) : null}
          </div>

          <div className="text-xs sm:text-right space-y-1 tabular-nums">
            <p className="text-muted">
              {copy.published}{' '}
              <span className="text-ink font-medium">{pub.primary}</span>
              {pub.secondary ? <span className="text-muted"> ({pub.secondary})</span> : null}
            </p>
            <p className="inline-flex items-center gap-1.5 text-muted">
              <IconPod
                size="xs"
                look="soft"
                tone={closingSoon ? ICON_TONE_META.deadline.tone : ICON_TONE_META.jobs.tone}
                icon={Calendar}
              />
              <span>
                {copy.closing}{' '}
                <span className="text-primary-text font-semibold">{close.primary}</span>
                {close.secondary ? (
                  <span className="text-primary-text font-medium"> ({close.secondary})</span>
                ) : null}
              </span>
            </p>
          </div>

          <span className="hidden lg:inline-flex items-center gap-1 text-xs font-semibold text-primary-text">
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
