import { useEffect, useRef } from 'react';
import { Bookmark, Check, HandHeart, Phone, Send, Share2 } from 'lucide-react';
import type { Job, JobRevealChannel } from '../../types/portal';
import { SITE_COPY, getNepaliLangAttr, type SiteLanguage } from '../../lib/i18n';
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
import { Icon } from '../ui/icon';
import { Button, buttonVariants } from '../ui/button';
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
  saved,
  copied,
  onToggleSave,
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
  saved: boolean;
  copied: boolean;
  onToggleSave: () => void;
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
  const mobileBarRef = useRef<HTMLDivElement | null>(null);
  const showMobileBar = showMobile && !footerVisible;
  void isCookieBannerVisible;

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const el = mobileBarRef.current;
    if (!showMobileBar || !el) {
      root.style.setProperty('--jg-sticky-bar-h', '0px');
      return;
    }
    const sync = () => {
      const visibleNow =
        typeof window !== 'undefined' && window.getComputedStyle(el).display !== 'none';
      root.style.setProperty('--jg-sticky-bar-h', visibleNow ? `${el.offsetHeight}px` : '0px');
    };
    sync();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(sync) : null;
    ro?.observe(el);
    window.addEventListener('resize', sync);
    return () => {
      window.removeEventListener('resize', sync);
      ro?.disconnect();
      root.style.setProperty('--jg-sticky-bar-h', '0px');
    };
  }, [showMobileBar]);

  if (!showDesktop && !showMobile) return null;

  return (
    <>
      {/* Desktop slim sticky Apply / Contact bar */}
      {showDesktop && (
        <div
          style={{ top: `${navHeight}px` }}
          className="hidden md:block fixed inset-x-0 z-30 h-14 glass-chrome border-b print:hidden"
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
              <p lang={getNepaliLangAttr(job.title, lang)} className="font-heading text-sm font-bold text-primary-text truncate">
                {job.title}
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {!showOpenUntilFilled && (
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums whitespace-nowrap ${
                    daysLeft <= 7
                      ? 'bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]'
                      : 'bg-primary-soft border border-primary-line text-muted'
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
                  className={buttonVariants({
                    variant: 'finish',
                    size: 'capsule',
                    className: 'group',
                  })}
                >
                  <Icon
                    icon={Send}
                    size="sm"
                    className="transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none"
                  />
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
                      <Button
                        type="button"
                        variant="toneSoft"
                        tone="rose"
                        disabled={kaamInterest.busy || kaamInterest.interested}
                        onClick={() => void kaamInterest.handleTapInterested()}
                        className={
                          kaamInterest.interested
                            ? 'ring-1 ring-inset ring-[var(--tone-rose-fg)]/45'
                            : undefined
                        }
                      >
                        {kaamInterest.interested ? (
                          <Icon icon={Check} size="sm" tone="rose" />
                        ) : (
                          <Icon icon={HandHeart} size="sm" tone="rose" />
                        )}
                        <span lang={lang === 'ne' ? 'ne' : undefined}>
                          {kaamInterest.interested
                            ? lang === 'en'
                              ? 'Interest sent ✓'
                              : 'रुचि पठाइयो ✓'
                            : lang === 'en'
                              ? "I'm interested"
                              : 'म इच्छुक छु'}
                        </span>
                      </Button>
                    )}
                    {callEnabled &&
                      (revealed?.telHref ? (
                        <a
                          href={revealed.telHref}
                          className={buttonVariants({
                            variant: 'toneSoft',
                            tone: 'blue',
                            className: 'tabular-nums',
                          })}
                        >
                          <Icon icon={Phone} size="sm" tone="blue" />
                          <span>{revealed.phone}</span>
                        </a>
                      ) : (
                        <Button
                          type="button"
                          variant="toneSoft"
                          tone="blue"
                          loading={loadingChannel === 'call'}
                          disabled={loadingChannel !== null}
                          leadingIcon={<Icon icon={Phone} size="sm" tone="blue" />}
                          onClick={() => {
                            trackJobApplyClick({
                              jobSlug: job.slug,
                              category: job.category,
                              location: job.location,
                              placement: 'main',
                            });
                            kaamReveal?.onReveal('call');
                          }}
                        >
                          <span>{loadingChannel === 'call' ? copy.revealingNumber : copy.callEmployer}</span>
                        </Button>
                      ))}
                    {!callEnabled && waEnabled && (
                      <Button
                        type="button"
                        variant="toneSoft"
                        tone="green"
                        onClick={onScrollToApply}
                      >
                        <WhatsAppIcon />
                        <span>{copy.whatsappEmployer}</span>
                      </Button>
                    )}
                  </div>
                )
              ) : (
                <Button
                  type="button"
                  variant="finish"
                  size="capsule"
                  onClick={onScrollToApply}
                  className="group"
                >
                  <Icon
                    icon={Send}
                    size="sm"
                    className="transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none"
                  />
                  <span>{copy.applyNow}</span>
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mobile bottom bar: Call + WhatsApp reveal buttons for Kaam, Apply (finish ~60%) + Save + Share otherwise */}
      {showMobileBar && (
        <div
          ref={mobileBarRef}
          style={{ bottom: 'var(--jg-cookie-h, 0px)' }}
          className="md:hidden fixed inset-x-0 z-40 glass-chrome border-t px-3 py-1.5 min-h-[56px] pb-[max(0.375rem,env(safe-area-inset-bottom))] flex items-center gap-2 print:hidden"
        >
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
                <Button
                  type="button"
                  variant="toneSoft"
                  tone="cyan"
                  size="icon"
                  onClick={onMobileShare}
                  aria-label={copy.mobileShareBtn}
                  className="shrink-0"
                >
                  {copied ? (
                    <Icon icon={Check} size="md" tone="green" />
                  ) : (
                    <Icon icon={Share2} size="md" tone="cyan" />
                  )}
                </Button>
              </>
            ) : (
              <>
                {acceptInterest && kaamInterest && (
                  <Button
                    type="button"
                    variant="toneSoft"
                    tone="rose"
                    disabled={kaamInterest.busy || kaamInterest.interested}
                    onClick={() => void kaamInterest.handleTapInterested()}
                    className={
                      kaamInterest.interested
                        ? 'flex-1 min-w-0 ring-1 ring-inset ring-[var(--tone-rose-fg)]/45'
                        : 'flex-1 min-w-0'
                    }
                  >
                    {kaamInterest.interested ? (
                      <Icon icon={Check} size="sm" tone="rose" />
                    ) : (
                      <Icon icon={HandHeart} size="sm" tone="rose" />
                    )}
                    <span lang={lang === 'ne' ? 'ne' : undefined} className="truncate">
                      {kaamInterest.interested
                        ? lang === 'en'
                          ? 'Sent ✓'
                          : 'पठाइयो ✓'
                        : lang === 'en'
                          ? "I'm interested"
                          : 'म इच्छुक छु'}
                    </span>
                  </Button>
                )}

                {callEnabled &&
                  (revealed?.telHref ? (
                    <a
                      href={revealed.telHref}
                      className={buttonVariants({
                        variant: 'toneSoft',
                        tone: 'blue',
                        className: 'flex-1 min-w-0 tabular-nums',
                      })}
                    >
                      <Icon icon={Phone} size="sm" tone="blue" />
                      <span className="truncate">{revealed.phone}</span>
                    </a>
                  ) : (
                    <Button
                      type="button"
                      variant="toneSoft"
                      tone="blue"
                      loading={loadingChannel === 'call'}
                      disabled={loadingChannel !== null}
                      leadingIcon={<Icon icon={Phone} size="sm" tone="blue" />}
                      onClick={() => {
                        trackJobApplyClick({
                          jobSlug: job.slug,
                          category: job.category,
                          location: job.location,
                          placement: 'main',
                        });
                        kaamReveal?.onReveal('call');
                      }}
                      className="flex-1 min-w-0"
                    >
                      <span className="truncate">
                        {loadingChannel === 'call' ? copy.revealingNumber : copy.callEmployer}
                      </span>
                    </Button>
                  ))}

                {waEnabled &&
                  (revealed?.waHref ? (
                    <a
                      href={revealed.waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={buttonVariants({
                        variant: 'toneSoft',
                        tone: 'green',
                        className: 'flex-1 min-w-0',
                      })}
                    >
                      <WhatsAppIcon />
                      <span className="truncate">{copy.openWhatsappBtn}</span>
                    </a>
                  ) : (
                    <Button
                      type="button"
                      variant="toneSoft"
                      tone="green"
                      loading={loadingChannel === 'whatsapp'}
                      disabled={loadingChannel !== null}
                      leadingIcon={<WhatsAppIcon />}
                      onClick={() => {
                        trackJobApplyClick({
                          jobSlug: job.slug,
                          category: job.category,
                          location: job.location,
                          placement: 'main',
                        });
                        kaamReveal?.onReveal('whatsapp');
                      }}
                      className="flex-1 min-w-0"
                    >
                      <span className="truncate">
                        {loadingChannel === 'whatsapp' ? copy.revealingNumber : copy.whatsappEmployer}
                      </span>
                    </Button>
                  ))}

                <Button
                  type="button"
                  variant="toneSoft"
                  tone="cyan"
                  size="icon"
                  onClick={onMobileShare}
                  aria-label={copy.mobileShareBtn}
                  className="shrink-0"
                >
                  {copied ? (
                    <Icon icon={Check} size="md" tone="green" />
                  ) : (
                    <Icon icon={Share2} size="md" tone="cyan" />
                  )}
                </Button>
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
                  className={buttonVariants({
                    variant: 'finish',
                    className: 'flex-1 min-w-[60%]',
                  })}
                >
                  <Icon icon={Send} size="sm" />
                  <span>{copy.applyNow}</span>
                </a>
              ) : (
                <Button
                  type="button"
                  variant="finish"
                  onClick={onScrollToApply}
                  className="flex-1 min-w-[60%]"
                >
                  <Icon icon={Send} size="sm" />
                  <span>{copy.applyNow}</span>
                </Button>
              )}

              <Button
                type="button"
                variant="toneSoft"
                tone="violet"
                size="icon"
                aria-pressed={saved}
                aria-label={saved ? copy.savedJob : copy.saveJob}
                onClick={onToggleSave}
                className={
                  saved
                    ? 'shrink-0 ring-1 ring-inset ring-[var(--tone-violet-fg)]/45'
                    : 'shrink-0'
                }
              >
                <Icon icon={Bookmark} size="md" tone="violet" filled={saved} />
              </Button>

              <Button
                type="button"
                variant="toneSoft"
                tone="cyan"
                size="icon"
                aria-label={copied ? common.linkCopied : copy.mobileShareBtn}
                onClick={onMobileShare}
                className="shrink-0"
              >
                {copied ? (
                  <Icon icon={Check} size="md" tone="green" />
                ) : (
                  <Icon icon={Share2} size="md" tone="cyan" />
                )}
              </Button>
            </>
          )}
        </div>
      )}
    </>
  );
}
