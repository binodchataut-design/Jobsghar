import { Suspense, lazy, useState } from 'react';
import { ArrowRight, Briefcase, FileSearch, FileText, Phone } from 'lucide-react';
import type { Job } from '../../types/portal';
import { Link } from '../../lib/router';
import { SITE_COPY, useSiteLanguage } from '../../lib/i18n';
import { IconPod } from '../ui/icon-pod';

const LazyCvMatchModal = lazy(() => import('../jobDetail/CvMatchModal'));

export function JobsSidebar({
  sampleJobSlug,
  jobs,
  todayAd,
  showKaamCallout = false,
}: {
  sampleJobSlug?: string;
  jobs?: Job[];
  todayAd?: string;
  showKaamCallout?: boolean;
}) {
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].jobs;
  const [modalOpen, setModalOpen] = useState(false);

  const hasListContext = Array.isArray(jobs);
  const checkCvTo = sampleJobSlug ? `/jobs/${sampleJobSlug}#cv-checker` : '/jobs';

  return (
    <>
      <aside className="hidden lg:block lg:sticky lg:top-24 space-y-3.5">
        {/* 1. Build your free CV */}
        <Link
          to="/resume-builder"
          className="group block rounded-2xl glass-card glass-card-interactive p-4"
        >
          <div className="flex items-start gap-3">
            <IconPod size="md" tone="energy" interactive icon={FileText} />
            <div className="min-w-0 flex-1">
              <p className="font-heading text-sm font-bold text-primary-text group-hover:text-primary flex items-center justify-between gap-2 leading-[1.4]">
                <span>{copy.sidebarCvTitle}</span>
                <ArrowRight className="w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5" strokeWidth={1.75} aria-hidden="true" />
              </p>
              <p className="text-xs text-muted leading-[1.5] mt-1">{copy.sidebarCvDesc}</p>
            </div>
          </div>
        </Link>

        {/* 2. Relocated Kaam Callout (compact warm card directly below Build your free CV) */}
        {showKaamCallout && (
          <Link
            to="/kaam"
            className="group block rounded-2xl glass-card-featured glass-card-interactive p-4"
          >
            <div className="flex items-start gap-3">
              <IconPod size="md" tone="warm" interactive icon={Phone} />
              <div className="min-w-0 flex-1">
                <p className="font-heading text-sm font-bold text-ink group-hover:text-primary-text flex items-center justify-between gap-2 leading-[1.4]">
                  <span>{copy.kaamNoticeCta}</span>
                  <ArrowRight className="w-4 h-4 text-primary-text shrink-0 transition-transform group-hover:translate-x-0.5" strokeWidth={1.75} aria-hidden="true" />
                </p>
                <p className="text-xs text-muted leading-[1.5] mt-1">{copy.kaamNoticePrompt}</p>
              </div>
            </div>
          </Link>
        )}

        {/* 3. Check your CV against jobs (opens popup on same page) */}
        {hasListContext ? (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="w-full text-left group block rounded-2xl glass-card glass-card-interactive p-4 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <div className="flex items-start gap-3">
              <IconPod size="md" tone="cool" interactive icon={FileSearch} />
              <div className="min-w-0 flex-1">
                <p className="font-heading text-sm font-bold text-primary-text group-hover:text-primary flex items-center justify-between gap-2 leading-[1.4]">
                  <span>{copy.sidebarCheckCvTitle}</span>
                  <ArrowRight className="w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5" strokeWidth={1.75} aria-hidden="true" />
                </p>
                <p className="text-xs text-muted leading-[1.5] mt-1">{copy.sidebarCheckCvDesc}</p>
              </div>
            </div>
          </button>
        ) : (
          <Link
            to={checkCvTo}
            className="group block rounded-2xl glass-card glass-card-interactive p-4"
          >
            <div className="flex items-start gap-3">
              <IconPod size="md" tone="cool" interactive icon={FileSearch} />
              <div className="min-w-0 flex-1">
                <p className="font-heading text-sm font-bold text-primary-text group-hover:text-primary flex items-center justify-between gap-2 leading-[1.4]">
                  <span>{copy.sidebarCheckCvTitle}</span>
                  <ArrowRight className="w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5" strokeWidth={1.75} aria-hidden="true" />
                </p>
                <p className="text-xs text-muted leading-[1.5] mt-1">{copy.sidebarCheckCvDesc}</p>
              </div>
            </div>
          </Link>
        )}

        {/* 4. Post a free job */}
        <Link
          to="/post-job"
          className="group block rounded-2xl glass-card glass-card-interactive p-4"
        >
          <div className="flex items-start gap-3">
            <IconPod size="md" tone="warm" interactive icon={Briefcase} />
            <div className="min-w-0 flex-1">
              <p className="font-heading text-sm font-bold text-ink group-hover:text-primary-text flex items-center justify-between gap-2 leading-[1.4]">
                <span>{copy.sidebarPostJobTitle}</span>
                <ArrowRight className="w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5" strokeWidth={1.75} aria-hidden="true" />
              </p>
              <p className="text-xs text-muted leading-[1.5] mt-1">{copy.sidebarPostJobDesc}</p>
            </div>
          </div>
        </Link>

        {/* 5. Kaam (Skilled & Field) - when not shown above as compact callout */}
        {!showKaamCallout && (
          <Link
            to="/kaam"
            className="group block rounded-2xl glass-card-featured glass-card-interactive p-4"
          >
            <div className="flex items-start gap-3">
              <IconPod size="md" tone="warm" interactive icon={Phone} />
              <div className="min-w-0 flex-1">
                <p className="font-heading text-sm font-bold text-ink group-hover:text-primary-text flex items-center justify-between gap-2 leading-[1.4]">
                  <span>{copy.sidebarSkilledTitle}</span>
                  <ArrowRight className="w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5" strokeWidth={1.75} aria-hidden="true" />
                </p>
                <p className="text-xs text-muted leading-[1.5] mt-1">{copy.sidebarSkilledDesc}</p>
              </div>
            </div>
          </Link>
        )}
      </aside>

      {hasListContext && modalOpen && (
        <Suspense fallback={null}>
          <LazyCvMatchModal
            isOpen={modalOpen}
            onClose={() => setModalOpen(false)}
            jobs={jobs}
            todayAd={todayAd}
          />
        </Suspense>
      )}
    </>
  );
}

export function JobsMobileActionStrip({
  sampleJobSlug,
  jobs,
  todayAd,
}: {
  sampleJobSlug?: string;
  jobs?: Job[];
  todayAd?: string;
}) {
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].jobs;
  const [modalOpen, setModalOpen] = useState(false);

  const hasListContext = Array.isArray(jobs);
  const checkCvTo = sampleJobSlug ? `/jobs/${sampleJobSlug}#cv-checker` : '/jobs';

  return (
    <>
      <div className="lg:hidden -mx-4 px-4 py-1 overflow-x-auto">
        <div className="flex items-stretch gap-2.5 min-w-max">
          <Link
            to="/resume-builder"
            className="inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-xl glass-card text-primary-text text-xs font-semibold whitespace-nowrap"
          >
            <FileText className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>{copy.sidebarCvTitle}</span>
          </Link>

          {hasListContext ? (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-xl glass-card text-primary-text text-xs font-semibold whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <FileSearch className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{copy.sidebarCheckCvTitle}</span>
            </button>
          ) : (
            <Link
              to={checkCvTo}
              className="inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-xl glass-card text-primary-text text-xs font-semibold whitespace-nowrap"
            >
              <FileSearch className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{copy.sidebarCheckCvTitle}</span>
            </Link>
          )}

          <Link
            to="/post-job"
            className="inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-xl glass-card-featured text-ink text-xs font-semibold whitespace-nowrap"
          >
            <Briefcase className="w-4 h-4 text-[#9A5B00] dark:text-[#FCD34D] shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>{copy.sidebarPostJobTitle}</span>
          </Link>
        </div>
      </div>

      {hasListContext && modalOpen && (
        <Suspense fallback={null}>
          <LazyCvMatchModal
            isOpen={modalOpen}
            onClose={() => setModalOpen(false)}
            jobs={jobs}
            todayAd={todayAd}
          />
        </Suspense>
      )}
    </>
  );
}
