import { Calendar, Clock, MapPin, Phone, ShieldCheck } from 'lucide-react';
import type { Job } from '../types/portal';
import { formatJobLocation } from '../types/portal';
import { Link, useRouter } from '../lib/router';
import { daysBetweenAd, isJobNew } from '../lib/bsDate';
import { buildTelHref, sanitizeContactPhone } from '../lib/phone';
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

export function JobCard({ job, todayAd }: { job: Job; todayAd: string }) {
  const { lang } = useSiteLanguage();
  const { navigate } = useRouter();
  const copy = SITE_COPY[lang].jobCard;

  const daysLeft = daysBetweenAd(todayAd, job.deadline);
  const expired = daysLeft < 0;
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

  const isSkilledField = job.category === 'Skilled & Field';
  const safePhone = sanitizeContactPhone(job.contactPhone);
  const telHref = !expired && isSkilledField && safePhone ? buildTelHref(safePhone) : '';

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
    <span className="shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold bg-[#EAF3FC] text-[#1E4E8C]">
      {copy.newBadge}
    </span>
  ) : null;

  // Simple card layout for Skilled & Field jobs: title, place, pay (if any), and 1-tap Call button;
  // hides experience level & gender pills when empty.
  if (isSkilledField) {
    const payText = job.salary?.trim() || '';
    return (
      <div
        onClick={(e) => {
          if ((e.target as HTMLElement).closest('a, button')) return;
          navigate(`/jobs/${job.slug}`);
        }}
        className="group flex h-full flex-col justify-between gap-4 bg-white rounded-2xl p-5 sm:p-6 border border-[#E2ECF7] shadow-[0_1px_4px_rgba(30,78,140,0.04)] hover:shadow-[0_10px_28px_rgba(30,78,140,0.11)] hover:border-[#2F73BF] hover:-translate-y-[3px] transition-all duration-200 cursor-pointer"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1.5">
            <h3 className="card-title text-[17px] sm:text-lg leading-snug">
              <Link
                to={`/jobs/${job.slug}`}
                className="text-[#1F2A37] group-hover:text-[#1E4E8C] transition-colors focus-visible:outline-2 focus-visible:outline-[#2F73BF] focus-visible:outline-offset-2 rounded"
              >
                {job.title}
              </Link>
            </h3>
            <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-base text-[#5B6B7E] min-w-0">
              {displayLocation && (
                <span className="inline-flex items-center gap-1 min-w-0 font-medium text-[#1F2A37]">
                  <MapPin
                    className="w-4 h-4 text-[#2F73BF] shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span className="truncate">{displayLocation}</span>
                </span>
              )}
              {job.company && <span className="truncate max-w-full text-sm">{job.company}</span>}
            </p>
            {(payText || job.panVerified === true) && (
              <div className="flex flex-wrap items-center gap-2">
                {payText && (
                  <p className="text-[15px] font-semibold text-[#1E4E8C] leading-[1.45]">
                    {payText}
                  </p>
                )}
                {job.panVerified === true && (
                  <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold bg-[#E8F8EE] text-[#146C3B] border border-[#CBEAD7] whitespace-nowrap shrink-0">
                    <ShieldCheck className="w-3 h-3 shrink-0" strokeWidth={2} aria-hidden="true" />
                    <span>{copy.panVerifiedBadge}</span>
                  </span>
                )}
              </div>
            )}
          </div>
          {statusBadge}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          {telHref ? (
            <a
              href={telHref}
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#F5A623] hover:opacity-95 active:scale-[0.98] text-[#1F2A37] text-sm font-semibold transition-all focus-visible:outline-2 focus-visible:outline-[#1E4E8C] focus-visible:outline-offset-2"
            >
              <Phone className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              <span>{copy.callBtn}</span>
            </a>
          ) : (
            <span className="bg-[#F4F8FD] border border-[#E2ECF7] text-[#5B6B7E] rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap">
              {categoryTag}
            </span>
          )}

          <span className="inline-flex items-center gap-1 text-xs text-[#5B6B7E] whitespace-nowrap tabular-nums ml-auto">
            <Calendar
              className="w-4 h-4 text-[#2F73BF] shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>{deadlineText}</span>
          </span>
        </div>
      </div>
    );
  }

  return (
    <Link
      to={`/jobs/${job.slug}`}
      className="group flex h-full flex-col justify-between gap-4 bg-white rounded-2xl p-5 sm:p-6 border border-[#E2ECF7] shadow-[0_1px_4px_rgba(30,78,140,0.04)] hover:shadow-[0_10px_28px_rgba(30,78,140,0.11)] hover:border-[#2F73BF] hover:-translate-y-[3px] active:scale-[0.99] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF] focus-visible:ring-offset-2"
    >
      {/* Top Row: Logo, Title + Subtitle, Single Status Badge */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3.5 min-w-0 flex-1">
          <CompanyLogo company={job.company} logoUrl={job.logoUrl} className="rounded-xl!" />
          <div className="min-w-0 flex-1">
            <h3 className="card-title group-hover:text-[#1E4E8C] transition-colors">
              {job.title}
            </h3>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-[#5B6B7E] min-w-0">
              <span className="truncate max-w-full">{job.company}</span>
              {displayLocation && (
                <span className="inline-flex items-center gap-1 min-w-0">
                  <MapPin
                    className="w-4 h-4 text-[#2F73BF] shrink-0"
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
            <span className="bg-[#F4F8FD] border border-[#E2ECF7] text-[#5B6B7E] rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap">
              {categoryTag}
            </span>
          )}
          {jobTypeTag && (
            <span className="inline-flex items-center gap-1 bg-[#F4F8FD] border border-[#E2ECF7] text-[#5B6B7E] rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap">
              <Clock
                className="w-4 h-4 text-[#2F73BF] shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>{jobTypeTag}</span>
            </span>
          )}
          {experienceTag && (
            <span className="bg-[#F4F8FD] border border-[#E2ECF7] text-[#5B6B7E] rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap">
              {experienceTag}
            </span>
          )}
        </div>

        <span className="inline-flex items-center gap-1 text-xs text-[#5B6B7E] whitespace-nowrap tabular-nums ml-auto">
          <Calendar
            className="w-4 h-4 text-[#2F73BF] shrink-0"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span>{deadlineText}</span>
        </span>
      </div>
    </Link>
  );
}
