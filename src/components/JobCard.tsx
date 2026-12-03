import { MapPin, Calendar, Banknote } from 'lucide-react';
import type { Job } from '../types/portal';
import { Link } from '../lib/router';
import { daysBetweenAd, formatAdDate, isJobNew } from '../lib/bsDate';
import { CompanyLogo } from './CompanyLogo';

export function JobCard({ job, todayAd }: { job: Job; todayAd: string }) {
  const daysLeft = daysBetweenAd(todayAd, job.deadline);
  const expired = daysLeft < 0;
  const closingSoon = !expired && daysLeft <= 7;
  const fresh = isJobNew(job.publishedAt, job.deadline, todayAd);

  const salaryText = job.salary?.trim();
  const deadlineLabel = expired
    ? `Closed · ${formatAdDate(job.deadline)}`
    : daysLeft === 0
      ? `Closing today · ${formatAdDate(job.deadline)}`
      : daysLeft === 1
        ? `1 day left · ${formatAdDate(job.deadline)}`
        : `${daysLeft} days left · ${formatAdDate(job.deadline)}`;

  return (
    <Link
      to={`/jobs/${job.slug}`}
      className="group block bg-white rounded-2xl p-5 sm:p-6 border border-[#E2ECF7] shadow-[0_1px_4px_rgba(30,78,140,0.04)] hover:shadow-[0_6px_20px_rgba(30,78,140,0.09)] hover:border-[#2F73BF]/50 transition-all duration-200"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3.5 min-w-0">
          <CompanyLogo company={job.company} logoUrl={job.logoUrl} />
          <div className="min-w-0">
            <p className="text-sm font-medium text-[#2F73BF] truncate">{job.company}</p>
            <h3 className="font-heading text-lg font-semibold text-[#1F2A37] group-hover:text-[#1E4E8C] transition-colors mt-0.5 leading-snug">
              {job.title}
            </h3>
          </div>
        </div>
        {expired ? (
          <span className="shrink-0 px-2.5 py-1 rounded-md text-[13px] font-semibold bg-rose-50 text-rose-700">
            Expired
          </span>
        ) : closingSoon ? (
          <span className="shrink-0 px-2.5 py-1 rounded-md text-[13px] font-semibold bg-[#FEF3DC] text-[#9A5B00]">
            Closing soon
          </span>
        ) : fresh ? (
          <span className="shrink-0 px-2.5 py-1 rounded-md text-[13px] font-semibold bg-[#EAF3FC] text-[#1E4E8C]">
            New
          </span>
        ) : null}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-[#5B6B7E]">
        <span>{job.category}</span>
        <span aria-hidden="true">·</span>
        <span>{job.jobType}</span>
        <span aria-hidden="true">·</span>
        <span>{job.experienceLevel}</span>
      </div>

      <div className="mt-4 pt-4 border-t border-[#E2ECF7] flex flex-wrap items-center justify-between gap-3 text-sm text-[#1F2A37]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] sm:text-sm text-[#5B6B7E]">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-[#2F73BF] shrink-0" />
            <span>{job.location}, Nepal</span>
          </span>
          {salaryText && (
            <span className="inline-flex items-center gap-1.5 text-[#1F2A37] font-medium tabular-nums">
              <Banknote className="w-4 h-4 text-[#2F73BF] shrink-0" />
              <span>{salaryText}</span>
            </span>
          )}
        </div>

        <span
          className={`inline-flex items-center gap-1.5 text-[13px] font-medium tabular-nums ${
            expired ? 'text-rose-700' : closingSoon ? 'text-[#9A5B00]' : 'text-[#5B6B7E]'
          }`}
        >
          <Calendar className="w-3.5 h-3.5 shrink-0" />
          <span>{deadlineLabel}</span>
        </span>
      </div>
    </Link>
  );
}
