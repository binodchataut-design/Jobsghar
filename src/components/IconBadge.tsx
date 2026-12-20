import React from 'react';
import type { JobCategory, TenderSector } from '../types/portal';

export type IconBadgeTone = 'blue' | 'amber' | 'teal' | 'rose' | 'indigo';
export type IconBadgeSize = 'sm' | 'md';

const TONE_CLASSES: Record<IconBadgeTone, string> = {
  blue: 'bg-[linear-gradient(135deg,#F5FAFF_0%,var(--color-primary-soft)_100%)] text-primary border-primary/15',
  amber: 'bg-[linear-gradient(135deg,#FFF9EB_0%,#FEF3DC_100%)] text-[#9A5B00] border-[#9A5B00]/15',
  teal: 'bg-[linear-gradient(135deg,#F2FCFA_0%,#E6F6F3_100%)] text-[#0F766E] border-[#0F766E]/15',
  rose: 'bg-[linear-gradient(135deg,#FFF5F7_0%,#FDECEF_100%)] text-[#BE123C] border-[#BE123C]/15',
  indigo: 'bg-[linear-gradient(135deg,#F6F7FF_0%,#EEF0FF_100%)] text-[#4338CA] border-[#4338CA]/15',
};

const SIZE_CLASSES: Record<IconBadgeSize, string> = {
  sm: 'w-10 h-10',
  md: 'w-12 h-12',
};

export function getCategoryBadgeTone(category: JobCategory): IconBadgeTone {
  switch (category) {
    case 'IT':
    case 'Engineering':
      return 'indigo';
    case 'Banking & Finance':
    case 'Hospitality':
    case 'Skilled & Field':
      return 'amber';
    case 'Health':
    case 'NGO/INGO':
      return 'teal';
    case 'Sales & Marketing':
      return 'rose';
    case 'Education':
    case 'Government':
    default:
      return 'blue';
  }
}

export function getTenderSectorBadgeTone(sector: TenderSector): IconBadgeTone {
  switch (sector) {
    case 'Construction & Infrastructure':
    case 'Energy & Hydropower':
      return 'amber';
    case 'IT & Telecom':
    case 'Consulting & Services':
      return 'indigo';
    case 'Health & Medical':
      return 'teal';
    case 'Supply & Procurement':
      return 'rose';
    case 'Education':
    default:
      return 'blue';
  }
}

export function IconBadge({
  children,
  tone = 'blue',
  size = 'md',
  className = '',
}: {
  children: React.ReactNode;
  tone?: IconBadgeTone;
  size?: IconBadgeSize;
  className?: string;
}) {
  return (
    <span
      className={`icon-badge inline-flex items-center justify-center rounded-xl border shrink-0 shadow-[0_1px_2px_rgba(0,1,94,0.05)] ${SIZE_CLASSES[size]} ${TONE_CLASSES[tone]} ${className}`}
    >
      <span className="icon-badge-inner inline-flex items-center justify-center transition-transform duration-200 group-hover:rotate-6 group-hover:scale-[1.08]">
        {children}
      </span>
    </span>
  );
}
