import React from 'react';
import { DhakaPatternOverlay } from './DhakaPattern';

/**
 * Shared public-page header band:
 * - Soft #EAF3FC to white vertical gradient
 * - Subtle inline Himalayan ridge motif (decorative, aria-hidden)
 * - Rounded #EAF3FC icon badge with #2F73BF Lucide icon
 * - Consistent .page-title + one-line subtitle
 * - Optional right-side illustration (hidden on phones) & footer/controls children
 */
export function PageHeader({
  icon,
  tagline,
  title,
  subtitle,
  nepaliSubtitle,
  topBar,
  actions,
  illustration,
  children,
  className = '',
}: {
  icon: React.ReactNode;
  tagline?: string;
  title: string;
  subtitle?: string;
  nepaliSubtitle?: string;
  topBar?: React.ReactNode;
  actions?: React.ReactNode;
  illustration?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <header
      className={`relative overflow-hidden rounded-2xl border border-[#E2ECF7] bg-[linear-gradient(180deg,#EAF3FC_0%,#F6FAFF_68%,#FFFFFF_100%)] p-5 sm:p-8 ${className}`}
    >
      <DhakaPatternOverlay stroke="#2F73BF" className="opacity-[0.05]" />
      {/* Subtle decorative Himalayan ridge motif */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1200 72"
        preserveAspectRatio="none"
        className="pointer-events-none select-none absolute inset-x-0 bottom-0 w-full h-11 sm:h-14 opacity-60"
      >
        <path
          d="M0 72V54L120 34L245 48L395 20L540 44L690 16L845 42L995 24L1115 44L1200 30V72H0Z"
          fill="#DCEBFA"
        />
        <path
          d="M0 72V62L165 46L330 58L505 36L680 54L860 34L1040 54L1200 42V72H0Z"
          fill="#EAF3FC"
        />
      </svg>

      <div className="relative z-10 space-y-4">
        {topBar}

        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="flex items-start gap-3.5 sm:gap-4 min-w-0 flex-1">
            <span className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-[#EAF3FC] border border-[#D3E4F6] text-[#2F73BF] flex items-center justify-center shrink-0 mt-0.5 shadow-[0_1px_2px_rgba(30,78,140,0.05)]">
              {icon}
            </span>

            <div className="min-w-0 flex-1 space-y-1.5">
              {tagline && (
                <p className="text-[13px] font-semibold text-[#2F73BF] tracking-normal leading-[1.5]">
                  {tagline}
                </p>
              )}
              <h1 className="page-title text-balance">{title}</h1>
              {subtitle && (
                <p className="muted-text max-w-3xl leading-relaxed">{subtitle}</p>
              )}
              {nepaliSubtitle && (
                <p
                  lang="ne"
                  className="text-sm text-[#5B6B7E] font-nepali max-w-3xl leading-relaxed"
                >
                  {nepaliSubtitle}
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

        {children && <div className="pt-1">{children}</div>}
      </div>
    </header>
  );
}
