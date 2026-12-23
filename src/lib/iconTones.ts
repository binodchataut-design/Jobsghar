import {
  AlarmClock,
  Award,
  BadgeCheck,
  Banknote,
  BookOpen,
  Briefcase,
  Building2,
  CirclePlus,
  Clock,
  FileSearch,
  FileText,
  Flag,
  Globe,
  HandHeart,
  Handshake,
  Landmark,
  LayoutDashboard,
  LayoutGrid,
  ListChecks,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  Send,
  ShieldCheck,
  Star,
  Upload,
  Users,
  Wrench,
  type LucideIcon,
} from 'lucide-react';

export type IconTone = 'blue' | 'cyan' | 'amber' | 'rose' | 'green' | 'violet' | 'coral';
export type IconLook = 'soft' | 'glass' | 'gem';

export type LegacyPodTone =
  | 'cool'
  | 'warm'
  | 'energy'
  | 'energyWarm'
  | 'success'
  | 'warning'
  | 'danger';

export type IconRegistryKey =
  | 'jobs'
  | 'government'
  | 'ngo'
  | 'private'
  | 'kaam'
  | 'cv'
  | 'business'
  | 'tenders'
  | 'guides'
  | 'safety'
  | 'interested'
  | 'call'
  | 'whatsapp'
  | 'location'
  | 'salary'
  | 'deadline'
  | 'urgent'
  | 'dashboard'
  | 'post'
  | 'verified'
  | 'users'
  | 'search'
  | 'browse'
  | 'description'
  | 'requirements'
  | 'apply'
  | 'cvCheck'
  | 'upload'
  | 'featured'
  | 'experience'
  | 'report';

export interface IconToneMeta {
  tone: IconTone;
  look: IconLook;
  duotone?: boolean;
}

export interface IconRegistryEntry extends IconToneMeta {
  icon: LucideIcon;
  label: string;
}

/**
 * Compact tone/look metadata (tree-shakable, zero icon SVG weight for first-load bundles).
 */
export const ICON_TONE_META: Record<IconRegistryKey, IconToneMeta> = {
  jobs: { tone: 'blue', look: 'glass', duotone: true },
  government: { tone: 'violet', look: 'gem', duotone: true },
  ngo: { tone: 'cyan', look: 'gem' },
  private: { tone: 'blue', look: 'gem', duotone: true },
  kaam: { tone: 'amber', look: 'gem', duotone: true },
  cv: { tone: 'violet', look: 'soft', duotone: true },
  business: { tone: 'green', look: 'soft' },
  tenders: { tone: 'green', look: 'soft', duotone: true },
  guides: { tone: 'blue', look: 'soft', duotone: true },
  safety: { tone: 'rose', look: 'soft', duotone: true },
  interested: { tone: 'rose', look: 'soft', duotone: true },
  call: { tone: 'blue', look: 'soft', duotone: true },
  whatsapp: { tone: 'green', look: 'soft', duotone: true },
  location: { tone: 'cyan', look: 'soft', duotone: true },
  salary: { tone: 'green', look: 'soft', duotone: true },
  deadline: { tone: 'amber', look: 'soft', duotone: true },
  urgent: { tone: 'coral', look: 'soft', duotone: true },
  dashboard: { tone: 'cyan', look: 'soft', duotone: true },
  post: { tone: 'blue', look: 'soft' },
  verified: { tone: 'green', look: 'soft', duotone: true },
  users: { tone: 'amber', look: 'soft', duotone: true },
  search: { tone: 'blue', look: 'soft' },
  browse: { tone: 'blue', look: 'glass', duotone: true },
  description: { tone: 'blue', look: 'soft', duotone: true },
  requirements: { tone: 'blue', look: 'soft', duotone: false },
  apply: { tone: 'blue', look: 'soft', duotone: true },
  cvCheck: { tone: 'violet', look: 'soft', duotone: true },
  upload: { tone: 'violet', look: 'soft', duotone: false },
  featured: { tone: 'amber', look: 'soft', duotone: true },
  experience: { tone: 'blue', look: 'soft', duotone: true },
  report: { tone: 'coral', look: 'soft', duotone: true },
};

export const ICON_REGISTRY_KEYS: readonly IconRegistryKey[] = [
  'jobs',
  'government',
  'ngo',
  'private',
  'kaam',
  'cv',
  'business',
  'tenders',
  'guides',
  'safety',
  'interested',
  'call',
  'whatsapp',
  'location',
  'salary',
  'deadline',
  'urgent',
  'dashboard',
  'post',
  'verified',
  'users',
  'search',
  'browse',
  'description',
  'requirements',
  'apply',
  'cvCheck',
  'upload',
  'featured',
  'experience',
  'report',
] as const;

/**
 * Full canonical registry mapping every semantic key -> Lucide icon + tone + look.
 * Flat literal object (no spreads) so unused icons tree-shake out of first-load bundles.
 */
export const ICON_REGISTRY: Record<IconRegistryKey, IconRegistryEntry> = {
  jobs: { icon: Briefcase, tone: 'blue', look: 'glass', duotone: true, label: 'Jobs / Work' },
  government: { icon: Landmark, tone: 'violet', look: 'gem', duotone: true, label: 'Government / Public' },
  ngo: { icon: Globe, tone: 'cyan', look: 'gem', label: 'NGO / INGO' },
  private: { icon: Building2, tone: 'blue', look: 'gem', duotone: true, label: 'Private / Corporate' },
  kaam: { icon: Wrench, tone: 'amber', look: 'gem', duotone: true, label: 'Kaam / Skilled' },
  cv: { icon: FileText, tone: 'violet', look: 'soft', duotone: true, label: 'Free CV' },
  business: { icon: Handshake, tone: 'green', look: 'soft', label: 'Business & Tenders' },
  tenders: { icon: Landmark, tone: 'green', look: 'soft', duotone: true, label: 'Tenders / Bolpatra' },
  guides: { icon: BookOpen, tone: 'blue', look: 'soft', duotone: true, label: 'Career Guides / Blog' },
  safety: { icon: ShieldCheck, tone: 'rose', look: 'soft', duotone: true, label: 'Safety & Guides' },
  interested: { icon: HandHeart, tone: 'rose', look: 'soft', duotone: true, label: 'Interested' },
  call: { icon: Phone, tone: 'blue', look: 'soft', duotone: true, label: 'Call' },
  whatsapp: { icon: MessageCircle, tone: 'green', look: 'soft', duotone: true, label: 'WhatsApp' },
  location: { icon: MapPin, tone: 'cyan', look: 'soft', duotone: true, label: 'Location / District' },
  salary: { icon: Banknote, tone: 'green', look: 'soft', duotone: true, label: 'Salary / Pay' },
  deadline: { icon: Clock, tone: 'amber', look: 'soft', duotone: true, label: 'Deadline' },
  urgent: { icon: AlarmClock, tone: 'coral', look: 'soft', duotone: true, label: 'Urgent' },
  dashboard: { icon: LayoutDashboard, tone: 'cyan', look: 'soft', duotone: true, label: 'Employer Dashboard' },
  post: { icon: CirclePlus, tone: 'blue', look: 'soft', label: 'Post a Job' },
  verified: { icon: BadgeCheck, tone: 'green', look: 'soft', duotone: true, label: 'Verified' },
  users: { icon: Users, tone: 'amber', look: 'soft', duotone: true, label: 'Applicants / Workers' },
  search: { icon: Search, tone: 'blue', look: 'soft', label: 'Search' },
  browse: { icon: LayoutGrid, tone: 'blue', look: 'glass', duotone: true, label: 'Browse Sectors' },
  description: { icon: FileText, tone: 'blue', look: 'soft', duotone: true, label: 'Job Description' },
  requirements: { icon: ListChecks, tone: 'blue', look: 'soft', duotone: false, label: 'Requirements' },
  apply: { icon: Send, tone: 'blue', look: 'soft', duotone: true, label: 'How to Apply' },
  cvCheck: { icon: FileSearch, tone: 'violet', look: 'soft', duotone: true, label: 'CV Match Checker' },
  upload: { icon: Upload, tone: 'violet', look: 'soft', duotone: false, label: 'Upload CV' },
  featured: { icon: Star, tone: 'amber', look: 'soft', duotone: true, label: 'Featured' },
  experience: { icon: Award, tone: 'blue', look: 'soft', duotone: true, label: 'Experience' },
  report: { icon: Flag, tone: 'coral', look: 'soft', duotone: true, label: 'Report Issue' },
};

export const ALL_ICON_TONES: readonly IconTone[] = [
  'blue',
  'cyan',
  'amber',
  'rose',
  'green',
  'violet',
  'coral',
] as const;

export const ALL_ICON_LOOKS: readonly IconLook[] = ['soft', 'glass', 'gem'] as const;

const LEGACY_TONE_MAP: Record<string, IconTone> = {
  cyan: 'cyan',
  teal: 'cyan',
  amber: 'amber',
  warm: 'amber',
  warning: 'amber',
  energyWarm: 'amber',
  rose: 'rose',
  green: 'green',
  success: 'green',
  violet: 'violet',
  indigo: 'violet',
  coral: 'coral',
  danger: 'coral',
};

export const ICON_TONE_TEXT_CLASS: Record<IconTone, string> = {
  blue: 'text-[var(--tone-blue-fg)]',
  cyan: 'text-[var(--tone-cyan-fg)]',
  amber: 'text-[var(--tone-amber-fg)]',
  rose: 'text-[var(--tone-rose-fg)]',
  green: 'text-[var(--tone-green-fg)]',
  violet: 'text-[var(--tone-violet-fg)]',
  coral: 'text-[var(--tone-coral-fg)]',
};

export function resolvePodTone(
  tone?: IconTone | LegacyPodTone | 'teal' | 'indigo' | null
): { tone: IconTone; defaultLook: IconLook } {
  if (tone === 'energy') return { tone: 'blue', defaultLook: 'gem' };
  return { tone: (tone && LEGACY_TONE_MAP[tone]) || 'blue', defaultLook: 'soft' };
}
