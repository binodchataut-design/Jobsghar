import { Calendar, Clock, Loader2, MapPin, Phone, ShieldCheck, Zap } from 'lucide-react';
import type { Job } from '../types/portal';
import { formatJobLocation } from '../types/portal';
import { Link, useRouter } from '../lib/router';
import { daysBetweenAd, isJobNew } from '../lib/bsDate';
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
  translateExperienceLevel,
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

export function JobCard({ job, todayAd }: { job: Job; todayAd: string }) {
  const { lang } = useSiteLanguage();
  const { navigate } = useRouter();
  const copy = SITE_COPY[lang].jobCard;

  const daysLeft = daysBetweenAd(todayAd, job.deadline);
  const expired = daysLeft < 0;
  const closingSoon = !expired && !job.deadlineAuto && daysLeft <= 7;
  const fresh = !expired && !closingSoon && isJobNew(job.publishedAt, job.deadline, todayAd);
  const postedToday = Math.max(0, daysBetweenAd(job.publishedAt, todayAd)) === 0;

  const urgentLabel =
    daysLeft === 0
      ? copy.closingToday
      : daysLeft === 1
        ? copy.oneDayLeft
        : `${formatStatNumber(daysLeft, lang)} ${copy.daysLeftSuffix}`;

  const rawLocation = formatJobLocation(job.location);
  const displayLocation = rawLocation ? translateLocation(rawLocation, lang) : '';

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

  const categoryTag = job.category ? translateJobCategory(job.category, lang) : '';
  const jobTypeTag = job.jobType ? translateJobType(job.jobType, lang) : '';
  const experienceTag =
    job.experienceLevel && job.experienceLevel !== 'Not specified'
      ? translateExperienceLevel(job.experienceLevel, lang)
      : '';

  const shortDate = formatLocalizedShortDate(job.deadline, lang);
  const deadlineText = expired
    ? `${copy.closedPrefix} ${shortDate}`
    : job.deadlineAuto
      ? copy.openUntilFilled
      : `${copy.closesPrefix} ${shortDate}`;

  const statusBadge = expired ? (
    <span className="shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold bg-rose-50 text-rose-700">
      {copy.expiredBadge}
    </span>
  ) : closingSoon ? (
    <span className="inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums bg-[#FEF3DC] text-[#9A5B00]">
      <span
        aria-hidden="true"
        className="closing-soon-dot w-1.5 h-1.5 rounded-full bg-[#9A5B00] shrink-0"
      />
      <span>{urgentLabel}</span>
    </span>
  ) : fresh ? (
    <span className="shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold bg-[#EAF3FC] text-primary-dark">
      {copy.newBadge}
    </span>
  ) : null;

  // Card layout for Skilled & Field jobs: pay first & big, work type, place, Urgent/Posted today tags, Call & WhatsApp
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
        className="group flex h-full flex-col justify-between gap-4 bg-white rounded-2xl p-5 sm:p-6 border border-[#E2ECF7] shadow-[0_1px_4px_rgba(30,78,140,0.04)] hover:shadow-[0_10px_28px_rgba(30,78,140,0.11)] hover:border-primary hover:-translate-y-[3px] transition-all duration-200 cursor-pointer"
      >
        <div className="space-y-2 min-w-0">
          {/* 1. Pay first and big + tags */}
          <div className="flex flex-wrap items-center gap-2">
            <p
              className={`font-heading text-lg sm:text-xl font-extrabold text-primary-dark tabular-nums ${
                lang === 'ne' ? 'leading-[1.45]' : 'leading-snug'
              }`}
            >
              {payLabel}
            </p>
            {isUrgent && (
              <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold bg-[#FEF3DC] text-[#9A5B00] border border-[#F5A623]/50 whitespace-nowrap shrink-0">
                <Zap className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} aria-hidden="true" />
                <span>{copy.urgentBadge}</span>
              </span>
            )}
            {!expired && postedToday && (
              <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold bg-[#EAF3FC] text-primary-dark border border-primary/25 whitespace-nowrap shrink-0">
                {copy.postedToday}
              </span>
            )}
          </div>

          {/* 2. Work type */}
          <h3 className={`card-title text-[17px] sm:text-lg ${lang === 'ne' ? 'leading-[1.45]' : 'leading-snug'}`}>
            <Link
              to={`/jobs/${job.slug}`}
              className="text-[#1F2A37] group-hover:text-primary-dark transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 rounded"
            >
              {workTypeLabel}
            </Link>
          </h3>

          {/* 3. Place + verified business name (no phone/contact person shown) */}
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted min-w-0">
            {placeLabel && (
              <span className="inline-flex items-center gap-1 min-w-0 font-medium text-[#1F2A37]">
                <MapPin
                  className="w-4 h-4 text-primary shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span className="truncate">{placeLabel}</span>
              </span>
            )}
            {job.company && (
              <span className="inline-flex items-center gap-1.5 font-medium text-[#1F2A37] min-w-0 max-w-full">
                <span className="truncate max-w-full">{job.company}</span>
                {job.panVerified === true && (
                  <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold bg-[#E8F8EE] text-[#146C3B] border border-[#CBEAD7] whitespace-nowrap shrink-0">
                    <ShieldCheck className="w-3 h-3 shrink-0" strokeWidth={2} aria-hidden="true" />
                    <span>{copy.panVerifiedBadge}</span>
                  </span>
                )}
              </span>
            )}
          </p>
        </div>

        {/* 4. Call + WhatsApp logged reveal buttons (no raw phone in HTML) */}
        <div className="pt-1 space-y-2">
          {expired ? (
            <Link
              to={`/jobs/${job.slug}`}
              className="inline-flex items-center justify-center w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#EAF3FC] hover:bg-[#DCEBFA] text-primary-dark text-sm font-semibold transition-colors"
            >
              {copy.viewBtn}
            </Link>
          ) : isKaamContactUnavailable(job) ? (
            <p
              className={`rounded-xl bg-[#F8FAFC] border border-[#E2ECF7] px-3.5 py-2.5 text-xs sm:text-sm font-medium text-muted ${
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
                <div className="space-y-2.5">
                  {(callEnabled || waEnabled) && (
                    <div
                      className={`grid gap-2.5 ${
                        callEnabled && waEnabled ? 'grid-cols-2' : 'grid-cols-1'
                      }`}
                    >
                      {callEnabled &&
                        (!callWindowOpen ? (
                          <button
                            type="button"
                            disabled
                            onClick={(e) => e.stopPropagation()}
                            className={`inline-flex items-center justify-center gap-1.5 min-h-[48px] px-4 py-2.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-500 text-xs sm:text-sm font-semibold cursor-not-allowed ${
                              lang === 'ne' ? 'leading-[1.45] tracking-normal' : ''
                            }`}
                          >
                            <Phone className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                            <span>{copy.notTakingCallsNow}</span>
                          </button>
                        ) : revealed?.telHref ? (
                          <a
                            href={revealed.telHref}
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl bg-primary-dark hover:bg-primary active:scale-[0.98] text-white text-sm font-semibold tabular-nums transition-all focus-visible:outline-2 focus-visible:outline-primary-dark focus-visible:outline-offset-2"
                          >
                            <Phone className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                            <span>{revealed.phone}</span>
                          </a>
                        ) : (
                          <button
                            type="button"
                            disabled={loadingChannel !== null}
                            onClick={(e) => {
                              e.stopPropagation();
                              void triggerReveal('call', true);
                            }}
                            className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl bg-primary-dark hover:bg-primary active:scale-[0.98] disabled:opacity-70 text-white text-sm font-semibold transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-primary-dark focus-visible:outline-offset-2"
                          >
                            {loadingChannel === 'call' ? (
                              <Loader2 className="w-4 h-4 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                            ) : (
                              <Phone className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                            )}
                            <span>{loadingChannel === 'call' ? copy.revealingNumber : copy.callBtn}</span>
                          </button>
                        ))}

                      {waEnabled &&
                        (revealed?.waHref ? (
                          <a
                            href={revealed.waHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-sm font-semibold transition-all focus-visible:outline-2 focus-visible:outline-emerald-700 focus-visible:outline-offset-2"
                          >
                            <WhatsAppIcon />
                            <span>{copy.openWhatsappBtn}</span>
                          </a>
                        ) : (
                          <button
                            type="button"
                            disabled={loadingChannel !== null}
                            onClick={(e) => {
                              e.stopPropagation();
                              void triggerReveal('whatsapp', true);
                            }}
                            className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-70 text-white text-sm font-semibold transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-700 focus-visible:outline-offset-2"
                          >
                            {loadingChannel === 'whatsapp' ? (
                              <Loader2 className="w-4 h-4 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                            ) : (
                              <WhatsAppIcon />
                            )}
                            <span>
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
            <p className={`text-xs text-[#9A5B00] font-medium ${lang === 'ne' ? 'leading-[1.45] tracking-normal' : ''}`}>
              {closedCallMessage}
            </p>
          )}

          {revealError && (
            <div
              role="status"
              onClick={(e) => e.stopPropagation()}
              className={`flex flex-wrap items-center gap-2 text-xs text-rose-700 font-medium ${
                lang === 'ne' ? 'leading-[1.45] tracking-normal' : ''
              }`}
            >
              <span>{revealError}</span>
              <button
                type="button"
                onClick={() => retryReveal()}
                className="underline font-semibold text-primary-dark cursor-pointer"
              >
                {copy.retryBtn}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <Link
      to={`/jobs/${job.slug}`}
      className="group flex h-full flex-col justify-between gap-4 bg-white rounded-2xl p-5 sm:p-6 border border-[#E2ECF7] shadow-[0_1px_4px_rgba(30,78,140,0.04)] hover:shadow-[0_10px_28px_rgba(30,78,140,0.11)] hover:border-primary hover:-translate-y-[3px] active:scale-[0.99] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
    >
      {/* Top Row: Logo, Title + Subtitle, Single Status Badge */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3.5 min-w-0 flex-1">
          <CompanyLogo company={job.company} logoUrl={job.logoUrl} className="rounded-xl!" />
          <div className="min-w-0 flex-1">
            <h3 className="card-title group-hover:text-primary-dark transition-colors">
              {job.title}
            </h3>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-muted min-w-0">
              <span className="truncate max-w-full">{job.company}</span>
              {displayLocation && (
                <span className="inline-flex items-center gap-1 min-w-0">
                  <MapPin
                    className="w-4 h-4 text-primary shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span className="truncate">{displayLocation}</span>
                </span>
              )}
            </p>
          </div>
        </div>

        {statusBadge}
      </div>

      {/* Bottom Row: Soft Pill Tags + Subtle Deadline Date */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          {categoryTag && (
            <span className="bg-[#F4F8FD] border border-[#E2ECF7] text-muted rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap">
              {categoryTag}
            </span>
          )}
          {jobTypeTag && (
            <span className="inline-flex items-center gap-1 bg-[#F4F8FD] border border-[#E2ECF7] text-muted rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap">
              <Clock
                className="w-4 h-4 text-primary shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>{jobTypeTag}</span>
            </span>
          )}
          {experienceTag && (
            <span className="bg-[#F4F8FD] border border-[#E2ECF7] text-muted rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap">
              {experienceTag}
            </span>
          )}
        </div>

        <span className="inline-flex items-center gap-1 text-xs text-muted whitespace-nowrap tabular-nums ml-auto">
          <Calendar
            className="w-4 h-4 text-primary shrink-0"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span>{deadlineText}</span>
        </span>
      </div>
    </Link>
  );
}
