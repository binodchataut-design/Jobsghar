import { Calendar, Clock, ExternalLink, MapPin, MessageCircle, Phone, ShieldCheck, Star } from 'lucide-react';
import type { Job } from '../types/portal';
import { formatJobLocation } from '../types/portal';
import { Link, useRouter } from '../lib/router';
import { daysBetweenAd, isJobNew } from '../lib/bsDate';
import { buildTelHref, buildWhatsAppChatHref, sanitizeContactPhone } from '../lib/phone';
import { formatPostedAgoLabel, isNepalMobilePhone } from '../lib/jobsView';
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

  const isSkilledField = job.category === 'Skilled & Field';
  const safePhone = sanitizeContactPhone(job.contactPhone);
  const telHref = !expired && isSkilledField && safePhone ? buildTelHref(safePhone) : '';
  const waHref =
    !expired && isSkilledField && safePhone && isNepalMobilePhone(safePhone)
      ? buildWhatsAppChatHref(safePhone)
      : '';

  const safeApplyUrl =
    !expired && job.applyUrl && /^https?:\/\//i.test(job.applyUrl.trim())
      ? job.applyUrl.trim()
      : '';

  const containerTone = expired
    ? 'bg-[#F8FAFC] border-[#E2ECF7] opacity-70'
    : featured
      ? 'bg-[#FFFDF5] border-[#F5A623]/55 hover:border-[#D97706] shadow-[0_2px_10px_rgba(245,166,35,0.09)]'
      : 'bg-white border-[#E2ECF7] hover:border-[#2F73BF] shadow-[0_1px_3px_rgba(30,78,140,0.04)]';

  // Simple one-row layout for Skilled & Field jobs: title, place, pay, 1-tap Call + WhatsApp
  if (isSkilledField) {
    const payText = job.salary?.trim() || '';
    return (
      <div
        onClick={(e) => {
          if ((e.target as HTMLElement).closest('a, button')) return;
          navigate(`/jobs/${job.slug}`);
        }}
        className={`group rounded-2xl border p-4 transition-all duration-150 motion-reduce:transition-none hover:shadow-[0_6px_18px_rgba(30,78,140,0.09)] cursor-pointer ${containerTone}`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              {featured && !expired && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#FEF3C7] text-[#9A5B00] border border-[#F5A623]/40 shrink-0">
                  <Star className="w-3 h-3 fill-[#F5A623] text-[#D97706]" aria-hidden="true" />
                  <span>{copy.featuredBadge}</span>
                </span>
              )}
              <h3 className="font-heading text-[15px] sm:text-base font-bold text-[#1F2A37] truncate min-w-0 flex-1">
                <Link
                  to={`/jobs/${job.slug}`}
                  className="hover:text-[#1E4E8C] focus-visible:outline-2 focus-visible:outline-[#2F73BF] focus-visible:outline-offset-2 rounded"
                >
                  {job.title}
                </Link>
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-[#5B6B7E]">
              {job.panVerified === true && (
                <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold bg-[#E8F8EE] text-[#146C3B] border border-[#CBEAD7] whitespace-nowrap shrink-0">
                  <ShieldCheck className="w-3 h-3 shrink-0" strokeWidth={2} aria-hidden="true" />
                  <span>{copy.panVerifiedBadge}</span>
                </span>
              )}
              {displayLocation && (
                <span className="inline-flex items-center gap-1 font-medium text-[#1F2A37]">
                  <MapPin className="w-3.5 h-3.5 text-[#0F766E] shrink-0" aria-hidden="true" />
                  <span>{displayLocation}</span>
                </span>
              )}
              {payText && <span className="font-semibold text-[#0F766E]">{payText}</span>}
              {job.company && <span className="truncate max-w-[200px]">{job.company}</span>}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {telHref && (
              <a
                href={telHref}
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white text-xs sm:text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#0F766E] focus-visible:outline-offset-2"
              >
                <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{copy.callBtn}</span>
              </a>
            )}
            {waHref && (
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-[#EAF7F4] hover:bg-[#D5EFE9] border border-[#0F766E]/25 text-[#0F766E] text-xs sm:text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#0F766E] focus-visible:outline-offset-2"
              >
                <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{copy.whatsappBtn}</span>
              </a>
            )}
            {!telHref && (
              <Link
                to={`/jobs/${job.slug}`}
                className="inline-flex items-center justify-center min-h-[44px] px-3.5 py-2 rounded-xl bg-[#EAF3FC] hover:bg-[#DCEBFA] text-[#1E4E8C] text-xs sm:text-sm font-semibold transition-colors"
              >
                {copy.viewBtn}
              </Link>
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
      className={`group rounded-2xl border p-4 transition-all duration-150 motion-reduce:transition-none hover:shadow-[0_6px_18px_rgba(30,78,140,0.09)] cursor-pointer ${containerTone}`}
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
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#FEF3C7] text-[#9A5B00] border border-[#F5A623]/40 shrink-0">
                  <Star className="w-3 h-3 fill-[#F5A623] text-[#D97706]" aria-hidden="true" />
                  <span>{copy.featuredBadge}</span>
                </span>
              )}
              {expired ? (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 shrink-0">
                  {copy.expiredBadge}
                </span>
              ) : fresh ? (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#EAF3FC] text-[#1E4E8C] shrink-0">
                  {copy.newBadge}
                </span>
              ) : null}
              <h3 className="font-heading text-[15px] sm:text-base font-bold text-[#1F2A37] group-hover:text-[#1E4E8C] truncate min-w-0 flex-1 transition-colors">
                <Link
                  to={`/jobs/${job.slug}`}
                  className="focus-visible:outline-2 focus-visible:outline-[#2F73BF] focus-visible:outline-offset-2 rounded"
                >
                  {job.title}
                </Link>
              </h3>
            </div>

            <p className="text-sm text-[#5B6B7E] truncate">{job.company}</p>

            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              {displayLocation && (
                <span className="inline-flex items-center gap-1 bg-[#F4F8FD] border border-[#E2ECF7] text-[#1F2A37] rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap">
                  <MapPin className="w-3.5 h-3.5 text-[#2F73BF] shrink-0" aria-hidden="true" />
                  <span>{displayLocation}</span>
                </span>
              )}
              {jobTypeTag && (
                <span className="inline-flex items-center gap-1 bg-[#F4F8FD] border border-[#E2ECF7] text-[#5B6B7E] rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap">
                  <Clock className="w-3.5 h-3.5 text-[#2F73BF] shrink-0" aria-hidden="true" />
                  <span>{jobTypeTag}</span>
                </span>
              )}
              {categoryTag && (
                <span className="bg-[#F4F8FD] border border-[#E2ECF7] text-[#5B6B7E] rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap">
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
              className={`inline-flex items-center gap-1 font-semibold whitespace-nowrap ${
                expired
                  ? 'text-[#5B6B7E]'
                  : closingUrgent
                    ? 'text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full'
                    : 'text-[#1F2A37]'
              }`}
            >
              <Calendar
                className={`w-3.5 h-3.5 shrink-0 ${closingUrgent ? 'text-rose-600' : 'text-[#2F73BF]'}`}
                aria-hidden="true"
              />
              <span>{deadlineText}</span>
            </span>
            <span className="text-[#5B6B7E] whitespace-nowrap">{postedAgo}</span>
            {job.salary?.trim() && (
              <span className="font-semibold text-[#1E4E8C] truncate max-w-full sm:max-w-[160px]">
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
              className="inline-flex items-center justify-center gap-1 min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#1E4E8C] hover:bg-[#2F73BF] text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              <span>{copy.applyBtn}</span>
              <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
            </a>
          ) : (
            <Link
              to={`/jobs/${job.slug}`}
              className="inline-flex items-center justify-center min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#EAF3FC] hover:bg-[#DCEBFA] text-[#1E4E8C] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              {copy.viewBtn}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
