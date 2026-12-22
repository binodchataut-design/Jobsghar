import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Building2, ChevronDown, ChevronUp, ExternalLink, Globe } from 'lucide-react';
import type { Job } from '../../types/portal';
import { Link } from '../../lib/router';
import { SITE_COPY, type SiteLanguage } from '../../lib/i18n';
import { FormattedText } from '../../lib/richText';
import { CompanyLogo } from '../CompanyLogo';
import { IconPod } from '../ui/icon-pod';
import { ICON_TONE_META } from '../../lib/iconTones';
import { RevealSection } from '../MotionPrimitives';

export function AboutCompanyCard({
  job,
  lang,
  safeCompanyWebsite,
  companyOpenJobsCount,
  scrollMarginTopPx,
}: {
  job: Job;
  lang: SiteLanguage;
  safeCompanyWebsite?: string;
  companyOpenJobsCount: number;
  scrollMarginTopPx: number;
}) {
  const copy = SITE_COPY[lang].jobDetail;
  const aboutText = job.aboutCompany?.trim() || '';
  const hasAnyContent = Boolean(aboutText || safeCompanyWebsite || companyOpenJobsCount > 0);
  const [expanded, setExpanded] = useState(false);
  const [needsToggle, setNeedsToggle] = useState(false);
  const clampRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setExpanded(false);
  }, [job.slug]);

  useEffect(() => {
    if (!aboutText || expanded) return;
    const checkOverflow = () => {
      const el = clampRef.current;
      if (!el) return;
      setNeedsToggle(el.scrollHeight > el.clientHeight + 2);
    };
    checkOverflow();
    window.addEventListener('resize', checkOverflow, { passive: true });
    return () => window.removeEventListener('resize', checkOverflow);
  }, [aboutText, expanded, lang]);

  if (!hasAnyContent) return null;

  return (
    <RevealSection>
      <section
        id="about-company"
        style={{ scrollMarginTop: `${scrollMarginTopPx}px` }}
        className="ui-card p-6 sm:p-8 space-y-5"
      >
        <h2 className="group flex items-center gap-2.5 font-heading text-xl font-bold text-navy dark:text-[#F1F5FF]">
          <IconPod
            size="sm"
            tone={ICON_TONE_META.private.tone}
            look="soft"
            duotone={ICON_TONE_META.private.duotone}
            icon={Building2}
          />
          <span>{copy.aboutCompanyHeading}</span>
        </h2>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <CompanyLogo
              company={job.company}
              logoUrl={job.logoUrl}
              className="!w-11 !h-11"
            />
            <p className="font-heading text-base font-bold text-primary-text break-words">
              {job.company}
            </p>
          </div>

          {safeCompanyWebsite && (
            <a
              href={safeCompanyWebsite}
              target="_blank"
              rel="nofollow noopener"
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-surface border border-primary-line hover:border-primary active:scale-[0.98] text-xs sm:text-sm font-semibold text-primary-text transition-all shrink-0 focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
            >
              <Globe className="w-4 h-4 text-primary" strokeWidth={1.75} aria-hidden="true" />
              <span>{copy.visitWebsite}</span>
              <ExternalLink className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </a>
          )}
        </div>

        {aboutText && (
          <div className="space-y-2">
            <div ref={clampRef} className={expanded ? '' : 'line-clamp-5'}>
              <FormattedText text={aboutText} variant="article" />
            </div>

            {(needsToggle || expanded) && (
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() => setExpanded((prev) => !prev)}
                className="inline-flex items-center gap-1 min-h-[44px] text-sm font-semibold text-primary hover:text-primary-text transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 rounded-md"
              >
                <span>{expanded ? copy.readLess : copy.readMore}</span>
                {expanded ? (
                  <ChevronUp className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                )}
              </button>
            )}
          </div>
        )}

        {companyOpenJobsCount > 0 && (
          <div className="pt-2 border-t border-primary-line">
            <Link
              to={`/jobs?q=${encodeURIComponent(job.company)}`}
              className="group inline-flex items-center gap-1.5 min-h-[44px] text-sm font-semibold text-primary hover:text-primary-text transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 rounded-md"
            >
              <span className="link-underline">{copy.moreJobsFromCompany(job.company)}</span>
              <ArrowRight
                className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </Link>
          </div>
        )}
      </section>
    </RevealSection>
  );
}
