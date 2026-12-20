import { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from '../lib/router';

export const SECTION_H2_CLASS = 'section-title';

export const SECTION_SUBTITLE_CLASS = 'muted-text mt-1';

export const SECTION_VIEW_ALL_CLASS =
  'group inline-flex items-center gap-1.5 text-sm font-semibold text-primary-dark hover:text-primary whitespace-nowrap shrink-0 transition-colors';

export function SectionHeading({
  title,
  subtitle,
  viewAllTo,
  viewAllLabel,
  langClass = '',
  titleColorClass = 'text-[#1F2A37]',
  className = 'mb-6',
}: {
  title: string;
  subtitle?: string;
  viewAllTo?: string;
  viewAllLabel?: string;
  langClass?: string;
  titleColorClass?: string;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [drawn, setDrawn] = useState(true);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setDrawn(true);
      return;
    }
    if (typeof IntersectionObserver === 'undefined') return;
    const rect = el.getBoundingClientRect();
    if (rect.top <= window.innerHeight * 0.96) {
      setDrawn(true);
      return;
    }
    setDrawn(false);
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setDrawn(true);
          observer.disconnect();
        }
      },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`flex flex-col sm:flex-row sm:items-end justify-between gap-2 sm:gap-4 ${className}`}
    >
      <div>
        <h2 className={`section-title ${titleColorClass} ${langClass}`}>{title}</h2>
        <span
          aria-hidden="true"
          className={`section-underline flex items-center gap-1.5 mt-2 origin-left transition-transform duration-500 ease-out ${
            drawn ? 'scale-x-100' : 'scale-x-0'
          }`}
        >
          <span className="h-[3px] w-10 rounded-full bg-primary" />
          <span className="h-[3px] w-2.5 rounded-full bg-accent" />
        </span>
        {subtitle && <p className={`${SECTION_SUBTITLE_CLASS} mt-2 ${langClass}`}>{subtitle}</p>}
      </div>

      {viewAllTo && viewAllLabel && (
        <Link to={viewAllTo} className={`${SECTION_VIEW_ALL_CLASS} ${langClass}`}>
          <span className="link-underline">{viewAllLabel}</span>
          <ArrowRight
            className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        </Link>
      )}
    </div>
  );
}
