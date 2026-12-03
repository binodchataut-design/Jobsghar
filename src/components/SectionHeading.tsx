import { ArrowRight } from 'lucide-react';
import { Link } from '../lib/router';

export const SECTION_H2_CLASS =
  'font-heading text-2xl sm:text-3xl font-bold text-[#1F2A37]';

export const SECTION_SUBTITLE_CLASS = 'text-sm sm:text-base text-[#5B6B7E] mt-1';

export const SECTION_VIEW_ALL_CLASS =
  'inline-flex items-center gap-1.5 text-sm font-semibold text-[#1E4E8C] hover:text-[#2F73BF] whitespace-nowrap shrink-0 transition-colors';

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
  return (
    <div className={`flex flex-col sm:flex-row sm:items-end justify-between gap-2 sm:gap-4 ${className}`}>
      <div>
        <h2
          className={`font-heading text-2xl sm:text-3xl font-bold ${titleColorClass} ${langClass}`}
        >
          {title}
        </h2>
        {subtitle && (
          <p className={`${SECTION_SUBTITLE_CLASS} ${langClass}`}>{subtitle}</p>
        )}
      </div>

      {viewAllTo && viewAllLabel && (
        <Link to={viewAllTo} className={`${SECTION_VIEW_ALL_CLASS} ${langClass}`}>
          <span>{viewAllLabel}</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}
