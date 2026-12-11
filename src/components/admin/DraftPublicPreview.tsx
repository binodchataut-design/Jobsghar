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
import { JobRequirementsBlock } from '../jobDetail/JobRequirementsBlock';

function renderBlogMarkdown(body: string): React.ReactNode {
  const lines = (body || '').split(/\r?\n/);
  const nodes: React.ReactNode[] = [];
  let listBuf: string[] = [];

  const flushList = (key: number) => {
    if (listBuf.length === 0) return;
    nodes.push(
      <ul
        key={`ul-${key}`}
        className="list-disc pl-6 space-y-2 text-[16px] sm:text-[17px] leading-[1.75] text-[#1F2A37]/90"
      >
        {listBuf.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    );
    listBuf = [];
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(idx);
      return;
    }
    if (line.startsWith('### ')) {
      flushList(idx);
      nodes.push(
        <h3
          key={`h3-${idx}`}
          className="font-heading text-lg sm:text-xl font-bold text-[#1E4E8C] pt-3"
        >
          {line.slice(4).trim()}
        </h3>
      );
      return;
    }
    if (line.startsWith('## ')) {
      flushList(idx);
      nodes.push(
        <h2
          key={`h2-${idx}`}
          className="font-heading text-xl sm:text-2xl font-bold text-[#1E4E8C] pt-4"
        >
          {line.slice(3).trim()}
        </h2>
      );
      return;
    }
    const bullet = line.match(/^(?:[-•*]|\d+[.)])\s+(.+)$/);
    if (bullet) {
      listBuf.push(bullet[1].trim());
      return;
    }
    flushList(idx);
    nodes.push(
      <p
        key={`p-${idx}`}
        className="text-[16px] sm:text-[17px] leading-[1.75] text-[#1F2A37]/90"
      >
        {line}
      </p>
    );
  });
  flushList(lines.length);
  return <div className="space-y-3 max-w-[72ch]">{nodes}</div>;
}

export function DraftPublicPreview({ draft }: { draft: StagingDraft }) {
  if (draft.type === 'blog') {
    return (
      <article className="rounded-2xl border border-[#DCE8F6] bg-white p-5 sm:p-8 space-y-6">
        <div className="space-y-3 border-b border-[#EEF4FB] pb-5">
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-[#EAF3FC] text-[#1E4E8C] border border-[#DCEBFA]">
            {draft.category || 'Career Advice'}
          </span>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#1F2A37] leading-tight">
            {draft.title}
          </h1>
          <p className="text-sm text-[#5B6B7E]">By JobsGhar Editorial · Public Blog Preview</p>
        </div>

        {draft.cover_image_url && (
          <img
            src={draft.cover_image_url}
            alt={draft.title}
            className="w-full max-h-72 object-cover rounded-xl border border-[#E2ECF7]"
          />
        )}

        {renderBlogMarkdown(draft.summary_en)}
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
      <article className="rounded-2xl border border-[#DCE8F6] bg-white p-5 sm:p-8 space-y-6">
        <div className="space-y-3 border-b border-[#EEF4FB] pb-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#FFF7E6] text-[#8A5200] border border-[#F5A623]/40">
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{draft.category || 'Supply & Procurement'}</span>
            </span>
            {draft.notice_number && (
              <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-[#EAF3FC] text-[#1E4E8C]">
                IFB / Notice: {draft.notice_number}
              </span>
            )}
          </div>
          <h1 className="font-heading text-2xl sm:text-[28px] font-bold text-[#1F2A37] leading-tight">
            {draft.title}
          </h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-[#5B6B7E]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#1E4E8C]">
              <Building2 className="w-4 h-4" />
              <span>{draft.organization}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#2F73BF]" />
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
                <Wallet className="w-4 h-4 text-[#2F73BF]" />
                <span>{draft.estimated_budget}</span>
              </span>
            )}
          </div>
        </div>

        <section className="space-y-3">
          <h2 className="font-heading text-lg sm:text-xl font-bold text-[#1E4E8C]">
            Tender Overview &amp; Notice Details
          </h2>
          <FormattedText text={draft.summary_en || ''} variant="article" />
        </section>

        <section className="space-y-3 pt-2 border-t border-[#EEF4FB]">
          <h2 className="font-heading text-lg sm:text-xl font-bold text-[#1E4E8C]">
            Eligibility Requirements
          </h2>
          <JobRequirementsBlock requirementsText={eligText} requirements={eligLines} />
        </section>

        {draft.source_url && (
          <section className="space-y-3 pt-2 border-t border-[#EEF4FB]">
            {draft.how_to_apply && (
              <>
                <h2 className="font-heading text-lg sm:text-xl font-bold text-[#1E4E8C]">
                  How to Submit Bid
                </h2>
                <FormattedText text={draft.how_to_apply} variant="article" />
              </>
            )}
            <a
              href={draft.source_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#2F73BF] hover:bg-[#1E4E8C] text-white text-sm font-semibold"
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
    <article className="rounded-2xl border border-[#DCE8F6] bg-white p-5 sm:p-8 space-y-6">
      <div className="space-y-4 border-b border-[#EEF4FB] pb-5">
        <div className="flex items-start gap-4">
          <CompanyLogo
            company={draft.organization}
            logoUrl={draft.logo_url}
            size="lg"
          />
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#EAF3FC] text-[#1E4E8C] border border-[#DCEBFA]">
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
            <h1 className="font-heading text-2xl sm:text-[28px] font-bold text-[#1E4E8C] leading-tight">
              {draft.title}
            </h1>
            <p className="inline-flex items-center gap-1.5 text-sm sm:text-base font-medium text-[#1F2A37]">
              <Briefcase className="w-4 h-4 text-[#2F73BF]" />
              <span>{draft.organization}</span>
            </p>
          </div>
        </div>

        {keyFacts.length > 0 && (
          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
            {keyFacts.map((fact) => (
              <div
                key={fact.label}
                className="rounded-xl border border-[#E2ECF7] bg-[#F8FBFF]/85 px-3 py-2 min-w-0"
              >
                <dt className="text-[11px] font-medium text-[#5B6B7E] leading-tight truncate">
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
        <h2 className="font-heading text-lg sm:text-xl font-bold text-[#1E4E8C]">
          Job Description
        </h2>
        <FormattedText text={draft.summary_en || ''} variant="article" />
      </section>

      {/* Requirements (exact JobRequirementsBlock component used on JobDetailPage) */}
      {(draft.requirements_text?.trim() || (draft.requirements && draft.requirements.length > 0)) && (
        <section className="space-y-3 pt-2 border-t border-[#EEF4FB]">
          <h2 className="font-heading text-lg sm:text-xl font-bold text-[#1E4E8C]">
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
          <h2 className="font-heading text-lg sm:text-xl font-bold text-[#1E4E8C]">
            About {draft.organization}
          </h2>
          <FormattedText text={draft.about_company} variant="article" />
        </section>
      )}

      {/* How to Apply */}
      {(draft.how_to_apply?.trim() || draft.source_url) && (
        <section className="space-y-3 pt-2 border-t border-[#EEF4FB]">
          <h2 className="font-heading text-lg sm:text-xl font-bold text-[#1E4E8C]">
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
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#2F73BF] hover:bg-[#1E4E8C] text-white text-sm font-semibold"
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
