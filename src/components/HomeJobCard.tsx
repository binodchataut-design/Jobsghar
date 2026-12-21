import { Calendar, Clock, MapPin, ShieldCheck, Star } from 'lucide-react';
import type { Job } from '../types/portal';
import { formatJobLocation } from '../types/portal';
import { Link } from '../lib/router';
import { daysBetweenAd } from '../lib/bsDate';
import { formatPostedAgoLabel } from '../lib/jobsView';
import { isSkilledFieldJob, isSkilledFieldUrgent } from '../lib/skilledField';
import {
  SITE_COPY,
  formatLocalizedShortDate,
  formatStatNumber,
  translateJobType,
  translateLocation,
  useSiteLanguage,
} from '../lib/i18n';
import { CompanyLogo } from './CompanyLogo';

export function HomeJobCard({
  job,
  todayAd,
  featured = false,
  spotlight = false,
}: {
  job: Job;
  todayAd: string;
  featured?: boolean;
  spotlight?: boolean;
}) {
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].jobCard;

  const daysLeft = daysBetweenAd(todayAd, job.deadline);
  const expired = daysLeft < 0;
  const closingSoon = !expired && !job.deadlineAuto && daysLeft <= 7;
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
      : closingSoon
        ? urgentLabel
        : `${copy.closesPrefix} ${shortDate}`;

  const postedAgo = formatPostedAgoLabel(job.publishedAt, todayAd, copy, (n) =>
    formatStatNumber(n, lang)
  );

  const rawLocation = formatJobLocation(job.location);
  const displayLocation = rawLocation ? translateLocation(rawLocation, lang) : '';
  const jobTypeTag = job.jobType ? translateJobType(job.jobType, lang) : '';

  return (
    <Link
      to={`/jobs/${job.slug}`}
      className={`group flex h-full flex-col justify-between gap-3 rounded-2xl p-4 sm:p-5 glass-card glass-card-interactive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
        featured
          ? 'border-[rgba(254,143,23,0.42)] hover:border-[rgba(254,143,23,0.68)] shadow-[0_10px_28px_-14px_rgba(254,143,23,0.22)]'
          : ''
      } ${spotlight ? 'sm:flex-row sm:items-center sm:gap-6' : ''}`}
    >
      <div className={spotlight ? 'space-y-2.5 flex-1 min-w-0' : 'space-y-2.5'}>
        <div className="flex items-start gap-3 min-w-0">
          {!isSkilledField && (
            <CompanyLogo
              company={job.company}
              logoUrl={job.logoUrl}
              className="w-10 h-10 rounded-xl! shrink-0"
            />
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-heading text-[15px] font-bold text-ink group-hover:text-primary-text line-clamp-2 leading-snug transition-colors">
                {job.title}
              </h3>
              {featured && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[rgba(254,143,23,0.16)] text-[#8A3B00] dark:text-[#FFB830] border border-[rgba(254,143,23,0.3)] shrink-0">
                  <Star className="w-3 h-3 text-[#B84A00] dark:text-[#FFB830]" strokeWidth={1.75} aria-hidden="true" />
                  <span>{copy.featuredBadge}</span>
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 mt-0.5 min-w-0">
              <p className="text-xs sm:text-sm text-muted truncate">{job.company}</p>
              {isSkilledField && job.panVerified === true && (
                <span className="inline-flex items-center gap-1 bg-[#E8F8EE] dark:bg-emerald-500/15 border border-[#CBEAD7] dark:border-emerald-500/35 text-[#146C3B] dark:text-emerald-300 rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap shrink-0">
                  <ShieldCheck className="w-3 h-3 shrink-0" strokeWidth={2} aria-hidden="true" />
                  <span>{copy.panVerifiedBadge}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {displayLocation && (
            <span className="inline-flex items-center gap-1.5 bg-primary-soft border border-primary-line text-ink rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap">
              <MapPin className="w-3.5 h-3.5 text-primary/75 dark:text-[#7EB6FF] shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{displayLocation}</span>
            </span>
          )}
          {jobTypeTag && (
            <span className="inline-flex items-center gap-1.5 bg-primary-soft border border-primary-line text-muted rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap">
              <Clock className="w-3.5 h-3.5 text-primary/75 dark:text-[#7EB6FF] shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{jobTypeTag}</span>
            </span>
          )}
          {isSkilledField && !expired && isSkilledFieldUrgent(job) && (
            <span className="inline-flex items-center gap-1 bg-accent text-on-accent rounded-full px-2 py-0.5 text-[11px] font-bold whitespace-nowrap">
              {copy.urgentBadge}
            </span>
          )}
        </div>

        {job.salary?.trim() && (
          <p className="text-xs font-semibold text-primary-text truncate">{job.salary.trim()}</p>
        )}
      </div>

      <div
        className={`flex items-center justify-between gap-2 pt-2 border-t border-primary-line text-xs text-muted tabular-nums ${
          spotlight ? 'sm:flex-col sm:items-end sm:justify-center sm:pt-0 sm:border-t-0 sm:border-l sm:pl-6 shrink-0' : ''
        }`}
      >
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <Calendar
            className={`w-3.5 h-3.5 shrink-0 ${
              closingSoon ? 'text-[#B84A00] dark:text-[#FFB830]' : 'text-primary/75 dark:text-[#7EB6FF]'
            }`}
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span>{deadlineText}</span>
        </span>
        <span className="whitespace-nowrap">{postedAgo}</span>
      </div>
    </Link>
  );
}
