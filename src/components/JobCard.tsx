import { MapPin, Calendar, Banknote } from 'lucide-react';
import type { Job } from '../types/portal';
import { Link } from '../lib/router';
import { formatAdDate, isJobExpired, isJobNew } from '../lib/bsDate';
import { CompanyLogo } from './CompanyLogo';

export function JobCard({ job, todayAd }: { job: Job; todayAd: string }) {
  const expired = isJobExpired(job.deadline, todayAd);
  const fresh = isJobNew(job.publishedAt, job.deadline, todayAd);

  return (
    <Link
      to={`/jobs/${job.slug}`}
      className="group block bg-white rounded-2xl p-6 border border-[#E2ECF7] shadow-[0_2px_14px_rgba(30,78,140,0.05)] hover:shadow-[0_8px_24px_rgba(30,78,140,0.1)] hover:border-[#4A90D9]/50 transition-all duration-200"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3.5 min-w-0">
          <CompanyLogo company={job.company} logoUrl={job.logoUrl} />
          <div className="min-w-0">
            <p className="text-sm font-medium text-[#4A90D9] truncate">{job.company}</p>
            <h3 className="font-heading text-lg font-semibold text-[#1F2A37] group-hover:text-[#1E4E8C] transition-colors mt-0.5 leading-snug">
              {job.title}
            </h3>
          </div>
        </div>
        {expired ? (
          <span className="shrink-0 px-2.5 py-1 rounded-md text-xs font-semibold bg-rose-50 text-rose-700">
            Expired
          </span>
        ) : fresh ? (
          <span className="shrink-0 px-2.5 py-1 rounded-md text-xs font-semibold bg-[#EAF3FC] text-[#1E4E8C]">
            New
          </span>
        ) : null}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#6B7A8C]">
        <span>{job.category}</span>
        <span aria-hidden="true">·</span>
        <span>{job.jobType}</span>
        <span aria-hidden="true">·</span>
        <span>{job.experienceLevel}</span>
      </div>

      <div className="mt-5 pt-4 border-t border-[#F0F4F9] flex flex-wrap items-center justify-between gap-3 text-sm text-[#1F2A37]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs sm:text-sm text-[#6B7A8C]">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-[#4A90D9] shrink-0" />
            <span>{job.location}, Nepal</span>
          </span>
          {job.salary && (
            <span className="inline-flex items-center gap-1.5 text-[#1F2A37] font-medium tabular-nums">
              <Banknote className="w-4 h-4 text-[#4A90D9] shrink-0" />
              <span>{job.salary}</span>
            </span>
          )}
        </div>

        <span
          className={`inline-flex items-center gap-1.5 text-xs font-medium tabular-nums ${
            expired ? 'text-rose-600' : 'text-[#6B7A8C]'
          }`}
        >
          <Calendar className="w-3.5 h-3.5 shrink-0" />
          <span>{expired ? 'Closed' : 'Deadline:'} {formatAdDate(job.deadline)}</span>
        </span>
      </div>
    </Link>
  );
}
