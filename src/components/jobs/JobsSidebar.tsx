import { Suspense, lazy, useState } from 'react';
import { ArrowRight, Briefcase, FileSearch, FileText, Phone } from 'lucide-react';
import type { Job } from '../../types/portal';
import { Link } from '../../lib/router';
import { SITE_COPY, useSiteLanguage } from '../../lib/i18n';

const LazyCvMatchModal = lazy(() => import('../jobDetail/CvMatchModal'));

export function JobsSidebar({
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
      <aside className="hidden lg:block lg:sticky lg:top-24 space-y-3.5">
        {/* 1. Build your free CV */}
        <Link
          to="/resume-builder"
          className="group block rounded-2xl bg-white border border-[#E2ECF7] hover:border-[#2F73BF] p-4 shadow-[0_2px_10px_rgba(30,78,140,0.05)] hover:shadow-[0_6px_18px_rgba(30,78,140,0.1)] transition-all"
        >
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-xl bg-[#EAF3FC] text-[#1E4E8C] flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" strokeWidth={1.9} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-heading text-sm font-bold text-[#1E4E8C] group-hover:text-[#2F73BF] flex items-center justify-between gap-2 leading-[1.4]">
                <span>{copy.sidebarCvTitle}</span>
                <ArrowRight className="w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </p>
              <p className="text-xs text-[#5B6B7E] leading-[1.5] mt-1">{copy.sidebarCvDesc}</p>
            </div>
          </div>
        </Link>

        {/* 2. Check your CV against jobs (opens popup on same page) */}
        {hasListContext ? (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="w-full text-left group block rounded-2xl bg-white border border-[#E2ECF7] hover:border-[#2F73BF] p-4 shadow-[0_2px_10px_rgba(30,78,140,0.05)] hover:shadow-[0_6px_18px_rgba(30,78,140,0.1)] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF]"
          >
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-[#EAF3FC] text-[#2F73BF] flex items-center justify-center shrink-0">
                <FileSearch className="w-5 h-5" strokeWidth={1.9} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-heading text-sm font-bold text-[#1E4E8C] group-hover:text-[#2F73BF] flex items-center justify-between gap-2 leading-[1.4]">
                  <span>{copy.sidebarCheckCvTitle}</span>
                  <ArrowRight className="w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </p>
                <p className="text-xs text-[#5B6B7E] leading-[1.5] mt-1">{copy.sidebarCheckCvDesc}</p>
              </div>
            </div>
          </button>
        ) : (
          <Link
            to={checkCvTo}
            className="group block rounded-2xl bg-white border border-[#E2ECF7] hover:border-[#2F73BF] p-4 shadow-[0_2px_10px_rgba(30,78,140,0.05)] hover:shadow-[0_6px_18px_rgba(30,78,140,0.1)] transition-all"
          >
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-[#EAF3FC] text-[#2F73BF] flex items-center justify-center shrink-0">
                <FileSearch className="w-5 h-5" strokeWidth={1.9} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-heading text-sm font-bold text-[#1E4E8C] group-hover:text-[#2F73BF] flex items-center justify-between gap-2 leading-[1.4]">
                  <span>{copy.sidebarCheckCvTitle}</span>
                  <ArrowRight className="w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </p>
                <p className="text-xs text-[#5B6B7E] leading-[1.5] mt-1">{copy.sidebarCheckCvDesc}</p>
              </div>
            </div>
          </Link>
        )}

        {/* 3. Post a free job */}
        <Link
          to="/post-job"
          className="group block rounded-2xl bg-[#FFFDF7] border border-[#F5A623]/45 hover:border-[#D97706] p-4 shadow-[0_2px_10px_rgba(245,166,35,0.08)] hover:shadow-[0_6px_18px_rgba(245,166,35,0.16)] transition-all"
        >
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-xl bg-[#FEF3C7] text-[#9A5B00] flex items-center justify-center shrink-0">
              <Briefcase className="w-5 h-5" strokeWidth={1.9} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-heading text-sm font-bold text-[#1F2A37] group-hover:text-[#1E4E8C] flex items-center justify-between gap-2 leading-[1.4]">
                <span>{copy.sidebarPostJobTitle}</span>
                <ArrowRight className="w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </p>
              <p className="text-xs text-[#5B6B7E] leading-[1.5] mt-1">{copy.sidebarPostJobDesc}</p>
            </div>
          </div>
        </Link>

        {/* 4. Skilled & Field Jobs - call employers directly */}
        <Link
          to="/jobs/category/skilled-field"
          className="group block rounded-2xl bg-[#F0FDF9] border border-[#0F766E]/25 hover:border-[#0F766E] p-4 shadow-[0_2px_10px_rgba(15,118,110,0.06)] hover:shadow-[0_6px_18px_rgba(15,118,110,0.12)] transition-all"
        >
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-xl bg-[#0F766E] text-white flex items-center justify-center shrink-0">
              <Phone className="w-5 h-5" strokeWidth={1.9} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-heading text-sm font-bold text-[#0F766E] flex items-center justify-between gap-2 leading-[1.4]">
                <span>{copy.sidebarSkilledTitle}</span>
                <ArrowRight className="w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </p>
              <p className="text-xs text-[#1F2A37]/80 leading-[1.5] mt-1">{copy.sidebarSkilledDesc}</p>
            </div>
          </div>
        </Link>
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
            className="inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#DCE8F6] text-[#1E4E8C] text-xs font-semibold shadow-2xs whitespace-nowrap"
          >
            <FileText className="w-4 h-4 text-[#2F73BF] shrink-0" aria-hidden="true" />
            <span>{copy.sidebarCvTitle}</span>
          </Link>

          {hasListContext ? (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#DCE8F6] hover:border-[#2F73BF] text-[#1E4E8C] text-xs font-semibold shadow-2xs whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF]"
            >
              <FileSearch className="w-4 h-4 text-[#2F73BF] shrink-0" aria-hidden="true" />
              <span>{copy.sidebarCheckCvTitle}</span>
            </button>
          ) : (
            <Link
              to={checkCvTo}
              className="inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#DCE8F6] text-[#1E4E8C] text-xs font-semibold shadow-2xs whitespace-nowrap"
            >
              <FileSearch className="w-4 h-4 text-[#2F73BF] shrink-0" aria-hidden="true" />
              <span>{copy.sidebarCheckCvTitle}</span>
            </Link>
          )}

          <Link
            to="/post-job"
            className="inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-xl bg-[#FEF3C7] border border-[#F5A623]/45 text-[#1F2A37] text-xs font-semibold shadow-2xs whitespace-nowrap"
          >
            <Briefcase className="w-4 h-4 text-[#9A5B00] shrink-0" aria-hidden="true" />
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
