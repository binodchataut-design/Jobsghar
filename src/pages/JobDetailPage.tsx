import { useState } from 'react';
import {
  ArrowLeft,
  MapPin,
  Calendar,
  Briefcase,
  Banknote,
  AlertTriangle,
  Share2,
  Check,
  Copy,
  ExternalLink,
  Globe,
  FileText,
  ArrowRight,
} from 'lucide-react';
import type { Job } from '../types/portal';
import { Link } from '../lib/router';
import { formatDualDate, isJobExpired } from '../lib/bsDate';
import { CompanyLogo } from '../components/CompanyLogo';
import { FormattedText } from '../lib/richText';
import { AdSlot } from '../components/AdSlot';
import { trackJobApplyClick, trackJobShareClick } from '../lib/analytics';

export function JobDetailPage({
  slug,
  jobs,
  todayAd,
  origin,
}: {
  slug: string;
  jobs: Job[];
  todayAd: string;
  origin: string;
}) {
  const [copied, setCopied] = useState(false);
  const job = jobs.find((j) => j.slug === slug);

  if (!job) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white rounded-2xl border border-[#E2ECF7] p-10 text-center space-y-4">
          <h1 className="font-heading text-2xl font-bold text-[#1E4E8C]">Job not found</h1>
          <p className="text-sm text-[#5B6B7E]">
            The job listing you are looking for may have been removed or the URL is incorrect.
          </p>
          <Link
            to="/jobs"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2F73BF] hover:bg-[#1E4E8C] text-white text-sm font-semibold transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Browse all jobs
          </Link>
        </div>
      </div>
    );
  }

  const expired = isJobExpired(job.deadline, todayAd);
  const pubDual = formatDualDate(job.publishedAt);
  const deadlineDual = formatDualDate(job.deadline);
  const shareUrl =
    typeof window !== 'undefined' ? window.location.href : `${origin}/jobs/${job.slug}`;
  const shareText = `${job.title} at ${job.company} (${job.location}, Nepal) on JobsGhar`;

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(`${shareText} — ${shareUrl}`)}`;
  const facebookHref = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;

  const safeApplyUrl =
    job.applyUrl && /^https?:\/\//i.test(job.applyUrl.trim()) ? job.applyUrl.trim() : undefined;
  const safeCompanyWebsite =
    job.companyWebsite && /^https:\/\//i.test(job.companyWebsite.trim())
      ? job.companyWebsite.trim()
      : undefined;
  const hasAboutCompany = Boolean(job.aboutCompany?.trim() || safeCompanyWebsite);

  const handleCopy = async () => {
    trackJobShareClick({ method: 'copy', itemSlug: job.slug, contentType: 'job' });
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2200);
      }
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
      <div className="mb-6">
        <Link
          to="/jobs"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#2F73BF] hover:text-[#1E4E8C] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Jobs
        </Link>
      </div>

      {expired && (
        <div
          role="alert"
          className="mb-6 bg-rose-50 border border-rose-200 rounded-2xl p-5 flex items-start gap-3.5 text-rose-900"
        >
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-heading text-base font-bold">This job has expired</p>
            <p className="text-sm text-rose-800">
              The application deadline ({deadlineDual.ad}) has passed. This page is kept for
              reference and is excluded from search indexing.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        <article className="lg:col-span-8 bg-white rounded-3xl border border-[#E2ECF7] shadow-[0_4px_20px_rgba(30,78,140,0.06)] p-6 sm:p-10 space-y-8">
        {/* Header */}
        <header className="space-y-4 pb-6 border-b border-[#E2ECF7]">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#5B6B7E]">
            <span className="font-semibold text-[#2F73BF]">{job.category}</span>
            <span aria-hidden="true">·</span>
            <span>{job.jobType}</span>
            <span aria-hidden="true">·</span>
            <span>{job.experienceLevel}</span>
          </div>

          <div className="flex items-start gap-4">
            <CompanyLogo company={job.company} logoUrl={job.logoUrl} />
            <div className="min-w-0 space-y-1">
              <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#1E4E8C] leading-tight">
                {job.title}
              </h1>
              <p className="text-lg font-medium text-[#1F2A37]">{job.company}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2 text-sm">
            <div className="flex items-center gap-2 text-[#5B6B7E]">
              <MapPin className="w-4 h-4 text-[#2F73BF] shrink-0" />
              <span>{job.location}, Nepal</span>
            </div>

            {job.salary && (
              <div className="flex items-center gap-2 text-[#1F2A37] font-medium tabular-nums">
                <Banknote className="w-4 h-4 text-[#2F73BF] shrink-0" />
                <span>{job.salary}</span>
              </div>
            )}

            <div className="flex items-center gap-2 text-[#5B6B7E] tabular-nums">
              <Briefcase className="w-4 h-4 text-[#2F73BF] shrink-0" />
              <span>Published: {pubDual.ad}</span>
            </div>

            <div
              className={`flex items-center gap-2 font-medium tabular-nums sm:col-span-2 lg:col-span-3 ${
                expired ? 'text-rose-700' : 'text-[#1E4E8C]'
              }`}
            >
              <Calendar className="w-4 h-4 shrink-0" />
              <span>
                Deadline: {deadlineDual.ad}
                {deadlineDual.bs ? ` (${deadlineDual.bs})` : ''}
              </span>
            </div>
          </div>
        </header>

        {/* Description */}
        <section className="space-y-3">
          <h2 className="font-heading text-xl font-semibold text-[#1F2A37]">Job Description</h2>
          <FormattedText text={job.description} />
        </section>

        {!expired && <AdSlot placement="job_after_desc" className="mt-2 mb-10" />}

        {/* Requirements */}
        <section className="space-y-3">
          <h2 className="font-heading text-xl font-semibold text-[#1F2A37]">Requirements</h2>
          {job.requirementsText && job.requirementsText.trim() ? (
            <FormattedText text={job.requirementsText} />
          ) : job.requirements && job.requirements.length > 0 ? (
            <ul className="space-y-2.5 list-disc pl-5 text-base text-[#1F2A37]/90 leading-relaxed">
              {job.requirements.map((req, idx) => (
                <li key={idx}>{req}</li>
              ))}
            </ul>
          ) : null}
        </section>

        {/* About the Company (shown only when filled) */}
        {hasAboutCompany && (
          <section className="space-y-4 pt-6 border-t border-[#E2ECF7]">
            <h2 className="font-heading text-xl font-semibold text-[#1F2A37]">
              About the Company
            </h2>
            <div className="rounded-2xl border border-[#E2ECF7] bg-[#F8FBFF] p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <CompanyLogo company={job.company} logoUrl={job.logoUrl} />
                  <p className="font-heading text-base font-bold text-[#1E4E8C] truncate">
                    {job.company}
                  </p>
                </div>
                {safeCompanyWebsite && (
                  <a
                    href={safeCompanyWebsite}
                    target="_blank"
                    rel="nofollow noopener"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E2ECF7] hover:border-[#4A90D9] text-xs font-semibold text-[#1E4E8C] transition-colors shrink-0"
                  >
                    <Globe className="w-3.5 h-3.5 text-[#2F73BF]" />
                    <span>Visit website</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
              {job.aboutCompany?.trim() && <FormattedText text={job.aboutCompany} />}
            </div>
          </section>
        )}

        {/* How to Apply */}
        <section className="bg-[#EAF3FC] rounded-2xl p-6 space-y-4">
          <h2 className="font-heading text-xl font-semibold text-[#1E4E8C]">How to Apply</h2>
          {job.howToApply?.trim() ? (
            <p className="text-sm sm:text-base text-[#1F2A37] leading-relaxed whitespace-pre-line">
              {job.howToApply}
            </p>
          ) : safeApplyUrl ? (
            <p className="text-sm sm:text-base text-[#1F2A37] leading-relaxed">
              Submit your application directly on the employer&apos;s online application page below.
            </p>
          ) : null}

          {!expired && safeApplyUrl && (
            <div className="flex flex-wrap gap-3 pt-1">
              <a
                href={safeApplyUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  trackJobApplyClick({
                    jobSlug: job.slug,
                    category: job.category,
                    location: job.location,
                    placement: 'main',
                  })
                }
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1E4E8C] hover:bg-[#2F73BF] text-white text-sm font-semibold transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                Apply Online
              </a>
            </div>
          )}
        </section>

        {/* Share Buttons */}
        <footer className="pt-4 border-t border-[#E2ECF7] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-2 text-sm font-medium text-[#5B6B7E]">
            <Share2 className="w-4 h-4 text-[#2F73BF]" />
            <span>Share this job</span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                trackJobShareClick({ method: 'whatsapp', itemSlug: job.slug, contentType: 'job' })
              }
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold transition-colors"
            >
              WhatsApp
            </a>
            <a
              href={facebookHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                trackJobShareClick({ method: 'facebook', itemSlug: job.slug, contentType: 'job' })
              }
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#EAF3FC] hover:bg-[#DCEBFA] text-[#1E4E8C] text-xs font-semibold transition-colors"
            >
              Facebook
            </a>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EAF3FC] hover:bg-[#DCEBFA] text-[#1E4E8C] text-xs font-semibold transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Link copied' : 'Copy link'}</span>
            </button>
          </div>
        </footer>
      </article>

        {/* Job Detail Sidebar */}
        <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
          {/* Quick Summary Card */}
          <div className="bg-white rounded-3xl border border-[#E2ECF7] shadow-[0_4px_20px_rgba(30,78,140,0.05)] p-6 space-y-4">
            <h2 className="font-heading text-base font-bold text-[#1E4E8C]">Job Snapshot</h2>
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between gap-2 border-b border-[#E2ECF7] pb-2">
                <dt className="text-[#5B6B7E]">Category</dt>
                <dd className="font-medium text-[#1F2A37] text-right">{job.category}</dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-[#E2ECF7] pb-2">
                <dt className="text-[#5B6B7E]">District</dt>
                <dd className="font-medium text-[#1F2A37] text-right">{job.location}</dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-[#E2ECF7] pb-2">
                <dt className="text-[#5B6B7E]">Type</dt>
                <dd className="font-medium text-[#1F2A37] text-right">{job.jobType}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#5B6B7E]">Deadline</dt>
                <dd className={`font-semibold text-right tabular-nums ${expired ? 'text-rose-700' : 'text-[#1E4E8C]'}`}>
                  {deadlineDual.ad}
                </dd>
              </div>
            </dl>
            {!expired && safeApplyUrl && (
              <a
                href={safeApplyUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  trackJobApplyClick({
                    jobSlug: job.slug,
                    category: job.category,
                    location: job.location,
                    placement: 'sidebar',
                  })
                }
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1E4E8C] hover:bg-[#2F73BF] text-white text-sm font-semibold transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Apply Online</span>
              </a>
            )}
          </div>

          {/* Build Your CV Sidebar CTA */}
          <div className="bg-[#EAF3FC] rounded-3xl border border-[#D3E4F6] p-6 space-y-3.5">
            <div className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-white text-[#1E4E8C]">
              <FileText className="w-5 h-5" />
            </div>
            <h2 className="font-heading text-lg font-bold text-[#1E4E8C]">
              Need a CV for this job?
            </h2>
            <p className="text-sm text-[#1F2A37] leading-relaxed">
              Create a clean, ATS-friendly CV in English or Nepali and download it as PDF in
              minutes—100% free and saved only in your browser.
            </p>
            <Link
              to="/resume-builder"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#F5A623] hover:opacity-90 text-[#1F2A37] text-sm font-semibold transition-opacity"
            >
              <span>Build your CV</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {!expired && <AdSlot placement="job_sidebar" className="hidden lg:block pt-2" />}
        </aside>
      </div>
    </div>
  );
}
