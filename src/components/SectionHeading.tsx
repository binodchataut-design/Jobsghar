import { useEffect, useRef, useState } from 'react';
import { ArrowRight, type LucideIcon } from 'lucide-react';
import { Link } from '../lib/router';
import { getNepaliLangAttr, useSiteLanguage } from '../lib/i18n';
import { Icon } from './ui/icon';
import { IconPod } from './ui/icon-pod';
import type { IconLook, IconTone } from '../lib/iconTones';

export const SECTION_H2_CLASS =
  'font-heading font-bold text-[19px] sm:text-[21px] tracking-[-0.02em] leading-tight';

export const SECTION_SUBTITLE_CLASS = 'text-[13px] text-muted mt-1';

export const SECTION_VIEW_ALL_CLASS =
  'group inline-flex items-center gap-1 min-h-[40px] py-2 -my-2 text-[13px] font-semibold text-primary dark:text-[#7EB6FF] hover:underline whitespace-nowrap shrink-0 transition-colors';

export function SectionHeading({
  title,
  subtitle,
  icon: HeadingIcon,
  iconTone = 'blue',
  look = 'soft',
  viewAllTo,
  viewAllLabel,
  langClass = '',
  titleColorClass = 'text-navy dark:text-[#F1F5FF]',
  className = 'mb-5',
}: {
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  iconTone?: IconTone;
  look?: IconLook;
  viewAllTo?: string;
  viewAllLabel?: string;
  langClass?: string;
  titleColorClass?: string;
  className?: string;
}) {
  const { lang } = useSiteLanguage();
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
    <div ref={ref} className={className}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {HeadingIcon && (
            <IconPod
              size="md"
              look={look}
              tone={iconTone}
              className="!h-8 !w-8 !rounded-[10px] [&>svg]:!h-4 [&>svg]:!w-4"
              icon={HeadingIcon}
            />
          )}
          <div className="min-w-0">
            <h2
              lang={getNepaliLangAttr(title, lang)}
              className={`${SECTION_H2_CLASS} ${titleColorClass} ${langClass}`}
            >
              {title}
            </h2>
            <span
              aria-hidden="true"
              className={`section-underline flex items-center gap-1 mt-1 origin-left transition-transform duration-500 ease-out ${
                drawn ? 'scale-x-100' : 'scale-x-0'
              }`}
            >
              <span className="h-[2.5px] w-5 rounded-full bg-primary" />
              <span className="h-[2.5px] w-1.5 rounded-full bg-accent" />
            </span>
          </div>
        </div>

        {viewAllTo && viewAllLabel && (
          <Link
            to={viewAllTo}
            className={`${SECTION_VIEW_ALL_CLASS} ${langClass}`}
          >
            <span lang={getNepaliLangAttr(viewAllLabel, lang)}>{viewAllLabel}</span>
            <Icon
              icon={ArrowRight}
              size="sm"
              className="transition-transform duration-200 group-hover:translate-x-1"
            />
          </Link>
        )}
      </div>

      {subtitle && (
        <p
          lang={getNepaliLangAttr(subtitle, lang)}
          className={`${SECTION_SUBTITLE_CLASS} ${HeadingIcon ? 'pl-[42px]' : ''} ${langClass}`}
        >
          {subtitle}
        </p>
      )}
    </div>
  );
}
