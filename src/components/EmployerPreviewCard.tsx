import { Building2, CheckCircle2, Clock, MapPin, ShieldCheck } from 'lucide-react';
import { SITE_COPY, useSiteLanguage } from '../lib/i18n';
import { IconBadge } from './IconBadge';

/**
 * SSR-safe live employer job-card preview shown in the Home "Post a job for free" section.
 * Shows employers what their vacancy looks like once published, plus the 3-step free flow.
 */
export function EmployerPreviewCard() {
  const { lang } = useSiteLanguage();
  const preview = SITE_COPY[lang].home.postJobPreview;

  return (
    <div className="relative w-full max-w-[380px] mx-auto" aria-hidden="true">
      {/* Soft angled backdrop layer */}
      <div className="absolute -inset-1.5 rounded-2xl bg-[#DCEBFA]/70 -rotate-1 pointer-events-none" />

      <div className="relative rounded-2xl border border-[#D3E4F6] bg-white shadow-[0_14px_36px_rgba(30,78,140,0.12)] overflow-hidden text-left transition-transform duration-200 hover:-translate-y-[3px]">
        {/* Top status bar */}
        <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-[#F8FBFF] border-b border-[#E2ECF7]">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#1E4E8C]">
            <span className="closing-soon-dot w-2 h-2 rounded-full bg-[#4CAF8E]" />
            <span>{preview.statusBar}</span>
          </span>
          <span className="rounded-full bg-[#FEF3DC] border border-[#F5A623]/30 px-2.5 py-0.5 text-[10px] font-semibold text-[#9A5B00]">
            {preview.feeBadge}
          </span>
        </div>

        {/* Mock published job card */}
        <div className="p-4 sm:p-5 space-y-3.5">
          <div className="flex items-start gap-3">
            <IconBadge size="sm" tone="blue">
              <Building2 className="w-6 h-6" strokeWidth={1.75} />
            </IconBadge>
            <div className="min-w-0 flex-1">
              <p className="font-heading text-[15px] font-semibold text-[#1F2A37] leading-snug">
                {preview.jobTitle}
              </p>
              <p className="text-xs text-[#5B6B7E] mt-0.5">{preview.company}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#EAF3FC] border border-[#D3E4F6] px-2.5 py-0.5 font-medium text-[#1E4E8C]">
              <MapPin className="w-3 h-3 text-[#2F73BF]" strokeWidth={2} />
              <span>{preview.location}</span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F4F8FD] border border-[#E2ECF7] px-2.5 py-0.5 font-medium text-[#5B6B7E]">
              <Clock className="w-3 h-3 text-[#2F73BF]" strokeWidth={2} />
              <span>{preview.jobType}</span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F6F3] border border-[#0F766E]/15 px-2.5 py-0.5 font-medium text-[#0F766E]">
              <ShieldCheck className="w-3 h-3" strokeWidth={2} />
              <span>{preview.reviewedBadge}</span>
            </span>
          </div>

          {/* 3-step micro-flow */}
          <div className="pt-3 border-t border-[#E2ECF7] grid grid-cols-3 gap-2 text-center">
            {preview.steps.map((step, idx) => (
              <div
                key={step}
                className="rounded-xl bg-[#F8FBFF] border border-[#E2ECF7] px-2 py-2 space-y-1"
              >
                <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#EAF3FC] text-[10px] font-bold text-[#1E4E8C] tabular-nums">
                  {idx + 1}
                </span>
                <p className="text-[10.5px] font-medium text-[#1F2A37] leading-tight">{step}</p>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#5B6B7E]">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#2F73BF] shrink-0" strokeWidth={2} />
            <span>{preview.minFieldsNote}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
