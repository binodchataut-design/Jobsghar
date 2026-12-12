import { Suspense, lazy, useEffect, useState } from 'react';
import { ArrowRight, FileSearch, ShieldCheck } from 'lucide-react';
import type { Job } from '../../types/portal';
import { fetchCvSettings, type CvSettingsDoc } from '../../lib/cvTemplateStore';
import { SITE_COPY, useSiteLanguage } from '../../lib/i18n';

const LazyCvMatchModal = lazy(() => import('./CvMatchModal'));

export function JobCvCheckerCard({
  job,
  className = '',
}: {
  job: Job;
  defaultCollapsed?: boolean;
  className?: string;
}) {
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].resumeBuilder.jobMatch;

  const [mounted, setMounted] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [cvSettings, setCvSettings] = useState<CvSettingsDoc | null>(null);

  useEffect(() => {
    setMounted(true);
    let active = true;

    if (typeof window !== 'undefined' && window.location.hash === '#cv-checker') {
      setIsModalOpen(true);
    }

    fetchCvSettings()
      .then((cfg) => {
        if (!active) return;
        setCvSettings(cfg);
      })
      .catch(() => {
        // Silent fallback to defaults
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setIsModalOpen(false);
  }, [job.id]);

  if (cvSettings?.cvCheckerEnabled === false) {
    return null;
  }

  return (
    <>
      <section
        id="cv-checker"
        aria-label={copy.checkerTitle}
        className={`bg-white rounded-2xl border border-[#DCE8F6] p-5 sm:p-6 space-y-3.5 shadow-[0_2px_12px_rgba(30,78,140,0.05)] ${className}`}
      >
        <div className="flex items-start gap-3">
          <span className="w-10 h-10 rounded-xl bg-[#EAF3FC] text-[#1E4E8C] inline-flex items-center justify-center shrink-0">
            <FileSearch className="w-5 h-5" strokeWidth={1.85} aria-hidden="true" />
          </span>
          <div className="min-w-0 space-y-1">
            <h2 className="font-heading text-base font-bold text-[#1F2A37] leading-[1.4]">
              {copy.checkerTitle}
            </h2>
            <p className="text-xs sm:text-sm text-[#5B6B7E] leading-[1.5]">
              {copy.checkerDesc}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#2F73BF] hover:bg-[#1E4E8C] active:scale-[0.99] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF]"
        >
          <span>{copy.popupTriggerBtn}</span>
          <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
        </button>

        <p className="text-[11px] text-[#5B6B7E] flex items-center gap-1.5 leading-[1.45]">
          <ShieldCheck className="w-3.5 h-3.5 text-[#16A34A] shrink-0" aria-hidden="true" />
          <span>{copy.popupBrowserPrivacy}</span>
        </p>
      </section>

      {mounted && isModalOpen && (
        <Suspense fallback={null}>
          <LazyCvMatchModal
            isOpen={isModalOpen}
            onClose={() => setIsModalOpen(false)}
            job={job}
          />
        </Suspense>
      )}
    </>
  );
}
