import React, { useEffect, useId, useRef, useState } from 'react';
import {
  Award,
  Banknote,
  Bookmark,
  Briefcase,
  Building2,
  Check,
  Clock,
  Code2,
  Copy,
  Globe,
  GraduationCap,
  HardHat,
  Landmark,
  MapPin,
  Printer,
  Send,
  Share2,
  ShieldCheck,
  Stethoscope,
  TrendingUp,
  UserCheck,
  Users,
  Utensils,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { Job, JobCategory } from '../../types/portal';
import { Link } from '../../lib/router';
import { SITE_COPY, type SiteLanguage } from '../../lib/i18n';
import {
  extractSkilledFieldBenefits,
  formatSkilledFieldPay,
  isKaamContactUnavailable,
  isSkilledFieldJob,
  isSkilledFieldUrgent,
} from '../../lib/skilledField';
import { CompanyLogo } from '../CompanyLogo';
import { DhakaPatternOverlay } from '../DhakaPattern';
import { IconPod } from '../ui/icon-pod';
import { ICON_TONE_META, type IconTone } from '../../lib/iconTones';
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

function getCategoryPillSpec(category: JobCategory): {
  Icon: LucideIcon;
  tone: IconTone;
} {
  switch (category) {
    case 'IT':
      return { Icon: Code2, tone: 'violet' };
    case 'Banking & Finance':
      return { Icon: Landmark, tone: 'blue' };
    case 'NGO/INGO':
      return { Icon: Globe, tone: 'cyan' };
    case 'Government':
      return { Icon: Building2, tone: 'blue' };
    case 'Health':
      return { Icon: Stethoscope, tone: 'cyan' };
    case 'Education':
      return { Icon: GraduationCap, tone: 'blue' };
    case 'Engineering':
      return { Icon: HardHat, tone: 'violet' };
    case 'Hospitality':
      return { Icon: Utensils, tone: 'amber' };
    case 'Sales & Marketing':
      return { Icon: TrendingUp, tone: 'rose' };
    default:
      return { Icon: Briefcase, tone: 'blue' };
  }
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

  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const shareWrapperRef = useRef<HTMLDivElement | null>(null);
  const shareMenuId = useId();

  useEffect(() => {
    if (!shareMenuOpen) return;
    const onDocPointerDown = (e: MouseEvent) => {
      if (
        shareWrapperRef.current &&
        !shareWrapperRef.current.contains(e.target as Node)
      ) {
        setShareMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShareMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [shareMenuOpen]);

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
    : daysLeft <= 3
      ? 'bg-[linear-gradient(90deg,#FE8F17_0%,#FF6B00_100%)]'
      : 'bg-primary';
  const countdownTextClass = expired
    ? 'text-rose-700 dark:text-rose-300'
    : daysLeft <= 7
      ? 'text-[#B84A00] dark:text-[#FFB830]'
      : 'text-muted';

  const { Icon: CatIcon, tone: catTone } = getCategoryPillSpec(job.category);

  return (
    <header
      className={`relative rounded-2xl glass-card-featured p-6 sm:p-8 ${
        shareMenuOpen ? 'z-30' : ''
      }`}
    >
      {/* Ambient radial color pools + masked delicate Dhaka motif */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 overflow-hidden rounded-2xl"
      >
        <DhakaPatternOverlay
          stroke="#0038A8"
          className="opacity-[0.035] dark:opacity-[0.04] [mask-image:linear-gradient(to_bottom,black_35%,transparent_100%)]"
        />
      </div>

      <div className="relative z-10 flex flex-col md:flex-row md:items-stretch gap-6 md:gap-7">
        {/* Left Column: Creative Category pill, Logo + Title + Company, Status row, Frosted Info Tiles */}
        <div className="flex-1 min-w-0 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            {/* Creative frosted glass category pill */}
            <div>
              <Link
                to={categoryPath}
                className="inline-flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full bg-white/75 dark:bg-[#16213A]/75 border border-primary-line shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-none hover:border-primary/40 transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
              >
                <IconPod size="xs" tone={catTone} look="soft" icon={CatIcon} />
                <span className="font-heading font-bold text-[11.5px] tracking-wide text-primary dark:text-[#7EB6FF]">
                  {translatedCategory}
                </span>
              </Link>
            </div>

            {/* Logo (white frosted frame), H1, Company name */}
            {(() => {
              const isKaam = isSkilledFieldJob(job);
              return (
                <div className="flex items-start gap-4 sm:gap-5">
                  {!isKaam && (
                    <div className="rounded-2xl p-1.5 bg-white border border-white/90 shadow-sm shrink-0">
                      <CompanyLogo
                        company={job.company}
                        logoUrl={job.logoUrl}
                        size="lg"
                        className="!w-14 !h-14 sm:!w-16 sm:!h-16 !border-0"
                      />
                    </div>
                  )}
                  <div className="min-w-0 flex-1 space-y-1.5 pt-0.5">
                    <h1 className="font-heading text-2xl sm:text-3xl font-bold text-navy dark:text-[#F1F5FF] leading-snug text-balance break-words">
                      {job.title}
                    </h1>
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <p className="text-base sm:text-lg font-medium text-ink break-words">
                        {job.company}
                      </p>
                      {isKaam && job.panVerified === true && (
                        <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)] border border-[var(--tone-green-fg)]/25 whitespace-nowrap shrink-0">
                          <ShieldCheck className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                          <span>{copy.panVerifiedBadge}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Status chips + Posted / Updated timestamps */}
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              {isSkilledFieldJob(job) && !expired && isSkilledFieldUrgent(job) && (
                <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)] border border-[var(--tone-amber-fg)]/30 whitespace-nowrap">
                  <Zap className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} aria-hidden="true" />
                  <span>{copy.startNowBadge}</span>
                </span>
              )}

              {fresh && (
                <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold bg-primary-soft text-primary dark:text-[#7EB6FF] border border-primary-line whitespace-nowrap">
                  {copy.newBadge}
                </span>
              )}

              {expired ? (
                <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 whitespace-nowrap">
                  {copy.expiredBadge}
                </span>
              ) : showOpenUntilFilled ? (
                <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium bg-primary-soft border border-primary-line text-muted whitespace-nowrap">
                  {copy.openUntilFilled}
                </span>
              ) : daysLeft <= 7 ? (
                <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums whitespace-nowrap bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)] border border-[var(--tone-amber-fg)]/30">
                  <span
                    aria-hidden="true"
                    className="closing-soon-dot w-1.5 h-1.5 rounded-full bg-[var(--tone-amber-fg)] shrink-0"
                  />
                  <span>{daysLeftChipLabel}</span>
                </span>
              ) : null}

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

          {/* Key Facts Frosted Micro-Tiles */}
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

            const facts: Array<{
              label: string;
              value: string;
              Icon: LucideIcon;
              tone: IconTone;
              look: 'soft';
              duotone?: boolean;
              tabular?: boolean;
            }> = [];
            if (fullLocationLabel && fullLocationLabel !== 'Not specified') {
              facts.push({
                label: copy.factLocation,
                value: fullLocationLabel,
                Icon: MapPin,
                tone: ICON_TONE_META.location.tone,
                look: 'soft',
                duotone: ICON_TONE_META.location.duotone,
              });
            }
            if (salary && salary !== 'Not specified') {
              facts.push({
                label: copy.factSalary,
                value: salary,
                Icon: Banknote,
                tone: ICON_TONE_META.salary.tone,
                look: 'soft',
                duotone: ICON_TONE_META.salary.duotone,
                tabular: true,
              });
            }
            if (translatedJobType && translatedJobType !== 'Not specified') {
              facts.push({
                label: copy.factJobType,
                value: translatedJobType,
                Icon: Clock,
                tone: ICON_TONE_META.jobs.tone,
                look: 'soft',
                duotone: ICON_TONE_META.jobs.duotone,
              });
            }
            if (expValue && expValue !== 'Not specified') {
              facts.push({
                label: copy.factExperience,
                value: expValue,
                Icon: Award,
                tone: ICON_TONE_META.experience.tone,
                look: 'soft',
                duotone: ICON_TONE_META.experience.duotone,
              });
            }
            if (openings && openings !== 'Not specified') {
              facts.push({
                label: copy.factOpenings,
                value: openings,
                Icon: Users,
                tone: ICON_TONE_META.users.tone,
                look: 'soft',
                duotone: ICON_TONE_META.users.duotone,
                tabular: true,
              });
            }
            if (gender && gender !== 'Not specified') {
              facts.push({
                label: copy.factGender,
                value: gender,
                Icon: UserCheck,
                tone: 'rose',
                look: 'soft',
                duotone: true,
              });
            }

            if (facts.length === 0) return null;
            return (
              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
                {facts.map((fact) => (
                  <div
                    key={fact.label}
                    className="rounded-xl px-3 py-2.5 border border-primary-line/80 bg-white/55 dark:bg-white/[0.04] flex items-center gap-2.5 min-w-0"
                  >
                    <IconPod
                      size="sm"
                      tone={fact.tone}
                      look={fact.look}
                      duotone={fact.duotone}
                      icon={fact.Icon}
                    />
                    <div className="min-w-0 flex-1">
                      <dt
                        className={`text-[10.5px] uppercase tracking-wider text-muted font-medium truncate ${
                          lang === 'ne' ? 'normal-case tracking-normal leading-[1.45]' : 'leading-tight'
                        }`}
                      >
                        {fact.label}
                      </dt>
                      <dd
                        className={`mt-0.5 text-[13px] font-semibold text-navy dark:text-[#F1F5FF] break-words ${
                          fact.tabular ? 'tabular-nums' : ''
                        } ${lang === 'ne' ? 'leading-[1.45]' : 'leading-snug'}`}
                      >
                        {fact.value}
                      </dd>
                    </div>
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
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 bg-primary-soft border border-primary-line text-xs font-semibold text-primary-text ${
                          lang === 'ne' ? 'leading-[1.4]' : ''
                        }`}
                      >
                        <Check className="w-3.5 h-3.5 text-primary dark:text-[#7EB6FF] shrink-0" strokeWidth={2.25} aria-hidden="true" />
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
                <p className="font-heading text-lg font-bold text-navy dark:text-[#F1F5FF]">
                  {copy.openUntilFilled}
                </p>
              ) : (
                <div className="space-y-0.5">
                  <p className="font-heading text-lg font-bold text-navy dark:text-[#F1F5FF] tabular-nums">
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
                  className="h-1.5 w-full rounded-full bg-primary-line/80 overflow-hidden"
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
                  className="btn-apply w-full group focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
                >
                  <Send
                    className="w-[15px] h-[15px] shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  <span>{copy.applyNow}</span>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={onScrollToApply}
                  className="btn-apply w-full group focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
                >
                  <Send
                    className="w-[15px] h-[15px] shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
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
                className={`inline-flex items-center justify-center gap-2 min-h-[44px] h-10 px-3.5 rounded-xl border text-sm whitespace-nowrap transition-all duration-150 active:scale-[0.98] cursor-pointer focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 ${
                  saved
                    ? 'bg-primary hover:bg-primary-hover border-primary text-on-primary font-bold shadow-sm'
                    : 'bg-primary-soft border-primary-line text-primary-text hover:bg-primary-tint hover:border-primary/40 font-semibold'
                }`}
              >
                <Bookmark
                  className={`w-[15px] h-[15px] shrink-0 ${
                    saved ? 'fill-current text-on-primary' : 'text-primary dark:text-[#7EB6FF]'
                  }`}
                  strokeWidth={1.85}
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
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] h-10 px-3.5 rounded-xl border bg-primary-soft border-primary-line text-primary dark:text-[#7EB6FF] hover:bg-primary-soft hover:border-[rgba(0,56,168,0.48)] text-sm font-semibold whitespace-nowrap transition-all duration-150 active:scale-[0.98] cursor-pointer focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
                >
                  {copied ? (
                    <Check
                      className="w-[15px] h-[15px] text-emerald-700 dark:text-emerald-400 shrink-0"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  ) : (
                    <Share2
                      className="w-[15px] h-[15px] shrink-0"
                      strokeWidth={1.85}
                      aria-hidden="true"
                    />
                  )}
                  <span>{copied ? common.linkCopied : copy.shareBtn}</span>
                </button>

                {shareMenuOpen && (
                  <div
                    id={shareMenuId}
                    role="menu"
                    aria-label={copy.shareMenuAria}
                    className="absolute right-0 top-full mt-2 z-30 w-52 max-w-[calc(100vw-3rem)] rounded-xl glass-modal p-1.5 space-y-0.5"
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
                      className="flex items-center gap-2.5 min-h-[44px] px-3 py-2 rounded-lg text-sm font-medium text-ink hover:bg-primary-soft hover:text-primary-text transition-colors"
                    >
                      <span className="text-emerald-700 dark:text-emerald-400 shrink-0">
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
                      className="flex items-center gap-2.5 min-h-[44px] px-3 py-2 rounded-lg text-sm font-medium text-ink hover:bg-primary-soft hover:text-primary-text transition-colors"
                    >
                      <span className="text-violet-800 dark:text-violet-300 shrink-0">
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
                      className="flex items-center gap-2.5 min-h-[44px] px-3 py-2 rounded-lg text-sm font-medium text-ink hover:bg-primary-soft hover:text-primary-text transition-colors"
                    >
                      <span className="text-primary dark:text-[#7EB6FF] shrink-0">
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
                      className="w-full flex items-center gap-2.5 min-h-[44px] px-3 py-2 rounded-lg text-sm font-medium text-ink hover:bg-primary-soft hover:text-primary-text transition-colors cursor-pointer text-left"
                    >
                      {copied ? (
                        <Check
                          className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      ) : (
                        <Copy
                          className="w-4 h-4 text-primary dark:text-[#7EB6FF] shrink-0"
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
                      className="w-full flex items-center gap-2.5 min-h-[44px] px-3 py-2 rounded-lg text-sm font-medium text-ink hover:bg-primary-soft hover:text-primary-text transition-colors cursor-pointer text-left"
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
