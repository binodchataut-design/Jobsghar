import { applicantLabel, isConsultancy } from '../lib/features';
import { Suspense, lazy } from 'react';
import { Calendar, Clock, MapPin, Phone, ShieldCheck, Zap } from 'lucide-react';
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
  getNepaliLangAttr,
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
import { Icon } from './ui/icon';
import { Button, buttonVariants } from './ui/button';

const LazyKaamAuthModal = lazy(() =>
  import('./kaam/auth/KaamAuthModal').then((m) => ({
    default: m.KaamAuthModal,
  }))
);

export function JobCard({
  job,
  todayAd,
  featured,
}: {
  job: Job;
  todayAd: string;
  featured?: boolean;
}) {
  const { lang } = useSiteLanguage();
  const { navigate } = useRouter();
  const copy = SITE_COPY[lang].jobCard;

  const isFeatured = Boolean(featured ?? job.featured);
  const daysLeft = daysBetweenAd(todayAd, job.deadline);
  const expired = daysLeft < 0;
  const closingUrgent = !expired && !job.deadlineAuto && daysLeft <= 3;
  const fresh = !expired && isJobNew(job.publishedAt, job.deadline, todayAd, job.createdAt);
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
    authModalOpen: revealAuthModalOpen,
    closeAuthModal: closeRevealAuthModal,
    handleAuthSuccess: handleRevealAuthSuccess,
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

  const categoryTag = job.category
    ? [translateJobCategory(job.category, lang), isConsultancy(job) ? applicantLabel(job.applicantType, lang) : '']
        .filter(Boolean)
        .join(' · ')
    : '';
  const jobTypeTag = job.jobType ? translateJobType(job.jobType, lang) : '';
  const cleanSalary = job.salary?.trim() || '';

  const shortDate = formatLocalizedShortDate(job.deadline, lang);
  const deadlineText = expired
    ? `${copy.closedPrefix} ${shortDate}`
    : job.deadlineAuto
      ? copy.openUntilFilled
      : closingUrgent
        ? urgentLabel
        : `${copy.closesPrefix} ${shortDate}`;

  const postedAgo = formatPostedAgoLabel(job.publishedAt, todayAd, copy, (n) =>
    formatStatNumber(n, lang)
  );

  const cardSurfaceClass =
    isFeatured && !expired
      ? 'glass-card-featured glass-card-interactive'
      : 'glass-card glass-card-interactive';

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
        className={`group flex h-full flex-col justify-between gap-4 ${cardSurfaceClass} rounded-2xl p-5 sm:p-6 cursor-pointer`}
      >
        <div className="space-y-2 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p
              lang={getNepaliLangAttr(payLabel, lang)}
              className={`font-heading text-lg sm:text-xl font-extrabold text-navy tabular-nums ${
                lang === 'ne' ? 'leading-[1.45]' : 'leading-snug'
              }`}
            >
              {payLabel}
            </p>
            {isFeatured && !expired && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)] border border-[var(--tone-amber-fg)]/30 whitespace-nowrap shrink-0">
                {copy.featuredBadge}
              </span>
            )}
            {isUrgent && (
              <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)] border border-[var(--tone-amber-fg)]/30 whitespace-nowrap shrink-0">
                <Icon icon={Zap} size="xs" tone="amber" />
                <span>{copy.urgentBadge}</span>
              </span>
            )}
            {!expired && (fresh || postedToday) && (
              <span className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold bg-primary-soft text-navy border border-primary-line whitespace-nowrap shrink-0">
                {postedToday ? copy.postedToday : copy.newBadge}
              </span>
            )}
          </div>

          <h3
            lang={getNepaliLangAttr(workTypeLabel, lang)}
            className={`card-title text-[17px] sm:text-lg ${lang === 'ne' ? 'leading-[1.45]' : 'leading-snug'}`}
          >
            <Link
              to={`/jobs/${job.slug}`}
              className="text-navy group-hover:text-primary dark:group-hover:text-[#7EB6FF] transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 rounded"
            >
              {workTypeLabel}
            </Link>
          </h3>

          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted min-w-0">
            {placeLabel && (
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <Icon icon={MapPin} size="sm" tone="cyan" />
                <span className="truncate">{placeLabel}</span>
              </span>
            )}
            {job.company && (
              <span className="inline-flex items-center gap-1.5 font-medium text-ink min-w-0 max-w-full">
                <span lang={getNepaliLangAttr(job.company, lang)} className="truncate max-w-full">
                  {job.company}
                </span>
                {job.panVerified === true && (
                  <span className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)] border border-[var(--tone-green-fg)]/25 whitespace-nowrap shrink-0">
                    <Icon icon={ShieldCheck} size="xs" tone="green" />
                    <span>{copy.panVerifiedBadge}</span>
                  </span>
                )}
              </span>
            )}
          </p>
        </div>

        <div className="pt-1 space-y-2">
          {expired ? (
            <Link
              to={`/jobs/${job.slug}`}
              className={buttonVariants({ variant: 'primary', size: 'full' })}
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
                <div className="space-y-2.5">
                  {(callEnabled || waEnabled) && (
                    <div
                      className={`grid gap-2.5 ${
                        callEnabled && waEnabled ? 'grid-cols-2' : 'grid-cols-1'
                      }`}
                    >
                      {callEnabled &&
                        (!callWindowOpen ? (
                          <Button
                            type="button"
                            variant="secondary"
                            size="lg"
                            disabled
                            onClick={(e) => e.stopPropagation()}
                            className={lang === 'ne' ? 'leading-[1.45] tracking-normal' : undefined}
                          >
                            <Icon icon={Phone} size="sm" />
                            <span>{copy.notTakingCallsNow}</span>
                          </Button>
                        ) : revealed?.telHref ? (
                          <a
                            href={revealed.telHref}
                            onClick={(e) => e.stopPropagation()}
                            className={buttonVariants({
                              variant: 'toneSoft',
                              tone: 'blue',
                              size: 'lg',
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
                            size="lg"
                            loading={loadingChannel === 'call'}
                            disabled={loadingChannel !== null}
                            leadingIcon={<Icon icon={Phone} size="sm" tone="blue" />}
                            onClick={(e) => {
                              e.stopPropagation();
                              void triggerReveal('call', true);
                            }}
                          >
                            <span>{loadingChannel === 'call' ? copy.revealingNumber : copy.callBtn}</span>
                          </Button>
                        ))}

                      {waEnabled &&
                        (revealed?.waHref ? (
                          <a
                            href={revealed.waHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className={buttonVariants({
                              variant: 'toneSoft',
                              tone: 'green',
                              size: 'lg',
                            })}
                          >
                            <WhatsAppIcon />
                            <span>{copy.openWhatsappBtn}</span>
                          </a>
                        ) : (
                          <Button
                            type="button"
                            variant="toneSoft"
                            tone="green"
                            size="lg"
                            loading={loadingChannel === 'whatsapp'}
                            disabled={loadingChannel !== null}
                            leadingIcon={<WhatsAppIcon />}
                            onClick={(e) => {
                              e.stopPropagation();
                              void triggerReveal('whatsapp', true);
                            }}
                          >
                            <span>
                              {loadingChannel === 'whatsapp' ? copy.revealingNumber : copy.whatsappBtn}
                            </span>
                          </Button>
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
            <p className={`text-xs text-[var(--tone-amber-fg)] font-medium ${lang === 'ne' ? 'leading-[1.45] tracking-normal' : ''}`}>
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
              <Button
                type="button"
                variant="link"
                size="sm"
                onClick={() => retryReveal()}
              >
                {copy.retryBtn}
              </Button>
            </div>
          )}
        </div>

        {revealAuthModalOpen && (
          <div onClick={(e) => e.stopPropagation()}>
            <Suspense fallback={null}>
              <LazyKaamAuthModal
                open={revealAuthModalOpen}
                initialTab="signin"
                defaultRole="employee"
                onClose={closeRevealAuthModal}
                onSuccess={handleRevealAuthSuccess}
              />
            </Suspense>
          </div>
        )}
      </div>
    );
  }

  return (
    <Link
      to={`/jobs/${job.slug}`}
      className={`group flex h-full flex-col justify-between gap-3.5 ${cardSurfaceClass} rounded-2xl p-5 sm:p-6 active:scale-[0.995] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2`}
    >
      <div className="space-y-2.5 min-w-0">
        {/* 1. Title + chips & 2. Employer */}
        <div className="flex items-start gap-3.5 min-w-0">
          <CompanyLogo company={job.company} logoUrl={job.logoUrl} className="rounded-xl! shrink-0" />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-start justify-between gap-2">
              <h3
                lang={getNepaliLangAttr(job.title, lang)}
                className="card-title group-hover:text-primary dark:group-hover:text-[#7EB6FF] transition-colors"
              >
                {job.title}
              </h3>
              {(expired || isFeatured || fresh) && (
                <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
                  {expired ? (
                    <span className="whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300">
                      {copy.expiredBadge}
                    </span>
                  ) : (
                    <>
                      {isFeatured && (
                        <span className="whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-bold bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)] border border-[var(--tone-amber-fg)]/30">
                          {copy.featuredBadge}
                        </span>
                      )}
                      {fresh && (
                        <span className="whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold bg-primary-soft text-navy border border-primary-line">
                          {copy.newBadge}
                        </span>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>

            <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted min-w-0">
              <span lang={getNepaliLangAttr(job.company, lang)} className="font-medium text-ink truncate max-w-full">
                {job.company}
              </span>
              {displayLocation && (
                <span className="inline-flex items-center gap-1.5 min-w-0 whitespace-nowrap">
                  <Icon icon={MapPin} size="sm" tone="cyan" />
                  <span className="truncate">{displayLocation}</span>
                </span>
              )}
              {jobTypeTag && (
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <Icon icon={Clock} size="sm" tone="violet" />
                  <span>{jobTypeTag}</span>
                </span>
              )}
              {categoryTag && (
                <span className="text-xs text-muted whitespace-nowrap">· {categoryTag}</span>
              )}
            </p>
          </div>
        </div>

        {/* 3. Bold salary if present */}
        {cleanSalary && (
          <p lang={getNepaliLangAttr(cleanSalary, lang)} className="text-sm font-bold text-navy tabular-nums truncate">
            {cleanSalary}
          </p>
        )}
      </div>

      {/* 4. Deadline row + muted posted X ago */}
      <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-primary-line text-xs tabular-nums">
        {closingUrgent ? (
          <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-semibold whitespace-nowrap bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)] border border-[var(--tone-amber-fg)]/30">
            <Icon icon={Calendar} size="sm" tone="amber" />
            <span>{deadlineText}</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-muted whitespace-nowrap">
            <Icon icon={Calendar} size="sm" tone="amber" />
            <span>{deadlineText}</span>
          </span>
        )}
        <span className="text-muted whitespace-nowrap">{postedAgo}</span>
      </div>
    </Link>
  );
}
