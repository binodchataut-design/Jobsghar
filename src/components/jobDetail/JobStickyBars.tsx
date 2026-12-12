import { Check, Phone, Send, Share2 } from 'lucide-react';
import type { Job } from '../../types/portal';
import { SITE_COPY, type SiteLanguage } from '../../lib/i18n';
import { trackJobApplyClick } from '../../lib/analytics';
import { isSkilledFieldJob } from '../../lib/skilledField';
import { recordContactTap } from '../../lib/contactTaps';
import { CompanyLogo } from '../CompanyLogo';
import { WhatsAppIcon } from './JobDetailHeader';

export function JobStickyBars({
  job,
  lang,
  visible,
  mobileVisible,
  navHeight,
  showOpenUntilFilled,
  daysLeft,
  daysLeftChipLabel,
  safeApplyUrl,
  telHref,
  waHref,
  footerVisible,
  isCookieBannerVisible,
  copied,
  onScrollToApply,
  onMobileShare,
}: {
  job: Job;
  lang: SiteLanguage;
  visible: boolean;
  mobileVisible?: boolean;
  navHeight: number;
  showOpenUntilFilled: boolean;
  daysLeft: number;
  daysLeftChipLabel: string;
  safeApplyUrl?: string;
  telHref?: string;
  waHref?: string;
  footerVisible: boolean;
  isCookieBannerVisible: boolean;
  copied: boolean;
  onScrollToApply: () => void;
  onMobileShare: () => void;
}) {
  const copy = SITE_COPY[lang].jobDetail;
  const common = SITE_COPY[lang].common;
  const showDesktop = visible;
  const showMobile = mobileVisible ?? visible;
  const isSkilledField = isSkilledFieldJob(job);

  if (!showDesktop && !showMobile) return null;

  return (
    <>
      {/* Desktop slim sticky Apply bar (56px, positioned under the top menu) */}
      {showDesktop && (
        <div
          style={{ top: `${navHeight}px` }}
          className="hidden md:block fixed inset-x-0 z-30 h-14 bg-white/95 backdrop-blur border-b border-[#E2ECF7] shadow-[0_4px_16px_rgba(30,78,140,0.06)] print:hidden"
        >
          <div className="page-container h-full flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <CompanyLogo
                company={job.company}
                logoUrl={job.logoUrl}
                className="!w-9 !h-9"
              />
              <p className="font-heading text-sm font-bold text-[#1E4E8C] truncate">
                {job.title}
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {!showOpenUntilFilled && (
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums whitespace-nowrap ${
                    daysLeft <= 7
                      ? 'bg-[#FEF3DC] text-[#9A5B00]'
                      : 'bg-[#F4F8FD] border border-[#E2ECF7] text-[#5B6B7E]'
                  }`}
                >
                  {daysLeftChipLabel}
                </span>
              )}

              {safeApplyUrl ? (
                <a
                  href={safeApplyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    trackJobApplyClick({
                      jobSlug: job.slug,
                      category: job.category,
                      location: job.location,
                      placement: 'main',
                    })
                  }
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#2F73BF] hover:bg-[#1E4E8C] text-white text-sm font-semibold whitespace-nowrap transition-all duration-150 active:scale-[0.98]"
                >
                  <Send className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>{copy.applyNow}</span>
                </a>
              ) : isSkilledField && telHref ? (
                <a
                  href={telHref}
                  onClick={() => {
                    trackJobApplyClick({
                      jobSlug: job.slug,
                      category: job.category,
                      location: job.location,
                      placement: 'main',
                    });
                    recordContactTap(job, 'call');
                  }}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#1E4E8C] hover:bg-[#2F73BF] text-white text-sm font-semibold whitespace-nowrap transition-all duration-150 active:scale-[0.98]"
                >
                  <Phone className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>{copy.callEmployer}</span>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={onScrollToApply}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#2F73BF] hover:bg-[#1E4E8C] text-white text-sm font-semibold whitespace-nowrap transition-all duration-150 active:scale-[0.98] cursor-pointer"
                >
                  <Send className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>{copy.applyNow}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mobile bottom bar: Call + conditional WhatsApp for Skilled & Field, Apply + Share otherwise */}
      {showMobile && !footerVisible && !isCookieBannerVisible && (
        <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-[#E2ECF7] px-3 py-1.5 min-h-[56px] pb-[max(0.375rem,env(safe-area-inset-bottom))] flex items-center gap-2 shadow-[0_-4px_16px_rgba(30,78,140,0.08)] print:hidden">
          {isSkilledField && telHref ? (
            <>
              <a
                href={telHref}
                onClick={() => {
                  trackJobApplyClick({
                    jobSlug: job.slug,
                    category: job.category,
                    location: job.location,
                    placement: 'main',
                  });
                  recordContactTap(job, 'call');
                }}
                className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-[#1E4E8C] hover:bg-[#2F73BF] active:scale-[0.98] text-white text-sm font-semibold whitespace-nowrap transition-all"
              >
                <Phone className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>{copy.callEmployer}</span>
              </a>

              {waHref && (
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    trackJobApplyClick({
                      jobSlug: job.slug,
                      category: job.category,
                      location: job.location,
                      placement: 'main',
                    });
                    recordContactTap(job, 'whatsapp');
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-sm font-semibold whitespace-nowrap transition-all"
                >
                  <WhatsAppIcon />
                  <span>{copy.whatsappEmployer}</span>
                </a>
              )}

              <button
                type="button"
                onClick={onMobileShare}
                aria-label={copy.mobileShareBtn}
                className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] px-2.5 rounded-xl bg-white border border-[#E2ECF7] text-[#1E4E8C] text-sm font-semibold shrink-0 cursor-pointer"
              >
                {copied ? (
                  <Check className="w-4 h-4 text-emerald-700" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Share2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                )}
              </button>
            </>
          ) : (
            <>
              {safeApplyUrl ? (
                <a
                  href={safeApplyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    trackJobApplyClick({
                      jobSlug: job.slug,
                      category: job.category,
                      location: job.location,
                      placement: 'main',
                    })
                  }
                  className="btn-primary flex-1 bg-[#2F73BF] hover:bg-[#1E4E8C]"
                >
                  <Send className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>{copy.applyNow}</span>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={onScrollToApply}
                  className="btn-primary flex-1 bg-[#2F73BF] hover:bg-[#1E4E8C]"
                >
                  <Send className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>{copy.applyNow}</span>
                </button>
              )}

              <button
                type="button"
                onClick={onMobileShare}
                className="btn-secondary shrink-0"
              >
                {copied ? (
                  <Check className="w-4 h-4 text-emerald-700" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Share2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                )}
                <span>{copied ? common.linkCopied : copy.mobileShareBtn}</span>
              </button>
            </>
          )}
        </div>
      )}
    </>
  );
}
