import { Suspense, lazy, useEffect, useState } from 'react';
import { ArrowRight, FileSearch, ShieldCheck } from 'lucide-react';
import type { Job } from '../../types/portal';
import type { CvSettingsDoc } from '../../lib/cvTemplateStore';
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
    if (typeof window !== 'undefined' && window.location.hash === '#cv-checker') {
      setIsModalOpen(true);
    }
  }, []);

  useEffect(() => {
    if (!isModalOpen) return;
    let active = true;
    void import('../../lib/cvTemplateStore')
      .then(({ fetchCvSettings }) => fetchCvSettings())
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
  }, [isModalOpen]);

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
        className={`glass-card rounded-2xl p-5 sm:p-6 space-y-3.5 ${className}`}
      >
        <div className="flex items-start gap-3">
          <span className="w-10 h-10 rounded-xl bg-primary-soft text-primary inline-flex items-center justify-center shrink-0">
            <FileSearch className="w-5 h-5" strokeWidth={1.85} aria-hidden="true" />
          </span>
          <div className="min-w-0 space-y-1">
            <h2 className="font-heading text-base font-bold text-ink leading-[1.4]">
              {copy.checkerTitle}
            </h2>
            <p className="text-xs sm:text-sm text-muted leading-[1.5]">
              {copy.checkerDesc}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="btn-energy w-full text-xs sm:text-sm"
        >
          <span>{copy.popupTriggerBtn}</span>
          <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
        </button>

        <p className="text-[11px] text-muted flex items-center gap-1.5 leading-[1.45]">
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
