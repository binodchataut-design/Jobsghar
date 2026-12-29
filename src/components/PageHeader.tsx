import React from 'react';
import { PageScene } from './PageScene';
import { getNepaliLangAttr, useSiteLanguage } from '../lib/i18n';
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
      className={`relative overflow-hidden rounded-2xl border border-primary-line bg-gradient-to-b from-[#F8FAFE] to-[#EEF3FD] dark:from-[#0F172A] dark:to-[#111C36] ${
        compact ? 'px-4 pt-4 pb-14 sm:px-7 sm:pt-5 sm:pb-16' : 'px-5 pt-5 pb-20 sm:px-8 sm:pt-8 sm:pb-28'
      } ${className}`}
    >
      <PageScene house={!illustration} />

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
