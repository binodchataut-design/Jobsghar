import React from 'react';
import {
  Briefcase,
  Building2,
  Calendar,
  ExternalLink,
  FileSpreadsheet,
  MapPin,
  Wallet,
} from 'lucide-react';
import type { StagingDraft } from '../../types/draft';
import { CompanyLogo } from '../CompanyLogo';
import { FormattedText } from '../../lib/richText';
import {
  BlogArticleBody,
  calculateReadingTimeMinutes,
  countWords,
  getGuideCategoryPillClass,
} from '../../lib/blogRenderer';
import { JobRequirementsBlock } from '../jobDetail/JobRequirementsBlock';

export function DraftPublicPreview({ draft }: { draft: StagingDraft }) {
  if (draft.type === 'blog') {
    const words = countWords(draft.summary_en || '');
    const readMin = calculateReadingTimeMinutes(draft.summary_en || '');
    return (
      <article className="rounded-2xl border border-primary-line bg-white p-5 sm:p-8 space-y-6">
        <div className="space-y-3 border-b border-[#EEF4FB] pb-5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${getGuideCategoryPillClass(
                draft.category || 'Career Advice'
              )}`}
            >
              {draft.category || 'Career Advice'}
            </span>
            <span className="text-xs font-medium text-muted">
              {words.toLocaleString()} words · {readMin} min read
            </span>
          </div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#1F2A37] leading-tight">
            {draft.title}
          </h1>
          <p className="text-sm text-muted">By JobsGhar Editorial · Public Blog Preview</p>
        </div>

        {draft.cover_image_url && (
          <img
            src={draft.cover_image_url}
            alt={draft.title}
            className="w-full max-h-72 object-cover rounded-xl border border-primary-line"
          />
        )}

        <div className="max-w-[72ch]">
          <BlogArticleBody body={draft.summary_en || ''} />
        </div>
      </article>
    );
  }

  if (draft.type === 'tender') {
    const eligLines =
      draft.requirements && draft.requirements.length > 0
        ? draft.requirements
        : ['See the tender details above for eligibility requirements.'];
    const eligText =
      draft.requirements_text?.trim() || eligLines.map((r) => `- ${r}`).join('\n');

    return (
      <article className="rounded-2xl border border-primary-line bg-white p-5 sm:p-8 space-y-6">
        <div className="space-y-3 border-b border-[#EEF4FB] pb-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#FFF7E6] text-[#8A5200] border border-[#F5A623]/40">
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{draft.category || 'Supply & Procurement'}</span>
            </span>
            {draft.notice_number && (
              <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-primary-soft text-primary-dark">
                IFB / Notice: {draft.notice_number}
              </span>
            )}
          </div>
          <h1 className="font-heading text-2xl sm:text-[28px] font-bold text-[#1F2A37] leading-tight">
            {draft.title}
          </h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
            <span className="inline-flex items-center gap-1.5 font-semibold text-primary-dark">
              <Building2 className="w-4 h-4" />
              <span>{draft.organization}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-primary" />
              <span>{draft.location || 'Kathmandu'}</span>
            </span>
            {draft.deadline_ad && (
              <span className="inline-flex items-center gap-1.5 font-medium text-[#8A5200]">
                <Calendar className="w-4 h-4 text-[#F5A623]" />
                <span>
                  Closing: {draft.deadline_ad}
                  {draft.deadline_bs ? ` (${draft.deadline_bs} BS)` : ''}
                </span>
              </span>
            )}
            {draft.estimated_budget && (
              <span className="inline-flex items-center gap-1.5">
                <Wallet className="w-4 h-4 text-primary" />
                <span>{draft.estimated_budget}</span>
              </span>
            )}
          </div>
        </div>

        <section className="space-y-3">
          <h2 className="font-heading text-lg sm:text-xl font-bold text-primary-dark">
            Tender Overview &amp; Notice Details
          </h2>
          <FormattedText text={draft.summary_en || ''} variant="article" />
        </section>

        <section className="space-y-3 pt-2 border-t border-[#EEF4FB]">
          <h2 className="font-heading text-lg sm:text-xl font-bold text-primary-dark">
            Eligibility Requirements
          </h2>
          <JobRequirementsBlock requirementsText={eligText} requirements={eligLines} />
        </section>

        {draft.source_url && (
          <section className="space-y-3 pt-2 border-t border-[#EEF4FB]">
            {draft.how_to_apply && (
              <>
                <h2 className="font-heading text-lg sm:text-xl font-bold text-primary-dark">
                  How to Submit Bid
                </h2>
                <FormattedText text={draft.how_to_apply} variant="article" />
              </>
            )}
            <a
              href={draft.source_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-semibold"
            >
              <span>Open Official Tender Notice</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          </section>
        )}
      </article>
    );
  }

  // Public Job Detail Page exact preview
  const expYears = draft.experience_years?.trim() || '';
  const expLevel =
    draft.experience_level && draft.experience_level !== 'Not specified'
      ? draft.experience_level
      : '';
  const expValue =
    expYears && expLevel ? `${expYears} · ${expLevel}` : expYears || expLevel;
  const keyFacts: Array<{ label: string; value: string; tabular?: boolean }> = [];
  if (draft.location?.trim() && draft.location !== 'Not specified') {
    keyFacts.push({ label: 'Location', value: draft.location.trim() });
  }
  if (draft.salary?.trim() && draft.salary !== 'Not specified') {
    keyFacts.push({ label: 'Salary', value: draft.salary.trim(), tabular: true });
  }
  if (draft.job_type?.trim() && draft.job_type !== 'Not specified') {
    keyFacts.push({ label: 'Job type', value: draft.job_type.trim() });
  }
  if (expValue) {
    keyFacts.push({ label: 'Experience', value: expValue });
  }
  if (draft.vacancy_count?.trim() && draft.vacancy_count !== 'Not specified') {
    keyFacts.push({ label: 'Openings', value: draft.vacancy_count.trim(), tabular: true });
  }
  if (draft.gender?.trim() && draft.gender !== 'Not specified') {
    keyFacts.push({ label: 'Gender', value: draft.gender.trim() });
  }

  return (
    <article className="rounded-2xl border border-primary-line bg-white p-5 sm:p-8 space-y-6">
      <div className="space-y-4 border-b border-[#EEF4FB] pb-5">
        <div className="flex items-start gap-4">
          <CompanyLogo
            company={draft.organization}
            logoUrl={draft.logo_url}
            size="lg"
          />
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary-soft text-primary-dark border border-primary-line">
                {draft.category || 'Other'}
              </span>
              {draft.deadline_ad && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#FFF7E6] text-[#8A5200]">
                  <Calendar className="w-3.5 h-3.5 text-[#F5A623]" />
                  <span>
                    Deadline: {draft.deadline_ad}
                    {draft.deadline_bs ? ` (${draft.deadline_bs} BS)` : ''}
                  </span>
                </span>
              )}
            </div>
            <h1 className="font-heading text-2xl sm:text-[28px] font-bold text-primary-dark leading-tight">
              {draft.title}
            </h1>
            <p className="inline-flex items-center gap-1.5 text-sm sm:text-base font-medium text-[#1F2A37]">
              <Briefcase className="w-4 h-4 text-primary" />
              <span>{draft.organization}</span>
            </p>
          </div>
        </div>

        {keyFacts.length > 0 && (
          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
            {keyFacts.map((fact) => (
              <div
                key={fact.label}
                className="rounded-xl border border-primary-line bg-primary-soft/85 px-3 py-2 min-w-0"
              >
                <dt className="text-[11px] font-medium text-muted leading-tight truncate">
                  {fact.label}
                </dt>
                <dd
                  className={`mt-0.5 text-xs sm:text-sm font-semibold text-[#1F2A37] leading-snug break-words ${
                    fact.tabular ? 'tabular-nums' : ''
                  }`}
                >
                  {fact.value}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      {/* Job Overview (exact FormattedText component used on JobDetailPage) */}
      <section className="space-y-3">
        <h2 className="font-heading text-lg sm:text-xl font-bold text-primary-dark">
          Job Description
        </h2>
        <FormattedText text={draft.summary_en || ''} variant="article" />
      </section>

      {/* Requirements (exact JobRequirementsBlock component used on JobDetailPage) */}
      {(draft.requirements_text?.trim() || (draft.requirements && draft.requirements.length > 0)) && (
        <section className="space-y-3 pt-2 border-t border-[#EEF4FB]">
          <h2 className="font-heading text-lg sm:text-xl font-bold text-primary-dark">
            Requirements &amp; Qualifications
          </h2>
          <JobRequirementsBlock
            requirementsText={draft.requirements_text}
            requirements={draft.requirements}
          />
        </section>
      )}

      {/* About Company */}
      {draft.about_company?.trim() && (
        <section className="space-y-3 pt-2 border-t border-[#EEF4FB]">
          <h2 className="font-heading text-lg sm:text-xl font-bold text-primary-dark">
            About {draft.organization}
          </h2>
          <FormattedText text={draft.about_company} variant="article" />
        </section>
      )}

      {/* How to Apply */}
      {(draft.how_to_apply?.trim() || draft.source_url) && (
        <section className="space-y-3 pt-2 border-t border-[#EEF4FB]">
          <h2 className="font-heading text-lg sm:text-xl font-bold text-primary-dark">
            How to Apply
          </h2>
          {draft.how_to_apply?.trim() && (
            <FormattedText text={draft.how_to_apply} variant="article" />
          )}
          {draft.source_url && (
            <a
              href={draft.source_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-semibold"
            >
              <span>Apply at Original Source</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          )}
        </section>
      )}
    </article>
  );
}
