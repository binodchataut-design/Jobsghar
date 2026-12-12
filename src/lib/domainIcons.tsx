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
  Zap,
} from 'lucide-react';
import type { JobCategory, TenderSector } from '../types/portal';

type IconSize = 16 | 20 | 24;

function sizeToClass(size: IconSize): string {
  if (size === 16) return 'w-4 h-4';
  if (size === 20) return 'w-5 h-5';
  return 'w-6 h-6';
}

export function JobCategoryIcon({
  category,
  size = 20,
  className = '',
}: {
  category: JobCategory;
  size?: IconSize;
  className?: string;
}) {
  const cls = `${sizeToClass(size)} text-[#2F73BF] shrink-0 ${className}`;
  const props = { className: cls, strokeWidth: 1.75, 'aria-hidden': true as const };

  switch (category) {
    case 'IT':
      return <Laptop {...props} />;
    case 'Banking & Finance':
      return <Landmark {...props} />;
    case 'Education':
      return <GraduationCap {...props} />;
    case 'Health':
      return <HeartPulse {...props} />;
    case 'NGO/INGO':
      return <Globe2 {...props} />;
    case 'Engineering':
      return <HardHat {...props} />;
    case 'Sales & Marketing':
      return <TrendingUp {...props} />;
    case 'Hospitality':
      return <Utensils {...props} />;
    case 'Government':
      return <Building {...props} />;
    case 'Skilled & Field':
      return <Wrench {...props} />;
    default:
      return <Briefcase {...props} />;
  }
}

export function TenderSectorIcon({
  sector,
  size = 16,
  className = '',
}: {
  sector: TenderSector;
  size?: IconSize;
  className?: string;
}) {
  const cls = `${sizeToClass(size)} text-[#2F73BF] shrink-0 ${className}`;
  const props = { className: cls, strokeWidth: 1.75, 'aria-hidden': true as const };

  switch (sector) {
    case 'Construction & Infrastructure':
      return <HardHat {...props} />;
    case 'IT & Telecom':
      return <Cpu {...props} />;
    case 'Health & Medical':
      return <HeartPulse {...props} />;
    case 'Consulting & Services':
      return <Briefcase {...props} />;
    case 'Supply & Procurement':
      return <Package {...props} />;
    case 'Energy & Hydropower':
      return <Zap {...props} />;
    case 'Education':
      return <GraduationCap {...props} />;
    default:
      return <Briefcase {...props} />;
  }
}
