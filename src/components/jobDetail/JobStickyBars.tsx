import { Check, HandHeart, Loader2, Phone, Send, Share2 } from 'lucide-react';
import type { Job, JobRevealChannel } from '../../types/portal';
import { SITE_COPY, type SiteLanguage } from '../../lib/i18n';
import { trackJobApplyClick } from '../../lib/analytics';
import {
  doesJobAcceptInterest,
  hasSkilledFieldWhatsApp,
  isKaamCallEnabled,
  isKaamContactUnavailable,
  isSkilledFieldJob,
} from '../../lib/skilledField';
import type { RevealedJobContact } from '../../lib/jobReveal';
import type { UseKaamInterestResult } from '../../hooks/useKaamInterest';
import { CompanyLogo } from '../CompanyLogo';
import { WhatsAppIcon } from './JobDetailHeader';

export interface KaamStickyRevealState {
  revealed: RevealedJobContact | null;
  loadingChannel: JobRevealChannel | null;
  onReveal: (channel: JobRevealChannel) => void;
}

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
  kaamReveal,
  kaamInterest,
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
  kaamReveal?: KaamStickyRevealState;
  kaamInterest?: UseKaamInterestResult;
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
  const callEnabled = isSkilledField && isKaamCallEnabled(job);
  const waEnabled = isSkilledField && hasSkilledFieldWhatsApp(job);
  const acceptInterest =
    isSkilledField &&
    doesJobAcceptInterest(job) &&
    Boolean(job.employerUid) &&
    job.status === 'published' &&
    Boolean(kaamInterest);
  const contactUnavailable = isSkilledField && isKaamContactUnavailable(job);
  const revealed = kaamReveal?.revealed ?? null;
  const loadingChannel = kaamReveal?.loadingChannel ?? null;

  if (!showDesktop && !showMobile) return null;

  return (
    <>
      {/* Desktop slim sticky Apply / Contact bar */}
      {showDesktop && (
        <div
          style={{ top: `${navHeight}px` }}
          className="hidden md:block fixed inset-x-0 z-30 h-14 bg-white/95 backdrop-blur border-b border-[#E2ECF7] shadow-[0_4px_16px_rgba(0,1,94,0.06)] print:hidden"
        >
          <div className="page-container h-full flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              {!isSkilledField && (
                <CompanyLogo
                  company={job.company}
                  logoUrl={job.logoUrl}
                  className="!w-9 !h-9"
                />
              )}
              <p className="font-heading text-sm font-bold text-primary-dark truncate">
                {job.title}
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {!showOpenUntilFilled && (
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums whitespace-nowrap ${
                    daysLeft <= 7
                      ? 'bg-[#FEF3DC] text-[#9A5B00]'
                      : 'bg-[#F4F8FD] border border-[#E2ECF7] text-muted'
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
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-semibold whitespace-nowrap transition-all duration-150 active:scale-[0.98]"
                >
                  <Send className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>{copy.applyNow}</span>
                </a>
              ) : isSkilledField ? (
                contactUnavailable ? (
                  <span className="text-xs font-medium text-muted px-2">
                    {copy.employerNotTakingCalls}
                  </span>
                ) : (
                  <div className="flex items-center gap-2">
                    {acceptInterest && kaamInterest && (
                      <button
                        type="button"
                        disabled={kaamInterest.busy || kaamInterest.interested}
                        onClick={() => void kaamInterest.handleTapInterested()}
                        className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap transition-all duration-150 ${
                          kaamInterest.interested
                            ? 'bg-primary-soft border border-[#BFD9F5] text-primary-dark'
                            : 'bg-primary hover:bg-primary-dark text-white cursor-pointer active:scale-[0.98]'
                        } disabled:opacity-75`}
                      >
                        {kaamInterest.interested ? (
                          <Check className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                        ) : (
                          <HandHeart className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        )}
                        <span>
                          {kaamInterest.interested
                            ? lang === 'en'
                              ? 'Interest sent ✓'
                              : 'रुचि पठाइयो ✓'
                            : lang === 'en'
                              ? "I'm interested"
                              : 'म इच्छुक छु'}
                        </span>
                      </button>
                    )}
                    {callEnabled &&
                      (revealed?.telHref ? (
                        <a
                          href={revealed.telHref}
                          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-primary-dark hover:bg-primary text-white text-sm font-semibold whitespace-nowrap tabular-nums transition-all duration-150 active:scale-[0.98]"
                        >
                          <Phone className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                          <span>{revealed.phone}</span>
                        </a>
                      ) : (
                        <button
                          type="button"
                          disabled={loadingChannel !== null}
                          onClick={() => {
                            trackJobApplyClick({
                              jobSlug: job.slug,
                              category: job.category,
                              location: job.location,
                              placement: 'main',
                            });
                            kaamReveal?.onReveal('call');
                          }}
                          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-primary-dark hover:bg-primary disabled:opacity-70 text-white text-sm font-semibold whitespace-nowrap transition-all duration-150 active:scale-[0.98] cursor-pointer"
                        >
                          {loadingChannel === 'call' ? (
                            <Loader2 className="w-4 h-4 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                          ) : (
                            <Phone className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                          )}
                          <span>{loadingChannel === 'call' ? copy.revealingNumber : copy.callEmployer}</span>
                        </button>
                      ))}
                    {!callEnabled && waEnabled && (
                      <button
                        type="button"
                        onClick={onScrollToApply}
                        className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold whitespace-nowrap transition-all duration-150 active:scale-[0.98] cursor-pointer"
                      >
                        <WhatsAppIcon />
                        <span>{copy.whatsappEmployer}</span>
                      </button>
                    )}
                  </div>
                )
              ) : (
                <button
                  type="button"
                  onClick={onScrollToApply}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-semibold whitespace-nowrap transition-all duration-150 active:scale-[0.98] cursor-pointer"
                >
                  <Send className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>{copy.applyNow}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mobile bottom bar: Call + WhatsApp reveal buttons for Kaam, Apply + Share otherwise */}
      {showMobile && !footerVisible && !isCookieBannerVisible && (
        <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-[#E2ECF7] px-3 py-1.5 min-h-[56px] pb-[max(0.375rem,env(safe-area-inset-bottom))] flex items-center gap-2 shadow-[0_-4px_16px_rgba(0,1,94,0.08)] print:hidden">
          {isSkilledField ? (
            contactUnavailable ? (
              <>
                <p
                  className={`flex-1 text-xs font-medium text-muted px-2 ${
                    lang === 'ne' ? 'leading-[1.4] tracking-normal' : ''
                  }`}
                >
                  {copy.employerNotTakingCalls}
                </p>
                <button
                  type="button"
                  onClick={onMobileShare}
                  aria-label={copy.mobileShareBtn}
                  className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] px-2.5 rounded-xl bg-white border border-[#E2ECF7] text-primary-dark text-sm font-semibold shrink-0 cursor-pointer"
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
                {acceptInterest && kaamInterest && (
                  <button
                    type="button"
                    disabled={kaamInterest.busy || kaamInterest.interested}
                    onClick={() => void kaamInterest.handleTapInterested()}
                    className={`flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-2.5 py-2 rounded-xl text-sm font-semibold whitespace-nowrap transition-all ${
                      kaamInterest.interested
                        ? 'bg-primary-soft border border-[#BFD9F5] text-primary-dark'
                        : 'bg-primary hover:bg-primary-dark active:scale-[0.98] text-white cursor-pointer'
                    } disabled:opacity-75`}
                  >
                    {kaamInterest.interested ? (
                      <Check className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <HandHeart className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    )}
                    <span className="truncate">
                      {kaamInterest.interested
                        ? lang === 'en'
                          ? 'Sent ✓'
                          : 'पठाइयो ✓'
                        : lang === 'en'
                          ? "I'm interested"
                          : 'म इच्छुक छु'}
                    </span>
                  </button>
                )}

                {callEnabled &&
                  (revealed?.telHref ? (
                    <a
                      href={revealed.telHref}
                      className="flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-2.5 py-2 rounded-xl bg-primary-dark hover:bg-primary active:scale-[0.98] text-white text-sm font-semibold whitespace-nowrap tabular-nums transition-all"
                    >
                      <Phone className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                      <span className="truncate">{revealed.phone}</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      disabled={loadingChannel !== null}
                      onClick={() => {
                        trackJobApplyClick({
                          jobSlug: job.slug,
                          category: job.category,
                          location: job.location,
                          placement: 'main',
                        });
                        kaamReveal?.onReveal('call');
                      }}
                      className="flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-2.5 py-2 rounded-xl bg-primary-dark hover:bg-primary active:scale-[0.98] disabled:opacity-70 text-white text-sm font-semibold whitespace-nowrap transition-all cursor-pointer"
                    >
                      {loadingChannel === 'call' ? (
                        <Loader2 className="w-4 h-4 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                      ) : (
                        <Phone className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                      )}
                      <span className="truncate">
                        {loadingChannel === 'call' ? copy.revealingNumber : copy.callEmployer}
                      </span>
                    </button>
                  ))}

                {waEnabled &&
                  (revealed?.waHref ? (
                    <a
                      href={revealed.waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-2.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-sm font-semibold whitespace-nowrap transition-all"
                    >
                      <WhatsAppIcon />
                      <span className="truncate">{copy.openWhatsappBtn}</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      disabled={loadingChannel !== null}
                      onClick={() => {
                        trackJobApplyClick({
                          jobSlug: job.slug,
                          category: job.category,
                          location: job.location,
                          placement: 'main',
                        });
                        kaamReveal?.onReveal('whatsapp');
                      }}
                      className="flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-2.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-70 text-white text-sm font-semibold whitespace-nowrap transition-all cursor-pointer"
                    >
                      {loadingChannel === 'whatsapp' ? (
                        <Loader2 className="w-4 h-4 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                      ) : (
                        <WhatsAppIcon />
                      )}
                      <span className="truncate">
                        {loadingChannel === 'whatsapp' ? copy.revealingNumber : copy.whatsappEmployer}
                      </span>
                    </button>
                  ))}

                <button
                  type="button"
                  onClick={onMobileShare}
                  aria-label={copy.mobileShareBtn}
                  className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] px-2.5 rounded-xl bg-white border border-[#E2ECF7] text-primary-dark text-sm font-semibold shrink-0 cursor-pointer"
                >
                  {copied ? (
                    <Check className="w-4 h-4 text-emerald-700" strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <Share2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                  )}
                </button>
              </>
            )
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
                  className="btn-primary flex-1 bg-primary hover:bg-primary-dark"
                >
                  <Send className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>{copy.applyNow}</span>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={onScrollToApply}
                  className="btn-primary flex-1 bg-primary hover:bg-primary-dark"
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
