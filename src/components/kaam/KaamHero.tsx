import type React from 'react';
import { DhakaPatternOverlay, DhakaZigzagBorder } from '../DhakaPattern';
import { Link } from '../../lib/router';
import { getNepaliLangAttr } from '../../lib/i18n';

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
  eyebrow,
  titleNe,
  titleEn,
  subtitle,
  action,
  switchLink,
}: KaamHeroProps) {
  const neTextClass = 'font-nepali leading-[1.45] tracking-normal';
  const glowClass = variant === 'seeker' ? 'kaam-hero-seeker' : 'kaam-hero-employer';

  return (
    <section
      data-testid={`kaam-hero-${variant}${compact ? '-compact' : ''}`}
      className={`relative overflow-hidden rounded-2xl bg-primary-dark text-white border border-primary/20 ${
        compact ? 'px-4 py-3 sm:px-6 sm:py-3.5' : 'px-5 py-5 sm:px-7 sm:py-6'
      } ${glowClass}`}
    >
      <DhakaPatternOverlay stroke="#FFFFFF" className="opacity-[0.07]" />

      <div
        className={`relative z-10 flex flex-col sm:flex-row justify-between ${
          compact ? 'sm:items-center gap-2.5 sm:gap-4 pb-0.5' : 'sm:items-end gap-3 sm:gap-4 pb-1'
        }`}
      >
        <div className={`${compact ? 'space-y-1' : 'space-y-2'} max-w-2xl min-w-0`}>
          <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-white/90">
            <span className="w-2 h-2 rounded-full bg-white/85 shrink-0" aria-hidden="true" />
            <span lang={getNepaliLangAttr(eyebrow)} className={neTextClass}>{eyebrow}</span>
          </div>

          <div className="space-y-0.5">
            <h1
              lang={getNepaliLangAttr(titleNe)}
              className={`font-nepali font-extrabold text-white tracking-normal ${
                compact
                  ? 'text-xl sm:text-2xl lg:text-[1.6rem] leading-[1.35]'
                  : 'text-2xl sm:text-3xl lg:text-[2.15rem] leading-[1.4]'
              }`}
            >
              {titleNe}
            </h1>
            {!compact && titleEn && (
              <p className="text-sm sm:text-base font-medium text-white/90 leading-[1.4]">
                {titleEn}
              </p>
            )}
          </div>

          {!compact && subtitle && (
            <p
              lang={getNepaliLangAttr(subtitle)}
              className="font-nepali text-sm sm:text-base text-white/95 leading-[1.55] tracking-normal"
            >
              {subtitle}
            </p>
          )}

          {!compact && action && <div className="pt-1">{action}</div>}
        </div>

        {(switchLink || (compact && action)) && (
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {compact && action}
            {switchLink && (
              <Link
                to={switchLink.to}
                onClick={switchLink.onClick}
                className="inline-flex items-center min-h-[48px] -my-2 text-sm sm:text-base font-semibold text-white/95 hover:text-white underline underline-offset-4 shrink-0 rounded focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-4"
              >
                <span lang={getNepaliLangAttr(switchLink.label)} className={neTextClass}>
                  {switchLink.label}
                </span>
              </Link>
            )}
          </div>
        )}
      </div>

      <DhakaZigzagBorder className="absolute inset-x-0 bottom-0 opacity-45" />
    </section>
  );
}
