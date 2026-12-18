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
}: {
  job: Job;
  todayAd: string;
  featured?: boolean;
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
      className={`group flex h-full flex-col justify-between gap-3 rounded-2xl p-4 sm:p-5 border transition-all duration-200 motion-reduce:transition-none hover:-translate-y-0.5 motion-reduce:hover:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF] focus-visible:ring-offset-2 ${
        featured
          ? 'bg-[#FFFDF7] border-[#F5A623]/55 hover:border-[#D97706] shadow-[0_2px_10px_rgba(245,166,35,0.09)] hover:shadow-[0_10px_24px_rgba(245,166,35,0.16)]'
          : 'bg-white border-[#E2ECF7] hover:border-[#2F73BF] shadow-[0_1px_4px_rgba(30,78,140,0.04)] hover:shadow-[0_10px_24px_rgba(30,78,140,0.1)]'
      }`}
    >
      <div className="space-y-2.5">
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
              <h3 className="font-heading text-[15px] font-bold text-[#1F2A37] group-hover:text-[#1E4E8C] line-clamp-2 leading-snug transition-colors">
                {job.title}
              </h3>
              {featured && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#FEF3C7] text-[#9A5B00] border border-[#F5A623]/40 shrink-0">
                  <Star className="w-3 h-3 fill-[#F5A623] text-[#D97706]" aria-hidden="true" />
                  <span>{copy.featuredBadge}</span>
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 mt-0.5 min-w-0">
              <p className="text-xs sm:text-sm text-[#5B6B7E] truncate">{job.company}</p>
              {isSkilledField && job.panVerified === true && (
                <span className="inline-flex items-center gap-1 bg-[#E8F8EE] border border-[#CBEAD7] text-[#146C3B] rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap shrink-0">
                  <ShieldCheck className="w-3 h-3 shrink-0" strokeWidth={2} aria-hidden="true" />
                  <span>{copy.panVerifiedBadge}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {displayLocation && (
            <span className="inline-flex items-center gap-1 bg-[#F4F8FD] border border-[#E2ECF7] text-[#1F2A37] rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap">
              <MapPin className="w-3 h-3 text-[#2F73BF] shrink-0" aria-hidden="true" />
              <span>{displayLocation}</span>
            </span>
          )}
          {jobTypeTag && (
            <span className="inline-flex items-center gap-1 bg-[#F4F8FD] border border-[#E2ECF7] text-[#5B6B7E] rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap">
              <Clock className="w-3 h-3 text-[#2F73BF] shrink-0" aria-hidden="true" />
              <span>{jobTypeTag}</span>
            </span>
          )}
          {isSkilledField && !expired && isSkilledFieldUrgent(job) && (
            <span className="inline-flex items-center gap-1 bg-[#FEF3DC] border border-[#F5A623]/50 text-[#9A5B00] rounded-full px-2 py-0.5 text-[11px] font-bold whitespace-nowrap">
              {copy.urgentBadge}
            </span>
          )}
        </div>

        {job.salary?.trim() && (
          <p className="text-xs font-semibold text-[#1E4E8C] truncate">{job.salary.trim()}</p>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#F1F5F9] text-xs text-[#5B6B7E] tabular-nums">
        <span className="inline-flex items-center gap-1 whitespace-nowrap">
          <Calendar className="w-3.5 h-3.5 text-[#2F73BF] shrink-0" aria-hidden="true" />
          <span>{deadlineText}</span>
        </span>
        <span className="whitespace-nowrap">{postedAgo}</span>
      </div>
    </Link>
  );
}
