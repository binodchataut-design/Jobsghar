import {
  NEPAL_DISTRICTS,
  type ContactModePreset,
  type JobInterestBestTime,
} from '../types/portal';

export const DAILY_INTEREST_LIMIT = 10;
export const NEPAL_UTC_OFFSET_MS = (5 * 60 + 45) * 60 * 1000;

const ALLOWED_BEST_TIMES = new Set<JobInterestBestTime>([
  'any',
  'morning',
  'day',
  'evening',
]);

const ALLOWED_DISTRICTS = new Set<string>(NEPAL_DISTRICTS);

export function normalizeNepalMobile10(raw?: string): string | null {
  const cleaned = (raw || '').replace(/[\s-]/g, '');
  if (!cleaned) return null;
  let digits = cleaned;
  if (digits.startsWith('+977')) {
    digits = digits.slice(4);
  } else if (digits.startsWith('977')) {
    digits = digits.slice(3);
  } else if (digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  return /^(96|97|98)\d{8}$/.test(digits) ? digits : null;
}

export function getNepalDateKey(nowMs: number = Date.now()): string {
  const npt = new Date(nowMs + NEPAL_UTC_OFFSET_MS);
  const year = npt.getUTCFullYear();
  const month = String(npt.getUTCMonth() + 1).padStart(2, '0');
  const day = String(npt.getUTCDate()).padStart(2, '0');
  return `${year}${month}${day}`;
}

export function buildInterestId(workerUid: string, jobId: string): string {
  return `${workerUid}_${jobId}`;
}

export function buildInterestCounterId(
  workerUid: string,
  nowMs: number = Date.now()
): string {
  return `${workerUid}_${getNepalDateKey(nowMs)}`;
}

export function isDailyInterestCapReached(currentCount: number): boolean {
  return currentCount >= DAILY_INTEREST_LIMIT;
}

export type InterestValidationErrorKey =
  | 'name'
  | 'phone'
  | 'district'
  | 'bestTime'
  | 'consent';

export type InterestValidationResult =
  | {
      ok: true;
      data: {
        name: string;
        phone: string;
        district: string;
        bestTime: JobInterestBestTime;
        consent: true;
      };
    }
  | {
      ok: false;
      errorKey: InterestValidationErrorKey;
    };

export function validateInterestInput(input: {
  name?: string;
  phone?: string;
  district?: string;
  bestTime?: string;
  consent?: boolean;
}): InterestValidationResult {
  const name = (input.name || '').trim();
  if (name.length < 2 || name.length > 40) {
    return { ok: false, errorKey: 'name' };
  }

  const phone = normalizeNepalMobile10(input.phone);
  if (!phone) {
    return { ok: false, errorKey: 'phone' };
  }

  const district = (input.district || '').trim();
  if (!ALLOWED_DISTRICTS.has(district)) {
    return { ok: false, errorKey: 'district' };
  }

  const bestTime = (input.bestTime || '') as JobInterestBestTime;
  if (!ALLOWED_BEST_TIMES.has(bestTime)) {
    return { ok: false, errorKey: 'bestTime' };
  }

  if (input.consent !== true) {
    return { ok: false, errorKey: 'consent' };
  }

  return {
    ok: true,
    data: {
      name,
      phone,
      district,
      bestTime,
      consent: true,
    },
  };
}

export interface ContactChannelFlags {
  contactCall: boolean;
  contactWhatsapp: boolean;
  acceptInterest: boolean;
}

export function contactModeToFlags(
  preset: ContactModePreset,
  current?: { contactCall?: boolean; contactWhatsapp?: boolean }
): ContactChannelFlags {
  if (preset === 'all') {
    return {
      contactCall: true,
      contactWhatsapp: true,
      acceptInterest: true,
    };
  }
  if (preset === 'interest_only') {
    return {
      contactCall: false,
      contactWhatsapp: false,
      acceptInterest: true,
    };
  }
  // 'direct_only': keep existing call/whatsapp toggles if at least one is on
  const call = current?.contactCall !== false;
  const wa = current?.contactWhatsapp !== false;
  if (!call && !wa) {
    return {
      contactCall: true,
      contactWhatsapp: true,
      acceptInterest: false,
    };
  }
  return {
    contactCall: call,
    contactWhatsapp: wa,
    acceptInterest: false,
  };
}

export function flagsToContactMode(flags: {
  contactCall?: boolean;
  contactWhatsapp?: boolean;
  acceptInterest?: boolean;
}): ContactModePreset {
  if (flags.acceptInterest === false) {
    return 'direct_only';
  }
  if (flags.contactCall === false && flags.contactWhatsapp === false) {
    return 'interest_only';
  }
  return 'all';
}

export function canSaveContactFlags(flags: {
  contactCall?: boolean;
  contactWhatsapp?: boolean;
  acceptInterest?: boolean;
}): boolean {
  return !(
    flags.contactCall === false &&
    flags.contactWhatsapp === false &&
    flags.acceptInterest === false
  );
}

const NEPALI_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];

export function toNepaliDigits(value: number | string): string {
  return String(value).replace(/\d/g, (d) => NEPALI_DIGITS[Number(d)] ?? d);
}
