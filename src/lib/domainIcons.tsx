import {
  Briefcase,
  Building,
  Cpu,
  Globe2,
  GraduationCap,
  HardHat,
  HeartPulse,
  Landmark,
  Laptop,
  Package,
  TrendingUp,
  Utensils,
  Wrench,
  Handshake,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { JobCategory, TenderSector } from '../types/portal';
import type { IconTone } from './iconTones';
import { Icon, type IconSize as SharedIconSize } from '../components/ui/icon';

type IconSize = 16 | 20 | 24;

function mapDomainIconSize(size: IconSize): SharedIconSize {
  if (size === 16) return 'sm';
  if (size === 20) return 'md';
  return 'lg';
}

export const JOB_CATEGORY_TONE: Record<JobCategory, IconTone> = {
  IT: 'cyan',
  'Banking & Finance': 'green',
  Education: 'violet',
  Health: 'rose',
  'NGO/INGO': 'cyan',
  Engineering: 'amber',
  'Sales & Marketing': 'green',
  Hospitality: 'amber',
  Government: 'violet',
  'Skilled & Field': 'amber',
  'Consultancy Services': 'blue',
  Other: 'blue',
};

export const TENDER_SECTOR_TONE: Record<TenderSector, IconTone> = {
  'Construction & Infrastructure': 'amber',
  'IT & Telecom': 'cyan',
  'Health & Medical': 'rose',
  'Consulting & Services': 'blue',
  'Supply & Procurement': 'green',
  'Energy & Hydropower': 'amber',
  Education: 'violet',
};

const JOB_CATEGORY_LUCIDE: Record<JobCategory, LucideIcon> = {
  IT: Laptop,
  'Banking & Finance': Landmark,
  Education: GraduationCap,
  Health: HeartPulse,
  'NGO/INGO': Globe2,
  Engineering: HardHat,
  'Sales & Marketing': TrendingUp,
  Hospitality: Utensils,
  Government: Building,
  'Skilled & Field': Wrench,
  'Consultancy Services': Handshake,
  Other: Briefcase,
};

const TENDER_SECTOR_LUCIDE: Record<TenderSector, LucideIcon> = {
  'Construction & Infrastructure': HardHat,
  'IT & Telecom': Cpu,
  'Health & Medical': HeartPulse,
  'Consulting & Services': Briefcase,
  'Supply & Procurement': Package,
  'Energy & Hydropower': Zap,
  Education: GraduationCap,
};

export function getJobCategoryTone(category: JobCategory): IconTone {
  return JOB_CATEGORY_TONE[category] || 'blue';
}

export function getTenderSectorTone(sector: TenderSector): IconTone {
  return TENDER_SECTOR_TONE[sector] || 'blue';
}

export function JobCategoryIcon({
  category,
  size = 20,
  tone,
  className = '',
}: {
  category: JobCategory;
  size?: IconSize;
  tone?: IconTone;
  className?: string;
}) {
  const iconComponent = JOB_CATEGORY_LUCIDE[category] || Briefcase;
  const resolvedTone = tone || getJobCategoryTone(category);

  return (
    <Icon
      icon={iconComponent}
      size={mapDomainIconSize(size)}
      tone={resolvedTone}
      className={className}
    />
  );
}

export function TenderSectorIcon({
  sector,
  size = 16,
  tone,
  className = '',
}: {
  sector: TenderSector;
  size?: IconSize;
  tone?: IconTone;
  className?: string;
}) {
  const iconComponent = TENDER_SECTOR_LUCIDE[sector] || Briefcase;
  const resolvedTone = tone || getTenderSectorTone(sector);

  return (
    <Icon
      icon={iconComponent}
      size={mapDomainIconSize(size)}
      tone={resolvedTone}
      className={className}
    />
  );
}
