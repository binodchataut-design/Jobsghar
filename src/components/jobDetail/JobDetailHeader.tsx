import React, { useEffect, useId, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Heart,
  Printer,
  Send,
  Share2,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import type { Job } from '../../types/portal';
import { Link } from '../../lib/router';
import { SITE_COPY, type SiteLanguage } from '../../lib/i18n';
import { JobCategoryIcon } from '../../lib/domainIcons';
import {
  extractSkilledFieldBenefits,
  formatSkilledFieldPay,
  isKaamContactUnavailable,
  isSkilledFieldJob,
  isSkilledFieldUrgent,
} from '../../lib/skilledField';
import { CompanyLogo } from '../CompanyLogo';
import { DhakaPatternOverlay } from '../DhakaPattern';
import { trackJobApplyClick, trackJobShareClick } from '../../lib/analytics';

export function WhatsAppIcon() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 11.6a8 8 0 0 1-11.8 7l-4.2 1.1 1.2-4A8 8 0 1 1 20 11.6Z" />
      <path d="M9.4 9.2c.2-.5.4-.5.7-.5h.5c.2 0 .4.1.5.4l.7 1.7c.1.2.1.4-.1.6l-.5.6c-.1.1-.1.3 0 .5.4.7 1.1 1.4 1.9 1.8.2.1.4.1.5 0l.6-.6c.2-.2.4-.2.6-.1l1.6.8c.3.1.4.3.4.5 0 .7-.4 1.4-1.1 1.6-.6.2-1.6.1-3-.5-1.5-.7-2.8-2-3.4-3.4-.6-1.3-.6-2.3-.2-3Z" />
    </svg>
  );
}

export function ViberIcon() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 4.5C5 3.7 5.7 3 6.5 3h11c.8 0 1.5.7 1.5 1.5v10.8c0 .8-.7 1.5-1.5 1.5h-6.1l-3.9 3.4v-3.4H6.5c-.8 0-1.5-.7-1.5-1.5V4.5Z" />
      <path d="M9.7 7.6c.2-.3.5-.4.7-.3l1.1.7c.2.1.3.4.2.6l-.4.7c.4.8 1.1 1.4 1.9 1.8l.7-.4c.2-.1.5 0 .6.2l.7 1.1c.1.2 0 .5-.3.7-.6.4-1.5.4-2.5-.1-1.3-.6-2.5-1.8-3.1-3.1-.5-1-.5-1.9.4-2.4Z" />
    </svg>
  );
}

export function FacebookIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M13.5 21v-8.2h2.8l.4-3.2h-3.2V7.6c0-.9.3-1.6 1.6-1.6h1.7V3.1c-.3 0-1.3-.1-2.5-.1-2.5 0-4.1 1.5-4.1 4.2v2.4H7.5v3.2h2.7V21h3.3Z" />
    </svg>
  );
}

interface DualDateValue {
  primary: string;
  secondary: string;
  combined: string;
}

export function JobDetailHeader({
  job,
  lang,
  categoryPath,
  translatedCategory,
  translatedJobType,
  translatedExperience,
  hasExperience,
  fullLocationLabel,
  fresh,
  expired,
  showOpenUntilFilled,
  daysLeft,
  daysLeftChipLabel,
  postedAgoLabel,
  updatedYmd,
  updatedAgoLabel,
  pubDual,
  updatedDual,
  deadlineDual,
  barPercent,
  safeApplyUrl,
  saved,
  copied,
  whatsappHref,
  viberHref,
  facebookHref,
  applyPanelRef,
  onToggleSave,
  onCopyLink,
  onMobileShareClick,
  onScrollToApply,
}: {
  job: Job;
  lang: SiteLanguage;
  categoryPath: string;
  translatedCategory: string;
  translatedJobType: string;
  translatedExperience: string;
  hasExperience: boolean;
  fullLocationLabel: string;
  fresh: boolean;
  expired: boolean;
  showOpenUntilFilled: boolean;
  daysLeft: number;
  daysLeftChipLabel: string;
  postedAgoLabel: string;
  updatedYmd: string | null;
  updatedAgoLabel: string | null;
  pubDual: DualDateValue;
  updatedDual: DualDateValue | null;
  deadlineDual: DualDateValue;
  barPercent: number;
  safeApplyUrl?: string;
  saved: boolean;
  copied: boolean;
  whatsappHref: string;
  viberHref: string;
  facebookHref: string;
  applyPanelRef: React.RefObject<HTMLDivElement | null>;
  onToggleSave: () => void;
  onCopyLink: () => void;
  onMobileShareClick: () => boolean;
  onScrollToApply: () => void;
}) {
  const copy = SITE_COPY[lang].jobDetail;
  const common = SITE_COPY[lang].common;

  const [trustOpen, setTrustOpen] = useState(false);
  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const trustWrapperRef = useRef<HTMLDivElement | null>(null);
  const shareWrapperRef = useRef<HTMLDivElement | null>(null);
  const pointerDownRef = useRef(false);
  const trustPopoverId = useId();
  const shareMenuId = useId();

  useEffect(() => {
    if (!trustOpen && !shareMenuOpen) return;
    const onDocPointerDown = (e: MouseEvent) => {
      if (
        trustOpen &&
        trustWrapperRef.current &&
        !trustWrapperRef.current.contains(e.target as Node)
      ) {
        setTrustOpen(false);
      }
      if (
        shareMenuOpen &&
        shareWrapperRef.current &&
        !shareWrapperRef.current.contains(e.target as Node)
      ) {
        setShareMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setTrustOpen(false);
        setShareMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [trustOpen, shareMenuOpen]);

  const handleShareButtonClick = () => {
    if (
      typeof window !== 'undefined' &&
      window.innerWidth < 768 &&
      onMobileShareClick()
    ) {
      return;
    }
    setShareMenuOpen((prev) => !prev);
  };

  const hasApplyAction =
    !expired &&
    (isSkilledFieldJob(job)
      ? !isKaamContactUnavailable(job) || Boolean(job.howToApply?.trim())
      : Boolean(safeApplyUrl || job.howToApply?.trim()));
  const barFillClass = expired
    ? 'bg-rose-500'
    : daysLeft <= 7
      ? 'bg-[#F5A623]'
      : 'bg-primary';
  const countdownTextClass = expired
    ? 'text-rose-700'
    : daysLeft <= 7
      ? 'text-[#9A5B00]'
      : 'text-muted';

  return (
    <header className="relative rounded-2xl border border-primary-line bg-[linear-gradient(180deg,#F5F9FF_0%,#FFFFFF_55%,#FFFFFF_100%)] shadow-[0_4px_20px_rgba(0,1,94,0.06)] p-6 sm:p-8">
      {/* Subtle PageHeader-style Dhaka + Himalayan ridge backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 overflow-hidden rounded-2xl"
      >
        <DhakaPatternOverlay stroke="#0038A8" className="opacity-[0.05]" />
        <svg
          viewBox="0 0 1200 72"
          preserveAspectRatio="none"
          className="absolute inset-x-0 bottom-0 w-full h-11 sm:h-14 opacity-45"
        >
          <path
            d="M0 72V54L120 34L245 48L395 20L540 44L690 16L845 42L995 24L1115 44L1200 30V72H0Z"
            fill="#DCEBFA"
          />
          <path
            d="M0 72V62L165 46L330 58L505 36L680 54L860 34L1040 54L1200 42V72H0Z"
            fill="var(--color-primary-soft)"
          />
        </svg>
      </div>

      <div className="relative z-10 flex flex-col md:flex-row md:items-stretch gap-6 md:gap-7">
        {/* Left Column: Category tag, Logo + Title + Company, Trust/Status row, Info chips */}
        <div className="flex-1 min-w-0 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            {/* Single Category link tag above the title */}
            <div>
              <Link
                to={categoryPath}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:text-primary-dark transition-colors rounded-md focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
              >
                <JobCategoryIcon category={job.category} size={16} />
                <span>{translatedCategory}</span>
              </Link>
            </div>

            {/* Logo (72px on sm+, hidden for Kaam jobs), H1, Company name */}
            {(() => {
              const isKaam = isSkilledFieldJob(job);
              return (
                <div className="flex items-start gap-4 sm:gap-5">
                  {!isKaam && (
                    <CompanyLogo
                      company={job.company}
                      logoUrl={job.logoUrl}
                      size="lg"
                      className="!w-16 !h-16 sm:!w-[72px] sm:!h-[72px]"
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-1.5 pt-0.5">
                    <h1 className="font-heading text-2xl sm:text-3xl font-bold text-primary-dark leading-snug text-balance break-words">
                      {job.title}
                    </h1>
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <p className="text-base sm:text-lg font-medium text-[#1F2A37] break-words">
                        {job.company}
                      </p>
                      {isKaam && job.panVerified === true && (
                        <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold bg-[#E8F8EE] text-[#146C3B] border border-[#CBEAD7] whitespace-nowrap shrink-0">
                          <ShieldCheck className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                          <span>{copy.panVerifiedBadge}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Trust chip + Status chips + Posted / Updated timestamps */}
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <div
                ref={trustWrapperRef}
                className="relative"
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                    setTrustOpen(false);
                  }
                }}
              >
                <button
                  type="button"
                  aria-expanded={trustOpen}
                  aria-controls={trustPopoverId}
                  onMouseDown={() => {
                    pointerDownRef.current = true;
                  }}
                  onFocus={() => {
                    if (!pointerDownRef.current) {
                      setTrustOpen(true);
                    }
                  }}
                  onClick={() => {
                    pointerDownRef.current = false;
                    setTrustOpen((prev) => !prev);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold bg-[#E8F8EE] text-[#146C3B] border border-[#CBEAD7] hover:bg-[#DCF3E5] transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#146C3B] focus-visible:outline-offset-2"
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                  <span>{copy.reviewedByBadge}</span>
                </button>

                {trustOpen && (
                  <div
                    id={trustPopoverId}
                    role="dialog"
                    aria-label={copy.reviewedByBadge}
                    className="absolute left-0 top-full mt-2 z-30 w-72 max-w-[calc(100vw-3rem)] rounded-xl border border-[#CBEAD7] bg-white p-3.5 text-xs leading-relaxed text-[#1F2A37] shadow-lg"
                  >
                    {copy.reviewedByPopover}
                  </div>
                )}
              </div>

              {isSkilledFieldJob(job) && !expired && isSkilledFieldUrgent(job) && (
                <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold bg-[#FEF3DC] text-[#9A5B00] border border-[#F5A623]/50 whitespace-nowrap">
                  <Zap className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} aria-hidden="true" />
                  <span>{copy.startNowBadge}</span>
                </span>
              )}

              {fresh && (
                <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold bg-primary-soft text-primary-dark whitespace-nowrap">
                  {copy.newBadge}
                </span>
              )}

              {expired ? (
                <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold bg-rose-50 text-rose-700 whitespace-nowrap">
                  {copy.expiredBadge}
                </span>
              ) : showOpenUntilFilled ? (
                <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium bg-primary-soft border border-primary-line text-muted whitespace-nowrap">
                  {copy.openUntilFilled}
                </span>
              ) : (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums whitespace-nowrap ${
                    daysLeft <= 7
                      ? 'bg-[#FEF3DC] text-[#9A5B00]'
                      : 'bg-primary-soft border border-primary-line text-muted'
                  }`}
                >
                  {daysLeft <= 7 && (
                    <span
                      aria-hidden="true"
                      className="closing-soon-dot w-1.5 h-1.5 rounded-full bg-[#9A5B00] shrink-0"
                    />
                  )}
                  <span>{daysLeftChipLabel}</span>
                </span>
              )}

              <time
                dateTime={job.publishedAt}
                title={pubDual.combined}
                className="text-xs text-muted tabular-nums whitespace-nowrap"
              >
                {postedAgoLabel}
              </time>

              {updatedYmd && updatedAgoLabel && updatedDual && (
                <time
                  dateTime={updatedYmd}
                  title={updatedDual.combined}
                  className="text-xs text-muted tabular-nums whitespace-nowrap"
                >
                  · {updatedAgoLabel}
                </time>
              )}
            </div>
          </div>

          {/* Key Facts Grid: Location, Salary, Job type, Experience (years · level), Openings, Gender */}
          {(() => {
            const expYears = job.experienceYears?.trim() || '';
            const expLevel = hasExperience ? translatedExperience : '';
            const expValue =
              expYears && expLevel
                ? `${expYears} · ${expLevel}`
                : expYears || expLevel;
            const openings = job.vacancyCount?.trim() || '';
            const gender = job.genderPreference?.trim() || '';
            const rawSalary = job.salary?.trim() || '';
            const salary =
              isSkilledFieldJob(job) && rawSalary && rawSalary !== 'Not specified'
                ? formatSkilledFieldPay(job, lang)
                : rawSalary;

            const facts: Array<{ label: string; value: string; tabular?: boolean }> = [];
            if (fullLocationLabel && fullLocationLabel !== 'Not specified') {
              facts.push({ label: copy.factLocation, value: fullLocationLabel });
            }
            if (salary && salary !== 'Not specified') {
              facts.push({ label: copy.factSalary, value: salary, tabular: true });
            }
            if (translatedJobType && translatedJobType !== 'Not specified') {
              facts.push({ label: copy.factJobType, value: translatedJobType });
            }
            if (expValue && expValue !== 'Not specified') {
              facts.push({ label: copy.factExperience, value: expValue });
            }
            if (openings && openings !== 'Not specified') {
              facts.push({ label: copy.factOpenings, value: openings, tabular: true });
            }
            if (gender && gender !== 'Not specified') {
              facts.push({ label: copy.factGender, value: gender });
            }

            if (facts.length === 0) return null;
            return (
              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
                {facts.map((fact) => (
                  <div
                    key={fact.label}
                    className="rounded-xl border border-primary-line bg-primary-soft/85 px-3 py-2 min-w-0"
                  >
                    <dt
                      className={`text-[11px] font-medium text-muted truncate ${
                        lang === 'ne' ? 'leading-[1.45]' : 'leading-tight'
                      }`}
                    >
                      {fact.label}
                    </dt>
                    <dd
                      className={`mt-0.5 text-xs sm:text-sm font-semibold text-[#1F2A37] break-words ${
                        fact.tabular ? 'tabular-nums' : ''
                      } ${lang === 'ne' ? 'leading-[1.45]' : 'leading-snug'}`}
                    >
                      {fact.value}
                    </dd>
                  </div>
                ))}
              </dl>
            );
          })()}

          {isSkilledFieldJob(job) &&
            (() => {
              const benefits = extractSkilledFieldBenefits(job);
              if (benefits.length === 0) return null;
              const benefitLabels = SITE_COPY[lang].postFieldJob.benefits;
              return (
                <div className="pt-1 space-y-1.5">
                  <p className="text-xs font-semibold text-muted">{copy.benefitsHeading}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    {benefits.map((key) => (
                      <span
                        key={key}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 bg-primary-soft border border-[#C5DDF7] text-xs font-semibold text-primary-dark ${
                          lang === 'ne' ? 'leading-[1.4]' : ''
                        }`}
                      >
                        <Check className="w-3.5 h-3.5 text-primary shrink-0" strokeWidth={2.25} aria-hidden="true" />
                        <span>{benefitLabels[key][lang]}</span>
                      </span>
                    ))}
                  </div>
                </div>
              );
            })()}
        </div>

        {/* Right Column: Apply Panel (280-320px on desktop, separated by thin vertical divider) */}
        <div
          ref={applyPanelRef}
          className="md:w-[300px] lg:w-[320px] shrink-0 border-t border-primary-line pt-5 md:border-t-0 md:pt-0 md:border-l md:pl-7 flex flex-col justify-between space-y-4"
        >
          <div className="space-y-3">
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted">
                {copy.applicationDeadlineLabel}
              </p>
              {showOpenUntilFilled ? (
                <p className="font-heading text-lg font-bold text-primary-dark">
                  {copy.openUntilFilled}
                </p>
              ) : (
                <div className="space-y-0.5">
                  <p className="font-heading text-lg font-bold text-primary-dark tabular-nums">
                    {deadlineDual.primary}
                  </p>
                  {deadlineDual.secondary && (
                    <p className="text-xs text-muted tabular-nums">
                      {deadlineDual.secondary}
                    </p>
                  )}
                </div>
              )}
            </div>

            {!showOpenUntilFilled && (
              <div className="space-y-1.5">
                <div
                  aria-hidden="true"
                  className="h-1.5 w-full rounded-full bg-[#E2ECF7] overflow-hidden"
                >
                  <div
                    className={`h-full rounded-full countdown-bar-fill ${barFillClass}`}
                    style={{ width: `${barPercent}%` }}
                  />
                </div>
                <p className={`text-xs font-semibold tabular-nums ${countdownTextClass}`}>
                  {expired ? copy.deadlinePassed : daysLeftChipLabel}
                </p>
              </div>
            )}
          </div>

          <div className="space-y-2.5">
            {hasApplyAction ? (
              safeApplyUrl ? (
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
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-semibold whitespace-nowrap transition-all duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-primary-dark focus-visible:outline-offset-2"
                >
                  <Send className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>{copy.applyNow}</span>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={onScrollToApply}
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-semibold whitespace-nowrap transition-all duration-150 active:scale-[0.98] cursor-pointer focus-visible:outline-2 focus-visible:outline-primary-dark focus-visible:outline-offset-2"
                >
                  <Send className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>{copy.applyNow}</span>
                </button>
              )
            ) : (
              <p className="text-sm text-muted rounded-xl bg-primary-soft border border-primary-line px-3.5 py-2.5">
                {expired ? copy.expiredApplyNote : copy.howToApplyNotProvidedPanel}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                aria-pressed={saved}
                onClick={onToggleSave}
                className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-3.5 py-2 rounded-xl border text-sm font-semibold whitespace-nowrap transition-all duration-150 active:scale-[0.98] cursor-pointer focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 ${
                  saved
                    ? 'bg-primary-soft border-primary text-primary-dark'
                    : 'bg-white border-primary-line hover:border-primary hover:bg-primary-soft text-[#1F2A37]'
                }`}
              >
                <Heart
                  className={`w-4 h-4 shrink-0 ${
                    saved ? 'fill-primary text-primary' : 'text-muted'
                  }`}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>{saved ? copy.savedJob : copy.saveJob}</span>
              </button>

              <div ref={shareWrapperRef} className="relative">
                <button
                  type="button"
                  aria-expanded={shareMenuOpen}
                  aria-haspopup="menu"
                  aria-controls={shareMenuId}
                  onClick={handleShareButtonClick}
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-primary-line hover:border-primary hover:bg-primary-soft text-[#1F2A37] text-sm font-semibold whitespace-nowrap transition-all duration-150 active:scale-[0.98] cursor-pointer focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
                >
                  <Share2 className="w-4 h-4 text-primary shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>{copy.shareBtn}</span>
                </button>

                {shareMenuOpen && (
                  <div
                    id={shareMenuId}
                    role="menu"
                    aria-label={copy.shareMenuAria}
                    className="absolute right-0 top-full mt-2 z-30 w-52 max-w-[calc(100vw-3rem)] rounded-xl border border-primary-line bg-white p-1.5 shadow-lg space-y-0.5"
                  >
                    <a
                      role="menuitem"
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={copy.shareActionAria(common.whatsapp)}
                      onClick={() => {
                        trackJobShareClick({
                          method: 'whatsapp',
                          itemSlug: job.slug,
                          contentType: 'job',
                        });
                        setShareMenuOpen(false);
                      }}
                      className="flex items-center gap-2.5 min-h-[44px] px-3 py-2 rounded-lg text-sm font-medium text-[#1F2A37] hover:bg-primary-soft hover:text-primary-dark transition-colors"
                    >
                      <span className="text-emerald-700 shrink-0">
                        <WhatsAppIcon />
                      </span>
                      <span>{common.whatsapp}</span>
                    </a>

                    <a
                      role="menuitem"
                      href={viberHref}
                      aria-label={copy.shareActionAria(common.viber)}
                      onClick={() => {
                        trackJobShareClick({
                          method: 'viber',
                          itemSlug: job.slug,
                          contentType: 'job',
                        });
                        setShareMenuOpen(false);
                      }}
                      className="flex items-center gap-2.5 min-h-[44px] px-3 py-2 rounded-lg text-sm font-medium text-[#1F2A37] hover:bg-primary-soft hover:text-primary-dark transition-colors"
                    >
                      <span className="text-violet-800 shrink-0">
                        <ViberIcon />
                      </span>
                      <span>{common.viber}</span>
                    </a>

                    <a
                      role="menuitem"
                      href={facebookHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={copy.shareActionAria(common.facebook)}
                      onClick={() => {
                        trackJobShareClick({
                          method: 'facebook',
                          itemSlug: job.slug,
                          contentType: 'job',
                        });
                        setShareMenuOpen(false);
                      }}
                      className="flex items-center gap-2.5 min-h-[44px] px-3 py-2 rounded-lg text-sm font-medium text-[#1F2A37] hover:bg-primary-soft hover:text-primary-dark transition-colors"
                    >
                      <span className="text-primary-dark shrink-0">
                        <FacebookIcon />
                      </span>
                      <span>{common.facebook}</span>
                    </a>

                    <button
                      role="menuitem"
                      type="button"
                      onClick={() => {
                        onCopyLink();
                      }}
                      className="w-full flex items-center gap-2.5 min-h-[44px] px-3 py-2 rounded-lg text-sm font-medium text-[#1F2A37] hover:bg-primary-soft hover:text-primary-dark transition-colors cursor-pointer text-left"
                    >
                      {copied ? (
                        <Check
                          className="w-4 h-4 text-emerald-700 shrink-0"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      ) : (
                        <Copy
                          className="w-4 h-4 text-primary shrink-0"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      )}
                      <span>{copied ? common.linkCopied : copy.shareMenuCopy}</span>
                    </button>

                    <button
                      role="menuitem"
                      type="button"
                      onClick={() => {
                        setShareMenuOpen(false);
                        if (typeof window !== 'undefined') {
                          window.print();
                        }
                      }}
                      className="w-full flex items-center gap-2.5 min-h-[44px] px-3 py-2 rounded-lg text-sm font-medium text-[#1F2A37] hover:bg-primary-soft hover:text-primary-dark transition-colors cursor-pointer text-left"
                    >
                      <Printer
                        className="w-4 h-4 text-muted shrink-0"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span>{copy.shareMenuPrint}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
