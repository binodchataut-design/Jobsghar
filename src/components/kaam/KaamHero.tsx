import type React from 'react';
import { PageScene } from '../PageScene';
import { Link } from '../../lib/router';
import { getNepaliLangAttr, useSiteLanguage } from '../../lib/i18n';

export interface KaamHeroProps {
  variant: 'seeker' | 'employer';
  compact?: boolean;
  eyebrow: string;
  titleNe: string;
  titleEn?: string;
  subtitle?: string;
  action?: React.ReactNode;
  switchLink?: {
    to: string;
    label: string;
    onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  };
}

export function KaamHero({
  variant,
  compact = false,
  titleNe,
  titleEn,
  action,
  switchLink,
}: KaamHeroProps) {
  const { lang } = useSiteLanguage();
  const neTextClass = 'font-nepali leading-[1.45] tracking-normal';
  const title = lang === 'en' && titleEn ? titleEn : titleNe;

  return (
    <section
      data-testid={`kaam-hero-${variant}${compact ? '-compact' : ''}`}
      className="relative overflow-hidden rounded-2xl border border-primary-line bg-gradient-to-b from-[#F8FAFE] to-[#EEF3FD] dark:from-[#0F172A] dark:to-[#111C36] px-5 pt-7 pb-20 sm:px-8 sm:pt-10 sm:pb-24"
    >
      <PageScene />

      <div className="relative z-10 space-y-3 text-center">
        <h1 lang={getNepaliLangAttr(title)} className="page-title text-balance">
          {title}
        </h1>

        {action && <div className="flex justify-center">{action}</div>}

        {switchLink && (
          <Link
            to={switchLink.to}
            onClick={switchLink.onClick}
            className="inline-flex items-center min-h-[48px] -my-2 text-sm sm:text-base font-semibold text-primary-text hover:text-primary underline underline-offset-4 rounded focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-4"
          >
            <span lang={getNepaliLangAttr(switchLink.label)} className={neTextClass}>
              {switchLink.label}
            </span>
          </Link>
        )}
      </div>
    </section>
  );
}
