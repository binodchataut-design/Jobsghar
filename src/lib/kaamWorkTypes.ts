import type { SiteLanguage } from './i18n';

export const KAAM_WORK_TYPES = [
  { key: 'cook', en: 'Cook / Chef', ne: 'कुक / भान्से' },
  { key: 'kitchenHelper', en: 'Kitchen helper', ne: 'किचन हेल्पर' },
  { key: 'waiter', en: 'Waiter / Waitress', ne: 'वेटर / वेट्रेस' },
  { key: 'housekeeping', en: 'Housekeeping / Room attendant', ne: 'हाउसकिपिङ / कोठा सफाइ' },
  { key: 'shopHelper', en: 'Shop helper', ne: 'पसल सहयोगी' },
  { key: 'martHelper', en: 'Mart / supermarket helper', ne: 'मार्ट / सुपरमार्केट सहयोगी' },
  { key: 'cashier', en: 'Cashier / Billing', ne: 'क्यासियर / बिलिङ' },
  { key: 'dishwasher', en: 'Dishwasher', ne: 'भाँडा माझ्ने' },
  { key: 'barista', en: 'Barista / Tea & coffee maker', ne: 'बरिस्ता / चिया कफी बनाउने' },
  { key: 'receptionist', en: 'Hotel receptionist / Front desk', ne: 'होटल रिसेप्सनिस्ट / फ्रन्ट डेस्क' },
  { key: 'bakeryStaff', en: 'Bakery / Sweets helper', ne: 'बेकरी / मिठाई सहयोगी' },
  { key: 'other', en: 'Other', ne: 'अन्य' },
] as const;

export type KaamWorkTypeKey = (typeof KAAM_WORK_TYPES)[number]['key'];

export const KAAM_WORK_TYPE_KEYS: KaamWorkTypeKey[] = KAAM_WORK_TYPES.map(
  (item) => item.key
);

export const KAAM_WORK_TYPE_LABELS = {
  cook: { en: 'Cook / Chef', ne: 'कुक / भान्से' },
  kitchenHelper: { en: 'Kitchen helper', ne: 'किचन हेल्पर' },
  waiter: { en: 'Waiter / Waitress', ne: 'वेटर / वेट्रेस' },
  housekeeping: { en: 'Housekeeping / Room attendant', ne: 'हाउसकिपिङ / कोठा सफाइ' },
  shopHelper: { en: 'Shop helper', ne: 'पसल सहयोगी' },
  martHelper: { en: 'Mart / supermarket helper', ne: 'मार्ट / सुपरमार्केट सहयोगी' },
  cashier: { en: 'Cashier / Billing', ne: 'क्यासियर / बिलिङ' },
  dishwasher: { en: 'Dishwasher', ne: 'भाँडा माझ्ने' },
  barista: { en: 'Barista / Tea & coffee maker', ne: 'बरिस्ता / चिया कफी बनाउने' },
  receptionist: {
    en: 'Hotel receptionist / Front desk',
    ne: 'होटल रिसेप्सनिस्ट / फ्रन्ट डेस्क',
  },
  bakeryStaff: { en: 'Bakery / Sweets helper', ne: 'बेकरी / मिठाई सहयोगी' },
  other: { en: 'Other', ne: 'अन्य' },
} as const satisfies Record<KaamWorkTypeKey, { readonly en: string; readonly ne: string }>;

export type StandardKaamWorkTypeKey = Exclude<KaamWorkTypeKey, 'other'>;

export const STANDARD_KAAM_WORK_TYPE_KEYS: StandardKaamWorkTypeKey[] =
  KAAM_WORK_TYPE_KEYS.filter(
    (key): key is StandardKaamWorkTypeKey => key !== 'other'
  );

export const KAAM_WORK_TYPE_PATTERNS: Record<StandardKaamWorkTypeKey, RegExp> = {
  cook: /\bcook\b|\bchef\b|कुक|भान्से/i,
  kitchenHelper: /kitchen\s*helper|\bcommis\b|किचन\s*हेल्पर|भान्सा\s*सहयोगी/i,
  waiter: /\bwaiter\b|\bwaitress\b|\bsteward\b|वेटर|वेट्रेस/i,
  housekeeping: /housekeeping|room\s*attendant|हाउसकिपिङ|कोठा\s*सफाइ/i,
  shopHelper: /shop\s*helper|sales\s*helper|store\s*helper|पसल\s*सहयोगी/i,
  martHelper: /\bmart\b|supermarket|मार्ट|सुपरमार्केट/i,
  cashier: /\bcashier\b|\bbilling\b|क्यासियर|बिलिङ/i,
  dishwasher: /dish\s*washer|dishwashing|भाँडा\s*माझ्ने/i,
  barista: /\bbarista\b|tea\s*(?:&|and)?\s*coffee|coffee\s*maker|बरिस्ता|चिया\s*कफी/i,
  receptionist: /receptionist|front\s*desk|रिसेप्सनिस्ट|फ्रन्ट\s*डेस्क/i,
  bakeryStaff: /\bbakery\b|\bbaker\b|\bsweets\b|बेकरी|मिठाई/i,
};

/**
 * Matches legacy non-hospitality role labels from historical Firestore documents
 * so older records fall back gracefully to "Other" in the UI.
 */
export const LEGACY_REMOVED_ROLE_PATTERN =
  /^(?:driver|helper|electrician|plumber|security\s*guard|delivery\s*rider|mason|carpenter|welder|cleaner|ड्राइभर|हेल्पर\s*\/\s*सहयोगी|इलेक्ट्रिसियन|प्लम्बर|सेक्युरिटी\s*गार्ड|डेलिभरी\s*राइडर|डकर्मी\s*\/\s*मिस्त्री|सिकर्मी|वेल्डर|सरसफाइ\s*कामदार)$/i;

const VALID_KEY_SET = new Set<string>(KAAM_WORK_TYPE_KEYS);

export function isKaamWorkTypeKey(value: unknown): value is KaamWorkTypeKey {
  return typeof value === 'string' && VALID_KEY_SET.has(value);
}

/**
 * Safely maps any stored workType string (including removed historical keys)
 * to a valid KaamWorkTypeKey, defaulting unknown values to 'other'.
 */
export function normalizeKaamWorkTypeKey(raw: unknown): KaamWorkTypeKey {
  return isKaamWorkTypeKey(raw) ? raw : 'other';
}

/**
 * Normalizes and deduplicates an array of stored workTypes so old records with
 * removed keys collapse cleanly to ['other'] without crashing or showing stale labels.
 */
export function normalizeKaamWorkTypeList(rawList: unknown): KaamWorkTypeKey[] {
  if (!Array.isArray(rawList)) return [];
  const seen = new Set<KaamWorkTypeKey>();
  const normalized: KaamWorkTypeKey[] = [];
  for (const item of rawList) {
    const key = normalizeKaamWorkTypeKey(typeof item === 'string' ? item.trim() : '');
    if (!seen.has(key)) {
      seen.add(key);
      normalized.push(key);
    }
  }
  return normalized;
}

export function getKaamWorkTypeEntry(raw: unknown): {
  key: KaamWorkTypeKey;
  en: string;
  ne: string;
} {
  const key = normalizeKaamWorkTypeKey(raw);
  return { key, ...KAAM_WORK_TYPE_LABELS[key] };
}

export function getKaamWorkTypeLabel(raw: unknown, lang: SiteLanguage): string {
  const entry = getKaamWorkTypeEntry(raw);
  return lang === 'ne' ? entry.ne : entry.en;
}

const KAAM_PRIVATE_LINE_RE =
  /^\s*(?:[-•*]\s*)?(?:contact\s*person|contact\s*name|contact\s*phone|phone(?:\s*(?:no\.?|number))?|mobile(?:\s*(?:no\.?|number))?|whatsapp(?:\s*(?:no\.?|number))?|viber(?:\s*(?:no\.?|number))?|pan(?:\s*(?:no\.?|number|#))?|email(?:\s*address)?)\s*:/i;

const KAAM_CALL_AT_PHONE_LINE_RE = /^\s*Call\b.+\bat\s+\+?\d/i;

/**
 * Removes any private contact person names, phone numbers, email addresses,
 * or PAN numbers from public-facing Kaam job text so workers only see the
 * verified business name.
 */
export function sanitizeKaamPublicText(raw?: string): string {
  if (!raw || typeof raw !== 'string') return '';

  const keptLines: string[] = [];
  for (const rawLine of raw.replace(/\r\n?/g, '\n').split('\n')) {
    if (KAAM_PRIVATE_LINE_RE.test(rawLine) || KAAM_CALL_AT_PHONE_LINE_RE.test(rawLine)) {
      continue;
    }

    const cleaned = rawLine
      .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '')
      .replace(/\bPAN(?:\s*(?:no\.?|number|#))?\s*[:#-]?\s*\d{9}\b/gi, '')
      .replace(/(?:\+?977[\s-]?)?(?:9[678]\d(?:[\s-]?\d){7}|0\d{1,2}[\s-]?\d{6,7})\b/g, '')
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/\s+([,.;])/g, '$1')
      .trimEnd();

    keptLines.push(cleaned);
  }

  return keptLines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

