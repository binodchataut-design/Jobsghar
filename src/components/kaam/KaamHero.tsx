import type React from 'react';
import { DhakaPatternOverlay, DhakaZigzagBorder } from '../DhakaPattern';
import { Link } from '../../lib/router';

export interface KaamHeroProps {
  variant: 'seeker' | 'employer';
  eyebrow: string;
  titleNe: string;
  titleEn: string;
  subtitle?: string;
  action?: React.ReactNode;
  switchLink: {
    to: string;
    label: string;
    onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  };
}

export function KaamHero({
  variant,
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
      data-testid={`kaam-hero-${variant}`}
      className={`relative overflow-hidden rounded-2xl bg-primary-dark text-white px-5 py-5 sm:px-7 sm:py-6 border border-primary/20 ${glowClass}`}
    >
      <DhakaPatternOverlay stroke="#FFFFFF" className="opacity-[0.07]" />

      <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4 pb-1">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-white/90">
            <span className="w-2 h-2 rounded-full bg-white/85 shrink-0" aria-hidden="true" />
            <span className={neTextClass}>{eyebrow}</span>
          </div>

          <div className="space-y-0.5">
            <h1 className="font-nepali text-2xl sm:text-3xl lg:text-[2.15rem] font-extrabold text-white leading-[1.4] tracking-normal">
              {titleNe}
            </h1>
            <p className="text-sm sm:text-base font-medium text-white/90 leading-[1.4]">
              {titleEn}
            </p>
          </div>

          {subtitle && (
            <p className="font-nepali text-sm sm:text-base text-white/95 leading-[1.55] tracking-normal">
              {subtitle}
            </p>
          )}

          {action && <div className="pt-1">{action}</div>}
        </div>

        <Link
          to={switchLink.to}
          onClick={switchLink.onClick}
          className="inline-flex items-center self-start sm:self-end min-h-[48px] -my-2 text-sm sm:text-base font-semibold text-white/95 hover:text-white underline underline-offset-4 shrink-0 rounded focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-4"
        >
          <span className={neTextClass}>{switchLink.label}</span>
        </Link>
      </div>

      <DhakaZigzagBorder className="absolute inset-x-0 bottom-0 opacity-45" />
    </section>
  );
}
