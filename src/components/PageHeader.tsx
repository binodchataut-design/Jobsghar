import React from 'react';
import { PageScene } from './PageScene';
import { getNepaliLangAttr, useSiteLanguage } from '../lib/i18n';
import type { IconTone } from '../lib/iconTones';

/**
 * Shared public-page header band:
 * - Same sky, mountains and home drawing as the home hero
 * - Centred page title only: icon, tagline, subtitle and side art are not shown
 * - Optional controls (topBar, actions, children)
 */
export function PageHeader({
  title,
  topBar,
  actions,
  children,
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
      className={`relative overflow-hidden rounded-2xl border border-primary-line bg-gradient-to-b from-[#F8FAFE] to-[#EEF3FD] dark:from-[#0F172A] dark:to-[#111C36] px-5 pt-7 pb-20 sm:px-8 sm:pt-10 sm:pb-24 ${className}`}
    >
      <PageScene />

      <div className="relative z-10 space-y-4 text-center">
        {topBar}

        <h1 lang={getNepaliLangAttr(title, lang)} className="page-title text-balance">
          {title}
        </h1>

        {actions && <div className="flex flex-wrap items-center justify-center gap-2.5">{actions}</div>}

        {children && <div className="flex flex-col items-center">{children}</div>}
      </div>
    </header>
  );
}
