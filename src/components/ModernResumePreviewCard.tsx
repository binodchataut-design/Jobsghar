import { Mail, MapPin, Phone } from 'lucide-react';
import { SITE_COPY, useSiteLanguage } from '../lib/i18n';

/**
 * Crisp, SSR-safe modern resume sample card displayed in the Home Resume Builder section.
 * Mirrors the JobsGhar "Modern Blue" A4 CV template with realistic Nepali candidate sample data.
 */
export function ModernResumePreviewCard() {
  const { lang } = useSiteLanguage();
  const sample = SITE_COPY[lang].home.resumeSample;

  return (
    <div className="relative w-full max-w-[320px] mx-auto" aria-hidden="true">
      {/* Subtle stacked sheet shadow behind the CV */}
      <div className="absolute -inset-1.5 rounded-2xl bg-[#DCEBFA]/70 rotate-2 pointer-events-none" />

      <div className="relative rounded-2xl border border-[#D3E4F6] bg-white shadow-[0_14px_36px_rgba(30,78,140,0.14)] overflow-hidden text-left">
        {/* Modern Blue Header + Amber Accent */}
        <div className="bg-[linear-gradient(135deg,#1E4E8C_0%,#2F73BF_100%)] px-4 py-3.5 text-white border-b-[3px] border-[#F5A623]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-heading text-[15px] font-bold leading-snug text-white">
                {sample.name}
              </p>
              <p className="text-[11px] font-medium text-[#EAF3FC] mt-0.5">{sample.role}</p>
            </div>
            <span className="shrink-0 rounded-full bg-white/15 border border-white/25 px-2 py-0.5 text-[10px] font-semibold text-white">
              {sample.badge}
            </span>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-[#EAF3FC]/90">
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-2.5 h-2.5 shrink-0" strokeWidth={2} />
              <span>{sample.city}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <Phone className="w-2.5 h-2.5 shrink-0" strokeWidth={2} />
              <span>{sample.phone}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <Mail className="w-2.5 h-2.5 shrink-0" strokeWidth={2} />
              <span>{sample.email}</span>
            </span>
          </div>
        </div>

        {/* CV Body */}
        <div className="p-4 space-y-3 text-[#1F2A37]">
          {/* Summary */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#1E4E8C] border-b border-[#E2ECF7] pb-1">
              {sample.summaryHeading}
            </p>
            <p className="mt-1.5 text-[11px] leading-[1.5] text-[#5B6B7E]">
              {sample.summaryText}
            </p>
          </div>

          {/* Experience */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#1E4E8C] border-b border-[#E2ECF7] pb-1">
              {sample.experienceHeading}
            </p>
            <div className="mt-1.5 space-y-1">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-[11px] font-semibold text-[#1F2A37]">{sample.expRole}</p>
                <span className="text-[10px] text-[#5B6B7E] tabular-nums shrink-0">
                  {sample.expYears}
                </span>
              </div>
              <p className="text-[10px] font-medium text-[#2F73BF]">{sample.expCompany}</p>
              <p className="text-[10.5px] leading-[1.45] text-[#5B6B7E]">{sample.expBullet}</p>
            </div>
          </div>

          {/* Education */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#1E4E8C] border-b border-[#E2ECF7] pb-1">
              {sample.educationHeading}
            </p>
            <div className="mt-1.5 flex items-baseline justify-between gap-2">
              <p className="text-[11px] font-semibold text-[#1F2A37]">{sample.eduDegree}</p>
              <span className="text-[10px] text-[#5B6B7E] tabular-nums shrink-0">
                {sample.eduYear}
              </span>
            </div>
            <p className="text-[10px] text-[#5B6B7E]">{sample.eduSchool}</p>
          </div>

          {/* Skills */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#1E4E8C] border-b border-[#E2ECF7] pb-1">
              {sample.skillsHeading}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {sample.skills.map((skill) => (
                <span
                  key={skill}
                  className="rounded-full bg-[#EAF3FC] border border-[#D3E4F6] px-2 py-0.5 text-[10px] font-medium text-[#1E4E8C]"
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
