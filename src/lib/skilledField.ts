import type { Job } from '../types/portal';
import { formatJobLocation } from '../types/portal';
import { SITE_COPY, translateLocation, type SiteLanguage } from './i18n';
import { normalizeNepalDigitsForChat, sanitizeContactPhone } from './phone';

export type SkilledBenefitKey =
  | 'food'
  | 'accommodation'
  | 'transport'
  | 'overtime'
  | 'insurance';

const SKILLED_BENEFIT_PATTERNS: Array<{ key: SkilledBenefitKey; re: RegExp }> = [
  { key: 'food', re: /\bfood\b|खाना/i },
  { key: 'accommodation', re: /\baccommodation\b|बस्ने/i },
  { key: 'transport', re: /\btransport\b|यातायात/i },
  { key: 'overtime', re: /\bovertime\b|ओभरटाइम/i },
  { key: 'insurance', re: /\binsurance\b|बीमा/i },
];

type StandardWorkTypeKey = Exclude<
  keyof (typeof SITE_COPY)['en']['postFieldJob']['workTypes'],
  'other'
>;

const STANDARD_WORK_TYPE_KEYS: StandardWorkTypeKey[] = [
  'driver',
  'helper',
  'electrician',
  'plumber',
  'cook',
  'securityGuard',
  'deliveryRider',
  'mason',
  'carpenter',
  'welder',
  'cleaner',
];

export function isSkilledFieldJob(job: Pick<Job, 'category'>): boolean {
  return job.category === 'Skilled & Field';
}

export function isSkilledFieldUrgent(
  job: Pick<Job, 'title' | 'description'>
): boolean {
  const desc = job.description || '';
  const title = job.title || '';
  if (/-\s*Joining:\s*Urgent\b/i.test(desc)) return true;
  if (/Urgent\s*-\s*start\s*immediately|तुरुन्तै\s*सुरु\s*गर्नुपर्ने|\bstart\s*now\b/i.test(desc)) {
    return true;
  }
  return /\burgent\b|तुरुन्तै/i.test(title);
}

export function hasSkilledFieldWhatsApp(
  job: Pick<Job, 'contactPhone' | 'description' | 'howToApply'>
): boolean {
  const safePhone = sanitizeContactPhone(job.contactPhone);
  if (!safePhone) return false;
  const digits = normalizeNepalDigitsForChat(safePhone);
  if (!/^9779[678]\d{8}$/.test(digits)) return false;

  const desc = job.description || '';
  if (/\(phone call only\)/i.test(desc)) return false;

  const howToApply = (job.howToApply || '').trim();
  if (
    howToApply &&
    /^Call\b.*\bdirectly at\b/i.test(howToApply) &&
    !/whatsapp|viber/i.test(howToApply)
  ) {
    return false;
  }

  return true;
}

export function extractSkilledFieldBenefits(
  job: Pick<Job, 'description'>
): SkilledBenefitKey[] {
  const desc = job.description || '';
  const match = desc.match(/^\s*-\s*Benefits:\s*(.+)$/im);
  if (!match) return [];
  const line = match[1];
  return SKILLED_BENEFIT_PATTERNS.filter((b) => b.re.test(line)).map((b) => b.key);
}

export function extractSkilledFieldWorkType(
  job: Pick<Job, 'title'>,
  lang: SiteLanguage
): string {
  const title = (job.title || '').trim();
  const match = title.match(/^(.+?)\s+needed\s*-\s*/i);
  const rawRole = match ? match[1].trim() : title;
  const lower = rawRole.toLowerCase();

  for (const key of STANDARD_WORK_TYPE_KEYS) {
    const entry = SITE_COPY.en.postFieldJob.workTypes[key];
    if (entry.en.toLowerCase() === lower) {
      return SITE_COPY[lang].postFieldJob.workTypes[key][lang];
    }
  }

  return rawRole;
}

export function extractSkilledFieldPlace(
  job: Pick<Job, 'location' | 'description'>,
  lang: SiteLanguage
): string {
  const desc = job.description || '';
  const match = desc.match(/^\s*-\s*Work location:\s*(.+)$/im);
  const rawLocation = formatJobLocation(job.location);
  const translatedDistrict = rawLocation ? translateLocation(rawLocation, lang) : '';

  if (match) {
    const locLine = match[1].trim();
    const parts = locLine
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length >= 2) {
      const area = parts.slice(0, -1).join(', ');
      const distPart = parts[parts.length - 1];
      const distDisplay = translateLocation(distPart, lang) || translatedDistrict;
      if (area && distDisplay && area.toLowerCase() !== distPart.toLowerCase()) {
        return `${area}, ${distDisplay}`;
      }
    }
    if (parts.length === 1 && parts[0]) {
      return translateLocation(parts[0], lang);
    }
  }

  return translatedDistrict;
}

export function formatSkilledFieldPay(
  job: Pick<Job, 'salary'>,
  lang: SiteLanguage
): string {
  const raw = (job.salary || '').trim();
  if (!raw || /^negotiable$/i.test(raw)) {
    return SITE_COPY[lang].jobCard.payNegotiable;
  }

  if (lang === 'ne') {
    const unitMatch = raw.match(/^(.*?)\s*\/\s*(Daily|Monthly|Per job)$/i);
    if (unitMatch) {
      const amountPart = unitMatch[1].trim();
      const unitKeyRaw = unitMatch[2].toLowerCase();
      const neUnits = SITE_COPY.ne.postFieldJob.payUnits;
      const neUnit =
        unitKeyRaw === 'daily'
          ? neUnits.daily.ne
          : unitKeyRaw === 'monthly'
            ? neUnits.monthly.ne
            : neUnits.perJob.ne;
      return `${amountPart} / ${neUnit}`;
    }
  }

  return raw;
}

export function compareSkilledFieldJobs(a: Job, b: Job): number {
  const aUrgent = isSkilledFieldUrgent(a) ? 0 : 1;
  const bUrgent = isSkilledFieldUrgent(b) ? 0 : 1;
  if (aUrgent !== bUrgent) return aUrgent - bUrgent;

  const pubCmp = b.publishedAt.localeCompare(a.publishedAt);
  if (pubCmp !== 0) return pubCmp;

  return (b.createdAt || '').localeCompare(a.createdAt || '');
}
