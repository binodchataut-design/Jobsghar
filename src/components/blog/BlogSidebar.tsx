import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  Building2,
  Calendar,
  FileText,
  Landmark,
  List,
} from 'lucide-react';
import type { Job } from '../../types/portal.ts';
import type { BlogHeading } from '../../lib/blogRenderer.tsx';
import { Link } from '../../lib/router.tsx';
import { SITE_COPY, formatLocalizedDate, type SiteLanguage } from '../../lib/i18n';
import { AdSlot } from '../AdSlot.tsx';

export function BlogSidebar({
  headings,
  openJobs,
  longEnoughForAds,
  lang,
}: {
  headings: BlogHeading[];
  openJobs: Job[];
  longEnoughForAds: boolean;
  lang: SiteLanguage;
}) {
  const copy = SITE_COPY[lang].blog;
  const [activeId, setActiveId] = useState<string>(headings[0]?.id || '');

  useEffect(() => {
    setActiveId(headings[0]?.id || '');
  }, [headings]);

  useEffect(() => {
    if (typeof window === 'undefined' || headings.length === 0) return;

    const handleScroll = () => {
      const offset = 128;
      let current = headings[0]?.id || '';
      for (const h of headings) {
        const el = document.getElementById(h.id);
        if (!el) continue;
        const top = el.getBoundingClientRect().top;
        if (top <= offset) {
          current = h.id;
        } else {
          break;
        }
      }
      setActiveId(current);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, [headings]);

  const handleTocClick = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    if (typeof window === 'undefined') return;
    const target = document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({
      behavior: prefersReduced ? 'auto' : 'smooth',
      block: 'start',
    });
    setActiveId(id);
    try {
      window.history.replaceState(null, '', `#${id}`);
    } catch {
      // Ignore history errors
    }
  };

  return (
    <aside className="space-y-5 min-w-0">
      {/* 1. "Make your CV free" card */}
      <section className="rounded-2xl bg-white border border-primary-line shadow-[0_2px_12px_rgba(0,1,94,0.04)] p-5 space-y-3.5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div className="min-w-0 space-y-1">
            <h2 className="font-heading text-base font-bold text-primary-dark leading-[1.4]">
              {copy.sidebarCvTitle}
            </h2>
            <p className="text-[13.5px] text-muted leading-relaxed">{copy.sidebarCvBody}</p>
          </div>
        </div>
        <Link
          to="/resume-builder"
          className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#F5A623] hover:opacity-95 active:scale-[0.98] text-[#1F2A37] text-sm font-semibold transition-all focus-visible:outline-2 focus-visible:outline-primary-dark focus-visible:outline-offset-2"
        >
          <span>{copy.sidebarCvCta}</span>
          <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.9} aria-hidden="true" />
        </Link>
      </section>

      {/* 2. "Looking for a job?" card + 3 newest open jobs */}
      <section className="rounded-2xl bg-white border border-primary-line shadow-[0_2px_12px_rgba(0,1,94,0.04)] p-5 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
            <Briefcase className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div className="min-w-0 space-y-1">
            <h2 className="font-heading text-base font-bold text-primary-dark leading-[1.4]">
              {copy.sidebarJobsTitle}
            </h2>
            <p className="text-[13.5px] text-muted leading-relaxed">{copy.sidebarJobsBody}</p>
          </div>
        </div>

        <Link
          to="/jobs"
          className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-primary-dark hover:bg-primary active:scale-[0.98] text-white text-sm font-semibold transition-all focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
        >
          <span>{copy.sidebarJobsCta}</span>
          <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.9} aria-hidden="true" />
        </Link>

        {openJobs.length > 0 && (
          <div className="pt-3 border-t border-primary-line space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-normal text-muted">
              {copy.sidebarJobsLatestLabel}
            </p>
            <ul className="space-y-2">
              {openJobs.map((job) => (
                <li key={job.id}>
                  <Link
                    to={`/jobs/${job.slug}`}
                    className="group block min-h-[44px] rounded-xl border border-primary-line hover:border-primary/50 hover:bg-primary-soft/50 px-3 py-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
                  >
                    <p className="text-[13.5px] font-semibold text-[#1F2A37] group-hover:text-primary-dark leading-[1.4] line-clamp-2">
                      {job.title}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                      <span className="inline-flex items-center gap-1 min-w-0 truncate max-w-full">
                        <Building2 className="w-3.5 h-3.5 text-primary shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        <span className="truncate">{job.company}</span>
                      </span>
                      {job.deadline && (
                        <span className="inline-flex items-center gap-1 tabular-nums shrink-0">
                          <Calendar className="w-3.5 h-3.5 text-primary shrink-0" strokeWidth={1.75} aria-hidden="true" />
                          <span>
                            {copy.sidebarJobDeadlinePrefix} {formatLocalizedDate(job.deadline, lang)}
                          </span>
                        </span>
                      )}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* 3. "Open tenders" mini card */}
      <section className="rounded-2xl bg-white border border-primary-line shadow-[0_2px_12px_rgba(0,1,94,0.04)] p-5 space-y-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
            <Landmark className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div className="min-w-0 space-y-1">
            <h2 className="font-heading text-base font-bold text-primary-dark leading-[1.4]">
              {copy.sidebarTendersTitle}
            </h2>
            <p className="text-[13.5px] text-muted leading-relaxed">
              {copy.sidebarTendersBody}
            </p>
          </div>
        </div>
        <Link
          to="/tenders"
          className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-primary-soft hover:bg-primary-tint text-primary-dark text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
        >
          <span>{copy.sidebarTendersCta}</span>
          <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.9} aria-hidden="true" />
        </Link>
      </section>

      {/* 4. "In this article" Table of Contents */}
      {headings.length > 0 && (
        <nav
          aria-label={copy.tocAria}
          className="rounded-2xl bg-white border border-primary-line shadow-[0_2px_12px_rgba(0,1,94,0.04)] p-5 space-y-3"
        >
          <div className="flex items-center gap-2">
            <List className="w-4 h-4 text-primary shrink-0" strokeWidth={1.9} aria-hidden="true" />
            <h2 className="font-heading text-sm font-bold text-primary-dark leading-[1.4]">
              {copy.tocTitle}
            </h2>
          </div>
          <ul className="space-y-1 border-l-2 border-primary-line pl-3">
            {headings.map((heading) => {
              const isActive = activeId === heading.id;
              return (
                <li key={heading.id}>
                  <a
                    href={`#${heading.id}`}
                    onClick={(e) => handleTocClick(e, heading.id)}
                    aria-current={isActive ? 'location' : undefined}
                    className={`flex items-center min-h-[44px] -ml-[14px] pl-3.5 pr-2 py-1.5 text-[13.5px] leading-[1.45] border-l-2 rounded-r-lg transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 ${
                      isActive
                        ? 'border-primary bg-primary-soft/70 text-primary-dark font-semibold'
                        : 'border-transparent text-muted hover:text-primary-dark hover:bg-primary-soft/40'
                    }`}
                  >
                    <span className="line-clamp-2">{heading.text}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
      )}

      {/* 5. Sidebar AdSlot (only when article is long enough) */}
      {longEnoughForAds && <AdSlot placement="blog_end" />}
    </aside>
  );
}
