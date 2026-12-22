import { Suspense, lazy, useState } from 'react';
import { ArrowRight, Briefcase, FileSearch, FileText, Phone, PhoneCall, Wrench } from 'lucide-react';
import type { Job } from '../../types/portal';
import { Link } from '../../lib/router';
import { SITE_COPY, useSiteLanguage } from '../../lib/i18n';
import { SectionHeading } from '../SectionHeading';
import { IconPod } from '../ui/icon-pod';
import { ICON_TONE_META } from '../../lib/iconTones';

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
            <IconPod
              size="md"
              tone={ICON_TONE_META.cv.tone}
              look="glass"
              duotone={ICON_TONE_META.cv.duotone}
              interactive
              icon={FileText}
            />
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
              <IconPod
                size="md"
                tone={ICON_TONE_META.call.tone}
                look="glass"
                duotone={ICON_TONE_META.call.duotone}
                interactive
                icon={Phone}
              />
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
              <IconPod
                size="md"
                tone={ICON_TONE_META.cvCheck.tone}
                look="glass"
                duotone={ICON_TONE_META.cvCheck.duotone}
                interactive
                icon={FileSearch}
              />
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
              <IconPod
                size="md"
                tone={ICON_TONE_META.cvCheck.tone}
                look="glass"
                duotone={ICON_TONE_META.cvCheck.duotone}
                interactive
                icon={FileSearch}
              />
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
            <IconPod
              size="md"
              tone={ICON_TONE_META.jobs.tone}
              look="glass"
              duotone={ICON_TONE_META.jobs.duotone}
              interactive
              icon={Briefcase}
            />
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
              <IconPod
                size="md"
                tone={ICON_TONE_META.call.tone}
                look="glass"
                duotone={ICON_TONE_META.call.duotone}
                interactive
                icon={Phone}
              />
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
            <Briefcase className="w-4 h-4 text-[var(--tone-amber-fg)] shrink-0" strokeWidth={1.75} aria-hidden="true" />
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

export function JobsBottomTools({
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
      <section className="mt-10 pt-8 border-t border-primary-line">
        <SectionHeading
          title={copy.moreToolsHeading}
          icon={Wrench}
          iconTone={ICON_TONE_META.kaam.tone as unknown as 'cool'}
          className="mb-4"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {/* 1. Build your free CV */}
          <Link
            to="/resume-builder"
            className="group rounded-2xl glass-card glass-card-interactive p-4 flex flex-col h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            <IconPod
              size="md"
              tone={ICON_TONE_META.cv.tone}
              look="glass"
              duotone={ICON_TONE_META.cv.duotone}
              interactive
              icon={FileText}
            />
            <h3 className="font-heading font-bold text-[14.5px] text-navy dark:text-[#F1F5FF] group-hover:text-primary dark:group-hover:text-[#7EB6FF] leading-snug mt-3 transition-colors">
              {copy.sidebarCvTitle}
            </h3>
            <p className="text-[12.5px] text-muted leading-relaxed line-clamp-2 mt-1">
              {copy.sidebarCvDesc}
            </p>
            <span className="mt-auto pt-3 inline-flex items-center gap-1 text-[12.5px] font-semibold text-primary dark:text-[#7EB6FF]">
              <span>{copy.toolCreateCvCta}</span>
              <ArrowRight
                className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                strokeWidth={2}
                aria-hidden="true"
              />
            </span>
          </Link>

          {/* 2. Check your CV against jobs */}
          {hasListContext ? (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="text-left group rounded-2xl glass-card glass-card-interactive p-4 flex flex-col h-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              <IconPod
                size="md"
                tone={ICON_TONE_META.cvCheck.tone}
                look="glass"
                duotone={ICON_TONE_META.cvCheck.duotone}
                interactive
                icon={FileSearch}
              />
              <h3 className="font-heading font-bold text-[14.5px] text-navy dark:text-[#F1F5FF] group-hover:text-primary dark:group-hover:text-[#7EB6FF] leading-snug mt-3 transition-colors">
                {copy.sidebarCheckCvTitle}
              </h3>
              <p className="text-[12.5px] text-muted leading-relaxed line-clamp-2 mt-1">
                {copy.sidebarCheckCvDesc}
              </p>
              <span className="mt-auto pt-3 inline-flex items-center gap-1 text-[12.5px] font-semibold text-primary dark:text-[#7EB6FF]">
                <span>{copy.toolCheckMatchCta}</span>
                <ArrowRight
                  className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                  strokeWidth={2}
                  aria-hidden="true"
                />
              </span>
            </button>
          ) : (
            <Link
              to={checkCvTo}
              className="group rounded-2xl glass-card glass-card-interactive p-4 flex flex-col h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              <IconPod
                size="md"
                tone={ICON_TONE_META.cvCheck.tone}
                look="glass"
                duotone={ICON_TONE_META.cvCheck.duotone}
                interactive
                icon={FileSearch}
              />
              <h3 className="font-heading font-bold text-[14.5px] text-navy dark:text-[#F1F5FF] group-hover:text-primary dark:group-hover:text-[#7EB6FF] leading-snug mt-3 transition-colors">
                {copy.sidebarCheckCvTitle}
              </h3>
              <p className="text-[12.5px] text-muted leading-relaxed line-clamp-2 mt-1">
                {copy.sidebarCheckCvDesc}
              </p>
              <span className="mt-auto pt-3 inline-flex items-center gap-1 text-[12.5px] font-semibold text-primary dark:text-[#7EB6FF]">
                <span>{copy.toolCheckMatchCta}</span>
                <ArrowRight
                  className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                  strokeWidth={2}
                  aria-hidden="true"
                />
              </span>
            </Link>
          )}

          {/* 3. Go to Kaam */}
          <Link
            to="/kaam"
            className="group rounded-2xl glass-card glass-card-interactive border-[rgba(254,143,23,0.32)] hover:border-[rgba(254,143,23,0.58)] p-4 flex flex-col h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            <IconPod
              size="md"
              tone={ICON_TONE_META.call.tone}
              look="glass"
              duotone={ICON_TONE_META.call.duotone}
              interactive
              icon={PhoneCall}
            />
            <h3 className="font-heading font-bold text-[14.5px] text-navy dark:text-[#F1F5FF] group-hover:text-[#B84A00] dark:group-hover:text-[#FFB830] leading-snug mt-3 transition-colors">
              {copy.kaamNoticeCta}
            </h3>
            <p className="text-[12.5px] text-muted leading-relaxed line-clamp-2 mt-1">
              {copy.kaamNoticePrompt}
            </p>
            <span className="mt-auto pt-3 inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#B84A00] dark:text-[#FFB830]">
              <span>{copy.toolBrowseKaamCta}</span>
              <ArrowRight
                className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                strokeWidth={2}
                aria-hidden="true"
              />
            </span>
          </Link>

          {/* 4. Post a free job */}
          <Link
            to="/post-job"
            className="group rounded-2xl glass-card glass-card-interactive border-[rgba(254,143,23,0.32)] hover:border-[rgba(254,143,23,0.58)] p-4 flex flex-col h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            <IconPod
              size="md"
              tone={ICON_TONE_META.jobs.tone}
              look="glass"
              duotone={ICON_TONE_META.jobs.duotone}
              interactive
              icon={Briefcase}
            />
            <h3 className="font-heading font-bold text-[14.5px] text-navy dark:text-[#F1F5FF] group-hover:text-[#B84A00] dark:group-hover:text-[#FFB830] leading-snug mt-3 transition-colors">
              {copy.sidebarPostJobTitle}
            </h3>
            <p className="text-[12.5px] text-muted leading-relaxed line-clamp-2 mt-1">
              {copy.sidebarPostJobDesc}
            </p>
            <span className="mt-auto pt-3 inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#B84A00] dark:text-[#FFB830]">
              <span>{copy.toolPostNowCta}</span>
              <ArrowRight
                className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                strokeWidth={2}
                aria-hidden="true"
              />
            </span>
          </Link>
        </div>
      </section>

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
