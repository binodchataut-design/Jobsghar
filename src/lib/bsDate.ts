/**
 * Bikram Sambat (BS) <-> Gregorian (AD) date conversion and Nepal deadline helpers.
 * Uses official Nepal Sambat / BS calendar month-day counts from 2075 BS to 2090 BS.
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

// BS calendar month lengths for 2075 BS - 2090 BS.
// Anchor: 2075-01-01 BS == 2018-04-14 AD
const BS_CALENDAR_DATA: Record<number, number[]> = {
  2075: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30], // 365 -> 2019-04-14
  2076: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30], // 365 -> 2020-04-13 (2020 leap)
  2077: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31], // 366 -> 2021-04-14
  2078: [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30], // 365 -> 2022-04-14
  2079: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30], // 365 -> 2023-04-14
  2080: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30], // 365 -> 2024-04-13 (2024 leap)
  2081: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31], // 366 -> 2025-04-14
  2082: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30], // 365 -> 2026-04-14
  2083: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30], // 365 -> 2027-04-14
  2084: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30], // 365 -> 2028-04-13 (2028 leap)
  2085: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31], // 366 -> 2029-04-14
  2086: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30], // 365 -> 2030-04-14
  2087: [31, 32, 31, 31, 31, 31, 30, 29, 30, 29, 30, 30], // 365 -> 2031-04-14
  2088: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30], // 365 -> 2028/2032 leap
  2089: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2090: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
};

const ANCHOR_AD_UTC = Date.UTC(2018, 3, 14); // 2018-04-14 = 2075-01-01 BS

export interface BsDateResult {
  year: number;
  month: number; // 1-12
  day: number; // 1-32
  monthNameEn: string;
  monthNameNe: string;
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

export function parseAdDateUtc(isoDate: string): number | null {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!parts) return null;
  const year = Number(parts[1]);
  const month = Number(parts[2]);
  const day = Number(parts[3]);
  return Date.UTC(year, month - 1, day);
}

export function adToBs(isoDate: string): BsDateResult | null {
  const targetUtc = parseAdDateUtc(isoDate);
  if (targetUtc === null) return null;

  let diffDays = Math.round((targetUtc - ANCHOR_AD_UTC) / 86400000);
  if (diffDays < 0) return null;

  for (let bsYear = 2075; bsYear <= 2090; bsYear++) {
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

export function isJobNew(publishedIso: string, deadlineIso: string, todayAd: string): boolean {
  if (isJobExpired(deadlineIso, todayAd)) return false;
  const ageDays = daysBetweenAd(publishedIso, todayAd);
  return ageDays >= 0 && ageDays <= 7;
}

export function isTenderClosingSoon(closingIso: string, todayAd: string): boolean {
  const daysLeft = daysBetweenAd(todayAd, closingIso);
  return daysLeft >= 0 && daysLeft <= 7;
}

export function isTenderClosed(closingIso: string, todayAd: string): boolean {
  return daysBetweenAd(todayAd, closingIso) < 0;
}
