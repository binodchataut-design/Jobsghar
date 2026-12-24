import React from 'react';
import { getNepaliLangAttr, useSiteLanguage } from '../lib/i18n';
import { DhakaPatternOverlay } from './DhakaPattern';
import { IconPod } from './ui/icon-pod';
import type { IconTone } from '../lib/iconTones';

/**
 * Shared public-page header band:
 * - Glass surface with ambient mesh & Himalayan ridge motif
 * - Soft IconPod (lg)
 * - Consistent .page-title + one-line subtitle
 * - Optional right-side illustration (hidden on phones) & footer/controls children
 */
export function PageHeader({
  icon,
  iconTone = 'blue',
  tagline,
  title,
  subtitle,
  topBar,
  actions,
  illustration,
  children,
  compact = false,
  className = '',
}: {
  icon: React.ReactNode;
  iconTone?: IconTone;
  tagline?: string;
  title: string;
  subtitle?: string;
  topBar?: React.ReactNode;
  actions?: React.ReactNode;
  illustration?: React.ReactNode;
  children?: React.ReactNode;
  compact?: boolean;
  className?: string;
}) {
  const { lang } = useSiteLanguage();

  return (
    <header
      className={`relative overflow-hidden rounded-2xl glass-card ${
        compact ? 'p-4 sm:px-7 sm:py-5' : 'p-5 sm:p-8'
      } ${className}`}
    >
      <DhakaPatternOverlay stroke="#0038A8" className="opacity-[0.03] dark:opacity-[0.06]" />
      {/* Subtle decorative Himalayan ridge motif */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1200 72"
        preserveAspectRatio="none"
        className={`pointer-events-none select-none absolute inset-x-0 bottom-0 w-full opacity-50 dark:opacity-20 ${
          compact ? 'h-8 sm:h-10' : 'h-11 sm:h-14'
        }`}
      >
        <path
          d="M0 72V54L120 34L245 48L395 20L540 44L690 16L845 42L995 24L1115 44L1200 30V72H0Z"
          fill="#DCEBFA"
        />
        <path
          d="M0 72V62L165 46L330 58L505 36L680 54L860 34L1040 54L1200 42V72H0Z"
          fill="var(--color-primary-soft)"
        />
      </svg>

      <div className={`relative z-10 ${compact ? 'space-y-2' : 'space-y-4'}`}>
        {topBar}

        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="flex items-start gap-3.5 sm:gap-4 min-w-0 flex-1">
            <IconPod size="lg" look="soft" tone={iconTone} className="mt-0.5">
              {icon}
            </IconPod>

            <div className="min-w-0 flex-1 space-y-1.5">
              {tagline && (
                <p
                  lang={getNepaliLangAttr(tagline, lang)}
                  className="text-[13px] font-semibold text-navy tracking-normal leading-[1.5]"
                >
                  {tagline}
                </p>
              )}
              <h1 lang={getNepaliLangAttr(title, lang)} className="page-title text-balance">
                {title}
              </h1>
              {subtitle && (
                <p
                  lang={getNepaliLangAttr(subtitle, lang)}
                  className={`muted-text max-w-3xl leading-relaxed ${
                    compact ? 'sm:line-clamp-2' : ''
                  }`}
                >
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          {illustration && (
            <div className="hidden md:flex shrink-0 items-center justify-center">
              {illustration}
            </div>
          )}

          {actions && !illustration && (
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>
          )}
        </div>

        {actions && illustration && (
          <div className="flex flex-wrap items-center gap-2.5 pt-1">{actions}</div>
        )}

        {children && <div className={compact ? 'pt-0' : 'pt-1'}>{children}</div>}
      </div>
    </header>
  );
}
