/**
 * Bikram Sambat (BS) <-> Gregorian (AD) date conversion and Nepal deadline helpers.
 * Uses official Nepal Panchanga / BS month-day counts from 2000 BS (1943-04-14 AD) to 2090 BS.
 */

const BS_MONTHS_EN = [
  'Baisakh',
  'Jestha',
  'Ashadh',
  'Shrawan',
  'Bhadra',
  'Ashwin',
  'Kartik',
  'Mangsir',
  'Poush',
  'Magh',
  'Falgun',
  'Chaitra',
];

const BS_MONTHS_NE = [
  'वैशाख',
  'जेठ',
  'असार',
  'साउन',
  'भदौ',
  'असोज',
  'कात्तिक',
  'मंसिर',
  'पुस',
  'माघ',
  'फागुन',
  'चैत',
];

const NEPALI_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];

// BS calendar month lengths for 2000 BS - 2090 BS.
// Verified continuous mapping: 2000-01-01 BS == 1943-04-14 AD and 2075-01-01 BS == 2018-04-14 AD.
const BS_CALENDAR_DATA: Record<number, number[]> = {
  2000: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2001: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2002: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2003: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2004: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2005: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2006: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2007: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2008: [31, 31, 31, 32, 31, 31, 29, 30, 30, 29, 29, 31],
  2009: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2010: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2011: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2012: [31, 31, 31, 32, 31, 31, 29, 30, 30, 29, 30, 30],
  2013: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2014: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2015: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2016: [31, 31, 31, 32, 31, 31, 29, 30, 30, 29, 30, 30],
  2017: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2018: [31, 32, 31, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2019: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2020: [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  2021: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2022: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2023: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2024: [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  2025: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2026: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2027: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2028: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2029: [31, 31, 32, 31, 32, 30, 30, 29, 30, 29, 30, 30],
  2030: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2031: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2032: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2033: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2034: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2035: [30, 32, 31, 32, 31, 31, 29, 30, 30, 29, 29, 31],
  2036: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2037: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2038: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2039: [31, 31, 31, 32, 31, 31, 29, 30, 30, 29, 30, 30],
  2040: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2041: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2042: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2043: [31, 31, 31, 32, 31, 31, 29, 30, 30, 29, 30, 30],
  2044: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2045: [31, 32, 31, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2046: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2047: [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  2048: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2049: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2050: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2051: [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  2052: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2053: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2054: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2055: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2056: [31, 31, 32, 31, 32, 30, 30, 29, 30, 29, 30, 30],
  2057: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2058: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2059: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2060: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2061: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2062: [30, 32, 31, 32, 31, 31, 29, 30, 29, 30, 29, 31],
  2063: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2064: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2065: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2066: [31, 31, 31, 32, 31, 31, 29, 30, 30, 29, 29, 31],
  2067: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2068: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2069: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2070: [31, 31, 31, 32, 31, 31, 29, 30, 30, 29, 30, 30],
  2071: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2072: [31, 32, 31, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2073: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2074: [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  2075: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2076: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2077: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2078: [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  2079: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2080: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2081: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2082: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2083: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2084: [31, 31, 32, 31, 31, 30, 30, 30, 29, 30, 30, 30],
  2085: [31, 32, 31, 32, 30, 31, 30, 30, 29, 30, 30, 30],
  2086: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30],
  2087: [31, 31, 32, 31, 31, 31, 30, 30, 29, 30, 30, 30],
  2088: [30, 31, 32, 32, 30, 31, 30, 30, 29, 30, 30, 30],
  2089: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30],
  2090: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30],
};

const ANCHOR_2000_AD_UTC = Date.UTC(1943, 3, 14); // 1943-04-14 AD == 2000-01-01 BS

export interface BsDateResult {
  year: number;
  month: number; // 1-12
  day: number; // 1-32
  monthNameEn: string;
  monthNameNe: string;
  formattedIso: string; // e.g., "2083-08-15"
  formattedEn: string; // e.g., "Mangsir 15, 2083 BS"
  formattedShortEn: string; // e.g., "2083-08-15 BS"
  formattedNe: string; // e.g., "२०८३ मंसिर १५"
}

export function toNepaliDigits(value: number | string): string {
  return String(value)
    .split('')
    .map((ch) => (ch >= '0' && ch <= '9' ? NEPALI_DIGITS[Number(ch)] : ch))
    .join('');
}

export function fromNepaliDigits(value: string): string {
  return value.replace(/[०-९]/g, (ch) => String(NEPALI_DIGITS.indexOf(ch)));
}

export function parseAdDateUtc(isoDate: string): number | null {
  const normalized = fromNepaliDigits(isoDate.trim()).replace(/\//g, '-');
  const parts = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(normalized);
  if (!parts) return null;
  const year = Number(parts[1]);
  const month = Number(parts[2]);
  const day = Number(parts[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const utc = Date.UTC(year, month - 1, day);
  const check = new Date(utc);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return utc;
}

export function adToBs(isoDate: string): BsDateResult | null {
  const targetUtc = parseAdDateUtc(isoDate);
  if (targetUtc === null) return null;

  let diffDays = Math.round((targetUtc - ANCHOR_2000_AD_UTC) / 86400000);
  if (diffDays < 0) return null;

  for (let bsYear = 2000; bsYear <= 2090; bsYear++) {
    const months = BS_CALENDAR_DATA[bsYear];
    if (!months) break;
    for (let mIdx = 0; mIdx < 12; mIdx++) {
      const daysInMonth = months[mIdx];
      if (diffDays < daysInMonth) {
        const bsMonth = mIdx + 1;
        const bsDay = diffDays + 1;
        const monthNameEn = BS_MONTHS_EN[mIdx];
        const monthNameNe = BS_MONTHS_NE[mIdx];
        const mm = String(bsMonth).padStart(2, '0');
        const dd = String(bsDay).padStart(2, '0');
        return {
          year: bsYear,
          month: bsMonth,
          day: bsDay,
          monthNameEn,
          monthNameNe,
          formattedIso: `${bsYear}-${mm}-${dd}`,
          formattedEn: `${monthNameEn} ${bsDay}, ${bsYear} BS`,
          formattedShortEn: `${bsYear}-${mm}-${dd} BS`,
          formattedNe: `${toNepaliDigits(bsYear)} ${monthNameNe} ${toNepaliDigits(bsDay)}`,
        };
      }
      diffDays -= daysInMonth;
    }
  }
  return null;
}

export function bsToAd(bsDateInput: string): string | null {
  const cleaned = fromNepaliDigits(bsDateInput.trim())
    .replace(/\s*BS\s*$/i, '')
    .replace(/[./]/g, '-');
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(cleaned);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const months = BS_CALENDAR_DATA[year];
  if (!months || month < 1 || month > 12) return null;
  const maxDays = months[month - 1];
  if (day < 1 || day > maxDays) return null;

  let totalDays = 0;
  for (let y = 2000; y < year; y++) {
    const mArr = BS_CALENDAR_DATA[y];
    if (!mArr) return null;
    for (let i = 0; i < 12; i++) totalDays += mArr[i];
  }
  for (let m = 0; m < month - 1; m++) {
    totalDays += months[m];
  }
  totalDays += day - 1;

  const d = new Date(ANCHOR_2000_AD_UTC + totalDays * 86400000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dt = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${dt}`;
}

export function getWeekdayIndex(isoDate: string): number | null {
  const utc = parseAdDateUtc(isoDate);
  if (utc === null) return null;
  return new Date(utc).getUTCDay();
}

export function formatAdDate(isoDate: string): string {
  const utc = parseAdDateUtc(isoDate);
  if (utc === null) return isoDate;
  const d = new Date(utc);
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatShortAdDate(isoDate: string): string {
  const utc = parseAdDateUtc(isoDate);
  if (utc === null) return isoDate;
  const d = new Date(utc);
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatDualDate(isoDate: string): { ad: string; bs: string; bsNe: string } {
  const ad = formatAdDate(isoDate);
  const bsObj = adToBs(isoDate);
  return {
    ad,
    bs: bsObj ? bsObj.formattedEn : '',
    bsNe: bsObj ? bsObj.formattedNe : '',
  };
}

export function getTodayNepalAd(now: Date = new Date()): string {
  // Nepal Time is UTC+05:45
  const nepalTimeMs = now.getTime() + (5 * 60 + 45) * 60 * 1000;
  const d = new Date(nepalTimeMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function daysBetweenAd(fromIso: string, toIso: string): number {
  const fromUtc = parseAdDateUtc(fromIso);
  const toUtc = parseAdDateUtc(toIso);
  if (fromUtc === null || toUtc === null) return 0;
  return Math.round((toUtc - fromUtc) / 86400000);
}

export function addDaysAd(isoDate: string, days: number): string {
  const baseUtc = parseAdDateUtc(isoDate);
  if (baseUtc === null) return isoDate;
  const d = new Date(baseUtc + days * 86400000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function isJobExpired(deadlineIso: string, todayAd: string): boolean {
  return daysBetweenAd(todayAd, deadlineIso) < 0;
}

export function isJobNew(
  publishedIso: string,
  deadlineIso: string,
  todayAd: string,
  createdAtIso?: string
): boolean {
  if (!publishedIso || isJobExpired(deadlineIso, todayAd)) return false;

  const tsCandidate =
    createdAtIso && createdAtIso.includes('T')
      ? createdAtIso
      : publishedIso.includes('T')
        ? publishedIso
        : '';

  if (tsCandidate) {
    const parsedMs = Date.parse(tsCandidate);
    if (Number.isFinite(parsedMs)) {
      const refMs =
        todayAd === getTodayNepalAd()
          ? Date.now()
          : (parseAdDateUtc(todayAd) ?? Date.now()) + 86400000 - 1;
      const diffMs = refMs - parsedMs;
      return diffMs >= 0 && diffMs < 48 * 60 * 60 * 1000;
    }
  }

  const ageDays = daysBetweenAd(publishedIso.slice(0, 10), todayAd);
  return ageDays >= 0 && ageDays <= 1;
}

export function isTenderClosingSoon(closingIso: string, todayAd: string): boolean {
  const daysLeft = daysBetweenAd(todayAd, closingIso);
  return daysLeft >= 0 && daysLeft <= 7;
}

export function isTenderClosed(closingIso: string, todayAd: string): boolean {
  return daysBetweenAd(todayAd, closingIso) < 0;
}
