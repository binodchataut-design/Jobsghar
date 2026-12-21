import { Calendar, Clock, ExternalLink, Loader2, MapPin, Phone, ShieldCheck, Star, Zap } from 'lucide-react';
import type { Job } from '../types/portal';
import { formatJobLocation } from '../types/portal';
import { Link, useRouter } from '../lib/router';
import { daysBetweenAd, isJobNew } from '../lib/bsDate';
import { formatPostedAgoLabel } from '../lib/jobsView';
import {
  doesJobAcceptInterest,
  extractSkilledFieldPlace,
  extractSkilledFieldWorkType,
  formatSkilledFieldPay,
  hasSkilledFieldWhatsApp,
  isKaamCallEnabled,
  isKaamContactUnavailable,
  isSkilledFieldJob,
  isSkilledFieldUrgent,
} from '../lib/skilledField';
import {
  SITE_COPY,
  formatLocalizedShortDate,
  formatStatNumber,
  translateJobCategory,
  translateJobType,
  translateLocation,
  useSiteLanguage,
} from '../lib/i18n';
import { CompanyLogo } from './CompanyLogo';
import { WhatsAppIcon } from './jobDetail/JobDetailHeader';
import { useKaamReveal } from '../hooks/useKaamReveal';
import { useKaamInterest } from '../hooks/useKaamInterest';
import { KaamInterestButton } from './kaam/KaamInterestButton';

export function JobRow({
  job,
  todayAd,
  featured = false,
}: {
  job: Job;
  todayAd: string;
  featured?: boolean;
}) {
  const { lang } = useSiteLanguage();
  const { navigate } = useRouter();
  const copy = SITE_COPY[lang].jobCard;

  const daysLeft = daysBetweenAd(todayAd, job.deadline);
  const expired = daysLeft < 0;
  const closingUrgent = !expired && !job.deadlineAuto && daysLeft <= 3;
  const closingSoon = !expired && !job.deadlineAuto && daysLeft <= 7;
  const fresh = !expired && !closingSoon && isJobNew(job.publishedAt, job.deadline, todayAd);

  const urgentLabel =
    daysLeft === 0
      ? copy.closingToday
      : daysLeft === 1
        ? copy.oneDayLeft
        : `${formatStatNumber(daysLeft, lang)} ${copy.daysLeftSuffix}`;

  const rawLocation = formatJobLocation(job.location);
  const displayLocation = rawLocation ? translateLocation(rawLocation, lang) : '';
  const categoryTag = job.category ? translateJobCategory(job.category, lang) : '';
  const jobTypeTag = job.jobType ? translateJobType(job.jobType, lang) : '';

  const shortDate = formatLocalizedShortDate(job.deadline, lang);
  const deadlineText = expired
    ? `${copy.closedPrefix} ${shortDate}`
    : job.deadlineAuto
      ? copy.openUntilFilled
      : closingSoon
        ? urgentLabel
        : `${copy.closesPrefix} ${shortDate}`;

  const postedAgo = formatPostedAgoLabel(job.publishedAt, todayAd, copy, (n) =>
    formatStatNumber(n, lang)
  );
  const postedToday = Math.max(0, daysBetweenAd(job.publishedAt, todayAd)) === 0;

  const isSkilledField = isSkilledFieldJob(job);
  const {
    revealed,
    loadingChannel,
    error: revealError,
    callWindowOpen,
    callHoursSummary,
    closedCallMessage,
    triggerReveal,
    retryReveal,
  } = useKaamReveal(
    isSkilledField ? job : null,
    copy.revealContactError,
    lang === 'ne' ? 'ne' : 'en'
  );

  const acceptInterest =
    isSkilledField &&
    !expired &&
    job.status === 'published' &&
    doesJobAcceptInterest(job) &&
    Boolean(job.employerUid);

  const kaamInterest = useKaamInterest({
    jobId: job.id,
    employerUid: job.employerUid,
    enabled: acceptInterest,
    lang: lang === 'en' ? 'en' : 'np',
  });

  const safeApplyUrl =
    !expired && job.applyUrl && /^https?:\/\//i.test(job.applyUrl.trim())
      ? job.applyUrl.trim()
      : '';

  const containerTone = expired
    ? 'bg-primary-soft/60 border-primary-line opacity-70'
    : featured
      ? 'glass-card-featured glass-card-interactive'
      : 'glass-card glass-card-interactive';

  // Fast-contact layout for Skilled & Field jobs:
  // Pay first & big -> Work type -> Place -> Urgent / Posted today tags -> large Call & WhatsApp buttons
  if (isSkilledField) {
    const payLabel = formatSkilledFieldPay(job, lang);
    const workTypeLabel = extractSkilledFieldWorkType(job, lang);
    const placeLabel = extractSkilledFieldPlace(job, lang) || displayLocation;
    const isUrgent = !expired && isSkilledFieldUrgent(job);

    return (
      <div
        onClick={(e) => {
          if ((e.target as HTMLElement).closest('a, button')) return;
          navigate(`/jobs/${job.slug}`);
        }}
        className={`group rounded-2xl border p-4 sm:p-5 transition-all duration-150 motion-reduce:transition-none hover:shadow-[0_6px_18px_rgba(0,1,94,0.09)] cursor-pointer ${containerTone}`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
          <div className="min-w-0 flex-1 space-y-1.5">
            {/* 1. Pay first and big */}
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <p
                className={`font-heading text-lg sm:text-xl font-extrabold text-primary-text tabular-nums tracking-normal ${
                  lang === 'ne' ? 'leading-[1.45]' : 'leading-snug'
                }`}
              >
                {payLabel}
              </p>

              {isUrgent && (
                <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold bg-[#FEF3DC] dark:bg-amber-500/20 text-[#9A5B00] dark:text-[#FCD34D] border border-[#F5A623]/50 whitespace-nowrap shrink-0">
                  <Zap className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} aria-hidden="true" />
                  <span>{copy.urgentBadge}</span>
                </span>
              )}

              {!expired && postedToday && (
                <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold bg-primary-soft text-primary-text border border-primary/25 whitespace-nowrap shrink-0">
                  {copy.postedToday}
                </span>
              )}

              {featured && !expired && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[rgba(254,143,23,0.16)] text-[#8A3B00] dark:text-[#FFB830] border border-[rgba(254,143,23,0.3)] shrink-0">
                  <Star className="w-[11px] h-[11px] text-[#B84A00] dark:text-[#FFB830]" strokeWidth={1.75} aria-hidden="true" />
                  <span>{copy.featuredBadge}</span>
                </span>
              )}
            </div>

            {/* 2. Work type */}
            <h3
              className={`font-heading text-base sm:text-[17px] font-bold text-navy dark:text-[#F1F5FF] group-hover:text-primary dark:group-hover:text-[#7EB6FF] transition-colors break-words ${
                lang === 'ne' ? 'leading-[1.45] tracking-normal' : 'leading-snug'
              }`}
            >
              <Link
                to={`/jobs/${job.slug}`}
                className="focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 rounded"
              >
                {workTypeLabel}
              </Link>
            </h3>

            {/* 3. Place + verified business name (no phone/contact person shown) */}
            <div
              className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-muted ${
                lang === 'ne' ? 'leading-[1.45]' : ''
              }`}
            >
              {placeLabel && (
                <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                  <MapPin className="w-[13px] h-[13px] text-primary/75 dark:text-[#7EB6FF] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>{placeLabel}</span>
                </span>
              )}
              {job.company && (
                <span className="inline-flex items-center gap-1.5 font-medium text-ink min-w-0 max-w-full">
                  <span className="truncate max-w-[220px]">{job.company}</span>
                  {job.panVerified === true && (
                    <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold bg-[#E8F8EE] dark:bg-emerald-500/15 text-[#146C3B] dark:text-emerald-300 border border-[#CBEAD7] dark:border-emerald-500/35 whitespace-nowrap shrink-0">
                      <ShieldCheck className="w-3 h-3 shrink-0" strokeWidth={2} aria-hidden="true" />
                      <span>{copy.panVerifiedBadge}</span>
                    </span>
                  )}
                </span>
              )}
              {!postedToday && <span className="whitespace-nowrap">{postedAgo}</span>}
            </div>
          </div>

          {/* 4. Call & WhatsApp logged reveal buttons (no raw phone in HTML) */}
          <div className="w-full sm:w-auto shrink-0 space-y-1.5">
            {expired ? (
              <Link
                to={`/jobs/${job.slug}`}
                className="inline-flex items-center justify-center w-full sm:w-auto min-h-[48px] px-5 py-2.5 rounded-xl bg-primary-soft hover:bg-primary-tint text-primary-text text-sm font-semibold whitespace-nowrap transition-colors"
              >
                {copy.viewBtn}
              </Link>
            ) : isKaamContactUnavailable(job) ? (
              <p
                className={`rounded-xl bg-primary-soft border border-primary-line px-3.5 py-2.5 text-xs sm:text-sm font-medium text-muted ${
                  lang === 'ne' ? 'leading-[1.45] tracking-normal' : ''
                }`}
              >
                {copy.employerNotTakingCalls}
              </p>
            ) : (
              (() => {
                const callEnabled = isKaamCallEnabled(job);
                const waEnabled = hasSkilledFieldWhatsApp(job);
                return (
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full sm:w-auto">
                    {(callEnabled || waEnabled) && (
                      <div
                        className={`grid gap-2.5 w-full sm:w-auto sm:flex sm:items-center ${
                          callEnabled && waEnabled ? 'grid-cols-2' : 'grid-cols-1'
                        }`}
                      >
                        {callEnabled &&
                          (!callWindowOpen ? (
                            <button
                              type="button"
                              disabled
                              onClick={(e) => e.stopPropagation()}
                              className={`min-w-0 inline-flex items-center justify-center gap-1.5 min-h-[48px] px-3 sm:px-4 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-muted text-xs sm:text-sm font-semibold whitespace-nowrap cursor-not-allowed ${
                                lang === 'ne' ? 'leading-[1.45] tracking-normal' : ''
                              }`}
                            >
                              <Phone className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                              <span className="truncate">{copy.notTakingCallsNow}</span>
                            </button>
                          ) : revealed?.telHref ? (
                            <a
                              href={revealed.telHref}
                              onClick={(e) => e.stopPropagation()}
                              className="min-w-0 inline-flex items-center justify-center gap-1.5 sm:gap-2 min-h-[48px] px-3 sm:px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-hover active:scale-[0.98] text-white text-sm font-semibold whitespace-nowrap tabular-nums transition-all focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
                            >
                              <Phone className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                              <span className="truncate">{revealed.phone}</span>
                            </a>
                          ) : (
                            <button
                              type="button"
                              disabled={loadingChannel !== null}
                              onClick={(e) => {
                                e.stopPropagation();
                                void triggerReveal('call', true);
                              }}
                              className="min-w-0 inline-flex items-center justify-center gap-1.5 sm:gap-2 min-h-[48px] px-3 sm:px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-hover active:scale-[0.98] disabled:opacity-70 text-white text-sm font-semibold whitespace-nowrap transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
                            >
                              {loadingChannel === 'call' ? (
                                <Loader2 className="w-4 h-4 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                              ) : (
                                <Phone className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                              )}
                              <span className="truncate">
                                {loadingChannel === 'call' ? copy.revealingNumber : copy.callBtn}
                              </span>
                            </button>
                          ))}

                        {waEnabled &&
                          (revealed?.waHref ? (
                            <a
                              href={revealed.waHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="min-w-0 inline-flex items-center justify-center gap-1.5 sm:gap-2 min-h-[48px] px-3 sm:px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-sm font-semibold whitespace-nowrap transition-all focus-visible:outline-2 focus-visible:outline-emerald-700 focus-visible:outline-offset-2"
                            >
                              <WhatsAppIcon />
                              <span className="truncate">{copy.openWhatsappBtn}</span>
                            </a>
                          ) : (
                            <button
                              type="button"
                              disabled={loadingChannel !== null}
                              onClick={(e) => {
                                e.stopPropagation();
                                void triggerReveal('whatsapp', true);
                              }}
                              className="min-w-0 inline-flex items-center justify-center gap-1.5 sm:gap-2 min-h-[48px] px-3 sm:px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-70 text-white text-sm font-semibold whitespace-nowrap transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-700 focus-visible:outline-offset-2"
                            >
                              {loadingChannel === 'whatsapp' ? (
                                <Loader2 className="w-4 h-4 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                              ) : (
                                <WhatsAppIcon />
                              )}
                              <span className="truncate">
                                {loadingChannel === 'whatsapp' ? copy.revealingNumber : copy.whatsappBtn}
                              </span>
                            </button>
                          ))}
                      </div>
                    )}

                    {acceptInterest && (
                      <KaamInterestButton
                        jobTitle={job.title}
                        interest={kaamInterest}
                        lang={lang === 'en' ? 'en' : 'np'}
                        compact
                        showSecondaryActions={false}
                      />
                    )}
                  </div>
                );
              })()
            )}

            {!expired && isKaamCallEnabled(job) && callHoursSummary && (
              <p className={`text-xs text-muted ${lang === 'ne' ? 'leading-[1.45] tracking-normal' : ''}`}>
                {callHoursSummary}
              </p>
            )}

            {!expired && isKaamCallEnabled(job) && !callWindowOpen && closedCallMessage && (
              <p className={`text-xs text-[#9A5B00] dark:text-[#FCD34D] font-medium ${lang === 'ne' ? 'leading-[1.45] tracking-normal' : ''}`}>
                {closedCallMessage}
              </p>
            )}

            {revealError && (
              <div
                role="status"
                onClick={(e) => e.stopPropagation()}
                className={`flex flex-wrap items-center gap-2 text-xs text-rose-700 dark:text-rose-300 font-medium ${
                  lang === 'ne' ? 'leading-[1.45] tracking-normal' : ''
                }`}
              >
                <span>{revealError}</span>
                <button
                  type="button"
                  onClick={() => retryReveal()}
                  className="underline font-semibold text-primary-text cursor-pointer"
                >
                  {copy.retryBtn}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      onClick={(e) => {
        if ((e.target as HTMLElement).closest('a, button')) return;
        navigate(`/jobs/${job.slug}`);
      }}
      className={`group rounded-2xl border p-4 transition-all duration-150 motion-reduce:transition-none hover:shadow-[0_6px_18px_rgba(0,1,94,0.09)] cursor-pointer ${containerTone}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        {/* Left + Middle: 48px Logo + Title, Company, Chips */}
        <div className="flex items-start gap-3.5 min-w-0 flex-1">
          <CompanyLogo
            company={job.company}
            logoUrl={job.logoUrl}
            className="w-12 h-12 rounded-xl! shrink-0"
          />

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-2 min-w-0">
              {featured && !expired && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[rgba(254,143,23,0.16)] text-[#8A3B00] dark:text-[#FFB830] border border-[rgba(254,143,23,0.3)] shrink-0">
                  <Star className="w-[11px] h-[11px] text-[#B84A00] dark:text-[#FFB830]" strokeWidth={1.75} aria-hidden="true" />
                  <span>{copy.featuredBadge}</span>
                </span>
              )}
              {expired ? (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 shrink-0">
                  {copy.expiredBadge}
                </span>
              ) : fresh ? (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-primary-soft text-primary dark:text-[#7EB6FF] border border-primary-line shrink-0">
                  {copy.newBadge}
                </span>
              ) : null}
              <h3 className="font-heading text-[15.5px] sm:text-[16.5px] font-bold text-navy dark:text-[#F1F5FF] group-hover:text-primary dark:group-hover:text-[#7EB6FF] leading-snug truncate min-w-0 flex-1 transition-colors">
                <Link
                  to={`/jobs/${job.slug}`}
                  className="focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 rounded"
                >
                  {job.title}
                </Link>
              </h3>
            </div>

            <p className="font-sans text-[13px] text-muted truncate">{job.company}</p>

            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              {displayLocation && (
                <span className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full bg-primary-soft border border-primary-line text-ink text-[11.5px] font-medium whitespace-nowrap">
                  <MapPin className="w-3 h-3 text-primary/75 dark:text-[#7EB6FF] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>{displayLocation}</span>
                </span>
              )}
              {jobTypeTag && (
                <span className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full bg-primary-soft border border-primary-line text-muted text-[11.5px] font-medium whitespace-nowrap">
                  <Clock className="w-3 h-3 text-primary/75 dark:text-[#7EB6FF] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>{jobTypeTag}</span>
                </span>
              )}
              {categoryTag && (
                <span className="inline-flex items-center h-6 px-2.5 rounded-full bg-primary-soft border border-primary-line text-muted text-[11.5px] font-medium whitespace-nowrap">
                  {categoryTag}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right: Deadline, Posted time, Salary, Apply/View button */}
        <div className="flex flex-wrap sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 w-full sm:w-auto sm:shrink-0 min-w-0 pl-[62px] sm:pl-0">
          <div className="flex flex-wrap sm:flex-col items-center sm:items-end gap-x-2.5 gap-y-1 text-xs tabular-nums min-w-0">
            <span
              className={`inline-flex items-center gap-1.5 font-semibold whitespace-nowrap ${
                expired
                  ? 'text-muted'
                  : closingUrgent
                    ? 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 px-2 py-0.5 rounded-full'
                    : 'text-ink'
              }`}
            >
              <Calendar
                className={`w-[13px] h-[13px] shrink-0 ${
                  closingUrgent
                    ? 'text-rose-600 dark:text-rose-300'
                    : closingSoon
                      ? 'text-[#B84A00] dark:text-[#FFB830]'
                      : 'text-primary/75 dark:text-[#7EB6FF]'
                }`}
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>{deadlineText}</span>
            </span>
            <span className="text-muted whitespace-nowrap">{postedAgo}</span>
            {job.salary?.trim() && (
              <span className="font-semibold text-primary dark:text-[#7EB6FF] tabular-nums truncate max-w-full sm:max-w-[160px]">
                {job.salary.trim()}
              </span>
            )}
          </div>

          {safeApplyUrl ? (
            <a
              href={safeApplyUrl}
              target="_blank"
              rel="noopener noreferrer nofollow"
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              <span>{copy.applyBtn}</span>
              <ExternalLink className="w-[13px] h-[13px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
            </a>
          ) : (
            <Link
              to={`/jobs/${job.slug}`}
              className="inline-flex items-center justify-center min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 rounded-xl bg-primary-soft hover:bg-primary-tint text-primary-text text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              {copy.viewBtn}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
