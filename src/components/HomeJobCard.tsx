import { Calendar, Clock, MapPin, ShieldCheck } from 'lucide-react';
import type { Job } from '../types/portal';
import { formatJobLocation } from '../types/portal';
import { Link } from '../lib/router';
import { daysBetweenAd, isJobNew } from '../lib/bsDate';
import { formatPostedAgoLabel } from '../lib/jobsView';
import { isSkilledFieldJob, isSkilledFieldUrgent } from '../lib/skilledField';
import {
  SITE_COPY,
  formatLocalizedShortDate,
  formatStatNumber,
  getNepaliLangAttr,
  translateJobType,
  translateLocation,
  useSiteLanguage,
} from '../lib/i18n';
import { CompanyLogo } from './CompanyLogo';
import { Icon } from './ui/icon';

export function HomeJobCard({
  job,
  todayAd,
  featured = false,
}: {
  job: Job;
  todayAd: string;
  featured?: boolean;
}) {
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].jobCard;

  const daysLeft = daysBetweenAd(todayAd, job.deadline);
  const expired = daysLeft < 0;
  const closingUrgent = !expired && !job.deadlineAuto && daysLeft <= 3;
  const fresh = !expired && isJobNew(job.publishedAt, job.deadline, todayAd, job.createdAt);
  const isSkilledField = isSkilledFieldJob(job);

  const urgentLabel =
    daysLeft === 0
      ? copy.closingToday
      : daysLeft === 1
        ? copy.oneDayLeft
        : `${formatStatNumber(daysLeft, lang)} ${copy.daysLeftSuffix}`;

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

  const rawLocation = formatJobLocation(job.location);
  const displayLocation = rawLocation ? translateLocation(rawLocation, lang) : '';
  const jobTypeTag = job.jobType ? translateJobType(job.jobType, lang) : '';
  const cleanSalary = job.salary?.trim() || '';

  return (
    <Link
      to={`/jobs/${job.slug}`}
      className={`group flex h-full flex-col justify-between gap-3 rounded-2xl p-4 sm:p-5 glass-card-interactive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
        featured ? 'glass-card-featured' : 'glass-card'
      }`}
    >
      <div className="space-y-2.5 min-w-0">
        {/* 1. Title + status chips & 2. Employer */}
        <div className="flex items-start gap-3 min-w-0">
          {!isSkilledField && (
            <CompanyLogo
              company={job.company}
              logoUrl={job.logoUrl}
              className="w-10 h-10 rounded-xl! shrink-0"
            />
          )}
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-start justify-between gap-2">
              <h3
                lang={getNepaliLangAttr(job.title, lang)}
                className="font-heading text-[15.5px] font-bold text-navy group-hover:text-primary dark:group-hover:text-[#7EB6FF] line-clamp-2 leading-snug transition-colors"
              >
                {job.title}
              </h3>
              {(featured || fresh) && (
                <div className="flex items-center gap-1.5 shrink-0">
                  {featured && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)] border border-[var(--tone-amber-fg)]/30">
                      {copy.featuredBadge}
                    </span>
                  )}
                  {fresh && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-primary-soft text-navy border border-primary-line">
                      {copy.newBadge}
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0 text-xs sm:text-[13.5px] text-muted">
              <p lang={getNepaliLangAttr(job.company, lang)} className="font-medium text-ink truncate">
                {job.company}
              </p>
              {isSkilledField && job.panVerified === true && (
                <span className="inline-flex items-center gap-1.5 bg-[var(--tone-green-bg)] border border-[var(--tone-green-fg)]/25 text-[var(--tone-green-fg)] rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap shrink-0">
                  <Icon icon={ShieldCheck} size="xs" tone="green" />
                  <span>{copy.panVerifiedBadge}</span>
                </span>
              )}
              {displayLocation && (
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <Icon icon={MapPin} size="sm" tone="cyan" />
                  <span>{displayLocation}</span>
                </span>
              )}
              {jobTypeTag && (
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <Icon icon={Clock} size="sm" tone="violet" />
                  <span>{jobTypeTag}</span>
                </span>
              )}
              {isSkilledField && !expired && isSkilledFieldUrgent(job) && (
                <span className="inline-flex items-center bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)] border border-[var(--tone-amber-fg)]/30 rounded-full px-2 py-0.5 text-[11px] font-bold whitespace-nowrap">
                  {copy.urgentBadge}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* 3. Bold salary if present */}
        {cleanSalary && (
          <p lang={getNepaliLangAttr(cleanSalary, lang)} className="text-[13.5px] font-bold text-navy tabular-nums truncate">
            {cleanSalary}
          </p>
        )}
      </div>

      {/* 4. Deadline row + muted posted X ago */}
      <div
        lang={lang === 'ne' ? 'ne' : undefined}
        className="flex items-center justify-between gap-2 pt-2.5 border-t border-primary-line text-xs tabular-nums"
      >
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
