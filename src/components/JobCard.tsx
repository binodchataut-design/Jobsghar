import type { Job } from '../types/portal';
import { Link } from '../lib/router';
import { daysBetweenAd, formatShortAdDate, isJobNew } from '../lib/bsDate';
import { CompanyLogo } from './CompanyLogo';

export function JobCard({ job, todayAd }: { job: Job; todayAd: string }) {
  const daysLeft = daysBetweenAd(todayAd, job.deadline);
  const expired = daysLeft < 0;
  const closingSoon = !expired && daysLeft <= 7;
  const fresh = !expired && !closingSoon && isJobNew(job.publishedAt, job.deadline, todayAd);

  const urgentLabel =
    daysLeft === 0
      ? 'Closing today'
      : daysLeft === 1
        ? '1 day left'
        : `${daysLeft} days left`;

  const subtitle = job.location?.trim()
    ? `${job.company} • ${job.location}`
    : job.company;

  const metaTags = [job.category, job.jobType, job.experienceLevel].filter((item) =>
    Boolean(item && item.trim())
  );

  const shortDate = formatShortAdDate(job.deadline);
  const deadlineText = expired ? `Closed ${shortDate}` : `Closes ${shortDate}`;

  return (
    <Link
      to={`/jobs/${job.slug}`}
      className="group flex h-full flex-col justify-between gap-4 bg-white rounded-2xl p-5 sm:p-6 border border-[#E2ECF7] shadow-[0_1px_4px_rgba(30,78,140,0.04)] hover:shadow-[0_6px_20px_rgba(30,78,140,0.09)] hover:border-[#2F73BF] hover:-translate-y-0.5 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF] focus-visible:ring-offset-2"
    >
      {/* Top Row: Logo, Title + Subtitle, Single Status Badge */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3.5 min-w-0 flex-1">
          <CompanyLogo
            company={job.company}
            logoUrl={job.logoUrl}
            className="rounded-xl!"
          />
          <div className="min-w-0 flex-1">
            <h3 className="font-heading text-lg font-semibold text-[#1F2A37] group-hover:text-[#1E4E8C] transition-colors leading-snug">
              {job.title}
            </h3>
            <p className="mt-1 text-sm text-[#5B6B7E] truncate">{subtitle}</p>
          </div>
        </div>

        {expired ? (
          <span className="shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold bg-rose-50 text-rose-700">
            Expired
          </span>
        ) : closingSoon ? (
          <span className="shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums bg-[#FEF3DC] text-[#9A5B00]">
            {urgentLabel}
          </span>
        ) : fresh ? (
          <span className="shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold bg-[#EAF3FC] text-[#1E4E8C]">
            New
          </span>
        ) : null}
      </div>

      {/* Bottom Row: Soft Pill Tags + Subtle Deadline Date */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          {metaTags.map((tag) => (
            <span
              key={tag}
              className="bg-[#F4F8FD] border border-[#E2ECF7] text-[#5B6B7E] rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap"
            >
              {tag}
            </span>
          ))}
        </div>

        <span className="text-xs text-[#5B6B7E] whitespace-nowrap tabular-nums ml-auto">
          {deadlineText}
        </span>
      </div>
    </Link>
  );
}

