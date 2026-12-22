import React from 'react';
import type { JobCategory, TenderSector } from '../types/portal';
import { IconPod } from './ui/icon-pod';
import { resolvePodTone, type IconLook, type IconTone } from '../lib/iconTones';

export type IconBadgeTone = 'blue' | 'amber' | 'teal' | 'rose' | 'indigo' | IconTone;
export type IconBadgeSize = 'sm' | 'md';

export function getCategoryBadgeTone(category: JobCategory): IconBadgeTone {
  switch (category) {
    case 'IT':
    case 'Engineering':
      return 'violet';
    case 'Banking & Finance':
    case 'Hospitality':
    case 'Skilled & Field':
      return 'amber';
    case 'Health':
    case 'NGO/INGO':
      return 'cyan';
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
      return 'violet';
    case 'Health & Medical':
      return 'cyan';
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
  look = 'soft',
  size = 'md',
  className = '',
}: {
  children: React.ReactNode;
  tone?: IconBadgeTone;
  look?: IconLook;
  size?: IconBadgeSize;
  className?: string;
}) {
  const { tone: resolvedTone } = resolvePodTone(tone);
  return (
    <IconPod
      tone={resolvedTone}
      look={look}
      size={size === 'sm' ? 'sm' : 'md'}
      className={className}
    >
      {children}
    </IconPod>
  );
}
