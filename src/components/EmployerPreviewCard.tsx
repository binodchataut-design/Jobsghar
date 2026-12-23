import { Building2, CheckCircle2, Clock, MapPin, ShieldCheck } from 'lucide-react';
import { SITE_COPY, useSiteLanguage } from '../lib/i18n';
import { IconPod } from './ui/icon-pod';
import { ICON_TONE_META } from '../lib/iconTones';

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
      <div className="absolute -inset-1.5 rounded-2xl bg-primary-tint/80 -rotate-1 pointer-events-none" />

      <div className="relative rounded-2xl glass-card overflow-hidden text-left transition-transform duration-200 hover:-translate-y-[3px]">
        {/* Top status bar */}
        <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-primary-soft border-b border-primary-line">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-primary-text">
            <span className="closing-soon-dot w-2 h-2 rounded-full bg-emerald-500" />
            <span>{preview.statusBar}</span>
          </span>
          <span className="rounded-full bg-[#FEF7E8] dark:bg-amber-500/20 border border-[#F5A623]/30 px-2.5 py-0.5 text-[10px] font-semibold text-[#9A5B00] dark:text-[#FCD34D]">
            {preview.feeBadge}
          </span>
        </div>

        {/* Mock published job card */}
        <div className="p-4 sm:p-5 space-y-3.5">
          <div className="flex items-start gap-3">
            <IconPod size="md" look="soft" tone={ICON_TONE_META.private.tone} icon={Building2} />
            <div className="min-w-0 flex-1">
              <p className="font-heading text-[15px] font-semibold text-ink leading-snug">
                {preview.jobTitle}
              </p>
              <p className="text-xs text-muted mt-0.5">{preview.company}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft border border-primary-line px-2.5 py-0.5 font-medium text-primary-text">
              <MapPin className="w-3 h-3" strokeWidth={1.75} />
              <span>{preview.location}</span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft border border-primary-line px-2.5 py-0.5 font-medium text-muted">
              <Clock className="w-3 h-3 text-primary-text" strokeWidth={1.75} />
              <span>{preview.jobType}</span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/35 px-2.5 py-0.5 font-medium text-emerald-800 dark:text-emerald-300">
              <ShieldCheck className="w-3 h-3" strokeWidth={1.75} />
              <span>{preview.reviewedBadge}</span>
            </span>
          </div>

          {/* 3-step micro-flow */}
          <div className="pt-3 border-t border-primary-line grid grid-cols-3 gap-2 text-center">
            {preview.steps.map((step, idx) => (
              <div
                key={step}
                className="rounded-xl bg-primary-soft border border-primary-line px-2 py-2 space-y-1"
              >
                <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-primary-tint text-[10px] font-bold text-primary-text tabular-nums">
                  {idx + 1}
                </span>
                <p className="text-[10.5px] font-medium text-ink leading-tight">{step}</p>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
            <CheckCircle2 className="w-3.5 h-3.5 text-primary-text shrink-0" strokeWidth={1.75} />
            <span>{preview.minFieldsNote}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
